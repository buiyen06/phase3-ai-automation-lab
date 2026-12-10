import { NextRequest, NextResponse } from "next/server";
import {
  buildGroundedSystemPrompt,
  sanitizeModelReply,
  validateChatPayload,
  wrapUntrustedUserMessage,
} from "@/lib/chat-grounding";
import { buildDeterministicSsotReply } from "@/lib/chat-ssot-fallback";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.6-flash",
  "gemini-flash-latest",
  "gemini-2.5-flash-lite",
] as const;
const DEFAULT_GEMINI_BASE = "https://generativelanguage.googleapis.com";
const ATTEMPT_TIMEOUT_MS = 5_000;
const RETRYABLE_UPSTREAM_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveModelCandidates(): string[] {
  const raw = process.env.GEMINI_MODEL?.trim();
  const primary =
    raw && /^[a-zA-Z0-9._-]{3,64}$/.test(raw) ? raw : DEFAULT_GEMINI_MODEL;
  return [...new Set([primary, ...FALLBACK_GEMINI_MODELS])];
}

function resolveGeminiBaseUrl(): string {
  const raw = process.env.GEMINI_API_BASE_URL?.trim();
  if (!raw) {
    return DEFAULT_GEMINI_BASE;
  }
  try {
    const parsed = new URL(raw);
    const isOfficial = parsed.origin === DEFAULT_GEMINI_BASE;
    const isLocalMock =
      parsed.protocol === "http:" &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
    if (isOfficial || isLocalMock) {
      return parsed.origin;
    }
  } catch {
    // Fallback to official Gemini API origin when invalid.
  }
  return DEFAULT_GEMINI_BASE;
}

function collectKnownSecrets(): string[] {
  return [
    process.env.GEMINI_API_KEY?.trim() ?? "",
    process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "",
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "",
    process.env.ADMIN_PIN?.trim() ?? "",
  ].filter(Boolean);
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const limit = checkRateLimit("chat-api", clientIp, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error:
          "Bạn gửi tin nhắn quá nhanh. Vui lòng đợi vài giây rồi tiếp tục.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let rawBody: unknown;
  try {
    const rawText = await request.text();
    if (rawText.length > 32_768) {
      return NextResponse.json(
        { error: "Dữ liệu gửi lên vượt quá kích thước cho phép." },
        { status: 400 }
      );
    }
    rawBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu gửi lên không đúng định dạng JSON." },
      { status: 400 }
    );
  }

  const validation = validateChatPayload(rawBody);
  if (!validation.valid || !validation.message) {
    return NextResponse.json(
      { error: validation.error || "Tin nhắn không hợp lệ." },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Trợ lý AI hiện chưa được kích hoạt trên máy chủ. Quý khách vui lòng xem thực đơn bên dưới hoặc nhấn Đặt bàn ngay.",
      },
      { status: 503 }
    );
  }

  const models = resolveModelCandidates();
  const baseUrl = resolveGeminiBaseUrl();
  const contents = [
    ...(validation.history ?? []).map((turn) => ({
      role: turn.role,
      parts: [
        {
          text:
            turn.role === "user"
              ? wrapUntrustedUserMessage(turn.text)
              : turn.text,
        },
      ],
    })),
    {
      role: "user",
      parts: [{ text: wrapUntrustedUserMessage(validation.message) }],
    },
  ];
  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: buildGroundedSystemPrompt() }],
    },
    contents,
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 1024,
    },
  });

  let finalResponse: Response | null = null;
  let sawTransientOutage = false;
  let lastTransportError = "TransportError";
  const deadline = Date.now() + 22_000;

  for (let idx = 0; idx < models.length; idx += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs < 1500) {
      break;
    }

    const model = models[idx];
    const endpoint = `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    try {
      const attemptTimeout = Math.min(ATTEMPT_TIMEOUT_MS, remainingMs);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: requestBody,
        signal: AbortSignal.timeout(attemptTimeout),
        cache: "no-store",
      });

      finalResponse = response;
      if (response.status === 429 || response.status === 503 || response.status === 504) {
        sawTransientOutage = true;
      }
      if (
        RETRYABLE_UPSTREAM_STATUSES.has(response.status) &&
        idx < models.length - 1
      ) {
        console.warn(
          `[chat] Model ${model} returned HTTP ${response.status}, trying fallback`
        );
        if (response.status !== 404 && remainingMs > 2_500) {
          await delayMs(Math.min(450, 200 + idx * 120));
        }
        continue;
      }
      break;
    } catch (error) {
      sawTransientOutage = true;
      lastTransportError = error instanceof Error ? error.name : "TransportError";
      console.warn(
        `[chat] Model ${model} transport error (${lastTransportError}), trying fallback`
      );
      if (idx === models.length - 1) {
        finalResponse = null;
      } else if (remainingMs > 2_500) {
        await delayMs(250);
      }
    }
  }

  const isTransientOutage =
    !finalResponse ||
    finalResponse.status === 429 ||
    finalResponse.status === 503 ||
    (sawTransientOutage && !finalResponse.ok);

  if (isTransientOutage) {
    const ssotFallback = buildDeterministicSsotReply(
      validation.message,
      validation.rawHistoryTexts ?? []
    );
    if (ssotFallback) {
      console.warn("[chat] Serving deterministic SSOT fallback due to transient upstream outage");
      return NextResponse.json(
        { reply: ssotFallback, source: "ssot-fallback" },
        { status: 200, headers: { "X-Chat-Source": "ssot-fallback" } }
      );
    }
  }

  if (!finalResponse) {
    console.error(`[chat] All Gemini model attempts failed (${lastTransportError})`);
    return NextResponse.json(
      {
        error:
          "Kết nối tới Trợ lý AI bị gián đoạn hoặc quá thời gian phản hồi. Vui lòng thử lại sau.",
      },
      { status: 503 }
    );
  }

  if (finalResponse.status === 429 || finalResponse.status === 503) {
    console.error(`[chat] Gemini API quota/demand limit hit (HTTP ${finalResponse.status})`);
    return NextResponse.json(
      {
        error:
          "Trợ lý AI hiện đang vượt hạn mức hoặc quá tải tạm thời. Quý khách vui lòng thử lại sau ít phút.",
      },
      { status: 503 }
    );
  }

  if (!finalResponse.ok) {
    const errBody = (await finalResponse.json().catch(() => null)) as {
      error?: { status?: string; message?: string };
    } | null;
    const safeDetail = errBody?.error?.status || `HTTP ${finalResponse.status}`;
    console.error(
      `[chat] Gemini API failed (${safeDetail}): ${(errBody?.error?.message ?? "").slice(0, 140)}`
    );
    return NextResponse.json(
      {
        error:
          "Không thể nhận phản hồi từ Trợ lý AI lúc này. Quý khách vui lòng thử lại sau.",
      },
      { status: 502 }
    );
  }

  const payload = (await finalResponse.json().catch(() => null)) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  } | null;

  const rawText =
    payload?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("") ?? "";

  const safeReply = sanitizeModelReply(
    rawText,
    validation.message,
    collectKnownSecrets(),
    validation.rawHistoryTexts ?? []
  );

  return NextResponse.json(
    { reply: safeReply, source: "gemini" },
    { status: 200, headers: { "X-Chat-Source": "gemini" } }
  );
}

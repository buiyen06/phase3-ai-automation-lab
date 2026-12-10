import { NextRequest, NextResponse } from "next/server";
import {
  buildGroundedSystemPrompt,
  sanitizeModelReply,
  validateChatPayload,
  wrapUntrustedUserMessage,
} from "@/lib/chat-grounding";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_GEMINI_MODEL = "gemini-flash-latest";
const FALLBACK_GEMINI_MODELS = [
  "gemini-flash-latest",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
] as const;
const DEFAULT_GEMINI_BASE = "https://generativelanguage.googleapis.com";
const GEMINI_TIMEOUT_MS = 12_000;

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

  try {
    let response: Response | null = null;
    for (let idx = 0; idx < models.length; idx += 1) {
      const model = models[idx];
      const endpoint = `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: requestBody,
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
        cache: "no-store",
      });

      if (response.status === 404 && idx < models.length - 1) {
        console.warn(`[chat] Model ${model} returned HTTP 404, trying fallback`);
        continue;
      }
      break;
    }

    if (!response) {
      throw new Error("No Gemini response");
    }

    if (response.status === 429) {
      console.error("[chat] Gemini API quota limit hit (HTTP 429)");
      return NextResponse.json(
        {
          error:
            "Trợ lý AI hiện đang vượt hạn mức phục vụ tạm thời. Quý khách vui lòng thử lại sau ít phút.",
        },
        { status: 503 }
      );
    }

    if (!response.ok) {
      const errBody = (await response.json().catch(() => null)) as {
        error?: { status?: string; message?: string };
      } | null;
      const safeDetail = errBody?.error?.status || `HTTP ${response.status}`;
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

    const payload = (await response.json().catch(() => null)) as {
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

    return NextResponse.json({ reply: safeReply }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.name : "TransportError";
    console.error(`[chat] Gemini request error (${message})`);
    return NextResponse.json(
      {
        error:
          "Kết nối tới Trợ lý AI bị gián đoạn hoặc quá thời gian phản hồi. Vui lòng thử lại sau.",
      },
      { status: 503 }
    );
  }
}

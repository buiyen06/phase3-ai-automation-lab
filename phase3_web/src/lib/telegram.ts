import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import { formatBookingTime } from "@/lib/format";
import type { BookingRecord } from "@/types";

dns.setDefaultResultOrder("ipv4first");

export interface TelegramAlertResult {
  notified: boolean;
  durationMs: number;
  error?: string;
}

const DEFAULT_TELEGRAM_API_BASE = "https://api.telegram.org";
const TELEGRAM_TIMEOUT_MS = 4000;
const ipv4HttpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 8,
  family: 4,
});
const httpMockAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 4,
});

/** Escape HTML entities required by Telegram HTML parse_mode (<, >, &, "). */
export function escapeTelegramHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolveTelegramApiBase(): string {
  const raw = process.env.TELEGRAM_API_BASE_URL?.trim();
  if (!raw) {
    return DEFAULT_TELEGRAM_API_BASE;
  }
  try {
    const parsed = new URL(raw);
    const isOfficial = parsed.origin === DEFAULT_TELEGRAM_API_BASE;
    const isLocalMock =
      parsed.protocol === "http:" &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
    if (isOfficial || isLocalMock) {
      return parsed.origin;
    }
  } catch {
    // Fall back to official endpoint when override URL is invalid.
  }
  return DEFAULT_TELEGRAM_API_BASE;
}

function sanitizeLogError(error: unknown, token?: string): string {
  const rawMessage =
    error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error";
  if (!token) {
    return rawMessage;
  }
  return rawMessage.split(token).join("[REDACTED_TOKEN]");
}

/** Force IPv4 socket transport so Node fetch/undici IPv6 stalls do not break api.telegram.org. */
function postJsonIpv4(
  endpoint: string,
  payloadJson: string,
  timeoutMs: number
): Promise<{ status: number; bodyText: string }> {
  const url = new URL(endpoint);
  const isHttp = url.protocol === "http:";
  const transport = isHttp ? http : https;
  const signal = AbortSignal.timeout(timeoutMs);

  return new Promise((resolve, reject) => {
    const req = transport.request(
      url,
      {
        method: "POST",
        family: 4,
        agent: isHttp ? httpMockAgent : ipv4HttpsAgent,
        signal,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payloadJson, "utf8"),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            bodyText: Buffer.concat(chunks).toString("utf8"),
          });
        });
      }
    );
    req.on("error", reject);
    req.write(payloadJson);
    req.end();
  });
}

/** Build formatted HTML message for owner Telegram booking alert. */
export function buildTelegramBookingMessage(
  booking: BookingRecord,
  adminUrl: string
): string {
  const code = escapeTelegramHtml(booking.booking_code);
  const name = escapeTelegramHtml(booking.customer_name);
  const phone = escapeTelegramHtml(booking.phone);
  const guests = escapeTelegramHtml(String(booking.guest_count));
  const timeText = escapeTelegramHtml(formatBookingTime(booking.booking_time));
  const compactNote = booking.note.trim().slice(0, 400);
  const noteText = escapeTelegramHtml(compactNote || "Không có");
  const adminLine = /^https?:\/\//i.test(adminUrl)
    ? `<a href="${escapeTelegramHtml(adminUrl)}">Mở trang /admin</a>`
    : "Mở trang /admin";

  return [
    "<b>🔔 ĐƠN ĐẶT BÀN MỚI — BẾP NHÀ XANH</b>",
    `• <b>Mã đơn:</b> <code>${code}</code>`,
    `• <b>Khách hàng:</b> ${name}`,
    `• <b>SĐT:</b> ${phone}`,
    `• <b>Số khách:</b> ${guests} khách`,
    `• <b>Giờ đến:</b> ${timeText}`,
    `• <b>Ghi chú:</b> ${noteText}`,
    `• <b>Quản trị:</b> ${adminLine}`,
  ].join("\n");
}

/**
 * Send Telegram booking notification strictly after database persistence.
 * Never throws; always returns structured status within 4s timeout budget.
 */
export async function sendTelegramBookingAlert(
  booking: BookingRecord,
  adminUrl: string
): Promise<TelegramAlertResult> {
  const startedAt = Date.now();
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (!token || !chatId) {
    return {
      notified: false,
      durationMs: Date.now() - startedAt,
      error: "Telegram environment variables missing",
    };
  }

  const baseUrl = resolveTelegramApiBase();
  const endpoint = `${baseUrl}/bot${encodeURIComponent(token)}/sendMessage`;
  const body = JSON.stringify({
    chat_id: chatId,
    text: buildTelegramBookingMessage(booking, adminUrl),
    parse_mode: "HTML",
    disable_web_page_preview: true,
  });

  try {
    const response = await postJsonIpv4(endpoint, body, TELEGRAM_TIMEOUT_MS);
    const durationMs = Date.now() - startedAt;

    if (response.status < 200 || response.status >= 300) {
      console.error(
        `[telegram] sendMessage failed with HTTP ${response.status} in ${durationMs}ms`
      );
      return {
        notified: false,
        durationMs,
        error: `HTTP ${response.status}`,
      };
    }

    let payload: { ok?: boolean; description?: string } | null = null;
    try {
      payload = JSON.parse(response.bodyText) as {
        ok?: boolean;
        description?: string;
      };
    } catch {
      payload = null;
    }

    if (!payload?.ok) {
      console.error(
        `[telegram] API rejected payload (${payload?.description ?? "ok=false"})`
      );
      return {
        notified: false,
        durationMs,
        error: "Telegram API rejected notification",
      };
    }

    return { notified: true, durationMs };
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    console.error(
      `[telegram] transport error after ${durationMs}ms: ${sanitizeLogError(error, token)}`
    );
    return {
      notified: false,
      durationMs,
      error: "Telegram request failed or timed out",
    };
  }
}

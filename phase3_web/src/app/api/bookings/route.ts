import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  buildBookingFingerprint,
  cacheCompletedBooking,
  clearInFlightBooking,
  findInFlightBooking,
  findRecentBooking,
  findRecentDuplicateInDb,
  normalizeIdempotencyKey,
  registerInFlightBooking,
} from "@/lib/booking-dedup";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { sendTelegramBookingAlert } from "@/lib/telegram";
import { validateBookingInput } from "@/lib/validation";
import type { BookingRecord } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BOOKING_SELECT =
  "id, booking_code, customer_name, phone, guest_count, booking_time, note, status, booking_date_vn, created_at";

function generateBookingCode(): string {
  const now = new Date();
  const vnParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = vnParts.find((p) => p.type === "year")?.value ?? "2026";
  const month = vnParts.find((p) => p.type === "month")?.value ?? "01";
  const day = vnParts.find((p) => p.type === "day")?.value ?? "01";
  const randomSuffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `BNX-${year}${month}${day}-${randomSuffix}`;
}

function resolveAdminUrl(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const vercelUrl = process.env.VERCEL_URL?.trim();
  const rawOrigin =
    configured ||
    (vercelProd ? `https://${vercelProd}` : "") ||
    (vercelUrl ? `https://${vercelUrl}` : "") ||
    request.nextUrl.origin;
  try {
    const parsed = new URL(rawOrigin);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return `${parsed.origin}/admin`;
    }
  } catch {
    // Fallback below if origin cannot be resolved cleanly.
  }
  return "/admin";
}

async function insertBookingWithRetry(payload: {
  customer_name: string;
  phone: string;
  guest_count: number;
  booking_time: string;
  note: string;
}): Promise<BookingRecord> {
  const supabase = getSupabaseAdminClient();
  let lastError: { code?: string; message?: string } | null = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const bookingCode = generateBookingCode();
    const { data, error } = await supabase
      .from("demo_bookings")
      .insert({
        booking_code: bookingCode,
        customer_name: payload.customer_name,
        phone: payload.phone,
        guest_count: payload.guest_count,
        booking_time: payload.booking_time,
        note: payload.note,
        status: "new",
      })
      .select(BOOKING_SELECT)
      .single();

    if (!error && data) {
      return data as BookingRecord;
    }

    lastError = error;
    if (error?.code !== "23505") {
      break;
    }
  }

  throw new Error(lastError?.message || "Supabase booking insert failed");
}

function duplicateBookingResponse(
  booking: BookingRecord,
  serverTiming?: string
): NextResponse {
  return NextResponse.json(
    {
      booking_code: booking.booking_code,
      booking: booking,
      telegram_notified: false,
      duplicate: true,
    },
    serverTiming
      ? { status: 200, headers: { "Server-Timing": serverTiming } }
      : { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  const reqStartedAt = Date.now();
  const clientIp = getClientIp(request);
  const limitResult = checkRateLimit("bookings-create", clientIp, 10, 60_000);
  if (!limitResult.allowed) {
    return NextResponse.json(
      {
        error:
          "Bạn thao tác đặt bàn quá nhanh. Vui lòng đợi ít giây rồi thử lại.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limitResult.retryAfterSeconds) },
      }
    );
  }

  let rawBody: unknown;
  try {
    const rawText = await request.text();
    if (rawText.length > 16_384) {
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

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json(
      { error: "Dữ liệu gửi lên phải là đối tượng JSON hợp lệ." },
      { status: 400 }
    );
  }

  const validation = validateBookingInput(rawBody as Record<string, unknown>);
  if (!validation.valid || !validation.data) {
    return NextResponse.json(
      {
        error: validation.error || "Thông tin đặt bàn không hợp lệ.",
        fieldErrors: validation.fieldErrors,
      },
      { status: 400 }
    );
  }

  const verifiedPayload = validation.data;
  const idempotencyKey = normalizeIdempotencyKey(
    request.headers.get("x-idempotency-key")
  );
  const fingerprintKey = buildBookingFingerprint(
    verifiedPayload.phone,
    verifiedPayload.booking_time,
    verifiedPayload.customer_name,
    verifiedPayload.guest_count,
    verifiedPayload.note
  );
  const dedupKeys = idempotencyKey
    ? [idempotencyKey, fingerprintKey]
    : [fingerprintKey];

  const existing = findRecentBooking(dedupKeys);
  if (existing) {
    return duplicateBookingResponse(existing);
  }

  const inFlight = findInFlightBooking(dedupKeys);
  if (inFlight) {
    try {
      return duplicateBookingResponse(await inFlight);
    } catch {
      return NextResponse.json(
        {
          error:
            "Không thể lưu thông tin đặt bàn vào hệ thống. Vui lòng thử lại sau.",
        },
        { status: 503 }
      );
    }
  }

  let dbDedupMs = 0;
  let dbInsertMs = 0;
  let wasDuplicateInDb = false;

  // Register in-flight lock synchronously BEFORE any await to prevent concurrent race insertions.
  const resolveOrInsertPromise = (async (): Promise<BookingRecord> => {
    const dedupStart = Date.now();
    const dbDuplicate = await findRecentDuplicateInDb(
      getSupabaseAdminClient(),
      verifiedPayload,
      BOOKING_SELECT
    );
    dbDedupMs = Date.now() - dedupStart;
    if (dbDuplicate) {
      wasDuplicateInDb = true;
      return dbDuplicate;
    }
    const dbInsertStart = Date.now();
    const inserted = await insertBookingWithRetry(verifiedPayload);
    dbInsertMs = Date.now() - dbInsertStart;
    return inserted;
  })();

  registerInFlightBooking(dedupKeys, resolveOrInsertPromise);

  let savedBooking: BookingRecord;
  try {
    savedBooking = await resolveOrInsertPromise;
    cacheCompletedBooking(idempotencyKey, fingerprintKey, savedBooking);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Database error";
    console.error("[bookings] Failed to persist booking:", message);
    return NextResponse.json(
      {
        error:
          "Lỗi kết nối máy chủ cơ sở dữ liệu. Vui lòng thử lại sau.",
      },
      { status: 503 }
    );
  } finally {
    clearInFlightBooking(dedupKeys);
  }

  if (wasDuplicateInDb) {
    return duplicateBookingResponse(
      savedBooking,
      `db_dedup;dur=${dbDedupMs}, total;dur=${Date.now() - reqStartedAt}`
    );
  }

  let telegramNotified = false;
  let telegramMs = 0;
  const tgStart = Date.now();
  try {
    const adminUrl = resolveAdminUrl(request);
    const tgResult = await sendTelegramBookingAlert(savedBooking, adminUrl);
    telegramNotified = tgResult.notified;
    telegramMs = tgResult.durationMs;
  } catch (error) {
    telegramMs = Date.now() - tgStart;
    console.error(
      "[bookings] Unexpected error dispatching Telegram alert:",
      error instanceof Error ? error.message : "unknown"
    );
    telegramNotified = false;
  }

  const totalMs = Date.now() - reqStartedAt;
  return NextResponse.json(
    {
      booking_code: savedBooking.booking_code,
      booking: savedBooking,
      telegram_notified: telegramNotified,
    },
    {
      status: 201,
      headers: {
        "Server-Timing": `db_dedup;dur=${dbDedupMs}, db_insert;dur=${dbInsertMs}, telegram;dur=${telegramMs}, total;dur=${totalMs}`,
      },
    }
  );
}

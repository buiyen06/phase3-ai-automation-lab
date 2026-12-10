import type { BookingFormPayload, BookingStatus } from "@/types";

export type BookingField =
  | "customer_name"
  | "phone"
  | "guest_count"
  | "booking_time"
  | "note";

export type BookingFieldErrors = Partial<Record<BookingField, string>>;

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const OPENING_MINUTES = 10 * 60 + 30;
const CLOSING_MINUTES = 22 * 60 + 30;

/** Format a Date as "YYYY-MM-DDTHH:mm" in Asia/Ho_Chi_Minh timezone for datetime-local min. */
export function getCurrentVietnamDatetimeLocal(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
}

/** Normalize Vietnamese phone variants (+84, 84, dots, dashes, spaces) to 10-digit 0xxxxxxxxx. */
export function normalizePhoneVN(raw: string): string | null {
  const compact = raw.trim().replace(/[\s.\-()]+/g, "");
  if (!compact) {
    return null;
  }

  let normalized = compact;
  if (normalized.startsWith("+")) {
    normalized = normalized.slice(1);
    if (!normalized.startsWith("84")) {
      return null;
    }
    normalized = `0${normalized.slice(2)}`;
  } else if (normalized.startsWith("84")) {
    normalized = `0${normalized.slice(2)}`;
  }

  return /^0\d{9}$/.test(normalized) ? normalized : null;
}

function evaluateBookingTime(
  value: string,
  nowMs: number = Date.now()
): { ok: true } | { ok: false; error: string } {
  if (value.length > 64) {
    return { ok: false, error: "Ngày và giờ đến không hợp lệ." };
  }

  const match =
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}(?::?\d{2})?)?$/.exec(
      value
    );
  if (!match) {
    return { ok: false, error: "Ngày và giờ đến không hợp lệ." };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  const tzSuffix = match[7];

  const rawUtcCheck = new Date(
    Date.UTC(year, month - 1, day, hour, minute, second)
  );
  if (
    rawUtcCheck.getUTCFullYear() !== year ||
    rawUtcCheck.getUTCMonth() !== month - 1 ||
    rawUtcCheck.getUTCDate() !== day ||
    rawUtcCheck.getUTCHours() !== hour ||
    rawUtcCheck.getUTCMinutes() !== minute ||
    rawUtcCheck.getUTCSeconds() !== second
  ) {
    return { ok: false, error: "Ngày và giờ đến không hợp lệ." };
  }

  let utcEpochMs: number;
  let vnMinutesOfDay: number;

  if (!tzSuffix) {
    // Datetime-local input has no offset: interpret directly in Asia/Ho_Chi_Minh (UTC+7).
    utcEpochMs = Date.UTC(year, month - 1, day, hour, minute, second) - VN_OFFSET_MS;
    vnMinutesOfDay = hour * 60 + minute;
  } else {
    const isoCandidate = value
      .replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/, "$1T$2")
      .replace(/(\.\d{3})\d+/, "$1")
      .replace(/([+-]\d{2})$/, "$1:00")
      .replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
    utcEpochMs = Date.parse(isoCandidate);
    if (Number.isNaN(utcEpochMs)) {
      return { ok: false, error: "Ngày và giờ đến không hợp lệ." };
    }
    const vnView = new Date(utcEpochMs + VN_OFFSET_MS);
    vnMinutesOfDay = vnView.getUTCHours() * 60 + vnView.getUTCMinutes();
  }

  const currentMinuteMs = Math.floor(nowMs / 60_000) * 60_000;
  if (utcEpochMs < currentMinuteMs) {
    return {
      ok: false,
      error: "Không thể đặt bàn cho thời điểm trong quá khứ (theo giờ Việt Nam).",
    };
  }

  if (vnMinutesOfDay < OPENING_MINUTES || vnMinutesOfDay > CLOSING_MINUTES) {
    return {
      ok: false,
      error:
        "Nhà hàng phục vụ từ 10:30 đến 22:30. Vui lòng chọn giờ đến trong khung giờ mở cửa.",
    };
  }

  return { ok: true };
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  fieldErrors: BookingFieldErrors;
  data?: BookingFormPayload;
}

/** Validate reservation payload identically on client and server. */
export function validateBookingInput(raw: {
  customer_name?: unknown;
  phone?: unknown;
  guest_count?: unknown;
  booking_time?: unknown;
  note?: unknown;
}): ValidationResult {
  const fieldErrors: BookingFieldErrors = {};

  const customerName =
    typeof raw.customer_name === "string" ? raw.customer_name.trim() : "";
  if (customerName.length < 2) {
    fieldErrors.customer_name = "Họ tên phải có ít nhất 2 ký tự.";
  } else if (customerName.length > 120) {
    fieldErrors.customer_name = "Họ tên tối đa 120 ký tự.";
  }

  const rawPhone = typeof raw.phone === "string" ? raw.phone.trim() : "";
  const normalizedPhone = normalizePhoneVN(rawPhone);
  if (!normalizedPhone) {
    fieldErrors.phone =
      "Số điện thoại Việt Nam không hợp lệ (ví dụ: 0912345678 hoặc +84 912 345 678).";
  }

  const guestNumber =
    typeof raw.guest_count === "number"
      ? raw.guest_count
      : typeof raw.guest_count === "string" && /^\d+$/.test(raw.guest_count.trim())
        ? Number(raw.guest_count.trim())
        : NaN;
  if (!Number.isInteger(guestNumber) || guestNumber < 1 || guestNumber > 50) {
    fieldErrors.guest_count = "Số lượng khách phải là số nguyên từ 1 đến 50.";
  }

  const bookingTime =
    typeof raw.booking_time === "string" ? raw.booking_time.trim() : "";
  if (!bookingTime) {
    fieldErrors.booking_time = "Vui lòng chọn ngày và giờ đến.";
  } else {
    const timeCheck = evaluateBookingTime(bookingTime);
    if (!timeCheck.ok) {
      fieldErrors.booking_time = timeCheck.error;
    }
  }

  const note = typeof raw.note === "string" ? raw.note.trim().slice(0, 500) : "";

  const firstError =
    fieldErrors.customer_name ||
    fieldErrors.phone ||
    fieldErrors.guest_count ||
    fieldErrors.booking_time;

  if (firstError || !normalizedPhone) {
    return {
      valid: false,
      error: firstError || "Thông tin đặt bàn chưa hợp lệ.",
      fieldErrors,
    };
  }

  return {
    valid: true,
    fieldErrors: {},
    data: {
      customer_name: customerName,
      phone: normalizedPhone,
      guest_count: guestNumber,
      booking_time: bookingTime,
      note,
    },
  };
}

export const ALLOWED_BOOKING_STATUSES: readonly BookingStatus[] = [
  "new",
  "confirmed",
  "cancelled",
] as const;

export function isValidBookingStatus(value: unknown): value is BookingStatus {
  return (
    typeof value === "string" &&
    (ALLOWED_BOOKING_STATUSES as readonly string[]).includes(value)
  );
}

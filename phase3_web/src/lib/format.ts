import type { BookingRecord, BookingStatus } from "@/types";

const vndFormatter = new Intl.NumberFormat("vi-VN");

/** Format a positive integer amount in VND as e.g. "285.000₫". */
export function formatVnd(amount: number): string {
  return `${vndFormatter.format(amount)}₫`;
}

/** Normalize Vietnamese text for accent-insensitive search ("lau ga" -> "Lẩu Gà"). */
export function normalizeVietnameseText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Format a 10-digit Vietnamese phone string for display (e.g. "0912 345 678"). */
export function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return phone;
}

const VN_BOOKING_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
};

function isValidCalendarParts(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number
): boolean {
  const utcDate = new Date(
    Date.UTC(year, month - 1, day, hour, minute, second)
  );
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day &&
    utcDate.getUTCHours() === hour &&
    utcDate.getUTCMinutes() === minute &&
    utcDate.getUTCSeconds() === second
  );
}

/**
 * Format ISO/datetime-local strings concisely for Vietnamese dining UI.
 * Avoids passing space-separated "YYYY-MM-DD HH:mm" directly to `new Date()`,
 * which returns Invalid Date in Safari/WebKit.
 */
export function formatBookingTime(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  const localMatch =
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/.exec(
      trimmed
    );
  if (localMatch) {
    const year = Number(localMatch[1]);
    const month = Number(localMatch[2]);
    const day = Number(localMatch[3]);
    const hour = Number(localMatch[4]);
    const minute = Number(localMatch[5]);
    const second = localMatch[6] ? Number(localMatch[6]) : 0;

    if (!isValidCalendarParts(year, month, day, hour, minute, second)) {
      return trimmed;
    }

    const utcDate = new Date(
      Date.UTC(year, month - 1, day, hour, minute, second)
    );
    return new Intl.DateTimeFormat("vi-VN", {
      ...VN_BOOKING_TIME_OPTIONS,
      timeZone: "UTC",
    }).format(utcDate);
  }

  const isoParts =
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(?:Z|[+-]\d{2}(?::?\d{2})?)?$/.exec(
      trimmed
    );
  if (
    isoParts &&
    !isValidCalendarParts(
      Number(isoParts[1]),
      Number(isoParts[2]),
      Number(isoParts[3]),
      Number(isoParts[4]),
      Number(isoParts[5]),
      isoParts[6] ? Number(isoParts[6]) : 0
    )
  ) {
    return trimmed;
  }

  const isoCandidate = trimmed
    .replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/, "$1T$2")
    .replace(/(\.\d{3})\d+/, "$1")
    .replace(/([+-]\d{2})$/, "$1:00");
  const parsed = new Date(isoCandidate);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }

  return new Intl.DateTimeFormat("vi-VN", {
    ...VN_BOOKING_TIME_OPTIONS,
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(parsed);
}

/** Optimize Unsplash image URLs for faster mobile/desktop delivery without altering SSOT JSON. */
export function buildDishImageSrc(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return "";
  }
  if (trimmed.includes("images.unsplash.com") && !trimmed.includes("?")) {
    return `${trimmed}?auto=format&fit=crop&w=900&q=80`;
  }
  return trimmed;
}

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  new: "Mới",
  confirmed: "Đã xác nhận",
  cancelled: "Đã hủy",
};

/** Escape a CSV cell value safely for Excel (quotes + formula injection guard). */
export function escapeCsvCell(
  value: string | number | null | undefined
): string {
  const raw = String(value ?? "");
  const needsFormulaGuard =
    /^[\t\r\n=+\-@]/.test(raw) || /^[=+\-@]/.test(raw.trimStart());
  const neutralized = needsFormulaGuard ? `'${raw}` : raw;
  if (/[",\r\n\t]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/** Build an Excel-compatible UTF-8 BOM CSV string from filtered booking rows. */
export function buildBookingsCsv(bookings: BookingRecord[]): string {
  const headers = [
    "Mã đơn",
    "Khách hàng",
    "SĐT",
    "Số khách",
    "Giờ đến",
    "Ghi chú",
    "Trạng thái",
  ];
  const rows = bookings.map((item) => [
    item.booking_code,
    item.customer_name,
    item.phone,
    item.guest_count,
    formatBookingTime(item.booking_time),
    item.note || "",
    BOOKING_STATUS_LABEL[item.status] ?? item.status,
  ]);
  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(","));
  return `\uFEFF${lines.join("\r\n")}`;
}

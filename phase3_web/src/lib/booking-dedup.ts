import type { BookingRecord } from "@/types";

interface CompletedBookingEntry {
  booking: BookingRecord;
  expiresAt: number;
}

const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;
const FINGERPRINT_TTL_MS = 15 * 1000;
const MAX_ENTRIES = 1000;

const completedByKey = new Map<string, CompletedBookingEntry>();
const inFlightByKey = new Map<string, Promise<BookingRecord>>();

function pruneCompleted(now: number): void {
  if (completedByKey.size < MAX_ENTRIES) {
    return;
  }
  for (const [key, entry] of completedByKey) {
    if (entry.expiresAt <= now) {
      completedByKey.delete(key);
    }
  }
  while (completedByKey.size >= MAX_ENTRIES) {
    const oldest = completedByKey.keys().next().value;
    if (!oldest) {
      break;
    }
    completedByKey.delete(oldest);
  }
}

export function buildBookingFingerprint(
  phone: string,
  bookingTime: string,
  customerName: string,
  guestCount: number,
  note: string
): string {
  const normName = customerName.trim().replace(/\s+/g, " ").toLowerCase();
  const normNote = note.trim().replace(/\s+/g, " ").toLowerCase();
  return `fp:${phone}|${bookingTime.trim()}|${guestCount}|${normName}|${normNote}`;
}

export function normalizeIdempotencyKey(rawKey: string | null): string | null {
  if (!rawKey) {
    return null;
  }
  const cleaned = rawKey.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 96);
  return cleaned.length >= 8 ? `idem:${cleaned}` : null;
}

/** Look up an already-committed booking by idempotency key or short-window fingerprint. */
export function findRecentBooking(keys: string[]): BookingRecord | null {
  const now = Date.now();
  for (const key of keys) {
    const entry = completedByKey.get(key);
    if (entry && entry.expiresAt > now) {
      return entry.booking;
    }
  }
  return null;
}

/** Look up an active in-flight booking creation promise to prevent concurrent duplicates. */
export function findInFlightBooking(
  keys: string[]
): Promise<BookingRecord> | null {
  for (const key of keys) {
    const pending = inFlightByKey.get(key);
    if (pending) {
      return pending;
    }
  }
  return null;
}

export function registerInFlightBooking(
  keys: string[],
  promise: Promise<BookingRecord>
): void {
  for (const key of keys) {
    inFlightByKey.set(key, promise);
  }
}

export function clearInFlightBooking(keys: string[]): void {
  for (const key of keys) {
    inFlightByKey.delete(key);
  }
}

export function cacheCompletedBooking(
  idempotencyKey: string | null,
  fingerprintKey: string,
  booking: BookingRecord
): void {
  const now = Date.now();
  pruneCompleted(now);
  if (idempotencyKey) {
    completedByKey.set(idempotencyKey, {
      booking,
      expiresAt: now + IDEMPOTENCY_TTL_MS,
    });
  }
  completedByKey.set(fingerprintKey, {
    booking,
    expiresAt: now + FINGERPRINT_TTL_MS,
  });
}

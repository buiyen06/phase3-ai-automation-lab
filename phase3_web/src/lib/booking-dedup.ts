import type { SupabaseClient } from "@supabase/supabase-js";
import type { BookingFormPayload, BookingRecord } from "@/types";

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

function normalizeTimeComparable(value: string): string {
  const trimmed = value.trim();
  const hasOffset = /(Z|[+-]\d{2}(?::?\d{2})?)$/i.test(trimmed);
  const candidate = hasOffset
    ? trimmed
    : trimmed.replace(" ", "T") + "+07:00";
  const ms = Date.parse(candidate);
  return Number.isFinite(ms) ? String(ms) : trimmed;
}

/**
 * Fallback cross-instance deduplication query against Supabase `demo_bookings`
 * when warm RAM cache misses (e.g., concurrent requests across separate serverless instances).
 */
export async function findRecentDuplicateInDb(
  supabase: SupabaseClient,
  payload: BookingFormPayload,
  selectColumns: string,
  windowMs: number = 15_000
): Promise<BookingRecord | null> {
  try {
    const cutoffIso = new Date(Date.now() - windowMs).toISOString();
    const { data, error } = await supabase
      .from("demo_bookings")
      .select(selectColumns)
      .eq("phone", payload.phone)
      .gte("created_at", cutoffIso)
      .order("created_at", { ascending: false })
      .limit(8);

    if (error || !Array.isArray(data)) {
      return null;
    }

    const expectedFp = buildBookingFingerprint(
      payload.phone,
      normalizeTimeComparable(payload.booking_time),
      payload.customer_name,
      payload.guest_count,
      payload.note
    );

    const rows = data as unknown as BookingRecord[];
    for (const row of rows) {
      if (!row || typeof row !== "object") {
        continue;
      }
      const createdMs = Date.parse(String(row.created_at ?? ""));
      if (Number.isFinite(createdMs) && Date.now() - createdMs > windowMs) {
        continue;
      }
      const rowFp = buildBookingFingerprint(
        String(row.phone ?? ""),
        normalizeTimeComparable(String(row.booking_time ?? "")),
        String(row.customer_name ?? ""),
        Number(row.guest_count ?? 0),
        String(row.note ?? "")
      );
      if (rowFp === expectedFp) {
        return row;
      }
    }
  } catch {
    // Never block legitimate booking insertion if dedup lookup encounters transient errors.
  }
  return null;
}

import type { NextRequest } from "next/server";

interface RateBucket {
  count: number;
  resetAt: number;
}

interface LockoutRecord {
  failures: number;
  lockedUntil: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const MAX_BUCKETS = 2000;
const rateBuckets = new Map<string, RateBucket>();
const adminLockouts = new Map<string, LockoutRecord>();

const ADMIN_MAX_FAILURES = 5;
const ADMIN_LOCKOUT_MS = 5 * 60 * 1000;

/** Extract caller IP address cleanly, preferring trusted edge headers over raw XFF. */
export function getClientIp(request: NextRequest | Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp) {
    return vercelIp.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp.slice(0, 64);
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first.slice(0, 64);
    }
  }
  return "local-client";
}

function pruneExpiredBuckets(now: number): void {
  if (rateBuckets.size < MAX_BUCKETS) {
    return;
  }
  for (const [key, bucket] of rateBuckets) {
    if (bucket.resetAt <= now) {
      rateBuckets.delete(key);
    }
  }
  while (rateBuckets.size >= MAX_BUCKETS) {
    const oldestKey = rateBuckets.keys().next().value;
    if (!oldestKey) {
      break;
    }
    rateBuckets.delete(oldestKey);
  }
}

/** Fixed-window per-instance rate limiter suitable for API abuse throttling in Sandbox. */
export function checkRateLimit(
  namespace: string,
  clientKey: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  pruneExpiredBuckets(now);

  const key = `${namespace}:${clientKey}`;
  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  current.count += 1;
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((current.resetAt - now) / 1000)
  );
  if (current.count > limit) {
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    retryAfterSeconds,
  };
}

/** Check whether an IP is temporarily locked out after repeated bad Admin PIN attempts. */
export function checkAdminLockout(clientIp: string): {
  locked: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const entry = adminLockouts.get(clientIp);
  if (!entry) {
    return { locked: false, retryAfterSeconds: 0 };
  }
  if (entry.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
    };
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    adminLockouts.delete(clientIp);
  }
  return { locked: false, retryAfterSeconds: 0 };
}

/** Increment failure count for an IP and engage lockout once threshold is reached. */
export function recordAdminFailure(clientIp: string): void {
  if (adminLockouts.size >= MAX_BUCKETS) {
    adminLockouts.clear();
  }
  const current = adminLockouts.get(clientIp) ?? {
    failures: 0,
    lockedUntil: 0,
  };
  const nextFailures = current.failures + 1;
  adminLockouts.set(clientIp, {
    failures: nextFailures,
    lockedUntil:
      nextFailures >= ADMIN_MAX_FAILURES ? Date.now() + ADMIN_LOCKOUT_MS : 0,
  });
}

/** Reset failure tracking after successful Admin authentication. */
export function clearAdminFailures(clientIp: string): void {
  adminLockouts.delete(clientIp);
}

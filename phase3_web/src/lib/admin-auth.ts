import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  checkAdminLockout,
  checkRateLimit,
  clearAdminFailures,
  getClientIp,
  recordAdminFailure,
} from "@/lib/rate-limit";

const HMAC_PURPOSE_KEY = "bep-nha-xanh-admin-pin-v1";

function hashPin(value: string): Buffer {
  return crypto.createHmac("sha256", HMAC_PURPOSE_KEY).update(value).digest();
}

export function verifyPinConstantTime(providedPin: string, expectedPin: string): boolean {
  if (!providedPin || !expectedPin) {
    return false;
  }
  const providedDigest = hashPin(providedPin);
  const expectedDigest = hashPin(expectedPin);
  return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

/**
 * Authorize admin request using constant-time HMAC comparison, rate limiting,
 * and temporary IP lockout after repeated invalid PIN attempts.
 */
export function authorizeAdminRequest(
  request: NextRequest
): NextResponse | null {
  const clientIp = getClientIp(request);

  const lockout = checkAdminLockout(clientIp);
  if (lockout.locked) {
    return NextResponse.json(
      {
        error:
          "Nhập sai mã PIN quá nhiều lần. Vui lòng thử lại sau ít phút.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(lockout.retryAfterSeconds) },
      }
    );
  }

  const rate = checkRateLimit("admin-bookings", clientIp, 40, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Thao tác quản trị quá nhanh. Vui lòng thử lại sau." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  const expectedPin = process.env.ADMIN_PIN?.trim();
  if (!expectedPin) {
    return NextResponse.json(
      { error: "Hệ thống chưa cấu hình ADMIN_PIN trên máy chủ." },
      { status: 503 }
    );
  }

  const providedPin = request.headers.get("x-admin-pin")?.trim() ?? "";
  if (!verifyPinConstantTime(providedPin, expectedPin)) {
    recordAdminFailure(clientIp);
    return NextResponse.json(
      { error: "Mã PIN quản trị không chính xác." },
      { status: 401 }
    );
  }

  clearAdminFailures(clientIp);
  return null;
}

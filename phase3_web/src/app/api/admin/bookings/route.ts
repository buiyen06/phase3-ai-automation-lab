import { NextRequest, NextResponse } from "next/server";
import { authorizeAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { isValidBookingStatus } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BOOKING_SELECT =
  "id, booking_code, customer_name, phone, guest_count, booking_time, note, status, booking_date_vn, created_at";

export async function GET(request: NextRequest) {
  const denied = authorizeAdminRequest(request);
  if (denied) {
    return denied;
  }

  const statusFilter = request.nextUrl.searchParams.get("status")?.trim();
  if (
    statusFilter &&
    statusFilter !== "all" &&
    !isValidBookingStatus(statusFilter)
  ) {
    return NextResponse.json(
      { error: "Bộ lọc trạng thái đặt bàn không hợp lệ." },
      { status: 400 }
    );
  }

  try {
    const supabase = getSupabaseAdminClient();
    let query = supabase
      .from("demo_bookings")
      .select(BOOKING_SELECT)
      .order("created_at", { ascending: false });

    if (statusFilter && statusFilter !== "all") {
      query = query.eq("status", statusFilter);
    }

    const { data, error } = await query;
    if (error) {
      console.error("[admin/bookings] GET error:", error.message);
      return NextResponse.json(
        { error: "Không thể tải danh sách đặt bàn từ Supabase." },
        { status: 503 }
      );
    }

    return NextResponse.json({ bookings: data ?? [] }, { status: 200 });
  } catch (error) {
    console.error(
      "[admin/bookings] GET unexpected:",
      error instanceof Error ? error.message : "unknown"
    );
    return NextResponse.json(
      { error: "Lỗi kết nối máy chủ cơ sở dữ liệu." },
      { status: 503 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const denied = authorizeAdminRequest(request);
  if (denied) {
    return denied;
  }

  let body: { id?: unknown; status?: unknown };
  try {
    body = (await request.json()) as { id?: unknown; status?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu cập nhật không đúng định dạng JSON." },
      { status: 400 }
    );
  }

  const rawId = body.id;
  let numericId = NaN;
  if (typeof rawId === "number") {
    numericId = Number.isInteger(rawId) && rawId > 0 ? rawId : NaN;
  } else if (typeof rawId === "string" && /^\d+$/.test(rawId.trim())) {
    const parsed = Number(rawId.trim());
    numericId = Number.isSafeInteger(parsed) && parsed > 0 ? parsed : NaN;
  }

  if (!Number.isFinite(numericId)) {
    return NextResponse.json(
      { error: "Mã định danh đơn đặt bàn không hợp lệ." },
      { status: 400 }
    );
  }

  if (typeof body.status !== "string" || !isValidBookingStatus(body.status)) {
    return NextResponse.json(
      { error: "Trạng thái cập nhật không hợp lệ." },
      { status: 400 }
    );
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("demo_bookings")
      .update({ status: body.status })
      .eq("id", numericId)
      .select(BOOKING_SELECT)
      .maybeSingle();

    if (error) {
      console.error("[admin/bookings] PATCH error:", error.message);
      return NextResponse.json(
        { error: "Không thể cập nhật trạng thái vào Supabase." },
        { status: 503 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Không tìm thấy đơn đặt bàn cần cập nhật." },
        { status: 404 }
      );
    }

    return NextResponse.json({ booking: data }, { status: 200 });
  } catch (error) {
    console.error(
      "[admin/bookings] PATCH unexpected:",
      error instanceof Error ? error.message : "unknown"
    );
    return NextResponse.json(
      { error: "Lỗi kết nối máy chủ cơ sở dữ liệu." },
      { status: 503 }
    );
  }
}

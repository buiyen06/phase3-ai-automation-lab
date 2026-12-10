"use client";

import { CheckCircle2 } from "lucide-react";
import { formatBookingTime } from "@/lib/format";
import type { BookingRecord } from "@/types";

interface BookingSuccessViewProps {
  booking: BookingRecord;
  telegramNotified?: boolean | null;
  onClose: () => void;
}

export function BookingSuccessView({
  booking,
  telegramNotified = null,
  onClose,
}: BookingSuccessViewProps) {
  return (
    <div className="mt-6 space-y-5">
      <div
        role="status"
        className="rounded-xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-950"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700"
            aria-hidden="true"
          />
          <div>
            <h3 className="text-base font-semibold">Đặt bàn thành công</h3>
            <p className="mt-1 text-sm text-emerald-900">
              Mã đặt bàn của quý khách là{" "}
              <span className="font-mono text-base font-bold tracking-wide text-[#173D2B]">
                {booking.booking_code}
              </span>
            </p>
            {telegramNotified !== null && (
              <p className="mt-1.5 text-xs text-emerald-800">
                {telegramNotified
                  ? "Đã gửi thông báo tức thì tới bộ phận lễ tân."
                  : "Đơn đã được ghi nhận vào hệ thống; lễ tân sẽ xác nhận trực tiếp từ trang quản trị."}
              </p>
            )}
          </div>
        </div>
      </div>

      <dl className="space-y-2.5 rounded-xl border border-[#E3DDD0] bg-white p-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-[#526258]">Khách hàng</dt>
          <dd className="font-medium text-[#17271E]">
            {booking.customer_name}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-[#526258]">Số điện thoại</dt>
          <dd className="font-medium text-[#17271E]">{booking.phone}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-[#526258]">Số lượng khách</dt>
          <dd className="font-medium text-[#17271E]">
            {booking.guest_count} khách
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-[#526258]">Giờ đến</dt>
          <dd className="font-medium text-[#17271E]">
            {formatBookingTime(booking.booking_time)}
          </dd>
        </div>
        {booking.note && (
          <div className="flex justify-between gap-4 border-t border-[#EFEAE0] pt-2">
            <dt className="shrink-0 text-[#526258]">Ghi chú</dt>
            <dd className="text-right font-medium text-[#17271E]">
              {booking.note}
            </dd>
          </div>
        )}
      </dl>

      <button
        type="button"
        onClick={onClose}
        className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-xl bg-[#173D2B] px-5 py-2.5 text-base font-medium text-[#FAF8F2] transition-colors hover:bg-[#102B1E]"
      >
        Hoàn tất
      </button>
    </div>
  );
}

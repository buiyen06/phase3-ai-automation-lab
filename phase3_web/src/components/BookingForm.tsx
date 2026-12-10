"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, CalendarCheck, Loader2 } from "lucide-react";
import {
  getCurrentVietnamDatetimeLocal,
  type BookingFieldErrors,
} from "@/lib/validation";

interface BookingFormProps {
  customerName: string;
  phone: string;
  guestCount: string;
  bookingTime: string;
  note: string;
  fieldErrors: BookingFieldErrors;
  submitError: string | null;
  isSubmitting: boolean;
  onCustomerNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onGuestCountChange: (value: string) => void;
  onBookingTimeChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function BookingForm({
  customerName,
  phone,
  guestCount,
  bookingTime,
  note,
  fieldErrors,
  submitError,
  isSubmitting,
  onCustomerNameChange,
  onPhoneChange,
  onGuestCountChange,
  onBookingTimeChange,
  onNoteChange,
  onSubmit,
}: BookingFormProps) {
  const [minBookingTime] = useState(() => getCurrentVietnamDatetimeLocal());

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-900"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
            aria-hidden="true"
          />
          <span>{submitError}</span>
        </div>
      )}

      <div>
        <label
          htmlFor="booking-customer-name"
          className="mb-1.5 block text-sm font-medium text-[#17271E]"
        >
          Họ và tên <span className="text-red-700">*</span>
        </label>
        <input
          id="booking-customer-name"
          name="customer_name"
          type="text"
          required
          aria-invalid={Boolean(fieldErrors.customer_name)}
          value={customerName}
          onChange={(e) => onCustomerNameChange(e.target.value)}
          placeholder="Nguyễn Minh Anh"
          className="min-h-[46px] w-full rounded-xl border border-[#D8D0C1] bg-white px-3.5 py-2.5 text-base text-[#17271E] placeholder:text-[#8A948D] focus:border-[#173D2B] focus:outline-none"
        />
        {fieldErrors.customer_name && (
          <p className="mt-1 text-xs text-red-700">
            {fieldErrors.customer_name}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="booking-phone"
            className="mb-1.5 block text-sm font-medium text-[#17271E]"
          >
            Số điện thoại <span className="text-red-700">*</span>
          </label>
          <input
            id="booking-phone"
            name="phone"
            type="tel"
            required
            aria-invalid={Boolean(fieldErrors.phone)}
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            placeholder="0912 345 678"
            className="min-h-[46px] w-full rounded-xl border border-[#D8D0C1] bg-white px-3.5 py-2.5 text-base text-[#17271E] placeholder:text-[#8A948D] focus:border-[#173D2B] focus:outline-none"
          />
          {fieldErrors.phone && (
            <p className="mt-1 text-xs text-red-700">{fieldErrors.phone}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="booking-guest-count"
            className="mb-1.5 block text-sm font-medium text-[#17271E]"
          >
            Số lượng khách <span className="text-red-700">*</span>
          </label>
          <input
            id="booking-guest-count"
            name="guest_count"
            type="number"
            min={1}
            max={50}
            step={1}
            required
            aria-invalid={Boolean(fieldErrors.guest_count)}
            value={guestCount}
            onChange={(e) => onGuestCountChange(e.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-[#D8D0C1] bg-white px-3.5 py-2.5 text-base text-[#17271E] focus:border-[#173D2B] focus:outline-none"
          />
          {fieldErrors.guest_count && (
            <p className="mt-1 text-xs text-red-700">
              {fieldErrors.guest_count}
            </p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="booking-time"
          className="mb-1.5 block text-sm font-medium text-[#17271E]"
        >
          Ngày và giờ đến <span className="text-red-700">*</span>
        </label>
        <input
          id="booking-time"
          name="booking_time"
          type="datetime-local"
          min={minBookingTime}
          required
          aria-invalid={Boolean(fieldErrors.booking_time)}
          value={bookingTime}
          onChange={(e) => onBookingTimeChange(e.target.value)}
          className="min-h-[46px] w-full rounded-xl border border-[#D8D0C1] bg-white px-3.5 py-2.5 text-base text-[#17271E] focus:border-[#173D2B] focus:outline-none"
        />
        <p className="mt-1 text-xs text-[#526258]">
          Khung giờ phục vụ: 10:30 – 22:30 hàng ngày (giờ Việt Nam)
        </p>
        {fieldErrors.booking_time && (
          <p className="mt-1 text-xs text-red-700">
            {fieldErrors.booking_time}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="booking-note"
          className="mb-1.5 block text-sm font-medium text-[#17271E]"
        >
          Ghi chú (tùy chọn)
        </label>
        <textarea
          id="booking-note"
          name="note"
          rows={3}
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
          placeholder="Món muốn chuẩn bị trước, khu vực bàn yên tĩnh..."
          className="w-full rounded-xl border border-[#D8D0C1] bg-white px-3.5 py-2.5 text-base text-[#17271E] placeholder:text-[#8A948D] focus:border-[#173D2B] focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#173D2B] px-5 py-3 text-base font-medium text-[#FAF8F2] transition-colors hover:bg-[#102B1E] disabled:cursor-not-allowed disabled:opacity-65"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Đang gửi...</span>
          </>
        ) : (
          <>
            <CalendarCheck
              className="h-4 w-4 text-[#C5A572]"
              aria-hidden="true"
            />
            <span>Xác nhận đặt bàn</span>
          </>
        )}
      </button>
    </form>
  );
}
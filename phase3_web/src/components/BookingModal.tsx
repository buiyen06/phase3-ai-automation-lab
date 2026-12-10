"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import {
  validateBookingInput,
  type BookingFieldErrors,
} from "@/lib/validation";
import type { BookingRecord } from "@/types";
import { BookingForm } from "./BookingForm";
import { BookingSuccessView } from "./BookingSuccessView";

interface BookingModalProps {
  initialNote: string;
  onClose: () => void;
}

export function BookingModal({ initialNote, onClose }: BookingModalProps) {
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [guestCount, setGuestCount] = useState("2");
  const [bookingTime, setBookingTime] = useState("");
  const [note, setNote] = useState(initialNote);

  const [fieldErrors, setFieldErrors] = useState<BookingFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(
    null
  );
  const [telegramNotified, setTelegramNotified] = useState<boolean | null>(null);

  // Synchronous lock prevents duplicate requests when user clicks rapidly in one tick.
  const submittingRef = useRef(false);
  const idempotencyRef = useRef<{ key: string; signature: string } | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    setSubmitError(null);
    const validation = validateBookingInput({
      customer_name: customerName,
      phone,
      guest_count: guestCount,
      booking_time: bookingTime,
      note,
    });

    if (!validation.valid || !validation.data) {
      setFieldErrors(validation.fieldErrors);
      setSubmitError(validation.error ?? "Vui lòng kiểm tra lại thông tin.");
      return;
    }

    const payloadSignature = JSON.stringify(validation.data);
    if (!idempotencyRef.current || idempotencyRef.current.signature !== payloadSignature) {
      const nextKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      idempotencyRef.current = { key: nextKey, signature: payloadSignature };
    }

    setFieldErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Idempotency-Key": idempotencyRef.current.key,
        },
        body: payloadSignature,
      });

      const payload = (await response.json().catch(() => null)) as {
        booking_code?: string;
        booking?: BookingRecord;
        telegram_notified?: boolean;
        duplicate?: boolean;
        error?: string;
      } | null;

      if (
        (response.status === 201 || (response.status === 200 && payload?.duplicate)) &&
        payload?.booking_code &&
        payload?.booking
      ) {
        setTelegramNotified(
          typeof payload.telegram_notified === "boolean"
            ? payload.telegram_notified
            : null
        );
        setConfirmedBooking(payload.booking);
        idempotencyRef.current = null;
        return;
      }

      if (response.status >= 400 && response.status < 500) {
        idempotencyRef.current = null;
      }

      setSubmitError(
        payload?.error ||
          "Không thể ghi nhận đặt bàn lúc này. Vui lòng thử lại sau."
      );
    } catch {
      setSubmitError(
        "Mất kết nối mạng hoặc máy chủ không phản hồi. Thông tin của bạn vẫn được giữ nguyên, vui lòng thử lại."
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#102B1E]/65 p-4 backdrop-blur-xs"
    >
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E3DDD0] bg-[#FAF8F2] p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại đặt bàn"
          className="absolute right-4 top-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#E3DDD0] bg-white text-[#17271E] transition-colors hover:border-[#173D2B] hover:bg-[#F3EFE4]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="pr-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#879B70]">
            Đặt bàn trực tuyến
          </p>
          <h2
            id="booking-modal-title"
            className="mt-1 font-serif text-2xl font-semibold text-[#173D2B]"
          >
            Giữ chỗ tại Bếp Nhà Xanh
          </h2>
        </div>

        {confirmedBooking ? (
          <BookingSuccessView
            booking={confirmedBooking}
            telegramNotified={telegramNotified}
            onClose={onClose}
          />
        ) : (
          <BookingForm
            customerName={customerName}
            phone={phone}
            guestCount={guestCount}
            bookingTime={bookingTime}
            note={note}
            fieldErrors={fieldErrors}
            submitError={submitError}
            isSubmitting={isSubmitting}
            onCustomerNameChange={setCustomerName}
            onPhoneChange={setPhone}
            onGuestCountChange={setGuestCount}
            onBookingTimeChange={setBookingTime}
            onNoteChange={setNote}
            onSubmit={handleSubmit}
          />
        )}
      </div>
    </div>
  );
}

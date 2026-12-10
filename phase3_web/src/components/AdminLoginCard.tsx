"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Loader2, LockKeyhole } from "lucide-react";

interface AdminLoginCardProps {
  onAuthenticated: (pin: string) => Promise<boolean>;
  authError: string | null;
}

export function AdminLoginCard({
  onAuthenticated,
  authError,
}: AdminLoginCardProps) {
  const [pinInput, setPinInput] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pinInput.trim() || isVerifying) {
      return;
    }
    setIsVerifying(true);
    try {
      await onAuthenticated(pinInput.trim());
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F2] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-[#E3DDD0] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#526258] transition-colors hover:text-[#173D2B]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Trang chủ</span>
          </Link>
          <span className="rounded-full border border-[#C5A572]/50 bg-[#F3EFE4] px-3 py-1 text-xs font-medium text-[#173D2B]">
            Vận hành Bếp Nhà Xanh
          </span>
        </div>

        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#173D2B] text-[#FAF8F2]">
          <LockKeyhole className="h-5 w-5 text-[#C5A572]" aria-hidden="true" />
        </div>

        <h1 className="mt-4 font-serif text-2xl font-semibold text-[#173D2B]">
          Xác thực quản trị viên
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#526258]">
          Nhập mã PIN quản trị để truy cập danh sách đặt bàn và cập nhật trạng
          thái vận hành.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <span>{authError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="admin-pin-input"
              className="mb-1.5 block text-sm font-medium text-[#17271E]"
            >
              Mã PIN truy cập
            </label>
            <input
              id="admin-pin-input"
              name="admin_pin"
              type="password"
              autoComplete="current-password"
              required
              value={pinInput}
              onChange={(event) => setPinInput(event.target.value)}
              placeholder="Nhập mã PIN"
              className="min-h-[46px] w-full rounded-xl border border-[#D8D0C1] bg-[#FAF8F2] px-3.5 py-2.5 text-base text-[#17271E] placeholder:text-[#8A948D] focus:border-[#173D2B] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isVerifying || !pinInput.trim()}
            className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#173D2B] px-5 py-2.5 text-base font-medium text-[#FAF8F2] transition-colors hover:bg-[#102B1E] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isVerifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Đang xác thực...</span>
              </>
            ) : (
              <span>Đăng nhập quản trị</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

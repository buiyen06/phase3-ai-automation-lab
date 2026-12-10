"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Download,
  Inbox,
  LogOut,
  RefreshCw,
} from "lucide-react";
import {
  buildBookingsCsv,
} from "@/lib/format";
import type { BookingRecord, BookingStatus } from "@/types";
import { AdminBookingsTable } from "./AdminBookingsTable";

export type AdminFilterStatus = "all" | BookingStatus;

interface AdminDashboardProps {
  bookings: BookingRecord[];
  allCounts: Record<AdminFilterStatus, number>;
  activeFilter: AdminFilterStatus;
  onFilterChange: (status: AdminFilterStatus) => void;
  onStatusUpdate: (id: number, nextStatus: BookingStatus) => Promise<void>;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
  isLoading: boolean;
  updatingIds: number[];
  errorMessage: string | null;
}

const FILTER_TABS: { key: AdminFilterStatus; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "new", label: "Mới" },
  { key: "confirmed", label: "Đã xác nhận" },
  { key: "cancelled", label: "Đã hủy" },
];

export function AdminDashboard({
  bookings,
  allCounts,
  activeFilter,
  onFilterChange,
  onStatusUpdate,
  onRefresh,
  onLogout,
  isLoading,
  updatingIds,
  errorMessage,
}: AdminDashboardProps) {
  const isExportDisabled =
    isLoading || updatingIds.length > 0 || bookings.length === 0;

  const handleExportCsv = () => {
    if (isExportDisabled) {
      return;
    }
    const csvContent = buildBookingsCsv(bookings);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const todayVn = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const link = document.createElement("a");
    link.href = url;
    link.download = `bookings_${todayVn}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F2] text-[#17271E]">
      <header className="border-b border-[#E3DDD0] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E3DDD0] px-3 py-1.5 text-sm font-medium text-[#173D2B] transition-colors hover:bg-[#F3EFE4]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Trang chủ</span>
            </Link>
            <div>
              <h1 className="font-serif text-xl font-semibold text-[#173D2B] sm:text-2xl">
                Quản trị Đặt bàn
              </h1>
              <p className="text-xs text-[#526258]">Vận hành Bếp Nhà Xanh</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={isLoading}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#D8D0C1] bg-white px-3.5 py-2 text-sm font-medium text-[#17271E] transition-colors hover:bg-[#F3EFE4] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Làm mới</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isExportDisabled}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#173D2B] px-4 py-2 text-sm font-medium text-[#FAF8F2] transition-colors hover:bg-[#102B1E] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-[#C5A572]" aria-hidden="true" />
              <span>Xuất CSV</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-900 transition-colors hover:bg-red-100"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <section
          aria-label="Tổng quan trạng thái đặt bàn"
          className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        >
          {FILTER_TABS.map((tab) => (
            <div
              key={tab.key}
              className="rounded-xl border border-[#E3DDD0] bg-white p-4"
            >
              <p className="text-xs font-medium uppercase tracking-wider text-[#879B70]">
                {tab.label}
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-[#173D2B]">
                {allCounts[tab.key]}
              </p>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-[#E3DDD0] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE0] px-4 py-4 sm:px-6">
            <div
              role="group"
              aria-label="Lọc đơn theo trạng thái"
              className="flex flex-wrap gap-2"
            >
              {FILTER_TABS.map((tab) => {
                const isActive = activeFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onFilterChange(tab.key)}
                    className={`min-h-[40px] cursor-pointer rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "border-[#173D2B] bg-[#173D2B] text-[#FAF8F2]"
                        : "border-[#E3DDD0] bg-[#FAF8F2] text-[#17271E] hover:border-[#879B70]"
                    }`}
                  >
                    {tab.label} ({allCounts[tab.key]})
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#526258]">
              {isLoading
                ? "Đang tải danh sách đơn..."
                : `Đang hiển thị ${bookings.length} đơn`}
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="m-4 flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-900"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          {isLoading ? (
            <div
              role="status"
              aria-label="Đang tải danh sách đơn đặt bàn"
              className="space-y-3 p-6"
            >
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-12 w-full animate-pulse rounded-lg bg-[#F3EFE4]"
                />
              ))}
            </div>
          ) : bookings.length === 0 ? (
            errorMessage ? null : (
              <div
                role="status"
                className="flex flex-col items-center justify-center px-6 py-14 text-center"
              >
                <Inbox
                  className="mb-3 h-10 w-10 text-[#879B70]"
                  aria-hidden="true"
                />
                <p className="font-serif text-lg font-semibold text-[#173D2B]">
                  Chưa có đơn đặt bàn nào
                </p>
                <p className="mt-1 text-sm text-[#526258]">
                  Không có đơn đặt bàn trong bộ lọc trạng thái hiện tại.
                </p>
              </div>
            )
          ) : (
            <AdminBookingsTable
              bookings={bookings}
              updatingIds={updatingIds}
              onStatusUpdate={onStatusUpdate}
            />
          )}
        </section>
      </main>
    </div>
  );
}

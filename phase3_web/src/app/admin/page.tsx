"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  AdminDashboard,
  type AdminFilterStatus,
} from "@/components/AdminDashboard";
import { AdminLoginCard } from "@/components/AdminLoginCard";
import {
  clearSavedAdminPin,
  computeBookingCounts,
  fetchAdminBookings,
  patchAdminBookingStatus,
  readSavedAdminPin,
  writeSavedAdminPin,
} from "@/lib/admin-api";
import type { BookingRecord, BookingStatus } from "@/types";

export default function AdminPage() {
  const [adminPin, setAdminPin] = useState<string | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [counts, setCounts] = useState<Record<AdminFilterStatus, number>>({
    all: 0,
    new: 0,
    confirmed: 0,
    cancelled: 0,
  });
  const [activeFilter, setActiveFilter] = useState<AdminFilterStatus>("all");
  const [isLoading, setIsLoading] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<number[]>([]);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const latestRequestIdRef = useRef(0);
  const adminPinRef = useRef<string | null>(null);
  const activeFilterRef = useRef<AdminFilterStatus>("all");

  useEffect(() => {
    let active = true;
    const savedPin = readSavedAdminPin();

    if (!savedPin) {
      Promise.resolve().then(() => {
        if (active) {
          setIsRestoringSession(false);
        }
      });
      return () => {
        active = false;
      };
    }

    fetchAdminBookings(savedPin, "all")
      .then((result) => {
        if (!active) return;
        if (!result.ok) {
          if (result.status === 401) {
            clearSavedAdminPin();
          }
          return;
        }
        adminPinRef.current = savedPin;
        activeFilterRef.current = "all";
        setAdminPin(savedPin);
        setActiveFilter("all");
        setBookings(result.bookings);
        setCounts(computeBookingCounts(result.bookings));
        setDashboardError(null);
      })
      .catch(() => {
        // Keep login fallback available when offline during reload.
      })
      .finally(() => {
        if (active) {
          setIsRestoringSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const loadForFilter = useCallback(
    async (pin: string, targetFilter: AdminFilterStatus) => {
      const requestId = ++latestRequestIdRef.current;
      setIsLoading(true);
      setDashboardError(null);
      try {
        const [filteredResult, allResult] = await Promise.all([
          fetchAdminBookings(pin, targetFilter),
          targetFilter === "all"
            ? Promise.resolve(null)
            : fetchAdminBookings(pin, "all"),
        ]);

        if (
          requestId !== latestRequestIdRef.current ||
          adminPinRef.current !== pin
        ) {
          return false;
        }

        if (!filteredResult.ok) {
          if (filteredResult.status === 401) {
            clearSavedAdminPin();
            adminPinRef.current = null;
            setAdminPin(null);
            setBookings([]);
            setAuthError("Phiên đăng nhập không hợp lệ, vui lòng nhập lại PIN.");
          } else {
            setDashboardError(filteredResult.error);
          }
          return false;
        }

        setBookings(filteredResult.bookings);
        const countSource =
          allResult && allResult.ok
            ? allResult.bookings
            : targetFilter === "all"
              ? filteredResult.bookings
              : null;
        if (countSource) {
          setCounts(computeBookingCounts(countSource));
        }
        return true;
      } catch {
        if (
          requestId !== latestRequestIdRef.current ||
          adminPinRef.current !== pin
        ) {
          return false;
        }
        setDashboardError("Mất kết nối máy chủ khi tải dữ liệu.");
        return false;
      } finally {
        if (
          requestId === latestRequestIdRef.current &&
          adminPinRef.current === pin
        ) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  const handleAuthenticate = async (pin: string): Promise<boolean> => {
    setAuthError(null);
    latestRequestIdRef.current += 1;
    try {
      const result = await fetchAdminBookings(pin, "all");
      if (!result.ok) {
        clearSavedAdminPin();
        setAuthError(result.error);
        return false;
      }
      writeSavedAdminPin(pin);
      adminPinRef.current = pin;
      activeFilterRef.current = "all";
      setAdminPin(pin);
      setActiveFilter("all");
      setBookings(result.bookings);
      setCounts(computeBookingCounts(result.bookings));
      setDashboardError(null);
      return true;
    } catch {
      setAuthError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
      return false;
    }
  };

  const handleFilterChange = (nextFilter: AdminFilterStatus) => {
    if (nextFilter !== activeFilterRef.current) {
      setBookings([]);
    }
    activeFilterRef.current = nextFilter;
    setActiveFilter(nextFilter);
    if (adminPinRef.current) {
      void loadForFilter(adminPinRef.current, nextFilter);
    }
  };

  const handleRefresh = async () => {
    if (adminPinRef.current) {
      await loadForFilter(adminPinRef.current, activeFilterRef.current);
    }
  };

  const handleStatusUpdate = async (id: number, nextStatus: BookingStatus) => {
    const sessionPin = adminPinRef.current;
    if (!sessionPin) return;
    setUpdatingIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setDashboardError(null);
    try {
      const result = await patchAdminBookingStatus(sessionPin, id, nextStatus);
      if (adminPinRef.current !== sessionPin) {
        return;
      }
      if (!result.ok) {
        if (result.status === 401) {
          clearSavedAdminPin();
          latestRequestIdRef.current += 1;
          adminPinRef.current = null;
          setAdminPin(null);
          setBookings([]);
          setAuthError("Phiên đăng nhập không hợp lệ, vui lòng nhập lại PIN.");
          return;
        }
        setDashboardError(result.error);
        return;
      }
      await loadForFilter(sessionPin, activeFilterRef.current);
    } catch {
      if (adminPinRef.current === sessionPin) {
        setDashboardError("Mất kết nối khi cập nhật trạng thái vào Supabase.");
      }
    } finally {
      setUpdatingIds((prev) => prev.filter((itemId) => itemId !== id));
    }
  };

  const handleLogout = () => {
    clearSavedAdminPin();
    latestRequestIdRef.current += 1;
    adminPinRef.current = null;
    activeFilterRef.current = "all";
    setIsLoading(false);
    setUpdatingIds([]);
    setAdminPin(null);
    setActiveFilter("all");
    setBookings([]);
    setCounts({ all: 0, new: 0, confirmed: 0, cancelled: 0 });
    setAuthError(null);
    setDashboardError(null);
  };

  if (isRestoringSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F2] px-4">
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-[#E3DDD0] bg-white px-6 py-4 text-sm font-medium text-[#173D2B]"
        >
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang khôi phục phiên quản trị...</span>
        </div>
      </div>
    );
  }

  if (!adminPin) {
    return (
      <AdminLoginCard
        onAuthenticated={handleAuthenticate}
        authError={authError}
      />
    );
  }

  return (
    <AdminDashboard
      bookings={bookings}
      allCounts={counts}
      activeFilter={activeFilter}
      onFilterChange={handleFilterChange}
      onStatusUpdate={handleStatusUpdate}
      onRefresh={handleRefresh}
      onLogout={handleLogout}
      isLoading={isLoading}
      updatingIds={updatingIds}
      errorMessage={dashboardError}
    />
  );
}

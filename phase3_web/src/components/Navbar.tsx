"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

interface NavbarProps {
  onOpenBooking: () => void;
}

const NAV_LINKS = [
  { href: "#top", label: "Trang chủ" },
  { href: "#thuc-don", label: "Thực đơn" },
  { href: "#gioi-thieu", label: "Giới thiệu" },
  { href: "/admin", label: "Quản trị" },
] as const;

export function Navbar({ onOpenBooking }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E3DDD0] bg-[#FAF8F2]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-[#173D2B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#173D2B]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#C5A572]/60 bg-[#173D2B] text-[#FAF8F2]">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M12 3C7.5 7 5.5 11.5 6.8 16C7.7 19 9.8 21 12 21C14.2 21 16.3 19 17.2 16C18.5 11.5 16.5 7 12 3Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M12 7.5V21"
                stroke="#C5A572"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-serif text-lg font-semibold tracking-tight text-[#173D2B] sm:text-xl">
              Bếp Nhà Xanh
            </span>
            <span className="hidden text-[10px] uppercase tracking-[0.22em] text-[#879B70] sm:block">
              Ẩm thực Việt đương đại
            </span>
          </span>
        </Link>

        <nav
          aria-label="Điều hướng chính"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[#17271E] transition-colors duration-200 hover:text-[#173D2B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#173D2B]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenBooking}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-full bg-[#173D2B] px-4 py-2 text-sm font-medium text-[#FAF8F2] transition-colors duration-200 hover:bg-[#102B1E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173D2B] sm:px-5"
          >
            Đặt bàn ngay
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#E3DDD0] bg-[#FAF8F2] text-[#173D2B] transition-colors hover:border-[#173D2B] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Điều hướng di động"
          className="border-t border-[#E3DDD0] bg-[#FAF8F2] px-4 py-3 md:hidden"
        >
          <ul className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-lg px-3 text-base font-medium text-[#17271E] transition-colors hover:bg-[#F3EFE4] hover:text-[#173D2B]"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

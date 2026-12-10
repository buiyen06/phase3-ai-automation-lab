"use client";

import { Search, X } from "lucide-react";

export const MENU_CATEGORIES = [
  "Tất cả",
  "Món chính",
  "Combo",
  "Khai vị",
  "Đồ uống",
] as const;

export type FilterCategory = (typeof MENU_CATEGORIES)[number];

interface MenuFilterProps {
  activeCategory: FilterCategory;
  onSelectCategory: (category: FilterCategory) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  totalCount: number;
  visibleCount: number;
}

export function MenuFilter({
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  totalCount,
  visibleCount,
}: MenuFilterProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Lọc theo danh mục món ăn"
          className="flex flex-wrap gap-2"
        >
          {MENU_CATEGORIES.map((category) => {
            const isActive = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectCategory(category)}
                className={`min-h-[42px] cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173D2B] ${
                  isActive
                    ? "border-[#173D2B] bg-[#173D2B] text-[#FAF8F2]"
                    : "border-[#E3DDD0] bg-white text-[#17271E] hover:border-[#879B70] hover:bg-[#F3EFE4]"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-80">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#879B70]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Tìm tên món, nguyên liệu..."
            aria-label="Tìm kiếm món ăn theo tên hoặc mô tả"
            className="min-h-[46px] w-full rounded-full border border-[#D8D0C1] bg-white py-2.5 pl-10 pr-10 text-base text-[#17271E] placeholder:text-[#7A877E] transition-colors focus:border-[#173D2B] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Xóa từ khóa tìm kiếm"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#526258] transition-colors hover:bg-[#F3EFE4] hover:text-[#173D2B]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <p className="text-sm text-[#526258]">
        Đang hiển thị{" "}
        <span className="font-semibold text-[#173D2B]">{visibleCount}</span>{" "}
        trên tổng số {totalCount} món trong thực đơn
      </p>
    </div>
  );
}

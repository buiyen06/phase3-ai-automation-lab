"use client";

import { useMemo, useState } from "react";
import { RotateCcw, SearchX } from "lucide-react";
import { normalizeVietnameseText } from "@/lib/format";
import type { MenuItem } from "@/types";
import { MenuCard } from "./MenuCard";
import {
  MENU_CATEGORIES,
  MenuFilter,
  type FilterCategory,
} from "./MenuFilter";

interface MenuSectionProps {
  items: MenuItem[];
  onSelectDish: (item: MenuItem) => void;
}

export function MenuSection({ items, onSelectDish }: MenuSectionProps) {
  const [activeCategory, setActiveCategory] = useState<FilterCategory>(
    MENU_CATEGORIES[0]
  );
  const [searchQuery, setSearchQuery] = useState("");

  const filteredItems = useMemo(() => {
    const rawQuery = searchQuery.trim().toLowerCase().replace(/\s+/g, " ");
    const normalizedQuery = normalizeVietnameseText(searchQuery);
    const categoryItems = items.filter(
      (item) => activeCategory === "Tất cả" || item.category === activeCategory
    );

    if (!rawQuery) {
      return categoryItems;
    }

    const hasDiacritics = rawQuery !== normalizedQuery;
    const exactMatches = categoryItems.filter(
      (item) =>
        item.item_name.toLowerCase().includes(rawQuery) ||
        item.description.toLowerCase().includes(rawQuery)
    );

    if (hasDiacritics && exactMatches.length > 0) {
      return [...exactMatches].sort((a, b) => {
        const aInName = a.item_name.toLowerCase().includes(rawQuery) ? 0 : 1;
        const bInName = b.item_name.toLowerCase().includes(rawQuery) ? 0 : 1;
        return aInName - bInName;
      });
    }

    return categoryItems.filter(
      (item) =>
        normalizeVietnameseText(item.item_name).includes(normalizedQuery) ||
        normalizeVietnameseText(item.description).includes(normalizedQuery)
    );
  }, [items, activeCategory, searchQuery]);

  const handleResetFilters = () => {
    setActiveCategory("Tất cả");
    setSearchQuery("");
  };

  return (
    <section id="thuc-don" className="scroll-mt-20 py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#879B70]">
              Thực đơn tuyển chọn
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-[#173D2B] sm:text-4xl">
              Hương vị theo mùa
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#526258]">
            Chọn trực tiếp món yêu thích để ghi chú sẵn cho bàn đặt trước của
            bạn.
          </p>
        </div>

        <MenuFilter
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          totalCount={items.length}
          visibleCount={filteredItems.length}
        />

        {filteredItems.length === 0 ? (
          <div
            role="status"
            className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D6CFC1] bg-[#F3EFE4]/70 px-6 py-14 text-center"
          >
            <SearchX
              className="mb-3 h-10 w-10 text-[#879B70]"
              aria-hidden="true"
            />
            <h3 className="font-serif text-xl font-semibold text-[#173D2B]">
              Không tìm thấy món phù hợp
            </h3>
            <p className="mt-2 max-w-md text-sm text-[#526258]">
              Không có món nào khớp với từ khóa hoặc danh mục bạn đang chọn. Hãy
              thử từ khóa khác hoặc đặt lại bộ lọc.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#173D2B] px-6 py-2.5 text-sm font-medium text-[#FAF8F2] transition-colors hover:bg-[#102B1E]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Xóa bộ lọc</span>
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => (
              <MenuCard
                key={item.item_code}
                item={item}
                onSelectDish={onSelectDish}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

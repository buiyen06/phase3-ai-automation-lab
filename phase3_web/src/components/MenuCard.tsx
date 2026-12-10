"use client";

import { useState } from "react";
import Image from "next/image";
import { Phone, Utensils } from "lucide-react";
import type { MenuItem } from "@/types";
import {
  buildDishImageSrc,
  formatPhoneDisplay,
  formatVnd,
} from "@/lib/format";

interface MenuCardProps {
  item: MenuItem;
  onSelectDish: (item: MenuItem) => void;
}

export function MenuCard({ item, onSelectDish }: MenuCardProps) {
  const [imageError, setImageError] = useState(false);
  const isOutOfStock = item.status === "out_of_stock";
  const imageSrc = buildDishImageSrc(item.image_url);

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E3DDD0] bg-white transition-all duration-300 ${
        isOutOfStock
          ? "opacity-75"
          : "hover:border-[#C5A572] hover:shadow-[0_10px_30px_-15px_rgba(23,61,43,0.18)]"
      }`}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-[#F3EFE4]">
        {imageError || !imageSrc ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#173D2B]/90 px-4 text-center text-[#FAF8F2]">
            <Utensils className="mb-2 h-7 w-7 text-[#C5A572]" aria-hidden="true" />
            <span className="font-serif text-base font-medium">
              {item.item_name}
            </span>
          </div>
        ) : (
          <Image
            src={imageSrc}
            alt={item.item_name}
            fill
            loading="eager"
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
            onError={() => setImageError(true)}
            className={`object-cover transition-transform duration-500 ${
              isOutOfStock ? "grayscale-[35%]" : "group-hover:scale-[1.03]"
            }`}
          />
        )}

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#FAF8F2]/95 px-3 py-1 text-xs font-medium text-[#173D2B] backdrop-blur-sm">
            {item.category}
          </span>
        </div>

        <div className="absolute right-3 top-3">
          {isOutOfStock ? (
            <span className="rounded-full bg-[#17271E]/85 px-3 py-1 text-xs font-semibold text-[#FAF8F2]">
              Tạm hết
            </span>
          ) : (
            <span className="rounded-full border border-[#C5A572]/60 bg-[#173D2B]/90 px-3 py-1 text-xs font-medium text-[#FAF8F2]">
              Phục vụ
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-serif text-xl font-semibold leading-snug text-[#173D2B]">
            {item.item_name}
          </h3>
        </div>

        <p className="mt-2 flex-1 text-sm leading-relaxed text-[#526258]">
          {item.description || "Món đặc trưng chế biến từ nguyên liệu tự nhiên."}
        </p>

        <div className="mt-5 flex items-center justify-between border-t border-[#EFEAE0] pt-4">
          <span className="text-lg font-semibold tracking-tight text-[#173D2B]">
            {formatVnd(item.price_vnd)}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526258]">
            <Phone className="h-3.5 w-3.5 text-[#879B70]" aria-hidden="true" />
            <span>{formatPhoneDisplay(item.branch_phone)}</span>
          </span>
        </div>

        <button
          type="button"
          disabled={isOutOfStock}
          aria-disabled={isOutOfStock}
          onClick={() => onSelectDish(item)}
          className={`mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173D2B] ${
            isOutOfStock
              ? "cursor-not-allowed border border-[#E3DDD0] bg-[#F3EFE4] text-[#7A877E]"
              : "cursor-pointer bg-[#173D2B] text-[#FAF8F2] hover:bg-[#102B1E]"
          }`}
        >
          {isOutOfStock ? "Tạm hết" : "Chọn món đặt bàn"}
        </button>
      </div>
    </article>
  );
}

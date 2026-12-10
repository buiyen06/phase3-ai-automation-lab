"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowRight, CalendarCheck, Leaf, Sparkles } from "lucide-react";

interface HeroSectionProps {
  onOpenBooking: () => void;
}

const HERO_IMAGE_URL =
  "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=85";

export function HeroSection({ onOpenBooking }: HeroSectionProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-[#E3DDD0] bg-[#FAF8F2]"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20">
        <div className="lg:col-span-7">
          <div className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-[#C5A572]/50 bg-[#F3EFE4] px-3.5 py-1.5 text-xs font-medium uppercase tracking-[0.18em] text-[#173D2B]">
            <Leaf className="h-3.5 w-3.5 text-[#879B70]" aria-hidden="true" />
            <span>Ẩm thực Việt Nam đương đại</span>
          </div>

          <h1 className="font-serif text-3xl font-semibold leading-[1.2] tracking-tight text-[#173D2B] sm:text-5xl lg:text-[3.25rem]">
            Trọn vị thiên nhiên –{" "}
            <span className="italic text-[#879B70]">Trọn vẹn khoảnh khắc</span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#526258] sm:text-lg">
            Tại Bếp Nhà Xanh, từng nồi lẩu thảo mộc thanh ngọt và món nướng
            chậm được chắt lọc từ nông sản bản địa theo mùa, phục vụ trong không
            gian mộc mạc mà tinh tế dành cho những cuộc sum vầy đáng nhớ.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={onOpenBooking}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#173D2B] px-7 py-3 text-base font-medium text-[#FAF8F2] transition-colors duration-200 hover:bg-[#102B1E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173D2B]"
            >
              <CalendarCheck className="h-4 w-4 text-[#C5A572]" aria-hidden="true" />
              <span>Đặt bàn ngay</span>
            </button>

            <a
              href="#thuc-don"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[#173D2B]/25 bg-transparent px-7 py-3 text-base font-medium text-[#173D2B] transition-colors duration-200 hover:border-[#173D2B] hover:bg-[#F3EFE4]"
            >
              <span>Khám phá thực đơn</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>

          <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-[#E3DDD0] pt-6 sm:gap-6">
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#879B70]">
                Giờ mở cửa
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#173D2B] sm:text-base">
                10:30 – 22:30
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#879B70]">
                Nguồn nguyên liệu
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#173D2B] sm:text-base">
                Tươi mới mỗi ngày
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#879B70]">
                Không gian
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#173D2B] sm:text-base">
                Ấm cúng & Riêng tư
              </dd>
            </div>
          </dl>
        </div>

        <div className="relative lg:col-span-5">
          <div className="relative overflow-hidden rounded-2xl border border-[#C5A572]/40 bg-[#F3EFE4]">
            <div className="relative aspect-[4/3] w-full lg:aspect-[4/5]">
              {heroImgFailed ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-[#173D2B] p-8 text-center text-[#FAF8F2]">
                  <Sparkles className="mb-3 h-8 w-8 text-[#C5A572]" aria-hidden="true" />
                  <p className="font-serif text-2xl font-medium">Bếp Nhà Xanh</p>
                  <p className="mt-2 text-sm text-[#E8DCC7]">
                    Hương vị Việt tinh tuyển từ nguyên liệu tự nhiên
                  </p>
                </div>
              ) : (
                <Image
                  src={HERO_IMAGE_URL}
                  alt="Bàn tiệc ẩm thực Việt Nam hiện đại tại Bếp Nhà Xanh"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  onError={() => setHeroImgFailed(true)}
                  className="object-cover"
                />
              )}
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#E3DDD0] bg-[#FAF8F2] p-4 sm:absolute sm:bottom-5 sm:left-5 sm:right-5 sm:mt-0 sm:bg-[#FAF8F2]/95 sm:backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#879B70]">
                  Gợi ý bếp trưởng
                </p>
                <p className="mt-0.5 font-serif text-base font-semibold text-[#173D2B]">
                  Lẩu Gà Lá É & Nướng Mật Ong
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-[#C5A572]/60 bg-[#F3EFE4] px-3 py-1 text-xs font-semibold text-[#173D2B]">
                Đặt bàn trước
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

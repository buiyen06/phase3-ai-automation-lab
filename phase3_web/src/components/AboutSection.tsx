"use client";

import { useState } from "react";
import Image from "next/image";
import { Flame, Sprout, UtensilsCrossed } from "lucide-react";

const ABOUT_IMAGE_URL =
  "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1000&q=85";

const PILLARS = [
  {
    icon: Sprout,
    title: "Nguyên liệu bản địa thuần khiết",
    description:
      "Rau rừng, lá é Phú Yên, gà ta thả vườn và hải sản tươi được nhập mới mỗi sáng.",
  },
  {
    icon: Flame,
    title: "Kỹ thuật nấu chậm tinh tế",
    description:
      "Nước dùng ninh thanh tự nhiên kết hợp nướng ướp mật ong rừng giữ trọn vị ngọt nguyên bản.",
  },
  {
    icon: UtensilsCrossed,
    title: "Không gian sum vầy ấm cúng",
    description:
      "Thiết kế tối giản mang sắc xanh rừng và ánh sáng ấm dịu, phù hợp cho gia đình và tiếp khách.",
  },
] as const;

export function AboutSection() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section
      id="gioi-thieu"
      className="scroll-mt-20 border-b border-[#E3DDD0] bg-[#F3EFE4]/70 py-14 sm:py-20"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
        <div className="order-2 lg:order-1 lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-[#E3DDD0] bg-[#FAF8F2]">
            <div className="relative aspect-[4/3] w-full">
              {imgFailed ? (
                <div className="flex h-full w-full items-center justify-center bg-[#173D2B] p-8 text-center text-[#FAF8F2]">
                  <p className="font-serif text-xl">
                    Không gian Bếp Nhà Xanh
                  </p>
                </div>
              ) : (
                <Image
                  src={ABOUT_IMAGE_URL}
                  alt="Không gian dùng bữa ấm cúng tại Bếp Nhà Xanh"
                  fill
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  onError={() => setImgFailed(true)}
                  className="object-cover"
                />
              )}
            </div>
          </div>
        </div>

        <div className="order-1 lg:order-2 lg:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#879B70]">
            Triết lý ẩm thực
          </p>
          <h2 className="mt-2 font-serif text-2xl font-semibold leading-snug text-[#173D2B] sm:text-4xl">
            Tôn vinh hương vị Việt từ gian bếp mộc mạc
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#526258]">
            Chúng tôi tiết chế gia vị công nghiệp để nhường chỗ cho vị thanh từ
            nước hầm xương, thảo mộc tươi và sự chăm chút trong từng món ăn.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-[#E3DDD0] bg-[#FAF8F2] p-4"
                >
                  <Icon
                    className="h-5 w-5 text-[#173D2B]"
                    aria-hidden="true"
                  />
                  <h3 className="mt-3 text-sm font-semibold text-[#173D2B]">
                    {pillar.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#526258]">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

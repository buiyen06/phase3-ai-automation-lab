import Link from "next/link";

interface FooterProps {
  onOpenBooking: () => void;
}

export function Footer({ onOpenBooking }: FooterProps) {
  return (
    <footer className="border-t border-[#102B1E] bg-[#173D2B] text-[#FAF8F2]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-serif text-2xl font-semibold tracking-tight text-[#FAF8F2]">
              Bếp Nhà Xanh
            </p>
            <p className="mt-2 text-xs uppercase tracking-[0.2em] text-[#C5A572]">
              Trọn vị thiên nhiên – Trọn vẹn khoảnh khắc
            </p>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#E8DCC7]/85">
              Ẩm thực Việt Nam đương đại, tôn vinh nguyên liệu sạch theo mùa
              trong không gian ấm cúng giữa lòng thành phố.
            </p>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C5A572]">
              Liên hệ & Giờ mở cửa
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#E8DCC7]/90">
              <li>Hotline đặt bàn: 0912 345 678 / 0987 654 321</li>
              <li>Phục vụ hàng ngày: 10:30 – 22:30</li>
              <li>Không gian sân vườn & phòng riêng gia đình</li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C5A572]">
              Điều hướng
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a href="#thuc-don" className="text-[#E8DCC7] hover:text-white">
                  Thực đơn theo mùa
                </a>
              </li>
              <li>
                <a
                  href="#gioi-thieu"
                  className="text-[#E8DCC7] hover:text-white"
                >
                  Câu chuyện thương hiệu
                </a>
              </li>
              <li>
                <Link href="/admin" className="text-[#E8DCC7] hover:text-white">
                  Dành cho quản trị
                </Link>
              </li>
              <li className="pt-2">
                <button
                  type="button"
                  onClick={onOpenBooking}
                  className="inline-flex min-h-[40px] cursor-pointer items-center rounded-full border border-[#C5A572] px-4 py-1.5 text-sm font-medium text-[#FAF8F2] transition-colors hover:bg-[#C5A572] hover:text-[#173D2B]"
                >
                  Đặt bàn ngay
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-[#FAF8F2]/15 pt-6 text-xs text-[#E8DCC7]/70">
          © {new Date().getFullYear()} Bếp Nhà Xanh — Ẩm thực Việt đương đại &
          Đặt bàn trực tuyến.
        </div>
      </div>
    </footer>
  );
}

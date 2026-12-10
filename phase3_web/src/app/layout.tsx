import type { Metadata } from "next";
import { Be_Vietnam_Pro, Playfair_Display } from "next/font/google";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-be-vietnam",
  display: "swap",
});

const playfairDisplay = Playfair_Display({
  subsets: ["vietnamese", "latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-playfair",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bếp Nhà Xanh — Ẩm thực Việt Đương Đại & Đặt Bàn Trực Tuyến",
  description:
    "Trọn vị thiên nhiên – Trọn vẹn khoảnh khắc. Nhà hàng ẩm thực Việt Nam đương đại với nguyên liệu hữu cơ theo mùa và đặt bàn trực tuyến.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${playfairDisplay.variable}`}
    >
      <body className="min-h-screen bg-[#FAF8F2] font-sans text-[#17271E] antialiased selection:bg-[#173D2B] selection:text-[#FAF8F2]">
        {children}
      </body>
    </html>
  );
}

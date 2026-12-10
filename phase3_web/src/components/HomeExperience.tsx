"use client";

import { useState } from "react";
import type { MenuItem } from "@/types";
import { AboutSection } from "./AboutSection";
import { BookingModal } from "./BookingModal";
import { ChatWidget } from "./ChatWidget";
import { Footer } from "./Footer";
import { HeroSection } from "./HeroSection";
import { MenuSection } from "./MenuSection";
import { Navbar } from "./Navbar";

interface HomeExperienceProps {
  menuItems: MenuItem[];
}

export function HomeExperience({ menuItems }: HomeExperienceProps) {
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [selectedDishName, setSelectedDishName] = useState("");
  const [modalKey, setModalKey] = useState(0);

  const openGeneralBooking = () => {
    setSelectedDishName("");
    setModalKey((prev) => prev + 1);
    setIsBookingOpen(true);
  };

  const openDishBooking = (item: MenuItem) => {
    setSelectedDishName(item.item_name);
    setModalKey((prev) => prev + 1);
    setIsBookingOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#FAF8F2]">
      <Navbar onOpenBooking={openGeneralBooking} />
      <main className="flex-1">
        <HeroSection onOpenBooking={openGeneralBooking} />
        <AboutSection />
        <MenuSection items={menuItems} onSelectDish={openDishBooking} />
      </main>
      <Footer onOpenBooking={openGeneralBooking} />

      <ChatWidget suppressed={isBookingOpen} />

      {isBookingOpen && (
        <BookingModal
          key={modalKey}
          initialNote={selectedDishName}
          onClose={() => setIsBookingOpen(false)}
        />
      )}
    </div>
  );
}

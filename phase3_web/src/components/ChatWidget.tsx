"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { ChatPanel } from "./ChatPanel";

interface ChatWidgetProps {
  suppressed?: boolean;
}

export function ChatWidget({ suppressed = false }: ChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (suppressed) {
    return null;
  }

  return (
    <>
      {isOpen && <ChatPanel onClose={() => setIsOpen(false)} />}

      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Mở Trợ lý AI Bếp Nhà Xanh"
          data-testid="chat-launcher"
          className="fixed bottom-4 right-4 z-30 inline-flex h-12 w-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#C5A572]/70 bg-[#173D2B] text-sm font-medium text-[#FAF8F2] shadow-lg transition-transform duration-200 hover:scale-[1.03] hover:bg-[#102B1E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173D2B] sm:h-12 sm:w-auto sm:px-4"
        >
          <MessageCircle className="h-5 w-5 text-[#C5A572]" aria-hidden="true" />
          <span className="hidden sm:inline">Trợ lý AI</span>
        </button>
      )}
    </>
  );
}

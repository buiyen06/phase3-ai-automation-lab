"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertCircle, Leaf, Send, Sparkles, X } from "lucide-react";
import type { ChatTurn } from "@/types";

interface ChatPanelProps {
  onClose: () => void;
}

const SUGGESTED_QUESTIONS = [
  "Gợi ý combo cho 4 người",
  "Món lẩu nào ngon nhất?",
  "Có món nào đang tạm hết không?",
] as const;

const WELCOME_MESSAGE: ChatTurn = {
  role: "model",
  text: "Xin chào quý khách! Tôi là Trợ lý Lễ tân của Bếp Nhà Xanh. Tôi có thể tư vấn món ăn, giá niêm yết và gợi ý combo phù hợp cho bữa dùng của quý khách.",
};

function FormattedChatText({ text }: { text: string }) {
  const normalizedBullets = text.replace(/^[ \t]*\*[ \t]+/gm, "• ");
  const segments = normalizedBullets.split(
    /(\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|\*(?!\s)[^*\n]+(?<!\s)\*)/g
  );
  return (
    <>
      {segments.map((seg, idx) => {
        if (seg.startsWith("***") && seg.endsWith("***") && seg.length > 6) {
          return (
            <strong key={idx} className="font-semibold italic">
              {seg.slice(3, -3)}
            </strong>
          );
        }
        if (seg.startsWith("**") && seg.endsWith("**") && seg.length > 4) {
          return (
            <strong key={idx} className="font-semibold">
              {seg.slice(2, -2)}
            </strong>
          );
        }
        if (seg.startsWith("*") && seg.endsWith("*") && seg.length > 2) {
          return (
            <em key={idx} className="italic">
              {seg.slice(1, -1)}
            </em>
          );
        }
        return <span key={idx}>{seg}</span>;
      })}
    </>
  );
}

export function ChatPanel({ onClose }: ChatPanelProps) {
  const [turns, setTurns] = useState<ChatTurn[]>([WELCOME_MESSAGE]);
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sendingRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, isLoading, errorMessage]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sendingRef.current) {
      return;
    }

    if (trimmed.length > 500) {
      setErrorMessage("Tin nhắn tối đa 500 ký tự. Quý khách vui lòng rút gọn giúp tôi.");
      return;
    }

    setErrorMessage(null);
    const historyToSend = turns.slice(1).slice(-6);
    const userTurn: ChatTurn = { role: "user", text: trimmed };

    setTurns((prev) => [...prev, userTurn]);
    setDraft("");
    sendingRef.current = true;
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: historyToSend,
        }),
        signal: AbortSignal.timeout(25_000),
      });

      const payload = (await response.json().catch(() => null)) as {
        reply?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.reply) {
        setErrorMessage(
          payload?.error ||
            "Trợ lý AI hiện tạm gián đoạn. Quý khách vui lòng thử lại sau ít phút."
        );
        return;
      }

      setTurns((prev) => [...prev, { role: "model", text: payload.reply! }]);
    } catch {
      setErrorMessage(
        "Mất kết nối mạng hoặc máy chủ không phản hồi. Quý khách vui lòng thử lại."
      );
    } finally {
      sendingRef.current = false;
      setIsLoading(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await sendMessage(draft);
  };

  return (
    <section
      role="dialog"
      aria-label="Trợ lý AI Bếp Nhà Xanh"
      className="fixed bottom-4 right-4 z-40 flex max-h-[min(560px,calc(100dvh-5.5rem))] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-[#C5A572]/60 bg-[#FAF8F2] shadow-2xl"
    >
      <header className="flex items-center justify-between gap-3 border-b border-[#E3DDD0] bg-[#173D2B] px-4 py-3 text-[#FAF8F2]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C5A572]/60 bg-[#102B1E] text-[#C5A572]">
            <Leaf className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold leading-tight">
              Trợ lý Bếp Nhà Xanh
            </h2>
            <p className="text-[11px] text-[#E8DCC7]">
              Tư vấn món ngon &amp; gợi ý thực đơn
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng Trợ lý AI"
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 text-[#FAF8F2] transition-colors hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm">
        {turns.map((turn, idx) => {
          const isUser = turn.role === "user";
          return (
            <div
              key={`${idx}-${turn.role}`}
              className={`flex ${isUser ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-line ${
                  isUser
                    ? "rounded-br-sm bg-[#173D2B] text-[#FAF8F2]"
                    : "rounded-bl-sm border border-[#E3DDD0] bg-white text-[#17271E]"
                }`}
              >
                <FormattedChatText text={turn.text} />
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex justify-start" role="status" aria-live="polite">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-[#E3DDD0] bg-white px-3.5 py-2 text-xs font-medium text-[#526258]">
              <Sparkles className="h-3.5 w-3.5 animate-pulse text-[#C5A572]" />
              <span>Trợ lý đang trả lời...</span>
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="border-t border-[#E3DDD0] bg-[#F3EFE4]/70 px-3 py-2">
        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#526258]">
          Câu hỏi gợi ý nhanh
        </p>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_QUESTIONS.map((question) => (
            <button
              key={question}
              type="button"
              disabled={isLoading}
              onClick={() => void sendMessage(question)}
              className="cursor-pointer rounded-full border border-[#173D2B]/25 bg-white px-2.5 py-1 text-xs font-medium text-[#173D2B] transition-colors hover:border-[#173D2B] hover:bg-[#FAF8F2] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {question}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-[#E3DDD0] bg-white p-3"
      >
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Hỏi về món ăn, giá, combo..."
          aria-label="Nhập câu hỏi cho Trợ lý Bếp Nhà Xanh"
          maxLength={500}
          disabled={isLoading}
          className="min-h-[42px] flex-1 rounded-xl border border-[#D8D0C0] bg-[#FAF8F2] px-3 py-2 text-base text-[#17271E] placeholder:text-[#7A877D] focus:border-[#173D2B] focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isLoading || !draft.trim()}
          aria-label="Gửi tin nhắn"
          className="inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#173D2B] text-[#FAF8F2] transition-colors hover:bg-[#102B1E] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}

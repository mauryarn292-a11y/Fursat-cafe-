import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { MessageCircle, RotateCcw, Send, Sparkles, X } from "lucide-react";
import { CAFE_INFO } from "../lib/constants";
import { PolicyId } from "../lib/policies";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "Namaste! Main Fursat Café ka AI helper hoon. Kisi bhi dish ka price, burgers, pizza, combos, ya timings pooch sakte hain.",
};

const QUICK_PROMPTS = [
  "Crispy Paneer price?",
  "₹100 ke andar kya hai?",
  "Pizza prices?",
  "Timings & address?",
] as const;


// GitHub Pages par server nahi chalta, isliye /api/chat fail ho to
// cafe ki asli jaankari se local jawab do (koi jhootha daam nahi).
function localFallbackReply(question: string): string {
  const q = question.toLowerCase();
  if (q.includes("timing") || q.includes("time") || q.includes("khul") || q.includes("open") || q.includes("address") || q.includes("kahan") || q.includes("location")) {
    return `Hum roz ${CAFE_INFO.timings.replace("Mon–Sun: ", "")} khule hain. Address: ${CAFE_INFO.address}. Call/WhatsApp: ${CAFE_INFO.phone}.`;
  }
  if (q.includes("crispy paneer")) {
    return "Crispy Paneer burger menu card par ₹150 ka hai. Order ke liye WhatsApp karein: " + CAFE_INFO.phone;
  }
  if (q.includes("pizza")) {
    return "Pizza menu card se: Margherita 7\" ₹80, Capsicum Onion 7\" ₹100, Garden Fresh 9\" ₹250, Full House 9\" ₹300, Smokey Paneer 9\" ₹300.";
  }
  if (q.includes("100") || q.includes("sasta") || q.includes("budget")) {
    return "₹100 ke andar menu card par O.G. Burger ₹50, Vada Paw ₹50, Masala Punch ₹70, Peri Peri Pop ₹80, Margherita Pizza ₹80, Veg Maggie ₹80 aur bhi items hain.";
  }
  if (q.includes("price") || q.includes("daam") || q.includes("menu")) {
    return "Poora menu isi page ke Menu section mein hai, daam cafe ke menu card se liye gaye hain. Coffee/shakes ke daam ke liye WhatsApp karein: " + CAFE_INFO.phone;
  }
  return `Namaste! Timings, address ya menu ke baare mein poochiye, ya seedha WhatsApp karein: ${CAFE_INFO.phone} (${CAFE_INFO.timings}).`;
}

interface CafeChatWidgetProps {
  visible: boolean;
  isOpen: boolean;
  onToggle: (open: boolean) => void;
  onOpenPolicy?: (id: PolicyId) => void;
}

export function CafeChatWidget({
  visible,
  isOpen,
  onToggle,
  onOpenPolicy,
}: CafeChatWidgetProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const idCounterRef = useRef(1);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    listEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading, isOpen]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim().slice(0, 600);
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${idCounterRef.current++}`,
      role: "user",
      text,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setError(null);
    setLoading(true);

    try {
      const payloadMessages = nextHistory
        .filter((m) => m.id !== "welcome")
        .slice(-8)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: payloadMessages }),
      });

      let data: { reply?: string; error?: string } = {};
      try {
        data = (await res.json()) as { reply?: string; error?: string };
      } catch {
        data = {};
      }

      if (!res.ok) {
        throw new Error(
          data.error || "Unable to reach the café AI assistant. Please try again.",
        );
      }

      const replyText = typeof data.reply === "string" ? data.reply.trim() : "";
      if (!replyText) {
        throw new Error("Received an empty reply. Please try asking again.");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${idCounterRef.current++}`,
          role: "assistant",
          text: replyText,
        },
      ]);
    } catch {
      // Server (GitHub Pages) par uplabdh nahi — local jawab do.
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${idCounterRef.current++}`,
          role: "assistant",
          text: localFallbackReply(text),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      onToggle(false);
    }
  };

  const handleReset = () => {
    setMessages([WELCOME_MESSAGE]);
    setError(null);
    setInput("");
    inputRef.current?.focus();
  };

  const showQuickPrompts = messages.length === 1 && !loading;

  return (
    <div
      className={`fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[60] flex flex-col items-end gap-3 transition-opacity duration-500 ${
        visible ? "opacity-100" : "opacity-0 pointer-events-none"
      }`}
    >
      {isOpen && (
        <section
          role="dialog"
          aria-label="Fursat Café AI Assistant"
          className="w-[min(368px,calc(100vw-2rem))] h-[min(500px,calc(100vh-10rem))] rounded-2xl flex flex-col overflow-hidden shadow-2xl border"
          style={{
            backgroundColor: "#F2ECE4",
            borderColor: "rgba(47, 34, 25, 0.16)",
            color: "#2F2219",
          }}
        >
          {/* Header */}
          <header
            className="flex items-center justify-between px-4 py-3 border-b"
            style={{
              backgroundColor: "#2F2219",
              color: "#F2ECE4",
              borderColor: "rgba(242, 236, 228, 0.14)",
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: "#8B5E3C", color: "#F2ECE4" }}
              >
                <Sparkles className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2
                  className="text-sm font-extrabold leading-tight truncate"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  Fursat Café AI
                </h2>
                <p className="text-[11px] leading-tight opacity-80 truncate">
                  Menu prices · Combos · Timings
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                aria-label="Start new chat"
                title="New chat"
                className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggle(false)}
                aria-label="Close AI chat"
                className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3">
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                      isUser ? "rounded-br-sm" : "rounded-bl-sm border"
                    }`}
                    style={
                      isUser
                        ? { backgroundColor: "#8B5E3C", color: "#F2ECE4" }
                        : {
                            backgroundColor: "#FAF6F1",
                            color: "#2F2219",
                            borderColor: "rgba(47, 34, 25, 0.1)",
                          }
                    }
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })}

            {showQuickPrompts && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="text-[11.5px] font-semibold px-3 py-1.5 rounded-full border transition-colors hover:bg-[#E7DDD0] cursor-pointer"
                    style={{
                      borderColor: "rgba(139, 94, 60, 0.35)",
                      color: "#3B2719",
                      backgroundColor: "#F8F3EC",
                    }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl rounded-bl-sm border text-xs"
                  style={{
                    backgroundColor: "#FAF6F1",
                    borderColor: "rgba(47, 34, 25, 0.1)",
                    color: "#6B5343",
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#8B5E3C] animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#8B5E3C] animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#8B5E3C] animate-bounce" />
                  <span className="ml-1">Checking menu…</span>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl px-3 py-2 text-xs leading-snug border flex items-start justify-between gap-2"
                style={{
                  backgroundColor: "#FBECE8",
                  borderColor: "rgba(158, 70, 50, 0.35)",
                  color: "#7A2E1D",
                }}
              >
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  aria-label="Dismiss error"
                  className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Input footer */}
          <div
            className="border-t px-3 pt-2.5 pb-2"
            style={{
              backgroundColor: "#EDE4D9",
              borderColor: "rgba(47, 34, 25, 0.12)",
            }}
          >
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                maxLength={600}
                placeholder="Dish ka price poochein..."
                aria-label="Ask about a dish price or café details"
                disabled={loading}
                className="flex-1 h-10 rounded-full px-4 text-[13px] outline-none border transition-colors focus:border-[#8B5E3C] disabled:opacity-60"
                style={{
                  backgroundColor: "#FAF6F1",
                  borderColor: "rgba(47, 34, 25, 0.16)",
                  color: "#2F2219",
                }}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-opacity disabled:opacity-40 cursor-pointer"
                style={{ backgroundColor: "#2F2219", color: "#F2ECE4" }}
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <div className="mt-1.5 px-1 flex items-center justify-between text-[10.5px] opacity-75">
              {onOpenPolicy ? (
                <button
                  type="button"
                  onClick={() => onOpenPolicy("ai")}
                  className="underline hover:opacity-100 cursor-pointer"
                  style={{ color: "#3B2719" }}
                >
                  AI Notice &amp; Menu
                </button>
              ) : (
                <span>Printed menu prices</span>
              )}
              <a
                href={`https://wa.me/${CAFE_INFO.phoneRaw}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline hover:opacity-100"
                style={{ color: "#3B2719" }}
              >
                WhatsApp Order
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Launcher Button */}
      <button
        type="button"
        onClick={() => onToggle(!isOpen)}
        aria-label={isOpen ? "Close Fursat Café AI chat" : "Ask Fursat Café AI about dish prices"}
        aria-expanded={isOpen}
        className="group flex items-center gap-2 rounded-full pl-4 pr-4 h-12 shadow-lg border transition-transform hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
        style={{
          backgroundColor: "#2F2219",
          color: "#F2ECE4",
          borderColor: "rgba(201, 162, 126, 0.45)",
        }}
      >
        {isOpen ? (
          <>
            <X className="w-4 h-4" />
            <span className="text-xs font-bold tracking-wide">Close</span>
          </>
        ) : (
          <>
            <span
              className="w-6 h-6 rounded-full flex items-center justify-center"
              style={{ backgroundColor: "#8B5E3C", color: "#F2ECE4" }}
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs font-bold tracking-wide">Ask Price AI</span>
          </>
        )}
      </button>
    </div>
  );
}

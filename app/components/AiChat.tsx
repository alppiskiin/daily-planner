"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type {
  PendingAction,
  EventDisplay,
  ChatHistoryItem,
  ChatResponseBody,
  ConfirmResponseBody,
} from "@/lib/ai-types";

type MessageStatus =
  | "text" // sadece metin
  | "pending" // onay bekliyor
  | "confirmed" // uygulandı
  | "cancelled" // iptal edildi
  | "failed"; // yazma hatası

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: MessageStatus;
  pendingAction?: PendingAction;
  resultText?: string;
}

const dateRangeFormatter = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const timeFormatter = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  hour: "2-digit",
  minute: "2-digit",
});

function formatRange(display?: EventDisplay): string {
  if (!display?.start) return "";
  const start = new Date(display.start);
  const datePart = dateRangeFormatter.format(start);
  const startTime = timeFormatter.format(start);
  if (display.end) {
    const endTime = timeFormatter.format(new Date(display.end));
    return `${datePart} · ${startTime}–${endTime}`;
  }
  return `${datePart} · ${startTime}`;
}

const ACTION_META: Record<
  PendingAction["type"],
  { icon: string; title: string; confirmLabel: string; doneText: string }
> = {
  create_event: {
    icon: "➕",
    title: "Yeni Etkinlik",
    confirmLabel: "Evet, ekle",
    doneText: "✓ Eklendi",
  },
  update_event: {
    icon: "✏️",
    title: "Etkinlik Güncelle",
    confirmLabel: "Evet, güncelle",
    doneText: "✓ Güncellendi",
  },
  delete_event: {
    icon: "🗑️",
    title: "Etkinlik Sil",
    confirmLabel: "Evet, sil",
    doneText: "✓ Silindi",
  },
};

let idCounter = 0;
function nextId(): string {
  idCounter += 1;
  return `m${Date.now()}_${idCounter}`;
}

export default function AiChat({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);

  function patchMessage(id: string, patch: Partial<ChatMessage>) {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    );
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: nextId(),
      role: "user",
      content: text,
      status: "text",
    };

    // Geçmiş: yalnızca düz metin mesajları (onay kartları hariç).
    const history: ChatHistoryItem[] = messages
      .filter((m) => m.status === "text" && m.content)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      if (!res.ok && res.status === 401) {
        throw new Error("Oturum bulunamadı. Lütfen tekrar giriş yapın.");
      }
      const data = (await res.json()) as ChatResponseBody;

      const newMessages: ChatMessage[] = [];
      if (data.message) {
        newMessages.push({
          id: nextId(),
          role: "assistant",
          content: data.message,
          status: "text",
        });
      }
      for (const action of data.pendingActions ?? []) {
        newMessages.push({
          id: nextId(),
          role: "assistant",
          content: "",
          status: "pending",
          pendingAction: action,
        });
      }
      setMessages((prev) => [...prev, ...newMessages]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: nextId(),
          role: "assistant",
          content:
            err instanceof Error ? err.message : "Bir hata oluştu, tekrar dener misin?",
          status: "text",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirm(msg: ChatMessage) {
    if (!msg.pendingAction || confirming) return;
    setConfirming(msg.id);
    try {
      const res = await fetch("/api/ai/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: msg.pendingAction }),
      });
      const data = (await res.json()) as ConfirmResponseBody;
      if (res.ok && data.ok) {
        patchMessage(msg.id, {
          status: "confirmed",
          resultText: ACTION_META[msg.pendingAction.type].doneText,
        });
        // Dashboard'u (Bugün listesi + rakamlar) tazele.
        router.refresh();
      } else {
        patchMessage(msg.id, {
          status: "failed",
          resultText:
            data.message ?? "Takvimine yazarken bir hata oldu, tekrar deneyelim mi?",
        });
      }
    } catch {
      patchMessage(msg.id, {
        status: "failed",
        resultText: "Takvimine yazarken bir hata oldu, tekrar deneyelim mi?",
      });
    } finally {
      setConfirming(null);
    }
  }

  function handleCancel(msg: ChatMessage) {
    patchMessage(msg.id, { status: "cancelled", resultText: "İptal edildi" });
  }

  return (
    <section className="flex w-full flex-col gap-3">
      <h2
        className={`font-medium tracking-tight text-black dark:text-zinc-50 ${
          compact ? "text-xs" : "text-sm"
        }`}
      >
        AI Asistan
      </h2>

      <div
        className={`flex flex-col gap-3 overflow-y-auto rounded-xl border border-black/[.08] bg-white p-4 dark:border-white/[.145] dark:bg-zinc-900 ${
          compact ? "max-h-[55vh] min-h-[160px]" : "min-h-[200px]"
        }`}
      >
        {messages.length === 0 && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Bir şey sor: “bu hafta neler var?”, “yarın 15:00’e diş randevusu ekle”…
          </p>
        )}

        {messages.map((msg) => (
          <MessageRow
            key={msg.id}
            msg={msg}
            confirming={confirming === msg.id}
            onConfirm={() => handleConfirm(msg)}
            onCancel={() => handleCancel(msg)}
          />
        ))}

        {loading && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Düşünüyor…</p>
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Asistana yaz…"
          disabled={loading}
          className="flex-1 rounded-full border border-black/[.08] bg-white px-4 py-2.5 text-sm outline-none focus:border-black/30 disabled:opacity-60 dark:border-white/[.145] dark:bg-zinc-900 dark:focus:border-white/40"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="rounded-full bg-primary-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-primary-800 disabled:opacity-50"
        >
          Gönder
        </button>
      </form>
    </section>
  );
}

function MessageRow({
  msg,
  confirming,
  onConfirm,
  onCancel,
}: {
  msg: ChatMessage;
  confirming: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  // Düz metin mesajı (kullanıcı veya asistan).
  if (msg.status === "text") {
    const isUser = msg.role === "user";
    return (
      <div className={isUser ? "flex justify-end" : "flex justify-start"}>
        {isUser ? (
          <p className="max-w-[85%] rounded-2xl bg-primary-600 px-3.5 py-2 text-sm text-white">
            {msg.content}
          </p>
        ) : (
          <div className="max-w-[85%] text-sm text-zinc-800 dark:text-zinc-200 [&_p]:leading-snug [&_p+p]:mt-1.5 [&_ul]:my-1 [&_ul]:space-y-0.5 [&_ul]:pl-4 [&_ul]:list-disc [&_ol]:my-1 [&_ol]:space-y-0.5 [&_ol]:pl-4 [&_ol]:list-decimal [&_li]:leading-snug [&_strong]:font-semibold [&_strong]:text-black dark:[&_strong]:text-zinc-50 [&_h1]:text-sm [&_h1]:font-semibold [&_h2]:text-sm [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
          </div>
        )}
      </div>
    );
  }

  // Onay kartı (pending / confirmed / cancelled / failed).
  const action = msg.pendingAction!;
  const meta = ACTION_META[action.type];
  const display = action.display;
  const title =
    display?.title ?? (action.type !== "delete_event" ? undefined : "Etkinlik");
  const range = formatRange(display);

  return (
    <div className="rounded-xl border border-black/[.08] bg-white p-3.5 dark:border-white/[.145] dark:bg-zinc-900">
      <p className="text-sm font-medium text-black dark:text-zinc-50">
        {meta.icon} {meta.title}
      </p>
      <div className="my-2 border-t border-black/[.06] dark:border-white/[.1]" />

      {title && (
        <p className="text-sm font-medium text-black dark:text-zinc-50">
          {title}
        </p>
      )}
      {range && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{range}</p>
      )}
      {display?.location && (
        <p className="text-sm text-zinc-500 dark:text-zinc-500">
          📍 {display.location}
        </p>
      )}

      {msg.status === "pending" ? (
        <div className="mt-3 flex gap-2">
          <button
            onClick={onCancel}
            disabled={confirming}
            className="rounded-lg border border-black/[.12] px-3 py-1.5 text-sm font-medium transition-colors hover:bg-black/[.04] disabled:opacity-50 dark:border-white/[.18] dark:hover:bg-white/[.06]"
          >
            İptal
          </button>
          <button
            onClick={onConfirm}
            disabled={confirming}
            className="rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-primary-800 disabled:opacity-50"
          >
            {confirming ? "Uygulanıyor…" : meta.confirmLabel}
          </button>
        </div>
      ) : (
        <p
          className={
            msg.status === "confirmed"
              ? "mt-3 text-sm font-medium text-green-600 dark:text-green-400"
              : msg.status === "failed"
                ? "mt-3 text-sm text-red-600 dark:text-red-400"
                : "mt-3 text-sm text-zinc-400 dark:text-zinc-500"
          }
        >
          {msg.resultText}
        </p>
      )}
    </div>
  );
}

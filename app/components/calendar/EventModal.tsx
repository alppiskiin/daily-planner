"use client";

import { useEffect, useState } from "react";
import type { CalendarEventDetail } from "@/lib/calendar-types";
import { TIME_ZONE } from "@/lib/calendar-dates";
import { eventColor } from "@/lib/calendar-colors";
import type { ConfirmResponseBody } from "@/lib/ai-types";

const dateFmt = new Intl.DateTimeFormat("tr-TR", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("tr-TR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});

function formatWhen(event: CalendarEventDetail): string {
  if (!event.start) return "";
  const start = new Date(event.start);
  if (event.allDay) return `${dateFmt.format(start)} · Tüm gün`;
  const startStr = `${dateFmt.format(start)} · ${timeFmt.format(start)}`;
  if (event.end) return `${startStr}–${timeFmt.format(new Date(event.end))}`;
  return startStr;
}

export default function EventModal({
  event,
  onClose,
  onDeleted,
}: {
  event: CalendarEventDetail;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: { type: "delete_event", args: { eventId: event.id } },
        }),
      });
      const data = (await res.json()) as ConfirmResponseBody;
      if (res.ok && data.ok) {
        onDeleted();
      } else {
        setError(data.message ?? "Silinemedi, tekrar dene.");
        setDeleting(false);
      }
    } catch {
      setError("Silinemedi, tekrar dene.");
      setDeleting(false);
    }
  }

  const color = eventColor(event.colorId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md rounded-xl border border-black/[.08] bg-white p-5 dark:border-white/[.145] dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span
            className="mt-1.5 h-3 w-3 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />
          <h2 className="flex-1 text-lg font-semibold text-black dark:text-zinc-50">
            {event.summary}
          </h2>
          <button
            onClick={onClose}
            aria-label="Kapat"
            className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2 text-sm">
          <p className="text-zinc-700 dark:text-zinc-300">🕐 {formatWhen(event)}</p>
          {event.location && (
            <p className="text-zinc-700 dark:text-zinc-300">📍 {event.location}</p>
          )}
          {event.description && (
            <p className="whitespace-pre-wrap text-zinc-600 dark:text-zinc-400">
              {event.description}
            </p>
          )}
          {event.attendees.length > 0 && (
            <div className="mt-1">
              <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Katılımcılar ({event.attendees.length})
              </p>
              <ul className="flex flex-col gap-0.5">
                {event.attendees.map((a) => (
                  <li
                    key={a.email}
                    className="text-zinc-600 dark:text-zinc-400"
                  >
                    {a.displayName ?? a.email}
                    {a.responseStatus === "accepted" && " ✓"}
                    {a.responseStatus === "declined" && " ✕"}
                    {a.responseStatus === "tentative" && " ?"}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {error && (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            disabled
            title="Yakında"
            className="cursor-not-allowed rounded-lg border border-black/[.12] px-3 py-1.5 text-sm font-medium opacity-50 dark:border-white/[.18]"
          >
            Düzenle
          </button>

          {confirmingDelete ? (
            <>
              <button
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
                className="rounded-lg border border-black/[.12] px-3 py-1.5 text-sm font-medium hover:bg-black/[.04] disabled:opacity-50 dark:border-white/[.18] dark:hover:bg-white/[.06]"
              >
                Vazgeç
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "Siliniyor…" : "Evet, sil"}
              </button>
            </>
          ) : (
            <button
              onClick={() => setConfirmingDelete(true)}
              className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/30"
            >
              Sil
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

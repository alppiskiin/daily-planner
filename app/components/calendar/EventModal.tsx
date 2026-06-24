"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { CalendarEventDetail } from "@/lib/calendar-types";
import {
  TIME_ZONE,
  isoToLocalInput,
  localInputToIso,
} from "@/lib/calendar-dates";
import { eventColor } from "@/lib/calendar-colors";
import type { ConfirmResponseBody, PendingAction } from "@/lib/ai-types";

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

/** Bir etkinliğin başlangıç saatini datetime-local değerine çevirir (yoksa ""). */
function startInput(event: CalendarEventDetail): string {
  return event.start && !event.allDay ? isoToLocalInput(event.start) : "";
}

/** Bir etkinliğin bitiş saatini datetime-local değerine çevirir (yoksa başlangıca düşer). */
function endInput(event: CalendarEventDetail): string {
  if (event.allDay) return "";
  if (event.end) return isoToLocalInput(event.end);
  return event.start ? isoToLocalInput(event.start) : "";
}

const inputClass =
  "rounded-lg border border-black/[.12] bg-transparent px-3 py-2 text-sm text-black outline-none focus:border-black/40 disabled:opacity-50 dark:border-white/[.18] dark:text-zinc-50 dark:focus:border-white/40 dark:[color-scheme:dark]";
const labelClass = "text-xs font-medium text-zinc-500 dark:text-zinc-400";

export default function EventModal({
  event,
  onClose,
  onDeleted,
}: {
  event: CalendarEventDetail;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const router = useRouter();

  // Görüntülenen güncel veri — kaydetme başarılıysa yerel olarak tazelenir.
  const [current, setCurrent] = useState(event);

  // Düzenleme formu.
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [title, setTitle] = useState(event.summary);
  const [location, setLocation] = useState(event.location ?? "");
  const [description, setDescription] = useState(event.description ?? "");
  const [startLocal, setStartLocal] = useState(startInput(event));
  const [endLocal, setEndLocal] = useState(endInput(event));

  // Silme akışı.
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

  function startEdit() {
    setError(null);
    setSaved(false);
    setEditing(true);
  }

  function cancelEdit() {
    // Form alanlarını güncel veriye geri al.
    setTitle(current.summary);
    setLocation(current.location ?? "");
    setDescription(current.description ?? "");
    setStartLocal(startInput(current));
    setEndLocal(endInput(current));
    setError(null);
    setEditing(false);
  }

  async function handleSave() {
    setError(null);

    if (!title.trim()) {
      setError("Başlık boş olamaz.");
      return;
    }
    if (!current.allDay) {
      if (!startLocal || !endLocal) {
        setError("Başlangıç ve bitiş saati gerekli.");
        return;
      }
      const startMs = new Date(localInputToIso(startLocal)).getTime();
      const endMs = new Date(localInputToIso(endLocal)).getTime();
      if (endMs <= startMs) {
        setError("Bitiş saati başlangıçtan sonra olmalı.");
        return;
      }
    }

    const action: PendingAction = {
      type: "update_event",
      args: {
        eventId: current.id,
        title: title.trim(),
        location,
        description,
        ...(current.allDay
          ? {}
          : {
              start: localInputToIso(startLocal),
              end: localInputToIso(endLocal),
            }),
      },
    };

    setSaving(true);
    try {
      const res = await fetch("/api/ai/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as ConfirmResponseBody;
      if (res.ok && data.ok) {
        setCurrent({
          ...current,
          summary: title.trim(),
          location: location.trim() ? location : null,
          description: description.trim() ? description : null,
          start: current.allDay ? current.start : localInputToIso(startLocal),
          end: current.allDay ? current.end : localInputToIso(endLocal),
        });
        setEditing(false);
        setSaved(true);
        // Takvim grid'ini tazele (modal açık kalır).
        router.refresh();
      } else {
        setError(data.message ?? "Güncellenemedi, tekrar dene.");
      }
    } catch {
      setError("Güncellenemedi, tekrar dene.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: { type: "delete_event", args: { eventId: current.id } },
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

  const color = eventColor(current.colorId);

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
          {editing ? (
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Başlık"
              disabled={saving}
              className={`flex-1 text-lg font-semibold ${inputClass}`}
            />
          ) : (
            <h2 className="flex-1 text-lg font-semibold text-black dark:text-zinc-50">
              {current.summary}
            </h2>
          )}
          <button
            onClick={onClose}
            aria-label="Kapat"
            className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
          >
            ✕
          </button>
        </div>

        {editing ? (
          <div className="mt-4 flex flex-col gap-3">
            {current.allDay ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Tüm gün etkinliği — saat düzenlenemez.
              </p>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row">
                <label className="flex flex-1 flex-col gap-1">
                  <span className={labelClass}>Başlangıç</span>
                  <input
                    type="datetime-local"
                    value={startLocal}
                    onChange={(e) => setStartLocal(e.target.value)}
                    disabled={saving}
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-1 flex-col gap-1">
                  <span className={labelClass}>Bitiş</span>
                  <input
                    type="datetime-local"
                    value={endLocal}
                    onChange={(e) => setEndLocal(e.target.value)}
                    disabled={saving}
                    className={inputClass}
                  />
                </label>
              </div>
            )}
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Konum</span>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Konum"
                disabled={saving}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Açıklama</span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Açıklama"
                rows={3}
                disabled={saving}
                className={`resize-none ${inputClass}`}
              />
            </label>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-2 text-sm">
            <p className="text-zinc-700 dark:text-zinc-300">
              🕐 {formatWhen(current)}
            </p>
            {current.location && (
              <p className="text-zinc-700 dark:text-zinc-300">
                📍 {current.location}
              </p>
            )}
            {current.description && (
              <p className="whitespace-pre-wrap text-zinc-600 dark:text-zinc-400">
                {current.description}
              </p>
            )}
            {current.attendees.length > 0 && (
              <div className="mt-1">
                <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Katılımcılar ({current.attendees.length})
                </p>
                <ul className="flex flex-col gap-0.5">
                  {current.attendees.map((a) => (
                    <li key={a.email} className="text-zinc-600 dark:text-zinc-400">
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
        )}

        {error && (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
        )}

        {editing ? (
          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              onClick={cancelEdit}
              disabled={saving}
              className="rounded-lg border border-black/[.12] px-3 py-1.5 text-sm font-medium hover:bg-black/[.04] disabled:opacity-50 dark:border-white/[.18] dark:hover:bg-white/[.06]"
            >
              Vazgeç
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-800 disabled:opacity-50"
            >
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </button>
          </div>
        ) : (
          <div className="mt-5 flex items-center justify-between gap-2">
            {saved ? (
              <span className="text-sm font-medium text-green-600 dark:text-green-400">
                ✓ Güncellendi
              </span>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                onClick={startEdit}
                className="rounded-lg border border-black/[.12] px-3 py-1.5 text-sm font-medium hover:bg-black/[.04] dark:border-white/[.18] dark:hover:bg-white/[.06]"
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
        )}
      </div>
    </div>
  );
}

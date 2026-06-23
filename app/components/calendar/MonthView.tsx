"use client";

import { useRouter } from "next/navigation";
import type { CalendarEventDetail } from "@/lib/calendar-types";
import {
  monthGrid,
  isToday,
  isPast,
  isSameMonth,
  ymdOf,
  buildCalendarUrl,
} from "@/lib/calendar-dates";
import { eventColor } from "@/lib/calendar-colors";

const WEEKDAY_LABELS = [
  "Pzt",
  "Sal",
  "Çar",
  "Per",
  "Cum",
  "Cmt",
  "Paz",
];

const MAX_PER_CELL = 3;

export default function MonthView({
  date,
  events,
  onSelect,
}: {
  date: string;
  events: CalendarEventDetail[];
  onSelect: (event: CalendarEventDetail) => void;
}) {
  const router = useRouter();
  const grid = monthGrid(date);

  // Etkinlikleri başlangıç gününe göre grupla.
  const byDay = new Map<string, CalendarEventDetail[]>();
  for (const e of events) {
    if (!e.start) continue;
    const key = ymdOf(new Date(e.start));
    const list = byDay.get(key);
    if (list) list.push(e);
    else byDay.set(key, [e]);
  }

  return (
    <div>
      {/* Hafta günü başlıkları */}
      <div className="grid grid-cols-7 border-b border-black/[.08] dark:border-white/[.145]">
        {WEEKDAY_LABELS.map((w) => (
          <div
            key={w}
            className="px-2 py-1.5 text-center text-xs text-zinc-500 dark:text-zinc-400"
          >
            {w}
          </div>
        ))}
      </div>

      {/* 6 hafta × 7 gün */}
      <div className="grid grid-cols-7">
        {grid.map((d) => {
          const dayEvents = byDay.get(d) ?? [];
          const inMonth = isSameMonth(d, date);
          const today = isToday(d);
          const past = isPast(d);
          return (
            <button
              key={d}
              onClick={() => router.push(buildCalendarUrl("day", d))}
              className={`flex min-h-[96px] flex-col gap-1 border-b border-r border-black/[.06] p-1.5 text-left align-top dark:border-white/[.08] ${
                inMonth ? "" : "bg-zinc-50/60 dark:bg-zinc-950/40"
              } ${past && inMonth ? "opacity-60" : ""} hover:bg-black/[.02] dark:hover:bg-white/[.04]`}
            >
              <span
                className={`text-xs font-medium ${
                  today
                    ? "flex h-5 w-5 items-center justify-center rounded-full bg-primary-600 text-white"
                    : inMonth
                      ? "text-zinc-700 dark:text-zinc-300"
                      : "text-zinc-400 dark:text-zinc-600"
                }`}
              >
                {d.slice(8)}
              </span>

              <span className="flex flex-col gap-0.5">
                {dayEvents.slice(0, MAX_PER_CELL).map((e) => {
                  const color = eventColor(e.colorId);
                  return (
                    <span
                      key={e.id}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onSelect(e);
                      }}
                      className="truncate rounded px-1 py-0.5 text-[11px] font-medium"
                      style={{ backgroundColor: `${color}22`, color }}
                    >
                      {e.summary}
                    </span>
                  );
                })}
                {dayEvents.length > MAX_PER_CELL && (
                  <span className="px-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                    +{dayEvents.length - MAX_PER_CELL} daha
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

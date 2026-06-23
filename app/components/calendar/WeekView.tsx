"use client";

import type { CalendarEventDetail } from "@/lib/calendar-types";
import { weekDays, ymdToDate, isToday, TIME_ZONE } from "@/lib/calendar-dates";
import DayColumn, {
  HOURS,
  HOUR_ROW_PX,
  COLUMN_HEIGHT,
} from "./DayColumn";

const weekdayFmt = new Intl.DateTimeFormat("tr-TR", {
  timeZone: TIME_ZONE,
  weekday: "short",
});

export default function WeekView({
  date,
  events,
  onSelect,
}: {
  date: string;
  events: CalendarEventDetail[];
  onSelect: (event: CalendarEventDetail) => void;
}) {
  const days = weekDays(date);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px]">
        {/* Gün başlıkları */}
        <div className="grid grid-cols-[48px_repeat(7,1fr)] border-b border-black/[.08] dark:border-white/[.145]">
          <div />
          {days.map((d) => {
            const today = isToday(d);
            return (
              <div
                key={d}
                className={`px-1 py-2 text-center ${
                  today ? "bg-primary-50 dark:bg-primary-900/20" : ""
                }`}
              >
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  {weekdayFmt.format(ymdToDate(d))}
                </div>
                <div
                  className={`text-sm font-semibold ${
                    today
                      ? "text-primary-600 dark:text-primary-100"
                      : "text-black dark:text-zinc-50"
                  }`}
                >
                  {d.slice(8)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Saat gutter + 7 kolon */}
        <div className="grid grid-cols-[48px_repeat(7,1fr)]">
          {/* Saat etiketleri */}
          <div className="relative" style={{ height: COLUMN_HEIGHT }}>
            {HOURS.map((h) => (
              <div
                key={h}
                className="relative text-right"
                style={{ height: HOUR_ROW_PX }}
              >
                <span className="absolute -top-2 right-1 text-[10px] text-zinc-400">
                  {String(h).padStart(2, "0")}:00
                </span>
              </div>
            ))}
          </div>

          {/* Gün kolonları */}
          {days.map((d) => (
            <div
              key={d}
              className={`border-l border-black/[.06] dark:border-white/[.08] ${
                isToday(d) ? "bg-primary-50/40 dark:bg-primary-900/10" : ""
              }`}
            >
              <DayColumn
                dayYmd={d}
                events={events}
                showNowLine
                onSelect={onSelect}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

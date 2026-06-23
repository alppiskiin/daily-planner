"use client";

import type { CalendarEventDetail } from "@/lib/calendar-types";
import { ymdToDate, isToday, TIME_ZONE } from "@/lib/calendar-dates";
import DayColumn, { HOURS, HOUR_ROW_PX, COLUMN_HEIGHT } from "./DayColumn";

const dayLabelFmt = new Intl.DateTimeFormat("tr-TR", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
});

export default function DayView({
  date,
  events,
  onSelect,
}: {
  date: string;
  events: CalendarEventDetail[];
  onSelect: (event: CalendarEventDetail) => void;
}) {
  return (
    <div>
      {/* Gün başlığı */}
      <div
        className={`border-b border-black/[.08] px-3 py-2 text-sm font-semibold dark:border-white/[.145] ${
          isToday(date)
            ? "text-primary-600 dark:text-primary-100"
            : "text-black dark:text-zinc-50"
        }`}
      >
        {dayLabelFmt.format(ymdToDate(date))}
      </div>

      {/* Saat gutter + tek kolon */}
      <div className="grid grid-cols-[48px_1fr]">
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

        <div className="border-l border-black/[.06] dark:border-white/[.08]">
          <DayColumn
            dayYmd={date}
            events={events}
            showNowLine
            onSelect={onSelect}
          />
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  type CalendarView,
  buildCalendarUrl,
  monthGrid,
  shift,
  isToday,
  isSameMonth,
  ymdToDate,
  TIME_ZONE,
} from "@/lib/calendar-dates";

const monthTitleFmt = new Intl.DateTimeFormat("tr-TR", {
  timeZone: TIME_ZONE,
  month: "long",
  year: "numeric",
});

const WEEKDAY_LABELS = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];

export default function MiniCalendar({
  view,
  date,
}: {
  view: CalendarView;
  date: string;
}) {
  const router = useRouter();
  // Mini takvimde gezilen ay; seçili tarihten bağımsız yerel state.
  const [displayYmd, setDisplayYmd] = useState(date);
  const grid = monthGrid(displayYmd);

  return (
    <div className="w-[160px] shrink-0">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium capitalize text-black dark:text-zinc-50">
          {monthTitleFmt.format(ymdToDate(displayYmd))}
        </span>
        <div className="flex gap-0.5">
          <button
            aria-label="Önceki ay"
            onClick={() => setDisplayYmd((d) => shift("month", d, -1))}
            className="flex h-6 w-6 items-center justify-center rounded hover:bg-black/[.05] dark:hover:bg-white/[.08]"
          >
            ‹
          </button>
          <button
            aria-label="Sonraki ay"
            onClick={() => setDisplayYmd((d) => shift("month", d, 1))}
            className="flex h-6 w-6 items-center justify-center rounded hover:bg-black/[.05] dark:hover:bg-white/[.08]"
          >
            ›
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAY_LABELS.map((w) => (
          <span key={w} className="text-[10px] text-zinc-400">
            {w}
          </span>
        ))}
        {grid.map((d) => {
          const selected = d === date;
          const today = isToday(d);
          const inMonth = isSameMonth(d, displayYmd);
          return (
            <button
              key={d}
              onClick={() => router.push(buildCalendarUrl(view, d))}
              className={[
                "flex h-6 w-6 items-center justify-center rounded-full text-[11px]",
                selected
                  ? "bg-primary-600 font-semibold text-white"
                  : today
                    ? "font-semibold text-primary-600 dark:text-primary-100"
                    : inMonth
                      ? "text-zinc-700 hover:bg-black/[.05] dark:text-zinc-300 dark:hover:bg-white/[.08]"
                      : "text-zinc-300 hover:bg-black/[.05] dark:text-zinc-600 dark:hover:bg-white/[.08]",
              ].join(" ")}
            >
              {d.slice(8)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

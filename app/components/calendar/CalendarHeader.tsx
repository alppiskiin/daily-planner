"use client";

import { useRouter } from "next/navigation";
import {
  type CalendarView,
  buildCalendarUrl,
  shift,
  ymdToDate,
  TIME_ZONE,
} from "@/lib/calendar-dates";

const titleFmt = new Intl.DateTimeFormat("tr-TR", {
  timeZone: TIME_ZONE,
  month: "long",
  year: "numeric",
});

const VIEWS: { value: CalendarView; label: string }[] = [
  { value: "day", label: "Gün" },
  { value: "week", label: "Hafta" },
  { value: "month", label: "Ay" },
];

export default function CalendarHeader({
  view,
  date,
}: {
  view: CalendarView;
  date: string;
}) {
  const router = useRouter();

  const go = (nextView: CalendarView, nextDate: string) =>
    router.push(buildCalendarUrl(nextView, nextDate));

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <h1 className="text-base font-medium capitalize tracking-tight text-black dark:text-zinc-50">
          {titleFmt.format(ymdToDate(date))}
        </h1>
        <div className="flex items-center gap-1">
          <button
            aria-label="Önceki"
            onClick={() => go(view, shift(view, date, -1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/[.08] text-lg hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-white/[.06]"
          >
            ‹
          </button>
          <button
            aria-label="Sonraki"
            onClick={() => go(view, shift(view, date, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/[.08] text-lg hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-white/[.06]"
          >
            ›
          </button>
        </div>
      </div>

      {/* Görünüm toggle — mobilde gizli (mobilde sadece Gün) */}
      <div className="hidden items-center rounded-lg border border-black/[.08] p-0.5 dark:border-white/[.145] sm:flex">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            onClick={() => go(v.value, date)}
            className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${
              view === v.value
                ? "bg-primary-600 text-white"
                : "text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.06]"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>
    </div>
  );
}

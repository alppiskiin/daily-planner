"use client";

import type { CalendarEventDetail } from "@/lib/calendar-types";
import {
  HOUR_START,
  HOUR_END,
  eventLayout,
  nowPosition,
  ymdOf,
} from "@/lib/calendar-dates";
import { eventColor } from "@/lib/calendar-colors";

/** Tek bir saat satırının piksel yüksekliği. Day & Week aynı değeri kullanır. */
export const HOUR_ROW_PX = 48;
export const WINDOW_HOURS = HOUR_END - HOUR_START;
export const COLUMN_HEIGHT = WINDOW_HOURS * HOUR_ROW_PX;

/** 07..22 saat etiketleri için. */
export const HOURS = Array.from(
  { length: WINDOW_HOURS },
  (_, i) => HOUR_START + i,
);

function startsOnDay(event: CalendarEventDetail, dayYmd: string): boolean {
  if (!event.start) return false;
  return ymdOf(new Date(event.start)) === dayYmd;
}

export default function DayColumn({
  dayYmd,
  events,
  showNowLine = false,
  onSelect,
}: {
  dayYmd: string;
  events: CalendarEventDetail[];
  showNowLine?: boolean;
  onSelect: (event: CalendarEventDetail) => void;
}) {
  const dayEvents = events.filter((e) => startsOnDay(e, dayYmd));
  const timed = dayEvents.filter((e) => !e.allDay && e.start);
  const allDay = dayEvents.filter((e) => e.allDay);
  const now = showNowLine ? nowPosition() : null;

  return (
    <div className="relative" style={{ height: COLUMN_HEIGHT }}>
      {/* Saat ızgarası (arka plan çizgileri) */}
      {HOURS.map((h) => (
        <div
          key={h}
          className="border-t border-black/[.06] dark:border-white/[.08]"
          style={{ height: HOUR_ROW_PX }}
        />
      ))}

      {/* Tüm gün etkinlikleri — üstte ince çipler */}
      {allDay.length > 0 && (
        <div className="absolute inset-x-0.5 top-0.5 flex flex-col gap-0.5">
          {allDay.map((e) => {
            const color = eventColor(e.colorId);
            return (
              <button
                key={e.id}
                onClick={() => onSelect(e)}
                className="truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium"
                style={{ backgroundColor: `${color}22`, color }}
              >
                {e.summary}
              </button>
            );
          })}
        </div>
      )}

      {/* Zamanlı etkinlikler */}
      {timed.map((e) => {
        const { topPct, heightPct } = eventLayout(e.start!, e.end);
        const color = eventColor(e.colorId);
        return (
          <button
            key={e.id}
            onClick={() => onSelect(e)}
            className="absolute inset-x-0.5 overflow-hidden rounded-md border-l-[3px] px-1.5 py-0.5 text-left"
            style={{
              top: `${topPct}%`,
              height: `${heightPct}%`,
              minHeight: 16,
              backgroundColor: `${color}1f`,
              borderColor: color,
            }}
          >
            <span
              className="block truncate text-[11px] font-medium leading-tight"
              style={{ color }}
            >
              {e.summary}
            </span>
            {e.location && (
              <span className="block truncate text-[10px] text-zinc-500">
                {e.location}
              </span>
            )}
          </button>
        );
      })}

      {/* "Şu an" çizgisi */}
      {now !== null && (
        <div
          className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
          style={{ top: `${now * 100}%` }}
        >
          <span className="h-2 w-2 -translate-x-1/2 rounded-full bg-red-500" />
          <span className="h-px flex-1 bg-red-500" />
        </div>
      )}
    </div>
  );
}

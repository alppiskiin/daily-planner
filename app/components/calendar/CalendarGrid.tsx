"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { CalendarEventDetail } from "@/lib/calendar-types";
import type { CalendarView } from "@/lib/calendar-dates";
import WeekView from "./WeekView";
import DayView from "./DayView";
import MonthView from "./MonthView";
import EventModal from "./EventModal";

/** <640px ekranı tespit eder (SSR-güvenli: ilk render false). */
function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return mobile;
}

export default function CalendarGrid({
  view,
  date,
  events,
}: {
  view: CalendarView;
  date: string;
  events: CalendarEventDetail[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<CalendarEventDetail | null>(null);
  const isMobile = useIsMobile();

  // Mobilde Hafta/Ay grid'leri sığmaz: görünümü zorla Gün'e indir.
  const effectiveView = isMobile ? "day" : view;

  return (
    <div className="rounded-xl border border-black/[.08] bg-white p-2 dark:border-white/[.145] dark:bg-zinc-900">
      {effectiveView === "day" && (
        <DayView date={date} events={events} onSelect={setSelected} />
      )}
      {effectiveView === "week" && (
        <WeekView date={date} events={events} onSelect={setSelected} />
      )}
      {effectiveView === "month" && (
        <MonthView date={date} events={events} onSelect={setSelected} />
      )}

      {selected && (
        <EventModal
          key={selected.id}
          event={selected}
          onClose={() => setSelected(null)}
          onDeleted={() => {
            setSelected(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

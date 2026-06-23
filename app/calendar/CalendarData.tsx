import { listRange } from "@/lib/calendar";
import { getRange, type CalendarView } from "@/lib/calendar-dates";
import CalendarGrid from "@/app/components/calendar/CalendarGrid";

/**
 * Suspense child (async server component): seçili aralığı çeker ve grid'i
 * render eder. Suspense key'i view+date olduğu için her navigasyonda yeniden
 * mount olur → fallback (iskelet) görünür.
 */
export default async function CalendarData({
  accessToken,
  view,
  date,
}: {
  accessToken: string;
  view: CalendarView;
  date: string;
}) {
  const { from, to } = getRange(view, date);
  const events = await listRange(accessToken, from, to);
  return <CalendarGrid view={view} date={date} events={events} />;
}

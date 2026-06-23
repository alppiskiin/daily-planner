import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { normalizeView, normalizeDate } from "@/lib/calendar-dates";
import TopNav from "@/app/components/TopNav";
import CalendarHeader from "@/app/components/calendar/CalendarHeader";
import MiniCalendar from "@/app/components/calendar/MiniCalendar";
import CalendarData from "./CalendarData";
import AiChat from "@/app/components/AiChat";

function GridSkeleton() {
  return (
    <div className="flex h-[400px] items-center justify-center rounded-xl border border-black/[.08] bg-white text-sm text-zinc-400 dark:border-white/[.145] dark:bg-zinc-900">
      Yükleniyor…
    </div>
  );
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await auth();
  if (!session?.user || !session.accessToken || session.error === "RefreshAccessTokenError") {
    redirect("/");
  }

  const sp = await searchParams;
  const view = normalizeView(sp.view);
  const date = normalizeDate(sp.date);

  return (
    <div className="flex flex-1 flex-col overflow-y-auto bg-zinc-50 px-4 py-6 font-sans dark:bg-black">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        <div className="flex items-center justify-between">
          <TopNav active="calendar" />
        </div>

        <CalendarHeader view={view} date={date} />

        <div className="flex flex-col gap-4 lg:flex-row">
          {/* Sol: mini takvim (mobilde gizli) */}
          <div className="hidden lg:block">
            <MiniCalendar view={view} date={date} />
          </div>

          {/* Orta: görünüm */}
          <div className="min-w-0 flex-1">
            <Suspense key={`${view}-${date}`} fallback={<GridSkeleton />}>
              <CalendarData
                accessToken={session.accessToken}
                view={view}
                date={date}
              />
            </Suspense>
          </div>

          {/* Sağ: kompakt AI paneli (mobilde gizli) */}
          <div className="hidden w-[260px] shrink-0 lg:block">
            <AiChat compact />
          </div>
        </div>
      </div>
    </div>
  );
}

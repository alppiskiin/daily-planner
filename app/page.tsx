import Link from "next/link";
import { auth, signIn, signOut } from "@/auth";
import { getDashboardData, type SimpleEvent } from "@/lib/calendar";
import AiChat from "@/app/components/AiChat";
import TopNav from "@/app/components/TopNav";
import SmartSuggestions from "@/app/components/SmartSuggestions";

const timeFormatter = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  hour: "2-digit",
  minute: "2-digit",
});

function eventTime(event: SimpleEvent): string {
  if (event.allDay || !event.start) return "Tüm gün";
  return timeFormatter.format(new Date(event.start));
}

export default async function Home() {
  const session = await auth();

  if (!session?.user || session.error === "RefreshAccessTokenError") {
    return (
      <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 font-sans dark:bg-black">
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button
            type="submit"
            className="flex h-12 items-center justify-center gap-3 rounded-full bg-primary-600 px-6 text-base font-medium text-white transition-colors hover:bg-primary-800"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"
              />
              <path
                fill="#34A853"
                d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"
              />
              <path
                fill="#FBBC05"
                d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"
              />
              <path
                fill="#EA4335"
                d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"
              />
            </svg>
            Google ile Giriş Yap
          </button>
        </form>
      </div>
    );
  }

  const firstName = session.user.name?.split(" ")[0] ?? "";
  const data = await getDashboardData(session.accessToken!);

  // Özet cümlesi.
  let summary: string;
  if (data.todayCount === 0) {
    summary = "Bugün planlanmış etkinliğin yok. Keyfini çıkar! ☕";
  } else if (data.nextEvent) {
    summary = `Bugün ${data.todayCount} etkinliğin var. Sıradaki: ${eventTime(
      data.nextEvent,
    )} ${data.nextEvent.summary}.`;
  } else {
    summary = `Bugün ${data.todayCount} etkinliğin var, hepsi tamamlandı.`;
  }

  const stats = [
    { label: "Bugün etkinlik", value: String(data.todayCount) },
    { label: "Bu hafta toplam", value: String(data.weekCount) },
    { label: "Bugün kalan boş saat", value: `${data.freeHoursToday} sa` },
  ];

  return (
    <div className="flex flex-1 flex-col items-center overflow-y-auto bg-zinc-50 px-4 py-10 font-sans dark:bg-black">
      <div className="flex w-full max-w-3xl flex-col gap-8">
        <TopNav active="dashboard" />

        {/* Üst: selamlama + özet */}
        <header className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {session.user.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={session.user.image}
                  alt={session.user.name ?? "Avatar"}
                  width={44}
                  height={44}
                  className="rounded-full"
                />
              )}
              <h1 className="text-xl font-medium tracking-tight text-black dark:text-zinc-50">
                İyi günler {firstName} 👋
              </h1>
            </div>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <button
                type="submit"
                className="shrink-0 rounded-full border border-solid border-black/[.08] px-4 py-2 text-sm font-medium transition-colors hover:border-transparent hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-[#1a1a1a]"
              >
                Çıkış
              </button>
            </form>
          </div>
          <p className="text-zinc-600 dark:text-zinc-400">{summary}</p>
        </header>

        {/* Rakam bandı */}
        <div className="grid grid-cols-3 gap-3">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-black/[.08] bg-white p-4 dark:border-white/[.145] dark:bg-zinc-900"
            >
              <p className="text-2xl font-medium text-black dark:text-zinc-50">
                {s.value}
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {s.label}
              </p>
            </div>
          ))}
        </div>

        {/* İki kart grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Sol: Bugün */}
          <div className="rounded-xl border border-black/[.08] bg-white p-4 dark:border-white/[.145] dark:bg-zinc-900">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-medium tracking-tight text-black dark:text-zinc-50">
                  Bugün
                </h2>
                <span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-800 dark:bg-primary-950 dark:text-primary-100">
                  {data.todayCount} etkinlik
                </span>
              </div>
              <Link
                href="/calendar"
                className="text-sm font-medium text-primary-600 hover:underline dark:text-primary-100"
              >
                Tüm takvim →
              </Link>
            </div>
            {data.todayEvents.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Bugün etkinlik yok.
              </p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {data.todayEvents.map((event) => (
                  <li key={event.id} className="flex gap-3 text-sm">
                    <span className="w-12 shrink-0 font-medium text-zinc-500 dark:text-zinc-400">
                      {eventTime(event)}
                    </span>
                    <span className="flex-1">
                      <span className="text-black dark:text-zinc-50">
                        {event.summary}
                      </span>
                      {event.location && (
                        <span className="block text-xs text-zinc-500 dark:text-zinc-500">
                          📍 {event.location}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Sağ: Akıllı öneriler */}
          <div className="rounded-xl border border-black/[.08] bg-white p-4 dark:border-white/[.145] dark:bg-zinc-900">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-sm font-medium tracking-tight text-black dark:text-zinc-50">
                Akıllı öneriler
              </h2>
              <span className="rounded-full bg-accent-50 px-2.5 py-1 text-xs font-medium text-accent-800 dark:bg-accent-950 dark:text-accent-100">
                Gemini
              </span>
            </div>
            <SmartSuggestions />
          </div>
        </div>

        {/* Alt: AI Asistan sohbeti */}
        <AiChat />
      </div>
    </div>
  );
}

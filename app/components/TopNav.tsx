import Link from "next/link";
import { ThemeToggle } from "@/app/components/ThemeToggle";

/** Dashboard ile Takvim arasında geçiş için üst sekme navigasyonu. */
export default function TopNav({
  active,
}: {
  active: "dashboard" | "calendar";
}) {
  const tabs = [
    { key: "dashboard", label: "Dashboard", href: "/" },
    { key: "calendar", label: "Takvim", href: "/calendar" },
  ] as const;

  return (
    <nav className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              active === t.key
                ? "bg-primary-600 text-white"
                : "text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.06]"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>
      <ThemeToggle />
    </nav>
  );
}

"use client";

import { useEffect, useState } from "react";

export default function SmartSuggestions() {
  const [loading, setLoading] = useState(true);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/ai/suggestions")
      .then((res) => (res.ok ? res.json() : { suggestions: [] }))
      .then((data: { suggestions: string[] }) => setSuggestions(data.suggestions ?? []))
      .catch(() => setSuggestions([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="h-4 w-4/5 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
        <div className="h-4 w-3/5 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
      </div>
    );
  }

  if (suggestions.length === 0) {
    return (
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        Bugün için öneri üretilemiyor.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {suggestions.map((s, i) => (
        <li key={i} className="text-sm text-zinc-600 dark:text-zinc-400">
          <span className="text-accent-600">•</span> {s}
        </li>
      ))}
    </ul>
  );
}

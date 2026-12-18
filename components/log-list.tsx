"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deleteHistory, getHistory, type HistoryEntry } from "@/lib/data/offline-store";
import { SYNCED_EVENT } from "@/lib/data/tombstones";
import { buttonVariants } from "@/components/ui/button-variants";

function when(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function minutes(a: string, b: string) {
  return Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000));
}

export function LogList({ onDelete }: { onDelete?: () => void } = {}) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [armed, setArmed] = useState<string | null>(null);

  useEffect(() => {
    const load = () => void getHistory().then(setEntries);
    load();
    window.addEventListener(SYNCED_EVENT, load);
    return () => window.removeEventListener(SYNCED_EVENT, load);
  }, []);

  if (entries === null) return null;

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-app border border-border bg-surface p-5">
        <p className="font-body text-sm text-text-muted">
          Nothing yet. Pick a coach, start a day, and finish it. It shows up here with every set you logged.
        </p>
        <Link href="/" className={buttonVariants({ size: "sm" })}>
          Pick a coach
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {entries.map((e) => (
        <article key={e.sessionId} className="rounded-app border border-border bg-surface p-4">
          <div className="flex items-baseline justify-between gap-2">
            <Link
              href={e.videoId.startsWith("train-") ? `/train/${e.videoId.slice(6)}/` : `/day/${e.videoId}/`}
              className="font-display text-2xl font-bold uppercase leading-none">
              {e.day}
            </Link>
            <span className="font-body shrink-0 text-[11px] uppercase tracking-wide text-text-muted">
              {when(e.completedAt)}
            </span>
          </div>
          <p className="font-body mt-1 text-xs text-text-muted">
            {e.coachName} · {minutes(e.startedAt, e.completedAt)} min ·{" "}
            {e.exercises.reduce((n, x) => n + x.sets.length, 0)} sets
          </p>
          {e.exercises.length > 0 && (
            <ul className="font-body mt-3 flex flex-col gap-1 border-t border-border pt-3 text-sm">
              {e.exercises.map((x) => (
                <li key={x.name} className="flex justify-between gap-3">
                  <span>{x.name}</span>
                  <span className="text-right text-text-muted">
                    {x.sets
                      .map((s) => [s.weight, s.reps, s.seconds != null ? `${s.seconds}s` : null].filter((v) => v != null).join("×") || "✓")
                      .join(", ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={async () => {
              // Two taps, so a stray thumb between sets can't wipe a workout.
              if (armed !== e.sessionId) return setArmed(e.sessionId);
              await deleteHistory(e.sessionId);
              setEntries((prev) => prev?.filter((p) => p.sessionId !== e.sessionId) ?? null);
              onDelete?.();
            }}
            className="font-body mt-3 text-[11px] uppercase tracking-wide text-text-muted hover:text-danger"
          >
            {armed === e.sessionId ? "Tap again to delete" : "Delete"}
          </button>
        </article>
      ))}
    </div>
  );
}

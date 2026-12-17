/* eslint-disable @next/next/no-img-element -- static export, YouTube thumbnail */
import Link from "next/link";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { planMinutes } from "@/lib/plan";
import type { PlayerDay } from "./player-shell";

/** "Review before starting" screen: the whole day at a glance. */
export function PlayerReview({ day, onStart }: { day: PlayerDay; onStart: () => void }) {
  const rounds = day.rounds ?? 1;
  const oneRound = day.exercises.slice(0, day.exercises.length / rounds);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-surface-2">
        {day.thumbUrl && (
          <img src={day.thumbUrl} alt="" className="absolute inset-0 h-full w-full scale-[1.34] object-cover grayscale-[35%]" />
        )}
        <div className="absolute inset-0 scrim" />
        <Link
          href={day.backHref}
          aria-label="Close"
          className="safe-top absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white"
        >
          <X size={18} />
        </Link>
        <div className="absolute inset-x-0 bottom-0 p-5">
          <p className="font-body text-[11px] font-semibold uppercase tracking-[0.18em] text-primary-soft">
            {day.coachName}
          </p>
          <h1 className="font-display text-4xl font-extrabold uppercase leading-[0.9] tracking-tight text-white">
            {day.day}
          </h1>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-5">
        {day.before && (
          <p className="font-body rounded-app border border-primary/50 bg-surface p-3 text-sm leading-snug">{day.before}</p>
        )}
        <p className="font-body text-xs font-semibold uppercase tracking-[0.15em] text-text-muted">
          {oneRound.length} exercises{rounds > 1 ? ` · ${rounds} rounds` : ""} · ~{planMinutes(day.exercises)} min
        </p>
        {oneRound.map((m, i) => (
          <div key={m.key} className="flex items-center gap-3">
            <span className="font-display w-6 text-center text-lg text-primary">{i + 1}</span>
            <div className="flex-1">
              <p className="font-body text-sm font-medium text-text">{m.name}</p>
              <p className="font-body text-xs uppercase tracking-wide text-text-muted">
                {m.label}
                {m.loadLabel ? ` · ${m.loadLabel}` : ""}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="safe-bottom border-t border-border px-5 py-4">
        <Button size="lg" className="w-full" onClick={onStart}>
          Let&apos;s go
        </Button>
      </div>
    </div>
  );
}

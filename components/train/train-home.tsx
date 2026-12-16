"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { LIFTS, TRAIN_DAYS, estimateMinutes, estimate1RM, hasAnyMax } from "@/lib/basics";
import { useMaxes } from "./use-maxes";

export function TrainHome() {
  const maxes = useMaxes();
  if (!maxes) return null;
  const set = hasAnyMax(maxes);

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3 rounded-app border border-border bg-surface p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide">Your numbers</h2>
          <Link href="/train/maxes/" className="font-body text-[11px] uppercase tracking-[0.15em] text-primary-soft">
            {set ? "Edit" : "Set them"}
          </Link>
        </div>
        {set ? (
          <ul className="font-body grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {LIFTS.filter((l) => maxes.lifts[l.id]).map((l) => (
              <li key={l.id} className="flex justify-between gap-2">
                <span className="text-text-muted">{l.name}</span>
                <span>
                  ~{Math.round(estimate1RM(maxes.lifts[l.id]!))} {maxes.unit}
                </span>
              </li>
            ))}
            {maxes.pullups != null && (
              <li className="flex justify-between gap-2">
                <span className="text-text-muted">Pull-ups</span>
                <span>{maxes.pullups} reps</span>
              </li>
            )}
          </ul>
        ) : (
          <>
            <p className="font-body text-sm text-text-muted">
              Put in your best guess for each big lift: a weight and how many reps you can do with it. Every set
              gets a weight from that.
            </p>
            <Link href="/train/maxes/" className={buttonVariants({ className: "w-full" })}>
              Set my numbers
            </Link>
          </>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between border-b border-border pb-2">
          <h2 className="font-display text-2xl font-bold uppercase tracking-tight">Pick a day</h2>
          <span className="font-body text-[11px] uppercase tracking-[0.15em] text-text-muted">Max effort</span>
        </div>
        {TRAIN_DAYS.map((d) => (
          <Link
            key={d.id}
            href={`/train/${d.id}/`}
            className="flex items-center gap-4 rounded-app border border-border bg-surface p-4 active:border-primary"
          >
            <div className="flex-1">
              <p className="font-display text-2xl font-bold uppercase leading-none">{d.name}</p>
              <p className="font-body mt-1 text-xs uppercase tracking-wide text-text-muted">
                {d.focus} · {d.moves.length} exercises · ~{estimateMinutes(d)} min
              </p>
            </div>
            <ChevronRight size={20} className="text-text-muted" aria-hidden />
          </Link>
        ))}
      </section>
    </div>
  );
}

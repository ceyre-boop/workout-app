"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { formatSet, formatUsual, type ExerciseStat, type Trend } from "@/lib/progress";
import { cn } from "@/lib/utils";

const SHOW = 8;

function TrendMark({ trend }: { trend: Trend | null }) {
  if (!trend) return <span className="w-4" aria-hidden />;
  const Icon = trend === "up" ? ArrowUp : trend === "down" ? ArrowDown : Minus;
  return (
    <Icon
      size={16}
      aria-label={`Trend ${trend}`}
      className={cn(trend === "up" ? "text-success" : trend === "down" ? "text-danger" : "text-text-muted")}
    />
  );
}

/** One row per exercise: name, usual, best, trend, times done. */
export function ExerciseList({ stats, unit }: { stats: ExerciseStat[]; unit: string }) {
  const [open, setOpen] = useState(false);
  const shown = open ? stats : stats.slice(0, SHOW);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-2xl font-bold uppercase leading-none">Exercises</h2>
      <ul className="flex flex-col divide-y divide-border rounded-app border border-border bg-surface">
        {shown.map((s) => (
          <li key={s.key} className="flex items-center gap-3 px-4 py-3">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-body truncate text-sm font-semibold">{s.name}</span>
              <span className="font-body text-xs text-text-muted">
                Usual {formatUsual(s.usual, unit)} · Best {formatSet(s.best, unit)}
              </span>
            </div>
            <TrendMark trend={s.trend} />
            <span className="font-body w-8 shrink-0 text-right text-xs text-text-muted">{s.timesDone}×</span>
          </li>
        ))}
      </ul>
      {stats.length > SHOW && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="font-body self-start text-[11px] uppercase tracking-wide text-text-muted hover:text-text"
        >
          {open ? "Show less" : `Show all ${stats.length}`}
        </button>
      )}
    </section>
  );
}

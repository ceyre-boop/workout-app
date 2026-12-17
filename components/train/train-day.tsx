"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button-variants";
import { ChevronDown } from "lucide-react";
import { restLabel } from "@/components/content/prescription";
import { MoveModel } from "@/components/content/move-model";
import { AFTER_NOTE, BEFORE_NOTE, estimateMinutes, getTrainDay, planDay } from "@/lib/basics";
import { useMaxes } from "./use-maxes";

export function TrainDay({ dayId }: { dayId: string }) {
  const maxes = useMaxes();
  const day = getTrainDay(dayId);
  if (!day || !maxes) return null;
  const plan = planDay(day, maxes);
  const missing = [...new Set(plan.map((p) => p.missing).filter(Boolean))];

  return (
    <div className="flex flex-col gap-6 px-5 pb-8">
      <header className="flex flex-col gap-2">
        <div className="h-1 w-8 bg-primary" aria-hidden />
        <h1 className="font-display text-5xl font-extrabold uppercase leading-[0.85] tracking-tight">{day.name}</h1>
        <p className="font-body text-xs uppercase tracking-[0.12em] text-text-muted">
          OFFSEASON program · {day.moves.length} exercises · ~{estimateMinutes(day)} min + your warm-up
        </p>
        <Link href={`/player/train/${day.id}/`} className={buttonVariants({ size: "lg", className: "mt-2 w-full" })}>
          Start workout
        </Link>
      </header>

      {missing.length > 0 && (
        <Link href="/train/maxes/" className="font-body rounded-app border border-primary/60 bg-surface p-3 text-sm">
          No number yet for {missing.join(", ")}, so those sets have no weight. <span className="text-primary-soft underline underline-offset-4">Set them</span>
        </Link>
      )}

      <section className="rounded-app border border-border bg-surface p-4">
        <h2 className="font-display text-lg font-bold uppercase tracking-wide">Before</h2>
        <p className="font-body mt-1 text-sm text-text-muted">{BEFORE_NOTE}</p>
      </section>

      <section className="flex flex-col gap-3">
        {plan.map((m, i) => (
          <article key={m.name} className="rounded-app border border-border bg-surface p-4">
            <div className="flex items-start gap-3">
              <span className="font-display w-6 shrink-0 text-2xl font-bold leading-none text-primary">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <MoveModel name={m.name} still className="float-right -mt-1 ml-2 h-20 w-20" />
                <h3 className="font-display text-2xl font-bold uppercase leading-none">{m.name}</h3>
                <p className="font-display mt-1.5 text-lg font-bold uppercase leading-none text-primary-soft">{m.loadLabel}</p>
                <p className="font-body mt-1.5 text-xs uppercase tracking-wide text-text">
                  {m.targets.length} sets · {m.repsLabel}
                  <span className="text-text-muted"> · {restLabel(m.restSeconds)}</span>
                </p>
                <ol className="font-body mt-3 flex flex-col gap-0.5 text-sm">
                  {m.targets.map((t, j) => (
                    <li key={j} className="flex gap-3">
                      <span className="w-12 text-text-muted">Set {j + 1}</span>
                      <span className="flex-1">
                        {[t.weight ? `${t.weight} ${maxes.unit}` : null, t.reps ? `${t.reps} reps` : null]
                          .filter(Boolean)
                          .join(" × ")}
                        {t.hint ? (
                          <span className={t.hint.startsWith("Max effort") ? " text-primary" : " text-text-muted"}>
                            {t.weight || t.reps ? " · " : ""}
                            {t.hint}
                          </span>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ol>
                {m.cues.length > 0 && (
                  <details className="group mt-3">
                    <summary className="font-body flex cursor-pointer list-none items-center gap-1 text-xs uppercase tracking-wide text-text-muted [&::-webkit-details-marker]:hidden">
                      Tips <ChevronDown size={14} className="group-open:rotate-180" aria-hidden />
                    </summary>
                    <ul className="font-body mt-2 flex flex-col gap-1 text-sm leading-snug text-text-muted">
                      {m.cues.map((c) => (
                        <li key={c} className="flex gap-2">
                          <span className="mt-[7px] h-1 w-1 shrink-0 bg-primary" aria-hidden />
                          {c}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </div>
          </article>
        ))}
      </section>

      <section className="rounded-app border border-border bg-surface p-4">
        <h2 className="font-display text-lg font-bold uppercase tracking-wide">After</h2>
        <p className="font-body mt-1 text-sm text-text-muted">{AFTER_NOTE}</p>
      </section>
    </div>
  );
}

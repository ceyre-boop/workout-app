import { cn } from "@/lib/utils";

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

/** This week's 7 day dots and the big "3 / 7 days". */
export function WeekCard({
  trained,
  count,
  todayIndex,
  perWeek,
}: {
  trained: boolean[];
  count: number;
  todayIndex: number;
  perWeek: number | null;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-app border border-border bg-surface p-4">
      <span className="font-body text-xs font-semibold uppercase tracking-wide text-text-muted">This week</span>
      <ul className="flex justify-between">
        {trained.map((on, i) => (
          <li key={i} className="flex flex-col items-center gap-1.5">
            <span
              aria-label={`${LETTERS[i]}${on ? " trained" : ""}${i === todayIndex ? " today" : ""}`}
              className={cn(
                "h-8 w-8 rounded-full border-2",
                on ? "border-primary bg-primary" : "border-border bg-surface-2",
                i === todayIndex && "ring-2 ring-text ring-offset-2 ring-offset-surface",
              )}
            />
            <span
              className={cn(
                "font-body text-[11px] uppercase",
                i === todayIndex ? "font-semibold text-text" : "text-text-muted",
              )}
            >
              {LETTERS[i]}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex items-baseline gap-2">
        <span className="font-display text-5xl font-extrabold leading-none">{count}</span>
        <span className="font-display text-2xl uppercase leading-none text-text-muted">/ 7 days</span>
        {perWeek != null && (
          <span className="font-body ml-auto text-xs uppercase tracking-wide text-text-muted">
            / {perWeek} goal
          </span>
        )}
      </div>
    </section>
  );
}

/** Last N weeks as small bars, oldest left; this week is the last bar. */
export function WeekBars({ counts, perWeek }: { counts: { weekStart: string; count: number }[]; perWeek: number | null }) {
  const top = Math.max(7, ...counts.map((c) => c.count));
  return (
    <div className="flex flex-col gap-1 rounded-app border border-border bg-surface p-4">
      <div className="flex gap-2">
        {counts.map((c) => (
          <div key={c.weekStart} className="flex flex-1 flex-col items-center gap-1">
            <span className="font-body text-[11px] text-text-muted">{c.count}</span>
            <div className="flex h-12 w-full items-end">
              <div
                className={cn(
                  "w-full rounded-[2px]",
                  c.count === 0 ? "bg-border" : perWeek != null && c.count < perWeek ? "bg-primary-soft" : "bg-primary",
                )}
                style={{ height: `${Math.max(6, (c.count / top) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <span className="font-body text-xs uppercase tracking-wide text-text-muted">Last {counts.length} weeks</span>
    </div>
  );
}

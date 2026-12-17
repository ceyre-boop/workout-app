/** OFFSEASON's own short how-to for a move, kept apart from the coach's words. */
export function HowTo({ steps }: { steps: string[] }) {
  if (steps.length === 0) return null;
  return (
    <div>
      <p className="font-body text-[10px] font-semibold uppercase tracking-[0.18em] text-text-muted">How to do it</p>
      <ol className="font-body mt-1 flex flex-col gap-1 text-sm leading-snug">
        {steps.map((s, i) => (
          <li key={s} className="flex gap-2">
            <span className="w-3 shrink-0 text-text-muted">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}

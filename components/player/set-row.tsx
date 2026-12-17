"use client";

import { Check, X, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SetRowValue {
  setIndex: number;
  weight: string;
  reps: string;
  completed: boolean;
  skipped: boolean;
}

/**
 * Large touch-target weight/reps entry (ISC-77), prefilled from history
 * (ISC-78, handled by the caller passing initial weight/reps). A finished
 * set stays editable, so you can tap Done and type the numbers while you rest.
 */
export function SetRow({
  value,
  hint = null,
  timed = false,
  target = "",
  onChange,
  onComplete,
  onSkip,
}: {
  value: SetRowValue;
  hint?: string | null;
  /** Scored in seconds instead of reps. */
  timed?: boolean;
  /** Shown in the empty reps box, e.g. "8-12 reps". */
  target?: string;
  onChange: (next: SetRowValue) => void;
  onComplete: () => void;
  onSkip: () => void;
}) {
  const locked = value.completed || value.skipped;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-app border p-3",
        value.completed
          ? "border-success/40 bg-success/5"
          : value.skipped
            ? "border-border bg-bg opacity-60"
            : "border-border bg-surface",
      )}
    >
      {hint && (
        <p
          className={cn(
            "font-body basis-full text-[10px] font-semibold uppercase tracking-[0.15em]",
            hint.startsWith("Max effort") ? "text-primary" : "text-text-muted",
          )}
        >
          {hint}
        </p>
      )}
      <span className="font-display w-6 shrink-0 text-center text-lg text-text-muted">
        {value.setIndex}
      </span>

      <label className="flex flex-1 flex-col gap-1">
        <span className="font-body text-[10px] uppercase tracking-wide text-text-muted">
          Weight <span className="normal-case tracking-normal opacity-70">(optional)</span>
        </span>
        <input
          inputMode="decimal"
          placeholder="–"
          value={value.weight}
          disabled={value.skipped}
          onChange={(e) => onChange({ ...value, weight: e.target.value })}
          className="font-body h-11 w-full rounded-app border border-border bg-transparent px-3 text-base text-text disabled:opacity-70"
          aria-label={`Set ${value.setIndex} weight`}
        />
      </label>

      <label className="flex flex-1 flex-col gap-1">
        <span className="font-body text-[10px] uppercase tracking-wide text-text-muted">
          {timed ? "Secs" : "Reps"}
        </span>
        <input
          inputMode="numeric"
          placeholder={timed ? "" : target.replace(/ reps$/, "")}
          value={value.reps}
          disabled={value.skipped}
          onChange={(e) => onChange({ ...value, reps: e.target.value })}
          className="font-body h-11 w-full rounded-app border border-border bg-transparent px-3 text-base text-text disabled:opacity-70"
          aria-label={`Set ${value.setIndex} ${timed ? "seconds" : "reps"}`}
        />
      </label>

      {locked ? (
        <button
          type="button"
          aria-label={`Undo set ${value.setIndex}`}
          onClick={() => onChange({ ...value, completed: false, skipped: false })}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-app border border-border text-text-muted hover:text-text"
        >
          <Undo2 size={16} />
        </button>
      ) : (
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            aria-label={`Skip set ${value.setIndex}`}
            onClick={onSkip}
            className="flex h-11 w-11 items-center justify-center rounded-app border border-border text-text-muted hover:text-danger"
          >
            <X size={18} />
          </button>
          <button
            type="button"
            aria-label={`Complete set ${value.setIndex}`}
            onClick={onComplete}
            className="flex h-11 w-11 items-center justify-center rounded-app bg-primary text-white hover:opacity-90"
          >
            <Check size={18} />
          </button>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { ChevronDown, Quote } from "lucide-react";
import { HowTo } from "@/components/content/how-to";
import { MoveModel } from "@/components/content/move-model";

/**
 * The move in one look: the drawing and one cue. How-to, the other cues and
 * the coach's quote wait behind "More".
 */
export function MoveCard({
  name,
  howTo,
  cues,
  quote,
  coachName,
}: {
  name: string;
  howTo: string[];
  cues: string[];
  quote: string | null;
  coachName: string;
}) {
  const [open, setOpen] = useState(false);
  const more = howTo.length > 0 || cues.length > 1 || !!quote;
  const cue = cues[0];

  return (
    <div className="rounded-app border border-border bg-surface">
      <div className="flex items-center gap-3 p-3">
        <MoveModel name={name} className="h-28 w-[134px] shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {cue && (
            <p className="font-body flex gap-2 text-sm leading-snug">
              <span className="mt-[7px] h-1 w-1 shrink-0 bg-primary" aria-hidden />
              {cue}
            </p>
          )}
          {more && (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className="font-body flex items-center gap-1 self-start text-xs uppercase tracking-wide text-text-muted hover:text-text"
            >
              {open ? "Less" : "More"}
              <ChevronDown size={14} className={open ? "rotate-180" : ""} aria-hidden />
            </button>
          )}
        </div>
      </div>
      {open && (
        <div className="flex flex-col gap-3 border-t border-border p-4">
          <HowTo steps={howTo} />
          {cues.length > 1 && (
            <div>
              <p className="font-body text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-soft">
                Think about
              </p>
              <ul className="font-body mt-1 flex flex-col gap-1 text-sm leading-snug">
                {cues.slice(1).map((c) => (
                  <li key={c} className="flex gap-2">
                    <span className="mt-[7px] h-1 w-1 shrink-0 bg-primary" aria-hidden />
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {quote && (
            <p className="flex gap-2 border-l-2 border-primary pl-3">
              <Quote size={12} className="mt-1 shrink-0 text-text-muted" aria-hidden />
              <span className="font-body text-sm italic leading-snug text-text-muted">
                {quote} <span className="text-[11px] not-italic text-primary-soft">{coachName}</span>
              </span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

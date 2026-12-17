"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Pause, Play, SkipForward, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isMuted, setMuted, tick, unlockSound } from "@/lib/beep";
import { clock as mmss } from "@/lib/plan";
import { cn } from "@/lib/utils";

/**
 * What the workout clock is doing right now. Times are wall-clock stamps, so a
 * locked phone or a background tab can't slow it down.
 */
export type ClockState = {
  phase: "ready" | "work" | "switch" | "rest";
  startedAt: number;
  /** Null counts up until Done (a set of reps, or a max hold). */
  total: number | null;
  side: 1 | 2;
  pausedAt: number | null;
};

export const startClock = (phase: ClockState["phase"], total: number | null, side: 1 | 2 = 1): ClockState => ({
  phase,
  total,
  side,
  startedAt: Date.now(),
  pausedAt: null,
});

export const elapsedSeconds = (c: ClockState) => Math.max(0, ((c.pausedAt ?? Date.now()) - c.startedAt) / 1000);

export function SetClock({
  clock,
  idleTitle,
  title,
  detail,
  onStart,
  onChange,
  onTimeUp,
  onDone,
}: {
  clock: ClockState | null;
  /** Null when there is no set left to start on this exercise. */
  idleTitle: string | null;
  title: string;
  detail: string;
  onStart: () => void;
  onChange: (next: ClockState) => void;
  /** The countdown reached zero, or a rest/ready was skipped. */
  onTimeUp: () => void;
  /** Done was tapped during a set. */
  onDone: () => void;
}) {
  const [, redraw] = useState(0);
  const [muted, setMutedState] = useState(false);
  const timeUp = useRef(onTimeUp);

  useEffect(() => {
    timeUp.current = onTimeUp;
  }, [onTimeUp]);

  useEffect(() => {
    setMutedState(isMuted());
  }, []);

  useEffect(() => {
    if (!clock || clock.pausedAt != null) return;
    const left = () => (clock.total == null ? Infinity : clock.total - elapsedSeconds(clock));
    let lastTick = Math.ceil(left());
    const t = setInterval(() => {
      const l = left();
      if (l <= 0) {
        clearInterval(t);
        timeUp.current();
        return;
      }
      const s = Math.ceil(l);
      if (s !== lastTick && s <= 3) tick();
      lastTick = s;
      redraw((n) => n + 1);
    }, 200);
    return () => clearInterval(t);
  }, [clock]);

  const muteButton = (
    <button
      type="button"
      aria-label={muted ? "Turn timer sound on" : "Turn timer sound off"}
      onClick={() => {
        setMuted(!muted);
        setMutedState(!muted);
      }}
      className="flex h-9 w-9 shrink-0 items-center justify-center text-text-muted"
    >
      {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
    </button>
  );

  if (!clock) {
    if (!idleTitle) return null;
    return (
      <div className="flex items-center gap-3 border-b border-border bg-surface px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="font-body text-[11px] font-semibold uppercase tracking-[0.15em] text-text-muted">{idleTitle}</p>
          <p className="font-display truncate text-2xl font-bold uppercase leading-tight">{detail}</p>
        </div>
        {muteButton}
        <Button
          onClick={() => {
            unlockSound();
            onStart();
          }}
        >
          <Play size={16} aria-hidden />
          Start set
        </Button>
      </div>
    );
  }

  const elapsed = elapsedSeconds(clock);
  const shown = clock.total == null ? Math.floor(elapsed) : Math.max(0, Math.ceil(clock.total - elapsed));
  const working = clock.phase === "work";
  const paused = clock.pausedAt != null;

  return (
    <div className={cn("border-b px-5 py-4", working ? "border-primary bg-primary/15" : "border-border bg-surface")}>
      <div className="flex items-center justify-between gap-2">
        <p
          className={cn(
            "font-body text-xs font-semibold uppercase tracking-[0.15em]",
            working ? "text-primary-soft" : "text-text-muted",
          )}
        >
          {paused ? "Paused" : title}
        </p>
        {muteButton}
      </div>

      <div className="flex items-end justify-between gap-3">
        <div
          role="timer"
          className="font-display text-7xl font-extrabold leading-[0.85] tracking-tight tabular-nums text-text"
        >
          {mmss(shown)}
        </div>
        <p className="font-body min-w-0 pb-1 text-right text-sm leading-tight text-text-muted">{detail}</p>
      </div>

      {clock.total != null && (
        <div className="mt-3 h-1 w-full overflow-hidden bg-border" aria-hidden>
          <div
            className="h-full bg-primary"
            style={{ width: `${Math.max(0, Math.min(100, 100 - (elapsed / clock.total) * 100))}%` }}
          />
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <Button
          variant="secondary"
          className="w-12 shrink-0 px-0"
          aria-label={paused ? "Resume timer" : "Pause timer"}
          onClick={() => {
            unlockSound();
            onChange(
              clock.pausedAt != null
                ? { ...clock, startedAt: clock.startedAt + (Date.now() - clock.pausedAt), pausedAt: null }
                : { ...clock, pausedAt: Date.now() },
            );
          }}
        >
          {paused ? <Play size={18} /> : <Pause size={18} />}
        </Button>
        {clock.phase === "rest" && clock.total != null && (
          <>
            <Button
              variant="secondary"
              className="flex-1 px-0"
              aria-label="15 seconds less rest"
              onClick={() => onChange({ ...clock, total: Math.max(1, clock.total! - 15) })}
            >
              −15
            </Button>
            <Button
              variant="secondary"
              className="flex-1 px-0"
              aria-label="15 seconds more rest"
              onClick={() => onChange({ ...clock, total: clock.total! + 15 })}
            >
              +15
            </Button>
          </>
        )}
        <Button className="flex-[2] px-0" onClick={working ? onDone : onTimeUp}>
          {working ? <Check size={18} aria-hidden /> : <SkipForward size={16} aria-hidden />}
          {working ? "Done" : clock.phase === "rest" ? "Skip rest" : "Go now"}
        </Button>
      </div>
    </div>
  );
}

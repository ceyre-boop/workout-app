"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { X, ChevronLeft, ChevronRight, SkipForward, Play, Quote } from "lucide-react";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { uuid } from "@/lib/utils";
import {
  saveSetLogLocally,
  getLocalSetLogsForSession,
  clearLocalSetLogsForSession,
  saveHistory,
  getHistory,
  type HistoryEntry,
} from "@/lib/data/offline-store";
import {
  getActiveSessionId,
  setActiveSessionId,
  clearActiveSessionId,
} from "@/lib/data/session-pointer";
import type { Move } from "@/lib/content";
import { prescription } from "@/components/content/prescription";
import { PlayerReview } from "./player-review";
import { PlayerComplete } from "./player-complete";
import { RestTimer } from "./rest-timer";
import { SetRow, type SetRowValue } from "./set-row";

export type PlayerMove = Move & {
  key: string;
  watchUrl: string | null;
  quoteUrl: string | null;
  /** OFFSEASON's own programs: a weight/reps to prefill and a hint per set. */
  targets?: { weight: string; reps: string; hint: string | null }[];
  /** Shown under the prescription instead of the tempo (e.g. "185–225 lb"). */
  loadLabel?: string;
};

export type PlayerDay = {
  videoId: string;
  coachName: string;
  day: string;
  thumbUrl: string | null;
  backHref: string;
  exercises: PlayerMove[];
  /** Shown on the start screen / the done screen. */
  before?: string;
  after?: string;
};

// When the video doesn't give a number, the player still needs rows and a
// timer. These are labelled on screen as "not stated" so nobody mistakes
// them for the coach's prescription.
const DEFAULT_SETS = 3;
const DEFAULT_REST = 90;

function initialSets(sets: number, targets?: PlayerMove["targets"]): SetRowValue[] {
  return Array.from({ length: sets }, (_, i) => ({
    setIndex: i + 1,
    weight: targets?.[i]?.weight ?? "",
    reps: targets?.[i]?.reps ?? "",
    completed: false,
    skipped: false,
  }));
}

function lastTimeFor(history: HistoryEntry[], videoId: string, name: string) {
  for (const h of history) {
    if (h.videoId !== videoId) continue;
    const ex = h.exercises.find((e) => e.name === name);
    const sets = ex?.sets.filter((s) => s.weight != null || s.reps != null) ?? [];
    if (sets.length > 0) return sets;
  }
  return null;
}

export function PlayerShell({ day }: { day: PlayerDay }) {
  useWakeLock();
  const router = useRouter();
  const moves = day.exercises;

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt] = useState(() => Date.now());
  const [phase, setPhase] = useState<"review" | "active" | "complete">("review");
  const [completedAt, setCompletedAt] = useState<number | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [resting, setResting] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [setsByExercise, setSetsByExercise] = useState<Record<string, SetRowValue[]>>(() =>
    Object.fromEntries(moves.map((m) => [m.key, initialSets(m.sets ?? DEFAULT_SETS, m.targets)])),
  );

  useEffect(() => {
    let resolvedId = getActiveSessionId(day.videoId);
    if (!resolvedId) {
      resolvedId = uuid();
      setActiveSessionId(day.videoId, resolvedId);
    }
    // One-time read of the local stores; this state doesn't exist until it resolves.
    setSessionId(resolvedId);
    void getHistory().then(setHistory);

    getLocalSetLogsForSession(resolvedId).then((logs) => {
      if (logs.length === 0) return;
      const ordered = [...logs].sort((a, b) => a.completedAt.localeCompare(b.completedAt));
      setSetsByExercise((prev) => {
        const next = { ...prev };
        for (const log of ordered) {
          const existing = next[log.exerciseKey];
          if (!existing) continue;
          next[log.exerciseKey] = existing.map((s) =>
            s.setIndex === log.setIndex
              ? {
                  setIndex: s.setIndex,
                  weight: log.weight != null ? String(log.weight) : "",
                  reps: log.reps != null ? String(log.reps) : "",
                  completed: !log.skipped,
                  skipped: log.skipped,
                }
              : s,
          );
        }
        return next;
      });
      // A reload mid-workout means the review screen already happened once.
      setPhase((p) => (p === "review" ? "active" : p));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- videoId is fixed for this route
  }, []);

  const totalLoggedSets = Object.values(setsByExercise)
    .flat()
    .filter((s) => s.completed).length;

  if (phase === "review") {
    return <PlayerReview day={day} onStart={() => setPhase("active")} />;
  }

  if (phase === "complete") {
    return (
      <PlayerComplete
        title={day.day}
        coachName={day.coachName}
        after={day.after}
        durationSeconds={((completedAt ?? startedAt) - startedAt) / 1000}
        setsCompleted={totalLoggedSets}
      />
    );
  }

  const move = moves[stepIndex];
  const sets = setsByExercise[move.key];
  const lastTime = lastTimeFor(history, day.videoId, move.name);

  async function finish() {
    const finishedAt = Date.now();
    if (sessionId) {
      await saveHistory({
        sessionId,
        videoId: day.videoId,
        coachName: day.coachName,
        day: day.day,
        startedAt: new Date(startedAt).toISOString(),
        completedAt: new Date(finishedAt).toISOString(),
        exercises: moves
          .map((m) => ({
            name: m.name,
            sets: setsByExercise[m.key]
              .filter((s) => s.completed)
              .map((s) => ({
                weight: s.weight ? Number(s.weight) : undefined,
                reps: s.reps ? Number(s.reps) : undefined,
              })),
          }))
          .filter((e) => e.sets.length > 0),
      });
      await clearLocalSetLogsForSession(sessionId);
    }
    clearActiveSessionId(day.videoId);
    setCompletedAt(finishedAt);
    setPhase("complete");
  }

  function advance() {
    setResting(null);
    if (stepIndex < moves.length - 1) setStepIndex(stepIndex + 1);
    else void finish();
  }

  function updateSet(key: string, setIndex: number, next: SetRowValue) {
    setSetsByExercise((prev) => ({
      ...prev,
      [key]: prev[key].map((s) => (s.setIndex === setIndex ? next : s)),
    }));
  }

  async function completeSet(key: string, value: SetRowValue) {
    if (!sessionId) return;
    updateSet(key, value.setIndex, { ...value, completed: true, skipped: false });
    await saveSetLogLocally({
      id: `${sessionId}:${key}:${value.setIndex}`,
      sessionId,
      exerciseKey: key,
      setIndex: value.setIndex,
      weight: value.weight ? Number(value.weight) : undefined,
      reps: value.reps ? Number(value.reps) : undefined,
      completedAt: new Date().toISOString(),
      skipped: false,
    });
    setResting(`${key}:${value.setIndex}`);
  }

  async function skipSet(key: string, value: SetRowValue) {
    if (!sessionId) return;
    updateSet(key, value.setIndex, { ...value, completed: false, skipped: true });
    await saveSetLogLocally({
      id: `${sessionId}:${key}:${value.setIndex}`,
      sessionId,
      exerciseKey: key,
      setIndex: value.setIndex,
      completedAt: new Date().toISOString(),
      skipped: true,
    });
  }

  function skipExercise(key: string) {
    setSetsByExercise((prev) => ({
      ...prev,
      [key]: prev[key].map((s) => (s.completed ? s : { ...s, skipped: true })),
    }));
  }

  const stepDone = sets.every((s) => s.completed || s.skipped);
  const isLast = stepIndex === moves.length - 1;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="safe-top flex items-center justify-between border-b border-border px-4 py-3">
        <button
          onClick={() => router.push(day.backHref)}
          aria-label="Exit workout"
          className="flex h-9 w-9 items-center justify-center text-text-muted"
        >
          <X size={20} />
        </button>
        <span className="font-body text-xs font-semibold uppercase tracking-wide text-text-muted">
          {stepIndex + 1} of {moves.length} · {day.day}
        </span>
        <span className="w-9" aria-hidden />
      </header>

      <div className="h-0.5 w-full bg-surface-2" aria-hidden>
        <div
          className="h-full bg-primary transition-[width]"
          style={{ width: `${((stepIndex + (stepDone ? 1 : 0)) / moves.length) * 100}%` }}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">
        {resting ? (
          <RestTimer
            key={resting}
            seconds={move.restSeconds ?? DEFAULT_REST}
            onDone={() => setResting(null)}
          />
        ) : null}

        <section className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-4xl font-extrabold uppercase leading-[0.9] tracking-tight">
                {move.name}
              </h2>
              <p className="font-body mt-2 text-xs uppercase tracking-wide text-text-muted">
                {prescription(move)}
                {move.tempo ? ` · tempo ${move.tempo}` : ""}
              </p>
              {move.loadLabel && (
                <p className="font-display mt-1 text-xl font-bold uppercase leading-none text-primary-soft">
                  {move.loadLabel}
                </p>
              )}
              {(move.sets == null || move.restSeconds == null) && (
                <p className="font-body mt-1 text-[11px] text-text-muted">
                  {move.sets == null ? `${DEFAULT_SETS} rows shown` : ""}
                  {move.sets == null && move.restSeconds == null ? " · " : ""}
                  {move.restSeconds == null ? `${DEFAULT_REST}s rest timer (not from the video)` : ""}
                </p>
              )}
            </div>
            <div className="flex shrink-0 gap-2">
              {move.watchUrl && (
                <a
                  href={move.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Watch ${move.name} in the video`}
                  className="flex h-9 w-9 items-center justify-center rounded-app border border-border text-text-muted hover:text-primary"
                >
                  <Play size={15} />
                </a>
              )}
              <button
                type="button"
                onClick={() => skipExercise(move.key)}
                aria-label={`Skip ${move.name}`}
                className="flex h-9 w-9 items-center justify-center rounded-app border border-border text-text-muted hover:text-danger"
              >
                <SkipForward size={15} />
              </button>
            </div>
          </div>

          {(move.cues.length > 0 || move.quote) && (
            <div className="flex flex-col gap-3 rounded-app border border-border bg-surface p-4">
              {move.cues.length > 0 && (
                <div>
                  <p className="font-body text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-soft">
                    Think about
                  </p>
                  <ul className="font-body mt-1 flex flex-col gap-1 text-sm leading-snug">
                    {move.cues.map((c) => (
                      <li key={c} className="flex gap-2">
                        <span className="mt-[7px] h-1 w-1 shrink-0 bg-primary" aria-hidden />
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {move.quote && move.quoteUrl && (
                <a
                  href={move.quoteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex gap-2 border-l-2 border-primary pl-3"
                >
                  <Quote size={12} className="mt-1 shrink-0 text-text-muted" aria-hidden />
                  <span className="font-body text-sm italic leading-snug text-text-muted">
                    {move.quote.text} <span className="not-italic text-[11px] text-primary-soft">— {day.coachName}, {move.quote.time}</span>
                  </span>
                </a>
              )}
            </div>
          )}

          {lastTime && (
            <p className="font-body text-xs text-text-muted">
              <span className="uppercase tracking-wide">Last time: </span>
              {lastTime
                .map((s) => [s.weight != null ? `${s.weight}` : null, s.reps != null ? `${s.reps}` : null].filter(Boolean).join(" × "))
                .join(", ")}
            </p>
          )}

          <div className="flex flex-col gap-2">
            {sets.map((s) => (
              <SetRow
                key={s.setIndex}
                value={s}
                hint={move.targets?.[s.setIndex - 1]?.hint ?? null}
                onChange={(next) => updateSet(move.key, s.setIndex, next)}
                onComplete={() => completeSet(move.key, s)}
                onSkip={() => skipSet(move.key, s)}
              />
            ))}
            <button
              type="button"
              onClick={() =>
                setSetsByExercise((prev) => ({
                  ...prev,
                  [move.key]: [...prev[move.key], ...initialSets(prev[move.key].length + 1).slice(-1)],
                }))
              }
              className="font-body self-start py-1 text-xs uppercase tracking-wide text-text-muted hover:text-text"
            >
              + Add set
            </button>
          </div>
        </section>
      </div>

      <footer className="safe-bottom flex items-center gap-3 border-t border-border px-5 py-4">
        <button
          disabled={stepIndex === 0}
          onClick={() => {
            setResting(null);
            setStepIndex((i) => Math.max(0, i - 1));
          }}
          aria-label="Previous exercise"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-app border border-border text-text disabled:opacity-30"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          onClick={advance}
          className="font-body h-12 flex-1 rounded-app bg-primary text-sm font-semibold uppercase tracking-wide text-white"
        >
          {isLast ? "Finish workout" : stepDone ? "Next exercise" : "Skip to next"}
        </button>
        <button
          disabled={isLast}
          onClick={() => {
            setResting(null);
            setStepIndex((i) => Math.min(moves.length - 1, i + 1));
          }}
          aria-label="Next exercise"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-app border border-border text-text disabled:opacity-30"
        >
          <ChevronRight size={20} />
        </button>
      </footer>
    </div>
  );
}

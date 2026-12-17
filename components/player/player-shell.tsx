"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { X, ChevronLeft, ChevronRight, SkipForward, Quote } from "lucide-react";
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
import { goSound, stopSound, unlockSound } from "@/lib/beep";
import { clock as clockText, oursNote, type MovePlan, type SetPlan } from "@/lib/plan";
import { HowTo } from "@/components/content/how-to";
import { PlayerReview } from "./player-review";
import { PlayerComplete } from "./player-complete";
import { SetClock, elapsedSeconds, startClock, type ClockState } from "./set-clock";
import { SetRow, type SetRowValue } from "./set-row";

export type PlayerMove = MovePlan & {
  key: string;
  round?: number;
  name: string;
  tempo: string | null;
  /** OFFSEASON's short how-to, so the move is doable without the video. */
  howTo: string[];
  cues: string[];
  quote: string | null;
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
  /** A circuit: the list above already holds every round. */
  rounds?: number;
  /** Shown on the start screen / the done screen. */
  before?: string;
  after?: string;
};

/** Seconds to get in position before a timed set, and to swap sides. */
const READY = 5;

/** The number to prefill: seconds for a timed set, or reps when it's one number. */
function prefill(plan: SetPlan) {
  if (plan.timed) return plan.seconds != null ? String(plan.seconds) : "";
  return plan.label.match(/^(\d+) reps$/)?.[1] ?? "";
}

function initialSets(move: PlayerMove): SetRowValue[] {
  return move.sets.map((plan, i) => ({
    setIndex: i + 1,
    weight: move.targets?.[i]?.weight ?? "",
    reps: move.targets?.[i]?.reps || prefill(plan),
    completed: false,
    skipped: false,
  }));
}

function lastTimeFor(history: HistoryEntry[], videoId: string, name: string) {
  for (const h of history) {
    if (h.videoId !== videoId) continue;
    const ex = h.exercises.find((e) => e.name === name);
    const sets = ex?.sets.filter((s) => s.weight != null || s.reps != null || s.seconds != null) ?? [];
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
  const [clock, setClock] = useState<ClockState | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [setsByExercise, setSetsByExercise] = useState<Record<string, SetRowValue[]>>(() =>
    Object.fromEntries(moves.map((m) => [m.key, initialSets(m)])),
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
                  reps: String(log.reps ?? log.seconds ?? ""),
                  completed: !log.skipped,
                  skipped: log.skipped,
                }
              : s,
          );
        }
        return next;
      });
      // Pick up at the first exercise that still has sets left.
      const left = moves.findIndex((m) => logs.filter((l) => l.exerciseKey === m.key).length < m.sets.length);
      setStepIndex(left === -1 ? moves.length - 1 : left);
      // A reload mid-workout means the review screen already happened once.
      setPhase((p) => (p === "review" ? "active" : p));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- videoId is fixed for this route
  }, []);

  const totalLoggedSets = Object.values(setsByExercise)
    .flat()
    .filter((s) => s.completed).length;

  if (phase === "review") {
    return (
      <PlayerReview
        day={day}
        onStart={() => {
          unlockSound();
          setPhase("active");
        }}
      />
    );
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
  const isLast = stepIndex === moves.length - 1;
  const planFor = (m: PlayerMove, setIndex: number) => m.sets[setIndex - 1] ?? m.sets[m.sets.length - 1];
  const active = sets.find((s) => !s.completed && !s.skipped) ?? null;
  const activePlan = active ? planFor(move, active.setIndex) : null;

  /** Timed sets are scored in seconds, the rest in reps. */
  function score(m: PlayerMove, s: SetRowValue) {
    const n = s.reps ? Number(s.reps) : undefined;
    return planFor(m, s.setIndex).timed ? { seconds: n } : { reps: n };
  }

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
                ...score(m, s),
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
    setClock(null);
    if (!isLast) setStepIndex(stepIndex + 1);
    else void finish();
  }

  function updateSet(key: string, setIndex: number, next: SetRowValue) {
    setSetsByExercise((prev) => ({
      ...prev,
      [key]: prev[key].map((s) => (s.setIndex === setIndex ? next : s)),
    }));
  }

  async function persist(value: SetRowValue) {
    if (!sessionId) return;
    await saveSetLogLocally({
      id: `${sessionId}:${move.key}:${value.setIndex}`,
      sessionId,
      exerciseKey: move.key,
      setIndex: value.setIndex,
      weight: value.weight ? Number(value.weight) : undefined,
      ...score(move, value),
      completedAt: new Date().toISOString(),
      skipped: false,
    });
  }

  async function completeSet(value: SetRowValue) {
    const done = { ...value, completed: true, skipped: false };
    updateSet(move.key, value.setIndex, done);
    const moreHere = sets.some((s) => s.setIndex !== value.setIndex && !s.completed && !s.skipped);
    setClock(moreHere || !isLast ? startClock("rest", move.restSeconds) : null);
    stopSound();
    await persist(done);
  }

  function work(plan: SetPlan, side: 1 | 2 = 1) {
    goSound();
    setClock(startClock("work", plan.seconds, side));
  }

  /** Start tapped: timed sets get a few seconds to get in position. */
  function startSet() {
    if (!activePlan) return;
    if (activePlan.timed) setClock(startClock("ready", READY));
    else work(activePlan);
  }

  /** Done tapped, or a timed set ran out. */
  function endWork() {
    if (!clock || !active || !activePlan) return setClock(null);
    if (activePlan.sides === 2 && clock.side === 1) {
      stopSound();
      return setClock(startClock("switch", READY, 2));
    }
    const held = Math.round(Math.min(elapsedSeconds(clock), clock.total ?? Infinity));
    void completeSet(activePlan.timed ? { ...active, reps: String(held) } : active);
  }

  /** A countdown hit zero (or was skipped): run whatever comes next. */
  function timeUp() {
    if (!clock) return;
    if (clock.phase === "work") return endWork();
    if (clock.phase !== "rest") return activePlan ? work(activePlan, clock.side) : setClock(null);
    if (activePlan) return work(activePlan);
    if (isLast) return setClock(null);

    // Exercise finished. Timed moves roll straight on, so a circuit runs by
    // itself; lifts wait for Start, because you have a bar to load.
    const next = moves[stepIndex + 1];
    const nextSet = setsByExercise[next.key].find((s) => !s.completed && !s.skipped);
    const nextPlan = nextSet ? planFor(next, nextSet.setIndex) : null;
    setStepIndex(stepIndex + 1);
    if (nextPlan?.timed && move.sets[0].timed) work(nextPlan);
    else {
      goSound();
      setClock(null);
    }
  }

  async function skipSet(key: string, value: SetRowValue) {
    if (!sessionId) return;
    if (clock?.phase !== "rest") setClock(null);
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
    setClock(null);
    setSetsByExercise((prev) => ({
      ...prev,
      [key]: prev[key].map((s) => (s.completed ? s : { ...s, skipped: true })),
    }));
  }

  const note = oursNote(move.ours);
  const stepDone = sets.every((s) => s.completed || s.skipped);
  const clockTitle = !clock
    ? ""
    : {
        ready: "Get ready",
        switch: "Switch sides",
        rest: "Rest",
        work: `Set ${active?.setIndex ?? ""} of ${sets.length}${activePlan?.sides === 2 ? ` · side ${clock.side}` : ""}`,
      }[clock.phase];
  const setDetail = active && activePlan ? `${active.weight ? `${active.weight} × ` : ""}${activePlan.label}` : "";
  const clockDetail =
    clock?.phase !== "rest"
      ? setDetail
      : active
        ? `Next: set ${active.setIndex} · ${setDetail}`
        : `Next: ${moves[stepIndex + 1]?.name ?? ""}`;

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

      <SetClock
        clock={clock}
        idleTitle={active ? `Set ${active.setIndex} of ${sets.length}` : null}
        title={clockTitle}
        detail={clockDetail}
        onStart={startSet}
        onChange={setClock}
        onTimeUp={timeUp}
        onDone={endWork}
      />

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">
        <section className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-4xl font-extrabold uppercase leading-[0.9] tracking-tight">
                {move.name}
              </h2>
              <p className="font-body mt-2 text-xs uppercase tracking-wide text-text-muted">
                {(day.rounds ?? 1) > 1 ? `Round ${move.round} of ${day.rounds} · ` : ""}
                {move.label} · {clockText(move.restSeconds)} rest
                {move.tempo ? ` · tempo ${move.tempo}` : ""}
              </p>
              {move.loadLabel && (
                <p className="font-display mt-1 text-xl font-bold uppercase leading-none text-primary-soft">
                  {move.loadLabel}
                </p>
              )}
              {note && <p className="font-body mt-1 text-[11px] text-text-muted">{note}</p>}
            </div>
            <div className="flex shrink-0 gap-2">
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

          {(move.howTo.length > 0 || move.cues.length > 0 || move.quote) && (
            <div className="flex flex-col gap-3 rounded-app border border-border bg-surface p-4">
              <HowTo steps={move.howTo} />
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
              {move.quote && (
                <p className="flex gap-2 border-l-2 border-primary pl-3">
                  <Quote size={12} className="mt-1 shrink-0 text-text-muted" aria-hidden />
                  <span className="font-body text-sm italic leading-snug text-text-muted">
                    {move.quote} <span className="text-[11px] not-italic text-primary-soft">{day.coachName}</span>
                  </span>
                </p>
              )}
            </div>
          )}

          {lastTime && (
            <p className="font-body text-xs text-text-muted">
              <span className="uppercase tracking-wide">Last time: </span>
              {lastTime
                .map((s) => [s.weight != null ? `${s.weight}` : null, s.reps != null ? `${s.reps}` : null, s.seconds != null ? `${s.seconds} sec` : null].filter(Boolean).join(" × "))
                .join(", ")}
            </p>
          )}

          <div className="flex flex-col gap-2">
            {sets.map((s) => (
              <SetRow
                key={s.setIndex}
                value={s}
                hint={move.targets?.[s.setIndex - 1]?.hint ?? null}
                timed={planFor(move, s.setIndex).timed}
                target={planFor(move, s.setIndex).label}
                onChange={(next) => {
                  updateSet(move.key, s.setIndex, next);
                  if (next.completed) void persist(next);
                }}
                onComplete={() => completeSet(s)}
                onSkip={() => skipSet(move.key, s)}
              />
            ))}
            <button
              type="button"
              onClick={() =>
                setSetsByExercise((prev) => ({
                  ...prev,
                  [move.key]: [
                    ...prev[move.key],
                    { setIndex: prev[move.key].length + 1, weight: "", reps: "", completed: false, skipped: false },
                  ],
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
            setClock(null);
            setStepIndex((i) => Math.max(0, i - 1));
          }}
          aria-label="Previous exercise"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-app border border-border text-text disabled:opacity-30"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          onClick={advance}
          className={`font-body h-12 flex-1 rounded-app text-sm font-semibold uppercase tracking-wide ${
            stepDone && !clock ? "bg-primary text-white" : "border border-border text-text-muted"
          }`}
        >
          {isLast ? "Finish workout" : stepDone ? "Next exercise" : "Skip to next"}
        </button>
        <button
          disabled={isLast}
          onClick={() => {
            setClock(null);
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

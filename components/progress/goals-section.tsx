"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress-bar";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { addLiftGoal, deleteGoal, setDaysGoal } from "@/lib/data/goals";
import type { HistoryEntry } from "@/lib/data/offline-store";
import { daysGoalProgress, formatSet, liftGoalProgress, type Goal, type LiftGoal } from "@/lib/progress";

const label = "font-body text-xs font-semibold uppercase tracking-wide text-text-muted";

function liftTarget(g: LiftGoal, unit: string) {
  if (g.weight) return formatSet({ weight: g.weight, reps: g.reps }, unit);
  return formatSet({ reps: g.reps, seconds: g.seconds }, unit);
}

function num(s: string) {
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function AddGoal({
  hasDays,
  exerciseNames,
  unit,
  onSaved,
}: {
  hasDays: number | null;
  exerciseNames: string[];
  unit: string;
  onSaved: (goals: Goal[]) => void;
}) {
  const [kind, setKind] = useState<"days" | "lift">("days");
  const [perWeek, setPerWeek] = useState(hasDays ?? 4);
  const [exercise, setExercise] = useState("");
  const [weight, setWeight] = useState("");
  const [measure, setMeasure] = useState<"reps" | "seconds">("reps");
  const [target, setTarget] = useState("");

  const t = num(target);
  const canSaveLift = exercise.trim() !== "" && t != null;

  return (
    <div className="flex flex-col gap-4 rounded-app border border-border bg-surface p-4">
      <SegmentedControl
        options={[
          { label: "Days / week", value: "days" },
          { label: "Lift", value: "lift" },
        ]}
        value={kind}
        onChange={setKind}
        className="self-start"
      />
      {kind === "days" ? (
        <div className="flex items-center gap-4">
          <Button
            variant="secondary"
            size="icon"
            aria-label="Fewer days"
            disabled={perWeek <= 1}
            onClick={() => setPerWeek((n) => Math.max(1, n - 1))}
          >
            <Minus size={18} />
          </Button>
          <span className="font-display w-16 text-center text-4xl font-extrabold leading-none">{perWeek}</span>
          <Button
            variant="secondary"
            size="icon"
            aria-label="More days"
            disabled={perWeek >= 7}
            onClick={() => setPerWeek((n) => Math.min(7, n + 1))}
          >
            <Plus size={18} />
          </Button>
          <Button size="sm" className="ml-auto" onClick={() => onSaved(setDaysGoal(perWeek))}>
            {hasDays != null ? "Update" : "Save"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Field
            label="Exercise"
            list="progress-exercise-names"
            value={exercise}
            onChange={(e) => setExercise(e.target.value)}
            placeholder="Bench press"
            autoComplete="off"
          />
          <datalist id="progress-exercise-names">
            {exerciseNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <div className="flex items-center justify-between">
            <span className={label}>Target</span>
            <SegmentedControl
              options={[
                { label: "Reps", value: "reps" },
                { label: "Seconds", value: "seconds" },
              ]}
              value={measure}
              onChange={setMeasure}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {measure === "reps" && (
              <Field
                label={`Weight (${unit}, optional)`}
                inputMode="decimal"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            )}
            <Field
              label={measure === "reps" ? "Reps" : "Seconds"}
              inputMode="numeric"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </div>
          <Button
            size="sm"
            className="self-end"
            disabled={!canSaveLift}
            onClick={() => {
              const goals =
                measure === "reps"
                  ? addLiftGoal({ exercise, weight: num(weight), reps: Math.round(t!) })
                  : addLiftGoal({ exercise, seconds: Math.round(t!) });
              setExercise("");
              setWeight("");
              setTarget("");
              onSaved(goals);
            }}
          >
            Add goal
          </Button>
        </div>
      )}
    </div>
  );
}

/** Goals with progress bars; add and delete (two taps). */
export function GoalsSection({
  goals,
  history,
  now,
  unit,
  exerciseNames,
  onChange,
}: {
  goals: Goal[];
  history: HistoryEntry[];
  now: Date;
  unit: string;
  exerciseNames: string[];
  onChange: (goals: Goal[]) => void;
}) {
  const [armed, setArmed] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const days = goals.find((g) => g.kind === "days");

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-2xl font-bold uppercase leading-none">Goals</h2>
        <button
          type="button"
          onClick={() => setAdding((a) => !a)}
          className="font-body text-[11px] uppercase tracking-wide text-text-muted hover:text-text"
        >
          {adding ? "Close" : "+ Add goal"}
        </button>
      </div>

      {goals.length === 0 && !adding && <p className={label}>No goals yet</p>}

      {goals.map((g) => {
        const p = g.kind === "days" ? daysGoalProgress(g, history, now) : liftGoalProgress(g, history);
        const title = g.kind === "days" ? `${g.perWeek} days / week` : g.exercise;
        const right =
          g.kind === "days"
            ? `${Math.min(g.perWeek, Math.round(p.fraction * g.perWeek))} / ${g.perWeek}`
            : `${formatSet(p.best, unit)} → ${liftTarget(g, unit)}`;
        return (
          <article key={g.id} className="flex flex-col gap-2 rounded-app border border-border bg-surface p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-body truncate text-sm font-semibold">{title}</span>
              <span className={`font-body shrink-0 text-xs ${p.met ? "font-semibold text-success" : "text-text-muted"}`}>
                {p.met ? "Met" : right}
              </span>
            </div>
            <ProgressBar value={Math.round(p.fraction * 100)} label={title} />
            <div className="flex justify-between">
              <span className="font-body text-[11px] uppercase tracking-wide text-text-muted">
                {g.kind === "days" ? "This week" : p.met ? right : "Best so far → target"}
              </span>
              <button
                type="button"
                onClick={() => {
                  // Two taps, same as deleting a workout.
                  if (armed !== g.id) return setArmed(g.id);
                  setArmed(null);
                  onChange(deleteGoal(g.id));
                }}
                className="font-body text-[11px] uppercase tracking-wide text-text-muted hover:text-danger"
              >
                {armed === g.id ? "Tap again to delete" : "Delete"}
              </button>
            </div>
          </article>
        );
      })}

      {adding && (
        <AddGoal
          hasDays={days?.kind === "days" ? days.perWeek : null}
          exerciseNames={exerciseNames}
          unit={unit}
          onSaved={(next) => {
            setAdding(false);
            onChange(next);
          }}
        />
      )}
    </section>
  );
}

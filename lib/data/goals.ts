import { uuid } from "@/lib/utils";
import { addTombstone, announceChange } from "./tombstones";
import type { DaysGoal, Goal, LiftGoal } from "@/lib/progress";

/**
 * Goals live in localStorage on this phone and, signed in, sync to the account
 * (newest edit wins, by updatedAt).
 * Only one days-per-week goal: saving a new one replaces the old.
 */

const KEY = "offseason:goals";

export function loadGoals(): Goal[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? (list as Goal[]).filter((g) => g && (g.kind === "days" || g.kind === "lift")) : [];
  } catch {
    return [];
  }
}

function save(goals: Goal[]) {
  window.localStorage.setItem(KEY, JSON.stringify(goals));
  announceChange();
}

/** From the account sync: replace this phone's goals without syncing again. */
export function replaceGoals(goals: Goal[]) {
  window.localStorage.setItem(KEY, JSON.stringify(goals));
}

export function clearGoals() {
  window.localStorage.removeItem(KEY);
}

export function setDaysGoal(perWeek: number): Goal[] {
  const now = new Date().toISOString();
  const goals = loadGoals();
  const old = goals.find((g): g is DaysGoal => g.kind === "days");
  const next: DaysGoal = old
    ? { ...old, perWeek, updatedAt: now }
    : { id: uuid(), createdAt: now, updatedAt: now, kind: "days", perWeek };
  const out = [next, ...goals.filter((g) => g.kind !== "days")];
  save(out);
  return out;
}

export function addLiftGoal(g: Pick<LiftGoal, "exercise" | "weight" | "reps" | "seconds">): Goal[] {
  const now = new Date().toISOString();
  const goal: LiftGoal = { id: uuid(), createdAt: now, updatedAt: now, kind: "lift", exercise: g.exercise.trim() };
  if (g.weight != null) goal.weight = g.weight;
  if (g.reps != null) goal.reps = g.reps;
  if (g.seconds != null) goal.seconds = g.seconds;
  const out = [...loadGoals(), goal];
  save(out);
  return out;
}

export function deleteGoal(id: string): Goal[] {
  addTombstone("goals", id);
  const out = loadGoals().filter((g) => g.id !== id);
  save(out);
  return out;
}

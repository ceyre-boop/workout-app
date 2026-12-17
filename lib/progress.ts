import type { HistoryEntry } from "@/lib/data/offline-store";

/**
 * Progress numbers from finished workouts. Pure: no DOM, no storage.
 * Weeks start Monday, local time. A day counts as trained when any workout
 * was completed that local calendar day. `now` is passed in so tests can pin it.
 */

export type LoggedSet = { weight?: number; reps?: number; seconds?: number };

export type DaysGoal = { id: string; createdAt: string; updatedAt: string; kind: "days"; perWeek: number };
export type LiftGoal = {
  id: string;
  createdAt: string;
  updatedAt: string;
  kind: "lift";
  exercise: string;
  weight?: number;
  reps?: number;
  seconds?: number;
};
export type Goal = DaysGoal | LiftGoal;

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Local midnight of the Monday that starts d's week. */
export function weekStart(d: Date): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Every local day with at least one finished workout. */
export function trainedDays(history: HistoryEntry[]): Set<string> {
  return new Set(history.map((h) => dayKey(new Date(h.completedAt))));
}

function countInWeek(days: Set<string>, monday: Date): number {
  let n = 0;
  for (let i = 0; i < 7; i++) if (days.has(dayKey(addDays(monday, i)))) n++;
  return n;
}

/** Monday..Sunday trained flags for the week holding `now`. */
export function thisWeek(history: HistoryEntry[], now: Date) {
  const days = trainedDays(history);
  const monday = weekStart(now);
  const trained = Array.from({ length: 7 }, (_, i) => days.has(dayKey(addDays(monday, i))));
  return { trained, count: trained.filter(Boolean).length, todayIndex: (now.getDay() + 6) % 7 };
}

/** Days trained per week, oldest first, this week last. */
export function weeklyCounts(history: HistoryEntry[], now: Date, weeks = 4) {
  const days = trainedDays(history);
  const monday = weekStart(now);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(monday, -7 * (weeks - 1 - i));
    return { weekStart: dayKey(start), count: countInWeek(days, start) };
  });
}

/** Days trained / (goal × weeks), capped at 1. Null without a goal. */
export function consistency(counts: { count: number }[], perWeek?: number | null): number | null {
  if (!perWeek || perWeek <= 0 || counts.length === 0) return null;
  const done = counts.reduce((n, c) => n + c.count, 0);
  return Math.min(1, done / (perWeek * counts.length));
}

/**
 * Weeks in a row that met the goal (or had 1+ workout with no goal), ending
 * this week, or last week if this week hasn't met it yet (so Monday doesn't zero it).
 */
export function streak(history: HistoryEntry[], now: Date, perWeek?: number | null): number {
  const need = perWeek && perWeek > 0 ? perWeek : 1;
  const days = trainedDays(history);
  if (days.size === 0) return 0;
  let monday = weekStart(now);
  if (countInWeek(days, monday) < need) monday = addDays(monday, -7);
  // Stop after the oldest workout's week; nothing older can count.
  const oldest = weekStart(new Date([...days].sort()[0] + "T00:00:00"));
  let n = 0;
  while (monday >= oldest && countInWeek(days, monday) >= need) {
    n++;
    monday = addDays(monday, -7);
  }
  return n;
}

/** >0 when a beats b: heavier weight, then more reps, then longer seconds. A weighted set beats an unweighted one. */
export function compareSets(a: LoggedSet, b: LoggedSet): number {
  return (a.weight ?? -1) - (b.weight ?? -1) || (a.reps ?? -1) - (b.reps ?? -1) || (a.seconds ?? -1) - (b.seconds ?? -1);
}

function bestOf(sets: LoggedSet[]): LoggedSet | null {
  let best: LoggedSet | null = null;
  for (const s of sets) if (!best || compareSets(s, best) > 0) best = s;
  return best;
}

/** Most common value; ties go to the one seen first (callers pass newest first). */
function mode(values: number[]): number | null {
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: number | null = null;
  let bestN = 0;
  for (const [v, n] of counts) if (n > bestN) [best, bestN] = [v, n];
  return best;
}

export const exerciseKey = (name: string) => name.trim().toLowerCase();

export type Trend = "up" | "same" | "down";
export type ExerciseStat = {
  key: string;
  name: string;
  timesDone: number;
  lastDone: string;
  usual: { sets: number; reps?: number; seconds?: number; weight?: number };
  best: LoggedSet | null;
  trend: Trend | null;
};

/** One row per exercise, most recently done first. */
export function exerciseStats(history: HistoryEntry[]): ExerciseStat[] {
  const newestFirst = [...history].sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  const groups = new Map<string, { name: string; sessions: { at: string; sets: LoggedSet[] }[] }>();
  for (const h of newestFirst) {
    // Merge repeats of one exercise inside a workout (circuit rounds) into one session.
    const perEntry = new Map<string, LoggedSet[]>();
    for (const x of h.exercises) {
      const key = exerciseKey(x.name);
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, { name: x.name.trim(), sessions: [] });
      perEntry.set(key, [...(perEntry.get(key) ?? []), ...x.sets]);
    }
    for (const [key, sets] of perEntry) groups.get(key)!.sessions.push({ at: h.completedAt, sets });
  }

  const out: ExerciseStat[] = [];
  for (const [key, g] of groups) {
    const all = g.sessions.flatMap((s) => s.sets);
    const num = (pick: (s: LoggedSet) => number | undefined) =>
      all.map(pick).filter((v): v is number => typeof v === "number" && v > 0);
    const reps = num((s) => s.reps);
    const seconds = num((s) => s.seconds);
    const weights = num((s) => s.weight);
    const usual: ExerciseStat["usual"] = { sets: mode(g.sessions.map((s) => s.sets.length)) ?? 0 };
    if (reps.length) usual.reps = mode(reps)!;
    else if (seconds.length) usual.seconds = mode(seconds)!;
    if (weights.length) usual.weight = mode(weights)!;

    const tops = g.sessions
      .slice(0, 3)
      .map((s) => bestOf(s.sets))
      .filter((s): s is LoggedSet => s != null);
    let trend: Trend | null = null;
    if (tops.length >= 2) {
      const c = compareSets(tops[0], tops[tops.length - 1]);
      trend = c > 0 ? "up" : c < 0 ? "down" : "same";
    }

    out.push({
      key,
      name: g.name,
      timesDone: g.sessions.length,
      lastDone: g.sessions[0].at,
      usual,
      best: bestOf(all),
      trend,
    });
  }
  return out.sort((a, b) => b.lastDone.localeCompare(a.lastDone));
}

export type GoalProgress = { fraction: number; met: boolean; best: LoggedSet | null };

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** This week's days vs the per-week goal. */
export function daysGoalProgress(goal: DaysGoal, history: HistoryEntry[], now: Date): GoalProgress {
  const { count } = thisWeek(history, now);
  return { fraction: clamp01(count / goal.perWeek), met: count >= goal.perWeek, best: null };
}

/**
 * Best matching set so far vs the target.
 * With a weight target: met when one set has weight >= target and reps >= target.
 * Without: reps (or seconds) vs target.
 */
export function liftGoalProgress(goal: LiftGoal, history: HistoryEntry[]): GoalProgress {
  const key = exerciseKey(goal.exercise);
  const sets = history.flatMap((h) => h.exercises.filter((x) => exerciseKey(x.name) === key).flatMap((x) => x.sets));

  if (goal.weight != null && goal.weight > 0) {
    const weighted = sets.filter((s) => (s.weight ?? 0) > 0);
    const wantReps = goal.reps ?? 0;
    let fraction = 0;
    for (const s of weighted) {
      const f = clamp01(s.weight! / goal.weight) * (wantReps > 0 ? clamp01((s.reps ?? 0) / wantReps) : 1);
      fraction = Math.max(fraction, f);
    }
    const met = weighted.some((s) => s.weight! >= goal.weight! && (s.reps ?? 0) >= wantReps);
    return { fraction: met ? 1 : fraction, met, best: bestOf(weighted) };
  }
  if (goal.reps != null && goal.reps > 0) {
    const top = Math.max(0, ...sets.map((s) => s.reps ?? 0));
    return { fraction: clamp01(top / goal.reps), met: top >= goal.reps, best: top > 0 ? { reps: top } : null };
  }
  if (goal.seconds != null && goal.seconds > 0) {
    const top = Math.max(0, ...sets.map((s) => s.seconds ?? 0));
    return { fraction: clamp01(top / goal.seconds), met: top >= goal.seconds, best: top > 0 ? { seconds: top } : null };
  }
  return { fraction: 0, met: false, best: null };
}

/** "135 × 8", "12 reps", "45 s". */
export function formatSet(s: LoggedSet | null, unit = "lb"): string {
  if (!s) return "-";
  if (s.weight != null && s.weight > 0) return s.reps ? `${s.weight} ${unit} × ${s.reps}` : `${s.weight} ${unit}`;
  if (s.reps) return `${s.reps} reps`;
  if (s.seconds) return `${s.seconds} s`;
  return "-";
}

/** "3 × 8 · 135 lb", "3 × 10", "3 × 45 s". */
export function formatUsual(u: ExerciseStat["usual"], unit = "lb"): string {
  const per = u.reps ? `${u.reps}` : u.seconds ? `${u.seconds} s` : null;
  const base = per ? `${u.sets} × ${per}` : `${u.sets} sets`;
  return u.weight ? `${base} · ${u.weight} ${unit}` : base;
}

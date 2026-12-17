import { describe, expect, test } from "bun:test";
import type { HistoryEntry } from "./data/offline-store";
import {
  consistency,
  dayKey,
  daysGoalProgress,
  exerciseStats,
  formatSet,
  formatUsual,
  liftGoalProgress,
  streak,
  thisWeek,
  weekStart,
  weeklyCounts,
  type DaysGoal,
  type LiftGoal,
  type LoggedSet,
} from "./progress";

/** Local-time date; month is 1-based. 2026-12-14 is a Monday. */
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

let n = 0;
function workout(when: Date, exercises: { name: string; sets: LoggedSet[] }[] = []): HistoryEntry {
  n++;
  return {
    sessionId: `s${n}`,
    videoId: "v",
    coachName: "Coach",
    day: "Day",
    startedAt: new Date(when.getTime() - 3_600_000).toISOString(),
    completedAt: when.toISOString(),
    exercises,
  };
}

const meta = { id: "g", createdAt: "", updatedAt: "" };
const days = (perWeek: number): DaysGoal => ({ ...meta, kind: "days", perWeek });
const lift = (g: Omit<LiftGoal, "id" | "createdAt" | "updatedAt" | "kind">): LiftGoal => ({ ...meta, kind: "lift", ...g });

describe("weeks", () => {
  test("weeks start Monday, local time", () => {
    expect(dayKey(weekStart(at(2026, 12, 20)))).toBe("2026-12-14"); // Sunday -> its Monday
    expect(dayKey(weekStart(at(2026, 12, 21)))).toBe("2026-12-21"); // Monday -> itself
    expect(dayKey(weekStart(at(2026, 12, 21, 0)))).toBe("2026-12-21");
  });

  test("empty history", () => {
    const now = at(2026, 12, 17);
    expect(thisWeek([], now)).toEqual({ trained: Array(7).fill(false), count: 0, todayIndex: 3 });
    expect(weeklyCounts([], now).map((w) => w.count)).toEqual([0, 0, 0, 0]);
    expect(consistency(weeklyCounts([], now), 4)).toBe(0);
    expect(consistency(weeklyCounts([], now), null)).toBeNull();
    expect(streak([], now)).toBe(0);
    expect(exerciseStats([])).toEqual([]);
  });

  test("Sunday workout belongs to the week before Monday", () => {
    const h = [workout(at(2026, 12, 20, 23))]; // Sunday 11 pm
    expect(thisWeek(h, at(2026, 12, 20)).trained).toEqual([false, false, false, false, false, false, true]);
    expect(thisWeek(h, at(2026, 12, 21)).count).toBe(0); // fresh Monday
    expect(weeklyCounts(h, at(2026, 12, 21), 2).map((w) => w.count)).toEqual([1, 0]);
  });

  test("two workouts on one day count once", () => {
    const h = [workout(at(2026, 12, 15, 8)), workout(at(2026, 12, 15, 18)), workout(at(2026, 12, 17))];
    const w = thisWeek(h, at(2026, 12, 17));
    expect(w.count).toBe(2);
    expect(w.trained).toEqual([false, true, false, true, false, false, false]);
  });

  test("consistency against the goal", () => {
    const now = at(2026, 12, 17);
    const h = [at(2026, 11, 24), at(2026, 11, 26), at(2026, 12, 2), at(2026, 12, 9), at(2026, 12, 10), at(2026, 12, 15)].map((d) =>
      workout(d),
    );
    const counts = weeklyCounts(h, now);
    expect(counts.map((c) => c.count)).toEqual([2, 1, 2, 1]);
    expect(counts[0].weekStart).toBe("2026-11-23");
    expect(consistency(counts, 3)).toBeCloseTo(6 / 12);
  });
});

describe("streak", () => {
  test("a fresh Monday keeps last week's streak", () => {
    const h = [workout(at(2026, 12, 9)), workout(at(2026, 12, 16))];
    expect(streak(h, at(2026, 12, 21))).toBe(2);
    expect(streak(h, at(2026, 12, 17))).toBe(2);
  });

  test("a missed week breaks it", () => {
    // weeks of Nov 23, Nov 30 trained; Dec 7 missed; Dec 14 trained
    const h = [workout(at(2026, 11, 24)), workout(at(2026, 12, 1)), workout(at(2026, 12, 15))];
    expect(streak(h, at(2026, 12, 17))).toBe(1);
    expect(streak(h, at(2026, 12, 6))).toBe(2);
  });

  test("with a goal, a week must meet it", () => {
    const h = [at(2026, 12, 1), at(2026, 12, 2), at(2026, 12, 8), at(2026, 12, 15), at(2026, 12, 16)].map((d) => workout(d));
    expect(streak(h, at(2026, 12, 17), 2)).toBe(1); // Dec 8 week had only 1
    expect(streak(h, at(2026, 12, 17))).toBe(3);
  });

  test("two weeks back does not count as current", () => {
    expect(streak([workout(at(2026, 12, 1))], at(2026, 12, 17))).toBe(0);
  });
});

describe("exercises", () => {
  const h = [
    workout(at(2026, 12, 10), [
      { name: "Bench Press", sets: [{ weight: 135, reps: 8 }, { weight: 135, reps: 8 }, { weight: 135, reps: 8 }] },
      { name: "Push-ups", sets: [{ reps: 15 }, { reps: 12 }] },
      { name: "Plank", sets: [{ seconds: 45 }, { seconds: 45 }, { seconds: 30 }] },
    ]),
    workout(at(2026, 12, 12), [
      { name: "bench press ", sets: [{ weight: 145, reps: 6 }, { weight: 135, reps: 8 }, { weight: 135, reps: 8 }] },
      { name: "Push-ups", sets: [{ reps: 20 }, { reps: 12 }] },
    ]),
    workout(at(2026, 12, 15), [
      { name: "Bench press", sets: [{ weight: 135, reps: 10 }, { weight: 135, reps: 8 }, { weight: 135, reps: 8 }] },
      { name: "Plank", sets: [{ seconds: 60 }, { seconds: 45 }, { seconds: 45 }] },
    ]),
  ];
  const stats = exerciseStats(h);
  const by = (k: string) => stats.find((s) => s.key === k)!;

  test("groups by trimmed, case-insensitive name, newest first", () => {
    expect(stats.map((s) => s.key)).toEqual(["bench press", "plank", "push-ups"]);
    expect(by("bench press").timesDone).toBe(3);
    expect(by("bench press").name).toBe("Bench press");
    expect(by("bench press").lastDone).toBe(h[2].completedAt);
  });

  test("usual and best with weights", () => {
    const b = by("bench press");
    expect(b.usual).toEqual({ sets: 3, reps: 8, weight: 135 });
    expect(formatUsual(b.usual)).toBe("3 × 8 · 135 lb");
    expect(b.best).toEqual({ weight: 145, reps: 6 });
    expect(formatSet(b.best)).toBe("145 lb × 6");
    expect(b.trend).toBe("up"); // newest top set 135×10 vs oldest of the last 3, 135×8
  });

  test("sets with no weight", () => {
    const p = by("push-ups");
    expect(p.usual).toEqual({ sets: 2, reps: 12 });
    expect(formatUsual(p.usual)).toBe("2 × 12");
    expect(p.best).toEqual({ reps: 20 });
    expect(formatSet(p.best)).toBe("20 reps");
    expect(p.trend).toBe("up");
  });

  test("timed sets", () => {
    const p = by("plank");
    expect(p.usual).toEqual({ sets: 3, seconds: 45 });
    expect(formatUsual(p.usual)).toBe("3 × 45 s");
    expect(p.best).toEqual({ seconds: 60 });
    expect(p.trend).toBe("up");
  });

  test("one session has no trend", () => {
    expect(exerciseStats([h[0]])[0].trend).toBeNull();
  });

  test("trend same", () => {
    const s = exerciseStats([
      workout(at(2026, 12, 1), [{ name: "Row", sets: [{ weight: 100, reps: 8 }] }]),
      workout(at(2026, 12, 3), [{ name: "Row", sets: [{ weight: 100, reps: 8 }] }]),
    ]);
    expect(s[0].trend).toBe("same");
  });
});

describe("goals", () => {
  const h = [
    workout(at(2026, 12, 15), [
      { name: "Squat", sets: [{ weight: 185, reps: 5 }, { weight: 200, reps: 3 }] },
      { name: "Pull-ups", sets: [{ reps: 8 }, { reps: 6 }] },
      { name: "Plank", sets: [{ seconds: 50 }] },
    ]),
    workout(at(2026, 12, 16)),
  ];
  const now = at(2026, 12, 17);

  test("days goal", () => {
    expect(daysGoalProgress(days(4), h, now)).toEqual({ fraction: 0.5, met: false, best: null });
    expect(daysGoalProgress(days(2), h, now).met).toBe(true);
  });

  test("lift goal met and not met", () => {
    expect(liftGoalProgress(lift({ exercise: " squat", weight: 200, reps: 3 }), h)).toEqual({
      fraction: 1,
      met: true,
      best: { weight: 200, reps: 3 },
    });
    const not = liftGoalProgress(lift({ exercise: "Squat", weight: 200, reps: 5 }), h);
    expect(not.met).toBe(false);
    expect(not.fraction).toBeCloseTo(185 / 200); // 185×5 beats 200×3 (0.6)
    expect(not.best).toEqual({ weight: 200, reps: 3 });
  });

  test("lift goal without weight: reps or seconds", () => {
    expect(liftGoalProgress(lift({ exercise: "Pull-ups", reps: 10 }), h)).toEqual({ fraction: 0.8, met: false, best: { reps: 8 } });
    expect(liftGoalProgress(lift({ exercise: "Plank", seconds: 45 }), h).met).toBe(true);
  });

  test("lift goal with nothing logged", () => {
    expect(liftGoalProgress(lift({ exercise: "Deadlift", weight: 300, reps: 1 }), [])).toEqual({ fraction: 0, met: false, best: null });
  });
});

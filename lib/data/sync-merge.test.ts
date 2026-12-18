import { describe, expect, test } from "bun:test";
import { planGoals, planMaxes, planWorkouts, type RemoteGoal, type RemoteWorkout } from "./sync-merge";
import type { HistoryEntry } from "./offline-store";
import type { Goal } from "@/lib/progress";

const entry = (id: string): HistoryEntry => ({
  sessionId: id,
  videoId: "v",
  coachName: "c",
  day: "d",
  startedAt: "2026-12-10T10:00:00Z",
  completedAt: "2026-12-10T11:00:00Z",
  exercises: [],
});
const remoteW = (id: string, deleted = false): RemoteWorkout => ({
  session_id: id,
  completed_at: "2026-12-10T11:00:00Z",
  entry: entry(id),
  deleted,
  updated_at: "2026-12-10T11:00:00Z",
});

describe("planWorkouts", () => {
  test("uploads what only this phone has, downloads what only the account has", () => {
    const p = planWorkouts([entry("a"), entry("b")], [], [remoteW("b"), remoteW("c")]);
    expect(p.push.map((x) => x.session_id)).toEqual(["a"]);
    expect(p.saveLocal.map((x) => x.sessionId)).toEqual(["c"]);
    expect(p.deleteLocal).toEqual([]);
  });
  test("a delete on another phone removes it here", () => {
    const p = planWorkouts([entry("a")], [], [remoteW("a", true)]);
    expect(p.deleteLocal).toEqual(["a"]);
    expect(p.push).toEqual([]);
  });
  test("a delete here is sent to the account and not downloaded again", () => {
    const p = planWorkouts([], [{ id: "a", at: "2026-12-11T00:00:00Z" }], [remoteW("a")]);
    expect(p.saveLocal).toEqual([]);
    expect(p.push).toHaveLength(1);
    expect(p.push[0]).toMatchObject({ session_id: "a", deleted: true });
    expect(p.clearTombstones).toEqual(["a"]);
  });
  test("a delete of a workout the account never had sends nothing", () => {
    const p = planWorkouts([], [{ id: "x", at: "2026-12-11T00:00:00Z" }], []);
    expect(p.push).toEqual([]);
    expect(p.clearTombstones).toEqual(["x"]);
  });
  test("a deleted workout on the account stays gone when this phone never had it", () => {
    const p = planWorkouts([], [], [remoteW("a", true)]);
    expect(p.saveLocal).toEqual([]);
    expect(p.deleteLocal).toEqual([]);
  });
});

const lift = (id: string, updatedAt: string, weight = 100): Goal => ({
  id,
  kind: "lift",
  exercise: "Squat",
  weight,
  reps: 5,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt,
});
const days = (id: string, updatedAt: string, perWeek = 4): Goal => ({
  id,
  kind: "days",
  perWeek,
  createdAt: updatedAt,
  updatedAt,
});
const rg = (g: Goal, deleted = false, at = g.updatedAt): RemoteGoal => ({ id: g.id, goal: g, deleted, updated_at: at });

describe("planGoals", () => {
  test("newest edit wins both ways", () => {
    const p = planGoals(
      [lift("a", "2026-12-05T00:00:00Z", 120), lift("b", "2026-12-01T00:00:00Z", 100)],
      [],
      [rg(lift("a", "2026-12-02T00:00:00Z", 110)), rg(lift("b", "2026-12-06T00:00:00Z", 140))],
    );
    const byId = Object.fromEntries(p.goals.map((g) => [g.id, g]));
    expect(byId.a).toMatchObject({ weight: 120 });
    expect(byId.b).toMatchObject({ weight: 140 });
    expect(p.push.map((x) => x.id)).toEqual(["a"]);
  });
  test("a goal deleted on another phone goes away here", () => {
    const g = lift("a", "2026-12-01T00:00:00Z");
    const p = planGoals([g], [], [rg(g, true, "2026-12-03T00:00:00Z")]);
    expect(p.goals).toEqual([]);
  });
  test("a goal deleted here is deleted on the account", () => {
    const g = lift("a", "2026-12-01T00:00:00Z");
    const p = planGoals([], [{ id: "a", at: "2026-12-03T00:00:00Z" }], [rg(g)]);
    expect(p.goals).toEqual([]);
    expect(p.push).toEqual([{ id: "a", goal: g, deleted: true, updated_at: "2026-12-03T00:00:00Z" }]);
  });
  test("two phones each set days per week: the newest one stays", () => {
    const p = planGoals([days("mine", "2026-12-05T00:00:00Z", 3)], [], [rg(days("theirs", "2026-12-04T00:00:00Z", 5))]);
    expect(p.goals.filter((g) => g.kind === "days").map((g) => g.id)).toEqual(["mine"]);
    expect(p.push.find((x) => x.id === "theirs")).toMatchObject({ deleted: true });
    expect(p.push.find((x) => x.id === "mine")).toMatchObject({ deleted: false });
  });
});

describe("planMaxes", () => {
  const m = (updatedAt?: string) => ({ unit: "lb" as const, lifts: { squat: { weight: 225, reps: 5 } }, pullups: null, updatedAt });
  test("empty phone takes the account's", () => {
    expect(planMaxes(null, { maxes: m("2026-12-01T00:00:00Z"), updated_at: "2026-12-01T00:00:00Z" })).toBe("remote");
  });
  test("empty account takes the phone's", () => {
    expect(planMaxes(m("2026-12-01T00:00:00Z"), null)).toBe("local");
  });
  test("newest wins", () => {
    expect(planMaxes(m("2026-12-05T00:00:00Z"), { maxes: m(), updated_at: "2026-12-01T00:00:00Z" })).toBe("local");
    expect(planMaxes(m("2026-12-01T00:00:00Z"), { maxes: m(), updated_at: "2026-12-05T00:00:00Z" })).toBe("remote");
  });
  test("phone maxes from before accounts (no timestamp) are kept, not overwritten", () => {
    expect(planMaxes(m(), { maxes: m(), updated_at: "2026-12-05T00:00:00Z" })).toBe("local");
  });
  test("nothing anywhere: nothing to do", () => {
    expect(planMaxes(null, null)).toBe("same");
  });
});

import { describe, expect, test } from "bun:test";
import { isCircuitDay, oursNote, parseSeconds, planCoachMove, planSet, repeatRounds } from "./plan";

const said = (sets: number | null, reps: string | null, restSeconds: number | null) => ({ sets, reps, restSeconds });

describe("plan", () => {
  test("reads times, not reps", () => {
    expect(parseSeconds("45 seconds")).toBe(45);
    expect(parseSeconds("60 s")).toBe(60);
    expect(parseSeconds("1 min")).toBe(60);
    expect(parseSeconds("30-45 sec")).toBe(45);
    expect(parseSeconds("3-minute round")).toBe(180);
    for (const r of ["8-12", "40 yd", "5 sets", "10 each side", "to failure", "max", "2x4, 2x2"]) expect(parseSeconds(r)).toBeNull();
  });
  test("each side runs twice", () => {
    expect(planSet("22 seconds each side")).toEqual({ label: "22 sec each side", timed: true, seconds: 22, sides: 2 });
    expect(planSet("10 each side")).toEqual({ label: "10 each side", timed: false, seconds: null, sides: 1 });
  });
  test("keeps the coach's numbers", () => {
    const p = planCoachMove(said(4, "12-15", 60), "muscle", false);
    expect(p.sets).toHaveLength(4);
    expect(p.label).toBe("4 × 12-15 reps");
    expect(p.restSeconds).toBe(60);
    expect(p.ours).toEqual([]);
  });
  test("fills gaps and says so", () => {
    const p = planCoachMove(said(null, null, null), "muscle", false);
    expect(p.label).toBe("3 × 8-12 reps");
    expect(p.restSeconds).toBe(90);
    expect(p.ours).toEqual(["sets", "reps", "rest"]);
    expect(oursNote(p.ours)).toContain("Sets, reps and rest");
  });
  test("one number per set", () => {
    expect(planCoachMove(said(5, "10, 8, 6, 4, 2", null), "heavy", false).sets.map((s) => s.label)).toEqual([
      "10 reps", "8 reps", "6 reps", "4 reps", "2 reps",
    ]);
    const p = planCoachMove(said(null, "15, 10, 5", 30), "heavy", false);
    expect(p.sets).toHaveLength(3);
    expect(p.ours).toEqual([]);
  });
  test("circuits run one 45 s burst a move", () => {
    const day = [said(1, null, 15), said(1, null, 15), said(1, null, 15), said(1, null, null)];
    expect(isCircuitDay(day)).toBe(true);
    const p = planCoachMove(day[3], "cardio", true);
    expect(p.sets).toEqual([{ label: "45 sec", timed: true, seconds: 45, sides: 1 }]);
    expect(p.restSeconds).toBe(15);
    expect(isCircuitDay([said(3, "10", 60), said(null, null, null), said(null, "45 seconds", null), said(4, "8", null)])).toBe(false);
  });
});

test("gaps in odd days", () => {
  const punch = { ...said(null, null, null), kind: "cardio" as const };
  expect(isCircuitDay([punch, punch, punch, punch])).toBe(true);
  expect(isCircuitDay([punch, punch, punch, { ...punch, kind: "core" as const }])).toBe(false);
  expect(planCoachMove(said(null, null, null), "muscle", false, true).label).toBe("2 × 8-12 reps");
  expect(planCoachMove(said(4, null, null), "muscle", false, true).label).toBe("4 × 8-12 reps");
  expect(planCoachMove(said(null, "20 effective reps", 180), "muscle", false).label).toBe("1 × 20 effective reps");
});

test("a 3-round circuit is written out, with a longer break between rounds only", () => {
  const out = repeatRounds([{ restSeconds: 20, ours: [] }, { restSeconds: 20, ours: [] }], 3);
  expect(out.map((m) => m.round)).toEqual([1, 1, 2, 2, 3, 3]);
  expect(out.map((m) => m.restSeconds)).toEqual([20, 120, 20, 120, 20, 20]);
  expect(out.map((m) => m.ours.length)).toEqual([0, 1, 0, 1, 0, 0]);
});

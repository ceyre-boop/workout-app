import { describe, expect, test } from "bun:test";
import howto from "../../content/howto.json";
import { TRAIN_DAYS } from "../basics";
import { draw } from "./figure";
import { matchName, modelFor } from "./match";
import { PATTERNS, PATTERN_IDS } from "./patterns";

const names = Object.keys(howto as Record<string, unknown>);

describe("matchName", () => {
  test.each([
    ["Barbell Back Squat", "back-squat", "barbell"],
    ["Back Squat", "back-squat", undefined],
    ["Goblet Squats", "goblet-squat", undefined],
    ["Romanian Deadlift", "rdl", undefined],
    ["Dumbbell Single Leg RDL", "single-leg-rdl", "dumbbell"],
    ["Bulgarian Split Squat", "split-squat", undefined],
    ["Incline Dumbbell Press", "incline-press", "dumbbell"],
    ["Close-Grip Bench Press", "bench-press", undefined],
    ["Pull-ups", "pull-up", undefined],
    ["Lat Pulldown", "lat-pulldown", undefined],
    ["Seated Cable Rows", "cable-row", "none"],
    ["One-Arm Dumbbell Row", "row", "dumbbell"],
    ["Lying Leg Curl", "leg-curl", undefined],
    ["Nordic Hamstring Curl", "nordic", undefined],
    ["Hammer Curl", "curl", undefined],
    ["Triceps Pushdown", "triceps-pushdown", undefined],
    ["Skull Crusher", "skullcrusher", undefined],
    ["Dumbbell Lateral Raise", "lateral-raise", "dumbbell"],
    ["Face Pull", "face-pull", undefined],
    ["Pike Push-ups", "pike-push-up", undefined],
    ["Push Ups", "push-up", undefined],
    ["Box Jump", "box-jump", undefined],
    ["Squat Jumps", "jump", undefined],
    ["Power Cleans", "clean", undefined],
    ["Snatch Grip Deadlift", "deadlift", undefined],
    ["Shadow Boxing - 1-2 Combo Drills", "punch", undefined],
    ["Hanging Leg Raise", "hanging-leg-raise", undefined],
    ["Standing Calf Raise", "calf-raise", undefined],
    ["Farmer's Carry", "carry", undefined],
  ])("%s → %s", (name, id, gear) => {
    expect(matchName(name)).toEqual({ id, gear } as never);
  });

  test("every Train exercise has a picture", () => {
    const missing = TRAIN_DAYS.flatMap((d) => d.moves.map((m) => m.name)).filter((n) => !matchName(n));
    expect(missing).toEqual([]);
  });

  test("nearly every coach exercise has a picture", () => {
    const missing = names.filter((n) => !matchName(n));
    // The rest are mobility drills and odd one-offs; they keep text only.
    if (missing.length) console.log(`${missing.length} of ${names.length} with no picture: ${missing.join(", ")}`);
    expect(missing.length).toBeLessThan(names.length * 0.06);
  });
});

describe("patterns", () => {
  test.each(PATTERN_IDS)("%s draws finite shapes at every phase", (id) => {
    for (const k of [0, 0.25, 0.5, 0.75, 1]) {
      const json = JSON.stringify(draw(PATTERNS[id], k));
      expect(json).not.toContain("null");
      expect(json).not.toContain("NaN");
    }
  });

  test("modelFor keeps a move's own kit when the name says ball", () => {
    expect(modelFor("Med Ball Staggered Stance Chest Pass")?.gear).toBe("ball");
    expect(modelFor("Medicine Ball Squat And Throw")?.gear).toBe("ball");
  });
});

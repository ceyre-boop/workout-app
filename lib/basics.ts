/**
 * OFFSEASON's own programs ("Train"). Not from any coach: written for people
 * who already know how to lift and want numbers to chase today.
 *
 * You enter your best recent set on each big lift (weight × reps). We turn it
 * into an estimated 1-rep max (Epley), train off 90% of that (a "training
 * max", because best guesses run high), and give every set a weight and reps.
 * Everything here runs in the browser; maxes live in localStorage.
 */

import { planSet, type SetPlan } from "./plan";
import { announceChange } from "./data/tombstones";

export type Unit = "lb" | "kg";
export type LiftId = "squat" | "bench" | "deadlift" | "ohp" | "row" | "curl";

export const LIFTS: { id: LiftId; name: string; hint: string }[] = [
  { id: "squat", name: "Back Squat", hint: "Legs, full body" },
  { id: "bench", name: "Bench Press", hint: "Chest, arms, full body" },
  { id: "deadlift", name: "Deadlift", hint: "Back, legs" },
  { id: "ohp", name: "Overhead Press", hint: "Shoulders" },
  { id: "row", name: "Barbell Row", hint: "Back, full body" },
  { id: "curl", name: "Barbell Curl", hint: "Arms" },
];

export type BestSet = { weight: number; reps: number };
export type Maxes = {
  unit: Unit;
  lifts: Partial<Record<LiftId, BestSet>>;
  /** Most strict bodyweight pull-ups in one set. */
  pullups: number | null;
};

const KEY = "offseason.maxes.v1";
export const EMPTY_MAXES: Maxes = { unit: "lb", lifts: {}, pullups: null };

export function loadMaxes(): Maxes {
  if (typeof window === "undefined") return EMPTY_MAXES;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY_MAXES;
    const m = JSON.parse(raw) as Maxes;
    return { unit: m.unit === "kg" ? "kg" : "lb", lifts: m.lifts ?? {}, pullups: m.pullups ?? null };
  } catch {
    return EMPTY_MAXES;
  }
}

export function saveMaxes(m: Maxes) {
  window.localStorage.setItem(KEY, JSON.stringify({ ...m, updatedAt: new Date().toISOString() }));
  announceChange();
}

/** Maxes as stored, with when they last changed (for the account sync). */
export function loadStampedMaxes(): (Maxes & { updatedAt?: string }) | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Maxes & { updatedAt?: string }) : null;
  } catch {
    return null;
  }
}

/** From the account sync: keep the account's timestamp, don't sync again. */
export function replaceMaxes(m: (Maxes & { updatedAt?: string }) | null) {
  if (m) window.localStorage.setItem(KEY, JSON.stringify(m));
  else window.localStorage.removeItem(KEY);
}

export function hasAnyMax(m: Maxes) {
  return Object.keys(m.lifts).length > 0 || m.pullups != null;
}

/** Epley estimate. Past ~12 reps it gets loose, so reps are capped there. */
export function estimate1RM({ weight, reps }: BestSet) {
  const r = Math.min(Math.max(1, reps), 12);
  return r === 1 ? weight : weight * (1 + r / 30);
}

export function trainingMax(m: Maxes, lift: LiftId): number | null {
  const best = m.lifts[lift];
  return best ? estimate1RM(best) * 0.9 : null;
}

// ---------- program ----------

/** How a move's weight is found. */
type Load =
  | { kind: "bar"; lift: LiftId; pct: number } // barbell, % of training max
  | { kind: "db"; lift: LiftId; pct: number; one?: true } // dumbbell PER HAND (one: a single dumbbell), % of training max
  | { kind: "pullup" } // bodyweight reps from your max pull-ups
  | { kind: "bw" } // bodyweight, reps given
  | { kind: "feel"; note: string }; // machine/cable: weights differ per gym

type Step = { pct?: number; reps: string; max?: boolean };

type MoveDef = {
  name: string;
  load: Load;
  /** One entry per set. `pct` overrides the load's pct for that set. */
  sets: Step[];
  restSeconds: number;
  cues: string[];
  /** Seconds a set takes, for the time estimate (default 40). */
  work?: number;
  /** Held for time, so even a "max" set runs on the clock. */
  timed?: true;
  /** Timed sets run once per side. */
  eachSide?: true;
};

export type TrainDayDef = {
  id: string;
  name: string;
  focus: string;
  moves: MoveDef[];
};

const MAIN: Step[] = [
  { pct: 0.7, reps: "5" },
  { pct: 0.8, reps: "5" },
  { pct: 0.9, reps: "3" },
  { pct: 0.9, reps: "3+", max: true },
];

const reps = (n: number, r: string, lastMax = true): Step[] =>
  Array.from({ length: n }, (_, i) =>
    lastMax && i === n - 1 ? { reps: `${r}+`, max: true } : { reps: r },
  );

export const TRAIN_DAYS: TrainDayDef[] = [
  {
    id: "legs",
    name: "Leg Day",
    focus: "Squat",
    moves: [
      {
        name: "Back Squat",
        load: { kind: "bar", lift: "squat", pct: 1 },
        sets: MAIN,
        restSeconds: 180,
        cues: ["Brace hard before you unrack, every rep", "Hips and chest rise together", "Last set: stop when form breaks, not before"],
      },
      {
        name: "Romanian Deadlift",
        load: { kind: "bar", lift: "deadlift", pct: 0.5 },
        sets: reps(3, "8", false),
        restSeconds: 120,
        cues: ["Push hips back, soft knees", "Bar stays on your legs", "Stop when hamstrings are fully stretched"],
      },
      {
        name: "Bulgarian Split Squat",
        load: { kind: "db", lift: "squat", pct: 0.15 },
        sets: reps(3, "8"),
        restSeconds: 90,
        work: 70,
        cues: ["Reps are each leg", "Front knee tracks over the toes", "Drive through the front heel"],
      },
      {
        name: "Leg Curl",
        load: { kind: "feel", note: "Machine: pick a weight where the last rep is a fight" },
        sets: reps(3, "12"),
        restSeconds: 75,
        cues: ["Squeeze at the top for a second", "Slow on the way down"],
      },
      {
        name: "Standing Calf Raise",
        load: { kind: "feel", note: "Machine or holding dumbbells: heavy" },
        sets: reps(4, "15"),
        restSeconds: 60,
        cues: ["Full stretch at the bottom, pause", "All the way up on your toes"],
      },
    ],
  },
  {
    id: "chest",
    name: "Chest Day",
    focus: "Bench",
    moves: [
      {
        name: "Bench Press",
        load: { kind: "bar", lift: "bench", pct: 1 },
        sets: MAIN,
        restSeconds: 180,
        cues: ["Shoulder blades pinned back and down", "Feet planted, drive through the floor", "Get a spotter for the last set"],
      },
      {
        name: "Incline Dumbbell Press",
        load: { kind: "db", lift: "bench", pct: 0.33 },
        sets: reps(4, "10"),
        restSeconds: 120,
        cues: ["Weight is each dumbbell", "Elbows about 45° from your body", "Control the bottom, press hard"],
      },
      {
        name: "Dips",
        load: { kind: "bw" },
        sets: reps(3, "10"),
        restSeconds: 90,
        cues: ["Lean forward to hit chest", "Down until shoulders are below elbows if you can do it pain-free"],
      },
      {
        name: "Dumbbell Fly",
        load: { kind: "db", lift: "bench", pct: 0.13 },
        sets: reps(4, "12", false),
        restSeconds: 75,
        cues: ["Slight bend in the elbows, locked in", "Feel the stretch, then hug a tree"],
      },
      {
        name: "Push-ups",
        load: { kind: "bw" },
        sets: [{ reps: "max", max: true }, { reps: "max", max: true }],
        restSeconds: 60,
        cues: ["Burnout: every rep you have left", "Chest to the floor, full lockout"],
      },
    ],
  },
  {
    id: "back",
    name: "Back Day",
    focus: "Deadlift",
    moves: [
      {
        name: "Deadlift",
        load: { kind: "bar", lift: "deadlift", pct: 1 },
        sets: MAIN,
        restSeconds: 180,
        cues: ["Pull the slack out of the bar first", "Push the floor away", "Back flat: if it rounds, the set is over"],
      },
      {
        name: "Barbell Row",
        load: { kind: "bar", lift: "row", pct: 0.8 },
        sets: reps(4, "8"),
        restSeconds: 120,
        cues: ["Torso near parallel, no standing up", "Pull to your belly button"],
      },
      {
        name: "Pull-ups",
        load: { kind: "pullup" },
        sets: reps(3, "6"),
        restSeconds: 120,
        cues: ["Dead hang to chin over the bar", "No kipping"],
      },
      {
        name: "One-Arm Dumbbell Row",
        load: { kind: "db", lift: "row", pct: 0.4 },
        sets: reps(3, "10"),
        restSeconds: 75,
        work: 60,
        cues: ["Reps are each arm", "Pull the elbow to your hip", "Pause at the top"],
      },
      {
        name: "Dumbbell Shrug",
        load: { kind: "db", lift: "deadlift", pct: 0.22 },
        sets: reps(3, "12"),
        restSeconds: 60,
        cues: ["Straight up, no rolling", "Hold the top for a second"],
      },
    ],
  },
  {
    id: "shoulders",
    name: "Shoulder Day",
    focus: "Overhead press",
    moves: [
      {
        name: "Overhead Press",
        load: { kind: "bar", lift: "ohp", pct: 1 },
        sets: MAIN,
        restSeconds: 180,
        cues: ["Squeeze glutes, no leaning back", "Head through once the bar passes your face"],
      },
      {
        name: "Seated Dumbbell Press",
        load: { kind: "db", lift: "ohp", pct: 0.35 },
        sets: reps(3, "10"),
        restSeconds: 120,
        cues: ["Weight is each dumbbell", "Lower to ear height, press to lockout"],
      },
      {
        name: "Lateral Raise",
        load: { kind: "db", lift: "ohp", pct: 0.1 },
        sets: reps(4, "15"),
        restSeconds: 60,
        cues: ["Lead with the elbows", "No swinging: lighter and strict beats heavy and sloppy"],
      },
      {
        name: "Rear Delt Fly",
        load: { kind: "db", lift: "ohp", pct: 0.08 },
        sets: reps(3, "15"),
        restSeconds: 60,
        cues: ["Bent over, chest down", "Pull wide, squeeze the back of the shoulders"],
      },
      {
        name: "Face Pull",
        load: { kind: "feel", note: "Cable with rope: last rep is a fight" },
        sets: reps(3, "15"),
        restSeconds: 60,
        cues: ["Pull to your forehead, hands apart", "Thumbs point back at the end"],
      },
      {
        name: "Barbell Shrug",
        load: { kind: "bar", lift: "deadlift", pct: 0.5 },
        sets: reps(3, "12"),
        restSeconds: 60,
        cues: ["Straight up, hold the top"],
      },
    ],
  },
  {
    id: "arms",
    name: "Arm Day",
    focus: "Biceps + triceps",
    moves: [
      {
        name: "Close-Grip Bench Press",
        load: { kind: "bar", lift: "bench", pct: 0.75 },
        sets: reps(4, "6"),
        restSeconds: 150,
        cues: ["Hands shoulder width", "Elbows tucked, press with the triceps"],
      },
      {
        name: "Barbell Curl",
        load: { kind: "bar", lift: "curl", pct: 0.75 },
        sets: reps(4, "8"),
        restSeconds: 120,
        cues: ["Elbows pinned to your sides", "No hip swing, 2 seconds down"],
      },
      {
        name: "Skull Crusher",
        load: { kind: "bar", lift: "bench", pct: 0.3 },
        sets: reps(3, "10"),
        restSeconds: 90,
        cues: ["EZ bar if you have one", "Lower behind your head, elbows stay in"],
      },
      {
        name: "Hammer Curl",
        load: { kind: "db", lift: "curl", pct: 0.4 },
        sets: reps(3, "10"),
        restSeconds: 90,
        cues: ["Weight is each dumbbell", "Thumbs up, no swinging"],
      },
      {
        name: "Triceps Pushdown",
        load: { kind: "feel", note: "Cable: last rep is a fight" },
        sets: reps(3, "12"),
        restSeconds: 60,
        cues: ["Elbows locked at your sides", "Full lockout, squeeze"],
      },
      {
        name: "Incline Dumbbell Curl",
        load: { kind: "db", lift: "curl", pct: 0.25 },
        sets: reps(3, "12"),
        restSeconds: 60,
        cues: ["Arms hang behind you for the stretch", "Slow on the way down"],
      },
    ],
  },
  {
    id: "core",
    name: "Abs & Core",
    focus: "Abs + core",
    moves: [
      {
        name: "Hanging Leg Raise",
        load: { kind: "bw" },
        sets: reps(4, "12"),
        restSeconds: 75,
        cues: ["No swinging, curl the hips up", "Slow on the way down"],
      },
      {
        name: "Ab Wheel Rollout",
        load: { kind: "bw" },
        sets: reps(4, "10"),
        restSeconds: 75,
        cues: ["Ribs down, don't let the low back sag", "Go only as far as you can come back"],
      },
      {
        name: "Farmer's Carry",
        load: { kind: "db", lift: "deadlift", pct: 0.3 },
        sets: [{ reps: "40 yd" }, { reps: "40 yd" }, { reps: "40 yd" }, { reps: "40 yd" }],
        restSeconds: 90,
        work: 45,
        cues: ["Weight is each hand", "Tall, tight, short fast steps"],
      },
      {
        name: "Cable Crunch",
        load: { kind: "feel", note: "Cable: heavy, last rep is a fight" },
        sets: reps(4, "15"),
        restSeconds: 60,
        cues: ["Crunch the ribs to the hips", "Hips don't move"],
      },
      {
        name: "Russian Twist",
        load: { kind: "db", lift: "bench", pct: 0.12, one: true },
        sets: reps(3, "20"),
        restSeconds: 60,
        cues: ["Hold it with both hands", "Reps count both sides"],
      },
      {
        name: "Plank",
        load: { kind: "bw" },
        sets: [{ reps: "60 s" }, { reps: "60 s" }, { reps: "max", max: true }],
        restSeconds: 60,
        work: 60,
        timed: true,
        cues: ["Squeeze glutes and quads", "Last one: hold until you drop"],
      },
      {
        name: "Side Plank",
        load: { kind: "bw" },
        sets: [{ reps: "45 s" }, { reps: "45 s" }, { reps: "45 s" }],
        restSeconds: 45,
        work: 90,
        timed: true,
        eachSide: true,
        cues: ["Each side", "Hips high, straight line"],
      },
    ],
  },
  {
    id: "full",
    name: "Full Body",
    focus: "Whole body",
    moves: [
      {
        name: "Back Squat",
        load: { kind: "bar", lift: "squat", pct: 0.82 },
        sets: reps(4, "5"),
        restSeconds: 180,
        cues: ["Brace hard before you unrack", "Same depth every rep"],
      },
      {
        name: "Bench Press",
        load: { kind: "bar", lift: "bench", pct: 0.82 },
        sets: reps(4, "5"),
        restSeconds: 150,
        cues: ["Shoulder blades pinned", "Spotter for the last set"],
      },
      {
        name: "Barbell Row",
        load: { kind: "bar", lift: "row", pct: 0.8 },
        sets: reps(3, "8"),
        restSeconds: 120,
        cues: ["Torso near parallel", "Pull to your belly button"],
      },
      {
        name: "Romanian Deadlift",
        load: { kind: "bar", lift: "deadlift", pct: 0.5 },
        sets: reps(3, "10", false),
        restSeconds: 120,
        cues: ["Hips back, bar on your legs"],
      },
      {
        name: "Pull-ups",
        load: { kind: "pullup" },
        sets: reps(3, "6"),
        restSeconds: 90,
        cues: ["Dead hang to chin over"],
      },
    ],
  },
];

export function getTrainDay(id: string) {
  return TRAIN_DAYS.find((d) => d.id === id) ?? null;
}

// ---------- turning the program + your maxes into numbers ----------

export type SetTarget = { weight: string; reps: string; hint: string | null };
export type PlannedMove = {
  name: string;
  restSeconds: number;
  cues: string[];
  /** "185-225 lb", "40 lb each hand", "Bodyweight", or the machine note. */
  loadLabel: string;
  /** "5, 5, 3, 3+" */
  repsLabel: string;
  /** Set this lift's max to get a weight. */
  missing: string | null;
  targets: SetTarget[];
  work: number;
  /** One per set: what the player's clock runs. */
  setPlans: SetPlan[];
};

function round(x: number, step: number, min: number) {
  return Math.max(min, Math.round(x / step) * step);
}

function barWeight(tm: number, pct: number, unit: Unit) {
  return unit === "lb" ? round(tm * pct, 5, 45) : round(tm * pct, 2.5, 20);
}

function dbWeight(tm: number, pct: number, unit: Unit) {
  return unit === "lb" ? round(tm * pct, 5, 5) : round(tm * pct, 2, 2);
}

const liftName = (id: LiftId) => LIFTS.find((l) => l.id === id)?.name ?? id;

export function planMove(def: MoveDef, m: Maxes): PlannedMove {
  const u = m.unit;
  const clockFor = (steps: Step[]) => steps.map((s) => planSet(s.reps, { timed: def.timed, eachSide: def.eachSide }));
  const base = {
    name: def.name,
    restSeconds: def.restSeconds,
    cues: def.cues,
    repsLabel: def.sets.map((s) => s.reps).join(", "),
    work: def.work ?? 40,
    setPlans: clockFor(def.sets),
  };
  const hintFor = (s: Step, extra: string | null = null) =>
    s.max ? (s.reps === "max" ? "Max effort: everything you have" : `Max effort: ${s.reps.replace("+", "")} or more`) : extra;
  const plainReps = (s: Step) => (/^\d+\+?$/.test(s.reps) ? s.reps.replace("+", "") : "");

  const load = def.load;
  if (load.kind === "bar" || load.kind === "db") {
    const tm = trainingMax(m, load.lift);
    if (tm == null) {
      return {
        ...base,
        loadLabel: `Set your ${liftName(load.lift)} to get a weight`,
        missing: liftName(load.lift),
        targets: def.sets.map((s) => ({ weight: "", reps: plainReps(s), hint: hintFor(s) })),
      };
    }
    const weights = def.sets.map((s) =>
      load.kind === "bar" ? barWeight(tm, s.pct ?? load.pct, u) : dbWeight(tm, s.pct ?? load.pct, u),
    );
    const lo = Math.min(...weights);
    const hi = Math.max(...weights);
    const range = lo === hi ? `${lo} ${u}` : `${lo}–${hi} ${u}`;
    return {
      ...base,
      loadLabel: load.kind === "db" ? (load.one ? `${range}, one dumbbell` : `${range} each hand`) : range,
      missing: null,
      targets: def.sets.map((s, i) => ({
        weight: String(weights[i]),
        reps: plainReps(s),
        hint: hintFor(s, s.reps.includes(" ") ? s.reps : null),
      })),
    };
  }

  if (load.kind === "pullup") {
    if (m.pullups == null) {
      return {
        ...base,
        loadLabel: "Bodyweight · set your max pull-ups for reps",
        missing: "Pull-ups",
        targets: def.sets.map((s) => ({ weight: "", reps: plainReps(s), hint: hintFor(s) })),
      };
    }
    // About 60% of your best set, last set all-out. Under 3: band or slow negatives.
    const r = m.pullups < 3 ? "5" : String(Math.max(2, Math.round(m.pullups * 0.6)));
    const label = m.pullups < 3 ? "Band-assisted or 5-second negatives" : "Bodyweight";
    const sets: Step[] = def.sets.map((s) => ({ ...s, reps: s.max ? `${r}+` : r }));
    return {
      ...base,
      repsLabel: sets.map((s) => s.reps).join(", "),
      setPlans: clockFor(sets),
      loadLabel: label,
      missing: null,
      targets: sets.map((s) => ({ weight: "", reps: plainReps(s), hint: hintFor(s) })),
    };
  }

  const note = load.kind === "bw" ? "Bodyweight" : load.note;
  return {
    ...base,
    loadLabel: note,
    missing: null,
    targets: def.sets.map((s) => ({
      weight: "",
      reps: plainReps(s),
      hint: hintFor(s, s.reps.includes(" ") ? s.reps : null),
    })),
  };
}

export function planDay(day: TrainDayDef, m: Maxes) {
  return day.moves.map((d) => planMove(d, m));
}

/** Minutes of lifting + rest (no warm-up, no walk). */
export function estimateMinutes(day: TrainDayDef) {
  let s = 0;
  for (const mv of day.moves) s += mv.sets.length * ((mv.work ?? 40) + mv.restSeconds);
  return Math.round(s / 60);
}

export const BEFORE_NOTE =
  "Get your own warm-up in first. Don't hit these cold and stiff: ramp up on the first lift until the working weight feels ready.";
export const AFTER_NOTE = "Then go walk 10–15 minutes to cool off.";

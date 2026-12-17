/**
 * Turns what a coach said into something you can run with no video: every set
 * gets a target, and every set and rest gets a time. Numbers the coach gave are
 * used as they are. Gaps are filled from DEFAULTS and listed in `ours`, so the
 * screen can say which numbers are OFFSEASON's and not the coach's.
 */

export const KINDS = ["heavy", "muscle", "small", "power", "core", "hold", "cardio", "carry"] as const;
export type Kind = (typeof KINDS)[number];

/** What we use when the coach didn't say. */
const DEFAULTS: Record<Kind, { sets: number; reps: string; restSeconds: number }> = {
  heavy: { sets: 3, reps: "6-8", restSeconds: 150 },
  muscle: { sets: 3, reps: "8-12", restSeconds: 90 },
  small: { sets: 3, reps: "12-15", restSeconds: 60 },
  power: { sets: 3, reps: "5", restSeconds: 120 },
  core: { sets: 3, reps: "15", restSeconds: 45 },
  hold: { sets: 3, reps: "30 seconds", restSeconds: 45 },
  cardio: { sets: 3, reps: "45 seconds", restSeconds: 30 },
  carry: { sets: 3, reps: "40 seconds", restSeconds: 90 },
};

export type SetPlan = {
  /** "8-12 reps", "45 sec each side", "Max". */
  label: string;
  /** The set is scored in seconds, not reps. */
  timed: boolean;
  /** Countdown length per side. Null = count up until you tap Done. */
  seconds: number | null;
  sides: 1 | 2;
};

export type MovePlan = {
  sets: SetPlan[];
  restSeconds: number;
  /** "3 × 8-12 reps" */
  label: string;
  /** Which numbers are ours because the coach didn't say. */
  ours: ("sets" | "reps" | "rest")[];
};

const EACH_SIDE = /\b(each|per|a|both)\s+(side|leg|arm|way|hand|direction)s?\b/i;

/** "45 seconds", "60 s", "1 min", "30-45 sec" (the longer end) -> seconds. "8-12" -> null. */
export function parseSeconds(reps: string): number | null {
  const m = reps.match(/(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\s*-?\s*(s|secs?|seconds?|mins?|minutes?)\b/i);
  if (!m) return null;
  const n = Number(m[2] ?? m[1]) * (/^m/i.test(m[3]) ? 60 : 1);
  return n >= 5 && n <= 1800 ? n : null;
}

export function clock(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const timeLabel = (s: number) => (s > 90 ? `${clock(s)} min` : `${s} sec`);

export function planSet(reps: string, opts: { timed?: boolean; eachSide?: boolean } = {}): SetPlan {
  const seconds = parseSeconds(reps);
  const sides = opts.eachSide || EACH_SIDE.test(reps) ? 2 : 1;
  if (seconds != null) {
    return { label: `${timeLabel(seconds)}${sides === 2 ? " each side" : ""}`, timed: true, seconds, sides };
  }
  if (opts.timed) return { label: "Max hold", timed: true, seconds: null, sides: 1 };
  // "10", "8-12", "3+" read better with "reps"; "to failure", "40 yd", "10 each side" don't need it.
  const label = /^[\d\s\-–+]+$/.test(reps) ? `${reps} reps` : /^max$/i.test(reps) ? "Max reps" : reps;
  return { label, timed: false, seconds: null, sides: 1 };
}

type Said = { sets: number | null; reps: string | null; restSeconds: number | null };

/** From this many exercises on, a set count we pick is 2, so the day still fits in a gym visit. */
export const LONG_DAY = 10;

export function planCoachMove(m: Said, kind: Kind, isCircuit: boolean, isLong = false): MovePlan {
  const d = DEFAULTS[kind];
  const ours: MovePlan["ours"] = [];
  if (m.sets == null) ours.push("sets");
  if (m.reps == null) ours.push("reps");
  if (m.restSeconds == null) ours.push("rest");

  const said = m.reps ?? (isCircuit ? DEFAULTS.cardio.reps : d.reps);
  // "10, 8, 6, 4, 2" is one number per set.
  const perSet = said.split(/\s*,\s*/);
  const split = perSet.length > 1 && perSet.every((r) => /^\d+$/.test(r)) && (m.sets == null || m.sets === perSet.length);
  // "20 effective reps" is the total for the exercise, reached with short pauses: one long set.
  const total = /\beffective\b/i.test(said);
  const n = m.sets ?? (split ? perSet.length : isCircuit || total ? 1 : isLong ? 2 : d.sets);
  if (split && m.sets == null) ours.splice(ours.indexOf("sets"), 1);

  const one = planSet(said);
  return {
    sets: Array.from({ length: n }, (_, i) => (split ? planSet(perSet[i]) : one)),
    restSeconds: m.restSeconds ?? (isCircuit ? 15 : d.restSeconds),
    label: `${n} × ${split ? `${said} reps` : one.label}`,
    ours,
  };
}

/** A follow-along: most moves are one short timed burst with a short rest, or it is all cardio with no numbers given. */
export function isCircuitDay(moves: (Said & { kind?: Kind })[]) {
  if (moves.length >= 4 && moves.every((m) => m.kind === "cardio" && m.sets == null && m.reps == null)) return true;
  const bursts = moves.filter(
    (m) =>
      (m.reps != null && parseSeconds(m.reps) != null && (m.sets ?? 1) === 1) ||
      (m.reps == null && m.sets === 1 && m.restSeconds != null && m.restSeconds <= 30),
  );
  return moves.length >= 4 && bursts.length >= moves.length / 2;
}

/** The breather between two rounds of a circuit (our pick). */
const ROUND_REST = 120;

/** A circuit written out round by round, so the player can just walk the list. */
export function repeatRounds<T extends Pick<MovePlan, "restSeconds" | "ours">>(moves: T[], rounds: number): (T & { round: number })[] {
  return Array.from({ length: rounds }, (_, r) =>
    moves.map((m, i) => {
      const breather = i === moves.length - 1 && r < rounds - 1 && m.restSeconds < ROUND_REST;
      if (!breather) return { ...m, round: r + 1 };
      const ours: MovePlan["ours"] = m.ours.includes("rest") ? m.ours : [...m.ours, "rest"];
      return { ...m, round: r + 1, restSeconds: ROUND_REST, ours };
    }),
  ).flat();
}

/** Minutes of work + rest, at about 40 s for a set of reps. */
export function planMinutes(plans: MovePlan[]) {
  const s = plans.reduce(
    (sum, p) => sum + p.sets.reduce((n, set) => n + (set.seconds ?? 40) * set.sides + p.restSeconds, 0),
    0,
  );
  return Math.max(1, Math.round(s / 60));
}

const WORD = { sets: "sets", reps: "reps", rest: "rest" };

/** "Sets and rest: our pick, not stated in the video". Null when every number is the coach's. */
export function oursNote(ours: MovePlan["ours"]) {
  if (ours.length === 0) return null;
  const words = ours.map((o) => WORD[o]);
  const joined = words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0];
  return `${joined[0].toUpperCase()}${joined.slice(1)}: our pick, not stated in the video`;
}

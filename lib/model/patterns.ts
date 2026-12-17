import type { Bend, Gear, Limb, Pattern, Pose } from "./figure";

/**
 * The moves OFFSEASON can draw. Each one is a few keyframes of the figure in
 * lib/model/figure.ts; lib/model/match.ts picks one for an exercise name.
 * Ankle height with a flat foot is G; standing hips sit at SH.
 */

const G = 187;
const SH = 112;

const to = (x: number, y: number, bend: Bend): Limb => ({ to: [x, y], bend });
const ang = (a: number, b: number): Limb => ({ ang: [a, b] });
const rad = (d: number) => (d * Math.PI) / 180;
/** Where the shoulders are for hips at (x, y) and torso angle t. */
const sh = (x: number, y: number, t: number): [number, number] => [x + Math.sin(rad(t)) * 44, y + Math.cos(rad(t)) * 44];

/** Feet flat at x (near) and x - 4 (far), knees forward. */
const feet = (x: number, y = G) => ({ lN: to(x, y, "f"), lF: to(x - 4, y, "f") });
const hang: Pick<Pose, "aN" | "aF"> = { aN: ang(4, 2), aF: ang(-4, -2) };
const stand = (x = 112, extra: Partial<Pose> = {}): Pose => ({ hip: [x, SH], t: 180, ...hang, ...feet(x + 6), ...extra });

/** Both hands at the same point (a bar, a ball, a handle). */
const hands = (x: number, y: number, bend: Bend) => ({ aN: to(x, y, bend), aF: to(x - 3, y, bend) });

/** Bar on the upper back for hips at (x, y), torso t. */
function onBack(x: number, y: number, t: number) {
  const s = sh(x, y, t);
  return hands(s[0] - Math.sin(rad(t + 90)) * -7 - 2, s[1] - Math.cos(rad(t + 90)) * -7 + 3, "d");
}
/** Hands in front of the collarbones (front squat, goblet, clean catch). */
function rack(x: number, y: number, t: number, bend: Bend = "f") {
  const s = sh(x, y, t);
  return hands(s[0] + Math.sin(rad(t - 90)) * 13, s[1] + Math.cos(rad(t - 90)) * 13 + 4, bend);
}

function squat(arms: (x: number, y: number, t: number) => Pick<Pose, "aN" | "aF">): Pose[] {
  return [
    { hip: [114, SH], t: 180, ...arms(114, SH, 180), ...feet(122) },
    { hip: [92, 150], t: 142, ...arms(92, 150, 142), ...feet(122) },
  ];
}

// Lying on a flat bench, head to the left (bench top at y = 146).
const BENCH = { kind: "rect" as const, x: 44, y: 146, w: 120, h: 12 };
const lying = (extra: Partial<Pose>): Pose => ({
  hip: [128, 140],
  t: -90,
  h: 0,
  ...hang,
  lN: to(170, G, "u"),
  lF: to(166, G, "u"),
  ...extra,
});

// Face down, body straight from the toes (feet at x = 206).
function prone(theta: number, extra: Partial<Pose> = {}): Pose {
  const F: [number, number] = [206, 184];
  const c = Math.cos(rad(theta));
  const s = Math.sin(rad(theta));
  return {
    hip: [F[0] - 75 * c, F[1] - 75 * s],
    t: -(90 + theta),
    lN: to(F[0], F[1], "u"),
    lF: to(F[0] - 3, F[1], "u"),
    fN: 0,
    fF: 0,
    ...hang,
    ...extra,
  };
}
const shoulderProne = (theta: number): [number, number] => [206 - 119 * Math.cos(rad(theta)), 184 - 119 * Math.sin(rad(theta))];

const runA = (x: number, y: number): Pose => ({
  hip: [x, y],
  t: 168,
  aN: ang(-50, 30),
  aF: ang(60, 150),
  lN: ang(80, 0),
  lF: ang(-35, -70),
});
const runB = (x: number, y: number): Pose => ({
  hip: [x, y],
  t: 168,
  aN: ang(60, 150),
  aF: ang(-50, 30),
  lN: ang(-35, -70),
  lF: ang(80, 0),
});

export const PATTERNS = {
  // ── Legs ────────────────────────────────────────────────────────────
  "squat": { gear: "none", frames: squat((x, y, t) => (t > 170 ? hang : { aN: ang(90, 90), aF: ang(86, 86) })) },
  "back-squat": { gear: "barbell", frames: squat(onBack) },
  "front-squat": { gear: "barbell", frames: squat((x, y, t) => rack(x, y, t)) },
  "goblet-squat": { gear: "kettlebell", frames: squat((x, y, t) => rack(x, y, t, "d")) },
  "wall-sit": {
    gear: "none",
    dur: 6,
    props: [{ kind: "bar", x1: 80, y1: 40, x2: 80, y2: FLOOR(), w: 6 }],
    frames: [
      { hip: [94, 150], t: 180, ...hang, ...feet(132) },
      { hip: [94, 151], t: 180, ...hang, ...feet(132) },
    ],
  },
  "lunge": {
    gear: "dumbbell",
    frames: [
      { hip: [110, 116], t: 180, ...hang, lN: to(136, G, "f"), lF: to(84, 182, "d"), fF: 60 },
      { hip: [104, 148], t: 180, ...hang, lN: to(138, G, "f"), lF: to(80, 183, "d"), fF: 55 },
    ],
  },
  "split-squat": {
    gear: "dumbbell",
    props: [{ kind: "rect", x: 30, y: 148, w: 44, h: 42 }],
    frames: [
      { hip: [100, 113], t: 182, ...hang, lN: to(130, G, "f"), lF: to(62, 140, "d"), fF: -10 },
      { hip: [96, 140], t: 175, ...hang, lN: to(132, G, "f"), lF: to(62, 141, "d"), fF: -10 },
    ],
  },
  "lateral-lunge": {
    view: "front",
    gear: "none",
    frames: [
      { hip: [120, 116], t: 180, aN: ang(10, 10), aF: ang(-10, -10), lN: to(162, G, "f"), lF: to(78, G, "f") },
      { hip: [146, 148], t: 172, aN: ang(10, 10), aF: ang(-10, -10), lN: to(164, G, "f"), lF: to(78, G, "f") },
    ],
  },
  "step-up": {
    gear: "dumbbell",
    props: [{ kind: "rect", x: 128, y: 150, w: 70, h: 40 }],
    frames: [
      { hip: [118, 118], t: 178, ...hang, lN: to(152, 147, "f"), lF: to(104, G, "f") },
      { hip: [148, 76], t: 180, ...hang, lN: to(152, 147, "f"), lF: ang(70, -10) },
    ],
  },
  "pistol": {
    gear: "none",
    frames: [
      { hip: [116, SH], t: 180, ...hang, lN: ang(40, 40), lF: to(122, G, "f") },
      { hip: [96, 152], t: 140, aN: ang(95, 95), aF: ang(90, 90), lN: ang(88, 90), lF: to(122, G, "f") },
    ],
  },
  "deadlift": {
    gear: "barbell",
    frames: [
      { hip: [96, 132], t: 128, ...hands(132, 172, "b"), ...feet(126) },
      { hip: [114, SH], t: 180, ...hands(118, 162, "b"), ...feet(126) },
    ],
  },
  "rdl": {
    gear: "barbell",
    frames: [
      { hip: [114, SH], t: 180, ...hands(118, 162, "b"), ...feet(126) },
      { hip: [96, 116], t: 104, ...hands(142, 170, "b"), ...feet(126) },
    ],
  },
  "single-leg-rdl": {
    gear: "dumbbell",
    frames: [
      { hip: [114, SH], t: 180, ...hang, lN: to(122, G, "f"), lF: ang(-6, -6) },
      { hip: [108, 116], t: 96, aN: ang(2, 2), aF: ang(-2, -2), lN: to(122, G, "f"), lF: ang(-84, -84) },
    ],
  },
  "hip-thrust": {
    gear: "barbell",
    props: [{ kind: "rect", x: 30, y: 126, w: 46, h: 64 }],
    frames: [
      { hip: [108, 162], t: -137, aN: to(108, 152, "u"), aF: to(105, 152, "u"), lN: to(154, G, "u"), lF: to(150, G, "u") },
      { hip: [122, 130], t: -92, aN: to(122, 120, "u"), aF: to(119, 120, "u"), lN: to(154, G, "u"), lF: to(150, G, "u") },
    ],
  },
  "glute-bridge": {
    gear: "none",
    frames: [
      { hip: [120, 180], t: -90, aN: ang(-80, -90), aF: ang(-80, -90), lN: to(158, G, "u"), lF: to(154, G, "u") },
      { hip: [126, 150], t: -60, aN: ang(-60, -60), aF: ang(-60, -60), lN: to(158, G, "u"), lF: to(154, G, "u") },
    ],
  },
  "calf-raise": {
    gear: "dumbbell",
    frames: [
      { hip: [114, SH], t: 180, ...hang, ...feet(120) },
      { hip: [114, SH - 9], t: 180, ...hang, ...feet(120, G - 9), fN: 132, fF: 132 },
    ],
  },
  "leg-curl": {
    gear: "none",
    props: [BENCH],
    frames: [
      { hip: [110, 140], t: -90, h: -20, aN: ang(-20, -70), aF: ang(-20, -70), lN: ang(90, 90), lF: ang(90, 90), fN: 0, fF: 0 },
      { hip: [110, 140], t: -90, h: -20, aN: ang(-20, -70), aF: ang(-20, -70), lN: ang(90, 205), lF: ang(90, 205), fN: 0, fF: 0 },
    ],
  },
  "leg-extension": {
    gear: "none",
    props: [{ kind: "rect", x: 70, y: 140, w: 74, h: 50 }, { kind: "bar", x1: 70, y1: 140, x2: 70, y2: 66, w: 8 }],
    frames: [
      { hip: [86, 134], t: 175, aN: ang(30, 70), aF: ang(30, 70), lN: ang(90, 2), lF: ang(90, 2) },
      { hip: [86, 134], t: 175, aN: ang(30, 70), aF: ang(30, 70), lN: ang(90, 88), lF: ang(90, 88), fN: 170, fF: 170 },
    ],
  },
  "leg-press": {
    gear: "none",
    props: [{ kind: "bar", x1: 90, y1: 170, x2: 56, y2: 128, w: 8 }, { kind: "bar", x1: 84, y1: 172, x2: 116, y2: 172, w: 8 }],
    frames: [
      { hip: [96, 160], t: -140, aN: ang(10, 10), aF: ang(10, 10), lN: to(126, 100, "u"), lF: to(124, 100, "u"), fN: 150, fF: 150 },
      { hip: [96, 160], t: -140, aN: ang(10, 10), aF: ang(10, 10), lN: to(162, 92, "u"), lF: to(160, 92, "u"), fN: 150, fF: 150 },
    ],
  },
  "nordic": {
    gear: "none",
    frames: [
      { hip: [118, 147], t: 180, aN: ang(30, 160), aF: ang(30, 160), lN: to(82, 183, "d"), lF: to(80, 183, "d"), fN: -60, fF: -60 },
      { hip: [150, 160], t: 118, aN: ang(120, 110), aF: ang(115, 105), lN: to(82, 183, "d"), lF: to(80, 183, "d"), fN: -60, fF: -60 },
    ],
  },

  // ── Push ────────────────────────────────────────────────────────────
  "bench-press": {
    gear: "barbell",
    props: [BENCH],
    frames: [lying(hands(86, 86, "d")), lying(hands(90, 118, "d"))],
  },
  "incline-press": {
    gear: "dumbbell",
    props: [{ kind: "bar", x1: 112, y1: 150, x2: 60, y2: 96, w: 9 }, { kind: "rect", x: 96, y: 150, w: 40, h: 40 }],
    frames: [
      { hip: [118, 140], t: -137, ...hands(98, 56, "d"), lN: to(162, G, "u"), lF: to(158, G, "u") },
      { hip: [118, 140], t: -137, ...hands(96, 94, "d"), lN: to(162, G, "u"), lF: to(158, G, "u") },
    ],
  },
  "fly": {
    gear: "dumbbell",
    props: [BENCH],
    frames: [lying({ aN: ang(176, 176), aF: ang(172, 172) }), lying({ aN: ang(-150, -140), aF: ang(-152, -142) })],
  },
  "skullcrusher": {
    gear: "barbell",
    props: [BENCH],
    frames: [lying(hands(84, 86, "u")), lying(hands(64, 120, "u"))],
  },
  "pullover": {
    gear: "dumbbell",
    props: [BENCH],
    frames: [lying(hands(84, 86, "u")), lying(hands(30, 120, "u"))],
  },
  "overhead-press": {
    gear: "barbell",
    frames: [
      { hip: [114, SH], t: 180, ...rack(114, SH, 180, "d"), ...feet(120) },
      { hip: [114, SH], t: 180, ...hands(116, 18, "f"), ...feet(120) },
    ],
  },
  "push-press": {
    gear: "barbell",
    frames: [
      { hip: [114, SH], t: 180, ...rack(114, SH, 180, "d"), ...feet(120) },
      { hip: [108, 124], t: 176, ...rack(108, 124, 176, "d"), ...feet(120) },
      { hip: [114, SH], t: 180, ...hands(116, 18, "f"), ...feet(120) },
    ],
  },
  "seated-press": {
    gear: "dumbbell",
    props: [{ kind: "rect", x: 84, y: 150, w: 50, h: 40 }, { kind: "bar", x1: 92, y1: 150, x2: 92, y2: 70, w: 8 }],
    frames: [
      { hip: [104, 146], t: 180, ...rack(104, 146, 180, "d"), lN: to(150, G, "u"), lF: to(146, G, "u") },
      { hip: [104, 146], t: 180, ...hands(108, 52, "f"), lN: to(150, G, "u"), lF: to(146, G, "u") },
    ],
  },
  "press-forward": {
    gear: "none",
    frames: [
      { hip: [104, SH], t: 172, ...hands(130, 84, "d"), lN: to(130, G, "f"), lF: to(90, G, "f") },
      { hip: [106, SH], t: 168, ...hands(170, 70, "d"), lN: to(130, G, "f"), lF: to(90, G, "f") },
    ],
  },
  "push-up": {
    gear: "none",
    frames: [
      prone(26, hands(shoulderProne(26)[0] + 2, 186, "u")),
      prone(9, hands(shoulderProne(26)[0] + 2, 186, "u")),
    ],
  },
  "pike-push-up": {
    gear: "none",
    frames: [
      { hip: [130, 118], t: -45, ...hands(64, 186, "u"), lN: to(162, G, "u"), lF: to(158, G, "u") },
      { hip: [122, 130], t: -30, ...hands(64, 186, "u"), lN: to(162, G, "u"), lF: to(158, G, "u") },
    ],
  },
  "dip": {
    gear: "none",
    props: [{ kind: "bar", x1: 90, y1: 106, x2: 150, y2: 106, w: 6 }, { kind: "bar", x1: 140, y1: 106, x2: 140, y2: FLOOR(), w: 5 }],
    frames: [
      { hip: [114, 98], t: 178, ...hands(118, 104, "b"), lN: to(100, 160, "f"), lF: to(98, 160, "f") },
      { hip: [112, 130], t: 164, ...hands(124, 104, "b"), lN: to(96, 190, "f"), lF: to(94, 190, "f") },
    ],
  },

  // ── Pull ────────────────────────────────────────────────────────────
  "pull-up": {
    gear: "none",
    props: [{ kind: "bar", x1: 60, y1: 14, x2: 180, y2: 14, w: 5 }],
    frames: [
      { hip: [116, 116], t: 182, ...hands(120, 16, "f"), lN: to(100, 180, "f"), lF: to(98, 180, "f") },
      { hip: [114, 80], t: 176, ...hands(120, 16, "d"), lN: to(98, 144, "f"), lF: to(96, 144, "f") },
    ],
  },
  "lat-pulldown": {
    gear: "none",
    props: [{ kind: "rect", x: 86, y: 150, w: 48, h: 40 }, { kind: "cable", from: [120, 0], hand: "N" }],
    frames: [
      { hip: [108, 146], t: 174, ...hands(124, 48, "f"), lN: to(154, G, "u"), lF: to(150, G, "u") },
      { hip: [108, 146], t: 168, ...hands(126, 98, "d"), lN: to(154, G, "u"), lF: to(150, G, "u") },
    ],
  },
  "row": {
    gear: "barbell",
    frames: [
      { hip: [98, 120], t: 116, ...hands(138, 168, "b"), ...feet(124) },
      { hip: [98, 120], t: 116, ...hands(126, 134, "u"), ...feet(124) },
    ],
  },
  "cable-row": {
    gear: "none",
    props: [{ kind: "cable", from: [228, 168], hand: "N" }],
    frames: [
      { hip: [92, 176], t: 150, ...hands(166, 150, "d"), lN: to(160, 180, "u"), lF: to(156, 180, "u"), fN: 180, fF: 180 },
      { hip: [92, 176], t: 184, ...hands(118, 150, "b"), lN: to(160, 180, "u"), lF: to(156, 180, "u"), fN: 180, fF: 180 },
    ],
  },
  "inverted-row": {
    gear: "none",
    props: [{ kind: "bar", x1: 80, y1: 104, x2: 140, y2: 104, w: 5 }],
    frames: [
      { hip: [138.6, 168.4], t: -102, ...hands(104, 106, "u"), lN: to(212, 184, "u"), lF: to(209, 184, "u"), fN: 180, fF: 180 },
      { hip: [150.6, 141], t: -125, ...hands(106, 106, "d"), lN: to(212, 184, "u"), lF: to(209, 184, "u"), fN: 180, fF: 180 },
    ],
  },
  "face-pull": {
    view: "front",
    gear: "none",
    frames: [
      { hip: [120, SH], t: 180, aN: to(126, 82, "d"), aF: to(114, 82, "d"), lN: to(132, G, "f"), lF: to(108, G, "f") },
      { hip: [120, SH], t: 180, aN: to(138, 50, "f"), aF: to(102, 50, "b"), lN: to(132, G, "f"), lF: to(108, G, "f") },
    ],
  },
  "pull-apart": {
    view: "front",
    gear: "none",
    frames: [
      { hip: [120, SH], t: 180, aN: to(128, 72, "d"), aF: to(112, 72, "d"), lN: to(132, G, "f"), lF: to(108, G, "f") },
      { hip: [120, SH], t: 180, aN: to(184, 70, "d"), aF: to(56, 70, "d"), lN: to(132, G, "f"), lF: to(108, G, "f") },
    ],
  },
  "y-raise": {
    view: "front",
    gear: "none",
    frames: [
      { hip: [120, SH], t: 180, aN: ang(10, 10), aF: ang(-10, -10), lN: to(132, G, "f"), lF: to(108, G, "f") },
      { hip: [120, SH], t: 180, aN: ang(150, 150), aF: ang(-150, -150), lN: to(132, G, "f"), lF: to(108, G, "f") },
    ],
  },
  "shrug": {
    view: "front",
    gear: "dumbbell",
    frames: [
      { hip: [120, SH], t: 180, aN: ang(4, 2), aF: ang(-4, -2), lN: to(132, G, "f"), lF: to(108, G, "f") },
      { hip: [120, SH], t: 180, s: 8, aN: ang(4, 2), aF: ang(-4, -2), lN: to(132, G, "f"), lF: to(108, G, "f") },
    ],
  },

  // ── Arms & shoulders ────────────────────────────────────────────────
  "curl": {
    gear: "dumbbell",
    frames: [stand(112, hands(115, 163, "d")), stand(112, hands(132, 78, "d"))],
  },
  "triceps-pushdown": {
    gear: "none",
    props: [{ kind: "cable", from: [140, 0], hand: "N" }],
    frames: [stand(112, hands(134, 96, "d")), stand(112, hands(122, 160, "b"))],
  },
  "overhead-extension": {
    gear: "dumbbell",
    frames: [stand(112, hands(98, 52, "u")), stand(112, hands(116, 18, "u"))],
  },
  "kickback": {
    gear: "dumbbell",
    frames: [
      { hip: [104, 118], t: 112, aN: ang(-68, 4), aF: ang(-72, 0), ...feet(124) },
      { hip: [104, 118], t: 112, aN: ang(-68, -68), aF: ang(-72, -72), ...feet(124) },
    ],
  },
  "lateral-raise": {
    view: "front",
    gear: "dumbbell",
    frames: [
      { hip: [120, SH], t: 180, aN: ang(12, 8), aF: ang(-12, -8), lN: to(132, G, "f"), lF: to(108, G, "f") },
      { hip: [120, SH], t: 180, aN: ang(88, 92), aF: ang(-88, -92), lN: to(132, G, "f"), lF: to(108, G, "f") },
    ],
  },
  "front-raise": {
    gear: "dumbbell",
    frames: [stand(112, { aN: ang(10, 10), aF: ang(6, 6) }), stand(112, { aN: ang(98, 98), aF: ang(94, 94) })],
  },
  "rear-delt-fly": {
    view: "front",
    gear: "dumbbell",
    frames: [
      { hip: [120, 120], t: 180, h: 0, aN: ang(6, 4), aF: ang(-6, -4), lN: to(134, G, "f"), lF: to(106, G, "f") },
      { hip: [120, 120], t: 180, aN: ang(80, 84), aF: ang(-80, -84), lN: to(134, G, "f"), lF: to(106, G, "f") },
    ],
  },

  // ── Power ───────────────────────────────────────────────────────────
  "clean": {
    gear: "barbell",
    dur: 2.6,
    frames: [
      { hip: [96, 132], t: 128, ...hands(132, 172, "b"), ...feet(126) },
      { hip: [114, 108], t: 184, h: -10, ...hands(124, 142, "b"), ...feet(130, G - 8), fN: 130, fF: 130 },
      { hip: [104, 128], t: 172, ...rack(104, 128, 172), ...feet(126) },
    ],
  },
  "snatch": {
    gear: "barbell",
    dur: 2.8,
    frames: [
      { hip: [96, 132], t: 128, ...hands(132, 172, "b"), ...feet(126) },
      { hip: [114, 108], t: 184, h: -10, ...hands(124, 142, "b"), ...feet(130, G - 8), fN: 130, fF: 130 },
      { hip: [104, 132], t: 168, ...hands(112, 28, "f"), ...feet(126) },
    ],
  },
  "thruster": {
    gear: "barbell",
    frames: [
      { hip: [92, 150], t: 142, ...rack(92, 150, 142, "d"), ...feet(122) },
      { hip: [114, SH], t: 180, ...rack(114, SH, 180, "d"), ...feet(122) },
      { hip: [114, SH], t: 180, ...hands(116, 18, "f"), ...feet(122) },
    ],
  },
  "kb-swing": {
    gear: "kettlebell",
    frames: [
      { hip: [96, 120], t: 118, ...hands(118, 160, "b"), ...feet(126) },
      { hip: [114, SH], t: 182, ...hands(166, 70, "d"), ...feet(126) },
    ],
  },
  "slam": {
    gear: "ball",
    frames: [
      { hip: [114, SH], t: 184, ...hands(112, 14, "f"), ...feet(122, G - 4), fN: 120, fF: 120 },
      { hip: [96, 128], t: 122, ...hands(146, 172, "b"), ...feet(122) },
    ],
  },
  "throw": {
    gear: "ball",
    frames: [
      { hip: [104, 120], t: 170, ...hands(128, 82, "d"), lN: to(132, G, "f"), lF: to(86, G, "f") },
      { hip: [112, 116], t: 162, ...hands(178, 52, "d"), lN: to(132, G, "f"), lF: to(86, 180, "f"), fF: 140 },
    ],
  },
  "jump": {
    gear: "none",
    dur: 1.8,
    frames: [
      { hip: [96, 146], t: 140, aN: ang(-40, -30), aF: ang(-44, -34), ...feet(122) },
      { hip: [116, 84], t: 182, aN: ang(170, 175), aF: ang(166, 172), ...feet(122, G - 28), fN: 150, fF: 150 },
    ],
  },
  "box-jump": {
    gear: "none",
    dur: 2,
    props: [{ kind: "rect", x: 140, y: 138, w: 70, h: 52 }],
    frames: [
      { hip: [62, 146], t: 140, aN: ang(-40, -30), aF: ang(-44, -34), ...feet(88) },
      { hip: [118, 70], t: 176, aN: ang(160, 170), aF: ang(156, 166), lN: ang(110, 0), lF: ang(106, -4), fN: 150, fF: 150 },
      { hip: [150, 98], t: 150, aN: ang(90, 90), aF: ang(86, 86), ...feet(176, 135) },
    ],
  },
  "hop": {
    gear: "none",
    dur: 0.9,
    frames: [
      { hip: [114, 114], t: 178, aN: ang(-20, -10), aF: ang(20, 30), ...feet(120) },
      { hip: [114, 100], t: 180, aN: ang(30, 50), aF: ang(-10, 10), ...feet(120, G - 12), fN: 140, fF: 140 },
    ],
  },
  "sprint": {
    gear: "none",
    dur: 0.9,
    frames: [runA(116, 110), runB(116, 104)],
  },
  "carry": {
    gear: "kettlebell",
    dur: 1.4,
    frames: [
      { hip: [116, SH + 2], t: 180, ...hang, lN: to(138, G, "f"), lF: to(98, G - 2, "f"), fF: 120 },
      { hip: [118, SH + 2], t: 180, ...hang, lN: to(98, G - 2, "f"), lF: to(138, G, "f"), fN: 120 },
    ],
  },
  "sled-push": {
    gear: "none",
    dur: 1.4,
    props: [{ kind: "rect", x: 176, y: 124, w: 40, h: 66 }],
    frames: [
      { hip: [104, 120], t: 128, ...hands(176, 120, "d"), lN: to(140, G, "f"), lF: to(76, 182, "d"), fF: 60 },
      { hip: [108, 120], t: 128, ...hands(176, 120, "d"), lN: to(80, 182, "d"), lF: to(140, G, "f"), fN: 60 },
    ],
  },
  "battle-ropes": {
    gear: "none",
    dur: 0.8,
    props: [{ kind: "cable", from: [230, 186], hand: "N" }],
    frames: [
      { hip: [100, 140], t: 160, aN: to(150, 84, "d"), aF: to(146, 124, "d"), ...feet(124) },
      { hip: [100, 140], t: 160, aN: to(150, 124, "d"), aF: to(146, 84, "d"), ...feet(124) },
    ],
  },
  "punch": {
    gear: "none",
    dur: 1.1,
    frames: [
      { hip: [110, 116], t: 176, aN: to(136, 70, "d"), aF: to(128, 64, "d"), lN: to(136, G, "f"), lF: to(88, G - 4, "f"), fF: 120 },
      { hip: [114, 116], t: 172, aN: to(190, 66, "d"), aF: to(130, 64, "d"), lN: to(136, G, "f"), lF: to(88, G - 4, "f"), fF: 120 },
    ],
  },

  // ── Core ────────────────────────────────────────────────────────────
  "plank": {
    gear: "none",
    dur: 5,
    frames: [
      prone(13.5, { aN: ang(0, -90), aF: ang(0, -90) }),
      prone(14.5, { aN: ang(0, -90), aF: ang(0, -90) }),
    ],
  },
  "mountain-climber": {
    gear: "none",
    dur: 0.9,
    frames: [
      prone(26, { ...hands(shoulderProne(26)[0] + 2, 186, "u"), lN: to(124, 182, "b") }),
      prone(26, { ...hands(shoulderProne(26)[0] + 2, 186, "u"), lF: to(124, 182, "b") }),
    ],
  },
  "crunch": {
    gear: "none",
    frames: [
      { hip: [120, 180], t: -90, aN: to(132, 168, "u"), aF: to(130, 168, "u"), lN: to(158, G, "u"), lF: to(154, G, "u") },
      { hip: [120, 180], t: -132, aN: to(146, 150, "u"), aF: to(144, 150, "u"), lN: to(158, G, "u"), lF: to(154, G, "u") },
    ],
  },
  "leg-raise": {
    gear: "none",
    frames: [
      { hip: [130, 180], t: -90, aN: ang(-90, -90), aF: ang(-88, -88), lN: ang(92, 92), lF: ang(92, 92), fN: 150, fF: 150 },
      { hip: [130, 180], t: -90, aN: ang(-90, -90), aF: ang(-88, -88), lN: ang(170, 170), lF: ang(170, 170), fN: 230, fF: 230 },
    ],
  },
  "hanging-leg-raise": {
    gear: "none",
    props: [{ kind: "bar", x1: 60, y1: 8, x2: 180, y2: 8, w: 5 }],
    frames: [
      { hip: [116, 106], t: 182, ...hands(120, 10, "f"), lN: ang(2, 2), lF: ang(-2, -2), fN: 30, fF: 30 },
      { hip: [112, 106], t: 176, ...hands(120, 10, "f"), lN: ang(92, 92), lF: ang(88, 88), fN: 150, fF: 150 },
    ],
  },
  "hollow-hold": {
    gear: "none",
    dur: 5,
    frames: [
      { hip: [124, 182], t: -110, aN: ang(-110, -110), aF: ang(-108, -108), lN: ang(108, 108), lF: ang(106, 106), fN: 150, fF: 150 },
      { hip: [124, 182], t: -112, aN: ang(-112, -112), aF: ang(-110, -110), lN: ang(110, 110), lF: ang(108, 108), fN: 150, fF: 150 },
    ],
  },
  "russian-twist": {
    gear: "plate",
    frames: [
      { hip: [112, 176], t: -160, ...hands(108, 178, "d"), lN: to(150, 170, "u"), lF: to(146, 170, "u") },
      { hip: [112, 176], t: -160, ...hands(132, 146, "d"), lN: to(150, 170, "u"), lF: to(146, 170, "u") },
    ],
  },
  "burpee": {
    gear: "none",
    dur: 2.6,
    frames: [
      { hip: [114, SH], t: 180, ...hang, ...feet(120) },
      { hip: [108, 152], t: 120, ...hands(152, 186, "b"), ...feet(122) },
      prone(26, hands(shoulderProne(26)[0] + 2, 186, "u")),
    ],
  },
} satisfies Record<string, Pattern>;

function FLOOR() {
  return 190;
}

export type PatternId = keyof typeof PATTERNS;
export const PATTERN_IDS = Object.keys(PATTERNS) as PatternId[];

/** A pattern drawn with different kit ("Dumbbell Bench Press" → bench-press + dumbbell). */
export function withGear(id: PatternId, gear?: Gear): Pattern {
  const p: Pattern = PATTERNS[id];
  return gear ? { ...p, gear } : p;
}

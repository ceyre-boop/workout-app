/**
 * OFFSEASON's moving figure: a flat, drawn person that loops through a move.
 * Our own drawing (no outside images), so there is nothing to license.
 *
 * A pose places the hips, tilts the torso and puts each hand and foot either at
 * a point (two-bone IK, so planted feet stay planted while the body moves) or at
 * fixed angles. Angles are degrees: 0 = straight down, 90 = forward (screen right
 * in side view), 180 = up, -90 = back.
 *
 * Canvas: 240 x 200, floor at y = FLOOR.
 */

export const W = 240;
export const H = 200;
export const FLOOR = 190;

export const L = { torso: 44, neck: 6, head: 10, upper: 27, fore: 25, thigh: 39, shin: 37, foot: 12 };

type Pt = [number, number];
/** Where a middle joint (elbow/knee) should point: forward, back, up, down. */
export type Bend = "f" | "b" | "u" | "d";
export type Limb = { to: Pt; bend: Bend } | { ang: [number, number] };

export type Pose = {
  hip: Pt;
  /** Torso angle (hip to neck). 180 = upright. */
  t: number;
  /** Extra head tilt, relative to the torso. */
  h?: number;
  aN: Limb;
  aF: Limb;
  lN: Limb;
  lF: Limb;
  /** Foot angles; default 90 (flat, toes forward). */
  fN?: number;
  fF?: number;
  /** Shoulders raised this far up the torso (shrugs). */
  s?: number;
};

export type Gear = "barbell" | "dumbbell" | "kettlebell" | "ball" | "plate" | "none";

export type Prop =
  | { kind: "rect"; x: number; y: number; w: number; h: number }
  | { kind: "bar"; x1: number; y1: number; x2: number; y2: number; w?: number }
  /** A cable or band from a fixed point to a hand. */
  | { kind: "cable"; from: Pt; hand: "N" | "F" };

export type Pattern = {
  /** Side view (default) or front view (shoulders and hips spread). */
  view?: "side" | "front";
  /** Keyframes; the loop plays them forward then back. */
  frames: Pose[];
  props?: Prop[];
  gear?: Gear;
  /** Seconds for one full loop. */
  dur?: number;
};

const rad = (d: number) => (d * Math.PI) / 180;
const dir = (a: number, len: number): Pt => [Math.sin(rad(a)) * len, Math.cos(rad(a)) * len];
const add = (p: Pt, q: Pt): Pt => [p[0] + q[0], p[1] + q[1]];
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpPt = (p: Pt, q: Pt, k: number): Pt => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
/** Angles take the short way round. */
function lerpAng(a: number, b: number, k: number) {
  const d = ((((b - a) % 360) + 540) % 360) - 180;
  return a + d * k;
}

const BEND: Record<Bend, Pt> = { f: [1, 0], b: [-1, 0], u: [0, -1], d: [0, 1] };

/** Two-bone IK: the middle joint, on the side `bend` asks for. */
function solve(base: Pt, target: Pt, l1: number, l2: number, bend: Bend): [Pt, Pt] {
  const dx = target[0] - base[0];
  const dy = target[1] - base[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const toward = Math.atan2(dy, dx);
  const off = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const cands = [toward + off, toward - off].map((a): Pt => [base[0] + Math.cos(a) * l1, base[1] + Math.sin(a) * l1]);
  const hint = BEND[bend];
  const score = (p: Pt) => (p[0] - base[0]) * hint[0] + (p[1] - base[1]) * hint[1];
  const mid = score(cands[0]) >= score(cands[1]) ? cands[0] : cands[1];
  // The end sits on the base→target line at full reach when the target is too far.
  const ux = dx / (Math.hypot(dx, dy) || 1);
  const uy = dy / (Math.hypot(dx, dy) || 1);
  const reach = Math.hypot(dx, dy);
  const end: Pt = reach > l1 + l2 ? [base[0] + ux * (l1 + l2), base[1] + uy * (l1 + l2)] : target;
  return [mid, end];
}

function limb(base: Pt, spec: Limb, l1: number, l2: number): [Pt, Pt] {
  if ("to" in spec) return solve(base, spec.to, l1, l2, spec.bend);
  const mid = add(base, dir(spec.ang[0], l1));
  return [mid, add(mid, dir(spec.ang[1], l2))];
}

function lerpLimb(a: Limb, b: Limb, k: number): Limb {
  if ("to" in a && "to" in b) return { to: lerpPt(a.to, b.to, k), bend: k < 0.5 ? a.bend : b.bend };
  if ("ang" in a && "ang" in b) return { ang: [lerpAng(a.ang[0], b.ang[0], k), lerpAng(a.ang[1], b.ang[1], k)] };
  return k < 0.5 ? a : b;
}

export function lerpPose(a: Pose, b: Pose, k: number): Pose {
  return {
    hip: lerpPt(a.hip, b.hip, k),
    t: lerpAng(a.t, b.t, k),
    h: lerp(a.h ?? 0, b.h ?? 0, k),
    aN: lerpLimb(a.aN, b.aN, k),
    aF: lerpLimb(a.aF, b.aF, k),
    lN: lerpLimb(a.lN, b.lN, k),
    lF: lerpLimb(a.lF, b.lF, k),
    fN: lerpAng(a.fN ?? 90, b.fN ?? 90, k),
    fF: lerpAng(a.fF ?? 90, b.fF ?? 90, k),
    s: lerp(a.s ?? 0, b.s ?? 0, k),
  };
}

export type Joints = {
  hip: Pt; neck: Pt; head: Pt;
  shN: Pt; shF: Pt; elN: Pt; elF: Pt; haN: Pt; haF: Pt;
  hpN: Pt; hpF: Pt; knN: Pt; knF: Pt; anN: Pt; anF: Pt; toN: Pt; toF: Pt;
};

export function joints(p: Pose, view: "side" | "front" = "side"): Joints {
  const spread = view === "front";
  const sh = add(p.hip, dir(p.t, L.torso + (p.s ?? 0)));
  const neck = add(p.hip, dir(p.t, L.torso + L.neck));
  const head = add(neck, dir(p.t + (p.h ?? 0), L.head));
  // Front view: shoulders and hips sit apart, at right angles to the torso.
  const shN = spread ? add(sh, dir(p.t - 90, 13)) : sh;
  const shF = spread ? add(sh, dir(p.t + 90, 13)) : sh;
  const hpN = spread ? add(p.hip, dir(p.t - 90, 7)) : p.hip;
  const hpF = spread ? add(p.hip, dir(p.t + 90, 7)) : p.hip;
  const [elN, haN] = limb(shN, p.aN, L.upper, L.fore);
  const [elF, haF] = limb(shF, p.aF, L.upper, L.fore);
  const [knN, anN] = limb(hpN, p.lN, L.thigh, L.shin);
  const [knF, anF] = limb(hpF, p.lF, L.thigh, L.shin);
  const footLen = spread ? 5 : L.foot;
  const toN = add(anN, dir(spread ? 0 : (p.fN ?? 90), footLen));
  const toF = add(anF, dir(spread ? 0 : (p.fF ?? 90), footLen));
  return { hip: p.hip, neck, head, shN, shF, elN, elF, haN, haF, hpN, hpF, knN, knF, anN, anF, toN, toF };
}

/** Smooth 0→1→0 over one loop, easing at both ends of the move. */
export function phaseAt(seconds: number, dur: number) {
  const x = (seconds % dur) / dur;
  return (1 - Math.cos(x * 2 * Math.PI)) / 2;
}

/** The pose at k in 0..1 across all keyframes. */
export function poseAt(pattern: Pattern, k: number): Pose {
  const f = pattern.frames;
  if (f.length === 1) return f[0];
  const span = k * (f.length - 1);
  const i = Math.min(Math.floor(span), f.length - 2);
  return lerpPose(f[i], f[i + 1], span - i);
}

export type Shape =
  | { kind: "line"; a: Pt; b: Pt; w: number; tone: "near" | "far" | "gear" | "prop" }
  | { kind: "circle"; c: Pt; r: number; tone: "near" | "far" | "gear" | "gearFill" | "prop" }
  | { kind: "rect"; x: number; y: number; w: number; h: number; tone: "prop" };

/** Everything to draw for a pattern at k, back to front. */
export function draw(pattern: Pattern, k: number): Shape[] {
  const view = pattern.view ?? "side";
  const j = joints(poseAt(pattern, k), view);
  const gear = pattern.gear ?? "none";
  const out: Shape[] = [];
  const seg = (a: Pt, b: Pt, w: number, tone: "near" | "far") => out.push({ kind: "line", a, b, w, tone });

  out.push({ kind: "line", a: [12, FLOOR + 4], b: [W - 12, FLOOR + 4], w: 2, tone: "prop" });
  for (const p of pattern.props ?? []) {
    if (p.kind === "rect") out.push({ kind: "rect", x: p.x, y: p.y, w: p.w, h: p.h, tone: "prop" });
    if (p.kind === "bar") out.push({ kind: "line", a: [p.x1, p.y1], b: [p.x2, p.y2], w: p.w ?? 4, tone: "prop" });
    if (p.kind === "cable") out.push({ kind: "line", a: p.from, b: p.hand === "N" ? j.haN : j.haF, w: 1.5, tone: "gear" });
  }

  // Far side first, dimmer, so the near side reads on top.
  seg(j.hpF, j.knF, 10, "far");
  seg(j.knF, j.anF, 9, "far");
  seg(j.anF, j.toF, 6, "far");
  seg(j.shF, j.elF, 8, "far");
  seg(j.elF, j.haF, 7, "far");
  if (view === "side") gearAt(out, gear, j.haF, "far");

  seg(j.hip, j.neck, 13, "near");
  if (view === "front") {
    seg(j.shN, j.shF, 10, "near");
    seg(j.hpN, j.hpF, 11, "near");
  }
  out.push({ kind: "circle", c: j.head, r: 10, tone: "near" });
  seg(j.hpN, j.knN, 11, "near");
  seg(j.knN, j.anN, 10, "near");
  seg(j.anN, j.toN, 6, "near");
  seg(j.shN, j.elN, 9, "near");
  seg(j.elN, j.haN, 8, "near");

  if (gear === "barbell" && view === "front") {
    const y = (j.haN[1] + j.haF[1]) / 2;
    const x1 = Math.min(j.haN[0], j.haF[0]) - 22;
    const x2 = Math.max(j.haN[0], j.haF[0]) + 22;
    out.push({ kind: "line", a: [x1, y], b: [x2, y], w: 3, tone: "gear" });
    out.push({ kind: "line", a: [x1 + 4, y - 14], b: [x1 + 4, y + 14], w: 6, tone: "gear" });
    out.push({ kind: "line", a: [x2 - 4, y - 14], b: [x2 - 4, y + 14], w: 6, tone: "gear" });
  } else {
    gearAt(out, gear, j.haN, "near");
    if (view === "front" && gear !== "ball" && gear !== "plate") gearAt(out, gear, j.haF, "near");
  }
  return out;
}

function gearAt(out: Shape[], gear: Gear, hand: Pt, side: "near" | "far") {
  if (gear === "barbell" && side === "near") {
    out.push({ kind: "circle", c: hand, r: 17, tone: "gearFill" });
    out.push({ kind: "circle", c: hand, r: 4, tone: "near" });
  }
  if (gear === "dumbbell") {
    out.push({ kind: "circle", c: hand, r: 7, tone: side === "far" ? "far" : "gearFill" });
  }
  if (gear === "kettlebell" && side === "near") {
    out.push({ kind: "circle", c: [hand[0], hand[1] + 9], r: 9, tone: "gearFill" });
  }
  if ((gear === "ball" || gear === "plate") && side === "near") {
    out.push({ kind: "circle", c: hand, r: gear === "ball" ? 12 : 13, tone: "gearFill" });
  }
}

const TONES: Record<string, string> = {
  near: "var(--text)",
  far: "var(--text-muted)",
  gear: "var(--primary)",
  gearFill: "var(--primary)",
  prop: "var(--border)",
};

/** The figure as SVG markup (used by the component and the contact-sheet script). */
export function svgInner(shapes: Shape[]): string {
  return shapes
    .map((s) => {
      const c = TONES[s.tone];
      if (s.kind === "line")
        return `<line x1="${s.a[0].toFixed(1)}" y1="${s.a[1].toFixed(1)}" x2="${s.b[0].toFixed(1)}" y2="${s.b[1].toFixed(1)}" stroke="${c}" stroke-width="${s.w}" stroke-linecap="round"/>`;
      if (s.kind === "circle")
        return `<circle cx="${s.c[0].toFixed(1)}" cy="${s.c[1].toFixed(1)}" r="${s.r}" fill="${c}"${s.tone === "gearFill" ? ' fill-opacity="0.9"' : ""}/>`;
      return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="3" fill="var(--surface-2)" stroke="${c}" stroke-width="2"/>`;
    })
    .join("");
}

/** The box the whole move fits in (every frame, props included), padded, as an SVG viewBox. */
export function viewBoxFor(pattern: Pattern, pad = 10): string {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number, r = 0) => {
    x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r);
    x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r);
  };
  for (const k of [0, 0.25, 0.5, 0.75, 1]) {
    for (const s of draw(pattern, k)) {
      // The floor runs edge to edge; only its height counts.
      if (s.kind === "line" && s.a[1] === FLOOR + 4 && s.b[1] === FLOOR + 4) y1 = Math.max(y1, s.a[1] + 1);
      else if (s.kind === "line") { add(s.a[0], s.a[1], s.w / 2); add(s.b[0], s.b[1], s.w / 2); }
      else if (s.kind === "circle") add(s.c[0], s.c[1], s.r);
      else { add(s.x, s.y); add(s.x + s.w, s.y + s.h); }
    }
  }
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  x1 = Math.min(W, x1 + pad); y1 = Math.min(H, y1 + pad);
  return `${x0.toFixed(0)} ${y0.toFixed(0)} ${(x1 - x0).toFixed(0)} ${(y1 - y0).toFixed(0)}`;
}

import type { Move } from "@/lib/content";

/** "4 × 8-12" with "not stated" where the video didn't say. */
export function prescription(m: Pick<Move, "sets" | "reps">) {
  if (m.sets == null && m.reps == null) return "Sets & reps not stated";
  const sets = m.sets != null ? `${m.sets} sets` : "sets not stated";
  const reps = m.reps != null ? `${m.reps} reps` : "reps not stated";
  return `${sets} × ${reps}`;
}

export function restLabel(s: number | null) {
  if (s == null) return null;
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} rest` : `${s}s rest`;
}

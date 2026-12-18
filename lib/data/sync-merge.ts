import type { HistoryEntry } from "./offline-store";
import type { Goal } from "@/lib/progress";
import type { Maxes } from "@/lib/basics";

/**
 * How this phone and the account agree. Pure: no storage, no network.
 *
 * - Workouts never change once finished, so they only get added or deleted.
 *   A delete on any phone wins.
 * - Goals and maxes can change: the newest edit wins (by its timestamp).
 * - A delete made on this phone is remembered as a "tombstone" until the
 *   account has it, so signing in later doesn't bring the workout back.
 */

export type Tombstone = { id: string; at: string };

export type RemoteWorkout = {
  session_id: string;
  completed_at: string;
  entry: HistoryEntry;
  deleted: boolean;
  updated_at: string;
};
export type WorkoutPush = { session_id: string; completed_at: string; entry: HistoryEntry; deleted: boolean };

export type RemoteGoal = { id: string; goal: Goal; deleted: boolean; updated_at: string };
export type GoalPush = { id: string; goal: Goal; deleted: boolean; updated_at: string };

export function planWorkouts(local: HistoryEntry[], tombstones: Tombstone[], remote: RemoteWorkout[]) {
  const remoteById = new Map(remote.map((r) => [r.session_id, r]));
  const localIds = new Set(local.map((l) => l.sessionId));
  const tombIds = new Set(tombstones.map((t) => t.id));

  const saveLocal: HistoryEntry[] = [];
  const deleteLocal: string[] = [];
  const push: WorkoutPush[] = [];

  for (const r of remote) {
    if (r.deleted) {
      if (localIds.has(r.session_id)) deleteLocal.push(r.session_id);
    } else if (tombIds.has(r.session_id)) {
      push.push({ session_id: r.session_id, completed_at: r.completed_at, entry: r.entry, deleted: true });
    } else if (!localIds.has(r.session_id)) {
      saveLocal.push(r.entry);
    }
  }
  for (const l of local) {
    if (!remoteById.has(l.sessionId) && !tombIds.has(l.sessionId)) {
      push.push({ session_id: l.sessionId, completed_at: l.completedAt, entry: l, deleted: false });
    }
  }
  // Every tombstone is settled after this sync: either pushed, already deleted, or never uploaded.
  return { saveLocal, deleteLocal, push, clearTombstones: [...tombIds] };
}

const t = (s: string | undefined) => (s ? Date.parse(s) || 0 : 0);

export function planGoals(local: Goal[], tombstones: Tombstone[], remote: RemoteGoal[]) {
  const ids = new Set([...local.map((g) => g.id), ...tombstones.map((x) => x.id), ...remote.map((r) => r.id)]);
  const localById = new Map(local.map((g) => [g.id, g]));
  const tombById = new Map(tombstones.map((x) => [x.id, x]));
  const remoteById = new Map(remote.map((r) => [r.id, r]));

  let goals: Goal[] = [];
  const push: GoalPush[] = [];

  for (const id of ids) {
    const l = localById.get(id);
    const tomb = tombById.get(id);
    const r = remoteById.get(id);
    const localAt = Math.max(t(l?.updatedAt), t(tomb?.at));
    const remoteAt = t(r?.updated_at);

    if (r && remoteAt >= localAt) {
      // The account is as new or newer: take it.
      if (!r.deleted) goals.push(r.goal);
    } else if (tomb && (!l || t(tomb.at) >= t(l.updatedAt))) {
      // Deleted here, after any edit: tell the account (only if it has the goal).
      if (r && !r.deleted) push.push({ id, goal: r.goal, deleted: true, updated_at: tomb.at });
    } else if (l) {
      goals.push(l);
      push.push({ id, goal: l, deleted: false, updated_at: l.updatedAt });
    }
  }

  // One days-per-week goal only: if two phones each made one, the newest stays.
  const days = goals.filter((g) => g.kind === "days").sort((a, b) => t(b.updatedAt) - t(a.updatedAt));
  for (const extra of days.slice(1)) {
    goals = goals.filter((g) => g.id !== extra.id);
    const at = new Date(Math.max(Date.now(), t(extra.updatedAt) + 1)).toISOString();
    const i = push.findIndex((p) => p.id === extra.id);
    const del = { id: extra.id, goal: extra, deleted: true, updated_at: at };
    if (i >= 0) push[i] = del;
    else push.push(del);
  }

  goals.sort((a, b) => (a.kind === b.kind ? t(a.createdAt) - t(b.createdAt) : a.kind === "days" ? -1 : 1));
  return { goals, push, clearTombstones: [...tombById.keys()] };
}

export type StampedMaxes = Maxes & { updatedAt?: string };

/** "local": keep this phone's and upload it; "remote": take the account's; "same": nothing to do. */
export function planMaxes(local: StampedMaxes | null, remote: { maxes: StampedMaxes | null; updated_at: string } | null) {
  const localHas = !!local && (Object.keys(local.lifts ?? {}).length > 0 || local.pullups != null);
  if (!remote || !remote.maxes) return localHas ? "local" : "same";
  if (!localHas && !local?.updatedAt) return "remote";
  // Saved before accounts existed (no timestamp): the lifter holding this phone
  // just signed in with it, so keep theirs rather than overwrite it unseen.
  if (localHas && !local?.updatedAt) return "local";
  const la = t(local?.updatedAt);
  const ra = t(remote.updated_at);
  if (la > ra) return "local";
  if (ra > la) return "remote";
  return "same";
}

import { get, set, del, keys } from "idb-keyval";
import { addTombstone, announceChange } from "./tombstones";

/**
 * Everything the athlete logs lives on this phone, in IndexedDB.
 *
 * - `setlog:<sessionId>:<exerciseIndex>:<setIndex>`: one row per set of the
 *   workout in progress. The id is deterministic, so editing and re-saving a
 *   set overwrites its own row. A reload mid-workout reads these back.
 * - `history:<sessionId>`: one finished workout, written when he taps Finish.
 *   The set rows for that session are cleared after the history entry lands.
 *
 * Signed in, finished workouts also sync to the account (`lib/data/account.ts`).
 * `quiet` writes come from that sync and don't trigger another one.
 */

export type SetLog = {
  id: string;
  sessionId: string;
  exerciseKey: string;
  setIndex: number;
  weight?: number;
  reps?: number;
  /** Timed sets (planks, rounds) are scored in seconds. */
  seconds?: number;
  completedAt: string;
  skipped: boolean;
};

export type HistoryEntry = {
  sessionId: string;
  videoId: string;
  coachName: string;
  day: string;
  startedAt: string;
  completedAt: string;
  exercises: { name: string; sets: { weight?: number; reps?: number; seconds?: number }[] }[];
};

const SET_PREFIX = "setlog:";
const HISTORY_PREFIX = "history:";

async function allWithPrefix<T>(prefix: string): Promise<T[]> {
  const allKeys = await keys();
  const entries = await Promise.all(
    allKeys
      .filter((k): k is string => typeof k === "string" && k.startsWith(prefix))
      .map((k) => get<T>(k)),
  );
  return entries.filter((e): e is Awaited<T> & T => e != null);
}

export async function saveSetLogLocally(entry: SetLog): Promise<void> {
  await set(`${SET_PREFIX}${entry.id}`, entry);
}

export async function getLocalSetLogsForSession(sessionId: string): Promise<SetLog[]> {
  return (await allWithPrefix<SetLog>(SET_PREFIX)).filter((e) => e.sessionId === sessionId);
}

export async function clearLocalSetLogsForSession(sessionId: string): Promise<void> {
  const logs = await getLocalSetLogsForSession(sessionId);
  await Promise.all(logs.map((l) => del(`${SET_PREFIX}${l.id}`)));
}

export async function saveHistory(entry: HistoryEntry, opts: { quiet?: boolean } = {}): Promise<void> {
  await set(`${HISTORY_PREFIX}${entry.sessionId}`, entry);
  if (!opts.quiet) announceChange();
}

/** Newest first. */
export async function getHistory(): Promise<HistoryEntry[]> {
  const all = await allWithPrefix<HistoryEntry>(HISTORY_PREFIX);
  return all.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

export async function deleteHistory(sessionId: string, opts: { quiet?: boolean } = {}): Promise<void> {
  await del(`${HISTORY_PREFIX}${sessionId}`);
  if (!opts.quiet) {
    addTombstone("workouts", sessionId);
    announceChange();
  }
}

/** Sign-out: finished workouts are in the account, so this phone forgets them. */
export async function clearHistory(): Promise<void> {
  const ids = (await keys()).filter((k): k is string => typeof k === "string" && k.startsWith(HISTORY_PREFIX));
  await Promise.all(ids.map((k) => del(k)));
}

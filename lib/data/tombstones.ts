import type { Tombstone } from "./sync-merge";

/**
 * Deletes made on this phone, kept until the next sync tells the account.
 * Without these, signing in would bring a deleted workout or goal back.
 */

const KEY = "offseason:deleted";
type Kind = "workouts" | "goals";
type Store = Record<Kind, Tombstone[]>;

function read(): Store {
  if (typeof window === "undefined") return { workouts: [], goals: [] };
  try {
    const s = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Store>;
    return { workouts: Array.isArray(s.workouts) ? s.workouts : [], goals: Array.isArray(s.goals) ? s.goals : [] };
  } catch {
    return { workouts: [], goals: [] };
  }
}

export function loadTombstones(kind: Kind): Tombstone[] {
  return read()[kind];
}

export function addTombstone(kind: Kind, id: string) {
  const s = read();
  s[kind] = [...s[kind].filter((x) => x.id !== id), { id, at: new Date().toISOString() }];
  window.localStorage.setItem(KEY, JSON.stringify(s));
}

export function clearTombstones(kind: Kind, ids: string[]) {
  if (ids.length === 0) return;
  const drop = new Set(ids);
  const s = read();
  s[kind] = s[kind].filter((x) => !drop.has(x.id));
  window.localStorage.setItem(KEY, JSON.stringify(s));
}

export function clearAllTombstones() {
  window.localStorage.removeItem(KEY);
}

/** Something the account should hear about changed on this phone. */
export const CHANGED_EVENT = "offseason:changed";
/** The account sync wrote new data to this phone; pages should reload it. */
export const SYNCED_EVENT = "offseason:synced";

/** Where the Supabase sign-in lives in localStorage; checked without loading supabase-js. */
export const AUTH_STORAGE_KEY = "offseason-auth";

export function hasSignIn() {
  return typeof window !== "undefined" && window.localStorage.getItem(AUTH_STORAGE_KEY) != null;
}

export function announceChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGED_EVENT));
}

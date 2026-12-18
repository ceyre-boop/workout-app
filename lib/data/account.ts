import { loadStampedMaxes, replaceMaxes } from "@/lib/basics";
import { clearGoals, loadGoals, replaceGoals } from "./goals";
import { clearHistory, deleteHistory, getHistory, saveHistory } from "./offline-store";
import { supabase } from "./supabase";
import {
  planGoals,
  planMaxes,
  planWorkouts,
  type RemoteGoal,
  type RemoteWorkout,
  type StampedMaxes,
} from "./sync-merge";
import { clearAllTombstones, clearTombstones, hasSignIn, loadTombstones, SYNCED_EVENT } from "./tombstones";

/**
 * Accounts: sign in on any phone and the same workouts, goals and maxes show up.
 * The phone keeps working offline; this file brings it and the account level.
 * Loaded only when someone signs in or is signed in (see account-sync.tsx).
 */

export type SyncState = { email: string | null; syncing: boolean; lastSynced: number | null; error: string | null };

let state: SyncState = { email: null, syncing: false, lastSynced: null, error: null };
const listeners = new Set<(s: SyncState) => void>();

function setState(p: Partial<SyncState>) {
  state = { ...state, ...p };
  for (const l of listeners) l(state);
}

export function getSyncState() {
  return state;
}

export function onSyncState(fn: (s: SyncState) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

const PAGE = 1000;

async function fetchAll<T>(table: string, columns: string, key: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    // A stable order, or pages can skip or repeat rows.
    const { data, error } = await supabase.from(table).select(columns).order(key).range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data as T[]));
    if (!data || data.length < PAGE) return out;
  }
}

async function syncOnce(userId: string): Promise<boolean> {
  let changed = false;
  const now = new Date().toISOString();

  // Workouts
  const remoteW = await fetchAll<RemoteWorkout>("offseason_workouts", "session_id, completed_at, entry, deleted, updated_at", "session_id");
  const w = planWorkouts(await getHistory(), loadTombstones("workouts"), remoteW);
  if (w.push.length) {
    const { error } = await supabase
      .from("offseason_workouts")
      .upsert(w.push.map((p) => ({ ...p, user_id: userId, updated_at: now })), { onConflict: "user_id,session_id" });
    if (error) throw error;
  }
  for (const e of w.saveLocal) await saveHistory(e, { quiet: true });
  for (const id of w.deleteLocal) await deleteHistory(id, { quiet: true });
  clearTombstones("workouts", w.clearTombstones);
  changed ||= w.saveLocal.length > 0 || w.deleteLocal.length > 0;

  // Goals
  const remoteG = await fetchAll<RemoteGoal>("offseason_goals", "id, goal, deleted, updated_at", "id");
  const before = JSON.stringify(loadGoals());
  const g = planGoals(loadGoals(), loadTombstones("goals"), remoteG);
  // Write the merge to the phone before the upload, so an edit made while the
  // upload is in flight isn't overwritten. If the upload fails, the next sync
  // re-sends from what the phone has.
  replaceGoals(g.goals);
  clearTombstones("goals", g.clearTombstones);
  changed ||= JSON.stringify(g.goals) !== before;
  if (g.push.length) {
    const { error } = await supabase
      .from("offseason_goals")
      .upsert(g.push.map((p) => ({ ...p, user_id: userId })), { onConflict: "user_id,id" });
    if (error) throw error;
  }

  // Maxes
  const { data: rs, error: se } = await supabase.from("offseason_settings").select("maxes, updated_at").maybeSingle();
  if (se) throw se;
  const local = loadStampedMaxes();
  const m = planMaxes(local, rs as { maxes: StampedMaxes | null; updated_at: string } | null);
  if (m === "local" && local) {
    const stamped = { ...local, updatedAt: local.updatedAt ?? now };
    if (!local.updatedAt) replaceMaxes(stamped);
    const { error } = await supabase
      .from("offseason_settings")
      .upsert({ user_id: userId, maxes: stamped, updated_at: stamped.updatedAt }, { onConflict: "user_id" });
    if (error) throw error;
  } else if (m === "remote" && rs?.maxes) {
    replaceMaxes({ ...(rs.maxes as StampedMaxes), updatedAt: rs.updated_at as string });
    changed = true;
  }

  return changed;
}

/** Which account this phone's data belongs to, so one account's data never uploads into another. */
const OWNER_KEY = "offseason:account";
type Owner = { id: string; email: string | null };

function phoneOwner(): Owner | null {
  try {
    return JSON.parse(window.localStorage.getItem(OWNER_KEY) ?? "null") as Owner | null;
  } catch {
    return null;
  }
}

let running: Promise<boolean> | null = null;
let again = false;

/** Bring this phone and the account level. True if it worked (or no one is signed in). */
export async function syncNow(): Promise<boolean> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      const { data, error } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (error || (!user && hasSignIn())) {
        // The sign-in is there but can't be used right now (e.g. offline with an
        // expired token). Not the same as signed out: nothing synced.
        setState({ syncing: false, error: "Couldn't reach your account. It tries again when you're back online." });
        return false;
      }
      if (!user) {
        setState({ email: null });
        return true;
      }
      const owner = phoneOwner();
      if (owner && owner.id !== user.id) {
        setState({
          email: user.email ?? null,
          syncing: false,
          error: `This phone still has ${owner.email ?? "another account"}'s workouts. Sign in as them and sign out first, so they're saved.`,
        });
        return false;
      }
      if (!owner) window.localStorage.setItem(OWNER_KEY, JSON.stringify({ id: user.id, email: user.email ?? null }));
      setState({ email: user.email ?? null, syncing: true });
      do {
        again = false;
        const changed = await syncOnce(user.id);
        if (changed) window.dispatchEvent(new Event(SYNCED_EVENT));
      } while (again);
      setState({ syncing: false, lastSynced: Date.now(), error: null });
      return true;
    } catch (e) {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      setState({ syncing: false, error: offline ? "Offline. It syncs when you're back online." : "Couldn't sync. It tries again on the next change." });
      console.error("sync failed", e);
      return false;
    } finally {
      running = null;
    }
  })();
  return running;
}

function friendly(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Wrong email or password.";
  if (m.includes("already registered")) return "That email already has an account. Sign in instead.";
  if (m.includes("password")) return message;
  if (m.includes("rate limit")) return "Too many tries. Wait a minute and try again.";
  if (m.includes("fetch")) return "Can't reach the server. Check your connection.";
  return message;
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return friendly(error.message);
  await syncNow();
  return null;
}

export async function signUp(email: string, password: string): Promise<string | null> {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return friendly(error.message);
  if (!data.session) return "Check your email to confirm the account, then sign in.";
  await syncNow();
  return null;
}

/**
 * Sign out only after everything on this phone is in the account. Then this
 * phone forgets it, so the next person to sign in here starts clean.
 */
export async function signOut(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  const owner = phoneOwner();
  if (!data.session) {
    return "Can't save to your account right now, so this phone keeps your workouts. Try again when online.";
  }
  if (owner && owner.id !== data.session.user.id) {
    // The data here is another account's: leave it on the phone, just sign out.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return friendly(error.message);
    setState({ email: null, lastSynced: null, error: null });
    return null;
  }
  const ok = await syncNow();
  if (!ok) return "Couldn't save to your account first, so you're still signed in. Try again when online.";
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) return friendly(error.message);
  await clearHistory();
  clearGoals();
  replaceMaxes(null);
  clearAllTombstones();
  window.localStorage.removeItem(OWNER_KEY);
  setState({ email: null, lastSynced: null, error: null });
  window.dispatchEvent(new Event(SYNCED_EVENT));
  return null;
}

/** Sync when the sign-in changes (e.g. a token refresh in another tab is ignored). */
export function watchAuth() {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    setState({ email: session?.user.email ?? null });
    // Supabase warns against awaiting its own calls inside this callback.
    if (event === "SIGNED_IN") setTimeout(() => void syncNow(), 0);
  });
  return () => data.subscription.unsubscribe();
}

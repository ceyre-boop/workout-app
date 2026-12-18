"use client";

import { useEffect, useState } from "react";
import { Cloud, CloudOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { hasSignIn } from "@/lib/data/tombstones";
import type { SyncState } from "@/lib/data/account";

type Account = typeof import("@/lib/data/account");

function ago(ms: number, now: number) {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 10) return "just now";
  if (s < 60) return `${s} s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  return `${Math.round(m / 60)} h ago`;
}

/** Top of Progress: sign in so the same workouts show up on every phone. */
export function AccountCard() {
  const [acct, setAcct] = useState<Account | null>(null);
  const [state, setState] = useState<SyncState | null>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  async function load() {
    const a = acct ?? (await import("@/lib/data/account"));
    if (!acct) setAcct(a);
    return a;
  }

  useEffect(() => {
    if (!hasSignIn()) return;
    let off: (() => void) | undefined;
    void import("@/lib/data/account").then((a) => {
      setAcct(a);
      setState(a.getSyncState());
      off = a.onSyncState(setState);
      void a.syncNow();
    });
    return () => off?.();
  }, []);

  useEffect(() => {
    if (!acct) return;
    setState(acct.getSyncState());
    return acct.onSyncState(setState);
  }, [acct]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  async function run(fn: (a: Account) => Promise<string | null>) {
    setBusy(true);
    setMessage(null);
    try {
      const err = await fn(await load());
      setMessage(err);
      if (!err) setPassword("");
    } finally {
      setBusy(false);
    }
  }

  const signedIn = !!state?.email;
  const canSubmit = /.+@.+\..+/.test(email.trim()) && password.length >= 6 && !busy;

  if (signedIn) {
    return (
      <section className="flex items-center gap-3 rounded-app border border-border bg-surface p-4">
        {state.error ? <CloudOff size={20} className="shrink-0 text-text-muted" /> : <Cloud size={20} className="shrink-0 text-primary" />}
        <div className="min-w-0 flex-1">
          <p className="font-body truncate text-sm font-semibold" data-testid="account-email">{state.email}</p>
          <p className="font-body text-xs text-text-muted" data-testid="sync-status">
            {state.syncing
              ? "Syncing…"
              : state.error
                ? state.error
                : state.lastSynced
                  ? `Synced ${ago(state.lastSynced, now)}`
                  : "Signed in"}
          </p>
          {message && <p role="alert" className="font-body mt-1 text-xs text-danger">{message}</p>}
        </div>
        <Button variant="ghost" size="icon" aria-label="Sync now" disabled={state.syncing} onClick={() => void acct?.syncNow()}>
          <RefreshCw size={18} />
        </Button>
        <Button variant="secondary" size="sm" disabled={busy} onClick={() =>
            void run(async (a) => {
              const err = await a.signOut();
              if (!err) setOpen(false);
              return err;
            })
          }>
          Sign out
        </Button>
      </section>
    );
  }

  if (!open) {
    return (
      <section className="flex items-center gap-3 rounded-app border border-border bg-surface p-4">
        <CloudOff size={20} className="shrink-0 text-text-muted" />
        <p className="font-body flex-1 text-sm text-text-muted">Saved on this phone only.</p>
        <Button size="sm" onClick={() => setOpen(true)}>
          Sign in
        </Button>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-4 rounded-app border border-border bg-surface p-4">
      <p className="font-body text-sm text-text-muted">Sign in to see your workouts, goals and maxes on any phone.</p>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) void run((a) => a.signIn(email.trim(), password));
        }}
      >
        <Field label="Email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          hint="At least 6 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {message && <p role="alert" className="font-body text-xs text-danger">{message}</p>}
        <div className="flex gap-3">
          <Button type="submit" className="flex-1" disabled={!canSubmit}>
            Sign in
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            disabled={!canSubmit}
            onClick={() => void run((a) => a.signUp(email.trim(), password))}
          >
            Create account
          </Button>
        </div>
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setOpen(false)}>
          Not now
        </Button>
      </form>
    </section>
  );
}

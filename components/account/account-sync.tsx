"use client";

import { useEffect } from "react";
import { CHANGED_EVENT, hasSignIn } from "@/lib/data/tombstones";

/**
 * Keeps a signed-in phone and its account level: on open, after any change
 * (debounced), and when the phone comes back online. Signed out, it does
 * nothing and supabase-js is never downloaded.
 */
export function AccountSync() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stop: (() => void) | undefined;
    let alive = true;

    const sync = () => {
      if (!hasSignIn()) return;
      void import("@/lib/data/account").then((a) => {
        if (!alive) return;
        if (!stop) stop = a.watchAuth();
        void a.syncNow();
      });
    };
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(sync, 1500);
    };

    sync();
    window.addEventListener(CHANGED_EVENT, soon);
    window.addEventListener("online", sync);
    return () => {
      alive = false;
      clearTimeout(timer);
      stop?.();
      window.removeEventListener(CHANGED_EVENT, soon);
      window.removeEventListener("online", sync);
    };
  }, []);
  return null;
}

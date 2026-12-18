import { createClient } from "@supabase/supabase-js";
import { AUTH_STORAGE_KEY } from "./tombstones";

/**
 * The account backend (Supabase project "ceyre@northbound-dev.com's Project",
 * shared with the Skyler battle feed; OFFSEASON's tables start with offseason_).
 * The URL and publishable key are public by design: every row is locked to its
 * owner by row level security (supabase/migrations). Never put a secret or
 * service_role key here.
 *
 * Local testing: build with NEXT_PUBLIC_SUPABASE_URL and
 * NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY from `supabase status`.
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://kvnvopieewlozpzriggu.supabase.co";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_ulxY26MDDxbCdDFmaJRDOA_ghf31Tdq";

export const supabase = createClient(URL, KEY, {
  auth: { storageKey: AUTH_STORAGE_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

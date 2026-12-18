@AGENTS.md

# OFFSEASON — Project Notes

Colin's own workout app (2026-12-16 remake of an old client demo). For teen
lifters up to athletes training in the off-season: tap a coach, get their
days, press start, and a clock runs every set and rest. Each exercise has a
how-to, "think about" cues and a short quote, so the app works with no video
(Colin, 2026-12-16: "the whole app can't be a just watch this youtube video").
The video is an optional extra at the bottom of the day page, with the credit.

## Deployment

- **Render static site** `offseason` (free, workspace "My Workspace"), from
  GitHub `ceyre-boop/workout-app`, branch `main`. Config: `render.yaml`.
  Build `bun install --frozen-lockfile && bun run build`, publishes `out/`.
  Bun version from `.bun-version`. Auto-deploys on every push to main.
- It is a **static export** (`output: "export"` in `next.config.ts`): no
  server, no API routes, no secrets on Render (accounts talk to Supabase from
  the browser with the publishable key). Every dynamic route needs
  `generateStaticParams`.
- Rollback: Render dashboard → offseason → Deploys → roll back, or revert
  the commit and push.
- The old client demo is still on Vercel (workout-app-taboost.vercel.app,
  project `taboost/workout-app`); it is not used by this app.

## Content pipeline (runs on the Mac only)

- `content/sources.json`: the hand-picked coaches and videos. To add a coach
  or a day, add it there (YouTube id, title, channel author, day name).
- `bun scripts/ingest.ts` watches every video that has no raw reply yet with
  Gemini (YouTube URL passed as `file_data`), cleans all of them, then writes
  any missing how-tos to `content/howto.json`. `--only <coachId>` limits it;
  `--clean` re-cleans without calling Gemini; `--howto` only writes how-tos.
  Never run two full ingests at once.
- The free tier allows about 20 requests a day **per model**. `WATCH_MODELS`
  falls through to the next Flash model when one is used up; when all are,
  run it again the next day (it only does the missing ones).
- After the three quote models, `gemini-3-flash-preview` and `gemini-3.5-flash-lite`
  take over. They get exercises, sets and reps right but do not quote word for word,
  so their quotes are dropped (R9). Videos they watched can be re-watched later for quotes.
- Hand notes per video in `sources.json`: `"skip": "reason"` (not one session:
  a list, a talk, a comparison), `"first": N` (video holds sessions A and B; keep A),
  `"work": "3 minutes"` (round length the coach says once for every round). Read every
  new day's plan before shipping: lists and A/B videos look like 90+ min days.
- To re-watch a video, delete its
  `content/raw/<videoId>.json` and run again.
- Key: env `GEMINI_API_KEY` or Mac Keychain item `GEMINI_API_KEY`. Never print it.
- `content/raw/` (Gemini's raw replies) is gitignored. `content/routines/`
  (cleaned) and `content/ingest-report.md` (every keep/drop and why) are
  committed and are what the app builds from.
- Honesty rules: anything the coach didn't say stays null in the routine.
  `lib/plan.ts` fills the gap so the clock can run, and the UI labels it "our
  pick, not stated in the video". How-tos are OFFSEASON's words ("How to do
  it"), never shown as the coach's. We store summaries, cues and short quotes, never
  transcripts.

## Code map

- `lib/content.ts`: build-time loader for `content/routines` (server only).
- `app/(main)/page.tsx` home grid → `coach/[id]` → `day/[id]` (videoId).
- `app/player/[videoId]` + `components/player/*`: the workout player.
- `lib/plan.ts` (tests: `bun test`): turns what a coach said into timed sets and
  rests; circuits and their rounds. `components/player/set-clock.tsx` is the
  clock: ready 5 s → work → switch sides → rest → next set starts itself. Timed
  moves roll on to the next exercise, lifts wait for Start.
- `lib/basics.ts` + `components/train/*` + `app/(main)/train`, `app/player/train/[dayId]`:
  "Train", OFFSEASON's own days (not from a coach). Maxes (best set weight ×
  reps) live in localStorage; Epley e1RM × 0.9 = training max; every set's
  weight is a % of it, rounded to 5 lb / 2.5 kg. History id is `train-<day>`.
  Warm-up is the lifter's own (we only remind); the day ends with "go walk".
- `lib/data/offline-store.ts`: set logs + finished-workout history in
  IndexedDB. Weight is optional on every set.
- Accounts (optional, Colin 2026-12-17): Supabase email + password. The phone
  stays the source while offline; signed in, `lib/data/account.ts` syncs
  workouts, goals and maxes (rules in `lib/data/sync-merge.ts`, tests: workouts
  only add/delete and a delete wins, goals/maxes newest edit wins, deletes kept
  as tombstones in `lib/data/tombstones.ts` until synced). `components/account/*`:
  the card on Progress + `AccountSync` in the layout (syncs on open, after a
  change, when back online; supabase-js only loads for signed-in phones).
  Sign-out syncs first, then clears the phone. Backend: Supabase project
  kvnvopieewlozpzriggu (shared with the Skyler battle feed, so tables are
  `offseason_*`; owner-only RLS in `supabase/migrations`). Publishable key is in
  `lib/data/supabase.ts` (public by design; never a secret key there).
  Local stack: `colima start`, `supabase start < /dev/null` (ports 553xx), build
  with NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY from
  `supabase status`. Supabase agent skills live in `.claude/skills` (MIT).
- `/log` is the Progress page (`components/progress/*`, pure maths in
  `lib/progress.ts`, tests): account card, days this week, last 4 weeks, streak,
  per-exercise usual + best + trend, goals (`lib/data/goals.ts`, localStorage,
  uuid + timestamps), then the history list.
- `lib/model/*`: OFFSEASON's own drawn figure for each move (2D stick figure,
  forward kinematics + two-bone IK, `figure.ts`; 70 moves in `patterns.ts`).
  `match.ts` picks a move from an exercise name by keywords (tests list the
  names with no drawing; they show text only). `components/content/move-model.tsx`
  animates it only while on screen, still for reduced motion. Check poses by eye:
  `bun scripts/model-sheet.ts sheet.html [from] [upto]`, open or screenshot it.
  No exercise photos: free-exercise-db's images are not cleared for public use
  (its README says not to assume public domain), so we draw our own.
- Less reading (Colin, 2026-12-17): the player shows the drawing + one cue, the
  rest behind "More"; day pages are a list, how-to/cues/quote under "How to".
- Thumbnails are YouTube's `hqdefault.jpg` (4:3 with letterbox bars,
  cropped with `scale-[1.34]` in `components/content/thumb.tsx`).

## Conventions

- bun only, never npm/npx.
- Next.js 15, Tailwind v4 CSS-first (`app/globals.css`, `@theme inline`).
  Dark only. No hardcoded hex in components; every color is a token.
- Dynamic route `params` are `Promise`-typed and must be awaited.
- Known limit: two tabs on the same workout race on the session pointer
  (`lib/data/session-pointer.ts`); fine for one person.

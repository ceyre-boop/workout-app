@AGENTS.md

# OFFSEASON — Project Notes

Colin's own workout app (2026-12-16 remake of an old client demo). For teen
lifters up to athletes training in the off-season: tap a coach, get their
days, each exercise with sets/reps, "think about" cues and the coach's own
words linked to the moment in their YouTube video. Every routine is credited
to its creator.

## Deployment

- **Render static site** `offseason` (free, workspace "My Workspace"), from
  GitHub `ceyre-boop/workout-app`, branch `main`. Config: `render.yaml`.
  Build `bun install --frozen-lockfile && bun run build`, publishes `out/`.
  Bun version from `.bun-version`. Auto-deploys on every push to main.
- It is a **static export** (`output: "export"` in `next.config.ts`): no
  server, no API routes, no secrets on Render. Every dynamic route needs
  `generateStaticParams`.
- Rollback: Render dashboard → offseason → Deploys → roll back, or revert
  the commit and push.
- The old client demo is still on Vercel (workout-app-taboost.vercel.app,
  project `taboost/workout-app`); it is not used by this app.

## Content pipeline (runs on the Mac only)

- `content/sources.json`: the hand-picked coaches and videos. To add a coach
  or a day, add it there (YouTube id, title, channel author, day name).
- `bun scripts/ingest.ts` watches every video that has no raw reply yet with
  Gemini (`gemini-3.8-flash`, YouTube URL passed as `file_data`), then
  cleans all of them. `--only <coachId>` limits it; `--clean` re-cleans
  without calling Gemini. To re-watch a video, delete its
  `content/raw/<videoId>.json` and run again.
- Key: env `GEMINI_API_KEY` or Mac Keychain item `GEMINI_API_KEY`. Never print it.
- `content/raw/` (Gemini's raw replies) is gitignored. `content/routines/`
  (cleaned) and `content/ingest-report.md` (every keep/drop and why) are
  committed and are what the app builds from.
- Honesty rules: anything the coach didn't say stays null and the UI says
  "not stated"; the player's 3 default rows and 90 s rest are labelled
  "not from the video". We store summaries, cues and short quotes, never
  transcripts.

## Code map

- `lib/content.ts`: build-time loader for `content/routines` (server only).
- `app/(main)/page.tsx` home grid → `coach/[id]` → `day/[id]` (videoId).
- `app/player/[videoId]` + `components/player/*`: the workout player.
- `lib/basics.ts` + `components/train/*` + `app/(main)/train`, `app/player/train/[dayId]`:
  "Train", OFFSEASON's own days (not from a coach). Maxes (best set weight ×
  reps) live in localStorage; Epley e1RM × 0.9 = training max; every set's
  weight is a % of it, rounded to 5 lb / 2.5 kg. History id is `train-<day>`.
  Warm-up is the lifter's own (we only remind); the day ends with "go walk".
- `lib/data/offline-store.ts`: set logs + finished-workout history in
  IndexedDB (on the phone only, no account). `/log` shows history.
- Thumbnails are YouTube's `hqdefault.jpg` (4:3 with letterbox bars,
  cropped with `scale-[1.34]` in `components/content/thumb.tsx`).

## Conventions

- bun only, never npm/npx.
- Next.js 15, Tailwind v4 CSS-first (`app/globals.css`, `@theme inline`).
  Dark only. No hardcoded hex in components; every color is a token.
- Dynamic route `params` are `Promise`-typed and must be awaited.
- Known limit: two tabs on the same workout race on the session pointer
  (`lib/data/session-pointer.ts`); fine for one person.

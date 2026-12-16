/**
 * Watches each YouTube video in content/sources.json with Gemini and writes the
 * cleaned routine to content/routines/<coachId>/<videoId>.json.
 *
 *   bun scripts/ingest.ts            # watch missing videos, then clean all
 *   bun scripts/ingest.ts --clean    # only re-clean saved raw replies (no network)
 *   bun scripts/ingest.ts --only cbum
 *
 * The key comes from the GEMINI_API_KEY env var or the Mac Keychain item
 * GEMINI_API_KEY. It is only ever sent in the x-goog-api-key header.
 * Raw replies are kept in content/raw/ (gitignored); cleaning rules are below
 * and every keep/drop decision lands in content/ingest-report.md.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const SOURCES = join(ROOT, "content", "sources.json");
const RAW = join(ROOT, "content", "raw");
const OUT = join(ROOT, "content", "routines");
const REPORT = join(ROOT, "content", "ingest-report.md");
const MODEL = "gemini-3.8-flash";
const API = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const CONCURRENCY = 3;

type SourceVideo = { id: string; title: string; author: string; day: string };
type SourceCoach = {
  id: string;
  name: string;
  match: string[];
  videos: SourceVideo[];
};

const PROMPT = `You are watching a workout video. Write down the workout exactly as the video shows or says it.
Use only what is said or shown in the video. Never add anything from your own knowledge.
If sets, reps, rest or tempo are not said or shown for an exercise, use null. Do not guess numbers.

Answer with JSON only, in exactly this shape:
{
  "speaker": "name of the main person training or talking, only if said or shown in the video, else null",
  "isWorkout": true if the video goes through a workout exercise by exercise, else false,
  "summary": "1-2 sentences, in your own words: what this session trains and how",
  "warmup": ["short items, only if a warm-up is shown or described"],
  "exercises": [
    {
      "name": "common gym name of the exercise",
      "startTime": "MM:SS when this exercise starts in the video",
      "sets": integer or null,
      "reps": "reps as said, e.g. \\"8-12\\" or \\"to failure\\"" or null,
      "restSeconds": integer or null,
      "tempo": "tempo as said" or null,
      "cues": ["up to 4 short cues in plain words: what the speaker says to think about, feel or focus on during the rep"],
      "quote": {"time": "MM:SS", "text": "the speaker's words about this exercise, word for word, at most 25 words"} or null
    }
  ],
  "coachNotes": ["up to 5 short points of the speaker's general advice from this video, in plain words"]
}
List the exercises in the order they are done.`;

function key(): string {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  try {
    return execFileSync("security", ["find-generic-password", "-s", "GEMINI_API_KEY", "-w"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    throw new Error("GEMINI_API_KEY: not in env or Keychain");
  }
}

async function watch(videoId: string, apiKey: string): Promise<string> {
  const body = {
    contents: [
      {
        role: "user",
        parts: [
          {
            file_data: { file_uri: `https://www.youtube.com/watch?v=${videoId}` },
            video_metadata: { start_offset: "0s", end_offset: "3600s" },
          },
          { text: PROMPT },
        ],
      },
    ],
    generationConfig: { mediaResolution: "MEDIA_RESOLUTION_LOW", responseMimeType: "application/json" },
  };
  for (let attempt = 1; attempt <= 4; attempt++) {
    const r = await fetch(API, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(600_000),
    });
    const text = await r.text();
    if (r.status === 429 || r.status >= 500) {
      console.log(`  ${videoId}: HTTP ${r.status}, retry ${attempt} in ${30 * attempt}s`);
      await Bun.sleep(30_000 * attempt);
      continue;
    }
    return JSON.stringify({ status: r.status, savedAt: new Date().toISOString(), model: MODEL, body: text });
  }
  return JSON.stringify({ status: 429, savedAt: new Date().toISOString(), model: MODEL, body: "gave up after 4 tries" });
}

// ---------------------------------------------------------------- cleaning ---
// Rules (also printed in the report):
//  R1 reply must be HTTP 200 with parseable JSON, else the video is dropped.
//  R2 isWorkout must be true and at least 2 exercises named, else dropped.
//  R3 the channel was checked against YouTube oEmbed when the video was picked. The speaker
//     Gemini names is noted in the report; a named speaker who matches none of the coach's
//     names (sources.json "match") is flagged there for a look, not dropped.
//  R4 exercise names trimmed + title-cased; nameless exercises removed; a repeat of the
//     same exercise right after itself is merged.
//  R5 sets kept only as a whole number 1-10, rest only 10-600 s, reps/tempo only as short
//     text (<=24 chars); anything else becomes null ("not stated").
//  R6 cues: at most 4, each at most 160 chars. Notes: at most 5.
//  R7 quotes: time must look like M:SS / H:MM:SS; text cut to 25 words.
const TIME = /^(\d{1,2}:)?\d{1,2}:\d{2}$/;

function titleCase(s: string) {
  return s
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\w\S*/g, (w) => (w.length <= 2 && w === w.toUpperCase() ? w : w[0].toUpperCase() + w.slice(1)));
}
const str = (v: unknown, max: number) =>
  typeof v === "string" && v.trim() && v.trim().length <= max ? v.trim() : null;
const list = (v: unknown, n: number, max: number) =>
  Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim().slice(0, max)).slice(0, n)
    : [];
const time = (v: unknown) => (typeof v === "string" && TIME.test(v.trim()) ? v.trim() : null);

export type CleanExercise = {
  name: string;
  startTime: string | null;
  sets: number | null;
  reps: string | null;
  restSeconds: number | null;
  tempo: string | null;
  cues: string[];
  quote: { time: string; text: string } | null;
};

function clean(
  raw: string,
  coach: SourceCoach,
  video: SourceVideo,
): { ok: true; data: object; flag: string } | { ok: false; why: string } {
  const env = JSON.parse(raw) as { status: number; body: string; model: string; savedAt: string };
  if (env.status !== 200) return { ok: false, why: `R1 HTTP ${env.status}` };
  let parsed: Record<string, unknown>;
  try {
    const outer = JSON.parse(env.body);
    const text: string = outer.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    parsed = JSON.parse(text.replace(/^```(json)?\s*|\s*```$/g, ""));
  } catch {
    return { ok: false, why: "R1 reply was not JSON" };
  }
  const speaker = typeof parsed.speaker === "string" ? parsed.speaker.trim() : "";
  const flag =
    speaker && !coach.match.some((m) => speaker.toLowerCase().includes(m.toLowerCase()))
      ? `; check: speaker named "${speaker}"`
      : "";
  const exercises: CleanExercise[] = [];
  for (const e of (Array.isArray(parsed.exercises) ? parsed.exercises : []) as Record<string, unknown>[]) {
    const name = str(e.name, 60);
    if (!name) continue;
    const sets = Number.isInteger(e.sets) && (e.sets as number) >= 1 && (e.sets as number) <= 10 ? (e.sets as number) : null;
    const rest =
      Number.isInteger(e.restSeconds) && (e.restSeconds as number) >= 10 && (e.restSeconds as number) <= 600
        ? (e.restSeconds as number)
        : null;
    const q = e.quote as { time?: unknown; text?: unknown } | null;
    const qText = q && typeof q.text === "string" ? q.text.trim().split(/\s+/) : [];
    const quote =
      q && time(q.time) && qText.length && qText[0]
        ? { time: time(q.time)!, text: qText.length > 25 ? qText.slice(0, 25).join(" ") + "…" : qText.join(" ") }
        : null;
    const item: CleanExercise = {
      name: titleCase(name),
      startTime: time(e.startTime),
      sets,
      reps: str(e.reps, 24),
      restSeconds: rest,
      tempo: str(e.tempo, 24),
      cues: list(e.cues, 4, 160),
      quote,
    };
    const prev = exercises[exercises.length - 1];
    if (prev && prev.name === item.name) {
      prev.sets = prev.sets ?? item.sets;
      prev.reps = prev.reps ?? item.reps;
      prev.cues = [...prev.cues, ...item.cues].slice(0, 4);
      prev.quote = prev.quote ?? item.quote;
      continue;
    }
    exercises.push(item);
  }
  if (parsed.isWorkout !== true || exercises.length < 2)
    return { ok: false, why: `R2 not a walk-through workout (isWorkout=${parsed.isWorkout}, ${exercises.length} exercises)` };
  return {
    ok: true,
    flag,
    data: {
      videoId: video.id,
      coachId: coach.id,
      day: video.day,
      title: video.title,
      author: video.author,
      speaker: speaker || null,
      summary: str(parsed.summary, 400) ?? "",
      warmup: list(parsed.warmup, 6, 120),
      exercises,
      coachNotes: list(parsed.coachNotes, 5, 200),
      source: { model: env.model, watchedAt: env.savedAt },
    },
  };
}

// -------------------------------------------------------------------- main ---
const args = process.argv.slice(2);
const cleanOnly = args.includes("--clean");
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const coaches: SourceCoach[] = JSON.parse(readFileSync(SOURCES, "utf8")).coaches;
mkdirSync(RAW, { recursive: true });

if (!cleanOnly) {
  const apiKey = key();
  const todo = coaches
    .filter((c) => !only || c.id === only)
    .flatMap((c) => c.videos.map((v) => ({ c, v })))
    .filter(({ v }) => !existsSync(join(RAW, `${v.id}.json`)));
  console.log(`${todo.length} videos to watch`);
  let i = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (i < todo.length) {
        const { c, v } = todo[i++];
        const t0 = Date.now();
        const saved = await watch(v.id, apiKey);
        writeFileSync(join(RAW, `${v.id}.json`), saved);
        console.log(`  ${c.id} ${v.day} (${v.id}): HTTP ${JSON.parse(saved).status}, ${Math.round((Date.now() - t0) / 1000)}s`);
        if (JSON.parse(saved).status !== 200) rmSync(join(RAW, `${v.id}.json`)); // not final: try again next run
      }
    }),
  );
}

const lines = [
  "# Ingest report",
  "",
  `Run ${new Date().toISOString()}, model ${MODEL}. Rules R1-R7 are at the top of scripts/ingest.ts.`,
  "",
  "| Coach | Day | Video | Result |",
  "| --- | --- | --- | --- |",
];
rmSync(OUT, { recursive: true, force: true });
let kept = 0;
for (const c of coaches) {
  for (const v of c.videos) {
    const rawFile = join(RAW, `${v.id}.json`);
    let result: string;
    if (!existsSync(rawFile)) result = "not watched yet";
    else {
      const r = clean(readFileSync(rawFile, "utf8"), c, v);
      if (r.ok) {
        mkdirSync(join(OUT, c.id), { recursive: true });
        writeFileSync(join(OUT, c.id, `${v.id}.json`), JSON.stringify(r.data, null, 2) + "\n");
        const ex = (r.data as { exercises: CleanExercise[] }).exercises;
        const nulls = ex.filter((e) => e.sets === null || e.reps === null).length;
        result = `kept: ${ex.length} exercises, ${nulls} with sets or reps not stated${r.flag}`;
        kept++;
      } else result = `dropped: ${r.why}`;
    }
    lines.push(`| ${c.name} | ${v.day} | [${v.id}](https://www.youtube.com/watch?v=${v.id}) | ${result} |`);
  }
}
lines.push("", `${kept} videos kept.`);
writeFileSync(REPORT, lines.join("\n") + "\n");
console.log(`${kept} kept; report: content/ingest-report.md`);
for (const d of existsSync(OUT) ? readdirSync(OUT) : []) console.log(`  ${d}: ${readdirSync(join(OUT, d)).length}`);

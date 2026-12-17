import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isCircuitDay, LONG_DAY, planCoachMove, type Kind, type MovePlan } from "./plan";

/**
 * Build-time content: coaches from content/sources.json, each day's routine
 * from content/routines/<coachId>/<videoId>.json (written by scripts/ingest.ts
 * from what Gemini saw in the coach's own YouTube video). Server-only.
 */

export type Discipline =
  | "bodybuilding"
  | "powerlifting"
  | "calisthenics"
  | "boxing"
  | "mma"
  | "wrestling"
  | "football"
  | "basketball"
  | "soccer"
  | "baseball"
  | "hockey"
  | "track"
  | "jump";

export type Move = {
  name: string;
  startTime: string | null;
  sets: number | null;
  reps: string | null;
  restSeconds: number | null;
  tempo: string | null;
  cues: string[];
  quote: { time: string; text: string } | null;
};

export type Day = {
  videoId: string;
  coachId: string;
  day: string;
  title: string;
  author: string;
  speaker: string | null;
  summary: string;
  /** Times the whole list is repeated, when the coach says so. */
  rounds: number | null;
  warmup: string[];
  exercises: Move[];
  coachNotes: string[];
};

export type Coach = {
  id: string;
  name: string;
  discipline: Discipline;
  channelUrl: string;
  channelName: string;
  days: Day[];
};

const ROOT = process.cwd();

export const GROUPS: { title: string; blurb: string; disciplines: Discipline[] }[] = [
  { title: "Bodybuilding", blurb: "Split days from the greats", disciplines: ["bodybuilding"] },
  { title: "Powerlifting", blurb: "Squat, bench, pull", disciplines: ["powerlifting"] },
  { title: "Calisthenics", blurb: "Bodyweight, anywhere", disciplines: ["calisthenics"] },
  { title: "Fight Sports", blurb: "Strong for every round", disciplines: ["wrestling", "boxing", "mma"] },
  {
    title: "Off-Season Sports",
    blurb: "Strong for next season",
    disciplines: ["football", "basketball", "soccer", "baseball", "hockey", "track", "jump"],
  },
];

export const DISCIPLINE_LABEL: Record<Discipline, string> = {
  bodybuilding: "Bodybuilding",
  powerlifting: "Powerlifting",
  calisthenics: "Calisthenics",
  boxing: "Boxing",
  mma: "MMA",
  wrestling: "Wrestling",
  football: "Football",
  basketball: "Basketball",
  soccer: "Soccer",
  baseball: "Baseball",
  hockey: "Hockey",
  track: "Sprinting",
  jump: "Vertical Jump",
};

let cache: Coach[] | null = null;

export function getCoaches(): Coach[] {
  if (cache) return cache;
  const sources = JSON.parse(readFileSync(join(ROOT, "content", "sources.json"), "utf8")) as {
    coaches: (Omit<Coach, "days"> & { videos: { id: string }[] })[];
  };
  cache = sources.coaches
    .map((c) => {
      const dir = join(ROOT, "content", "routines", c.id);
      const files = existsSync(dir) ? readdirSync(dir) : [];
      // Keep the order the videos are listed in sources.json.
      const days = c.videos
        .filter((v) => files.includes(`${v.id}.json`))
        .map((v) => JSON.parse(readFileSync(join(dir, `${v.id}.json`), "utf8")) as Day);
      return {
        id: c.id,
        name: c.name,
        discipline: c.discipline,
        channelUrl: c.channelUrl,
        channelName: c.channelName,
        days,
      };
    })
    .filter((c) => c.days.length > 0);
  return cache;
}

export function getCoach(id: string) {
  return getCoaches().find((c) => c.id === id);
}

export function getDay(videoId: string) {
  for (const coach of getCoaches()) {
    const day = coach.days.find((d) => d.videoId === videoId);
    if (day) return { coach, day };
  }
  return undefined;
}

export function thumb(videoId: string) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

type HowToEntry = { kind: Kind; steps: string[] };
let howTos: Record<string, HowToEntry> | null = null;

/** One round of exercises, each with a full plan (no gaps) and OFFSEASON's how-to. */
export function getPlan(day: Day): { rounds: number; moves: (MovePlan & { howTo: string[] })[] } {
  howTos ??= JSON.parse(readFileSync(join(ROOT, "content", "howto.json"), "utf8")) as Record<string, HowToEntry>;
  const kindOf = (m: Move) => howTos![m.name]?.kind ?? "muscle";
  const circuit = isCircuitDay(day.exercises.map((m) => ({ ...m, kind: kindOf(m) })));
  const rounds = circuit ? (day.rounds ?? 1) : 1;
  const moves = day.exercises.map((m) => {
    const p = planCoachMove(m, kindOf(m), circuit, day.exercises.length >= LONG_DAY);
    // The coach gave rounds, so one set per round is theirs, not our pick.
    return { ...p, ours: p.ours.filter((o) => rounds === 1 || o !== "sets"), howTo: howTos![m.name]?.steps ?? [] };
  });
  return { rounds, moves };
}

export function videoUrl(videoId: string) {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Build-time content: coaches from content/sources.json, each day's routine
 * from content/routines/<coachId>/<videoId>.json (written by scripts/ingest.ts
 * from what Gemini saw in the coach's own YouTube video). Server-only.
 */

export type Discipline = "bodybuilding" | "calisthenics" | "wrestling" | "basketball" | "football";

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
  { title: "Calisthenics", blurb: "Bodyweight, anywhere", disciplines: ["calisthenics"] },
  {
    title: "Off-Season Sports",
    blurb: "Get stronger for next season",
    disciplines: ["wrestling", "basketball", "football"],
  },
];

export const DISCIPLINE_LABEL: Record<Discipline, string> = {
  bodybuilding: "Bodybuilding",
  calisthenics: "Calisthenics",
  wrestling: "Wrestling",
  basketball: "Basketball",
  football: "Football",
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

/** "3:26" or "1:02:03" -> seconds. */
export function toSeconds(t: string) {
  return t.split(":").reduce((acc, n) => acc * 60 + Number(n), 0);
}

export function videoAt(videoId: string, t?: string | null) {
  return `https://www.youtube.com/watch?v=${videoId}${t ? `&t=${toSeconds(t)}s` : ""}`;
}

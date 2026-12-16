import type { PlayerDay } from "@/components/player/player-shell";
import { AFTER_NOTE, BEFORE_NOTE, planDay, type Maxes, type TrainDayDef } from "@/lib/basics";

/** History/session id for a Train day ("train-legs"); the log links these back to /train/. */
export const trainVideoId = (dayId: string) => `train-${dayId}`;

export function toPlayerDay(day: TrainDayDef, maxes: Maxes): PlayerDay {
  return {
    videoId: trainVideoId(day.id),
    coachName: "OFFSEASON",
    day: day.name,
    thumbUrl: null,
    backHref: `/train/${day.id}/`,
    before: BEFORE_NOTE,
    after: AFTER_NOTE,
    exercises: planDay(day, maxes).map((p, i) => ({
      key: String(i),
      name: p.name,
      startTime: null,
      sets: p.targets.length,
      reps: p.repsLabel,
      restSeconds: p.restSeconds,
      tempo: null,
      cues: p.cues,
      quote: null,
      watchUrl: null,
      quoteUrl: null,
      targets: p.targets,
      loadLabel: p.loadLabel,
    })),
  };
}

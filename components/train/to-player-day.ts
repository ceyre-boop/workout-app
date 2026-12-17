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
      sets: p.setPlans,
      restSeconds: p.restSeconds,
      label: `${p.setPlans.length} sets · ${p.repsLabel}`,
      ours: [],
      tempo: null,
      howTo: [],
      cues: p.cues,
      quote: null,
      targets: p.targets,
      loadLabel: p.loadLabel,
    })),
  };
}

"use client";

import { PlayerShell } from "@/components/player/player-shell";
import { getTrainDay } from "@/lib/basics";
import { toPlayerDay } from "./to-player-day";
import { useMaxes } from "./use-maxes";

export function TrainPlayer({ dayId }: { dayId: string }) {
  const maxes = useMaxes();
  const day = getTrainDay(dayId);
  // PlayerShell builds its rows on mount, so wait until the maxes are read.
  if (!day || !maxes) return null;
  return <PlayerShell day={toPlayerDay(day, maxes)} />;
}

import { notFound } from "next/navigation";
import { PlayerShell, type PlayerDay } from "@/components/player/player-shell";
import { getCoaches, getDay, getPlan, thumb } from "@/lib/content";
import { repeatRounds } from "@/lib/plan";

export function generateStaticParams() {
  return getCoaches().flatMap((c) => c.days.map((d) => ({ videoId: d.videoId })));
}

export default async function PlayerPage({ params }: { params: Promise<{ videoId: string }> }) {
  const { videoId } = await params;
  const found = getDay(videoId);
  if (!found || found.day.exercises.length === 0) notFound();
  const { coach, day } = found;

  const { rounds, moves } = getPlan(day);
  const playerDay: PlayerDay = {
    videoId,
    coachName: coach.name,
    day: day.day,
    thumbUrl: thumb(videoId),
    backHref: `/day/${videoId}/`,
    rounds,
    exercises: repeatRounds(
      day.exercises.map((m, i) => ({
        name: m.name,
        tempo: m.tempo,
        cues: m.cues,
        quote: m.quote?.text ?? null,
        ...moves[i],
      })),
      rounds,
    ).map((m, i) => ({ ...m, key: String(i) })),
  };

  return <PlayerShell day={playerDay} />;
}

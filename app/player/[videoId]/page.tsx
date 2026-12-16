import { notFound } from "next/navigation";
import { PlayerShell, type PlayerDay } from "@/components/player/player-shell";
import { getCoaches, getDay, thumb, videoAt } from "@/lib/content";

export function generateStaticParams() {
  return getCoaches().flatMap((c) => c.days.map((d) => ({ videoId: d.videoId })));
}

export default async function PlayerPage({ params }: { params: Promise<{ videoId: string }> }) {
  const { videoId } = await params;
  const found = getDay(videoId);
  if (!found || found.day.exercises.length === 0) notFound();
  const { coach, day } = found;

  const playerDay: PlayerDay = {
    videoId,
    coachName: coach.name,
    day: day.day,
    thumbUrl: thumb(videoId),
    backHref: `/day/${videoId}/`,
    exercises: day.exercises.map((m, i) => ({
      key: String(i),
      ...m,
      watchUrl: m.startTime ? videoAt(videoId, m.startTime) : null,
      quoteUrl: m.quote ? videoAt(videoId, m.quote.time) : null,
    })),
  };

  return <PlayerShell day={playerDay} />;
}

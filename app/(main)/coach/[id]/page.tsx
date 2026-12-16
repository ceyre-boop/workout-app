import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { Thumb } from "@/components/content/thumb";
import { DISCIPLINE_LABEL, getCoach, getCoaches } from "@/lib/content";

export function generateStaticParams() {
  return getCoaches().map((c) => ({ id: c.id }));
}

export default async function CoachPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const coach = getCoach(id);
  if (!coach) notFound();

  return (
    <div className="flex flex-col">
      <div className="relative aspect-[4/3] w-full overflow-hidden">
        <Thumb videoId={coach.days[0].videoId} alt={coach.name} className="absolute inset-0" priority />
        <div className="absolute inset-0 scrim" aria-hidden />
        <Link
          href="/"
          aria-label="Back to coaches"
          className="safe-top absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white"
        >
          <ChevronLeft size={20} />
        </Link>
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-5">
          <span className="font-body text-[11px] font-semibold uppercase tracking-[0.18em] text-primary-soft">
            {DISCIPLINE_LABEL[coach.discipline]}
          </span>
          <h1 className="font-display text-5xl font-extrabold uppercase leading-[0.85] tracking-tight text-white">
            {coach.name}
          </h1>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5 pt-5">
        <p className="font-body text-xs uppercase tracking-[0.15em] text-text-muted">
          {coach.days.length} {coach.days.length === 1 ? "day" : "days"} · tap one to see the routine
        </p>
        {coach.days.map((d) => (
          <Link
            key={d.videoId}
            href={`/day/${d.videoId}/`}
            className="flex items-center gap-4 rounded-app border border-border bg-surface p-2 pr-4 active:bg-surface-2"
          >
            <Thumb videoId={d.videoId} alt={d.title} className="aspect-video w-28 shrink-0 rounded-[2px]" />
            <div className="min-w-0 flex-1">
              <p className="font-display text-2xl font-bold uppercase leading-none">{d.day}</p>
              <p className="font-body mt-1 text-xs text-text-muted">
                {d.exercises.length} exercises
              </p>
            </div>
            <ChevronRight size={18} className="shrink-0 text-text-muted" />
          </Link>
        ))}

        <a
          href={coach.channelUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-body mt-2 mb-6 inline-flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-text-muted hover:text-text"
        >
          Programs from {coach.channelName} on YouTube <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}

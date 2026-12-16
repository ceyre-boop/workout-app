import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Play, Quote } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { prescription, restLabel } from "@/components/content/prescription";
import { getCoaches, getDay, videoAt } from "@/lib/content";

export function generateStaticParams() {
  return getCoaches().flatMap((c) => c.days.map((d) => ({ id: d.videoId })));
}

export default async function DayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = getDay(id);
  if (!found) notFound();
  const { coach, day } = found;

  return (
    <div className="flex flex-col">
      <div className="safe-top flex items-center gap-2 px-3 py-3">
        <Link
          href={`/coach/${coach.id}/`}
          aria-label={`Back to ${coach.name}`}
          className="flex h-10 w-10 items-center justify-center text-text-muted"
        >
          <ChevronLeft size={22} />
        </Link>
        <span className="font-body text-xs uppercase tracking-[0.15em] text-text-muted">{coach.name}</span>
      </div>

      <div className="aspect-video w-full bg-surface">
        <iframe
          className="h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${day.videoId}?rel=0&playsinline=1`}
          title={day.title}
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>

      <div className="flex flex-col gap-6 px-5 pt-5 pb-8">
        <header className="flex flex-col gap-2">
          <div className="h-1 w-8 bg-primary" aria-hidden />
          <h1 className="font-display text-4xl font-extrabold uppercase leading-[0.9] tracking-tight">
            {day.day}
          </h1>
          {day.summary && <p className="font-body text-sm leading-relaxed text-text-muted">{day.summary}</p>}
          <p className="font-body text-[11px] uppercase tracking-[0.12em] text-text-muted">
            Program from {coach.name} · &ldquo;{day.title}&rdquo; on YouTube ({day.author})
          </p>
          <Link href={`/player/${day.videoId}/`} className={buttonVariants({ size: "lg", className: "mt-2 w-full" })}>
            Start workout
          </Link>
        </header>

        {day.warmup.length > 0 && (
          <section className="rounded-app border border-border bg-surface p-4">
            <h2 className="font-display text-lg font-bold uppercase tracking-wide">Warm-up</h2>
            <ul className="font-body mt-2 flex list-disc flex-col gap-1 pl-4 text-sm text-text-muted">
              {day.warmup.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="font-body text-xs font-semibold uppercase tracking-[0.15em] text-text-muted">
            {day.exercises.length} exercises
          </h2>
          {day.exercises.map((m, i) => {
            const rest = restLabel(m.restSeconds);
            return (
              <article key={`${m.name}-${i}`} className="rounded-app border border-border bg-surface p-4">
                <div className="flex items-start gap-3">
                  <span className="font-display w-6 shrink-0 text-2xl font-bold leading-none text-primary">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-2xl font-bold uppercase leading-none">{m.name}</h3>
                      {m.startTime && (
                        <a
                          href={videoAt(day.videoId, m.startTime)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Watch ${m.name} at ${m.startTime}`}
                          className="font-body inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2 py-1 text-[11px] text-text-muted"
                        >
                          <Play size={10} /> {m.startTime}
                        </a>
                      )}
                    </div>
                    <p className="font-body mt-1.5 text-xs uppercase tracking-wide text-text">
                      {prescription(m)}
                      {rest ? <span className="text-text-muted"> · {rest}</span> : null}
                      {m.tempo ? <span className="text-text-muted"> · tempo {m.tempo}</span> : null}
                    </p>

                    {m.cues.length > 0 && (
                      <div className="mt-3">
                        <p className="font-body text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-soft">
                          Think about
                        </p>
                        <ul className="font-body mt-1 flex flex-col gap-1 text-sm leading-snug text-text">
                          {m.cues.map((c) => (
                            <li key={c} className="flex gap-2">
                              <span className="mt-[7px] h-1 w-1 shrink-0 bg-primary" aria-hidden />
                              {c}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {m.quote && (
                      <a
                        href={videoAt(day.videoId, m.quote.time)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 flex gap-2 border-l-2 border-primary pl-3"
                      >
                        <Quote size={12} className="mt-1 shrink-0 text-text-muted" aria-hidden />
                        <span className="font-body text-sm italic leading-snug text-text-muted">
                          {m.quote.text}{" "}
                          <span className="not-italic text-[11px] uppercase tracking-wide text-primary-soft">
                            {m.quote.time}
                          </span>
                        </span>
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        {day.coachNotes.length > 0 && (
          <section className="rounded-app border border-border bg-surface p-4">
            <h2 className="font-display text-lg font-bold uppercase tracking-wide">{coach.name}&apos;s advice</h2>
            <ul className="font-body mt-2 flex flex-col gap-2 text-sm leading-snug text-text-muted">
              {day.coachNotes.map((n) => (
                <li key={n} className="flex gap-2">
                  <span className="mt-[7px] h-1 w-1 shrink-0 bg-primary" aria-hidden />
                  {n}
                </li>
              ))}
            </ul>
          </section>
        )}

        <a
          href={videoAt(day.videoId)}
          target="_blank"
          rel="noopener noreferrer"
          className="font-body text-xs uppercase tracking-[0.15em] text-text-muted underline underline-offset-4"
        >
          Watch the full video on YouTube
        </a>
      </div>

    </div>
  );
}

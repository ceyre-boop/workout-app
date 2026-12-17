import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown, ChevronLeft, Quote } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { HowTo } from "@/components/content/how-to";
import { MoveModel } from "@/components/content/move-model";
import { restLabel } from "@/components/content/prescription";
import { getCoaches, getDay, getPlan, videoUrl } from "@/lib/content";
import { oursNote, planMinutes, repeatRounds } from "@/lib/plan";

const SUMMARY =
  "font-body flex cursor-pointer list-none items-center gap-1 text-xs uppercase tracking-wide text-text-muted [&::-webkit-details-marker]:hidden";

export function generateStaticParams() {
  return getCoaches().flatMap((c) => c.days.map((d) => ({ id: d.videoId })));
}

export default async function DayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = getDay(id);
  if (!found) notFound();
  const { coach, day } = found;
  const { rounds, moves: plan } = getPlan(day);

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

      <div className="flex flex-col gap-6 px-5 pt-5 pb-8">
        <header className="flex flex-col gap-2">
          <div className="h-1 w-8 bg-primary" aria-hidden />
          <h1 className="font-display text-4xl font-extrabold uppercase leading-[0.9] tracking-tight">
            {day.day}
          </h1>
          <p className="font-body text-[11px] uppercase tracking-[0.12em] text-text-muted">
            Program from {coach.name} · &ldquo;{day.title}&rdquo; on YouTube ({day.author})
          </p>
          {day.summary && (
            <details className="group">
              <summary className={SUMMARY}>
                About this day <ChevronDown size={14} className="group-open:rotate-180" aria-hidden />
              </summary>
              <p className="font-body mt-2 text-sm leading-relaxed text-text-muted">{day.summary}</p>
            </details>
          )}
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
            {day.exercises.length} exercises{rounds > 1 ? ` · ${rounds} rounds` : ""} · ~{planMinutes(repeatRounds(plan, rounds))} min
          </h2>
          {day.exercises.map((m, i) => {
            const p = plan[i];
            const note = oursNote(p.ours);
            return (
              <article key={`${m.name}-${i}`} className="rounded-app border border-border bg-surface">
                <div className="flex items-center gap-3 p-3">
                  <span className="font-display w-5 shrink-0 text-center text-xl font-bold leading-none text-primary">
                    {i + 1}
                  </span>
                  <MoveModel name={m.name} still className="h-20 w-20 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-xl font-bold uppercase leading-none">{m.name}</h3>
                    <p className="font-body mt-1 text-xs uppercase tracking-wide text-text">
                      {p.label}
                      <span className="text-text-muted"> · {restLabel(p.restSeconds)}</span>
                      {m.tempo ? <span className="text-text-muted"> · tempo {m.tempo}</span> : null}
                    </p>
                    {note && <p className="font-body mt-1 text-[11px] text-text-muted">{note}</p>}
                  </div>
                </div>

                {(p.howTo.length > 0 || m.cues.length > 0 || m.quote) && (
                  <details className="group border-t border-border">
                    <summary className={`${SUMMARY} px-4 py-2.5`}>
                      How to <ChevronDown size={14} className="group-open:rotate-180" aria-hidden />
                    </summary>
                    <div className="flex flex-col gap-3 px-4 pb-4">
                      <HowTo steps={p.howTo} />
                      {m.cues.length > 0 && (
                        <div>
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
                        <p className="flex gap-2 border-l-2 border-primary pl-3">
                          <Quote size={12} className="mt-1 shrink-0 text-text-muted" aria-hidden />
                          <span className="font-body text-sm italic leading-snug text-text-muted">{m.quote.text}</span>
                        </p>
                      )}
                    </div>
                  </details>
                )}
              </article>
            );
          })}
        </section>

        {day.coachNotes.length > 0 && (
          <details className="group rounded-app border border-border bg-surface p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between font-display [&::-webkit-details-marker]:hidden text-lg font-bold uppercase tracking-wide">
              {coach.name}&apos;s advice <ChevronDown size={16} className="text-text-muted group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="font-body mt-2 flex flex-col gap-2 text-sm leading-snug text-text-muted">
              {day.coachNotes.map((n) => (
                <li key={n} className="flex gap-2">
                  <span className="mt-[7px] h-1 w-1 shrink-0 bg-primary" aria-hidden />
                  {n}
                </li>
              ))}
            </ul>
          </details>
        )}

        <section className="flex flex-col gap-3 border-t border-border pt-6">
          <h2 className="font-display text-lg font-bold uppercase tracking-wide">Want to see it done?</h2>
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
          <a
            href={videoUrl(day.videoId)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-body text-xs text-text-muted underline underline-offset-4"
          >
            &ldquo;{day.title}&rdquo; by {day.author} on YouTube
          </a>
        </section>
      </div>
    </div>
  );
}

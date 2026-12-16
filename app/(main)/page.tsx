import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Thumb } from "@/components/content/thumb";
import { BRAND } from "@/lib/brand";
import { DISCIPLINE_LABEL, GROUPS, getCoaches } from "@/lib/content";

export default function CoachesPage() {
  const coaches = getCoaches();

  return (
    <div className="flex flex-col gap-10 px-5 pt-8">
      <header className="flex flex-col gap-2">
        <div className="h-1 w-10 bg-primary" aria-hidden />
        <h1 className="font-display text-5xl font-extrabold uppercase leading-[0.85] tracking-tight">
          {BRAND.name}
        </h1>
        <p className="font-body text-sm text-text-muted">
          Pick a coach. Get his routine and what he says about every lift.
        </p>
      </header>

      <Link
        href="/train/"
        className="flex items-center justify-between gap-4 rounded-app border border-primary/60 bg-surface p-4"
      >
        <div>
          <p className="font-body text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-soft">
            No coach today?
          </p>
          <p className="font-display text-2xl font-bold uppercase leading-none">Train with your numbers</p>
          <p className="font-body mt-1 text-xs text-text-muted">Leg, chest, back, shoulders, arms, core. Weights from your maxes.</p>
        </div>
        <ChevronRight size={22} className="shrink-0 text-primary" aria-hidden />
      </Link>

      {GROUPS.map((group) => {
        const list = coaches.filter((c) => group.disciplines.includes(c.discipline));
        if (list.length === 0) return null;
        return (
          <section key={group.title} className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between border-b border-border pb-2">
              <h2 className="font-display text-2xl font-bold uppercase tracking-tight">{group.title}</h2>
              <span className="font-body text-[11px] uppercase tracking-[0.15em] text-text-muted">
                {group.blurb}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {list.map((coach, i) => (
                <Link
                  key={coach.id}
                  href={`/coach/${coach.id}/`}
                  className="group relative block aspect-[3/4] overflow-hidden rounded-app border border-border"
                >
                  <Thumb
                    videoId={coach.days[0].videoId}
                    alt={coach.name}
                    className="absolute inset-0 transition-transform duration-300 group-active:scale-[1.03]"
                    priority={i < 2}
                  />
                  <div className="absolute inset-0 scrim" aria-hidden />
                  <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-3">
                    <span className="font-body text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-soft">
                      {DISCIPLINE_LABEL[coach.discipline]}
                    </span>
                    <span className="font-display text-xl font-bold uppercase leading-[0.95] text-white">
                      {coach.name}
                    </span>
                    <span className="font-body text-[11px] uppercase tracking-wide text-white/60">
                      {coach.days.length} {coach.days.length === 1 ? "day" : "days"}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );
      })}

      <p className="font-body pb-6 text-xs leading-relaxed text-text-muted">
        Every routine is written up from the coach&apos;s own YouTube video, credited and linked on its page.
        Not affiliated with or endorsed by any coach. Lift within your limits; ask a coach or parent to spot
        heavy sets.
      </p>
    </div>
  );
}

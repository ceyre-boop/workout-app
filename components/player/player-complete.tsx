import Link from "next/link";
import { buttonVariants } from "@/components/ui/button-variants";
import { formatDuration } from "@/lib/utils";

export function PlayerComplete({
  title,
  coachName,
  after,
  durationSeconds,
  setsCompleted,
}: {
  title: string;
  coachName: string;
  after?: string;
  durationSeconds: number;
  setsCompleted: number;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-10 text-center">
      <div className="h-1 w-12 bg-primary" aria-hidden />
      <span className="font-display text-6xl font-extrabold uppercase leading-none tracking-tight">Done.</span>
      <div>
        <h1 className="font-display text-2xl uppercase tracking-tight">{title}</h1>
        <p className="font-body mt-1 text-sm text-text-muted">{coachName}&apos;s routine · saved to your log</p>
      </div>
      {after && (
        <p className="font-display max-w-xs text-2xl font-bold uppercase leading-tight text-primary-soft">{after}</p>
      )}

      <div className="grid w-full max-w-xs grid-cols-2 gap-3">
        <div className="rounded-app border border-border bg-surface p-3">
          <p className="font-display text-3xl leading-none">
            {formatDuration(Math.max(1, Math.round(durationSeconds / 60)))}
          </p>
          <p className="font-body mt-1 text-[10px] uppercase tracking-wide text-text-muted">Time</p>
        </div>
        <div className="rounded-app border border-border bg-surface p-3">
          <p className="font-display text-3xl leading-none">{setsCompleted}</p>
          <p className="font-body mt-1 text-[10px] uppercase tracking-wide text-text-muted">Sets logged</p>
        </div>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-2">
        <Link href="/log/" className={buttonVariants({ size: "lg", className: "w-full" })}>
          See my log
        </Link>
        <Link href="/" className={buttonVariants({ variant: "ghost", className: "w-full" })}>
          Back to coaches
        </Link>
      </div>
    </div>
  );
}

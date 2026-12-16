import { TrainHome } from "@/components/train/train-home";
import { BEFORE_NOTE } from "@/lib/basics";

export default function TrainPage() {
  return (
    <div className="flex flex-col gap-6 px-5 pt-8 pb-8">
      <header className="flex flex-col gap-2">
        <div className="h-1 w-10 bg-primary" aria-hidden />
        <h1 className="font-display text-5xl font-extrabold uppercase leading-[0.85] tracking-tight">Train</h1>
        <p className="font-body text-sm text-text-muted">
          OFFSEASON&apos;s own days, for lifters who know what they&apos;re doing and don&apos;t have a coach with
          them today. About 45 minutes, up to an hour with rest. Every set is hard. {BEFORE_NOTE} Walk 10–15 minutes
          after.
        </p>
      </header>
      <TrainHome />
    </div>
  );
}

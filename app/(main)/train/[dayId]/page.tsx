import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { TrainDay } from "@/components/train/train-day";
import { TRAIN_DAYS, getTrainDay } from "@/lib/basics";

export function generateStaticParams() {
  return TRAIN_DAYS.map((d) => ({ dayId: d.id }));
}

export default async function TrainDayPage({ params }: { params: Promise<{ dayId: string }> }) {
  const { dayId } = await params;
  if (!getTrainDay(dayId)) notFound();
  return (
    <div className="flex flex-col">
      <div className="safe-top flex items-center gap-2 px-3 py-3">
        <Link href="/train/" aria-label="Back to Train" className="flex h-10 w-10 items-center justify-center text-text-muted">
          <ChevronLeft size={22} />
        </Link>
        <span className="font-body text-xs uppercase tracking-[0.15em] text-text-muted">Train</span>
      </div>
      <TrainDay dayId={dayId} />
    </div>
  );
}

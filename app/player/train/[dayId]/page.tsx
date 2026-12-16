import { notFound } from "next/navigation";
import { TrainPlayer } from "@/components/train/train-player";
import { TRAIN_DAYS, getTrainDay } from "@/lib/basics";

export function generateStaticParams() {
  return TRAIN_DAYS.map((d) => ({ dayId: d.id }));
}

export default async function TrainPlayerPage({ params }: { params: Promise<{ dayId: string }> }) {
  const { dayId } = await params;
  if (!getTrainDay(dayId)) notFound();
  return <TrainPlayer dayId={dayId} />;
}

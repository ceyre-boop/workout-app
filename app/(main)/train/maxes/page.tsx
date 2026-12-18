import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { MaxesForm } from "@/components/train/maxes-form";

export default function MaxesPage() {
  return (
    <div className="flex flex-col">
      <div className="safe-top flex items-center gap-2 px-3 py-3">
        <Link href="/train/" aria-label="Back to Train" className="flex h-10 w-10 items-center justify-center text-text-muted">
          <ChevronLeft size={22} />
        </Link>
        <span className="font-body text-xs uppercase tracking-[0.15em] text-text-muted">Train</span>
      </div>
      <div className="flex flex-col gap-6 px-5 pb-8">
        <header className="flex flex-col gap-2">
          <div className="h-1 w-8 bg-primary" aria-hidden />
          <h1 className="font-display text-4xl font-extrabold uppercase leading-[0.9] tracking-tight">Your numbers</h1>
          <p className="font-body text-sm text-text-muted">Saved on this phone. Sign in on Progress to keep them on every phone.</p>
        </header>
        <MaxesForm />
      </div>
    </div>
  );
}

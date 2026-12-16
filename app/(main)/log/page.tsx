import { LogList } from "@/components/log-list";

export default function LogPage() {
  return (
    <div className="flex flex-col gap-6 px-5 pt-8 pb-8">
      <header className="flex flex-col gap-2">
        <div className="h-1 w-10 bg-primary" aria-hidden />
        <h1 className="font-display text-5xl font-extrabold uppercase leading-[0.85] tracking-tight">Log</h1>
        <p className="font-body text-sm text-text-muted">Every workout you finish, saved on this phone.</p>
      </header>
      <LogList />
    </div>
  );
}

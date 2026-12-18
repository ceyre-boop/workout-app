"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Flame } from "lucide-react";
import { AccountCard } from "@/components/account/account-card";
import { LogList } from "@/components/log-list";
import { StatCard } from "@/components/ui/stat-card";
import { loadMaxes } from "@/lib/basics";
import { loadGoals } from "@/lib/data/goals";
import { getHistory, type HistoryEntry } from "@/lib/data/offline-store";
import { SYNCED_EVENT } from "@/lib/data/tombstones";
import { consistency, exerciseStats, streak, thisWeek, weeklyCounts, type Goal } from "@/lib/progress";
import { ExerciseList } from "./exercise-list";
import { GoalsSection } from "./goals-section";
import { WeekBars, WeekCard } from "./week-card";

/** Everything on /log: account, this week, streak, goals, exercises, then history. */
export function ProgressView() {
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [unit, setUnit] = useState("lb");
  const [now, setNow] = useState<Date | null>(null);

  const reload = useCallback(() => {
    void getHistory().then(setHistory);
  }, []);

  useEffect(() => {
    // localStorage, IndexedDB and the clock only exist in the browser (static export).
    const load = () => {
      setGoals(loadGoals());
      setUnit(loadMaxes().unit);
      setNow(new Date());
      reload();
    };
    load();
    // The account sync brought new data from another phone.
    window.addEventListener(SYNCED_EVENT, load);
    return () => window.removeEventListener(SYNCED_EVENT, load);
  }, [reload]);

  const perWeek = useMemo(() => {
    const g = goals.find((x) => x.kind === "days");
    return g?.kind === "days" ? g.perWeek : null;
  }, [goals]);

  const stats = useMemo(() => (history ? exerciseStats(history) : []), [history]);

  if (history === null || now === null) return null;

  const week = thisWeek(history, now);
  const counts = weeklyCounts(history, now, 4);
  const cons = consistency(counts, perWeek);
  const weeksInRow = streak(history, now, perWeek);

  return (
    <div className="flex flex-col gap-8">
      <AccountCard />
      {history.length > 0 && (
        <>
          <WeekCard trained={week.trained} count={week.count} todayIndex={week.todayIndex} perWeek={perWeek} />
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              icon={Flame}
              value={weeksInRow}
              label={weeksInRow === 1 ? "Week in a row" : "Weeks in a row"}
              chip={cons != null ? `${Math.round(cons * 100)}%` : undefined}
            />
            <WeekBars counts={counts} perWeek={perWeek} />
          </div>
        </>
      )}

      <GoalsSection
        goals={goals}
        history={history}
        now={now}
        unit={unit}
        exerciseNames={stats.map((s) => s.name)}
        onChange={setGoals}
      />

      {stats.length > 0 && <ExerciseList stats={stats} unit={unit} />}

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-bold uppercase leading-none">History</h2>
        <LogList onDelete={reload} />
      </section>
    </div>
  );
}

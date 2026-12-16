"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Button } from "@/components/ui/button";
import { LIFTS, estimate1RM, saveMaxes, type LiftId, type Maxes, type Unit } from "@/lib/basics";
import { useMaxes } from "./use-maxes";

type Row = { weight: string; reps: string };

function Form({ initial }: { initial: Maxes }) {
  const router = useRouter();
  const [unit, setUnit] = useState<Unit>(initial.unit);
  const [rows, setRows] = useState<Record<LiftId, Row>>(
    () =>
      Object.fromEntries(
        LIFTS.map((l) => {
          const b = initial.lifts[l.id];
          return [l.id, { weight: b ? String(b.weight) : "", reps: b ? String(b.reps) : "" }];
        }),
      ) as Record<LiftId, Row>,
  );
  const [pullups, setPullups] = useState(initial.pullups != null ? String(initial.pullups) : "");

  const num = (s: string) => {
    const n = Number(s.replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  function save() {
    const lifts: Maxes["lifts"] = {};
    for (const l of LIFTS) {
      const w = num(rows[l.id].weight);
      if (w == null) continue;
      lifts[l.id] = { weight: w, reps: Math.round(num(rows[l.id].reps) ?? 1) };
    }
    const p = pullups.trim() === "" ? null : Math.max(0, Math.round(Number(pullups) || 0));
    saveMaxes({ unit, lifts, pullups: p });
    router.push("/train/");
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <span className="font-body text-xs font-semibold uppercase tracking-wide text-text-muted">Units</span>
        <SegmentedControl
          options={[
            { label: "lb", value: "lb" },
            { label: "kg", value: "kg" },
          ]}
          value={unit}
          onChange={setUnit}
        />
      </div>

      {LIFTS.map((l) => {
        const r = rows[l.id];
        const w = num(r.weight);
        const est = w != null ? Math.round(estimate1RM({ weight: w, reps: Math.round(num(r.reps) ?? 1) })) : null;
        const set = (patch: Partial<Row>) => setRows((prev) => ({ ...prev, [l.id]: { ...prev[l.id], ...patch } }));
        return (
          <div key={l.id} className="flex flex-col gap-2 rounded-app border border-border bg-surface p-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-display text-xl font-bold uppercase leading-none">{l.name}</p>
              <span className="font-body text-[10px] uppercase tracking-[0.15em] text-text-muted">{l.hint}</span>
            </div>
            <div className="flex items-end gap-3">
              <label className="flex flex-1 flex-col gap-1">
                <span className="font-body text-[10px] uppercase tracking-wide text-text-muted">Weight ({unit})</span>
                <input
                  inputMode="decimal"
                  value={r.weight}
                  onChange={(e) => set({ weight: e.target.value })}
                  aria-label={`${l.name} weight`}
                  className="font-body h-11 w-full rounded-app border border-border bg-transparent px-3 text-base text-text"
                />
              </label>
              <span className="font-display pb-2 text-xl text-text-muted">×</span>
              <label className="flex flex-1 flex-col gap-1">
                <span className="font-body text-[10px] uppercase tracking-wide text-text-muted">Reps</span>
                <input
                  inputMode="numeric"
                  value={r.reps}
                  placeholder="1"
                  onChange={(e) => set({ reps: e.target.value })}
                  aria-label={`${l.name} reps`}
                  className="font-body h-11 w-full rounded-app border border-border bg-transparent px-3 text-base text-text placeholder:text-text-muted/60"
                />
              </label>
            </div>
            {est != null && (
              <p className="font-body text-xs text-text-muted">
                Estimated max ~{est} {unit}. You train off 90% of that.
              </p>
            )}
          </div>
        );
      })}

      <div className="flex flex-col gap-2 rounded-app border border-border bg-surface p-4">
        <p className="font-display text-xl font-bold uppercase leading-none">Pull-ups</p>
        <label className="flex flex-col gap-1">
          <span className="font-body text-[10px] uppercase tracking-wide text-text-muted">Most strict reps in one set</span>
          <input
            inputMode="numeric"
            value={pullups}
            onChange={(e) => setPullups(e.target.value)}
            aria-label="Max pull-ups"
            className="font-body h-11 w-full rounded-app border border-border bg-transparent px-3 text-base text-text"
          />
        </label>
      </div>

      <p className="font-body text-xs leading-relaxed text-text-muted">
        Best guess is fine: a weight you could lift recently and for how many reps. Leave a lift blank if you don&apos;t
        do it. When a max-effort set goes way past its target, come back and raise the number.
      </p>

      <Button size="lg" className="w-full" onClick={save}>
        Save my numbers
      </Button>
    </div>
  );
}

export function MaxesForm() {
  const maxes = useMaxes();
  return maxes ? <Form initial={maxes} /> : null;
}

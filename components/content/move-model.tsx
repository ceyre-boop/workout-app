"use client";

import { useEffect, useMemo, useRef } from "react";
import { draw, phaseAt, svgInner, viewBoxFor } from "@/lib/model/figure";
import { modelFor } from "@/lib/model/match";

/**
 * OFFSEASON's own drawn figure doing the move (no photos: the free exercise
 * image sets are not cleared for public use). Moves only while on screen, and
 * not at all for people who turn motion off. Renders nothing when we have no
 * drawing for the name.
 */
export function MoveModel({ name, still = false, className = "" }: { name: string; still?: boolean; className?: string }) {
  const pattern = useMemo(() => modelFor(name), [name]);
  const box = useMemo(() => (pattern ? viewBoxFor(pattern) : ""), [pattern]);
  const ref = useRef<SVGSVGElement>(null);
  // The still frame is the middle of the move (bottom of the squat, top of the press).
  const first = useMemo(() => (pattern ? svgInner(draw(pattern, still ? 0.5 : 0)) : ""), [pattern, still]);

  useEffect(() => {
    const el = ref.current;
    if (!pattern || still || !el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.innerHTML = svgInner(draw(pattern, 0.5));
      return;
    }
    const dur = pattern.dur ?? 3;
    let raf = 0;
    let last = 0;
    let t0 = 0;
    const tick = (now: number) => {
      if (!t0) t0 = now;
      if (now - last > 33) {
        last = now;
        el.innerHTML = svgInner(draw(pattern, phaseAt((now - t0) / 1000, dur)));
      }
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [pattern, still]);

  if (!pattern) return null;
  return (
    <svg
      ref={ref}
      viewBox={box}
      role="img"
      aria-label={`Drawing of ${name}`}
      className={className}
      // Our own numbers only (no user text), drawn from lib/model.
      dangerouslySetInnerHTML={{ __html: first }}
    />
  );
}

export function hasModel(name: string) {
  return modelFor(name) !== null;
}

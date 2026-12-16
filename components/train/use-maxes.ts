"use client";

import { useEffect, useState } from "react";
import { loadMaxes, type Maxes } from "@/lib/basics";

/** Maxes from this phone; null until read (static export renders without them). */
export function useMaxes() {
  const [maxes, setMaxes] = useState<Maxes | null>(null);
  useEffect(() => {
    // One-time read of localStorage; it doesn't exist during the static build.
    setMaxes(loadMaxes());
  }, []);
  return maxes;
}

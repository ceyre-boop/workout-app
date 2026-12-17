export function restLabel(s: number) {
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} rest` : `${s}s rest`;
}

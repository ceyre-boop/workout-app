// Contact sheet of every drawn move (start, middle, end) for checking poses by eye.
// bun scripts/model-sheet.ts <out.html>
import { writeFileSync } from "node:fs";
import { draw, svgInner, W, H } from "../lib/model/figure";
import { PATTERNS, PATTERN_IDS } from "../lib/model/patterns";

const [from, upto] = [Number(process.argv[3] ?? 0), Number(process.argv[4] ?? 999)];
const cells = PATTERN_IDS.slice(from, upto).map((id) => {
  const p = PATTERNS[id];
  const ks = p.frames.length > 2 ? [0, 0.5, 1] : [0, 0.5, 1];
  const svgs = ks.map((k) => `<svg viewBox="0 0 ${W} ${H}" width="300" height="250">${svgInner(draw(p, k))}</svg>`).join("");
  return `<div class="c"><b>${id}</b><div>${svgs}</div></div>`;
}).join("");
writeFileSync(process.argv[2], `<html><style>:root{--text:#f4f4f4;--text-muted:#6c6c6c;--primary:#e3312b;--border:#444;--surface-2:#171717}
body{background:#000;color:#ccc;font:12px sans-serif;margin:8px;display:flex;flex-wrap:wrap;gap:6px;width:1900px}
.c{border:1px solid #333;padding:4px} .c div{display:flex}</style>${cells}</html>`);

/** views/windows.js — windowed aggregation: 1-min tumbling rollups + late data. */
import { MACHINES, buffer } from "../data/stream.js";
import { bar } from "../lib/charts.js";
import { fmt, mount, table } from "../lib/format.js";

export function renderWindows() {
  // build 1-"minute" tumbling windows from the tension buffer of each machine
  // (demo scale: group the ring buffer into chunks)
  const CHUNK = 10;
  const rows = [];
  MACHINES.forEach((m) => {
    const b = buffer(m.id, "tension");
    for (let i = Math.max(0, b.length - CHUNK * 4); i + CHUNK <= b.length; i += CHUNK) {
      const slice = b.slice(i, i + CHUNK).map((p) => p.y);
      const avg = slice.reduce((a, x) => a + x, 0) / slice.length;
      const min = Math.min(...slice), max = Math.max(...slice);
      const sd = Math.sqrt(slice.reduce((a, x) => a + (x - avg) ** 2, 0) / slice.length);
      rows.push({ m: m.id, w: "w" + Math.floor(i / CHUNK), n: slice.length, avg, min, max, sd });
    }
  });
  const recent = rows.slice(-12);
  document.getElementById("winTable").replaceChildren(table(
    [{ label: "Machine" }, { label: "Window" }, { label: "Count", num: true }, { label: "Avg cN", num: true }, { label: "Min", num: true }, { label: "Max", num: true }, { label: "σ", num: true }],
    recent.map((r) => [r.m, { html: `<span class="mono">${r.w}</span>` }, { num: true, html: r.n }, { num: true, html: r.avg.toFixed(1) }, { num: true, html: r.min.toFixed(0) }, { num: true, html: r.max.toFixed(0) }, { num: true, html: r.sd.toFixed(1) }])
  ));

  // throughput per window (bar)
  const perWin = {};
  rows.forEach((r) => (perWin[r.w] = (perWin[r.w] || 0) + r.n));
  const items = Object.entries(perWin).slice(-8).map(([w, v]) => ({ k: w, v, c: "var(--accent)" }));
  mount("winThroughput", bar(items, { h: 200, fmtV: (v) => fmt(v), fmtY: (v) => fmt(v) }));

  // late / out-of-order note
  document.getElementById("winMeta").innerHTML = `
    <div class="kv"><span>Window type</span><b>tumbling, 60 s</b></div>
    <div class="kv"><span>Watermark</span><b>event-time − 10 s</b></div>
    <div class="kv"><span>Late events</span><b>reassigned to window, flagged</b></div>
    <div class="kv"><span>Aggregates</span><b>count · avg · min · max · σ</b></div>
    <div class="tiny" style="margin-top:8px">Continuous aggregates refresh every window; downstream OEE reads the rollup, never the raw stream.</div>`;
}

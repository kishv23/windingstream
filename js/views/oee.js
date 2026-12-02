/** views/oee.js — OEE gauges, waterfall and the six big losses. */
import { MACHINES, oeeFor } from "../data/stream.js";
import { gauge, waterfall, bar } from "../lib/charts.js";
import { mount, pct, table } from "../lib/format.js";

let selected = null;

export function renderOee() {
  if (!selected) selected = MACHINES[0].id;

  // gauges row — one per machine, click to select
  const row = document.getElementById("oeeGauges");
  row.innerHTML = "";
  MACHINES.forEach((m) => {
    const o = oeeFor(m.id);
    const cell = document.createElement("button");
    cell.className = "gauge-cell" + (m.id === selected ? " sel" : "");
    cell.innerHTML = `<div class="tiny" style="margin-bottom:4px">${m.id}</div>`;
    cell.appendChild(gauge(o.oee, "OEE"));
    cell.onclick = () => { selected = m.id; renderOee(); };
    row.appendChild(cell);
  });

  const o = oeeFor(selected);
  document.getElementById("oeeTitle").textContent = `OEE breakdown — ${selected}`;
  mount("oeeWaterfall", waterfall(o.avail, o.perf, o.qual));

  // six big losses (indicative split)
  const losses = [
    { k: "Breakdowns", v: (1 - o.avail) * 55, c: "#f87171" },
    { k: "Setup/adj", v: (1 - o.avail) * 45, c: "#fb923c" },
    { k: "Minor stops", v: (1 - o.perf) * 50, c: "#fbbf24" },
    { k: "Speed loss", v: (1 - o.perf) * 50, c: "#facc15" },
    { k: "Defects", v: (1 - o.qual) * 60, c: "#38bdf8" },
    { k: "Rework", v: (1 - o.qual) * 40, c: "#22d3ee" },
  ].map((l) => ({ ...l, v: l.v * 100 }));
  mount("oeeLosses", bar(losses, { h: 220, fmtV: (v) => v.toFixed(1), fmtY: (v) => v.toFixed(0) }));

  // fleet table
  const rows = MACHINES.map((m) => {
    const x = oeeFor(m.id);
    const col = x.oee >= 0.75 ? "var(--ok)" : x.oee >= 0.6 ? "var(--warn)" : "var(--bad)";
    return [m.id, m.dept,
      { num: true, html: pct(x.avail * 100, 0) },
      { num: true, html: pct(x.perf * 100, 0) },
      { num: true, html: pct(x.qual * 100, 0) },
      { num: true, html: `<b style="color:${col}">${pct(x.oee * 100)}</b>` }];
  });
  document.getElementById("oeeTable").replaceChildren(
    table([{ label: "Machine" }, { label: "Dept" }, { label: "A", num: true }, { label: "P", num: true }, { label: "Q", num: true }, { label: "OEE", num: true }], rows)
  );
}

/** views/maintenance.js — predictive maintenance: health, RUL, vibration trend. */
import { MACHINES, buffer, healthFor } from "../data/stream.js";
import { line } from "../lib/charts.js";
import { fmt, mount, table } from "../lib/format.js";

let selected = null;

export function renderMaintenance() {
  if (!selected) {
    // default to the least-healthy machine (the one that's degrading)
    selected = MACHINES.map((m) => ({ id: m.id, h: healthFor(m.id).score })).sort((a, b) => a.h - b.h)[0].id;
  }

  const healths = MACHINES.map((m) => ({ m, h: healthFor(m.id) }));
  const atRisk = healths.filter((x) => x.h.score < 70).length;
  const soonest = healths.slice().sort((a, b) => a.h.rulHrs - b.h.rulHrs)[0];
  document.getElementById("pm_risk").textContent = atRisk;
  document.getElementById("pm_rul").textContent = soonest.h.rulHrs > 900 ? "—" : soonest.h.rulHrs.toFixed(0) + " h";
  document.getElementById("pm_worst").textContent = soonest.m.id;

  // selector buttons
  const sel = document.getElementById("pmSelect");
  sel.innerHTML = "";
  healths.forEach(({ m, h }) => {
    const b = document.createElement("button");
    b.className = "pm-chip" + (m.id === selected ? " sel" : "");
    const col = h.score < 60 ? "var(--bad)" : h.score < 80 ? "var(--warn)" : "var(--ok)";
    b.innerHTML = `${m.id} <b style="color:${col}">${h.score.toFixed(0)}</b>`;
    b.onclick = () => { selected = m.id; renderMaintenance(); };
    sel.appendChild(b);
  });

  const h = healthFor(selected);
  document.getElementById("pmTitle").textContent = `Vibration trend — ${selected}`;
  const vib = buffer(selected, "vibration");
  mount("pmChart", line([{ c: h.avgVib > 3 ? "var(--bad)" : "var(--accent)", pts: vib.slice(), w: 1.7 }], {
    h: 240, min: 0, dy: 2, fmtY: (v) => v.toFixed(1),
    hlines: [{ y: 2.8, c: "var(--warn)", lab: "warn 2.8" }, { y: 4.5, c: "var(--bad)", lab: "alarm 4.5 (ISO 10816)" }],
  }));

  // recommendation
  const rec = document.getElementById("pmRec");
  const trendDir = h.trend > 0.002 ? "rising" : h.trend < -0.002 ? "falling" : "stable";
  const action = h.rulHrs < 48 ? "Schedule spindle-bearing inspection this shift." :
    h.rulHrs < 200 ? "Plan bearing replacement at next changeover." : "No action — monitor.";
  rec.innerHTML = `
    <div class="kv"><span>Health score</span><b>${h.score.toFixed(0)} / 100</b></div>
    <div class="kv"><span>Avg vibration</span><b>${h.avgVib.toFixed(2)} mm/s</b></div>
    <div class="kv"><span>Trend</span><b>${trendDir}</b></div>
    <div class="kv"><span>Est. RUL to alarm</span><b>${h.rulHrs > 900 ? "—" : h.rulHrs.toFixed(0) + " h"}</b></div>
    <div class="rec-action">${action}</div>`;

  // fleet table
  const rows = healths.map(({ m, h }) => {
    const col = h.score < 60 ? "var(--bad)" : h.score < 80 ? "var(--warn)" : "var(--ok)";
    return [m.id, m.dept, { num: true, html: h.avgVib.toFixed(2) },
      { num: true, html: `<b style="color:${col}">${h.score.toFixed(0)}</b>` },
      { num: true, html: h.rulHrs > 900 ? "—" : h.rulHrs.toFixed(0) + " h" },
      { html: `<span class="tag ${h.score < 60 ? "t-bad" : h.score < 80 ? "t-warn" : "t-ok"}">${h.score < 60 ? "service" : h.score < 80 ? "watch" : "ok"}</span>` }];
  });
  document.getElementById("pmTable").replaceChildren(
    table([{ label: "Machine" }, { label: "Dept" }, { label: "Vib mm/s", num: true }, { label: "Health", num: true }, { label: "RUL", num: true }, { label: "Status" }], rows)
  );
}

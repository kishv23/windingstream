/** views/live.js — real-time fleet board: one live card per winding machine. */
import { MACHINES, buffer, getState, oeeFor, healthFor } from "../data/stream.js";
import { sparkline } from "../lib/charts.js";
import { fmt, pct } from "../lib/format.js";

export function renderLive() {
  // fleet KPIs
  const running = MACHINES.filter((m) => getState(m.id).running).length;
  const oees = MACHINES.map((m) => oeeFor(m.id).oee);
  const avgOee = oees.reduce((a, b) => a + b, 0) / oees.length;
  const totalLayers = MACHINES.reduce((a, m) => a + getState(m.id).layers, 0);
  document.getElementById("l_running").textContent = running + "/" + MACHINES.length;
  document.getElementById("l_oee").textContent = pct(avgOee * 100);
  document.getElementById("l_layers").textContent = fmt(totalLayers);
  const worst = MACHINES.map((m) => ({ id: m.id, h: healthFor(m.id).score })).sort((a, b) => a.h - b.h)[0];
  document.getElementById("l_health").textContent = worst.id + " · " + worst.h.toFixed(0);

  const grid = document.getElementById("liveGrid");
  grid.innerHTML = "";
  MACHINES.forEach((m) => {
    const st = getState(m.id);
    const oee = oeeFor(m.id);
    const h = healthFor(m.id);
    const last = (sig) => { const b = buffer(m.id, sig); return b.length ? b[b.length - 1].y : 0; };
    const vibCol = h.avgVib > 3.5 ? "var(--bad)" : h.avgVib > 2.5 ? "var(--warn)" : "var(--accent)";

    const card = document.createElement("div");
    card.className = "machine" + (st.running ? "" : " down");
    card.innerHTML = `
      <div class="m-head">
        <div><span class="m-id">${m.id}</span> <span class="tiny">${m.dept} · ${m.film}</span></div>
        <span class="m-status ${st.running ? "run" : "stop"}">${st.running ? "RUNNING" : "DOWN · " + (st.downReason || "")}</span>
      </div>
      <div class="m-signals">
        <div class="sig"><div class="sig-h"><span>Tension</span><b>${last("tension").toFixed(0)} cN</b></div><div class="spk" data-sig="tension"></div><div class="tiny">set ${m.tensionSet}</div></div>
        <div class="sig"><div class="sig-h"><span>Speed</span><b>${last("speed").toFixed(0)} m/min</b></div><div class="spk" data-sig="speed"></div><div class="tiny">set ${m.speedSet}</div></div>
        <div class="sig"><div class="sig-h"><span>Vibration</span><b style="color:${vibCol}">${last("vibration").toFixed(2)} mm/s</b></div><div class="spk" data-sig="vibration"></div><div class="tiny">health ${h.score.toFixed(0)}</div></div>
        <div class="sig"><div class="sig-h"><span>Film temp</span><b>${last("temp").toFixed(1)} °C</b></div><div class="spk" data-sig="temp"></div><div class="tiny">${last("humidity").toFixed(0)}%RH</div></div>
      </div>
      <div class="m-foot">
        <span>OEE <b style="color:${oee.oee >= 0.75 ? "var(--ok)" : oee.oee >= 0.6 ? "var(--warn)" : "var(--bad)"}">${pct(oee.oee * 100)}</b></span>
        <span>A ${pct(oee.avail * 100, 0)}</span><span>P ${pct(oee.perf * 100, 0)}</span><span>Q ${pct(oee.qual * 100, 0)}</span>
        <span class="tiny">${fmt(st.layers)} layers</span>
      </div>`;
    grid.appendChild(card);

    // draw sparklines
    card.querySelectorAll(".spk").forEach((node) => {
      const sig = node.dataset.sig;
      const col = sig === "vibration" ? vibCol : "var(--accent)";
      const band = sig === "tension" ? [m.tensionSet - 20, m.tensionSet + 20] : null;
      node.appendChild(sparkline(buffer(m.id, sig), col, { w: 210, h: 42, band }));
    });
  });
}

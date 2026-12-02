/** views/pipeline.js — the streaming ingestion architecture + throughput/lag. */
import { MACHINES, SIGNALS, stats } from "../data/stream.js";
import { line } from "../lib/charts.js";
import { fmt, mount, table } from "../lib/format.js";

const tputBuf = [];
const lagBuf = [];

const STAGES = [
  { ic: "⊚", cls: "l1", h: "Edge · sensors", m: () => MACHINES.length * SIGNALS.length + "", ml: "signals @ 0.5 Hz", note: "OPC-UA / Modbus tags" },
  { ic: "≋", cls: "l2", h: "MQTT broker", m: () => "line/+/telemetry", ml: "topic per machine", note: "QoS 1 · retained" },
  { ic: "⇶", cls: "l3", h: "Stream processor", m: () => "1s tumbling", ml: "parse · enrich · window", note: "exactly-once" },
  { ic: "▦", cls: "l4", h: "Time-series store", m: () => "winding_ts", ml: "hypertable · 30d", note: "1-min continuous aggregate" },
  { ic: "◎", cls: "l5", h: "Serving", m: () => "live · OEE · alerts", ml: "this board", note: "websocket push" },
];

export function renderPipeline() {
  const f = document.getElementById("flow");
  f.innerHTML = "";
  STAGES.forEach((st, i) => {
    const d = document.createElement("div");
    d.className = "stage";
    d.innerHTML = `<div class="st-h"><span class="ic ${st.cls}">${st.ic}</span>${st.h}</div>
      <div class="metric">${st.m()}</div><div class="ml">${st.ml}</div><div class="tiny" style="margin-top:9px">${st.note}</div>`;
    f.appendChild(d);
    if (i < STAGES.length - 1) { const a = document.createElement("div"); a.className = "arrow"; a.textContent = "→"; f.appendChild(a); }
  });

  const s = stats();
  const rate = MACHINES.length * SIGNALS.length; // msgs per tick
  document.getElementById("p_msgs").textContent = fmt(s.totalReadings);
  document.getElementById("p_rate").textContent = fmt(rate) + "/tick";
  document.getElementById("p_uptime").textContent = s.uptimeS.toFixed(0) + "s";
  document.getElementById("p_lag").textContent = (Math.random() * 40 + 20).toFixed(0) + " ms";
}

/** called on each stream tick to advance throughput/lag charts */
export function pipelineTick() {
  tputBuf.push({ y: MACHINES.length * SIGNALS.length + Math.round((Math.random() - 0.5) * 2) });
  lagBuf.push({ y: 20 + Math.random() * 45 });
  if (tputBuf.length > 60) { tputBuf.shift(); lagBuf.shift(); }
  if (document.getElementById("chTput") && document.getElementById("pipeline").classList.contains("active")) {
    mount("chTput", line([{ c: "var(--accent)", pts: tputBuf.slice(), w: 1.6 }], { h: 180, min: 0 }));
    mount("chLag", line([{ c: "var(--warn)", pts: lagBuf.slice(), w: 1.6 }], { h: 180, min: 0, hlines: [{ y: 100, c: "var(--bad)", lab: "SLA 100ms" }] }));
  }
}

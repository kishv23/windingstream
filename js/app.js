/**
 * app.js — bootstrap, live-stream driver and hash router for WindStream.
 * Starts the telemetry stream and re-renders the active live view each tick.
 */
import { start, stats } from "./data/stream.js";
import { fmt } from "./lib/format.js";
import { renderLive } from "./views/live.js";
import { renderPipeline, pipelineTick } from "./views/pipeline.js";
import { renderOee } from "./views/oee.js";
import { renderMaintenance } from "./views/maintenance.js";
import { renderWindows } from "./views/windows.js";
import { renderSchema } from "./views/schema.js";

const VIEWS = {
  live: renderLive,
  pipeline: renderPipeline,
  oee: renderOee,
  maint: renderMaintenance,
  windows: renderWindows,
  schema: renderSchema,
};
// views that should refresh on every stream tick
const LIVE = new Set(["live", "oee", "maint", "windows"]);
let current = "live";

function show(id) {
  if (!VIEWS[id]) id = "live";
  current = id;
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.s === id));
  document.querySelectorAll("section").forEach((s) => s.classList.toggle("active", s.id === id));
  VIEWS[id]();
  if (id === "pipeline") renderPipeline();
}

function onTick() {
  pipelineTick();
  if (LIVE.has(current)) VIEWS[current]();
  const s = stats();
  const el = document.getElementById("streamStat");
  if (el) el.textContent = "streaming · " + fmt(s.totalReadings) + " msgs";
}

function boot() {
  document.querySelectorAll(".tab").forEach((t) => (t.onclick = () => { location.hash = t.dataset.s; }));
  window.addEventListener("hashchange", () => show(location.hash.slice(1)));
  document.getElementById("footer").textContent =
    "WindStream · IoT winding-line telemetry → windowed aggregation → OEE + predictive maintenance · demo build";

  show(location.hash.slice(1) || "live");
  start(onTick, 2000); // 2s tick
}

document.addEventListener("DOMContentLoaded", boot);

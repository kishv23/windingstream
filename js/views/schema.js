/** views/schema.js — sensor topics, time-series schema, retention/lineage. */
import { MACHINES, SIGNALS } from "../data/stream.js";
import { table } from "../lib/format.js";

export function renderSchema() {
  document.getElementById("schLineage").innerHTML = `
    <span class="node l1">line/{machine}/telemetry (MQTT)</span> →
    <span class="node l2">raw_readings</span> →
    <span class="node l3">winding_ts (hypertable)</span> →
    <span class="node l4">ts_1min (continuous aggregate)</span> →
    <span class="node l5">oee_live · pred_maint</span><br>
    <span class="tiny">Raw at 0.5 Hz retained 30 d; 1-min rollups retained 1 y; OEE + health computed from the rollups.</span>`;

  const topics = MACHINES.map((m) =>
    [{ html: `<span class="mono">line/${m.id}/telemetry</span>` }, m.dept, m.film, { html: `<span class="mono tiny">${SIGNALS.join(", ")}</span>` }]
  );
  document.getElementById("schTopics").replaceChildren(
    table([{ label: "MQTT topic" }, { label: "Dept" }, { label: "Film" }, { label: "Signals" }], topics)
  );

  const cols = [
    ["ts", "timestamptz", "event time (sensor clock)"],
    ["machine_id", "text", "winding machine tag"],
    ["signal", "text", "tension | speed | temp | vibration | layers | humidity"],
    ["value", "double", "reading"],
    ["quality", "smallint", "OPC quality code"],
    ["ingest_ts", "timestamptz", "arrival time (for lag/watermark)"],
  ].map(([c, t, d]) => [{ html: `<span class="mono">${c}</span>` }, { html: `<span class="mono tiny">${t}</span>` }, { html: `<span class="tiny">${d}</span>` }]);
  document.getElementById("schCols").replaceChildren(
    table([{ label: "Column" }, { label: "Type" }, { label: "Meaning" }], cols)
  );
}

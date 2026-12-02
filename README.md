# WindStream — IoT Winding-Line Telemetry & Real-Time OEE

A **real-time IoT data pipeline** for film-capacitor **winding machines**. Sensor telemetry streams in, gets windowed into rollups, and drives **live OEE** and **predictive maintenance** — the streaming counterpart to the batch lakehouse (CapLake) and the traceability graph (TraceGraph).

> Live demo on Vercel. The telemetry stream runs entirely in your browser — open it and the numbers move.

---

## The idea

Winding is the first and most variation-sensitive step in making a film capacitor. Each machine carries sensors for **web tension**, **winding speed**, **film temperature**, **spindle vibration**, **layer count** and **humidity**. WindStream treats that fleet as a streaming source and builds the classic IoT data path on top of it:

```
edge sensors ─▶ MQTT broker ─▶ stream processor ─▶ time-series store ─▶ serving
 (0.5 Hz)       topic/machine    1s window, enrich    hypertable + 1-min     live OEE,
                                 exactly-once         continuous aggregate   alerts, PdM
```

## Features

| Tab | What it does |
|-----|--------------|
| **Live Line** | A card per machine with live sparklines (tension vs setpoint band, speed, vibration, temp), status, and rolling OEE — updates every 2 s |
| **Stream Pipeline** | The ingestion topology with live throughput, end-to-end lag vs SLA, and uptime |
| **OEE** | Availability × Performance × Quality gauges, the OEE **waterfall**, and the **six big losses** |
| **Predictive Maintenance** | Vibration trend vs ISO-10816 warn/alarm bands, health score, **RUL** forecast and a scheduled action |
| **Windows** | Tumbling 60-second aggregates (count/avg/min/max/σ) with watermark + late-data handling |
| **Topics & Schema** | MQTT topic map, the `winding_ts` time-series schema, and retention tiers |

Machine **WM-05** has a slowly rising spindle vibration, so the OEE and predictive-maintenance views have a real degradation to catch and forecast.

## Tech

- **Vanilla ES modules** — no framework, no bundler.
- **Live stream engine** (`js/data/stream.js`) — per-machine ring buffers, a tick loop, and pure functions for OEE and health/RUL.
- **Hand-rolled SVG** sparklines, gauges and an OEE **waterfall** (`js/lib/charts.js`).
- **Real-time rendering** — the active view re-renders on each stream tick; others render on demand.

## Layout

```
windingstream/
├── index.html
├── css/styles.css
├── js/
│   ├── app.js                # stream driver + hash router
│   ├── data/stream.js        # telemetry engine, OEE + health math
│   ├── lib/ charts.js  format.js
│   └── views/ live.js  pipeline.js  oee.js  maintenance.js  windows.js  schema.js
└── vercel.json
```

## Run / deploy

```bash
npx serve .                         # local  → http://localhost:3000
npm i -g vercel && vercel --prod    # → windingstream.vercel.app
```

## License

MIT © Kishorekumar

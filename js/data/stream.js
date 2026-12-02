/**
 * stream.js — live IoT telemetry engine for the winding line.
 *
 * Models a fleet of film-capacitor winding machines emitting sensor readings:
 *   web_tension (cN)   speed (m/min)   film_temp (°C)
 *   vibration (mm/s)   layers (count)  humidity (%RH)
 *
 * It is a real-time source: call start(onTick) and it emits a fresh reading per
 * machine on an interval, maintaining a ring buffer per signal so the views can
 * draw live sparklines and compute windowed aggregates and OEE.
 *
 * One machine (WM-05) has a slowly rising spindle vibration so the predictive-
 * maintenance view has a real degradation to catch and forecast.
 */

function makeRng(seed) { let a = seed >>> 0; return () => ((a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296); }
const rng = makeRng(913795);
function gauss(m, sd) { let u = 0, v = 0; while (!u) u = rng(); while (!v) v = rng(); return m + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

export const MACHINES = [
  { id: "WM-02", dept: "LVAC", film: "PPZRV 100/8", tensionSet: 320, speedSet: 480 },
  { id: "WM-03", dept: "LVAC", film: "PPZRV 90/10", tensionSet: 300, speedSet: 450 },
  { id: "WM-05", dept: "PECR", film: "PSP 960", tensionSet: 340, speedSet: 520 },
  { id: "WM-07", dept: "PECR", film: "PPZRV 100/8", tensionSet: 320, speedSet: 500 },
  { id: "WM-09", dept: "LVAC", film: "PPZRV 90/10", tensionSet: 310, speedSet: 460 },
];

export const SIGNALS = ["tension", "speed", "temp", "vibration", "layers", "humidity"];
const BUF = 90; // ring-buffer length (readings kept per signal)

// per-machine runtime state
const state = {};
MACHINES.forEach((m, i) => {
  state[m.id] = {
    buffers: Object.fromEntries(SIGNALS.map((s) => [s, []])),
    running: !(i === 3 && false),
    vibBase: m.id === "WM-05" ? 2.3 : 1.0 + rng() * 0.3, // WM-05 already elevated and climbing
    layers: 0,
    tick: 0,
    oee: { avail: 0, perf: 0, qual: 0 },
    downReason: null,
  };
});

let timer = null;
let totalReadings = 0;
const startedAt = Date.now();

function reading(m) {
  const st = state[m.id];
  st.tick++;
  // occasional micro-stops (availability losses)
  if (st.running && rng() < 0.012) { st.running = false; st.downReason = pick(["film splice", "web break", "no material", "operator"]); st.downFor = 3 + Math.floor(rng() * 6); }
  if (!st.running) { st.downFor--; if (st.downFor <= 0) st.running = true, (st.downReason = null); }

  // WM-05 bearing vibration rises over the session (degradation case)
  if (m.id === "WM-05") st.vibBase += 0.010;

  const running = st.running;
  const speed = running ? Math.max(0, gauss(m.speedSet, 14)) : 0;
  const tension = running ? gauss(m.tensionSet, 9) : gauss(0, 2);
  const temp = gauss(26 + (running ? 4 : 0), 0.8);
  const vibration = Math.max(0.2, gauss(st.vibBase + (running ? 0.4 : 0), 0.12));
  if (running) st.layers += Math.round(speed / 60);
  const humidity = gauss(44, 2);

  const r = { ts: Date.now(), tension, speed, temp, vibration, layers: st.layers, humidity, running };
  SIGNALS.forEach((s) => {
    const b = st.buffers[s];
    b.push({ ts: r.ts, y: r[s] });
    if (b.length > BUF) b.shift();
  });
  totalReadings++;
  return r;
}

function pick(a) { return a[Math.floor(rng() * a.length)]; }

/** compute OEE for a machine from its recent buffers */
export function oeeFor(id) {
  const st = state[id];
  const m = MACHINES.find((x) => x.id === id);
  const spd = st.buffers.speed;
  if (!spd.length) return { avail: 0, perf: 0, qual: 0, oee: 0 };
  const runFrac = spd.filter((p) => p.y > 5).length / spd.length;        // availability
  const avgSpeed = spd.filter((p) => p.y > 5).reduce((a, b) => a + b.y, 0) / Math.max(1, spd.filter((p) => p.y > 5).length);
  const perf = Math.min(1, avgSpeed / m.speedSet);                        // performance
  // quality proxy: tension stability + vibration health
  const vib = st.buffers.vibration;
  const avgVib = vib.reduce((a, b) => a + b.y, 0) / vib.length;
  const qual = Math.max(0.8, Math.min(1, 1 - Math.max(0, avgVib - 1.8) * 0.06));
  const avail = runFrac;
  st.oee = { avail, perf, qual };
  return { avail, perf, qual, oee: avail * perf * qual };
}

/** health score 0–100 and a simple RUL estimate from vibration trend */
export function healthFor(id) {
  const st = state[id];
  const vib = st.buffers.vibration;
  if (vib.length < 5) return { score: 100, rulHrs: 999, trend: 0, avgVib: 0 };
  const avgVib = vib.reduce((a, b) => a + b.y, 0) / vib.length;
  // slope over the buffer
  const n = vib.length;
  const xs = vib.map((_, i) => i), ys = vib.map((p) => p.y);
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const ALARM = 4.5; // mm/s ISO 10816 alarm band (indicative)
  const perTick = slope;
  const rulTicks = perTick > 1e-4 ? (ALARM - avgVib) / perTick : 9999;
  const rulHrs = Math.max(0, (rulTicks * 2) / 60); // ~2s/tick → hours (demo scale)
  const score = Math.max(0, Math.min(100, 100 - Math.max(0, avgVib - 1.2) * 22));
  return { score, rulHrs, trend: slope, avgVib };
}

export function getState(id) { return state[id]; }
export function buffer(id, sig) { return state[id].buffers[sig]; }
export function stats() { return { totalReadings, startedAt, uptimeS: (Date.now() - startedAt) / 1000 }; }

/** start the stream; onTick(readings[]) fires every `ms` */
export function start(onTick, ms = 2000) {
  // prime the buffers so charts aren't empty on first paint
  for (let i = 0; i < 30; i++) MACHINES.forEach((m) => reading(m));
  const fire = () => { const rs = MACHINES.map((m) => ({ id: m.id, ...reading(m) })); onTick && onTick(rs); };
  fire();
  timer = setInterval(fire, ms);
  return () => clearInterval(timer);
}
export function stop() { if (timer) clearInterval(timer); }

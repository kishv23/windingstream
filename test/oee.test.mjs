/**
 * Unit tests for the streaming engine: OEE bounds, health scoring, buffers.
 * No dependencies — run with: node --test
 */
import test from "node:test";
import assert from "node:assert/strict";
import { start, stop, MACHINES, SIGNALS, oeeFor, healthFor, buffer } from "../js/data/stream.js";

// prime the stream synchronously (start() seeds 30 readings before the timer)
const stopFn = start(() => {}, 100000);
stop();

test("every machine has primed ring buffers for all signals", () => {
  for (const m of MACHINES) for (const s of SIGNALS) {
    assert.ok(buffer(m.id, s).length > 0, `${m.id}/${s} should have readings`);
  }
});

test("OEE and its factors are all within [0,1]", () => {
  for (const m of MACHINES) {
    const o = oeeFor(m.id);
    for (const k of ["avail", "perf", "qual", "oee"]) {
      assert.ok(o[k] >= 0 && o[k] <= 1, `${m.id}.${k}=${o[k]} out of range`);
    }
    assert.ok(Math.abs(o.oee - o.avail * o.perf * o.qual) < 1e-9, "OEE must equal A*P*Q");
  }
});

test("health score is 0..100 and RUL is non-negative", () => {
  for (const m of MACHINES) {
    const h = healthFor(m.id);
    assert.ok(h.score >= 0 && h.score <= 100, "health in range");
    assert.ok(h.rulHrs >= 0, "RUL non-negative");
  }
});

test("WM-05 trends the least healthy of the fleet (seeded degradation)", () => {
  // advance the stream a bit more to let WM-05's vibration climb
  start(() => {}, 100000); stop();
  const scores = MACHINES.map((m) => ({ id: m.id, s: healthFor(m.id).score }));
  const worst = scores.sort((a, b) => a.s - b.s)[0];
  assert.equal(worst.id, "WM-05", "WM-05 should be the degradation case");
});

/** charts.js — dependency-free SVG kit: sparkline, line, bar, gauge, waterfall. */
const NS = "http://www.w3.org/2000/svg";
const el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const text = (x, y, s, fill, anchor = "middle", size = 11, w = 400) => {
  const e = el("text", { x, y, fill, "text-anchor": anchor, "font-size": size, "font-weight": w, "font-family": "var(--mono)" });
  e.textContent = s; return e;
};
function svg(w, h) { const s = el("svg", { viewBox: `0 0 ${w} ${h}`, width: "100%" }); s.style.display = "block"; s.style.maxHeight = h + "px"; return s; }

/** compact sparkline for live tiles */
export function sparkline(pts, color, opts = {}) {
  const W = opts.w || 240, H = opts.h || 48, pad = 4;
  const s = svg(W, H);
  if (!pts.length) return s;
  const ys = pts.map((p) => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (opts.min != null) min = opts.min;
  if (opts.max != null) max = opts.max;
  const r = (max - min) || 1;
  const X = (i) => pad + (W - 2 * pad) * (pts.length <= 1 ? 0 : i / (pts.length - 1));
  const Y = (v) => pad + (H - 2 * pad) * (1 - (v - min) / r);
  if (opts.band) { // setpoint band
    const yb = Y(opts.band[1]), yt = Y(opts.band[0]);
    s.appendChild(el("rect", { x: pad, y: Math.min(yt, yb), width: W - 2 * pad, height: Math.abs(yb - yt), fill: color, opacity: 0.07 }));
  }
  let d = "";
  pts.forEach((p, i) => (d += (i ? "L" : "M") + X(i) + " " + Y(p.y) + " "));
  s.appendChild(el("path", { d, fill: "none", stroke: color, "stroke-width": 1.6, "stroke-linejoin": "round" }));
  s.appendChild(el("circle", { cx: X(pts.length - 1), cy: Y(pts[pts.length - 1].y), r: 2.6, fill: color }));
  return s;
}

/** full line chart with optional reference lines */
export function line(series, opts = {}) {
  const W = opts.w || 740, H = opts.h || 240, pad = { l: 48, r: 14, t: 12, b: 24 };
  const s = svg(W, H);
  const all = []; series.forEach((se) => se.pts.forEach((p) => all.push(p.y)));
  (opts.hlines || []).forEach((h) => all.push(h.y));
  let min = opts.min != null ? opts.min : Math.min(...all);
  let max = opts.max != null ? opts.max : Math.max(...all);
  const r = (max - min) || 1; min -= r * 0.08; max += r * 0.08;
  const n = Math.max(...series.map((se) => se.pts.length));
  const X = (i) => pad.l + (W - pad.l - pad.r) * (n <= 1 ? 0 : i / (n - 1));
  const Y = (v) => pad.t + (H - pad.t - pad.b) * (1 - (v - min) / (max - min));
  for (let g = 0; g <= 4; g++) { const v = min + (max - min) * g / 4, y = Y(v);
    s.appendChild(el("line", { x1: pad.l, x2: W - pad.r, y1: y, y2: y, stroke: "#1b2740" }));
    s.appendChild(text(pad.l - 6, y + 3, opts.fmtY ? opts.fmtY(v) : v.toFixed(opts.dy || 0), "#5b6b86", "end", 10)); }
  (opts.hlines || []).forEach((h) => { const y = Y(h.y);
    s.appendChild(el("line", { x1: pad.l, x2: W - pad.r, y1: y, y2: y, stroke: h.c, "stroke-width": 1.2, "stroke-dasharray": h.dash || "5 4" }));
    if (h.lab) s.appendChild(text(W - pad.r - 2, y - 4, h.lab, h.c, "end", 9.5)); });
  series.forEach((se) => { let d = ""; se.pts.forEach((p, i) => (d += (i ? "L" : "M") + X(i) + " " + Y(p.y) + " "));
    s.appendChild(el("path", { d, fill: "none", stroke: se.c, "stroke-width": se.w || 1.7, "stroke-linejoin": "round" }));
    if (se.dots) se.pts.forEach((p, i) => s.appendChild(el("circle", { cx: X(i), cy: Y(p.y), r: p.bad ? 3.2 : 1.8, fill: p.bad ? "#f87171" : se.c }))); });
  return s;
}

export function bar(items, opts = {}) {
  const W = opts.w || 740, H = opts.h || 240, pad = { l: 44, r: 14, t: 12, b: 42 };
  const s = svg(W, H);
  const max = opts.max || Math.max(...items.map((i) => i.v)) * 1.12;
  const bw = (W - pad.l - pad.r) / items.length;
  for (let g = 0; g <= 4; g++) { const v = max * g / 4, y = pad.t + (H - pad.t - pad.b) * (1 - g / 4);
    s.appendChild(el("line", { x1: pad.l, x2: W - pad.r, y1: y, y2: y, stroke: "#1b2740" }));
    s.appendChild(text(pad.l - 6, y + 3, opts.fmtY ? opts.fmtY(v) : v.toFixed(0), "#5b6b86", "end", 10)); }
  items.forEach((it, i) => { const h = (H - pad.t - pad.b) * (it.v / max), x = pad.l + bw * i + bw * 0.2, y = H - pad.b - h, w = bw * 0.6;
    s.appendChild(el("rect", { x, y, width: w, height: Math.max(0, h), rx: 4, fill: it.c || "var(--accent)" }));
    s.appendChild(text(x + w / 2, y - 5, opts.fmtV ? opts.fmtV(it.v) : it.v.toFixed(0), it.c || "#22d3ee", "middle", 10.5, 600));
    s.appendChild(text(x + w / 2, H - pad.b + 15, it.k, "#94a3b8", "middle", 10.5));
    if (it.k2) s.appendChild(text(x + w / 2, H - pad.b + 28, it.k2, "#5b6b86", "middle", 9)); });
  return s;
}

/** half-circle gauge, value as a percentage 0..1 */
export function gauge(frac, label, opts = {}) {
  const W = 150, H = 98, s = svg(W, H), cx = 75, cy = 86, r = 60, a0 = Math.PI, a1 = 0;
  const f = Math.max(0, Math.min(1, frac));
  const arc = (f0, f1, c, w) => { const b = a0 + (a1 - a0) * f0, e = a0 + (a1 - a0) * f1;
    return el("path", { d: `M ${cx + r * Math.cos(b)} ${cy + r * Math.sin(b)} A ${r} ${r} 0 0 1 ${cx + r * Math.cos(e)} ${cy + r * Math.sin(e)}`, fill: "none", stroke: c, "stroke-width": 9, "stroke-linecap": "round" }); };
  s.appendChild(arc(0, 1, "#1b2740", 9));
  const col = opts.color || (f >= 0.85 ? "#34d399" : f >= 0.65 ? "#fbbf24" : "#f87171");
  s.appendChild(arc(0, f, col, 9));
  s.appendChild(text(cx, cy - 8, (f * 100).toFixed(1) + "%", col, "middle", 20, 700));
  s.appendChild(text(cx, cy + 8, label, "#94a3b8", "middle", 9.5));
  return s;
}

/** OEE waterfall: 100% → availability → performance → quality → OEE */
export function waterfall(avail, perf, qual) {
  const W = 740, H = 240, pad = { l: 36, r: 14, t: 16, b: 40 };
  const s = svg(W, H);
  const steps = [
    { k: "Ideal", top: 1, bot: 1, c: "#334155" },
    { k: "Availability", top: 1, bot: avail, c: "#f87171", loss: 1 - avail },
    { k: "Performance", top: avail, bot: avail * perf, c: "#fbbf24", loss: avail * (1 - perf) },
    { k: "Quality", top: avail * perf, bot: avail * perf * qual, c: "#38bdf8", loss: avail * perf * (1 - qual) },
    { k: "OEE", top: 0, bot: avail * perf * qual, c: "#34d399", solid: true },
  ];
  const bw = (W - pad.l - pad.r) / steps.length;
  const Y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v);
  for (let g = 0; g <= 4; g++) { const v = g / 4, y = Y(v);
    s.appendChild(el("line", { x1: pad.l, x2: W - pad.r, y1: y, y2: y, stroke: "#1b2740" }));
    s.appendChild(text(pad.l - 6, y + 3, (v * 100).toFixed(0), "#5b6b86", "end", 10)); }
  steps.forEach((st, i) => { const x = pad.l + bw * i + bw * 0.2, w = bw * 0.6;
    const yTop = Y(st.solid ? st.bot : st.top), yBot = Y(st.bot);
    s.appendChild(el("rect", { x, y: Math.min(yTop, yBot), width: w, height: Math.max(2, Math.abs(yBot - yTop)), rx: 3, fill: st.c, opacity: st.solid || i === 0 ? 0.9 : 0.5 }));
    if (st.loss) { s.appendChild(el("rect", { x, y: Y(st.top), width: w, height: Y(st.bot) - Y(st.top), rx: 3, fill: st.c, opacity: 0.9 }));
      s.appendChild(text(x + w / 2, Y(st.bot) - 4, "−" + (st.loss * 100).toFixed(1), st.c, "middle", 9.5, 600)); }
    s.appendChild(text(x + w / 2, H - pad.b + 15, st.k, "#94a3b8", "middle", 9.5));
    if (st.solid) s.appendChild(text(x + w / 2, Y(st.bot) - 6, (st.bot * 100).toFixed(1) + "%", st.c, "middle", 11, 700)); });
  return s;
}

/** format.js — shared formatting + DOM helpers. */
export const fmt = (n, d = 0) =>
  Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export const pct = (n, d = 1) => fmt(n, d) + "%";

export function mount(id, node) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = "";
  el.appendChild(node);
}

export function table(headers, rows) {
  const t = document.createElement("table");
  const thead = headers.map((h) => `<th class="${h.num ? "num" : ""}">${h.label ?? h}</th>`).join("");
  const body = rows
    .map((r) => "<tr>" + r.map((c) => `<td class="${c && c.num ? "num" : ""}">${c && c.html !== undefined ? c.html : c}</td>`).join("") + "</tr>")
    .join("");
  t.innerHTML = `<tr>${thead}</tr>${body}`;
  return t;
}

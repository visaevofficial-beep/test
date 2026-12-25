/* Тригонометрия и кнопки «копировать / вставить» у полей ввода */
(() => {
"use strict";
const $ = id => document.getElementById(id), PI = Math.PI, core = MC.make();
const num = v => !isFinite(v) ? "не определён" : String(+v.toFixed(4) || 0).replace(".", ",").replace("-", "−");
const val = (s, x) => { try { const env = core.env(); if (x !== undefined) env.x = x; core.setDeg(false); const v = core.exec(s, env).v; return typeof v === "number" ? v : NaN; } catch (e) { return NaN; } };
const tex = (el, s) => window.katex ? katex.render(s, el, { throwOnError: false }) : (el.textContent = s);

document.querySelectorAll("#tools [data-tex]").forEach(el => tex(el, el.dataset.tex));
document.querySelectorAll("#tools .graph-param label").forEach(l => tex(l, l.textContent.replace("x₁", "x_1").replace("x₂", "x_2")));

/* ── копировать / вставить ── */
const SKIP = ".mx-grid input,.mx-size input,.mx-name";
const ICONS = { copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/>', paste: '<path d="M9 5H6v16h12V5h-3M9 3h6v4H9z"/>', clear: '<path d="M19 3l-7 7M9 9l6 6M9 9c-1 3-3 4-6 5l7 7c1-3 2-5 5-6M6 17l3-2M9 20l2-3"/>' };
const addIO = input => {
  if (input.closest(".io") || input.matches(SKIP)) return;
  const w = document.createElement("span"), focused = document.activeElement === input;
  w.className = "io"; input.before(w); w.append(input);
  for (const [k, label] of [["copy", "Копировать"], ["paste", "Вставить"], ["clear", "Очистить поле"]]) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "io-btn"; b.title = label; b.setAttribute("aria-label", label);
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
    b.addEventListener("pointerdown", e => e.preventDefault());
    b.addEventListener("click", async () => {
      let ok = true;
      try {
        if (k === "copy") await navigator.clipboard.writeText(input.value);
        else {
          input.value = k === "clear" ? "" : (await navigator.clipboard.readText()).trim();
          input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true }));
        }
      } catch (e) { ok = false; }
      b.classList.add(ok ? "is-ok" : "is-bad"); setTimeout(() => b.classList.remove("is-ok", "is-bad"), 900);
    });
    w.append(b);
  }
  if (focused) input.focus();
};
const section = $("tools");
const scan = () => section.querySelectorAll("input[type=text],input[type=number]").forEach(addIO);
scan(); new MutationObserver(scan).observe(section, { childList: true, subtree: true });

/* ── ползунки значений ── */
const slid = (id, v, lo = -10, hi = 10, step = .1) => {      // выставить ползунок; границы растут вместе со значением
  const r = $(id + "-r"), span = hi - lo;
  while (v < lo) lo -= span / 2; while (v > hi) hi += span / 2;
  r.min = lo; r.max = hi; r.step = step; r.value = v;
};

/* ── общий холст ── */
const stage = (id, draw) => {
  const c = $(id), l = c.closest(".graph-layout"), p = l.querySelector(".graph-panel"), g = c.getContext("2d");
  const o = { c, g, W: 0, H: 0 };
  o.draw = () => {
    const r = c.getBoundingClientRect(); if (!r.width) return;
    const d = devicePixelRatio || 1;
    c.width = r.width * d; c.height = r.height * d; g.setTransform(d, 0, 0, d, 0, 0);
    o.W = r.width - (window.PANEL_INSET ? PANEL_INSET(c) : 0); o.H = r.height; o.full = r.width;
    if (l.classList.contains("is-full") && innerWidth <= 1000) o.H = Math.max(160, p.getBoundingClientRect().top - r.top - 22);
    const css = getComputedStyle(c), v = n => css.getPropertyValue(n).trim();
    g.font = "700 12px font2,system-ui,sans-serif"; g.lineCap = "round";
    draw({ ink: v("--ink"), muted: v("--muted"), line: v("--line"), accent: v("--accent") });
  };
  o.line = (x1, y1, x2, y2, col, w = 1, dash = []) => { g.beginPath(); g.setLineDash(dash); g.strokeStyle = col; g.lineWidth = w; g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); };
  o.dot = (x, y, col, r = 6) => { g.beginPath(); g.fillStyle = col; g.arc(x, y, r, 0, 2 * PI); g.fill(); };
  o.text = (s, x, y, col) => { g.fillStyle = col; g.fillText(s, x, y); };
  o.at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const ro = new ResizeObserver(o.draw); ro.observe(c); ro.observe(p);
  document.addEventListener("themechange", o.draw);
  return o;
};

/* ── тригонометрия ── */
let t = PI / 3, deg = false;
const piText = a => { const k = Math.round(a / PI * 12); if (Math.abs(a - k * PI / 12) > 1e-9) return null; if (!k) return "0"; let n = Math.abs(k), d = 12; for (const q of [2, 2, 3]) if (n % q === 0 && d % q === 0) { n /= q; d /= q; } const top = (n > 1 ? n : "") + "\\pi"; return (k < 0 ? "-" : "") + (d > 1 ? "\\frac{" + top + "}{" + d + "}" : top); };
const angle = a => { if (deg) return +(a * 180 / PI).toFixed(2) + "^{\\circ}"; return piText(a) ?? a.toFixed(3); };
const EXACT = [[0, "0"], [.5, "\\frac{1}{2}"], [Math.SQRT1_2, "\\frac{\\sqrt{2}}{2}"], [Math.sqrt(3) / 2, "\\frac{\\sqrt{3}}{2}"], [1, "1"], [Math.sqrt(3) / 3, "\\frac{\\sqrt{3}}{3}"], [Math.sqrt(3), "\\sqrt{3}"]];
const dec = v => num(v).replace("−", "-").replace(",", "{,}");
const show = v => { const e = EXACT.find(x => Math.abs(Math.abs(v) - x[0]) < 1e-9); return !isFinite(v) ? "\\text{не определён}" : !e ? dec(v) : (v < 0 && e[0] ? "-" : "") + e[1]; };
const tr = stage("tr", k => {
  const { g } = tr, R = Math.max(40, Math.min(tr.W, tr.H) * .34), x0 = tr.W / 2, y0 = tr.H / 2 + 12;
  tr.R = R; tr.x0 = x0; tr.y0 = y0;
  const X = x => x0 + x * R, Y = y => y0 - y * R, c = Math.cos(t), s = Math.sin(t);
  tr.line(0, y0, tr.W, y0, k.muted); tr.line(x0, 0, x0, tr.H, k.muted);
  g.beginPath(); g.strokeStyle = k.ink; g.lineWidth = 2; g.arc(x0, y0, R, 0, 2 * PI); g.stroke();
  tr.text("1", X(1) + 5, y0 + 15, k.muted); tr.text("1", x0 + 5, Y(1) - 6, k.muted);
  tr.line(X(1), 0, X(1), tr.H, k.line, 1, [4, 4]); tr.line(0, Y(1), tr.W, Y(1), k.line, 1, [4, 4]);
  if (Math.abs(c) > 1e-9) { const y = s / c; tr.line(x0, y0, X(1), Y(y), k.muted, 1, [3, 4]); tr.line(X(1), y0, X(1), Y(y), "#a855f7", 3); tr.text("tg", X(1) + 6, Y(y / 2), "#a855f7"); }
  if (Math.abs(s) > 1e-9) { const x = c / s; tr.line(x0, y0, X(x), Y(1), k.muted, 1, [3, 4]); tr.line(x0, Y(1), X(x), Y(1), "#10b981", 3); tr.text("ctg", X(x / 2) - 8, Y(1) - 8, "#10b981"); }
  // дуга угла; после полного оборота уходит спиралью
  const sign = t < 0 ? "#ef4444" : "#3b82f6";
  g.beginPath(); g.strokeStyle = sign; g.lineWidth = 3;
  const n = Math.min(600, Math.ceil(Math.abs(t) * 20) + 1);
  for (let i = 0; i <= n; i++) { const a = t * i / n, r = R * Math.min(.45, .18 + Math.abs(a) * .012); g.lineTo(x0 + r * Math.cos(a), y0 - r * Math.sin(a)); }
  g.stroke();
  tr.line(x0, y0, X(c), Y(s), sign, 3);
  tr.line(x0, y0, X(c), y0, "#14b8a6", 4); tr.line(X(c), y0, X(c), Y(s), "#f59e0b", 4);
  tr.dot(X(c), Y(s), sign, 8);
  tr.text("cos", (x0 + X(c)) / 2 - 10, y0 + 16, "#14b8a6"); tr.text("sin", X(c) + 7, (y0 + Y(s)) / 2, "#f59e0b");
});
const trig = (a, typed) => {
  t = a;
  if (!typed) $("tr-t").value = deg ? String(+(t * 180 / PI).toFixed(2)) : piText(t) || String(+t.toFixed(4));
  const c = Math.cos(t), s = Math.sin(t), tg = Math.abs(c) < 1e-9 ? NaN : s / c, ctg = Math.abs(s) < 1e-9 ? NaN : c / s;
  const r = $("tr-t-r"); r.min = -24; r.max = 24; r.step = .01; r.value = t / (PI / 12);   // от −2π до 2π, деление — π/12
  [["cos", c], ["sin", s], ["tg", tg], ["ctg", ctg]].forEach(([n, v]) => tex($("tr-" + n), show(v)));
  tr.draw();
};
$("tr-t").addEventListener("input", e => { const v = val(e.target.value); e.target.classList.toggle("is-bad", !isFinite(v)); if (isFinite(v)) trig(deg ? v * PI / 180 : v, true); });
let byKey = false;   // стрелками клавиатуры ползунок идёт без прилипания, иначе с него не сойти
$("tr-t-r").addEventListener("keydown", () => { byKey = true; });
$("tr-t-r").addEventListener("pointerdown", () => { byKey = false; });
$("tr-t-r").addEventListener("input", e => {
  const v = +e.target.value, k = Math.round(v);
  trig((!byKey && Math.abs(v - k) < .2 ? k : v) * PI / 12);
});
let turning = false;
const turn = e => {
  const [x, y] = tr.at(e); let a = Math.atan2(tr.y0 - y, x - tr.x0);
  a = t + Math.atan2(Math.sin(a - t), Math.cos(a - t));
  const near = Math.round(a / (PI / 12)) * PI / 12; trig(Math.abs(a - near) < .04 ? near : a);
};
tr.c.addEventListener("pointerdown", e => { turning = true; tr.c.setPointerCapture(e.pointerId); turn(e); });
tr.c.addEventListener("pointermove", e => turning && turn(e));
["pointerup", "pointercancel"].forEach(n => tr.c.addEventListener(n, () => turning = false));
tr.c.addEventListener("keydown", e => { const d = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); trig(t + d * PI / 12); } });
document.querySelectorAll("[data-add]").forEach(b => b.addEventListener("click", () => trig(t + +b.dataset.add * (deg ? PI / 2 : PI))));
document.querySelectorAll("[data-t]").forEach(b => b.addEventListener("click", () => trig(+b.dataset.t * PI / 12)));
document.querySelectorAll("[data-u]").forEach(b => b.addEventListener("click", () => {
  deg = b.dataset.u === "deg";
  document.querySelectorAll("[data-u]").forEach(x => { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", x === b); });
  document.querySelectorAll("[data-add]").forEach(x => { const s = +x.dataset.add < 0 ? "-" : "+"; x.dataset.tex = s + (deg ? "180^\\circ" : "2\\pi"); x.textContent = s + (deg ? "180°" : "2π"); if (window.katex) katex.render(x.dataset.tex, x); });
  document.querySelectorAll("[data-t]").forEach(x => { x.dataset.rad ||= x.dataset.tex; x.rad ||= x.textContent; const d = +x.dataset.t * 15; x.dataset.tex = deg ? d + "^\\circ" : x.dataset.rad; x.textContent = deg ? d + "°" : x.rad; if (window.katex) katex.render(x.dataset.tex, x); });
  trig(t);
}));
 

trig(t);
})();

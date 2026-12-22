/* Тригонометрия, мат. анализ и кнопки «копировать / вставить» у полей ввода */
(() => {
"use strict";
const $ = id => document.getElementById(id), PI = Math.PI, core = MC.make();
const num = v => !isFinite(v) ? "не определён" : String(+v.toFixed(4) || 0).replace(".", ",").replace("-", "−");
const val = (s, x) => { try { const env = core.env(); if (x !== undefined) env.x = x; core.setDeg(false); const v = core.exec(s, env).v; return typeof v === "number" ? v : NaN; } catch (e) { return NaN; } };
const tex = (el, s) => window.katex ? katex.render(s, el, { throwOnError: false }) : (el.textContent = s);

/* ── копировать / вставить ── */
const SKIP = ".mx-grid input,.mx-size input,.mx-name";
const ICONS = { copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/>', paste: '<path d="M9 5H6v16h12V5h-3M9 3h6v4H9z"/>' };
const addIO = input => {
  if (input.closest(".io") || input.matches(SKIP)) return;
  const w = document.createElement("span"), focused = document.activeElement === input;
  w.className = "io"; input.before(w); w.append(input);
  for (const [k, label] of [["copy", "Копировать"], ["paste", "Вставить"]]) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "io-btn"; b.title = label; b.setAttribute("aria-label", label);
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
    b.addEventListener("pointerdown", e => e.preventDefault());
    b.addEventListener("click", async () => {
      let ok = true;
      try {
        if (k === "copy") await navigator.clipboard.writeText(input.value);
        else {
          input.value = (await navigator.clipboard.readText()).trim();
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

/* ── LaTeX под полями и ползунки значений ── */
const texUpd = [], texAll = () => texUpd.forEach(u => u());
for (const id of ["tr-t", "tr-val", "an-f", "an-x", "an-a", "an-b"]) {
  const input = $(id), box = document.createElement("div"), host = input.closest(".graph-param,.st-eq"), field = input.closest(".st-field");
  box.className = "eq-tex"; box.hidden = true;
  if (host) host.append(box); else field.after(box);
  if (window.TEX) texUpd.push(TEX.watch(input, box));
}
const slid = (id, v, lo = -10, hi = 10, step = .1) => {      // выставить ползунок; границы растут вместе со значением
  const r = $(id + "-r"), span = hi - lo;
  while (v < lo) lo -= span / 2; while (v > hi) hi += span / 2;
  r.min = lo; r.max = hi; r.step = step; r.value = v;
};

/* ── производная формулой ── */
const derive = src => {
  const N = v => ({ t: "n", v }), isN = (n, v) => n.t === "n" && n.v === v, B = (o, a, b) => ({ t: "b", o, a, b }), C = (s, a) => ({ t: "c", s, a: [a] });
  const neg = a => isN(a, 0) ? a : a.t === "n" ? N(-a.v) : a.t === "u" ? a.a : { t: "u", a };
  const add = (a, b) => isN(a, 0) ? b : isN(b, 0) ? a : b.t === "u" ? B("-", a, b.a) : B("+", a, b);
  const sub = (a, b) => isN(b, 0) ? a : isN(a, 0) ? neg(b) : a.t === "n" && b.t === "n" ? N(a.v - b.v) : B("-", a, b);
  const mul = (a, b) => isN(a, 0) || isN(b, 0) ? N(0) : isN(a, 1) ? b : isN(b, 1) ? a : a.t === "b" && a.o === "/" ? div(mul(a.a, b), a.b) : b.t === "b" && b.o === "/" ? div(mul(a, b.a), b.b) : a.t === "u" ? neg(mul(a.a, b)) : b.t === "u" ? neg(mul(a, b.a)) : a.t === "n" && b.t === "n" ? N(a.v * b.v) : b.t === "n" ? mul(b, a) : B("*", a, b);
  const div = (a, b) => isN(a, 0) ? a : isN(b, 1) ? a : a.t === "u" ? neg(div(a.a, b)) : B("/", a, b);
  const pow = (a, b) => isN(b, 1) ? a : isN(b, 0) ? N(1) : B("^", a, b);
  const has = n => n.t === "i" ? !["pi", "e", "tau", "a", "b", "c"].includes(n.s) : n.t === "u" || n.t === "p" ? has(n.a) : n.t === "b" ? has(n.a) || has(n.b) : n.t === "c" ? n.a.some(has) : false;
  const d = n => {
    if (!has(n)) return N(0);
    if (n.t === "i") { if (n.s !== "x") throw 0; return N(1); }
    if (n.t === "u") return neg(d(n.a));
    if (n.t === "b") {
      const { a, b, o } = n;
      if (o === "+") return add(d(a), d(b));
      if (o === "-") return sub(d(a), d(b));
      if (o === "*") return add(mul(d(a), b), mul(a, d(b)));
      if (o === "/") return !has(b) ? div(d(a), b) : div(sub(mul(d(a), b), mul(a, d(b))), pow(b, N(2)));
      if (!has(b)) return mul(mul(b, pow(a, sub(b, N(1)))), d(a));
      const lnA = a.t === "i" && a.s === "e" ? N(1) : C("ln", a);
      return mul(n, !has(a) ? mul(lnA, d(b)) : add(mul(d(b), lnA), div(mul(b, d(a)), a)));
    }
    if (n.t === "c" && n.s === "log" && n.a.length === 2 && !has(n.a[0])) return div(d(n.a[1]), mul(n.a[1], C("ln", n.a[0])));   // log(основание; x)
    if (n.t !== "c" || n.a.length !== 1) throw 0;
    const u = n.a[0], sq = x => pow(x, N(2)), root = x => C("sqrt", x);
    const rules = {
      sin: () => C("cos", u), cos: () => neg(C("sin", u)), tan: () => div(N(1), sq(C("cos", u))), cot: () => neg(div(N(1), sq(C("sin", u)))),
      asin: () => div(N(1), root(sub(N(1), sq(u)))), acos: () => neg(div(N(1), root(sub(N(1), sq(u))))), atan: () => div(N(1), add(N(1), sq(u))),
      ln: () => div(N(1), u), lg: () => div(N(1), mul(u, C("ln", N(10)))),
      sqrt: () => div(N(1), mul(N(2), root(u))), cbrt: () => div(N(1), mul(N(3), pow(C("cbrt", u), N(2)))), exp: () => n, abs: () => div(u, n),
      sinh: () => C("cosh", u), cosh: () => C("sinh", u), tanh: () => div(N(1), sq(C("cosh", u)))
    };
    const alias = { tg: "tan", ctg: "cot", arcsin: "asin", arccos: "acos", arctan: "atan", arctg: "atan", sh: "sinh", ch: "cosh", th: "tanh" };
    const rule = rules[alias[n.s] || n.s]; if (!rule) throw 0;
    return mul(rule(), d(u));
  };
  const P = n => n.t === "b" ? (n.o === "+" || n.o === "-" ? 1 : n.o === "^" ? 3 : 2) : n.t === "u" || (n.t === "n" && n.v < 0) ? 1.5 : 4;
  const str = n => {
    const w = (x, min) => P(x) < min ? "(" + str(x) + ")" : str(x);
    if (n.t === "n") return String(n.raw !== undefined ? n.raw : n.v);
    if (n.t === "i") return n.s;
    if (n.t === "u") return "-" + w(n.a, 2);
    if (n.t === "p") return w(n.a, 4) + n.o;
    if (n.t === "c") return n.s + "(" + n.a.map(str).join(";") + ")";
    if (n.o === "^") return w(n.a, 4) + "^" + w(n.b, 4);
    const l = w(n.a, P(n)), r = w(n.b, n.o === "+" || n.o === "*" ? P(n) : P(n) + .5);
    return n.o === "*" && n.a.t === "n" && /^[a-z(]/.test(r) ? l + r : l + n.o + r;
  };
  try { return str(d(core.parseExpr(src))); } catch (e) { return null; }
};
const fText = () => $("an-f").value.replace(/^\s*(y|f\(x\))\s*=/, "");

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
let t = PI / 3, deg = false, eq = null;
const piText = a => { const k = Math.round(a / PI * 12); if (Math.abs(a - k * PI / 12) > 1e-9) return null; if (!k) return "0"; let n = Math.abs(k), d = 12; for (const q of [2, 2, 3]) if (n % q === 0 && d % q === 0) { n /= q; d /= q; } const top = (n > 1 ? n : "") + "\\pi"; return (k < 0 ? "-" : "") + (d > 1 ? "\\frac{" + top + "}{" + d + "}" : top); };
const angle = a => { if (deg) return +(a * 180 / PI).toFixed(2) + "°"; const p = piText(a); return p ? p.replace(/\\frac\{(.*)\}\{(\d+)\}/, "$1/$2").replace("\\pi", "π") : a.toFixed(3); };
const EXACT = [[0, "0"], [.5, "1/2"], [Math.SQRT1_2, "√2/2"], [Math.sqrt(3) / 2, "√3/2"], [1, "1"], [Math.sqrt(3) / 3, "√3/3"], [Math.sqrt(3), "√3"]];
const show = v => { const e = EXACT.find(x => Math.abs(Math.abs(v) - x[0]) < 1e-9); return !e ? num(v) : (v < 0 && e[0] ? "−" : "") + e[1]; };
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
  if (eq) {
    const a = eq.v; let pts = [];
    if (eq.f === "sin") { tr.line(0, Y(a), tr.W, Y(a), "#ec4899", 1.5); if (Math.abs(a) <= 1) pts = [Math.asin(a), PI - Math.asin(a)]; }
    else if (eq.f === "cos") { tr.line(X(a), 0, X(a), tr.H, "#ec4899", 1.5); if (Math.abs(a) <= 1) pts = [Math.acos(a), -Math.acos(a)]; }
    else { const q = Math.atan(a); tr.line(X(-Math.cos(q) * 1.4), Y(-Math.sin(q) * 1.4), X(Math.cos(q) * 1.4), Y(Math.sin(q) * 1.4), "#ec4899", 1.5); pts = [q, q + PI]; }
    pts.forEach(q => tr.dot(X(Math.cos(q)), Y(Math.sin(q)), "#ec4899", 5));
  }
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
const solve = () => {
  const out = $("tr-sol"), v = val($("tr-val").value), f = $("tr-fn").value;
  eq = $("tr-val").value.trim() && isFinite(v) ? { f, v } : null;
  if (!eq) out.textContent = "";
  else if (f !== "tg" && Math.abs(v) > 1) out.textContent = "Решений нет: |" + f + " t| ≤ 1.";
  else {
    const a = f === "sin" ? Math.asin(v) : f === "cos" ? Math.acos(v) : Math.atan(v), r = angle(a), p = deg ? "180°" : "π", two = deg ? "360°" : "2π";
    out.textContent = f === "sin" ? `t = ${r} + ${two}·k или t = ${angle(PI - a)} + ${two}·k` : f === "cos" ? `t = ±${r} + ${two}·k` : `t = ${r} + ${p}·k`;
    out.textContent += ", k ∈ ℤ";
  }
  tr.draw();
};
const trig = (a, typed) => {
  t = a;
  if (!typed) $("tr-t").value = deg ? String(+(t * 180 / PI).toFixed(2)) : piText(t) || String(+t.toFixed(4));
  const c = Math.cos(t), s = Math.sin(t), tg = Math.abs(c) < 1e-9 ? NaN : s / c, ctg = Math.abs(s) < 1e-9 ? NaN : c / s;
  slid("tr-t", deg ? t * 180 / PI : t, deg ? -360 : -2 * PI, deg ? 360 : 2 * PI, deg ? 1 : PI / 180); texAll();
  [["cos", c], ["sin", s], ["tg", tg], ["ctg", ctg]].forEach(([n, v]) => $("tr-" + n).textContent = show(v));
  $("tr-id").textContent = `cos² t + sin² t = ${num(c * c)} + ${num(s * s)} = 1`;
  tr.draw();
};
$("tr-t").addEventListener("input", e => { const v = val(e.target.value); e.target.classList.toggle("is-bad", !isFinite(v)); if (isFinite(v)) trig(deg ? v * PI / 180 : v, true); });
$("tr-t-r").addEventListener("input", e => trig(deg ? +e.target.value * PI / 180 : +e.target.value));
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
document.querySelectorAll("[data-add]").forEach(b => b.addEventListener("click", () => trig(t + +b.dataset.add * PI)));
document.querySelectorAll("[data-t]").forEach(b => b.addEventListener("click", () => trig(+b.dataset.t * PI / 12)));
document.querySelectorAll("[data-u]").forEach(b => b.addEventListener("click", () => {
  deg = b.dataset.u === "deg";
  document.querySelectorAll("[data-u]").forEach(x => { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", x === b); });
  trig(t); solve();
}));
$("tr-fn").addEventListener("change", solve); $("tr-val").addEventListener("input", solve);

/* ── мат. анализ ── */
const V = { s: 50, x: 0, y: 0 };
let mode = "d", x0 = 1, a = -2, b = 2;
const f = x => val(fText(), x);
const slope = x => { const h = 1e-5, y = f(x), l = (y - f(x - h)) / h, r = (f(x + h) - y) / h; return Math.abs(l - r) > 1e-2 * (1 + Math.abs(l)) ? NaN : (l + r) / 2; };
const integral = () => {
  const run = n => { const h = (b - a) / n; let sum = 0, abs = 0, prev = 0; for (let i = 0; i < n; i++) { const y = f(a + h * (i + .5)); if (!isFinite(y) || (y * prev < 0 && Math.min(Math.abs(y), Math.abs(prev)) > 50)) return null; prev = y; sum += y * h; abs += Math.abs(y * h); } return [sum, abs]; };
  const p = run(2000), q = run(6000);
  return p && q && Math.abs(p[0] - q[0]) < 1e-3 * (1 + Math.abs(q[0])) ? q : null;
};
const an = stage("an", k => {
  const { g } = an, cx = an.W / 2 + V.x, cy = an.H / 2 + V.y, X = x => cx + x * V.s, Y = y => cy - y * V.s, at = px => (px - cx) / V.s;
  an.cx = cx; an.cy = cy;
  let step = 10 ** Math.floor(Math.log10(70 / V.s)); step *= [1, 2, 5, 10].find(m => m * step * V.s >= 40);
  for (let i = Math.ceil(at(0) / step); i * step < at(an.full); i++) { const x = X(i * step); an.line(x, 0, x, c_h(), k.line); if (i) an.text(num(i * step), x + 3, cy + 14, k.muted); }
  for (let i = Math.ceil((cy - c_h()) / V.s / step); i * step < cy / V.s; i++) { const y = Y(i * step); an.line(0, y, an.full, y, k.line); if (i) an.text(num(i * step), cx + 5, y - 3, k.muted); }
  an.line(0, cy, an.full, cy, k.ink, 1.5); an.line(cx, 0, cx, c_h(), k.ink, 1.5);
  if (mode === "i") {
    for (let px = Math.max(0, X(Math.min(a, b))); px < Math.min(an.full, X(Math.max(a, b))); px++) { const y = f(at(px + .5)); if (isFinite(y)) { g.fillStyle = y >= 0 ? "#3b82f666" : "#ef444466"; g.fillRect(px, cy, 1, Math.max(-9999, Math.min(9999, -y * V.s))); } }
    [["a", a], ["b", b]].forEach(([n, x]) => { an.line(X(x), 0, X(x), c_h(), k.muted, 1.5, [5, 4]); an.dot(X(x), cy, k.accent, 8); an.text(n, X(x) - 3, cy + 26, k.ink); });
  }
  const plot = (fn, col, w) => { g.beginPath(); g.strokeStyle = col; g.lineWidth = w; let prev = null; for (let px = 0; px <= an.full; px++) { const y = fn(at(px)), py = Y(y); if (!isFinite(y) || Math.abs(py) > 1e5) { prev = null; continue; } if (prev === null || Math.abs(py - prev) > c_h()) g.moveTo(px, py); else g.lineTo(px, py); prev = py; } g.stroke(); };
  plot(f, k.accent, 3);
  if (mode === "d") {
    if ($("an-df").getAttribute("aria-pressed") === "true") plot(slope, "#a855f7", 2);
    const y = f(x0), m = slope(x0);
    if (isFinite(y)) { if (isFinite(m)) an.line(0, Y(y + m * (at(0) - x0)), an.full, Y(y + m * (at(an.full) - x0)), "#f59e0b", 2); an.dot(X(x0), Y(y), "#f59e0b", 7); }
  }
});
const c_h = () => an.c.clientHeight;
const update = () => {
  const bad = !isFinite(f(x0)) && !isFinite(f(.5)) && !isFinite(f(-.5));
  $("an-f").classList.toggle("is-bad", bad);
  if (mode === "d") {
    const y = f(x0), m = slope(x0);
    $("an-y").textContent = num(y); $("an-m").textContent = isFinite(y) ? num(m) : "не определена";
    $("an-tan").textContent = isFinite(y) && isFinite(m) ? `Касательная: y = ${num(m)}·x ${y - m * x0 < 0 ? "−" : "+"} ${num(Math.abs(y - m * x0))}` : "";
    const ds = derive(fText()), dl = ds && window.TEX ? TEX.line(ds) : null;
    if (dl) tex($("an-df"), "\\displaystyle f'(x)=" + dl); else $("an-df").textContent = ds ? "f′(x) = " + ds : "Показать график f′(x)";
  } else {
    const r = integral(), n = v => num(v).replace("−", "-").replace(",", "{,}"), body = window.TEX && TEX.line(fText());
    if (r) katex.render(`\\int_{${n(a)}}^{${n(b)}} ${body ? "\\left(" + body + "\\right)" : "f(x)"}\\,dx \\approx ${n(r[0])}`, $("an-int"), { displayMode: true, throwOnError: false });
    else $("an-int").textContent = "Интеграл не удаётся вычислить: функция не определена или разрывна на отрезке.";
  }
  an.draw();
};
const put = (key, v) => { if (key === "x") x0 = v; else if (key === "a") a = v; else b = v; };
const set = (key, v) => { put(key, v); $("an-" + key).value = String(+v.toFixed(3)); slid("an-" + key, v); texAll(); };
["x", "a", "b"].forEach(key => $("an-" + key).addEventListener("input", e => { const v = val(e.target.value); e.target.classList.toggle("is-bad", !isFinite(v)); if (!isFinite(v)) return; put(key, v); slid("an-" + key, v); update(); }));
["x", "a", "b"].forEach(key => $("an-" + key + "-r").addEventListener("input", e => { set(key, +e.target.value); update(); }));
$("an-f").addEventListener("input", update);
document.querySelectorAll("[data-f]").forEach(el => el.addEventListener("click", () => { $("an-f").value = el.dataset.f; texAll(); update(); }));
document.querySelectorAll("[data-mode]").forEach(el => el.addEventListener("click", () => {
  mode = el.dataset.mode;
  document.querySelectorAll("[data-mode]").forEach(x => x.setAttribute("aria-pressed", x === el));
  $("an-d").hidden = mode !== "d"; $("an-i").hidden = mode !== "i"; update();
}));
$("an-df").addEventListener("click", e => { const el = e.currentTarget; el.setAttribute("aria-pressed", el.getAttribute("aria-pressed") !== "true"); an.draw(); });
const zoom = (k, px = an.W / 2, py = an.H / 2) => { const s = Math.max(8, Math.min(600, V.s * k)); k = s / V.s; V.x += (px - an.cx) * (1 - k); V.y += (py - an.cy) * (1 - k); V.s = s; an.draw(); };
$("an-in").addEventListener("click", () => zoom(1.4)); $("an-out").addEventListener("click", () => zoom(1 / 1.4));
$("an-home").addEventListener("click", () => { Object.assign(V, { s: 50, x: 0, y: 0 }); an.draw(); });
an.c.addEventListener("wheel", e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, ...an.at(e)); }, { passive: false });
const ptr = new Map(); let grab = null, moved = 0;
an.c.addEventListener("pointerdown", e => {
  an.c.setPointerCapture(e.pointerId); ptr.set(e.pointerId, an.at(e)); moved = ptr.size > 1 ? 99 : 0;
  const [px] = an.at(e); grab = mode === "i" ? ["a", "b"].find(n => Math.abs(an.cx + (n === "a" ? a : b) * V.s - px) < 18) : null;
});
an.c.addEventListener("pointermove", e => {
  const old = ptr.get(e.pointerId); if (!old) return;
  const now = an.at(e), other = [...ptr].find(q => q[0] !== e.pointerId);
  moved += Math.hypot(now[0] - old[0], now[1] - old[1]); ptr.set(e.pointerId, now);
  if (other) { const o = other[1], d0 = Math.hypot(old[0] - o[0], old[1] - o[1]); if (d0) zoom(Math.hypot(now[0] - o[0], now[1] - o[1]) / d0, (now[0] + o[0]) / 2, (now[1] + o[1]) / 2); }
  else if (grab) { set(grab, (now[0] - an.cx) / V.s); update(); }
  else { V.x += now[0] - old[0]; V.y += now[1] - old[1]; an.draw(); }
});
const up = e => { if (e.type === "pointerup" && ptr.size === 1 && !grab && moved < 6 && mode === "d") { set("x", (an.at(e)[0] - an.cx) / V.s); update(); } ptr.delete(e.pointerId); grab = null; };
an.c.addEventListener("pointerup", up); an.c.addEventListener("pointercancel", up);

slid("an-x", x0); slid("an-a", a); slid("an-b", b); texAll();
trig(t); update();
})();

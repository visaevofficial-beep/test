/* Производная и интеграл для функции из графического калькулятора */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const num = v => !isFinite(v) ? "не определён" : String(+v.toFixed(4) || 0).replace(".", ",").replace("-", "−");
const core = MC.make();
/* ── производная формулой ── */
const derive = src => {
  const N = v => ({ t: "n", v }), isN = (n, v) => n.t === "n" && n.v === v, B = (o, a, b) => ({ t: "b", o, a, b }), C = (s, a) => ({ t: "c", s, a: [a] });
  const neg = a => isN(a, 0) ? a : a.t === "n" ? N(-a.v) : a.t === "u" ? a.a : { t: "u", a };
  const add = (a, b) => isN(a, 0) ? b : isN(b, 0) ? a : b.t === "u" ? B("-", a, b.a) : B("+", a, b);
  const sub = (a, b) => isN(b, 0) ? a : isN(a, 0) ? neg(b) : a.t === "n" && b.t === "n" ? N(a.v - b.v) : B("-", a, b);
  const mul = (a, b) => isN(a, 0) || isN(b, 0) ? N(0) : isN(a, 1) ? b : isN(b, 1) ? a : a.t === "b" && a.o === "/" ? div(mul(a.a, b), a.b) : b.t === "b" && b.o === "/" ? div(mul(a, b.a), b.b) : a.t === "u" ? neg(mul(a.a, b)) : b.t === "u" ? neg(mul(a, b.a)) : a.t === "n" && b.t === "n" ? N(a.v * b.v) : b.t === "n" ? mul(b, a) : B("*", a, b);
  const div = (a, b) => isN(a, 0) ? a : isN(b, 1) ? a : a.t === "u" ? neg(div(a.a, b)) : B("/", a, b);
  const pow = (a, b) => isN(b, 1) ? a : isN(b, 0) ? N(1) : B("^", a, b);
  const has = n => n.t === "i" ? !(n.s === "pi" || n.s === "tau" || n.s.length === 1 && n.s !== "x") : n.t === "u" || n.t === "p" ? has(n.a) : n.t === "b" ? has(n.a) || has(n.b) : n.t === "c" ? n.a.some(has) : false;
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
  /* слитная запись «ax^2» → a·x²: степень относится только к последней букве */
  const mulN = (a, b) => ({ t: "b", o: "*", imp: 1, a, b });
  const glued = n => n.t === "i" && !n.g && /^[a-z]{2,}$/.test(n.s) && !/^(pi|tau|ans)$/.test(n.s);
  const letters = s => [...s].map(c => ({ t: "i", s: c })).reduce(mulN);
  const norm = n => {
    if (n.t === "b" && n.o === "^" && glued(n.a)) return mulN(letters(n.a.s.slice(0, -1)), { t: "b", o: "^", a: { t: "i", s: n.a.s.slice(-1) }, b: norm(n.b) });
    if (glued(n)) return letters(n.s);
    if (n.t === "b") return { ...n, a: norm(n.a), b: norm(n.b) };
    if (n.t === "u" || n.t === "p") return { ...n, a: norm(n.a) };
    if (n.t === "c") return /^[a-df-z]$/.test(n.s) && n.a.length === 1 ? mulN({ t: "i", s: n.s }, norm(n.a[0])) : { ...n, a: n.a.map(norm) };
    return n;
  };
  try { return str(d(norm(core.parseExpr(src)))); } catch (e) { return null; }
};

let row = null, on = { d: false, i: false }, box, home, x0 = 1, a = -2, b = 2, redraw = () => {}, deg = false;
const src = () => (window.LX ? LX(row.inp.value) : row.inp.value).trim().toLowerCase().replace(/^\s*(y|[a-z]\(x\))\s*=/, "");
const f = x => row.fn(x);
const slope = x => { const h = 1e-5, y = f(x), l = (y - f(x - h)) / h, r = (f(x + h) - y) / h; return Math.abs(l - r) > 1e-2 * (1 + Math.abs(l)) ? NaN : (l + r) / 2; };
const integral = () => {
  const run = n => { const h = (b - a) / n; let sum = 0, prev = 0; for (let i = 0; i < n; i++) { const y = f(a + h * (i + .5)); if (!isFinite(y) || (y * prev < 0 && Math.min(Math.abs(y), Math.abs(prev)) > 50)) return null; prev = y; sum += y * h; } return sum; };
  const p = run(2000), q = run(6000);
  return p !== null && q !== null && Math.abs(p - q) < 1e-3 * (1 + Math.abs(q)) ? q : null;
};
const slid = (key, v) => { const r = $("an-" + key + "-r"); let lo = -10, hi = 10; while (v < lo) lo -= 10; while (v > hi) hi += 10; r.min = lo; r.max = hi; r.step = .1; r.value = v; };
const info = () => {
  if (!row || !row.fn) return;
  if (on.d) {
    const y = f(x0), m = slope(x0);
    const L = v => num(v).replace("−", "-").replace(",", "{,}"), put = (el, v) => isFinite(v) && window.katex ? katex.render(L(v), el) : (el.textContent = "не определена");
    put($("an-y"), y); put($("an-m"), isFinite(y) ? m : NaN);
    const tan = $("an-tan");
    tan.textContent = isFinite(y) && isFinite(m) ? "Касательная: " : "";
    if (tan.textContent && window.katex) { const sp = document.createElement("span"); katex.render(`y=${L(m)}x${y - m * x0 < 0 ? "-" : "+"}${L(Math.abs(y - m * x0))}`, sp); tan.append(sp); }
    const ds = deg ? null : derive(src()), l = ds && window.TEX ? TEX.line(ds) : null, el = $("an-df");
    if (l && window.katex) katex.render("\\displaystyle f'(x)=" + l, el, { throwOnError: false }); else el.textContent = ds ? "f′(x) = " + ds : "Показать график f′(x)";
  }
  if (on.i) {
    const r = integral(), n = v => num(v).replace("−", "-").replace(",", "{,}"), body = window.TEX && TEX.line(src());
    if (r !== null && window.katex) katex.render(`\\int_{${n(a)}}^{${n(b)}} ${body ? "\\left(" + body + "\\right)" : "f(x)"}\\,dx \\approx ${n(r)}`, $("an-int"), { displayMode: true, throwOnError: false });
    else $("an-int").textContent = r !== null ? "∫ ≈ " + num(r) : "Интеграл не удаётся вычислить: функция не определена или разрывна на отрезке.";
  }
};
const vals = { x: () => x0, a: () => a, b: () => b };
const put = (key, v) => { if (key === "x") x0 = v; else if (key === "a") a = v; else b = v; slid(key, v); info(); redraw(); };
const set = (key, v) => { $("an-" + key).value = String(+v.toFixed(3)); put(key, v); };
const sync = () => {
  box.hidden = !row;
  const host = row ? row.inp.closest(".fn-row") : home;
  if (box.parentElement !== host) host.append(box);
  if (!row) return;
  $("an-d").hidden = !on.d; $("an-i").hidden = !on.i;
  $("an-title").textContent = row.fn ? "" : "Сначала задайте функцию от x";
};
window.ANALYSIS = {
  init(cb) {
    redraw = cb; box = $("an-box"); home = box.parentElement;
    for (const key of ["x", "a", "b"]) {
      const inp = $("an-" + key);
      inp.addEventListener("input", () => { let v = NaN; try { v = core.exec(LX(inp.value), core.env()).v; } catch (e) {} inp.classList.toggle("is-bad", !isFinite(v)); if (isFinite(v)) put(key, v); });
      $("an-" + key + "-r").addEventListener("input", e => set(key, +e.target.value));
      slid(key, vals[key]());
    }
    $("an-df").addEventListener("click", e => { const el = e.currentTarget; el.setAttribute("aria-pressed", el.getAttribute("aria-pressed") !== "true"); redraw(); });
    document.addEventListener("anglechange", e => { deg = e.detail; });
  },
  get row() { return row; }, has(m) { return on[m]; },
  select(r, m) { if (r !== row) on = { d: false, i: false }; row = r; if (r) { on[m] = !on[m]; if (!on.d && !on.i) row = null; } sync(); info(); redraw(); },
  refresh() { if (row) { sync(); info(); } },
  under(g, k, X, Y, at, W, H) {
    if (!row || !row.fn || !on.i) return;
    for (let px = Math.max(0, X(Math.min(a, b))); px < Math.min(W, X(Math.max(a, b))); px++) { const y = f(at(px + .5)); if (isFinite(y)) { g.fillStyle = y >= 0 ? "#3b82f666" : "#ef444466"; g.fillRect(px, Y(0), 1, Math.max(-9999, Math.min(9999, Y(y) - Y(0)))); } }
    g.textAlign = "center";
    for (const [n, x] of [["x₁", a], ["x₂", b]]) { g.beginPath(); g.setLineDash([5, 4]); g.strokeStyle = k.muted; g.lineWidth = 1.5; g.moveTo(X(x), 0); g.lineTo(X(x), H); g.stroke(); g.setLineDash([]); g.beginPath(); g.fillStyle = k.accent; g.arc(X(x), Y(0), 8, 0, 2 * Math.PI); g.fill(); g.fillStyle = k.ink; g.fillText(n, X(x), Y(0) + 22); }
  },
  over(g, X, Y, at, W, H) {
    if (!row || !row.fn || !on.d) return;
    const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    if ($("an-df").getAttribute("aria-pressed") === "true") {
      g.beginPath(); g.strokeStyle = "#a855f7"; g.lineWidth = 2; let prev = null;
      for (let px = 0; px <= W; px++) { const y = slope(at(px)), py = Y(y); if (!isFinite(y) || Math.abs(py) > 1e5) { prev = null; continue; } if (prev === null || Math.abs(py - prev) > H) g.moveTo(px, py); else g.lineTo(px, py); prev = py; }
      g.stroke();
    }
    const y = f(x0), m = slope(x0); if (!isFinite(y)) return;
    if (isFinite(m)) { g.strokeStyle = "#f59e0b"; g.lineWidth = 2; line(0, Y(y + m * (at(0) - x0)), W, Y(y + m * (at(W) - x0))); }
    g.beginPath(); g.fillStyle = "#f59e0b"; g.arc(X(x0), Y(y), 7, 0, 2 * Math.PI); g.fill();
  },
  grab(px, X) { return row && on.i ? ["a", "b"].find(n => Math.abs(X(vals[n]()) - px) < 18) : null; },
  drag(key, x) { set(key, x); },
  tap(x) { if (row && on.d) set("x", x); }
};
})();

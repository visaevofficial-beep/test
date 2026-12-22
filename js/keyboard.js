/* Единая клавиатура сайта и ввод формул в LaTeX */
(() => {
"use strict";
/* ── LaTeX → запись, которую понимает движок вычислений ── */
const FN = { sin: "sin", cos: "cos", tan: "tan", tg: "tg", cot: "cot", ctg: "ctg", arcsin: "asin", arccos: "acos", arctan: "atan", arctg: "atan", ln: "ln", lg: "lg", sinh: "sinh", cosh: "cosh", tanh: "tanh", exp: "exp", det: "det" };
const INV = { sin: "asin", cos: "acos", tan: "atan", tg: "atan" };
const LX = src => {
  const s = String(src);
  if (!/[\\{}|]/.test(s)) return s;
  const T = s.replace(/\\(left|right)(?![a-z])\.?/gi, "").replace(/\\[,;:! ]/g, " ").match(/\\[a-zA-Z]+|\\.|\d+(?:[.,]\d+)?|[\s\S]/g) || [];
  let i = 0;
  const skip = () => { while (T[i] === " ") i++; };
  const seq = (stop = []) => { let out = ""; while (i < T.length && !stop.includes(T[i])) out += one(); return out; };
  const wrap = close => { const v = seq([close]); i++; return v.trim() || "_"; };
  const group = () => { skip(); const t = T[i]; if (t === undefined) return "_"; if (t === "{") { i++; return wrap("}"); } if (t === "(") { i++; return wrap(")"); } if (/^\d/.test(t) && t.length > 1) { T[i] = t.slice(1); return t[0]; } return one().trim(); };
  const arg = () => { skip(); if (T[i] === "{" || T[i] === "(" || (T[i]?.[0] === "\\" && T[i] !== "\\pi")) return group(); let out = ""; while (i < T.length && (/^(\d|[a-zA-Z]$|\^)/.test(T[i]) || T[i] === "\\pi")) out += one(); return out || "_"; };
  const one = () => {
    const t = T[i++];
    if (t === "{") return "(" + wrap("}") + ")";
    if (t === "}") return "";
    if (t === "|") { const v = seq(["|"]); i++; return " abs(" + (v || "_") + ")"; }
    if (t === "^") { const v = group(); return v === "T" ? "^T" : /^\\?circ$/.test(v.trim()) ? "°" : "^(" + v + ")"; }
    if (t[0] !== "\\" || t.length < 2) return t;
    const name = t.slice(1), low = name.toLowerCase();
    if (/^d?frac$/.test(low)) { const a = group(), b = group(); return " ((" + a + ")/(" + b + "))"; }
    if (low === "sqrt") { skip(); if (T[i] === "[") { i++; const n = wrap("]"); return " root(" + n + ";" + group() + ")"; } return " sqrt(" + group() + ")"; }
    if (low === "binom") { const a = group(), b = group(); return " ncr(" + a + ";" + b + ")"; }
    if (low === "log") { skip(); if (T[i] === "_") { i++; const b = group(); return " log(" + b + ";" + arg() + ")"; } return " lg(" + arg() + ")"; }
    if (low === "operatorname" || low === "mathrm" || low === "text") { const n = group(); return FN[n] ? call(n) : " " + n; }
    if (low === "int" || low === "sum" || low === "prod") {
      let lo = "_", hi = "_", v = low === "int" ? "x" : "n";
      for (skip(); T[i] === "_" || T[i] === "^"; skip()) { if (T[i++] === "_") lo = group(); else hi = group(); }
      if (low !== "int" && lo.includes("=")) [v, lo] = lo.split("=");
      let body = seq(["}", ")"]);
      if (low === "int") body = body.replace(/\s*d\s*([a-z])(\)?)\s*$/, (_, x, end) => { v = x; return end; });
      return " " + low + "(" + (body || "_") + ";" + v.trim() + ";" + lo + ";" + hi + ")";
    }
    if (FN[low]) return call(low);
    if (low === "cdot" || low === "times") return "*";
    if (low === "div") return "/";
    if (low === "circ") return "circ";
    if (name === "%") return "%";
    return " " + low + " ";
  };
  const call = n => {
    let p = null;
    skip(); if (T[i] === "^") { i++; p = group(); }
    const inv = p === "-1" && INV[n], body = " " + (inv || FN[n]) + "(" + arg() + ")";
    return p === null || inv ? body : "(" + body + ")^(" + p + ")";
  };
  return seq();
};
window.LX = LX;

/* ── клавиши: [подпись, что вставить, позиция курсора, действие] ── */
const t = (label, ins, pos) => [label, ins, pos === undefined ? null : [pos, pos]];
const FNK = [t("sin", "\\sin()", 5), t("cos", "\\cos()", 5), t("tan", "\\tan()", 5), t("π", "\\pi "), t("e", "e"),
  t("sin⁻¹", "\\arcsin()", 8), t("cos⁻¹", "\\arccos()", 8), t("tan⁻¹", "\\arctan()", 8), t("ans", "ans"), t("%", "\\%"),
  t("ln", "\\ln()", 4), t("log", "\\log_{}{}", 6), t("√", "\\sqrt{}", 6), t("ⁿ√", "\\sqrt[]{}", 6), t("|x|", "\\left|\\right|", 6),
  t("xʸ", "^{}", 2), t("x²", "^{2}"), t("x⁻¹", "^{-1}"), t("eˣ", "e^{}", 3), t("x!", "!"),
  t("Σ", "\\sum_{n=1}^{10}{n^2}"), t("Π", "\\prod_{n=1}^{5}{n}"), t("∫", "\\int_{0}^{1}{x^2 dx}"), t("nCr", "\\binom{}{}", 7), t("mod", "\\operatorname{mod}()", 19),
  t("x", "x"), t("a", "a"), t("b", "b"), t("c", "c"), t("n", "n")];
const NUMK = [..."789()456"].map(c => t(c, c)).concat([t("×", "\\cdot "), t("÷", "\\frac{}{}", 6)], [..."123+"].map(c => t(c, c)), [t("−", "-"), t("0", "0"), t(".", "."), t(",", ","), t("=", "="), ["⌫", null, null, "back"],
  ["←", null, null, "left"], ["→", null, null, "right"], ["↶", null, null, "undo"], ["↷", null, null, "redo"]]);
const NAMES = { back: "Стереть", left: "Курсор назад", right: "Курсор вперёд", undo: "Отменить", redo: "Вернуть" };

/* ── курсор и история ── */
const TOK = /\\left\||\\right\||\\[a-zA-Z]+(?:_?\{|\()?|\}\{|[_^]\{|\\.|[\s\S]/g;
const hist = new WeakMap();
const state = el => { let h = hist.get(el); if (!h) hist.set(el, h = { u: [], r: [], last: el.value }); return h; };
document.addEventListener("focusin", e => { if (e.target.matches("input[type=text]")) state(e.target).last = e.target.value; });
document.addEventListener("input", e => { const el = e.target; if (!el.matches("input[type=text]")) return; const h = state(el); if (el.value === h.last) return; if (!h.busy) { h.u.push(h.last); h.r = []; } h.last = el.value; }, true);
const fire = el => el.dispatchEvent(new Event("input", { bubbles: true }));
const command = (el, cmd) => {
  const h = state(el), v = el.value, p = el.selectionStart, q = el.selectionEnd;
  if (cmd === "undo" || cmd === "redo") {
    const from = cmd === "undo" ? h.u : h.r; if (!from.length) return;
    (cmd === "undo" ? h.r : h.u).push(v); el.value = from.pop(); h.last = el.value; h.busy = true; fire(el); h.busy = false; return;
  }
  const bounds = [0]; for (const m of v.matchAll(TOK)) bounds.push(m.index + m[0].length);
  const prev = [...bounds].reverse().find(x => x < p) ?? 0, next = bounds.find(x => x > p) ?? v.length;
  if (cmd === "left") el.setSelectionRange(prev, prev);
  else if (cmd === "right") el.setSelectionRange(next, next);
  else if (p !== q) { el.setRangeText("", p, q, "end"); fire(el); }
  else if (p) {
    const tok = v.slice(prev, p), empty = /[{(|]$/.test(tok) && v.slice(p).match(/^(?:\}\{)*(?:\}|\)|\\right\|)/);
    if (empty) el.setRangeText("", prev, p + empty[0].length, "end");
    else if (/^(\}\{|\})$/.test(tok)) el.setSelectionRange(prev, prev);
    else el.setRangeText("", prev, p, "end");
    fire(el);
  }
};
const keys = (host, list, cls, act) => {
  if (!host) return;
  list.forEach(k => {
    const b = document.createElement("button"), [label, ins, pos, cmd] = k;
    b.type = "button"; b.className = "calc-key " + cls; MC.keyLabel(b, label); if (cmd) b.setAttribute("aria-label", NAMES[cmd]);
    ["mousedown", "pointerdown"].forEach(n => b.addEventListener(n, e => e.preventDefault()));
    b.addEventListener("click", () => {
      if (!cmd) return act.put(ins, pos);
      act.put("");                                   // ставит фокус в нужное поле
      const el = document.activeElement; if (el && el.matches("input")) command(el, cmd);
    });
    host.append(b);
  });
};
Object.assign(MC, { FNK, NUMK, keys });

/* ── выдвижная клавиатура для остальных разделов ── */
let target = null, pad, field, shown;
const build = () => {
  pad = document.createElement("div"); pad.className = "kb"; pad.hidden = true; pad.setAttribute("role", "dialog"); pad.setAttribute("aria-label", "Клавиатура формул");
  pad.innerHTML = '<div class="kb-head"><button type="button" class="fn-add kb-done">Готово</button></div><input type="text" class="g3-in kb-in" inputmode="none" autocomplete="off" spellcheck="false" aria-label="Формула"/><div class="eq-tex"></div><div class="calc-keys"></div><div class="calc-keys"></div><div class="calc-keys"></div>';
  document.body.append(pad);
  field = pad.querySelector(".kb-in");
  const [fn, abc, num] = pad.querySelectorAll(".calc-keys");
  const act = { put: (s, sel) => { if (document.activeElement !== field) field.focus(); if (!s) return; const p = field.selectionStart; field.setRangeText(s, p, field.selectionEnd, "end"); if (sel) field.setSelectionRange(p + sel[0], p + sel[1]); fire(field); } };
  keys(fn, FNK.filter(k => k[0] !== "ans"), "is-fn", act);
  keys(abc, [..."dfghijklmopqrstuvwyz"].map(c => t(c, c)), "is-fn", act);
  keys(num, NUMK, "is-num", act);
  if (window.TEX) shown = TEX.watch(field, pad.querySelector(".eq-tex"));
  field.addEventListener("input", () => { if (target && target.value !== field.value) { target.value = field.value; fire(target); } });
  pad.querySelector(".kb-done").addEventListener("click", close);
  pad.addEventListener("keydown", e => { if (e.key === "Escape" || e.key === "Enter") { e.stopPropagation(); close(); } });
};
const close = () => { if (!pad || pad.hidden) return; pad.hidden = true; target && target.dispatchEvent(new Event("change", { bubbles: true })); target = null; };
const open = el => {
  if (!pad) build();
  target = el;
  (document.fullscreenElement || document.body).append(pad);   // видна и в полноэкранном режиме
  pad.hidden = false; field.value = el.value; hist.delete(field); state(field).last = el.value;
  shown && shown(); field.focus(); field.setSelectionRange(el.value.length, el.value.length);
};

const FIELDS = ".fn-input,#tr-t,#tr-val,#an-f,#an-x,#an-a,#an-b,[data-formula]";
const addButtons = root => root.querySelectorAll(FIELDS).forEach(input => {
  if (input.dataset.kb) return;
  input.dataset.kb = "1";
  const b = document.createElement("button");
  b.type = "button"; b.className = "fn-add kb-open"; b.textContent = "Написать формулу";
  b.addEventListener("click", () => open(input));
  const host = input.closest(".fn-row,.graph-param,.st-eq"), label = input.closest(".st-field");
  if (host) host.append(b);
  else if (label) (label.nextElementSibling?.matches(".eq-tex") ? label.nextElementSibling : label).after(b);
  else (input.closest(".io") || input).after(b);
});
addEventListener("DOMContentLoaded", () => {
  const root = document.getElementById("tools"); if (!root) return;
  addButtons(root); new MutationObserver(() => addButtons(root)).observe(root, { childList: true, subtree: true });
});
})();
document.addEventListener("click", e => {
  if (!e.target.closest || !e.target.closest("#calc-new")) return;
  const rows = document.querySelectorAll("#calc-lines .calc-in"), last = rows[rows.length - 1];
  if (last) { last.focus(); last.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); }
});

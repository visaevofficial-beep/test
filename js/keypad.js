/* Клавиатура сайта: раскладка, курсор и история. Подключается после core.js, используется в любом разделе */
(() => {
"use strict";
/* ── клавиши: [подпись, что вставить, позиция курсора, действие] ── */
const t = (label, ins, pos) => [label, ins, pos === undefined ? null : [pos, pos]];
const FNK = [t("sin", "\\sin()", 5), t("cos", "\\cos()", 5), t("tan", "\\tan()", 5), 
  t("sin⁻¹", "\\arcsin()", 8), t("cos⁻¹", "\\arccos()", 8), t("tan⁻¹", "\\arctan()", 8), t("ans", "ans"), t("%", "\\%"),
  t("ln", "\\ln()", 4), t("log", "\\log_{}{}", 6), t("√", "\\sqrt{}", 6), t("ⁿ√", "\\sqrt[]{}", 6), t("|x|", "\\left|\\right|", 6),
  t("xʸ", "^{}", 2), t("x²", "^{2}"), t("x⁻¹", "^{-1}"), t("eˣ", "e^{}", 3), t("x!", "!"),
  t("Σ", "\\sum_{n=1}^{10}{n^2}"), t("Π", "\\prod_{n=1}^{5}{n}"), t("∫", "\\int_{0}^{1}{x^2 dx}"), t("nCr", "\\binom{}{}", 7), t("mod", "\\operatorname{mod}()", 19)];
const NUMK = ["7", "8", "9", "÷", "(", "4", "5", "6", "×", ")", "1", "2", "3", "−", ",", "0", ".", "=", "+"]
  .map(c => c === "÷" ? t(c, "\\frac{}{}", 6) : c === "×" ? t(c, "\\cdot ") : t(c, c === "−" ? "-" : c))
  .concat([["⌫", null, null, "back"], ["←", null, null, "left"], ["→", null, null, "right"], ["↶", null, null, "undo"], ["↷", null, null, "redo"]]);
/* порядок функций рядами по шесть: тригонометрия, степени и корни, прочее, операторы */
const ORDER = ["sin", "cos", "tan", "sin⁻¹", "cos⁻¹", "tan⁻¹", "x²", "xʸ", "x⁻¹", "√", "ⁿ√", "eˣ", "ln", "log", "|x|", "x!", "%", "mod", "Σ", "Π", "∫", "nCr", "ans"];
FNK.sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));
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
      if (act.cmd) return act.cmd(cmd);
      act.put("");                                   // ставит фокус в нужное поле
      const el = document.activeElement; if (el && el.matches("input")) command(el, cmd);
    });
    host.append(b);
  });
};

/* ── общая клавиатура: функции, константы, переменные, R/D, цифры ── */
let deg = false;
const faces = new Set();
const setDeg = d => { deg = d; faces.forEach(f => f()); document.dispatchEvent(new CustomEvent("anglechange", { detail: d })); };
const button = (cls, text, on) => {
  const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = text;
  ["mousedown", "pointerdown"].forEach(n => b.addEventListener(n, e => e.preventDefault()));
  b.addEventListener("click", on); return b;
};
const popup = (b, box, title) => {
  box.classList.add("kp-sub"); box.popover = "auto"; box.setAttribute("aria-label", title);
  const x = button("kp-close", "×", () => box.hidePopover()); x.setAttribute("aria-label", "Закрыть"); box.append(x);
  b.popoverTargetElement = box;
};
const mount = (host, act, angle = { get: () => deg, set: setDeg }) => {
  const subs = [];
  const menu = (label, list) => {
    const box = document.createElement("div"); box.className = "calc-keys";
    keys(box, list, "is-fn", { ...act, put: (s, p) => { box.hidePopover(); act.put(s, p); } });
    const b = button("calc-key is-fn", label, () => {});
    popup(b, box, label === "конст." ? "Константы" : "Переменные");
    window.katex && katex.render(label === "конст." ? "\\pi,\\,e" : "a,b,c", b);
    b.setAttribute("aria-label", label === "конст." ? "Константы" : "Переменные");
    subs.push(box); host.append(b);
  };
  menu("конст.", [t("π", "\\pi "), t("e", "e")]);
  menu("перем.", [..."abcdefghijklmnopqrstuvwxyz"].map(c => t(c, c)));
  keys(host, [..."xtan"].map(c => t(c, c)), "is-fn", act);
  host.append(...subs);
  keys(host, FNK, "is-fn", act);
  const rd = button("calc-key is-fn kp-rd", "", () => { angle.set(!angle.get()); face(); });
  const face = () => { const d = angle.get(); window.katex ? katex.render(d ? "R/\\mathbf{D}" : "\\mathbf{R}/D", rd) : (rd.textContent = d ? "D" : "R"); rd.setAttribute("aria-label", d ? "Градусы. Переключить на радианы" : "Радианы. Переключить на градусы"); };
  faces.add(face); face();
  host.append(rd);
  return { rd, face };
};
Object.assign(MC, { FNK, NUMK, keys });
window.KEYPAD = { popup, deg: () => deg, mount, setDeg, NUMK, reset: el => { hist.delete(el); state(el).last = el.value; } };
})();

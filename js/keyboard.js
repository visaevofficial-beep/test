/* Единая клавиатура сайта и ввод формул в LaTeX */
(() => {
"use strict";
/* ── LaTeX → запись, которую понимает движок вычислений ── */
const FN = { sin: "sin", cos: "cos", tan: "tan", tg: "tg", cot: "cot", ctg: "ctg", arcsin: "asin", arccos: "acos", arctan: "atan", arctg: "atan", ln: "ln", lg: "lg", sinh: "sinh", cosh: "cosh", tanh: "tanh", exp: "exp", det: "det" };
const INV = { sin: "asin", cos: "acos", tan: "atan", tg: "atan" };
const LX = src => {
  const s = String(src);
  if (!/[\\{}|]/.test(s)) return s;
  const T = s.replace(/\\(?:mathrm|operatorname|text)\{d\}/g, "d").replace(/\\(left|right)(?![a-z])\.?/gi, "").replace(/\\[,;:! ]/g, " ").match(/\\[a-zA-Z]+|\\.|\d+(?:[.,]\d+)?|[\s\S]/g) || [];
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
    if (t === "(") { const v = seq([")"]); if (T[i] !== ")") return "(" + v; i++; return "(" + v + ")"; }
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
      let body;
      if (low === "int") [v, body] = integrand();
      else {
        if (lo.includes("=")) [v, lo] = lo.split("="); else v = "_";
        body = seq(["}", ")"]);
      }
      return " " + low + "(" + (body || "_") + ";" + (v.trim() || "_") + ";" + lo + ";" + hi + ")";
    }
    if (FN[low]) return call(low);
    if (low === "cdot" || low === "times") return "*";
    if (low === "div") return "/";
    if (low === "circ") return "circ";
    if (name === "%") return "%";
    return " " + low + " ";
  };
  /* Ищем дифференциал «d + буква» этого интеграла. Вложенные интегралы забирают свои. */
  const integrand = () => {
    let depth = 0, nest = 0, best = null;
    for (let j = i; j < T.length; j++) {
      const t = T[j];
      if (t === "{" || t === "(") depth++;
      else if (t === "}" || t === ")") { if (--depth < 0) break; }
      else if (t === "=" && !depth) break;
      else if (/^\\(operatorname|mathrm|text)$/.test(t)) { while (j < T.length && T[j] !== "}") j++; }
      else if (t === "\\int") nest++;
      else if (t === "d") {
        let k = j + 1; while (T[k] === " ") k++;
        if (!/^[a-zA-Z]$/.test(T[k] || "")) continue;
        if (nest) nest--; else if (!best || depth <= best.depth) best = { j, k, depth };
        j = k;
      }
    }
    if (!best) return ["_", seq(["}", ")"])];
    const { j, k } = best, v = T[k];
    if (best.depth) {                       // дифференциал внутри скобок или числителя дроби
      let a = j - 1; while (T[a] === " ") a--;
      T.splice(j, k - j + 1, ...(T[a] === "{" && T[k + 1] === "}" ? ["1"] : []));
      skip(); return [v, one()];
    }
    const rest = T.splice(j);            // вложенный интеграл не должен видеть чужой дифференциал
    let body = ""; while (i < T.length) body += one();
    T.push(...rest); i = k + 1;
    return [v, body.trim() || "1"];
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

const fire = el => el.dispatchEvent(new Event("input", { bubbles: true }));
/* ── клавиатура внутри окна инструмента: на компьютере слева, на телефоне на всё окно ── */
const phone = matchMedia("(max-width:1000px)");
const cur = () => !phone.matches && target?._mf ? target._mf : field;
let target = null, pad, field, shown, rd, out, mxBox, enter;
const act = { put: s => { const f = cur(); if (s) { MF.insert(f, s); fire(f); } else f.focus(); }, cmd: c => { const f = cur(); if (c === "back" && !MF.read(f)) return void f.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true })); MF.command(f, c); fire(f); } };
const own = () => target && target._angle;
const result = () => {
  const r = target?.closest(".calc-line")?.querySelector(".calc-res"), [v, s] = out.children;
  out.hidden = !r; v.className = r ? r.className : "calc-res"; v.innerHTML = r ? r.innerHTML : "";
  s.hidden = !r || r.sw.hidden; if (!s.hidden) { s.dec = r.sw.dec; FACE(s); }
};
const build = () => {
  pad = document.createElement("div"); pad.className = "kb"; pad.hidden = true; pad.setAttribute("role", "dialog"); pad.setAttribute("aria-label", "Клавиатура формул");
  pad.innerHTML = '<div class="kb-top"><div class="kb-head"><button type="button" class="io-btn kb-copy" aria-label="Копировать">' + ICON("M9 9h11v11H9zM5 15V4h11") + '</button><button type="button" class="io-btn kb-paste" aria-label="Вставить">' + ICON("M9 5H6v16h12V5h-3M9 3h6v4H9z") + '</button><button type="button" class="io-btn kb-clear" aria-label="Очистить поле">' + ICON("M19 3l-7 7M9 9l6 6M9 9c-1 3-3 4-6 5l7 7c1-3 2-5 5-6M6 17l3-2M9 20l2-3") + '</button><button type="button" class="io-btn kb-done" aria-label="Скрыть клавиатуру">' + ICON("M5 8l7 7 7-7") + '</button></div></div><div class="kb-res" aria-live="polite"></div><div class="calc-keys kb-arrows"></div><div class="calc-keys kb-num"></div><div class="calc-keys kb-fn"></div><button type="button" class="fn-add kb-enter">Добавить</button><div class="calc-keys kb-mx"></div>';
  field = MF.create(); pad.querySelector(".kb-top").append(field);
  pad.querySelector(".kb-copy").addEventListener("click", () => navigator.clipboard?.writeText(target.value));
  pad.querySelector(".kb-paste").addEventListener("click", async () => { const s = await navigator.clipboard?.readText(); if (s) act.put(s); }); out = pad.querySelector(".kb-res"); const sw = SWITCH(() => {}); sw.onclick = () => { target?.closest(".calc-line")?.querySelector(".calc-res").sw.click(); result(); }; out.innerHTML = '<span class="calc-res"></span>'; out.append(sw); enter = pad.querySelector(".kb-enter");
  const [arrows, num, fn, mx] = [".kb-arrows", ".kb-num", ".kb-fn", ".kb-mx"].map(c => pad.querySelector(c)); mxBox = mx;
  pad.querySelector(".kb-clear").addEventListener("click", () => { const f = cur(); f.executeCommand("deleteAll"); fire(f); f.focus(); });
  rd = KEYPAD.mount(fn, act, {
    get: () => own() ? !!target._deg : KEYPAD.deg(),
    set: d => { if (own()) { target._deg = d; target._angle(d); } else KEYPAD.setDeg(d); result(); }
  });
  MC.keys(arrows, KEYPAD.NUMK.filter(k => k[3] && k[3] !== "back"), "is-num", act);
  MC.keys(num, KEYPAD.NUMK.filter(k => !k[3] || k[3] === "back"), "is-num", act);
  field.addEventListener("input", () => { const v = MF.read(field); if (target && target.value !== v) { target.value = v; fire(target); } result(); });
  document.addEventListener("input", e => { if (!pad.hidden && e.target === target && MF.read(field) !== target.value) { MF.load(field, target.value); result(); } });
  pad.querySelector(".kb-done").addEventListener("click", close);
  enter.addEventListener("click", () => { const go = target?._enter; close(); go && go(); });
  pad.addEventListener("keydown", e => {
    if (e.key !== "Escape" && e.key !== "Enter") return;
    e.preventDefault(); e.stopPropagation();
    if (e.key === "Enter" && target?.matches(".calc-in")) document.getElementById("calc-new").click(); else if (e.key === "Enter" && target?._enter) enter.click(); else close();
  });
};
/* на компьютере клавиатура — боковая панель слева: ширина меняется перетаскиванием её края */
const DEF = 360, MIN = 260;
let width = DEF, split;
try { width = +localStorage.getItem("kb-width") || DEF; } catch (e) {}
const fit = () => {
  const l = split?.parentElement; if (!l?.clientWidth) return;
  l.style.setProperty("--kw", Math.round(Math.max(MIN, Math.min(width, l.clientWidth - 340))) + "px");
};
const resize = w => { width = Math.max(MIN, Math.min(w, split.parentElement.clientWidth - 340)); fit(); try { localStorage.setItem("kb-width", Math.round(width)); } catch (e) {} };
/* у каждого окна свой край: после скрытия клавиатуры он остаётся слева, за него её можно вытянуть обратно */
const splitter = l => {
  const s = document.createElement("div");
  let drag = false, moved = false;
  s.className = "gl-split kb-split"; s.tabIndex = 0; s.append(document.createElement("span"));
  s.setAttribute("role", "separator"); s.setAttribute("aria-orientation", "vertical"); s.setAttribute("aria-label", "Ширина клавиатуры");
  const closed = () => s.classList.contains("is-closed");
  const show = () => open(s.last?.isConnected ? s.last : l.querySelector("input[data-field]"));
  s.addEventListener("pointerdown", e => { if (e.button) return; e.preventDefault(); s.setPointerCapture(e.pointerId); drag = true; moved = false; s.classList.add("on"); });
  s.addEventListener("pointermove", e => {
    if (!drag) return;
    const w = e.clientX - l.getBoundingClientRect().left - (parseFloat(getComputedStyle(l).getPropertyValue("--off")) || 10) - 7;
    if (w < MIN / 2) { if (!closed()) { close(); moved = true; } return; }
    if (closed()) show();
    moved = true; resize(w);
  });
  ["pointerup", "pointercancel"].forEach(n => s.addEventListener(n, e => { if (drag && !moved && closed() && e.type === "pointerup") show(); drag = false; s.classList.remove("on"); }));
  s.addEventListener("dblclick", () => { if (!closed()) resize(DEF); });
  s.addEventListener("keydown", e => {
    if (closed()) { if (e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); show(); } return; }
    const d = { ArrowLeft: -16, ArrowRight: 16 }[e.key]; if (!d) return;
    e.preventDefault();
    if (d < 0 && pad.offsetWidth <= MIN + 1) close(); else resize(pad.offsetWidth + d);
  });
  l.append(s);
  return s;
};
addEventListener("resize", () => fit());
const matrixKeys = () => {
  mxBox.textContent = "";
  const names = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
  MC.keys(mxBox, [["det", "\\det()", [5, 5]], ["inv", "inv()", [4, 4]], ["ref", "ref()", [4, 4]], ["rref", "rref()", [5, 5]], ["ᵀ", "^{T}"]], "is-fn", act);
  const box = document.createElement("div"), b = document.createElement("button");
  box.className = "calc-keys"; MC.keys(box, names.map(n => [n, n]), "is-fn", { ...act, put: s => { box.hidePopover(); act.put(s); } });
  b.type = "button"; b.className = "calc-key is-fn"; window.katex ? katex.render("A,\\,B,\\,C", b) : (b.textContent = "A, B, C"); b.setAttribute("aria-label", "Выбрать матрицу");
  ["mousedown", "pointerdown"].forEach(n => b.addEventListener(n, e => e.preventDefault()));
  KEYPAD.popup(b, box, "Матрицы");
  mxBox.append(b, box);
};
const leave = () => { pad.parentElement?.classList.remove("kb-on"); if (split) { split.classList.add("is-closed"); split.last = target; } };
const close = () => { if (!pad || pad.hidden) return; pad.hidden = true; leave(); target?._mf?.classList.remove("kb-target"); target && target.dispatchEvent(new Event("change", { bubbles: true })); target = null; };
const open = (el, quiet) => {
  if (el === target && pad && !pad.hidden) { if (quiet) return; if (phone.matches) field.focus(); else if (document.activeElement !== el._mf) el._mf?.focus(); return; }
  const layout = el.closest(".graph-layout") || document.body;
  if (!pad) build();
  leave(); target?._mf?.classList.remove("kb-target"); target = el; el._mf?.classList.add("kb-target");
  if (pad.parentElement !== layout) layout.append(pad);
  split = layout === document.body ? null : (layout.kbSplit ||= splitter(layout));
  split?.classList.remove("is-closed"); fit();
  layout.classList.add("kb-on"); pad.classList.toggle("kb-float", layout === document.body);
  const calc = !!el.closest("#subpanel-calculator");
  mxBox.hidden = !calc; if (calc) matrixKeys();
  enter.hidden = !el._enter;
  rd.rd.disabled = !own() && !el.closest("#subpanel-graphs,#subpanel-calculator"); rd.face();
  pad.hidden = false; MF.setup(field); MF.load(field, el.value); result(); if (!quiet) (phone.matches || !el._mf ? field : el._mf).focus();
};
/* при открытии окна калькулятора, мат. анализа или тригонометрии клавиатура появляется сразу */
const PANELS = ["#subpanel-calculator", "#subpanel-graphs", "#subpanel-trigonometry"];
const auto = () => { if (phone.matches) return; const el = PANELS.map(s => document.querySelector(s)).find(p => p && !p.hidden)?.querySelector("input[data-field]"); if (el) open(el, true); };
addEventListener("load", () => {
  PANELS.forEach(s => {
    const p = document.querySelector(s), stage = p?.querySelector(".graph-stage"); if (!stage) return;
    const h = document.createElement("button"); h.type = "button"; h.className = "kb-call"; h.setAttribute("aria-label", "Открыть клавиатуру"); h.innerHTML = ICON("M5 15l7-7 7 7");
    h.addEventListener("click", e => { e.stopPropagation(); const el = p.querySelector("input[data-field]"); if (el) open(el); });
    stage.append(h);
  });
  auto();
  PANELS.forEach(s => { const p = document.querySelector(s); if (p) new MutationObserver(auto).observe(p, { attributes: true, attributeFilter: ["hidden"] }); });
});
document.addEventListener("click", e => {
  if (!e.target.closest) return;
  const line = !e.target.closest("button") && e.target.closest(".calc-line");
  if (line) open(line.querySelector(".calc-in"));
  else if (e.target.matches("#q-vars input[data-field]")) open(e.target);
});

window.KB_OPEN = open; window.KB_CLOSE = close;
})();

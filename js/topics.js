/* Граф тем: настраиваемый граф + список тем + план по алгоритму Кана.
   Слева — темы (название, вес, описание, связи; перетаскивание), в центре — граф с бегущими импульсами
   (вершины неподвижны, стрелки рисуются протягиванием от вершины к вершине), справа — план по алгоритму Кана. */
(() => {
"use strict";
const cv = document.getElementById("tg-canvas");
if (!cv || !window.TOPICS) return;
const X = window.TOPICS, $ = id => document.getElementById(id), g = cv.getContext("2d");
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FONT = "600 11px font2,system-ui,sans-serif", LW = 92;
const KEY = "bm-topic-graph-v2", PKEY = "bm-topic-graph-panes";
const SWATCH = Object.keys(X.colors);
const secOf = id => S.sections.find(x => x.id === id) || S.sections[0];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dark = () => document.documentElement.dataset.theme === "dark";
const colOf = t => colKey((secOf(t.c) || {}).c);
const colKey = k => (X.colors[k] || X.colors.num)[dark() ? 1 : 0];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmtW = w => String(+(+w).toFixed(2)).replace(".", ",");
const uid = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const mixHex = (a, b, k) => { const p = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), q = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, "0")).join(""); };

/* ───────────── данные ───────────── */
let S = null;                       // {tpl, dirty, total, topics:[{id,name,w,desc,c,x,y}], edges:[[a,b]]}
let selId = null;

const newSection = () => ({ id: uid(), name: "Новый раздел", c: SWATCH[S.sections.length % SWATCH.length] });

function fromTemplate(id) {
  if (id === "empty" || !X.modes[id]) return { tpl: "empty", dirty: false, total: "", sections: [{ id: "s0", name: "Общий", c: "alg" }], topics: [], edges: [] };
  const m = X.modes[id];
  const topics = m.nodes.map((q, i) => ({ id: "t" + i, name: q[2], w: q[5] || 1, desc: q[3] || "", c: m.sections[q[1]][1], x: 0, y: 0 }));
  const byCode = new Map(m.nodes.map((q, i) => [q[0], "t" + i]));
  const edges = m.edges.map(e => e.split(">")).map(([a, b]) => [byCode.get(a), byCode.get(b)]).filter(e => e[0] && e[1]);
  const sections = m.sections.map(([name, c]) => ({ id: c, name, c }));
  return { tpl: id, dirty: false, total: "", sections, topics, edges };
}

function loadSaved() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    return d && d.v === 2 ? parseState(d) : null;
  } catch (e) { return null; }
}
function parseState(d) {
    if (!d || !Array.isArray(d.topics) || !Array.isArray(d.edges)) return null;
    const topics = d.topics.filter(t => t && typeof t.id === "string").map(t => ({
      id: t.id, name: String(t.name || ""), w: t.w > 0 ? +t.w : 1, desc: String(t.desc || ""),
      c: String(t.c || "num"), x: +t.x || 0, y: +t.y || 0
    }));
    const ids = new Set(topics.map(t => t.id));
    const edges = d.edges.filter(e => Array.isArray(e) && ids.has(e[0]) && ids.has(e[1]) && e[0] !== e[1]);
    const names = new Map(Object.values(X.modes).flatMap(m => m.sections).map(([n, c]) => [c, n]));
    const sections = Array.isArray(d.sections) && d.sections.length ? d.sections.filter(x => x && typeof x.id === "string").map(x => ({ id: x.id, name: String(x.name || ""), c: SWATCH.includes(x.c) ? x.c : "num" })) : [...new Set(topics.map(t => t.c))].map(c => ({ id: c, name: names.get(c) || "Раздел", c }));
    if (!sections.length) sections.push({ id: "s0", name: "Общий", c: "alg" });
    topics.forEach(t => { if (!sections.some(x => x.id === t.c)) t.c = sections[0].id; });
    return { tpl: d.tpl || "empty", dirty: !!d.dirty, total: String(d.total || ""), sections, topics, edges };
}
let saveT = 0;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign({ v: 2 }, S))); } catch (e) {} }, 150); };
const touch = key => { S.dirty = true; record(key); save(); markTpl(); };

/* ───────────── история: отмена и повтор ───────────── */
const past = [], future = [];
let last = "", lastKey = "", lastT = 0;
const stateStr = () => JSON.stringify(S, (k, v) => k === "x" || k === "y" ? undefined : v);
function record(key) {
  const now = stateStr();
  if (now === last) return;
  const merge = key && key === lastKey && Date.now() - lastT < 1000;   // набор текста — один шаг истории
  if (!merge) { past.push(last); if (past.length > 100) past.shift(); }
  future.length = 0; last = now; lastKey = key || ""; lastT = Date.now();
  markHistory();
}
function markHistory() { $("tg-undo").disabled = !past.length; $("tg-redo").disabled = !future.length; }
function travel(from, to) {
  if (!from.length || dragging) return;
  to.push(last); last = from.pop(); lastKey = "";
  const keep = selId;
  S = JSON.parse(last); S.topics.forEach(t => { t.x = t.y = 0; }); selId = byId(keep) ? keep : null;
  toast.hidden = true; afterStructure(true); save(); markTpl(); markHistory();
}
const undo = () => travel(past, future), redo = () => travel(future, past);
$("tg-undo").addEventListener("click", undo);
$("tg-redo").addEventListener("click", redo);
document.addEventListener("keydown", e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if (!(e.target === document.body || $("tg").contains(e.target))) return;
  const z = e.code === "KeyZ", y = e.code === "KeyY";
  if (z || y) { e.preventDefault(); (y || e.shiftKey ? redo : undo)(); }
});

const snap = () => JSON.stringify(S);
function restore(str) { S = JSON.parse(str); selId = null; afterStructure(true); record(); save(); markTpl(); }

const byId = id => S.topics.find(t => t.id === id);
function reaches(from, to) {
  const adj = new Map();
  S.edges.forEach(([a, b]) => { (adj.get(a) || adj.set(a, []).get(a)).push(b); });
  const seen = new Set([from]), st = [from];
  while (st.length) { const v = st.pop(); if (v === to) return true; (adj.get(v) || []).forEach(w => { if (!seen.has(w)) { seen.add(w); st.push(w); } }); }
  return false;
}
const hasEdge = (a, b) => S.edges.some(e => e[0] === a && e[1] === b);

function addEdge(a, b) {
  if (a === b) return false;
  if (hasEdge(a, b)) { msg("Такая связь уже есть"); return false; }
  if (reaches(b, a)) { msg("Связь создала бы цикл — так нельзя"); return false; }
  S.edges.push([a, b]); touch(); afterStructure(); return true;
}
function removeEdge(a, b) { S.edges = S.edges.filter(e => !(e[0] === a && e[1] === b)); touch(); afterStructure(); }

function addTopic() {
  const t = { id: uid(), name: "Новая тема", w: 1, desc: "", c: S.sections[0].id, x: 0, y: 0 };
  S.topics.push(t); touch(); selId = t.id;
  afterStructure(); reveal();
  const ni = list.querySelector(".tg-edit input[name=name]");
  if (ni) { ni.focus(); ni.select(); }
  if (!inView(t)) fit();
}
function delTopic(id) {
  const t = byId(id); if (!t) return;
  const before = snap();
  S.topics = S.topics.filter(q => q.id !== id);
  S.edges = S.edges.filter(e => e[0] !== id && e[1] !== id);
  if (selId === id) selId = null;
  touch(); afterStructure();
  msg("Тема «" + (t.name || "Без названия") + "» удалена", () => restore(before));
}
function loadTemplate(id) {
  const before = snap(), keep = S.total, had = S.dirty && S.topics.length;
  S = fromTemplate(id); S.total = keep; selId = null;
  afterStructure(true); record(); save(); markTpl();
  if (had) msg("Граф заменён шаблоном", () => restore(before));
}
/* ───────────── сообщения ───────────── */
const toast = $("tg-toast"); let toastT = 0;
function msg(text, undo) {
  toast.textContent = ""; toast.append(el("span", "", text));
  if (undo) { const b = el("button", "", "Отменить"); b.type = "button"; b.addEventListener("click", () => { toast.hidden = true; undo(); }); toast.append(b); }
  toast.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toast.hidden = true; }, undo ? 7000 : 3200);
}

/* ───────────── план: алгоритм Кана ───────────── */
function kahn() {
  const ix = new Map(S.topics.map((t, i) => [t.id, i])), indeg = new Map(S.topics.map(t => [t.id, 0])), adj = new Map(S.topics.map(t => [t.id, []]));
  S.edges.forEach(([a, b]) => { adj.get(a).push(b); indeg.set(b, indeg.get(b) + 1); });
  const order = new Map(S.sections.map((x, i) => [x.id, i]));   // в шаге: сначала раздел, потом вес
  const sortL = ids => ids.map(byId).sort((p, q) => order.get(p.c) - order.get(q.c) || p.w - q.w || ix.get(p.id) - ix.get(q.id));
  let cur = sortL(S.topics.filter(t => indeg.get(t.id) === 0).map(t => t.id)), done = 0;
  const steps = [];
  while (cur.length) {
    steps.push(cur); done += cur.length;
    const nx = [];
    cur.forEach(t => adj.get(t.id).forEach(s => { indeg.set(s, indeg.get(s) - 1); if (indeg.get(s) === 0) nx.push(s); }));
    cur = sortL(nx);
  }
  const placed = new Set(steps.flat().map(t => t.id));
  return { steps, rest: S.topics.filter(t => !placed.has(t.id)) };
}
const fmtTime = h => {
  const m = Math.round(h * 60);
  if (m < 60) return m + " мин";
  const hh = Math.floor(m / 60), mm = m % 60;
  return hh + " ч" + (mm ? " " + mm + " мин" : "");
};
const plan = $("tg-plan"), totalIn = $("tg-total"), sumEl = $("tg-sum");
function updatePlan() {
  const { steps, rest } = kahn(), T = parseFloat(String(S.total).replace(",", ".")), sumW = S.topics.reduce((a, t) => a + t.w, 0), top = plan.scrollTop;
  const useT = T > 0 && sumW > 0;
  plan.textContent = "";
  if (!S.topics.length) plan.append(el("p", "tg-empty", "Тем пока нет. Добавьте тему слева или выберите шаблон."));
  const row = t => {
    const b = el("button", "tg-pi" + (t.id === selId ? " sel" : "")); b.type = "button"; b.dataset.id = t.id;
    const d = el("i"); d.style.setProperty("--c", colOf(t));
    b.append(d, el("span", "tg-pi-name", t.name || "Без названия"), el("span", "tg-pi-w", "×" + fmtW(t.w)));
    if (useT) b.append(el("span", "tg-pi-t", fmtTime(t.w * T / sumW)));
    b.addEventListener("click", () => select(t.id, true));
    return b;
  };
  steps.forEach((st, k) => {
    const box = el("div", "tg-step"), h = el("h3");
    h.append(el("span", "", "Шаг " + (k + 1)), el("em", "", String(st.length)));
    box.append(h); st.forEach(t => box.append(row(t))); plan.append(box);
  });
  if (rest.length) {
    const box = el("div", "tg-step tg-warn"), h = el("h3");
    h.append(el("span", "", "Цикл в связях"), el("em", "", String(rest.length)));
    box.append(h, el("p", "", "Эти темы зависят друг от друга по кругу, поэтому в план не попали. Удалите лишнюю стрелку."));
    rest.forEach(t => box.append(row(t))); plan.append(box);
  }
  plan.scrollTop = top;
  sumEl.textContent = S.topics.length ? "Тем: " + S.topics.length + " · сумма весов: " + fmtW(sumW) + (useT ? " · всего " + fmtTime(T) : "") : "";
}
totalIn.addEventListener("input", () => { S.total = totalIn.value; touch("total"); updatePlan(); });

/* ───────────── список тем (слева) ───────────── */
const list = $("tg-list"), countEl = $("tg-count");
function renderList() {
  const top = list.scrollTop; list.textContent = "";
  countEl.textContent = String(S.topics.length);
  list.append(sectionsBox());
  const sel = byId(selId);
  S.topics.forEach(t => list.append(t === sel ? editor(t) : item(t)));   // редактор остаётся на месте темы
  if (!S.topics.length) list.append(el("p", "tg-empty", "Нажмите «+ Тема», чтобы добавить первую тему."));
  list.scrollTop = top;
}
function item(t) {
  const d = el("div", "tg-item"); d.dataset.id = t.id;
  const grip = el("button", "tg-grip"); grip.type = "button"; grip.title = "Перетащите или нажимайте ↑ ↓"; grip.setAttribute("aria-label", "Переместить тему «" + t.name + "»: перетащите или нажимайте стрелки вверх и вниз");
  grip.innerHTML = '<svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true"><g fill="currentColor"><circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></g></svg>';
  const dot = el("i", "tg-dot"); dot.style.setProperty("--c", colOf(t));
  const name = el("button", "tg-name", t.name || "Без названия"); name.type = "button";
  const w = el("span", "tg-w", "×" + fmtW(t.w));
  d.append(grip, dot, name, w);
  d.addEventListener("click", e => { if (!e.target.closest(".tg-grip")) select(t.id, true); });
  grip.addEventListener("pointerdown", e => startDrag(e, d));
  grip.addEventListener("keydown", e => keyMove(e, t.id));
  return d;
}

function chipsField(t, kind) {
  const prev = kind === "prev", box = el("div", "tg-field");
  box.append(el("label", "", prev ? "Следует за (что нужно знать до неё)" : "Следуют за ней (что открывает)"));
  const ids = S.edges.filter(e => prev ? e[1] === t.id : e[0] === t.id).map(e => prev ? e[0] : e[1]);
  const chips = el("div", "tg-chips");
  ids.map(byId).filter(Boolean).forEach(o => {
    const c = el("span", "tg-chip"), d = el("i"), nm = el("span", "", o.name || "Без названия"), x = el("button", "", "×");
    d.style.setProperty("--c", colOf(o)); x.type = "button"; x.title = "Убрать связь"; x.setAttribute("aria-label", "Убрать связь с «" + o.name + "»");
    x.addEventListener("click", () => prev ? removeEdge(o.id, t.id) : removeEdge(t.id, o.id));
    c.append(d, nm, x); chips.append(c);
  });
  if (ids.length) box.append(chips);
  const sel = el("select"); sel.append(new Option("+ Добавить тему…", ""));
  S.topics.forEach(o => {
    if (o === t) return;
    const ok = prev ? !hasEdge(o.id, t.id) && !reaches(t.id, o.id) : !hasEdge(t.id, o.id) && !reaches(o.id, t.id);
    if (ok) sel.append(new Option(o.name || "Без названия", o.id));
  });
  sel.disabled = sel.options.length < 2;
  sel.addEventListener("change", () => { if (sel.value) prev ? addEdge(sel.value, t.id) : addEdge(t.id, sel.value); });
  box.append(sel);
  return box;
}
function editor(t) {
  const d = el("div", "tg-item tg-edit"); d.dataset.id = t.id;
  const head = el("div", "tg-edit-head"), dot = el("i", "tg-dot"); dot.style.setProperty("--c", colOf(t));
  head.append(dot, el("b", "", "Тема"));
  const ok = el("button", "tg-btn", "Готово"); ok.type = "button"; ok.addEventListener("click", () => select(null)); head.append(ok);
  const f1 = el("div", "tg-field"), nl = el("label", "", "Название"), ni = el("input"); ni.name = "name"; ni.type = "text"; ni.value = t.name; ni.autocomplete = "off"; nl.htmlFor = ni.id = "tg-f-name";
  ni.addEventListener("input", () => { t.name = ni.value; touch("name" + t.id); rebuild(); updatePlan(); });
  f1.append(nl, ni);
  const f2 = el("div", "tg-field"), wl = el("label", "", "Вес (коэффициент сложности)"), wi = el("input"); wi.type = "number"; wi.min = "0.1"; wi.step = "0.5"; wi.value = t.w; wl.htmlFor = wi.id = "tg-f-w";
  wi.addEventListener("input", () => { const v = parseFloat(wi.value.replace(",", ".")); if (v > 0) { t.w = v; touch("w" + t.id); rebuild(); updatePlan(); } });
  wi.addEventListener("blur", () => { wi.value = t.w; });
  f2.append(wl, wi);
  const f3 = el("div", "tg-field"), cl = el("label", "", "Раздел"), ss = el("select");
  S.sections.forEach(x => ss.append(new Option(x.name || "Без названия", x.id, false, x.id === t.c)));
  cl.htmlFor = ss.id = "tg-f-sec";
  ss.addEventListener("change", () => { t.c = ss.value; touch(); afterStructure(); });
  f3.append(cl, ss);
  const f4 = el("div", "tg-field"), dl = el("label", "", "Описание"), di = el("textarea"); di.value = t.desc; di.rows = 3; dl.htmlFor = di.id = "tg-f-desc";
  di.addEventListener("input", () => { t.desc = di.value; touch("desc" + t.id); });
  f4.append(dl, di);
  const acts = el("div", "tg-actions"), del = el("button", "tg-btn tg-btn-del", "Удалить тему"); del.type = "button"; del.addEventListener("click", () => delTopic(t.id)); acts.append(del);
  d.append(head, f1, f2, f3, f4, chipsField(t, "prev"), chipsField(t, "next"), acts);
  return d;
}

function select(id, scroll) {
  selId = id && byId(id) ? id : null;
  renderList(); updatePlan();
  if (selId && scroll) reveal();
  req();
}

// прокручивает только список (не страницу), если редактор не виден целиком
function reveal() {
  const ed = list.querySelector(".tg-edit"); if (!ed) return;
  const r = ed.getBoundingClientRect(), lr = list.getBoundingClientRect();
  if (r.top < lr.top || r.bottom > lr.bottom) list.scrollTop += r.top - lr.top - 8;
}

let secOpen = false;
function sectionsBox() {
  const box = el("details", "tg-secs"); box.open = secOpen;
  box.addEventListener("toggle", () => { secOpen = box.open; });
  box.append(el("summary", "", "Разделы: " + S.sections.length));
  const redraw = () => { touch(); afterStructure(); };
  S.sections.forEach(x => {
    const row = el("div", "tg-sec"), head = el("div", "tg-sec-head"), dot = el("i", "tg-dot"), name = el("input"), del = el("button", "tg-ib tg-ib-del", "×"), sw = el("div", "tg-swatches");
    dot.style.setProperty("--c", colKey(x.c)); name.value = x.name; name.setAttribute("aria-label", "Название раздела");
    name.addEventListener("change", () => { x.name = name.value; redraw(); });
    del.type = "button"; del.disabled = S.sections.length < 2 || S.topics.some(t => t.c === x.id);
    del.title = del.disabled ? "Сначала перенесите темы в другой раздел" : "Удалить раздел"; del.setAttribute("aria-label", del.title);
    del.addEventListener("click", () => { S.sections = S.sections.filter(q => q !== x); redraw(); });
    SWATCH.forEach((k, i) => {
      const b = el("button"); b.type = "button"; b.style.setProperty("--c", colKey(k)); b.setAttribute("aria-label", "Цвет раздела " + (i + 1)); b.setAttribute("aria-pressed", x.c === k);
      b.addEventListener("click", () => { x.c = k; redraw(); });
      sw.append(b);
    });
    head.append(dot, name, del); row.append(head, sw); box.append(row);
  });
  const add = el("button", "fn-add", "+ Раздел"); add.type = "button";
  add.addEventListener("click", () => { S.sections.push(newSection()); redraw(); });
  box.append(add);
  return box;
}

/* ───────────── перетаскивание тем ───────────── */
function listItems(except) { return [...list.children].filter(c => c.classList.contains("tg-item") && c !== except); }
function commitOrder() {
  const arr = listItems().map(e => byId(e.dataset.id)).filter(Boolean);
  if (arr.length !== S.topics.length) return;
  S.topics = arr; touch(); rebuild(); updatePlan();
}
function keyMove(e, id) {
  const d = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
  if (!d) return;
  e.preventDefault();
  const ids = listItems().map(x => x.dataset.id), i = ids.indexOf(id), j = i + d;
  if (j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  const arr = ids.map(byId);
  S.topics = arr; touch(); rebuild(); updatePlan(); renderList();
  const gr = list.querySelector('.tg-item[data-id="' + id + '"] .tg-grip');
  if (gr) { gr.focus(); gr.scrollIntoView({ block: "nearest" }); }
}
let dragging = false;
function startDrag(e, node) {
  if (dragging || (e.button != null && e.button > 0)) return;
  e.preventDefault();
  const pid = e.pointerId, sx = e.clientX, sy = e.clientY, rect = node.getBoundingClientRect(), grabY = sy - rect.top;
  const origNext = node.nextSibling, tch = e.pointerType !== "mouse";
  let started = false, ghost = null, lastY = sy, raf = 0, ty = 0;
  try { list.setPointerCapture(pid); } catch (_) {}

  const reposition = () => {
    const lr = list.getBoundingClientRect(), cy = lastY - grabY + rect.height / 2 - lr.top + list.scrollTop;
    const items = listItems(node);
    let before = null;
    for (const c of items) if (cy < c.offsetTop + c.offsetHeight / 2) { before = c; break; }
    const nextItem = (() => { let n = node.nextSibling; while (n && !(n.classList && n.classList.contains("tg-item"))) n = n.nextSibling; return n; })();
    if (before === nextItem) return;
    const first = new Map(items.map(c => [c, c.getBoundingClientRect().top]));
    items.forEach(c => c.getAnimations().forEach(a => a.cancel()));
    list.insertBefore(node, before);
    items.forEach(c => {
      const dy = first.get(c) - c.getBoundingClientRect().top;
      if (Math.abs(dy) > 1) c.animate([{ transform: "translateY(" + dy + "px)" }, { transform: "none" }], { duration: 190, easing: "cubic-bezier(.2,.8,.2,1)" });
    });
  };
  const tick = () => {
    raf = 0; if (!started) return;
    const lr = list.getBoundingClientRect(), z = 56;
    let v = 0;
    if (lastY < lr.top + z) v = -Math.ceil((lr.top + z - lastY) / z * 16);
    else if (lastY > lr.bottom - z) v = Math.ceil((lastY - (lr.bottom - z)) / z * 16);
    if (v) { const b = list.scrollTop; list.scrollTop += v; if (list.scrollTop !== b) reposition(); raf = requestAnimationFrame(tick); }
  };
  const begin = () => {
    started = true; dragging = true;
    ghost = node.cloneNode(true); ghost.classList.add("tg-ghost");
    ghost.style.cssText = "left:" + rect.left + "px;top:" + rect.top + "px;width:" + rect.width + "px;height:" + rect.height + "px";
    node.classList.add("is-ph"); node.style.height = rect.height + "px";
    document.body.append(ghost); document.body.classList.add("tg-dragging");
  };
  const move = ev => {
    if (ev.pointerId !== pid) return;
    lastY = ev.clientY;
    if (!started) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < (tch ? 4 : 3)) return; begin(); }
    ty = ev.clientY - sy;
    ghost.style.transform = "translateY(" + ty + "px) scale(1.02)";
    reposition();
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const finish = (ev, cancel) => {
    if (ev.pointerId !== pid) return;
    list.removeEventListener("pointermove", move); list.removeEventListener("pointerup", up); list.removeEventListener("pointercancel", cn);
    document.removeEventListener("keydown", esc, true);
    try { list.releasePointerCapture(pid); } catch (_) {}
    cancelAnimationFrame(raf);
    if (!started) return;
    if (cancel) list.insertBefore(node, origNext);
    const target = node.getBoundingClientRect().top - rect.top, gh = ghost;
    const fin = () => {
      gh.remove(); node.classList.remove("is-ph"); node.style.height = "";
      document.body.classList.remove("tg-dragging"); dragging = false;
      if (!cancel) { commitOrder(); renderList(); }
    };
    if (RM) fin(); else {
      const a = gh.animate([{ transform: "translateY(" + ty + "px) scale(1.02)" }, { transform: "translateY(" + target + "px) scale(1)" }], { duration: 170, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
      a.onfinish = fin; a.oncancel = fin;
    }
  };
  const up = ev => finish(ev, false), cn = ev => finish(ev, true);
  const esc = ev => { if (ev.key === "Escape") { ev.preventDefault(); finish({ pointerId: pid }, true); } };
  list.addEventListener("pointermove", move); list.addEventListener("pointerup", up); list.addEventListener("pointercancel", cn);
  document.addEventListener("keydown", esc, true);
}

/* ───────────── граф (холст) ───────────── */
let N = [], E = [], NB = new Map(), W = 0, H = 0, D = 1, V = { k: 1, x: 0, y: 0 }, hov = null, hovE = null, fade = 1, t0 = 0, raf = 0, gs = null, needFit = true, lastTap = null;
const pts = new Map();
const rad = w => clamp(5 + 4 * Math.sqrt(w), 6, 26);

const COLW = 170;
let cols = [];
function place() {
  const { steps, rest } = kahn(), order = new Map(S.sections.map((x, i) => [x.id, i]));
  cols = (rest.length ? [...steps, rest] : steps).map(c => c.map(t => NB.get(t.id)).sort((a, b) => order.get(a.t.c) - order.get(b.t.c) || a.i - b.i));
  const setY = c => {
    const hs = c.map(n => n.r * 2 + n.lines.length * 13 + 22);
    let y = -hs.reduce((a, b) => a + b, 0) / 2;
    c.forEach((n, i) => { n.y = Math.round(y + n.r); y += hs[i]; });
  };
  cols.forEach(setY);
  for (let p = 0; p < 6; p++) {          // меньше пересечений: вершина тянется к соседям
    const fwd = p % 2 === 0;
    (fwd ? cols : [...cols].reverse()).forEach(c => {
      const key = new Map(c.map(n => { const a = fwd ? n.inn : n.out; return [n, a.length ? a.reduce((s, m) => s + m.y, 0) / a.length : n.y]; }));
      c.sort((a, b) => key.get(a) - key.get(b)); setY(c);
    });
  }
  cols.forEach((c, k) => c.forEach(n => { n.x = n.t.x = k * COLW; n.t.y = n.y; }));
}
function rebuild() {
  NB = new Map();
  N = S.topics.map((t, i) => { const n = { t, id: t.id, i, x: t.x, y: t.y, out: [], inn: [], r: rad(t.w), label: t.name || "Без названия" }; NB.set(t.id, n); return n; });
  E = S.edges.map(([a, b]) => ({ s: NB.get(a), t: NB.get(b), key: a + ">" + b })).filter(e => e.s && e.t);
  E.forEach(e => { e.s.out.push(e.t); e.t.inn.push(e.s); });
  g.font = FONT;
  N.forEach(n => {
    const o = []; let cur = "";
    n.label.split(" ").forEach(w => { const nx = cur ? cur + " " + w : w; if (cur && g.measureText(nx).width > LW) { o.push(cur); cur = w; } else cur = nx; });
    cur && o.push(cur); n.lines = o; n.lw = Math.max(0, ...o.map(l => g.measureText(l).width));
  });
  place();
  req();
}
function afterStructure(refit) {
  rebuild(); renderList(); updatePlan(); totalIn.value = S.total;
  if (refit) { fit(); fade = RM ? 1 : 0; t0 = performance.now(); }
  req();
}
const narrow = () => matchMedia("(max-width:1000px)").matches;
function insets() {
  const o = { l: 0, r: 0, t: 0, b: 0 }, box = $("tg");
  if (narrow() && !box.classList.contains("is-full")) return o;
  const c = cv.getBoundingClientRect(), L = box.querySelector(".tg-left").getBoundingClientRect(), R = box.querySelector(".tg-right").getBoundingClientRect();
  const noL = box.classList.contains("no-l"), noR = box.classList.contains("no-r");
  if (narrow()) { if (!noL) o.t = L.bottom - c.top + 14; if (!noR) o.b = c.bottom - R.top + 14; }
  else { if (!noL) o.l = L.right - c.left + 14; if (!noR) o.r = c.right - R.left + 14; }
  return o;
}
const view = () => { const o = insets(), w = Math.max(1, W - o.l - o.r), h = Math.max(1, H - o.t - o.b); return { w, h, x: o.l, y: o.t, cx: o.l + w / 2, cy: o.t + h / 2 }; };
function fit() {
  if (!W) { needFit = true; return; }
  needFit = false;
  const A = view();
  if (!N.length) { V = { k: 1, x: A.cx, y: A.cy }; return; }
  let a = 1e9, b = -1e9, u = 1e9, d = -1e9;
  N.forEach(n => { a = Math.min(a, n.x); b = Math.max(b, n.x); u = Math.min(u, n.y); d = Math.max(d, n.y); });
  const pad = 70, k = clamp(Math.min(A.w / (b - a + 2 * pad), A.h / (d - u + 2 * pad)), .15, 1.6);
  V.k = k; V.x = A.cx - (a + b) / 2 * k; V.y = A.cy - (u + d) / 2 * k;
}
const inView = t => { const x = t.x * V.k + V.x, y = t.y * V.k + V.y; const A = view(); return x > A.x + 20 && x < A.x + A.w - 20 && y > A.y + 20 && y < A.y + A.h - 20; };
function clampView() {
  if (!W || !N.length) return;
  let a = 1e9, b = -1e9, u = 1e9, d = -1e9;
  N.forEach(n => { a = Math.min(a, n.x); b = Math.max(b, n.x); u = Math.min(u, n.y); d = Math.max(d, n.y); });
  const A = view(), m = Math.min(220, A.w * .4, A.h * .4), k = V.k, lx = A.x + m - b * k, hx = A.x + A.w - m - a * k, ly = A.y + m - d * k, hy = A.y + A.h - m - u * k;
  V.x = lx > hx ? (lx + hx) / 2 : clamp(V.x, lx, hx); V.y = ly > hy ? (ly + hy) / 2 : clamp(V.y, ly, hy);
}
function zoomAt(px, py, f) { const k = clamp(V.k * f, .15, 4), r = k / V.k; V.x = px - (px - V.x) * r; V.y = py - (py - V.y) * r; V.k = k; clampView(); req(); }

const col = n => colOf(n.t);
function draw() {
  if (!W) return;
  $("tg-in").disabled = V.k >= 4; $("tg-out").disabled = V.k <= .15;
  const T = performance.now() / 1e3, C = TH(), act = hov || NB.get(selId) || null, near = act ? new Set([act, ...act.out, ...act.inn]) : null, k = V.k;
  const na = n => fade * (near ? near.has(n) ? 1 : .16 : 1);
  g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H);
  if (!N.length) { g.font = "600 14px font2,system-ui,sans-serif"; g.fillStyle = C.mut; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Граф пуст — добавьте тему слева", view().cx, view().cy); return; }
  g.save(); g.translate(V.x, V.y); g.scale(k, k); g.lineCap = "round";
  E.forEach((e, ei) => {
    const on = act && (e.s === act || e.t === act), he = hovE === e.key, s = e.s, t = e.t, dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const x2 = t.x - ux * (t.r + 3), y2 = t.y - uy * (t.r + 3), L = on || he ? 10 : 8, w = on || he ? 5 : 4, bx = x2 - ux * L, by = y2 - uy * L;
    g.globalAlpha = he ? 1 : fade * (near ? on ? 1 : .05 : .4);
    g.strokeStyle = g.fillStyle = he ? C.dred : on ? col(s) : C.mut;
    g.lineWidth = on || he ? 2 : 1.2;
    g.beginPath(); g.moveTo(s.x + ux * (s.r + 2), s.y + uy * (s.r + 2)); g.lineTo(bx, by); g.stroke();
    g.beginPath(); g.moveTo(x2, y2); g.lineTo(bx - uy * w, by + ux * w); g.lineTo(bx + uy * w, by - ux * w); g.closePath(); g.fill();
    const pa = RM ? 0 : fade * (near ? on ? 1 : 0 : .8);
    if (pa > 0) {
      const ph = (T / (4.2 + ei % 5 * .5) + ei * .381) % 1;
      if (ph < .5) {
        const u = ph * 2, span = Math.max(1, d - t.r - s.r - 5), e1 = u * u * (3 - 2 * u), q = (s.r + 2) + span * e1, tl = Math.min(30, Math.max(4, q - s.r - 2)), hx = s.x + ux * q, hy = s.y + uy * q;
        const ca = col(s), cb = col(t), cc = mixHex(ca, cb, e1), c0 = mixHex(ca, cb, Math.max(0, e1 - tl / span));
        const gr = g.createLinearGradient(hx - ux * tl, hy - uy * tl, hx, hy);
        gr.addColorStop(0, c0 + "00"); gr.addColorStop(1, cc);
        g.globalAlpha = pa * Math.sin(Math.PI * u); g.strokeStyle = gr; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(hx - ux * tl, hy - uy * tl); g.lineTo(hx, hy); g.stroke();
        g.fillStyle = cc; g.beginPath(); g.arc(hx, hy, 2.8, 0, 7); g.fill();
      }
    }
  });
  /* стрелка, которую тянет пользователь */
  const cn = gs && gs.conn && gs.p ? gs : null;
  let tgt = null;
  if (cn) {
    tgt = hit(gs.p, true, gs.n);
    const ok = tgt ? !hasEdge(gs.n.id, tgt.id) && !reaches(tgt.id, gs.n.id) : true, ex = tgt ? tgt.x : (gs.p[0] - V.x) / k, ey = tgt ? tgt.y : (gs.p[1] - V.y) / k, s = gs.n;
    const dx = ex - s.x, dy = ey - s.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, er = tgt ? tgt.r + 3 : 0, x2 = ex - ux * er, y2 = ey - uy * er;
    g.globalAlpha = 1; g.strokeStyle = g.fillStyle = ok ? C.acc : C.dred; g.lineWidth = 2.2; g.setLineDash([7, 5]);
    g.beginPath(); g.moveTo(s.x + ux * (s.r + 2), s.y + uy * (s.r + 2)); g.lineTo(x2 - ux * 9, y2 - uy * 9); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - ux * 10 - uy * 5, y2 - uy * 10 + ux * 5); g.lineTo(x2 - ux * 10 + uy * 5, y2 - uy * 10 - ux * 5); g.closePath(); g.fill();
  }
  N.forEach(n => {
    const tw = RM ? 0 : .5 + .5 * Math.sin(T * 1.4 + n.i * 2.3);
    if (!RM) { g.globalAlpha = na(n) * (.1 + .14 * tw); g.fillStyle = col(n); g.beginPath(); g.arc(n.x, n.y, n.r + 2 + tw * 3, 0, 7); g.fill(); }
    g.globalAlpha = na(n) * (RM ? 1 : .86 + .14 * tw);
    g.beginPath(); g.arc(n.x, n.y, n.r, 0, 7); g.lineWidth = 3; g.strokeStyle = C.bg; g.stroke(); g.fillStyle = col(n); g.fill();
    if (n.id === selId || n === hov || n === tgt || (cn && n === cn.n)) { g.globalAlpha = 1; g.beginPath(); g.arc(n.x, n.y, n.r + 4, 0, 7); g.lineWidth = 2; g.strokeStyle = n === tgt ? C.acc : C.ink; g.stroke(); }
  });
  g.restore();
  g.font = FONT; g.textAlign = "center"; g.textBaseline = "top"; g.lineJoin = "round";
  const pr = n => n.id === selId ? 2e3 : n === hov ? 1900 : near && near.has(n) ? 1e3 + n.out.length + n.inn.length : n.out.length + n.inn.length - n.i * .01, placed = [];
  const dots = N.map(n => { const r = n.r * k + 3; return [n, [n.x * k + V.x - r, n.y * k + V.y - r, 2 * r, 2 * r]]; });
  [...N].sort((a, b) => pr(b) - pr(a)).forEach(n => {
    const a = na(n); if (a < .5) return;
    const sx = n.x * k + V.x, sy = n.y * k + V.y + n.r * k + 3, w = n.lw + 8, h = n.lines.length * 13 + 2, bx = sx - w / 2, top = n.id === selId || n === hov;
    if (sx < -60 || sx > W + 60 || sy < -30 || sy > H + 10) return;
    const ov = p => bx < p[0] + p[2] && p[0] < bx + w && sy < p[1] + p[3] && p[1] < sy + h;
    if (!top && (placed.some(ov) || dots.some(d => d[0] !== n && ov(d[1])))) return;
    placed.push([bx, sy, w, h]); g.globalAlpha = a;
    n.lines.forEach((l, i) => { g.lineWidth = 3; g.strokeStyle = C.bg; g.strokeText(l, sx, sy + i * 13); g.fillStyle = near && near.has(n) || top ? C.ink : C.mut; g.fillText(l, sx, sy + i * 13); });
  });
  g.globalAlpha = 1;
}
let vis = true;
const live = () => !RM && vis && !document.hidden;
function frame() { raf = 0; if (fade < 1) fade = Math.min(1, (performance.now() - t0) / 380); draw(); if (fade < 1 || live()) raf = requestAnimationFrame(frame); }
function req() { raf || (raf = requestAnimationFrame(frame)); }
function size() {
  const r = cv.getBoundingClientRect(), w = r.width, h = r.height;
  if (!w || !h) return;
  D = window.devicePixelRatio || 1;
  const ch = Math.abs(w - W) > 1 || Math.abs(h - H) > 1;
  if (!ch && cv.width === Math.round(w * D)) return;
  const first = !W; const ow = W, oh = H;
  W = w; H = h; cv.width = Math.round(W * D); cv.height = Math.round(H * D);
  if (first || needFit) fit(); else { V.x += (W - ow) / 2; V.y += (H - oh) / 2; clampView(); }
  req();
}

const rel = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function hit(p, tch, skip) {
  let b = null, bd = 1e9;
  N.forEach(n => { if (n === skip) return; const d = Math.hypot(p[0] - (n.x * V.k + V.x), p[1] - (n.y * V.k + V.y)), r = Math.max(n.r * V.k + 4, 10) + (tch ? 10 : 0); if (d < r && d < bd) { b = n; bd = d; } });
  return b;
}
function hitEdge(p, tch) {
  let b = null, bd = tch ? 12 : 7;
  E.forEach(e => {
    const ax = e.s.x * V.k + V.x, ay = e.s.y * V.k + V.y, bx = e.t.x * V.k + V.x, by = e.t.y * V.k + V.y, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const u = clamp(((p[0] - ax) * dx + (p[1] - ay) * dy) / l2, 0, 1), d = Math.hypot(p[0] - (ax + u * dx), p[1] - (ay + u * dy));
    if (d < bd) { bd = d; b = e; }
  });
  return b;
}
cv.addEventListener("pointerdown", e => {
  cv.setPointerCapture(e.pointerId);
  const p = rel(e); pts.set(e.pointerId, p);
  if (pts.size === 1) { const tch = e.pointerType !== "mouse", n = hit(p, tch); gs = { n, x: p[0], y: p[1], mv: false, conn: false, tch, edge: n ? null : hitEdge(p, tch) }; }
  else if (gs) { gs.mv = true; gs.conn = false; gs.n = null; }
});
cv.addEventListener("pointermove", e => {
  const p = rel(e);
  if (!pts.has(e.pointerId)) {
    if (e.pointerType === "mouse") {
      const h = hit(p, false), he = h ? null : hitEdge(p, false), k = he ? he.key : null;
      if (h !== hov || k !== hovE) { hov = h; hovE = k; cv.style.cursor = h ? "pointer" : he ? "pointer" : ""; req(); }
    }
    return;
  }
  const o = pts.get(e.pointerId);
  if (pts.size === 1 && gs) {
    if (!gs.mv && Math.hypot(p[0] - gs.x, p[1] - gs.y) > (gs.tch ? 10 : 5)) { gs.mv = true; if (gs.n) { gs.conn = true; cv.style.cursor = "crosshair"; } }
    if (gs.mv) { if (gs.conn) gs.p = p; else { V.x += p[0] - o[0]; V.y += p[1] - o[1]; clampView(); } req(); }
  } else if (pts.size === 2) {
    const ids = [...pts.keys()], a = pts.get(ids[0]), b = pts.get(ids[1]), oc = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], od = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const nn = e.pointerId === ids[0] ? [p, b] : [a, p], nc = [(nn[0][0] + nn[1][0]) / 2, (nn[0][1] + nn[1][1]) / 2], nd = Math.hypot(nn[0][0] - nn[1][0], nn[0][1] - nn[1][1]);
    V.x += nc[0] - oc[0]; V.y += nc[1] - oc[1]; clampView(); od > 0 && zoomAt(nc[0], nc[1], nd / od);
  }
  pts.set(e.pointerId, p);
});
function end(e) {
  if (!pts.delete(e.pointerId)) return;
  if (pts.size || !gs) return;
  const s = gs; gs = null; cv.style.cursor = hov ? "pointer" : "";
  const ok = e.type === "pointerup";
  if (s.conn) { if (ok) { const t = hit(rel(e), true, s.n); if (t) addEdge(s.n.id, t.id); } req(); return; }
  if (s.mv || !ok) { req(); return; }
  if (s.n) { select(s.n.id, true); return; }
  if (s.edge) {
    const now = performance.now();
    if (lastTap && lastTap.k === s.edge.key && now - lastTap.t < 450) { lastTap = null; removeEdge(s.edge.s.id, s.edge.t.id); hovE = null; msg("Связь удалена"); }
    else { lastTap = { k: s.edge.key, t: now }; msg("Нажмите на стрелку ещё раз, чтобы удалить связь"); }
    return;
  }
  if (selId) select(null);
}
cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
cv.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && (hov || hovE) && !pts.size) { hov = null; hovE = null; cv.style.cursor = ""; req(); } });
cv.addEventListener("wheel", e => { if (!(e.ctrlKey || e.metaKey || document.activeElement === cv)) return; e.preventDefault(); const [x, y] = rel(e); zoomAt(x, y, Math.exp(-e.deltaY * (e.deltaMode ? 16 : 1) * .0015)); }, { passive: false });
cv.addEventListener("keydown", e => {
  const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
  if (d && N.length) { e.preventDefault(); const cur = N.findIndex(n => n.id === selId); select(N[((cur < 0 ? (d > 0 ? -1 : 0) : cur) + d + N.length) % N.length].id, true); }
  else if (e.key === "Escape") select(null);
  else if (e.key === "Delete" && selId) delTopic(selId);
  else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomAt(view().cx, view().cy, 1.2); }
  else if (e.key === "-") { e.preventDefault(); zoomAt(view().cx, view().cy, 1 / 1.2); }
  else if (e.key === "0") { e.preventDefault(); fit(); req(); }
});
$("tg-in").addEventListener("click", () => zoomAt(view().cx, view().cy, 1.3));
$("tg-out").addEventListener("click", () => zoomAt(view().cx, view().cy, 1 / 1.3));
$("tg-home").addEventListener("click", () => { fit(); req(); });
$("tg-add").addEventListener("click", addTopic);

/* ───────────── шаблоны ───────────── */
const tpls = [...document.querySelectorAll("[data-tpl]")];
function markTpl() { tpls.forEach(b => b.setAttribute("aria-pressed", String(!S.dirty && b.dataset.tpl === S.tpl))); }
tpls.forEach(b => b.addEventListener("click", () => loadTemplate(b.dataset.tpl)));

/* ───────────── скачать план (PDF в фирменном оформлении) ───────────── */
const esc = v => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
$("tg-dl").addEventListener("click", async e => {
  const b = e.currentTarget, label = b.textContent;
  if (!S.topics.length) return msg("В плане пока нет тем");
  b.disabled = true; b.textContent = "Готовим PDF…";
  try {
    if (!window.fqPdf) await new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "../js/pdf.js"; sc.onload = ok; sc.onerror = no; document.head.append(sc); });
    const { steps, rest } = kahn(), T = parseFloat(String(S.total).replace(",", ".")), sum = S.topics.reduce((a, t) => a + t.w, 0), blocks = [];
    let n = 0;
    (rest.length ? [...steps, rest] : steps).forEach((st, k) => {
      blocks.push({ k: "part", h: k < steps.length ? "Шаг " + (k + 1) : "Темы с циклом в связях" });
      st.forEach(t => blocks.push({ k: "task", n: ++n, h: "<p><b>" + esc(t.name || "Без названия") + "</b></p><p>" + esc(secOf(t.c).name) + (T > 0 ? ", " + fmtTime(t.w * T / sum) : "") + "</p>" + (t.desc ? "<p>" + esc(t.desc) + "</p>" : "") }));
    });
    const file = await window.fqPdf({ title: "План подготовки", cover: { eb: "Математика", t: "План подготовки", s: "Тем: " + S.topics.length + ", шагов: " + steps.length, v: T > 0 ? "Всего " + fmtTime(T) : "", who: "" }, blocks });
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = "plan.pdf"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } catch (err) { msg("Не удалось создать PDF"); }
  b.disabled = false; b.textContent = label;
});

/* ───────────── файл плана: сохранить и открыть ───────────── */
const FORMAT = "bm-topic-plan";
$("tg-save").addEventListener("click", () => {
  if (!S.topics.length) return msg("В плане пока нет тем");
  const data = JSON.stringify(Object.assign({ format: FORMAT, v: 1 }, JSON.parse(stateStr())), null, 1);
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: "application/json" })); a.download = "plan.json"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
});
const fileIn = $("tg-file");
$("tg-open").addEventListener("click", () => fileIn.click());
fileIn.addEventListener("change", async () => {
  const f = fileIn.files[0]; fileIn.value = "";
  if (!f) return;
  try {
    if (f.size > 1e6) throw 0;
    const d = JSON.parse(await f.text()), next = d.format === FORMAT && d.v === 1 ? parseState(d) : null;
    if (!next || next.topics.length > 500 || new Set(next.topics.map(t => t.id)).size !== next.topics.length) throw 0;
    next.dirty = true;   // открытый план не должен заменяться шаблоном
    S = next; selId = null; afterStructure(true); record(); save(); markTpl();
    msg("План открыт из файла", undo);
  } catch (e) { msg("Не получилось открыть: это не файл плана или он повреждён"); }
});

const fullBtn = document.querySelector("#tg .full-btn");
function setFull(on) {
  $("tg").classList.toggle("is-full", on); document.documentElement.style.overflow = document.body.style.overflow = on ? "hidden" : "";
  // полный экран самого браузера; разворачиваем всю страницу, чтобы перетаскивание тем оставалось видимым
  const root = document.documentElement, active = document.fullscreenElement || document.webkitFullscreenElement;
  const fn = on ? !active && (root.requestFullscreen || root.webkitRequestFullscreen) : active && (document.exitFullscreen || document.webkitExitFullscreen);
  if (fn) { const p = fn.call(on ? root : document); p && p.catch(() => {}); }
  fullBtn.querySelector("path").setAttribute("d", on ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"); fullBtn.setAttribute("aria-pressed", String(on)); fullBtn.setAttribute("aria-label", on ? fullBtn.dataset.labelOff : fullBtn.dataset.labelOn);
  applyPanes();
  requestAnimationFrame(() => { size(); fit(); req(); });
}
["fullscreenchange", "webkitfullscreenchange"].forEach(ev => document.addEventListener(ev, () => {
  if (!(document.fullscreenElement || document.webkitFullscreenElement) && $("tg").classList.contains("is-full")) setFull(false);
}));
fullBtn.addEventListener("click", () => setFull(!$("tg").classList.contains("is-full")));
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("tg").classList.contains("is-full")) setFull(false); });

/* ───────────── ползунки между панелями ───────────── */
const tg = $("tg"), splitL = $("tg-split-l"), splitR = $("tg-split-r");
let pane = { l: .26, r: .24 };
try { const p = JSON.parse(localStorage.getItem(PKEY)); if (p && p.l > 0 && p.r > 0) pane = { l: +p.l, r: +p.r }; } catch (e) {}
const MINP = 230, MIDMIN = 320, GAP = 28;
const hidden = { l: false, r: false };   // скрытые панели
const isFull = () => tg.classList.contains("is-full");
const isVert = () => isFull() && matchMedia("(max-width:1000px)").matches;
const minPane = () => isVert() ? 120 : MINP;
function applyPanes() {
  const v = isVert(), full = isFull(), w = (v ? tg.clientHeight : tg.clientWidth) - (full ? 32 : 20); if (w <= 0) return;
  const min = minPane(), mid = v ? 160 : MIDMIN, gap = v ? 44 : GAP, can = full || !narrow(), noL = can && hidden.l, noR = can && hidden.r;
  const l = noL ? 0 : clamp(pane.l * w, min, Math.max(min, w - gap - mid - (noR ? 0 : min)));
  const r = noR ? 0 : clamp(pane.r * w, min, Math.max(min, w - gap - mid - l));
  tg.style.setProperty("--pl", Math.round(l) + "px"); tg.style.setProperty("--pr", Math.round(r) + "px");
  tg.classList.toggle("no-l", noL); tg.classList.toggle("no-r", noR);
  splitL.setAttribute("aria-valuenow", Math.round(l / w * 100)); splitR.setAttribute("aria-valuenow", Math.round(r / w * 100));
  return [l, r, w];
}
const savePanes = () => { try { localStorage.setItem(PKEY, JSON.stringify(pane)); } catch (e) {} };
function splitter(node, side) {
  node.addEventListener("pointerdown", e => {
    e.preventDefault(); node.setPointerCapture(e.pointerId); node.classList.add("on"); document.body.classList.add("tg-resizing");
    const i = side === "l" ? 0 : 1;
    const mv = ev => {
      const rc = tg.getBoundingClientRect(), v = isVert(), pad = isFull() ? 16 : 10, size = (v ? rc.height : rc.width) - 2 * pad;
      const dist = (v ? (i ? rc.bottom - ev.clientY : ev.clientY - rc.top) : (i ? rc.right - ev.clientX : ev.clientX - rc.left)) - pad - 7;
      hidden[side] = dist < minPane() / 2;
      if (!hidden[side]) pane[side] = dist / size;
      const u = applyPanes(); if (u && !hidden[side]) pane[side] = u[i] / u[2];
    };
    const up = () => { node.removeEventListener("pointermove", mv); node.removeEventListener("pointerup", up); node.removeEventListener("pointercancel", up); node.classList.remove("on"); document.body.classList.remove("tg-resizing"); savePanes(); };
    node.addEventListener("pointermove", mv); node.addEventListener("pointerup", up); node.addEventListener("pointercancel", up);
  });
  node.addEventListener("keydown", e => {
    const v = isVert(), d = e.key === (v ? "ArrowUp" : "ArrowLeft") ? -1 : e.key === (v ? "ArrowDown" : "ArrowRight") ? 1 : 0; if (!d) return;
    e.preventDefault(); const i = side === "l" ? 0 : 1, grow = i ? -d : d, u = applyPanes(); if (!u) return;
    if (hidden[side]) { if (grow > 0) hidden[side] = false; }
    else if (grow < 0 && u[i] <= minPane() + 1) hidden[side] = true;
    else pane[side] = (u[i] + grow * (e.shiftKey ? 48 : 16)) / u[2];
    const n = applyPanes(); if (!hidden[side]) pane[side] = n[i] / n[2];
    savePanes();
  });
  node.addEventListener("dblclick", () => { pane = { l: .26, r: .24 }; hidden.l = hidden.r = false; applyPanes(); savePanes(); });
}
splitter(splitL, "l"); splitter(splitR, "r");
window.addEventListener("resize", applyPanes);

/* ───────────── запуск ───────────── */
S = loadSaved() || fromTemplate("profile");
if (!S.dirty && X.modes[S.tpl]) S = Object.assign(fromTemplate(S.tpl), { total: S.total });
applyPanes(); afterStructure(); markTpl(); last = stateStr(); markHistory();
new ResizeObserver(size).observe(cv);
document.addEventListener("themechange", () => { renderList(); updatePlan(); req(); });
document.fonts && document.fonts.ready.then(() => { rebuild(); });
"IntersectionObserver" in window && new IntersectionObserver(a => { vis = a[0].isIntersecting; vis && req(); }).observe(cv);
document.addEventListener("visibilitychange", () => { document.hidden || req(); });
size();
})();

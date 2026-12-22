/* Инструменты и граф тем на весь экран.
   На телефоне в полноэкранном режиме изображение (график, чертёж, 3D, граф) закреплено у верхнего края экрана
   и не меняется. Клавиатура/панель — «шторка» поверх него. Ползунок работает так же, как в графе тем:
   он стоит СНАРУЖИ, над панелью; если увести панель ниже половины минимальной высоты, она скрывается;
   двойное нажатие возвращает стандартную высоту. Когда панель раскрыта на весь экран, ползунок переходит
   внутрь неё и остаётся ниже фронтальной камеры и зоны жестов. */
(() => {
  const root = document.documentElement;
  const ICON = { enter: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", exit: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" };
  const doc = document;
  const FS = {                      // полный экран браузера (с запасным вариантом для старого Safari)
    element: () => doc.fullscreenElement || doc.webkitFullscreenElement || null,
    request: el => { const f = el.requestFullscreen || el.webkitRequestFullscreen; return f ? Promise.resolve(f.call(el)).catch(() => {}) : Promise.resolve(); },
    exit: () => { const f = doc.exitFullscreen || doc.webkitExitFullscreen; return f ? Promise.resolve(f.call(doc)).catch(() => {}) : Promise.resolve(); }
  };
  const HANDLE = 22;               // высота полосы ползунка (px), как в графе тем
  const MIN = 120;                 // минимальная высота панели, как в графе тем; ниже половины — панель скрыта
  const REACH = 56;                // ползунок не ближе стольких px к верхнему краю экрана (камера, вырез, зона жестов)
  const SNAP = 48;                 // ближе этого к краю (px) панель раскрывается на весь экран
  const DEFAULT_SHARE = 0.46;      // стандартная высота панели — не больше этой доли высоты изображения
  const KEY = "bm-tools-sheet";    // выбранная высота запоминается, как ширина панелей
  let current = null;              // инструмент, открытый сейчас на весь экран
  let safeTop = 0;                 // вырез под камеру, если браузер его сообщает (env(safe-area-inset-top))

  /* ── размер панели ── */
  const handleOf = l => l.querySelector(".gl-handle");
  const panelOf = l => l.querySelector(".graph-panel");
  const stageOf = l => l.querySelector(".graph-stage");
  const maxPanel = l => stageOf(l).offsetHeight;                   // панель может закрыть всё изображение
  const panelPx = l => { const v = parseFloat(l.style.getPropertyValue("--panel-h")); return isNaN(v) ? panelOf(l).offsetHeight : v; };
  const measureSafeTop = l => {
    const p = doc.createElement("div");
    p.style.cssText = "position:fixed;top:0;left:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px)";
    l.appendChild(p);
    safeTop = p.offsetHeight || 0;
    p.remove();
  };
  const sync = (l, px) => {                                        // применить высоту и положение ползунка
    const h = handleOf(l), max = maxPanel(l), full = px >= max;
    const drop = full ? Math.max(0, REACH + safeTop - stageOf(l).offsetTop) : 0;
    l.style.setProperty("--panel-h", px + "px");
    l.style.setProperty("--handle-drop", drop + "px");
    l.classList.toggle("panel-hidden", px <= 0);
    l.classList.toggle("panel-max", full);                         // на весь экран — ползунок внутри панели
    h && h.setAttribute("aria-valuenow", max > 0 ? Math.round(px / max * 100) : 0);
  };
  const setPanel = (l, px) => {
    const max = maxPanel(l);
    // если над панелью не хватает места для ползунка, она раскрывается на весь экран
    const snap = Math.max(SNAP, HANDLE + REACH + safeTop - stageOf(l).offsetTop);
    px = px < MIN / 2 ? 0 : Math.max(MIN, Math.min(max, px));
    if (px && max - px < snap) px = max;
    l.classList.add("panel-sized");
    sync(l, px);
  };
  const save = l => {
    const px = panelPx(l);
    if (px > 0) try { localStorage.setItem(KEY, px / maxPanel(l)); } catch (e) {}
  };
  const defaultPanel = l => {           // высота панели по её содержимому, но не больше доли изображения
    const p = panelOf(l), keep = p.style.height;
    p.style.height = "auto";
    const natural = p.offsetHeight;
    p.style.height = keep;
    const max = maxPanel(l);
    return Math.round(Math.max(HANDLE, Math.min(natural || max, max * DEFAULT_SHARE, max)));
  };
  const initPanel = l => {
    let share = 0;
    try { share = +localStorage.getItem(KEY) || 0; } catch (e) {}
    l.classList.remove("panel-sized", "panel-hidden", "panel-max");
    if (share > 0 && share <= 1) setPanel(l, Math.round(share * maxPanel(l)));
    else sync(l, defaultPanel(l));
  };
  const resetPanel = l => {
    l.classList.remove("panel-sized", "panel-hidden", "panel-max");
    l.style.removeProperty("--panel-h");
    l.style.removeProperty("--handle-drop");
    const h = handleOf(l);
    h && h.setAttribute("aria-valuenow", 50);
  };

  const wireHandle = l => {
    const h = handleOf(l);
    if (!h) return;
    l.insertBefore(h, panelOf(l));     // ползунок — сосед панели, а не её содержимое
    let drag = null;
    h.addEventListener("pointerdown", e => {
      if (e.button) return;
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      h.classList.add("on");
      drag = { y: e.clientY, start: panelPx(l), moved: false };
    });
    h.addEventListener("pointermove", e => {
      if (!drag) return;
      const dy = e.clientY - drag.y;
      if (Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) setPanel(l, drag.start - dy);       // тянем вверх — панель растёт
    });
    const end = () => {
      if (!drag) return;
      if (drag.moved) save(l);
      drag = null;
      h.classList.remove("on");
    };
    h.addEventListener("pointerup", end);
    h.addEventListener("pointercancel", end);
    h.addEventListener("dblclick", () => {
      try { localStorage.removeItem(KEY); } catch (e) {}
      initPanel(l);
    });
    h.addEventListener("keydown", e => {
      const d = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const px = panelPx(l), max = maxPanel(l), step = e.shiftKey ? 48 : 16;
      if (!px) { if (d > 0) setPanel(l, MIN); }
      else if (d < 0 && px <= MIN) setPanel(l, 0);
      else if (d < 0 && px >= max) setPanel(l, max - Math.max(SNAP, HANDLE + REACH + safeTop - stageOf(l).offsetTop));
      else if (d > 0 && max - px - step < Math.max(SNAP, HANDLE + REACH + safeTop - stageOf(l).offsetTop)) setPanel(l, max);
      else setPanel(l, px + d * step);
      save(l);
    });
  };

  /* ── полноэкранный режим инструмента ── */
  const setFull = (l, on) => {
    const b = l.querySelector(".full-btn");
    l.classList.toggle("is-full", on);
    root.classList.toggle("graph-full", on);
    if (b) {
      b.setAttribute("aria-pressed", on);
      b.setAttribute("aria-label", on ? b.dataset.labelOff : b.dataset.labelOn);
      b.querySelector("path").setAttribute("d", on ? ICON.exit : ICON.enter);
    }
    current = on ? l : null;
    if (on) { FS.request(l); measureSafeTop(l); initPanel(l); }
    else {
      resetPanel(l);
      if (FS.element()) FS.exit();
    }
    window.dispatchEvent(new Event("resize"));
    if (on) requestAnimationFrame(() => { if (current === l && !l.classList.contains("panel-sized")) initPanel(l); });   // размеры уточняются, когда браузер завершил переход
  };

  document.querySelectorAll(".graph-layout").forEach(l => {
    const b = l.querySelector(".full-btn");
    b && b.addEventListener("click", () => setFull(l, !l.classList.contains("is-full")));
    wireHandle(l);
  });
  const onFsChange = () => { if (current && FS.element() !== current) setFull(current, false); };
  document.addEventListener("fullscreenchange", onFsChange);
  document.addEventListener("webkitfullscreenchange", onFsChange);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && current) setFull(current, false); });
  addEventListener("resize", () => {            // поворот экрана: подогнать размер панели под новую высоту
    if (!current) return;
    if (current.classList.contains("panel-sized")) setPanel(current, current.classList.contains("panel-max") ? maxPanel(current) : panelPx(current));
    else initPanel(current);
  });
})();

/* ── инструменты: изображение на всё окно, панель поверх него с ползунком (как в графе тем) ── */
(() => {
  "use strict";
  const KEY = "bm-tools-pane", MIN = 230, MID = 320, DEF = 360;
  const wide = () => matchMedia("(min-width:1001px)").matches;
  let width = DEF;
  try { width = +localStorage.getItem(KEY) || DEF; } catch (e) {}
  const all = [];
  window.PANEL_INSET = node => {               // сколько px изображения закрыто панелью
    const l = node.closest(".graph-layout");
    if (!l || !wide() || !l.closest(".tools-section") || l.classList.contains("no-r")) return 0;
    return l.querySelector(".graph-panel").offsetWidth + (l.classList.contains("is-full") ? 16 : 10) + 14;
  };
  document.querySelectorAll(".tools-section .graph-layout").forEach(l => {
    const s = document.createElement("div");
    s.className = "gl-split"; s.tabIndex = 0; s.append(document.createElement("span"));
    s.setAttribute("role", "separator"); s.setAttribute("aria-orientation", "vertical"); s.setAttribute("aria-label", "Ширина панели");
    l.append(s);
    let hidden = false;
    const off = () => l.classList.contains("is-full") ? 16 : 10;
    const apply = () => {
      const w = l.clientWidth - 2 * off(); if (w <= 0) return;
      const px = hidden ? 0 : Math.round(Math.max(MIN, Math.min(width, w - MID)));
      l.style.setProperty("--pr", px + "px"); l.classList.toggle("no-r", hidden);
      s.setAttribute("aria-valuenow", Math.round(px / w * 100));
    };
    const save = () => { try { localStorage.setItem(KEY, Math.round(width)); } catch (e) {} };
    const set = px => { hidden = px < MIN / 2; if (!hidden) width = Math.max(MIN, Math.min(px, l.clientWidth - 2 * off() - MID)); apply(); };
    s.addEventListener("pointerdown", e => { if (e.button) return; e.preventDefault(); s.setPointerCapture(e.pointerId); s.classList.add("on"); });
    s.addEventListener("pointermove", e => { if (s.classList.contains("on")) set(l.getBoundingClientRect().right - e.clientX - off() - 7); });
    const end = () => { s.classList.remove("on"); save(); };
    s.addEventListener("pointerup", end); s.addEventListener("pointercancel", end);
    s.addEventListener("keydown", e => {
      const d = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0; if (!d) return;
      e.preventDefault();
      const step = e.shiftKey ? 48 : 16;
      if (hidden) { if (d > 0) { hidden = false; apply(); } }
      else if (d < 0 && l.querySelector(".graph-panel").offsetWidth <= MIN + 1) { hidden = true; apply(); }
      else set(l.querySelector(".graph-panel").offsetWidth + d * step);
      save();
    });
    s.addEventListener("dblclick", () => { width = DEF; hidden = false; apply(); save(); });
    all.push(apply);
    let shown = false;
    new ResizeObserver(() => {
      if (!l.clientWidth) return;
      apply();
      if (!shown) { shown = true; const h = l.querySelector('[id$="-home"]'); h && h.click(); }   // первый показ: центр в свободной части
    }).observe(l);
  });
  addEventListener("resize", () => all.forEach(f => f()));
})();

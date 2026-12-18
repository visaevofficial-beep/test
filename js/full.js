/* Инструменты и граф тем на весь экран.
   На телефоне в полноэкранном режиме изображение (график, чертёж, 3D, граф) закреплено у верхнего края экрана
   и не меняется. Клавиатура/панель — «шторка» поверх него, к её верхнему краю прикреплена ручка.
   Тяните ручку вверх-вниз: меняется только высота панели — от полностью скрытой до во весь экран.
   Нажатие на ручку скрывает панель или возвращает её. */
(() => {
  const root = document.documentElement;
  const ICON = { enter: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", exit: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" };
  const doc = document;
  const FS = {                      // полный экран браузера (с запасным вариантом для старого Safari)
    element: () => doc.fullscreenElement || doc.webkitFullscreenElement || null,
    request: el => { const f = el.requestFullscreen || el.webkitRequestFullscreen; return f ? Promise.resolve(f.call(el)).catch(() => {}) : Promise.resolve(); },
    exit: () => { const f = doc.exitFullscreen || doc.webkitExitFullscreen; return f ? Promise.resolve(f.call(doc)).catch(() => {}) : Promise.resolve(); }
  };
  const SNAP = 48;                 // ближе этого к краю (px) панель «прилипает» к скрытому / полному состоянию
  const DEFAULT_SHARE = 0.46;      // стандартная высота панели — не больше этой доли высоты изображения
  let current = null;              // инструмент, открытый сейчас на весь экран

  /* ── размер панели ── */
  const handleOf = l => l.querySelector(".gl-handle");
  const panelOf = l => l.querySelector(".graph-panel");
  const stageOf = l => l.querySelector(".graph-stage");
  const maxPanel = l => Math.max(0, stageOf(l).offsetHeight - (handleOf(l) ? handleOf(l).offsetHeight : 0));   // панель может закрыть всё изображение
  const panelPx = l => {
    if (l.classList.contains("panel-hidden")) return 0;
    const v = parseFloat(l.style.getPropertyValue("--panel-h"));
    return v || panelOf(l).offsetHeight;
  };
  const sync = (l, px) => {
    const h = handleOf(l), max = maxPanel(l);
    l.style.setProperty("--panel-h", px + "px");
    l.classList.toggle("panel-hidden", px === 0);
    h && h.setAttribute("aria-valuenow", max ? Math.round(px / max * 100) : 0);
  };
  const setPanel = (l, px) => {
    const max = maxPanel(l);
    px = Math.max(0, Math.min(max, px));
    if (px < SNAP) px = 0;
    else if (max - px < SNAP) px = max;
    l.classList.add("panel-sized");
    sync(l, px);
  };
  const defaultPanel = l => {           // высота панели по её содержимому, но не больше доли изображения
    const p = panelOf(l), keep = p.style.height;
    p.style.height = "auto";
    const natural = p.offsetHeight;
    p.style.height = keep;
    const max = maxPanel(l);
    return Math.round(Math.min(natural || max, max * DEFAULT_SHARE, max));
  };
  const initPanel = l => { l.classList.remove("panel-sized", "panel-hidden"); sync(l, defaultPanel(l)); };
  const resetPanel = l => {
    l.classList.remove("panel-sized", "panel-hidden");
    l.style.removeProperty("--panel-h");
    const h = handleOf(l);
    h && h.setAttribute("aria-valuenow", 50);
  };
  const togglePanel = l => { if (panelPx(l) > 0) setPanel(l, 0); else initPanel(l); };

  const wireHandle = l => {
    const h = handleOf(l);
    if (!h) return;
    let drag = null;
    h.addEventListener("pointerdown", e => {
      if (e.button) return;
      h.setPointerCapture(e.pointerId);
      drag = { y: e.clientY, start: panelPx(l), moved: false };
    });
    h.addEventListener("pointermove", e => {
      if (!drag) return;
      const dy = e.clientY - drag.y;
      if (Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) setPanel(l, drag.start - dy);       // тянем вверх — панель растёт
    });
    const end = e => {
      if (!drag) return;
      if (!drag.moved && e.type === "pointerup") togglePanel(l);
      drag = null;
    };
    h.addEventListener("pointerup", end);
    h.addEventListener("pointercancel", end);
    h.addEventListener("keydown", e => {
      const step = maxPanel(l) / 10;
      if (e.key === "ArrowUp") setPanel(l, panelPx(l) + step);
      else if (e.key === "ArrowDown") setPanel(l, panelPx(l) - step);
      else if (e.key === "Home") setPanel(l, 0);
      else if (e.key === "End") setPanel(l, maxPanel(l));
      else if (e.key === "Enter" || e.key === " ") togglePanel(l);
      else return;
      e.preventDefault();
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
    if (on) { FS.request(l); initPanel(l); }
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
    if (current.classList.contains("panel-sized")) { if (!current.classList.contains("panel-hidden")) { const px = parseFloat(current.style.getPropertyValue("--panel-h")); px && setPanel(current, px); } }
    else initPanel(current);
  });
})();

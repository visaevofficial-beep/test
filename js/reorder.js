/* Перестановка строк ввода (калькулятор, функции графика).
   REORDER.grip(подпись)                 — кнопка-«ручка» ⋮⋮ для строки
   REORDER.sortable(список, селектор, f) — строки списка можно перетаскивать за ручку (мышью, пальцем)
                                           или двигать стрелками ↑ ↓ на ручке; после каждой перестановки вызывается f() */
window.REORDER = (() => {
  const SVG = '<svg viewBox="0 0 14 20" aria-hidden="true"><circle cx="4" cy="4" r="1.7"/><circle cx="10" cy="4" r="1.7"/><circle cx="4" cy="10" r="1.7"/><circle cx="10" cy="10" r="1.7"/><circle cx="4" cy="16" r="1.7"/><circle cx="10" cy="16" r="1.7"/></svg>';

  const grip = label => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "row-grip";
    b.setAttribute("aria-label", label);
    b.title = label;
    b.innerHTML = SVG;
    return b;
  };

  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(.2,.8,.2,1)";
  const shift = el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;   // смещение от идущей анимации
  const scroller = el => {
    for (; el && el !== document.body; el = el.parentElement)
      if (/auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight) return el;
    return null;
  };
  let dragging = false;

  /* та же механика, что в графе тем: «призрак» за курсором, пустая рамка на месте строки,
     плавная раздвижка соседей, автопрокрутка у краёв, Escape отменяет перенос */
  const drag = (e, list, itemSel, node, onChange) => {
    const pid = e.pointerId, sx = e.clientX, sy = e.clientY, rect = node.getBoundingClientRect(), grabY = sy - rect.top;
    const origNext = node.nextSibling, box = scroller(list);
    const items = () => [...list.children].filter(c => c !== node && c.matches(itemSel));
    let started = false, ghost = null, wrap = null, lastY = sy, raf = 0, ty = 0;
    try { list.setPointerCapture(pid); } catch (_) {}

    const reposition = () => {
      const cy = lastY - grabY + rect.height / 2, all = items();
      if (!all.length) return;
      const before = all.find(c => { const r = c.getBoundingClientRect(); return cy < r.top - shift(c) + r.height / 2; }) || null;
      const ref = before || all[all.length - 1].nextSibling;
      if (ref === node || node.nextSibling === ref) return;
      const first = new Map(all.map(c => [c, c.getBoundingClientRect().top]));
      all.forEach(c => c.getAnimations().forEach(a => a.cancel()));
      list.insertBefore(node, ref);
      if (!RM) all.forEach(c => {
        const dy = first.get(c) - c.getBoundingClientRect().top;
        if (Math.abs(dy) > 1) c.animate([{ transform: "translateY(" + dy + "px)" }, { transform: "none" }], { duration: 190, easing: EASE });
      });
    };
    const tick = () => {
      raf = 0; if (!started || !box) return;
      const r = box.getBoundingClientRect(), z = 56;
      let v = 0;
      if (lastY < r.top + z) v = -Math.ceil((r.top + z - lastY) / z * 16);
      else if (lastY > r.bottom - z) v = Math.ceil((lastY - (r.bottom - z)) / z * 16);
      if (v) { const was = box.scrollTop; box.scrollTop += v; if (box.scrollTop !== was) reposition(); raf = requestAnimationFrame(tick); }
    };
    const begin = () => {
      started = true; dragging = true;
      ghost = node.cloneNode(true); ghost.classList.add("rd-ghost");
      const cs = getComputedStyle(node);
      ghost.style.cssText = "left:" + rect.left + "px;top:" + rect.top + "px;width:" + rect.width + "px;height:" + rect.height + "px";
      wrap = document.createElement("div"); wrap.className = list.className; wrap.id = list.id; wrap.style.display = "contents";   // стили строк списка действуют и на «призрак»
      ghost.style.font = cs.font; ghost.style.color = cs.color;
      node.style.height = rect.height + "px"; node.classList.add("is-ph"); list.classList.add("is-sorting");
      wrap.append(ghost); (document.fullscreenElement || document.webkitFullscreenElement || document.body).append(wrap);
      const src = node.querySelectorAll("math-field");   // копия math-field пустая: переносим формулы
      ghost.querySelectorAll("math-field").forEach((m, i) => m.setValue(src[i].value, { silenceNotifications: true }));
      document.body.classList.add("rd-dragging");
    };
    const move = ev => {
      if (ev.pointerId !== pid) return;
      lastY = ev.clientY;
      if (!started) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < (e.pointerType !== "mouse" ? 4 : 3)) return; begin(); }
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
      started = false;
      if (cancel) list.insertBefore(node, origNext);
      const target = node.getBoundingClientRect().top - rect.top;
      let done = false;
      const fin = () => {
        if (done) return; done = true;
        wrap.remove(); node.classList.remove("is-ph"); node.style.height = ""; list.classList.remove("is-sorting");
        document.body.classList.remove("rd-dragging"); dragging = false;
        if (!cancel && node.nextSibling !== origNext) onChange();
      };
      if (RM) fin(); else {
        const a = ghost.animate([{ transform: "translateY(" + ty + "px) scale(1.02)" }, { transform: "translateY(" + target + "px) scale(1)" }], { duration: 170, easing: EASE, fill: "forwards" });
        a.onfinish = fin; a.oncancel = fin;
      }
    };
    const up = ev => finish(ev, false), cn = ev => finish(ev, true);
    const esc = ev => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); finish({ pointerId: pid }, true); } };
    list.addEventListener("pointermove", move); list.addEventListener("pointerup", up); list.addEventListener("pointercancel", cn);
    document.addEventListener("keydown", esc, true);
  };

  const sortable = (list, itemSel, onChange) => {
    list.addEventListener("pointerdown", e => {
      const g = e.target.closest && e.target.closest(".row-grip");
      if (!g || e.button || dragging) return;
      const item = g.closest(itemSel);
      if (!item || item.parentNode !== list) return;
      e.preventDefault();
      drag(e, list, itemSel, item, onChange);
    });

    list.addEventListener("keydown", e => {
      const g = e.target.closest && e.target.closest(".row-grip");
      if (!g || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      const item = g.closest(itemSel);
      if (!item) return;
      const prev = item.previousElementSibling, next = item.nextElementSibling;
      e.preventDefault();
      if (e.key === "ArrowUp" && prev) list.insertBefore(item, prev);
      else if (e.key === "ArrowDown" && next?.matches(itemSel)) list.insertBefore(next, item);
      else return;
      g.focus();
      onChange();
    });
  };

  return { grip, sortable };
})();

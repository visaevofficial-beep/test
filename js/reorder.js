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

  const mid = el => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };

  const sortable = (list, itemSel, onChange) => {
    list.addEventListener("pointerdown", e => {
      const g = e.target.closest && e.target.closest(".row-grip");
      if (!g || e.button) return;
      const item = g.closest(itemSel);
      if (!item || item.parentNode !== list) return;
      e.preventDefault();
      g.setPointerCapture && g.setPointerCapture(e.pointerId);
      const grab = e.clientY - item.getBoundingClientRect().top;
      let moved = false;
      item.classList.add("is-dragging");
      list.classList.add("is-sorting");

      const follow = y => {                       // строка идёт за пальцем, пока её «естественное» место в списке меняется
        item.style.transform = "";
        const natural = item.getBoundingClientRect().top;
        item.style.transform = "translateY(" + (y - grab - natural) + "px)";
      };
      const move = ev => {
        const y = ev.clientY;
        follow(y);
        const center = y - grab + item.offsetHeight / 2;
        for (;;) {
          const prev = item.previousElementSibling, next = item.nextElementSibling;
          if (prev && center < mid(prev)) list.insertBefore(item, prev);
          else if (next && center > mid(next)) list.insertBefore(next, item);
          else break;
          moved = true;
          follow(y);
        }
      };
      const end = () => {
        g.removeEventListener("pointermove", move);
        g.removeEventListener("pointerup", end);
        g.removeEventListener("pointercancel", end);
        item.style.transform = "";
        item.classList.remove("is-dragging");
        list.classList.remove("is-sorting");
        moved && onChange();
      };
      g.addEventListener("pointermove", move);
      g.addEventListener("pointerup", end);
      g.addEventListener("pointercancel", end);
    });

    list.addEventListener("keydown", e => {
      const g = e.target.closest && e.target.closest(".row-grip");
      if (!g || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      const item = g.closest(itemSel);
      if (!item) return;
      const prev = item.previousElementSibling, next = item.nextElementSibling;
      e.preventDefault();
      if (e.key === "ArrowUp" && prev) list.insertBefore(item, prev);
      else if (e.key === "ArrowDown" && next) list.insertBefore(next, item);
      else return;
      g.focus();
      onChange();
    });
  };

  return { grip, sortable };
})();

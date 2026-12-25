// сохранение выбранной части плоскости в PNG
(() => {
  [["graph", "grafik"], ["plane", "planimetriya"]].forEach(([id, name]) => {
    const c = document.getElementById(id), stage = c?.closest(".graph-stage"); if (!stage) return;
    let tools = stage.querySelector(".graph-tools");
    if (!tools) { tools = document.createElement("div"); tools.className = "graph-tools"; stage.append(tools); }
    const btn = document.createElement("button");
    btn.type = "button"; btn.setAttribute("aria-label", "Сохранить картинку"); btn.title = "Сохранить картинку";
    btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>';
    tools.prepend(btn);
    btn.onclick = () => {
      if (stage.querySelector(".save-area")) return;
      const layer = document.createElement("div"); layer.className = "save-area";
      layer.innerHTML = '<i hidden></i><p>Выделите нужную часть</p><div><button type="button" disabled>Скачать</button><button type="button">Отмена</button></div>';
      stage.append(layer);
      const box = layer.querySelector("i"), [ok, cancel] = layer.querySelectorAll("button");
      let from = null, rect = null;
      const at = e => { const r = c.getBoundingClientRect(); return [Math.max(0, Math.min(r.width, e.clientX - r.left)), Math.max(0, Math.min(r.height, e.clientY - r.top))]; };
      ["pointerdown", "pointermove", "pointerup", "wheel", "click", "dblclick"].forEach(t => layer.addEventListener(t, e => e.stopPropagation()));
      layer.addEventListener("wheel", e => e.preventDefault(), { passive: false });
      layer.onpointerdown = e => { if (e.target.closest("button")) return; e.preventDefault(); layer.setPointerCapture(e.pointerId); from = at(e); };
      layer.onpointermove = e => {
        if (!from) return;
        const [x, y] = at(e), o = c.getBoundingClientRect(), l = layer.getBoundingClientRect();
        rect = { x: Math.min(x, from[0]), y: Math.min(y, from[1]), w: Math.abs(x - from[0]), h: Math.abs(y - from[1]) };
        Object.assign(box.style, { left: rect.x + o.left - l.left + "px", top: rect.y + o.top - l.top + "px", width: rect.w + "px", height: rect.h + "px" });
        box.hidden = false; ok.disabled = rect.w < 10 || rect.h < 10;
      };
      layer.onpointerup = layer.onpointercancel = () => { from = null; };
      cancel.onclick = () => layer.remove();
      ok.onclick = () => {
        const k = c.width / c.getBoundingClientRect().width, out = document.createElement("canvas"), g = out.getContext("2d");
        out.width = Math.round(rect.w * k); out.height = Math.round(rect.h * k);
        g.fillStyle = getComputedStyle(stage).backgroundColor; g.fillRect(0, 0, out.width, out.height);
        g.drawImage(c, rect.x * k, rect.y * k, rect.w * k, rect.h * k, 0, 0, out.width, out.height);
        out.toBlob(blob => {
          const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name + ".png";
          document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        });
        layer.remove();
      };
    };
  });
})();

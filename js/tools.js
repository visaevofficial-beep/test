(() => {
  const tabs = [...document.querySelectorAll("[data-sub]")], OLD = { algebra: "calculator", geometry: "constructions", trig: "trigonometry", constr: "constructions" };
  const show = el => tabs.forEach(t => { const on = t === el; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; document.getElementById("subpanel-" + t.dataset.sub).hidden = !on; });
  const pick = t => { show(t); history.replaceState(null, "", "#" + t.dataset.sub); };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => pick(t));
    t.addEventListener("keydown", e => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); n.click(); });
  });
  const fromHash = () => { const h = location.hash.slice(1), t = tabs.find(t => t.dataset.sub === (OLD[h] || h)); if (t) show(t); };
  fromHash(); addEventListener("hashchange", fromHash);
})();

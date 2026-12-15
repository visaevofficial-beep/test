/* Переходы между страницами без перезагрузки — только пока сайт открыт на весь экран.
   Обычный переход по ссылке выгружает страницу, и браузер выходит из полноэкранного режима.
   Поэтому в этом режиме мы сами подменяем содержимое <main> и заново запускаем скрипты страницы.
   Если что-то пошло не так — делаем обычный переход (как раньше). Вне полного экрана ничего не меняется. */
(() => {
  const doc = document, root = doc.documentElement;
  const PERSISTENT = /\/(palette|app|nav)\.js$/;     // эти скрипты живут всё время, остальные запускаются заново на каждой странице
  let gen = 0;                                        // номер «страницы»: всё, что создали скрипты прошлой страницы, перестаёт работать

  /* ── 1. Слушатели document/window и кадры анимации привязываем к номеру страницы ── */
  const addOrig = EventTarget.prototype.addEventListener, removeOrig = EventTarget.prototype.removeEventListener;
  const wrapped = new WeakMap();                      // исходная функция → обёртка
  EventTarget.prototype.addEventListener = function (type, fn, opts) {
    if ((this === doc || this === window) && typeof fn === "function") {
      let rec = wrapped.get(fn);
      if (!rec || rec.g !== gen) {
        const g = gen;
        rec = { g, w: function (e) { return g === gen ? fn.call(this, e) : undefined; } };
        wrapped.set(fn, rec);
      }
      return addOrig.call(this, type, rec.w, opts);
    }
    return addOrig.call(this, type, fn, opts);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, opts) {
    if ((this === doc || this === window) && typeof fn === "function") { const rec = wrapped.get(fn); if (rec) fn = rec.w; }
    return removeOrig.call(this, type, fn, opts);
  };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => { const g = gen; return raf(t => { if (g === gen) cb(t); }); };

  /* ── 2. Загрузка и подмена страницы ── */
  const cache = new Map();
  const load = async url => {
    if (cache.has(url)) return cache.get(url);
    const r = await fetch(url, { credentials: "same-origin" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const d = new DOMParser().parseFromString(await r.text(), "text/html");
    if (!d.querySelector("main")) throw new Error("нет <main>");
    cache.set(url, d);
    return d;
  };
  const key = u => u.pathname + u.search;
  let shown = key(location);                          // какая страница показана сейчас
  let busy = false;

  const syncChrome = d => {                           // ссылки в шапке и подвале зависят от глубины страницы — обновляем
    for (const sel of [".header", ".footer"]) {
      const from = d.querySelector(sel), to = doc.querySelector(sel);
      if (!from || !to) throw new Error("нет " + sel);
      const a1 = [...from.querySelectorAll("a[href]")], a2 = [...to.querySelectorAll("a[href]")];
      if (a1.length !== a2.length) throw new Error("разная шапка");
      a2.forEach((el, i) => {
        el.setAttribute("href", a1[i].getAttribute("href"));
        a1[i].hasAttribute("aria-current") ? el.setAttribute("aria-current", a1[i].getAttribute("aria-current")) : el.removeAttribute("aria-current");
      });
      const i1 = [...from.querySelectorAll("img")], i2 = [...to.querySelectorAll("img")];
      i2.forEach((el, i) => i1[i] && el.setAttribute("src", i1[i].getAttribute("src")));
    }
  };
  const syncMeta = d => {
    doc.title = d.title;
    for (const sel of ['meta[name="description"]', 'link[rel="canonical"]']) {
      const from = d.querySelector(sel), to = doc.querySelector(sel);
      if (from && to) to.setAttribute(sel.startsWith("meta") ? "content" : "href", from.getAttribute(sel.startsWith("meta") ? "content" : "href"));
    }
  };
  const teardown = () => {
    gen++;                                            // скрипты прошлой страницы «засыпают»
    (window.__dispose || []).splice(0).forEach(fn => { try { fn(); } catch (_) {} });
    root.classList.remove("graph-full");
  };
  const runScripts = async (d, url) => {
    const srcs = [...d.querySelectorAll("script[src]")].map(s => new URL(s.getAttribute("src"), url).href).filter(h => !PERSISTENT.test(new URL(h).pathname));
    for (const src of srcs) {
      await new Promise((ok, fail) => {
        const s = doc.createElement("script");
        s.src = src; s.async = false;
        s.onload = () => { s.remove(); ok(); };
        s.onerror = () => fail(new Error("не загрузился " + src));
        doc.body.appendChild(s);
      });
    }
  };

  const go = async (url, push) => {
    if (busy) return;
    busy = true;
    try {
      const target = new URL(url, location.href);
      const d = await load(target.href.split("#")[0]);
      teardown();
      if (push) history.pushState({ soft: 1 }, "", target.href);
      shown = key(target);
      syncMeta(d);
      syncChrome(d);
      doc.body.className = d.body.className;
      const fresh = doc.importNode(d.querySelector("main"), true);
      doc.querySelector("main").replaceWith(fresh);
      window.__reveal && window.__reveal(fresh);
      window.initNeon && window.initNeon(fresh);
      window.initSliders && window.initSliders(fresh);
      window.initBack && window.initBack(fresh);
      await runScripts(d, target.href);
      const el = target.hash && doc.querySelector(target.hash);
      el ? el.scrollIntoView() : window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      doc.dispatchEvent(new Event("soft-navigation"));
    } catch (err) {
      console.warn("Мягкий переход не удался, открываем страницу обычным способом:", err);
      location.href = url;
    } finally {
      busy = false;
    }
  };

  /* ── 3. Перехват ссылок (только в полноэкранном режиме) и кнопки «назад» ── */
  const soft = () => !!(window.FS && window.FS.element() && root.classList.contains("site-fs"));
  addOrig.call(doc, "click", e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    if (a.hasAttribute("data-back") && history.length > 1) return;          // кнопку «Назад» обработает history.back()
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || key(u) === shown) return;          // чужой сайт или якорь на этой же странице
    if (!(u.pathname.endsWith("/") || u.pathname.endsWith(".html"))) return;
    if (!soft()) return;
    e.preventDefault();
    go(u.href, true);
  }, true);
  addOrig.call(window, "popstate", () => { if (key(location) !== shown) go(location.href, false); });
})();

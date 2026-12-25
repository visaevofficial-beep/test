/* Отмена и повтор в окнах инструментов: всё, кроме набора с клавиатуры (у неё свои стрелки). */
document.querySelectorAll('.graph-layout').forEach(box => {
  const bar = box.querySelector('.graph-tools');
  if (!bar) return;
  const own = box.querySelector('[id$="-undo"]');              // у чертежей своя история: переносим кнопки в окно
  if (own) return bar.prepend(own, box.querySelector('[id$="-redo"]'));
  const all = s => [...box.querySelectorAll(s)];
  const calc = !!box.querySelector('#calc-lines');
  const inputs = () => all('input[data-field],select');
  let seq = 0;
  const key = i => i.id || (i.dataset.hk ||= (i.matches('.fn-input') ? 'f' : 'k') + ++seq);
  const get = () => JSON.stringify(calc ? CALC.get() : inputs().map(i => [key(i), i.value]));
  const set = data => {
    if (calc) return CALC.set(data);
    const want = data.map(d => d[0]).filter(k => k[0] === 'f'), fns = () => all('.fn-input');
    fns().forEach(i => { if (!want.includes(key(i))) i.closest('.fn-row').querySelector('.fn-del').click(); });
    const missing = want.filter(k => !fns().some(i => key(i) === k));
    missing.forEach(k => { box.querySelector('#g-add').click(); fns().pop().dataset.hk = k; });
    const values = new Map(data);
    requestAnimationFrame(() => inputs().forEach(i => {
      const v = values.get(key(i));
      if (v === undefined || i.value === v) return;
      i.value = v;
      i.dispatchEvent(new Event('input', { bubbles: true }));
      i.dispatchEvent(new Event('change', { bubbles: true }));
    }));
  };
  box.io = { get, set: d => set(JSON.parse(d)) };
  const past = [], future = [];
  let now, timer, busy;
  const back = 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5';
  const button = (label, d, from, to) => {
    const b = document.createElement('button');
    b.type = 'button'; b.disabled = true; b.innerHTML = ICON(d); b.setAttribute('aria-label', label);
    b.onclick = () => {
      if (busy) return;
      commit();                       // сначала сохраняем то, что ещё не попало в историю
      if (!from.length) return;
      const step = from.pop(); busy = true; to.push(step);
      set(JSON.parse(step[d === back ? 0 : 1])); paint();
      requestAnimationFrame(() => requestAnimationFrame(() => { now = get(); busy = false; }));
    };
    return b;
  };
  const undo = button('Отменить', back, past, future);
  const redo = button('Вернуть', 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5', future, past);
  const paint = () => { undo.disabled = !past.length; redo.disabled = !future.length; };
  bar.prepend(undo, redo);
  const commit = () => {
    clearTimeout(timer);
    const s = get();
    if (now !== undefined && s !== now) { past.push([now, s]); future.length = 0; }
    now = s; paint();
  };
  const save = e => {
    if (busy || e.target === undo || e.target === redo || undo.contains(e.target) || redo.contains(e.target)) return;
    clearTimeout(timer); timer = setTimeout(commit, 500);
  };
  ['input', 'change', 'click'].forEach(t => document.addEventListener(t, save, true));
  addEventListener('load', () => setTimeout(() => { now = get(); }, 300));
});

/* Отмена и повтор в каждом окне инструментов (набор в клавиатуре считается одним действием). */
document.querySelectorAll('.graph-layout').forEach(box => {
  const bar = box.querySelector('.graph-tools');
  if (!bar) return;
  const own = box.querySelector('[id$="-undo"]');              // у чертежей своя история: переносим кнопки в окно
  if (own) return bar.prepend(own, box.querySelector('[id$="-redo"]'));
  const all = s => [...box.querySelectorAll(s)];
  const calc = !!box.querySelector('#calc-lines');
  const inputs = () => all('input[data-field],select');
  const get = () => JSON.stringify(calc ? CALC.get() : [all('.fn-input').length, inputs().map(i => i.value)]);
  const set = state => {
    const data = JSON.parse(state);
    if (calc) return CALC.set(data);
    const [n, values] = data;
    for (let k = all('.fn-input').length; k < n; k++) box.querySelector('#g-add').click();
    for (let k = all('.fn-input').length; k > n; k--) all('.fn-del').pop().click();
    requestAnimationFrame(() => inputs().forEach((i, k) => {
      if (k >= values.length || i.value === values[k]) return;
      i.value = values[k];
      i.dispatchEvent(new Event('input', { bubbles: true }));
      i.dispatchEvent(new Event('change', { bubbles: true }));
    }));
  };
  const past = [], future = [];
  let now, timer, busy;
  const button = (label, d, from, to) => {
    const b = document.createElement('button');
    b.type = 'button'; b.disabled = true; b.innerHTML = ICON(d); b.setAttribute('aria-label', label);
    b.onclick = () => {
      if (!from.length) return;
      busy = true; to.push(now); now = from.pop(); set(now); paint();
      setTimeout(() => busy = false, 600);
    };
    return b;
  };
  const undo = button('Отменить', 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5', past, future);
  const redo = button('Вернуть', 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5', future, past);
  const paint = () => { undo.disabled = !past.length; redo.disabled = !future.length; };
  bar.prepend(undo, redo);
  const save = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (busy || document.querySelector('.kb:not([hidden])')) return;
      const s = get();
      if (now !== undefined && s !== now) { past.push(now); future.length = 0; }
      now = s; paint();
    }, 300);
  };
  ['input', 'change', 'click'].forEach(t => document.addEventListener(t, save, true));
  addEventListener('load', save);
});

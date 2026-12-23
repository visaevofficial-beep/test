/* Точный вид числа: дробь, корень или доля π (совпадение до 1e-12). */
window.EXACT = x => {
  if (!Number.isFinite(x) || Number.isInteger(+x.toPrecision(12)) || Math.abs(x) > 1000) return '';
  const near = v => Math.abs(v - Math.round(v)) < 1e-12 * Math.max(1, Math.abs(v));
  const sign = x < 0 ? '−' : '', a = Math.abs(x);
  const show = (top, q) => `  (${sign}${top}${q > 1 ? '/' + q : ''})`;
  for (let q = 1; q <= 24; q++) {
    const pi = a * q / Math.PI;
    if (near(pi) && Math.round(pi)) return show((Math.round(pi) > 1 ? Math.round(pi) : '') + 'π', q);
    if (near(a * q)) return show(Math.round(a * q), q);
    const sq = (a * q) ** 2, n = Math.round(sq);
    if (n > 1 && n < 1000 && Math.abs(sq - n) < 1e-10) {
      let k = 1;
      for (let d = 2; d * d <= n; d++) if (n % (d * d) === 0) k = d;
      return show((k > 1 ? k : '') + '√' + n / (k * k), q);
    }
  }
  return '';
};

/* Ответ: точный вид (по умолчанию) или десятичный; кнопка видна, только когда точный есть. */
window.SWITCH = on => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'calc-sw'; b.hidden = true; b.onclick = on;
  return b;
};
window.SHOW = (el, text) => {
  const m = /^= (.*?)\s+\(([^()]+)\)$/.exec(text);
  if (!m) return TEX.result(el, text);
  el.sw.hidden = false;
  el.sw.textContent = el.dec ? 'точно' : '≈';
  el.sw.setAttribute('aria-label', el.dec ? 'Показать точный ответ' : 'Показать десятичную дробь');
  if (el.dec) return TEX.result(el, '= ' + m[1]);
  const [, sign, top, q] = /^([−-]?)(.*?)(?:\/(\d+))?$/.exec(m[2]);
  const t = top.replace('π', '\\pi ').replace(/√(\d+)/, '\\sqrt{$1}');
  TEX.render(el, '=' + (sign ? '-' : '') + (q ? `\\frac{${t}}{${q}}` : t));
};

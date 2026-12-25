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
  b.type = 'button'; b.className = 'calc-sw'; b.hidden = true; b.onclick = () => { b.dec = !b.dec; on(); };
  b.onmousedown = e => e.preventDefault();
  return b;
};
window.SHOW = (el, text) => {
  const m = /^= (.*?)\s+\(([^()]+)\)$/.exec(text);
  if (!m) return TEX.result(el, text);
  el.sw.hidden = false;
  FACE(el.sw);
  if (el.sw.dec) return TEX.result(el, '= ' + m[1]);
  const [, sign, top, q] = /^([−-]?)(.*?)(?:\/(\d+))?$/.exec(m[2]);
  const t = top.replace('π', '\\pi ').replace(/√(\d+)/, '\\sqrt{$1}');
  TEX.render(el, '=' + (sign ? '-' : '') + (q ? `\\frac{${t}}{${q}}` : t));
};
window.FACE = b => {
  if (window.katex) katex.render(b.dec ? 'F/\\mathbf{D}' : '\\mathbf{F}/D', b); else b.textContent = 'F/D';
  b.setAttribute('aria-label', b.dec ? 'Десятичный ответ. Переключить на точный' : 'Точный ответ. Переключить на десятичный');
};
window.SWAP = (s, a, b) => {
  const close = (j, stopAtFirst) => { for (let d = 0; j < s.length; j++) { if ('{('.includes(s[j])) d++; else if ('})'.includes(s[j])) { d--; if (stopAtFirst && !d) return j + 1; if (d < 0) return j; } } return j; };
  const keep = [];
  for (const m of s.matchAll(/\\(int|sum|prod)(?![a-z])/g)) {
    let j = m.index + m[0].length, lim, index = -1;
    while ((lim = /^\s*(?:\\limits)?\s*([_^])\s*/.exec(s.slice(j)))) {
      j += lim[0].length;
      const end = s[j] === '{' ? close(j, true) : j + (/^(\\[a-zA-Z]+|.)/.exec(s.slice(j))?.[0].length || 0);
      const v = lim[1] === '_' && new RegExp('^\\{?\\s*' + a + '\\s*=').exec(s.slice(j, end));
      if (v) index = j + v[0].indexOf(a);
      j = end;
    }
    if (m[1] === 'int') {
      const d = new RegExp('d\\s*' + a + '(?![a-zA-Z])').exec(s.slice(j));
      if (d) keep.push([j, j + d.index + d[0].length]);
    } else if (index >= 0) keep.push([index, index + 1], [j, close(j)]);
  }
  return s.replace(/\\(?:operatorname|mathrm|text)\{[^}]*\}|\\[a-zA-Z]+|[a-z]{2,}(?=\(|\\left)|rref|ref|inv|det|ans|tau|pi|d(?=[a-z]\s*\})|[a-z]/g, (t, at) => t !== a || keep.some(([x, y]) => at >= x && at < y) || (a === 'd' && /\\int/.test(s) && /^d\s*[a-z]/.test(s.slice(at))) ? t : b);
};

/* Единое поле формулы/числа: на странице только набранная формула, LaTeX виден лишь в клавиатуре. */
(() => {
  const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const isName = i => i.maxLength > 0 || /им[её]н/i.test(i.closest('label')?.textContent || '');
  const enhance = input => {
    if (input.dataset.field || input.classList.contains('kb-in') || isName(input)) return;
    input.dataset.field = '1';
    if (input.type === 'number') input.type = 'text';
    const mf = MF.create();
    mf.className = 'field';
    mf.setAttribute('aria-label', input.getAttribute('aria-label') || input.labels?.[0]?.textContent || 'Формула');
    if (input.placeholder && !/\\/.test(input.placeholder)) mf.setAttribute('placeholder', '\\text{' + input.placeholder + '}');
    const latex = v => /[\\{}]/.test(v) ? v : (v && TEX.line(v)) ?? v;
    let last;
    const draw = () => {
      const v = native.get.call(input);
      mf.classList.toggle('is-bad', input.classList.contains('is-bad'));
      if (v === last) return;
      last = v;
      MF.load(mf, latex(v));
    };
    Object.defineProperty(input, 'value', { get: () => native.get.call(input), set: v => { native.set.call(input, v); draw(); } });
    input.addEventListener('input', draw);
    input.addEventListener('change', draw);
    mf.addEventListener('input', e => {
      e.stopPropagation();
      last = MF.read(mf);
      native.set.call(input, last);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    mf.addEventListener('focusin', () => { input.dispatchEvent(new FocusEvent('focus')); KB_OPEN(input); });
    mf.addEventListener('focusout', () => input.dispatchEvent(new Event('change', { bubbles: true })));
    mf.addEventListener('keydown', e => {
      const key = k => input.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: false }));
      const line = input.matches('.calc-in'), row = input.closest('.calc-line');
      const go = el => setTimeout(() => el?.querySelector('.calc-in')?._mf?.focus());
      if (line && e.key === 'Enter') { key('Enter'); go(row.nextElementSibling); }
      else if (line && e.key === 'Backspace' && !input.value && row.parentElement.querySelectorAll('.calc-line').length > 1) { const to = row.previousElementSibling || row.nextElementSibling; key('Backspace'); go(to); }
      else if (line && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !/frac|sum|int|prod|binom/.test(input.value)) go(e.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling);
      else if (e.key === 'Enter' && input._enter) input._enter();
      else if (e.key === 'Escape') KB_CLOSE();
      else return;
      e.preventDefault(); e.stopPropagation();
    }, true);
    input._mf = mf;
    input.after(mf);
    MF.setup(mf);
    input.hidden = true;
    draw();
  };
  const scan = () => document.querySelectorAll('input:is([type=text],[type=number],:not([type]))').forEach(enhance);
  addEventListener('DOMContentLoaded', () => { scan(); new MutationObserver(scan).observe(document.body, { childList: true, subtree: true }); });
})();

window.ICON = d => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

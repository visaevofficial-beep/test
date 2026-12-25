/* Набор формулы прямо в готовом виде (MathLive): курсор ставится касанием, кода на экране нет. */
window.MF = (() => {
  const NAMED = /^(inv|ref|rref|mod|ans)(?=\(|$)/;
  /* что вставляет клавиша → вставка с пустыми местами */
  const template = s => s === '\\frac{}{}' ? '\\frac{#@}{#?}' : s.replace(NAMED, '\\operatorname{$1}').replace('\\left|\\right|', '\\left|#?\\right|')
    .replace(/\(\)/g, '\\left(#?\\right)').replace(/\{\}/g, '{#?}').replace('[]', '[#?]');
  /* что отдаёт редактор → запись, понятная вычислениям */
  const read = mf => mf.getValue('latex').replace(/\\placeholder(\[[^\]]*\])?\{\}/g, '').replace(/\\exponentialE/g, 'e')
    .replace(/\\differentialD/g, 'd').replace(/\\mleft/g, '\\left').replace(/\\mright/g, '\\right');
  const CMD = { left: 'moveToPreviousChar', right: 'moveToNextChar', back: 'deleteBackward', undo: 'undo', redo: 'redo' };
  /* Группа {…} после пределов ∫, Σ, Π невидима, но стиралась бы целиком: раскрываем её. */
  const unwrap = tex => {
    const end = (s, i) => { for (let d = 0; i < s.length; i++) { if (s[i] === '{') d++; else if (s[i] === '}' && !--d) return i; } return -1; };
    let s = String(tex);
    const re = /\\(?:int|sum|prod)(?![a-zA-Z])/g;
    while (re.exec(s)) {
      let i = re.lastIndex, m;
      while ((m = /^\s*(?:\\limits)?\s*[_^]\s*/.exec(s.slice(i)))) {
        i += m[0].length;
        i = s[i] === '{' ? end(s, i) + 1 : i + (/^(\\[a-zA-Z]+|.)/.exec(s.slice(i))?.[0].length || 0);
        if (!i) return s;
      }
      i += /^\s*/.exec(s.slice(i))[0].length;
      const j = s[i] === '{' ? end(s, i) : -1;
      if (j > 0) s = s.slice(0, i) + ' ' + s.slice(i + 1, j) + s.slice(j + 1);
    }
    return s;
  };
  return {
    read,
    create() {
      const mf = document.createElement('math-field');
      mf.className = 'kb-in';
      mf.mathVirtualKeyboardPolicy = 'manual';
      mf.setAttribute('aria-label', 'Формула');
      return mf;
    },
    setup(mf) { mf.menuItems = []; mf.smartFence = true; },
    load(mf, latex) { mf.setValue(unwrap(window.FENCE ? FENCE(latex) : latex), { silenceNotifications: true }); mf.position = mf.lastOffset; mf.resetUndo?.(); mf._mathfield?.snapshot?.(); },
    insert(mf, s) { if (s === '(' || s === ')') mf.executeCommand(['typedText', s, { simulateKeystroke: true }]); else mf.insert(template(s), { selectionMode: 'placeholder', format: 'latex' }); mf.focus(); },
    command(mf, name) { mf.executeCommand(CMD[name]); mf.focus(); },
  };
})();
MathfieldElement.soundsDirectory = null;

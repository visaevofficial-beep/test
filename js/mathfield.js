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
  const count = (s, re) => (s.match(re) || []).length;
  const TOKEN = /\\(?!left|right|placeholder|mathrm)[a-zA-Z]+|[0-9a-zA-Z+\-=,.!|()]/g, BOX = /\\(?:frac|sqrt|binom)/g;
  const erase = mf => {
    const before = mf.getValue('latex'), pos = mf.position, sel = !mf.selectionIsCollapsed;
    mf.executeCommand('deleteBackward');
    const after = mf.getValue('latex');
    if (sel) return;
    const gap = /\{(?:\\placeholder\{\})?\}/.test(before);      // в конструкции уже есть пустое место
    /* удалилось бы сразу несколько символов или «развалилась» заполненная дробь/корень — только сдвигаем курсор */
    if (count(before, TOKEN) - count(after, TOKEN) > 1 || (!gap && count(after, BOX) < count(before, BOX))) {
      mf.setValue(before, { silenceNotifications: true }); mf.position = pos; mf.executeCommand('moveToPreviousChar');
    } else if (after === before && mf.position === pos) {       // редактор «застрял»: идём дальше влево
      mf.executeCommand('moveToPreviousChar');
      if (mf.position === pos && !count(after.replace(/\\(?:sum|prod|int)/g, ''), TOKEN)) mf.setValue('');
    }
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
    load(mf, latex) { mf.setValue(latex, { silenceNotifications: true }); mf.position = mf.lastOffset; },
    insert(mf, s) { mf.insert(template(s), { selectionMode: 'placeholder', format: 'latex' }); mf.focus(); },
    command(mf, name) { if (name === 'back') erase(mf); else mf.executeCommand(CMD[name]); mf.focus(); },
  };
})();
MathfieldElement.soundsDirectory = null;

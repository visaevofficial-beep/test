/* Обычные парные скобки → \left( \right), чтобы росли вместе с содержимым. */
window.FENCE = tex => {
  const T = String(tex).match(/\\(?:left|right)\s*(?:\\[a-zA-Z]+|\\.|.)|\\[a-zA-Z]+|\\[\s\S]|[\s\S]/g) || [], st = [[]];
  T.forEach((t, i) => {
    if (t === '{' || t === '\\begin' || t.startsWith('\\left')) st.push([]);
    else if (t === '}' || t === '\\end' || t.startsWith('\\right')) st.length > 1 && st.pop();
    else if (t === '&' || t === '\\\\') st[st.length - 1] = [];
    else if (/^\\[bB]igg?/.test(T[i - 1] || '')) return;
    else if (t === '(') st[st.length - 1].push(i);
    else if (t === ')') { const o = st[st.length - 1].pop(); if (o !== undefined) { T[o] = '\\left('; T[i] = '\\right)'; } }
  });
  return T.join('');
};
if (window.katex) for (const f of ['render', 'renderToString']) { const orig = katex[f]; katex[f] = (tex, ...rest) => orig.call(katex, FENCE(tex), ...rest); }
/* Формулы в виде LaTeX.
   Всё, что пользователь вводит с клавиатуры (например, 2*sin(x)^2/3), показывается как набранная формула.
   Исходная запись остаётся в поле ввода и по-прежнему используется для вычислений; здесь она только «рисуется».

   TEX.line(текст)           → строка LaTeX или null, если выражение разобрать нельзя (поддерживает неполный ввод)
   TEX.result(элемент, "= 14") показывает результат формулой
   Рисует библиотека KaTeX (js/vendor/katex). */
window.TEX = (() => {
  const core = MC.make();                       // тот же разбор выражений, что и для вычислений
  const FN = {                                  // как записанное имя функции выглядит в формуле
    sin: "\\sin", cos: "\\cos", tan: "\\tan", cot: "\\cot", sec: "\\sec", csc: "\\csc",
    asin: "\\arcsin", acos: "\\arccos", atan: "\\arctan", arcsin: "\\arcsin", arccos: "\\arccos", arctan: "\\arctan", arctg: "\\operatorname{arctg}",
    tg: "\\operatorname{tg}", ctg: "\\operatorname{ctg}",
    sinh: "\\sinh", cosh: "\\cosh", tanh: "\\tanh", sh: "\\operatorname{sh}", ch: "\\operatorname{ch}", th: "\\operatorname{th}",
    asinh: "\\operatorname{arsinh}", acosh: "\\operatorname{arcosh}", atanh: "\\operatorname{artanh}",
    ln: "\\ln", lg: "\\lg", log: "\\log", sign: "\\operatorname{sign}", trunc: "\\operatorname{trunc}", round: "\\operatorname{round}",
    min: "\\min", max: "\\max", gcd: "\\gcd", lcm: "\\operatorname{lcm}",
    det: "\\det", ref: "\\operatorname{ref}", rref: "\\operatorname{rref}", inv: "\\operatorname{inv}",
    sum: "\\sum", prod: "\\prod", int: "\\int"
  };
  const POWFN = new Set(["sin", "cos", "tan", "cot", "sec", "csc", "tg", "ctg", "sinh", "cosh", "tanh", "sh", "ch", "th", "ln", "lg"]);   // sin²x, а не (sin x)²
  const SPECIAL = new Set(["sqrt", "cbrt", "root", "abs", "exp", "fact", "factorial", "floor", "ceil", "ncr", "npr", "mod"]);
  const CONST = { pi: "\\pi", tau: "\\tau", e: "e", ans: "\\mathrm{ans}" };
  const GREEK = { alpha: "\\alpha", beta: "\\beta", gamma: "\\gamma", delta: "\\delta", theta: "\\theta", lambda: "\\lambda", mu: "\\mu", phi: "\\varphi", omega: "\\omega", sigma: "\\sigma", rho: "\\rho", eta: "\\eta" };

  const node = (s, k, extra) => Object.assign({ s, k }, extra);        // k — вид узла: atom, call, add, mul, neg, pow, post, frac, big
  const par = x => "\\left(" + x.s + "\\right)";
  const wrapIf = (x, cond) => cond ? par(x) : x.s;

  const numTex = n => {
    let r = n.raw !== undefined ? String(n.raw) : String(n.v);
    if (/e/i.test(r)) { const [m, p] = r.toLowerCase().split("e"); return m.replace(".", "{,}") + "\\cdot10^{" + (+p) + "}"; }
    if (r.startsWith(".")) r = "0" + r;
    if (r.endsWith(".")) r = r.slice(0, -1);
    return r.replace(".", "{,}");
  };

  /* Слитная запись вроде «xy» или «sinx» — это несколько символов подряд; разбираем так же, как калькулятор. */
  const known = w => w in CONST || w in GREEK || (w in FN && !/^(sum|prod|int)$/.test(w)) || SPECIAL.has(w);
  const segment = s => {
    const out = []; let i = 0;
    while (i < s.length) {
      let hit = null;
      for (let k = s.length - i; k >= 2; k--) { const w = s.slice(i, i + k); if (known(w)) { hit = w; break; } }
      out.push(hit || s[i]); i += (hit || s[i]).length;
    }
    return out;
  };
  const expand = name => {
    const ps = segment(name), atoms = list => list.map(p => ({ t: "i", s: p }));
    const chain = list => list.reduce((l, r) => ({ t: "b", o: "*", imp: 1, a: l, b: r }));
    const k = ps.findIndex(p => p.length > 1 && !(p in CONST) && !(p in GREEK));
    if (k < 0) return chain(atoms(ps));
    const rest = ps.slice(k + 1);
    const call = rest.length ? { t: "c", s: ps[k], a: [chain(atoms(rest))] } : { t: "i", s: ps[k] };
    return k ? chain([...atoms(ps.slice(0, k)), call]) : call;
  };
  const ident = name => {
    if (name === "_") return node("\\square", "atom");
    if (name in CONST) return node(CONST[name], "atom");
    if (name in GREEK) return node(GREEK[name], "atom");
    if (name in FN) return node(FN[name], "atom");
    if (SPECIAL.has(name)) return node("\\operatorname{" + name + "}", "atom");
    if ([...name].length === 1) return node(name, "atom");
    const ast = expand(name);
    return ast.t === "i" ? node("\\mathrm{" + name + "}", "atom") : emit(ast);
  };

  const call = n => {
    const name = n.s, args = n.a.map(emit), A = args.map(a => a.s), a0 = args[0];
    switch (name) {
      case "sqrt": if (A.length === 1) return node("\\sqrt{" + A[0] + "}", "call"); break;
      case "cbrt": if (A.length === 1) return node("\\sqrt[3]{" + A[0] + "}", "call"); break;
      case "root": if (A.length === 2) return node("\\sqrt[" + A[0] + "]{" + A[1] + "}", "call"); break;
      case "abs": if (A.length === 1) return node("\\left|" + A[0] + "\\right|", "call"); break;
      case "floor": if (A.length === 1) return node("\\left\\lfloor " + A[0] + "\\right\\rfloor", "call"); break;
      case "ceil": if (A.length === 1) return node("\\left\\lceil " + A[0] + "\\right\\rceil", "call"); break;
      case "exp": if (A.length === 1) return node("e^{" + A[0] + "}", "pow"); break;
      case "fact": case "factorial": if (A.length === 1) return node(wrapIf(a0, !/^(atom|call)$/.test(a0.k)) + "!", "post"); break;
      case "ncr": if (A.length === 2) return node("\\binom{" + A[0] + "}{" + A[1] + "}", "call"); break;
      case "npr": if (A.length === 2) return node("A_{" + A[0] + "}^{" + A[1] + "}", "call"); break;
      case "mod": if (A.length === 2) return node(wrapIf(args[0], /^(add|big)$/.test(args[0].k)) + "\\bmod " + wrapIf(args[1], /^(add|neg|big)$/.test(args[1].k)), "mul"); break;
      case "log": if (A.length === 2) return node("\\log_{" + A[0] + "}\\left(" + A[1] + "\\right)", "call"); break;
      case "sum": case "prod": case "int":
        if (n.a.length === 4 && n.a[1].t === "i") {
          const v = A[1], lo = A[2], hi = A[3], f = args[0];
          return name === "int"
            ? node("\\int_{" + lo + "}^{" + hi + "}" + f.s + "\\,d" + v, "big")
            : node(FN[name] + "_{" + v + "=" + lo + "}^{" + hi + "}" + wrapIf(f, f.k === "add"), "big");
        }
        break;
    }
    const cmd = FN[name] || GREEK[name] || (name.length === 1 ? name : "\\operatorname{" + name + "}");
    return node(cmd + "\\left(" + A.join(",\\,") + "\\right)", "call", { fn: POWFN.has(name) ? cmd : null, argTex: A.join(",\\,") });
  };

  const bin = n => {
    if (n.o === "^" && n.a.t === "i" && !n.a.g && n.a.s.length > 1 && !known(n.a.s)) {
      const x = expand(n.a.s);
      if (x.t === "b") return bin({ t: "b", o: "*", imp: 1, a: x.a, b: { t: "b", o: "^", a: x.b, b: n.b } });
    }
    const o = n.o, a = emit(n.a), b = emit(n.b);
    if (o === "/") return node("\\frac{" + a.s + "}{" + b.s + "}", "frac");
    if (o === "^") {
      if (a.fn) return node(a.fn + "^{" + b.s + "}\\left(" + a.argTex + "\\right)", "call");
      return node(wrapIf(a, !/^(atom|call)$/.test(a.k)) + "^{" + b.s + "}", "pow");
    }
    if (o === "+") return node(wrapIf(a, a.k === "big") + "+" + wrapIf(b, b.k === "neg"), "add");
    if (o === "-") return node(wrapIf(a, a.k === "big") + "-" + wrapIf(b, /^(add|neg)$/.test(b.k)), "add");
    const L = wrapIf(a, /^(add|big)$/.test(a.k)), R = wrapIf(b, /^(add|neg|big)$/.test(b.k));
    const dot = !n.imp || /^[0-9]/.test(R) || (/^[0-9{]/.test(L.slice(-1)) && /^[0-9]/.test(R));
    return node(L + (dot ? "\\cdot " : "") + R, "mul");
  };

  function emit(n) {
    switch (n.t) {
      case "n": return node(numTex(n), "atom");
      case "i": return ident(n.s);
      case "u": { const a = emit(n.a); return node("-" + wrapIf(a, /^(add|neg)$/.test(a.k)), "neg"); }
      case "p": {
        const a = emit(n.a), b = wrapIf(a, !/^(atom|call)$/.test(a.k));
        return node(n.o === "!" ? b + "!" : n.o === "%" ? b + "\\%" : b + "^{\\circ}", "post");
      }
      case "b": return bin(n);
      case "c": return call(n);
    }
    throw new Error("узел " + n.t);
  }

  /* Неполный ввод («sin(», «2+», «1/») дополняем: пустое место — квадратик, недостающие скобки закрываем. */
  const prep = s => s.replace(/[ᵀᵗ]/g, "^T").replace(/⁻([¹²³])/g, (_, d) => "^(-" + ("¹²³".indexOf(d) + 1) + ")");
  const parseTolerant = src => {
    const t0 = prep(src).trim();
    if (!t0) return null;
    let t = t0;
    const open = (t.match(/\(/g) || []).length - (t.match(/\)/g) || []).length;
    if (/[+\-*/^×÷−·⋅,;(]$/.test(t)) t += "_";
    if (open > 0) t += ")".repeat(open);
    for (const x of [t0, t]) { try { return core.parseExpr(x); } catch (e) { /* пробуем следующий вариант */ } }
    return null;
  };
  const side = s => { const ast = parseTolerant(s); return ast ? emit(ast).s : null; };

  /* Строка целиком: «выражение» или «левая часть = правая часть». */
  const line = text => {
    const s = window.LX ? LX(text) : String(text);
    if (!s.trim()) return null;
    const eq = s.indexOf("=");
    try {
      if (eq < 0) return side(s);
      const l = side(s.slice(0, eq)), rText = s.slice(eq + 1);
      if (l === null) return null;
      if (!rText.trim()) return l + "=";
      const r = side(rText);
      return r === null ? null : l + "=" + r;
    } catch (e) { return null; }
  };

  /* Результат вычисления: «= −1,5×10⁻⁷», «= 0,333  (1/3)», «= ∞». Всё остальное (сообщения, матрицы) остаётся обычным текстом. */
  const SUPD = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const resultTex = text => {
    let t = String(text).replace(/^=\s*/, "").trim(), frac = null;
    const m = /^(.*?)\s+\(([^()]+)\)$/.exec(t);
    if (m) { t = m[1].trim(); frac = m[2].trim(); }
    if (t === "∞") return "=\\infty";
    if (t === "−∞") return "=-\\infty";
    const x = /^([−-]?)(\d+(?:,\d+)?)(?:×10([⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+))?$/.exec(t);
    if (!x) return null;
    let r = (x[1] ? "-" : "") + x[2].replace(",", "{,}");
    if (x[3]) r += "\\cdot10^{" + [...x[3]].map(c => c === "⁻" ? "-" : SUPD.indexOf(c)).join("") + "}";
    if (frac) {
      const f = /^([−-]?)(\d+)\/(\d+)$/.exec(frac);
      if (!f) return null;
      r += "\\;\\left(" + (f[1] ? "-" : "") + "\\frac{" + f[2] + "}{" + f[3] + "}\\right)";
    }
    return "=\\," + r;
  };

  /* ── вывод на страницу ── */
  const OPTS = { throwOnError: false, strict: "ignore", output: "html" };
  /* По умолчанию формула набирается «большим» видом, как \[ ... \] (дроби и пределы суммы крупные); inline=true — строчный вид $ ... $ */
  const render = (box, latex, inline) => {
    if (!window.katex) return false;
    try { window.katex.render(latex, box, Object.assign({ displayMode: !inline }, OPTS)); return true; } catch (e) { box.textContent = ""; return false; }
  };
  const result = (el, text) => {
    const tex = resultTex(text);
    el.textContent = text;
    if (tex === null || !window.katex) return;
    const sr = document.createElement("span"), vis = document.createElement("span");
    sr.className = "tex-sr"; sr.textContent = text;
    vis.className = "tex-res"; vis.setAttribute("aria-hidden", "true");
    if (!render(vis, "\\displaystyle " + tex, true)) return;
    el.textContent = ""; el.append(sr, vis);
  };
  return { line, result, resultTex, render };
})();

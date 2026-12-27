// Add optional search hooks without changing any callers of the real rules.
export function tuneRules(edit) {
  const rules=(a,b)=>edit('shogi/rules.js',a,b);
  rules('function legal(st, checkPawnMate = true, early = false) {',
        'function legal(st, checkPawnMate = true, early = false, safety = inCheck, tactical = false) {');
  rules('    let next = apply(st, m);', '    if (tactical && !m.promote && !b[m.to]) return false;\n    let next = apply(st, m);');
  rules('if (inCheck(next.b, s)) return false;', 'if (safety(next.b, s)) return false;');
  rules("m.drop === 'P' && inCheck(next.b, -s)", "m.drop === 'P' && safety(next.b, -s)");
  rules('    if (!h[signIndex(s)][t]) continue;', '    if (tactical) break;\n    if (!h[signIndex(s)][t]) continue;');
  rules('export {\n  initial,', 'export {\n  value,\n  initial,');
}

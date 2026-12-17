// Op formatting, shared by the playground log and the tests.
export function fmtVal(v) {
  if (typeof v === 'string' && v.startsWith('data:image')) return '"data:image… (fake image)"';
  if (v && typeof v === 'object' && 'fn' in v) return `fn#${v.fn}`;
  if (v === undefined || v === null) return '∅';
  return typeof v === 'string' || typeof v === 'object' ? JSON.stringify(v) : String(v);
}
export function groupOps(ops) {
  const lines = [];
  let cur = null;
  for (const op of ops) {
    if (op.op === 'CREATE') { cur = { kind: 'create', id: op.id, type: op.type, text: op.text, sets: [], place: null }; lines.push(cur); continue; }
    if (cur && op.id === cur.id && op.op === 'SET' && !cur.place) { cur.sets.push(op); continue; }
    if (cur && op.id === cur.id && op.op === 'PLACE') { cur.place = op; cur = null; continue; }
    cur = null;
    lines.push({ kind: op.op.toLowerCase(), op });
  }
  return lines;
}
export function opLineText(l) {
  if (l.kind === 'create') {
    let s = `CREATE #${l.id} ${l.type}${l.text != null ? ' ' + JSON.stringify(l.text) : ''}`;
    if (l.sets.length) s += '  SET ' + l.sets.map((o) => `${o.prop} = ${fmtVal(o.value)}`).join(', ');
    if (l.place) s += `  PLACE under ${l.place.parent ? '#' + l.place.parent : 'root'} at ${l.place.index}`;
    return s;
  }
  const o = l.op;
  if (o.op === 'SET') return `SET #${o.id} ${o.prop} = ${fmtVal(o.value)}`;
  if (o.op === 'REMOVE') return `REMOVE #${o.id}`;
  if (o.op === 'PLACE') return `PLACE #${o.id} under ${o.parent ? '#' + o.parent : 'root'} at ${o.index}`;
  return JSON.stringify(o);
}

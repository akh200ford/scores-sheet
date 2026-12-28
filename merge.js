// Reads a score sheet (.xlsx) back and merges it into the list on this phone.
async function unzip(bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), out = {}, bad = () => Error('not a zip');
  let e = bytes.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw bad();
  let o = d.getUint32(e + 16, true);
  for (let n = d.getUint16(e + 10, true); n--;) {
    if (d.getUint32(o, true) !== 0x02014b50) throw bad();
    const how = d.getUint16(o + 10, true), size = d.getUint32(o + 20, true), full = d.getUint32(o + 24, true), nl = d.getUint16(o + 28, true), at = d.getUint32(o + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(o + 46, o + 46 + nl));
    o += 46 + nl + d.getUint16(o + 30, true) + d.getUint16(o + 32, true);
    if (!/^xl\/(worksheets\/[^/]+|sharedStrings)\.xml$/.test(name)) continue;
    if (full > 2e7) throw Error('too big');
    const s = at + 30 + d.getUint16(at + 26, true) + d.getUint16(at + 28, true), raw = bytes.subarray(s, s + size);
    out[name] = how === 0 ? new TextDecoder().decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  return out;
}

/** Returns [{id, people, skipped}] for every sheet that has one of our two layouts and people in it. Throws if none has the layout. */
async function readSheets(bytes) {
  const files = await unzip(bytes), xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const all = (n, tag) => [...n.getElementsByTagNameNS('*', tag)], text = n => all(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const shared = files['xl/sharedStrings.xml'] ? all(xml(files['xl/sharedStrings.xml']), 'si').map(text) : [];
  const found = []; let known = false;
  for (const [name, src] of Object.entries(files)) {
    if (!name.startsWith('xl/worksheets/')) continue;
    const cells = {}; let last = 0;
    for (const c of all(xml(src), 'c')) {
      const ref = c.getAttribute('r') || '', t = c.getAttribute('t'), v = all(c, 'v')[0];
      const val = t === 'inlineStr' ? text(c) : !v ? '' : t === 's' ? shared[+v.textContent] || '' : v.textContent;
      if (val !== '') { cells[ref] = val; last = Math.max(last, +ref.replace(/\D/g, '')); }
    }
    // the points row ends the header; free rows above it move it down (it was row 4 before version 1.5)
    let id, head = 3;
    while (!id && ++head <= 30) id = Object.keys(GROUPS).find(k => GROUPS[k].ex.every(g => g.cols.every((c, z) => +cells[c + head] === g.pts[z])));
    if (!id) continue; known = true;
    const people = [], nameCol = cells['C' + (head - 3)] === 'الاسم' ? 'C' : 'D'; let skipped = 0; // files made before version 1.4 have the name in C
    for (let r = head + 1; r <= last; r++) {
      const p = { name: (cells[nameCol + r] || '').trim(), note: (cells[GROUPS[id].note + r] || '').trim(), e: [] };
      for (const g of GROUPS[id].ex) {
        const raw = g.cols.map(c => cells[c + r]); if (raw.every(v => v === undefined)) { p.e.push(null); continue; }
        const h = raw.map(v => v === undefined ? 0 : Number(v)), ok = h.every(v => Number.isInteger(v) && v >= 0) && used(h) <= g.shots;
        if (!ok) skipped++; p.e.push(ok ? h : null);
      }
      if (p.name || p.note || p.e.some(Boolean)) people.push(p);
    }
    if (people.length) found.push({ id, people, skipped });
  }
  if (!known) throw Error('no score sheet');
  return found;
}

/** Same person = same name, ignoring spacing, vowel marks and the usual spelling variants (أ/ا، ة/ه، ى/ي). */
const nameKey = s => s.replace(/[\u064b-\u065f\u0670\u0640\u200e\u200f]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim().toLowerCase();

/** Plans the merge without changing `mine`. Two people with one name are paired in order. */
function planMerge(mine, theirs, make) {
  const next = mine.map(p => ({ ...p, e: [...p.e] })), slots = {}, conflicts = []; let added = 0, matched = 0, filled = 0;
  next.forEach(p => (slots[nameKey(p.name)] ||= []).push(p));
  for (const t of theirs) {
    const m = (slots[nameKey(t.name)] || []).shift();
    if (!m) { const p = make(t.name); p.note = t.note; p.e = t.e; next.push(p); added++; continue; }
    matched++;
    t.e.forEach((e, x) => {
      if (!e) return;
      if (!m.e[x]) { m.e[x] = e; filled++; } else if (m.e[x].join() !== e.join()) conflicts.push({ p: m, x, mine: m.e[x], theirs: e, pick: null });
    });
    if (t.note && !m.note.includes(t.note)) m.note = m.note ? `${m.note} / ${t.note}` : t.note;
  }
  return { next, conflicts, added, matched, filled };
}
if (typeof module !== 'undefined') module.exports = { planMerge, nameKey };

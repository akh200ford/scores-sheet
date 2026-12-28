// Scoring rules of the two groups and the Excel export (same layout as the original sheets).
const ex = (pts, shots, cols, sum) => ({ pts, shots, cols, sum, max: pts[0] * shots });
const grades = (...lim) => ['ممتاز', 'جيد جدًا', 'جيد', 'مقبول', 'راسب'].map((n, i) => [n, lim[i] || 0]);
const GROUPS = {
  g1: { name: 'المجموعة الأولى', full: 120, grades: grades(108, 96, 84, 60), tot: 'S', pct: null, marks: ['T', 'U', 'V', 'W', 'X'], note: 'Y',
    ex: [ex([2], 10, ['F'], 'G'), ex([2], 10, ['H'], 'I'), ex([2, 1], 10, ['J', 'K'], 'L'), ex([2, 1], 10, ['M', 'N'], 'O'), ex([2, 1], 20, ['P', 'Q'], 'R')] },
  g2: { name: 'المجموعة الثانية', full: 200, grades: grades(180, 160, 140, 100), tot: 'V', pct: 'W', marks: ['X', 'Y', 'Z', 'AA', 'AB'], note: 'AC',
    ex: [ex([5, 4, 3], 10, ['F', 'G', 'H'], 'I'), ex([5, 4, 3], 10, ['J', 'K', 'L'], 'M'), ex([5, 4, 3], 10, ['N', 'O', 'P'], 'Q'), ex([5, 4, 3], 10, ['R', 'S', 'T'], 'U')] }
};
let gid = 'g2', G = GROUPS.g2; // the group on screen
const useGroup = id => { gid = id; G = GROUPS[id]; };
const used = e => e.reduce((s, h) => s + h, 0);
const exTotal = (e, x) => e ? e.reduce((s, h, z) => s + h * G.ex[x].pts[z], 0) : 0;
const total = p => p.e.reduce((s, e, x) => s + exTotal(e, x), 0);
const entered = p => p.e.filter(Boolean).length;
const gradeIndex = t => G.grades.findIndex(g => t >= g[1]);

function sheetXml(list) {
  const x = TPL[gid], a = x.indexOf('<row r="5"'), b = x.indexOf('</row>', a) + 6, end = x.indexOf('</sheetData>');
  const pattern = x.slice(a, b), n = Math.max(list.length, 1), last = n + 4;
  const esc = t => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let rows = '';
  for (let i = 0; i < n; i++) {
    const p = list[i] || { name: '', note: '', e: G.ex.map(() => null) }, r = i + 5, any = entered(p) > 0, t = total(p);
    const val = { A: i + 1, [G.tot]: any ? t : '', ...(G.pct && { [G.pct]: any ? t / G.full : '' }) };
    const txt = { C: p.name, [G.note]: p.note || '' };
    G.ex.forEach((g, k) => { if (p.e[k]) g.cols.forEach((c, z) => val[c] = p.e[k][z]); val[g.sum] = exTotal(p.e[k], k); });
    G.marks.forEach((c, k) => val[c] = any && gradeIndex(t) === k ? '✓' : '');
    rows += pattern.replace('<row r="5"', `<row r="${r}"`).replace(/\b([A-Z]{1,2})5\b/g, (m, c) => c + r)
      .replace(/<c r="([A-Z]+)\d+" s="(\d+)"[^>]*?(?:\/>|>(.*?)<\/c>)/g, (m, c, s, inner) => {
        const f = ((inner || '').match(/<f>.*?<\/f>/) || [''])[0], head = `<c r="${c}${r}" s="${s}"`;
        if (txt[c]) return `${head} t="inlineStr"><is><t xml:space="preserve">${esc(txt[c])}</t></is></c>`;
        const v = val[c];
        if (f) return typeof v === 'number' ? `${head}>${f}<v>${v}</v></c>` : `${head} t="str">${f}<v>${v}</v></c>`;
        return v === undefined ? `${head}/>` : `${head}><v>${v}</v></c>`;
      });
  }
  const tail = x.slice(end).replace(/(sqref="[A-Z]+5:[A-Z]+)84"/g, `$1${last}"`);
  return (x.slice(0, a) + rows + tail).replace('<dimension ref="A1"/>', `<dimension ref="A1:${G.note}${last}"/>`);
}

function zip(files) { // stored (uncompressed) zip
  const enc = new TextEncoder(), tab = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const v of b) c = tab[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; };
  const out = [], dir = []; let off = 0, dsize = 0;
  const rec = (sig, f) => { const b = new Uint8Array(f.reduce((s, x) => s + x[0], 4)), d = new DataView(b.buffer); d.setUint32(0, sig, true); let o = 4; for (const [w, v] of f) { w === 2 ? d.setUint16(o, v, true) : d.setUint32(o, v, true); o += w; } return b; };
  for (const [name, text] of Object.entries(files)) {
    const nm = enc.encode(name), data = enc.encode(text), c = crc(data);
    const common = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, data.length], [4, data.length], [2, nm.length], [2, 0]];
    const h = rec(0x04034b50, common), d = rec(0x02014b50, [[2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, off]]);
    out.push(h, nm, data); dir.push(d, nm); off += h.length + nm.length + data.length; dsize += d.length + nm.length;
  }
  const n = Object.keys(files).length, all = [...out, ...dir, rec(0x06054b50, [[2, 0], [2, 0], [2, n], [2, n], [4, dsize], [4, off], [2, 0]])];
  const res = new Uint8Array(all.reduce((s, b) => s + b.length, 0)); let o = 0;
  for (const b of all) { res.set(b, o); o += b.length; }
  return res;
}

function workbook(list) {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/', M = 'application/vnd.openxmlformats-officedocument.';
  return zip({
    '[Content_Types].xml': `${X}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${M}spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${M}spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${M}spreadsheetml.styles+xml"/><Override PartName="/xl/theme/theme1.xml" ContentType="${M}theme+xml"/></Types>`,
    '_rels/.rels': `${X}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets><sheet name="${G.name}" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `${X}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${R}/theme" Target="theme/theme1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': sheetXml(list), 'xl/styles.xml': TPL.styles, 'xl/theme/theme1.xml': TPL.theme
  });
}
if (typeof module !== 'undefined') module.exports = { workbook, sheetXml, useGroup };

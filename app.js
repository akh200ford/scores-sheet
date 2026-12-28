{
const N = window.Android, KEY = 'scores-v1', app = document.getElementById('app'), toast = document.getElementById('toast');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pct = t => +(t / G.full * 100).toFixed(1) + '%';
const newPerson = name => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name, note: '', e: G.ex.map(() => null) });
const APP_URL = 'https://akh200ford.github.io/scores-sheet/'; // the page people install from
const DROID = /Android/.test(navigator.userAgent), IOS = /iPhone|iPad|iPod/.test(navigator.userAgent), INSTALLED = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
let plan = null, queue = [], before = null, merged = [], data = { g1: [], g2: [] }, list = [], cur = null, query = '', timer, scrollY0 = 0;
try {
  const d = JSON.parse((N ? N.load() : localStorage.getItem(KEY)) || '[]');
  data = Array.isArray(d) ? { g1: [], g2: d } : { g1: d.g1 || [], g2: d.g2 || [], at: d.at }; // the first version kept one list: group 2
} catch (e) { say('تعذرت قراءة البيانات المحفوظة'); }
if (GROUPS[data.at]) useGroup(data.at);
list = data[gid];
function pickGroup(id) { useGroup(id); list = data[id]; cur = null; query = ''; toast.hidden = true; scrollY0 = 0; save(); }

function save() {
  data[gid] = list; data.at = gid; const s = JSON.stringify(data); let ok = true;
  try { if (N) ok = N.save(s); else localStorage.setItem(KEY, s); } catch (e) { ok = false; }
  if (!ok) say('لم يتم الحفظ! تأكد من مساحة التلفون');
}
function say(text, undo) {
  clearTimeout(timer); toast.hidden = false; toast.innerHTML = `<span>${esc(text)}</span>`;
  if (undo) { const b = document.createElement('button'); b.textContent = 'تراجع'; b.onclick = () => { toast.hidden = true; undo(); }; toast.append(b); }
  timer = setTimeout(() => toast.hidden = true, undo ? 8000 : 4000);
}
window.say = say;

function status(p) {
  const k = entered(p), t = total(p);
  if (!k) return { t: '–', g: 'لم يبدأ', c: 'dim' };
  if (k < G.ex.length) return { t, g: `${k} من ${G.ex.length} تمارين`, c: 'dim' };
  const i = gradeIndex(t); return { t, g: `${pct(t)} ${G.grades[i][0]}`, c: i === 4 ? 'fail' : 'dim' };
}
function rowsHtml() {
  const q = query.trim(), rows = list.map((p, i) => [p, i]).filter(([p, i]) => !q || p.name.includes(q) || String(i + 1) === q);
  if (!list.length) return '<p class="empty">اكتب أول اسم في الأعلى واضغط إضافة.<br>تقدر تلصق قائمة أسماء، كل اسم في سطر.</p>';
  if (!rows.length) return '<p class="empty">ما في اسم مطابق</p>';
  return '<ul>' + rows.map(([p, i]) => { const s = status(p); return `<li><button data-open="${p.id}"><span class="dim">${i + 1}</span><b>${esc(p.name)}</b><span class="r"><b>${s.t}</b><span class="${s.c}">${s.g}</span></span></button></li>`; }).join('') + '</ul>';
}
function home() {
  const done = list.filter(p => entered(p) === G.ex.length), avg = done.length ? done.reduce((s, p) => s + total(p), 0) / done.length : 0;
  const counts = G.grades.map((g, i) => [g[0], done.filter(p => gradeIndex(total(p)) === i).length]).filter(c => c[1]);
  app.innerHTML = `<header><h1>كشف النقاط</h1>${list.length ? '<button id="clear">مسح القائمة</button>' : ''}</header><div class="groups" role="group" aria-label="المجموعة">${Object.entries(GROUPS).map(([k, g]) => `<button data-group="${k}" aria-pressed="${k === gid}">${g.name}<span>${g.ex.length} تمارين، من ${g.full}</span></button>`).join('')}</div><main>
  ${!N && IOS && !INSTALLED ? '<p class="hint">قبل ما تبدأ: من زر المشاركة في Safari اختر "إضافة إلى الشاشة الرئيسية"، وافتح البرنامج من الأيقونة. الدرجات اللي تدخلها هنا ما تنتقل للأيقونة.</p>' : ''}
  ${!N && DROID && !INSTALLED ? '<p class="hint">عندك أندرويد؟ نزّل التطبيق وثبّته قبل ما تبدأ. إذا سألك التلفون، اسمح بالتثبيت من هذا المصدر.<a class="main get" href="ScoresApp.apk" download>تنزيل التطبيق</a></p>' : ''}
  ${list.length ? `<div class="sum"><div><b>${list.length}</b><span>العدد</span></div><div><b>${done.length}</b><span>المكتمل</span></div><div><b>${done.length ? +avg.toFixed(1) : '–'}</b><span>المتوسط من ${G.full}</span></div></div>` : ''}
  ${counts.length ? `<p class="grades">${counts.map(c => `${c[0]}: ${c[1]}`).join(' · ')}</p>` : ''}
  <form class="add" id="add"><input id="nameIn" placeholder="اسم المتدرب" autocomplete="off" enterkeyhint="done" aria-label="اسم المتدرب"><button class="main">إضافة</button></form>
  ${list.length > 7 ? `<input id="q" type="search" placeholder="بحث بالاسم أو الرقم" aria-label="بحث" value="${esc(query)}">` : ''}
  <div id="rows">${rowsHtml()}</div>
  <p class="more"><button id="shareApp">${N ? 'إرسال ملف التطبيق (أندرويد)' : 'مشاركة رابط البرنامج'}</button>${N ? '<br><button id="shareUrl">مشاركة رابط البرنامج</button>' : ''}</p></main>
  <nav><button class="sub" id="pick">دمج ملف</button>${list.length || data.g1.length || data.g2.length ? '<button class="main" id="xlsx">إرسال Excel</button>' : ''}</nav>
  <input type="file" id="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>`;
}
function addNames(text) {
  const names = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean); if (!names.length) return;
  list.push(...names.map(newPerson)); query = ''; save(); home();
  if (names.length > 1) say(`تمت إضافة ${names.length} أسماء`);
}
const exHtml = (e, x) => {
  const n = e ? used(e) : 0, g = G.ex[x];
  return `<h2><span>التمرين ${x + 1}</span><span><b>${e ? exTotal(e, x) : '–'}</b> من ${g.max}</span></h2>` +
    g.pts.map((v, z) => `<div class="z"><b>${v === 1 ? 'نقطة' : v === 2 ? 'نقطتان' : v + ' نقاط'}</b><button data-x="${x}" data-z="${z}" data-d="-1" aria-label="نقص ${v}" ${e && e[z] ? '' : 'disabled'}>−</button><output>${e ? e[z] : 0}</output><button data-x="${x}" data-z="${z}" data-d="1" aria-label="زيادة ${v}" ${n >= g.shots ? 'disabled' : ''}>+</button></div>`).join('') +
    `<div class="foot"><span class="dim">${e ? `الإصابات ${n} من ${g.shots}` : 'لم يُدخل'}</span>${e ? `<button data-reset="${x}">مسح التمرين</button>` : `<button data-zero="${x}">بدون إصابات</button>`}</div>`;
};
const totHtml = p => { const s = status(p), t = total(p); return `<div><b>${s.t}</b> <span class="dim">من ${G.full}</span></div><p><strong class="${s.c === 'fail' ? 'fail' : ''}">${entered(p) === G.ex.length ? G.grades[gradeIndex(t)][0] : s.g}</strong><br><span class="dim">${entered(p) ? pct(t) : ''}</span></p>`; };
function person() {
  const i = list.findIndex(p => p.id === cur), p = list[i]; if (!p) { cur = null; return home(); }
  app.innerHTML = `<header><button id="back" aria-label="رجوع">رجوع</button><h1>رقم ${i + 1}</h1><button id="del">حذف</button></header><main>
  <input id="pname" value="${esc(p.name)}" aria-label="الاسم" autocomplete="off"><div class="tot" id="tot">${totHtml(p)}</div>
  ${p.e.map((e, x) => `<section id="ex${x}">${exHtml(e, x)}</section>`).join('')}
  <input id="note" value="${esc(p.note)}" placeholder="ملاحظات" aria-label="ملاحظات" autocomplete="off"></main>
  <nav><button class="sub" id="prev" ${i ? '' : 'disabled'}>السابق</button><button class="main" id="next">${i < list.length - 1 ? 'التالي' : 'تم'}</button></nav>`;
}
function change(x, fn) { const p = list.find(p => p.id === cur); p.e[x] = fn(p.e[x]); save(); document.getElementById('ex' + x).innerHTML = exHtml(p.e[x], x); document.getElementById('tot').innerHTML = totHtml(p); }
function go(id) { if (!cur) scrollY0 = scrollY; cur = id; toast.hidden = true; if (id) { person(); scrollTo(0, 0); } else { home(); scrollTo(0, scrollY0); } }
const hits = (e, x) => `<b>${exTotal(e, x)}</b><span>${G.ex[x].pts.map((v, z) => `${e[z]}×${v}`).join(' · ')}</span>`;
function mergeView() {
  const { conflicts: c, added, matched, filled } = plan, left = c.filter(k => !k.pick).length;
  app.innerHTML = `<header><button id="mergeNo">إلغاء</button><h1>دمج الملف</h1></header><main><p><b>${G.name}</b></p>
  <div class="sum"><div><b>${added}</b><span>أسماء جديدة</span></div><div><b>${matched}</b><span>أسماء عندك</span></div><div><b>${filled}</b><span>تمارين تنضاف لهم</span></div></div>
  ${plan.skipped ? `<p class="fail">${plan.skipped} تمارين في الملف أرقامها غير صحيحة ولن تُدمج.</p>` : ''}
  ${c.length ? `<p>في ${c.length} اختلاف بين درجاتك والملف. اختر الدرجة الصحيحة:</p><div class="add"><button class="sub" data-all="mine">درجاتي للكل</button><button class="sub" data-all="theirs">درجات الملف للكل</button></div>` : ''}
  ${c.map((k, i) => `<section><h2><span>${esc(k.p.name || 'بدون اسم')}</span><span>التمرين ${k.x + 1}</span></h2><div class="pick">${['mine', 'theirs'].map(w => `<button data-pick="${i}" data-who="${w}" aria-pressed="${k.pick === w}"><span>${w === 'mine' ? 'عندي' : 'في الملف'}</span>${hits(k[w], k.x)}</button>`).join('')}</div></section>`).join('')}</main>
  <nav><button class="main" id="mergeYes" ${left ? 'disabled' : ''}>${left ? `باقي ${left} اختيارات` : 'دمج'}</button></nav>`;
}
window.importBytes = async bytes => {
  try {
    queue = await readSheets(bytes);
    if (!queue.length) return say('الملف فاضي، ما فيه أسماء');
    data[gid] = list; before = { ...data }; merged = []; plan = null; nextPlan();
  } catch (e) { say('هذا الملف ليس كشف نقاط من هذا البرنامج'); }
};
function nextPlan() { // a file can hold both groups: they are merged one after the other, skipping one with nothing new
  while (queue.length) {
    const { id, people, skipped } = queue.shift(); useGroup(id);
    const p = { ...planMerge(data[id], people, newPerson), skipped };
    if (!p.conflicts.length && !skipped && JSON.stringify(p.next) === JSON.stringify(data[id])) continue;
    pickGroup(id); plan = p; mergeView(); return scrollTo(0, 0);
  }
  const old = before; plan = null; pickGroup(merged.length ? merged[merged.length - 1].id : old.at || gid); home(); scrollTo(0, 0);
  if (!merged.length) return say(merged.cancelled ? 'لم يتم دمج شيء' : 'كل اللي في الملف موجود عندك');
  say('تم الدمج: ' + merged.map(m => `${GROUPS[m.id].name}: ${m.added} جديد و${m.matched} مشترك`).join('، '), () => { const at = gid; data = { ...old }; useGroup(at); list = data[at]; cur = null; save(); home(); });
}
window.importB64 = s => importBytes(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
function applyMerge() {
  const { next, conflicts, added, matched } = plan;
  conflicts.forEach(k => k.p.e[k.x] = k[k.pick]);
  list = next; plan = null; query = ''; save(); merged.push({ id: gid, added, matched }); nextPlan();
}
function shareApp() {
  if (N) return N.shareApp();
  if (navigator.share) navigator.share({ title: 'كشف النقاط', url: APP_URL }).catch(() => {});
  else say(APP_URL);
}
window.back = () => plan ? (plan = null, merged.cancelled = true, nextPlan(), true) : cur ? (go(null), true) : false;

function exportXlsx() {
  data[gid] = list; const b = workbook(data), d = new Date(), z = n => String(n).padStart(2, '0');
  const name = `كشف النقاط ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}.xlsx`;
  let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  if (N) N.share(name, btoa(s));
  else {
    const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', file = new File([b], name, { type });
    if (IOS && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') say('تعذر إرسال الملف'); });
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  }
}
app.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset, i = list.findIndex(p => p.id === cur);
  if (d.open) go(d.open);
  else if (d.group) { pickGroup(d.group); home(); }
  else if (d.z) change(+d.x, e => { const g = G.ex[+d.x]; e = e ? [...e] : g.pts.map(() => 0); e[+d.z] = Math.max(0, e[+d.z] + +d.d); return used(e) > g.shots ? list[i].e[+d.x] : e; });
  else if (d.zero) change(+d.zero, () => G.ex[+d.zero].pts.map(() => 0));
  else if (d.reset) { const id = cur, x = +d.reset, old = list[i].e[x]; change(x, () => null); say('تم مسح التمرين', () => { const p = list.find(p => p.id === id); if (p) { p.e[x] = old; save(); cur ? person() : home(); } }); }
  else if (b.id === 'back') go(null);
  else if (b.id === 'prev') go(list[i - 1].id);
  else if (b.id === 'next') go(i < list.length - 1 ? list[i + 1].id : null);
  else if (b.id === 'del') { const [p] = list.splice(i, 1); save(); go(null); say(`تم حذف ${p.name}`, () => { list.splice(i, 0, p); save(); cur ? person() : home(); }); }
  else if (b.id === 'clear') { const old = list; list = []; query = ''; save(); home(); say('تم مسح الكشف', () => { list = [...old, ...list]; save(); cur ? person() : home(); }); }
  else if (b.id === 'xlsx') exportXlsx();
  else if (b.id === 'shareApp') shareApp();
  else if (b.id === 'shareUrl') N.shareText(`برنامج كشف النقاط\n${APP_URL}\nآيفون: افتحه في Safari، ومن زر المشاركة اختر "إضافة إلى الشاشة الرئيسية".\nأندرويد: افتحه واضغط "تنزيل التطبيق".`);
  else if (b.id === 'pick') N ? N.pick() : document.getElementById('file').click();
  else if (b.id === 'mergeNo') back();
  else if (b.id === 'mergeYes') applyMerge();
  else if (d.pick) { const y = scrollY; plan.conflicts[+d.pick].pick = d.who; mergeView(); scrollTo(0, y); }
  else if (d.all) { plan.conflicts.forEach(k => k.pick = d.all); mergeView(); }
});
app.addEventListener('change', async ev => { if (ev.target.id === 'file' && ev.target.files[0]) importBytes(new Uint8Array(await ev.target.files[0].arrayBuffer())); });
app.addEventListener('submit', ev => { ev.preventDefault(); addNames(document.getElementById('nameIn').value); const n = document.getElementById('nameIn'); n.focus(); });
app.addEventListener('paste', ev => { const t = ev.clipboardData && ev.clipboardData.getData('text'); if (ev.target.id === 'nameIn' && t && /\n/.test(t.trim())) { ev.preventDefault(); addNames(t); } });
app.addEventListener('input', ev => {
  const p = list.find(p => p.id === cur), v = ev.target.value;
  if (ev.target.id === 'q') { query = v; document.getElementById('rows').innerHTML = rowsHtml(); }
  else if (p && ev.target.id === 'pname') { p.name = v; save(); }
  else if (p && ev.target.id === 'note') { p.note = v; save(); }
});
home();
if (!N && 'serviceWorker' in navigator && location.protocol !== 'file:') { navigator.serviceWorker.register('sw.js').catch(() => {}); navigator.storage && navigator.storage.persist && navigator.storage.persist(); }
}

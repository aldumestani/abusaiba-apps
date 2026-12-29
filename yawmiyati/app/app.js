'use strict';
// يومياتي: توثيق إنجازات العاملين في المدرسة (صور + عنوان ← ملفات Word)
const VERSION = '1.9';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NATIVE = window.Android || null;

// ---------- الإعدادات القابلة للتعديل: التصنيفات والمجالات وأهداف الأداء والخطط وبيانات المدرسة ----------
const AUD = ['المعلمون', 'الطلبة', 'أولياء الأمور', 'الهيئة الإدارية', 'المجتمع المدرسي'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const clone = x => JSON.parse(JSON.stringify(x));
let CFG = (() => { try { return JSON.parse(localStorage.getItem('yw-config')); } catch (e) { return null; } })() || clone(DEFAULTS);
for (const k of ['goals', 'areas', 'domains', 'plans']) if (!Array.isArray(CFG[k])) CFG[k] = clone(DEFAULTS[k]);
CFG.school = Object.assign(clone(DEFAULTS.school), CFG.school || {});
let GOALS, AREAS, AREA, DOMAINS, DOMAIN, ACTS, ACT;
function applyCfg() {
  if (!CFG.goals.length) CFG.goals = clone(DEFAULTS.goals);
  GOALS = Object.fromEntries(CFG.goals.map(g => [g.id, g]));
  if (!CFG.areas.some(a => a.id === 'other')) CFG.areas.push({ id: 'other', icon: '📌', name: 'أخرى', goal: CFG.goals[CFG.goals.length - 1].id, aim: 'تحقيق أهداف المدرسة', kw: [] });
  AREAS = CFG.areas; AREA = Object.fromEntries(AREAS.map(a => [a.id, a]));
  DOMAINS = CFG.domains; DOMAIN = Object.fromEntries(DOMAINS.map(d => [d.id, d]));
  ACTS = CFG.plans.flatMap(pl => pl.projects.flatMap(p => p.acts.map(a => ({ ...a, pn: p.n, pname: p.name, pdomain: p.domain, parea: p.area, year: pl.year }))));
  ACT = Object.fromEntries(ACTS.map(a => [a.id, a]));
}
const saveCfg = () => { CFG.updatedAt = new Date().toISOString(); localStorage.setItem('yw-config', JSON.stringify(CFG)); applyCfg(); };
applyCfg();
const yearKey = d => { const y = acYear(d || today()); return `${y}-${y + 1}`; };
const planOf = d => CFG.plans.find(p => p.year === yearKey(d));
const areaOf = e => AREA[e.area] || AREA.other;
const goalOf = e => GOALS[e.goal] || GOALS[areaOf(e).goal] || CFG.goals[0];
const domainOf = e => DOMAIN[e.domain] || DOMAIN[ACT[e.plan]?.pdomain] || null;
const DL = () => CFG.school.domainLabel || 'المجال'; // اسم «المجال» حسب الوظيفة (مثلاً: مجال التمكين الرقمي)
const finalTitle = () => 'مادة التقرير الختامي' + (CFG.school.program ? ' - ' + CFG.school.program : '');
// تطبيق ملف وظيفة: يستبدل التصنيفات والأهداف والمجالات، وتبقى الخطط وبيانات المدرسة
function applyProfile(id) {
  const P = DEFAULTS.profiles.find(p => p.id === id); if (!P) return;
  Object.assign(CFG, clone({ goals: P.cfg.goals, areas: P.cfg.areas, domains: P.cfg.domains }));
  Object.assign(CFG.school, { domainLabel: P.domainLabel, program: P.program }); if (P.job) CFG.school.job = P.job;
  CFG.profile = id; saveCfg();
}

// ---------- الموظف في النصوص: الوظيفة (ومعها مادة المعلم) واللقب والاسم ----------
const SUBJECTS = ['التربية الإسلامية', 'اللغة العربية', 'اللغة الإنجليزية', 'الرياضيات', 'العلوم', 'المواد الاجتماعية', 'التربية للمواطنة', 'التصميم والتقانة', 'التربية الفنية', 'التربية الموسيقية', 'التربية الرياضية', 'التربية الأسرية', 'نظام معلم الفصل', 'صعوبات التعلم', 'التربية الخاصة'];
const subjList = () => `<datalist id="subjL">${SUBJECTS.map(x => `<option value="${x}">`).join('')}</datalist>`;
const cleanSubject = t => t.trim().replace(/^معلمة?\s+/, '');
const needsSubject = () => /^معلمة?$/.test((CFG.school.job || '').trim());
const JOB_F = { 'مدير مساعد': 'مديرة مساعدة', 'مرشد اجتماعي': 'مرشدة اجتماعية', 'معلم أول': 'معلمة أولى' };
function jobTitle() {
  let j = (CFG.school.job || '').trim(); const subj = needsSubject() && S.subject ? ' ' + S.subject : '';
  if (S.fem) j = JOB_F[j] || j.replace(/^(معلم|مدير|مرشد|اختصاصي|أخصائي|منسق|مشرف|رئيس|فني)(?=\s|$)/, '$1ة');
  return j + subj;
}
const bareName = () => (S.name || '').trim().replace(/^((ال)?[أا]ستاذة?|[أا]\s*[.\/])\s*/, '');
const honorific = () => S.fem ? 'الأستاذة' : 'الأستاذ';
const staff = () => [jobTitle() || (S.fem ? 'الموظفة' : 'الموظف'), bareName() && (/^د\s*[.\/]/.test(bareName()) ? '' : honorific() + ' ') + bareName()].filter(Boolean).join(' ');

// ---------- التواريخ ----------
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDate = s => { if (!s) return ''; const d = parse(s); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const fmtShort = s => { if (!s) return ''; const d = parse(s); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const ym = s => s.slice(0, 7);
const ymLabel = k => { const [y, m] = k.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
const acYear = s => { const d = parse(s); return d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1; }; // العام الدراسي يبدأ في أغسطس
function periods() { // الفترات المتاحة للتقارير
  const t = new Date(), y = acYear(today()), m = t.getMonth();
  const mStart = new Date(t.getFullYear(), m, 1), pm = new Date(t.getFullYear(), m - 1, 1);
  const end = d => iso(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  return {
    month: { name: `هذا الشهر (${MONTHS[m]})`, from: iso(mStart), to: end(mStart) },
    prev: { name: `الشهر الماضي (${MONTHS[pm.getMonth()]})`, from: iso(pm), to: end(pm) },
    s1: { name: `الفصل الأول ${y}-${y + 1}`, from: `${y}-08-01`, to: `${y + 1}-01-31` },
    s2: { name: `الفصل الثاني ${y}-${y + 1}`, from: `${y + 1}-02-01`, to: `${y + 1}-07-31` },
    year: { name: `العام الدراسي ${y}-${y + 1} كاملاً`, from: `${y}-08-01`, to: `${y + 1}-07-31` },
  };
}

// ---------- التخزين ----------
let dbp;
const db = () => dbp || (dbp = new Promise((res, rej) => {
  const r = indexedDB.open('yawmiyati', 2);
  r.onupgradeneeded = () => { const d = r.result, has = n => d.objectStoreNames.contains(n);
    if (!has('entries')) d.createObjectStore('entries', { keyPath: 'id' }); if (!has('photos')) d.createObjectStore('photos'); if (!has('kv')) d.createObjectStore('kv'); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode), r = fn(t.objectStore(store)); let out;
    if (r) r.onsuccess = () => { out = r.result; };
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
}
const putEntry = e => tx('entries', 'readwrite', s => s.put(e));
const putPhoto = (id, u) => tx('photos', 'readwrite', s => s.put(u, id));
const getPhoto = id => tx('photos', 'readonly', s => s.get(id));
const delPhoto = id => tx('photos', 'readwrite', s => { s.delete(id + '~o'); return s.delete(id); }); // ~o = الأصل قبل طمس الوجوه
let E = []; // كل الأحداث في الذاكرة
const sorted = () => [...E].sort((a, b) => (b.date + b.created).localeCompare(a.date + a.created));
const S = Object.assign({ name: '', principal: '', subject: '', fem: false, onboarded: false, remind: { on: false, t: '13:30' } }, JSON.parse(localStorage.getItem('yw-settings') || '{}'));
S.scan = Object.assign({ on: true, start: '06:30', end: '14:30', wa: false, school: null }, S.scan || {});
const saveS = () => localStorage.setItem('yw-settings', JSON.stringify(S));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const photoCache = new Map();
async function photo(id) { if (!photoCache.has(id)) photoCache.set(id, await getPhoto(id)); return photoCache.get(id); }
function syncNative() { odSoon(); if (!NATIVE) return; try { const last = E.reduce((m, e) => e.date > m ? e.date : m, ''); NATIVE.setLastEntry(last); } catch (e) {} }

// ---------- أدوات الواجهة ----------
function toast(msg, ms = 2600) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), ms); }
let sheetClose = null;
function sheet(html, onMount) {
  closeSheet();
  const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = `<div class="sheet">${html}</div>`;
  ov.addEventListener('click', e => { if (e.target === ov) closeSheet(); });
  document.body.appendChild(ov); sheetClose = () => { ov.remove(); sheetClose = null; };
  if (onMount) onMount(ov.firstChild);
  return ov.firstChild;
}
function closeSheet() { if (sheetClose) sheetClose(); }
function ask(msg, yes = 'نعم', no = 'إلغاء', danger = false) {
  return new Promise(res => {
    const s = sheet(`<h3>${msg}</h3><div class="row"><button class="btn ${danger ? 'red' : 'pri'}" data-y>${yes}</button><button class="btn" data-n>${no}</button></div>`);
    s.querySelector('[data-y]').onclick = () => { closeSheet(); res(true); };
    s.querySelector('[data-n]').onclick = () => { closeSheet(); res(false); };
  });
}
function setHead(title, back) {
  $('#ttl').textContent = title; $('#back').classList.toggle('hidden', !back);
  $('#gear').classList.toggle('hidden', !!back);
}
const thumbHTML = async e => e.photos[0] ? `<img src="${await photo(e.photos[0])}" alt="">` : `<div class="ph">${AREA[e.area]?.icon || '📌'}</div>`;
async function itemHTML(e) {
  const a = AREA[e.area] || AREA.other;
  return `<a class="item" href="#/e/${e.id}">${await thumbHTML(e)}<div><b>${esc(e.title)}</b><div class="mut">${fmtShort(e.date)} · ${a.icon} ${a.name}${e.photos.length ? ` · 📷 ${e.photos.length}` : ''}</div></div></a>`;
}

// اقتراح المجال من العنوان
function suggestArea(title) {
  const t = ' ' + title.toLowerCase() + ' '; let best = null, score = 0;
  for (const a of AREAS) { const s = a.kw.reduce((n, k) => n + (t.includes(k.toLowerCase()) ? k.length : 0), 0); if (s > score) { score = s; best = a.id; } }
  return best;
}
// اقتراح نشاط من الخطة بناءً على تشابه الكلمات
const STOP = new Set(['على', 'في', 'من', 'إلى', 'الى', 'عن', 'مع', 'حول', 'خلال', 'ذلك', 'التي', 'الذي', 'لدى', 'بين', 'عبر', 'تنفيذ', 'نشر', 'مدرسة', 'مدرسي',
  'تعليمي', 'تعليمية', 'تعليم', 'رقمي', 'رقمية', 'طلبة', 'معلمين', 'معلم', 'مشروع', 'تدريب', 'تدريبية', 'ورشة', 'برنامج', 'استخدام', 'توظيف', 'تفعيل']);
const SYN = { 'ماينكرافت': 'minecraft', 'ماين': 'minecraft', 'تيمز': 'teams', 'ايديونت': 'edunet', 'بوابة': 'edunet', 'كانفا': 'canva', 'ذكاء': 'ai', 'اصطناعي': 'ai' };
const words = s => s.replace(/[()،.,:؛"\-]/g, ' ').split(/\s+/).map(w => w.replace(/^(وال|بال|فال|لل|ال)/, '')).map(w => SYN[w] || w).filter(w => w.length > 1 && !STOP.has(w));
function suggestAct(title, date) {
  const tw = new Set(words(title.toLowerCase())); if (!tw.size) return null;
  const m = parse(date || today()).getMonth() + 1, yk = yearKey(date); let best = null, score = 0;
  for (const a of ACTS) { if (a.year !== yk) continue; const hit = new Set(words((a.act + ' ' + a.pname).toLowerCase()).filter(w => tw.has(w))).size; if (!hit) continue;
    const s = hit * 2 + (a.m.includes(m) ? 1 : 0); if (s >= 3 && s > score) { score = s; best = a.id; } }
  return best;
}
function suggestDomain(title) {
  const t = ' ' + title.toLowerCase() + ' '; let best = null, score = 0;
  for (const d of DOMAINS) { const s = (d.kw || []).reduce((n, k) => n + (k && t.includes(k.toLowerCase()) ? k.length : 0), 0); if (s > score) { score = s; best = d.id; } }
  return best;
}
// الفعل المناسب لبداية العنوان: «نظّم» للفعاليات وما يشبهها، و«نفّذ» للدروس والأعمال، وما كُتب بصيغة المتكلم (حضرت…) يُحوَّل إلى الغائب
const SAID = { 'حضرت': 'حضر', 'شاركت': 'شارك', 'نظمت': 'نظّم', 'نفذت': 'نفّذ', 'قدمت': 'قدّم', 'عقدت': 'عقد', 'دربت': 'درّب', 'زرت': 'زار', 'شرحت': 'شرح', 'كرمت': 'كرّم', 'أعددت': 'أعدّ', 'اعددت': 'أعدّ', 'أقمت': 'أقام', 'اقمت': 'أقام', 'قمت': 'قام' };
const EVENT = /^(ال)?(فعالية|فعاليات|ورشة|ورش|مسابقة|معرض|احتفال|احتفالية|حفل|رحلة|زيارة(?! صفية)|لقاء|محاضرة|ندوة|برنامج|حملة|مبادرة|دورة|مهرجان|ملتقى|مؤتمر|اجتماع|نشاط|تكريم|مشغل|بطولة|جلسة|مشروع)(\s|$)/;
function deed(e) {
  const t = e.title.trim(), bare = t.replace(/[\u064B-\u0652]/g, ''), sp = bare.search(/\s/), w = sp < 0 ? bare : bare.slice(0, sp), rest = sp < 0 ? '' : bare.slice(sp + 1);
  const v = x => x + (S.fem ? 'ت' : '');
  if (SAID[w] && rest) return [v(SAID[w]), rest];
  if (/^(ال)?مشاركة (في|ب)/.test(bare)) return [v('شارك'), rest];
  if (/^حضور (ال)?(ورشة|دورة|اجتماع|لقاء|ملتقى|مؤتمر|محاضرة|برنامج|تدريب)/.test(bare)) return [v('حضر'), rest];
  if (/^(ال)?(يوم|[أا]سبوع)(\s|$)/.test(bare)) return [v('نظّم'), 'فعالية ' + t];
  return [v(EVENT.test(bare) || areaOf(e).id === 'events' ? 'نظّم' : 'نفّذ'), t];
}
// الوصف الرسمي: «نظّم معلم التربية الفنية الأستاذ (الاسم) فعالية …»
function describe(e) {
  const a = areaOf(e), act = ACT[e.plan], dm = domainOf(e), [verb, what] = deed(e);
  let t = `${verb} ${staff()} ${what}`;
  if (e.place) t += ` في ${e.place}`;
  if (e.date) t += `، وذلك يوم ${fmtDate(e.date)}`;
  if (e.aud.length) t += `، واستهدف${S.fem ? 'ت' : ''} ${e.aud.join(' و').replace('المعلمون', 'المعلمين')}`;
  if (e.count) t += `، وبلغ عدد المشاركين (${e.count})`;
  t += '.';
  t += act ? ` ويأتي ذلك ضمن ${act.pname} في الخطة التشغيلية ${act.year}` : dm ? ` ويأتي ذلك ضمن مجال ${dm.name}${CFG.school.program ? ' في ' + CFG.school.program : ''}` : '';
  t += `${act || dm ? '، و' : ' و'}يهدف إلى ${a.aim || 'تحقيق أهداف المدرسة'}.`;
  return t;
}

// ---------- الصور ----------
async function shrink(file, max = 1600) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); }); }
  const w = src.width, h = src.height, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); if (src.close) src.close(); else URL.revokeObjectURL(src.src);
  return c.toDataURL('image/jpeg', 0.82);
}

// ---------- ذكاء الصور المحلي (ai.js) ----------
const AIC = new Map(), FACES = new Map(); // معرف الصورة ← تحليلها، والوجوه المختارة للطمس
async function aiQ(pid) { const c = AIC.get(pid) || {}; if (!c.q) { c.q = await AI.quality(await photo(pid)); AIC.set(pid, c); } return c; }
async function aiD(pid) { const c = await aiQ(pid); if (!c.d) { c.d = await AI.detect(await photo(pid)); c.scene = AI.scene(c.q, c.d); } return c; }
const aiRank = ids => AI.rank(ids.filter(id => AIC.get(id)?.q).map(id => ({ id, q: AIC.get(id).q, d: AIC.get(id).d })));
const peopleIn = d => Math.max(d.persons, d.faces.length);
// شارات الصور: الأوضح، المهتزة، المكررة، نوع الصورة. وعرض استبعاد السيئة بضغطة
async function aiBadges(o, box, tip, redraw) {
  const ids = o.photos.slice();
  try { for (const id of ids) await aiQ(id); } catch (e) { return; }
  if (!document.body.contains(box)) return;
  const r = aiRank(ids), blurry = ids.filter(id => r[id]?.blurry), dup = ids.filter(id => r[id]?.dupOf && !r[id].blurry);
  for (const id of ids) {
    const b = box.querySelector(`[data-pid="${id}"] .bdg`), x = r[id]; if (!b || !x) continue; const sc = AIC.get(id).scene;
    b.textContent = x.blurry ? '〰️ مهتزة' : x.dupOf ? '⧉ مكررة' : x.best ? '⭐ الأوضح' : sc ? AI.SCENES[sc] : '';
    b.className = 'bdg' + (x.blurry || x.dupOf ? ' bad' : '') + (b.textContent ? '' : ' hidden');
  }
  const bad = blurry.concat(dup);
  tip.innerHTML = bad.length ? `<div class="tip">وجدت ${[blurry.length && `${blurry.length} صورة مهتزة`, dup.length && `${dup.length} مكررة`].filter(Boolean).join(' و')}. <button class="btn" id="aiDrop" style="margin-top:6px">🧹 استبعادها</button></div>` : '';
  if (bad.length) tip.querySelector('#aiDrop').onclick = () => { o.photos = o.photos.filter(id => !bad.includes(id)); saveDraft(); redraw(); toast(`استُبعدت ${bad.length} صورة`); };
}
async function aiReady() {
  try { await AI.models(); return true; } catch (e) { console.warn(e); toast('تعذر تشغيل تحليل الصور على هذا الجهاز.', 4000); return false; }
}
// فرز ذكي: أفضل صورة أولاً، عدد الأشخاص، نوع كل صورة
async function aiSort(o, out, after) {
  if (!o.photos.length || !(await aiReady())) return;
  for (const id of o.photos) await aiD(id);
  const r = aiRank(o.photos), best = o.photos.find(id => r[id]?.best);
  if (best) o.photos = [best, ...o.photos.filter(id => id !== best)];
  const D = o.photos.map(id => AIC.get(id)), people = Math.max(0, ...D.map(c => peopleIn(c.d))), faces = D.reduce((s, c) => s + c.d.faces.length, 0);
  const sc = {}; for (const c of D) if (c.scene) sc[c.scene] = (sc[c.scene] || 0) + 1;
  const setCount = !o.count && people >= 2; if (setCount) o.count = String(people);
  saveDraft(); after();
  out.innerHTML = `<div class="tip">✨ ${best ? 'وضعت أوضح صورة أولاً. ' : ''}${people ? `يظهر في الصور حتى <b>${people}</b> أشخاص${setCount ? ' (وضعته عدداً للمشاركين، عدّله إن كان أكثر)' : ''}. ` : 'لا يظهر أشخاص في الصور. '}
    ${Object.keys(sc).length ? 'الأنواع: ' + Object.entries(sc).map(([k, n]) => `${AI.SCENES[k]} (${n})`).join('، ') + '.' : ''}
    ${faces ? `<br><button class="btn" id="aiBlurNow" style="margin-top:6px">🙂 اطمس ${faces} وجهاً الآن</button>` : ''}</div>`;
  const b = out.querySelector('#aiBlurNow'); if (b) b.onclick = ev => busy(ev.currentTarget, async () => { await blurAll(o.photos); out.innerHTML = ''; after(); });
}
async function facesOf(pid) { // الوجوه تُكشف في الصورة الأصلية (قبل أي طمس)
  if (!FACES.has(pid)) { const base = (await getPhoto(pid + '~o')) || await photo(pid); FACES.set(pid, (await AI.detect(base)).faces); }
  return FACES.get(pid).slice();
}
async function saveBlur(pid, faces) {
  const orig = await getPhoto(pid + '~o'), base = orig || await photo(pid);
  if (!faces.length) { if (orig) { await putPhoto(pid, orig); await tx('photos', 'readwrite', s => s.delete(pid + '~o')); photoCache.set(pid, orig); } }
  else { const u = await AI.blur(base, faces); if (!orig) await putPhoto(pid + '~o', base); await putPhoto(pid, u); photoCache.set(pid, u); }
  FACES.set(pid, faces.slice()); const c = AIC.get(pid); AIC.set(pid, { d: c?.d, scene: c?.scene });
}
async function blurAll(ids) {
  if (!ids.length || !(await aiReady())) return;
  let n = 0, k = 0; for (const id of ids) { const f = await facesOf(id); if (f.length) { await saveBlur(id, f); n += f.length; k++; } }
  toast(n ? `🙂 طُمس ${n} وجهاً في ${k} صورة. اضغط أي صورة لمراجعتها.` : 'لم أجد وجوهاً واضحة. اضغط الصورة لتحديد الوجوه يدوياً.', 5000);
}
async function faceEditor(pid, onSaved) {
  const orig = await getPhoto(pid + '~o'), base = orig || await photo(pid);
  const s = sheet(`<h3>🙂 طمس الوجوه</h3><p class="mut" id="feInfo">أبحث عن الوجوه على جهازك…</p>
    <div style="text-align:center"><div class="fe" id="fe"><img src="${base}" alt=""></div></div>
    <p class="hint">اضغط دائرة لإلغائها، أو اضغط على وجه فاتني لإضافة دائرة. الصورة الأصلية تبقى محفوظة على جهازك.</p>
    <div class="row"><button class="btn pri" id="feOk">💾 احفظ</button><button class="btn" id="feNo">إلغاء</button></div>${orig ? '<button class="btn w" id="feOrig">↩️ استرجاع الصورة الأصلية</button>' : ''}`);
  const fe = s.querySelector('#fe'), info = s.querySelector('#feInfo'); let faces = [];
  const draw = () => { fe.querySelectorAll('i').forEach(x => x.remove()); faces.forEach((f, i) => fe.insertAdjacentHTML('beforeend', `<i data-i="${i}" style="left:${f.x * 100}%;top:${f.y * 100}%;width:${f.w * 100}%;height:${f.h * 100}%"></i>`)); };
  const say = () => { info.textContent = faces.length ? `سأطمس ${faces.length} وجهاً.` : 'لا وجوه محددة. اضغط على أي وجه لتحديده.'; };
  fe.onclick = ev => {
    const t = ev.target.closest('i');
    if (t) faces.splice(+t.dataset.i, 1);
    else { const r = fe.getBoundingClientRect(), ws = faces.map(f => f.w).sort((a, b) => a - b), w = ws[ws.length >> 1] || 0.1, h = w * r.width / r.height;
      faces.push({ x: (ev.clientX - r.left) / r.width - w / 2, y: (ev.clientY - r.top) / r.height - h / 2, w, h }); }
    draw(); say();
  };
  s.querySelector('#feNo').onclick = closeSheet;
  const done = async (list, msg) => { await saveBlur(pid, list); closeSheet(); toast(msg); if (onSaved) onSaved(); };
  s.querySelector('#feOk').onclick = ev => busy(ev.currentTarget, () => done(faces, faces.length ? `🙂 طُمس ${faces.length} وجهاً` : (orig ? 'أُعيدت الصورة الأصلية' : 'لم يتغير شيء')));
  if (orig) s.querySelector('#feOrig').onclick = ev => busy(ev.currentTarget, () => done([], 'أُعيدت الصورة الأصلية'));
  try { await AI.models(); faces = await facesOf(pid); } catch (e) { console.warn(e); info.textContent = 'تعذر الكشف التلقائي على هذا الجهاز. اضغط على الوجوه لتحديدها يدوياً.'; return; }
  if (document.body.contains(fe)) { draw(); say(); }
}

// ---------- Copilot: طلب جاهز ببيانات النشاط ----------
const COPILOT = 'https://m365.cloud.microsoft/chat/';
const CP = [
  ['desc', '📝 وصف رسمي', 'اكتب وصفاً رسمياً موجزاً (3 إلى 4 جمل) لهذا النشاط بلغة عربية فصحى سليمة، لملف توثيق مدرسي رسمي، بصيغة الغائب ودون مبالغة.'],
  ['news', '📣 خبر للنشر', 'اكتب خبراً قصيراً جذاباً عن هذا النشاط لنشره في حسابات المدرسة على وسائل التواصل: عنوان قصير ثم فقرة واحدة، مع وسمين أو ثلاثة مناسبة. لا تذكر أسماء الطلبة.'],
  ['report', '📊 فقرة لتقرير', 'اكتب فقرة رسمية عن هذا النشاط لتقرير إنجاز شهري أو ختامي: ما نُفّذ، والفئة المستهدفة، والأثر أو المخرج، ومؤشراً قابلاً للقياس إن أمكن.'],
  ['msg', '💬 رسالة للمستفيدين', 'اكتب رسالة قصيرة ولطيفة تُرسل عبر Microsoft Teams إلى المشاركين في هذا النشاط: شكر على المشاركة أو تذكير بالموعد، مع المطلوب منهم إن وُجد.'],
];
// اسم الموظف لا يخرج إلى Copilot: يُستبدل بـ [الاسم] في الطلب، ويعود عند لصق النتيجة
const hideName = t => { for (const n of [S.name, bareName()]) if (n && n.trim()) t = t.replace(new RegExp('(^|[^ء-ي])' + n.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=[^ء-ي]|$)', 'g'), '$1[الاسم]'); return t; };
const showName = t => bareName() ? t.replace(/\[\s*الاسم\s*\]/g, () => bareName()) : t;
function cpPrompt(e, k) {
  const a = AREA[e.area], act = ACT[e.plan], dm = domainOf(e);
  const rows = [['العنوان', e.title], ['التاريخ', e.date && fmtDate(e.date)], ['المكان', e.place], ['الفئة المستهدفة', (e.aud || []).join('، ')], ['عدد المشاركين', e.count],
    ['التصنيف', a && a.name], [DL(), dm && dm.name], ['من الخطة التشغيلية', act && act.pname], ['الوصف الحالي', e.desc], ['ملاحظات', e.notes]].filter(r => r[1]);
  return `${k[2]}${bareName() && k[0] === 'desc' ? ' ابدأ بذكر المنفّذ بهذه الصيغة: «' + deed(e)[0] + ' ' + hideName(staff()) + ' …»، واترك [الاسم] كما هو.' : ''}\n\nبيانات النشاط:\n${hideName(rows.map(r => `- ${r[0]}: ${r[1]}`).join('\n'))}\n- المنفّذ: ${hideName(staff())}${CFG.school.ar2 ? ' في ' + CFG.school.ar2 : ''}\n\nاكتب النص النهائي فقط دون مقدمات أو شرح.`;
}
async function copyText(t) {
  if (NATIVE && NATIVE.copyText) { NATIVE.copyText(t); return; }
  try { await navigator.clipboard.writeText(t); } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); }
}
async function pasteText() {
  if (NATIVE && NATIVE.pasteText) { try { return NATIVE.pasteText() || ''; } catch (e) { return ''; } }
  try { return await navigator.clipboard.readText(); } catch (e) { return ''; }
}
function copilot(e, onPaste) {
  if (!e.title || !e.title.trim()) { toast('اكتب عنوان النشاط أولاً'); return; }
  const s = sheet(`<h3>✨ حسّن بـ Copilot</h3><p class="mut" style="margin:0 0 8px">أجهّز طلباً ببيانات النشاط (دون صور أو أسماء، ويظهر اسمك فيه [الاسم])، أنسخه وأفتح Copilot بحساب المدرسة.</p>
    <div class="chips" id="cpK">${CP.map((x, i) => `<button class="chip" data-i="${i}">${x[1]}</button>`).join('')}</div>
    <label class="f">الطلب (يمكنك تعديله)</label><textarea id="cpT" style="min-height:140px"></textarea>
    <button class="btn pri w" id="cpGo">📋 انسخ الطلب وافتح Copilot</button><div id="cpP"></div>`);
  const T = s.querySelector('#cpT'), P = s.querySelector('#cpP');
  const set = i => {
    const k = CP[i]; T.value = cpPrompt(e, k); s.querySelectorAll('#cpK .chip').forEach(c => c.classList.toggle('on', +c.dataset.i === i));
    P.innerHTML = onPaste && ['desc', 'report'].includes(k[0]) ? `<p class="hint">بعد أن يكتب Copilot النص، انسخه وارجع هنا:</p><button class="btn soft w" id="cpIn">📥 الصق النتيجة في الوصف</button>
      <textarea id="cpR" class="hidden" placeholder="الصق نص Copilot هنا (اضغط مطولاً ثم لصق)" style="margin-top:8px"></textarea>` : '<p class="hint">انسخ النتيجة من Copilot، وضع اسمك مكان [الاسم] إن ظهر، ثم انشرها أو أرسلها.</p>';
    const b = P.querySelector('#cpIn'); if (!b) return;
    b.onclick = async () => {
      const R = P.querySelector('#cpR'), t = (R.value || await pasteText()).trim();
      if (!t) { R.classList.remove('hidden'); R.focus(); toast('لم أستطع قراءة الحافظة. الصق النص في المربع ثم اضغط الزر مرة أخرى.', 4500); return; }
      closeSheet(); onPaste(showName(t)); toast('✅ وُضع النص في الوصف');
    };
  };
  s.querySelector('#cpK').onclick = ev => { const c = ev.target.closest('[data-i]'); if (c) set(+c.dataset.i); };
  s.querySelector('#cpGo').onclick = async () => { await copyText(T.value); toast('📋 نُسخ الطلب. إن لم يظهر في Copilot، الصقه هناك.', 4500); openExternal(COPILOT + '?q=' + encodeURIComponent(T.value)); };
  set(0);
}

// ---------- الحفظ والمشاركة ----------
const safeName = s => String(s).replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 80);
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const blobB64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b); });
// نسخة الويب على الهاتف (آيفون وأندرويد بلا تطبيق): الحفظ والإرسال عبر قائمة المشاركة في النظام
const MOBILE_WEB = !NATIVE && (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const canShareFiles = files => { try { return !!navigator.canShare && navigator.canShare({ files }); } catch (e) { return false; } };
function webShare(files, title) { // قائمة المشاركة تحتاج ضغطة جديدة من المستخدم بعد تجهيز الملف
  const fs = files.map(f => new File([f.blob], f.name, { type: f.blob.type || 'application/octet-stream' }));
  const one = fs.length === 1;
  const s = sheet(`<h3>✅ ${one ? 'الملف جاهز' : `${fs.length} ملفات جاهزة`}</h3><p class="mut">${esc(one ? fs[0].name : title || '')}</p>
    <button class="btn pri w" data-s>📤 إرسال أو حفظ</button><p class="hint">${IOS ? 'اختر واتساب أو البريد للإرسال، أو <b>حفظ في الملفات</b>، أو <b>حفظ الصور</b> لتصل إلى معرض الصور.' : 'اختر واتساب أو البريد، أو احفظه في الملفات.'}</p>
    ${one ? '<button class="btn w" data-o>👁️ فتح</button>' : ''}<button class="btn w" data-c>تم</button>`);
  s.parentNode.style.zIndex = 48; // فوق معاينة Word
  s.querySelector('[data-s]').onclick = async () => { try { await navigator.share({ files: fs, title: title || fs[0].name }); closeSheet(); } catch (e) { if (e.name !== 'AbortError') { for (const f of files) download(f.name, f.blob); } } };
  if (one) s.querySelector('[data-o]').onclick = () => window.open(URL.createObjectURL(fs[0]), '_blank');
  s.querySelector('[data-c]').onclick = closeSheet;
}
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
async function saveNative(name, blob, mime) { // يكتب الملف في التنزيلات ← يومياتي ويعيد عنوانه
  const b64 = await blobB64(blob), tok = NATIVE.begin(name, mime);
  if (!tok) throw new Error('تعذر إنشاء الملف');
  const CH = 1 << 20; // مقاطع 1 ميجابايت (مضاعف 4)
  for (let i = 0; i < b64.length; i += CH) if (!NATIVE.append(tok, b64.slice(i, i + CH))) throw new Error('تعذر كتابة الملف');
  const uri = NATIVE.finish(tok); if (!uri) throw new Error('تعذر حفظ الملف');
  return uri;
}
async function deliver(name, blob, mime, share) {
  odCopy(name, blob);
  if (MOBILE_WEB && canShareFiles([new File([blob], name, { type: mime })])) { webShare([{ name, blob }]); return; }
  if (!NATIVE) { download(name, blob); toast(odRoot ? 'تم التنزيل، ونُسخ إلى مجلد OneDrive ← التقارير' : 'تم تنزيل الملف'); return; }
  const uri = await saveNative(name, blob, mime);
  if (share) { NATIVE.share(uri, mime); return; }
  const s = sheet(`<h3>✅ تم حفظ الملف</h3><p class="mut">${esc(name)}<br>تجده دائماً في: <b>التنزيلات ← يومياتي</b></p>
    <button class="btn pri w" data-o>📂 فتح الملف</button><button class="btn soft w" data-s>📤 إرسال (واتساب، بريد، ...)</button><button class="btn w" data-c>تم</button>`);
  s.querySelector('[data-o]').onclick = () => { if (!NATIVE.open(uri, mime)) toast('لا يوجد تطبيق لفتح هذا الملف. أرسله لنفسك أو ثبّت التطبيق المناسب من متجر Play.', 5000); };
  s.querySelector('[data-s]').onclick = () => NATIVE.share(uri, mime);
  s.querySelector('[data-c]').onclick = closeSheet;
}
async function deliverMany(files, share) { // عدة صور معاً: حفظ أو إرسال دفعة واحدة
  if (files.length === 1) return deliver(files[0].name, files[0].blob, files[0].blob.type, share);
  for (const f of files) odCopy(f.name, f.blob);
  if (MOBILE_WEB && canShareFiles(files.map(f => new File([f.blob], f.name, { type: f.blob.type })))) { webShare(files, `${files.length} صور`); return; }
  if (!NATIVE) { for (const f of files) { download(f.name, f.blob); await new Promise(r => setTimeout(r, 350)); } toast(`تم تنزيل ${files.length} صور`); return; }
  const uris = []; for (const f of files) uris.push(await saveNative(f.name, f.blob, f.blob.type));
  const send = () => NATIVE.shareMany ? NATIVE.shareMany(JSON.stringify(uris), 'image/*') : NATIVE.share(uris[0], 'image/jpeg');
  if (share) { send(); return; }
  const s = sheet(`<h3>✅ حُفظت ${files.length} صور</h3><p class="mut">تجدها في: <b>التنزيلات ← يومياتي</b>، وفي معرض الصور.</p>
    <button class="btn soft w" data-s>📤 إرسالها كلها</button><button class="btn w" data-c>تم</button>`);
  s.querySelector('[data-s]').onclick = send; s.querySelector('[data-c]').onclick = closeSheet;
}
async function busy(btn, fn) {
  const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> جارٍ التجهيز…';
  try { await fn(); } catch (e) { console.error(e); toast('حدث خطأ: ' + (e.message || e), 4000); } finally { btn.disabled = false; btn.innerHTML = old; }
}

// ---------- ملفات Word ----------
const b64bytes = u => { const s = atob(u.split(',')[1]); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
const imgWH = u => new Promise(res => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res([4, 3]); i.src = u; });
const ASSET_CACHE = {};
async function asset(name) { // صور الترويسة: من الملفات المرفقة، أو مضمّنة في نسخة الكمبيوتر
  if (!ASSET_CACHE[name]) {
    if (window.ASSETS && ASSETS[name]) ASSET_CACHE[name] = ASSETS[name];
    else { const b = await (await fetch(name)).blob(); ASSET_CACHE[name] = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }
  }
  return ASSET_CACHE[name];
}
const NAVY = '1F3A5F', TEAL = '0F766E', INK = '1E2A38', MUTED = '5B6B7C', LINE = 'B8C4D0', SOFT = 'EAF1F7', ZEBRA = 'F7FAFC';
const ORD = ['أولاً', 'ثانياً', 'ثالثاً', 'رابعاً', 'خامساً', 'سادساً', 'سابعاً', 'ثامناً', 'تاسعاً', 'عاشراً', 'حادي عشر', 'ثاني عشر', 'ثالث عشر', 'رابع عشر'];

async function buildDoc(m) {
  const D = docx, F = 'Arial', MG = 850, W = 11906 - 2 * MG, PXW = Math.floor(W / 15);
  const font = { ascii: F, hAnsi: F, cs: F };
  // نهاية النص اللاتيني أو الرقمي تُثبَّت بعلامة اتجاه حتى لا تنقلب الأقواس والنقاط
  const run = (text, o = {}) => { text = String(text ?? ''); return new D.TextRun({ text: /[)A-Za-z0-9]$/.test(text) ? text + '‏' : text, rightToLeft: !o.ltr, font, size: o.size || 21, sizeComplexScript: o.size || 21, bold: o.bold, boldComplexScript: o.bold, color: o.color || INK }); };
  const segs = (ln, o) => ln.split(/(\d[\d\-\/:.]*\d)/).filter(x => x !== '').map(t => /^\d[\d\-\/:.]*\d$/.test(t) && /[\-\/:]/.test(t)
    ? new D.TextRun({ text: '‪' + t + '‬', font, size: o.size || 21, sizeComplexScript: o.size || 21, bold: o.bold, boldComplexScript: o.bold, color: o.color || INK }) : run(t, o));
  const para = (x, o = {}) => new D.Paragraph({ bidirectional: !o.ltr, alignment: o.align || (o.ltr ? D.AlignmentType.LEFT : D.AlignmentType.RIGHT),
    spacing: { before: o.before || 0, after: o.after ?? 100, line: o.line || 288 }, keepNext: o.keepNext, keepLines: o.keepLines, pageBreakBefore: o.pageBreak,
    shading: o.fill ? { fill: o.fill, type: D.ShadingType.CLEAR, color: 'auto' } : undefined, border: o.border, indent: o.indent,
    children: o.runs || String(x ?? '').split('\n').flatMap((ln, i) => (i ? [new D.TextRun({ break: 1 })] : []).concat(o.ltr ? [run(ln, o)] : segs(ln, o))) });
  const bd = (c, sz = 4) => ({ top: { style: D.BorderStyle.SINGLE, size: sz, color: c }, bottom: { style: D.BorderStyle.SINGLE, size: sz, color: c }, left: { style: D.BorderStyle.SINGLE, size: sz, color: c }, right: { style: D.BorderStyle.SINGLE, size: sz, color: c } });
  const none = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' }, nob = { top: none, bottom: none, left: none, right: none };
  const cell = (children, w, o = {}) => new D.TableCell({ width: { size: w, type: D.WidthType.DXA }, columnSpan: o.span, borders: o.borders || bd(o.border || LINE), verticalAlign: o.v || D.VerticalAlign.CENTER,
    shading: o.fill ? { fill: o.fill, type: D.ShadingType.CLEAR, color: 'auto' } : undefined, margins: { top: o.pad ?? 70, bottom: o.pad ?? 70, left: 110, right: 110 }, children: Array.isArray(children) ? children : [children] });
  const tbl = (ws, rows) => new D.Table({ width: { size: ws.reduce((a, b) => a + b, 0), type: D.WidthType.DXA }, columnWidths: ws, visuallyRightToLeft: true, layout: D.TableLayoutType.FIXED, rows });
  const split = (k, Wd = W) => { const w = Math.floor(Wd / k); return [...Array(k - 1).fill(w), Wd - w * (k - 1)]; };
  const image = async (u, maxW, maxH) => { const [w, h] = await imgWH(u), k = Math.min(maxW / w, maxH / h); return new D.ImageRun({ type: /^data:image\/png/.test(u) ? 'png' : 'jpg', data: b64bytes(u), transformation: { width: Math.round(w * k), height: Math.round(h * k) } }); };
  const h1 = (x, pb) => para(x, { size: 27, bold: true, color: 'FFFFFF', fill: NAVY, before: 160, after: 140, line: 400, keepNext: true, pageBreak: pb });
  const h2 = x => para('', { runs: [run('■  ', { size: 20, color: TEAL, bold: true }), run(x, { size: 24, bold: true, color: NAVY })], before: 220, after: 100, keepNext: true,
    border: { bottom: { style: D.BorderStyle.SINGLE, size: 8, color: TEAL, space: 3 } } });
  const tiles = items => tbl(split(items.length), [new D.TableRow({ children: items.map(([v, l], i) => cell([
    para(v, { size: 36, bold: true, color: TEAL, align: D.AlignmentType.CENTER, after: 0 }), para(l, { size: 17, color: MUTED, align: D.AlignmentType.CENTER, after: 0, line: 240 })],
    split(items.length)[i], { fill: SOFT, border: 'FFFFFF', borders: bd('FFFFFF', 18), pad: 110 })) })]);
  const SC = CFG.school;
  const kids = [];
  const sp = n => kids.push(para('', { after: n || 0, line: 240 }));
  let secN = 0;
  for (const b of m.blocks) {
    if (b.t === 'band') {
      kids.push(para(b.x, { size: 30, bold: true, color: 'FFFFFF', fill: NAVY, align: D.AlignmentType.CENTER, before: 40, after: 120, line: 420 }));
      if (b.sub) kids.push(para(b.sub, { size: 28, bold: true, color: NAVY, align: D.AlignmentType.CENTER, after: 40 }));
      if (b.meta) kids.push(para(b.meta, { size: 19, color: MUTED, align: D.AlignmentType.CENTER, after: 200 }));
    } else if (b.t === 'cover') {
      kids.push(para('', { after: 1100 }), para(b.x, { size: 52, bold: true, color: NAVY, align: D.AlignmentType.CENTER, after: 200, line: 560 }),
        para(b.sub || '', { size: 28, color: TEAL, bold: true, align: D.AlignmentType.CENTER, after: 200, border: { bottom: { style: D.BorderStyle.SINGLE, size: 12, color: TEAL, space: 8 } } }),
        para('', { after: 500 }));
      const k = Math.round(W * .32); kids.push(tbl([k, W - k], b.rows.filter(r => r[1]).map(([a, v]) => new D.TableRow({ children: [cell(para(a, { bold: true, size: 22, color: NAVY, after: 0 }), k, { fill: SOFT, border: 'FFFFFF', borders: bd('FFFFFF', 12) }), cell(para(v, { size: 22, after: 0 }), W - k, { border: 'FFFFFF', borders: { ...nob, bottom: { style: D.BorderStyle.SINGLE, size: 4, color: LINE } } })] }))));
      if (b.tiles) { kids.push(para('', { after: 500 })); kids.push(tiles(b.tiles)); }
      kids.push(new D.Paragraph({ children: [new D.PageBreak()] }));
    } else if (b.t === 'tiles') { kids.push(tiles(b.items)); sp(120); }
    else if (b.t === 'grid') { // جدول بيانات بعمودين من الأزواج (عنوان | قيمة | عنوان | قيمة)
      const lw = Math.round(W * .17), vw = Math.round(W / 2) - lw, ws = [lw, vw, lw, W - 2 * lw - vw];
      const lab = (x, w) => cell(para(x, { bold: true, size: 19, color: NAVY, after: 0 }), w, { fill: SOFT });
      const val = (x, w, span) => cell(para(x || '—', { size: 20, after: 0 }), w, { span });
      const rows = [], pairs = b.rows.filter(r => r.span || r[1]);
      for (let i = 0; i < pairs.length;) {
        const a = pairs[i];
        if (a.span) { rows.push(new D.TableRow({ cantSplit: true, children: [lab(a[0], ws[0]), val(a[1], ws[1] + ws[2] + ws[3], 3)] })); i++; continue; }
        const c = pairs[i + 1] && !pairs[i + 1].span ? pairs[i + 1] : null;
        rows.push(new D.TableRow({ cantSplit: true, children: c ? [lab(a[0], ws[0]), val(a[1], ws[1]), lab(c[0], ws[2]), val(c[1], ws[3])] : [lab(a[0], ws[0]), val(a[1], ws[1] + ws[2] + ws[3], 3)] }));
        i += c ? 2 : 1;
      }
      kids.push(tbl(ws, rows)); sp(80);
    }
    else if (b.t === 'h1') { kids.push(h1(`${ORD[secN++] || secN}: ${b.x}`, b.pb)); }
    else if (b.t === 'h2') kids.push(h2(b.x));
    else if (b.t === 'h3') kids.push(para(b.x, { size: 22, bold: true, color: INK, before: 180, after: 40, keepNext: true }));
    else if (b.t === 'p') kids.push(para(b.x, { size: b.muted ? 18 : 21, color: b.muted ? MUTED : undefined, after: b.after ?? 120, line: b.muted ? 260 : 330, align: b.muted ? undefined : D.AlignmentType.BOTH, keepNext: b.keepNext }));
    else if (b.t === 'table') { const tw = b.w.reduce((a, c) => a + c, 0), ws = b.w.map(x => Math.floor(x / tw * W)); ws[ws.length - 1] += W - ws.reduce((a, c) => a + c, 0);
      const ctr = i => (b.center || []).includes(i) ? D.AlignmentType.CENTER : undefined;
      kids.push(tbl(ws, [new D.TableRow({ tableHeader: true, cantSplit: true, children: b.head.map((x, i) => cell(para(x, { bold: true, size: 19, color: 'FFFFFF', after: 0, align: ctr(i) }), ws[i], { fill: NAVY, border: NAVY })) }),
        ...b.rows.map((r, ri) => { const last = b.boldLast && ri === b.rows.length - 1;
          return new D.TableRow({ cantSplit: true, children: r.map((c, i) => cell(para(c ?? '', { size: 19, after: 0, bold: last, color: last ? NAVY : undefined, align: ctr(i) }), ws[i], { fill: last ? SOFT : ri % 2 ? ZEBRA : undefined, v: D.VerticalAlign.TOP })) }); })]));
      sp(100); }
    else if (b.t === 'photos') {
      const ps = []; for (const id of b.ids) { const u = await photo(id); if (u) ps.push(u); }
      if (!ps.length) continue;
      const cols = b.cols || 2, cw = Math.floor(W / cols), bw = Math.floor(cw / 15) - 18, bh = Math.round(bw * (b.ratio || .72)), rows = [];
      for (let i = 0; i < ps.length; i += cols) {
        const cells = []; for (let j = 0; j < cols; j++) { const u = ps[i + j], n = i + j + 1;
          cells.push(cell(u ? [new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { after: 40 }, children: [await image(u, bw, bh)] }), para(`${b.cap || 'شاهد'} (${n})`, { size: 16, color: MUTED, align: D.AlignmentType.CENTER, after: 0 })] : [para('')],
            cw, { borders: nob, pad: 80 })); }
        rows.push(new D.TableRow({ cantSplit: true, children: cells }));
      }
      kids.push(tbl(Array(cols).fill(cw), rows)); sp(80);
    }
    else if (b.t === 'pb') kids.push(new D.Paragraph({ children: [new D.PageBreak()] }));
  }
  // التواقيع: الموظف ثم المسؤول المباشر ثم مدير المدرسة
  if (m.sign !== false) {
    const ws = split(3), sg = (role, name, sub, w) => cell([
      para(role, { bold: true, size: 20, color: NAVY, align: D.AlignmentType.CENTER, after: 40 }),
      para(name || '................................', { size: 20, align: D.AlignmentType.CENTER, after: sub ? 0 : 260 }),
      ...(sub ? [para(sub, { size: 16, color: MUTED, align: D.AlignmentType.CENTER, after: 220 })] : []),
      para('التوقيع: ........................', { size: 18, color: MUTED, align: D.AlignmentType.CENTER, after: 0 })], w, { borders: { ...nob, top: { style: D.BorderStyle.SINGLE, size: 8, color: NAVY } }, pad: 120, v: D.VerticalAlign.TOP });
    kids.push(para('', { after: 360, keepNext: true }), tbl(ws, [new D.TableRow({ cantSplit: true, children: [
      sg('الموظف', S.name, jobTitle(), ws[0]), sg(SC.supTitle || 'المسؤول المباشر', S.supervisor, S.supervisorJob, ws[1]), sg('مدير المدرسة', S.principal, '\u00A0', ws[2])] })]));
  }
  // الترويسة: شعار الوزارة واسم المدرسة
  let head;
  if (SC.headerImg) head = [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [await image(SC.headerImg, PXW, 160)] })];
  else {
    const hw = [Math.round(W * .4), 0, Math.round(W * .4)]; hw[1] = W - hw[0] - hw[2];
    const line = { ...nob, bottom: { style: D.BorderStyle.SINGLE, size: 18, color: NAVY } };
    head = [tbl(hw, [new D.TableRow({ children: [
      cell([new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { after: 20 }, children: [await image(await asset('hdr-ar.jpg'), Math.floor(hw[0] / 15) - 50, 60)] }),
        para(SC.ar1, { size: 17, bold: true, align: D.AlignmentType.CENTER, after: 0, line: 240 }), para(SC.ar2, { size: 19, bold: true, color: NAVY, align: D.AlignmentType.CENTER, after: 0, line: 240 })], hw[0], { borders: line, pad: 40, v: D.VerticalAlign.BOTTOM }),
      cell([new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [await image(await asset('emblem.jpg'), 80, 86)] })], hw[1], { borders: line, pad: 40, v: D.VerticalAlign.BOTTOM }),
      cell([new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { after: 20 }, children: [await image(await asset('hdr-en.jpg'), Math.floor(hw[2] / 15) - 70, 50)] }),
        para(SC.en1, { size: 16, align: D.AlignmentType.CENTER, after: 0, line: 240, ltr: true }), para(SC.en2, { size: 18, bold: true, color: NAVY, align: D.AlignmentType.CENTER, after: 0, line: 240, ltr: true })], hw[2], { borders: line, pad: 40, v: D.VerticalAlign.BOTTOM }),
    ] })])];
  }
  const grey = { size: 16, color: '7A8794' };
  const foot = new D.Footer({ children: [new D.Paragraph({ bidirectional: true, alignment: D.AlignmentType.CENTER, border: { top: { style: D.BorderStyle.SINGLE, size: 4, color: LINE, space: 4 } },
    children: [run(`${m.title}   |   ${SC.ar2}   |   صفحة `, grey), new D.TextRun({ children: [D.PageNumber.CURRENT], ...grey }), run(' من ', grey), new D.TextRun({ children: [D.PageNumber.TOTAL_PAGES], ...grey })] })] });
  const doc = new D.Document({ creator: S.name || 'يومياتي', title: m.title,
    styles: { default: { document: { run: { font, size: 21, rightToLeft: true } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 2500, bottom: 1000, left: MG, right: MG, header: 400, footer: 400 } } },
      headers: { default: new D.Header({ children: head }) }, footers: { default: foot }, children: kids }] });
  return D.Packer.toBlob(doc);
}
const audTxt = e => [e.aud.join('، '), e.count ? `${e.count} مشاركاً` : ''].filter(Boolean).join(' · ');
const photoTotal = L => L.reduce((s, e) => s + e.photos.length, 0);

function eventDoc(e) {
  const a = areaOf(e), act = ACT[e.plan], dm = domainOf(e); let n = 0;
  const blocks = [
    { t: 'band', x: 'استمارة توثيق نشاط', sub: e.title, meta: fmtDate(e.date) },
    { t: 'grid', rows: [['التاريخ', fmtDate(e.date)], ['التصنيف', a.name], ['الفئة المستهدفة', e.aud.join('، ')], ['عدد المشاركين', e.count ? String(e.count) : ''],
      ['المكان', e.place], DOMAINS.length ? [DL(), dm ? dm.name : ''] : ['الوظيفة', jobTitle()], Object.assign(['الارتباط بالخطة', act ? `${act.pname}: ${act.act}` : ''], { span: !!act }), Object.assign(['هدف تقييم الأداء', goalOf(e).name], { span: true })] },
    { t: 'h2', x: `${ORD[n++]}: وصف النشاط` }, { t: 'p', x: e.desc || describe(e) },
  ];
  if (e.photos.length) blocks.push({ t: 'h2', x: `${ORD[n++]}: الشواهد المصورة (${e.photos.length})` }, { t: 'photos', ids: e.photos, ratio: .62 });
  if (e.notes) blocks.push({ t: 'h2', x: `${ORD[n++]}: ملاحظات وتوصيات` }, { t: 'p', x: e.notes });
  return { title: 'استمارة توثيق نشاط', file: `توثيق - ${e.title} - ${e.date}`, blocks };
}
function benDoc(e) { // كشف المستفيدين (حضور وتوقيع) لنشاط
  const L = benOf(e), T = L.filter(x => x.k[0] === 't'), St = L.filter(x => x.k[0] === 's'), blocks = [
    { t: 'band', x: 'كشف المستفيدين', sub: e.title, meta: fmtDate(e.date) },
    { t: 'grid', rows: [['التاريخ', fmtDate(e.date)], ['المكان', e.place || CFG.school.ar2], ['المنفّذ', S.name], ['عدد المستفيدين', String(L.length)]] }];
  let n = 0;
  if (T.length) blocks.push({ t: 'h2', x: `${ORD[n++]}: المعلمون (${T.length})` }, { t: 'table', head: ['م', 'الاسم', 'الرقم الشخصي', 'التخصص', 'التوقيع'], w: [0.5, 3.4, 1.6, 1.6, 1.4], center: [0, 2],
    rows: T.map((x, i) => [String(i + 1), x.p.name, x.p.id, x.p.subject || '', '']) });
  if (St.length) blocks.push({ t: 'h2', x: `${ORD[n++]}: الطلبة (${St.length})` }, { t: 'table', head: ['م', 'الاسم', 'الرقم الشخصي', 'الصف', 'التوقيع'], w: [0.5, 3.4, 1.6, 1.2, 1.4], center: [0, 2, 3],
    rows: St.sort((a, b) => (a.p.cls || '').localeCompare(b.p.cls || '', 'ar', { numeric: true })).map((x, i) => [String(i + 1), x.p.name, x.p.id, x.p.cls || '', '']) });
  return { title: 'كشف المستفيدين', file: `كشف المستفيدين - ${e.title} - ${e.date}`, blocks };
}
const inP = (e, p) => e.date >= p.from && e.date <= p.to;
const byDate = (a, b) => a.date.localeCompare(b.date);
const coverRows = p => [['الاسم', S.name], ['الوظيفة', jobTitle()], ['المدرسة', CFG.school.ar2], ['الفترة', `${p.name}\n${fmtDate(p.from)} إلى ${fmtDate(p.to)}`]];
const summaryTiles = L => [[String(L.length), 'نشاطاً موثقاً'], [String(photoTotal(L)), 'شاهداً مصوراً'], [String(new Set(L.map(e => areaOf(e).id)).size), 'تصنيفات'], DOMAINS.length ? [String(new Set(L.map(e => domainOf(e)?.id).filter(Boolean)).size), 'مجالات'] : [String(new Set(L.map(e => goalOf(e).id)).size), 'أهداف أداء']];
function monthlyDoc(p, list) {
  const rows = AREAS.map(a => [`${a.icon} ${a.name}`, String(list.filter(e => areaOf(e) === a).length)]).filter(r => r[1] !== '0'); rows.push(['المجموع', String(list.length)]);
  return { title: 'تقرير الإنجاز', file: `تقرير الإنجاز - ${p.name}`, blocks: [
    { t: 'band', x: 'تقرير الإنجاز', sub: p.name, meta: `من ${fmtDate(p.from)} إلى ${fmtDate(p.to)}` },
    { t: 'tiles', items: summaryTiles(list) },
    { t: 'h1', x: 'ملخص حسب التصنيف' }, { t: 'table', head: ['التصنيف', 'عدد الأنشطة'], w: [4, 1.2], rows, boldLast: true, center: [1] },
    { t: 'h1', x: 'سجل الأنشطة' }, { t: 'table', head: ['م', 'التاريخ', 'النشاط', 'التصنيف', 'الفئة'], w: [0.5, 1.5, 3.6, 1.8, 1.7], center: [0], rows: list.map((e, i) => [String(i + 1), fmtShort(e.date), e.title, areaOf(e).name, audTxt(e)]) },
    ...(photoTotal(list) ? [{ t: 'h1', x: 'شواهد مصورة مختارة', pb: true }, ...list.filter(e => e.photos.length).flatMap(e => [{ t: 'h3', x: `${e.title} (${fmtShort(e.date)})` }, { t: 'photos', ids: e.photos.slice(0, 3), cols: 3, ratio: .75 }])] : []),
  ] };
}
function portfolioDoc(p, list) {
  const blocks = [{ t: 'cover', x: 'ملف الإنجازات', sub: jobTitle(), rows: coverRows(p), tiles: summaryTiles(list) },
    { t: 'h1', x: 'ملخص حسب أهداف تقييم الأداء' },
    { t: 'p', x: `يضم هذا الملف (${list.length}) نشاطاً موثقاً بالشواهد المصورة خلال ${p.name}، مصنفة حسب أهداف استمارة تقييم الأداء الوظيفي.` },
    { t: 'table', head: ['هدف تقييم الأداء', 'عدد الأنشطة'], w: [4.2, 1], center: [1], rows: CFG.goals.map(g => [g.name, String(list.filter(e => goalOf(e) === g).length)]) }];
  for (const g of CFG.goals) {
    const L = list.filter(e => goalOf(e) === g); if (!L.length) continue;
    blocks.push({ t: 'h1', x: g.name, pb: true });
    L.forEach((e, i) => { const act = ACT[e.plan], dm = domainOf(e);
      blocks.push({ t: 'h2', x: `${i + 1}. ${e.title}` },
        { t: 'p', x: [fmtDate(e.date), areaOf(e).name, dm?.name, audTxt(e)].filter(Boolean).join('  ·  '), muted: true, after: 60 },
        { t: 'p', x: e.desc || describe(e) });
      if (act) blocks.push({ t: 'p', x: `الارتباط بالخطة: ${act.pname}`, muted: true });
      if (e.photos.length) blocks.push({ t: 'photos', ids: (e.designs || []).slice(0, 1).concat(e.photos).slice(0, 4) });
    });
  }
  return { title: 'ملف الإنجازات', file: `ملف الإنجازات - ${p.name}`, blocks };
}
function finalDoc(p, list) { // مرتبة حسب المجالات إن وُجدت، وإلا حسب التصنيفات
  const byDom = DOMAINS.length > 0, groups = byDom ? DOMAINS : AREAS, gOf = e => byDom ? domainOf(e) : areaOf(e), label = byDom ? DL() : 'التصنيف';
  const none = list.filter(e => !gOf(e));
  const blocks = [{ t: 'cover', x: 'مادة التقرير الختامي', sub: CFG.school.program || jobTitle(), rows: coverRows(p), tiles: summaryTiles(list) },
    { t: 'h1', x: `ملخص حسب ${byDom ? 'المجالات' : 'التصنيفات'}` },
    { t: 'table', head: [label, 'الأنشطة', 'الشواهد'], w: [4, 1, 1], center: [1, 2], boldLast: true,
      rows: groups.map(d => { const L = list.filter(e => gOf(e) === d); return [d.name, String(L.length), String(photoTotal(L))]; })
        .concat(none.length ? [['غير مصنفة', String(none.length), String(photoTotal(none))]] : [], [['المجموع', String(list.length), String(photoTotal(list))]]) }];
  const pl = CFG.plans.find(x => x.year === yearKey(p.from));
  for (const d of groups) {
    const L = list.filter(e => gOf(e) === d); const projs = pl ? pl.projects.filter(pr => (byDom ? pr.domain : pr.area) === d.id) : [];
    if (!L.length && !projs.length) continue;
    blocks.push({ t: 'h1', x: d.name });
    if (L.length) blocks.push({ t: 'table', head: ['التاريخ', 'النشاط', 'الفئة', 'الشواهد'], w: [1.4, 4, 2, 0.9], center: [3], rows: L.map(e => [fmtShort(e.date), e.title, audTxt(e), String(e.photos.length)]) });
    else blocks.push({ t: 'p', x: 'لا توجد أنشطة موثقة في هذه الفترة.', muted: true });
    const done = new Set(L.map(e => e.plan)), left = projs.flatMap(pr => pr.acts.filter(a => !done.has(a.id)));
    if (left.length) blocks.push({ t: 'p', x: `أنشطة في الخطة التشغيلية ${pl.year} لم توثَّق بعد: ` + left.map(a => a.act.replace(/\.$/, '')).join('؛ '), muted: true });
  }
  if (none.length) blocks.push({ t: 'h1', x: 'أنشطة أخرى' }, { t: 'table', head: ['التاريخ', 'النشاط', 'التصنيف', 'الفئة'], w: [1.4, 3.6, 1.8, 1.8], rows: none.map(e => [fmtShort(e.date), e.title, areaOf(e).name, audTxt(e)]) });
  return { title: finalTitle(), file: `مادة التقرير الختامي - ${p.name}`, blocks };
}
async function exportDoc(m) { const blob = await buildDoc(m); await preview(safeName(m.file || m.title) + '.docx', blob); }
// معاينة الملف داخل التطبيق كما سيُطبع، ثم الحفظ أو الإرسال
let pvClose = null;
async function preview(name, blob) {
  if (pvClose) pvClose();
  const ov = document.createElement('div'); ov.className = 'pv';
  ov.innerHTML = `<div class="pvbar"><button class="btn" data-x aria-label="إغلاق">✕</button><span class="pvt">${esc(name.replace(/\.docx$/, ''))}</span>
    <button class="btn soft" data-s>📤 إرسال</button><button class="btn pri" data-v>💾 حفظ</button></div>
    <div class="pvbody"><div class="empty"><span class="spin" style="border-color:var(--pri);border-top-color:transparent"></span><br>أجهّز المعاينة…</div></div>`;
  document.body.appendChild(ov); pvClose = () => { ov.remove(); pvClose = null; };
  ov.querySelector('[data-x]').onclick = pvClose;
  ov.querySelector('[data-v]').onclick = ev => busy(ev.currentTarget, () => deliver(name, blob, DOCX));
  ov.querySelector('[data-s]').onclick = ev => busy(ev.currentTarget, () => deliver(name, blob, DOCX, true));
  const body = ov.querySelector('.pvbody');
  try {
    const box = document.createElement('div');
    await window.docxPreview.renderAsync(blob, box, null, { inWrapper: true, ignoreWidth: false, breakPages: true, ignoreLastRenderedPageBreak: true, experimental: true, renderFooters: true, renderHeaders: true });
    body.innerHTML = ''; body.appendChild(box);
    const pg = box.querySelector('section.docx'), pw = pg ? pg.offsetWidth + 24 : 820;
    box.style.zoom = Math.min(1, (body.clientWidth - 8) / pw);
  } catch (e) { console.error(e); body.innerHTML = '<div class="empty"><div class="e">📄</div>تعذر عرض المعاينة على هذا الجهاز، لكن الملف جاهز: اضغط «حفظ» أو «إرسال».</div>'; }
}

// ---------- الصور من الهاتف (كل الأنواع: HEIC و WebP و PNG والصور الكبيرة) ----------
const HAS_NATIVE_PICK = !!(NATIVE && NATIVE.pick);
const pending = {};
window.onNativePhoto = (req, u) => { if (pending[req]) pending[req].photo(u); };
window.onNativePhotosDone = (req, failed) => { const p = pending[req]; delete pending[req]; if (p) p.done(failed); };
function nativePick(multi, camera, onPhoto) {
  return new Promise(res => { const req = uid('r'); pending[req] = { photo: onPhoto, done: res }; NATIVE.pick(req, multi, camera); });
}

// ---------- فحص صور الدوام ----------
const HAS_SCAN = !!(NATIVE && NATIVE.scan);
const WORKDAYS = [0, 1, 2, 3, 4]; // الأحد إلى الخميس
const SEEN = JSON.parse(localStorage.getItem('yw-seen') || '{}'); // معرف الصورة ← x مستبعدة، d موثقة
const saveSeen = () => localStorage.setItem('yw-seen', JSON.stringify(SEEN));
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmtTime = t => { const d = new Date(t); let h = d.getHours(); const ap = h < 12 ? 'ص' : 'م'; h = h % 12 || 12; return `<bdi>${h}:${pad(d.getMinutes())} ${ap}</bdi>`; };
const SHOT = /screenshot|screen ?shot|لقطة|لقطات|screenrecord/i;
const MSG = /whatsapp|واتساب|telegram|instagram|facebook|messenger|snapchat|tiktok|twitter|download|تنزيلات|bluetooth/i;
const gpsCache = {};
function distM(a, b) { const R = 6371000, r = x => x * Math.PI / 180, dLa = r(b[0] - a[0]), dLo = r(b[1] - a[1]);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
function syncScanPrefs() { if (!NATIVE || !NATIVE.setScanPrefs) return; const [sh, sm] = S.scan.start.split(':').map(Number), [eh, em] = S.scan.end.split(':').map(Number); try { NATIVE.setScanPrefs(S.scan.on, sh, sm, eh, em); } catch (e) {} }
// الفترة التي تُفحص صورها: يختارها المستخدم من شاشة «صور الدوام»
const RANGES = { today: 'اليوم', d7: 'آخر 7 أيام', d30: 'آخر 30 يوماً', sem: 'هذا الفصل' };
let scanCustom = null; // {from, to} فترة محددة بالتاريخ
function scanRange(k) {
  if (!k && scanCustom) return { from: parse(scanCustom.from).getTime(), to: parse(scanCustom.to).getTime() + 864e5 - 1, name: `من ${fmtShort(scanCustom.from)} إلى ${fmtShort(scanCustom.to)}` };
  k = k || (RANGES[S.scan.range] ? S.scan.range : 'd7'); const d = new Date(); d.setHours(0, 0, 0, 0); let from = new Date(d);
  if (k === 'd7' || k === 'd30') from.setDate(d.getDate() - (k === 'd7' ? 7 : 30));
  if (k === 'sem') { const P = periods(); from = parse(today() >= P.s2.from ? P.s2.from : P.s1.from); }
  return { from: from.getTime(), to: Date.now(), name: RANGES[k] };
}
const onDuty = t => { if (S.scan.any) return true; const d = new Date(t), m = d.getHours() * 60 + d.getMinutes(); return WORKDAYS.includes(d.getDay()) && m >= mins(S.scan.start) && m <= mins(S.scan.end); };
function groupPhotos(L) { // كل مجموعة صور متقاربة في الوقت (45 دقيقة) غالباً نشاط واحد
  const out = []; for (const x of [...L].sort((a, b) => a.t - b.t)) { const g = out[out.length - 1];
    if (g && iso(new Date(x.t)) === g.day && x.t - g.to <= 45 * 60000) { g.items.push(x); g.to = x.t; } else out.push({ day: iso(new Date(x.t)), from: x.t, to: x.t, items: [x] }); }
  return out.reverse();
}
// يجمع صور الفترة الملتقطة في وقت الدوام، ويستبعد لقطات الشاشة وصور التطبيقات والصور البعيدة عن المدرسة
async function scanPhotos(R, onStep) {
  if (!HAS_SCAN) return null;
  const perm = NATIVE.mediaPerm(); if (perm === 'none') return { perm, groups: [], far: [] };
  let list = []; try { list = JSON.parse(NATIVE.scan(String(R.from), String(R.to))); } catch (e) {}
  list = list.filter(x => { const src = x.b + ' ' + x.p; return !SEEN[x.id] && onDuty(x.t) && !SHOT.test(src) && (S.scan.wa || !MSG.test(src)); });
  const need = list.map(x => x.id).filter(id => !(id in gpsCache));
  for (let i = 0; i < need.length; i += 40) { // على دفعات حتى لا تتجمد الشاشة في الفترات الطويلة
    const part = need.slice(i, i + 40); let g = {}; try { g = JSON.parse(NATIVE.gps(JSON.stringify(part))); } catch (e) {} for (const id of part) gpsCache[id] = g[id] || null;
    if (need.length > 40) { if (onStep && !onStep(Math.min(i + 40, need.length), need.length)) return null; await new Promise(r => setTimeout(r, 0)); }
  }
  for (const x of list) x.far = !!(S.scan.school && gpsCache[x.id] && distM(S.scan.school, gpsCache[x.id]) > 500);
  return { perm, groups: groupPhotos(list.filter(x => !x.far)), far: groupPhotos(list.filter(x => x.far)) };
}
// ---------- نسخة الويب (آيفون): المتصفح لا يقرأ الاستوديو وحده، فيختار المستخدم صور الفترة دفعة واحدة ونرتبها بوقت التصوير المحفوظ داخل كل صورة ----------
let PICKED = []; // {id, t, file} تبقى ما دام التطبيق مفتوحاً
async function takenAt(file) { // وقت التصوير من بيانات EXIF (في JPEG وHEIC)
  try {
    const b = new Uint8Array(await file.slice(0, 1 << 20).arrayBuffer()), v = new DataView(b.buffer);
    for (let i = 0; i < b.length - 20; i++) {
      if (b[i] !== 0x45 || b[i + 1] !== 0x78 || b[i + 2] !== 0x69 || b[i + 3] !== 0x66 || b[i + 4] || b[i + 5]) continue; // Exif\0\0
      const o = i + 6, le = b[o] === 0x49; if (!le && b[o] !== 0x4D) continue; if (v.getUint16(o + 2, le) !== 42) continue;
      const tag = (at, want) => { for (let n = v.getUint16(o + at, le), k = 0; k < n; k++) { const p = o + at + 2 + k * 12; if (v.getUint16(p, le) === want) return v.getUint32(p + 8, le); } return 0; };
      const i0 = v.getUint32(o + 4, le), ex = tag(i0, 0x8769), at = (ex && (tag(ex, 0x9003) || tag(ex, 0x9004))) || tag(i0, 0x0132); if (!at) return null;
      const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(String.fromCharCode(...b.subarray(o + at, o + at + 19)));
      return m && +m[1] > 1990 ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : null;
    }
  } catch (e) {}
  return null;
}
async function addPicked(files) {
  let seen = 0;
  for (const f of files) { const t = await takenAt(f), id = `w:${t || ''}:${f.name}:${f.size}`;
    if (SEEN[id]) { seen++; continue; } if (!PICKED.some(x => x.id === id)) PICKED.push({ id, t, file: f }); }
  if (seen) toast(`تجاوزت ${seen} صورة سبق أن وثّقتها أو استبعدتها`, 4000);
}
function pickedPhotos(R) {
  const L = PICKED.filter(x => !SEEN[x.id]), ok = x => x.t >= R.from && x.t <= R.to && onDuty(x.t), dated = L.filter(x => x.t), un = L.filter(x => !x.t);
  return { perm: 'full', groups: groupPhotos(dated.filter(ok)), far: groupPhotos(dated.filter(x => !ok(x))).concat(un.length ? [{ day: today(), from: 0, to: 0, items: un }] : []) };
}
window.onMediaPermission = state => { toast(state === 'none' ? 'لم يُمنح الإذن. يمكنك تفعيله لاحقاً من الإعدادات.' : '✅ تم. سيفحص التطبيق صور أيام الدوام.'); route(); };
function learnSchool(ids) { // أول مرة توثّق صوراً عليها موقع: يُحفظ موقع المدرسة
  if (S.scan.school) return; const pts = ids.map(id => gpsCache[id]).filter(Boolean); if (!pts.length) return;
  S.scan.school = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]; saveS();
  toast('📍 حفظت موقع المدرسة من صورك. ستُفصل الصور الملتقطة بعيداً عنها تلقائياً.', 4500);
}

// ---------- الشاشات ----------
const V = () => $('#view');
async function home() {
  setHead('يومياتي');
  const P = periods(), all = sorted(), mon = all.filter(e => inP(e, P.month));
  const sem = parse(today()).getMonth() >= 7 || parse(today()).getMonth() === 0 ? P.s1 : P.s2, semL = all.filter(e => inP(e, sem));
  const yearL = all.filter(e => inP(e, P.year)), h = new Date().getHours();
  const hello = (h < 12 ? 'صباح الخير' : 'مساء الخير') + (S.name ? ` يا ${esc(S.name.split(' ')[0])}` : '');
  let html = `<p class="mut" style="margin:0 2px 10px">${hello} · ${fmtDate(today())}</p>
  <button class="big" onclick="location.hash='#/new'"><span class="ic">📸</span><span><b>وثّق نشاطاً جديداً</b><span>صور + عنوان، والباقي عليّ</span></span></button>
  <div class="stats"><div class="stat"><b>${mon.length}</b><span>هذا الشهر</span></div><div class="stat"><b>${semL.length}</b><span>هذا الفصل</span></div><div class="stat"><b>${yearL.length}</b><span>هذا العام</span></div></div>`;
  const last = all[0];
  scanCustom = null; if (HAS_SCAN && S.scan.on) html += '<div id="inboxCard"></div>';
  if (needsSubject() && !S.subject || !S.name) html += `<div class="tip">✍️ أكمل ${[!S.name && 'اسمك', needsSubject() && !S.subject && 'المادة التي تدرّسها'].filter(Boolean).join(' و')} ليظهر في الوصف. <a href="#/settings">من الإعدادات</a></div>`;
  if (MOBILE_WEB) html += '<a class="rep" href="#/inbox" style="text-decoration:none;color:inherit"><span class="ic">📥</span><span><b>اجمع صور الأسبوع</b><span>اختر صورك دفعة واحدة، وأقسمها لك حسب اليوم والوقت لتوثّق كل نشاط بضغطة.</span></span></a>';
  if (MOBILE_WEB && !STANDALONE && !S.pwaHide) html += `<div class="tip" id="pwa">📲 <b>ثبّت يومياتي على شاشتك الرئيسية</b> حتى يفتح كتطبيق ويعمل دون إنترنت وتبقى بياناتك محفوظة: ${IOS ? 'اضغط زر المشاركة <b>⎋</b> في Safari ثم <b>إضافة إلى الشاشة الرئيسية</b>.' : 'من قائمة المتصفح <b>⋮</b> اختر <b>تثبيت التطبيق</b> أو <b>إضافة إلى الشاشة الرئيسية</b>.'} <a href="javascript:void(0)" id="pwaX">إخفاء</a></div>`;
  if (HAS_FOLDER && !OD.at) html += `<button class="rep" id="odset"><span class="ic">☁️</span><span><b>اربط التطبيق بمجلد OneDrive</b><span>مجلد لكل نشاط بصوره وتوثيقه ونشراته، وأسماء المعلمين والطلبة من ملف Excel.</span></span></button>`;
  if (HAS_FOLDER && !odRoot && OD.at) html += `<button class="rep" id="odgo"><span class="ic">☁️</span><span><b>مزامنة مجلد OneDrive</b><span>اضغط واسمح بالوصول للمجلد، فأقرأ الخطط وملفات الهاتف وأحدّث مجلد التوثيق.</span></span></button>`;
  if (!all.length) html += `<div class="tip">👋 ابدأ بأول نشاط اليوم: اضغط الزر الأخضر، التقط صورة، واكتب ماذا فعلت في سطر واحد. سيتولى التطبيق كتابة الوصف وإخراج ملف Word بشعار المدرسة.</div>`;
  else if (last.date < iso(new Date(Date.now() - 7 * 864e5))) html += `<div class="alert">⏰ آخر توثيق كان ${fmtShort(last.date)}. هل نفّذت شيئاً هذا الأسبوع؟ دقيقة واحدة تكفي.</div>`;
  // أنشطة الخطة لهذا الشهر
  const m = new Date().getMonth() + 1, linked = new Set(E.map(e => e.plan)), todo = ACTS.filter(a => a.year === yearKey() && a.m.includes(m) && !linked.has(a.id));
  if (todo.length) html += `<h2>📅 من خطتك لشهر ${MONTHS[m - 1]}</h2><div class="card">${todo.slice(0, 4).map(a => `<div class="todo"><p>${esc(a.act)}<br><span class="mut">${esc(a.pname)}</span></p><button class="btn soft" data-plan="${a.id}">وثّقه</button></div>`).join('')}
    ${todo.length > 4 ? `<p class="hint">و${todo.length - 4} أنشطة أخرى لهذا الشهر.</p>` : ''}</div>`;
  // تغطية المجالات في الفصل
  if (semL.length) { const max = Math.max(...AREAS.map(a => semL.filter(e => e.area === a.id).length));
    html += `<h2>🎯 توزيع أنشطتك هذا الفصل</h2><div class="card">${AREAS.filter(a => a.id !== 'other').map(a => { const n = semL.filter(e => e.area === a.id).length;
      return `<div class="areabar ${n ? '' : 'zero'}"><span>${a.icon} ${a.name}</span><span class="bar"><i style="width:${max ? n / max * 100 : 0}%"></i></span><b>${n}</b></div>`; }).join('')}
      <p class="hint">المجال باللون البرتقالي لم توثّق فيه شيئاً هذا الفصل، وقد يُسأل عنه في زيارة التقييم.</p></div>`; }
  if (all.length) { html += `<h2>🕘 آخر ما وثّقته</h2>`; for (const e of all.slice(0, 5)) html += await itemHTML(e); if (all.length > 5) html += `<a class="btn w" href="#/list">عرض السجل كاملاً (${all.length})</a>`; }
  V().innerHTML = html;
  if ($('#pwaX')) $('#pwaX').onclick = () => { S.pwaHide = true; saveS(); $('#pwa').remove(); };
  if ($('#odset')) $('#odset').onclick = () => { location.hash = '#/settings'; setTimeout(() => { const b = $('#odpick'); if (b) b.scrollIntoView({ block: 'center' }); }, 150); };
  if ($('#odgo')) $('#odgo').onclick = ev => busy(ev.currentTarget, odNow);
  if ($('#inboxCard')) setTimeout(async () => { const box = $('#inboxCard'); if (!box) return; const r = await scanPhotos(scanRange(S.scan.range === 'today' ? 'today' : 'd7')); if (!document.body.contains(box)) return;
    if (r.perm === 'none') box.innerHTML = `<div class="card"><h3>📷 دعني أفحص صور الدوام</h3><p class="mut" style="margin:0 0 8px">أجمع لك يومياً الصور التي التقطتها في المدرسة وقت الدوام، فلا يضيع نشاط بلا توثيق.</p><button class="btn pri w" id="perm">السماح بالوصول إلى الصور</button></div>`;
    else { const n = r.groups.reduce((s, g) => s + g.items.length, 0); if (n) box.innerHTML = `<a class="big" href="#/inbox" style="background:#b45309;text-decoration:none"><span class="ic">📥</span><span><b>${n} صورة من أيام الدوام بانتظارك</b><span>${r.groups.length === 1 ? 'في مجموعة واحدة' : r.groups.length === 2 ? 'في مجموعتين' : `في ${r.groups.length} مجموعات`}. صنّفها ووثّقها</span></span></a>`; }
    const pb = $('#perm'); if (pb) pb.onclick = () => NATIVE.requestMedia(); }, 50);
  V().querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { const a = ACT[b.dataset.plan]; draftNew({ title: a.act.replace(/\.$/, ''), plan: a.id, area: a.parea || '', domain: a.pdomain || '' }); location.hash = '#/new'; });
}

let listFilter = { q: '', area: '' };
async function list() {
  setHead('السجل');
  V().innerHTML = `<input type="text" class="search" id="q" placeholder="🔎 ابحث في أنشطتك" value="${esc(listFilter.q)}">
    <div class="chips" style="margin-bottom:8px"><button class="chip ${listFilter.area ? '' : 'on'}" data-a="">الكل</button>${AREAS.map(a => `<button class="chip ${listFilter.area === a.id ? 'on' : ''}" data-a="${a.id}">${a.icon} ${a.name}</button>`).join('')}</div><div id="items"></div>`;
  const draw = async () => {
    const q = listFilter.q.trim(), L = sorted().filter(e => (!listFilter.area || e.area === listFilter.area) && (!q || (e.title + ' ' + e.desc + ' ' + e.notes).includes(q)));
    if (!L.length) { $('#items').innerHTML = `<div class="empty"><div class="e">🗂️</div>${E.length ? 'لا توجد نتائج.' : 'لم توثّق أي نشاط بعد.'}</div>`; return; }
    let html = '', cur = '';
    for (const e of L) { if (ym(e.date) !== cur) { cur = ym(e.date); html += `<div class="mhead">${ymLabel(cur)}</div>`; } html += await itemHTML(e); }
    $('#items').innerHTML = html;
  };
  $('#q').oninput = e => { listFilter.q = e.target.value; draw(); };
  V().querySelectorAll('[data-a]').forEach(b => b.onclick = () => { listFilter.area = b.dataset.a; list(); });
  await draw();
}

// النموذج: مسودة محفوظة تلقائياً حتى لا يضيع شيء إذا أُغلق التطبيق أثناء التصوير
let F = null;
const blank = () => ({ id: '', date: today(), title: '', area: '', areaManual: false, aud: [], count: '', place: '', plan: '', planManual: false, domain: '', domainManual: false, goal: '', desc: '', descAuto: true, notes: '', photos: [], media: [], ben: [] });
function draftNew(init) { F = Object.assign(blank(), init || {}); if (init?.area) F.areaManual = true; if (init?.plan) F.planManual = true; if (init?.domain) F.domainManual = true; saveDraft(); }
const saveDraft = () => { if (F && !F.id) localStorage.setItem('yw-draft', JSON.stringify(F)); };
async function form(id) {
  if (id) { const e = E.find(x => x.id === id); if (!e) { location.hash = '#/'; return; } if (!F || F.id !== id) F = Object.assign(blank(), JSON.parse(JSON.stringify(e)), { areaManual: true, planManual: true, domainManual: true, descAuto: false }); }
  else if (!F || F.id) F = Object.assign(blank(), JSON.parse(localStorage.getItem('yw-draft') || 'null') || {});
  setHead(id ? 'تعديل النشاط' : 'توثيق نشاط جديد', true);
  const m = parse(F.date || today()).getMonth() + 1;
  const pl = planOf(F.date);
  const actOpts = !pl ? '' : pl.projects.map(p => `<optgroup label="${esc(p.name)}">${p.acts.map(a => `<option value="${a.id}" ${F.plan === a.id ? 'selected' : ''}>${a.m.includes(m) ? '⭐ ' : ''}${esc(a.act)}</option>`).join('')}</optgroup>`).join('');
  V().innerHTML = `
  <div class="step"><i>1</i> الصور</div>
  <div class="row"><button class="btn pri" id="camBtn">📷 التقاط صورة</button><button class="btn soft" id="galBtn">🖼️ من المعرض</button></div>
  <input type="file" accept="image/*" capture="environment" id="cam" hidden><input type="file" accept="image/*" multiple id="gal" hidden>
  ${!id ? `<a class="btn w" href="#/inbox" style="margin-top:8px">📥 ${HAS_SCAN ? 'اختر من صور الدوام المجمّعة' : 'اجمع صور فترة وقسّمها إلى أنشطة'}</a>` : ''}
  <div class="thumbs" id="thumbs"></div>
  <div id="aiTip"></div><div id="aiSum"></div>
  <div class="row ${F.photos.length ? '' : 'hidden'}" id="aiRow" style="margin-top:8px"><button class="btn soft" id="aiSort">✨ فرز ذكي</button><button class="btn soft" id="aiFaces">🙂 طمس الوجوه</button></div>
  <p class="hint">يكفي من 2 إلى 6 صور واضحة. اضغط أي صورة لطمس الوجوه فيها. التحليل يتم على جهازك فقط.</p>

  <div class="step"><i>2</i> ماذا فعلت؟</div>
  <input type="text" id="title" placeholder="مثال: ورشة Canva لمعلمي الرياضيات" value="${esc(F.title)}">
  <p class="hint">سطر واحد يكفي. اكتب كما تتحدث، والتطبيق يكتب الوصف الرسمي.</p>
  <label class="f">التاريخ</label><input type="date" id="date" value="${F.date}">

  <div class="step"><i>3</i> المجال</div>
  <div class="chips" id="areas"></div>
  <p class="hint" id="goalHint"></p>

  <div class="step"><i>👥</i> المستفيدون <span class="mut" style="font-weight:400">(اختياري)</span></div>
  <button class="btn w" id="benBtn" style="justify-content:flex-start">👥 <span id="benTxt"></span></button>
  <p class="hint">اختر المعلمين أو الطلبة أو صفاً كاملاً أو فريقاً، فيظهرون في كشف المستفيدين وكشوف المتابعة، وتراسلهم عبر Teams.</p>

  <details class="more" ${F.aud.length || F.count || F.place || F.plan || F.notes ? 'open' : ''}><summary>➕ تفاصيل إضافية (اختياري، لكنها تقوّي التوثيق)</summary>
    <label class="f">الفئة المستهدفة</label><div class="chips" id="aud">${AUD.map(x => `<button class="chip ${F.aud.includes(x) ? 'on' : ''}" data-v="${x}">${x}</button>`).join('')}</div>
    <div class="row" style="margin-top:4px"><div style="flex:1"><label class="f">عدد المشاركين</label><input type="number" inputmode="numeric" id="count" value="${esc(F.count)}" min="0"></div>
    <div style="flex:1.4"><label class="f">المكان</label><input type="text" id="place" value="${esc(F.place)}" placeholder="مثال: مختبر الحاسوب"></div></div>
    <div class="${DOMAINS.length ? '' : 'hidden'}"><label class="f">${esc(DL())}</label>
    <select id="domain"><option value="">— تلقائي —</option>${DOMAINS.map(d => `<option value="${d.id}" ${F.domain === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></div>
    ${pl ? `<label class="f">يرتبط بنشاط من الخطة التشغيلية <bdi>${pl.year}</bdi></label>
    <select id="plan"><option value="">— غير مرتبط —</option>${actOpts}</select>
    <p class="hint">⭐ = نشاط مجدول في هذا الشهر. الربط يجعل النشاط يظهر في مادة التقرير الختامي تحت مشروعه.</p>` : `<p class="hint">لا توجد خطة تشغيلية لعام <bdi>${yearKey(F.date)}</bdi>. يمكنك استيرادها من ⚙️ الإعدادات (اختياري).</p><select id="plan" class="hidden"><option value=""></option></select>`}
    <label class="f">هدف تقييم الأداء</label>
    <select id="goal"><option value="">تلقائي حسب المجال</option>${Object.entries(GOALS).map(([k, g]) => `<option value="${k}" ${F.goal === k ? 'selected' : ''}>${g.name}</option>`).join('')}</select>
    <label class="f">ملاحظات أو توصيات</label><textarea id="notes" style="min-height:80px" placeholder="مثال: طلب المعلمون ورشة متقدمة">${esc(F.notes)}</textarea>
  </details>

  <div class="step"><i>4</i> الوصف الرسمي</div>
  <textarea id="desc" placeholder="سيُكتب تلقائياً بعد كتابة العنوان">${esc(F.desc)}</textarea>
  <div class="row"><button class="btn soft" id="regen">🔁 أعد كتابة الوصف</button><button class="btn soft" id="cpBtn">✨ حسّن بـ Copilot</button></div>
  <p class="hint">يمكنك تعديل النص بحرية. هذا الوصف يظهر في ملف التوثيق وملف الإنجازات.</p>
  <div class="save"><button class="btn pri" id="save">💾 حفظ النشاط</button>${id ? '' : '<button class="btn" id="discard" style="flex:0 0 auto">🗑️</button>'}</div>`;

  const drawAreas = () => {
    const sug = suggestArea(F.title);
    $('#areas').innerHTML = AREAS.map(a => `<button class="chip ${F.area === a.id ? 'on' : ''}" data-v="${a.id}">${a.icon} ${a.name}${sug === a.id && !F.areaManual ? '<span class="tag">مقترح</span>' : ''}</button>`).join('');
    $('#goalHint').innerHTML = (F.area ? `يُحسب ضمن: ${(GOALS[F.goal] || GOALS[AREA[F.area]?.goal] || CFG.goals[0]).name}` : 'اختر التصنيف، أو اكتب العنوان وسأقترحه لك.')
      + (F.plan ? `<br>🔗 مرتبط بالخطة: ${esc(ACT[F.plan].pname)} <a href="javascript:void(0)" id="chgPlan">(تغيير)</a>` : '');
    const cp = $('#chgPlan'); if (cp) cp.onclick = () => { $('.more').open = true; $('#plan').focus(); };
  };
  const drawThumbs = async () => {
    let h = ''; for (const pid of F.photos) h += `<div data-pid="${pid}"><img src="${await photo(pid)}" alt=""><button data-del="${pid}" aria-label="حذف">✕</button><span class="bdg"></span></div>`;
    $('#thumbs').innerHTML = h; $('#aiRow').classList.toggle('hidden', !F.photos.length);
    $('#thumbs').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { F.photos = F.photos.filter(x => x !== b.dataset.del); saveDraft(); drawThumbs(); });
    $('#thumbs').querySelectorAll('img').forEach(im => im.onclick = () => faceEditor(im.parentNode.dataset.pid, drawThumbs));
    aiBadges(F, $('#thumbs'), $('#aiTip'), drawThumbs);
  };
  const autoDesc = () => { if (F.descAuto && F.title.trim()) { F.desc = describe(F); $('#desc').value = F.desc; } };
  const onTitle = () => {
    if (!F.areaManual) F.area = suggestArea(F.title) || F.area;
    if (!F.planManual) { F.plan = suggestAct(F.title, F.date) || ''; $('#plan').value = F.plan; }
    if (!F.domainManual) { F.domain = ACT[F.plan]?.pdomain || suggestDomain(F.title) || ''; $('#domain').value = F.domain; }
    drawAreas(); autoDesc(); saveDraft();
  };
  $('#title').oninput = e => { F.title = e.target.value; onTitle(); };
  $('#date').onchange = e => { F.date = e.target.value || today(); autoDesc(); saveDraft(); };
  $('#areas').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; F.area = b.dataset.v; F.areaManual = true; drawAreas(); autoDesc(); saveDraft(); };
  $('#aud').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const v = b.dataset.v; F.aud = F.aud.includes(v) ? F.aud.filter(x => x !== v) : [...F.aud, v]; b.classList.toggle('on'); autoDesc(); saveDraft(); };
  $('#count').oninput = e => { F.count = e.target.value; autoDesc(); saveDraft(); };
  $('#place').oninput = e => { F.place = e.target.value; autoDesc(); saveDraft(); };
  $('#plan').onchange = e => { F.plan = e.target.value; F.planManual = true; const a = ACT[F.plan];
    if (a && !F.areaManual && a.parea && AREA[a.parea]) F.area = a.parea; if (a && !F.domainManual && a.pdomain) { F.domain = a.pdomain; $('#domain').value = F.domain; } drawAreas(); autoDesc(); saveDraft(); };
  $('#domain').onchange = e => { F.domain = e.target.value; F.domainManual = true; autoDesc(); saveDraft(); };
  $('#goal').onchange = e => { F.goal = e.target.value; drawAreas(); saveDraft(); };
  $('#notes').oninput = e => { F.notes = e.target.value; saveDraft(); };
  $('#desc').oninput = e => { F.desc = e.target.value; F.descAuto = !F.desc.trim(); saveDraft(); };
  $('#aiSort').onclick = ev => busy(ev.currentTarget, () => aiSort(F, $('#aiSum'), () => { $('#count').value = F.count; autoDesc(); drawThumbs(); }));
  $('#aiFaces').onclick = ev => busy(ev.currentTarget, async () => { await blurAll(F.photos); drawThumbs(); });
  $('#cpBtn').onclick = () => copilot(Object.assign({}, F, { desc: F.desc || (F.title.trim() ? describe(F) : '') }), t => { F.desc = t; F.descAuto = false; $('#desc').value = t; saveDraft(); });
  $('#regen').onclick = () => { if (!F.title.trim()) { toast('اكتب العنوان أولاً'); $('#title').focus(); return; } F.descAuto = true; autoDesc(); saveDraft(); };
  const addFiles = async files => {
    if (!files.length) return; toast(`جارٍ إضافة ${files.length > 1 ? files.length + ' صور' : 'الصورة'}…`, 1500);
    for (const f of files) { try { const u = await shrink(f), pid = uid('ph'); await putPhoto(pid, u); photoCache.set(pid, u); F.photos.push(pid); } catch (err) { toast('تعذرت قراءة إحدى الصور'); } }
    saveDraft(); drawThumbs();
  };
  const FF = F, addUrl = async u => { const pid = uid('ph'); await putPhoto(pid, u); photoCache.set(pid, u); FF.photos.push(pid); saveDraft(); if (F === FF) drawThumbs(); };
  const pickN = async (multi, cam) => { const failed = await nativePick(multi, cam, addUrl); if (failed > 0) toast(`تعذرت قراءة ${failed} صورة. جرّب اختيارها مرة أخرى أو التقاطها من جديد.`, 4500); else if (failed < 0) toast('تعذر فتح الكاميرا أو المعرض'); };
  $('#camBtn').onclick = () => HAS_NATIVE_PICK ? pickN(false, true) : $('#cam').click();
  $('#galBtn').onclick = () => HAS_NATIVE_PICK ? pickN(true, false) : $('#gal').click();
  $('#cam').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
  $('#gal').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
  $('#save').onclick = async () => {
    if (!F.title.trim()) { toast('اكتب عنوان النشاط أولاً (الخطوة 2)'); $('#title').focus(); return; }
    if (!F.photos.length && !(await ask('لم تضف أي صورة. الصور دليل مهم في التوثيق. هل تحفظ بدون صور؟', 'احفظ بدون صور', 'أضيف صوراً'))) return;
    if (!F.area) F.area = suggestArea(F.title) || 'other';
    if (!F.desc.trim()) F.desc = describe(F);
    const e = { id: F.id || uid('e'), date: F.date || today(), title: F.title.trim(), area: F.area, aud: F.aud, count: F.count, place: F.place.trim(), plan: F.plan, domain: F.domain || '', goal: F.goal, desc: F.desc.trim(), notes: F.notes.trim(), photos: F.photos, designs: F.designs || [], ben: F.ben || [], media: F.media || [], created: F.created || new Date().toISOString(), updated: new Date().toISOString() };
    if (e.media.length) { for (const m of e.media) SEEN[m] = 'd'; saveSeen(); learnSchool(e.media); }
    const old = E.find(x => x.id === e.id);
    if (old) for (const p of old.photos) if (!e.photos.includes(p)) await delPhoto(p);
    await putEntry(e); E = E.filter(x => x.id !== e.id).concat(e); syncNative();
    if (!F.id) localStorage.removeItem('yw-draft'); F = null;
    toast('✅ تم الحفظ'); location.replace('#/e/' + e.id + (old ? '' : '?new'));
  };
  if ($('#discard')) $('#discard').onclick = async () => { if (await ask('تجاهل هذا النشاط وحذف صوره؟', 'نعم، تجاهل', 'لا', true)) { for (const p of F.photos) await delPhoto(p); localStorage.removeItem('yw-draft'); F = null; location.hash = '#/'; } };
  const benTxt = () => { $('#benTxt').textContent = (F.ben || []).length ? benSummary(F.ben) + ' (اضغط للتعديل)' : 'اختيار المستفيدين'; };
  $('#benBtn').onclick = async () => { const r = await pickPeople(F.ben || []); if (!r) return; F.ben = r;
    for (const [t, a] of [['t', 'المعلمون'], ['s', 'الطلبة']]) if (r.some(k => k[0] === t) && !F.aud.includes(a)) F.aud.push(a);
    if (r.length) { F.count = String(r.length); $('#count').value = F.count; }
    V().querySelectorAll('#aud .chip').forEach(c => c.classList.toggle('on', F.aud.includes(c.dataset.v)));
    benTxt(); if (F.descAuto) { F.desc = describe(F); $('#desc').value = F.desc; } saveDraft(); };
  benTxt();
  drawAreas(); drawThumbs();
}

async function view(id, isNew) {
  const e = E.find(x => x.id === id); if (!e) { location.hash = '#/list'; return; }
  setHead('النشاط', true);
  const a = AREA[e.area] || AREA.other, act = ACT[e.plan];
  let g = '', dg = ''; for (const p of e.photos) g += `<img src="${await photo(p)}" alt="" data-pid="${p}">`;
  for (const p of e.designs || []) dg += `<img src="${await photo(p)}" alt="">`;
  const bn = benOf(e);
  V().innerHTML = `${isNew ? `<div class="tip">✅ حُفظ النشاط. هل تريد ملف التوثيق الآن؟ اضغط الزر الأخضر بالأسفل.</div>` : ''}
  ${g ? `<div class="gallery">${g}</div>` : ''}
  <div class="card"><h3 style="font-size:19px">${esc(e.title)}</h3><p class="mut" style="margin:0 0 8px">${fmtDate(e.date)}</p>
  <table class="kv"><tr><td>التصنيف</td><td>${a.icon} ${a.name}</td></tr>${domainOf(e) ? `<tr><td>${esc(DL())}</td><td>${esc(domainOf(e).name)}</td></tr>` : ''}
  ${e.aud.length ? `<tr><td>الفئة</td><td>${esc(e.aud.join('، '))}</td></tr>` : ''}${e.count ? `<tr><td>المشاركون</td><td>${esc(e.count)}</td></tr>` : ''}${e.place ? `<tr><td>المكان</td><td>${esc(e.place)}</td></tr>` : ''}
  ${act ? `<tr><td>من الخطة</td><td>${esc(act.pname)}</td></tr>` : ''}<tr><td>هدف الأداء</td><td>${goalOf(e).short}</td></tr></table></div>
  <div class="card"><h3>الوصف</h3><p style="margin:0">${esc(e.desc || describe(e))}</p>${e.notes ? `<h3 style="margin-top:10px">ملاحظات</h3><p style="margin:0">${esc(e.notes)}</p>` : ''}</div>
  ${bn.length ? `<div class="card"><h3>👥 المستفيدون: ${benSummary(e.ben)}</h3><p class="mut" style="margin:0 0 8px">${bn.slice(0, 8).map(x => esc(x.p.name)).join('، ')}${bn.length > 8 ? ` و${bn.length - 8} آخرون` : ''}</p>
    <div class="row"><button class="btn soft" id="bmsg">💬 مراسلتهم عبر Teams</button><button class="btn" id="bdoc">📋 كشف المستفيدين</button></div></div>` : ''}
  ${dg ? `<h2>🎨 التصاميم</h2><div class="gallery">${dg}</div>` : ''}
  <button class="btn pri w" id="doc" style="min-height:56px;font-size:18px">📄 ملف التوثيق (Word)</button>
  <a class="btn soft w" href="#/design/${e.id}" style="margin-top:8px;min-height:52px">🎨 تصميم إعلامي للنشر والطباعة</a>
  <button class="btn soft w" id="cp" style="margin-top:8px">✨ نص بـ Copilot: خبر للنشر، فقرة تقرير، رسالة</button>
  ${e.photos.length ? '<p class="hint">اضغط أي صورة لطمس وجوه الطلبة فيها قبل النشر أو التصميم.</p>' : ''}
  <div class="row" style="margin-top:8px"><a class="btn" href="#/edit/${e.id}">✏️ تعديل</a><button class="btn red" id="del">🗑️ حذف</button></div>`;
  $('#doc').onclick = ev => busy(ev.currentTarget, () => exportDoc(eventDoc(e)));
  $('#cp').onclick = () => copilot(e, async t => { e.desc = t; e.updated = new Date().toISOString(); await putEntry(e); syncNative(); view(id); });
  V().querySelectorAll('.gallery img[data-pid]').forEach(im => im.onclick = () => faceEditor(im.dataset.pid, async () => { e.updated = new Date().toISOString(); await putEntry(e); syncNative(); view(id); }));
  if ($('#bmsg')) $('#bmsg').onclick = () => teamsMsg(e.ben, e.title, `السلام عليكم ورحمة الله وبركاته،\nبخصوص: ${e.title} (${fmtDate(e.date)})\n`);
  if ($('#bdoc')) $('#bdoc').onclick = ev => busy(ev.currentTarget, () => exportDoc(benDoc(e)));
  $('#del').onclick = async () => { if (!(await ask('حذف هذا النشاط وصوره نهائياً؟', 'حذف', 'إلغاء', true))) return;
    for (const p of pics(e)) await delPhoto(p); await tx('entries', 'readwrite', s => s.delete(e.id)); TOMB[e.id] = new Date().toISOString(); saveTomb(); E = E.filter(x => x.id !== e.id); syncNative(); toast('حُذف النشاط'); location.replace('#/list'); };
}

let repPeriod = 'month';
function reports() {
  setHead('التقارير');
  const P = periods(), opts = Object.entries(P).map(([k, p]) => `<option value="${k}" ${repPeriod === k ? 'selected' : ''}>${p.name}</option>`).join('');
  V().innerHTML = `<label class="f" style="margin-top:0">الفترة</label><select id="per">${opts}<option value="custom" ${repPeriod === 'custom' ? 'selected' : ''}>شهر آخر…</option></select>
  <input type="month" id="mon" class="${repPeriod === 'custom' ? '' : 'hidden'}" style="margin-top:8px" value="${repMonth || today().slice(0, 7)}">
  <p class="mut" id="cnt"></p>
  <button class="rep" data-k="m"><span class="ic">📅</span><span><b>تقرير الإنجاز</b><span>ملخص بالأرقام + جدول الأنشطة + صور مختارة. مناسب للتقرير الشهري لمدير المدرسة.</span></span></button>
  <button class="rep" data-k="p"><span class="ic">🏆</span><span><b>ملف الإنجازات</b><span>كل نشاط بوصفه وصوره، مرتب حسب أهداف استمارة تقييم الأداء. جاهز لزيارة التقييم.</span></span></button>
  <button class="rep" data-k="f"><span class="ic">📊</span><span><b>${finalTitle()}</b><span>الأنشطة مرتبة حسب ${DOMAINS.length ? 'المجالات' : 'التصنيفات'} ومشاريع الخطة إن وُجدت، مع ما لم يوثَّق بعد.</span></span></button>
  <button class="rep" data-k="k"><span class="ic">📋</span><span><b>كشوف متابعة الإنجاز (Excel)</b><span>${(CFG.profile || 'edtech') === 'edtech' ? 'ملخص الإنجاز، مجالات التمكين، أرقام تقرير الإحصائيات (الاستعمال الآمن)، الجدول التراكمي للإنجازات الإعلامية، ' : 'ملخص الإنجاز، '}المعلمون والطلبة المستفيدون، الصفوف والفرق، وسجل الأنشطة.</span></span></button>
  <button class="rep" data-k="x"><span class="ic">📗</span><span><b>سجل الأنشطة (Excel)</b><span>جدول بكل أنشطة الفترة وتصنيفاتها، للتحليل أو للنسخ إلى تقارير الوزارة.</span></span></button>
  <button class="rep" id="stu"><span class="ic">🎨</span><span><b>استوديو التصميم</b><span>${NATIVE ? 'لتصميم نشاط موثق افتحه واضغط «🎨 تصميم إعلامي». بطاقات الطلاب ونشرة الأسماء في نسخة الكمبيوتر.' : 'بطاقات الطلاب، نشرة أسماء الطلاب، وتصاميم الفعاليات بكل أدواتها. ولتصميم نشاط موثق افتحه واضغط «🎨 تصميم إعلامي».'}</span></span></button>
  <div class="tip">💡 تُعرض ملفات Word أولاً للمعاينة، ثم تحفظها أو ترسلها. ${NATIVE ? 'المحفوظ تجده في <b>التنزيلات ← يومياتي</b>.' : ''}</div>`;
  const cur = () => { if (repPeriod !== 'custom') return P[repPeriod]; const [y, m] = ($('#mon').value || today().slice(0, 7)).split('-').map(Number);
    return { name: `شهر ${MONTHS[m - 1]} ${y}`, from: `${y}-${pad(m)}-01`, to: iso(new Date(y, m, 0)) }; };
  const L = () => E.filter(e => inP(e, cur())).sort(byDate);
  const upd = () => { const n = L().length; $('#cnt').textContent = n ? `في هذه الفترة ${n} نشاطاً موثقاً.` : 'لا توجد أنشطة موثقة في هذه الفترة.'; };
  $('#per').onchange = e => { repPeriod = e.target.value; $('#mon').classList.toggle('hidden', repPeriod !== 'custom'); upd(); };
  $('#mon').onchange = e => { repMonth = e.target.value; upd(); };
  $('#stu').onclick = ev => NATIVE ? studioPhone() : busy(ev.currentTarget, openStudio);
  V().querySelectorAll('[data-k]').forEach(b => b.onclick = ev => { const list = L(); if (!list.length) { toast('لا توجد أنشطة في هذه الفترة. اختر فترة أخرى.'); return; }
    const k = b.dataset.k, p = cur(); busy(ev.currentTarget, () => k === 'x' ? exportLog(p, list) : k === 'k' ? followup(p, list) : exportDoc(k === 'm' ? monthlyDoc(p, list) : k === 'p' ? portfolioDoc(p, list) : finalDoc(p, list))); });
  upd();
}
let repMonth = '';
async function exportLog(p, list) {
  const rows = [['م', 'التاريخ', 'اليوم', 'النشاط', 'التصنيف', DL(), 'هدف تقييم الأداء', 'نشاط الخطة', 'الفئة المستهدفة', 'عدد المشاركين', 'المكان', 'عدد الشواهد', 'الوصف', 'ملاحظات']]
    .concat(list.map((e, i) => [i + 1, e.date, DAYS[parse(e.date).getDay()], e.title, areaOf(e).name, domainOf(e)?.name || '', goalOf(e).short, ACT[e.plan]?.act || '', e.aud.join('، '), e.count ? Number(e.count) : '', e.place, e.photos.length, e.desc || describe(e), e.notes]));
  const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = [5, 11, 9, 40, 22, 30, 18, 40, 22, 10, 18, 8, 70, 30].map(w => ({ wch: w })); ws['!views'] = [{ RTL: true }];
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] }; XLSX.utils.book_append_sheet(wb, ws, 'الأنشطة');
  await deliver(safeName(`سجل الأنشطة - ${p.name}`) + '.xlsx', new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

// كشوف متابعة الإنجاز (Excel): عامة لكل الوظائف، ومعها أوراق التمكين الرقمي لاختصاصي تكنولوجيا التعليم فقط
async function followup(p, list) {
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
  const add = (name, title, rows, widths) => { const ws = XLSX.utils.aoa_to_sheet([[title], [`${CFG.school.ar2} · ${S.name}${jobTitle() ? ' (' + jobTitle() + ')' : ''}`], [`الفترة: ${p.name} من ${p.from} إلى ${p.to}`], []].concat(rows));
    ws['!cols'] = widths.map(w => ({ wch: w })); ws['!views'] = [{ RTL: true }]; XLSX.utils.book_append_sheet(wb, ws, name); };
  const has = (e, a) => e.aud.includes(a), cnt = (L, a) => L.filter(e => has(e, a)).length;
  const uniq = (L, t) => new Set(L.flatMap(e => (e.ben || []).filter(k => k[0] === t))).size;
  const sumN = (L, a) => L.filter(e => has(e, a)).reduce((s, e) => s + (Number(e.count) || 0), 0);
  const titles = L => [...L].sort(byDate).map(e => `${fmtShort(e.date)}: ${e.title}`).join(' | ');
  const sumRow = (label, L) => [label, L.length, cnt(L, 'المعلمون'), cnt(L, 'الطلبة'), cnt(L, 'أولياء الأمور'), uniq(L, 't'), uniq(L, 's'), photoTotal(L)];
  const SUMH = ['', 'الأنشطة', 'للمعلمين', 'للطلبة', 'لأولياء الأمور', 'معلمون مستفيدون', 'طلبة مستفيدون', 'الشواهد المصورة'];
  add('ملخص الإنجاز', 'كشف متابعة الإنجاز حسب التصنيف', [['التصنيف', ...SUMH.slice(1)]].concat(AREAS.map(a => sumRow(a.name, list.filter(e => areaOf(e) === a))).filter(r => r[1]), [sumRow('المجموع', list)]), [28, 10, 10, 10, 12, 15, 15, 14]);
  if ((CFG.profile || 'edtech') === 'edtech') {
    const isEv = e => e.area === 'events', isTr = e => e.area === 'training' || /ورش|تدريب|دورة/.test(e.title);
    add('مجالات التمكين', 'متابعة تطبيق مجالات برنامج التمكين الرقمي', [[DL(), 'الأنشطة', 'فعاليات إعلامية', 'ورش وتدريب', 'معلمون مستفيدون', 'طلبة مستفيدون', 'أولياء أمور (عدد المشاركين)', 'الشواهد']]
      .concat(DOMAINS.map(d => { const L = list.filter(e => domainOf(e) === d); return [d.name, L.length, L.filter(isEv).length, L.filter(isTr).length, uniq(L, 't'), uniq(L, 's'), sumN(L, 'أولياء الأمور'), photoTotal(L)]; })), [40, 10, 14, 12, 15, 15, 22, 10]);
    const safe = list.filter(e => domainOf(e)?.id === 'd5' || e.area === 'safe'), team = safe.filter(e => e.area === 'students');
    const val = (L, t, a) => { const u = uniq(L, t); return u ? [u, 'عدد الأشخاص المحددين كمستفيدين (بلا تكرار)'] : [sumN(L, a), 'تقديري: مجموع «عدد المشاركين» في الأنشطة الموجهة لهذه الفئة']; };
    add('مؤشرات تقرير الإحصائيات', 'الاستعمال الآمن للتكنولوجيا: أرقام بند «سادساً» في تقرير الإحصائيات', [['البند', 'القيمة', 'طريقة الحساب من التوثيق']].concat([
      ['عدد أعضاء الهيئة الإدارية والتعليمية الذين تم تدريبهم على الاستعمال الآمن', ...val(safe, 't', 'المعلمون')],
      ['عدد الطلبة الذين تم تدريبهم على الاستعمال الآمن', ...val(safe, 's', 'الطلبة')],
      ['عدد الطلبة الذين تم تدريبهم من قبل الفريق الطلابي', ...val(team, 's', 'الطلبة')],
      ['عدد أولياء الأمور الذين تم تدريبهم على الاستعمال الآمن', sumN(safe, 'أولياء الأمور'), 'مجموع «عدد المشاركين» في الأنشطة الموجهة لأولياء الأمور'],
      ['عدد الفعاليات الإعلامية في مجال الاستعمال الآمن', safe.filter(isEv).length, 'أنشطة تصنيف «فعاليات ومسابقات» في هذا المجال'],
      ['عدد الورش التدريبية في الاستعمال الآمن (بالتكرار)', safe.filter(isTr).length, 'أنشطة التدريب أو التي في عنوانها ورشة/تدريب/دورة'],
    ]), [62, 10, 60]);
    const ev = list.filter(isEv).sort(byDate);
    add('الإنجازات الإعلامية', 'جدول تراكمي يلخص الإنجازات الإعلامية في تطبيق مجالات برنامج التمكين الرقمي', [['م', 'التاريخ', 'الفعالية', DL(), 'الفئة المستهدفة', 'عدد المستفيدين', 'المكان', 'الشواهد', 'التصاميم الإعلامية']]
      .concat(ev.map((e, i) => [i + 1, e.date, e.title, domainOf(e)?.name || '', e.aud.join('، '), (e.ben || []).length || Number(e.count) || '', e.place, e.photos.length, (e.designs || []).length])), [5, 11, 40, 30, 22, 12, 18, 9, 12]);
  }
  const byP = t => { const m = new Map(); for (const e of list) for (const k of e.ben || []) if (k[0] === t) { if (!m.has(k)) m.set(k, []); m.get(k).push(e); } return m; };
  const tm = byP('t'), sm = byP('s');
  if (T_().length) add('المعلمون المستفيدون', 'كشف متابعة المعلمين المستفيدين', [['م', 'الرقم الشخصي', 'الاسم', 'التخصص', 'البريد الإلكتروني', 'عدد الأنشطة', 'الأنشطة']]
    .concat(T_().map(t => ({ t, L: tm.get('t:' + t.id) || [] })).sort((a, b) => b.L.length - a.L.length).map(({ t, L }, i) => [i + 1, t.id, t.name, t.subject || '', t.email || '', L.length, titles(L)])), [5, 14, 34, 16, 28, 11, 90]);
  if (S_().length) {
    const st = [...S_()].sort((a, b) => (a.cls || '').localeCompare(b.cls || '', 'ar', { numeric: true }) || a.name.localeCompare(b.name, 'ar'));
    add('مشاركات الطلبة', 'كشف متابعة مشاركات الطلبة', [['م', 'الرقم الشخصي', 'الاسم', 'الصف', 'الفرق', 'البريد الإلكتروني', 'عدد المشاركات', 'الأنشطة']]
      .concat(st.map((x, i) => { const L = sm.get('s:' + x.id) || []; return [i + 1, x.id, x.name, x.cls || '', (x.teams || []).map(teamName).join('، '), x.email || '', L.length, titles(L)]; })), [5, 14, 30, 8, 22, 28, 12, 90]);
    add('ملخص الصفوف', 'متابعة مشاركة الصفوف', [['الصف', 'عدد الطلبة', 'الطلبة المشاركون', 'نسبة المشاركة', 'عدد الأنشطة']].concat(classes().map(c => {
      const ks = new Set(S_().filter(x => x.cls === c).map(x => 's:' + x.id)), part = [...ks].filter(k => sm.has(k)).length, acts = list.filter(e => (e.ben || []).some(k => ks.has(k))).length;
      return [c, ks.size, part, ks.size ? Math.round(part / ks.size * 100) + '%' : '', acts]; })), [10, 12, 16, 14, 12]);
    if (TEAMS().length) add('الفرق الطلابية', 'متابعة الفرق الطلابية', [['الفريق', 'عدد الأعضاء', 'عدد الأنشطة', 'الأنشطة']].concat(TEAMS().map(t => {
      const ks = new Set(S_().filter(x => (x.teams || []).includes(t.id)).map(x => 's:' + x.id)), L = list.filter(e => (e.ben || []).some(k => ks.has(k)));
      return [t.name, ks.size, L.length, titles(L)]; })), [28, 12, 12, 90]);
  }
  add('سجل الأنشطة', 'سجل الأنشطة', [['م', 'التاريخ', 'النشاط', 'التصنيف', DOMAINS.length ? DL() : 'هدف تقييم الأداء', 'الفئة المستهدفة', 'عدد المشاركين', 'المستفيدون المحددون', 'المكان', 'الشواهد']]
    .concat(list.map((e, i) => [i + 1, e.date, e.title, areaOf(e).name, DOMAINS.length ? domainOf(e)?.name || '' : goalOf(e).short, e.aud.join('، '), Number(e.count) || '', (e.ben || []).length || '', e.place, e.photos.length])), [5, 11, 40, 22, 30, 22, 12, 14, 18, 9]);
  await deliver(safeName(`كشوف متابعة الإنجاز - ${p.name}`) + '.xlsx', new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })]), XLSX_MIME);
}

let inboxRun = 0;
async function inbox() {
  const run = ++inboxRun, live = () => run === inboxRun && location.hash === '#/inbox';
  setHead('صور الدوام', true);
  const cur = scanCustom ? 'custom' : RANGES[S.scan.range] ? S.scan.range : 'd7', R = scanRange(), c0 = scanCustom || { from: iso(new Date(R.from)), to: today() };
  V().innerHTML = `<div class="card"><h3>🗓️ ${HAS_SCAN ? 'افحص صور' : 'صور'} أي فترة؟</h3>
    <div class="chips">${Object.entries(RANGES).map(([k, n]) => `<button class="chip ${cur === k ? 'on' : ''}" data-r="${k}">${n}</button>`).join('')}<button class="chip ${cur === 'custom' ? 'on' : ''}" data-r="custom">📅 فترة محددة</button></div>
    <div class="row ${cur === 'custom' ? '' : 'hidden'}"><div style="flex:1"><label class="f">من</label><input type="date" id="rf" value="${c0.from}" max="${today()}"></div><div style="flex:1"><label class="f">إلى</label><input type="date" id="rt2" value="${c0.to}" max="${today()}"></div></div>
    <details class="more" ${S.scanOpen ? 'open' : ''} id="rh"><summary>⏰ ${S.scan.any ? 'كل الأيام والأوقات' : `الأحد إلى الخميس، من <bdi>${S.scan.start}</bdi> إلى <bdi>${S.scan.end}</bdi>`}</summary>
      <div class="sw" style="margin-top:8px"><span>كل الأيام والأوقات (فعاليات مسائية أو في الإجازة)</span><input type="checkbox" id="rany" ${S.scan.any ? 'checked' : ''}></div>
      <div class="row ${S.scan.any ? 'hidden' : ''}"><div style="flex:1"><label class="f">من الساعة</label><input type="time" id="rs1" value="${S.scan.start}"></div><div style="flex:1"><label class="f">إلى الساعة</label><input type="time" id="re1" value="${S.scan.end}"></div></div></details></div>
    ${HAS_SCAN ? '' : `<button class="btn pri w" id="wpick">🖼️ ${PICKED.length ? 'أضف صوراً أخرى' : 'اختر صور هذه الفترة من الاستوديو'}</button><input type="file" accept="image/*" multiple id="wfile" hidden>
    <p class="hint">${IOS ? 'اسحب إصبعك على الصور لتحديد عدد كبير بسرعة، ثم اضغط <b>إضافة</b>. ' : ''}لا داعي لفرزها: أرتبها حسب وقت تصويرها، وأفصل ما كان خارج الفترة أو الدوام. تبقى الصور على جهازك.</p>`}
    <div id="gs"><div class="empty"><span class="spin" style="border-color:var(--pri);border-top-color:transparent"></span><br><span id="stp">أفحص صورك…</span></div></div>`;
  V().querySelectorAll('[data-r]').forEach(b => b.onclick = () => { if (b.dataset.r === 'custom') scanCustom = c0; else { scanCustom = null; S.scan.range = b.dataset.r; saveS(); } inbox(); });
  const dates = () => { const x = $('#rf').value, y = $('#rt2').value; if (!x || !y) return; scanCustom = x <= y ? { from: x, to: y } : { from: y, to: x }; inbox(); };
  $('#rf').onchange = dates; $('#rt2').onchange = dates;
  const hours = () => { S.scan.any = $('#rany').checked; S.scan.start = $('#rs1').value || '06:30'; S.scan.end = $('#re1').value || '14:30'; saveS(); syncScanPrefs(); inbox(); };
  for (const q of ['#rany', '#rs1', '#re1']) $(q).onchange = hours;
  $('#rh').ontoggle = () => { S.scanOpen = $('#rh') ? $('#rh').open : false; };
  if (!HAS_SCAN) { $('#wpick').onclick = () => $('#wfile').click();
    $('#wfile').onchange = async e => { const fs = [...e.target.files]; if (!fs.length) return; $('#gs').innerHTML = `<div class="empty"><span class="spin" style="border-color:var(--pri);border-top-color:transparent"></span><br>أرتب ${fs.length} صورة…</div>`; await addPicked(fs); if (live()) inbox(); }; }
  await new Promise(r => setTimeout(r, 30));
  const r = HAS_SCAN ? await scanPhotos(R, (n, all) => { if (live()) $('#stp').textContent = `أفحص صورك… ${n} من ${all}`; return live(); }) : pickedPhotos(R);
  if (!r || !live()) return;
  const G = $('#gs'), total = L => L.reduce((s, g) => s + g.items.length, 0);
  if (!HAS_SCAN && !PICKED.length) { G.innerHTML = ''; return; }
  if (r.perm === 'none') { G.innerHTML = `<div class="empty"><div class="e">📷</div><p>أحتاج إذناً لرؤية صورك حتى أجمع صور الدوام. لا يخرج شيء من هاتفك.</p><button class="btn pri" id="perm">السماح بالوصول إلى الصور</button></div>`; $('#perm').onclick = () => NATIVE.requestMedia(); return; }
  const card = (g, key) => `<div class="card" data-g="${key}"><div class="sw"><h3 style="margin:0">${g.from ? fmtDate(g.day) : 'صور بلا تاريخ تصوير'}</h3><span class="mut">${g.items.length} صورة</span></div>
    <p class="mut" style="margin:0 0 4px">${g.from ? fmtTime(g.from) + (g.to !== g.from ? ' – ' + fmtTime(g.to) : '') : 'مثل صور واتساب ولقطات الشاشة. حدّد التاريخ بنفسك عند التوثيق.'}</p>
    <div class="thumbs">${g.items.map(x => `<div data-id="${esc(x.id)}" class="pick"><img alt=""><button class="xb" aria-label="استبعاد">✕</button></div>`).join('')}</div>
    <div class="row" style="margin-top:10px"><button class="btn pri" data-doc>📝 وثّقها</button><button class="btn" data-skip>🚫 ليست للعمل</button></div></div>`;
  let html = r.groups.length ? `<div class="tip">وجدت <b>${total(r.groups)}</b> صورة (${R.name}) مقسّمة حسب وقت التقاطها. <b>اضغط أي صورة لاستبعادها</b>، ثم وثّق المجموعة أو اضغط «ليست للعمل».</div>` : '';
  if (r.perm === 'partial') html += `<div class="alert">سمحت للتطبيق بصور محددة فقط، فلن أرى صورك الجديدة. <button class="btn" id="perm" style="margin-top:6px">السماح بكل الصور</button></div>`;
  html += r.groups.length ? '<div id="gl"></div><button class="btn w" id="gm" style="margin-bottom:10px"></button>' : '<div class="empty"><div class="e">👍</div>لا توجد صور جديدة في هذه الفترة. جرّب فترة أطول أو غيّر الوقت.</div>';
  if (r.far.length) html += `<details class="more" id="gf"><summary>${HAS_SCAN ? '📍 صور التُقطت بعيداً عن المدرسة' : '🗂️ صور خارج الفترة أو الوقت، أو بلا تاريخ'} (${total(r.far)})</summary><div></div></details>`;
  if (HAS_SCAN) html += `<p class="hint">تُستبعد تلقائياً: لقطات الشاشة${S.scan.wa ? '' : '، وصور واتساب والتطبيقات الأخرى'}${S.scan.school ? '، والصور البعيدة عن المدرسة' : ''}. غيّر ذلك من ⚙️ الإعدادات.</p>`;
  G.innerHTML = html;
  const pb = $('#perm'); if (pb) pb.onclick = () => NATIVE.requestMedia();
  // المجموعات تُعرض 10 فـ10، ومعاينات الصور تُحمّل واحدة واحدة، حتى تبقى الشاشة سريعة في الفترات الطويلة
  let chain = Promise.resolve();
  const add = (box, L, pre, at) => { box.insertAdjacentHTML('beforeend', L.map((g, i) => card(g, pre + (at + i))).join('')); L.forEach((g, i) => { const c = box.querySelector(`[data-g="${pre}${at + i}"]`); bind(c, g); chain = chain.then(() => fill(c, g)); }); };
  let shown = 0; const more = () => { const L = r.groups.slice(shown, shown + 10); add($('#gl'), L, 'n', shown); shown += L.length; const left = r.groups.length - shown; $('#gm').classList.toggle('hidden', !left); $('#gm').textContent = `عرض مجموعات أقدم (${left})`; };
  if (r.groups.length) { $('#gm').onclick = more; more(); }
  if (r.far.length) $('#gf').addEventListener('toggle', () => { const b = $('#gf > div'); if (!b.firstChild) add(b, r.far, 'f', 0); });
  async function fill(c, g) { // المعاينات، ثم استبعاد المهتزة والمكررة مبدئياً (اضغطها لإرجاعها)
    const els = [...c.querySelectorAll('.pick')], L = [];
    for (let i = 0; i < els.length; i++) { if (!document.body.contains(c)) return; const x = g.items[i], im = els[i].querySelector('img');
      try { im.src = x.file ? x.th || (x.th = await shrink(x.file, 320)) : NATIVE.thumb(x.id); } catch (e) {} await new Promise(r => setTimeout(r, 0)); }
    for (const el of els) { const u = el.querySelector('img').src; if (u.startsWith('data:')) try { L.push({ id: el.dataset.id, q: await AI.quality(u), el }); } catch (e) {} }
    const k = AI.rank(L);
    for (const x of L) { const y = k[x.id];
      if (y.blurry || y.dupOf) { x.el.classList.add('out'); x.el.insertAdjacentHTML('beforeend', `<span class="bdg bad">${y.blurry ? '〰️ مهتزة' : '⧉ مكررة'}</span>`); }
      else if (y.best) x.el.insertAdjacentHTML('beforeend', '<span class="bdg">⭐ الأوضح</span>'); }
  }
  function bind(c, g) {
    c.querySelectorAll('.pick').forEach(el => el.onclick = () => el.classList.toggle('out'));
    c.querySelector('[data-skip]').onclick = () => { for (const x of g.items) SEEN[x.id] = 'x'; saveSeen(); c.remove(); toast('استُبعدت المجموعة'); };
    c.querySelector('[data-doc]').onclick = ev => busy(ev.currentTarget, async () => {
      const keep = [...c.querySelectorAll('.pick')].filter(el => !el.classList.contains('out')).map(el => el.dataset.id);
      const drop = g.items.map(x => x.id).filter(id => !keep.includes(id));
      if (!keep.length) { toast('كل الصور مستبعدة. اضغط «ليست للعمل» بدلاً من ذلك.'); return; }
      const old = JSON.parse(localStorage.getItem('yw-draft') || 'null');
      if (old && (old.title || old.photos.length) && !(await ask('لديك مسودة توثيق لم تُحفظ. استبدالها بهذه الصور؟', 'استبدال', 'إلغاء'))) return;
      const photos = []; let failed = 0;
      for (const id of keep) { let u = ''; try { u = HAS_SCAN ? NATIVE.loadPhoto(id) : await shrink(g.items.find(x => x.id === id).file); } catch (e) {} if (!u) { failed++; continue; } const pid = uid('ph'); await putPhoto(pid, u); photoCache.set(pid, u); photos.push(pid); }
      for (const id of drop) SEEN[id] = 'x'; saveSeen();
      if (failed) toast(`تعذرت قراءة ${failed} صورة`);
      draftNew({ date: g.day, photos, media: keep }); location.hash = '#/new';
    });
  }
}

const HELP = [
  ['📸 كيف أوثّق نشاطاً؟', `<ol><li>اضغط <b>➕ توثيق</b> في الأسفل، أو الزر الأخضر في الرئيسية.</li><li><b>التقاط صورة</b> يفتح الكاميرا، و<b>من المعرض</b> يتيح اختيار عدة صور معاً.</li><li>اكتب ماذا فعلت في سطر واحد، مثل: «تدريب الطلبة على البوابة التعليمية».</li><li>التطبيق يقترح <b>المجال</b> (عليه علامة «مقترح»)، ويقترح النشاط المرتبط من الخطة، ويكتب <b>الوصف الرسمي</b>.</li><li>اضغط <b>💾 حفظ النشاط</b>.</li></ol>لا تقلق إذا خرجت من التطبيق في المنتصف: ما كتبته يُحفظ تلقائياً كمسودة.`],
  HAS_SCAN ? ['📥 فحص صور الدوام', `يجمع التطبيق الصور التي التقطتها في <b>أيام الدوام ووقته</b>، ويقسمها إلى مجموعات حسب وقت التقاطها (كل مجموعة غالباً نشاط واحد).<ul><li><b>أنت تحدد الفترة</b> أعلى الشاشة: اليوم، أو آخر 7 أيام، أو 30 يوماً، أو هذا الفصل، أو من تاريخ إلى تاريخ. ومن ⏰ تغيّر ساعات الدوام أو تختار كل الأيام والأوقات.</li><li>يستبعد تلقائياً لقطات الشاشة وصور واتساب والتطبيقات الأخرى.</li><li>بعد أول توثيق لصور عليها موقع، يحفظ موقع المدرسة ويفصل الصور الملتقطة بعيداً عنها في قسم مستقل.</li><li>اضغط أي صورة لاستبعادها، ثم <b>وثّقها</b> أو <b>ليست للعمل</b>. ما تستبعده لا يظهر مرة أخرى.</li></ul>يتم الفحص على هاتفك فقط، ولا تُرفع أي صورة إلى أي مكان.`]
    : ['📥 جمع صور فترة في الآيفون', `لا يسمح المتصفح للتطبيق بفتح الاستوديو وحده، لذلك تختار أنت الصور مرة واحدة والباقي على التطبيق:<ol><li>من الرئيسية اضغط <b>اجمع صور الأسبوع</b>، وحدّد الفترة.</li><li>اضغط <b>اختر صور هذه الفترة</b>، واسحب إصبعك على الصور لتحديدها بسرعة، ثم <b>إضافة</b>.</li><li>يقرأ التطبيق وقت تصوير كل صورة ويقسمها إلى مجموعات (كل مجموعة غالباً نشاط واحد)، ويفصل ما كان خارج الفترة أو الدوام، ويستبعد المهتزة والمكررة.</li><li>اضغط <b>وثّقها</b> على كل مجموعة.</li></ol>وثّق المجموعات قبل إغلاق التطبيق، وإلا أعدت اختيارها. ولا تُرفع أي صورة إلى أي مكان.`],
  ['🖼️ بعض الصور لا تُضاف؟', `يقرأ التطبيق كل أنواع صور الهاتف، ومنها HEIC (صور سامسونج وآيفون الحديثة) وWebP وPNG والصور الكبيرة جداً، ويحوّلها إلى JPEG مناسب لملف Word. إذا ظهرت رسالة «تعذرت قراءة صورة»، فغالباً الصورة محفوظة في السحابة وغير منزّلة على الهاتف: افتحها مرة في المعرض ثم أعد المحاولة.`],
  ['📄 كيف أُخرج ملف Word للنشاط؟', `افتح النشاط واضغط <b>📄 ملف التوثيق (Word)</b>. تظهر <b>معاينة</b> للملف كما سيُطبع، ثم اضغط <b>حفظ</b> أو <b>إرسال</b>. الملف فيه ترويسة الوزارة والمدرسة، وبيانات النشاط ووصفه وشواهده المصورة، وخانات توقيع للموظف والمسؤول المباشر ومدير المدرسة.`],
  ['🗂️ التصنيفات والمجالات والخطط', `من ⚙️ الإعدادات ← <b>التصنيفات والمجالات والأهداف والخطط</b>:<ul><li><b>التصنيف</b>: نوع عملك ويحدد هدف تقييم الأداء.</li><li><b>المجالات</b> (اختيارية): مثل مجالات برنامج التمكين الرقمي، وعليها يُبنى التقرير الختامي إن وُجدت.</li><li><b>الوظيفة</b>: غيّرها من نفس الصفحة لتحصل على تصنيفات وأهداف تناسب عملك (معلم، إدارة، إرشاد، ...).</li><li><b>الخطة التشغيلية</b> اختيارية، وتُستورد لكل عام دراسي.</li></ul>عدّل أي عنصر بالضغط عليه، أو صدّر <b>قالب Excel</b> وعدّله على الكمبيوتر ثم استورده.`],
  ['💻 العمل من الكمبيوتر', `افتح ملف <b>يومياتي-للكمبيوتر.html</b> في Chrome أو Edge على الكمبيوتر، فهو التطبيق نفسه بشاشة أكبر. لنقل البيانات: ⚙️ الإعدادات ← <b>تصدير ملف النقل</b> في جهاز، ثم <b>استيراد ملف نقل</b> في الجهاز الآخر. يُدمج الملف ويُحتفظ بالتعديل الأحدث لكل نشاط، والمحذوف يُحذف في الجهازين.`],
  ['🎨 التصاميم الإعلامية (للنشر والطباعة)', `افتح أي نشاط واضغط <b>🎨 تصميم إعلامي</b>. تُعبّأ بيانات النشاط وصوره تلقائياً، فتختار <b>القالب</b> و<b>الشكل</b> (صور للنشر في واتساب ووسائل التواصل، أو صفحة A4 للطباعة)، ثم <b>حفظ</b> أو <b>إرسال</b>. تُحفظ التصاميم مع النشاط وتظهر في ملف الإنجازات.<br>الأزرار تحت المعاينة: <b>القالب</b>، <b>النصوص</b>، <b>الألوان</b> والخطوط، <b>الصفحة</b> (لـ A4: الاتجاه وعدد الصور والشكل)، و<b>الصور</b> (إخفاء صورة أو جعلها الأولى). المعاينة تبقى ظاهرة أعلى الشاشة وتتحدث مباشرة.<br>بطاقات الطلاب ونشرة الأسماء في نسخة الكمبيوتر: 📄 التقارير ← <b>استوديو التصميم</b>.`],
  ['👥 المعلمون والطلبة والفرق ورسائل Teams', `اضغط 👥 أعلى الشاشة. الأسماء تأتي من ملف Excel بأوراق «المعلمون» و«الطلبة» و«الفرق الطلابية» (الرقم الشخصي، الاسم، الصف، البريد الإلكتروني)، أو تضيفها يدوياً. الطلبة مقسّمون حسب الصف، وتنشئ فرقاً طلابية وتختار أعضاءها.<ul><li>عند التوثيق اختر <b>المستفيدين</b>: معلمين، أو طلبة، أو صفاً كاملاً، أو فريقاً.</li><li>من صفحة النشاط: <b>كشف المستفيدين</b> (Word للتوقيع) و<b>مراسلتهم عبر Teams</b>.</li><li>💬 بجانب أي اسم لرسالة فردية، وزر المراسلة الجماعية للصف أو الفريق أو كل المعلمين. يفتح Teams والرسالة جاهزة، وتضغط أنت إرسال.</li></ul>`],
  ['☁️ الربط بـ OneDrive (أوفيس 365)', `من ⚙️ الإعدادات ← <b>مجلد OneDrive</b> ← <b>اختيار المجلد</b>. يُنشأ فيه مجلد «يومياتي» وفيه:<ul><li><b>الصور والتوثيق</b>: مجلد لكل نشاط («التاريخ - العنوان») فيه صوره وملف التوثيق Word ونشراته الإعلامية، ويُحدَّث كلما عدّلت النشاط.</li><li><b>الأسماء والخطط</b>: ملف Excel للمعلمين والطلبة والفرق، وملف التصنيفات والخطط. عدّلهما من أي مكان فيحدّث التطبيق نفسه.</li></ul><b>في الكمبيوتر:</b> اختر مجلداً داخل OneDrive، وOneDrive يرفعه تلقائياً.<br><b>في الهاتف (الأفضل):</b> <b>🔑 الدخول بحساب المدرسة</b>، فيرفع التطبيق إلى OneDrive مباشرة. يحتاج مرة واحدة تطبيقاً مسجلاً في Microsoft Entra:<ol><li>افتح <bdi>entra.microsoft.com</bdi> بحساب المدرسة ← App registrations ← <b>New registration</b>.</li><li>الاسم: يومياتي. نوع الحسابات: <b>Accounts in this organizational directory only</b>.</li><li>Redirect URI: اختر <b>Public client/native (mobile &amp; desktop)</b> واكتب: <bdi dir="ltr">bh.school.yawmiyati://auth</bdi> ثم Register.</li><li>انسخ <b>Application (client) ID</b> و<b>Directory (tenant) ID</b> من صفحة Overview، والصقهما في يومياتي.</li></ol>إذا ظهرت رسالة بأنك لا تملك صلاحية التسجيل أو أن التطبيق يحتاج موافقة المسؤول، فاطلب الخطوات نفسها من الدعم الفني.<br><b>بديل بلا تسجيل:</b> تطبيق مزامنة مثل <b>Autosync for OneDrive</b> يربط مجلداً في الهاتف بمجلد في OneDrive، ثم تختار ذلك المجلد في يومياتي.`],
  ['📁 أين تُحفظ الملفات؟', `في مجلد <b>التنزيلات (Download) ← يومياتي</b>. تجده من تطبيق «الملفات» أو «My Files» في هاتفك. وبعد إنشاء أي ملف تظهر لك أزرار <b>فتح</b> و<b>إرسال</b>.`],
  ['📤 كيف أرسل الملف بالواتساب أو البريد؟', `بعد إنشاء الملف اضغط <b>📤 إرسال</b> واختر واتساب أو Outlook أو Gmail. ولطباعته من الكمبيوتر، أرسله إلى نفسك ثم افتحه هناك.`],
  ['📊 التقارير الشهرية وملف الإنجازات', `من تبويب <b>📄 التقارير</b> اختر الفترة ثم نوع الملف:<ul><li><b>تقرير الإنجاز</b>: للتقرير الشهري لمدير المدرسة.</li><li><b>ملف الإنجازات</b>: مرتب حسب أهداف استمارة تقييم الأداء.</li><li><b>مادة التقرير الختامي</b>: مرتبة حسب المجالات أو التصنيفات ومشاريع الخطة.</li></ul>كلما ربطت نشاطك بالخطة، صار التقرير الختامي أدق.`],
  ['🎯 كيف يختار التطبيق هدف تقييم الأداء؟', `كل تصنيف مربوط بهدف من أهداف الاستمارة . تغيّر هذا الربط من صفحة التصنيفات، أو لنشاط واحد من «تفاصيل إضافية».`],
  ['⏰ التذكير اليومي', `من ⚙️ الإعدادات فعّل <b>التذكير اليومي</b> واختر الوقت. يصلك إشعار في أيام الدوام (الأحد إلى الخميس) فقط إذا لم توثّق شيئاً ذلك اليوم.`],
  ['💾 النسخ الاحتياطي ونقل البيانات لهاتف جديد', `بياناتك محفوظة على جهازك فقط. من ⚙️ الإعدادات اضغط <b>تصدير ملف النقل</b> مرة كل شهر وأرسله لنفسك. وفي الهاتف الجديد اضغط <b>استيراد ملف نقل</b>.<br><b>تنبيه:</b> إلغاء تثبيت التطبيق يحذف البيانات، فصدّر الملف قبله.`],
  ['📷 نصائح لصور توثيق جيدة', `<ul><li>صورة عامة تُظهر المكان والمشاركين، وصورة قريبة للعمل نفسه.</li><li>صوّر الشاشة أو العرض إن وُجد.</li><li>تجنب إظهار وجوه الطلبة بوضوح إذا كانت سياسة المدرسة تمنع ذلك.</li><li>إذا أغلق الهاتف التطبيق أثناء التصوير، تجد الصورة في المعرض داخل ألبوم «يومياتي»، فأضفها من <b>من المعرض</b>.</li></ul>`],
  ['🔄 تحديث التطبيق', `عند وصول نسخة جديدة ثبّتها فوق القديمة مباشرة، وتبقى بياناتك كما هي.`],
];
function help() {
  setHead('المساعدة');
  V().innerHTML = `<div class="tip">👋 يومياتي يحوّل <b>صورة + عنوان</b> إلى ملف توثيق رسمي، ويجمع أنشطتك في تقارير جاهزة. اضغط أي سؤال لرؤية الإجابة.</div>
  ${HELP.map(([q, a]) => `<details class="acc"><summary>${q}</summary><div>${a}</div></details>`).join('')}
  <button class="btn soft w" id="tour" style="margin-top:8px">▶️ أعد الجولة التعريفية</button>
  <p class="hint" style="text-align:center;margin-top:14px">يومياتي، الإصدار ${VERSION}</p>`;
  $('#tour').onclick = () => welcome(true);
}

// حزمة النقل بين الهاتف والكمبيوتر: الأنشطة والصور والإعدادات، ويُحتفظ بالأحدث عند الدمج
const TOMB = JSON.parse(localStorage.getItem('yw-deleted') || '{}');
const saveTomb = () => localStorage.setItem('yw-deleted', JSON.stringify(TOMB));
const stamp = e => e.updated || e.created || '';
async function exportBundle() {
  const photos = {}; for (const e of E) for (const p of pics(e)) photos[p] = await photo(p);
  const st = { name: S.name, subject: S.subject, fem: S.fem, supervisor: S.supervisor, supervisorJob: S.supervisorJob, principal: S.principal };
  const blob = new Blob([JSON.stringify({ app: 'yawmiyati', v: 2, at: new Date().toISOString(), settings: st, config: CFG, deleted: TOMB, entries: E, photos })], { type: 'application/json' });
  await deliver(`يومياتي - ملف نقل ${today()}.json`, blob, 'application/json');
}
async function importBundle(f, quiet) {
  const d = JSON.parse(await f.text()); if (d.app !== 'yawmiyati') throw new Error('ليس ملفاً من يومياتي');
  const mine = Object.fromEntries(E.map(e => [e.id, e])), del = d.deleted || {};
  const add = d.entries.filter(e => !mine[e.id] && !(TOMB[e.id] && TOMB[e.id] >= stamp(e)));
  const upd = d.entries.filter(e => mine[e.id] && stamp(e) > stamp(mine[e.id]));
  const rem = E.filter(e => del[e.id] && del[e.id] >= stamp(e));
  const cfgNewer = d.config && (d.config.updatedAt || '') > (CFG.updatedAt || '');
  const parts = [add.length && `${add.length} نشاطاً جديداً`, upd.length && `تحديث ${upd.length}`, rem.length && `حذف ${rem.length}`, cfgNewer && 'التصنيفات والخطط الأحدث'].filter(Boolean);
  if (!parts.length) { if (!quiet) toast('بياناتك محدّثة، لا يوجد جديد في الملف.'); return; }
  if (!quiet && !(await ask(`سيُضاف من الملف: ${parts.join('، ')}. متابعة؟`, 'دمج'))) return;
  for (const e of add.concat(upd)) { for (const p of pics(e)) if (d.photos && d.photos[p]) { await putPhoto(p, d.photos[p]); photoCache.set(p, d.photos[p]); } await putEntry(e); }
  for (const e of rem) { for (const p of pics(e)) await delPhoto(p); await tx('entries', 'readwrite', s => s.delete(e.id)); }
  Object.assign(TOMB, del); saveTomb();
  if (cfgNewer) { CFG = d.config; saveCfg(); }
  if (d.settings) for (const k of ['name', 'subject', 'fem', 'supervisor', 'supervisorJob', 'principal']) if (!S[k] && d.settings[k]) S[k] = d.settings[k];
  saveS(); E = await tx('entries', 'readonly', s => s.getAll()); syncNative();
  if (!quiet) toast(`✅ تم الدمج. لديك الآن ${E.length} نشاطاً`);
}

function settings() {
  setHead('الإعدادات', true);
  const SC = CFG.school;
  V().innerHTML = `<div class="card"><h3>✍️ الأسماء في خانات التوقيع</h3>
    <label class="f">اسم الموظف</label><input type="text" id="sname" value="${esc(S.name)}" placeholder="اسمك كما يظهر في التوثيق">
    <label class="f">اللقب</label><select id="sfem"><option value="">الأستاذ</option><option value="1" ${S.fem ? 'selected' : ''}>الأستاذة</option></select>
    ${needsSubject() ? `<label class="f">المادة التي تدرّسها</label><input type="text" id="ssubj" list="subjL" value="${esc(S.subject)}" placeholder="مثال: التربية الفنية">${subjList()}` : ''}
    <p class="hint">يبدأ الوصف هكذا: <b id="sprev"></b></p>
    <label class="f">اسم المسؤول المباشر</label><input type="text" id="ssup" value="${esc(S.supervisor)}">
    <label class="f">مسمى المسؤول المباشر (يظهر تحت اسمه)</label><input type="text" id="ssupj" value="${esc(S.supervisorJob)}" placeholder="مثال: مدير مساعد">
    <label class="f">اسم مدير المدرسة</label><input type="text" id="sprin" value="${esc(S.principal)}"></div>
  <div class="card"><h3>🏫 الترويسة (شعار الوزارة واسم المدرسة)</h3>
    <label class="f">سطر الإدارة</label><input type="text" id="ar1" value="${esc(SC.ar1)}">
    <label class="f">اسم المدرسة</label><input type="text" id="ar2" value="${esc(SC.ar2)}">
    <label class="f">سطر الإدارة بالإنجليزية</label><input type="text" id="en1" dir="ltr" value="${esc(SC.en1)}">
    <label class="f">اسم المدرسة بالإنجليزية</label><input type="text" id="en2" dir="ltr" value="${esc(SC.en2)}">
    <label class="f">المسمى الوظيفي</label><input type="text" id="job" value="${esc(SC.job)}">
    <div class="row" style="margin-top:10px"><label class="btn soft">🖼️ صورة ترويسة جاهزة<input type="file" id="himg" accept="image/*" hidden></label>${SC.headerImg ? '<button class="btn" id="hclr">إلغاء الصورة</button>' : ''}</div>
    <p class="hint">${SC.headerImg ? 'تُستخدم صورة الترويسة التي اخترتها.' : 'اختياري: إذا كانت لديك ترويسة رسمية كصورة، اخترها لتُستخدم بدل الترويسة التلقائية.'}</p></div>
  <a class="rep" href="#/config" style="text-decoration:none;color:inherit"><span class="ic">🗂️</span><span><b>التصنيفات والمجالات والأهداف والخطط</b><span>${AREAS.length} تصنيفات · ${DOMAINS.length} مجالات · ${CFG.goals.length} أهداف · ${CFG.plans.map(p => `خطة <bdi>${p.year}</bdi>`).join('، ') || 'بلا خطة'}. عدّلها هنا أو باستيراد Excel.</span></span></a>
  <div class="card"><h3>💻 النقل بين الهاتف والكمبيوتر</h3><p class="hint" style="margin-bottom:8px">ملف واحد ينقل الأنشطة والصور والتصنيفات والخطط. افتحه في الجهاز الآخر واضغط «استيراد»، فيُدمج ويُحتفظ بالأحدث. استخدمه أيضاً نسخةً احتياطية شهرية.${NATIVE ? ' ولإرساله إلى الكمبيوتر عبر OneDrive: «إرسال» ← OneDrive ← مجلد <b>يومياتي/من الهاتف</b>.' : ''}</p>
    <button class="btn pri w" id="bk">📤 تصدير ملف النقل</button>
    <label class="btn w" style="margin-top:8px">📥 استيراد ملف نقل<input type="file" id="rs" accept=".json,application/json,*/*" hidden></label>
    <p class="hint">${E.length} نشاطاً محفوظاً.</p></div>
  ${HAS_FOLDER ? `<div class="card"><h3>☁️ مجلد OneDrive (أوفيس 365)</h3>
    <p class="hint" style="margin-bottom:8px">${HAS_GRAPH ? 'سجّل الدخول بحساب المدرسة فيرفع التطبيق إلى OneDrive مباشرة' : 'اختر مجلداً داخل OneDrive على هذا الكمبيوتر'}، ويُنشأ مجلد «يومياتي» وفيه:</p>
    <ul class="hint" style="margin:0 0 8px;padding-inline-start:20px"><li><b>${OD_DOCS}</b>: مجلد لكل نشاط باسم «التاريخ - العنوان» فيه صوره، وملف التوثيق (Word)، ونشراته الإعلامية.</li>
    <li><b>${OD_PLANS}</b>: ملف Excel بأسماء المعلمين والطلبة (الرقم الشخصي، الاسم، الصف، البريد) والفرق، وملف التصنيفات والخطط. عدّلهما من أي مكان (حتى Excel على الويب)، فيحدّث التطبيق نفسه منهما.</li>
    <li><b>من الهاتف</b>: ضع فيه ملف نقل، فيُدمج تلقائياً.</li><li><b>التقارير</b>: نسخة من كل ملف تُخرجه.</li></ul>
    ${OD.at ? `<button class="btn pri w" id="odsync">🔄 مزامنة الآن</button><p class="hint">${odRoot ? `المجلد: <b>${esc(odRoot.name)}</b> · ` : ''}آخر مزامنة: ${new Date(OD.at).toLocaleString('ar-BH')}</p>` : ''}
    ${HAS_GRAPH ? (OD.mode === 'graph' && NATIVE.graphSignedIn() ? `<p id="gme" class="mut" style="margin:6px 0"></p><div class="row"><button class="btn" id="glog">🔑 تغيير الحساب أو المجلد</button><button class="btn red" id="gout">تسجيل الخروج</button></div>`
      : `<button class="btn ${OD.at ? '' : 'pri'} w" id="glog" style="margin-top:8px">🔑 الدخول بحساب المدرسة (رفع مباشر)</button>`) : ''}
    <button class="btn w" id="odpick" style="margin-top:8px">📁 ${HAS_TREE ? 'أو اختر مجلداً في الهاتف يُزامن مع OneDrive' : OD.at ? 'اختيار مجلد آخر' : 'اختيار المجلد'}</button></div>` : ''}
  ${NATIVE ? `<div class="card"><div class="sw"><h3 style="margin:0">⏰ التذكير اليومي</h3><input type="checkbox" id="ron" ${S.remind.on ? 'checked' : ''}></div>
    <p class="hint">إشعار في أيام الدوام فقط إذا لم توثّق شيئاً ذلك اليوم.</p>
    <label class="f">الوقت</label><input type="time" id="rt" value="${S.remind.t}"></div>` : ''}
  ${HAS_SCAN ? `<div class="card"><div class="sw"><h3 style="margin:0">📥 فحص صور الدوام</h3><input type="checkbox" id="son" ${S.scan.on ? 'checked' : ''}></div>
    <p class="hint">يجمع صور أيام الدوام ووقته ويذكّرك بها. الإذن الحالي: <b>${{ full: 'كل الصور ✓', partial: 'صور محددة فقط', none: 'غير ممنوح' }[NATIVE.mediaPerm()]}</b></p>
    ${NATIVE.mediaPerm() !== 'full' ? '<button class="btn soft w" id="sperm" style="margin-top:6px">السماح بالوصول إلى الصور</button>' : ''}
    <div class="row"><div style="flex:1"><label class="f">بداية الدوام</label><input type="time" id="sst" value="${S.scan.start}"></div><div style="flex:1"><label class="f">نهاية الدوام</label><input type="time" id="sen" value="${S.scan.end}"></div></div>
    <div class="sw" style="margin-top:12px"><span>تضمين صور واتساب والتطبيقات الأخرى</span><input type="checkbox" id="swa" ${S.scan.wa ? 'checked' : ''}></div>
    <p class="hint" style="margin-top:10px">📍 موقع المدرسة: ${S.scan.school ? 'محفوظ ✓ <a href="javascript:void(0)" id="sclr">(إعادة الضبط)</a>' : 'يُحفظ تلقائياً عند توثيق أول صور تحمل موقعاً.'}</p></div>` : ''}`;
  const bindS = (sel, k) => $(sel).addEventListener('input', e => { S[k] = e.target.value.trim(); saveS(); });
  const prev = () => { $('#sprev').textContent = `نظّم${S.fem ? 'ت' : ''} ${staff()} فعالية…`; }; prev();
  $('#sfem').onchange = e => { S.fem = !!e.target.value; saveS(); prev(); };
  if ($('#ssubj')) $('#ssubj').oninput = e => { S.subject = cleanSubject(e.target.value); saveS(); prev(); };
  bindS('#sname', 'name'); bindS('#ssup', 'supervisor'); bindS('#ssupj', 'supervisorJob'); bindS('#sprin', 'principal'); $('#sname').addEventListener('input', prev);
  for (const k of ['ar1', 'ar2', 'en1', 'en2', 'job']) $('#' + k).oninput = e => { CFG.school[k] = e.target.value.trim(); saveCfg(); };
  $('#himg').onchange = async ev => { const f = ev.target.files[0]; if (!f) return; try { CFG.school.headerImg = await shrink(f); saveCfg(); toast('✅ ستُستخدم هذه الترويسة'); settings(); } catch (e) { toast('تعذرت قراءة الصورة'); } };
  if ($('#hclr')) $('#hclr').onclick = () => { delete CFG.school.headerImg; saveCfg(); settings(); };
  if (NATIVE) {
    const rem = () => { S.remind = { on: $('#ron').checked, t: $('#rt').value || '13:30' }; saveS(); const [h, m] = S.remind.t.split(':').map(Number); NATIVE.setReminder(S.remind.on, h, m); toast(S.remind.on ? `سيصلك التذكير ${S.remind.t} في أيام الدوام` : 'أُوقف التذكير'); };
    $('#ron').onchange = rem; $('#rt').onchange = () => { if ($('#ron').checked) rem(); else { S.remind.t = $('#rt').value; saveS(); } };
  }
  if (HAS_SCAN) { const sv = () => { S.scan.on = $('#son').checked; S.scan.start = $('#sst').value || '06:30'; S.scan.end = $('#sen').value || '14:30'; S.scan.wa = $('#swa').checked; saveS(); syncScanPrefs(); };
    ['#son', '#sst', '#sen', '#swa'].forEach(q => $(q).onchange = sv);
    const sp = $('#sperm'); if (sp) sp.onclick = () => NATIVE.requestMedia();
    const sc = $('#sclr'); if (sc) sc.onclick = () => { S.scan.school = null; saveS(); toast('سيُحفظ الموقع من جديد عند التوثيق القادم'); settings(); }; }
  $('#bk').onclick = ev => busy(ev.currentTarget, exportBundle);
  if ($('#odpick')) $('#odpick').onclick = ev => busy(ev.currentTarget, async () => { try { odRoot = null; const g = await odPick(); odReport(g); } catch (e) { if (e.name !== 'AbortError') throw e; } settings(); });
  if ($('#glog')) $('#glog').onclick = graphLogin;
  if ($('#gout')) $('#gout').onclick = async () => { if (!(await ask('تسجيل الخروج من حساب Microsoft؟ يتوقف الرفع إلى OneDrive، وتبقى ملفاتك فيه.', 'تسجيل الخروج', 'إلغاء', true))) return; NATIVE.graphLogout(); OD.mode = ''; OD.at = ''; saveOD(); odRoot = null; settings(); };
  if ($('#gme')) gfetch('https://graph.microsoft.com/v1.0/me?$select=displayName,mail,userPrincipalName').then(r => r.ok ? r.json() : null).then(j => { const el = $('#gme'); if (j && el) el.innerHTML = `✅ متصل بحساب: <b>${esc(j.displayName)}</b> <bdi>${esc(j.mail || j.userPrincipalName)}</bdi>`; }).catch(() => {});
  if ($('#odsync')) $('#odsync').onclick = ev => busy(ev.currentTarget, async () => { await odNow(); settings(); });
  $('#rs').onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; try { await importBundle(f); settings(); } catch (err) { toast('تعذر الاستيراد: ' + err.message, 4000); } };
}

// صفحة التصنيفات والمجالات والأهداف والخطط
function config() {
  setHead('التصنيفات والخطط', true);
  const goalShort = id => GOALS[id]?.short || '—';
  V().innerHTML = `<div class="tip">💻 أسهل طريقة للتعديل: صدّر القالب، وعدّله في Excel على الكمبيوتر، ثم استورده هنا. أو عدّل مباشرة بالضغط على أي عنصر.</div>
  <div class="row"><button class="btn pri" id="xout">📤 تصدير قالب Excel</button><label class="btn soft">📥 استيراد من Excel<input type="file" id="xin" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,*/*" hidden></label></div>
  <a class="rep" href="javascript:void(0)" id="prof" style="text-decoration:none;color:inherit;margin-top:10px"><span class="ic">${(DEFAULTS.profiles.find(p => p.id === CFG.profile) || {}).icon || '👤'}</span><span><b>الوظيفة: ${esc(CFG.school.job || 'غير محددة')}</b><span>اضغط لاختيار وظيفة أخرى، فتتغير التصنيفات والأهداف لتناسبها.</span></span></a>
  <h2>🏷️ التصنيفات</h2><div class="card">${AREAS.map(a => `<div class="todo" data-ed="area:${a.id}"><p>${a.icon} <b>${esc(a.name)}</b><br><span class="mut">هدف الأداء: ${esc(goalShort(a.goal))}</span></p><span class="mut">✏️</span></div>`).join('')}
    <button class="btn w" data-ed="area:">➕ إضافة تصنيف</button></div>
  <h2>🌐 ${DOMAINS.length ? esc(DL()).replace(/^مجال/, 'مجالات') : 'المجالات (اختيارية)'}</h2><div class="card">${DOMAINS.map(d => `<div class="todo" data-ed="domain:${d.id}"><p>${esc(d.name)}</p><span class="mut">✏️</span></div>`).join('')}
    <button class="btn w" data-ed="domain:">➕ إضافة مجال</button></div>
  <h2>🎯 أهداف تقييم الأداء</h2><div class="card">${CFG.goals.map(g => `<div class="todo" data-ed="goal:${g.id}"><p><b>${esc(g.short)}</b><br><span class="mut">${esc(g.name)}</span></p><span class="mut">✏️</span></div>`).join('')}
    <button class="btn w" data-ed="goal:">➕ إضافة هدف</button></div>
  <h2>📅 الخطط التشغيلية</h2><div class="card">${CFG.plans.length ? CFG.plans.map(p => `<div class="todo"><p><b>خطة <bdi>${esc(p.year)}</bdi></b><br><span class="mut">${p.projects.length} مشاريع · ${p.projects.reduce((s, x) => s + x.acts.length, 0)} نشاطاً</span></p><button class="btn red" data-delplan="${esc(p.year)}">حذف</button></div>`).join('') : '<p class="mut">لا توجد خطط. الخطة اختيارية؛ استوردها من قالب Excel (ورقة «الخطة»).</p>'}</div>
  <button class="btn w" id="reset" style="margin-top:8px">↺ استعادة الإعدادات الافتراضية</button>
  <p class="hint">تعديل التصنيفات لا يغيّر الأنشطة الموثقة، لكن النشاط المرتبط بتصنيف محذوف يظهر تحت «أخرى».</p>`;
  $('#xout').onclick = ev => busy(ev.currentTarget, async () => { const out = XLSX.write(CfgXlsx.toWorkbook(CFG), { bookType: 'xlsx', type: 'array' });
    await deliver(`قالب إعدادات يومياتي ${today()}.xlsx`, new Blob([out]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); });
  $('#xin').onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f && await importXlsx(f)) config(); };
  $('#prof').onclick = () => pickProfile(true);
  $('#reset').onclick = async () => { if (!(await ask('استعادة التصنيفات والمجالات والأهداف والخطة الافتراضية؟ (أسماء الترويسة تبقى)', 'استعادة', 'إلغاء', true))) return;
    const sc = CFG.school, pr = CFG.profile || 'edtech'; CFG = clone(DEFAULTS); CFG.school = sc; applyProfile(pr); config(); };
  V().querySelectorAll('[data-delplan]').forEach(b => b.onclick = async () => { if (!(await ask(`حذف خطة ${b.dataset.delplan}؟ الأنشطة الموثقة تبقى.`, 'حذف', 'إلغاء', true))) return;
    CFG.plans = CFG.plans.filter(p => p.year !== b.dataset.delplan); saveCfg(); config(); });
  V().querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.ed.split(':'); editItem(k, id); });
}
async function importXlsx(f) { // يعيد true إذا استُورد
  try { const r = CfgXlsx.fromWorkbook(XLSX.read(await f.arrayBuffer(), { type: 'array' }), CFG);
    if (!r.summary.length) { toast('لم أجد في الملف أوراقاً أعرفها. استخدم القالب المصدّر من التطبيق.', 4500); return false; }
    if (!(await ask(`سيُستبدل: ${r.summary.join('، ')}.${r.warnings.length ? '<br><span class="mut">' + r.warnings.map(esc).join('<br>') + '</span>' : ''}<br>متابعة؟`, 'استيراد'))) return false;
    CFG = r.cfg; saveCfg(); toast('✅ تم الاستيراد'); return true;
  } catch (e) { toast('تعذرت قراءة ملف Excel: ' + e.message, 4500); return false; }
}
// ملف أُرسل إلى التطبيق من تطبيق آخر (OneDrive، البريد، واتساب): ملف خطط Excel أو ملف نقل
window.onSharedFile = async (name, b64) => {
  if (!b64) { toast('تعذرت قراءة الملف المرسل.', 4000); return; }
  const f = new File([b64bytes('data:,' + b64)], name);
  try {
    if (/\.xlsx$/i.test(name)) { if (await importXlsx(f)) route(); }
    else if (/\.json$/i.test(name) || name === 'file') { await importBundle(f); route(); }
    else toast('هذا الملف ليس ملف خطط (Excel) ولا ملف نقل من يومياتي.', 4500);
  } catch (e) { toast('تعذر الاستيراد: ' + e.message, 4500); }
};
function editItem(kind, id) {
  const list = kind === 'area' ? CFG.areas : kind === 'domain' ? CFG.domains : CFG.goals, it = list.find(x => x.id === id) || {};
  const f = kind === 'area' ? `<label class="f">الأيقونة</label><input type="text" id="e_icon" value="${esc(it.icon || '📌')}" style="width:90px">
      <label class="f">اسم التصنيف</label><input type="text" id="e_name" value="${esc(it.name || '')}">
      <label class="f">هدف تقييم الأداء</label><select id="e_goal">${CFG.goals.map(g => `<option value="${g.id}" ${it.goal === g.id ? 'selected' : ''}>${esc(g.short)}</option>`).join('')}</select>
      <label class="f">الغاية (تظهر في الوصف الرسمي)</label><input type="text" id="e_aim" value="${esc(it.aim || '')}">
      <label class="f">كلمات مفتاحية للاقتراح التلقائي</label><textarea id="e_kw" style="min-height:70px">${esc((it.kw || []).join('، '))}</textarea>`
    : kind === 'domain' ? `<label class="f">اسم المجال</label><input type="text" id="e_name" value="${esc(it.name || '')}">
      <label class="f">كلمات مفتاحية للاقتراح التلقائي</label><textarea id="e_kw" style="min-height:70px">${esc((it.kw || []).join('، '))}</textarea>`
    : `<label class="f">الاسم المختصر</label><input type="text" id="e_short" value="${esc(it.short || '')}"><label class="f">الاسم الكامل كما في استمارة التقييم</label><textarea id="e_name" style="min-height:70px">${esc(it.name || '')}</textarea>`;
  const s = sheet(`<h3>${id ? 'تعديل' : 'إضافة'}</h3>${f}<div class="row" style="margin-top:12px"><button class="btn pri" data-y>حفظ</button>${id && id !== 'other' ? '<button class="btn red" data-d>حذف</button>' : ''}<button class="btn" data-n>إلغاء</button></div>`);
  const v = q => (s.querySelector(q)?.value || '').trim(), kws = q => v(q).split(/[،,\n]+/).map(x => x.trim()).filter(Boolean);
  s.querySelector('[data-n]').onclick = closeSheet;
  s.querySelector('[data-y]').onclick = () => { if (!v('#e_name')) { toast('اكتب الاسم'); return; }
    const o = id ? it : { id: kind[0] + Date.now().toString(36) };
    if (kind === 'area') Object.assign(o, { icon: v('#e_icon') || '📌', name: v('#e_name'), goal: v('#e_goal'), aim: v('#e_aim'), kw: kws('#e_kw') });
    else if (kind === 'domain') Object.assign(o, { name: v('#e_name'), kw: kws('#e_kw') });
    else Object.assign(o, { short: v('#e_short') || v('#e_name'), name: v('#e_name') });
    if (!id) list.push(o); saveCfg(); closeSheet(); config(); };
  const d = s.querySelector('[data-d]'); if (d) d.onclick = async () => { closeSheet(); if (kind === 'goal' && CFG.goals.length < 2) { toast('يجب أن يبقى هدف واحد على الأقل'); return; }
    if (!(await ask('حذف هذا العنصر؟', 'حذف', 'إلغاء', true))) return; list.splice(list.indexOf(it), 1); saveCfg(); config(); };
}

// اختيار الوظيفة: عند أول تشغيل، ومن صفحة التصنيفات
function pickProfile(fromConfig) {
  return new Promise(res => {
    const s = sheet(`<h3>👤 ما وظيفتك؟</h3><p class="mut">يجهّز التطبيق تصنيفات وأهدافاً تناسب عملك، ويمكنك تعديلها لاحقاً.</p>
      ${DEFAULTS.profiles.map(p => `<button class="rep" data-p="${p.id}"><span class="ic">${p.icon}</span><span><b>${p.name}</b><span>${p.cfg.areas.filter(a => a.id !== 'other').map(a => a.name).slice(0, 4).join('، ')}</span></span></button>`).join('')}
      ${fromConfig ? '<p class="hint">الأنشطة الموثقة لا تتأثر، والخطط تبقى كما هي.</p>' : ''}`);
    s.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
      const P = DEFAULTS.profiles.find(p => p.id === b.dataset.p); applyProfile(P.id);
      if (!P.job) { sheet(`<h3>${P.icon} مسماك الوظيفي</h3><input type="text" id="pj" placeholder="مثال: أمين مكتبة، فني مختبر، منسق"><button class="btn pri w" id="pok">متابعة</button>`, x => {
        x.querySelector('#pok').onclick = () => { CFG.school.job = x.querySelector('#pj').value.trim(); saveCfg(); closeSheet(); res(); if (fromConfig) config(); }; }); return; }
      if (needsSubject()) { sheet(`<h3>${P.icon} ما المادة التي تدرّسها؟</h3><p class="mut">تظهر في الوصف: «نظّم معلم التربية الفنية الأستاذ …»</p><input type="text" id="psj" list="subjL" value="${esc(S.subject)}" placeholder="مثال: التربية الفنية">${subjList()}<button class="btn pri w" id="pok" style="margin-top:10px">متابعة</button>`, x => {
        x.querySelector('#pok').onclick = () => { S.subject = cleanSubject(x.querySelector('#psj').value); saveS(); closeSheet(); res(); if (fromConfig) config(); }; }); return; }
      closeSheet(); res(); if (fromConfig) { toast('✅ تم: ' + P.name); config(); }
    });
  });
}
const TOUR = [
  ['📸', 'وثّق في لحظتها', 'بعد أي درس أو اجتماع أو فعالية: التقط صورة واكتب ماذا فعلت في سطر واحد.' + (NATIVE ? ' ونسيت؟ أجمع لك صور الدوام كل يوم.' : '')],
  ['✨', 'التطبيق يكمل عنك', 'يقترح التصنيف، ويربط النشاط بالخطة وبأهداف تقييم الأداء، ويكتب وصفاً رسمياً.'],
  ['📄', 'ملفات جاهزة بلمسة', 'ملف توثيق Word بترويسة المدرسة لكل نشاط، وتقرير شهري، وملف إنجازات للتقييم.'],
];
function welcome(replay) {
  let i = 0;
  const draw = () => {
    const last = i === TOUR.length;
    const s = sheet(last ? `<div class="welcome"><div class="e">🙋</div><h3>لنبدأ</h3><p class="mut">هذه الأسماء تظهر في الوصف وفي خانات التوقيع أسفل كل ملف (يمكن تغييرها لاحقاً من الإعدادات).</p></div>
      <label class="f">وظيفتك</label><select id="wj">${DEFAULTS.profiles.map(p => `<option value="${p.id}" ${p.id === (CFG.profile || 'edtech') ? 'selected' : ''}>${p.icon} ${p.name}</option>`).join('')}</select>
      <input type="text" id="wjob" class="hidden" style="margin-top:8px" placeholder="اكتب مسماك الوظيفي">
      <div id="wsjBox"><label class="f">المادة التي تدرّسها</label><input type="text" id="wsj" list="subjL" value="${esc(S.subject)}" placeholder="مثال: التربية الفنية">${subjList()}</div>
      <label class="f">اسم المدرسة</label><input type="text" id="wsc" value="${esc(CFG.school.ar2)}">
      <div class="row"><div style="flex:1"><label class="f">اللقب</label><select id="wf"><option value="">الأستاذ</option><option value="1" ${S.fem ? 'selected' : ''}>الأستاذة</option></select></div><div style="flex:2"><label class="f">اسمك</label><input type="text" id="wn" value="${esc(S.name)}"></div></div><label class="f">اسم المسؤول المباشر</label><input type="text" id="wsup" value="${esc(S.supervisor || '')}"><label class="f">اسم مدير المدرسة</label><input type="text" id="wp" value="${esc(S.principal)}">
      <div class="sw" style="margin-top:14px"><span>⏰ ذكّرني يومياً إذا نسيت التوثيق</span><input type="checkbox" id="wr" checked></div>
      ${HAS_SCAN ? '<div class="sw" style="margin-top:10px"><span>📥 اجمع صور الدوام وذكّرني بها</span><input type="checkbox" id="ws" checked></div>' : ''}
      <button class="btn pri w" id="go" style="margin-top:14px">ابدأ</button>`
      : `<div class="welcome"><div class="e">${TOUR[i][0]}</div><h3>${TOUR[i][1]}</h3><p>${TOUR[i][2]}</p></div>
      <div class="dots">${TOUR.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="row"><button class="btn pri" id="nx">التالي</button>${replay ? '<button class="btn" id="sk">إغلاق</button>' : ''}</div>`);
    if (last) { const wj = s.querySelector('#wj'), wjob = s.querySelector('#wjob'); const f = () => { wjob.classList.toggle('hidden', wj.value !== 'other'); s.querySelector('#wsjBox').classList.toggle('hidden', wj.value !== 'teacher'); }; wj.onchange = f; f(); }
    if (last) s.querySelector('#go').onclick = () => {
      if ($('#wj').value !== (CFG.profile || 'edtech')) applyProfile($('#wj').value);
      if ($('#wj').value === 'other') CFG.school.job = $('#wjob').value.trim();
      CFG.school.ar2 = $('#wsc').value.trim() || CFG.school.ar2; saveCfg();
      S.fem = !!$('#wf').value; if ($('#wj').value === 'teacher') S.subject = cleanSubject($('#wsj').value);
      S.name = $('#wn').value.trim(); S.supervisor = $('#wsup').value.trim(); S.principal = $('#wp').value.trim(); S.onboarded = true;
      if (!replay) { S.remind.on = $('#wr').checked; if (NATIVE && S.remind.on) { const [h, m] = S.remind.t.split(':').map(Number); NATIVE.setReminder(true, h, m); } }
      const ws = $('#ws'); if (ws && !replay) { S.scan.on = ws.checked; syncScanPrefs(); }
      saveS(); closeSheet(); route();
      if (ws && ws.checked && NATIVE.mediaPerm() === 'none') setTimeout(() => NATIVE.requestMedia(), 400);
    };
    else { s.querySelector('#nx').onclick = () => { i++; draw(); }; const sk = s.querySelector('#sk'); if (sk) sk.onclick = closeSheet; }
  };
  draw();
}


// ---------- المعلمون والطلبة والفرق الطلابية ----------
// تأتي من ملف Excel (أوراق: المعلمون، الطلبة، الفرق الطلابية) أو تُضاف هنا. المفتاح: t:رقم المعلم أو s:رقم الطالب
const PEOPLE = () => CFG.people || (CFG.people = { teachers: [], students: [] });
const TEAMS = () => CFG.teams || (CFG.teams = []);
const T_ = () => PEOPLE().teachers || (PEOPLE().teachers = []), S_ = () => PEOPLE().students || (PEOPLE().students = []);
const person = k => (k[0] === 't' ? T_() : S_()).find(x => x.id === k.slice(2));
const classes = () => [...new Set(S_().map(x => x.cls).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar', { numeric: true }));
const teamName = id => TEAMS().find(t => t.id === id)?.name || '';
const benOf = e => (e.ben || []).map(k => ({ k, p: person(k) })).filter(x => x.p);
function benSummary(keys) { const t = keys.filter(k => k[0] === 't').length, n = keys.length - t; return [t && `${t} معلماً`, n && `${n} طالباً`].filter(Boolean).join(' و') || 'لا أحد'; }
const pSub = (k, p) => k === 't' ? (p.subject || '') : [p.cls && 'صف ' + p.cls, ...(p.teams || []).map(teamName)].filter(Boolean).join(' · ');

// نافذة اختيار الأشخاص: بحث، وتصفية حسب الصف أو الفريق، وتحديد الكل
function pickPeople(sel, opt = {}) {
  const kinds = opt.kinds || ['t', 's'], chosen = new Set(sel);
  let tab = opt.tab || kinds[0], q = '', f = '';
  return new Promise(res => {
    const s = sheet(`<h3>${opt.title || '👥 اختيار المستفيدين'}</h3>
      ${kinds.length > 1 ? '<div class="seg"><button data-tab="t">👨‍🏫 المعلمون</button><button data-tab="s">🧑‍🎓 الطلبة</button></div>' : ''}
      <input type="text" id="pq" placeholder="ابحث بالاسم أو الرقم الشخصي">
      <div class="chips" id="pf" style="margin:8px 0"></div>
      <div class="row" style="margin-bottom:6px"><button class="btn" id="pall">☑️ تحديد الظاهرين</button><button class="btn" id="pnone">إلغاء تحديدهم</button></div>
      <div id="plist"></div><div class="pfoot"><button class="btn pri w" id="pok"></button></div>`);
    const shown = () => { const qq = q.trim().toLowerCase();
      return (tab === 't' ? T_() : S_()).filter(p => (!qq || p.name.toLowerCase().includes(qq) || String(p.id).includes(qq)) &&
        (tab === 't' || !f || (f[0] === 'c' ? p.cls === f.slice(2) : (p.teams || []).includes(f.slice(2))))); };
    const foot = () => { s.querySelector('#pok').textContent = `تم: ${benSummary([...chosen])}`; };
    const list = () => { const L = shown(), all = (tab === 't' ? T_() : S_()).length;
      s.querySelector('#plist').innerHTML = L.length ? L.slice(0, 500).map(p => { const k = tab + ':' + p.id;
        return `<label class="prow"><input type="checkbox" data-k="${esc(k)}" ${chosen.has(k) ? 'checked' : ''}><span><b>${esc(p.name)}</b><small>${esc(pSub(tab, p))}</small></span></label>`; }).join('')
        : `<p class="mut">${all ? 'لا نتائج.' : `لا توجد أسماء ${tab === 't' ? 'معلمين' : 'طلبة'} بعد. أضفها من 👥 الأشخاص أو من ملف Excel.`}</p>`;
      s.querySelectorAll('[data-k]').forEach(c => c.onchange = () => { c.checked ? chosen.add(c.dataset.k) : chosen.delete(c.dataset.k); foot(); }); foot(); };
    const draw = () => { s.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
      s.querySelector('#pf').innerHTML = tab === 's' ? [['', 'كل الطلبة'], ...classes().map(c => ['c:' + c, 'صف ' + c]), ...TEAMS().map(t => ['m:' + t.id, '👥 ' + t.name])]
        .map(([v, l]) => `<button class="chip ${f === v ? 'on' : ''}" data-f="${esc(v)}">${esc(l)}</button>`).join('') : '';
      s.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; draw(); }); list(); };
    s.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; f = ''; draw(); });
    s.querySelector('#pq').oninput = e => { q = e.target.value; list(); };
    s.querySelector('#pall').onclick = () => { shown().forEach(p => chosen.add(tab + ':' + p.id)); list(); };
    s.querySelector('#pnone').onclick = () => { shown().forEach(p => chosen.delete(tab + ':' + p.id)); list(); };
    s.querySelector('#pok').onclick = () => { closeSheet(); res([...chosen]); };
    draw();
  });
}

// المراسلة عبر Teams: رابط يفتح محادثة فردية أو جماعية والرسالة جاهزة، دون تسجيل دخول داخل التطبيق
function openExternal(url) { if (NATIVE && NATIVE.openUrl) NATIVE.openUrl(url); else window.open(url, '_blank'); }
const teamsLink = (emails, topic, msg) => 'https://teams.microsoft.com/l/chat/0/0?users=' + emails.map(encodeURIComponent).join(',') +
  (emails.length > 1 && topic ? '&topicName=' + encodeURIComponent(topic) : '') + (msg ? '&message=' + encodeURIComponent(msg) : '');
function teamsMsg(keys, topic = '', msg = '') {
  const P = keys.map(person).filter(Boolean), W = P.filter(p => p.email), miss = P.length - W.length;
  if (!W.length) { toast('لا يوجد بريد إلكتروني لهؤلاء. أضفه في ملف Excel أو من صفحة 👥 الأشخاص.', 4500); return; }
  const emails = [...new Set(W.map(p => p.email))];
  const s = sheet(`<h3>💬 رسالة عبر Teams</h3><p class="mut">إلى: ${W.length === 1 ? esc(W[0].name) : `${emails.length} أشخاص في محادثة جماعية`}${miss ? `<br>⚠️ ${miss} بلا بريد إلكتروني، فلن تصلهم.` : ''}</p>
    ${emails.length > 1 ? `<label class="f">اسم المحادثة</label><input type="text" id="tt" value="${esc(topic)}">` : ''}
    <label class="f">الرسالة</label><textarea id="tmsg">${esc(msg)}</textarea>
    <button class="btn pri w" id="go">فتح المحادثة في Teams</button>
    <p class="hint">يفتح Teams والرسالة مكتوبة، وتضغط أنت «إرسال».${emails.length > 250 ? ' المحادثة الجماعية في Teams تتسع لـ 250 شخصاً كحد أقصى، فقسّمهم.' : ''}</p>`);
  s.querySelector('#go').onclick = () => { openExternal(teamsLink(emails, s.querySelector('#tt')?.value.trim(), s.querySelector('#tmsg').value.trim())); closeSheet(); };
}

// صفحة الأشخاص
let pTab = 't', pCls = '';
function people() {
  setHead('👥 الأشخاص', true);
  const T = T_(), St = S_(), cl = classes();
  const row = (k, p) => `<div class="todo"><p data-ed="${k}:${esc(p.id)}"><b>${esc(p.name)}</b><br><span class="mut">${esc(pSub(k, p)) || '&nbsp;'}${p.email ? '' : ' · <span style="color:var(--warn)">بلا بريد</span>'}</span></p><button class="btn soft" data-msg="${k}:${esc(p.id)}" aria-label="رسالة">💬</button></div>`;
  let body = '';
  if (pTab === 't') body = `<div class="row"><button class="btn soft" id="msgAll" ${T.length ? '' : 'disabled'}>💬 رسالة لكل المعلمين</button><button class="btn" data-add="t">➕ إضافة معلم</button></div>
    <div class="card" style="margin-top:10px">${T.map(p => row('t', p)).join('') || '<p class="mut">لا يوجد معلمون بعد.</p>'}</div>`;
  else if (pTab === 's') { const L = St.filter(p => !pCls || p.cls === pCls);
    body = `<div class="chips"><button class="chip ${pCls ? '' : 'on'}" data-cls="">الكل</button>${cl.map(c => `<button class="chip ${pCls === c ? 'on' : ''}" data-cls="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <div class="row" style="margin-top:10px">${pCls ? `<button class="btn soft" id="msgCls">💬 مراسلة صف ${esc(pCls)}</button>` : ''}<button class="btn" data-add="s">➕ إضافة طالب</button></div>
    <div class="card" style="margin-top:10px">${L.slice(0, 600).map(p => row('s', p)).join('') || '<p class="mut">لا يوجد طلبة بعد.</p>'}</div>`; }
  else body = `<button class="btn pri w" id="newTeam">➕ إنشاء فريق طلابي</button>
    ${TEAMS().map(t => { const n = St.filter(p => (p.teams || []).includes(t.id)).length; return `<div class="card" style="margin-top:10px"><h3>👥 ${esc(t.name)}</h3><p class="mut" style="margin:0 0 8px">${n} طالباً${t.desc ? ' · ' + esc(t.desc) : ''}</p>
      <div class="row"><button class="btn soft" data-tmsg="${t.id}">💬 مراسلة</button><button class="btn" data-tmem="${t.id}">✏️ الأعضاء</button><button class="btn red" data-tdel="${t.id}">🗑️</button></div></div>`; }).join('') || '<p class="mut" style="margin-top:10px">لا توجد فرق بعد. الفرق تسهّل اختيار الطلبة عند تنظيم الفعاليات ومراسلتهم معاً.</p>'}`;
  V().innerHTML = `<div class="seg"><button data-pt="t">👨‍🏫 المعلمون (${T.length})</button><button data-pt="s">🧑‍🎓 الطلبة (${St.length})</button><button data-pt="m">👥 الفرق (${TEAMS().length})</button></div>
    ${body}
    <div class="tip" style="margin-top:14px">📗 أسهل طريقة لإضافة الأسماء: ملف Excel بأوراق «المعلمون» و«الطلبة» و«الفرق الطلابية» (الرقم الشخصي، الاسم، الصف، البريد الإلكتروني). ${HAS_FOLDER ? `ضعه في مجلد OneDrive ← يومياتي ← ${OD_PLANS} فيُحدَّث تلقائياً.` : ''}</div>
    <div class="row"><button class="btn" id="pxout">📤 تصدير ملف الأسماء</button><label class="btn">📥 استيراد<input type="file" id="pxin" accept=".xlsx,*/*" hidden></label></div>`;
  V().querySelectorAll('[data-pt]').forEach(b => { b.classList.toggle('on', b.dataset.pt === pTab); b.onclick = () => { pTab = b.dataset.pt; people(); }; });
  V().querySelectorAll('[data-cls]').forEach(b => b.onclick = () => { pCls = b.dataset.cls; people(); });
  V().querySelectorAll('[data-msg]').forEach(b => b.onclick = () => teamsMsg([b.dataset.msg]));
  V().querySelectorAll('[data-ed]').forEach(b => b.onclick = () => editPerson(b.dataset.ed[0], b.dataset.ed.slice(2)));
  V().querySelectorAll('[data-add]').forEach(b => b.onclick = () => editPerson(b.dataset.add, ''));
  if ($('#msgAll')) $('#msgAll').onclick = () => teamsMsg(T.map(p => 't:' + p.id), 'معلمو ' + CFG.school.ar2);
  if ($('#msgCls')) $('#msgCls').onclick = () => teamsMsg(St.filter(p => p.cls === pCls).map(p => 's:' + p.id), 'صف ' + pCls);
  if ($('#newTeam')) $('#newTeam').onclick = () => { sheet(`<h3>➕ فريق طلابي جديد</h3><label class="f">اسم الفريق</label><input type="text" id="tn" placeholder="مثال: سفراء الاستعمال الآمن"><label class="f">الوصف أو المشرف (اختياري)</label><input type="text" id="td"><button class="btn pri w" id="tok">التالي: اختيار الأعضاء</button>`, x => {
    x.querySelector('#tok').onclick = async () => { const name = x.querySelector('#tn').value.trim(); if (!name) return; const t = { id: uid('tm'), name, desc: x.querySelector('#td').value.trim() }; TEAMS().push(t); saveCfg(); await teamMembers(t.id); }; }); };
  V().querySelectorAll('[data-tmsg]').forEach(b => b.onclick = () => teamsMsg(St.filter(p => (p.teams || []).includes(b.dataset.tmsg)).map(p => 's:' + p.id), 'فريق ' + teamName(b.dataset.tmsg)));
  V().querySelectorAll('[data-tmem]').forEach(b => b.onclick = () => teamMembers(b.dataset.tmem));
  V().querySelectorAll('[data-tdel]').forEach(b => b.onclick = async () => { if (!(await ask(`حذف فريق «${esc(teamName(b.dataset.tdel))}»؟ الطلبة يبقون.`, 'حذف', 'إلغاء', true))) return;
    CFG.teams = TEAMS().filter(t => t.id !== b.dataset.tdel); St.forEach(p => { p.teams = (p.teams || []).filter(x => x !== b.dataset.tdel); }); saveCfg(); people(); });
  $('#pxout').onclick = ev => busy(ev.currentTarget, () => deliver(`المعلمون والطلبة والفرق ${today()}.xlsx`, new Blob([XLSX.write(CfgXlsx.toWorkbook(CFG, true), { bookType: 'xlsx', type: 'array' })]), XLSX_MIME));
  $('#pxin').onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f && await importXlsx(f)) people(); };
}
async function teamMembers(tid) {
  const cur = S_().filter(p => (p.teams || []).includes(tid)).map(p => 's:' + p.id);
  const r = await pickPeople(cur, { kinds: ['s'], title: `👥 أعضاء فريق ${esc(teamName(tid))}` }); if (!r) return;
  const set = new Set(r.map(k => k.slice(2)));
  S_().forEach(p => { const has = (p.teams || []).includes(tid); if (set.has(p.id) && !has) p.teams = (p.teams || []).concat(tid); if (!set.has(p.id) && has) p.teams = p.teams.filter(x => x !== tid); });
  saveCfg(); toast(`✅ ${set.size} طالباً في الفريق`); pTab = 'm'; if (location.hash === '#/people') people(); else location.hash = '#/people';
}
function editPerson(k, id) {
  const L = k === 't' ? T_() : S_(), p = L.find(x => x.id === id) || {};
  sheet(`<h3>${id ? '✏️ ' + esc(p.name) : k === 't' ? '➕ معلم جديد' : '➕ طالب جديد'}</h3>
    <label class="f">الاسم</label><input type="text" id="en" value="${esc(p.name || '')}">
    <label class="f">الرقم الشخصي</label><input type="text" id="ei" inputmode="numeric" value="${esc(p.id || '')}">
    <label class="f">البريد الإلكتروني</label><input type="text" id="ee" dir="ltr" value="${esc(p.email || '')}" placeholder="name@moe.bh">
    ${k === 't' ? `<label class="f">التخصص / الوظيفة</label><input type="text" id="es" value="${esc(p.subject || '')}">`
      : `<label class="f">الصف</label><input type="text" id="ec" value="${esc(p.cls || '')}" placeholder="مثال: 4/2">
      <label class="f">الفرق</label><div class="chips">${TEAMS().map(t => `<button class="chip ${(p.teams || []).includes(t.id) ? 'on' : ''}" data-t="${t.id}">${esc(t.name)}</button>`).join('') || '<span class="mut">لا توجد فرق بعد.</span>'}</div>`}
    <button class="btn pri w" id="eok" style="margin-top:14px">حفظ</button>${id ? '<button class="btn red w" id="edel">حذف</button>' : ''}`, x => {
    x.querySelectorAll('[data-t]').forEach(b => b.onclick = () => b.classList.toggle('on'));
    x.querySelector('#eok').onclick = () => { const v = q => x.querySelector(q)?.value.trim() || '', name = v('#en'); if (!name) return;
      const o = { id: v('#ei').replace(/\s/g, '') || uid(k), name, email: v('#ee').toLowerCase() };
      if (k === 't') o.subject = v('#es'); else { o.cls = v('#ec').replace(/\s/g, ''); o.teams = [...x.querySelectorAll('[data-t].on')].map(b => b.dataset.t); }
      const i = L.findIndex(y => y.id === id); if (i >= 0) L[i] = o; else L.push(o); saveCfg(); closeSheet(); people(); };
    const d = x.querySelector('#edel'); if (d) d.onclick = () => { L.splice(L.findIndex(y => y.id === id), 1); saveCfg(); closeSheet(); people(); };
  });
}

// ---------- استوديو التصميم: تصاميم إعلامية فوق صور النشاط ----------
// الاستوديو ملف مستقل (studio.html) يعمل في إطار مخفي، ويُعرض كاملاً عند «التعديل المتقدم».
const pics = e => e.photos.concat(e.designs || []);
let studioP = null, studioEl = null, studioOpen = null;
function studio() {
  if (studioP) return studioP;
  studioEl = document.createElement('iframe'); studioEl.className = 'studio'; studioEl.title = 'استوديو التصميم';
  if (window.STUDIO_HTML) studioEl.srcdoc = STUDIO_HTML; else studioEl.src = 'studio.html';
  document.body.appendChild(studioEl);
  return studioP = new Promise((res, rej) => { studioEl.onload = () => { const w = studioEl.contentWindow, t0 = Date.now();
    (function wait() { if (w.YWS) w.YWS.ready.then(() => res(w.YWS)); else if (Date.now() - t0 > 20000) rej(new Error('تعذر تشغيل الاستوديو')); else setTimeout(wait, 60); })(); }; });
}
window.studioDeliver = (name, blob) => deliver(name, blob, blob.type || 'application/octet-stream').catch(e => toast('تعذر الحفظ: ' + e.message, 4000));
function studioPhone() { // واجهة الاستوديو الكاملة مصممة للكمبيوتر، فلا تُفتح في الهاتف إلا عند الإصرار
  const s = sheet(`<h3>🎨 استوديو التصميم</h3><p>تصاميم الأنشطة تجدها في شاشة الهاتف المبسطة: افتح أي نشاط واضغط <b>🎨 تصميم إعلامي</b>، وفيها القوالب والنصوص والألوان وصفحة A4.</p>
    <p class="mut">أما <b>بطاقات الطلاب</b> و<b>نشرة الأسماء</b> ففيها أدوات كثيرة تحتاج شاشة كبيرة، فاستخدمها من نسخة الكمبيوتر.</p>
    <a class="btn pri w" href="#/list">📋 اختر نشاطاً لتصميمه</a><button class="btn w" id="stuAny">فتح الواجهة الكاملة رغم ذلك</button>`);
  s.querySelector('a').onclick = closeSheet; s.querySelector('#stuAny').onclick = () => { closeSheet(); openStudio(); };
}
async function openStudio() {
  await studio(); studioEl.classList.add('on');
  const x = document.createElement('button'); x.className = 'stx'; x.textContent = '✕ رجوع'; document.body.appendChild(x);
  return new Promise(res => { studioOpen = () => { studioEl.classList.remove('on'); x.remove(); studioOpen = null; res(); }; x.onclick = studioOpen; });
}
async function keepDesigns(e, files) { // نسخة مصغرة من التصاميم تُحفظ مع النشاط وتدخل في ملف الإنجازات
  const ids = [];
  for (const f of files) { const id = uid('d'), u = await shrink(f.blob); await putPhoto(id, u); photoCache.set(id, u); ids.push(id); }
  for (const p of e.designs || []) await delPhoto(p);
  e.designs = ids; e.updated = new Date().toISOString(); await putEntry(e); odSoon();
}
async function design(id) {
  const e = E.find(x => x.id === id); if (!e) { location.hash = '#/list'; return; }
  setHead('🎨 تصميم إعلامي', true);
  if (!e.photos.length) { V().innerHTML = `<div class="empty"><div class="e">🖼️</div><p>أضف صوراً لهذا النشاط أولاً، ثم صمّم عليها.</p><a class="btn pri" href="#/edit/${e.id}">✏️ إضافة صور</a></div>`; return; }
  V().innerHTML = '<div class="empty"><div class="e">🎨</div><p>جارٍ تجهيز التصاميم…</p></div>';
  const here = location.hash; let Y, sel = e.photos.slice();
  const data = async () => ({ title: e.title, date: e.date, place: e.place || CFG.school.ar2, school: CFG.school.ar2, team: (CFG.profile || 'edtech') === 'edtech' ? '' : `تنفيذ: ${S.name || jobTitle()}`, logo: await asset('emblem.jpg'), photos: await Promise.all(sel.map(photo)) });
  try { Y = await studio(); await Y.load(await data()); }
  catch (err) { V().innerHTML = `<div class="alert">${esc(err.message || err)}</div>`; return; }
  if (location.hash !== here) return;
  let i = 0, md = S.dmode || 'single', tab = ''; Y.setMode(md);
  const T = Y.templates();
  V().innerHTML = `<div class="seg"><button data-m="single">🖼️ صور للنشر</button><button data-m="a4">📄 صفحة A4</button></div>
  <div class="dtop"><div class="dsv"><img id="dimg" alt=""><button class="dnav" id="dprev" aria-label="السابق">›</button><button class="dnav" id="dnext" aria-label="التالي">‹</button></div>
  <p class="mut" id="dcnt" style="text-align:center;margin:4px 0 0"></p></div>
  <div class="dtabs" id="dtabs"><button data-t="tpl">🧩 القالب</button><button data-t="txt">✏️ النصوص</button><button data-t="clr">🎨 الألوان</button><button data-t="page" class="a4only">📐 الصفحة</button><button data-t="pics">🖼️ الصور</button></div>
  <div id="dpane"></div>
  ${NATIVE ? '' : '<button class="btn w" id="adv" style="margin-top:14px">🧰 الواجهة الكاملة للاستوديو</button>'}
  <p class="hint">ما تغيّره من ألوان وخطوط يبقى للتصاميم القادمة.</p>
  <div class="save"><button class="btn soft" id="dsave">💾 حفظ</button><button class="btn pri" id="dsend">📤 إرسال</button></div>`;
  let st = null; const soon = () => { clearTimeout(st); st = setTimeout(show, 150); };
  function show() { const n = Y.count(); i = Math.max(0, Math.min(i, n - 1)); $('#dimg').src = Y.preview(i, 1000);
    $('#dcnt').textContent = n > 1 ? `${md === 'a4' ? 'صفحة' : 'صورة'} ${i + 1} من ${n} (اسحب للتنقل)` : '';
    $('#dprev').classList.toggle('hidden', i === 0); $('#dnext').classList.toggle('hidden', i >= n - 1);
    V().querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === md));
    V().querySelectorAll('.tpl').forEach(b => b.classList.toggle('on', b.dataset.t === Y.current()));
    $('#dtabs').classList.toggle('isa4', md === 'a4'); }
  // حقول الاستوديو تُعرض بعناصر الهاتف وتُغيّر بالمعرّف نفسه
  const fld = (id, label, type = 'text') => { const v = Y.get(id); if (v === null) return '';
    if (type === 'check') return `<label class="ck"><input type="checkbox" data-f="${id}" ${v ? 'checked' : ''}> ${label}</label>`;
    if (type === 'select') return `<label class="f">${label}</label><select data-f="${id}">${Y.options(id).map(o => `<option value="${esc(o.v)}" ${o.v === v ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`;
    if (type === 'color') return `<label class="clr"><input type="color" data-f="${id}" value="${esc(v)}"><span>${label}</span></label>`;
    if (type === 'range') return `<label class="f">${label}</label><input type="range" data-f="${id}" value="${esc(v)}" ${id === 'bgOpacity' ? 'min="35" max="100"' : 'min="0" max="10" step="0.5"'}>`;
    return `<label class="f">${label}</label><input type="${type}" data-f="${id}" value="${esc(v)}">`; };
  const pane = () => {
    V().querySelectorAll('#dtabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    const P = $('#dpane'); if (!tab) { P.innerHTML = ''; return; }
    if (tab === 'tpl') P.innerHTML = `<div class="tpls">${T.map(t => `<button class="tpl" data-t="${t.id}"><img alt=""><span>${esc(t.name)}</span></button>`).join('')}</div>`;
    if (tab === 'txt') P.innerHTML = `<div class="card">${fld('eventTitle', 'العنوان')}${fld('eventDate', 'التاريخ', 'date')}${fld('eventLocation', 'المكان')}${fld('eventTeam', 'الجهة المنفذة')}${fld('eventTag', 'وسم المادة أو المناسبة')}
      ${md === 'a4' ? fld('a4School', 'اسم المدرسة في الترويسة') : fld('extraText', 'نص إضافي (مثل: تحت رعاية…)') + fld('extraShape', 'شكل خلفية النص الإضافي', 'select')}</div>`;
    if (tab === 'clr') P.innerHTML = `<div class="card"><div class="clrs">${fld('bgColor', 'الخلفية', 'color')}${fld('titleColor', 'العنوان', 'color')}${fld('subTextColor', 'النصوص', 'color')}${fld('graphicColor', 'الزخارف', 'color')}</div>
      ${fld('bgOpacity', 'شفافية الخلفية', 'range')}${fld('fontHead', 'خط العناوين', 'select')}${fld('fontBody', 'خط النصوص', 'select')}${fld('applyPalette', 'ألوان القالب تتغير مع تغيير القالب', 'check')}</div>`;
    if (tab === 'page') P.innerHTML = `<div class="card"><label class="f">الاتجاه</label><div class="seg"><button data-o="port">📄 عمودية</button><button data-o="land">📃 أفقية</button></div>
      <label class="f">عدد الصور في الصفحة</label><div class="chips">${Y.counts().map(n => `<button class="chip ${Y.perPage() === n ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div>
      <label class="f">شكل الصفحة</label><div class="tpls">${Y.pageStyles().map(x => `<button class="tpl" data-s="${x.id}"><img alt=""><span>${esc(x.name)}</span></button>`).join('')}</div>
      ${fld('a4Header', 'ترويسة بالعنوان والتاريخ والمكان', 'check')}${fld('a4Footer', 'تذييل باسم الجهة المنفذة', 'check')}${fld('a4Frame', 'إطار حول الصفحة', 'check')}${fld('a4Design', 'تصميم القالب فوق كل صورة', 'check')}${fld('a4Gap', 'المسافة بين الصور', 'range')}</div>`;
    if (tab === 'pics') { P.innerHTML = `<p class="hint" style="margin-top:0">اضغط صورة لإخفائها من التصميم أو إظهارها، و⭐ لجعلها الأولى.</p><div class="thumbs" id="dpics"></div>`; drawPics(); }
    P.querySelectorAll('[data-f]').forEach(el => el[el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'color' || el.type === 'date' ? 'onchange' : 'oninput'] = () => {
      Y.set(el.dataset.f, el.type === 'checkbox' ? el.checked : el.value); soon(); });
    P.querySelectorAll('.tpl[data-t]').forEach(b => b.onclick = () => { Y.setTpl(b.dataset.t); show(); });
    P.querySelectorAll('[data-o]').forEach(b => { b.classList.toggle('on', Y.get('a4Orient') === b.dataset.o); b.onclick = () => { Y.set('a4Orient', b.dataset.o); i = 0; show(); pane(); }; });
    P.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { Y.setPerPage(+b.dataset.n); i = 0; show(); pane(); });
    P.querySelectorAll('.tpl[data-s]').forEach(b => { b.classList.toggle('on', Y.get('a4Style') === b.dataset.s); b.onclick = () => { Y.set('a4Style', b.dataset.s); show(); P.querySelectorAll('.tpl[data-s]').forEach(x => x.classList.toggle('on', x === b)); }; });
    thumbs(P);
  };
  async function drawPics() {
    let h = ''; for (const p of e.photos) h += `<div data-p="${p}" class="pick ${sel.includes(p) ? '' : 'out'}"><img src="${await photo(p)}" alt="">${sel[0] === p ? '<span class="bdg">⭐ الأولى</span>' : sel.includes(p) ? `<button data-first="${p}" aria-label="اجعلها الأولى">⭐</button>` : ''}</div>`;
    const box = $('#dpics'); if (!box) return; box.innerHTML = h;
    const reload = async () => { await Y.load(await data()); i = 0; show(); drawPics(); };
    box.querySelectorAll('[data-p]').forEach(d => d.onclick = ev => { const p = d.dataset.p;
      if (ev.target.closest('[data-first]')) sel = [p, ...sel.filter(x => x !== p)];
      else if (sel.includes(p)) { if (sel.length === 1) { toast('يجب أن تبقى صورة واحدة على الأقل'); return; } sel = sel.filter(x => x !== p); }
      else sel = e.photos.filter(x => sel.includes(x) || x === p);
      reload(); });
  }
  const thumbs = async P => { for (const b of P.querySelectorAll('.tpl')) { if (location.hash !== here || !document.body.contains(b)) return;
    b.querySelector('img').src = b.dataset.t ? Y.thumb(b.dataset.t, 260) : Y.styleThumb(b.dataset.s, 200); await new Promise(r => setTimeout(r, 0)); } };
  V().querySelectorAll('[data-m]').forEach(b => b.onclick = () => { md = b.dataset.m; S.dmode = md; saveS(); Y.setMode(md); i = 0; if (tab === 'page' && md !== 'a4') tab = 'tpl'; show(); pane(); });
  $('#dtabs').onclick = ev => { const b = ev.target.closest('[data-t]'); if (!b) return; tab = tab === b.dataset.t ? '' : b.dataset.t; pane(); };
  $('#dprev').onclick = () => { i--; show(); }; $('#dnext').onclick = () => { i++; show(); };
  let x0 = null; const dv = V().querySelector('.dsv');
  dv.addEventListener('touchstart', ev => { x0 = ev.touches[0].clientX; }, { passive: true });
  dv.addEventListener('touchend', ev => { if (x0 === null) return; const dx = ev.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) { i += dx > 0 ? 1 : -1; show(); } });
  if ($('#adv')) $('#adv').onclick = async () => { await openStudio(); show(); pane(); };
  const out = share => async () => {
    if (md === 'a4') { const f = await Y.pdf(); odEntryFile(e, 'نشرة A4 - ' + e.title + '.pdf', f.blob); await deliver(f.name, f.blob, 'application/pdf', share); return; }
    const L = await Y.images(); await keepDesigns(e, L); await deliverMany(L, share);
  };
  $('#dsave').onclick = ev => busy(ev.currentTarget, out(false));
  $('#dsend').onclick = ev => busy(ev.currentTarget, out(true));
  tab = 'tpl'; show(); pane();
}


// ---------- مجلد OneDrive ----------
// يختار المستخدم مجلداً يُزامن مع OneDrive، فيكتب فيه التطبيق التوثيق (مجلد لكل نشاط) ويقرأ منه الأسماء والخطط.
// في الكمبيوتر: مجلد داخل OneDrive (File System Access). في الهاتف: مجلد عبر Android (Storage Access Framework).
const HAS_TREE = !!(NATIVE && NATIVE.treePick), HAS_GRAPH = !!(NATIVE && NATIVE.graphLogin);
const HAS_FOLDER = HAS_TREE || (!NATIVE && 'showDirectoryPicker' in window);
const OD = Object.assign({ seen: {}, done: {}, at: '' }, JSON.parse(localStorage.getItem('yw-od') || '{}'));
const saveOD = () => localStorage.setItem('yw-od', JSON.stringify(OD));
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const OD_DOCS = 'الصور والتوثيق', OD_PLANS = 'الأسماء والخطط';
let odRoot = null, odBusy = false;
const nPath = (path, name) => JSON.stringify([...(OD.base || []), ...path.map(safeName), ...(name ? [safeName(name)] : [])]);
async function odHandle(prompt) { // المجلد المحفوظ، بعد التأكد من الإذن (المتصفح يطلبه مرة في كل جلسة)
  if (odRoot) return odRoot;
  if (!HAS_FOLDER) return null;
  if (OD.mode === 'graph') return HAS_GRAPH && NATIVE.graphSignedIn() ? (odRoot = { graph: true, name: 'OneDrive ← ' + OD.gfolder }) : null;
  if (HAS_TREE) { const n = NATIVE.treeName(); return n ? (odRoot = { native: true, name: n }) : null; }
  const h = await tx('kv', 'readonly', s => s.get('od')); if (!h) return null;
  let p = await h.queryPermission({ mode: 'readwrite' });
  if (p !== 'granted' && prompt) p = await h.requestPermission({ mode: 'readwrite' });
  return p === 'granted' ? (odRoot = h) : null;
}
window.onGraphLogin = err => { if (!err) graphDone(); else toast('تعذر الدخول: ' + err, 7000); };
async function graphDone() { // بعد نجاح الدخول: يصبح OneDrive هو المجلد، وتبدأ المزامنة
  OD.mode = 'graph'; OD.seen = {}; OD.done = {}; OD.peopleTpl = 0; saveOD(); odRoot = null;
  toast('✅ تم الدخول. أجهّز مجلد OneDrive…', 3000);
  try { odReport(await odSync(true)); } catch (e) { toast(e.message, 5000); }
  if (location.hash === '#/settings') settings();
}
function graphLogin() {
  const G = S.graph || {};
  const s = sheet(`<h3>🔑 الدخول بحساب المدرسة (OneDrive)</h3><p class="hint" style="margin-top:0">يرفع التطبيق التوثيق إلى OneDrive مباشرة ويقرأ منه الأسماء والخطط. يحتاج مرة واحدة تطبيقاً مسجلاً في Microsoft Entra (الخطوات في ❓ المساعدة).</p>
    <label class="f">معرّف التطبيق (Application / client ID)</label><input type="text" id="gc" dir="ltr" value="${esc(G.client || '')}" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx">
    <label class="f">معرّف الدليل (Directory / tenant ID)</label><input type="text" id="gt" dir="ltr" value="${esc(G.tenant || '')}" placeholder="اتركه فارغاً إن كان التطبيق لكل المؤسسات">
    <label class="f">المجلد في OneDrive</label><input type="text" id="gf" value="${esc(OD.gfolder || 'يومياتي')}">
    <p class="hint">يُنشأ إن لم يكن موجوداً. يمكن كتابة مسار مثل: المدرسة/يومياتي</p>
    <button class="btn pri w" id="go">🔑 تسجيل الدخول</button>`);
  s.querySelector('#go').onclick = () => {
    const client = s.querySelector('#gc').value.trim(), tenant = s.querySelector('#gt').value.trim(), folder = s.querySelector('#gf').value.trim() || 'يومياتي';
    if (!/^[0-9a-f-]{36}$/i.test(client)) { toast('اكتب معرّف التطبيق كما يظهر في Microsoft Entra (36 حرفاً).', 4000); return; }
    S.graph = { client, tenant }; saveS(); OD.gfolder = folder; saveOD();
    closeSheet(); toast('يفتح المتصفح لتسجيل الدخول، ثم يعود إلى التطبيق.', 3500);
    NATIVE.graphLogin(client, tenant);
  };
}
let treeWait = null;
window.onTreePicked = name => { if (treeWait) { treeWait(name); treeWait = null; } };
async function odPick() {
  if (HAS_TREE) {
    const name = await new Promise(res => { treeWait = res; NATIVE.treePick(); });
    if (!name) { const e = new Error('cancel'); e.name = 'AbortError'; throw e; }
    odRoot = { native: true, name }; OD.base = name === 'يومياتي' ? [] : ['يومياتي']; OD.mode = 'tree';
  } else {
    let h = await window.showDirectoryPicker({ id: 'yawmiyati', mode: 'readwrite' });
    if (h.name !== 'يومياتي') h = await h.getDirectoryHandle('يومياتي', { create: true });
    await tx('kv', 'readwrite', s => s.put(h, 'od')); odRoot = h; OD.base = [];
  }
  OD.seen = {}; OD.done = {}; OD.peopleTpl = 0; saveOD();
  return odSync();
}
// OneDrive مباشرة (Microsoft Graph): نفس المسارات داخل مجلد في OneDrive
const GRAPH = 'https://graph.microsoft.com/v1.0/me/drive/root:/';
const gPath = (path, name) => [...String(OD.gfolder || 'يومياتي').split('/').map(x => x.trim()).filter(Boolean), ...path.map(safeName), ...(name ? [safeName(name)] : [])].map(encodeURIComponent).join('/');
async function gfetch(url, opt = {}) {
  const t = NATIVE.graphToken(); if (!t) throw new Error('انتهى تسجيل الدخول بحساب Microsoft. سجّل الدخول من جديد من ⚙️ الإعدادات.');
  return fetch(url, Object.assign({}, opt, { headers: Object.assign({ Authorization: 'Bearer ' + t }, opt.headers || {}) }));
}
async function odDir(path, create = true) { let d = odRoot; for (const p of path) d = await d.getDirectoryHandle(safeName(p), { create }); return d; }
// كتابة ملف في مسار (تُنشأ المجلدات الناقصة)، ويعيد وقت تعديله
async function odWrite(path, name, blob) {
  if (odRoot.graph) {
    const r = await gfetch(GRAPH + gPath(path, name) + ':/content', { method: 'PUT', body: blob, headers: { 'Content-Type': blob.type || 'application/octet-stream' } });
    if (!r.ok) throw new Error('تعذر الرفع إلى OneDrive (' + r.status + ')');
    const j = await r.json(); return { name: j.name, lastModified: Date.parse(j.lastModifiedDateTime) || Date.now() };
  }
  if (odRoot.native) {
    if (!NATIVE.treeWrite(nPath(path, name), await blobB64(blob), blob.type || 'application/octet-stream')) throw new Error('تعذرت الكتابة في المجلد');
    const f = JSON.parse(NATIVE.treeList(nPath(path))).find(x => x.n === safeName(name)); return { name: safeName(name), lastModified: f ? f.m : Date.now() };
  }
  const f = await (await odDir(path)).getFileHandle(safeName(name), { create: true }); const w = await f.createWritable(); await w.write(blob); await w.close(); return f.getFile();
}
// ملفات مجلد (دون إنشائه): الاسم ووقت التعديل، والمحتوى عند الطلب فقط
async function odFiles(path, re) {
  if (odRoot.graph) {
    const r = await gfetch(GRAPH + gPath(path) + ':/children?$select=name,file,lastModifiedDateTime&$top=999');
    if (r.status === 404) return []; if (!r.ok) throw new Error('تعذرت القراءة من OneDrive (' + r.status + ')');
    return (await r.json()).value.filter(x => x.file && re.test(x.name)).map(x => ({ name: x.name, lastModified: Date.parse(x.lastModifiedDateTime),
      get: async () => { // رابط التنزيل المؤقت يُطلب بلا مفتاح (أسلم من إعادة التوجيه مع CORS)
        const m = await gfetch(GRAPH + gPath(path, x.name)); const u = m.ok && (await m.json())['@microsoft.graph.downloadUrl'];
        const c = u && await fetch(u); if (!c || !c.ok) throw new Error('تعذرت القراءة'); return new File([await c.blob()], x.name); } }));
  }
  if (odRoot.native) return JSON.parse(NATIVE.treeList(nPath(path))).filter(x => !x.d && re.test(x.n)).map(x => ({ name: x.n, lastModified: x.m,
    get: async () => { const b = NATIVE.treeRead(nPath(path, x.n)); if (!b) throw new Error('تعذرت القراءة'); return new File([b64bytes('data:;base64,' + b)], x.n); } }));
  let d; try { d = await odDir(path, false); } catch (e) { return []; }
  const out = []; for await (const [n, h] of d.entries()) if (h.kind === 'file' && re.test(n)) { const f = await h.getFile(); out.push({ name: n, lastModified: f.lastModified, get: async () => f }); }
  return out;
}
async function odRemove(path) {
  if (odRoot.graph) { try { await gfetch(GRAPH + gPath(path), { method: 'DELETE' }); } catch (e) {} return; }
  if (odRoot.native) { NATIVE.treeRemove(nPath(path)); return; }
  try { const d = await odDir(path.slice(0, -1), false); await d.removeEntry(safeName(path[path.length - 1]), { recursive: true }); } catch (e) {}
}
function odCopy(name, blob) { if (odRoot) odWrite(['التقارير'], name, blob).catch(e => console.warn(e)); }
const entryPath = e => [OD_DOCS, `${e.date} - ${e.title}`]; // مجلد لكل نشاط: صوره، وملف التوثيق، ونشراته الإعلامية
function odEntryFile(e, name, blob) { if (odRoot) odWrite(entryPath(e), name, blob).catch(err => console.warn(err)); }
const dataBlob = u => new Blob([b64bytes(u)], { type: 'image/jpeg' });
async function odSync(prompt = true) {
  if (odBusy || !(await odHandle(prompt))) return null;
  odBusy = true; const got = [];
  try {
    // 1) الأسماء والتصنيفات والخطط: أي ملف Excel جديد أو معدَّل (والمجلد القديم «الخطط» إن وُجد)
    const xl = n => new Blob([XLSX.write(n ? CfgXlsx.toWorkbook(CFG, true) : CfgXlsx.toWorkbook(CFG), { bookType: 'xlsx', type: 'array' })], { type: XLSX_MIME });
    const plans = (await odFiles([OD_PLANS], /\.xlsx$/i)).map(f => [OD_PLANS, f]).concat((await odFiles(['الخطط'], /\.xlsx$/i)).map(f => ['الخطط', f]));
    if (!plans.length) { const f = await odWrite([OD_PLANS], 'إعدادات وخطط يومياتي.xlsx', xl(false)); OD.seen[OD_PLANS + '/' + f.name] = f.lastModified; }
    if (!OD.peopleTpl) { const f = await odWrite([OD_PLANS], 'المعلمون والطلبة والفرق.xlsx', xl(true)); OD.seen[OD_PLANS + '/' + f.name] = f.lastModified; OD.peopleTpl = 1; saveOD(); }
    for (const [dir, f] of plans) { const k = dir + '/' + f.name; if ((OD.seen[k] || 0) >= f.lastModified || f.name.startsWith('~$')) continue;
      try { const r = CfgXlsx.fromWorkbook(XLSX.read(await (await f.get()).arrayBuffer(), { type: 'array' }), CFG); if (r.summary.length) { CFG = r.cfg; saveCfg(); got.push(`من «${f.name}»: ${r.summary.join('، ')}`); } } catch (e) { got.push(`تعذرت قراءة «${f.name}»`); }
      OD.seen[k] = f.lastModified; }
    // 2) ملفات النقل (من الجهاز الآخر)
    for (const f of await odFiles(['من الهاتف'], /\.json$/i)) { const k = 'من الهاتف/' + f.name; if ((OD.seen[k] || 0) >= f.lastModified) continue;
      try { const n = E.length; await importBundle(await f.get(), true); got.push(`ملف النقل «${f.name}»${E.length !== n ? ` (${E.length - n} نشاطاً جديداً)` : ''}`); } catch (e) { got.push(`تعذر دمج «${f.name}»`); }
      OD.seen[k] = f.lastModified; }
    // 3) التوثيق: مجلد لكل نشاط فيه صوره ونشراته الإعلامية وملف Word، ويُحدَّث عند تعديله
    let n = 0;
    for (const e of E) { const pth = entryPath(e), key = pth.join('/'), was = OD.done[e.id];
      if (was && was.u === stamp(e) && was.p === key) continue;
      if (was && was.p !== key) await odRemove(was.p.split('/'));
      for (const [j, p] of e.photos.entries()) await odWrite(pth, `صورة ${pad(j + 1)}.jpg`, dataBlob(await photo(p)));
      for (const [j, p] of (e.designs || []).entries()) await odWrite(pth, `نشرة إعلامية ${pad(j + 1)}.jpg`, dataBlob(await photo(p)));
      await odWrite(pth, `توثيق - ${e.title}.docx`, await buildDoc(eventDoc(e)));
      OD.done[e.id] = { u: stamp(e), p: key }; n++; saveOD(); }
    for (const id of Object.keys(OD.done)) if (!E.some(e => e.id === id)) { await odRemove(OD.done[id].p.split('/')); delete OD.done[id]; }
    if (n) got.push(`${n} نشاطاً كُتب في مجلد «${OD_DOCS}»`);
    OD.at = new Date().toISOString(); saveOD();
  } finally { odBusy = false; }
  return got;
}
function odReport(got) { if (!got) return; toast(got.length ? '☁️ ' + got.join(' · ') : '☁️ المجلد محدّث، لا جديد.', got.length ? 6000 : 2600); }
async function odNow() { const g = await odSync(true); if (!g) { toast('لم يُسمح بالوصول إلى المجلد. اختره من جديد من ⚙️ الإعدادات.', 4500); return; } odReport(g); if (location.hash === '' || location.hash === '#/') route(); }
let odTimer = null;
const odSoon = () => { if (!odRoot) return; clearTimeout(odTimer); odTimer = setTimeout(() => odSync(false).catch(e => console.warn(e)), 1500); };

// ---------- التنقل ----------
async function route() {
  const h = location.hash.replace(/^#/, '') || '/', [path, qs] = h.split('?'), parts = path.split('/').filter(Boolean);
  const r = parts[0] || 'home';
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.dataset.r === r || (r === 'home' && a.dataset.r === 'home')));
  const edit = r === 'new' || r === 'edit' || r === 'design';
  $('#nav').classList.toggle('hidden', edit);
  closeSheet(); if (pvClose) pvClose(); if (studioOpen) studioOpen(); window.scrollTo(0, 0);
  if (r === 'list') await list();
  else if (r === 'new') await form();
  else if (r === 'edit') await form(parts[1]);
  else if (r === 'e') await view(parts[1], qs === 'new');
  else if (r === 'reports') reports();
  else if (r === 'inbox') await inbox();
  else if (r === 'help') help();
  else if (r === 'settings') settings();
  else if (r === 'config') config();
  else if (r === 'design') await design(parts[1]);
  else if (r === 'people') people();
  else await home();
}
// زر الرجوع في أندرويد: يغلق النافذة المنبثقة أولاً، ثم يرجع للصفحة السابقة
window.goBack = () => {
  if (sheetClose) { closeSheet(); return true; }
  if (studioOpen) { studioOpen(); return true; }
  if (pvClose) { pvClose(); return true; }
  const h = location.hash || '#/';
  if (h === '#/' || h === '#') return false;
  if (history.length > 1) history.back(); else location.hash = '#/';
  return true;
};
window.openNew = () => { location.hash = '#/new'; };
$('#back').onclick = () => { if (!window.goBack()) location.hash = '#/'; };
$('#gear').onclick = () => { location.hash = '#/settings'; };
$('#ppl').onclick = () => { location.hash = '#/people'; };
window.addEventListener('hashchange', route);

(async () => {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  E = await tx('entries', 'readonly', s => s.getAll()) || [];
  syncNative(); syncScanPrefs();
  await route();
  if (HAS_FOLDER) odSync(false).then(g => { if (g) { odReport(g.length ? g : null); if (['', '#/', '#'].includes(location.hash)) route(); } }).catch(e => console.warn(e));
  if (!S.onboarded) welcome(false);
  if (!NATIVE && isSecureContext && location.protocol !== 'file:' && 'serviceWorker' in navigator && window.YW_WEB) navigator.serviceWorker.register('sw.js').catch(e => console.warn(e)); // نسخة الويب: تعمل دون إنترنت
})();

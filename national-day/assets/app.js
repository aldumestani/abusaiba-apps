// عارض موقع المسابقة: يقرأ data.json ويبني الصفحة. المعاينة من المحرر: ?preview=1 (تُقرأ من localStorage)
(async () => {
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ico = k => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[k] || ICONS.star}</svg>`;
const MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAY = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const dt = s => new Date(s + ':00+03:00');
const fmt = s => { const d = new Date(dt(s).getTime() + 3 * 3600e3); return `${DAY[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
const short = s => fmt(s).split(' ').slice(1).join(' ');

const preview = new URLSearchParams(location.search).has('preview');
let DATA;
try { DATA = preview && localStorage.ndPreview ? JSON.parse(localStorage.ndPreview) : await fetch('data.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => window.ND_DEFAULT); if (!DATA) throw 0; }
catch (e) { $('#app').innerHTML = '<section><div class="wrap"><p class="lead">تعذّر تحميل بيانات المسابقة.</p></div></section>'; return; }
const T = DATA.tracks;
const byId = Object.fromEntries(T.map(t => [t.id, t]));
$('#foot').innerHTML = `${esc(DATA.school)} · بالتعاون مع فريق ${esc(DATA.team)}<br>العيد الوطني المجيد`;
if (preview) document.body.insertAdjacentHTML('afterbegin', '<div style="position:fixed;bottom:14px;left:14px;z-index:9;background:#f6c560;color:#3b2300;font-weight:800;padding:8px 14px;border-radius:30px">معاينة – لم تُنشر بعد</div>');

function phase(t, now = new Date()) {
  if (t.regStart && now < dt(t.regStart)) return { k: 'soon', label: 'قريبًا', to: t.regStart, toLabel: 'يفتح التسجيل بعد' };
  if (t.regEnd && now <= dt(t.regEnd)) return { k: 'open', label: 'التسجيل مفتوح', to: t.regEnd, toLabel: 'ينتهي التسجيل بعد' };
  if (now < dt(t.start)) return { k: 'soon', label: t.live ? 'حضوري يوم الاحتفال' : 'قريبًا', to: t.start, toLabel: t.live ? 'تبدأ المنافسة بعد' : 'يبدأ بعد' };
  if (now <= dt(t.end)) return { k: t.live ? 'live' : (t.regEnd ? 'work' : 'open'), label: t.live ? 'المنافسة جارية' : (t.regEnd ? 'مرحلة التنفيذ والتسليم' : 'مفتوح الآن'), to: t.end, toLabel: 'آخر موعد بعد' };
  return { k: 'done', label: 'انتهى – النتائج قريبًا', to: null };
}
const chip = t => { const p = phase(t); return `<span class="chip ${p.k}"><i></i><span>${p.label}</span></span>`; };
const media = t => t.image ? `<img src="${esc(t.image)}" alt="${esc(t.name)}" loading="lazy">` : `<span class="big">${ico(t.icon)}</span>`;
const href = t => t.page || `track.html?id=${encodeURIComponent(t.id)}`;
const back = '<path d="M15 5l-7 7 7 7"/>';

function home() {
  document.title = `${DATA.title} | مسابقة العيد الوطني`;
  const feat = byId[DATA.featured] || T[0];
  const card = (t, star) => `<a class="card reveal${star ? ' star' : ''}" href="${href(t)}" style="--c:${t.color}">
  <div class="im">${chip(t)}${media(t)}</div><div class="bd"><h3>${esc(t.name)}</h3><div class="tool">${esc(t.tool)}</div><p>${esc(t.brief)}</p>
  ${t.star ? `<div class="ribbon">${ico('medal')}<span>${esc(t.star)}</span></div>` : ''}
  <div class="meta" style="margin-top:12px">${t.scope === 'schools' ? '<span style="background:#c2255c;border-color:#c2255c;color:#fff">🏫 على مستوى المدارس</span>' : ''}<span>${esc(t.grades)}</span><span>${t.live ? 'حضوري: ' + fmt(t.start) : 'آخر موعد: ' + fmt(t.end)}</span></div>
  <div class="go">التفاصيل والمشاركة <b><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${back}</svg></b></div></div></a>`;
  // الجدول الزمني: يتمدد تلقائيًا ليشمل كل المواعيد
  const all = T.flatMap(t => [t.regStart, t.start, t.end].filter(Boolean)).map(dt);
  const A = new Date(Math.min(...all) - 864e5), B = new Date(Math.max(...all) + 864e5);
  const pos = d => (d - A) / (B - A) * 100;
  const seg = (a, b, cls, label) => { const w = Math.max(pos(dt(b)) - pos(dt(a)), 2.2); return `<div class="seg ${cls}" style="right:${pos(dt(a)).toFixed(2)}%;width:${w.toFixed(2)}%" title="${fmt(a)} – ${fmt(b)}">${w < 5 ? '' : w < 12 ? label.split(' ')[0] : label}</div>`; };
  const ticks = []; for (let d = new Date(A.getTime() + 864e5); d < B; d = new Date(d.getTime() + 7 * 864e5)) ticks.push(d);
  const tick = d => { const x = new Date(d.getTime() + 3 * 3600e3); return `<span style="right:${pos(d)}%">${x.getUTCDate()} ${MON[x.getUTCMonth()]}</span>`; };
  const now = new Date(), inRange = now > A && now < B;
  const nowMark = (lab) => inRange ? `<i class="now${lab ? '' : ' nolab'}" style="right:${pos(now)}%"></i>` : '';
  const rows = T.map(t => {
    let s = '';
    if (t.regStart && t.regEnd) s += seg(t.regStart, t.regEnd, 'r', 'تسجيل');
    if (t.live) s += seg(t.start, t.end, 'w', '★');
    else { const from = t.regEnd && dt(t.regEnd) > dt(t.start) ? t.regEnd : t.start; s += seg(from, t.end, 'w', t.regEnd ? 'تنفيذ وتسليم' : 'مفتوح'); }
    // على الجوال: المواعيد نصًّا بدل الشريط
    const md = t.live ? `<span class="w">★ حضوري: ${short(t.start)}</span>` : `${t.regStart && t.regEnd ? `<span class="r">التسجيل: ${short(t.regStart)} – ${short(t.regEnd)}</span>` : ''}<span class="w">التسليم حتى ${short(t.end)}</span>`;
    return `<div class="row" style="--c:${t.color}"><a class="nm" href="${href(t)}">${ico(t.icon)}${esc(t.name)}</a><div class="bar">${s}${nowMark(false)}</div><div class="mdates">${md}</div></div>`;
  }).join('');
  const first = T.map(t => t.regStart || t.start).sort()[0], last = T.map(t => t.end).sort().slice(-1)[0];
  $('#app').innerHTML = `
<header class="hero${DATA.heroImage ? ' photo' : ''}">${DATA.heroImage ? `<div class="bg" style="background-image:url('${esc(DATA.heroImage)}')"></div>` : '<div class="bg art"></div>'}<div class="shade"></div><div class="wrap"><div class="in reveal">
<span class="kick">🇧🇭 ${esc(DATA.subtitle)}</span><h1 class="t">${esc(DATA.title)}</h1><p class="s">${esc(DATA.intro)}</p>
<a class="cta" href="#tracks">اختر مسابقتك ${ico('star')}</a></div></div></header>
<section id="tracks"><div class="wrap"><h2 class="h reveal">المسابقات</h2>
<p class="lead reveal">لكل مسابقة صفحة فيها المطلوب وخطوات المشاركة ومعايير التحكيم والاستمارة.</p>
<div class="grid">${card(feat, true)}${T.filter(t => t !== feat).map(t => card(t)).join('')}</div></div></section>
<section id="schedule"><div class="wrap"><h2 class="h reveal">الجدول <span>الزمني</span></h2>
<p class="lead reveal">من ${short(first)} إلى ${short(last)}.</p>
<div class="tl reveal"><div class="rows"><div class="axis"><div></div><div class="ticks">${ticks.map(tick).join('')}${nowMark(true)}</div></div>${rows}</div>
<div class="legend"><span><i style="border:1px dashed #fff;background:rgba(255,255,255,.2)"></i>التسجيل</span><span><i style="background:linear-gradient(90deg,#e0182d,#f6c560)"></i>التنفيذ والتسليم</span><span><i style="background:#f6c560;width:3px"></i>اليوم</span></div></div></div></section>`;
}

// استمارة بتصميم الموقع: تُرسل إلى formEndpoint (Power Automate) إن وُجد
function formHtml(t, kind) {
  if (!DATA.formEndpoint || !t.fields || !t.fields.length) return '';
  return `<div class="fbox reveal" style="--c:${t.color}" id="f"><h3>${kind === 'reg' ? 'استمارة التسجيل' : 'استمارة المشاركة'}</h3>
  <form>${t.fields.map((f, i) => `<div class="fd"><label for="f${i}">${esc(f)}</label>${/رابط/.test(f) ? `<input id="f${i}" name="${esc(f)}" type="url" dir="ltr" required>` : `<input id="f${i}" name="${esc(f)}" required>`}</div>`).join('')}
  <button class="cta" type="submit" style="margin-top:18px;width:100%;justify-content:center">إرسال</button><div class="err"></div></form>
  <div class="ok"><b>تم الإرسال ✔</b>شكرًا لك، وصلت مشاركتك.</div></div>`;
}
function wireForm(t, kind) {
  const box = $('#f'); if (!box) return;
  box.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const f = e.target, err = box.querySelector('.err'), b = f.querySelector('button');
    const answers = Object.fromEntries(new FormData(f)); b.disabled = true; err.textContent = '';
    try {
      const r = await fetch(DATA.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ competition: t.name, competitionId: t.id, stage: kind, submittedAt: new Date().toISOString(), answers }) });
      if (!r.ok) throw new Error(r.status); box.classList.add('sent');
    } catch (x) { err.textContent = 'تعذّر الإرسال، حاول مرة أخرى أو استخدم الزر أعلى الصفحة.'; b.disabled = false; }
  };
}

function track(id) {
  const t = byId[id || new URLSearchParams(location.search).get('id')] || T[0];
  document.title = `${t.name} | ${DATA.title}`;
  const p = phase(t);
  const btn = (url, label, gold) => url ? `<a class="cta${gold ? ' gold' : ''}" href="${esc(url)}" target="_blank" rel="noopener">${label}</a>` : (DATA.formEndpoint && t.fields?.length ? `<a class="cta${gold ? ' gold' : ''}" href="#f">${label}</a>` : `<span class="cta off">${label} – الرابط قريبًا</span>`);
  let action = '', kind = '';
  if (p.k === 'open') { kind = t.regEnd ? 'reg' : 'submit'; action = t.regEnd ? btn(t.registerUrl, 'سجّل الآن') : btn(t.submitUrl, t.submitLabel || 'شارك الآن'); }
  else if (p.k === 'work') { kind = 'submit'; action = btn(t.submitUrl, 'أرسل عملك', true); }
  else if (p.k === 'live') action = '<span class="cta gold">المنافسة جارية الآن في مختبر الحاسوب</span>';
  else if (p.k === 'soon') action = t.live && t.regEnd && new Date() > dt(t.regEnd) ? '<span class="cta off">انتهى التسجيل – نراك يوم الاحتفال</span>' : (t.regStart ? '<span class="cta ghost">ترقّب فتح التسجيل</span>' : '<span class="cta ghost">تبدأ المسابقة قريبًا</span>');
  else action = '<span class="cta off">انتهت المسابقة – شكرًا لكل المشاركين</span>';
  const upload = t.uploadUrl && (p.k === 'work' || (p.k === 'open' && !t.regEnd)) ? `<div class="up">${ico('library')}<span style="flex:1">ارفع ملف عملك (فيديو أو مشروع) في مجلد المسابقة على OneDrive، وسمِّه باسمك وصفك.</span><a class="cta gold" style="margin:0;padding:10px 18px;font-size:15px" href="${esc(t.uploadUrl)}" target="_blank" rel="noopener">رفع الملف</a></div>` : '';
  const embedUrl = (kind === 'reg' ? t.registerUrl : t.submitUrl) || '';
  const embed = /forms\.(office|cloud\.microsoft)/.test(embedUrl) ? `<div class="formbox reveal"><iframe src="${esc(embedUrl)}${embedUrl.includes('?') ? '&' : '?'}embed=true" loading="lazy"></iframe></div>` : '';
  const dates = [t.regStart && ['بداية التسجيل', fmt(t.regStart)], t.regEnd && ['نهاية التسجيل', fmt(t.regEnd)],
    [t.live ? 'يوم المنافسة' : 'البداية', fmt(t.start)], [t.live ? 'المكان' : 'آخر موعد للتسليم', t.live ? 'مختبر الحاسوب' : fmt(t.end), !t.live]].filter(Boolean);
  $('#app').innerHTML = `
<header class="hero thero${t.image ? ' photo' : ''}" style="--c:${t.color}">${t.image ? `<div class="bg" style="background-image:url('${esc(t.image)}')"></div>` : `<div class="bg art" style="background:radial-gradient(60% 70% at 25% 35%,${t.color}aa,transparent 70%),linear-gradient(160deg,#1d1450,#0f0b2b 60%)"></div>`}<div class="shade"></div><div class="wrap"><div class="in reveal">
<a class="back" href="index.html#tracks">→ كل المسابقات</a><br><span class="chip ${p.k}" style="position:static;display:inline-flex"><i></i><span>${p.label}</span></span>
${t.scope === 'schools' ? '<span class="kick" style="margin-top:10px">🏫 مسابقة على مستوى مدارس مملكة البحرين</span>' : ''}<h1 class="t" style="font-size:clamp(48px,7.5vw,92px)">${esc(t.name)}</h1><p class="s">${esc(t.brief)}</p>
${t.star ? `<div class="ribbon" style="max-width:560px;margin-top:14px">${ico('medal')}<span>${esc(t.star)}</span></div>` : ''}
<div class="cdl">${p.to ? p.toLabel : p.label}</div>${p.to ? '<div class="cd"><div><b>00</b><small>يوم</small></div><div><b>00</b><small>ساعة</small></div><div><b>00</b><small>دقيقة</small></div><div><b>00</b><small>ثانية</small></div></div>' : ''}
${action}${upload}</div></div></header>
<section style="padding-top:40px"><div class="wrap two" style="--c:${t.color}">
<div style="display:flex;flex-direction:column;gap:22px">
${kind ? formHtml(t, kind) : ''}
<div class="panel reveal"><h3>المواعيد</h3><div class="dates">${dates.map(([k, v, hot]) => `<div class="${hot ? 'hot' : ''}"><small>${k}</small><b>${v}</b></div>`).join('')}</div></div>
<div class="panel reveal"><h3>خطوات المشاركة</h3><ol class="steps">${t.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
${t.ideas?.length ? `<div class="panel reveal"><h3>${t.id === 'minecraft' ? 'معالم مقترحة' : 'أفكار مقترحة'}</h3><div class="ideas">${t.ideas.map(s => `<span>${esc(s)}</span>`).join('')}</div></div>` : ''}
${!DATA.formEndpoint ? embed : ''}
</div><div style="display:flex;flex-direction:column;gap:22px">
<div class="panel reveal"><h3>الأداة والفئة</h3><div class="meta"><span>${esc(t.tool)}</span><span>${esc(t.grades)}</span></div></div>
<div class="panel reveal"><h3>معايير التحكيم</h3><div class="crit">${t.criteria.map(([k, v]) => `<div><div class="k"><span>${esc(k)}</span><span>${v}</span></div><div class="tr"><i style="--w:${v}%"></i></div></div>`).join('')}</div></div>
<div class="panel reveal"><h3>شروط عامة</h3><ol class="steps" style="--c:#3a3560">${(t.scope === 'schools' ? (DATA.schoolRules || DATA.rules) : DATA.rules || []).map(r => `<li>${esc(r)}</li>`).join('')}</ol></div>
</div></div></section>`;
  const cd = $('.cd');
  if (cd) { const f = () => { let s = Math.max(0, Math.floor((dt(p.to) - new Date()) / 1000)); const v = [Math.floor(s / 86400), Math.floor(s % 86400 / 3600), Math.floor(s % 3600 / 60), s % 60]; cd.querySelectorAll('b').forEach((b, i) => b.textContent = String(v[i]).padStart(2, '0')); }; f(); setInterval(f, 1000); }
  wireForm(t, kind);
}

document.body.dataset.page === 'track' ? track(document.body.dataset.id) : home();

const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in-view'); io.unobserve(e.target); } }), { threshold: .15 });
document.querySelectorAll('.reveal').forEach(e => io.observe(e));
if (location.hash) setTimeout(() => document.querySelector(location.hash)?.scrollIntoView(), 50);
// لآلئ ذهبية متحركة
const c = $('#fx');
if (c && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const x = c.getContext('2d'); let w, h; const P = [];
  const rs = () => { w = c.width = innerWidth * devicePixelRatio; h = c.height = innerHeight * devicePixelRatio; }; rs(); addEventListener('resize', rs);
  for (let i = 0; i < 60; i++) P.push({ x: Math.random(), y: Math.random(), r: Math.random() * 2.2 + .6, s: Math.random() * .00025 + .00008, a: Math.random() * 7 });
  (function f() { x.clearRect(0, 0, w, h); for (const p of P) { p.y -= p.s; p.a += .02; if (p.y < -.02) p.y = 1.02; const al = .35 + .35 * Math.sin(p.a), R = p.r * 6 * devicePixelRatio;
    const g = x.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, R); g.addColorStop(0, `rgba(255,231,168,${al})`); g.addColorStop(1, 'rgba(255,231,168,0)'); x.fillStyle = g; x.beginPath(); x.arc(p.x * w, p.y * h, R, 0, 7); x.fill(); }
    requestAnimationFrame(f); })();
}
})();

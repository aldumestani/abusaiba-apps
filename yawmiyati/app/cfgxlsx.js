// قالب Excel لإعدادات يومياتي: بيانات المدرسة، التصنيفات، مجالات التمكين، أهداف الأداء، الخطط.
// يعمل في المتصفح وفي Node. يحتاج مكتبة XLSX (SheetJS).
var CfgXlsx = (function () {
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var SH = { school: 'بيانات المدرسة', areas: 'التصنيفات', domains: 'مجالات التمكين', goals: 'أهداف الأداء', plan: 'الخطة', teachers: 'المعلمون', students: 'الطلبة', teams: 'الفرق الطلابية' };
  var H = {
    areas: ['الرمز', 'الأيقونة', 'اسم التصنيف', 'رمز هدف الأداء', 'الغاية (تظهر في الوصف الرسمي)', 'كلمات مفتاحية (افصل بينها بفاصلة)'],
    domains: ['الرمز', 'اسم المجال', 'كلمات مفتاحية (افصل بينها بفاصلة)'],
    goals: ['الرمز', 'الاسم المختصر', 'الاسم الكامل كما في استمارة التقييم'],
    teachers: ['الرقم الشخصي', 'الاسم (رباعي)', 'البريد الإلكتروني', 'التخصص / الوظيفة'],
    students: ['الرقم الشخصي', 'الاسم', 'الصف (مثل 4/2)', 'البريد الإلكتروني', 'الفرق (افصل بينها بفاصلة)'],
    teams: ['اسم الفريق', 'الوصف أو المشرف'],
    plan: ['العام الدراسي', 'رقم المشروع', 'اسم المشروع', 'رمز مجال التمكين', 'رمز التصنيف', 'النشاط', 'الأشهر', 'رمز النشاط (اتركه فارغاً للجديد)'],
  };
  var SCHOOL = [['ar1', 'سطر الإدارة بالعربية'], ['ar2', 'اسم المدرسة بالعربية'], ['en1', 'سطر الإدارة بالإنجليزية'], ['en2', 'اسم المدرسة بالإنجليزية'],
    ['job', 'المسمى الوظيفي للموظف'], ['supTitle', 'مسمى المسؤول المباشر في خانة التوقيع'],
    ['domainLabel', 'اسم المجال في النماذج (اتركه فارغاً إن لم تستخدم المجالات)'], ['program', 'اسم البرنامج في التقرير الختامي (اختياري)']];
  var HELP = [
    ['قالب إعدادات تطبيق «يومياتي»'], [''],
    ['1. عدّل الأوراق التي تحتاجها فقط، واترك الباقي كما هو. ورقة غير موجودة لا تُغيّر شيئاً.'],
    ['2. الرمز يربط الأوراق ببعضها: مثلاً رمز هدف الأداء في ورقة التصنيفات يجب أن يكون موجوداً في ورقة أهداف الأداء.'],
    ['3. لإضافة تصنيف أو مجال جديد أضف سطراً واكتب له رمزاً قصيراً جديداً (حروف إنجليزية أو أرقام)، أو اترك الرمز فارغاً ليُنشأ تلقائياً.'],
    ['4. ورقة الخطة: سطر لكل نشاط. الأشهر تُكتب بالأسماء أو الأرقام مفصولة بفاصلة، مثل: سبتمبر، أكتوبر أو 9,10.'],
    ['5. استيراد خطة عام ما يستبدل خطة ذلك العام فقط، وتبقى خطط الأعوام الأخرى. الأنشطة الموثقة لا تتأثر.'],
    ['6. أوراق المعلمين والطلبة والفرق: سطر لكل شخص. البريد الإلكتروني يُستخدم للمراسلة عبر Teams. الورقة التي فيها أسماء تستبدل قائمتها كاملة، والورقة الفارغة لا تغيّر شيئاً.'],
    ['7. احفظ الملف ثم افتح التطبيق: ⚙️ الإعدادات ← استيراد من Excel، أو ضعه في مجلد OneDrive ← يومياتي ← الخطط.'],
  ];
  function sheet(rows, widths) { var ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = widths.map(function (w) { return { wch: w }; }); ws['!views'] = [{ RTL: true }]; return ws; }
  function peopleSheets(wb, cfg) {
    var P = cfg.people || {}, T = cfg.teams || [], tn = function (id) { var t = T.filter(function (x) { return x.id === id; })[0]; return t ? t.name : ''; };
    var tr = (P.teachers || []).map(function (t) { return [t.id, t.name, t.email || '', t.subject || '']; });
    var st = (P.students || []).map(function (x) { return [x.id, x.name, x.cls || '', x.email || '', (x.teams || []).map(tn).filter(Boolean).join('، ')]; });
    XLSX.utils.book_append_sheet(wb, sheet([H.teachers].concat(tr.length ? tr : [['مثال: 870101234', 'مثال: محمد علي حسن أحمد', 'name@moe.bh', 'رياضيات']]), [16, 40, 34, 22]), SH.teachers);
    XLSX.utils.book_append_sheet(wb, sheet([H.students].concat(st.length ? st : [['مثال: 160505678', 'مثال: علي محمد', '4/2', 'student@moe.bh', 'التقني الصغير']]), [16, 34, 14, 34, 34]), SH.students);
    XLSX.utils.book_append_sheet(wb, sheet([H.teams].concat(T.length ? T.map(function (t) { return [t.name, t.desc || '']; }) : [['مثال: التقني الصغير', 'مشرف الفريق']]), [30, 50]), SH.teams);
  }
  function toWorkbook(cfg, onlyPeople) {
    var wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };
    XLSX.utils.book_append_sheet(wb, sheet(HELP, [110]), 'تعليمات');
    if (onlyPeople) { peopleSheets(wb, cfg); return wb; }
    XLSX.utils.book_append_sheet(wb, sheet([['البند', 'القيمة', 'الرمز']].concat(SCHOOL.map(function (r) { return [r[1], cfg.school[r[0]] || '', r[0]]; })), [34, 50, 10]), SH.school);
    XLSX.utils.book_append_sheet(wb, sheet([H.areas].concat(cfg.areas.map(function (a) { return [a.id, a.icon, a.name, a.goal, a.aim, (a.kw || []).join('، ')]; })), [12, 8, 28, 14, 60, 70]), SH.areas);
    XLSX.utils.book_append_sheet(wb, sheet([H.domains].concat(cfg.domains.map(function (d) { return [d.id, d.name, (d.kw || []).join('، ')]; })), [10, 42, 70]), SH.domains);
    XLSX.utils.book_append_sheet(wb, sheet([H.goals].concat(cfg.goals.map(function (g) { return [g.id, g.short, g.name]; })), [10, 22, 90]), SH.goals);
    var rows = [H.plan];
    cfg.plans.forEach(function (pl) { pl.projects.forEach(function (p) { p.acts.forEach(function (a) {
      rows.push([pl.year, p.n, p.name, p.domain || '', p.area || '', a.act, (a.m || []).map(function (m) { return MONTHS[m - 1]; }).join('، '), a.id]); }); }); });
    if (rows.length === 1) rows.push(['2026-2027', 1, 'مثال: مشروع البوابة التعليمية', 'd2', 'platforms', 'مثال: تفعيل حسابات الطلبة', 'سبتمبر', '']);
    XLSX.utils.book_append_sheet(wb, sheet(rows, [12, 10, 36, 14, 14, 70, 22, 16]), SH.plan);
    peopleSheets(wb, cfg);
    return wb;
  }
  var str = function (v) { return v === undefined || v === null ? '' : String(v).trim(); };
  var list = function (v) { return str(v).split(/[،,;\n]+/).map(function (x) { return x.trim(); }).filter(Boolean); };
  function months(v) { return list(v).map(function (x) { var n = parseInt(x, 10); if (n >= 1 && n <= 12) return n; var i = MONTHS.indexOf(x.replace(/^شهر\s*/, '')); return i >= 0 ? i + 1 : 0; }).filter(Boolean); }
  function rowsOf(wb, name) { var ws = wb.Sheets[name]; if (!ws) return null; return XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }).slice(1).filter(function (r) { return r.some(function (c) { return str(c); }); }); }
  var slug = function (p, i) { return p + (i + 1); };
  // يقرأ ملف Excel ويعيد إعدادات جديدة (نسخة) مع ملخص لما تغيّر وأي ملاحظات
  function fromWorkbook(wb, cfg) {
    var c = JSON.parse(JSON.stringify(cfg)), sum = [], warn = [], r;
    if ((r = rowsOf(wb, SH.school))) { r.forEach(function (x) { var k = str(x[2]) || (SCHOOL.filter(function (s) { return s[1] === str(x[0]); })[0] || [])[0]; if (k) c.school[k] = str(x[1]); }); sum.push('بيانات المدرسة'); }
    if ((r = rowsOf(wb, SH.goals)) && r.length) { c.goals = r.map(function (x, i) { return { id: str(x[0]) || slug('g', i), short: str(x[1]) || str(x[2]), name: str(x[2]) || str(x[1]) }; }); sum.push(c.goals.length + ' أهداف أداء'); }
    if ((r = rowsOf(wb, SH.domains)) && r.length) { c.domains = r.map(function (x, i) { return { id: str(x[0]) || slug('d', i), name: str(x[1]), kw: list(x[2]) }; }).filter(function (d) { return d.name; }); sum.push(c.domains.length + ' مجالات تمكين'); }
    var gIds = c.goals.map(function (g) { return g.id; });
    if ((r = rowsOf(wb, SH.areas)) && r.length) {
      c.areas = r.map(function (x, i) { var g = str(x[3]); var gg = gIds.indexOf(g) >= 0 ? g : (c.goals.filter(function (q) { return q.short === g || q.name === g; })[0] || {}).id;
        if (g && !gg) warn.push('هدف الأداء «' + g + '» في التصنيف «' + str(x[2]) + '» غير موجود، فرُبط بالهدف الأول.');
        return { id: str(x[0]) || slug('a', i), icon: str(x[1]) || '📌', name: str(x[2]), goal: gg || gIds[0], aim: str(x[4]), kw: list(x[5]) }; }).filter(function (a) { return a.name; });
      sum.push(c.areas.length + ' تصنيفات');
    }
    if ((r = rowsOf(wb, SH.plan)) && r.length) {
      var byYear = {};
      r.forEach(function (x) { var y = str(x[0]).replace(/\s/g, '').replace('/', '-'); var act = str(x[5]); if (!y || !act || /^مثال/.test(act)) return; // سطر المثال في القالب لا يُستورد
        var pl = byYear[y] || (byYear[y] = { year: y, title: 'الخطة التشغيلية', projects: [] });
        var pn = parseInt(x[1], 10) || 0, pname = str(x[2]) || 'مشروع ' + (pn || pl.projects.length + 1);
        var p = pl.projects.filter(function (q) { return pn ? q.n === pn : q.name === pname; })[0];
        if (!p) { p = { n: pn || pl.projects.length + 1, name: pname, domain: str(x[3]), area: str(x[4]), acts: [] }; pl.projects.push(p); }
        p.acts.push({ id: str(x[7]) || (y + '-' + p.n + '-' + (p.acts.length + 1)), act: act, m: months(x[6]) });
      });
      var ys = Object.keys(byYear);
      ys.forEach(function (y) { c.plans = c.plans.filter(function (p) { return p.year !== y; }).concat([byYear[y]]);
        var n = byYear[y].projects.reduce(function (s, p) { return s + p.acts.length; }, 0); sum.push('خطة ' + y + ' (' + byYear[y].projects.length + ' مشاريع، ' + n + ' نشاطاً)'); });
    }
    // المعلمون والطلبة والفرق (الرقم الشخصي هو المعرّف، وإن غاب يُشتق من الاسم)
    var ex = function (x) { return /^مثال/.test(str(x[0])) || /^مثال/.test(str(x[1])); };
    var pid = function (p, x, cls) { return str(x).replace(/\s/g, '') || (p + (str(cls) + '|')).replace(/\s/g, ''); };
    c.people = c.people || { teachers: [], students: [] }; c.teams = c.teams || [];
    if ((r = rowsOf(wb, SH.teams)) && (r = r.filter(function (x) { return str(x[0]) && !/^مثال/.test(str(x[0])); })).length) { var old = c.teams; c.teams = r.map(function (x, i) {
        var o = old.filter(function (t) { return t.name === str(x[0]); })[0]; return { id: o ? o.id : 'tm' + Date.now().toString(36) + i, name: str(x[0]), desc: str(x[1]) }; }); sum.push(c.teams.length + ' فرق طلابية'); }
    if ((r = rowsOf(wb, SH.teachers)) && (r = r.filter(function (x) { return str(x[1]) && !ex(x); })).length) { c.people.teachers = r.map(function (x) { return { id: pid('t' + str(x[1]), x[0]), name: str(x[1]), email: str(x[2]).toLowerCase(), subject: str(x[3]) }; }); sum.push(c.people.teachers.length + ' معلماً'); }
    if ((r = rowsOf(wb, SH.students)) && (r = r.filter(function (x) { return str(x[1]) && !ex(x); })).length) { c.people.students = r.map(function (x) {
        var tms = list(x[4]).map(function (n) { var t = c.teams.filter(function (q) { return q.name === n; })[0]; if (!t) { t = { id: 'tm' + Date.now().toString(36) + c.teams.length, name: n, desc: '' }; c.teams.push(t); } return t.id; });
        return { id: pid('s' + str(x[1]), x[0], x[2]), name: str(x[1]), cls: str(x[2]).replace(/\s/g, ''), email: str(x[3]).toLowerCase(), teams: tms }; }); sum.push(c.people.students.length + ' طالباً'); }
    var dIds = c.domains.map(function (d) { return d.id; }), aIds = c.areas.map(function (a) { return a.id; });
    c.plans.forEach(function (pl) { pl.projects.forEach(function (p) {
      if (p.domain && dIds.indexOf(p.domain) < 0) { var d = c.domains.filter(function (q) { return q.name === p.domain; })[0]; if (d) p.domain = d.id; else { warn.push('مجال التمكين «' + p.domain + '» للمشروع «' + p.name + '» غير موجود.'); p.domain = ''; } }
      if (p.area && aIds.indexOf(p.area) < 0) { var a = c.areas.filter(function (q) { return q.name === p.area; })[0]; p.area = a ? a.id : ''; } }); });
    return { cfg: c, summary: sum, warnings: warn };
  }
  return { toWorkbook: toWorkbook, fromWorkbook: fromWorkbook };
})();
if (typeof module !== 'undefined') module.exports = CfgXlsx;

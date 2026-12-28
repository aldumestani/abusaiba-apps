// ذكاء الصور المحلي في يومياتي: كل التحليل يجري على الجهاز ولا تخرج أي صورة منه.
// - quality: الوضوح والإضاءة وبصمة الصورة (لكشف المهتزة والمكررة) بحساب بسيط دون نماذج.
// - detect: كشف الأشخاص والوجوه ونوع الصورة بنماذج MediaPipe المضمّنة (تُحمّل عند أول استخدام فقط).
// - blur: طمس مناطق الوجوه في الصورة.
const AI = (() => {
  const img = u => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const fit = (im, max) => { const k = Math.min(1, max / Math.max(im.naturalWidth || im.width, im.naturalHeight || im.height));
    const c = canvas(Math.round((im.naturalWidth || im.width) * k), Math.round((im.naturalHeight || im.height) * k));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c; };

  // ---------- الجودة (سريع، دون نماذج) ----------
  async function quality(u) {
    const c = fit(await img(u), 512), w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data;
    const g = new Float32Array(w * h); let sum = 0, white = 0, sky = 0, top = 0;
    for (let i = 0, p = 0; i < g.length; i++, p += 4) {
      const r = d[p], gr = d[p + 1], b = d[p + 2], y = 0.299 * r + 0.587 * gr + 0.114 * b, mx = Math.max(r, gr, b), mn = Math.min(r, gr, b);
      g[i] = y; sum += y;
      if (y > 185 && mx - mn < 28) white++; // ورق أبيض
      if (i < w * Math.floor(h / 3)) { top++; if ((b > r + 12 && b > gr && y > 110) || (y > 225 && mx - mn < 20)) sky++; } // سماء في الثلث العلوي
    }
    let lap = 0, lap2 = 0, n = 0; // تباين «لابلاس»: كلما ارتفع كانت الصورة أوضح
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; lap += v; lap2 += v * v; n++;
    }
    const sharp = lap2 / n - (lap / n) ** 2;
    const s = canvas(9, 8), sx = s.getContext('2d'); sx.drawImage(c, 0, 0, 9, 8); // بصمة الفروق dHash
    const t = sx.getImageData(0, 0, 9, 8).data; let hash = '';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const a = (y * 9 + x) * 4, b = a + 4; hash += (t[a] + t[a + 1] + t[a + 2] > t[b] + t[b + 1] + t[b + 2]) ? '1' : '0'; }
    return { sharp, mean: sum / g.length, hash, white: white / g.length, sky: sky / Math.max(1, top) };
  }
  const dist = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
  const exposure = m => m < 45 || m > 215 ? 0.5 : 1;
  // يعيد لكل صورة: الأوضح، مهتزة، مكررة (مع أي صورة)
  function rank(list) { // list: [{id, q, d?}]
    const out = {}; if (!list.length) return out;
    const top = Math.max(...list.map(x => x.q.sharp));
    const score = x => x.q.sharp * exposure(x.q.mean) * (x.d && x.d.faces.length ? 1.3 : 1);
    for (const x of list) out[x.id] = { blurry: list.length > 1 && x.q.sharp < 60 && x.q.sharp < top * 0.35, dupOf: null, best: false };
    const byScore = [...list].sort((a, b) => score(b) - score(a));
    for (let i = 0; i < byScore.length; i++) for (let j = 0; j < i; j++) {
      const a = byScore[i], b = byScore[j];
      if (!out[b.id].dupOf && dist(a.q.hash, b.q.hash) <= 5) { out[a.id].dupOf = b.id; break; }
    }
    const best = byScore.find(x => !out[x.id].blurry && !out[x.id].dupOf); if (best && list.length > 1) out[best.id].best = true;
    return out;
  }

  // ---------- النماذج ----------
  let mp = null;
  async function packUrl(name, type) { // نسخة الكمبيوتر: النماذج مضمّنة مضغوطة داخل الملف
    const s = atob(window.AI_PACK[name]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    const blob = await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).blob();
    return URL.createObjectURL(new Blob([blob], { type }));
  }
  function models() {
    return mp || (mp = (async () => {
      if (!window.AI_PACK) { const el = document.getElementById('yw-ai'); if (el) window.AI_PACK = JSON.parse(el.textContent); }
      const P = window.AI_PACK, rel = n => new URL('ai/' + n, location.href).href, JS = 'text/javascript', BIN = 'application/octet-stream';
      const src = P ? { mjs: await packUrl('mjs', JS), js: await packUrl('js', JS), wasm: await packUrl('wasm', 'application/wasm'), det: await packUrl('det', BIN), face: await packUrl('face', BIN) }
        : { mjs: rel('vision_bundle.mjs'), js: rel('vision_wasm_internal.js'), wasm: rel('vision_wasm_internal.wasm'), det: rel('efficientdet_lite0.tflite'), face: rel('blaze_face_short_range.tflite') };
      const V = await import(src.mjs), fs = { wasmLoaderPath: src.js, wasmBinaryPath: src.wasm };
      const det = await V.ObjectDetector.createFromOptions(fs, { baseOptions: { modelAssetPath: src.det, delegate: 'CPU' }, runningMode: 'IMAGE', scoreThreshold: 0.3, maxResults: 60 });
      const face = await V.FaceDetector.createFromOptions(fs, { baseOptions: { modelAssetPath: src.face, delegate: 'CPU' }, runningMode: 'IMAGE', minDetectionConfidence: 0.55 });
      return { det, face };
    })().catch(e => { mp = null; throw e; }));
  }
  const iou = (a, b) => { const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const i = x * y; return i / (a.w * a.h + b.w * b.h - i); };
  const inside = (a, b) => { const cx = a.x + a.w / 2, cy = a.y + a.h / 2; return cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h; };
  // الوجوه في مقطع من الصورة (المقاطع الصغيرة تكشف الوجوه البعيدة في صور المجموعات)
  function facesIn(m, c, x, y, w, h, out) {
    const k = Math.min(1, 640 / Math.max(w, h)), t = canvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
    t.getContext('2d').drawImage(c, x, y, w, h, 0, 0, t.width, t.height);
    for (const f of m.face.detect(t).detections) { const b = f.boundingBox;
      out.push({ x: x + b.originX / k, y: y + b.originY / k, w: b.width / k, h: b.height / k, s: f.categories[0]?.score || 0 }); }
  }
  async function detect(u) {
    const m = await models(), c = fit(await img(u), 1280), W = c.width, H = c.height;
    const objs = m.det.detect(c).detections.map(d => ({ n: d.categories[0].categoryName, s: d.categories[0].score, x: d.boundingBox.originX, y: d.boundingBox.originY, w: d.boundingBox.width, h: d.boundingBox.height }));
    const persons = objs.filter(o => o.n === 'person' && o.s >= 0.35);
    const raw = [];
    facesIn(m, c, 0, 0, W, H, raw);
    for (const n of [2, 3]) { const tw = W / n * 1.25, th = H / n * 1.25; // مقاطع متداخلة
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) facesIn(m, c, Math.min(W - tw, i * W / n), Math.min(H - th, j * H / n), tw, th, raw); }
    for (const p of persons) { const s = Math.max(p.w, Math.min(p.h, p.w * 1.3)) * 1.2; // أعلى جسم كل شخص
      facesIn(m, c, Math.max(0, p.x + p.w / 2 - s / 2), Math.max(0, p.y - s * 0.1), Math.min(s, W), Math.min(s, H), raw); }
    raw.sort((a, b) => b.s - a.s);
    const kept = [];
    for (const f of raw) if (f.w > 6 && !kept.some(g => iou(f, g) > 0.25 || inside(f, g) || inside(g, f))) kept.push(f);
    // الكشف الضعيف يُقبل فقط إن كان حجمه قريباً من الوجوه المؤكدة (يمنع الدوائر الكبيرة الخاطئة)
    const sure = kept.filter(f => f.s >= 0.75).map(f => f.w).sort((a, b) => a - b), med = sure[sure.length >> 1];
    const faces = kept.filter(f => f.s >= 0.75 || (med ? f.w <= med * 1.4 : f.s >= 0.65));
    const norm = b => ({ x: b.x / W, y: b.y / H, w: b.w / W, h: b.h / H });
    return { persons: persons.length, faces: faces.map(norm), objects: objs.map(o => o.n), area: objs.map(o => ({ n: o.n, a: o.w * o.h / (W * H) })) };
  }
  // نوع الصورة من الأجسام المكتشفة والألوان
  const SCENES = { class: '🏫 صف أو قاعة', screen: '🖥️ شاشة أو عرض', doc: '📄 ورقة أو مستند', yard: '🌳 ساحة أو خارجي' };
  function scene(q, d) {
    const big = n => d.area.some(o => o.n === n && o.a > 0.06), has = n => d.objects.includes(n);
    const people = Math.max(d.persons, d.faces.length);
    if (big('tv') || big('laptop') || (has('tv') && people < 3)) return 'screen';
    if (people === 0 && (q.white > 0.4 || has('book') && q.white > 0.25)) return 'doc';
    if (q.sky > 0.35 || ['sports ball', 'kite', 'bus', 'bench'].some(has)) return 'yard';
    if (people >= 3 || has('chair') || has('dining table')) return 'class';
    return '';
  }

  // ---------- طمس الوجوه ----------
  async function blur(u, faces) {
    const im = await img(u), W = im.naturalWidth, H = im.naturalHeight, c = canvas(W, H), x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    for (const f of faces) {
      const cx = (f.x + f.w / 2) * W, cy = (f.y + f.h / 2) * H, rx = f.w * W * 0.72, ry = Math.max(f.h * H * 0.85, rx * 1.15);
      const bx = Math.max(0, cx - rx), by = Math.max(0, cy - ry), bw = Math.min(W - bx, rx * 2), bh = Math.min(H - by, ry * 2);
      if (bw < 2 || bh < 2) continue;
      const k = Math.max(4, Math.round(bw / 7)), t = canvas(Math.max(1, Math.round(bw / k)), Math.max(1, Math.round(bh / k))); // تقطيع إلى مربعات ثم تنعيم
      t.getContext('2d').drawImage(c, bx, by, bw, bh, 0, 0, t.width, t.height);
      x.save(); x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.clip();
      x.filter = `blur(${Math.max(2, Math.round(k / 2))}px)`; x.imageSmoothingEnabled = false;
      x.drawImage(t, bx, by, bw, bh); x.restore();
    }
    return c.toDataURL('image/jpeg', 0.85);
  }
  return { quality, rank, detect, scene, SCENES, blur, models };
})();

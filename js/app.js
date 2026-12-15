{
/* ================= 基本 ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const dpr = () => Math.min(3, window.devicePixelRatio || 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const S = { p: null, img: null, imgURL: null, baseCanvas: null, feats: null, ginfo: null, hist: [], view: 'home', src: null, T: null, bg: new Map(), selG: -1, full: false };
const ICON_MORE = '<svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';

function show(v) {
  for (const id of ['home', 'pages', 'correct', 'setup', 'knit']) $('#v-' + id).classList.toggle('hidden', id !== v);
  S.view = v; window.scrollTo(0, 0);
  if (v !== 'knit') { wake(false); document.body.classList.remove('locked'); }
}
function busy(t) { $('#busy-t').textContent = t; $('#busy').classList.remove('hidden'); }
function done() { $('#busy').classList.add('hidden'); }
let toastT = 0;
function toast(msg, o = {}) {
  const el = $('#toast'); clearTimeout(toastT);
  const u = o.undo || o.undoFn;
  el.innerHTML = '<span></span>' + (u ? '<button>' + esc(o.label || '取り消す') + '</button>' : '');
  el.firstChild.textContent = msg; el.classList.toggle('act', !!u); el.classList.remove('hidden');
  if (u) el.querySelector('button').onclick = () => { el.classList.add('hidden'); o.undoFn ? o.undoFn() : undo(); };
  toastT = setTimeout(() => el.classList.add('hidden'), o.ms || (u ? 5000 : 3200));
}
let sheetOpener = null;
function openSheet(html) {
  const sh = $('#sheet'), ae = document.activeElement;
  if (!sheetOpener && ae && ae !== document.body && ae !== sh && !sh.contains(ae)) sheetOpener = ae;
  sh.innerHTML = html; sh.classList.remove('hidden', 'wide'); S.chkDraw = null; $('#sheet-bg').classList.remove('hidden');
  const hd = sh.querySelector('h2');
  if (hd) { hd.id = 'sheet-h'; sh.removeAttribute('aria-label'); sh.setAttribute('aria-labelledby', 'sheet-h'); } else { sh.removeAttribute('aria-labelledby'); sh.setAttribute('aria-label', 'メニュー'); }
  // キーボード：開いたら中へフォーカス、閉じたら開いたボタンへ戻す
  sh.tabIndex = -1;
  const f = sh.querySelector('[autofocus]'); if (f) setTimeout(() => f.focus(), 50); else sh.focus({ preventScroll: true });
  return sh;
}
function closeSheet() {
  const sh = $('#sheet'), had = sh.contains(document.activeElement) || document.activeElement === sh;
  sh.classList.add('hidden'); $('#sheet-bg').classList.add('hidden'); sh.innerHTML = '';
  const o = sheetOpener; sheetOpener = null;
  // 次のシートがすぐ開くとき（メニュー→ダイアログ）は戻さない
  setTimeout(() => { if (!sh.classList.contains('hidden')) { if (o && !sheetOpener) sheetOpener = o; return; } if (had && o && o.isConnected && o.offsetParent !== null) o.focus({ preventScroll: true }); }, 0);
}
// シートの中だけで Tab が回るようにする
document.addEventListener('keydown', e => {
  const sh = $('#sheet'); if (e.key !== 'Tab' || sh.classList.contains('hidden')) return;
  const fs = [...sh.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null);
  if (!fs.length) { e.preventDefault(); return; }
  const a = document.activeElement, i = fs.indexOf(a);
  if (e.shiftKey && (i <= 0)) { e.preventDefault(); fs[fs.length - 1].focus(); }
  else if (!e.shiftKey && (i === fs.length - 1 || i < 0)) { e.preventDefault(); fs[0].focus(); }
});
$('#sheet-bg').onclick = closeSheet;
function confirmSheet(title, body, okLabel, onOk, danger) {
  const sh = openSheet('<h2></h2><p style="margin:0 0 6px;color:var(--sub)"></p><div class="rowbtns"><button class="btn" data-x>やめる</button><button class="btn pri" data-ok></button></div>');
  sh.querySelector('h2').textContent = title; sh.querySelector('p').textContent = body;
  const ok = sh.querySelector('[data-ok]'); ok.textContent = okLabel; if (danger) ok.style.background = '#c4372a';
  sh.querySelector('[data-x]').onclick = closeSheet; ok.onclick = () => { closeSheet(); onOk(); };
}
function applyTheme() { document.body.classList.toggle('dark', isDark()); if (S.view === 'knit') renderKnit(); }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
const st = document.createElement('style');
st.textContent = '.dark #k-cv,.dark .stripcard canvas{filter:invert(1) hue-rotate(180deg)}.dark .stripcard{background:#0f1016;color:#eef0f6}.dark .legend{color:#a3a9bc}';
document.head.appendChild(st);

/* 記号の絵 */
const symCache = {};
const symURL = (k, c = '#111') => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SYM.svg(k, c));
/* 図の上に描くときは、元の図の太い線に合わせて太めに描く */
function symImgBold(k, c) { const key = 'B' + k + c; if (!symCache[key]) { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SYM.svg(k, c, 11)); symCache[key] = im; } return symCache[key]; }
function symImg(k, c) { const key = k + c; if (!symCache[key]) { const im = new Image(); im.src = symURL(k, c); symCache[key] = im; } return symCache[key]; }
const symsReady = Promise.all(Object.keys(SYM.D).flatMap(k => [symImg(k, '#111'), symImg(k, '#fff'), symImgBold(k, '#111'), symImgBold(k, '#fff')].map(im => im.decode().catch(() => {}))));

/* ================= 保存 ================= */
let saveT = 0;
// 保存できなかったとき：一度だけ知らせ、バックアップを勧める
Store.onFail = e => {
  if (S.saveWarned) return; S.saveWarned = true; logErr('保存', e);
  toast('この端末に保存できませんでした。空き容量を確かめ、バックアップを書き出してください。', { ms: 12000, label: 'バックアップ', undoFn: () => S.p ? exportBackup([S.p.id]) : exportBackup(null, true) });
};
// 予期しないエラー：画面が止まったように見えないよう、再読み込みを案内する
const ERRK = 'amizu-lasterr';
function logErr(where, e) {
  try { const m = String((e && (e.stack || e.message)) || e).slice(0, 600); localStorage.setItem(ERRK, JSON.stringify({ t: new Date().toISOString(), where, m })); } catch (x) {}
}
function onCrash(e, src) {
  const msg = String((e && (e.message || e.reason)) || e || '');
  if (/ResizeObserver loop|Script error\.?$|AbortError|NotAllowedError/.test(msg)) return;
  logErr(src, e && e.error ? e.error : e && e.reason ? e.reason : e);
  if (S.crashShown) return; S.crashShown = true; setTimeout(() => { S.crashShown = false; }, 30000);
  try { done(); } catch (x) {}
  toast('問題が起きました。動かないときは再読み込みしてください。', { ms: 10000, label: '再読み込み', undoFn: () => { try { save(true); } catch (x) {} setTimeout(() => location.reload(), 150); } });
}
addEventListener('error', e => { if (e.target && e.target !== window) return; onCrash(e, 'error'); });
addEventListener('unhandledrejection', e => onCrash(e, 'promise'));
function bugInfo() {
  let last = null; try { last = JSON.parse(localStorage.getItem(ERRK) || 'null'); } catch (x) {}
  return ['編み図ナビ 不具合の情報', '版: ' + (S.ver || (window.AMIZU_PWA ? 'アプリ版' : 'claude.ai 版')), '端末: ' + navigator.userAgent, '画面: ' + innerWidth + '×' + innerHeight + ' @' + (devicePixelRatio || 1),
    '保存: ' + (Store.persistent ? 'できる' : 'できない'), '直近のエラー: ' + (last ? last.t + ' [' + last.where + '] ' + last.m : 'なし')].join('\n');
}
// 進み具合の控え：保存（IndexedDB）は少し遅れて書くので、その間にアプリを閉じても段が戻らないよう、すぐ書ける場所にも残す
const PENDK = 'amizu-pend';
function pendWrite(p) { try { localStorage.setItem(PENDK, JSON.stringify({ id: p.id, updated: p.updated, row: p.row, stitch: p.stitch, finished: p.finished, lastKnit: p.lastKnit, log: p.log, ctrs: p.ctrs, time: p.time })); } catch (e) {} }
async function pendApply() {
  let q = null; try { q = JSON.parse(localStorage.getItem(PENDK) || 'null'); } catch (e) {}
  if (!q || !q.id) return;
  try {
    const p = await Store.get(q.id);
    if (p && (p.updated || 0) < q.updated) { for (const k of ['row', 'stitch', 'finished', 'lastKnit', 'log', 'ctrs', 'time']) if (q[k] !== undefined) p[k] = q[k]; p.updated = q.updated; await Store.put(p); }
    localStorage.removeItem(PENDK);
  } catch (e) {}
}
function save(now) {
  const p = S.p; if (!p) return; p.updated = Date.now(); clearTimeout(saveT);
  const f = () => Store.put(p).then(() => { try { const q = JSON.parse(localStorage.getItem(PENDK) || 'null'); if (q && q.id === p.id && q.updated <= p.updated) localStorage.removeItem(PENDK); } catch (e) {} }).catch(() => {});
  if (now) f(); else { pendWrite(p); saveT = setTimeout(f, 250); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); else if (S.view === 'knit' && S.p && S.p.wake) wake(true); });
window.addEventListener('pagehide', () => { if (S.p) { pendWrite(S.p); save(true); } });
function newProject(name, type) {
  return { id: uid(), name, created: Date.now(), updated: Date.now(), lastKnit: 0, src: { type, page: 1 }, enhance: 'none',
    kind: 'knit', flat: true, firstRS: true, rowFrom: 'bottom', mirror: false, mirrorV: 2, grid: null, thr: 0.3, assign: [], groups: [], round: null,
    row: 1, stitch: 0, finished: false, notes: {}, ctrs: [], wake: false, ready: false, thumb: '' };
}
async function blobImg(blob) {
  const url = URL.createObjectURL(blob), im = new Image(); im.src = url; await im.decode();
  if (S.imgURL) URL.revokeObjectURL(S.imgURL); S.img = im; S.imgURL = url; S.bg = new Map();
  return im;
}
async function loadBase(p) {
  const b = await Store.getBlob(p.id + ':base'); if (!b) throw new Error('no image');
  await blobImg(b); S.baseCanvas = null; S.feats = null; S.ginfo = null;
}
async function setBase(p, canvas, photo) {
  const blob = await new Promise(r => canvas.toBlob(r, photo ? 'image/jpeg' : 'image/png', 0.92));
  await Store.putBlob(p.id + ':base', blob); await blobImg(blob); S.baseCanvas = canvas; S.feats = null; S.ginfo = null;
}
function baseCanvas() {
  if (!S.baseCanvas) { const c = Vision.canvasOf(S.img.naturalWidth, S.img.naturalHeight); c.getContext('2d', { willReadFrequently: true }).drawImage(S.img, 0, 0); S.baseCanvas = c; }
  return S.baseCanvas;
}
function makeThumb(p) {
  const r = region(p, 0.02), c = Vision.canvasOf(480, 300), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 480, 300);
  const k = Math.max(480 / r.w, 300 / r.h); x.drawImage(S.img, r.x, r.y, r.w, r.h, (480 - r.w * k) / 2, 0, r.w * k, r.h * k);
  p.thumb = c.toDataURL('image/jpeg', 0.72);
}

/* ================= 作品一覧 ================= */
const RND = p => p.kind === 'round' && !!p.round;
const chartRows = p => RND(p) ? p.round.rows : (p.grid ? p.grid.rows : 0);
/* ブロック：0はメインの図、1以降は p.xb（段の並びで使う、ほかの図のブロック） */
const XB = p => p.xb || [];
const blkGrid = (p, b) => b ? XB(p)[b - 1] : p.grid;
const blkOff = (p, b) => { let o = 0; for (let k = 0; k < b; k++) { const g = blkGrid(p, k); o += g.rows * g.cols; } return o; };
const nCells = p => p.grid ? blkOff(p, XB(p).length + 1) : 0;
/* 段の高さがそろっていない図（かぎ針の記号図）：段の境目の位置 g.ys（上から rows+1 個） */
const ysOk = g => !!g && Array.isArray(g.ys) && g.ys.length === g.rows + 1 && Math.abs(g.ys[0] - g.y0) < 1 && Math.abs(g.ys[g.rows] - g.y1) < 1;
const rowTop = (g, gi) => ysOk(g) ? g.ys[gi] : g.y0 + gi * (g.y1 - g.y0) / g.rows;
const rowHt = (g, gi) => ysOk(g) ? g.ys[gi + 1] - g.ys[gi] : (g.y1 - g.y0) / g.rows;
const croOk = p => !!(p && p.cro && p.kind === 'crochet' && p.grid && p.grid.cols === 1 && ysOk(p.grid) && p.cro.rows.length === p.grid.rows && !XB(p).length);
const gRowB = (p, b, c) => { const g = blkGrid(p, b); return p.rowFrom === 'bottom' ? g.rows - c : c - 1; };
function cellPos(p, i) {
  for (let b = 0; b <= XB(p).length; b++) { const G = blkGrid(p, b), n = G.rows * G.cols; if (i < n) return { b, G, r: Math.floor(i / G.cols), c: i % G.cols }; i -= n; }
  return null;
}
function blkName(p, b) {
  if (!XB(p).length) return '図';
  const ys = [0, ...XB(p).map((_, k) => k + 1)].sort((a, c) => blkGrid(p, a).y0 - blkGrid(p, c).y0), i = ys.indexOf(b), n = ys.length;
  return n === 2 ? (i === 0 ? '上の図' : '下の図') : '上から' + (i + 1) + '番目の図';
}
/* 段の繰り返し：p.seq = [{blk, a, b, n}] ブロックblkのa〜b段目をn回。編む順に並べる */
const seqOf = p => (p.seq && p.seq.length) ? p.seq : null;
const total = p => { const q = seqOf(p); return q ? q.reduce((t, x) => t + (x.b - x.a + 1) * x.n, 0) : chartRows(p); };
function seqAt(p, r) {
  const q = seqOf(p); if (!q) return { b: 0, c: r };
  let base = 0;
  for (let i = 0; i < q.length; i++) {
    const x = q[i], L = x.b - x.a + 1;
    if (r <= base + L * x.n) { const k = Math.max(0, r - base - 1); return { b: x.blk || 0, c: x.a + k % L, i, iter: Math.floor(k / L) + 1, of: x.n, off: k % L, L, base }; }
    base += L * x.n;
  }
  const x = q[q.length - 1], L = x.b - x.a + 1; return { b: x.blk || 0, c: x.b, i: q.length - 1, iter: x.n, of: x.n, off: L - 1, L, base: base - L * x.n };
}
const cOf = r => seqAt(S.p, r);
/* 図の段 → 全体の段（今の段にいちばん近いもの。同じ繰り返しの中なら、その回の段） */
function overallOf(p, ref, near) {
  const q = seqOf(p); if (!q) return ref.b ? 0 : ref.c;
  const c = ref.c, has = x => (x.blk || 0) === ref.b && c >= x.a && c <= x.b;
  const cur = seqAt(p, near), x0 = q[cur.i];
  if (has(x0)) return cur.base + (cur.iter - 1) * cur.L + (c - x0.a) + 1;
  let base = 0, best = 0, bd = Infinity;
  q.forEach(x => { const L = x.b - x.a + 1; if (has(x)) for (const k of [0, x.n - 1]) { const o = base + k * L + c - x.a + 1, d = Math.abs(o - near); if (d < bd) { bd = d; best = o; } } base += L * x.n; });
  return best;
}
function cleanSeq(p) {
  if (!p.seq) return;
  p.seq = p.seq.map(x => {
    const blk = clamp(x.blk || 0, 0, XB(p).length), R = RND(p) ? p.round.rows : blkGrid(p, blk).rows;
    let a = clamp(Math.round(+x.a) || 1, 1, R), b = clamp(Math.round(+x.b) || 1, 1, R); if (a > b) [a, b] = [b, a];
    return { blk, a, b, n: clamp(Math.round(+x.n) || 1, 1, 999) };
  });
}
/* PDFの文字（作り方の文章と、図の段番号）。1回だけ読んでおく */
async function pdfInfo(p) {
  if (!p.src || p.src.type !== 'pdf') return { text: '', items: [] };
  if (S.textFor === p.id) return S.pdfInfo;
  const info = { text: '', items: [] };
  try {
    const bl = await Store.getBlob(p.id + ':orig'); if (bl) {
      const pdf = await openPdf(await bl.arrayBuffer());
      for (let n = 1; n <= Math.min(pdf.numPages, 40); n++) {
        const pg = await pdf.getPage(n), tc = await pg.getTextContent(); info.text += tc.items.map(i => i.str).join('') + '\n';
        if (n !== p.src.page) continue;
        const v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 2400 / Math.max(v1.width, v1.height) });
        if (Math.abs(vp.width - S.img.naturalWidth) > 3 || Math.abs(vp.height - S.img.naturalHeight) > 3) continue;
        for (const it of tc.items) {
          const m = (it.str || '').replace(/\s+/g, '').match(/^[←→⇐⇒<>＜＞-]*(\d{1,4})[←→⇐⇒<>＜＞-]*$/); if (!m) continue;
          const t = it.transform, fh = Math.hypot(t[2], t[3]) * vp.scale, [x, y] = vp.convertToViewportPoint(t[4], t[5]);
          info.items.push({ n: +m[1], x: x + (it.width || 0) * vp.scale / 2, y: y - fh * 0.35 });
        }
      }
    }
  } catch (e) {}
  S.textFor = p.id; S.pdfInfo = info; return info;
}
/* 図の横に書かれた段番号を、ブロックの段に対応させる。戻り値：labs[gi] = 番号 */
function rowLabels(g, items) {
  const cw = (g.x1 - g.x0) / g.cols, ch = (g.y1 - g.y0) / g.rows, side = [[], []];
  for (const it of items) {
    if (it.y < g.y0 || it.y >= g.y1) continue; const gi = Math.floor((it.y - g.y0) / ch);
    if (it.x > g.x1 && it.x < g.x1 + 4 * cw) side[1].push([gi, it.n]); else if (it.x < g.x0 && it.x > g.x0 - 4 * cw) side[0].push([gi, it.n]);
  }
  const use = side[1].length >= side[0].length ? side[1] : side[0], labs = new Array(g.rows).fill(null);
  for (const [gi, n] of use) if (labs[gi] === null) labs[gi] = n;
  return labs.filter(v => v !== null).length >= g.rows * 0.5 ? labs : null;
}
function textRepeat(t) {
  t = (t || '').replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xFEE0)).replace(/\s+/g, '');
  let m = t.match(/(\d+)段[×xX✕＊*](\d+)回/); if (m) return { L: +m[1], n: +m[2] };
  m = t.match(/(\d+)段(?:分)?(?:の模様)?を(\d+)回繰り?返/); if (m) return { L: +m[1], n: +m[2] };
  return null;
}
/* 2つの段（{b, c}）の記号の並びを比べる。同じなら記号のあるマスの数、違えば -1 */
function rowsSameR(p, A, B, strict) {
  const ga = blkGrid(p, A.b), gb = blkGrid(p, B.b), n = Math.min(ga.cols, gb.cols);
  const ia = blkOff(p, A.b) + gRowB(p, A.b, A.c) * ga.cols, ib = blkOff(p, B.b) + gRowB(p, B.b, B.c) * gb.cols; let d = Math.abs(ga.cols - gb.cols), ink = 0;
  for (let k = 0; k < n; k++) { const s1 = symOf(p.assign[ia + k]), s2 = symOf(p.assign[ib + k]); if (s1 !== s2) d++; if (s1 !== 'kb' && s1 !== 'pb' && s1 !== 'none') ink++; }
  return d <= (strict ? 0 : Math.max(1, Math.floor(n * 0.04))) ? ink : -1;
}
/* 段の列（{b,c}の配列）の中で、同じ並びが2回以上続く部分を探す */
function findUnit(p, refs, hintL) {
  const R = refs.length; let best = null;
  for (let L = 2; L <= Math.floor(R / 2); L++) for (let st = 0; st + 2 * L <= R; st++) {
    let k = 1;
    while (st + (k + 1) * L <= R) {
      let ok = true, inkAll = 0;
      for (let j = 0; j < L && ok; j++) { const v = rowsSameR(p, refs[st + j], refs[st + k * L + j]); if (v < 0) ok = false; else inkAll += v; }
      if (!ok || !inkAll) break; k++;
    }
    if (k < 2) continue;
    /* 同じ長さなら、最後まで繰り返しが届く位置（後ろの余りが少ない方）を選ぶ */
    const score = k * L + (hintL === L ? 1000 : 0), rest = R - (st + k * L);
    if (!best || score > best.score || (score === best.score && (rest < best.rest || (rest === best.rest && L > best.L)))) best = { st, L, k, score, rest };
  }
  return best;
}
/* 段の参照の列を、段の並び（{blk,a,b,n}）にまとめる。unitは繰り返しの単位（{b,c}の配列） */
function compress(list, unit) {
  const out = [], same = (x, y) => x.b === y.b && x.c === y.c;
  for (let i = 0; i < list.length;) {
    if (unit && unit.length && same(list[i], unit[0])) {
      let m = 0; while (i + (m + 1) * unit.length <= list.length && unit.every((u, j) => same(u, list[i + m * unit.length + j]))) m++;
      if (m >= 2) { out.push({ blk: unit[0].b, a: unit[0].c, b: unit[unit.length - 1].c, n: m }); i += m * unit.length; continue; }
    }
    const r = list[i], last = out[out.length - 1];
    if (last && last.n === 1 && last.blk === r.b && last.b + 1 === r.c) last.b = r.c; else out.push({ blk: r.b, a: r.c, b: r.c, n: 1 });
    i++;
  }
  return out;
}
/* 図の段番号（PDFの文字）から編む順番を組み立てる。ほかのブロックも使う */
function seqFromLabels(p, blocks, hint) {
  // blocks: [{b, labs}] 編む順。各ブロックを編む順に読み、番号の流れに分ける
  const runs = [];
  for (const { b, labs } of blocks) {
    const G = blkGrid(p, b);
    for (let c = 1; c <= G.rows; c++) {
      const n = labs[gRowB(p, b, c)], ref = { b, c }, last = runs[runs.length - 1];
      if (last && n !== null && last.end !== null && n === last.end + 1) { last.rows.push(ref); last.end = n; }
      else runs.push({ start: n, end: n, rows: [ref] });
    }
  }
  // 流れを「区切り」にまとめる。前より大きい番号から始まる流れは、前の区切りの続き（間は省略）
  const secs = [];
  for (const r of runs) {
    const s = secs[secs.length - 1];
    if (s && r.start !== null && s.end !== null && r.start > s.end + 1) { s.parts.push(r); s.end = r.end; s.gap = true; }
    else secs.push({ start: r.start, end: r.end, parts: [r], gap: false });
  }
  const list = []; let unitAll = null, gaps = false;
  for (const s of secs) {
    if (!s.gap) { for (const r of s.parts) list.push(...r.rows); continue; }
    gaps = true;
    // 繰り返しの単位：最初の流れの中で同じ並びが続く部分。なければ最初の流れ（文章の段数があればその長さ）
    const first = s.parts[0].rows, u = findUnit(p, first, hint && hint.L);
    let ust, L;
    if (u) { ust = u.st; L = u.L; } else { L = hint && hint.L && hint.L <= first.length ? hint.L : first.length; ust = 0; }
    const unit = first.slice(ust, ust + L), u0 = s.start + ust, drawn = new Map();
    for (const r of s.parts) r.rows.forEach((ref, j) => drawn.set(r.start + j, ref));
    for (let k = s.start; k <= s.end; k++) {
      const d = drawn.get(k), ur = k >= u0 ? unit[(k - u0) % L] : null;
      if (d && (!ur || rowsSameR(p, d, ur, true) < 0)) list.push(d); else if (ur) list.push(ur); else if (d) list.push(d);
    }
    unitAll = unit;
  }
  if (!gaps && blocks.length < 2) return null;
  return compress(list, unitAll);
}
/* 図の中で同じ並びが続く部分を探し、文章の回数と合わせて段の並びを作る（段番号がないとき） */
function seqInBlock(p, hint) {
  const R = p.grid.rows, refs = Array.from({ length: R }, (_, k) => ({ b: 0, c: k + 1 })), best = findUnit(p, refs, hint && hint.L);
  if (!best) return null;
  const st = best.st + 1, n = hint && hint.L === best.L ? hint.n : best.k, seq = [];
  if (st > 1) seq.push({ blk: 0, a: 1, b: st - 1, n: 1 });
  seq.push({ blk: 0, a: st, b: st + best.L - 1, n });
  const after = st + best.k * best.L; if (after <= R) seq.push({ blk: 0, a: after, b: R, n: 1 });
  return { seq, fromText: !!(hint && hint.L === best.L) };
}
const sameGrid = (a, b) => Math.abs(a.x0 - b.x0) < 2 && Math.abs(a.y0 - b.y0) < 2 && a.rows === b.rows && a.cols === b.cols;
/* 検出に必要なもの（記号の見本・PDFの文字）を先に読み込む。読み込みの間に図が変わったら null */
async function seqPrep(p) {
  const tok = S.seqTok = (S.seqTok || 0) + 1;
  if (!S.T) S.T = await Vision.templates(); await symsReady;
  const info = await pdfInfo(p);
  return tok === S.seqTok && p === S.p ? info : null;
}
async function detectSeq(p) {
  if (RND(p) || !p.grid) return null;
  const info = await seqPrep(p); if (!info) return { stale: true };
  return detectSeqSync(p, info);
}
function detectSeqSync(p, info) {
  const hint = textRepeat(info.text);
  // 段番号が読めれば、目数が同じほかのブロックも使う
  const main = rowLabels(p.grid, info.items);
  if (main) {
    const extra = (p.grid.alts || []).filter(a => !sameGrid(a, p.grid) && Math.abs(a.cols - p.grid.cols) <= 1).map(a => ({ g: a, labs: rowLabels(a, info.items) })).filter(o => o.labs);
    const want = extra.map(o => ({ x0: o.g.x0, x1: o.g.x1, y0: o.g.y0, y1: o.g.y1, rows: o.g.rows, cols: o.g.cols }));
    if (JSON.stringify(want) !== JSON.stringify(XB(p))) { p.xb = want; computeGroups(true); }
    if (!p.assign || p.assign.length !== nCells(p)) computeGroups(true);
    const blocks = [{ b: 0, labs: main }, ...extra.map((o, k) => ({ b: k + 1, labs: o.labs }))];
    blocks.sort((u, v) => (blkGrid(p, v.b).y0 - blkGrid(p, u.b).y0) * (p.rowFrom === 'bottom' ? 1 : -1));
    const seq = seqFromLabels(p, blocks, hint);
    if (seq) {
      // 使わなかったブロックは外す
      const used = new Set(seq.map(x => x.blk));
      if (XB(p).some((_, k) => !used.has(k + 1))) {
        const keep = XB(p).map((g, k) => used.has(k + 1) ? g : null), map = new Map(); let j = 0;
        keep.forEach((g, k) => { if (g) map.set(k + 1, ++j); });
        p.xb = keep.filter(Boolean); seq.forEach(x => { if (x.blk) x.blk = map.get(x.blk); }); computeGroups(true);
      }
      return { seq, fromLabels: true };
    }
  }
  if (XB(p).length) { p.xb = []; computeGroups(true); }
  if (!p.assign || p.assign.length !== nCells(p)) return null;
  const r = seqInBlock(p, hint);
  return r || (hint ? { seq: null, hint } : null);
}
/* 作り方の文章から：作り目の目数（「作り目…50目作…（＝1段目）」）と、「合計○段」の記述 */
const normText = t => (t || '').replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xFEE0)).replace(/[＝]/g, '=').replace(/[（]/g, '(').replace(/\s+/g, '');
function castOnFrom(t) { const m = normText(t).match(/作り目を?して(\d+)目作[^(]{0,8}\(=1段目/); return m ? +m[1] : null; }
function totalsFrom(t) {
  const n = normText(t), out = [], re = /合計(\d+)段/g; let m;
  while ((m = re.exec(n))) out.push({ n: +m[1], ctx: n.slice(Math.max(0, m.index - 34), m.index + m[0].length) });
  return out.slice(0, 6);
}
async function ensureTextInfo(p, after) {
  if (p.txtV === 1 || !p.src || p.src.type !== 'pdf') return;
  const info = await pdfInfo(p); if (p !== S.p) return;
  p.castOn = castOnFrom(info.text); p.totals = totalsFrom(info.text); p.txtV = 1;
  // 英語の編み図か（英語の編み方の言葉が多く、日本語がほとんどない）
  const t = info.text || '', en = (t.match(/knit|purl|k2tog|ssk|repeat|stitch|chart/gi) || []).length, ja = (t.match(/[\u3040-\u30ff\u4e00-\u9fff]/g) || []).length;
  if (!p.styleSet && p.kind === 'knit' && en >= 6 && ja < en * 2 && p.style !== 'en') {
    p.style = 'en';
    if (S.ginfo && p === S.p) { p.groups.forEach((l, k) => { const gi = S.ginfo[k]; if (gi && gi.count && !l.ok) { l.guess = guessL(gi, 'en'); l.spread = false; } }); blankDefault(); spreadGuesses(); if (S.view === 'setup') renderSetup(); }
    toast('英語の編み図のようです。英語式の記号で読み取りました（設定の「記号の種類」で変えられます）', { ms: 5000 });
  }
  save();
  if (after) after();
}
/* 全体の1段目が作り目か（段の並びの最初が図の1段目のとき） */
const isCastOn = (p, r) => !!p.castOn && r === 1 && (() => { const a = seqAt(p, 1); return !a.b && a.c === 1; })();
async function ensureSeq(p, after) {
  if (RND(p) || (p.seq !== undefined && p.seqV === 2)) return;
  const had = seqOf(p), r = await detectSeq(p); if (p !== S.p || (r && r.stale) || (p.seq !== undefined && p.seqV === 2)) return;
  p.seqV = 2;
  if (r && r.seq) p.seq = r.seq; else if (p.seq === undefined) p.seq = [];
  save();
  if (r && r.seq) toast((had ? '段の並びを更新しました' : '段の並びを図から読み取りました') + '（全部で' + total(p) + '段）', { ms: 5000 });
  if (after) after();
}
function ago(t) {
  if (!t) return ''; const d = new Date(t), n = new Date();
  if (d.toDateString() === n.toDateString()) return '今日'; const y = new Date(n); y.setDate(n.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return '昨日';
  return (d.getMonth() + 1) + '月' + d.getDate() + '日';
}
async function renderHome() {
  show('home');
  const list = ((await Store.list()) || []).sort((a, b) => (b.lastKnit || b.updated) - (a.lastKnit || a.updated));
  $('#savenote').textContent = Store.persistent ? 'データはこの端末のブラウザにだけ保存されます。ほかの端末とは同期しません。' : 'この表示環境ではデータを保存できません。ページを閉じると進捗が消えます。';
  $('#empty').classList.toggle('hidden', list.length > 0);
  // バックアップのお知らせ：最後のバックアップから14日以上たち、そのあと編んだ作品があるとき
  {
    const last = +prefGet('amizu-lastbk') || 0, snooze = +prefGet('amizu-bksnooze') || 0, now = Date.now(), DAY = 864e5;
    const knitAfter = list.some(p => (p.lastKnit || p.updated || 0) > last), first = Math.min(...list.map(p => p.created || now));
    const show = Store.persistent && list.length && knitAfter && now - (last || first) >= 14 * DAY && now > snooze;
    const nb = $('#bk-nudge'); nb.classList.toggle('hidden', !show);
    if (show) nb.querySelector('p').textContent = last ? '最後のバックアップから' + Math.floor((now - last) / DAY) + '日たちました。' : 'まだバックアップしていません。';
  }
  // 続きを編む：最後に編んだ、編みかけの作品をいちばん上に大きく出す
  { const c = list.find(p => p.ready && !p.finished && p.lastKnit), el = $('#cont'); el.classList.toggle('hidden', !c);
    if (c) { el.dataset.open = c.id; el.querySelector('b').textContent = c.name; el.querySelector('small').textContent = c.row + '段目から ・ 全' + total(c) + '段' + ((c.log || {})[dayKey()] ? '' : ' ・ ' + ago(c.lastKnit)); } }
  $('#v-home').classList.toggle('has', list.length > 0);
  $('#plist').innerHTML = list.map(p => {
    const R = total(p), dn = p.finished ? R : Math.max(0, p.row - 1), f = R ? dn / R : 0, C = 2 * Math.PI * 17;
    const ring = '<svg class="ring" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17" fill="none" stroke="var(--line)" stroke-width="6"/><circle cx="22" cy="22" r="17" fill="none" stroke="' +
      (p.finished ? '#e0b800' : '#22357a') + '" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + (C * f).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 22 22)"/></svg>';
    const sub = !p.ready ? '設定の途中' : p.finished ? '完成！ ・ ' + R + '段' : p.row + '段目 / ' + R + '段' + ((p.log || {})[dayKey()] ? ' ・ <span class="today">今日 ' + p.log[dayKey()] + '段</span>' : p.lastKnit ? ' ・ ' + ago(p.lastKnit) : '');
    const th = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(p.thumb || '') ? p.thumb : '';
    return '<div class="card"><img class="thumb" alt="" src="' + th + '"><div class="meta">' + ring + '<div style="min-width:0"><div class="name">' + esc(p.name) + '</div><div class="sub">' + sub +
      '</div></div><button class="ib more" data-more="' + esc(p.id) + '" aria-label="' + esc(p.name) + 'のメニュー">' + ICON_MORE + '</button></div><button class="open" data-open="' + esc(p.id) + '" aria-label="' + esc(p.name) + 'を開く"></button></div>';
  }).join('');
}
let lpT = 0, lpFired = false;
$('#plist').addEventListener('pointerdown', e => { const o = e.target.closest('[data-open]'); if (!o) return; lpFired = false; lpT = setTimeout(() => { lpFired = true; cardMenu(o.dataset.open); }, 550); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => $('#plist').addEventListener(t, () => clearTimeout(lpT)));
$('#plist').addEventListener('click', e => {
  const m = e.target.closest('[data-more]'); if (m) return cardMenu(m.dataset.more);
  const o = e.target.closest('[data-open]'); if (o && !lpFired) openProject(o.dataset.open);
});
async function cardMenu(id) {
  const p = await Store.get(id); if (!p) return;
  const sh = openSheet('<h2></h2><button class="mi" data-a="ren"><span class="t">名前を変える</span></button><button class="mi" data-a="dup"><span class="t">複製する<small>左右の前身頃のように、同じ図をもう一度編むとき。1段目から始まります。</small></span></button><button class="mi" data-a="bk"><span class="t">バックアップを書き出す<small>編み図と進み具合を1つのファイルにします。別の端末で読み込めます。</small></span></button><button class="mi" data-a="del" style="color:#c4372a"><span class="t">削除する</span></button>');
  sh.querySelector('h2').textContent = p.name;
  sh.onclick = async e => {
    const a = e.target.closest('[data-a]'); if (!a) return; closeSheet();
    if (a.dataset.a === 'ren') renameSheet(p, renderHome);
    if (a.dataset.a === 'bk') exportBackup([p.id]);
    if (a.dataset.a === 'del') confirmSheet('「' + p.name + '」を削除しますか？', '編み図と進捗が消えます。元に戻せません。', '削除する', async () => { await Store.del(p.id); renderHome(); }, true);
    if (a.dataset.a === 'dup') {
      const q = JSON.parse(JSON.stringify(p)); q.id = uid(); q.name = p.name + '（もう1枚）'; q.row = 1; q.stitch = 0; q.finished = false; q.notes = {}; q.log = {}; q.lastKnit = 0; q.created = q.updated = Date.now();
      q.ctrs = (q.ctrs || []).map(c => ({ ...c, cur: 0 }));
      for (const k of ['orig', 'base']) { const b = await Store.getBlob(p.id + ':' + k); if (b) await Store.putBlob(q.id + ':' + k, b); }
      await Store.put(q); renderHome(); toast('複製しました');
    }
  };
}
function renameSheet(p, after) {
  const sh = openSheet('<h2>作品名</h2><input class="field" id="rn" maxlength="60" autofocus><div class="rowbtns"><button class="btn" data-x>やめる</button><button class="btn pri" data-ok>保存</button></div>');
  sh.querySelector('#rn').value = p.name;
  sh.querySelector('[data-x]').onclick = closeSheet;
  sh.querySelector('[data-ok]').onclick = async () => { p.name = sh.querySelector('#rn').value.trim() || p.name; await Store.put(p); closeSheet(); after(); };
}
async function openProject(id) {
  const p = await Store.get(id); if (!p) return;
  busy('編み図を開いています…');
  try { S.p = p; await loadBase(p); done(); if (p.ready) openKnit(); else openSetup({}); }
  catch (e) { done(); toast('編み図を開けませんでした'); }
}

/* ================= 読み込み ================= */
$('#b-new').onclick = () => $('#f-any').click();
$('#b-cam').onclick = () => $('#f-cam').click();
for (const id of ['#f-any', '#f-cam']) $(id).onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); };
const home = $('#v-home');
home.addEventListener('dragover', e => { e.preventDefault(); home.classList.add('drop'); });
home.addEventListener('dragleave', () => home.classList.remove('drop'));
home.addEventListener('drop', e => { e.preventDefault(); home.classList.remove('drop'); const f = e.dataTransfer.files[0]; if (f) importFile(f); });

const PDFJS = window.AMIZU_PDFJS || 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
let pdfjsP = null;
const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
function pdfjs() {
  if (!pdfjsP) pdfjsP = (async () => {
    await loadScript(PDFJS + 'pdf.min.js'); await loadScript(PDFJS + 'pdf.worker.min.js');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; return window.pdfjsLib;
  })().catch(e => { pdfjsP = null; throw e; });
  return pdfjsP;
}
async function openPdf(buf) { const L = await pdfjs(); return L.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise; }
async function renderPdfPage(pdf, n, maxSide = 2400) {
  const pg = await pdf.getPage(n), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: maxSide / Math.max(v1.width, v1.height) });
  const c = Vision.canvasOf(vp.width, vp.height), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  await pg.render({ canvasContext: x, viewport: vp }).promise; return c;
}
async function fileToCanvas(blob) {
  const url = URL.createObjectURL(blob), im = new Image(); im.src = url;
  try { await im.decode(); return Vision.scaled(im, 2400).c; } finally { URL.revokeObjectURL(url); }
}
async function importFile(file) {
  if (/\.json$/i.test(file.name || '') || file.type === 'application/json') return importBackup(file);
  const name = (file.name || '').replace(/\.[^.]+$/, '').slice(0, 40) || '編み図';
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (isPdf) {
    busy('PDFを読み込んでいます…');
    try {
      const pdf = await openPdf(await file.arrayBuffer()); S.src = { file, pdf, name, type: 'pdf' };
      if (pdf.numPages > 1) { done(); showPages(pdf); } else await usePdfPage(1);
    } catch (e) {
      done(); const nm = (e && e.name) || '', ms = String((e && e.message) || '');
      const why = nm === 'PasswordException' ? 'パスワード付きのPDFは読み込めません。パスワードを外したPDFか、画面の写真で試してください。'
        : !window.pdfjsLib || e instanceof Event || /worker|fetch|network|failed to load|loading chunk/i.test(ms) ? 'PDFを読む部品を読み込めませんでした。通信状態を確認して、もう一度試してください。'
        : (nm === 'InvalidPDFException' || nm === 'MissingPDFException' || nm === 'UnexpectedResponseException' || /PDF|empty|zero/i.test(ms)) && window.pdfjsLib ? 'このPDFは壊れているか、PDFではないようです。別のファイルで試してください。'
        : 'PDFを読み込めませんでした。別のファイルで試してください。';
      logErr('pdf', e); toast(why, { ms: 6000 });
    }
  } else {
    busy('写真を読み込んでいます…');
    try { const c = await fileToCanvas(file); S.src = { file, name, type: 'image' }; done(); openCorrect(c, true); }
    catch (e) { done(); toast(/heic|heif/i.test((file.type || '') + (file.name || '')) ? 'HEIC形式の写真を読み込めませんでした。JPEG形式の写真を選んでください。' : '画像を読み込めませんでした。', { ms: 5000 }); }
  }
}
async function showPages(pdf) {
  show('pages'); const box = $('#pages'); box.innerHTML = ''; const btns = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const b = document.createElement('button'); b.innerHTML = '<span>' + n + 'ページ</span>'; b.onclick = () => usePdfPage(n); box.appendChild(b); btns.push(b);
  }
  $('#pg-rec').innerHTML = ''; $('#pg-tip').textContent = '編み図が載っているページをタップしてください。';
  const sc = [];
  for (let n = 1; n <= pdf.numPages && S.view === 'pages'; n++) {
    try { const c = await renderPdfPage(pdf, n, 360); btns[n - 1].prepend(c); sc[n - 1] = pageScore(c); } catch (e) { sc[n - 1] = 0; }
  }
  if (S.view !== 'pages') return;
  // マス目の線が多いページを「編み図らしい」と示す
  const best = Math.max(0, ...sc), rec = best >= 40 ? sc.map((v, i) => v >= best * 0.35 ? i + 1 : 0).filter(Boolean) : [];
  rec.forEach(n => { btns[n - 1].classList.add('rec'); btns[n - 1].insertAdjacentHTML('beforeend', '<em class="recb">編み図らしい</em>'); });
  if (rec.length) {
    $('#pg-tip').textContent = rec.length === 1 ? 'マス目のあるページを見つけました。' : 'マス目のあるページが' + rec.length + 'つあります。編むほうを選んでください。';
    $('#pg-rec').innerHTML = '<div class="pagerec">' + rec.map(n => '<button class="btn pri recpick" data-pg="' + n + '"><span>' + n + 'ページを使う</span></button>').join('') + '</div>';
    $('#pg-rec').querySelectorAll('[data-pg]').forEach(b => {
      const src = btns[+b.dataset.pg - 1].querySelector('canvas');
      if (src) { const t = document.createElement('canvas'), h = 132, w = Math.round(src.width * h / src.height); t.width = w * 2; t.height = h * 2; t.style.width = w + 'px'; t.style.height = h + 'px'; t.getContext('2d').drawImage(src, 0, 0, t.width, t.height); b.prepend(t); }
      b.onclick = () => usePdfPage(+b.dataset.pg); });
  }
}
function pageScore(c) {
  try { const m = Vision.lineMap(c, false), W = c.width, H = c.height;
    const lh = m.h.filter(l => l.e - l.s > W * 0.15).length, lv = m.v.filter(l => l.e - l.s > H * 0.08).length;
    return lh >= 5 && lv >= 5 ? lh * lv : 0; } catch (e) { return 0; }
}
async function usePdfPage(n) {
  busy('ページを描いています…');
  try {
    const c = await renderPdfPage(S.src.pdf, n), p = newProject(S.src.name, 'pdf'); p.src.page = n;
    await Store.putBlob(p.id + ':orig', S.src.file); await setBase(p, c, false); S.p = p; save(true);
    done(); openSetup({ detect: true });
  } catch (e) { done(); toast('ページを描けませんでした'); }
}
async function sourceCanvas(p) {
  const b = await Store.getBlob(p.id + ':orig'); if (!b) return baseCanvas();
  if (p.src.type === 'pdf') return renderPdfPage(await openPdf(await b.arrayBuffer()), p.src.page);
  return fileToCanvas(b);
}

/* ================= ハンドルと拡大鏡 ================= */
let loupeEl = null;
function loupe(src, cx, cy, sx, sy, snap) {
  if (!loupeEl) { loupeEl = document.createElement('canvas'); loupeEl.className = 'loupe'; document.body.appendChild(loupeEl); }
  const d = dpr(), z = 3.4, W = 150; loupeEl.width = loupeEl.height = W * d; loupeEl.style.display = 'block'; loupeEl.classList.toggle('snap', !!snap);
  loupeEl.style.left = clamp(cx - W / 2, 4, innerWidth - W - 4) + 'px'; loupeEl.style.top = (cy - W - 44 < 4 ? cy + 44 : cy - W - 44) + 'px';
  const x = loupeEl.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W * d, W * d);
  const k = src.width / src.getBoundingClientRect().width, sw = W / z * k;
  x.drawImage(src, sx * k - sw / 2, sy * k - sw / 2, sw, sw, 0, 0, W * d, W * d);
  x.strokeStyle = '#ff6f5e'; x.lineWidth = 2 * d; x.beginPath(); x.moveTo(W * d / 2, W * d / 2 - 14 * d); x.lineTo(W * d / 2, W * d / 2 + 14 * d); x.moveTo(W * d / 2 - 14 * d, W * d / 2); x.lineTo(W * d / 2 + 14 * d, W * d / 2); x.stroke();
}
const hideLoupe = () => { if (loupeEl) loupeEl.style.display = 'none'; };
function handles(stage, o) {
  stage.querySelectorAll('.hd').forEach(h => h.remove());
  let kt = 0;
  const els = o.pts().map((_, i) => {
    const h = document.createElement('div'); h.className = 'hd' + (o.kinds && o.kinds[i] ? ' ' + o.kinds[i] : ''); h.tabIndex = 0; h.setAttribute('role', 'button'); h.setAttribute('aria-label', o.labels[i] + '（矢印キーで動かせます）');
    stage.appendChild(h);
    h.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId); o.start && o.start(i);
      const r0 = stage.getBoundingClientRect(), c0 = o.toCss(o.pts()[i]), offX = e.clientX - r0.left - c0[0], offY = e.clientY - r0.top - c0[1];
      const move = ev => {
        const r = stage.getBoundingClientRect(), x = clamp(ev.clientX - r.left - offX, 0, r.width), y = clamp(ev.clientY - r.top - offY, 0, r.height);
        o.set(i, o.fromCss(x, y)); place(); o.redraw(); loupe(stage.querySelector('canvas'), ev.clientX, ev.clientY, x, y, o.snapHint && o.snapHint(i));
      };
      const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); hideLoupe(); o.end && o.end(); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
    h.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
      e.preventDefault(); o.start && !kt && o.start(i); const c = o.toCss(o.pts()[i]); o.set(i, o.fromCss(c[0] + d[0] * 2, c[1] + d[1] * 2)); place(); o.redraw();
      clearTimeout(kt); kt = setTimeout(() => { kt = 0; o.end && o.end(true); }, 500);
    });
    return h;
  });
  function place() { o.pts().forEach((pt, i) => { const [x, y] = o.toCss(pt); els[i].style.left = x + 'px'; els[i].style.top = y + 'px'; }); }
  place(); return place;
}

/* ================= 範囲を手で合わせる ================= */
/* 罫線の一覧（画像ごとに1回だけ計算） */
function gridLines() {
  if (!S.lines || S.lines.img !== S.img) S.lines = { img: S.img, m: Vision.lineMap(baseCanvas(), S.p.src.type === 'image') };
  return S.lines.m;
}
/* 近くの罫線に吸い付く。ax: 'x'|'y'|'xy'。tol は画像の画素 */
function snapTo(x, y, ax, tol) {
  if (S.p.snap === false) return { x, y, hit: false };
  const L = gridLines(); let bx = null, by = null, dx = tol, dy = tol;
  if (ax.includes('x')) for (const l of L.v) { const d = Math.abs(l.p - x); if (d < dx && y >= l.s - tol * 2 && y <= l.e + tol * 2) { dx = d; bx = l.p; } }
  if (ax.includes('y')) for (const l of L.h) { const d = Math.abs(l.p - y); if (d < dy && x >= l.s - tol * 2 && x <= l.e + tol * 2) { dy = d; by = l.p; } }
  return { x: bx ?? x, y: by ?? y, hit: bx != null || by != null, hx: bx != null, hy: by != null };
}
const snapTol = () => { const g = S.p && S.p.grid, cell = g ? Math.min((g.x1 - g.x0) / g.cols, (g.y1 - g.y0) / g.rows) : 1e9; return Math.min(16 / (S.k || 1), Math.max(3, cell * 0.4)); };
/* 範囲の変更を覚えて、取り消せるようにする */
function pushHist() {
  const g = S.p.grid; S.gh = S.gh || [];
  S.gh.push({ x0: g.x0, y0: g.y0, x1: g.x1, y1: g.y1, rows: g.rows, cols: g.cols }); if (S.gh.length > 20) S.gh.shift();
}
function undoRange() {
  const h = (S.gh || []).pop(); if (!h) return;
  Object.assign(S.p.grid, h); delete S.p.grid.ys; S.selG = -1; renderAdjust(); drawStage(); renderSteppers(); gridChanged();
}
function renderSteppers() { const r = $('#st-rows'), c = $('#st-cols'); if (r) r.value = S.p.grid.rows; if (c) c.value = S.p.grid.cols; }
/* 囲んだ範囲の中の罫線を数えて、段数・目数を入れる（数を手で入れたときはそのまま） */
// 戻り値：'set'（数を変えた）／'same'（同じだった）／'fail'（数えられない）／'skip'（数えない設定）
function recount(quiet, noHist) {
  const p = S.p, g = p.grid; if (p.manualCount || p.kind === 'round' || g.cols <= 1 || p.cro) return 'skip';
  const n = Vision.countIn(gridLines(), g); if (!n.rows || !n.cols) return 'fail';
  if (n.rows === g.rows && n.cols === g.cols) return 'same';
  if (!noHist) pushHist(); g.rows = n.rows; g.cols = n.cols; delete g.ys; renderSteppers();
  if (!quiet) toast('囲んだ中を数えて、段数' + n.rows + '・目数' + n.cols + 'にしました', { ms: 6000, undoFn: undoRange, label: '数を戻す' });
  return 'set';
}
/* 範囲を手で変えたあと：吸い付き・数え直し・記号のまとめ直し（取り消し用の記録は、直前の手の操作で済んでいる） */
function rangeDone() {
  const g = S.p.grid, prev = S.cmStart || (S.gh || [])[(S.gh || []).length - 1]; S.cmStart = null; if (g.x0 > g.x1) [g.x0, g.x1] = [g.x1, g.x0]; if (g.y0 > g.y1) [g.y0, g.y1] = [g.y1, g.y0];
  // 上下の端が変わったときだけ、段ごとの境目（かぎ針の読み取り結果など）を捨てる
  if (!prev || prev.y0 !== g.y0 || prev.y1 !== g.y1) delete g.ys;
  recount(false, true); S.selG = -1; S.cmDirty = false; renderAdjust(); gridChanged();
}
// 角のモードやなぞるモードを抜けるとき、動かした範囲を必ず反映する
function leaveCorner() {
  const was = S.cm >= 0 || S.trace, dirty = S.cmDirty; S.cm = -1; S.trace = false; S.tracing = null;
  if (was && dirty && S.p && S.p.grid && S.p.kind !== 'round') rangeDone(); else S.cmStart = null;
}
const CORNER = ['左上の角', '右上の角', '右下の角', '左下の角'];
const cornerPt = (g, i) => [i === 0 || i === 3 ? g.x0 : g.x1, i < 2 ? g.y0 : g.y1];
function setCorner(g, i, x, y) { if (i === 0 || i === 3) g.x0 = x; else g.x1 = x; if (i < 2) g.y0 = y; else g.y1 = y; }
/* 角を拡大して合わせるモードと、なぞって囲むモードの操作盤 */
function renderAdjust() {
  const el0 = $('#s-adj'), p = S.p, el = el0 && { set innerHTML(h) { if (el0._h !== h) { el0._h = h; el0.innerHTML = h; } } }; if (!el0 || p.kind === 'round') { if (el0) el0.innerHTML = ''; return; }
  const undo = (S.gh || []).length ? '<button class="btn ghost" id="a-undo">取り消す</button>' : '';
  if (S.cm >= 0) {
    const g = p.grid, [x, y] = cornerPt(g, S.cm), sn = snapTo(x, y, 'xy', 0.75);
    el.innerHTML = '<div class="adj"><div class="adj-h"><b>' + CORNER[S.cm] + '</b>（' + (S.cm + 1) + '/4）<span class="adj-st' + (sn.hx && sn.hy ? ' ok' : '') + '">' + (sn.hx && sn.hy ? '罫線にぴったり' : '罫線の交わる所をタップするか、丸を動かしてください') + '</span></div>' +
      '<div class="adj-row"><button class="btn" id="a-prev">◀ 前の角</button><div class="nudge" role="group" aria-label="1画素ずつ動かす">' +
      [['←', -1, 0, '左へ'], ['↑', 0, -1, '上へ'], ['↓', 0, 1, '下へ'], ['→', 1, 0, '右へ']].map(([t, dx, dy, l]) => '<button class="btn ghost" data-nx="' + dx + '" data-ny="' + dy + '" aria-label="' + l + '1画素">' + t + '</button>').join('') +
      '</div><button class="btn" id="a-next">次の角 ▶</button></div><div class="bar">' + undo + '<button class="btn pri" id="a-done">完了</button></div></div>';
    return;
  }
  if (S.trace) { el.innerHTML = '<div class="adj"><div class="adj-h"><b>なぞって囲む</b><span class="adj-st">編み図の左上から右下へ、指で斜めになぞってください</span></div><div class="bar"><button class="btn ghost" id="a-tcancel">やめる</button></div></div>'; return; }
  el.innerHTML = '<div class="bar adj-bar"><button class="btn" id="a-corner">角を拡大して合わせる</button><button class="btn ghost" id="a-trace">なぞって囲む</button>' + undo + (S.zoom ? '<button class="btn ghost" id="a-unzoom">拡大を戻す</button>' : '') +
    '<label class="chk"><input type="checkbox" id="a-snap"' + (p.snap === false ? '' : ' checked') + '> 罫線に吸い付く</label></div>' +
    (p.manualCount ? '<p class="tip">段数・目数は手で入れた数のままにしています。<button class="btn ghost" id="a-auto">囲んだ中を数え直す</button></p>' : '');
}
/* 設定画面の図：2本指で拡大・移動、角のモードでのタップ、なぞって囲む */
function stageGestures() {
  const cv = $('#g-cv'); if (!cv || cv.dataset.gs) return; cv.dataset.gs = '1';
  const P = new Map(); let pin = null, tr = null;
  const img = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / S.k + S.vr.x, (e.clientY - r.top) / S.k + S.vr.y]; };
  cv.addEventListener('pointerdown', e => {
    P.set(e.pointerId, [e.clientX, e.clientY]);
    if (P.size === 2) { tr = null; S.tracing = null; const [a, b] = [...P.values()]; pin = { d0: Math.hypot(a[0] - b[0], a[1] - b[1]), vr: { ...S.vr }, k: S.k, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; }
    if (S.trace && S.p.kind !== 'round') { cv.setPointerCapture(e.pointerId); tr = img(e); S.tracing = [tr, tr]; }
  });
  cv.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]);
    if (pin && P.size >= 2) {
      const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), f = clamp(d / pin.d0, 0.2, 12), r = cv.getBoundingClientRect();
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], W = S.img.naturalWidth, H = S.img.naturalHeight;
      const cx = (pin.m[0] - r.left) / pin.k + pin.vr.x, cy = (pin.m[1] - r.top) / pin.k + pin.vr.y, w = clamp(pin.vr.w / f, 20, W), h = w * pin.vr.h / pin.vr.w;
      S.zoom = { x: cx - (m[0] - r.left) / (pin.k * f), y: cy - (m[1] - r.top) / (pin.k * f), w, h }; S.zoomK = pin.k * f; drawStage(); return;
    }
    if (tr) { S.tracing = [tr, img(e)]; drawStage(); }
  });
  const up = e => {
    P.delete(e.pointerId); if (P.size < 2 && pin) { pin = null; renderAdjust(); }
    if (tr && S.tracing) {
      const [[ax, ay], [bx, by]] = S.tracing; tr = null; S.tracing = null;
      if (Math.abs(bx - ax) > 8 / S.k && Math.abs(by - ay) > 8 / S.k) {
        pushHist(); const g = S.p.grid, box = { x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) };
        const f = S.p.snap === false ? box : Vision.fitBox(gridLines(), box); g.x0 = f.x0; g.y0 = f.y0; g.x1 = f.x1; g.y1 = f.y1; S.trace = false; S.zoom = null; drawStage(); rangeDone();
      } else drawStage();
    }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
/* 角のモード：図をタップした所へ角を動かす */
function cornerTap(ix, iy) {
  const g = S.p.grid; pushHist(); const sn = snapTo(ix, iy, 'xy', snapTol()); setCorner(g, S.cm, sn.x, sn.y); S.cmDirty = true; drawStage(); renderAdjust();
}

/* ================= 写真の補正 ================= */
const C = {};
function openCorrect(src, isNew) {
  Object.assign(C, { src0: src, src, isNew, mode: 'corners', enh: isNew ? 'auto' : (S.p.enhance && S.p.enhance !== 'none' ? S.p.enhance : 'auto'), warped: null, out: null });
  show('correct'); detectCorners();
}
function detectCorners() { const r = Vision.findCorners(C.src); C.pts = r.pts; C.auto = r.auto; cornersMode(); }
function cornersMode() {
  C.mode = 'corners'; $('#c-bar1').classList.remove('hidden'); $('#c-bar2').classList.add('hidden'); $('#c-title').textContent = 'ゆがみを直す';
  $('#c-tip').textContent = (C.auto ? '四隅を自動で見つけました。ずれていたら黄色い丸を動かして合わせ、「まっすぐにする」を押してください。' : '黄色い丸を、編み図のマス目の四隅に合わせてください。') + ' 本は平らに押さえて撮ると、精度が上がります。';
  drawCorrect();
}
function drawCorrect() {
  const stg = $('#c-stage'), cv = $('#c-cv'), corners = C.mode === 'corners';
  const img = corners ? C.src : (C.before ? C.warped : C.out);
  const maxW = stg.parentElement.clientWidth, barEl = corners ? $('#c-bar1') : $('#c-bar2');
  const other = ($('#v-correct .top')?.offsetHeight || 56) + $('#c-tip').offsetHeight + barEl.offsetHeight + 64;
  const maxH = Math.max(240, Math.min(innerHeight * 0.72, innerHeight - other)), k = Math.min(maxW / img.width, maxH / img.height);
  const w = img.width * k, h = img.height * k, d = dpr(); C.k = k;
  stg.style.width = w + 'px'; stg.style.height = h + 'px'; cv.width = w * d; cv.height = h * d;
  const x = cv.getContext('2d'); x.setTransform(d * k, 0, 0, d * k, 0, 0); x.drawImage(img, 0, 0);
  if (corners) {
    x.setTransform(d, 0, 0, d, 0, 0); const q = C.pts.map(p => [p[0] * k, p[1] * k]);
    x.beginPath(); x.rect(0, 0, w, h); x.moveTo(q[0][0], q[0][1]); for (let i = 3; i >= 0; i--) x.lineTo(q[i][0], q[i][1]); x.closePath();
    x.fillStyle = 'rgba(10,12,24,.42)'; x.fill('evenodd');
    x.beginPath(); q.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath();
    x.lineWidth = 4; x.strokeStyle = '#ffe14d'; x.stroke(); x.lineWidth = 1.5; x.strokeStyle = '#22357a'; x.stroke();
    if (!C.place || C.placeFor !== C.src) {
      C.placeFor = C.src;
      C.place = handles(stg, { pts: () => C.pts, labels: ['左上の角', '右上の角', '右下の角', '左下の角'], toCss: p => [p[0] * C.k, p[1] * C.k], fromCss: (a, b) => [a / C.k, b / C.k], set: (i, p) => { C.pts[i] = p; }, redraw: drawCorrect });
    } else C.place();
  } else stg.querySelectorAll('.hd').forEach(h => h.remove());
  if (!corners) C.placeFor = null;
}
function rotate(dir) {
  const s = C.src, c = Vision.canvasOf(s.height, s.width), x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2); x.rotate(dir * Math.PI / 2); x.drawImage(s, -s.width / 2, -s.height / 2);
  C.src = c; C.placeFor = null; detectCorners();
}
$('#c-rotl').onclick = () => rotate(-1);
$('#c-rotr').onclick = () => rotate(1);
$('#c-auto').onclick = () => { detectCorners(); toast(C.auto ? '四隅を探しなおしました' : '四隅を自動で見つけられませんでした。手で合わせてください。'); };
$('#c-warp').onclick = async () => {
  busy('まっすぐにしています…'); await frame();
  try { C.warped = Vision.rectify(Vision.warp(C.src, C.pts), C.src).canvas; await applyEnh(); C.mode = 'result'; $('#c-bar1').classList.add('hidden'); $('#c-bar2').classList.remove('hidden'); $('#c-title').textContent = '明るさを整える';
    $('#c-tip').textContent = '影や照明のむらを補正しました。配色の編み図は「弱」か「なし」がおすすめです。'; drawCorrect(); }
  finally { done(); }
};
async function applyEnh() {
  busy('明るさを補正しています…'); await frame();
  C.out = Vision.enhance(C.warped, C.enh); done();
  document.querySelectorAll('#c-enh button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === C.enh));
}
$('#c-enh').onclick = async e => { const b = e.target.closest('button'); if (!b) return; C.enh = b.dataset.v; await applyEnh(); drawCorrect(); };
const hold = $('#c-hold');
hold.addEventListener('pointerdown', () => { C.before = true; drawCorrect(); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(t => hold.addEventListener(t, () => { if (C.before) { C.before = false; drawCorrect(); } }));
$('#c-redo').onclick = cornersMode;
$('#c-skip').onclick = () => { C.enh = 'none'; finishCorrect(C.src); };
$('#c-next').onclick = () => finishCorrect(C.out);
async function finishCorrect(canvas) {
  busy('保存しています…');
  try {
    let p = S.p;
    if (C.isNew) { p = newProject(S.src.name, 'image'); await Store.putBlob(p.id + ':orig', S.src.file); }
    p.enhance = C.enh; await setBase(p, canvas, p.src.type === 'image');
    p.grid = null; p.assign = []; p.groups = []; p.round = null; S.p = p; save(true);
    done(); openSetup({ detect: true });
  } catch (e) { done(); toast('保存できませんでした'); }
}
window.addEventListener('resize', () => { if (S.view === 'correct') drawCorrect(); if (S.view === 'setup') drawStage(); });

/* ================= かんたん設定 ================= */
const craft = () => S.p.kind === 'knit' ? 'knit' : 'crochet';
/* 記号の流儀：日本式（JIS）か英語式か。英語式は裏目が「•」、2目一度が斜め線1本など */
const styleOf = () => (S.p && S.p.style) || 'jp';
/* 編み込み模様の色の名前 */
function colorName(c) {
  const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, sat = mx - mn;
  if (sat < 28) return l > 225 ? '白' : l > 175 ? '薄い灰' : l > 95 ? '灰' : '黒';
  let h; if (mx === r) h = ((g - b) / sat) % 6; else if (mx === g) h = (b - r) / sat + 2; else h = (r - g) / sat + 4; h = (h * 60 + 360) % 360;
  const dark = l < 80, light = l > 190;
  if (h < 15 || h >= 340) return light ? '桃' : dark ? 'えんじ' : '赤';
  if (h < 40) return l < 110 ? '茶' : light ? 'ベージュ' : '橙';
  if (h < 70) return dark ? 'からし' : light ? 'クリーム' : '黄';
  if (h < 160) return dark ? '深緑' : light ? '若草' : '緑';
  if (h < 200) return light ? '水色' : dark ? '青緑' : '青緑';
  if (h < 250) return dark ? '紺' : light ? '水色' : '青';
  if (h < 290) return light ? '薄紫' : '紫';
  return light ? '桃' : '赤紫';
}
const hexOf = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
/* まとまりの色の名前（同じ名前が2つあれば「青1」「青2」） */
function colorNames(p) {
  const out = new Map(), seen = new Map();
  (p.groups || []).forEach((l, k) => { if (l && l.color) { const n = colorName(l.color); seen.set(n, (seen.get(n) || 0) + 1); } });
  const idx = new Map(), byKey = new Map();
  (p.groups || []).forEach((l, k) => {
    if (!l || !l.color) return; const key = l.color.join(','); if (byKey.has(key)) { out.set(k, byKey.get(key)); return; }
    const n = colorName(l.color); let nm = n;
    if (seen.get(n) > 1) { const sameCol = new Set((p.groups || []).filter(q => q && q.color && colorName(q.color) === n).map(q => q.color.join(','))); if (sameCol.size > 1) { idx.set(n, (idx.get(n) || 0) + 1); nm = n + idx.get(n); } }
    byKey.set(key, nm); out.set(k, nm);
  });
  return out;
}
const symOf = g => { const l = S.p.groups[g]; return (l && (l.sym || (l.guess && l.guess[0]))) || 'same'; };
const wsOf = g => { const l = S.p.groups[g]; return (l && l.wsSym) || SYM.ws(symOf(g)); };
const nameOf = k => (SYM.D[k] || SYM.D.same).n;
/* 読み取りに自信のないまとまり（まだ確かめていないもの）：1〜2か所しかない記号、右上・左上を決めきれない交差 */
function lowConf(g) {
  const p = S.p, l = p && p.groups[g]; if (!l || (l.ok && !l.auto) || l.picked) return false;
  const gi = S.ginfo && S.ginfo[g], key = symOf(g), d = SYM.D[key] || {};
  if ((gi && gi.legend === key) || l.legendK === key) return false;
  if (gi ? (gi.blank || gi.nocell) : ['kb', 'pb', 'none', 'cblank'].includes(key)) return false;
  let span = gi ? gi.span : 0, cnt = gi ? gi.count : 0;
  if (!gi) { if (S.gcP !== p.assign) { S.gcP = p.assign; S.gc = new Map(); const st = new Set((p.spans || []).map(sp => { const G = blkGrid(p, sp[3] || 0); if (!G) return -1; return blkOff(p, sp[3] || 0) + sp[0] * G.cols + sp[1]; }));
      const cov = new Set(); for (const sp of p.spans || []) { const G = blkGrid(p, sp[3] || 0); if (!G) continue; const i0 = blkOff(p, sp[3] || 0) + sp[0] * G.cols + sp[1]; for (let q = 1; q < sp[2]; q++) cov.add(i0 + q); S.gc.set('s' + p.assign[i0], sp[2]); }
      p.assign.forEach((a, i) => { if (!cov.has(i)) S.gc.set(a, (S.gc.get(a) || 0) + 1); }); }
    cnt = S.gc.get(g) || 0; span = S.gc.get('s' + g) || 0; }
  if (cnt <= 2) return true;
  if (span && !d.dec && key !== 'knot' && !(gi ? gi.crossSide : l.side)) return true;
  return false;
}
// マス1つ：まとまりに自信がない、または仲間と形がはっきり違う
function lowCell(i, g) { return lowConf(g) || (Array.isArray(S.p.doubt) && S.p.doubt.includes(i)); }
// 記号の絵（キャンバスに描くため、読み込んでおく）
const symImgs = new Map();
function symImgL(k) { let im = symImgs.get(k); if (!im) { im = new Image(); im.onload = () => { if (S.chkDraw) S.chkDraw(); }; im.src = symURL(k); symImgs.set(k, im); } return im.complete && im.naturalWidth ? im : null; }
function region(p, m = 0.04) {
  if (RND(p)) { const r = p.round; return { x: r.cx - r.r * (1 + m * 2), y: r.cy - r.r * (1 + m * 2), w: r.r * 2 * (1 + m * 2), h: r.r * 2 * (1 + m * 2) }; }
  const bs = [p.grid, ...XB(p)], g = { x0: Math.min(...bs.map(b => b.x0)), x1: Math.max(...bs.map(b => b.x1)), y0: Math.min(...bs.map(b => b.y0)), y1: Math.max(...bs.map(b => b.y1)), cols: p.grid.cols };
  const gw = g.x1 - g.x0, gh = g.y1 - g.y0, mx = gw * m + gw / g.cols * 2.4, my = gh * m;
  return { x: g.x0 - mx, y: g.y0 - my, w: gw + 2 * mx, h: gh + 2 * my };
}
function defaultGrid(w, h) { return { x0: w * 0.1, x1: w * 0.9, y0: h * 0.1, y1: h * 0.9, rows: 10, cols: 10 }; }
async function openSetup(o) {
  S.cm = -1; S.trace = false; S.tracing = null; S.zoom = null; S.gh = []; S.cmDirty = false;
  const sm0 = prefGet('amizu-setupmode'); S.smode = sm0 === 'detail' || sm0 === 'all' ? sm0 : sm0 === 'simple' ? 'simple' : uiFull() ? 'detail' : 'simple'; S.stab = 'range';
  const FT = { s1: 'range', s2: 'how', s3: 'sym', s4: 'prev', s5: 'seq' };
  if (o.focus && FT[o.focus]) { S.stab = FT[o.focus]; if (S.smode === 'simple' && o.focus === 's5') S.smode = 'detail'; }
  const p = S.p; show('setup'); busy('編み図を読み取っています…'); await frame();
  try {
    const bc = baseCanvas(); S.full = false; S.selG = -1;
    if (o.detect || (!p.grid && !p.round)) { const g = Vision.detectGrid(bc, p.src.type === 'image'); S.auto = !!g; p.grid = g || defaultGrid(bc.width, bc.height); }
    else S.auto = true;
    if (p.kind === 'round' && !p.round) initRound();
    S.T = await Vision.templates(); await symsReady;
    if (p.kind !== 'round') computeGroups(!(p.assign && p.assign.length === nCells(p)));
    var upg = upgradeGuesses(p); if (upg.length) save();
    var lgN = 0; if (p.kind !== 'round' && S.src && S.src.pdf && !p.legendDone) { const t0 = performance.now(); try { if (await readLegend(p)) { lgN = applyLegend(p); save(); } } catch (e) { console.warn('legend', e); } S.legendMs = performance.now() - t0; }
  } catch (e) { console.error(e); }
  done(); renderSetup(); ensureTextInfo(p, () => { if (S.view === 'setup') renderSeq(); });
  if (S.repaired) { toast('文字や線が重なった' + S.repaired + 'マスを、繰り返しの同じ位置のマスから埋めました。違っていたらマスをタップして直せます。', { ms: 6000 }); S.repaired = 0; }
  if (upg && upg.length) toast('記号の推測を新しくしました：' + upg.join('、'), { ms: 5000 });
  else if (lgN) toast('編み図の凡例と照らし合わせて、' + lgN + '種類の記号の名前を決めました。', { ms: 4500 }); ensureSeq(p, () => { if (S.view === 'setup') { drawStage(); renderGroups(); renderPreview(); updateGoNote(); renderSeq(); } });
  if (o.focus && S.smode !== 'detail') setTimeout(() => document.getElementById(o.focus)?.scrollIntoView({ behavior: 'smooth' }), 60);
}
function initRound() {
  const w = S.img.naturalWidth, h = S.img.naturalHeight;
  S.p.round = { cx: w / 2, cy: h / 2, r: Math.min(w, h) * 0.4, rows: 8, dir: 'ccw' };
}
function computeGroups(recluster) {
  const p = S.p, bc = baseCanvas(), all = [], spans = [];
  for (let b = 0; b <= XB(p).length; b++) {
    const f = Vision.cellFeatures(bc, blkGrid(p, b), b ? null : p.noSpan), off = all.length;
    // 地の色の番号はブロックごとなので、ブロックで区別する
    for (const x of f) { x.fc = b * 100 + (x.fc || 0); all.push(x); }
    if (f.colorwork) all.colorwork = true;
    all.palette = all.palette || {}; (f.palette || []).forEach((c, i) => { all.palette[b * 100 + i] = c; });
    for (const sp of f.spans) spans.push({ ...sp, i0: sp.i0 + off, blk: b });
  }
  all.spans = spans; all.cols = p.grid.cols; S.feats = all;
  if (!recluster && (p.v !== 2 || !p.assign || p.assign.length !== all.length || !Vision.consistent(S.feats, p.assign))) recluster = true;
  if (recluster) {
    const old = S.ginfo ? S.ginfo.map((gi, k) => ({ gi, lab: p.groups[k] })).filter(o => o.lab && o.lab.ok) : [];
    let r = Vision.cluster(S.feats, p.thr);
    // 文字や波線が重なったマスを、繰り返しの同じ位置のマスから埋める
    const dims = []; let off = 0; for (let b = 0; b <= XB(p).length; b++) { const g = blkGrid(p, b); dims.push({ off, rows: g.rows, cols: g.cols }); off += g.rows * g.cols; }
    if (off === S.feats.length && !window.__noRepair) { const fx = Vision.repair(S.feats, r.assign, dims); if (fx.fixed) { r = fx; S.repaired = S.lastRepaired = fx.fixed; } }
    p.assign = r.assign; S.ginfo = r.groups; p.guessV = GUESS_V;
    p.groups = r.groups.map(g => {
      let best = null, bd = 0.22; for (const o of old) { const d = Vision.groupDist(g, o.gi); if (d < bd) { bd = d; best = o.lab; } }
      const guess = guessL(g), side = g.crossSide || null;
      return best ? { ...best, guess, spread: false, side } : { sym: null, ok: false, guess, side };
    });
  } else {
    S.ginfo = Vision.regroup(S.feats, p.assign);
    S.ginfo.forEach((g, k) => { if (!p.groups[k]) p.groups[k] = { sym: null, ok: false, guess: [] }; if (!p.groups[k].guess || !p.groups[k].guess.length) p.groups[k].guess = g.count ? guessL(g) : ['same']; });
  }
  p.v = 2; p.spans = S.feats.spans.map(s => [s.gi, s.c, s.len, s.blk]);
  // 仲間と形がはっきり違うマス（読み違いの疑い）。確かめたマスは外す
  if (recluster || !Array.isArray(p.doubt)) { try { p.doubt = Vision.outliers(S.feats, p.assign, S.ginfo); } catch (e) { p.doubt = []; } }
  // 編み込み模様：まとまりごとの地の色を覚える（編む画面では画像を読み直さないため）
  p.colorwork = !!S.feats.colorwork;
  S.ginfo.forEach((g, k) => { const l = p.groups[k]; if (!l) return; if (p.colorwork && g.color && !g.nocell) l.color = g.color; else delete l.color; });
  blankDefault(); spreadGuesses();
}
/* 同じ長さのまたがる記号が複数あるときは、最初の推測が重ならないようにずらす */
/* 推測の仕組みを新しくしたときに上げる番号 */
const GUESS_V = 3;
/* 前の推測の仕組みで作った作品：自動の推測のままのまとまりを、新しい推測に更新する。
   ユーザーが一覧から選んだ名前はそのまま。戻り値は変わった記号の名前 */
function upgradeGuesses(p) {
  if (RND(p) || p.guessV === GUESS_V || !S.ginfo || !S.T) return [];
  const changed = [];
  S.ginfo.forEach((g, k) => {
    const l = p.groups[k]; if (!l || !g.count || g.blank || g.nocell) return;
    const ng = Vision.guess(g, craft(), S.T, styleOf()), top = ng[0], D = SYM.D;
    l.side = g.crossSide || null;
    if (!l.ok) { l.guess = ng; l.spread = false; return; }
    if (!top || l.sym === top) return;
    const cur = D[l.sym] || {};
    // またがる記号：交差編みの推測のままで、新しい推測がはっきり減らし目なら直す
    const spanFix = g.span && (D[top] || {}).dec && !cur.dec && (l.sym === 'cable' || l.sym === 'same' || (cur.span && !cur.dec));
    // 交差編みの右上・左上：前の自動の推測（一覧の中のもの）のままなら、判別できた向きにする
    const sideFix = g.span && g.crossSide && !(D[top] || {}).dec && (l.guess || []).includes(l.sym) && !l.picked;
    // 1マスの記号：前の推測をそのまま使っていたら、新しい推測にする
    const singleFix = !g.span && (l.guess || [])[0] === l.sym;
    if (spanFix || singleFix || sideFix) { l.sym = top; l.guess = ng; changed.push(nameOf(top)); }
  });
  spreadGuesses(); p.guessV = GUESS_V;
  return [...new Set(changed)];
}
function spreadGuesses() {
  const p = S.p, byLen = new Map();
  S.ginfo.forEach((g, i) => { if (g.count && g.span && !p.groups[i].ok && !p.groups[i].spread && !p.groups[i].side && !(SYM.D[(p.groups[i].guess || [])[0]] || {}).dec) { if (!byLen.has(g.span)) byLen.set(g.span, []); byLen.get(g.span).push(i); } });
  for (const list of byLen.values()) list.forEach((i, k) => { const gs = p.groups[i].guess, n = gs.length; if (n > 1) p.groups[i].guess = gs.map((_, j) => gs[(j + k) % n]); p.groups[i].spread = true; });
}
/* 空白のマスの推測：表目の「｜」がたくさん描かれていれば、空白は裏目 */
function blankDefault() {
  const p = S.p; if (craft() !== 'knit' || !S.ginfo) return;
  let k = 0, tot = 0; const bgs = [];
  S.ginfo.forEach((g, i) => { if (!g.count || g.span) return; if (g.blank && !g.nocell) bgs.push(i); tot += g.count; if (!g.blank && symOf(i) === 'k') k += g.count; });
  // 「｜」がたくさん描かれていれば空白は裏目。英語式と編み込み模様では、空白はふつう表目
  const purl = k > tot * 0.05 && !p.colorwork && styleOf() !== 'en';
  for (const bg of bgs) if (!p.groups[bg].ok) p.groups[bg].guess = purl ? ['pb', 'kb', 'none'] : ['kb', 'pb', 'none'];
}
const spanOfCell = i => { const p = S.p, q = cellPos(p, i); return q && (p.spans || []).find(s => (s[3] || 0) === q.b && s[0] === q.r && q.c >= s[1] && q.c < s[1] + s[2]) || null; };
function groupThumb(g, h) {
  const gi = S.ginfo[g], q = cellPos(S.p, gi.rep) || { G: S.p.grid, r: 0, c: 0 }, G = q.G, len = gi.span || 1, cw = (G.x1 - G.x0) / G.cols, ch = (G.y1 - G.y0) / G.rows;
  const wpx = Math.min(h * len, len >= 3 ? 280 : 150), hpx = Math.max(16, Math.round(len > 1 ? wpx / len * ch / cw : h));
  const c = Vision.canvasOf(wpx * 2, hpx * 2), x = c.getContext('2d'), r = q.r, col = q.c;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  const k = Math.min(c.width / (cw * len), c.height / ch);
  x.drawImage(S.img, G.x0 + col * cw, G.y0 + r * ch, cw * len, ch, (c.width - cw * len * k) / 2, (c.height - ch * k) / 2, cw * len * k, ch * k);
  c.style.cssText = 'width:' + wpx + 'px;height:' + hpx + 'px;flex:none;border-radius:6px;border:1px solid var(--line);background:#fff';
  return c;
}
const CH = {
  kind: [['knit', '棒針', 'マス目の記号図', '<path d="M14 40L34 8M24 42L44 10" stroke="#22357a" stroke-width="3.5" stroke-linecap="round"/><circle cx="33" cy="9" r="3" fill="#ff6f5e"/><circle cx="43" cy="11" r="3" fill="#ff6f5e"/>'],
    ['crochet', 'かぎ針（往復編み）', '方眼編みや、段ごとの記号図', '<path d="M22 42V12C22 6 30 6 30 12" fill="none" stroke="#22357a" stroke-width="3.5" stroke-linecap="round"/><path d="M8 30H40M8 20H40" stroke="#c3c8d8" stroke-width="2"/>'],
    ['round', 'かぎ針（円形・自由形）', '段の強調と方向の表示', '<circle cx="24" cy="24" r="18" fill="none" stroke="#22357a" stroke-width="3"/><circle cx="24" cy="24" r="10" fill="none" stroke="#ffe14d" stroke-width="5"/><circle cx="24" cy="24" r="3" fill="#22357a"/>']],
  flat: [[true, '往復編み', '表段と裏段が交互', '<path d="M8 14H38M38 14l-6-4M38 14l-6 4M40 30H10M10 30l6-4M10 30l6 4" stroke="#22357a" stroke-width="3" fill="none" stroke-linecap="round"/>'],
    [false, '輪編み', 'いつも表を見て編む', '<ellipse cx="24" cy="24" rx="17" ry="11" fill="none" stroke="#22357a" stroke-width="3"/><path d="M36 16l4 5-6 1" stroke="#22357a" stroke-width="3" fill="none" stroke-linecap="round"/>']],
  firstRS: [[true, '1段目は表から', '作り目の次の段なら、たいていはこちら', '<rect x="8" y="8" width="32" height="32" rx="4" fill="#fff" stroke="#22357a" stroke-width="3"/><path d="M24 14V34" stroke="#191b26" stroke-width="3"/>'],
    [false, '1段目は裏から', '奇数段が裏段になる', '<rect x="8" y="8" width="32" height="32" rx="4" fill="#ff6f5e" stroke="#22357a" stroke-width="3"/><path d="M14 24H34" stroke="#191b26" stroke-width="3"/>']],
  mirror: [[false, '裏段も図の向き', '図と同じ並び（おすすめ）', '<path d="M8 24H40M40 24l-6-5M40 24l-6 5" stroke="#22357a" stroke-width="3" fill="none" stroke-linecap="round"/>'],
    [true, '裏段は左右反転', '記号の帯だけ、編む順に右から読む', '<path d="M24 6V42" stroke="#c3c8d8" stroke-width="2"/><path d="M8 24h10M30 24h10M18 24l-4-4M18 24l-4 4M30 24l4-4M30 24l4 4" stroke="#22357a" stroke-width="3" fill="none" stroke-linecap="round"/>']],
  style: [['jp', '日本式の記号', 'JIS記号（裏目は「—」）', '<path d="M12 24H36" stroke="#191b26" stroke-width="3.5" stroke-linecap="round"/><rect x="6" y="8" width="36" height="32" rx="4" fill="none" stroke="#22357a" stroke-width="3"/>'],
    ['en', '英語式の記号', '裏目は「•」、2目一度は「／」', '<circle cx="24" cy="24" r="4.5" fill="#191b26"/><rect x="6" y="8" width="36" height="32" rx="4" fill="none" stroke="#22357a" stroke-width="3"/>']],
  rowFrom: [['bottom', '段は下から数える', '日本の編み図の標準', '<path d="M24 40V10M24 10l-6 6M24 10l6 6" stroke="#22357a" stroke-width="3" fill="none" stroke-linecap="round"/>'],
    ['top', '段は上から数える', '', '<path d="M24 8V38M24 38l-6-6M24 38l6-6" stroke="#22357a" stroke-width="3" fill="none" stroke-linecap="round"/>']],
  dir: [['ccw', '反時計回り', '右利きで表を見て編むとき', '<path d="M36 14A15 15 0 1 0 39 26" fill="none" stroke="#22357a" stroke-width="3" stroke-linecap="round"/><path d="M30 12l7 2-2 7" fill="none" stroke="#22357a" stroke-width="3" stroke-linecap="round"/>'],
    ['cw', '時計回り', '', '<path d="M12 14A15 15 0 1 1 9 26" fill="none" stroke="#22357a" stroke-width="3" stroke-linecap="round"/><path d="M18 12l-7 2 2 7" fill="none" stroke="#22357a" stroke-width="3" stroke-linecap="round"/>']]
};
function choiceRow(key, label, target) {
  const cur = (target || S.p)[key];
  return '<div class="q">' + label + '</div><div class="choices">' + CH[key].map(([v, b, s, svg], i) =>
    '<button class="choice" data-ck="' + key + '" data-ci="' + i + '" aria-pressed="' + (cur === v) + '"><svg viewBox="0 0 48 48" aria-hidden="true">' + svg + '</svg><span><b>' + b + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</span></button>').join('') + '</div>';
}
function stepper(id, label, v) {
  return '<div class="stp"><label for="' + id + '">' + label + '</label><button data-step="' + id + '" data-d="-1" aria-label="' + label + 'を減らす">−</button><input id="' + id + '" type="number" inputmode="numeric" min="1" max="400" value="' + v + '"><button data-step="' + id + '" data-d="1" aria-label="' + label + 'を増やす">＋</button></div>';
}
function renderSetup() {
  const p = S.p, round = p.kind === 'round', el = $('#setup');
  if (round && S.stab === 'sym' || round && S.stab === 'prev') S.stab = 'range';
  el.className = 'wrap m-' + S.smode + (round ? ' isround' : '') + (!round && !S.auto && p.grid.cols > 1 ? ' nogrid' : ''); el.dataset.tab = S.stab;
  const tabs = setupTabs();
  el.innerHTML =
    '<div class="segm" role="group" aria-label="設定の表示"><button data-smode="simple" aria-pressed="' + (S.smode === 'simple') + '">かんたん</button><button data-smode="detail" aria-pressed="' + (S.smode === 'detail') + '">くわしく</button></div>' +
    '<nav class="stabs" aria-label="設定の項目">' + tabs.map(([k, n], i) => '<button data-stab="' + k + '" aria-current="' + (S.stab === k) + '"><i>' + (i + 1) + '</i>' + n + '</button>').join('') + '</nav>' +
    '<ol class="steps simple-only" aria-label="進み具合"><li class="done">編み図を入れる</li><li class="now">読み取りを確かめる</li><li>編む</li></ol>' +
    '<div class="sec" data-tab="range" style="border-top:0;padding-top:6px"><label class="q" for="s-name">作品名</label><input class="field" id="s-name" maxlength="60"></div>' +
    '<div class="sec" id="s1" data-tab="range"><h2><i>1</i>' + (round ? '中心と段' : '範囲とマス目') + '</h2><p class="desc">' +
    (round ? '黄色い丸の一つを編み図の中心に、もう一つを一番外側の段に合わせ、段数を入れてください。' :
      S.auto ? '罫線から自動で読み取りました。重ねた線がマス目とずれていないか確認してください。ずれていたら、黄色い丸で四隅を合わせます。' :
        'マス目を自動で見つけられませんでした。黄色い丸を編み図の四隅に合わせ、段数と目数を入れてください。' +
        '<br>マス目のない記号図（かぎ針の記号図など）は、記号を自動では読めません。「段だけで使う」を押すと、段の帯と段数の管理だけで使えます。') + '</p>' +
    '<div id="s-lowconf"></div><div id="s-cro"></div>' +
    '<div class="stage" id="g-stage"><canvas id="g-cv"></canvas></div>' + (round ? '' : '<div class="ovlbar"><button class="btn" id="s-ovl">読み取り結果を確かめる</button><span id="s-lowc"></span></div>') + '<div id="s-adj"></div>' +
    '<div class="steppers">' + (round ? stepper('st-rows', '段数', p.round.rows) : stepper('st-rows', '段数', p.grid.rows) + stepper('st-cols', '目数', p.grid.cols)) + '</div>' +
    '<div class="bar">' + (round ? '' : '<button class="btn" id="s-redetect">自動で読み取り直す</button>') + (!round && !S.auto && p.grid.cols > 1 ? '<button class="btn" id="s-rowsonly">段だけで使う</button>' : '') +
    (!round && p.grid.alts && p.grid.alts.length > 1 ? '<button class="btn" id="s-alt">別の図のブロックを使う（' + (altIndex() + 1) + '/' + p.grid.alts.length + '）</button>' : '') +
    '<button class="btn ghost" id="s-full">' + (S.full ? '図の範囲に寄せる' : 'ページ全体を表示') + '</button><button class="btn ghost" id="s-warp">写真のゆがみを直す</button></div>' +
    (round ? '' : '<p class="tip">マスをタップすると、そのマスの記号を個別に直せます。</p>') + '</div>' +
    '<div id="s-sum" class="only-simple"></div>' +
    '<div class="sec" id="s2" data-tab="how"><h2><i>2</i>編み方</h2>' + choiceRow('kind', '種類') + (p.kind === 'knit' ? choiceRow('style', '記号の種類', { style: styleOf() }) : '') +
    (round ? choiceRow('dir', '編む向き', p.round) :
      choiceRow('flat', '編み方') + (p.flat ? choiceRow('firstRS', 'どの段が裏段？') + choiceRow('mirror', '裏段の表示') : '') + choiceRow('rowFrom', '段の数え方')) + '</div>' +
    (round ? '' :
      '<div class="sec" id="s3" data-tab="sym"><h2><i>3</i>記号の確認</h2><p class="desc" id="s3-desc">同じ形の記号をまとめました。名前が合っていれば「これでOK」を押してください。' + (p.flat ? '裏段での置き換え先は自動で決まります。' : '') + '</p>' +
      '<div class="bar" id="s-allbar"><button class="btn" id="s-allok">推測をすべて確定</button></div><div class="groups" id="g-list"></div><div id="g-auto" class="only-simple"></div><div id="s-learn"></div>' +
      '<div class="slider only-detail" style="margin-top:14px"><span>細かく分ける</span><input type="range" id="s-thr" min="0.12" max="0.5" step="0.02" aria-label="記号のまとめ方"><span>大きくまとめる</span></div></div>' +
      '<div class="sec" id="s4" data-tab="prev"><h2><i>4</i>プレビュー</h2><div class="pv" id="pv"></div></div>') +
    '<div class="sec" id="s5" data-tab="seq"><h2><i>' + (round ? 3 : 5) + '</i>段の繰り返し</h2><p class="desc">図の一部を何回も繰り返して編むときは、編む順に登録します。全体の何段目かから、図のどの段を編むかを自動で対応させます。</p><div id="sq"></div></div>' +
    '<div class="sticky-go"><small id="go-note"></small><button class="btn pri" id="s-go" style="min-height:56px;font-size:17px">この内容で編みはじめる</button></div>';
  // くわしく：各項目の下に「次へ」
  el.querySelectorAll('.sec[id][data-tab]').forEach(sec => { const i = tabs.findIndex(t => t[0] === sec.dataset.tab), nx = tabs[i + 1];
    if (nx) sec.insertAdjacentHTML('beforeend', '<div class="nextstep only-detail"><button class="btn" data-stab="' + nx[0] + '">次へ：' + nx[1] + ' ›</button></div>'); });
  $('#s-name').value = p.name; renderAdjust(); stageGestures();
  $('#s-name').oninput = e => { p.name = e.target.value.trim() || '編み図'; save(); };
  if (!round) $('#s-thr').value = p.thr;
  drawStage(); if (!round) { renderGroups(); renderPreview(); } renderSeq();
  updateGoNote();
}
function setupTabs() {
  return S.p.kind === 'round' ? [['range', '中心と段'], ['how', '編み方'], ['seq', '段の並び']]
    : [['range', '範囲'], ['how', '編み方'], ['sym', '記号'], ['prev', '確認'], ['seq', '段数']];
}
function setTab(k) {
  if (S.cm >= 0 || S.trace) { leaveCorner(); S.stab = k; renderSetup(); window.scrollTo({ top: 0 }); return; }
  S.stab = k; const el = $('#setup'); el.dataset.tab = k;
  el.querySelectorAll('.stabs [data-stab]').forEach(b => b.setAttribute('aria-current', b.dataset.stab === k));
  const tb = el.querySelector('.stabs [aria-current="true"]'); if (tb) tb.scrollIntoView({ block: 'nearest', inline: 'center' });
  if (k === 'range') drawStage();
  window.scrollTo({ top: 0 });
}
function setMode(m, tab) {
  S.smode = m; prefSet('amizu-setupmode', m); if (tab) S.stab = tab;
  leaveCorner(); renderSetup(); window.scrollTo({ top: 0 });
}
// かんたん設定：読み取った内容のまとめ
function renderSummary() {
  const el = $('#s-sum'), p = S.p; if (!el) return;
  const round = p.kind === 'round', kindN = CH.kind.find(c => c[0] === p.kind)[1];
  const how = round ? kindN + '・' + (p.round.dir === 'cw' ? '時計回り' : '反時計回り') :
    [kindN, p.kind === 'knit' && styleOf() === 'en' ? '英語式の記号' : '', p.flat ? '往復編み' : '輪編み', p.flat ? (p.firstRS ? '1段目は表から' : '1段目は裏から') : '', p.rowFrom === 'top' ? '段は上から' : ''].filter(Boolean).join('・');
  const q = seqOf(p), tot = total(p);
  const grid = round ? p.round.rows + '段' : p.grid.cols <= 1 ? p.grid.rows + '段（段だけで使う）' : p.grid.rows + '段 × ' + p.grid.cols + '目';
  const bad = !round && (!S.auto || lowConfidence());
  const row = (ic, t, v, tab, warn) => '<button class="sum-row' + (warn ? ' bad' : '') + '" data-goto="' + tab + '"><span class="sum-ic" aria-hidden="true">' + ic + '</span><span class="sum-t"><small>' + t + '</small><b>' + esc(v) + '</b></span><span class="sum-go">' + (warn ? '合わせる' : '変える') + ' ›</span></button>';
  el.innerHTML = '<div class="sum">' +
    row(bad ? '!' : '✓', round ? '段' : 'マス目', bad ? (S.auto ? '線がずれているかもしれません' : 'マス目を見つけられませんでした') : grid, 'range', bad) +
    row('✓', '編み方', how, 'how') +
    row('✓', '全部の段数', tot + '段' + (q && tot !== chartRows(p) ? '（図の段を繰り返して編みます）' : ''), 'seq') +
    (round || bad || p.grid.cols <= 1 ? '' : (() => { const iss = stcIssues(p), n = iss.length;
      return '<button class="sum-row' + (n ? ' bad' : '') + '" data-check><span class="sum-ic" aria-hidden="true">' + (n ? '!' : '✓') + '</span><span class="sum-t"><small>目数の照合（前の段とのつながり）</small><b>' +
        (n ? n + '段で合いません' : iss.skipped ? '形が変わる図なので照合しません' : 'すべての段で合っています') + '</b></span><span class="sum-go">' + (n ? '確かめる' : '見る') + ' ›</span></button>'; })()) + '</div>' +
    (bad ? '<div class="sum-warn"><b>' + (S.auto ? '重ねた線と編み図のマス目を見比べてください。' : 'この図からは、マス目を見つけられませんでした。') + '</b>' +
      'マス目のない記号図（かぎ針の記号図など）は、記号を自動では読めません。そのときは「段だけで使う」で、段の帯と段数の管理だけ使えます。' +
      '<div class="bar"><button class="btn pri" data-goto="range">範囲を手で合わせる</button>' + (p.grid.cols > 1 ? '<button class="btn" data-rowsonly>段だけで使う</button>' : '') +
      (S.auto ? '' : '<button class="btn" data-ck="kind" data-ci="2">円形の図として使う</button>') + '</div></div>' : '');
}
// かんたん設定：自動で決めた記号を小さく並べる
function renderAutoSyms() {
  const el = $('#g-auto'), p = S.p; if (!el) return; if (S.smode !== 'simple' || !S.ginfo) { el.innerHTML = ''; return; }
  const ks = S.ginfo.map((gi, k) => k).filter(k => S.ginfo[k].count && sureOf(k)), un = unsureList(), cn = colorNames(p);
  const mainN = un.filter(k => S.ginfo[k].count > 2 || S.ginfo[k].blank).length;
  const d = $('#s3-desc');
  if (d) d.textContent = !un.length ? '記号' + ks.length + '種類が決まりました。違っていたら、下の一覧からタップして直せます。' :
    '記号' + (ks.length + un.length) + '種類のうち、' + (ks.length ? ks.length + '種類は決まりました。' : '') + (mainN ? '下の' + mainN + '種類を確かめてください。合っていれば「これでOK」、違えば「ちがう」です。' + (mainN < un.length ? '（1〜2か所だけの記号は、たたんであります）' : '') : '1〜2か所だけの記号が' + un.length + '種類あります。気になるときだけ開いて確かめてください。');
  const ab = $('#s-allbar'); if (ab) { ab.hidden = un.length < 2; const b = ab.querySelector('#s-allok'); if (b) b.textContent = '残り' + un.length + '種類を、推測どおりでOKにする'; }
  if (!ks.length) { el.innerHTML = ''; return; }
  el.innerHTML = '<details class="autosym"' + (un.length ? '' : ' open') + '><summary>決まった記号（' + ks.length + '種類）</summary><div class="chips">' +
    ks.map(k => '<button class="chip" data-g="' + k + '" data-chip><span data-thumb="' + k + '"></span><b>' + esc(S.ginfo[k].blank && !S.ginfo[k].nocell ? (cn.get(k) || '空白') + '＝' + nameOf(symOf(k)) : nameOf(symOf(k))) + '</b><small>' + S.ginfo[k].count + 'か所</small></button>').join('') + '</div></details>';
  el.querySelectorAll('[data-thumb]').forEach(sp => sp.replaceWith(groupThumb(+sp.dataset.thumb, 34)));
}
function altIndex() { const g = S.p.grid, a = g.alts || []; const i = a.findIndex(q => Math.abs(q.y0 - g.y0) < 2 && Math.abs(q.x0 - g.x0) < 2); return i < 0 ? 0 : i; }
function renderSeq() {
  const p = S.p, el = $('#sq'); if (!el) return;
  const R = chartRows(p), q = p.seq || [];
  let base = 0;
  const rows = q.map((x, i) => {
    const L = x.b - x.a + 1, f = base + 1, t = base + L * x.n; base = t;
    const inp = (f, max, lab) => '<input class="field sq" type="number" inputmode="numeric" min="1" max="' + max + '" data-i="' + i + '" data-f="' + f + '" value="' + x[f] + '" aria-label="' + (i + 1) + '番目の' + lab + '">';
    const Rb = blkGrid(p, x.blk || 0).rows, nb = XB(p).length;
    const bsel = nb ? '<select class="field sq sq-b" data-i="' + i + '" data-f="blk" aria-label="' + (i + 1) + '番目の図">' + [0, ...XB(p).map((_, k) => k + 1)].map(b => '<option value="' + b + '"' + ((x.blk || 0) === b ? ' selected' : '') + '>' + blkName(p, b) + '</option>').join('') + '</select>' : '<span>図の</span>';
    return '<div class="seqrow"><div class="sq-l"><span class="sq-no">' + (i + 1) + '</span>' + bsel + inp('a', Rb, '始めの段') + '<span>〜</span>' + inp('b', Rb, '終わりの段') + (nb ? '' : '<span>段目</span>') +
      '<button class="ib sq-del" data-sqdel="' + i + '" aria-label="' + (i + 1) + '番目を削除">✕</button></div><div class="sq-l sq-l2"><span>' + (nb ? '段目を' : 'を') + '</span>' + inp('n', 999, '回数') + '<span>回</span>' +
      '<small class="sq-to">→ 全体の' + f + (t > f ? '〜' + t : '') + '段目</small></div></div>';
  }).join('');
  el.innerHTML = (q.length ? rows + '<p class="sq-total">全部で <b>' + total(p) + '</b>段<small>（図の段数は' + [p.grid, ...XB(p)].map(g => g.rows).join('段＋') + '段）</small></p>' :
    '<p class="tip" style="margin-top:0">繰り返しは登録されていません。図の' + R + '段をそのまま1回編みます。</p>') +
    '<div class="bar"><button class="btn" id="sq-auto">繰り返しを自動で見つける</button><button class="btn ghost" id="sq-add">＋ 段の並びを追加</button>' + (q.length ? '<button class="btn ghost" id="sq-clear">繰り返しをやめる</button>' : '') + '</div>' +
    totalsNote(p) + (q.length ? '<p class="note" style="margin-top:4px">編み方の説明の合計段数と違うときは、並びを足したり回数を直したりしてください。編みはじめや編み終わりのゴム編みも、図の段を使って登録できます。</p>' : '');
}
function totalsNote(p) {
  const ts = p.totals || []; if (!ts.length) return '';
  const T = total(p), hit = ts.find(t => t.n === T);
  if (hit) return '<p class="sq-ok">編み方の文章の合計段数（' + T + '段）と一致しています。</p>';
  // 最初や最後のひとまとまり（編みはじめ・編み終わり）を除くと一致するなら、そう伝える
  const q = seqOf(p) || [], len = x => (x.b - x.a + 1) * x.n;
  if (q.length > 1) for (const [x, w] of [[q[q.length - 1], '最後'], [q[0], '最初']]) {
    const h2 = ts.find(t => t.n === T - len(x));
    if (h2) return '<p class="sq-ok">編み方の文章の「合計' + h2.n + '段」は、' + w + 'の' + len(x) + '段（' + esc(blkName(p, x.blk || 0)) + 'の' + x.a + (x.b > x.a ? '〜' + x.b : '') + '段目）を除いた数と一致しています。全部で' + T + '段です。</p>';
  }
  const t = ts.reduce((a, b) => (Math.abs(b.n - T) < Math.abs(a.n - T) ? b : a));
  return '<div class="sq-warn"><b>合計の段数を確認してください</b>編み方の文章に「…' + esc(t.ctx) + '」とあります。今の段の並びは全部で' + T + '段です。編みはじめや編み終わりの段が入っていないなど、数え方の違いでなければ、並びや回数を直してください。</div>';
}
async function seqAuto() {
  const p = S.p; busy('繰り返しを探しています…'); let r = null;
  try { r = await detectSeq(p); } finally { done(); }
  if (r && r.stale) return;
  if (!r || !r.seq) { toast(r && r.hint ? '文章に「' + r.hint.L + '段×' + r.hint.n + '回」とありましたが、図のどこを繰り返すか分かりませんでした。手で登録してください。' : '繰り返しを見つけられませんでした。「＋ 段の並びを追加」から登録してください。', { ms: 6000 }); return; }
  p.seq = r.seq; p.seqV = 2; save(); drawStage(); renderGroups(); renderPreview(); updateGoNote(); renderSeq();
  const x = p.seq.find(x => x.n > 1);
  toast((r.fromLabels ? '図の段番号から、段の並びを組み立てました' : x ? blkName(p, x.blk) + 'の' + x.a + '〜' + x.b + '段目を' + x.n + '回繰り返す形にしました' + (r.fromText ? '（回数は編み方の文章から）' : '') : '段の並びを作りました') + '。全部で' + total(p) + '段です', { ms: 6000 });
}
function updateGoNote() {
  const simple = S.smode === 'simple', n = S.p.kind === 'round' ? 0 : S.ginfo ? (simple ? unsureList().length : S.ginfo.filter((g, k) => g.count && !S.p.groups[k].ok).length) : 0;
  const el = $('#go-note'); if (el) el.textContent = simple && $('#setup').classList.contains('nogrid') ? '' : n ? (prefGet('amizu-wiz') !== 'off' ? '次に、記号を1種類ずつ確かめます（' + (S.ginfo ? S.ginfo.filter((g, k) => needCheck(k)).length : n) + '種類）' : (simple ? '確かめていない記号' : '未確認の記号') + n + '種類は、推測どおりにします') : '';
  if (simple) renderSummary();
}
function drawStage() {
  const p = S.p, stg = $('#g-stage'); if (!stg || !S.img) return;
  const cv = $('#g-cv'), W = S.img.naturalWidth, H = S.img.naturalHeight;
  let vr = S.full ? { x: 0, y: 0, w: W, h: H } : region(p, 0.12);
  if (!S.full) { vr.x = Math.max(0, vr.x); vr.y = Math.max(0, vr.y); vr.w = Math.min(W - vr.x, vr.w); vr.h = Math.min(H - vr.y, vr.h); }
  const maxW = stg.parentElement.clientWidth, cm0 = S.cm >= 0 && p.kind !== 'round', maxH = cm0 ? Math.max(220, Math.min(maxW, innerHeight * 0.42)) : Math.max(S.smode === 'simple' ? 200 : 280, innerHeight * (S.smode === 'simple' ? 0.42 : 0.66));
  // 角のモード：その角のまわり（数マス分）を大きく表示する
  const cmode = S.cm >= 0 && p.kind !== 'round' && p.grid;
  if (cmode) { const g0 = p.grid, cell = Math.max((g0.x1 - g0.x0) / g0.cols, (g0.y1 - g0.y0) / g0.rows), side = clamp(cell * 4, 40, Math.max(W, H)), [qx, qy] = cornerPt(g0, S.cm), asp = maxH / maxW;
    vr = { x: qx - side / 2, y: qy - side * asp / 2, w: side, h: side * asp }; }
  else if (S.zoom) vr = { ...S.zoom };
  let k = Math.min(maxW / vr.w, maxH / vr.h);
  if (S.dragging && S.vr) { vr = S.vr; k = S.k; }
  const w = vr.w * k, h = vr.h * k, d = dpr(); S.vr = vr; S.k = k;
  stg.style.width = w + 'px'; stg.style.height = h + 'px'; cv.width = w * d; cv.height = h * d;
  const x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  x.drawImage(S.img, vr.x, vr.y, vr.w, vr.h, 0, 0, w, h);
  const tc = (ix, iy) => [(ix - vr.x) * k, (iy - vr.y) * k];
  if (p.kind === 'round') {
    const r = p.round, [cx, cy] = tc(r.cx, r.cy), R = r.r * k;
    for (let i = 1; i <= r.rows; i++) { x.beginPath(); x.arc(cx, cy, R * i / r.rows, 0, Math.PI * 2); x.lineWidth = i === r.rows ? 3 : 1.5; x.strokeStyle = 'rgba(34,53,122,.85)'; x.stroke(); }
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + R, cy); x.setLineDash([5, 4]); x.strokeStyle = '#ff6f5e'; x.lineWidth = 2; x.stroke(); x.setLineDash([]);
    const pts = () => [[r.cx, r.cy], [r.cx + r.r, r.cy]];
    if (!S.dragging) handles(stg, { pts, labels: ['中心', '外側の段'], toCss: q => tc(q[0], q[1]), fromCss: (a, b) => [a / k + vr.x, b / k + vr.y],
      set: (i, q) => { S.dragging = true; if (i === 0) { r.cx = q[0]; r.cy = q[1]; } else r.r = Math.max(10, Math.hypot(q[0] - r.cx, q[1] - r.cy)); }, redraw: drawStage, end: () => { S.dragging = false; save(); drawStage(); } });
    return;
  }
  const g = p.grid, cw = (g.x1 - g.x0) / g.cols, ch = (g.y1 - g.y0) / g.rows;
  if (S.selG >= 0 && p.assign.length) {
    x.fillStyle = 'rgba(255,214,0,.5)';
    p.assign.forEach((a, i) => { if (a !== S.selG) return; const q = cellPos(p, i); if (!q) return; const G = q.G, w = (G.x1 - G.x0) / G.cols, h = (G.y1 - G.y0) / G.rows, [px, py] = tc(G.x0 + q.c * w, G.y0 + q.r * h); x.fillRect(px, py, w * k, h * k); });
  }
  for (const G of XB(p)) { const [ax, ay] = tc(G.x0, G.y0), [bx, by] = tc(G.x1, G.y1); x.setLineDash([8, 6]); x.lineWidth = 2.5; x.strokeStyle = '#22357a'; x.strokeRect(ax, ay, bx - ax, by - ay); x.setLineDash([]); }
  x.strokeStyle = 'rgba(255,111,94,.9)'; x.lineWidth = 1;
  x.beginPath();
  for (let r = 1; r < g.rows; r++) { const [a, b] = tc(g.x0, rowTop(g, r)), [c2] = tc(g.x1, 0); x.moveTo(a, b); x.lineTo(c2, b); }
  for (let c = 1; c < g.cols; c++) { const [a, b] = tc(g.x0 + c * cw, g.y0), [, d2] = tc(0, g.y1); x.moveTo(a, b); x.lineTo(a, d2); }
  x.stroke();
  // 読み取った記号を重ねる／自信のないマスにオレンジの枠
  if (p.assign.length && !cmode) {
    const spanAt = new Map(); for (const sp of p.spans || []) if (!(sp[3] || 0)) spanAt.set(sp[0] * g.cols + sp[1], sp[2]);
    const cover = new Set(); for (const [i0, len] of spanAt) for (let q = 1; q < len; q++) cover.add(i0 + q);
    let low = 0;
    for (let i = 0; i < g.rows * g.cols; i++) {
      if (cover.has(i)) continue; const a = p.assign[i], len = spanAt.get(i) || 1, r = Math.floor(i / g.cols), c = i % g.cols;
      const [px, py] = tc(g.x0 + c * cw, rowTop(g, r)), pw = cw * len * k, ph = rowHt(g, r) * k, lc = lowCell(i, a);
      if (lc) low++;
      if (lc) { x.setLineDash([4, 3]); x.lineWidth = 2.5; x.strokeStyle = '#ff7a00'; x.strokeRect(px + 1.5, py + 1.5, pw - 3, ph - 3); x.setLineDash([]); }
    }
    let lowAll = 0; { const cv2 = new Set(); for (const sp of p.spans || []) { const G = blkGrid(p, sp[3] || 0); if (!G) continue; const i0 = blkOff(p, sp[3] || 0) + sp[0] * G.cols + sp[1]; for (let q = 1; q < sp[2]; q++) cv2.add(i0 + q); }
      p.assign.forEach((a, i) => { if (!cv2.has(i) && lowCell(i, a)) lowAll++; }); }
    const lb = $('#s-lowc'); if (lb) lb.textContent = lowAll ? '自信のないマス ' + lowAll + 'か所' + (low ? '（オレンジの枠）' : '') : '';
  }
  const [ax, ay] = tc(g.x0, g.y0), [bx, by] = tc(g.x1, g.y1); x.lineWidth = cmode ? 1.5 : 3; x.strokeStyle = '#22357a'; x.strokeRect(ax, ay, bx - ax, by - ay);
  if (S.tracing) { const [[a1, b1], [a2, b2]] = S.tracing, [p1, q1] = tc(Math.min(a1, a2), Math.min(b1, b2)), [p2, q2] = tc(Math.max(a1, a2), Math.max(b1, b2)); x.setLineDash([7, 5]); x.lineWidth = 2.5; x.strokeStyle = '#ff6f5e'; x.strokeRect(p1, q1, p2 - p1, q2 - q1); x.setLineDash([]); }
  if (cmode) { const [qx, qy] = tc(...cornerPt(g, S.cm)); x.strokeStyle = 'rgba(255,111,94,.9)'; x.lineWidth = 1; x.beginPath(); x.moveTo(qx, 0); x.lineTo(qx, h); x.moveTo(0, qy); x.lineTo(w, qy); x.stroke(); }
  if (S.dragging || S.trace) { if (S.trace) stg.querySelectorAll('.hd').forEach(e => e.remove()); return; }
  // 四隅に加えて、上下左右の辺の真ん中にも丸を置く（1辺だけ動かす）。角のモードではその角だけ
  const all = [[0, 'xy'], [1, 'xy'], [2, 'xy'], [3, 'xy'], [4, 'y'], [5, 'x'], [6, 'y'], [7, 'x']], ids = cmode ? [all[S.cm]] : all;
  const ptOf = i => i < 4 ? cornerPt(g, i) : i === 4 ? [(g.x0 + g.x1) / 2, g.y0] : i === 5 ? [g.x1, (g.y0 + g.y1) / 2] : i === 6 ? [(g.x0 + g.x1) / 2, g.y1] : [g.x0, (g.y0 + g.y1) / 2];
  const setPt = (i, q) => { if (i < 4) setCorner(g, i, q[0], q[1]); else if (i === 4) g.y0 = q[1]; else if (i === 5) g.x1 = q[0]; else if (i === 6) g.y1 = q[1]; else g.x0 = q[0]; };
  const NM = [...CORNER, '上の辺', '右の辺', '下の辺', '左の辺'];
  handles(stg, {
    pts: () => ids.map(([i]) => ptOf(i)), labels: ids.map(([i]) => NM[i]), kinds: ids.map(([i]) => i >= 4 ? 'edge' : ''),
    toCss: q => tc(q[0], q[1]), fromCss: (a, b) => [a / k + vr.x, b / k + vr.y],
    start: j => { pushHist(); S.hdMoved = ids[j][0]; },
    set: (j, q) => { S.dragging = true; setPt(ids[j][0], q); },
    snapHint: j => { const [i, ax2] = ids[j], [qx, qy] = ptOf(i); return snapTo(qx, qy, ax2, snapTol()).hit; },
    redraw: drawStage,
    end: () => {
      S.dragging = false;
      // 動かした丸だけを、近くの罫線に吸い付かせる
      for (const [ii, a2] of ids) { if (ii !== S.hdMoved) continue; const [qx, qy] = ptOf(ii), sn = snapTo(qx, qy, a2, snapTol()); if (sn.hit) setPt(ii, [sn.x, sn.y]); }
      if (cmode) { S.cmDirty = true; drawStage(); renderAdjust(); return; }
      rangeDone();
    }
  });
}
let gcT = 0;
function gridChanged(delay) {
  clearTimeout(gcT); save(); S.seqTok = (S.seqTok || 0) + 1;
  gcT = setTimeout(async () => {
    const p = S.p; if (p.kind === 'round') { drawStage(); return; }
    S.dragging = false; drawStage(); busy('記号をまとめています…'); await frame();
    try { computeGroups(true); } finally { done(); }
    S.selG = -1; drawStage(); renderGroups(); renderPreview(); updateGoNote(); renderSeq();
    ensureSeq(p, () => { if (S.view === 'setup') { drawStage(); renderGroups(); renderPreview(); updateGoNote(); renderSeq(); } });
  }, delay || 0);
}
$('#setup').addEventListener('click', e => {
  const p = S.p, t = e.target;
  const sm = t.closest('[data-smode]'); if (sm) { if (sm.dataset.smode !== S.smode) setMode(sm.dataset.smode); return; }
  const stb = t.closest('[data-stab]'); if (stb) { setTab(stb.dataset.stab); return; }
  const gt = t.closest('[data-goto]'); if (gt) { setMode('detail', gt.dataset.goto); return; }
  const chp = t.closest('[data-chip]'); if (chp) { pickSym(+chp.dataset.g); return; }
  const ch = t.closest('[data-ck]');
  if (ch) {
    const key = ch.dataset.ck, v = CH[key][+ch.dataset.ci][0];
    if (key === 'dir') { p.round.dir = v; save(); renderSetup(); return; }
    const prev = p[key]; p[key] = v; save();
    if (key === 'style' && prev !== v && S.ginfo) {
      p.styleSet = true;
      p.groups.forEach((l, k) => { const gi = S.ginfo[k]; if (gi && gi.count && !l.ok) { l.guess = guessL(gi); l.spread = false; } });
      blankDefault(); spreadGuesses();
    }
    if (key === 'kind' && prev !== v) {
      if (v === 'round') { if (!p.round) initRound(); renderSetup(); return; }
      if (!p.grid) p.grid = defaultGrid(S.img.naturalWidth, S.img.naturalHeight);
      if (!S.ginfo) { computeGroups(!(p.assign.length === nCells(p))); }
      if ((prev === 'knit') !== (v === 'knit')) p.groups.forEach((l, k) => { const gi = S.ginfo[k]; if (gi && gi.count) { l.guess = guessL(gi); if (l.sym && SYM.D[l.sym].craft !== 'any' && SYM.D[l.sym].craft !== craft()) { l.sym = null; l.ok = false; } } });
      blankDefault();
    }
    renderSetup(); return;
  }
  const sp = t.closest('[data-step]');
  if (sp) { const inp = $('#' + sp.dataset.step); inp.value = clamp((+inp.value || 1) + +sp.dataset.d, 1, +inp.max || 400); inp.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (t.closest('#s-forget')) { confirmSheet('覚えた記号を消しますか？', 'これまでに選び直した記号の形を忘れます。今の作品の記号はそのままです。', '消す', () => { prefSet(LEARN_KEY, '[]'); renderLearn(); toast('覚えた記号を消しました'); }); return; }
  if (t.closest('#s-ovl, [data-check]')) { checkSheet(); return; }
  if (t.closest('#a-corner')) { S.cmStart = { y0: p.grid.y0, y1: p.grid.y1 }; S.cm = 0; S.zoom = null; S.trace = false; renderAdjust(); drawStage(); $('#g-stage').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  if (t.closest('#a-unzoom')) { S.zoom = null; renderAdjust(); drawStage(); return; }
  if (t.closest('#a-prev') || t.closest('#a-next')) { S.cm = (S.cm + (t.closest('#a-next') ? 1 : 3)) % 4; renderAdjust(); drawStage(); return; }
  const nb = t.closest('[data-nx]');
  if (nb && S.cm >= 0) { const g = p.grid, [qx, qy] = cornerPt(g, S.cm); pushHist(); setCorner(g, S.cm, qx + +nb.dataset.nx, qy + +nb.dataset.ny); S.cmDirty = true; drawStage(); renderAdjust(); return; }
  if (t.closest('#a-done')) { S.cm = -1; S.cmDirty = false; drawStage(); rangeDone(); return; }
  if (t.closest('#a-trace')) { S.trace = true; S.cm = -1; renderAdjust(); drawStage(); return; }
  if (t.closest('#a-tcancel')) { S.trace = false; S.tracing = null; renderAdjust(); drawStage(); return; }
  if (t.closest('#a-undo')) { undoRange(); return; }
  if (t.closest('#a-auto')) { p.manualCount = false; save(); const rc = recount(); if (rc === 'fail') toast('囲んだ中の罫線を数えられませんでした'); else if (rc === 'same') toast('数え直しました。段数・目数は今のままで合っています'); renderAdjust(); gridChanged(); return; }
  if (t.closest('#s-croscan')) { croScan(); return; }
  if (t.closest('#s-crooff')) { delete p.cro; delete p.grid.ys; save(); renderSetup(); return; }
  if (t.closest('#s-rowsonly, [data-rowsonly]')) { p.grid.cols = 1; p.xb = []; delete p.seq; if (S.smode === 'simple') { S.smode = 'detail'; S.stab = 'range'; } renderSetup(); gridChanged(); toast('目数を1にしました。黄色い丸で上下の端を合わせ、段数を入れてください。'); return; }
  if (t.closest('#s-redetect')) { p.manualCount = false; S.gh = []; S.zoom = null; S.cm = -1; const g = Vision.detectGrid(baseCanvas(), S.p.src.type === 'image'); if (!g) { toast('マス目を見つけられませんでした。四隅を手で合わせてください。'); return; } p.grid = g; p.xb = []; delete p.seq; S.auto = true; renderSetup(); gridChanged(); toast('読み取り直しました'); return; }
  if (t.closest('#s-alt')) { const a = p.grid.alts, n = a[(altIndex() + 1) % a.length]; p.grid = { ...n, alts: a }; p.xb = []; delete p.seq; S.selG = -1; renderSetup(); gridChanged(); toast('別の図のブロックに切り替えました（' + n.rows + '段×' + n.cols + '目）'); return; }
  if (t.closest('#s-full')) { leaveCorner(); S.full = !S.full; S.zoom = null; renderSetup(); return; }
  if (t.closest('#s-warp')) { (async () => { busy('元の画像を開いています…'); try { const c = await sourceCanvas(p); done(); openCorrect(c, false); } catch (er) { done(); toast('元の画像を開けませんでした'); } })(); return; }
  if (t.closest('#s-allok')) { p.groups.forEach((l, k) => { if (!l.ok && S.ginfo[k] && S.ginfo[k].count) { l.sym = symOf(k); l.ok = true; l.auto = true; } }); save(); renderGroups(); renderPreview(); updateGoNote(); toast('すべて確定しました'); return; }
  if (t.closest('#s-go')) { leaveCorner(); startKnitting(); return; }
  if (t.closest('#sq-auto')) { seqAuto(); return; }
  if (t.closest('#sq-add')) { const R = chartRows(p), q = p.seq = p.seq || [], last = q[q.length - 1]; q.push(last ? { blk: last.blk || 0, a: last.a, b: last.b, n: 1 } : { blk: 0, a: 1, b: R, n: 1 }); save(); renderSeq(); return; }
  if (t.closest('#sq-clear')) { p.seq = []; save(); renderSeq(); toast('繰り返しをやめました'); return; }
  const dl = t.closest('[data-sqdel]'); if (dl) { p.seq.splice(+dl.dataset.sqdel, 1); save(); renderSeq(); return; }
  const gc = t.closest('.grp');
  if (gc) {
    const g = +gc.dataset.g;
    const bb = t.closest('[data-blank]'); if (bb) { p.groups[g].sym = bb.dataset.blank; p.groups[g].ok = true; delete p.groups[g].auto; save(); renderGroups(); renderPreview(); updateGoNote(); return; }
    if (t.closest('[data-ok]')) { p.groups[g].sym = symOf(g); p.groups[g].ok = true; delete p.groups[g].auto; save(); renderGroups(); renderPreview(); updateGoNote(); return; }
    if (t.closest('[data-change]')) { pickSym(g); return; }
    if (t.closest('[data-see]')) { S.selG = S.selG === g ? -1 : g; drawStage(); renderGroups(); $('#s1').scrollIntoView({ behavior: 'smooth' }); return; }
  }
});
$('#setup').addEventListener('change', e => {
  const cg = e.target.closest('[data-crog]'); if (cg && S.p.cro) { const G = S.p.cro.groups[+cg.dataset.crog]; if (G) { G.sym = cg.value; G.ok = true; save(); } return; }
  const p = S.p, t = e.target;
  if (t.id === 'a-snap') { p.snap = t.checked; save(); return; }
  if (t.id === 'st-rows' || t.id === 'st-cols') {
    const v = clamp(Math.round(+t.value) || 1, 1, 400); t.value = v; if (p.kind !== 'round') { pushHist(); p.manualCount = true; renderAdjust(); }
    if (p.kind === 'round') { p.round.rows = v; save(); drawStage(); return; }
    p.grid[t.id === 'st-rows' ? 'rows' : 'cols'] = v; drawStage(); gridChanged(350);
  }
  if (t.id === 's-thr') { p.thr = +t.value; gridChanged(); }
  if (t.classList.contains('sq')) { const x = p.seq[+t.dataset.i]; x[t.dataset.f] = +t.value; if (t.dataset.f === 'blk') { x.a = 1; x.b = blkGrid(p, x.blk).rows; } cleanSeq(p); save(); renderSeq(); }
});
/* マスをタップして直す */
let tapStart = null;
$('#setup').addEventListener('pointerdown', e => { if (e.target.id === 'g-cv') tapStart = [e.clientX, e.clientY, Date.now()]; });
$('#setup').addEventListener('pointerup', e => {
  if (e.target.id !== 'g-cv' || !tapStart || S.p.kind === 'round' || S.trace) return;
  const [sx, sy, t0] = tapStart; tapStart = null;
  if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8 || Date.now() - t0 > 600) return;
  const r = e.target.getBoundingClientRect(), ix = (e.clientX - r.left) / S.k + S.vr.x, iy = (e.clientY - r.top) / S.k + S.vr.y, g = S.p.grid;
  if (S.cm >= 0) { cornerTap(ix, iy); return; }
  const c = Math.floor((ix - g.x0) / ((g.x1 - g.x0) / g.cols)), rr = Math.floor((iy - g.y0) / ((g.y1 - g.y0) / g.rows));
  if (c < 0 || rr < 0 || c >= g.cols || rr >= g.rows) return;
  cellFix(rr * g.cols + c);
});
function cellCanvas(i, size) {
  const q = cellPos(S.p, i) || { G: S.p.grid, r: 0, c: 0 }, g = q.G, c = Vision.canvasOf(size, size), x = c.getContext('2d'), cw = (g.x1 - g.x0) / g.cols, ch = (g.y1 - g.y0) / g.rows;
  const r = q.r, col = q.c; x.fillStyle = '#fff'; x.fillRect(0, 0, size, size);
  const k = Math.min(size / cw, size / ch); x.drawImage(S.img, g.x0 + col * cw, g.y0 + r * ch, cw, ch, (size - cw * k) / 2, (size - ch * k) / 2, cw * k, ch * k);
  return c;
}
/* 読み取り結果を確かめる：段ごとに、元の図（上）と読み取った記号（下）を並べる。マスをタップすると直せる */
function checkSheet() {
  const p = S.p; if (!p.grid || !p.assign.length) return;
  // すべてのブロックの段を、上から順に並べる
  const rowsL = [], spanAt = new Map(), cover = new Set();
  for (let b = 0; b <= XB(p).length; b++) { const G = blkGrid(p, b), off = blkOff(p, b); for (let r = 0; r < G.rows; r++) rowsL.push({ b, G, off, r }); }
  for (const sp of p.spans || []) { const G = blkGrid(p, sp[3] || 0); if (!G) continue; const i0 = blkOff(p, sp[3] || 0) + sp[0] * G.cols + sp[1]; spanAt.set(i0, sp[2]); for (let q = 1; q < sp[2]; q++) cover.add(i0 + q); }
  const low = []; for (let i = 0; i < p.assign.length; i++) if (!cover.has(i) && lowCell(i, p.assign[i])) low.push(i);
  const iss = stcIssues(p), badRow = o => iss.find(x => x.b === o.b && gRowB(p, x.b, x.c) === o.r);
  const sh = openSheet('<h2>読み取り結果を確かめる</h2><p class="chk-tip">段ごとに、<b>上が元の図</b>、<b>下が読み取った記号</b>です。違うマスをタップすると直せます。' +
    (low.length ? '<br><span class="chk-low">オレンジの枠：読み取りに自信のないマス（' + low.length + 'か所）</span>' : '<br>自信のないマスはありません。') + (iss.length ? '<br><span class="chk-bad">赤い枠：目数が前の段と合わない段（' + iss.length + '段）</span>' : iss.skipped ? '' : '<br>目数は、すべての段で前の段と合っています。') + '</p>' +
    '<div class="chk" tabindex="0" role="region" aria-label="元の図と読み取った記号（横にスクロールできます）"><canvas id="chk-cv"></canvas></div><div class="bar"><button class="btn pri" id="chk-done">閉じる</button></div>');
  sh.classList.add('wide');
  const box = sh.querySelector('.chk'), cv = sh.querySelector('#chk-cv'), maxC = Math.max(...rowsL.map(o => o.G.cols));
  const cs = clamp(Math.floor(((box.clientWidth || 340) - 4) / maxC), 22, 34), gap = 8;
  const rh = o => Math.round(cs * rowHt(o.G, o.r) / ((o.G.x1 - o.G.x0) / o.G.cols)), W = maxC * cs; let H = 0; const ys = [];
  rowsL.forEach((o, k) => { if (k && o.b !== rowsL[k - 1].b) H += 14; ys.push(H); H += rh(o) * 2 + gap; });
  const draw = () => { const d = dpr(); cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    rowsL.forEach((o, k) => { const { G, off, r } = o, y = ys[k], h = rh(o), w = G.cols * cs;
      x.drawImage(S.img, G.x0, rowTop(G, r), G.x1 - G.x0, rowHt(G, r), 0, y, w, h);
      x.fillStyle = '#f4f6fb'; x.fillRect(0, y + h, w, h);
      for (let c = 0; c < G.cols; c++) { const i = off + r * G.cols + c; if (cover.has(i)) continue; const len = spanAt.get(i) || 1, key = symOf(p.assign[i]), px = c * cs, pw = len * cs;
        if (key === 'none') { x.fillStyle = '#c9ccd6'; x.fillRect(px, y + h, pw, h); }
        else if (key !== 'kb' && key !== 'pb' && key !== 'cblank' && !(SYM.D[key] || {}).skip) { const im = symImgL(key), s2 = Math.min(h, cs) * 0.8; if (im) x.drawImage(im, px + (pw - s2 * len) / 2, y + h + (h - s2) / 2, s2 * len, s2); }
        x.strokeStyle = '#d5d9e4'; x.lineWidth = 1; x.strokeRect(px + 0.5, y + h + 0.5, pw - 1, h - 1);
        if (lowCell(i, p.assign[i])) { x.setLineDash([4, 3]); x.lineWidth = 2.5; x.strokeStyle = '#ff7a00'; x.strokeRect(px + 1.5, y + 1.5, pw - 3, h * 2 - 3); x.setLineDash([]); } }
      if (badRow(o)) { x.lineWidth = 3; x.strokeStyle = '#d62d20'; x.strokeRect(1.5, y + 1.5, w - 3, h * 2 - 3); }
      x.fillStyle = '#22357a'; x.fillRect(0, y + h * 2 + gap / 2 - 1, w, 1); });
  };
  S.chkDraw = draw; draw();
  const rowOf = i => rowsL.findIndex(o => i >= o.off + o.r * o.G.cols && i < o.off + (o.r + 1) * o.G.cols);
  if (S.chkScroll) { box.scrollLeft = S.chkScroll[0]; box.scrollTop = S.chkScroll[1]; S.chkScroll = null; }
  else if (iss.length && !low.length) { const k = rowsL.findIndex(badRow); if (k >= 0) requestAnimationFrame(() => { box.scrollTop = Math.max(0, ys[k] - 40); }); }
  else if (low.length) { const k = rowOf(low[0]), o = rowsL[k]; requestAnimationFrame(() => { box.scrollTop = Math.max(0, ys[k] - 40); box.scrollLeft = Math.max(0, ((low[0] - o.off) % o.G.cols) * cs - box.clientWidth / 2); }); }
  cv.onclick = e => { const k = ys.findIndex((y, q) => e.offsetY >= y && e.offsetY < y + rh(rowsL[q]) * 2); if (k < 0) return; const o = rowsL[k]; let c = Math.floor(e.offsetX / cs); if (c >= o.G.cols) return;
    let i = o.off + o.r * o.G.cols + c; while (cover.has(i) && c > 0) { c--; i--; } S.chkScroll = [box.scrollLeft, box.scrollTop]; S.chkReturn = true; cellFix(i); };
  sh.querySelector('#chk-done').onclick = () => { S.chkDraw = null; closeSheet(); };
}
function cellFix(i) {
  const sp = spanOfCell(i); if (sp) { S.chkReturn = false; return spanFix(sp); }
  const p = S.p, sh = openSheet('<h2>このマスの記号</h2><div id="cf-big" style="display:flex;gap:12px;align-items:center"></div><p style="color:var(--sub);margin:10px 0 0">同じ記号のまとまりを選んでください。</p><div class="symlist" id="cf-list"></div>');
  const big = cellCanvas(i, 160); big.style.cssText = 'width:80px;height:80px;border-radius:8px;border:1px solid var(--line)'; sh.querySelector('#cf-big').append(big);
  const span = document.createElement('span'); span.textContent = '今は「' + nameOf(symOf(p.assign[i])) + '」のまとまりです' + ((p.doubt || []).includes(i) ? '。ほかの仲間と形が少し違うので、確かめてください（合っていれば、同じものを選びます）' : ''); sh.querySelector('#cf-big').append(span);
  const list = sh.querySelector('#cf-list');
  S.ginfo.forEach((gi, g) => {
    if (!gi.count || gi.span) return; const b = document.createElement('button'); b.dataset.g = g;
    b.append(groupThumb(g, 34)); const s = document.createElement('span'); s.textContent = nameOf(symOf(g)) + '（' + gi.count + '）'; b.append(s);
    if (g === p.assign[i]) b.classList.add('top3'); list.append(b);
  });
  const nb = document.createElement('button'); nb.dataset.g = 'new'; nb.innerHTML = '<span style="font-weight:700">＋ 新しい記号として分ける</span>'; list.append(nb);
  list.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; let g = b.dataset.g;
    if (g === 'new') { g = p.groups.length; p.groups.push({ sym: null, ok: false, guess: [] }); } else g = +g;
    p.assign[i] = g; S.ginfo = Vision.regroup(S.feats, p.assign); if (Array.isArray(p.doubt)) p.doubt = p.doubt.filter(x => x !== i);
    if (!p.groups[g].guess.length) p.groups[g].guess = guessL(S.ginfo[g]);
    save(); closeSheet(); drawStage(); renderGroups(); renderPreview(); updateGoNote();
    if (b.dataset.g === 'new') pickSym(g); else if (S.chkReturn) { S.chkReturn = false; checkSheet(); }
  };
}
function spanFix(sp) {
  const p = S.p, [gi, c, len] = sp, i0 = blkOff(p, sp[3] || 0) + gi * blkGrid(p, sp[3] || 0).cols + c;
  const sh = openSheet('<h2>' + len + 'マスにまたがる記号</h2><div id="cf-big" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"></div><p style="color:var(--sub);margin:10px 0 0">同じ記号のまとまりを選んでください。</p><div class="symlist" id="cf-list"></div>');
  const cur = p.assign[i0], big = groupThumb(cur, 48); sh.querySelector('#cf-big').append(big);
  const t = document.createElement('span'); t.textContent = '今は「' + nameOf(symOf(cur)) + '」のまとまりです'; sh.querySelector('#cf-big').append(t);
  const list = sh.querySelector('#cf-list');
  S.ginfo.forEach((G, g) => {
    if (!G.count || G.span !== len) return; const b = document.createElement('button'); b.dataset.g = g; b.append(groupThumb(g, 28));
    const s = document.createElement('span'); s.textContent = nameOf(symOf(g)) + '（' + G.count + '）'; b.append(s); if (g === cur) b.classList.add('top3'); list.append(b);
  });
  const nb = document.createElement('button'); nb.dataset.g = 'new'; nb.innerHTML = '<span style="font-weight:700">＋ 新しい記号として分ける</span>'; list.append(nb);
  const sb = document.createElement('button'); sb.dataset.g = 'split'; sb.innerHTML = '<span style="font-weight:700">この記号を1マスずつに分ける<br><small style="font-weight:400;color:var(--sub)">またがる記号ではないとき</small></span>'; list.append(sb);
  list.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; let g = b.dataset.g; closeSheet();
    if (g === 'split') {
      p.noSpan = [...(p.noSpan || []), gi + ':' + c]; busy('記号をまとめなおしています…'); await frame();
      try { computeGroups(true); } finally { done(); }
    } else {
      if (g === 'new') { g = p.groups.length; p.groups.push({ sym: null, ok: false, guess: [] }); } else g = +g;
      for (let k = 0; k < len; k++) p.assign[i0 + k] = g;
      S.ginfo = Vision.regroup(S.feats, p.assign);
      if (!p.groups[g].guess.length) p.groups[g].guess = guessL(S.ginfo[g]);
      if (b.dataset.g === 'new') setTimeout(() => pickSym(g), 0);
    }
    save(); drawStage(); renderGroups(); renderPreview(); updateGoNote();
  };
}
// 自動で見つけたマス目が怪しいとき（小さすぎる・1マスだけのまとまりばかり）
function lowConfidence() {
  const p = S.p, g = p.grid; if (!g || !S.auto || RND(p) || !S.ginfo || g.cols <= 1) return false;
  const gs = S.ginfo.filter(x => x && x.count && !x.blank), single = gs.filter(x => x.count === 1).length;
  const cells = g.rows * g.cols, none = S.ginfo.filter(x => x && x.nocell).reduce((a, x) => a + x.count, 0);
  // 記号のあるマスの半分以上が、どの記号にも似ていない
  const odd = S.ginfo.reduce((a, x, k) => a + (x && x.count && !x.blank && !x.span && ((p.groups[k] || {}).guess || [])[0] === 'none' ? x.count : 0), 0);
  return g.rows <= 3 || g.cols <= 3 || cells < 40 || (cells < 400 && gs.length >= 8 && single * 2 >= gs.length) ||
    none > cells * 0.7 || odd > cells * 0.5 || (gs.length >= 10 && gs.length > cells * 0.04);
}
function renderLowConf() {
  const el = $('#s-lowconf'); if (!el) return;
  el.innerHTML = lowConfidence() ? '<div class="sq-warn" style="margin:8px 0"><b>マス目がずれているか、マス目のない図かもしれません。</b>重ねた線と編み図のマス目を見比べてください。かぎ針の記号図などマス目のない図なら、「段だけで使う」で段の管理だけに使えます。<div class="bar" style="margin-top:6px"><button class="btn" id="s-rowsonly">段だけで使う</button></div></div>' : '';
}
/* かぎ針の記号図（往復編み）：段ごとに記号を数える */
function croThumb(p, g) {
  const G = p.cro.groups[g], [ri, k] = G.rep || [0, 0], it = (p.cro.rows[ri] || {}).xs ? p.cro.rows[ri].xs[k] : null; if (!it || !S.img) return '';
  const [x0, y0, x1, y1] = it, pad = 2, w = x1 - x0 + 1 + pad * 2, h = y1 - y0 + 1 + pad * 2, sc = 36 / Math.max(w, h), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(S.img, x0 - pad, y0 - pad, w, h, 0, 0, c.width, c.height); return c.toDataURL();
}
function renderCro() {
  const el = $('#s-cro'), p = S.p; if (!el) return;
  if (p.kind !== 'crochet' || !p.grid) { el.innerHTML = ''; return; }
  if (!croOk(p)) {
    el.innerHTML = '<div class="crobox"><b>かぎ針の記号を数える（往復編みの図）</b><p class="tip">黄色い丸で、記号の並んでいる所だけを囲んでから押してください（段数・目数の数字や説明の文字は外します）。段ごとに記号を切り出して、仲間ごとにまとめます。</p><button class="btn" id="s-croscan">記号を数える</button></div>';
    return;
  }
  const opts = SYM.list('crochet').filter(d => !d.blank && !d.span), avg = Math.round(p.cro.rows.reduce((a, r) => a + r.g.length, 0) / p.cro.rows.length);
  el.innerHTML = '<div class="crobox"><b>' + p.cro.rows.length + '段を読み取りました</b>（1段あたり約' + avg + '目）<p class="tip">記号の名前を確かめてください。違っていたら選び直します。図の段の線は、記号の帯に合わせてあります。</p>' +
    p.cro.groups.map((G, g) => '<div class="crorow"><img alt="" src="' + croThumb(p, g) + '"><span class="n">' + G.n + 'か所</span><select data-crog="' + g + '" aria-label="記号の名前">' +
      [...new Set([...(G.guess || []), ...opts.map(d => d.k)])].filter(k => SYM.D[k]).map(k => '<option value="' + k + '"' + (k === G.sym ? ' selected' : '') + '>' + esc(nameOf(k)) + '</option>').join('') + '</select></div>').join('') +
    '<div class="bar"><button class="btn ghost" id="s-croscan">数え直す</button><button class="btn ghost" id="s-crooff">使わない</button></div></div>';
}
async function croScan() {
  const p = S.p, g = p.grid; busy('かぎ針の記号を数えています…'); await frame();
  try {
    const bc = baseCanvas(), sc = Vision.crochetScan(bc, g);
    if (sc.rows.length < 1) { done(); toast('記号の並びを見つけられませんでした。黄色い丸で記号の所を囲んでください。'); return; }
    const cl = Vision.crochetCluster(sc.rows), rows = sc.rows; S.T = S.T || await Vision.templates();
    const ys = [Math.max(g.y0, rows[0].y0 - 3)]; for (let k = 1; k < rows.length; k++) ys.push((rows[k - 1].y1 + rows[k].y0) / 2); ys.push(Math.min(g.y1, rows[rows.length - 1].y1 + 3));
    p.grid = { x0: g.x0, x1: g.x1, y0: ys[0], y1: ys[ys.length - 1], rows: rows.length, cols: 1, ys };
    p.xb = []; delete p.seq; p.assign = []; p.groups = [];
    p.cro = { rows: rows.map((r, ri) => ({ xs: r.items.map(it => [Math.round(it.x0), Math.round(it.y0), Math.round(it.x1), Math.round(it.y1)]), g: cl.assign[ri] })),
      groups: cl.groups.map((G, k) => { let gs = guessL(G); if (G.tSlash != null && !G.learned) { const k = ['hdc', 'dc', 'tr'][Math.min(2, G.tSlash)]; gs = [k, ...gs.filter(x => x !== k)]; } let rep = [0, 0]; outer: for (let ri = 0; ri < rows.length; ri++) for (let j = 0; j < cl.assign[ri].length; j++) if (cl.assign[ri][j] === k) { rep = [ri, j]; break outer; }
        return { sym: gs[0], guess: gs.slice(0, 4), n: G.count, rep }; }) };
    computeGroups(true); S.selG = -1; done(); save(true); renderSetup(); toast(rows.length + '段の記号を数えました');
  } catch (e) { done(); console.error(e); window.__croErr = String(e && e.stack); logErr('かぎ針', e); toast('記号を数えられませんでした'); }
}
/* 今の段のかぎ針の記号：編む向きの順に「長編み×12・くさり3」 */
function croRunsHTML(p, r) {
  const at = cOf(r), gi = gRowB(p, at.b, at.c), row = p.cro.rows[gi]; if (!row) return '';
  let seq = row.g.slice(); if (!isWS(r)) seq.reverse();
  const out = []; for (const g of seq) { const k = (p.cro.groups[g] || {}).sym || 'same', l = out[out.length - 1]; if (l && l.k === k) l.n++; else out.push({ k, n: 1 }); }
  const total = seq.length;
  return '<span class="crodir">' + (isWS(r) ? '左から' : '右から') + ' ' + total + '目：</span>' + out.map(u => '<span>' + esc(nameOf(u.k)) + (u.n > 1 ? '×' + u.n : '') + '</span>').join('<span class="sep">・</span>');
}
function renderLearn() {
  const el = $('#s-learn'); if (!el) return; const n = learnedList().length;
  el.innerHTML = n ? '<p class="tip">選び直した記号の形を' + n + '件覚えています。次の編み図から、似た形にはその名前を先に出します。<button class="btn ghost" id="s-forget" style="margin-left:4px">覚えた記号を消す</button></p>' : '';
}
function renderGroups() {
  const p = S.p, el = $('#g-list'); renderLowConf(); renderCro(); renderLearn(); if (!el || !S.ginfo) return;
  const order = S.ginfo.map((_, g) => g).sort((a, b) => (S.ginfo[b].blank && !S.ginfo[b].nocell) - (S.ginfo[a].blank && !S.ginfo[a].nocell) || (S.smode === 'simple' ? S.ginfo[b].count - S.ginfo[a].count : 0));
  const cn = colorNames(p), sw = g => p.groups[g] && p.groups[g].color ? '<i class="csw" style="background:' + hexOf(p.groups[g].color) + '"></i>' : '';
  const simple = S.smode === 'simple', few = [];
  el.innerHTML = order.map(g => {
    const gi = S.ginfo[g];
    if (!gi.count) return '';
    if (simple && sureOf(g)) return '';
    if (simple && gi.count <= 2 && !gi.blank) { few.push(g); return ''; }
    return card(g);
  }).join('') + (few.length ? '<details class="fewsym"' + (S.fewOpen ? ' open' : '') + '><summary>1〜2か所だけの記号（' + few.length + '種類）<small>文字の重なりなどの場合もあります</small></summary><div class="groups">' + few.map(card).join('') + '</div></details>' : '');
  const fd = el.querySelector('.fewsym'); if (fd) fd.ontoggle = () => { S.fewOpen = fd.open; };
  function card(g) {
    const gi = S.ginfo[g];
    const l = p.groups[g], sym = symOf(g), ws = wsOf(g);
    const wsl = !p.flat ? '' : ws !== sym ? '<div class="ws">裏段では → <img alt="" src="' + symURL(ws) + '"><b>' + esc(nameOf(ws)) + '</b></div>' : '<div class="ws">裏段でも同じ</div>';
    const see = '<button class="btn ghost" data-see>' + (S.selG === g ? '場所を隠す' : '場所を見る') + '</button>';
    if (gi.blank && !gi.nocell && craft() === 'knit') {
      const pick = v => '<button class="btn' + (sym === v ? ' pri' : '') + '" data-blank="' + v + '" aria-pressed="' + (l.ok && sym === v) + '">' + (v === 'kb' ? '表目' : '裏目') + (sym === v && !l.ok ? '？' : '') + '</button>';
      return '<div class="grp blankq' + (S.selG === g ? ' sel' : '') + '" data-g="' + g + '"><span data-thumb="' + g + '"></span><div><div class="nm">' + (cn.has(g) ? sw(g) + esc(cn.get(g)) + 'のマスは？' : '空白のマスは？') + '</div><div class="cnt">' + gi.count + 'か所。' + (cn.has(g) ? '編み込み模様の色です。記号のないマスを何で編むか選んでください' : '編み図の凡例（記号の説明）を見て選んでください') + '</div>' +
        (l.ok ? wsl : '') + '</div><div class="acts">' + pick('kb') + pick('pb') + '<button class="btn ghost" data-change>その他</button>' + see + '</div></div>';
    }
    return '<div class="grp' + (S.selG === g ? ' sel' : '') + (gi.span >= 3 ? ' wide' : '') + '" data-g="' + g + '"><span data-thumb="' + g + '"></span><div><div class="cnt">' + gi.count + 'か所' + (gi.span ? '・' + gi.span + 'マスにまたがる記号' : '') + (cn.has(g) ? '・' + sw(g) + esc(cn.get(g)) + 'のマス' : '') + '</div><div class="nm' + (l.ok ? '' : ' guess') + '">' +
      esc(nameOf(sym)) + (l.ok ? '' : '？') + (gi.legend && gi.legend === sym ? '<small class="lrn">凡例と一致</small>' : !l.ok && gi.learned && gi.learned === sym ? '<small class="lrn">前に選んだ記号</small>' : '') + '</div>' + wsl + '</div><div class="acts">' +
      (l.ok ? '<button class="btn" data-change>変更</button>' : '<button class="btn pri" data-ok>✓ これでOK</button><button class="btn" data-change>ちがう</button>') +
      '<button class="btn ghost" data-see>' + (S.selG === g ? '場所を隠す' : '場所を見る') + '</button></div></div>';
  }
  el.querySelectorAll('[data-thumb]').forEach(sp => sp.replaceWith(groupThumb(+sp.dataset.thumb, 64)));
  renderAutoSyms();
}
function pickSym(g, forWs) {
  const p = S.p, l = p.groups[g], cur = forWs ? l.wsSym : symOf(g);
  const sh = openSheet('<h2>' + (forWs ? '裏段で表示する記号' : 'この記号の名前') + '</h2><div style="display:flex;gap:12px;align-items:center;margin-bottom:10px" id="ps-top"></div><input class="field" id="ps-q" placeholder="名前で探す（例：かけ目、ねじり）" autocomplete="off"><div class="symlist" id="ps-list"></div>' +
    (forWs ? '' : '<div class="rowbtns" style="justify-content:flex-start"><button class="btn ghost" id="ps-ws">裏段の置き換え先を手で選ぶ（今：' + esc(nameOf(wsOf(g))) + '）</button></div>'));
  if (S.ginfo[g]) sh.querySelector('#ps-top').append(groupThumb(g, 64));
  const t = document.createElement('span'); t.style.color = 'var(--sub)'; t.textContent = forWs ? '自動の置き換えでは合わないときに使います。' : '太枠は自動の推測です。'; sh.querySelector('#ps-top').append(t);
  const top = forWs ? [] : (l.guess || []);
  const draw = q => {
    const len = S.ginfo[g] && S.ginfo[g].span;
    let items = SYM.list(craft()).filter(d => !d.span || d.span === len);
    if (q) items = items.filter(d => (d.n + ' ' + d.alias).includes(q));
    items.sort((a, b) => (top.includes(b.k) ? 3 - top.indexOf(b.k) : 0) - (top.includes(a.k) ? 3 - top.indexOf(a.k) : 0));
    sh.querySelector('#ps-list').innerHTML = (forWs ? '<button data-k=""><span><b>自動（辞書どおり）</b></span></button>' : '') + items.map(d =>
      '<button data-k="' + d.k + '" class="' + (top.includes(d.k) || d.k === cur ? 'top3' : '') + '"><img alt="" src="' + symURL(d.k) + '"><span>' + esc(d.n) + '</span></button>').join('');
  };
  draw('');
  sh.querySelector('#ps-q').oninput = e => draw(e.target.value.trim());
  sh.querySelector('#ps-list').onclick = e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    if (forWs) { if (b.dataset.k) l.wsSym = b.dataset.k; else delete l.wsSym; } else { l.sym = b.dataset.k; l.ok = true; l.picked = true; delete l.auto; if (l.sym !== (l.guess || [])[0]) learnPick(g, l.sym); }
    save(); closeSheet(); if (S.wiz && !forWs) { const f = S.wiz; S.wiz = null; f(); return; } renderGroups(); renderPreview(); updateGoNote();
  };
  const w = sh.querySelector('#ps-ws'); if (w) w.onclick = () => { closeSheet(); pickSym(g, true); };
}
function renderPreview() {
  const p = S.p, el = $('#pv'); if (!el) return;
  const R = p.grid.rows, rs = p.flat ? (p.firstRS ? 1 : 2) : 1, ws = p.flat ? (p.firstRS ? 2 : 1) : 0;
  const rowsShow = [[rs, '表段の例'], ...(p.flat && R >= 2 ? [[ws, '裏段の例']] : [])].filter(([r]) => r <= R);
  el.innerHTML = rowsShow.map(([r, l], i) => '<div><h3><span class="side' + (isWS(r) ? ' ws' : '') + '" style="font-size:14px;padding:3px 10px">' + l + '</span>' + r + '段目</h3><div id="pv-s' + i + '" style="margin-top:6px"></div><div class="runs" id="pv-r' + i + '" style="font-size:16px;margin-top:6px"></div></div>').join('');
  rowsShow.forEach(([r], i) => { const info = renderStrip($('#pv-s' + i), r, { small: true, stitch: -1, label: (i ? '裏段の例' : '表段の例') + '（' + r + '段目）の記号' }); $('#pv-r' + i).innerHTML = runsHTML(info, -1); });
}
/* 編む前の確認：記号の種類ごとに、図の実物（数か所）とアプリの読み取りを並べて1問ずつ聞く */
const needCheck = k => { const p = S.p, gi = S.ginfo && S.ginfo[k], l = p.groups[k]; return !!(gi && gi.count && l && (!l.ok || l.auto)); };
function thumbAt(i, len, h) {
  const q = cellPos(S.p, i); if (!q) return document.createElement('span'); const G = q.G, cw = (G.x1 - G.x0) / G.cols, ch = (G.y1 - G.y0) / G.rows;
  const wpx = Math.min(h * len * cw / ch, 240), hpx = h, c = Vision.canvasOf(Math.round(wpx * 2), hpx * 2), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); const pad = 0.12;
  x.drawImage(S.img, G.x0 + (q.c - pad) * cw, G.y0 + (q.r - pad) * ch, cw * (len + 2 * pad), ch * (1 + 2 * pad), 0, 0, c.width, c.height);
  c.style.cssText = 'width:' + Math.round(wpx) + 'px;height:' + hpx + 'px;flex:none;border-radius:6px;border:1px solid var(--line);background:#fff'; return c;
}
function samplesOf(g, n) {
  const p = S.p, span = new Map(), cover = new Set(); for (const sp of p.spans || []) { const G = blkGrid(p, sp[3] || 0); if (!G) continue; const i0 = blkOff(p, sp[3] || 0) + sp[0] * G.cols + sp[1]; span.set(i0, sp[2]); for (let q = 1; q < sp[2]; q++) cover.add(i0 + q); }
  const all = []; p.assign.forEach((a, i) => { if (a === g && !cover.has(i)) all.push(i); });
  const pick = all.length <= n ? all : Array.from({ length: n }, (_, k) => all[Math.floor((k + 0.5) * all.length / n)]);
  return pick.map(i => ({ i, len: span.get(i) || 1 }));
}
function verifyWizard(done) {
  const p = S.p, list = S.ginfo.map((g, k) => k).filter(needCheck).sort((a, b) => (sureOf(a) ? 1 : 0) - (sureOf(b) ? 1 : 0) || S.ginfo[b].count - S.ginfo[a].count);
  const iss = stcIssues(p);
  if (!list.length && !iss.length) return done();
  let i = 0; const total = list.length;
  const finish = skipped => { p.unverified = skipped; save(); closeSheet(); S.wiz = null; done(); };
  const step = () => {
    if (i >= list.length) return finish(0);
    const g = list[i], gi = S.ginfo[g], l = p.groups[g], key = symOf(g), blank = gi.blank && !gi.nocell && craft() === 'knit';
    const sh = openSheet('<div class="wz"><div class="wz-prog" aria-label="' + (i + 1) + ' / ' + total + '"><span style="width:' + Math.round(i / total * 100) + '%"></span></div>' +
      '<p class="wz-step">編む前の確認 ' + (i + 1) + ' / ' + total + '</p>' +
      '<h2>' + (blank ? '空白のマスは、何で編みますか？' : 'この記号は「' + esc(nameOf(key)) + '」で合っていますか？') + '</h2>' +
      '<div class="wz-lab">編み図の中のこの記号（' + gi.count + 'か所のうち）</div><div class="wz-samp"></div>' +
      (blank ? '' : '<div class="wz-lab">アプリが読み取った記号</div><div class="wz-app"><img alt="" src="' + symURL(key) + '"><b>' + esc(nameOf(key)) + '</b>' + (gi.legend === key ? '<small class="lrn">凡例と一致</small>' : '') + '</div>') +
      '<div class="wz-btns">' + (blank ? '<button class="btn pri" data-wb="kb">表目</button><button class="btn pri" data-wb="pb">裏目</button>' : '<button class="btn pri" data-wy>合っている</button><button class="btn" data-wn>ちがう・選び直す</button>') + '</div>' +
      '<div class="wz-foot">' + (i ? '<button class="btn ghost" data-wback>前へ</button>' : '') + '<button class="btn ghost" data-wskip>残りは推測どおりで編みはじめる</button></div></div>');
    const box = sh.querySelector('.wz-samp'); samplesOf(g, 4).forEach(o => box.appendChild(thumbAt(o.i, o.len, 56)));
    sh.onclick = e => { const t = e.target;
      if (t.closest('[data-wy]')) { l.sym = key; l.ok = true; delete l.auto; save(); i++; step(); }
      else if (t.closest('[data-wb]')) { l.sym = t.closest('[data-wb]').dataset.wb; l.ok = true; delete l.auto; save(); i++; step(); }
      else if (t.closest('[data-wn]')) { S.wiz = () => { i++; step(); }; pickSym(g); }
      else if (t.closest('[data-wback]')) { i--; step(); }
      else if (t.closest('[data-wskip]')) finish(list.length - i);
    };
  };
  if (iss.length) {
    const sh = openSheet('<div class="wz"><p class="wz-step">編む前の確認</p><h2>目数が前の段と合わない段が' + iss.length + '段あります</h2><p>増し目・減らし目の記号を読み違えているかもしれません。元の図と読み取った記号を並べて見て、違うマスを直せます。</p>' +
      '<div class="wz-btns"><button class="btn pri" data-wc>並べて確かめる</button><button class="btn" data-wgo>このまま記号の確認へ</button></div></div>');
    sh.onclick = e => { if (e.target.closest('[data-wc]')) { closeSheet(); checkSheet(); } else if (e.target.closest('[data-wgo]')) step(); };
  } else step();
}
function startKnitting() {
  const p = S.p;
  if (p.kind !== 'round' && S.ginfo && !S.wizDone && prefGet('amizu-wiz') !== 'off' && S.ginfo.some((g, k) => needCheck(k))) { verifyWizard(() => { S.wizDone = true; startKnitting(); S.wizDone = false; }); return; }
  if (!S.wizDone && p.kind !== 'round' && S.ginfo) p.unverified = 0;
  if (p.kind !== 'round') p.groups.forEach((l, k) => { if (!l.ok && S.ginfo && S.ginfo[k] && S.ginfo[k].count) { l.sym = symOf(k); l.ok = true; l.auto = true; } });
  cleanSeq(p); p.row = clamp(p.row, 1, total(p)); p.ready = true; makeThumb(p); save(true); openKnit();
}

/* ================= 段の情報 ================= */
function isWS(r) { const p = S.p; if (p.kind === 'round' || !p.flat) return false; return (r % 2 === 1) ? !p.firstRS : p.firstRS; }
function rowInfo(r) {
  const p = S.p, at = cOf(r), g = blkGrid(p, at.b), off = blkOff(p, at.b), gi = gRowB(p, at.b, at.c), ws = isWS(r), cells = [], spanAt = new Map();
  for (const s of p.spans || []) if ((s[3] || 0) === at.b && s[0] === gi) spanAt.set(s[1], s[2]);
  for (let c = 0; c < g.cols;) {
    const len = spanAt.get(c) || 1, grp = p.assign[off + gi * g.cols + c], sym = symOf(grp), disp = ws ? wsOf(grp) : sym;
    cells.push({ c, len, grp, sym, disp, changed: disp !== sym, i: off + gi * g.cols + c }); c += len;
  }
  const mirror = ws && p.mirror, dc = mirror ? cells.slice().reverse() : cells, rtl = !ws || p.mirror, n = dc.length;
  let acc = 0; for (const u of dc) { u.x = acc; acc += u.len; }
  const order = rtl ? dc.map((_, i) => n - 1 - i) : dc.map((_, i) => i);
  const workOf = new Array(n); order.forEach((di, w) => workOf[di] = w);
  return { r, gi, blk: at.b, ws, cells: dc, rtl, order, workOf };
}
function runs(info) {
  const out = [], mk = marksOf(S.p, info.blk || 0); let prev = null, cn = null;
  info.order.forEach((di, w) => {
    const cell = info.cells[di], d = SYM.D[cell.disp] || SYM.D.same;
    // 前の目との間にマーカーがあれば、印を入れて並びを区切る
    if (prev && mk.size) { const k = Math.max(prev.c, cell.c); if (Math.abs(prev.c - cell.c) === (prev.c < cell.c ? prev.len : cell.len) && mk.has(k)) out.push({ mk: true }); }
    prev = cell; if (d.skip) return;
    const last = out[out.length - 1], l = S.p.groups[cell.grp], col = l && l.color ? l.color : null, ck = cell.disp + (col ? '|' + col.join(',') : '');
    if (last && !last.mk && last.ck === ck) { last.n++; last.end = w; }
    else out.push({ k: cell.disp, ck, lab: d.short, n: 1, start: w, end: w, col, cname: col ? (cn || (cn = colorNames(S.p))).get(cell.grp) : '' });
  });
  while (out.length && out[0].mk) out.shift(); while (out.length && out[out.length - 1].mk) out.pop();
  return out;
}
/* 目数：この段で使う目数（編む前）とできる目数（編んだあと） */
function stOfCell(u) {
  const d = SYM.D[u.disp];
  if (!d || u.disp === 'same') return { a: u.len, b: u.len, unk: true };
  if (d.skip) return { a: 0, b: 0 };
  const st = d.st; return st ? { a: st[0], b: st[1] } : { a: u.len, b: u.len };
}
function stCount(info, from) {
  let a = 0, b = 0, unk = false, rest = 0;
  info.order.forEach((di, w) => { const c = stOfCell(info.cells[di]); a += c.a; b += c.b; if (c.unk) unk = true; if (from !== undefined && w >= from) rest += c.a; });
  return { before: a, after: b, unk, rest };
}
/* 目数の照合：図の段を編む順に並べ、前の段で「できる目数」と次の段で「使う目数」が合うかを見る。合わない段は読み取りの誤りの手がかり */
function chartRowStc(p, b, c) {
  const g = blkGrid(p, b), off = blkOff(p, b), gi = gRowB(p, b, c); if (!g || gi < 0 || gi >= g.rows) return null;
  const spanAt = new Map(); for (const sp of p.spans || []) if ((sp[3] || 0) === b && sp[0] === gi) spanAt.set(sp[1], sp[2]);
  let a = 0, o = 0, unk = false;
  for (let col = 0; col < g.cols;) { const len = spanAt.get(col) || 1, k = symOf(p.assign[off + gi * g.cols + col]), q = stOfCell({ disp: k, len }); a += q.a; o += q.b; if (q.unk) unk = true; col += len; }
  return { a, o, unk };
}
function stcIssues(p) {
  if (!p || RND(p) || p.kind === 'crochet' || !p.assign || !p.grid || croOk(p)) return [];
  const key = p.assign.length + '|' + p.groups.map(l => l && (l.sym || (l.guess || [])[0])).join(',') + '|' + (p.spans || []).length + '|' + p.rowFrom;
  if (S.stcKey === key && S.stcP === p) return S.stcIss;
  const out = [];
  for (let b = 0; b <= XB(p).length; b++) { const g = blkGrid(p, b); if (!g || g.cols < 2) continue; let prev = chartRowStc(p, b, 1);
    for (let c = 2; c <= g.rows; c++) { const cur = chartRowStc(p, b, c); if (prev && cur && !prev.unk && !cur.unk && prev.o > 0 && cur.a > 0 && prev.o !== cur.a) out.push({ b, c, had: prev.o, need: cur.a }); prev = cur; } }
  // 形を作る図（減らしで輪郭が変わる図など）は、図の外のマスまで数えてしまい合わないことが多い。
  // 合わない段が少なく、差も小さいときだけ「読み取りの誤りかもしれない」と知らせる
  let rows = 0; for (let b = 0; b <= XB(p).length; b++) { const g = blkGrid(p, b); if (g) rows += g.rows; }
  const small = out.filter(x => Math.abs(x.had - x.need) <= 2), okChart = out.length <= Math.max(2, Math.round(rows * 0.08));
  const res = okChart ? small : []; res.skipped = !okChart;
  S.stcKey = key; S.stcP = p; S.stcIss = res; return res;
}
const stcIssueAt = (p, b, c) => stcIssues(p).find(x => x.b === b && x.c === c);
const stShow = p => !!p && p.kind !== 'crochet' && !RND(p) && !croOk(p) && blkGrid(p, cOf(p.row).b).cols > 1;
function runsHTML(info, stitch) {
  let h = '', sep = false;
  for (const u of runs(info)) {
    if (u.mk) { h += '<span class="mkr" title="マーカー" aria-label="マーカー">◆</span>'; sep = false; continue; }
    // 編み込み模様は「紺3」のように色の名前で。表目以外の目は「紺 裏2」
    const plainK = u.k === 'k' || u.k === 'kb', lab = u.col ? (plainK ? u.cname : u.cname + ' ' + u.lab) : u.lab;
    const txt = (u.col ? plainK || u.lab.length <= 2 : lab.length <= 2) ? lab + u.n : (u.n > 1 ? lab + '×' + u.n : lab);
    h += (sep ? '<span class="sep">・</span>' : '') + '<span class="' + (stitch >= u.start && stitch <= u.end ? 'now' : '') + '">' + (u.col ? '<i class="csw" style="background:' + hexOf(u.col) + '"></i>' : '') + esc(txt) + '</span>'; sep = true;
  }
  return h || '<span style="opacity:.7">' + (S.p && S.p.grid && S.p.grid.cols === 1 ? '段だけで使っています。編み図の記号を見ながら編んでください' : 'この段には編む目がありません') + '</span>';
}
function rowNotes(info) {
  const set = new Set();
  for (const c of info.cells) {
    const s = SYM.D[c.sym] || {}, d = SYM.D[c.disp] || {};
    if (info.ws && s.wsNote) set.add(s.wsNote);
    if (!info.ws && s.rsNote && S.p.flat) set.add(s.rsNote);
    if (d.note) set.add(d.note);
  }
  return [...set];
}
function cellBg(c, gi, b = 0) {
  const key = b * 1e7 + gi * 10000 + c; if (S.bg.has(key)) return S.bg.get(key);
  const g = blkGrid(S.p, b), cw = (g.x1 - g.x0) / g.cols, ch = (g.y1 - g.y0) / g.rows;
  const t = cellBg.cv || (cellBg.cv = Vision.canvasOf(6, 6)), x = t.getContext('2d', { willReadFrequently: true });
  x.clearRect(0, 0, 6, 6); x.drawImage(S.img, g.x0 + (c + 0.15) * cw, g.y0 + (gi + 0.15) * ch, cw * 0.7, ch * 0.7, 0, 0, 6, 6);
  const d = x.getImageData(0, 0, 6, 6).data; let best = [255, 255, 255], bl = -1;
  for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; if (l > bl) { bl = l; best = [d[i], d[i + 1], d[i + 2]]; } }
  S.bg.set(key, best); return best;
}
function renderStrip(box, r, o = {}) {
  const p = S.p, info = rowInfo(r), g = blkGrid(p, info.blk || 0), n = info.cells.length;
  const cw = (g.x1 - g.x0) / g.cols, ch = (g.y1 - g.y0) / g.rows;
  const avail = (box.clientWidth || 340) - 16, cs = Math.max(o.small ? 22 : 28, Math.min(o.small ? 34 : (innerWidth >= 900 ? 56 : 46), Math.floor(avail / g.cols))), chs = Math.round(clamp(cs * ch / cw, cs * 0.6, cs * 1.4)), W = g.cols * cs;
  const stitch = o.stitch === undefined ? p.stitch : o.stitch;
  box.innerHTML = '<div class="stripcard' + (o.flip ? ' flip' : '') + '"><div class="strip" tabindex="0" role="region" aria-label="' + (o.label || '今の段の記号') + '（横にスクロールできます）"><div class="strip-in" style="width:' + W + 'px;height:' + (chs + 14) + 'px"><canvas style="width:' + W + 'px;height:' + chs + 'px"></canvas>' +
    (stitch >= 0 ? '<div class="mark"></div>' : '') + '</div></div><div class="legend">' + (info.ws ? '<span><i></i>裏段用に置き換えた目</span>' : '') + '<span>' + (info.rtl ? '← 右から編む' : '→ 左から編む') + '</span>' +
    (stitch >= 0 ? (() => { const md = nextMarkDist(info, stitch); return (md ? '<span class="mkd">◆ マーカーまで あと' + md + '目</span>' : '') + (prefGet('amizu-stip') ? '' : '<span>目をタップすると「今ここ」が動きます</span>'); })() : '') + '</div></div>';
  const cv = box.querySelector('canvas'), d = dpr(); cv.width = W * d; cv.height = chs * d;
  const x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, W, chs);
  info.cells.forEach((cell, i) => {
    const px = cell.x * cs, uw = cell.len * cs;
    if (!cell.changed) x.drawImage(S.img, g.x0 + cell.c * cw, g.y0 + info.gi * ch, cw * cell.len, ch, px, 0, uw, chs);
    else {
      const bg = cellBg(cell.c, info.gi, info.blk || 0), lum = bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11;
      x.fillStyle = 'rgb(' + bg.join(',') + ')'; x.fillRect(px, 0, uw, chs);
      const s = Math.min(cs, chs) * 0.78; x.drawImage(symImg(cell.disp, lum < 110 ? '#fff' : '#111'), px + (uw - s) / 2, (chs - s) / 2, s, s);
      x.fillStyle = '#ff6f5e'; x.beginPath(); x.moveTo(px, 0); x.lineTo(px + 9, 0); x.lineTo(px, 9); x.fill();
      x.strokeStyle = '#9aa0b4'; x.lineWidth = 1; x.strokeRect(px + 0.5, 0.5, uw - 1, chs - 1);
    }
    if (cell.len > 1) { x.strokeStyle = '#22357a'; x.lineWidth = 2; x.strokeRect(px + 1, 1, uw - 2, chs - 2); }
    if (lowCell(cell.i, cell.grp)) { x.setLineDash([4, 3]); x.lineWidth = 2.5; x.strokeStyle = '#ff7a00'; x.strokeRect(px + 2, 2, uw - 4, chs - 4); x.setLineDash([]); }
    if (stitch >= 0 && info.workOf[i] < stitch) { x.fillStyle = 'rgba(255,255,255,.62)'; x.fillRect(px, 0, uw, chs); }
  });
  // マーカー：目と目の間に緑の縦線
  const mkS = marksOf(p, info.blk || 0);
  if (mkS.size) { x.fillStyle = MK_COLOR; for (const k of mkS) { const bx = (info.ws && p.mirror ? g.cols - k : k) * cs; x.fillRect(bx - 2, 0, 4, chs); x.beginPath(); x.arc(bx, 4, 4.5, 0, Math.PI * 2); x.fill(); } }
  const strip = box.querySelector('.strip'), cur = clamp(stitch, 0, n - 1), di = info.order[cur], mid = cs * (info.cells[di].x + info.cells[di].len / 2);
  if (stitch >= 0) {
    box.querySelector('.mark').style.left = mid + 'px';
    requestAnimationFrame(() => { strip.scrollLeft = mid - strip.clientWidth / 2; });
    cv.onclick = e => { const xi = e.offsetX / cs, i = info.cells.findIndex(u => xi >= u.x && xi < u.x + u.len); if (i < 0) return; p.stitch = info.workOf[i]; prefSet('amizu-stip', '1'); save(); renderKnit(); };
  } else requestAnimationFrame(() => { strip.scrollLeft = info.rtl ? strip.scrollWidth : 0; });
  return info;
}

/* ================= 編む画面 ================= */
const V = { s: 1, tx: 0, ty: 0, w: 0, h: 0 };
/* 図を大きく：下の文字を隠して、段数と±1段だけにする（どの作品でも同じ） */
// ---- 選び直した記号を覚える（この端末だけ） ----
const LEARN_KEY = 'amizu-learned';
const hexOfBits = b => { let h = ''; for (let i = 0; i < b.length; i += 4) h += ((b[i] << 3) | ((b[i + 1] || 0) << 2) | ((b[i + 2] || 0) << 1) | (b[i + 3] || 0)).toString(16); return h; };
const bitsOfHex = (h, n) => { const o = []; for (const c of h) { const v = parseInt(c, 16); o.push(v >> 3 & 1, v >> 2 & 1, v >> 1 & 1, v & 1); } return o.slice(0, n); };
function learnedList() { try { const v = JSON.parse(prefGet(LEARN_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
function learnPick(g, k) {
  const s = Vision.sig(S.ginfo && S.ginfo[g]); if (!s || !SYM.D[k]) return;
  const cr = craft(), list = learnedList().filter(e => !(e.c === cr && e.s === s.span && Vision.sigDist(s, { span: e.s, w: e.w, h: e.h, bits: bitsOfHex(e.b, e.w * e.h) }) < 0.12));
  list.push({ k, c: cr, s: s.span, w: s.w, h: s.h, b: hexOfBits(s.bits), t: Date.now() });
  prefSet(LEARN_KEY, JSON.stringify(list.slice(-300)));
}
function matchLearned(gi) {
  const list = learnedList(); if (!list.length) return null;
  const s = Vision.sig(gi); if (!s) return null; const cr = craft();
  let best = null, bd = 0.15;
  for (const e of list) { if (e.c !== cr || e.s !== s.span || e.w !== s.w || e.h !== s.h || !SYM.D[e.k]) continue; const d = Vision.sigDist(s, { span: e.s, w: e.w, h: e.h, bits: bitsOfHex(e.b, e.w * e.h) }); if (d < bd) { bd = d; best = e.k; } }
  return best;
}
/* 凡例を読む：PDFの文字から「＝ 名前」を探し、その左の枠の中の記号の形を覚える。図の記号と形で照らし合わせて名前を決める */
const nnName = t => String(t || '').replace(/[（(]/g, '(').replace(/[）)]/g, ')').replace(/[\s　]/g, '').replace(/増目/g, '増し目').replace(/玉編$/, '玉編み');
function nameToKey(t) {
  const n = nnName(t); if (!n) return null;
  if (/玉編/.test(n) && craft() === 'knit') return 'kbob';
  let best = null, bl = 0;
  for (const [k, d] of Object.entries(SYM.D)) { if (['kb', 'pb', 'cblank', 'same', 'care', 'cable', 'none'].includes(k) || (d.craft && d.craft !== 'any' && d.craft !== craft())) continue;
    const dn = nnName(d.n); if (dn.length >= 2 && n.includes(dn) && dn.length > bl) { best = k; bl = dn.length; } }
  if (!best && /^(表目|表)$/.test(n)) best = craft() === 'knit' ? 'k' : null;
  return best;
}
function inkBox(cv, x0, yb, h, dir) {
  const W = cv.width, H = cv.height, top = Math.max(0, Math.round(yb - 2.8 * h)), bot = Math.min(H, Math.round(yb + 1.8 * h)), bh = bot - top; if (bh < 4) return null;
  const span = Math.round(14 * h), xa0 = dir < 0 ? Math.max(0, Math.round(x0 - span)) : Math.round(x0), xb0 = dir < 0 ? Math.round(x0) : Math.min(W, Math.round(x0 + span)); if (xb0 - xa0 < 4) return null;
  const d = cv.getContext('2d').getImageData(xa0, top, xb0 - xa0, bh).data, w = xb0 - xa0, ink = (x, y) => { const k = (y * w + x) * 4; return d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11 < 150; };
  const colInk = x => { for (let y = 0; y < bh; y++) if (ink(x, y)) return true; return false; };
  let x = dir < 0 ? w - 1 : 0, skipped = 0; const step = dir < 0 ? -1 : 1, inR = v => v >= 0 && v < w;
  while (inR(x) && !colInk(x) && skipped < 2.2 * h) { x += step; skipped++; } if (!inR(x) || !colInk(x)) return null;
  let a = x, b = x, empty = 0; while (inR(x) && empty < 0.6 * h) { if (colInk(x)) { b = x; empty = 0; } else empty++; x += step; }
  const xl = Math.min(a, b), xr = Math.max(a, b), rowInk = y => { let n = 0; for (let q = xl; q <= xr; q++) if (ink(q, y)) n++; return n; };
  const yc = Math.min(bh - 1, Math.max(0, Math.round(yb - 0.4 * h - top))); let ya = yc, yb2 = yc;
  while (ya > 0 && (rowInk(ya - 1) || rowInk(Math.max(0, ya - 2)))) ya--; while (yb2 < bh - 1 && (rowInk(yb2 + 1) || rowInk(Math.min(bh - 1, yb2 + 2)))) yb2++;
  const bw = xr - xl + 1, hh = yb2 - ya + 1; if (bw < 0.6 * h || hh < 0.7 * h || hh > 4.5 * h) return null;
  const boxed = rowInk(ya) >= bw * 0.7 && rowInk(yb2) >= bw * 0.7;
  return { x0: xa0 + xl, x1: xa0 + xr + 1, y0: top + ya, y1: top + yb2 + 1, boxed };
}
function legendSig(cv, b) {
  const p = S.p, g0 = p.grid, asp = ((g0.y1 - g0.y0) / g0.rows) / ((g0.x1 - g0.x0) / g0.cols), bw = b.x1 - b.x0, bh = b.y1 - b.y0;
  const x = bw / bh * asp, ns = [...new Set([Math.round(x), Math.abs(x - Math.round(x)) > 0.25 ? (x > Math.round(x) ? Math.round(x) + 1 : Math.round(x) - 1) : 0])].filter(n => n >= 1 && n <= 8), out = [];
  for (const n of ns) { const feats = Vision.cellFeatures(cv, { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, rows: 1, cols: n });
    if (n === 1) { const f = feats[0]; if (f.blank) return { blank: true }; out.push(Vision.sig({ p: f })); continue; }
    const sp = (feats.spans || [])[0]; if (sp && sp.len === n) out.push(Vision.sig({ span: n, p: sp.f })); }
  return out.filter(Boolean).length ? { s: out.filter(Boolean)[0], all: out.filter(Boolean) } : null;
}
async function readLegend(p) {
  const pdf = S.src && S.src.pdf; if (!pdf || p.legendDone || !p.grid) return 0;
  p.legendDone = true; const out = [], blanks = [], pages = [p.src.page, ...Array.from({ length: Math.min(pdf.numPages, 16) }, (_, i) => i + 1).filter(n => n !== p.src.page)];
  for (const n of pages) {
    try {
      const pg = await pdf.getPage(n), tc = await pg.getTextContent(), items = tc.items.filter(it => it.str);
      if (!items.some(it => /[＝=]/.test(it.str))) continue;
      const v1 = pg.getViewport({ scale: 1 }), sc = 2400 / Math.max(v1.width, v1.height), vp = pg.getViewport({ scale: sc });
      const T = items.map(it => { const t = pdfjsLib.Util.transform(vp.transform, it.transform); return { str: it.str, x: t[4], y: t[5], h: Math.hypot(t[2], t[3]) || 10, w: (it.width || 0) * sc }; });
      const cv = n === p.src.page ? baseCanvas() : await renderPdfPage(pdf, n);
      for (const [ti, it] of T.entries()) {
        for (let ci = 0; ci < it.str.length; ci++) { if (!/[＝=]/.test(it.str[ci])) continue;
          const ex = it.x + it.w * ci / it.str.length, ew = it.w / it.str.length;
          let name = it.str.slice(ci + 1).split(/[＝=]/)[0], end = it.x + it.w;
          if (!/[＝=]/.test(it.str.slice(ci + 1))) for (const u of T.slice(ti + 1)) { if (Math.abs(u.y - it.y) > it.h * 0.5 || u.x < end - it.h || u.x - end > it.h * 2.5) break; const part = u.str.split(/[＝=]/)[0]; name += part; end = u.x + u.w; if (part !== u.str) break; }
          name = name.replace(/[（(]動画[^)）]*[)）]?/g, '').trim();
          const lb = inkBox(cv, ex - ew * 0.1, it.y, it.h, -1); if (!lb || !lb.boxed) continue;
          const L = legendSig(cv, lb); if (!L) continue;
          const key = nameToKey(name);
          if (L.blank) { const rb = key ? null : inkBox(cv, ex + ew, it.y, it.h, 1), R = rb && rb.boxed ? legendSig(cv, rb) : null; blanks.push({ key, s: R && R.s }); continue; }
          if (key && L.all) for (const s of L.all) { const w = SYM.D[key].span; if (w && w !== (s.span || 1)) continue; out.push({ k: key, s }); }
        }
      }
    } catch (e) { console.warn('legend', e); }
  }
  // 空白のマスの意味：「□ ＝ 表目」、または「□ ＝ —」（右の記号を、名前のわかった凡例と照らし合わせる）
  for (const b of blanks) { let k = b.key;
    if (!k && b.s) { let bd = 0.3; for (const e of out) { if (e.s.span !== b.s.span || e.s.w !== b.s.w || e.s.h !== b.s.h) continue; const d = Vision.sigDist(e.s, b.s); if (d < bd) { bd = d; k = e.k; } } }
    if (k === 'k' || k === 'p') { p.legendBlank = k === 'k' ? 'kb' : 'pb'; break; } }
  p.legend = out.map(e => ({ k: e.k, s: { span: e.s.span, w: e.s.w, h: e.s.h, b: hexOfBits(e.s.bits) } }));
  return out.length + (p.legendBlank ? 1 : 0);
}
function matchLegend(gi) {
  const L = S.p && S.p.legend; if (!L || !L.length) return null; const s = Vision.sig(gi); if (!s) return null;
  const ds = L.filter(e => e.s.span === s.span && e.s.w === s.w && e.s.h === s.h && SYM.D[e.k]).map(e => [Vision.sigDist(s, { span: e.s.span, w: e.s.w, h: e.s.h, bits: bitsOfHex(e.s.b, e.s.w * e.s.h) }), e.k]).sort((a, b) => a[0] - b[0]);
  // 交差の向き（図から読んだ上に重なる線）と食い違う凡例は使わない。形がはっきり近いときだけ採る
  const sideOf = k => /knot/.test(k) ? 'knot' : /r$|r_|right/.test(k) ? 'r' : /l$|l_|left/.test(k) ? 'l' : null, gs = gi.crossSide || null;
  const ok = ds.filter(([d, k]) => { const ks = s.span ? sideOf(k) : null; if (gs && ks && gs !== ks) return false; return d <= 0.12 || (d <= 0.25 && gs && ks === gs); });
  if (!ok.length) return null;
  const other = ds.find(d => d[1] !== ok[0][1] && d[0] < ok[0][0] + 0.05 && !(gs && sideOf(d[1]) && sideOf(d[1]) !== gs)); if (other) return null;
  return ok[0][1];
}
function applyLegend(p) {
  if (!S.ginfo) return 0; let n = 0;
  S.ginfo.forEach((gi, k) => { const l = p.groups[k]; if (!l || !gi.count || l.picked || (l.ok && !l.auto)) return;
    const ng = guessL(gi); if ((gi.legend) && ng[0] === gi.legend) { l.guess = ng; l.legendK = gi.legend; if (l.auto) l.sym = gi.legend; n++; } });
  return n;
}
function guessL(gi, st) {
  const r = Vision.guess(gi, craft(), S.T, st || styleOf()); if (!gi || !gi.count) return r;
  if (gi.blank && !gi.nocell && S.p && S.p.legendBlank && craft() === 'knit' && !gi.color) { gi.legend = S.p.legendBlank; return [S.p.legendBlank, ...r.filter(x => x !== S.p.legendBlank)]; }
  const lg = matchLegend(gi); gi.legend = lg || null; if (lg) { gi.gd = r.d; gi.gm = r.m; return [lg, ...r.filter(x => x !== lg)]; }
  const m = matchLearned(gi); gi.learned = m || null; gi.gd = r.d; gi.gm = r.m;
  return m ? [m, ...r.filter(x => x !== m)] : r;
}
// 推測に自信があるか（かんたん設定で「確かめてほしい記号」を選ぶ）
function sureOf(g) {
  const p = S.p, gi = S.ginfo && S.ginfo[g], l = p.groups[g]; if (!gi || !gi.count || !l) return true;
  if (l.ok) return true;
  if (gi.legend && gi.legend === symOf(g)) return true;
  if (gi.blank && !gi.nocell && craft() === 'knit') return false;
  if (gi.nocell || gi.blank) return true;
  if (gi.learned && gi.learned === symOf(g)) return true;
  if (gi.gd === undefined) { const r = Vision.guess(gi, craft(), S.T, styleOf()); gi.gd = r.d; gi.gm = r.m; }
  if (symOf(g) !== (l.guess || [])[0]) return true;
  if (gi.span) return !!(gi.decScore && gi.decScore[0] < 0.3 && gi.decScore[0] < gi.decScore[1] * 0.6);
  return gi.gd != null && gi.gd <= 0.1 && gi.gm >= 0.04;
}
const unsureList = () => !S.ginfo || S.p.kind === 'round' ? [] : S.ginfo.map((gi, k) => k).filter(k => S.ginfo[k].count && !sureOf(k));
const prefGet = k => { try { return localStorage.getItem(k); } catch (e) { return S['pref_' + k] || null; } };
const prefSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { S['pref_' + k] = v; } };
function setFocus(on, quiet) {
  S.focus = !!on; prefSet('amizu-focus', on ? '1' : '');
  $('#v-knit').classList.toggle('focus', S.focus);
  const b = $('#z-focus'); b.textContent = S.focus ? '⤡' : '⤢'; b.setAttribute('aria-label', S.focus ? '文字を表示する' : '図を大きく表示する'); b.setAttribute('aria-pressed', S.focus);
  if (S.view !== 'knit') return;
  requestAnimationFrame(() => { sizeChart(); fitView(); renderKnit(); });
  if (!quiet) toast(S.focus ? '図を大きく表示しました。もう一度押すと文字を表示します' : '文字を表示しました');
}
$('#z-focus').onclick = () => setFocus(!S.focus);
$('#k-memochip').onclick = () => memoSheet();
/* 目を1つずつ進める（札のタップ・ペダル）。段の最後の目で進めると＋1段 */
function markBetween(mk, a, b) { if (!mk.size || !a || !b) return false; const k = Math.max(a.c, b.c); return Math.abs(a.c - b.c) === (a.c < b.c ? a.len : b.len) && mk.has(k); }
function nextMarkDist(info, stitch) {
  const mk = marksOf(S.p, info.blk || 0); if (!mk.size) return null; const n = info.cells.length; let sum = 0;
  for (let w = clamp(stitch, 0, n - 1); w < n; w++) { const u = info.cells[info.order[w]]; sum += u.len; if (w + 1 < n && markBetween(mk, u, info.cells[info.order[w + 1]])) return sum; }
  return null;
}
function stepStitch(d) {
  const p = S.p; if (!p || RND(p) || p.finished || isCastOn(p, p.row)) { if (d > 0) go(1); else if (p && !p.finished) go(-1); return; }
  const info = rowInfo(p.row), n = info.cells.length, cur = clamp(p.stitch, 0, n - 1);
  if (d > 0 && cur >= n - 1) { go(1); return; }
  if (d < 0 && cur <= 0) { toast('段のはじめの目です'); return; }
  const nx = cur + d, mk = marksOf(p, info.blk || 0), a = info.cells[info.order[cur]], b = info.cells[info.order[nx]];
  p.stitch = nx; save(); renderKnit();
  if (d > 0 && markBetween(mk, a, b)) { beep('mk'); vib(); toast('マーカーを移します'); } else beep('st');
}
{
  const c = $('#k-stchip'); let t = 0, long = false;
  c.addEventListener('pointerdown', () => { long = false; t = setTimeout(() => { long = true; stepStitch(-1); }, 600); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => c.addEventListener(ev, () => clearTimeout(t)));
  c.addEventListener('click', () => { if (long) { long = false; return; } stepStitch(1); });
  c.addEventListener('contextmenu', e => e.preventDefault());
}
function openKnit() {
  const p = S.p; if (p.ready) p.row = clamp(Math.floor(+p.row) || 1, 1, total(p)); S.spoke = speakKey(p); actNow(); S.tickAt = Date.now(); show('knit'); $('#k-title').textContent = p.name; S.hist = []; markMode(false, true); inkMode(false, true);
  setFocus(prefGet('amizu-focus') === '1', true);
  // 裏段の記号の帯を図と同じ向きにそろえる（前の作品は1回だけ切り替える）
  if (p.mirrorV !== 2) { const was = p.mirror; p.mirror = false; p.mirrorV = 2; save(); if (was && p.flat && p.kind !== 'round') { const t = () => $('#toast').classList.contains('hidden') ? toast('裏段の記号の帯を、図と同じ向きにしました（メニューで戻せます）', { ms: 5000 }) : setTimeout(t, 800); setTimeout(t, 1500); } }
  p.lastKnit = Date.now(); save(); applyTheme();
  $('#k-tip').classList.toggle('hidden', !!prefGet('amizu-tip-knit') || !p.ready);
  sizeChart(); fitView(); renderKnit();
  if (p.wake) wake(true);
  (async () => {
    if (!RND(p) && p.guessV !== GUESS_V) {
      try {
        if (!S.T) S.T = await Vision.templates(); await symsReady; if (p !== S.p) return;
        computeGroups(false); const upg = upgradeGuesses(p); save();
        if (upg.length && S.view === 'knit') { renderKnit(); toast('記号の推測を新しくしました：' + upg.join('、'), { ms: 5000 }); }
      } catch (e) { console.error(e); }
    }
    ensureTextInfo(p, () => { if (S.view === 'knit') renderKnit(); });
    ensureSeq(p, () => { if (S.view === 'knit') { fitView(); renderKnit(); } });
  })();
}
function renderKnit(o = {}) {
  const p = S.p; if (!p || S.view !== 'knit') return;
  const R = total(p), round = p.kind === 'round', ws = isWS(p.row);
  $('#k-row').textContent = p.row; $('#k-rows').textContent = R + (p.finished ? '（完成）' : '');
  $('#k-say').classList.toggle('hidden', !speakOn());
  if (speakOn() && S.spoke !== speakKey(p)) setTimeout(() => { if (S.p === p && S.spoke !== speakKey(p)) speakRow(); }, 0);
  const co = isCastOn(p, p.row), side = $('#k-side'); side.textContent = co ? '作り目' : round ? '輪編み' : !p.flat ? '表段（輪編み）' : ws ? '裏段' : '表段'; side.classList.toggle('ws', ws && !co);
  $('#k-dir').innerHTML = round ? '<b>' + (p.round.dir === 'ccw' ? '反時計回り ↺' : '時計回り ↻') + '</b>中心から数えて' + p.row + '段目' :
    ws ? (p.mirror ? '<b>図を左右反転</b>記号は編む目に置き換え済み' : '<b>図の向きのまま</b>記号は編む目に置き換え済み') : '<b>図のとおり</b>右から編みます';
  const box = $('#k-stripbox');
  if (round) {
    box.innerHTML = '<div class="roundinfo">円形の編み図では、記号の置き換えはしません。図の黄色いリングが今の段です。</div>';
    $('#k-runs').innerHTML = ''; $('#k-warn').innerHTML = ''; $('#k-stc').classList.add('hidden');
  } else {
    const info = renderStrip(box, p.row, { flip: o.flip });
    $('#k-runs').innerHTML = co ? '<span class="now">作り目（' + p.castOn + '目）</span>' : croOk(p) ? croRunsHTML(p, p.row) : runsHTML(info, p.stitch);
    { const el = $('#k-stc'), on = !co && stShow(p); el.classList.toggle('hidden', !on);
      if (on) { const c = stCount(info), ab = c.unk ? '約' : '', d = c.after - c.before; if (!d && !uiFull()) el.classList.add('hidden');
        el.textContent = 'この段：' + (d ? ab + c.before + '目 → ' + ab + c.after + '目（' + (d > 0 ? '＋' : '−') + Math.abs(d) + '）' : ab + c.after + '目'); } }
    { const notes = co ? ['作り目の段です。編み方の説明どおりに' + p.castOn + '目作ります。'] : rowNotes(info), w = $('#k-warn');
      if (!co && !croOk(p)) { const lc = info.order.map((di, wk) => [info.cells[di], wk]).filter(([c]) => lowCell(c.i, c.grp));
        if (lc.length) notes.unshift('この段の' + lc.slice(0, 3).map(([c, wk]) => (wk + 1) + '目め（' + nameOf(c.disp) + '）').join('・') + (lc.length > 3 ? 'ほか' : '') + 'は、読み取りに自信がありません。編み図で確かめてください。');
          const at = cOf(p.row), si = stcIssueAt(p, at.b, at.c); if (si) notes.unshift('目数が合いません：前の段で' + si.had + '目できるのに、この段は' + si.need + '目使う読み取りになっています。増し目・減らし目の記号を編み図で確かめてください。'); }
      // 一度読んだ注意は、次の段からは1行にたたむ（タップで全部見られる）
      const seen = S.seenNotes || (S.seenNotes = new Set()), brief = notes.length > 0 && notes.every(t => seen.has(p.id + '|' + t));
      w.innerHTML = notes.map(t => '<div>' + esc(t) + '</div>').join('') + (p.unverified && !co ? '<div class="unv">まだ確かめていない記号が' + p.unverified + '種類あります。<button class="btn" data-verify>確かめる</button></div>' : ''); w.classList.toggle('brief', brief); w.classList.remove('open');
      if (brief) { w.setAttribute('role', 'button'); w.tabIndex = 0; w.setAttribute('aria-expanded', 'false'); w.setAttribute('aria-label', '注意（タップで全部表示）：' + notes.join(' ')); }
      else { w.removeAttribute('role'); w.removeAttribute('tabindex'); w.removeAttribute('aria-expanded'); w.removeAttribute('aria-label'); }
      notes.forEach(t => seen.add(p.id + '|' + t)); }
  }
  const q = seqOf(p), at = q ? seqAt(p, p.row) : null, rp = $('#k-rep'); rp.classList.toggle('hidden', !q);
  if (q) rp.innerHTML = '<span>' + blkName(p, at.b) + 'の<b>' + at.c + '</b>段目</span>' + (at.of > 1 ? '<span class="rp-it">繰り返し <b>' + at.iter + '</b>/' + at.of + '回目</span><span class="rp-bar" aria-hidden="true"><i style="width:' + Math.round((at.off + 1) / at.L * 100) + '%"></i></span><span class="rp-in">' + (at.off + 1) + '/' + at.L + '段</span>' : '<span class="rp-it">完成まで あと<b>' + (total(p) - p.row) + '</b>段</span>');
  // 図を大きく表示しているときは、図の左上に繰り返しの回数を小さく出す
  const chip = $('#k-repchip'); chip.classList.toggle('hidden', !q || p.finished);
  if (q) chip.innerHTML = at.of > 1 ? '繰り返し <b>' + at.iter + '</b>/' + at.of + '回目<span class="rc-sep"></span><b>' + (at.off + 1) + '</b>/' + at.L + '段' : '完成まで あと<b>' + (total(p) - p.row) + '</b>段';
  const memo = memoOf(p, p.row); $('#k-memo').classList.toggle('hidden', !memo); $('#k-memo').textContent = memo ? 'メモ：' + memo : '';
  const stc = $('#k-stchip'), showSt = !round && !p.finished && !co;
  stc.classList.toggle('hidden', !showSt);
  if (showSt) { const inf = rowInfo(p.row), n = inf.cells.length, cur = clamp(p.stitch, 0, n - 1), u = inf.cells[inf.order[cur]], dd = SYM.D[u.disp] || {};
    const md = nextMarkDist(inf, cur), last = cur >= n - 1;
    const rest = stShow(p) ? stCount(inf, cur).rest : 0;
    stc.innerHTML = '<span class="st-l">今の目</span> <b>' + esc((dd.n || dd.short || '').replace(/（空白のマス）/, '')) + '</b><small>' + (cur + 1) + '/' + n + (rest ? ' ・ 残り' + rest + '目' : '') + '</small>' +
      (last ? '<em>段の最後 ・ タップで＋1段</em>' : md ? '<em>マーカーまで あと' + md + '目</em>' : '');
    stc.setAttribute('aria-label', '今の目 ' + (dd.n || '') + '、' + (cur + 1) + '目め。タップで次の目へ、長押しで戻る'); }
  const mc = $('#k-memochip'); mc.classList.toggle('hidden', !memo); mc.querySelector('span').textContent = memo || '';
  $('#k-ctrs').innerHTML = (p.ctrs || []).map((c, i) => '<span class="ctr"><button data-ce="' + i + '" style="width:auto;background:none;font-size:15px;font-weight:700;padding:0 4px">' + esc(c.name) + ' <b>' + c.cur + (c.total ? '/' + c.total : '') + '</b>' + (c.total ? '回目' : '') + '</button><button data-cp="' + i + '" aria-label="' + esc(c.name) + 'を1増やす">＋</button></span>').join('');
  $('#b-next').setAttribute('aria-label', p.finished ? '＋1段（完成しました）' : p.row >= R ? '編み終わり（最後の段を編み終える）' : '＋1段（' + (p.row + 1) + '段目へ進む）');
  $('#b-next').textContent = p.row >= R && !p.finished ? '編み終わり' : '＋1段';
  drawChart();
}
/* 編んだ記録：日ごとに進めた段数 */
/* 作業時間：編む画面が見えていて、最後の操作から10分以内のあいだだけ数える */
const IDLE = 10 * 60 * 1000;
const fmtDur = sec => { const m = Math.round(sec / 60); return m < 1 ? '1分未満' : m < 60 ? m + '分' : Math.floor(m / 60) + '時間' + (m % 60 ? m % 60 + '分' : ''); };
function actNow() { S.lastAct = Date.now(); }
function timeTick() {
  const now = Date.now(), p = S.p, prev = S.tickAt || now; S.tickAt = now;
  if (!p || S.view !== 'knit' || document.hidden || !p.ready || p.finished || now - (S.lastAct || 0) > IDLE) return;
  const add = Math.min(30, Math.max(0, (now - prev) / 1000)); if (!add) return;
  p.time = p.time || {}; const k = dayKey(now); p.time[k] = Math.round(((p.time[k] || 0) + add) * 10) / 10;
  S.tickN = (S.tickN || 0) + 1; if (S.tickN % 4 === 0) save();
}
setInterval(timeTick, 15000);
document.addEventListener('visibilitychange', () => { S.tickAt = Date.now(); });
['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => { if (S.view === 'knit') actNow(); }, true));
const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function logAdd(p, n) { p.log = p.log || {}; const k = dayKey(); const v = Math.max(0, (p.log[k] || 0) + n); if (v) p.log[k] = v; else delete p.log[k]; return k; }
function go(d) {
  const p = S.p, R = total(p), prev = { row: p.row, stitch: p.stitch, finished: p.finished };
  if (d > 0 && p.row >= R) {
    if (p.finished) { toast('この編み図は完成しています'); return; }
    prev.lg = logAdd(p, 1); S.hist.push(prev); p.finished = true; save(); vib(); beep('done'); renderKnit(); toast('最後の段まで編みました。おつかれさまでした！', { undo: true }); return;
  }
  if (d < 0 && p.finished) { if ((p.log || {})[dayKey()]) logAdd(p, -1); S.hist.push(prev); p.finished = false; save(); renderKnit(); return; }
  if (d < 0 && p.row <= 1) return;
  if (d > 0) prev.lg = logAdd(p, 1); else if ((p.log || {})[dayKey()]) logAdd(p, -1);
  S.hist.push(prev); p.row += d; p.stitch = 0; p.lastKnit = Date.now(); vib(); save();
  if (d > 0 && !prefGet('amizu-tip-knit')) { prefSet('amizu-tip-knit', '1'); $('#k-tip').classList.add('hidden'); }
  { const a2 = seqOf(p) ? seqAt(p, p.row) : null; beep(d < 0 ? 'back' : a2 && a2.off === 0 && a2.of > 1 ? 'rep' : 'step'); }
  renderKnit({ flip: isWS(prev.row) !== isWS(p.row) }); centerRow(true);
  const at = seqOf(p) ? seqAt(p, p.row) : null;
  // ＋1段・−1段のたびの知らせは図を隠すので出さない。繰り返しの区切りだけ知らせる
  if (at && d > 0 && at.off === 0 && at.of > 1 && at.iter > 1) toast('繰り返し' + at.iter + '回目のはじまりです', { ms: 2500 });
}
function jump(r) { const p = S.p; S.hist.push({ row: p.row, stitch: p.stitch, finished: p.finished }); const f = isWS(p.row) !== isWS(r); p.row = r; p.stitch = 0; p.finished = false; save(); renderKnit({ flip: f }); centerRow(true); toast(r + '段目へ移動しました', { undo: true }); }
function undo() {
  const h = S.hist.pop(); if (!h) return; const f = isWS(S.p.row) !== isWS(h.row);
  const lg = h.lg; delete h.lg; if (lg && lg === dayKey()) logAdd(S.p, -1);
  Object.assign(S.p, h); save(); renderKnit({ flip: f }); centerRow(true); toast(S.p.row + '段目に戻しました');
}
const vib = () => { try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} };
/* 押したときの音（iPhone はブラウザから振動させられないため） */
let actx = null;
const soundOn = () => prefGet('amizu-sound') !== '0';
/* 段の読み上げ：画面に出している段の作り方を、そのまま声で読む */
const canSpeak = () => 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
const speakOn = () => canSpeak() && prefGet('amizu-speak') === '1';
const speakKey = p => p.id + ':' + p.row + ':' + (p.finished ? 1 : 0);
function rowSpeech(p) {
  if (p.finished) return '完成です。おつかれさまでした。';
  const side = $('#k-side').textContent, q = seqOf(p), at = q ? seqAt(p, p.row) : null;
  let t = p.row + '段目、' + side + '。' + (at && at.of > 1 ? '模様の' + at.iter + '回目。' : '');
  if (p.kind !== 'round') {
    const runs = ($('#k-runs').textContent || '').replace(/◆/g, '、マーカー、').replace(/・/g, '、').replace(/×/g, ' ').replace(/、\s*、/g, '、').trim();
    if (runs) t += runs.replace(/^、|、$/g, '') + '。';
    const stc = $('#k-stc'); if (!stc.classList.contains('hidden')) t += stc.textContent.replace('この段：', '').replace('→', 'から').replace('（', '、').replace('）', '') + '。';
  }
  return t;
}
function speakRow(force) {
  const p = S.p; if (!p || S.view !== 'knit' || !canSpeak() || (!force && !speakOn())) return;
  S.spoke = speakKey(p);
  try {
    const ss = window.speechSynthesis; ss.cancel();
    const u = new SpeechSynthesisUtterance(rowSpeech(p)); u.lang = 'ja-JP'; u.rate = 1;
    const v = (ss.getVoices() || []).find(x => /^ja/i.test(x.lang)); if (v) u.voice = v;
    ss.speak(u);
  } catch (e) {}
}
function beep(kind = 'step') {
  if (!soundOn()) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = actx || new AC(); if (actx.state === 'suspended') actx.resume();
    const t0 = actx.currentTime + 0.01;
    const tone = (f, at, dur, vol = 0.18) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur); o.connect(g).connect(actx.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02); };
    if (kind === 'step') tone(1050, 0, 0.07);
    else if (kind === 'st') tone(1500, 0, 0.035, 0.09);
    else if (kind === 'mk') { tone(880, 0, 0.07); tone(1320, 0.08, 0.09); }
    else if (kind === 'rep') { tone(784, 0, 0.09); tone(1175, 0.1, 0.12); }
    else if (kind === 'done') { tone(784, 0, 0.5, 0.12); tone(988, 0.04, 0.5, 0.1); tone(1175, 0.08, 0.55, 0.1); }
    else if (kind === 'back') tone(620, 0, 0.07, 0.14);
  } catch (e) {}
}
$('#b-next').onclick = () => go(1);
$('#k-say').onclick = () => speakRow(true);
$('#b-prev').onclick = () => go(-1);
$('#k-ctrs').onclick = e => {
  const p = S.p, a = e.target.closest('[data-cp]'), b = e.target.closest('[data-ce]');
  if (a) { const c = p.ctrs[+a.dataset.cp]; c.cur = c.total ? (c.cur % c.total) + 1 : c.cur + 1; beep(c.total && c.cur === c.total ? 'rep' : 'step'); if (c.total && c.cur === c.total) toast(c.name + 'の最後の' + c.total + '回目です'); save(); renderKnit(); }
  if (b) counterSheet(+b.dataset.ce);
};

/* 図の表示 */
function sizeChart() {
  const el = $('#chart'), d = dpr(); V.w = el.clientWidth; V.h = el.clientHeight;
  for (const id of ['#k-cv', '#k-ov']) { const c = $(id); c.width = V.w * d; c.height = V.h * d; }
}
const rowH = () => RND(S.p) ? S.p.round.r / S.p.round.rows : (S.p.grid.y1 - S.p.grid.y0) / S.p.grid.rows;
// マーカー・書き込みのバーが図の上に重なる高さ（その下に図を見せる）
function topInset() { const b = S.mk ? $('#mk-bar') : S.ink ? $('#ink-bar') : null; return b && !b.classList.contains('hidden') ? b.offsetTop + b.offsetHeight + 6 : 0; }
function fitView() {
  const R = region(S.p), ti = topInset(), sAll = Math.min(V.w / R.w, (V.h - ti) / R.h), sW = V.w / R.w;
  V.s = RND(S.p) ? sAll : S.focus ? Math.max(sAll, 34 / rowH()) : Math.max(sAll, Math.min(sW, 20 / rowH()));
  V.tx = (V.w - R.w * V.s) / 2 - R.x * V.s; V.ty = (V.h - R.h * V.s) / 2 - R.y * V.s;
  // 図を大きく：図が画面より広いときは、今の段を編みはじめる側の端を見せる
  if (S.focus && !RND(S.p) && R.w * V.s > V.w) { const fromLeft = isWS(S.p.row); V.tx = fromLeft ? -R.x * V.s : V.w - (R.x + R.w) * V.s; }
  centerRow(false);
}
function rowCenter(r) { const at = cOf(r), g = blkGrid(S.p, at.b), gi = gRowB(S.p, at.b, at.c); return rowTop(g, gi) + rowHt(g, gi) / 2; }
let animT = 0;
function centerRow(anim) {
  const p = S.p; if (RND(p)) { drawChart(); return; }
  const ti = topInset(), vh = V.h - ti, R = region(p), target = (R.h * V.s <= vh) ? ti + (vh - R.h * V.s) / 2 - R.y * V.s : ti + vh * 0.45 - rowCenter(p.row) * V.s;
  // 図を大きく表示中で図が画面より広いときは、編みはじめる側の端へ寄せる（表段は右、裏段は左）
  let tgx = V.tx; if (anim && S.focus && R.w * V.s > V.w) tgx = isWS(p.row) ? -R.x * V.s : V.w - (R.x + R.w) * V.s;
  cancelAnimationFrame(animT);
  if (!anim || matchMedia('(prefers-reduced-motion: reduce)').matches) { V.ty = target; V.tx = tgx; drawChart(); return; }
  const from = V.ty, fx = V.tx, t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / 260), e = 1 - Math.pow(1 - k, 3); V.ty = from + (target - from) * e; V.tx = fx + (tgx - fx) * e; drawChart(); if (k < 1) animT = requestAnimationFrame(step); };
  animT = requestAnimationFrame(step);
}
function drawChart() {
  const p = S.p; if (!p || S.view !== 'knit' || !S.img) return;
  const d = dpr(), cv = $('#k-cv'), ov = $('#k-ov'), x = cv.getContext('2d'), o = ov.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
  x.setTransform(d * V.s, 0, 0, d * V.s, d * V.tx, d * V.ty); x.imageSmoothingQuality = 'high'; x.drawImage(S.img, 0, 0); drawInk(x);
  o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, ov.width, ov.height); o.setTransform(d * V.s, 0, 0, d * V.s, d * V.tx, d * V.ty);
  const lw = 1 / V.s, dark = isDark(), shade = dark ? 'rgba(0,0,0,.55)' : 'rgba(60,66,92,.34)', tape = dark ? 'rgba(255,214,0,.36)' : 'rgba(255,222,40,.45)';
  if (RND(p)) {
    const r = p.round, rr = k => r.r * k / r.rows, cr = cOf(p.row).c;
    if (cr > 1 || p.finished) { o.beginPath(); o.arc(r.cx, r.cy, rr(p.finished ? r.rows : cr - 1), 0, Math.PI * 2); o.fillStyle = shade; o.fill(); }
    if (!p.finished) {
      o.beginPath(); o.arc(r.cx, r.cy, rr(cr), 0, Math.PI * 2); o.arc(r.cx, r.cy, rr(cr - 1), 0, Math.PI * 2, true); o.fillStyle = tape; o.fill();
      o.lineWidth = 2 * lw; o.strokeStyle = '#d4a900'; o.beginPath(); o.arc(r.cx, r.cy, rr(cr), 0, Math.PI * 2); o.stroke();
      const mid = (rr(cr) + rr(cr - 1)) / 2, a = -Math.PI / 2, sgn = r.dir === 'ccw' ? -1 : 1, ax = r.cx + mid * Math.cos(a), ay = r.cy + mid * Math.sin(a), s = Math.max(10 * lw, (rr(1)) * 0.5);
      o.fillStyle = '#ff6f5e'; o.beginPath(); o.moveTo(ax + sgn * s, ay); o.lineTo(ax - sgn * s * 0.4, ay - s * 0.7); o.lineTo(ax - sgn * s * 0.4, ay + s * 0.7); o.fill();
    }
    return;
  }
  for (let b = 0; b <= XB(p).length; b++) {
    const G = blkGrid(p, b), h = (G.y1 - G.y0) / G.rows;
    for (let r = 1; r <= G.rows; r++) { const o2 = overallOf(p, { b, c: r }, p.row); if (p.finished || (o2 && o2 < p.row)) { const gi = gRowB(p, b, r); o.fillStyle = shade; o.fillRect(G.x0, rowTop(G, gi), G.x1 - G.x0, rowHt(G, gi)); } }
  }
  drawMarks(o, lw);
  if (p.finished) return;
  const at = cOf(p.row), g = blkGrid(p, at.b), cw = (g.x1 - g.x0) / g.cols, ch = rowHt(g, gRowB(p, at.b, at.c));
  /* 裏段：今の段の記号を、裏から編む目の記号に描き直す（左右はそのまま） */
  const swapped = [];
  if (isWS(p.row) && p.chartSwap !== false && !isCastOn(p, p.row)) {
    const info = rowInfo(p.row), yy = rowTop(g, gRowB(p, at.b, at.c)), pad = Math.min(cw, ch) * 0.12;
    for (const u of info.cells) {
      if (!u.changed) continue;
      const ux = g.x0 + u.c * cw, uw = u.len * cw, bg = cellBg(u.c, info.gi, at.b), lum = bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11;
      x.fillStyle = 'rgb(' + bg.join(',') + ')'; x.fillRect(ux + pad / 2, yy + pad / 2, uw - pad, ch - pad);
      const dd = SYM.D[u.disp] || {}, ar = (dd.vb || 100) / 100, sz = Math.min((uw - pad) / ar, ch - pad) * 0.86, w = sz * ar;
      if (dd.body) x.drawImage(symImgBold(u.disp, lum < 110 ? '#fff' : '#111'), ux + (uw - w) / 2, yy + (ch - sz) / 2, w, sz);
      swapped.push([ux, yy]);
    }
  }
  const y = rowTop(g, gRowB(p, at.b, at.c)), ov2 = Math.max(cw * 0.35, 6 * lw), ex = Math.max(ch * 0.08, 1.5 * lw);
  o.fillStyle = tape; o.fillRect(g.x0 - ov2, y - ex, g.x1 - g.x0 + 2 * ov2, ch + 2 * ex);
  /* 今ここ：今の目を珊瑚色の枠で囲み、編み終えた目に薄い影を付ける */
  if (!isCastOn(p, p.row)) {
    const info = rowInfo(p.row), n = info.cells.length, cur = clamp(p.stitch, 0, n - 1), cu = info.cells[info.order[cur]];
    o.fillStyle = dark ? 'rgba(0,0,0,.28)' : 'rgba(60,66,92,.16)';
    info.cells.forEach((u, i) => { if (info.workOf[i] < cur) o.fillRect(g.x0 + u.c * cw, y, u.len * cw, ch); });
    const cx0 = g.x0 + cu.c * cw, cwid = cu.len * cw, bw = Math.max(2.5 * lw, Math.min(cw, ch) * 0.09);
    o.strokeStyle = '#ff6f5e'; o.lineWidth = bw; o.strokeRect(cx0 + bw / 2, y + bw / 2, cwid - bw, ch - bw);
    const t = Math.max(7 * lw, Math.min(cw, ch) * 0.32), mx = cx0 + cwid / 2, by = y + ch + ex;
    o.beginPath(); o.moveTo(mx, by); o.lineTo(mx - t * 0.7, by + t); o.lineTo(mx + t * 0.7, by + t); o.closePath(); o.fillStyle = '#ff6f5e'; o.fill();
  }
  if (swapped.length) { const t = Math.min(cw, ch) * 0.3; o.fillStyle = '#ff6f5e'; for (const [sx, sy] of swapped) { o.beginPath(); o.moveTo(sx, sy); o.lineTo(sx + t, sy); o.lineTo(sx, sy + t); o.fill(); } }
  o.strokeStyle = '#d4a900'; o.lineWidth = 2 * lw; o.beginPath(); o.moveTo(g.x0 - ov2, y - ex); o.lineTo(g.x1 + ov2, y - ex); o.moveTo(g.x0 - ov2, y + ch + ex); o.lineTo(g.x1 + ov2, y + ch + ex); o.stroke();
  const ws = isWS(p.row), fs = Math.max(13 * lw, Math.min(ch * 0.8, 18 * lw)), label = String(p.row);
  o.font = '800 ' + fs + 'px "M PLUS Rounded 1c", sans-serif'; const tw = o.measureText(label).width, ph = fs * 1.35, pw = tw + fs * 1.6, cy = y + ch / 2;
  const startRight = !ws, px = startRight ? g.x1 + ov2 + 4 * lw : g.x0 - ov2 - 4 * lw - pw;
  o.fillStyle = ws ? '#ff6f5e' : '#22357a'; o.beginPath();
  if (o.roundRect) o.roundRect(px, cy - ph / 2, pw, ph, ph / 2); else o.rect(px, cy - ph / 2, pw, ph); o.fill();
  o.fillStyle = ws ? '#2b0b06' : '#fff'; o.textBaseline = 'middle'; o.textAlign = 'center';
  const arrow = startRight ? '◀' : '▶';
  o.fillText(startRight ? arrow + label : label + arrow, px + pw / 2, cy + fs * 0.04);
}
/* 図の操作：ドラッグ・2本指・ダブルタップ・タップで段へ */
{
  const el = $('#chart'), P = new Map(); let G = null, lastTap = 0, tapT = 0;
  const pt = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('.zoom, .fchips, .mkbar, .tipcard')) return; el.setPointerCapture(e.pointerId); P.set(e.pointerId, pt(e));
    if (P.size === 1 && S.ink) { const [x, y] = pt(e); G = inkStart(x, y); }
    else if (P.size === 1) { const [x, y] = pt(e); G = { t: 'pan', x, y, tx: V.tx, ty: V.ty, moved: false, at: Date.now() }; }
    else if (P.size === 2) { if (G && G.t === 'ink') inkCancel(G); const [a, b] = [...P.values()]; G = { t: 'pinch', d0: Math.hypot(a[0] - b[0], a[1] - b[1]), s0: V.s, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, tx: V.tx, ty: V.ty, moved: true }; }
  });
  el.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId) || !G) return; P.set(e.pointerId, pt(e));
    if (G.t === 'ink' && P.size === 1) { const [x, y] = pt(e); inkMove(G, x, y); return; }
    if (G.t === 'pan' && P.size === 1) { const [x, y] = pt(e); if (Math.hypot(x - G.x, y - G.y) > 6) G.moved = true; if (G.moved) { V.tx = G.tx + x - G.x; V.ty = G.ty + y - G.y; drawChart(); } }
    else if (G.t === 'pinch' && P.size >= 2) {
      const [a, b] = [...P.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]), ns = clamp(G.s0 * dd / G.d0, 0.05, 20), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const ix = (G.mx - G.tx) / G.s0, iy = (G.my - G.ty) / G.s0; V.s = ns; V.tx = mx - ix * ns; V.ty = my - iy * ns; drawChart();
    }
  });
  const end = e => {
    if (!P.has(e.pointerId)) return; const pos = P.get(e.pointerId); P.delete(e.pointerId);
    if (G && G.t === 'ink') { inkEnd(G); G = null; return; }
    if (G && G.t === 'pan' && !G.moved && Date.now() - G.at < 400 && e.type === 'pointerup') {
      const now = Date.now();
      if (now - lastTap < 320) { clearTimeout(tapT); lastTap = 0; fitView(); }
      else if (S.mk) tapRow(pos[0], pos[1]);
      else { lastTap = now; tapT = setTimeout(() => tapRow(pos[0], pos[1]), 320); }
    }
    if (P.size === 0 || (G && G.t === 'pinch')) G = null;
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = pt(e), ns = clamp(V.s * Math.exp(-e.deltaY * 0.0018), 0.05, 20); V.tx = x - (x - V.tx) * ns / V.s; V.ty = y - (y - V.ty) * ns / V.s; V.s = ns; drawChart(); }, { passive: false });
  const zoomBy = f => { const ns = clamp(V.s * f, 0.05, 20); V.tx = V.w / 2 - (V.w / 2 - V.tx) * ns / V.s; V.ty = V.h / 2 - (V.h / 2 - V.ty) * ns / V.s; V.s = ns; drawChart(); };
  $('#z-in').onclick = () => zoomBy(1.35); $('#z-out').onclick = () => zoomBy(1 / 1.35); $('#z-fit').onclick = () => fitView();
  new ResizeObserver(() => { if (S.view !== 'knit') return; const cy = (V.h / 2 - V.ty) / V.s, cx = (V.w / 2 - V.tx) / V.s; sizeChart(); V.tx = V.w / 2 - cx * V.s; V.ty = V.h / 2 - cy * V.s; drawChart(); }).observe(el);
}
function tapRow(sx, sy) {
  if (S.mk) return markTap(sx, sy);
  const p = S.p, ix = (sx - V.tx) / V.s, iy = (sy - V.ty) / V.s; let r = 0;
  if (RND(p)) { const d = Math.hypot(ix - p.round.cx, iy - p.round.cy); if (d <= p.round.r) r = Math.max(1, Math.ceil(d / p.round.r * p.round.rows)); }
  let ref = null;
  if (!RND(p)) for (let b = 0; b <= XB(p).length && !ref; b++) { const g = blkGrid(p, b), cw = (g.x1 - g.x0) / g.cols; if (ix >= g.x0 - cw * 2 && ix <= g.x1 + cw * 2 && iy >= g.y0 && iy < g.y1) { const gi = Math.floor((iy - g.y0) / ((g.y1 - g.y0) / g.rows)); ref = { b, c: p.rowFrom === 'bottom' ? g.rows - gi : gi + 1 }; } }
  else if (r) ref = { b: 0, c: r };
  if (!ref) return;
  // 今の段のマスをタップ：その目を「今ここ」にする
  if (!RND(p) && !p.finished) { const at = cOf(p.row); if (at.b === ref.b && at.c === ref.c && !isCastOn(p, p.row)) {
    const g = blkGrid(p, ref.b), col = Math.floor((ix - g.x0) / ((g.x1 - g.x0) / g.cols)), info = rowInfo(p.row);
    const i = info.cells.findIndex(u => col >= u.c && col < u.c + u.len); if (i < 0) return;
    p.stitch = info.workOf[i]; prefSet('amizu-stip', '1'); save(); renderKnit(); return; } }
  r = overallOf(p, ref, p.row); if (!r) { toast('この段は、今の段の並びでは編みません'); return; } if (r === p.row && !p.finished) return;
  const lab = seqOf(p) ? blkName(p, ref.b) + 'の' + ref.c + '段目（全体の' + r + '段目）' : r + '段目';
  confirmSheet(lab + 'へ移動しますか？', '今は' + p.row + '段目です。移動したあとも「取り消す」で戻せます。', '移動する', () => jump(r));
}
/* 段の帯：上下スワイプで段を移動 */
{
  let sw = null; const box = $('#k-stripbox');
  box.addEventListener('pointerdown', e => { sw = [e.clientX, e.clientY]; });
  box.addEventListener('pointerup', e => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; sw = null; if (Math.abs(dy) > 45 && Math.abs(dy) > 1.5 * Math.abs(dx)) go(dy < 0 ? 1 : -1); });
}
/* ロック */
{
  const b = $('#b-lock'); let t = 0, justUnlocked = false;
  b.addEventListener('pointerdown', () => { if (!document.body.classList.contains('locked')) return; t = setTimeout(() => { document.body.classList.remove('locked'); justUnlocked = true; vib(); toast('ロックを解除しました'); }, 650); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => clearTimeout(t)));
  b.addEventListener('click', () => {
    if (justUnlocked) { justUnlocked = false; return; }
    if (document.body.classList.contains('locked')) toast('長押しでロックを解除します');
    else { document.body.classList.add('locked'); toast('ロックしました。＋1段だけ押せます（長押しで解除）'); }
  });
}
/* 画面のスリープ */
let wl = null;
async function wake(on) {
  try {
    if (on) { if (wl) return true; if (!navigator.wakeLock) return false; wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); return true; }
    if (wl) { await wl.release(); wl = null; } return true;
  } catch (e) { wl = null; return false; }
}
/* キーボード */
/* キーボード・ページめくりペダル
   ＋1段：Space・↓・PageDown・Enter（長押しで−1段）／−1段：↑・PageUp
   ←→：はじめは目を進める・戻す（メニューで「段を進める・戻す」に変えられる） */
const keysRow = () => prefGet('amizu-keys') === 'row';
const FWD = new Set([' ', 'ArrowDown', 'PageDown', 'Enter']);
let keyHold = null;
const knitKeyOK = e => S.view === 'knit' && $('#sheet').classList.contains('hidden') && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.metaKey && !e.ctrlKey && !e.altKey;
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#sheet').classList.contains('hidden')) { closeSheet(); return; }
  if (e.key === 'Escape' && S.ink && S.view === 'knit') { inkMode(false); return; }
  if (!knitKeyOK(e)) return;
  const locked = document.body.classList.contains('locked'), p = S.p, lr = (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !RND(p);
  if ((e.key === ' ' || e.key === 'Enter') && e.target.tagName === 'BUTTON' && e.target !== document.body) return;
  if ((e.key === 'r' || e.key === 'R') && speakOn()) { e.preventDefault(); speakRow(true); return; }
  const fwd = FWD.has(e.key) || (lr && e.key === 'ArrowRight');
  if (fwd) {
    e.preventDefault(); if (e.repeat || keyHold) return;
    // 押した時刻を覚え、0.7秒押し続けたら「戻す」、すぐ離したら「進める」
    const kind = lr ? (keysRow() ? 'row' : 'st') : 'row';
    keyHold = { key: e.key, kind, fired: false, t: setTimeout(() => { if (!keyHold) return; keyHold.fired = true; if (kind === 'st') stepStitch(-1); else go(-1); }, 700) };
    return;
  }
  if (e.repeat) { if (lr || e.key === 'ArrowUp' || e.key === 'PageUp') e.preventDefault(); return; }
  if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(-1); return; }
  if (lr && e.key === 'ArrowLeft') { e.preventDefault(); if (keysRow()) go(-1); else stepStitch(-1); return; }
  if (locked) return;
  if (e.key === 'z' || e.key === 'Z') undo();
});
document.addEventListener('keyup', e => {
  if (!keyHold || e.key !== keyHold.key) return;
  const h = keyHold; keyHold = null; clearTimeout(h.t);
  if (h.fired || !knitKeyOK(e)) return;
  e.preventDefault(); if (h.kind === 'st') stepStitch(1); else go(1);
});
addEventListener('blur', () => { if (keyHold) { clearTimeout(keyHold.t); keyHold = null; } });

/* メニュー */
/* アプリ全体の「かんたん／くわしく」。はじめは「かんたん」：よく使うものだけを見せ、使っている機能はそのまま出す */
const uiFull = () => prefGet('amizu-ui') === 'full';
function setUi(full) { prefSet('amizu-ui', full ? 'full' : 'simple'); document.body.classList.toggle('uifull', full); renderUiSeg(); }
function renderUiSeg() { const el = $('#ui-seg'); if (!el) return; el.querySelectorAll('[data-ui]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.ui === 'full') === uiFull()))); $('#ui-note').textContent = uiFull() ? 'マーカー・書き込み・カウンター・段の繰り返し・裏段の表示などを、すべてメニューに出します。' : 'よく使うものだけを出します。マーカーや書き込みなどは「くわしく」にすると出ます。'; }
document.body.classList.toggle('uifull', uiFull());
function sw(on) { return '<span class="sw" aria-hidden="true"></span>'; }
$('#b-menu').onclick = () => {
  const p = S.p, flat = p.kind !== 'round' && p.flat;
  const items = [
    ...(canSpeak() ? [['speak', '段を読み上げる', '段が変わるたびに、その段の編み方を声で読みます', speakOn()]] : []),
    ['ink', '図に書き込む', (p.ink || []).length ? (p.ink || []).length + '本の書き込みがあります' : '蛍光ペンや赤ペンで、図に印を付けます'],
    ...((p.ink || []).length ? [['inkshow', '書き込みを表示', '', !p.inkHide]] : []),
    ['memo', 'この段のメモ', memoOf(p, p.row) ? '「' + memoOf(p, p.row).slice(0, 24) + '」' : '例：ここで目数を確認する'],
    ['ctr', '繰り返しカウンターを追加', '例：模様A 3/8回目'],
    ['focus', '図を大きく表示', '下の文字を隠して、段数と±1段だけにします', !!S.focus],
    ['goto', '段を指定して移動', ''],
    ...(p.kind !== 'round' ? [['mark', 'マーカーを置く', marksCount(p) ? marksCount(p) + '個置いています。目と目の間の印です' : '目と目の間に印を付けます（模様の区切りなど）']] : []),
    ['log', '編んだ記録', (p.log || {})[dayKey()] ? '今日 ' + p.log[dayKey()] + '段' : '日ごとに進めた段数'],
    ['backup', 'この作品をバックアップ', '編み図と進み具合を1つのファイルに書き出します'],
    ['seq', '段の繰り返しを設定', seqOf(p) ? '全部で' + total(p) + '段' : '図の一部を何回も編むとき'],
    ['wake', '編んでいる間は画面を消さない', '', p.wake],
    ['sound', '押したときの音', '＋1段や繰り返しの区切りで音を出します（iPhoneのマナーモード中は鳴らないことがあります）', soundOn()],
    ...(p.kind !== 'round' ? [['keys', 'ペダル・キーボードの左右キー', keysRow() ? '今は「段を進める・戻す」' : '今は「目を進める・戻す」']] : []),
    ...(flat ? [['swapc', '裏段は図の記号も置き換える', '黄色い帯の段の記号を、編む目に描き直します', p.chartSwap !== false], ['mirror', '裏段を左右反転して表示', '編む順に、右から読めるようにします', p.mirror], ['swap', '表段と裏段を入れ替える', '今の' + p.row + '段目は' + (isWS(p.row) ? '裏段' : '表段') + 'です']] : []),
    ...(p.kind !== 'round' ? [['from', '段を' + (p.rowFrom === 'bottom' ? '上' : '下') + 'から数える', '今は' + (p.rowFrom === 'bottom' ? '下' : '上') + 'から数えています'], ['sym', '記号を直す', 'まとまりの名前や置き換え先を変えます']] : []),
    ['setup', '設定をやり直す', '範囲・マス目・編み方'],
    ['name', '作品名を変える', p.name],
    ['wiz', '編む前に記号を確かめる', '編みはじめる前に、記号の種類ごとに1つずつ確かめます', prefGet('amizu-wiz') !== 'off'],
    ['bug', '不具合の情報をコピー', '版・端末・直近のエラーだけです（編み図の中身は含みません）']
  ];
  // よく使うものから、3つのまとまりに分けて並べる
  // よく使うものは上に大きなボタンで。めったに変えない設定は「その他の設定」にたたむ
  const QK = [['speak', '読み上げ', 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7'], ['memo', 'メモ', 'M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 17h5'], ['ink', '書き込み', 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3'],
    ['focus', '大きく表示', 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'], ['goto', '段へ移動', 'M4 12h14M13 7l5 5-5 5'], ['mark', 'マーカー', 'M12 3v18M8 7l4-4 4 4']];
  const GR = [['編みながら', ['ctr', 'log']], ['この作品', ['backup', 'seq', 'sym', 'setup', 'name']], ['その他の設定', ['inkshow', 'wake', 'sound', 'wiz', 'keys', 'swapc', 'mirror', 'swap', 'from', 'bug']]];
  // かんたん：使っていない詳しい機能は出さない（使っている機能は出す）
  if (!uiFull()) { const inUse = { ink: (p.ink || []).length, inkshow: (p.ink || []).length, mark: marksCount(p), ctr: (p.ctrs || []).length, seq: seqOf(p) };
    const hide = ['wiz', 'ink', 'inkshow', 'mark', 'ctr', 'seq', 'from', 'swap', 'mirror', 'swapc', 'keys'].filter(k => !inUse[k]);
    for (let i = items.length - 1; i >= 0; i--) if (hide.includes(items[i][0])) items.splice(i, 1);
    for (let i = QK.length - 1; i >= 0; i--) if (hide.includes(QK[i][0])) QK.splice(i, 1); }
  items.push(['uimode', 'くわしいモード', uiFull() ? 'すべての機能をメニューに出しています' : 'マーカー・書き込み・カウンター・段の繰り返しなども出します', uiFull()]);
  const used = new Set(GR.flatMap(g => g[1]).concat(QK.map(q => q[0]))); GR[2][1].push(...items.map(i => i[0]).filter(k => !used.has(k)));
  const byK = new Map(items.map(i => [i[0], i])), mrow = ([k, t, s, on]) => '<button class="mi" data-m="' + k + '"' + (on !== undefined ? ' role="switch" aria-checked="' + !!on + '"' : '') + '><span class="t">' + esc(t) + (s ? '<small>' + esc(s) + '</small>' : '') + '</span>' + (on !== undefined ? sw() : '') + '</button>';
  const qt = ([k, lab, d]) => { const it = byK.get(k); if (!it) return ''; const on = it[3];
    return '<button class="qt" data-m="' + k + '"' + (on !== undefined ? ' role="switch" aria-checked="' + !!on + '"' : '') + '><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg><span>' + esc(lab) + '</span></button>'; };
  const grp = ([h, ks]) => { const r = ks.filter(k => byK.has(k)).map(k => mrow(byK.get(k))).join(''); return r ? '<div class="mh">' + h + '</div>' + r : ''; };
  const uiRow = mrow(byK.get('uimode'));
  const sh = openSheet('<h2>メニュー</h2><div class="qgrid' + (QK.length === 4 ? ' q4' : '') + '">' + QK.map(qt).join('') + '</div>' + grp(GR[0]) + grp(GR[1]) +
    '<details class="more"' + (prefGet('amizu-moreopen') === '1' ? ' open' : '') + '><summary>その他の設定</summary>' + grp(['', GR[2][1].filter(k => k !== 'uimode')]).replace('<div class="mh"></div>', '') + '</details>' + '<div class="uirow">' + uiRow + '</div>');
  sh.querySelector('details.more').addEventListener('toggle', e => prefSet('amizu-moreopen', e.target.open ? '1' : '0'));
  sh.onclick = async e => {
    const m = e.target.closest('[data-m]'); if (!m) return; const k = m.dataset.m;
    if (k === 'inkshow') { p.inkHide = !p.inkHide; save(); m.setAttribute('aria-checked', !p.inkHide); drawChart(); return; }
    if (k === 'speak') { prefSet('amizu-speak', speakOn() ? '0' : '1'); m.setAttribute('aria-checked', speakOn()); $('#k-say').classList.toggle('hidden', !speakOn()); if (speakOn()) speakRow(true); else try { speechSynthesis.cancel(); } catch (x) {} return; }
    if (k === 'wiz') { prefSet('amizu-wiz', prefGet('amizu-wiz') === 'off' ? 'on' : 'off'); m.setAttribute('aria-checked', prefGet('amizu-wiz') !== 'off'); return; }
    if (k === 'sound') { prefSet('amizu-sound', soundOn() ? '0' : '1'); m.setAttribute('aria-checked', soundOn()); if (soundOn()) beep('step'); return; }
    if (k === 'keys') { prefSet('amizu-keys', keysRow() ? 'st' : 'row'); m.querySelector('small').textContent = keysRow() ? '今は「段を進める・戻す」' : '今は「目を進める・戻す」'; toast(keysRow() ? '左右キー（→←）で段を進める・戻すにしました' : '左右キー（→←）で目を進める・戻すにしました'); return; }
    if (k === 'wake') {
      const on = !p.wake, ok = await wake(on);
      if (on && !ok) { toast('この表示環境では画面のスリープを止められません。端末の設定で自動ロックまでの時間を長くしてください。', { ms: 6000 }); p.wake = false; }
      else p.wake = on;
      save(); m.setAttribute('aria-checked', p.wake); return;
    }
    if (k === 'mirror') { p.mirror = !p.mirror; save(); m.setAttribute('aria-checked', p.mirror); renderKnit(); return; }
    if (k === 'swapc') { p.chartSwap = p.chartSwap === false; save(); m.setAttribute('aria-checked', p.chartSwap); drawChart(); return; }
    if (k === 'focus') { closeSheet(); setFocus(!S.focus); return; }
    if (k === 'uimode') { setUi(!uiFull()); closeSheet(); $('#b-menu').click(); toast(uiFull() ? 'くわしいモードにしました。メニューにすべての機能が出ます。' : 'かんたんモードにしました。よく使うものだけを出します。', { ms: 3500 }); return; }
    closeSheet();
    if (k === 'memo') memoSheet();
    if (k === 'ctr') counterSheet(-1);
    if (k === 'goto') gotoSheet();
    if (k === 'log') logSheet();
    if (k === 'mark') markMode(true);
    if (k === 'ink') inkMode(true);
    if (k === 'backup') exportBackup([p.id]);
    if (k === 'bug') { const t = bugInfo(); try { await navigator.clipboard.writeText(t); toast('不具合の情報をコピーしました。メッセージに貼り付けて送ってください。'); } catch (x) { openSheet('<h2>不具合の情報</h2><p class="note">下の文字を長押ししてコピーしてください。編み図の中身は含まれません。</p><textarea class="field" rows="8" readonly id="bug-ta"></textarea>'); $('#bug-ta').value = t; } }
    if (k === 'swap') { p.firstRS = !p.firstRS; save(); renderKnit({ flip: true }); toast(p.row + '段目を' + (isWS(p.row) ? '裏段' : '表段') + 'にしました'); }
    if (k === 'from') { p.rowFrom = p.rowFrom === 'bottom' ? 'top' : 'bottom'; save(); renderKnit(); centerRow(true); }
    if (k === 'sym') openSetup({ focus: 's3' });
    if (k === 'seq') openSetup({ focus: 's5' });
    if (k === 'setup') openSetup({ focus: 's1' });
    if (k === 'name') renameSheet(p, () => { $('#k-title').textContent = p.name; });
  };
};
/* メモ：全体の段に付けるメモ（p.notes）と、繰り返しの毎回に出す図の段のメモ（p.cnotes） */
const cKey = (p, r) => { const a = seqAt(p, r); return (a.b || 0) + ':' + a.c; };
const inRepeat = (p, r) => { const q = seqOf(p); return !!q && seqAt(p, r).of > 1; };
function memoOf(p, r) { const a = (p.notes || {})[r], b = (p.cnotes || {})[cKey(p, r)]; return [a, b].filter(Boolean).join(' ／ '); }
function memoSheet() {
  const p = S.p, rep = inRepeat(p, p.row), key = cKey(p, p.row), at = seqAt(p, p.row); p.cnotes = p.cnotes || {};
  const sh = openSheet('<h2>' + p.row + '段目のメモ</h2><textarea class="field" id="mm" maxlength="300" autofocus placeholder="例：ここで目数を確認する"></textarea>' +
    (rep ? '<button class="mi" id="mm-rep" role="switch" aria-checked="false" style="margin-top:8px"><span class="t">繰り返しの毎回、この段に出す<small>' + esc(blkName(p, at.b)) + 'の' + at.c + '段目に付けます（' + at.of + '回とも出ます）</small></span>' + sw() + '</button>' : '') +
    '<div class="rowbtns"><button class="btn" data-x>やめる</button><button class="btn pri" data-ok>保存</button></div>');
  const ta = sh.querySelector('#mm'), swb = sh.querySelector('#mm-rep');
  let every = rep && !!p.cnotes[key] && !p.notes[p.row];
  const load = () => { ta.value = (every ? p.cnotes[key] : p.notes[p.row]) || ''; if (swb) swb.setAttribute('aria-checked', every); };
  load();
  if (swb) swb.onclick = () => { const v = ta.value; every = !every; ta.value = (every ? p.cnotes[key] : p.notes[p.row]) || v; swb.setAttribute('aria-checked', every); };
  sh.querySelector('[data-x]').onclick = closeSheet;
  sh.querySelector('[data-ok]').onclick = () => {
    const v = ta.value.trim();
    if (every) { if (v) p.cnotes[key] = v; else delete p.cnotes[key]; if (p.notes[p.row] === v) delete p.notes[p.row]; }
    else { if (v) p.notes[p.row] = v; else delete p.notes[p.row]; }
    save(); closeSheet(); renderKnit();
  };
}
function counterSheet(i) {
  const p = S.p, c = i >= 0 ? p.ctrs[i] : { name: '模様' + 'ABCDEFGH'[(p.ctrs || []).length % 8], cur: 0, total: 0 };
  const sh = openSheet('<h2>' + (i >= 0 ? '繰り返しカウンター' : 'カウンターを追加') + '</h2><label class="q" for="cn">名前</label><input class="field" id="cn" maxlength="20"><div class="steppers">' +
    stepper('cc', '今', c.cur) + stepper('ct', '全部で', c.total) + '</div><p class="note" style="margin:0">「全部で」を0にすると、回数だけを数えます。</p><div class="rowbtns">' +
    (i >= 0 ? '<button class="btn" data-del style="color:#c4372a;margin-right:auto">削除</button>' : '') + '<button class="btn" data-x>やめる</button><button class="btn pri" data-ok>保存</button></div>');
  sh.querySelector('#cn').value = c.name;
  sh.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { const inp = sh.querySelector('#' + b.dataset.step); inp.value = Math.max(0, (+inp.value || 0) + +b.dataset.d); });
  sh.querySelectorAll('input[type=number]').forEach(n => n.min = 0);
  sh.querySelector('[data-x]').onclick = closeSheet;
  const del = sh.querySelector('[data-del]'); if (del) del.onclick = () => { p.ctrs.splice(i, 1); save(); closeSheet(); renderKnit(); };
  sh.querySelector('[data-ok]').onclick = () => {
    c.name = sh.querySelector('#cn').value.trim() || c.name; c.total = Math.max(0, Math.round(+sh.querySelector('#ct').value) || 0);
    c.cur = Math.max(0, Math.round(+sh.querySelector('#cc').value) || 0); if (c.total) c.cur = Math.min(c.cur, c.total);
    if (i < 0) { p.ctrs = p.ctrs || []; p.ctrs.push(c); } save(); closeSheet(); renderKnit();
  };
}
function gotoSheet() {
  const p = S.p, R = total(p), sh = openSheet('<h2>段を指定して移動</h2><div class="steppers">' + stepper('gt', '段', p.row) + '</div><p class="note" style="margin:0">1〜' + R + '段</p><div class="rowbtns"><button class="btn" data-x>やめる</button><button class="btn pri" data-ok>移動する</button></div>');
  sh.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { const inp = sh.querySelector('#gt'); inp.value = clamp((+inp.value || 1) + +b.dataset.d, 1, R); });
  sh.querySelector('[data-x]').onclick = closeSheet;
  sh.querySelector('[data-ok]').onclick = () => { const r = clamp(Math.round(+sh.querySelector('#gt').value) || 1, 1, R); closeSheet(); jump(r); };
}

/* 戻るボタン */
document.addEventListener('click', e => {
  if (!e.target.closest('[data-back]')) return;
  if (S.view === 'knit') { save(true); markMode(false, true); inkMode(false, true); $('#toast').classList.add('hidden'); renderHome(); }
  else if (S.view === 'setup') { leaveCorner(); save(true); if (S.p && S.p.ready) { cleanSeq(S.p); S.p.row = clamp(S.p.row, 1, total(S.p)); makeThumb(S.p); save(true); openKnit(); } else renderHome(); }
  else if (S.view === 'correct') { if (C.isNew) renderHome(); else show('setup'); }
  else renderHome();
});

pendApply().then(renderHome);
// 版の表示（アプリ版は、オフライン用に保存した版の名前）
(async () => { let v = '';
  // 今動いている版を、サービスワーカーに聞く（更新の途中でも、動いている版を出す）
  try { const sw = window.AMIZU_PWA && navigator.serviceWorker && (navigator.serviceWorker.controller || (await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 3000))]) || {}).active);
    if (sw) { const ch = new MessageChannel(); v = await Promise.race([new Promise(r => { ch.port1.onmessage = e => r(String(e.data || '')); sw.postMessage('ver', [ch.port2]); }), new Promise(r => setTimeout(() => r(''), 2000))]); v = v.replace(/^amizu-/, '').slice(0, 7); } } catch (e) {}
  S.ver = v ? 'アプリ版 ' + v : (window.AMIZU_PWA ? 'アプリ版' : 'claude.ai 版'); const el = $('#ver'); if (el) el.textContent = '編み図ナビ ' + S.ver; })();
/* ホーム画面アプリ（PWA）として公開したときだけ動く部分 */
if (window.AMIZU_PWA) {
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  let updAsked = false;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(reg => {
      // 更新の知らせ：トーストはほかの知らせで消えることがあるので、作品一覧にも残す
      const ask = w => { if (!w) return; const go = () => { updAsked = true; w.postMessage('skip'); const bar = $('#upd-bar'); bar.querySelector('b').textContent = '更新しています…'; $('#upd-now').disabled = true; setTimeout(() => { try { save(true); } catch (e) {} setTimeout(() => location.reload(), 150); }, 4000); }; $('#upd-now').onclick = go; $('#upd-bar').classList.remove('hidden'); toast('新しい版があります', { ms: 20000, undoFn: go, label: '更新する' }); };
      if (reg.waiting && navigator.serviceWorker.controller) ask(reg.waiting);
      reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ask(w); }); });
      setInterval(() => reg.update().catch(() => {}), 3600000);
    }).catch(() => {});
    // 初めて開いたとき（まだ前の版がないとき）は読み込み直さない。選んだファイルが消えてしまうため
    let reloaded = false; const hadCtl = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded || !(hadCtl || updAsked)) return; reloaded = true; save(true); setTimeout(() => location.reload(), 150); });
  }
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ih = $('#install');
  if (ih && !standalone) {
    let evt = null; const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    ih.classList.remove('hidden');
    ih.querySelector('p').textContent = ios ? 'Safariの共有ボタン（□↑）から「ホーム画面に追加」を選ぶと、アプリのように使えます。電波がなくても動きます。' : 'ブラウザのメニューから「ホーム画面に追加」または「アプリをインストール」を選ぶと、アプリのように使えます。電波がなくても動きます。';
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; const b = ih.querySelector('button'); b.classList.remove('hidden'); b.onclick = async () => { evt.prompt(); await evt.userChoice.catch(() => {}); evt = null; b.classList.add('hidden'); }; });
    addEventListener('appinstalled', () => ih.classList.add('hidden'));
  }
}
window.__app = { S, C, stcIssues, chartRowStc, timeTick, rowInfo, cellXY: col => { const p = S.p, at = cOf(p.row), g = blkGrid(p, at.b), cw = (g.x1 - g.x0) / g.cols, ch = (g.y1 - g.y0) / g.rows, y = g.y0 + (gRowB(p, at.b, at.c) + 0.5) * ch, x = g.x0 + (col + 0.5) * cw; return [V.tx + x * V.s, V.ty + y * V.s]; }, rowInfo, runs, isWS, seqAt: r => seqAt(S.p, r), total: () => total(S.p), detect: () => detectSeq(S.p).then(r => JSON.stringify(r)).catch(e => 'ERR ' + e.message + e.stack) };

/* ================= 編んだ記録 ================= */
function logSheet() {
  const p = S.p, log = p.log || {}, days = [], now = new Date();
  for (let i = 13; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i); days.push({ k: dayKey(d.getTime()), d, v: log[dayKey(d.getTime())] || 0 }); }
  const keys = Object.keys(log), sum = keys.reduce((a, k) => a + log[k], 0), nd = keys.length, avg = nd ? sum / nd : 0, left = Math.max(0, total(p) - p.row + (p.finished ? 0 : 1));
  const max = Math.max(1, ...days.map(x => x.v)), W = 320, H = 150, top = 22, bot = 22, bw = (W - 2 * 13) / 14, ph = H - top - bot;
  const mxI = days.reduce((m, x, i) => x.v > days[m].v ? i : m, 0);
  let bars = '';
  days.forEach((x, i) => {
    const h = x.v ? Math.max(4, ph * x.v / max) : 0, bx = i * (bw + 2), by = top + ph - h, lab = (x.d.getMonth() + 1) + '/' + x.d.getDate() + '：' + x.v + '段';
    bars += '<g class="lg-b" tabindex="0" data-t="' + lab + '" aria-label="' + lab + '"><rect x="' + bx + '" y="' + top + '" width="' + bw + '" height="' + ph + '" fill="transparent"/>' +
      (h ? '<path d="M' + bx + ' ' + (top + ph) + 'V' + (by + 4) + 'q0 -4 4 -4H' + (bx + bw - 4) + 'q4 0 4 4V' + (top + ph) + 'Z" fill="var(--link)"/>' : '') +
      ((i === 13 || i === mxI) && x.v ? '<text x="' + (bx + bw / 2) + '" y="' + (by - 6) + '" text-anchor="middle" class="lg-v">' + x.v + '</text>' : '') +
      (i % 2 === 1 || i === 13 ? '<text x="' + (bx + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" class="lg-x">' + (i === 13 ? '今日' : (x.d.getMonth() + 1) + '/' + x.d.getDate()) + '</text>' : '') + '</g>';
  });
  const svg = '<svg class="lg" viewBox="-2 0 ' + (W + 4) + ' ' + H + '" role="img" aria-label="直近14日に編んだ段数"><line x1="0" x2="' + W + '" y1="' + (top + ph + 0.5) + '" y2="' + (top + ph + 0.5) + '" stroke="var(--line)"/>' + bars + '</svg>';
  const tm = p.time || {}, tSum = Object.values(tm).reduce((a, v) => a + (+v || 0), 0), perRow = sum && tSum >= 60 ? tSum / sum : 0;
  const eta = !p.finished && avg && left ? 'このペースなら、あと<b>' + Math.ceil(left / avg) + '</b>日（編む日で数えて）' + (perRow ? '、時間にして<b>約' + fmtDur(perRow * left) + '</b>' : '') : p.finished ? '完成しました' : '';
  const tStats = tSum >= 60 ? '<div class="lg-stats"><div><b>' + fmtDur(tm[dayKey()] || 0) + '</b><span>今日の時間</span></div><div><b>' + fmtDur(tSum) + '</b><span>合計の時間</span></div><div><b>' + (perRow ? fmtDur(perRow) : '—') + '</b><span>1段あたり</span></div></div>' : '';
  const sh = openSheet('<h2>編んだ記録</h2>' +
    '<div class="lg-stats"><div><b>' + (log[dayKey()] || 0) + '</b><span>今日の段数</span></div><div><b>' + nd + '</b><span>編んだ日数</span></div><div><b>' + (Math.round(avg * 10) / 10) + '</b><span>1日の平均（段）</span></div></div>' + tStats +
    (sum ? svg + '<p class="lg-tip" aria-live="polite">棒をタップすると、その日の段数が出ます</p>' : '<p class="note">まだ記録がありません。「＋1段」で進めると、日ごとに記録されます。</p>') +
    (eta ? '<p class="lg-eta">' + eta + '</p>' : '') +
    '<p class="note">記録は「＋1段」で進めた段だけを数えます。段を指定して移動したぶんは数えません。時間は、編む画面を開いていて、最後の操作から10分以内のあいだだけ数えます。</p><div class="rowbtns"><button class="btn pri" data-x>閉じる</button></div>');
  sh.querySelector('[data-x]').onclick = closeSheet;
  const tip = sh.querySelector('.lg-tip');
  sh.querySelectorAll('.lg-b').forEach(g => { const f = () => { sh.querySelectorAll('.lg-b.on').forEach(e => e.classList.remove('on')); g.classList.add('on'); tip.textContent = g.dataset.t; }; g.addEventListener('pointerenter', f); g.addEventListener('click', f); g.addEventListener('focus', f); });
}

/* ================= バックアップ ================= */
const blobToURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
const renderHomeIf = () => { if (S.view === 'home') renderHome(); };
async function exportBackup(ids, all) {
  busy('バックアップを作っています…');
  try {
    const out = { app: 'amizu-navi', v: 1, at: new Date().toISOString(), projects: [] };
    for (const id of ids) {
      const p = await Store.get(id); if (!p) continue; const blobs = {};
      for (const k of ['base', 'orig']) { const b = await Store.getBlob(id + ':' + k); if (b) blobs[k] = await blobToURL(b); }
      out.projects.push({ project: p, blobs });
    }
    if (all) { out.learned = learnedList(); prefSet('amizu-lastbk', String(Date.now())); prefSet('amizu-bksnooze', ''); }
    const one = out.projects.length === 1, nm = (one ? out.projects[0].project.name : '編み図ナビ_すべて').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40);
    const fname = nm + '_' + dayKey() + '.json', file = new File([JSON.stringify(out)], fname, { type: 'application/json' });
    done();
    if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer:coarse)').matches) {
      try { await navigator.share({ files: [file], title: fname }); toast('バックアップを書き出しました'); renderHomeIf(); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    renderHomeIf();
    const json = await file.text(), mb = (json.length / 1048576).toFixed(1);
    const sh = openSheet('<h2>バックアップを書き出しました</h2><p class="note">「' + esc(fname) + '」（約' + mb + 'MB）をダウンロードしました。iPhoneでは、共有の画面で「"ファイル"に保存」を選ぶと、iCloud Drive などに残せます。ファイルが見つからないときは、データをコピーして、読み込む側の「貼り付けて読み込む」に貼り付けてください。</p><div class="rowbtns"><button class="btn" data-c>データをコピー</button><button class="btn pri" data-x>閉じる</button></div>');
    sh.querySelector('[data-x]').onclick = closeSheet;
    sh.querySelector('[data-c]').onclick = async () => {
      try { await navigator.clipboard.writeText(json); toast('コピーしました。読み込む側で貼り付けてください', { ms: 4500 }); }
      catch (e) { const ta = document.createElement('textarea'); ta.value = json; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) {} ta.remove(); toast(ok ? 'コピーしました。読み込む側で貼り付けてください' : 'この表示環境ではコピーできませんでした', { ms: 4500 }); }
    };
  } catch (e) { done(); toast('バックアップを作れませんでした'); }
}
async function importBackup(file, text) {
  busy('バックアップを読み込んでいます…');
  try {
    const d = JSON.parse(text !== undefined ? text : await file.text());
    if (!d || d.app !== 'amizu-navi' || !Array.isArray(d.projects)) throw new Error('fmt');
    const have = new Set(((await Store.list()) || []).map(p => p.id)); let n = 0, bad = 0;
    for (const it of d.projects) {
      const p = it && it.project; if (!p || typeof p !== 'object' || Array.isArray(p)) { bad++; continue; }
      // 画像のない作品は開けないので読み込まない。値は安全な範囲にそろえる
      const hasBase = it.blobs && typeof it.blobs.base === 'string' && it.blobs.base.startsWith('data:image/');
      if (!hasBase) { bad++; continue; }
      p.name = String(p.name == null ? '' : p.name).slice(0, 80).trim() || '編み図';
      const int = (v, lo, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) && v >= lo ? v : d; };
      p.row = int(p.row, 1, 1); p.stitch = int(p.stitch, 0, 0);
      const g = p.grid; if (g != null && !(g && int(g.rows, 1, 0) && int(g.cols, 1, 0))) { delete p.grid; p.ready = false; }
      const old = p.id; if (!old || have.has(old)) { p.id = uid(); if (have.has(old)) p.name = p.name + '（読み込み）'; }
      for (const k of ['base', 'orig']) { const u = it.blobs && it.blobs[k]; if (typeof u === 'string' && u.startsWith('data:')) await Store.putBlob(p.id + ':' + k, await (await fetch(u)).blob()); }
      await Store.put(p); have.add(p.id); n++;
    }
    // 覚えた記号もまとめる（同じものは重ねない）
    if (Array.isArray(d.learned) && d.learned.length) { const cur = learnedList(), seen = new Set(cur.map(e => e.c + e.k + e.b)); for (const e of d.learned) if (e && typeof e.b === 'string' && SYM.D[e.k] && !seen.has(e.c + e.k + e.b)) { cur.push(e); seen.add(e.c + e.k + e.b); } prefSet(LEARN_KEY, JSON.stringify(cur.slice(-300))); }
    done(); await renderHome(); toast((n ? n + '作品を読み込みました' : '読み込める作品がありませんでした') + (bad ? '（' + bad + '作品は、画像が欠けているか中身が壊れていたため読み込みませんでした）' : ''), { ms: 5000 });
  } catch (e) { done(); toast('このファイルは編み図ナビのバックアップではないようです', { ms: 4500 }); }
}
$('#bk-now').onclick = () => $('#b-bkall').click();
$('#k-warn').addEventListener('click', e => { if (e.target.closest('[data-verify]')) { e.stopPropagation(); openSetup({ focus: 's1' }); return; } const w = $('#k-warn'); if (!w.classList.contains('brief')) return; const o = !w.classList.contains('open'); w.classList.toggle('open', o); w.setAttribute('aria-expanded', String(o)); });
$('#k-warn').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && $('#k-warn').classList.contains('brief')) { e.preventDefault(); $('#k-warn').click(); } });
// はじめて編む画面を開いた人への、1回だけの案内（画面をふさがない）
$('#k-tip-ok').onclick = () => { prefSet('amizu-tip-knit', '1'); $('#k-tip').classList.add('hidden'); };
$('#cont').onclick = () => { const id = $('#cont').dataset.open; if (id) openProject(id); };
$('#bk-later').onclick = () => { prefSet('amizu-bksnooze', String(Date.now() + 3 * 864e5)); $('#bk-nudge').classList.add('hidden'); };
$('#ui-seg').onclick = e => { const b = e.target.closest('[data-ui]'); if (!b) return; setUi(b.dataset.ui === 'full'); toast(uiFull() ? 'くわしいモードにしました。編む画面のメニューにすべての機能が出ます。' : 'かんたんモードにしました。', { ms: 3000 }); };
renderUiSeg();
$('#b-bkall').onclick = async () => { const l = (await Store.list()) || []; if (!l.length) { toast('まだ作品がありません'); return; } exportBackup(l.map(p => p.id), true); };
$('#b-bkin').onclick = () => {
  const sh = openSheet('<h2>バックアップを読み込む</h2><p class="note">編み図ナビで書き出したバックアップから、作品を追加します。今ある作品は消えません。</p><button class="mi" data-f><span class="t">ファイルを選ぶ<small>「…_日付.json」のファイル</small></span></button><button class="mi" data-p><span class="t">貼り付けて読み込む<small>「データをコピー」でコピーしたものを貼り付けます</small></span></button>');
  sh.querySelector('[data-f]').onclick = () => { closeSheet(); $('#f-bk').click(); };
  sh.querySelector('[data-p]').onclick = () => {
    closeSheet();
    const s2 = openSheet('<h2>貼り付けて読み込む</h2><textarea class="field" id="bk-ta" rows="5" placeholder="ここに貼り付け"></textarea><div class="rowbtns"><button class="btn" data-x>やめる</button><button class="btn pri" data-ok>読み込む</button></div>');
    s2.querySelector('[data-x]').onclick = closeSheet;
    s2.querySelector('[data-ok]').onclick = () => { const v = s2.querySelector('#bk-ta').value.trim(); if (!v) { toast('貼り付けてください'); return; } closeSheet(); importBackup(null, v); };
  };
};
$('#f-bk').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importBackup(f); };

/* ================= マーカー（目と目の間の印） ================= */
// p.marks = { ブロック番号: [k, ...] }。k は図の左から数えた境目（k-1列目と k列目の間、1〜cols-1）
const MK_COLOR = '#14a37f';
function marksOf(p, b) { return new Set(((p.marks || {})[b] || []).filter(k => k > 0 && k < blkGrid(p, b).cols)); }
function marksCount(p) { let n = 0; for (let b = 0; b <= XB(p).length; b++) n += marksOf(p, b).size; return n; }
function setMarks(p, b, set) { p.marks = p.marks || {}; const a = [...set].filter(k => k > 0 && k < blkGrid(p, b).cols).sort((x, y) => x - y); if (a.length) p.marks[b] = a; else delete p.marks[b]; save(); }
function drawMarks(o, lw) {
  const p = S.p, cur = p.finished ? null : cOf(p.row);
  for (let b = 0; b <= XB(p).length; b++) {
    const mk = marksOf(p, b); if (!mk.size) continue;
    const g = blkGrid(p, b), cw = (g.x1 - g.x0) / g.cols, ch = (g.y1 - g.y0) / g.rows, w = Math.max(2.5 * lw, cw * 0.07);
    for (const k of mk) {
      const x = g.x0 + k * cw;
      o.fillStyle = 'rgba(255,255,255,.85)'; o.fillRect(x - w / 2 - lw, g.y0, w + 2 * lw, g.y1 - g.y0);
      o.fillStyle = MK_COLOR; o.fillRect(x - w / 2, g.y0, w, g.y1 - g.y0);
      const r = Math.max(5 * lw, Math.min(cw, ch) * 0.2), ys = [g.y0 - r * 1.3];
      if (cur && cur.b === b) { const gi = gRowB(p, b, cur.c); ys.push(rowTop(g, gi) + rowHt(g, gi) / 2); }
      for (const y of ys) { o.beginPath(); o.arc(x, y, r, 0, Math.PI * 2); o.fillStyle = MK_COLOR; o.fill(); o.lineWidth = r * 0.45; o.strokeStyle = '#fff'; o.stroke(); }
    }
  }
}
/* ================= 図に書き込む ================= */
// p.ink = [{ t: 'hl'|'pen', w: 線の太さ（画像の画素）, pts: [[x, y], ...] }]。座標は図の画像の座標
const INK_MAX = 500;
const inkStyle = t => t === 'pen' ? '#e03a2a' : 'rgba(255,214,0,.45)';
function drawInk(x, list) {
  const p = S.p; if (!p || p.inkHide) return; const L = list || p.ink || []; if (!L.length && !S.inkCur) return;
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  for (const st of S.inkCur ? L.concat([S.inkCur]) : L) {
    if (!st || !st.pts || !st.pts.length) continue;
    x.strokeStyle = inkStyle(st.t); x.lineWidth = st.w; x.globalCompositeOperation = st.t === 'hl' && !isDark() ? 'multiply' : 'source-over';
    x.beginPath(); x.moveTo(st.pts[0][0], st.pts[0][1]);
    if (st.pts.length === 1) x.lineTo(st.pts[0][0] + 0.01, st.pts[0][1]); else for (let i = 1; i < st.pts.length; i++) x.lineTo(st.pts[i][0], st.pts[i][1]);
    x.stroke();
  }
  x.restore();
}
const inkPt = (sx, sy) => [Math.round((sx - V.tx) / V.s * 10) / 10, Math.round((sy - V.ty) / V.s * 10) / 10];
function inkCell() { const p = S.p, g = blkGrid(p, cOf(p.row).b); return Math.max(4, Math.min((g.x1 - g.x0) / g.cols, (g.y1 - g.y0) / g.rows)); }
function inkSnap() { const h = S.inkHist || (S.inkHist = []); h.push(JSON.stringify(S.p.ink || [])); if (h.length > 30) h.shift(); }
function inkErase(sx, sy) {
  const p = S.p, L = p.ink || [], [ix, iy] = inkPt(sx, sy), tol = 14 / V.s;
  const hit = st => st.pts.some((q, i) => { const a = q, b = st.pts[i + 1] || q, dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? clamp(((ix - a[0]) * dx + (iy - a[1]) * dy) / l2, 0, 1) : 0; return Math.hypot(a[0] + t * dx - ix, a[1] + t * dy - iy) <= tol + st.w / 2; });
  const keep = L.filter(st => !hit(st)); if (keep.length === L.length) return false;
  if (!S.inkErased) { inkSnap(); S.inkErased = true; } p.ink = keep; return true;
}
function inkStart(sx, sy) {
  if (S.inkTool === 'er') { S.inkErased = false; if (inkErase(sx, sy)) drawChart(); return { t: 'ink', er: true }; }
  if ((S.p.ink || []).length >= INK_MAX) { toast('書き込みは1作品' + INK_MAX + '本までです。いらない線を消してください。'); return { t: 'ink', er: true, none: true }; }
  const c = inkCell(), t = S.inkTool === 'pen' ? 'pen' : 'hl';
  S.inkCur = { t, w: Math.round((t === 'pen' ? Math.max(1.5, c * 0.09) : Math.max(4, c * 0.55)) * 10) / 10, pts: [inkPt(sx, sy)] }; drawChart();
  return { t: 'ink' };
}
function inkMove(G, sx, sy) {
  if (G.er) { if (!G.none && inkErase(sx, sy)) drawChart(); return; }
  const st = S.inkCur; if (!st) return; const q = inkPt(sx, sy), l = st.pts[st.pts.length - 1];
  if (Math.hypot(q[0] - l[0], q[1] - l[1]) * V.s < 3) return; st.pts.push(q); drawChart();
}
function inkCancel(G) { S.inkCur = null; G.t = 'none'; drawChart(); }
function inkEnd(G) {
  if (G.er) { if (S.inkErased) { save(); inkBarText(); } S.inkErased = false; return; }
  const st = S.inkCur; S.inkCur = null; if (!st) return;
  inkSnap(); (S.p.ink = S.p.ink || []).push(st); save(); drawChart(); inkBarText();
}
function inkBarText() { const n = (S.p.ink || []).length; $('#ink-n').textContent = n ? n + '本' : ''; $('#ink-undo').disabled = !(S.inkHist || []).length; $('#ink-clear').disabled = !n; }
function inkTool(t) { S.inkTool = t; document.querySelectorAll('#ink-bar .ink-t').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === t))); }
function inkMode(on, quiet) {
  const was = !!S.ink; S.ink = !!on; $('#ink-bar').classList.toggle('hidden', !S.ink); document.body.classList.toggle('inking', S.ink); S.inkCur = null;
  if (!S.ink) { if (was && !quiet) { if (!S.inkPrevFocus) setFocus(false, true); else renderKnit(); } return; }
  if (S.mk) markMode(false, true);
  if (S.p.inkHide) { S.p.inkHide = false; save(); }
  S.inkHist = []; inkTool(S.inkTool || 'hl');
  S.inkPrevFocus = !!S.focus; S.focus = true; $('#v-knit').classList.add('focus');
  requestAnimationFrame(() => { sizeChart(); inkBarText(); fitView(); renderKnit(); });
}
$('#ink-bar').addEventListener('click', e => {
  const t = e.target.closest('.ink-t'); if (t) { inkTool(t.dataset.tool); return; }
  if (e.target.closest('#ink-done')) { inkMode(false); return; }
  if (e.target.closest('#ink-undo')) { const h = S.inkHist || []; if (!h.length) return; S.p.ink = JSON.parse(h.pop()); save(); drawChart(); inkBarText(); return; }
  if (e.target.closest('#ink-clear')) confirmSheet('書き込みをすべて消しますか？', 'この作品の図に書いた線を、すべて消します。「取り消す」で戻せます。', 'すべて消す', () => { inkSnap(); S.p.ink = []; save(); drawChart(); inkBarText(); }, true);
});
function markMode(on, quiet) {
  if (on && S.ink) inkMode(false, true);
  const was = !!S.mk; S.mk = !!on; const bar = $('#mk-bar'); bar.classList.toggle('hidden', !S.mk); document.body.classList.toggle('marking', S.mk);
  if (!S.mk) {
    if (was && !quiet) { if (!S.mkPrevFocus) setFocus(false, true); else renderKnit(); }
    return;
  }
  // 図を大きく表示にして、今の段のあたりを、1目がタップしやすい大きさで見せる（設定は保存しない）
  S.mkPrevFocus = !!S.focus; S.focus = true; $('#v-knit').classList.add('focus');
  requestAnimationFrame(() => {
    sizeChart(); fitView();
    const at = cOf(S.p.row), g = blkGrid(S.p, at.b), cw = (g.x1 - g.x0) / g.cols;
    const R = region(S.p); V.s = Math.max(Math.min(V.w / R.w, (V.h - topInset()) / R.h), 30 / cw); V.tx = R.w * V.s > V.w ? (isWS(S.p.row) ? -R.x * V.s : V.w - (R.x + R.w) * V.s) : (V.w - R.w * V.s) / 2 - R.x * V.s;
    centerRow(false); renderKnit(); markBarText();
  });
}
function markBarText() { const n = marksCount(S.p); $('#mk-n').textContent = n ? '今 ' + n + '個' : 'まだありません'; }
function markTap(sx, sy) {
  const p = S.p, ix = (sx - V.tx) / V.s, iy = (sy - V.ty) / V.s;
  for (let b = 0; b <= XB(p).length; b++) {
    const g = blkGrid(p, b), cw = (g.x1 - g.x0) / g.cols;
    if (iy < g.y0 - cw || iy > g.y1 || ix < g.x0 || ix > g.x1) continue;
    const k = Math.round((ix - g.x0) / cw); if (k <= 0 || k >= g.cols) { toast('図の端にはマーカーを置けません'); return; }
    const mk = marksOf(p, b), had = mk.has(k); if (had) mk.delete(k); else mk.add(k); setMarks(p, b, mk); vib(); beep('mk');
    toast((had ? 'マーカーを外しました' : 'マーカーを置きました') + '（右から' + (g.cols - k) + '目・左から' + k + '目の境目）'); renderKnit(); markBarText(); return;
  }
}
/* 自動：太い線・色の線があればそこへ。なければ、記号の並びから模様のまとまりの両端へ */
function autoMarks(p, b) {
  const g = blkGrid(p, b), cw = (g.x1 - g.x0) / g.cols, ch = (g.y1 - g.y0) / g.rows, out = new Set();
  try {
    const sc = Math.min(1, 24 / cw), W = Math.ceil((g.x1 - g.x0) * sc) + 4, H = Math.ceil((g.y1 - g.y0) * sc), c = Vision.canvasOf(W, H), x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(S.img, g.x0 - 2 / sc, g.y0, W / sc, H / sc, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, cws = cw * sc, chs = ch * sc, wid = [], col = [];
    for (let k = 0; k <= g.cols; k++) {
      const cx = 2 + k * cws, x0 = Math.max(0, Math.round(cx - cws * 0.3)), x1 = Math.min(W - 1, Math.round(cx + cws * 0.3)), ws = [], cs = [];
      for (let r = 0; r < g.rows; r++) {
        const y = Math.min(H - 1, Math.round((r + 0.5) * chs)); let best = 0, colr = 0, i = x0;
        const at = i => { const o = (y * W + i) * 4, R = d[o], G = d[o + 1], B = d[o + 2]; return [R * 0.3 + G * 0.59 + B * 0.11, Math.max(R, G, B) - Math.min(R, G, B)]; };
        while (i <= x1) { const [l] = at(i); if (l < 150) { let j = i, cr = 0; while (j <= x1 && at(j)[0] < 150) { cr = Math.max(cr, at(j)[1]); j++; } if (Math.abs((i + j) / 2 - cx) < cws * 0.18 && j - i > best) { best = j - i; colr = cr; } i = j; } else i++; }
        ws.push(best); cs.push(colr);
      }
      ws.sort((a, b) => a - b); cs.sort((a, b) => a - b); wid.push(ws[ws.length >> 1]); col.push(cs[cs.length >> 1]);
    }
    const med = wid.slice().sort((a, b) => a - b)[wid.length >> 1];
    for (let k = 1; k < g.cols; k++) if ((wid[k] >= Math.max(med * 1.8, med + 2) || col[k] > 90 && wid[k] >= med) && wid[k - 1] < wid[k] + 1 && (wid[k + 1] || 0) < wid[k] + 1) out.add(k);
    if (out.size && out.size < g.cols / 2) return { set: out, how: 'line' };
  } catch (e) { console.error(e); }
  out.clear();
  // 記号から：今の段が入っている並びの段だけを見る（なければブロック全体）
  const at = cOf(p.row), q = seqOf(p), seg = q && q.find(x => (x.blk || 0) === b && at.b === b && at.c >= x.a && at.c <= x.b);
  const lo = seg ? seg.a : 1, hi = seg ? seg.b : g.rows, off = blkOff(p, b), spans = new Map();
  for (const s of p.spans || []) if ((s[3] || 0) === b) for (let c = s[1]; c < s[1] + s[2]; c++) spans.set(s[0] * 10000 + c, true);
  const PLAIN = new Set(['k', 'kb', 'p', 'pb', 'ktbl', 'ptbl', 'same', 'none']);
  const plain = [];
  for (let c = 0; c < g.cols; c++) {
    const set = new Set(); let sp = false;
    for (let r = lo; r <= hi; r++) { const gi = gRowB(p, b, r); if (spans.has(gi * 10000 + c)) sp = true; set.add(symOf(p.assign[off + gi * g.cols + c])); }
    plain.push(!sp && set.size === 1 && PLAIN.has([...set][0]));
  }
  for (let k = 1; k < g.cols; k++) if (plain[k - 1] !== plain[k]) out.add(k);
  // 単純な目1列だけを挟んで2つ並ぶときは、右側（表段で先に来る方）だけ残す
  for (let k = 1; k < g.cols - 1; k++) if (out.has(k) && out.has(k + 1) && plain[k]) out.delete(k);
  return { set: out, how: 'sym' };
}
function markAuto() {
  const p = S.p, b = cOf(p.row).b, r = autoMarks(p, b);
  if (!r.set.size) { toast('模様の区切りが見つかりませんでした。図の上でタップするか、数で指定してください。', { ms: 5000 }); return; }
  const old = marksOf(p, b);
  setMarks(p, b, r.set); renderKnit(); markBarText();
  toast((r.how === 'line' ? '太い線の位置に' : '模様のまとまりの両端に') + r.set.size + '個置きました', { ms: 4500, undoFn: () => { setMarks(p, b, old); renderKnit(); markBarText(); } });
}
function markNumSheet() {
  const p = S.p, b = cOf(p.row).b, g = blkGrid(p, b);
  const sh = openSheet('<h2>数でマーカーを置く</h2><p class="note">右端から数えます（表段を編みはじめる側）。この図は' + g.cols + '目です。</p>' +
    '<label class="mk-opt"><input type="radio" name="mko" value="every" checked> 右端から <input class="field mk-num" id="mk-every" type="number" inputmode="numeric" min="1" max="' + (g.cols - 1) + '" value="10"> 目ごと</label>' +
    '<label class="mk-opt"><input type="radio" name="mko" value="list"> 右端から数えて <input class="field mk-list" id="mk-list" inputmode="numeric" placeholder="例：15, 36"> 目めのあと</label>' +
    '<label class="mk-opt"><input type="checkbox" id="mk-keep"> 今のマーカーも残す</label>' +
    '<div class="rowbtns"><button class="btn" data-x>やめる</button><button class="btn pri" data-ok>置く</button></div>');
  sh.querySelector('#mk-list').onfocus = () => { sh.querySelector('[value="list"]').checked = true; };
  sh.querySelector('#mk-every').onfocus = () => { sh.querySelector('[value="every"]').checked = true; };
  sh.querySelector('[data-x]').onclick = closeSheet;
  sh.querySelector('[data-ok]').onclick = () => {
    const how = sh.querySelector('[name="mko"]:checked').value, set = sh.querySelector('#mk-keep').checked ? marksOf(p, b) : new Set();
    const nums = how === 'every' ? (() => { const e = Math.round(+sh.querySelector('#mk-every').value); const a = []; if (e >= 1) for (let n = e; n < g.cols; n += e) a.push(n); return a; })()
      : (normText(sh.querySelector('#mk-list').value).match(/\d+/g) || []).map(Number);
    const ok = nums.filter(n => n >= 1 && n < g.cols);
    if (!ok.length) { toast('1〜' + (g.cols - 1) + 'の数を入れてください'); return; }
    ok.forEach(n => set.add(g.cols - n)); setMarks(p, b, set); closeSheet(); renderKnit(); markBarText(); toast(ok.length + '個置きました');
  };
}
$('#mk-auto').onclick = () => markAuto();
$('#mk-num').onclick = () => markNumSheet();
$('#mk-clear').onclick = () => { const p = S.p, b = cOf(p.row).b, old = marksOf(p, b); if (!old.size) { toast('この図にはマーカーがありません'); return; } setMarks(p, b, new Set()); renderKnit(); markBarText(); toast('マーカーをすべて外しました', { ms: 4500, undoFn: () => { setMarks(p, b, old); renderKnit(); markBarText(); } }); };
$('#mk-done').onclick = () => markMode(false);
}

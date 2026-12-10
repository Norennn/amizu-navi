/* 画像処理：マス目の検出・四隅の検出・ゆがみ補正・明るさ補正・記号のまとめ */
window.Vision = (() => {
  const N = 24; // 記号を比べる画像の大きさ

  function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function scaled(src, maxSide) {
    const w = src.width, h = src.height, s = Math.min(1, maxSide / Math.max(w, h));
    const c = canvasOf(w * s, h * s); const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
    return { c, s: c.width / w };
  }
  function lumOf(d) { const n = d.length >> 2, L = new Uint8Array(n); for (let i = 0, j = 0; i < n; i++, j += 4) L[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8; return L; }
  function otsu(L) {
    const h = new Float64Array(256); for (let i = 0; i < L.length; i++) h[L[i]]++;
    let sum = 0; for (let i = 0; i < 256; i++) sum += i * h[i];
    let sB = 0, wB = 0, best = 0, t = 128; const tot = L.length;
    for (let i = 0; i < 256; i++) { wB += h[i]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += i * h[i];
      const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; t = i; } }
    return t;
  }

  /* ---- マス目の自動検出 ---- */
  function lineSet(bin, W, H, horiz) {
    const L = horiz ? H : W, M = horiz ? W : H, gap = 3, out = [];
    for (let i = 0; i < L; i++) {
      let bs = 0, be = -1, cs = -1, last = -9;
      for (let j = 0; j < M; j++) {
        const on = horiz ? bin[i * W + j] : bin[j * W + i];
        if (!on) continue;
        if (cs < 0 || j - last > gap + 1) { cs = j; }
        last = j; if (last - cs > be - bs) { bs = cs; be = last; }
      }
      if (be - bs + 1 >= Math.max(30, 0.1 * M)) out.push({ i, s: bs, e: be });
    }
    const merged = [];
    for (const r of out) {
      const m = merged[merged.length - 1];
      if (m && r.i - m.last <= 2 && Math.abs(r.s - m.s) < 0.04 * M && Math.abs(r.e - m.e) < 0.04 * M) { m.sum += r.i; m.n++; m.last = r.i; m.s = Math.min(m.s, r.s); m.e = Math.max(m.e, r.e); }
      else merged.push({ sum: r.i, n: 1, last: r.i, s: r.s, e: r.e });
    }
    const lines = merged.map(m => ({ p: m.sum / m.n, s: m.s, e: m.e }));
    let best = null;
    for (const a of lines) {
      const g = lines.filter(b => (Math.min(a.e, b.e) - Math.max(a.s, b.s)) / Math.max(a.e - a.s, b.e - b.s) >= 0.9);
      if (!best || g.length > best.length || (g.length === best.length && (a.e - a.s) > (best[0].e - best[0].s))) best = g;
    }
    if (!best || best.length < 3) return null;
    const pos = best.map(l => l.p).sort((a, b) => a - b);
    const diffs = []; for (let i = 1; i < pos.length; i++) if (pos[i] - pos[i - 1] > 3) diffs.push(pos[i] - pos[i - 1]);
    if (!diffs.length) return null;
    const sd = diffs.slice().sort((a, b) => a - b), q = sd[Math.floor(sd.length * 0.25)];
    const small = sd.filter(d => d < q * 1.5), base = small[Math.floor(small.length / 2)];
    if (base < 4) return null;
    const ss = best.map(l => l.s).sort((a, b) => a - b), ee = best.map(l => l.e).sort((a, b) => a - b);
    const s0 = ss[ss.length >> 1], e0 = ee[ee.length >> 1];
    // 線と線の間に何も描かれていなければ、別の図（ブロック）とみなして分ける
    const empty = (p, q) => {
      let dark = 0, tot = 0;
      for (let t = Math.ceil(p + base * 0.3); t <= q - base * 0.3; t++) for (let u = s0; u <= e0; u += 2) { tot++; if (horiz ? bin[t * W + u] : bin[u * W + t]) dark++; }
      return tot > 0 && dark / tot < 0.012;
    };
    const segs = []; let cur = [pos[0]];
    for (let i = 1; i < pos.length; i++) {
      if (pos[i] - pos[i - 1] > base * 1.5 && empty(pos[i - 1], pos[i])) { segs.push(cur); cur = [pos[i]]; } else cur.push(pos[i]);
    }
    segs.push(cur);
    const blocks = segs.filter(q => q.length >= 2).map(q => ({ a: q[0], b: q[q.length - 1], count: Math.round((q[q.length - 1] - q[0]) / base) }))
      .filter(q => q.count >= 1).sort((x, y) => y.count - x.count);
    if (!blocks.length) return null;
    return { blocks, a: blocks[0].a, b: blocks[0].b, count: blocks[0].count, s: s0, e: e0 };
  }
  function detectGrid(src) {
    const { c, s } = scaled(src, 1400), W = c.width, H = c.height;
    const L = lumOf(c.getContext('2d').getImageData(0, 0, W, H).data);
    const t = Math.min(otsu(L), 200), bin = new Uint8Array(L.length);
    for (let i = 0; i < L.length; i++) bin[i] = L[i] < t ? 1 : 0;
    const h = lineSet(bin, W, H, true), v = lineSet(bin, W, H, false);
    if (!h || !v) return null;
    const all = [];
    for (const hb of h.blocks) for (const vb of v.blocks) {
      const g = { x0: vb.a / s, x1: vb.b / s, y0: hb.a / s, y1: hb.b / s, rows: hb.count, cols: vb.count };
      if (g.x1 - g.x0 >= 20 && g.y1 - g.y0 >= 20) all.push(g);
    }
    if (!all.length) return null;
    all.sort((a, b) => b.rows * b.cols - a.rows * a.cols);
    const g = all[0]; g.alts = all.slice(0, 6).map(q => ({ x0: q.x0, x1: q.x1, y0: q.y0, y1: q.y1, rows: q.rows, cols: q.cols }));
    return g;
  }

  /* ---- 写真の四隅の検出（いちばん大きくつながった線のかたまり） ---- */
  function findCorners(src) {
    const { c, s } = scaled(src, 800), W = c.width, H = c.height, n = W * H;
    const L = lumOf(c.getContext('2d').getImageData(0, 0, W, H).data);
    const I = new Float64Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += L[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
    const r = Math.max(6, Math.round(Math.max(W, H) / 40)), dark = new Uint8Array(n);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
      const m = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      dark[y * W + x] = L[y * W + x] < m - 12 ? 1 : 0;
    }
    const lab = new Int32Array(n), q = new Int32Array(n); let best = null, id = 0;
    for (let st = 0; st < n; st++) {
      if (!dark[st] || lab[st]) continue; id++;
      let qh = 0, qt = 0; q[qt++] = st; lab[st] = id;
      const b = { cnt: 0, minx: W, maxx: 0, miny: H, maxy: 0, tl: [0, 0, 1e9], br: [0, 0, -1e9], tr: [0, 0, -1e9], bl: [0, 0, 1e9] };
      while (qh < qt) {
        const p = q[qh++], x = p % W, y = (p / W) | 0; b.cnt++;
        if (x < b.minx) b.minx = x; if (x > b.maxx) b.maxx = x; if (y < b.miny) b.miny = y; if (y > b.maxy) b.maxy = y;
        const a = x + y, d = x - y;
        if (a < b.tl[2]) b.tl = [x, y, a]; if (a > b.br[2]) b.br = [x, y, a]; if (d > b.tr[2]) b.tr = [x, y, d]; if (d < b.bl[2]) b.bl = [x, y, d];
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const np = ny * W + nx; if (dark[np] && !lab[np]) { lab[np] = id; q[qt++] = np; }
        }
      }
      const area = (b.maxx - b.minx) * (b.maxy - b.miny);
      if (b.cnt <= 60 || area >= 0.97 * n || (best && area <= best.area)) continue;
      // 紙の縁のような「中が空の枠」ではなく、内側にも線があるかたまり（マス目）を選ぶ
      const bw = b.maxx - b.minx, bh = b.maxy - b.miny, ix0 = b.minx + bw * 0.15, ix1 = b.maxx - bw * 0.15, iy0 = b.miny + bh * 0.15, iy1 = b.maxy - bh * 0.15;
      let inner = 0; for (let k = 0; k < qt; k++) { const x = q[k] % W, y = (q[k] / W) | 0; if (x > ix0 && x < ix1 && y > iy0 && y < iy1) inner++; }
      if (inner > b.cnt * 0.1) { b.area = area; best = b; }
    }
    const fb = [[0.08, 0.08], [0.92, 0.08], [0.92, 0.92], [0.08, 0.92]].map(([u, v]) => [u * src.width, v * src.height]);
    if (!best || best.area < 0.04 * n) return { pts: fb, auto: false };
    return { pts: [best.tl, best.tr, best.br, best.bl].map(p => [p[0] / s, p[1] / s]), auto: true };
  }

  /* ---- 遠近の補正 ---- */
  function solve(A, b) {
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let m = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
      [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]];
      for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; }
    return x;
  }
  function homography(from, to) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [u, v] = from[i], [x, y] = to[i];
      A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x);
      A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y);
    }
    return solve(A, b);
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function warp(src, q, maxSide = 2400) {
    let W = Math.max(dist(q[0], q[1]), dist(q[3], q[2])), H = Math.max(dist(q[0], q[3]), dist(q[1], q[2]));
    const k = Math.min(1, maxSide / (Math.max(W, H) * 1.06)); W = Math.round(W * k); H = Math.round(H * k);
    const m = Math.round(Math.max(W, H) * 0.03), OW = W + 2 * m, OH = H + 2 * m;
    const h = homography([[m, m], [m + W, m], [m + W, m + H], [m, m + H]], q);
    const sw = src.width, sh = src.height;
    const sd = src.getContext('2d').getImageData(0, 0, sw, sh).data;
    const out = canvasOf(OW, OH), ox = out.getContext('2d'), od = ox.createImageData(OW, OH), o = od.data;
    for (let v = 0; v < OH; v++) for (let u = 0; u < OW; u++) {
      const z = h[6] * u + h[7] * v + 1, x = (h[0] * u + h[1] * v + h[2]) / z, y = (h[3] * u + h[4] * v + h[5]) / z;
      const j = (v * OW + u) * 4;
      if (x < 0 || y < 0 || x > sw - 1 || y > sh - 1) { o[j] = o[j + 1] = o[j + 2] = 255; o[j + 3] = 255; continue; }
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, x1 = Math.min(x0 + 1, sw - 1), y1 = Math.min(y0 + 1, sh - 1);
      const a = (y0 * sw + x0) * 4, b = (y0 * sw + x1) * 4, c = (y1 * sw + x0) * 4, d = (y1 * sw + x1) * 4;
      for (let ch = 0; ch < 3; ch++) o[j + ch] = (sd[a + ch] * (1 - fx) + sd[b + ch] * fx) * (1 - fy) + (sd[c + ch] * (1 - fx) + sd[d + ch] * fx) * fy;
      o[j + 3] = 255;
    }
    ox.putImageData(od, 0, 0);
    return out;
  }

  /* ---- 明るさの補正 ---- */
  function enhance(src, mode) {
    const W = src.width, H = src.height, out = canvasOf(W, H), ox = out.getContext('2d');
    ox.drawImage(src, 0, 0);
    if (mode === 'none') return out;
    const id = ox.getImageData(0, 0, W, H), d = id.data, L = lumOf(d);
    if (mode === 'weak') {
      const hist = new Uint32Array(256); for (let i = 0; i < L.length; i++) hist[L[i]]++;
      let acc = 0, lo = 0, hi = 255; for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc < L.length * 0.01) lo = i; if (acc < L.length * 0.985) hi = i; }
      hi = Math.max(hi, lo + 20); const k = 255 / (hi - lo);
      for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = (d[i + c] - lo) * k;
      ox.putImageData(id, 0, 0); return out;
    }
    const B = Math.max(8, Math.round(Math.max(W, H) / 40)), gw = Math.ceil(W / B), gh = Math.ceil(H / B), g = new Float32Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      let mx = 0; const ys = gy * B, xs = gx * B;
      for (let y = ys; y < Math.min(H, ys + B); y += 2) for (let x = xs; x < Math.min(W, xs + B); x += 2) { const v = L[y * W + x]; if (v > mx) mx = v; }
      g[gy * gw + gx] = mx;
    }
    const pass = (f) => { const t = new Float32Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      let acc = f ? 0 : 0, n = 0, mx = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue; const v = g[ny * gw + nx]; acc += v; n++; if (v > mx) mx = v; }
      t[y * gw + x] = f ? mx : acc / n; } g.set(t); };
    pass(true); pass(false); pass(false);
    for (let y = 0; y < H; y++) {
      const fy = Math.min(gh - 1, Math.max(0, y / B - 0.5)), y0 = fy | 0, y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < W; x++) {
        const fx = Math.min(gw - 1, Math.max(0, x / B - 0.5)), x0 = fx | 0, x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
        const bg = Math.max(40, (g[y0 * gw + x0] * (1 - tx) + g[y0 * gw + x1] * tx) * (1 - ty) + (g[y1 * gw + x0] * (1 - tx) + g[y1 * gw + x1] * tx) * ty);
        const i = (y * W + x) * 4, k = 248 / bg;
        d[i] = d[i] * k; d[i + 1] = d[i + 1] * k; d[i + 2] = d[i + 2] * k;
      }
    }
    if (mode === 'strong') {
      const L2 = lumOf(d), t = otsu(L2);
      for (let i = 0, j = 0; i < L2.length; i++, j += 4) { const v = L2[i] < t ? 0 : 255; d[j] = d[j + 1] = d[j + 2] = v; }
    }
    ox.putImageData(id, 0, 0); return out;
  }

  /* ---- マスごとの特徴 ---- */
  function cellFeatures(src, g, noSpan) {
    const skip = new Set(noSpan || []);
    const x0 = Math.floor(g.x0), y0 = Math.floor(g.y0), w = Math.ceil(g.x1) - x0 + 1, h = Math.ceil(g.y1) - y0 + 1;
    const d = src.getContext('2d').getImageData(x0, y0, w, h).data, L = lumOf(d);
    const I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += L[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
    const area = (ax, ay, bx, by) => { ax = Math.max(0, Math.min(w - 1, ax)); bx = Math.max(ax + 1, Math.min(w, bx)); ay = Math.max(0, Math.min(h - 1, ay)); by = Math.max(ay + 1, Math.min(h, by));
      return (I[by * (w + 1) + bx] - I[ay * (w + 1) + bx] - I[by * (w + 1) + ax] + I[ay * (w + 1) + ax]) / ((bx - ax) * (by - ay)); };
    const tD = Math.min(otsu(L), 180), dk = (x, y) => x >= 0 && y >= 0 && x < w && y < h && L[y * w + x] < tD;
    const cw = (g.x1 - g.x0) / g.cols, chh = (g.y1 - g.y0) / g.rows, ox = g.x0 - x0, oy = g.y0 - y0, out = [];
    // 小さな白黒画像にする（周りの明るさを基準に、濃いところを記号とみなす）
    function sample(sx, sy, ex, ey, W2, H2) {
      const buf = new Float32Array(W2 * H2), bw = (ex - sx) / W2, bh = (ey - sy) / H2;
      for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) {
        const ax = Math.floor(sx + i * bw), ay = Math.floor(sy + j * bh);
        buf[j * W2 + i] = area(ax, ay, Math.max(ax + 1, Math.floor(sx + (i + 1) * bw)), Math.max(ay + 1, Math.floor(sy + (j + 1) * bh)));
      }
      const sorted = Array.from(buf).sort((a, b) => a - b), bg = sorted[Math.floor(buf.length * 0.85)];
      const thr = bg - Math.max(40, 0.35 * bg), bits = new Uint8Array(W2 * H2);
      for (let k = 0; k < buf.length; k++) if (buf[k] < thr) bits[k] = 1;
      return bits;
    }
    // 縦の罫線があるか（マスの左右の線）
    const hline = (y, xa, xb) => { let n = 0, t = 0; for (let x = Math.round(xa); x <= xb; x += 2) { t++; for (let dy = -3; dy <= 3; dy++) if (dk(x, Math.round(y) + dy)) { n++; break; } } return t ? n / t : 0; };
    const clampI = (v, a, b) => Math.max(a, Math.min(b, v));
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
      const inset = 0.16, sx = ox + c * cw + cw * inset, sy = oy + r * chh + chh * inset;
      const bits = sample(sx, sy, ox + (c + 1) * cw - cw * inset, oy + (r + 1) * chh - chh * inset, N, N);
      // 端に沿って端から端まで続く線は罫線の写り込みなので消す
      for (const j of [0, 1, 2, N - 3, N - 2, N - 1]) {
        let rs = 0, cs = 0; for (let i = 0; i < N; i++) { rs += bits[j * N + i]; cs += bits[i * N + j]; }
        if (rs >= N * 0.8) for (let i = 0; i < N; i++) bits[j * N + i] = 0;
        if (cs >= N * 0.8) for (let i = 0; i < N; i++) bits[i * N + j] = 0;
      }
      let cnt = 0, mx = 0, my = 0; for (let k = 0; k < N * N; k++) if (bits[k]) { cnt++; mx += k % N; my += (k / N) | 0; }
      const blank = cnt < N * N * 0.02;
      let nocell = false, al = bits;
      if (blank) {
        const xa = ox + (c + 0.2) * cw, xb = ox + (c + 0.8) * cw;
        nocell = hline(oy + r * chh, xa, xb) < 0.3 && hline(oy + (r + 1) * chh, xa, xb) < 0.3;
      } else {
        // マス目が少しずれていても比べられるよう、記号を中央に寄せる
        const dx = clampI(Math.round((N - 1) / 2 - mx / cnt), -4, 4), dy = clampI(Math.round((N - 1) / 2 - my / cnt), -4, 4);
        if (dx || dy) { al = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (bits[y * N + x]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N) al[ny * N + nx] = 1; } cnt = 0; for (const b of al) cnt += b; }
      }
      out.push({ bits: al, dil: dilate(al), cnt, blank, nocell });
    }
    // 複数のマスにまたがる記号（交差編み・ノットなど）：線がマスの境目をまたいでいるか
    const through = (xa, xb, y) => { for (let x = xa; x <= xb; x++) { let ok = false; for (let dy = -2; dy <= 2; dy++) if (dk(x, y + dy)) { ok = true; break; } if (!ok) return false; } return true; };
    out.cols = g.cols; out.spans = [];
    for (let r = 0; r < g.rows; r++) {
      const conn = [];
      for (let c = 0; c < g.cols - 1; c++) {
        const xb = ox + (c + 1) * cw, la = Math.round(xb - 0.15 * cw), lb = Math.round(xb - 0.05 * cw), ra = Math.round(xb + 0.05 * cw), rb = Math.round(xb + 0.15 * cw);
        let ok = false;
        for (let y = Math.round(oy + (r + 0.16) * chh); y <= oy + (r + 0.84) * chh && !ok; y++) ok = through(la, lb, y) && through(ra, rb, y);
        conn.push(ok);
      }
      for (let c = 0; c < g.cols;) {
        let e = c; while (e < g.cols - 1 && conn[e]) e++;
        const len = e - c + 1;
        if (len >= 2 && len <= 8 && !skip.has(r + ':' + c)) {
          const W2 = 16 * len, H2 = 24;
          const bits = sample(ox + c * cw + cw * 0.04, oy + (r + 0.14) * chh, ox + (e + 1) * cw - cw * 0.04, oy + (r + 0.86) * chh, W2, H2);
          let cnt = 0; for (const b of bits) cnt += b;
          const i0 = r * g.cols + c;
          for (let k = c; k <= e; k++) out[r * g.cols + k].inSpan = true;
          out.spans.push({ gi: r, c, len, i0, f: { bits, dil: dilateWH(bits, W2, H2), cnt, w: W2, h: H2 } });
        }
        c = e + 1;
      }
    }
    return out;
  }
  function dilateWH(b, W2, H2) {
    const o = new Uint8Array(W2 * H2);
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (b[y * W2 + x])
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W2 && ny < H2) o[ny * W2 + nx] = 1; }
    return o;
  }
  const dilate = b => dilateWH(b, N, N);
  function dist2(a, b) {
    if (a.bits.length !== b.bits.length) return 1;
    let m = 0; const ab = a.bits, bb = b.bits, ad = a.dil, bd = b.dil;
    for (let k = 0; k < ab.length; k++) { if (ab[k] && !bd[k]) m++; if (bb[k] && !ad[k]) m++; }
    return m / (a.cnt + b.cnt + 1);
  }
  function protoF(list) {
    const W2 = list[0].w || N, H2 = list[0].h || N, sum = new Uint16Array(W2 * H2);
    for (const f of list) for (let k = 0; k < sum.length; k++) sum[k] += f.bits[k];
    const bits = new Uint8Array(W2 * H2); let cnt = 0;
    for (let k = 0; k < sum.length; k++) if (sum[k] * 2 >= list.length) { bits[k] = 1; cnt++; }
    return { bits, dil: dilateWH(bits, W2, H2), cnt, w: W2, h: H2 };
  }
  function mirror(f) {
    if (!f._m) { const W2 = f.w || N, H2 = f.h || N, b = new Uint8Array(W2 * H2); for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) b[y * W2 + x] = f.bits[y * W2 + W2 - 1 - x]; f._m = { bits: b, dil: dilateWH(b, W2, H2), cnt: f.cnt, w: W2, h: H2 }; }
    return f._m;
  }
  // 似ていても、左右反転した方がずっとよく合うなら別の記号（左上と右上など）
  function near(f, rep, thr) {
    if (Math.max(f.cnt, rep.cnt) > 1.8 * Math.min(f.cnt, rep.cnt) + 4) return 1e9;
    const dd = dist2(f, rep); if (dd >= thr) return 1e9;
    if (dd > 0.015 && dist2(f, mirror(rep)) < dd * 0.5) return 1e9;
    return dd;
  }
  /* 似た記号をまとめる。戻り値：assign[マス] = まとまり番号、groups[] */
  function cluster(feats, thr) {
    const n = feats.length, assign = new Int32Array(n).fill(-1), reps = [];
    let blankG = -1, noG = -1;
    for (let i = 0; i < n; i++) {
      const f = feats[i]; if (f.inSpan) continue;
      if (f.blank && f.nocell) { if (noG < 0) { noG = reps.length; reps.push({ blank: true }); } assign[i] = noG; continue; }
      if (f.blank) { if (blankG < 0) { blankG = reps.length; reps.push({ blank: true }); } assign[i] = blankG; continue; }
      let best = -1, bd = 1e9;
      for (let g = 0; g < reps.length; g++) { if (reps[g].blank || reps[g].span) continue; const dd = near(f, reps[g].f, thr); if (dd < bd) { bd = dd; best = g; } }
      if (best >= 0 && bd < thr) assign[i] = best; else { assign[i] = reps.length; reps.push({ f }); }
    }
    for (const s of feats.spans) {
      let best = -1, bd = 1e9;
      const st = thr * 0.6;
      for (let g = 0; g < reps.length; g++) { if (reps[g].span !== s.len) continue; const dd = near(s.f, reps[g].f, st); if (dd < bd) { bd = dd; best = g; } }
      if (best < 0 || bd >= st) { best = reps.length; reps.push({ span: s.len, f: s.f }); }
      for (let k = 0; k < s.len; k++) assign[s.i0 + k] = best;
    }
    // 代表を作り直して、1マスの記号をもう一度近いまとまりへ
    let gs = build(feats, Array.from(assign));
    for (let i = 0; i < n; i++) {
      if (feats[i].blank || feats[i].inSpan) continue;
      let best = assign[i], bd = 1e9;
      gs.forEach((G, g) => { if (!G || G.blank || G.span || !G.count) return; const dd = near(feats[i], G.p, thr * 1.2); if (dd < bd) { bd = dd; best = g; } });
      if (bd < thr * 1.2) assign[i] = best;
    }
    gs = build(feats, Array.from(assign));
    const order = gs.map((G, g) => g).filter(g => gs[g] && gs[g].count).sort((a, b) => gs[b].cells - gs[a].cells);
    const remap = new Map(); order.forEach((g, k) => remap.set(g, k));
    return { assign: Array.from(assign, g => remap.get(g)), groups: order.map(g => gs[g]) };
  }
  // assign からまとまりの情報（数・代表・またがる長さ）を作る
  function build(feats, assign) {
    let n = 0; for (const g of assign) if (g + 1 > n) n = g + 1;
    const mem = Array.from({ length: n }, () => []);
    assign.forEach((g, i) => { if (g >= 0) mem[g].push(i); });
    const spansOf = Array.from({ length: n }, () => []);
    for (const s of feats.spans || []) { const g = assign[s.i0]; if (g >= 0) spansOf[g].push(s); }
    return mem.map((m, g) => {
      if (!m.length) return { count: 0, cells: 0, blank: true, rep: 0, p: null };
      if (spansOf[g].length && feats[m[0]].inSpan) {
        const l = spansOf[g];
        return { count: l.length, cells: m.length, span: l[0].len, rep: l[0].i0, p: protoF(l.map(s => s.f)) };
      }
      const singles = m.filter(i => !feats[i].inSpan), f0 = feats[singles[0] ?? m[0]];
      return { count: singles.length, cells: singles.length, blank: f0.blank, nocell: f0.blank && f0.nocell, rep: singles[0] ?? m[0], p: f0.blank ? null : protoF(singles.map(i => feats[i])) };
    });
  }
  /* 保存済みの割り当てから、まとまりの代表を作り直す */
  const regroup = (feats, assign) => build(feats, assign);
  /* 保存済みの割り当てが、今のまたがる記号と食い違っていないか */
  function consistent(feats, assign) {
    for (const s of feats.spans || []) for (let k = 1; k < s.len; k++) if (assign[s.i0 + k] !== assign[s.i0]) return false;
    const spanG = new Set((feats.spans || []).map(s => assign[s.i0]));
    for (let i = 0; i < feats.length; i++) if (!feats[i].inSpan && spanG.has(assign[i])) return false;
    return true;
  }

  /* 交差編み：上に重なる線が「／」と「＼」のどちらか。
     それぞれの向きでいちばん長い線を探し、2本が交わるところのすぐ横にインクがあるかを見る。
     上の線は交わるところでも途切れず、下の線はそこで切れている。戻り値 {up, down}：交点の近くのインクの割合 */
  function crossTop(f) {
    const W = f.w, H = f.h, b = f.bits, at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && b[y * W + x];
    const near = (x, y) => at(x, y) || at(x, y - 1) || at(x, y + 1);
    const lineY = (L, x) => L.dir > 0 ? (H - 1) - (x - L.o) * L.sl : (x - L.o) * L.sl;
    const fit = dir => {
      let best = null;
      for (const k of [0.6, 0.8, 1, 1.25, 1.6, 2, 2.6]) {
        const sl = H / W * k;
        for (let o = -W * 3; o <= W * 3; o += 0.5) {
          const L = { dir, sl, o }; let n = 0;
          for (let x = 0; x < W; x++) { const y = Math.round(lineY(L, x)); if (y >= 0 && y < H && at(x, y)) n++; }
          if (!best || n > best.n) best = { ...L, n };
        }
      }
      return best;
    };
    const U = fit(1), D = fit(-1);
    if (!U || !D || U.n < 4 || D.n < 4) return { up: 0, down: 0 };
    // 交点：(H-1) - (x-oU)*sU = (x-oD)*sD
    const xi = ((H - 1) + U.o * U.sl + D.o * D.sl) / (U.sl + D.sl);
    const side = L => { let n = 0, t = 0; for (let d = 2; d <= 6; d++) for (const sx of [-1, 1]) { const x = Math.round(xi + sx * d), y = Math.round(lineY(L, x)); if (x < 0 || x >= W || y < 0 || y >= H) continue; t++; if (near(x, y)) n++; } return t ? n / t : 0; };
    return { up: side(U), down: side(D) };
  }
  /* ---- 名前の推測（辞書の絵と比べる） ---- */
  function norm(bits) {
    let a = N, b = N, c = -1, d = -1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (bits[y * N + x]) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
    if (c < 0) return { bits, dil: dilate(bits), cnt: 0 };
    const bw = c - a + 1, bh = d - b + 1, s = (N * 0.8) / Math.max(bw, bh), o = new Uint8Array(N * N); let cnt = 0;
    const ox = (N - bw * s) / 2, oy = (N - bh * s) / 2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const sx = Math.floor((x - ox) / s + a), sy = Math.floor((y - oy) / s + b);
      if (sx >= a && sx <= c && sy >= b && sy <= d && bits[sy * N + sx]) { o[y * N + x] = 1; cnt++; }
    }
    return { bits: o, dil: dilate(o), cnt };
  }
  let tpl = null;
  async function templates() {
    if (tpl) return tpl;
    const c = canvasOf(N * 4, N * 4), x = c.getContext('2d', { willReadFrequently: true }); const res = {};
    const spanT = {};
    for (const d of Object.values(SYM.D)) {
      if (!d.body || d.blank) continue;
      if (d.span) {
        // またがる記号は、マスの特徴と同じ範囲・同じ大きさ（16×マス数 × 24）で描いて比べる
        const W2 = 16 * d.span, H2 = 24, sc = 4, VW = d.vb || 100, cv = canvasOf(W2 * sc, H2 * sc), cx = cv.getContext('2d', { willReadFrequently: true });
        const body = d.body.replace(/<text[^>]*>[^<]*<\/text>/g, '');
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + VW + ' 100" preserveAspectRatio="none" fill="none" stroke="#000" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
        const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        try { await im.decode(); } catch (e) { continue; }
        const kx = cv.width / (VW * 0.92), ky = cv.height / 72;
        cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, -VW * 0.04 * kx, -14 * ky, VW * kx, 100 * ky);
        const Dd = cx.getImageData(0, 0, cv.width, cv.height).data, bits = new Uint8Array(W2 * H2); let cnt = 0;
        for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) {
          let t = 0; for (let yy = 0; yy < sc; yy++) for (let xx = 0; xx < sc; xx++) t += Dd[((j * sc + yy) * cv.width + i * sc + xx) * 4];
          if (t / (sc * sc) < 140) { bits[j * W2 + i] = 1; cnt++; }
        }
        spanT[d.k] = { bits, dil: dilateWH(bits, W2, H2), cnt, w: W2, h: H2 };
        continue;
      }
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SYM.svg(d.k, '#000', 9));
      try { await img.decode(); } catch (e) { continue; }
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      const D = x.getImageData(0, 0, c.width, c.height).data, bits = new Uint8Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        let s = 0; for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 4; xx++) s += D[((j * 4 + yy) * c.width + i * 4 + xx) * 4];
        bits[j * N + i] = s / 16 < 140 ? 1 : 0;
      }
      res[d.k] = norm(bits);
    }
    res.spanT = spanT; tpl = res; return res;
  }
  // ●のような塗りつぶした丸か（中が詰まっていて、縦横がほぼ同じ）
  const FILLED = new Set(['kbob', 'bo', 'bop', 'slst', 'bob']);
  function solidRound(bits) {
    let a = N, b = N, c = -1, d = -1, n = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (bits[y * N + x]) { n++; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
    if (c < 0) return false;
    const bw = c - a + 1, bh = d - b + 1, ar = bw / bh, cx = (a + c) >> 1, cy = (b + d) >> 1;
    let core = 0; for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) core += bits[y * N + x] || 0;
    return ar > 0.7 && ar < 1.43 && n / (bw * bh) > 0.6 && core >= 8;
  }
  function guess(group, craft, T) {
    if (group.nocell) return ['none', 'same', 'kb'];
    if (group.blank) return craft === 'knit' ? ['kb', 'pb', 'none'] : ['cblank', 'none', 'same'];
    if (group.span) {
      const all = SYM.list(craft).filter(d => d.span === group.span), cab = all.filter(d => !d.dec).map(d => d.k);
      // 2目一度・3目一度の横長の絵と比べ、交差編みよりはっきり近ければ先に出す
      const ST = (T && T.spanT) || {}, sd = k => ST[k] && group.p ? dist2(group.p, ST[k]) : 9;
      const dec = all.filter(d => d.dec).map(d => [sd(d.k), d.k]).sort((a, b) => a[0] - b[0]);
      const bestCab = Math.min(9, ...cab.map(sd));
      group.decScore = dec.length ? [dec[0][0], bestCab] : null;
      if (dec.length && dec[0][0] < 0.5 && dec[0][0] < bestCab * 0.8) return [...dec.map(x => x[1]).slice(0, 4), ...cab, 'cable', 'same'];
      // 交差編みの右上・左上：上に重なる線が「＼」なら右上、「／」なら左上。どちらの線も交点で切れていればノットなど
      group.crossSide = null;
      if (group.p && group.p.w) {
        const t = crossTop(group.p);
        if (Math.max(t.up, t.down) < 0.45) group.crossSide = cab.includes('knot') ? 'knot' : null;
        else if (t.down - t.up >= 0.08) group.crossSide = 'r';
        else if (t.up - t.down >= 0.08) group.crossSide = 'l';
      }
      let order = cab;
      if (group.crossSide === 'knot') order = ['knot', ...cab.filter(k => k !== 'knot')];
      else if (group.crossSide) { const sd = group.crossSide, isX = k => SYM.D[k] && !SYM.D[k].dec && k !== 'knot'; order = [...cab.filter(k => isX(k) && k.endsWith(sd)), ...cab.filter(k => !(isX(k) && k.endsWith(sd)))]; }
      return [...order, 'cable', 'same', ...dec.map(x => x[1])].slice(0, Math.max(3, order.length));
    }
    const p = norm(group.p.bits), sc = [], solid = solidRound(p.bits);
    for (const d of SYM.list(craft)) { if (!T[d.k] || d.span || d.k === 'same' || d.k === 'care' || d.k === 'cable') continue; const t = T[d.k]; let dd = dist2(p, t); if (dd > 0.05 && dist2(p, mirror(t)) < dd * 0.5) dd += 0.5; if (FILLED.has(d.k) && !solid) dd += 0.5; sc.push([dd, d.k]); }
    sc.sort((a, b) => a[0] - b[0]);
    return sc.slice(0, 3).map(s => s[1]);
  }
  function groupDist(a, b) {
    if (!!a.nocell !== !!b.nocell || (a.span || 0) !== (b.span || 0)) return 1;
    return a.blank || b.blank ? (a.blank && b.blank ? 0 : 1) : dist2(a.p, b.p);
  }

  return { crossTop, detectGrid, findCorners, warp, enhance, cellFeatures, cluster, regroup, consistent, templates, guess, groupDist, canvasOf, scaled, otsu, lumOf };
})();

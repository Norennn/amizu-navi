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
    // 濃い側は「t 以下」。呼び出し側は「< しきい値」で比べるので +1 する（2色だけの画像で線を取りこぼさない）
    return t + 1;
  }

  function refine(src, g) {
    const pad = 6, x0 = Math.max(0, Math.floor(g.x0 - pad)), y0 = Math.max(0, Math.floor(g.y0 - pad));
    const w = Math.min(src.width, Math.ceil(g.x1 + pad)) - x0, h = Math.min(src.height, Math.ceil(g.y1 + pad)) - y0; if (w < 10 || h < 10) return;
    const L = lumOf(src.getContext('2d').getImageData(x0, y0, w, h).data);
    const lin = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; if (xi < 0 || yi < 0 || xi >= w - 1 || yi >= h - 1) return 255;
      const a = L[yi * w + xi], b = L[yi * w + xi + 1], c = L[(yi + 1) * w + xi], d = L[(yi + 1) * w + xi + 1]; return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy; };
    const axis = (A, B, n, oA, oB, horiz) => {
      const pitch = (B - A) / n, step = Math.max(2, (oB - oA) / 300), best = { s: -1, a: A, b: B };
      for (let da = -3; da <= 3; da += 0.5) for (let db = -3; db <= 3; db += 0.5) {
        const a = A + da, b = B + db, p = (b - a) / n; if (Math.abs(p - pitch) > pitch * 0.02) continue; let sc = 0;
        for (let k = 0; k <= n; k++) { const pos = a + k * p; for (let o = oA + step / 2; o < oB; o += step) sc += 255 - (horiz ? lin(o - x0, pos - y0) : lin(pos - x0, o - y0)); }
        if (sc > best.s) { best.s = sc; best.a = a; best.b = b; }
      }
      return best;
    };
    const v = axis(g.x0, g.x1, g.cols, g.y0, g.y1, false); g.x0 = v.a; g.x1 = v.b;
    const hh = axis(g.y0, g.y1, g.rows, g.x0, g.x1, true); g.y0 = hh.a; g.y1 = hh.b;
  }
  /* ---- 傾きの補正（スキャンが少し傾いているとき） ---- */
  function skewAngle(src) {
    const { c } = scaled(src, 1000), W = c.width, H = c.height;
    const L = lumOf(c.getContext('2d').getImageData(0, 0, W, H).data), t = Math.min(otsu(L), 200);
    const xs = [], ys = []; let step = 1, n = 0; for (let i = 0; i < L.length; i++) if (L[i] < t) n++;
    if (n < 200) return 0; if (n > 150000) step = Math.ceil(n / 150000);
    let k = 0; for (let i = 0; i < L.length; i++) if (L[i] < t && (k++ % step) === 0) { xs.push(i % W); ys.push((i / W) | 0); }
    const score = deg => { const tn = Math.tan(deg * Math.PI / 180), off = W, h = new Float64Array(H + 2 * W + 2); let s = 0;
      for (let i = 0; i < xs.length; i++) h[Math.round(ys[i] - xs[i] * tn) + off]++;
      for (const v of h) s += v * v; return s; };
    let best = 0, bs = score(0);
    for (let a = -4; a <= 4.001; a += 0.1) { const v = score(a); if (v > bs * 1.0001) { bs = v; best = a; } }
    const b0 = best; for (let a = b0 - 0.1; a <= b0 + 0.1; a += 0.02) { const v = score(a); if (v > bs) { bs = v; best = a; } }
    return Math.abs(best) < 0.12 ? 0 : best;
  }
  /* 傾いていれば回した画像を返す（傾きがなければそのまま） */
  function deskew(src) {
    const a = skewAngle(src); if (!a) return src;
    const c = canvasOf(src.width, src.height), x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.translate(c.width / 2, c.height / 2); x.rotate(-a * Math.PI / 180); x.drawImage(src, -src.width / 2, -src.height / 2);
    c.skew = a; return c;
  }

  /* ---- 写真の仕上げ：マス目の外側の線に合わせて、残った傾きと遠近のゆがみを直す ---- */
  function houghLines(L, W, H, t, horiz) {
    const A = 81, D = 0.2, M = horiz ? W : H, N = horiz ? H : W, pad = Math.ceil(M * 0.16), R = N + 2 * pad;
    const tn = []; for (let i = 0; i < A; i++) tn.push(Math.tan((i - 40) * D * Math.PI / 180));
    const acc = new Int32Array(A * R);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (L[y * W + x] >= t[y * W + x]) continue;
      const u = horiz ? x - W / 2 : y - H / 2, w = horiz ? y : x;
      for (let i = 0; i < A; i++) { const r = Math.round(w - u * tn[i]) + pad; if (r >= 0 && r < R) acc[i * R + r]++; }
    }
    const val = (i, r) => acc[i * R + r] + Math.max(acc[i * R + r - 1], acc[i * R + r + 1]);
    const out = [];
    for (let i = 0; i < A; i++) for (let r = 2; r < R - 2; r++) {
      const v = val(i, r); if (v < M * 0.3) continue;
      let ok = true;
      for (let di = -2; di <= 2 && ok; di++) for (let dr = -2; dr <= 2; dr++) {
        const j = i + di, q = r + dr; if ((!di && !dr) || j < 0 || j >= A || q < 1 || q >= R - 1) continue;
        const w = val(j, q); if (w > v || (w === v && (di < 0 || (!di && dr < 0)))) { ok = false; break; }
      }
      if (ok) out.push({ r: r - pad, t: tn[i], a: (i - 40) * D, v });
    }
    out.sort((p, q) => q.v - p.v);
    const keep = []; for (const l of out) if (!keep.some(k => Math.abs(k.r - l.r) < 4)) keep.push(l);
    return keep;
  }
  function rectify(src, orig) {
    const { c, s } = scaled(src, 1200), W = c.width, H = c.height;
    const L = lumOf(c.getContext('2d').getImageData(0, 0, W, H).data);
    const I = new Float64Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += L[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
    const rr = 12, T = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - rr), x1 = Math.min(W, x + rr + 1), y0 = Math.max(0, y - rr), y1 = Math.min(H, y + rr + 1);
      T[y * W + x] = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0)) - 25;
    }
    const pick = (ls, N) => {
      if (!ls.length) return null; const top = ls[0].v, strong = ls.filter(l => l.v >= top * 0.55);
      let a = strong[0], b = strong[0]; for (const l of strong) { if (l.r < a.r) a = l; if (l.r > b.r) b = l; }
      return b.r - a.r > N * 0.12 ? [a, b] : null;
    };
    const hz = pick(houghLines(L, W, H, T, true), H), vt = pick(houghLines(L, W, H, T, false), W);
    // 選んだ線の角度と位置を細かく合わせ直す（0.2度刻みのままだと、長い線の端で1〜2画素ずれる）
    const refine = (l, horiz) => {
      const M = horiz ? W : H; let best = l, bv = -1;
      for (let da = -0.2; da <= 0.2001; da += 0.02) {
        const tn = Math.tan((l.a + da) * Math.PI / 180), h = new Int32Array(15);
        for (let u = 0; u < M; u++) {
          const uu = u - M / 2, w0 = l.r + uu * tn;
          for (let k = -7; k <= 7; k++) { const w = Math.round(w0 + k), x = horiz ? u : w, y = horiz ? w : u; if (x >= 0 && y >= 0 && x < W && y < H && L[y * W + x] < T[y * W + x]) h[k + 7]++; }
        }
        for (let k = 1; k < 14; k++) { const v = h[k - 1] + h[k] + h[k + 1]; if (v > bv) { bv = v; best = { r: l.r + k - 7, t: tn, a: l.a + da, v }; } }
      }
      return best;
    };
    if (hz) for (let i = 0; i < 2; i++) hz[i] = refine(hz[i], true);
    if (vt) for (let i = 0; i < 2; i++) vt[i] = refine(vt[i], false);
    if (!hz || !vt) return { canvas: deskew(src), how: 'deskew' };
    if ([...hz, ...vt].every(l => Math.abs(l.a) < 0.3)) return { canvas: src, how: 'none' };
    // 横線 y = r + (x - W/2)t、縦線 x = r + (y - H/2)t の交点
    const meet = (h, v) => { const y = (h.r + (v.r - W / 2) * h.t + (-H / 2) * v.t * h.t) / (1 - v.t * h.t), x = v.r + (y - H / 2) * v.t; return [x / s, y / s]; };
    const q = [meet(hz[0], vt[0]), meet(hz[0], vt[1]), meet(hz[1], vt[1]), meet(hz[1], vt[0])];
    const rw = (dist(q[0], q[1]) + dist(q[3], q[2])) / 2, rh = (dist(q[0], q[3]) + dist(q[1], q[2])) / 2;
    const x0 = (q[0][0] + q[3][0]) / 2, y0 = (q[0][1] + q[1][1]) / 2;
    const h = homography([[x0, y0], [x0 + rw, y0], [x0 + rw, y0 + rh], [x0, y0 + rh]], q);
    const map = (u, v) => { const z = h[6] * u + h[7] * v + 1; return [(h[0] * u + h[1] * v + h[2]) / z, (h[3] * u + h[4] * v + h[5]) / z]; };
    const sw = src.width, sh = src.height; let frame = [map(0, 0), map(sw, 0), map(sw, sh), map(0, sh)], base = src;
    // 前の補正の元画像があれば、そこから1回で写し直す（2回写すと線がぼやける）
    if (orig && src.hom) { const g = src.hom; base = orig; frame = frame.map(([u, v]) => { const z = g[6] * u + g[7] * v + 1; return [(g[0] * u + g[1] * v + g[2]) / z, (g[3] * u + g[4] * v + g[5]) / z]; }); }
    const out = warp(base, frame, Math.max(sw, sh)); return { canvas: out, how: 'lines' };
  }

  /* ---- マス目の自動検出 ---- */
  function lineSet(bin, W, H, horiz, wob, rawOnly) {
    const L = horiz ? H : W, M = horiz ? W : H, gap = 3, out = [];
    for (let i = 0; i < L; i++) {
      let bs = 0, be = -1, cs = -1, last = -9;
      for (let j = 0; j < M; j++) {
        // 写真では線がわずかに斜めに残るので、となりの画素の列も見る
        const on = horiz ? bin[i * W + j] || (wob && ((i > 0 && bin[(i - 1) * W + j]) || (i < L - 1 && bin[(i + 1) * W + j]))) : bin[j * W + i] || (wob && ((i > 0 && bin[j * W + i - 1]) || (i < L - 1 && bin[j * W + i + 1])));
        if (!on) continue;
        if (cs < 0 || j - last > gap + 1) { cs = j; }
        last = j; if (last - cs > be - bs) { bs = cs; be = last; }
      }
      if (be - bs + 1 >= Math.max(30, 0.04 * M)) {
        // 罫線は途切れずに続く。破線のように並んだ記号（裏目の「—」の列など）は除く
        let on = 0; for (let j = bs; j <= be; j++) on += (horiz ? bin[i * W + j] || (wob && ((i > 0 && bin[(i - 1) * W + j]) || (i < L - 1 && bin[(i + 1) * W + j]))) : bin[j * W + i] || (wob && ((i > 0 && bin[j * W + i - 1]) || (i < L - 1 && bin[j * W + i + 1])))) ? 1 : 0;
        out.push({ i, s: bs, e: be, cov: on / (be - bs + 1) });
      }
    }
    const merged = [];
    for (const r of out) {
      if (r.cov < 0.8) continue;
      const m = merged[merged.length - 1];
      if (m && r.i - m.last <= 2 && Math.abs(r.s - m.s) < 0.04 * M && Math.abs(r.e - m.e) < 0.04 * M) { m.sum += r.i; m.n++; m.last = r.i; m.s = Math.min(m.s, r.s); m.e = Math.max(m.e, r.e); }
      else merged.push({ sum: r.i, n: 1, last: r.i, s: r.s, e: r.e });
    }
    const lines = merged.map(m => ({ p: m.sum / m.n, s: m.s, e: m.e }));
    if (rawOnly) return lines;
    // 同じ長さの線の集まり（＝1つの表）ごとに調べる。ページ全体の薄い方眼と、小さな編み図が両方あっても見落とさない
    const fams = [], used = new Set();
    const ov = (a, b) => (Math.min(a.e, b.e) - Math.max(a.s, b.s)) / Math.max(a.e - a.s, b.e - b.s) >= 0.9;
    const cands = lines.map(a => ({ a, g: lines.filter(b => ov(a, b)) })).sort((x, y) => y.g.length - x.g.length || (y.a.e - y.a.s) - (x.a.e - x.a.s));
    for (const c of cands) { if (used.has(c.a) || c.g.length < 3) continue; const g = c.g.filter(l => !used.has(l)); if (g.length < 3) continue; g.forEach(l => used.add(l)); fams.push(g); if (fams.length >= 4) break; }
    if (!fams.length) return null;
    const blocks = [];
    for (const best of fams) { const r = famBlocks(best); if (r) blocks.push(...r); }
    if (!blocks.length) return null;
    blocks.sort((x, y) => y.count - x.count);
    return { blocks, a: blocks[0].a, b: blocks[0].b, count: blocks[0].count, s: blocks[0].s, e: blocks[0].e };
    function famBlocks(best) {
    const pos = best.map(l => l.p).sort((a, b) => a - b);
    const diffs = []; for (let i = 1; i < pos.length; i++) if (pos[i] - pos[i - 1] > 3) diffs.push(pos[i] - pos[i - 1]);
    if (!diffs.length) return null;
    const sd = diffs.slice().sort((a, b) => a - b), q = sd[Math.floor(sd.length * 0.25)];
    const small = sd.filter(d => d < q * 1.5), med = small[Math.floor(small.length / 2)];
    // 線の位置は画素単位で丸められるので、間隔は中央値ではなく近いものの平均にする（13と14が交互など）
    const near1 = small.filter(d => Math.abs(d - med) <= Math.max(1.5, med * 0.12)), base = near1.reduce((a, b) => a + b, 0) / near1.length;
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
    // マスの数は、隣り合う線の間隔ごとに数えて足す（全体の長さ÷間隔だと、少しのずれが積み重なる）
    const cnt = q => { let n = 0; for (let i = 1; i < q.length; i++) n += Math.round((q[i] - q[i - 1]) / base); return Math.max(1, n); };
    // 線の位置に直線を当てはめて、間隔と端を決め直す（太い二重線や、別の表の線が混じっても全体がずれない）
    const fit = q0 => {
      // 太い線が2本に分かれて見つかったときは1本にまとめる
      const q = []; for (const p of q0) { if (q.length && p - q[q.length - 1] < base * 0.4) q[q.length - 1] = (q[q.length - 1] + p) / 2; else q.push(p); }
      let ks = [0]; for (let i = 1; i < q.length; i++) ks.push(ks[i - 1] + Math.max(1, Math.round((q[i] - q[i - 1]) / base)));
      let pts = q.map((p, i) => [ks[i], p]), A = q[0], P = base;
      for (let it = 0; it < 3; it++) {
        const n = pts.length; if (n < 2) break; let sk = 0, sp = 0, skk = 0, skp = 0;
        for (const [k, p] of pts) { sk += k; sp += p; skk += k * k; skp += k * p; }
        const den = n * skk - sk * sk; if (!den) break; P = (n * skp - sk * sp) / den; A = (sp - P * sk) / n;
        const keep = pts.filter(([k, p]) => Math.abs(A + P * k - p) <= 0.3 * base); if (keep.length === pts.length || keep.length < 2) break; pts = keep;
      }
      const kmin = Math.min(...pts.map(x => x[0])), kmax = Math.max(...pts.map(x => x[0]));
      return { a: A + P * kmin, b: A + P * kmax, count: kmax - kmin };
    };
    const blocks = segs.filter(q => q.length >= 2).map(q => { const f = q.length >= 4 ? fit(q) : { a: q[0], b: q[q.length - 1], count: cnt(q) }; return { a: f.a, b: f.b, count: f.count, s: s0, e: e0 }; })
      .filter(q => q.count >= 1);
    return blocks;
    }
  }
  /* 罫線は「上下（左右）より細く濃い」線として探す。色で塗ったマス（編み込み模様）の中の罫線も見つかる */
  function ridgeBins(L, W, H) {
    const t = Math.min(otsu(L), 200), binH = new Uint8Array(L.length), binV = new Uint8Array(L.length), at = (x, y) => L[y * W + x];
    for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
      const v = at(x, y); if (v >= 235) continue; const dark = v < t;
      const rh = v <= Math.min(at(x, y - 2), at(x, y + 2)) - 18 || v <= Math.min(at(x, y - 3), at(x, y + 3)) - 18;
      const rv = v <= Math.min(at(x - 2, y), at(x + 2, y)) - 18 || v <= Math.min(at(x - 3, y), at(x + 3, y)) - 18;
      // 白い紙の上の濃い線はそのまま。色の付いた所では、周りより濃い細い線だけ
      const paperH = Math.max(at(x, y - 3), at(x, y + 3)) >= v + 50, paperV = Math.max(at(x - 3, y), at(x + 3, y)) >= v + 50;
      if (rh || (dark && paperH)) binH[y * W + x] = 1;
      if (rv || (dark && paperV)) binV[y * W + x] = 1;
    }
    return { binH, binV, t };
  }
  /* 画像の中の罫線の一覧（画像の座標）。手で四隅を合わせるときの「吸い付き」と、囲んだ中の数え直しに使う */
  function lineMap(src, photo) {
    const { c, s } = scaled(src, 1800), W = c.width, H = c.height, L = lumOf(c.getContext('2d').getImageData(0, 0, W, H).data);
    const { binH, binV } = ridgeBins(L, W, H), f = l => ({ p: l.p / s, s: l.s / s, e: l.e / s });
    return { h: lineSet(binH, W, H, true, photo, true).map(f), v: lineSet(binV, W, H, false, photo, true).map(f) };
  }
  /* なぞって囲んだ四角を、図のいちばん外側の罫線に合わせる。なぞった線は半マスほどずれてもよい */
  function fitBox(lines, box) {
    const side = (ls, a0, a1, b0, b1) => {
      // 同じ位置の線（途中で切れた線）はつないで、囲んだ範囲のどれだけを覆うかで見る
      const span = b1 - b0, srt = ls.filter(l => l.e > b0 && l.s < b1).sort((x, y) => x.p - y.p), cl = [];
      for (const l of srt) { const c = cl[cl.length - 1]; if (c && l.p - c.p1 <= 2.5) { c.p1 = l.p; c.ps.push(l.p); c.seg.push([Math.max(l.s, b0), Math.min(l.e, b1)]); } else cl.push({ p1: l.p, ps: [l.p], seg: [[Math.max(l.s, b0), Math.min(l.e, b1)]] }); }
      const ps = [], allp = cl.map(c => c.ps.reduce((x, y) => x + y, 0) / c.ps.length);
      for (const c of cl) { c.seg.sort((x, y) => x[0] - y[0]); let cov = 0, cs = -1e9, ce = -1e9; for (const [s0, e0] of c.seg) { if (s0 > ce) { cov += Math.max(0, ce - cs); cs = s0; ce = e0; } else ce = Math.max(ce, e0); } cov += Math.max(0, ce - cs);
        if (cov >= span * 0.35) ps.push(c.ps.reduce((x, y) => x + y, 0) / c.ps.length); }
      const d = []; for (let i = 1; i < ps.length; i++) if (ps[i] - ps[i - 1] > 3) d.push(ps[i] - ps[i - 1]);
      const base = d.length ? d.sort((x, y) => x - y)[Math.floor(d.length * 0.3)] : 0, m = base ? base * 0.85 : 0;
      // なぞった線にいちばん近い罫線（ずれは1マス弱まで）
      const nearest = (v, list, mm) => { let best = null, bd = mm; for (const p of list) { const dd = Math.abs(p - v); if (dd <= bd) { bd = dd; best = p; } } return best; };
      // 長い罫線がなければ（階段状の端や、波線で切れた段）、短い線でも近ければ合わせる
      const pick = v => nearest(v, ps, m) ?? nearest(v, allp, m * 0.6) ?? v;
      const lo = pick(a0), hi = pick(a1); if (hi - lo < 3) return null;
      return [lo, hi];
    };
    const y = side(lines.h, box.y0, box.y1, box.x0, box.x1), x = side(lines.v, box.x0, box.x1, box.y0, box.y1);
    return { x0: x ? x[0] : box.x0, x1: x ? x[1] : box.x1, y0: y ? y[0] : box.y0, y1: y ? y[1] : box.y1, hit: !!(x || y) };
  }
  /* 囲んだ範囲の中の罫線の間隔から、段数・目数を数える。戻り値 { rows, cols }（数えられなければ 0） */
  function countIn(lines, box) {
    const one = (ls, a0, a1, b0, b1) => {
      const span = b1 - b0, pos = ls.filter(l => l.p >= a0 - 3 && l.p <= a1 + 3 && Math.min(l.e, b1) - Math.max(l.s, b0) >= span * 0.6).map(l => l.p).sort((x, y) => x - y);
      const q = []; for (const p of pos) { if (q.length && p - q[q.length - 1] < 3) q[q.length - 1] = (q[q.length - 1] + p) / 2; else q.push(p); }
      const d = []; for (let i = 1; i < q.length; i++) d.push(q[i] - q[i - 1]); if (d.length < 2) return 0;
      const sd = d.slice().sort((x, y) => x - y), qq = sd[Math.floor(sd.length * 0.25)], small = sd.filter(x => x < qq * 1.5), med = small[small.length >> 1];
      const near1 = small.filter(x => Math.abs(x - med) <= Math.max(1.5, med * 0.12)), base = near1.reduce((a, b) => a + b, 0) / near1.length;
      return base >= 4 ? Math.max(1, Math.round((a1 - a0) / base)) : 0;
    };
    return { rows: one(lines.h, box.y0, box.y1, box.x0, box.x1), cols: one(lines.v, box.x0, box.x1, box.y0, box.y1) };
  }
  function detectGrid(src, photo) {
    const { c, s } = scaled(src, 1400), W = c.width, H = c.height;
    const L = lumOf(c.getContext('2d').getImageData(0, 0, W, H).data);
    const { binH, binV, t } = ridgeBins(L, W, H);
    const at = (x, y) => L[y * W + x];
    const h = lineSet(binH, W, H, true, photo), v = lineSet(binV, W, H, false, photo);
    if (!h || !v) return null;
    const all = [];
    // 罫線が途切れている段・目（「≈」で省略した部分など）で図を分ける
    const gapSplit = (A, B, binX, horizA) => {
      // A の各区間（段または目）で、B の線が横切っているか
      const nA = A.count, nB = B.count, out = []; let cur = null;
      for (let k = 0; k < nA; k++) {
        const p0 = A.a + k * (A.b - A.a) / nA, p1 = p0 + (A.b - A.a) / nA; let hit = 0, tot = 0;
        for (let j = 1; j < nB; j++) {
          const q = Math.round(B.a + j * (B.b - B.a) / nB); let on = 0, n = 0;
          for (let u = Math.round(p0 + (p1 - p0) * 0.25); u <= p1 - (p1 - p0) * 0.25; u++) {
            n++; let d = 0; for (let w = -1; w <= 1 && !d; w++) d = horizA ? binX[u * W + q + w] : binX[(q + w) * W + u]; on += d;
          }
          tot++; if (n && on / n >= 0.6) hit++;
        }
        const gap = tot >= 3 && hit / tot < 0.3;
        if (!gap) { if (!cur) { cur = { a: p0, b: p1, count: 0 }; out.push(cur); } cur.b = p1; cur.count++; } else cur = null;
      }
      return out;
    };
    for (const hb of h.blocks) for (const vb of v.blocks) {
      for (const hs0 of gapSplit(hb, vb, binV, true)) for (const vs0 of gapSplit(vb, hb, binH, false)) {
        // 同じ間隔で罫線が続いていれば、図の端を外へ広げる（凡例の括弧や破線で端の線が短く見えるとき）
        const hs = { ...hs0 }, vs = { ...vs0 };
        const cov = (pos, lo, hi, vert) => { const q = Math.round(pos); if (q < 2 || q >= (vert ? W : H) - 2) return 0; let on = 0, n = 0;
          for (let u = Math.round(lo); u <= hi; u++) { n++; let d = 0; for (let w = -1; w <= 1 && !d; w++) d = vert ? binV[u * W + q + w] : binH[(q + w) * W + u]; on += d; } return n ? on / n : 0; };
        // 2マス分の中身が色で塗られているか（白い紙の上の段番号などではないか）
        const filled = (p0, p1, lo, hi, vert) => { let d = 0, n = 0; const w = (p1 - p0) * 0.1;
          for (let u = Math.round(lo); u <= hi; u += 2) for (let t = Math.round(p0 + w); t <= p1 - w; t += 2) { const x = vert ? t : u, y = vert ? u : t; if (x < 0 || y < 0 || x >= W || y >= H) continue; n++; if (L[y * W + x] < 215) d++; }
          return n > 0 && d / n >= 0.4; };
        for (let side = 0; side < 4; side++) {
          for (let guard = 0; guard < 200; guard++) {
            const A = side < 2 ? vs : hs, B = side < 2 ? hs : vs, P = (A.b - A.a) / A.count, nx = side % 2 ? A.b + P : A.a - P;
            if (cov(nx, B.a, B.b, side < 2) < 0.75) {
              // 色の付いたマスでは中の罫線が薄い。1つ外にはっきりした枠線があれば、2マス分広げる
              const nx2 = side % 2 ? nx + P : nx - P;
              if (guard < 199 && cov(nx, B.a, B.b, side < 2) >= 0.1 && filled(side % 2 ? A.b : nx2, side % 2 ? nx2 : A.a, B.a, B.b, side < 2) && cov(nx2, B.a, B.b, side < 2) >= 0.9 && (side >= 2 || cov(side % 2 ? nx2 + P : nx2 - P, B.a, B.b, side < 2) < 0.3)) { if (side % 2) A.b = nx2; else A.a = nx2; A.count += 2; continue; }
              break;
            }
            if (side % 2) A.b = nx; else A.a = nx; A.count++;
          }
        }
        const g = { x0: vs.a / s, x1: vs.b / s, y0: hs.a / s, y1: hs.b / s, rows: hs.count, cols: vs.count };
        const asp = ((g.x1 - g.x0) / g.cols) / ((g.y1 - g.y0) / g.rows);
        if (g.x1 - g.x0 >= 20 && g.y1 - g.y0 >= 20 && g.rows >= 1 && g.cols >= 1 && asp > 0.45 && asp < 2.5) all.push(g);
      }
    }
    if (!all.length) return null;
    all.sort((a, b) => b.rows * b.cols - a.rows * a.cols);
    // 大きなマスの中に細かい表がある（ページ全体の方眼の上に編み図が載っている）ときは、細かい方を先に
    const pitch = q => Math.min((q.x1 - q.x0) / q.cols, (q.y1 - q.y0) / q.rows);
    for (let i = 1; i < all.length; i++) {
      const A = all[0], B = all[i];
      if (B.rows * B.cols >= 16 && pitch(B) < pitch(A) * 0.4 && B.x0 >= A.x0 - 4 && B.x1 <= A.x1 + 4 && B.y0 >= A.y0 - 4 && B.y1 <= A.y1 + 4) { all.splice(i, 1); all.unshift(B); i = 0; }
    }
    // 元の解像度で、罫線のいちばん濃い位置に端を合わせ直す（縮小した画像で探すと1画素ほどずれる）
    try { for (const q of all.slice(0, 6)) refine(src, q); } catch (e) {}
    { const seen = new Set(); for (let i = all.length - 1; i >= 0; i--) { const q = all[i], key = [q.x0, q.y0, q.rows, q.cols].map(Math.round).join(','); if (seen.has(key)) all.splice(i, 1); else seen.add(key); } }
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
    out.hom = h; return out;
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
    // 図全体での紙とインクの濃さの差。かすれやごみを記号と見なさないための目安
    const hs = Array.from(L.filter((_, i) => (i % 7) === 0)).sort((a, b) => a - b), inkL = hs[Math.floor(hs.length * 0.01)];
    const tD = Math.min(otsu(L), 180), dk = (x, y) => x >= 0 && y >= 0 && x < w && y < h && L[y * w + x] < tD;
    const cw = (g.x1 - g.x0) / g.cols, chh = (g.y1 - g.y0) / g.rows, ox = g.x0 - x0, oy = g.y0 - y0, out = [];
    // マスの地の色（中央付近の画素の中央値）。編み込み模様や、グレーの「目がない」マスを見分ける
    const fills = [], flat = [];
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
      const R = [], G = [], B = [];
      for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
        const x = Math.round(ox + (c + 0.22 + i * 0.112) * cw), y = Math.round(oy + (r + 0.22 + j * 0.112) * chh);
        if (x < 0 || y < 0 || x >= w || y >= h) continue; const k = (y * w + x) * 4; R.push(d[k]); G.push(d[k + 1]); B.push(d[k + 2]);
      }
      const md = a => { a.sort((u, v) => u - v); return a[a.length >> 1] || 255; };
      // 記号のインクを除くため、明るい方の半分の中央値にする
      const lum = R.map((_, k) => R[k] * 0.3 + G[k] * 0.59 + B[k] * 0.11), ord = lum.map((v, k) => k).sort((a, b) => lum[b] - lum[a]).slice(0, Math.max(1, Math.ceil(lum.length * 0.6)));
      fills.push([md(ord.map(k => R[k])), md(ord.map(k => G[k])), md(ord.map(k => B[k]))]);
      // 一様に塗られたマスか（線がたくさん描かれたマスは、色の判定に使わない）
      const lv = lum.slice().sort((a, b) => a - b), q1 = lv[Math.floor(lv.length * 0.15)], q9 = lv[Math.floor(lv.length * 0.9)];
      flat.push(q9 - q1 < 40);
    }
    const pal = palette(fills, g.cols, flat);
    // 小さな白黒画像にする（周りの明るさを基準に、濃いところを記号とみなす）
    function sample(sx, sy, ex, ey, W2, H2) {
      const buf = new Float32Array(W2 * H2), bw = (ex - sx) / W2, bh = (ey - sy) / H2;
      for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) {
        const ax = Math.floor(sx + i * bw), ay = Math.floor(sy + j * bh);
        buf[j * W2 + i] = area(ax, ay, Math.max(ax + 1, Math.floor(sx + (i + 1) * bw)), Math.max(ay + 1, Math.floor(sy + (j + 1) * bh)));
      }
      const sorted = Array.from(buf).sort((a, b) => a - b), bg = sorted[Math.floor(buf.length * 0.85)], mn = sorted[Math.floor(buf.length * 0.02)];
      // 濃さの差に合わせる：薄い・ぼやけた記号（低い解像度の写真など）も拾い、紙のざらつきは拾わない
      const con = bg - mn, thr = con < Math.max(14, (bg - inkL) * 0.3) ? -1 : bg - Math.min(Math.max(40, 0.35 * bg), Math.max(20, 0.45 * con)), bits = new Uint8Array(W2 * H2);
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
      // 端のすぐ近くは8割、少し内側（太い枠線やマス目のずれ）は端から端までほぼ切れずに続くものだけ
      const band = Math.round(N * 0.3);
      for (let j = 0; j < N; j++) {
        const edge = j <= 2 || j >= N - 3; if (!edge && j >= band && j < N - band) continue;
        let rs = 0, cs = 0, rr = 0, cr = 0, rb = 0, cb = 0;
        for (let i = 0; i < N; i++) { const a1 = bits[j * N + i], b1 = bits[i * N + j]; rs += a1; cs += b1; rr = a1 ? rr + 1 : 0; cr = b1 ? cr + 1 : 0; if (rr > rb) rb = rr; if (cr > cb) cb = cr; }
        if (edge ? rs >= N * 0.8 : rb >= N * 0.92) for (let i = 0; i < N; i++) bits[j * N + i] = 0;
        if (edge ? cs >= N * 0.8 : cb >= N * 0.92) for (let i = 0; i < N; i++) bits[i * N + j] = 0;
      }
      let cnt = 0, mx = 0, my = 0; for (let k = 0; k < N * N; k++) if (bits[k]) { cnt++; mx += k % N; my += (k / N) | 0; }
      let blank = cnt < N * N * 0.02;
      let nocell = false, al = bits;
      if (blank) {
        const xa = ox + (c + 0.2) * cw, xb = ox + (c + 0.8) * cw;
        nocell = hline(oy + r * chh, xa, xb) < 0.3 && hline(oy + (r + 1) * chh, xa, xb) < 0.3;
      } else {
        // マス目が少しずれていても比べられるよう、記号を中央に寄せる
        const dx = clampI(Math.round((N - 1) / 2 - mx / cnt), -7, 7), dy = clampI(Math.round((N - 1) / 2 - my / cnt), -7, 7);
        if (dx || dy) { al = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (bits[y * N + x]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N) al[ny * N + nx] = 1; } cnt = 0; for (const b of al) cnt += b; }
      }
      const fi = r * g.cols + c, fc = pal.cls[fi];
      out.push(Object.assign(normStroke(al), { raw: al, rawCnt: cnt, blank: blank || false, nocell, fc, fill: fills[fi] }));
    }
    // 灰色のマスの意味を決める：記号が描かれていれば強調の色付け、図の端からつながる無地なら「目がない」、それ以外は編み込みの色
    if (pal.gray >= 0) {
      const gi = []; out.forEach((f, i) => { if (f.fc === pal.gray) gi.push(i); });
      const inkFrac = gi.filter(i => !out[i].blank).length / Math.max(1, gi.length);
      if (inkFrac > 0.3) { for (const i of gi) out[i].fc = 1 - pal.gray; }
      else {
        const isG = new Uint8Array(out.length); for (const i of gi) isG[i] = 1;
        const seen = new Uint8Array(out.length); let edge = 0;
        for (const st of gi) {
          if (seen[st]) continue; const comp = [st]; seen[st] = 1; let touch = false;
          for (let q = 0; q < comp.length; q++) {
            const i = comp[q], r = Math.floor(i / g.cols), c = i % g.cols; if (c === 0 || c === g.cols - 1) touch = true;
            for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= g.rows || cc >= g.cols) continue; const j = rr * g.cols + cc; if (isG[j] && !seen[j]) { seen[j] = 1; comp.push(j); } }
          }
          if (touch) edge += comp.length;
        }
        if (edge >= gi.length * 0.6) { for (const i of gi) if (flat[i]) { out[i].blank = true; out[i].nocell = true; } }
        else pal.colorwork = true;
      }
      pal.gray = -1;
    }
    // 編み込み模様かどうか：薄い色で塗られ、記号も描かれているマスは「繰り返し範囲の色付け」などの強調。
    // 色のマスがごく少ないとき（一部だけ色付け）も編み込みとはみなさない
    if (pal.colorwork) {
      const K = pal.colors.length, cnt = new Array(K).fill(0), ink = new Array(K).fill(0);
      out.forEach(f => { cnt[f.fc]++; if (!f.blank) ink[f.fc]++; });
      const bgK = cnt.indexOf(Math.max(...cnt)), lumC = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
      let colored = 0; const hi = new Set();
      for (let k = 0; k < K; k++) { if (k === bgK) continue; if (lumC(pal.colors[k]) > 175 && ink[k] > cnt[k] * 0.3) hi.add(k); else colored += cnt[k]; }
      if (colored < out.length * 0.08) pal.colorwork = false;
      else for (const f of out) if (hi.has(f.fc)) f.fc = bgK;
    }
    if (!pal.colorwork) for (const f of out) f.fc = 0;
    out.palette = pal.colors; out.colorwork = pal.colorwork; out.grayFc = pal.gray;
    // 複数のマスにまたがる記号（交差編み・ノットなど）：線がマスの境目をまたいでいるか
    let tLoc = tD;
    const dkL = (x, y) => x >= 0 && y >= 0 && x < w && y < h && L[y * w + x] < tLoc;
    const through = (xa, xb, y) => { for (let x = xa; x <= xb; x++) { let ok = false; for (let dy = -2; dy <= 2; dy++) if (dkL(x, y + dy)) { ok = true; break; } if (!ok) return false; } return true; };
    const fl = i => { const f = fills[i]; return f[0] * 0.3 + f[1] * 0.59 + f[2] * 0.11; };
    out.cols = g.cols; out.spans = [];
    for (let r = 0; r < g.rows; r++) {
      const conn = [];
      for (let c = 0; c < g.cols - 1; c++) {
        const ia = r * g.cols + c, ib = ia + 1;
        if (out[ia].nocell || out[ib].nocell) { conn.push(false); continue; }
        tLoc = Math.min(tD, Math.min(fl(ia), fl(ib)) - 45);
        const xb = ox + (c + 1) * cw, gap = Math.max(0.05 * cw, 2), la = Math.round(xb - Math.max(0.15 * cw, gap + 2)), lb = Math.round(xb - gap), ra = Math.round(xb + gap), rb = Math.round(xb + Math.max(0.15 * cw, gap + 2));
        let ok = false;
        const my = Math.max(0.16 * chh, 5); for (let y = Math.round(oy + r * chh + my); y <= oy + (r + 1) * chh - my && !ok; y++) ok = through(la, lb, y) && through(ra, rb, y) && !through(Math.round(ox + c * cw + cw * 0.08), Math.round(ox + (c + 2) * cw - cw * 0.08), y); // 2マスの端から端まで続く横線は罫線（太い区切り線）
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
          // 交差の上下を見分けるための、細かい（3倍の）画像
          const hb = sample(ox + c * cw + cw * 0.04, oy + (r + 0.14) * chh, ox + (e + 1) * cw - cw * 0.04, oy + (r + 0.86) * chh, W2 * 3, H2 * 3);
          out.spans.push({ gi: r, c, len, i0, f: { bits, dil: dilateWH(bits, W2, H2), cnt, w: W2, h: H2, hi: { bits: hb, w: W2 * 3, h: H2 * 3, k: 3 } } });
        }
        c = e + 1;
      }
    }
    return out;
  }
  /* 地の色をまとめる。ほぼ1色なら編み込みではない。白と灰色だけなら、灰色は「目がない」マス */
  function palette(fills, cols, flat) {
    const cls = new Int32Array(fills.length), cen = [];
    const dd = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    fills.forEach((f, i) => {
      if (flat && !flat[i]) { cls[i] = -1; return; }
      let best = -1, bd = 48; cen.forEach((c, k) => { const x = dd(f, c.m); if (x < bd) { bd = x; best = k; } });
      if (best < 0) { best = cen.length; cen.push({ m: f.slice(), s: [0, 0, 0], n: 0 }); }
      const c = cen[best]; c.n++; for (let j = 0; j < 3; j++) { c.s[j] += f[j]; c.m[j] = c.s[j] / c.n; } cls[i] = best;
    });
    const n = fills.length, min = Math.max(2, n * 0.004);
    // ごく少ない色は、近い色に入れる（にじみ・線の写り込み）
    const keep = cen.map((c, k) => c.n >= min ? k : -1).filter(k => k >= 0);
    if (!keep.length) return { cls: new Int32Array(n), colors: [[255, 255, 255]], colorwork: false, gray: -1 };
    const map = new Map(); keep.forEach((k, j) => map.set(k, j));
    for (let i = 0; i < n; i++) { if (cls[i] >= 0 && map.has(cls[i])) { cls[i] = map.get(cls[i]); continue; } let best = 0, bd = 1e9; keep.forEach((k, j) => { const x = dd(fills[i], cen[k].m); if (x < bd) { bd = x; best = j; } }); cls[i] = best; }
    // 隣り合うマスで色がなだらかにしか変わらない2色は、照明のむらなので1色にまとめる
    let K = keep.length; const par = Array.from({ length: K }, (_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
    const lumF = f => f[0] * 0.3 + f[1] * 0.59 + f[2] * 0.11, pairs = new Map();
    for (let i = 0; i < n; i++) for (const j of [i + 1, i + cols]) {
      if (j >= n || (j === i + 1 && (i + 1) % cols === 0) || cls[i] === cls[j]) continue;
      const a = Math.min(cls[i], cls[j]), b = Math.max(cls[i], cls[j]), key = a * 1000 + b;
      if (!pairs.has(key)) pairs.set(key, []); pairs.get(key).push(Math.hypot(fills[i][0] - fills[j][0], fills[i][1] - fills[j][1], fills[i][2] - fills[j][2]));
    }
    for (const [key, l] of pairs) { l.sort((u, v) => u - v); if (l[l.length >> 1] < 22) par[find(key % 1000)] = find(Math.floor(key / 1000)); }
    const roots = [...new Set(keep.map((_, j) => find(j)))], rmap = new Map(roots.map((r, j) => [r, j]));
    for (let i = 0; i < n; i++) cls[i] = rmap.get(find(cls[i]));
    const sums = roots.map(() => [0, 0, 0, 0]); for (let i = 0; i < n; i++) { const q = sums[cls[i]]; q[0] += fills[i][0]; q[1] += fills[i][1]; q[2] += fills[i][2]; q[3]++; }
    const colors = sums.map(q => [0, 1, 2].map(j => Math.round(q[j] / q[3])));
    const lum = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, sat = c => Math.max(...c) - Math.min(...c);
    const white = c => lum(c) > 200 && sat(c) < 40, grayish = c => lum(c) >= 60 && lum(c) <= 215 && sat(c) < 30;
    let gray = -1;
    if (colors.length === 2) { const w = colors.findIndex(white), gr = colors.findIndex(grayish); if (w >= 0 && gr >= 0 && w !== gr) gray = gr; }
    const colorwork = colors.length >= 2 && gray < 0;
    return { cls, colors, colorwork, gray };
  }
  /* 線の太さをそろえる（細くしてから決まった太さに）。出版社ごとの線の太さの違いを吸収する */
  function thin(b) {
    const W2 = N, a = Uint8Array.from(b); let changed = true;
    const P = (x, y) => (x < 0 || y < 0 || x >= W2 || y >= W2) ? 0 : a[y * W2 + x];
    while (changed) {
      changed = false;
      for (let step = 0; step < 2; step++) {
        const del = [];
        for (let y = 0; y < W2; y++) for (let x = 0; x < W2; x++) {
          if (!a[y * W2 + x]) continue;
          const p2 = P(x, y - 1), p3 = P(x + 1, y - 1), p4 = P(x + 1, y), p5 = P(x + 1, y + 1), p6 = P(x, y + 1), p7 = P(x - 1, y + 1), p8 = P(x - 1, y), p9 = P(x - 1, y - 1);
          const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (B < 2 || B > 6) continue;
          const seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2]; let A = 0; for (let k = 0; k < 8; k++) if (!seq[k] && seq[k + 1]) A++;
          if (A !== 1) continue;
          if (step === 0 ? (p2 * p4 * p6 || p4 * p6 * p8) : (p2 * p4 * p8 || p2 * p6 * p8)) continue;
          del.push(y * W2 + x);
        }
        for (const k of del) a[k] = 0; if (del.length) changed = true;
      }
    }
    return a;
  }
  function normStroke(b) {
    let n = 0; for (const v of b) n += v; if (!n) return { bits: b, dil: dilate(b), cnt: 0 };
    let t = thin(b), cnt = 0; for (const v of t) cnt += v;
    // 2画素の太さの線は、細くすると丸ごと消えることがある。そのときは一度太らせてから細くする
    if (n >= 6 && cnt < Math.max(3, n * 0.15)) { const t2 = thin(dilate(b)); let c2 = 0; for (const v of t2) c2 += v; if (c2 > cnt) { t = t2; cnt = c2; } }
    return { bits: t, dil: dilate(t), cnt };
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
    // 細い線が1画素ずつずれていると、多数決で線が消える。そのときは仲間の中でいちばん典型的な1つを代表にする
    const cs = list.map(f => f.cnt || 0).sort((a, b) => a - b), med = cs[cs.length >> 1];
    if (list.length >= 2 && cnt < med * 0.5) {
      const pool = list.length > 40 ? list.filter((_, i) => i % Math.ceil(list.length / 40) === 0) : list;
      let best = pool[0], bd = 1e9;
      for (const f of pool) { if (!f.dil) continue; let d = 0; for (const g of pool) if (g.dil) d += dist2(f, g); if (d < bd) { bd = d; best = f; } }
      return { bits: best.bits, dil: best.dil || dilateWH(best.bits, W2, H2), cnt: best.cnt, w: W2, h: H2 };
    }
    return { bits, dil: dilateWH(bits, W2, H2), cnt, w: W2, h: H2 };
  }
  function mirror(f) {
    if (!f._m) { const W2 = f.w || N, H2 = f.h || N, b = new Uint8Array(W2 * H2); for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) b[y * W2 + x] = f.bits[y * W2 + W2 - 1 - x]; f._m = { bits: b, dil: dilateWH(b, W2, H2), cnt: f.cnt, w: W2, h: H2 }; }
    return f._m;
  }
  // 似ていても、左右反転した方がずっとよく合うなら別の記号（左上と右上など）
  // 1〜2画素ずらして比べる（段の高さの端数で、記号の位置が少しずれたとき）
  function shiftF(f, dx, dy) {
    const sh = a => { const o = new Uint8Array(N * N); for (let y = 0; y < N; y++) { const yy = y - dy; if (yy < 0 || yy >= N) continue; for (let x = 0; x < N; x++) { const xx = x - dx; if (xx >= 0 && xx < N && a[yy * N + xx]) o[y * N + x] = 1; } } return o; };
    return Object.assign({}, f, { bits: sh(f.bits), dil: sh(f.dil) });
  }
  function nearShift(f, rep, thr) {
    let best = near(f, rep, thr);
    if (!f.bits || f.bits.length !== N * N) return best;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx || dy) best = Math.min(best, near(f, shiftF(rep, dx, dy), thr));
    return best;
  }
  function near(f, rep, thr) {
    if (Math.max(f.cnt, rep.cnt) > 1.8 * Math.min(f.cnt, rep.cnt) + 4) return 1e9;
    // 塗りつぶした丸（伏せ目）と小さな点（英語の裏目）など、元の大きさがはっきり違うものは別
    if (f.rawCnt != null && rep.rawCnt != null && Math.max(f.rawCnt, rep.rawCnt) > 2.2 * Math.min(f.rawCnt, rep.rawCnt) + 6 && Math.abs(f.rawCnt - rep.rawCnt) > N * N * 0.08) return 1e9;
    const dd = dist2(f, rep); if (dd >= thr) return 1e9;
    if (dd > 0.015 && dist2(f, mirror(rep)) < dd * 0.5) return 1e9;
    return dd;
  }
  /* 似た記号をまとめる。戻り値：assign[マス] = まとまり番号、groups[] */
  function cluster(feats, thr) {
    const n = feats.length, assign = new Int32Array(n).fill(-1), reps = [];
    const blankG = new Map(); let noG = -1; const cw = !!feats.colorwork, fcOf = f => cw ? (f.fc || 0) : 0;
    for (let i = 0; i < n; i++) {
      const f = feats[i]; if (f.inSpan) continue;
      if (f.blank && f.nocell) { if (noG < 0) { noG = reps.length; reps.push({ blank: true }); } assign[i] = noG; continue; }
      if (f.blank) { const k = fcOf(f); if (!blankG.has(k)) { blankG.set(k, reps.length); reps.push({ blank: true }); } assign[i] = blankG.get(k); continue; }
      let best = -1, bd = 1e9;
      for (let g = 0; g < reps.length; g++) { if (reps[g].blank || reps[g].span || fcOf(reps[g].f) !== fcOf(f)) continue; const dd = near(f, reps[g].f, thr); if (dd < bd) { bd = dd; best = g; } }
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
      gs.forEach((G, g) => { if (!G || G.blank || G.span || !G.count || (cw && G.fc !== fcOf(feats[i]))) return; const dd = near(feats[i], G.p, thr * 1.2); if (dd < bd) { bd = dd; best = g; } });
      if (bd < thr * 1.2) assign[i] = best;
    }
    gs = build(feats, Array.from(assign));
    // 代表どうしがよく似たまとまりは1つにする（印刷のにじみで同じ記号が2つに分かれたとき）
    for (let pass = 0; pass < 3; pass++) {
      let merged = false;
      for (let a = 0; a < gs.length && !merged; a++) for (let b = a + 1; b < gs.length && !merged; b++) {
        const A = gs[a], B = gs[b]; if (!A || !B || !A.count || !B.count || A.blank || B.blank || A.span || B.span || A.fc !== B.fc) continue;
        if (nearShift(A.p, B.p, thr * 0.6) < thr * 0.6) { for (let i = 0; i < n; i++) if (assign[i] === b) assign[i] = a; merged = true; }
      }
      if (!merged) break; gs = build(feats, Array.from(assign));
    }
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
        const pp = protoF(l.map(s => s.f)); if (l[0].f.hi) { const hp = protoF(l.map(s => s.f.hi)); pp.hi = { bits: hp.bits, w: hp.w, h: hp.h, k: 3 }; }
        return { count: l.length, cells: m.length, span: l[0].len, rep: l[0].i0, p: pp };
      }
      const singles = m.filter(i => !feats[i].inSpan), f0 = feats[singles[0] ?? m[0]];
      const col = feats.colorwork && feats.palette ? feats.palette[f0.fc || 0] : null;
      let p = null;
      if (!f0.blank) { const l = singles.map(i => feats[i]); p = protoF(l); if (l[0].raw) { const rp = protoF(l.map(f => ({ bits: f.raw }))); p.raw = rp.bits; p.rawCnt = rp.cnt; } }
      return { count: singles.length, cells: singles.length, blank: f0.blank, nocell: f0.blank && f0.nocell, rep: singles[0] ?? m[0], p, fc: feats.colorwork ? (f0.fc || 0) : 0, color: col };
    });
  }
  /* 文字（「手の甲」など）や省略の波線が重なったマス：ほかに同じものがない小さなまとまりになる。
     図の繰り返し（横・縦の周期）で同じ位置にあるマスの多数決で、元の記号を推測して埋める。
     dims: ブロックごとの {off, rows, cols}。戻り値 { assign, groups, fixed }（直したマスの数） */
  function repair(feats, assign0, dims) {
    const assign = Array.from(assign0); let gs = build(feats, assign), total = 0;
    for (const G of gs) if (G && !G.blank) total += G.cells;
    const lim = Math.max(2, Math.floor(total * 0.004));
    const small = g => g >= 0 && gs[g] && !gs[g].blank && !gs[g].span && gs[g].count <= lim;
    const usable = i => i >= 0 && !feats[i].inSpan && assign[i] >= 0 && !small(assign[i]);
    let fixed = 0;
    for (const d of dims) {
      const { off, rows: R, cols: C } = d, at = (r, c) => off + r * C + c;
      const period = (horiz) => {
        const N = horiz ? C : R;
        for (let P = 2; P <= N / 2; P++) {
          let same = 0, tot = 0;
          for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
            const r2 = horiz ? r : r + P, c2 = horiz ? c + P : c; if (r2 >= R || c2 >= C) continue;
            const i = at(r, c), j = at(r2, c2); if (!usable(i) || !usable(j)) continue; tot++; if (assign[i] === assign[j]) same++;
          }
          if (tot >= 20 && same / tot >= 0.9) return P;
        }
        return 0;
      };
      const P = period(true), Q = period(false); if (!P && !Q) continue;
      const todo = [];
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const i = at(r, c); if (feats[i].inSpan || !small(assign[i])) continue;
        // 文字や波線は横に何マスも続く。1つだけぽつんとある珍しい記号（ボタン穴のかけ目など）は残す
        // 縦の省略の波線は、となりの列へゆれながら3マス以上続く
        const oddAt = (rr, cc) => rr >= 0 && cc >= 0 && rr < R && cc < C && !feats[at(rr, cc)].inSpan && small(assign[at(rr, cc)]);
        const vrun = () => { let n = 1; for (const dir of [-1, 1]) { let rr = r, cc = c; for (;;) { const nx = [cc, cc - 1, cc + 1].find(x => oddAt(rr + dir, x)); if (nx === undefined) break; rr += dir; cc = nx; n++; if (n >= 3) return n; } } return n; };
        if (!oddAt(r, c - 1) && !oddAt(r, c + 1) && vrun() < 3) continue;
        const votes = new Map(); let n = 0;
        const add = (rr, cc) => { if (rr < 0 || cc < 0 || rr >= R || cc >= C) return; const j = at(rr, cc); if (!usable(j)) return; n++; votes.set(assign[j], (votes.get(assign[j]) || 0) + 1); };
        for (let k = 1; k <= 3; k++) { if (P) { add(r, c - k * P); add(r, c + k * P); } if (Q) { add(r - k * Q, c); add(r + k * Q, c); } }
        let best = -1, bv = 0; for (const [g, v] of votes) if (v > bv) { bv = v; best = g; }
        if (best >= 0 && bv >= 2 && bv / n >= 0.7) todo.push([i, best]);
      }
      for (const [i, g] of todo) { assign[i] = g; fixed++; }
    }
    if (!fixed) return { assign: Array.from(assign0), groups: gs, fixed: 0 };
    gs = build(feats, assign);
    const order = gs.map((G, g) => g).filter(g => gs[g] && gs[g].count).sort((a, b) => gs[b].cells - gs[a].cells);
    const remap = new Map(); order.forEach((g, k) => remap.set(g, k));
    return { assign: assign.map(g => g < 0 ? g : remap.get(g)), groups: order.map(g => gs[g]), fixed };
  }
  /* ---- かぎ針の記号図（マス目のない往復編みの図）：段ごとに記号を切り出す ----
     box: 図の範囲（画像の座標）。戻り値 { rows: [{ y0, y1, items: [{ x0, x1, y0, y1, f }] }] }（rows は上から） */
  function crochetScan(src, box) {
    const bx0 = Math.max(0, Math.floor(box.x0)), by0 = Math.max(0, Math.floor(box.y0));
    const w = Math.min(src.width, Math.ceil(box.x1)) - bx0, h = Math.min(src.height, Math.ceil(box.y1)) - by0;
    if (w < 20 || h < 20) return { rows: [] };
    const d = src.getContext('2d').getImageData(bx0, by0, w, h).data, L = lumOf(d), t = Math.min(otsu(L), 200);
    // 色の線（配色の記号）も記号として拾う。薄い色の細い線も、紙の白さと比べて拾う
    const ls = Array.from(L.filter((_, i) => (i % 5) === 0)).sort((a, b) => a - b), paper = ls[Math.floor(ls.length * 0.9)];
    const ink = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { const r = d[i * 4], g = d[i * 4 + 1], b2 = d[i * 4 + 2], ch = Math.max(r, g, b2) - Math.min(r, g, b2); ink[i] = (L[i] < t || (ch > 30 && L[i] < paper - 12)) ? 1 : 0; }
    // 図の枠や区切りの長い線は消す
    for (let y = 0; y < h; y++) { let st = -1; for (let x = 0; x <= w; x++) { const on = x < w && ink[y * w + x]; if (on && st < 0) st = x; if (!on && st >= 0) { if (x - st > w * 0.3) for (let k = st; k < x; k++) ink[y * w + k] = 0; st = -1; } } }
    for (let x = 0; x < w; x++) { let st = -1; for (let y = 0; y <= h; y++) { const on = y < h && ink[y * w + x]; if (on && st < 0) st = y; if (!on && st >= 0) { if (y - st > h * 0.5) for (let k = st; k < y; k++) ink[k * w + x] = 0; st = -1; } } }
    // 段：横方向のインクの量で、記号が並ぶ帯を見つける
    const proj = new Int32Array(h); for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) n += ink[y * w + x]; proj[y] = n; }
    const thr = Math.max(2, w * 0.01), bands = []; let cur = null;
    for (let y = 0; y < h; y++) { if (proj[y] > thr) { if (cur && y - cur.y1 <= 2) cur.y1 = y; else { cur = { y0: y, y1: y }; bands.push(cur); } } }
    const okB = bands.filter(b => b.y1 - b.y0 >= 3);
    // 記号のかたまり（8方向につながった点）
    const lab = new Int32Array(w * h), q = new Int32Array(w * h), rows = [];
    let id = 0;
    for (const B of okB) {
      const comps = [];
      for (let y = B.y0; y <= B.y1; y++) for (let x = 0; x < w; x++) {
        const st = y * w + x; if (!ink[st] || lab[st]) continue; id++;
        let qh = 0, qt = 0; q[qt++] = st; lab[st] = id; const c = { x0: x, x1: x, y0: y, y1: y, n: 0, px: [] };
        while (qh < qt) {
          const pp = q[qh++], px = pp % w, py = (pp / w) | 0; c.n++; c.px.push(pp);
          if (px < c.x0) c.x0 = px; if (px > c.x1) c.x1 = px; if (py < c.y0) c.y0 = py; if (py > c.y1) c.y1 = py;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = px + dx, ny = py + dy; if (nx < 0 || ny < B.y0 || nx >= w || ny > B.y1) continue; const np = ny * w + nx; if (ink[np] && !lab[np]) { lab[np] = id; q[qt++] = np; } }
        }
        if (c.n >= 4) comps.push(c);
      }
      // 1つの記号が離れた線でできているとき（長編みの斜線など）は、横に重なるかたまりをまとめる
      comps.sort((a, b) => a.x0 - b.x0);
      const items = [];
      for (const c of comps) {
        const m = items[items.length - 1];
        const ov = m ? Math.min(m.x1, c.x1) - Math.max(m.x0, c.x0) : -1;
        if (m && ov >= Math.min(m.x1 - m.x0, c.x1 - c.x0) * 0.5) { m.x0 = Math.min(m.x0, c.x0); m.x1 = Math.max(m.x1, c.x1); m.y0 = Math.min(m.y0, c.y0); m.y1 = Math.max(m.y1, c.y1); m.n += c.n; m.px.push(...c.px); }
        else items.push(c);
      }
      const big = items.filter(c => c.n >= 6);
      if (!big.length) continue;
      const out = big.map(c => {
        const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1, sc = (N * 0.8) / Math.max(bw, bh), ox = (N - bw * sc) / 2, oy = (N - bh * sc) / 2, raw = new Uint8Array(N * N);
        for (const pp of c.px) { const px = pp % w, py = (pp / w) | 0; const X = Math.min(N - 1, Math.floor((px - c.x0) * sc + ox)), Y = Math.min(N - 1, Math.floor((py - c.y0) * sc + oy)); raw[Y * N + X] = 1;
          // 縮めたときに線が切れないよう、画素の大きさの分だけ塗る
          const X2 = Math.min(N - 1, Math.floor((px - c.x0 + 1) * sc + ox - 0.01)), Y2 = Math.min(N - 1, Math.floor((py - c.y0 + 1) * sc + oy - 0.01)); for (let yy = Y; yy <= Y2; yy++) for (let xx = X; xx <= X2; xx++) raw[yy * N + xx] = 1; }
        let rawCnt = 0; for (const v of raw) rawCnt += v;
        const f = normStroke(raw); f.raw = raw; f.rawCnt = rawCnt; f.pxw = bw; f.pxh = bh;
        return { x0: bx0 + c.x0, x1: bx0 + c.x1, y0: by0 + c.y0, y1: by0 + c.y1, f };
      });
      rows.push({ y0: by0 + B.y0, y1: by0 + B.y1, items: out });
    }
    return { rows };
  }
  /* かぎ針の記号を形と大きさでまとめる。戻り値 { assign: [段][目] = まとまり番号, groups } */
  function crochetCluster(rows, thr = 0.3) {
    const flat = []; rows.forEach((r, ri) => r.items.forEach((it, k) => flat.push({ ri, k, f: it.f })));
    const reps = [], asg = new Int32Array(flat.length);
    const sizeOk = (a, b) => Math.max(a.pxh, b.pxh) <= 1.5 * Math.min(a.pxh, b.pxh) + 2 && Math.max(a.pxw, b.pxw) <= 1.5 * Math.min(a.pxw, b.pxw) + 2;
    flat.forEach((x, i) => {
      let best = -1, bd = 1e9; reps.forEach((r, g) => { if (!sizeOk(x.f, r)) return; const dd = near(x.f, r, thr); if (dd < bd) { bd = dd; best = g; } });
      if (best >= 0 && bd < thr) asg[i] = best; else { asg[i] = reps.length; reps.push(x.f); }
    });
    const mem = reps.map(() => []); flat.forEach((x, i) => mem[asg[i]].push(i));
    const groups = mem.map(m => { const l = m.map(i => flat[i].f), p = protoF(l), rp = protoF(l.map(f => ({ bits: f.raw }))); p.raw = rp.bits; p.rawCnt = rp.cnt;
      return { count: m.length, cells: m.length, rep: m[0], p, pxw: l[0].pxw, pxh: l[0].pxh }; });
    // 印刷のにじみや色の違いで分かれた同じ記号を1つにする
    for (let pass = 0; pass < 4; pass++) {
      let merged = false;
      for (let a = 0; a < groups.length && !merged; a++) for (let b = a + 1; b < groups.length && !merged; b++) {
        const A = groups[a], B = groups[b]; if (!A.count || !B.count) continue;
        const ar = A.pxh / Math.max(1, A.pxw), br = B.pxh / Math.max(1, B.pxw); if (Math.max(ar, br) > 1.6 * Math.min(ar, br) + 0.3) continue;
        if (nearShift(A.p, B.p, thr * 0.8) < thr * 0.8) { for (let i = 0; i < asg.length; i++) if (asg[i] === b) asg[i] = a; mem[a].push(...mem[b]); mem[b] = [];
          const l = mem[a].map(i => flat[i].f), p = protoF(l), rp = protoF(l.map(f => ({ bits: f.raw }))); p.raw = rp.bits; p.rawCnt = rp.cnt; groups[a] = { ...A, count: mem[a].length, cells: mem[a].length, p }; groups[b] = { ...B, count: 0, cells: 0 }; merged = true; }
      }
      if (!merged) break;
    }
    // T字の記号（中長編み・長編み・長々編み）は、柱を横切る斜線の数で見分ける
    for (const G of groups) {
      if (!G.count) continue; const b = G.p.raw, rowsW = [];
      for (let y = 0; y < N; y++) { let a = -1, e = -1; for (let x = 0; x < N; x++) if (b[y * N + x]) { if (a < 0) a = x; e = x; } rowsW.push(a < 0 ? 0 : e - a + 1); }
      const ys = rowsW.map((v, y) => v ? y : -1).filter(y => y >= 0); if (ys.length < N * 0.5) continue;
      const top = ys[0], bot = ys[ys.length - 1], hgt = bot - top + 1, stem = Math.min(...rowsW.slice(top, bot + 1).filter(v => v > 0));
      if (rowsW[top] < stem * 3 || G.pxh < G.pxw * 1.6) continue;
      let n = 0, inR = false; for (let y = top + Math.ceil(hgt * 0.15); y <= bot - Math.ceil(hgt * 0.1); y++) { const wide = rowsW[y] >= stem + 2; if (wide && !inR) n++; inR = wide; }
      G.tSlash = n;
    }
    const order = groups.map((_, g) => g).filter(g => groups[g].count).sort((a, b) => groups[b].count - groups[a].count), remap = new Map(); order.forEach((g, k) => remap.set(g, k));
    const assign = rows.map(r => r.items.map(() => 0)); flat.forEach((x, i) => { assign[x.ri][x.k] = remap.get(asg[i]); });
    return { assign, groups: order.map(g => groups[g]) };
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
    if (f.hi) f = f.hi;
    const W = f.w, H = f.h, b = f.bits, K = f.k || 1, at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && b[y * W + x];
    const near = (x, y) => { for (let d = -K; d <= K; d++) if (at(x, y + d)) return true; return false; };
    const lineY = (L, x) => L.dir > 0 ? (H - 1) - (x - L.o) * L.sl : (x - L.o) * L.sl;
    const fit = dir => {
      let best = null;
      for (const k of [0.6, 0.8, 1, 1.25, 1.6, 2, 2.6]) {
        const sl = H / W * k;
        for (let o = -W * 3; o <= W * 3; o += 0.5 * K) {
          const L = { dir, sl, o }; let n = 0;
          for (let x = 0; x < W; x++) { const y = Math.round(lineY(L, x)); if (y >= 0 && y < H && at(x, y)) n++; }
          if (!best || n > best.n) best = { ...L, n };
        }
      }
      return best;
    };
    const U = fit(1), D = fit(-1);
    if (!U || !D || U.n < 4 * K || D.n < 4 * K) return { up: 0, down: 0 };
    // 交点：(H-1) - (x-oU)*sU = (x-oD)*sD
    const xi = ((H - 1) + U.o * U.sl + D.o * D.sl) / (U.sl + D.sl);
    // 交点のまわりで、線の上にインクがどれだけあるか（下に潜る線は交点の近くで途切れる）
    const d0 = Math.max(2, Math.round(W * 0.04)), d1 = Math.max(d0 + 4, Math.round(W * 0.16));
    const side = L => { let n = 0, t = 0; for (let d = d0; d <= d1; d++) for (const sx of [-1, 1]) { const x = Math.round(xi + sx * d), y = Math.round(lineY(L, x)); if (x < 0 || x >= W || y < 0 || y >= H) continue; t++; if (at(x, y) || at(x, y - 1) || at(x, y + 1)) n++; } return t ? n / t : 0; };
    // どちらの向きにも、途切れずに続くいちばん長い線の長さ（上に重なる線は途切れない）。縦の罫線は数えない
    const gcol = new Uint8Array(W); for (let x = 0; x < W; x++) { let n = 0; for (let y = 0; y < H; y++) n += b[y * W + x] ? 1 : 0; gcol[x] = n > H * 0.8 ? 1 : 0; }
    const runOf = dir => { let best = 0;
      for (const k of [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.25, 1.6, 2, 2.6]) { const sl = H / W * k;
        for (let o = -W * 3; o <= W * 3; o += 0.5 * K) { const L = { dir, sl, o }; let run = 0, gap = 0;
          for (let x = 0; x < W; x++) { if (gcol[x]) { if (run) run++; continue; }
            const y = Math.round(lineY(L, x));
            if (at(x, y)) { run += 1 + gap; gap = 0; if (run > best) best = run; } else if (run && gap < 2) gap++; else { run = 0; gap = 0; } } } }
      return best / W; };
    return { up: side(U), down: side(D), runUp: runOf(1), runDown: runOf(-1) };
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
  // 名前の推測用：大きさをそろえ、線の太さを3画素にそろえる
  const normT = b => { const q = norm(b); if (!q.cnt) return q; const t = dilate(thin(q.bits)); let cnt = 0; for (const v of t) cnt += v; return { bits: t, dil: dilate(t), cnt }; };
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
      res[d.k] = Object.assign(normT(bits), { rawN: norm(bits) });
    }
    // 英語式の形
    const en = {};
    for (const k of Object.keys(SYM.EN || {})) {
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SYM.svgEN(k, '#000', 9));
      try { await img.decode(); } catch (e) { continue; }
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      const D = x.getImageData(0, 0, c.width, c.height).data, bits = new Uint8Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0; for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 4; xx++) s += D[((j * 4 + yy) * c.width + i * 4 + xx) * 4]; bits[j * N + i] = s / 16 < 140 ? 1 : 0; }
      en[k] = Object.assign(normT(bits), { rawN: norm(bits) });
    }
    const alt = {};
    for (const k of Object.keys(SYM.ALT || {})) for (let i = 0; i < SYM.ALT[k].length; i++) {
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SYM.svgALT(k, i));
      try { await img.decode(); } catch (e) { continue; }
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      const D = x.getImageData(0, 0, c.width, c.height).data, bits = new Uint8Array(N * N);
      for (let j = 0; j < N; j++) for (let ii = 0; ii < N; ii++) { let s = 0; for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 4; xx++) s += D[((j * 4 + yy) * c.width + ii * 4 + xx) * 4]; bits[j * N + ii] = s / 16 < 140 ? 1 : 0; }
      (alt[k] = alt[k] || []).push(Object.assign(normT(bits), { rawN: norm(bits) }));
    }
    res.alt = alt; res.en = en; res.spanT = spanT; tpl = res; return res;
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
  function guess(group, craft, T, style) {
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
        const ru = t.runUp || 0, rd = t.runDown || 0;
        if (Math.max(t.up, t.down) < 0.45) group.crossSide = cab.includes('knot') ? 'knot' : null;
        // 線が何本もある交差（2目とび交差など）：途切れない線がはっきり長いほうが上
        else if (Math.max(ru, rd) > 0.4 && Math.max(ru, rd) >= Math.min(ru, rd) * 1.4) group.crossSide = rd > ru ? 'r' : 'l';
        else if (t.down - t.up >= 0.08) group.crossSide = 'r';
        else if (t.up - t.down >= 0.08) group.crossSide = 'l';
      }
      let order = cab;
      if (group.crossSide === 'knot') order = ['knot', ...cab.filter(k => k !== 'knot')];
      else if (group.crossSide) { const sd = group.crossSide, isX = k => SYM.D[k] && !SYM.D[k].dec && k !== 'knot'; order = [...cab.filter(k => isX(k) && k.endsWith(sd)), ...cab.filter(k => !(isX(k) && k.endsWith(sd)))]; }
      return [...order, 'cable', 'same', ...dec.map(x => x[1])].slice(0, Math.max(3, order.length));
    }
    const solid = solidRound(group.p.raw || group.p.bits), sc = [];
    // 塗りつぶした記号は細くすると形がなくなるので、元の形のまま比べる
    const p = solid ? norm(group.p.raw || group.p.bits) : normT(group.p.raw || group.p.bits);
    const en = style === 'en' && T.en ? T.en : null, rawFrac = (group.p.rawCnt || 0) / (N * N);
    const score = (t, k) => { t = solid && t.rawN ? t.rawN : t; let dd = dist2(p, t); if (dd > 0.05 && dist2(p, mirror(t)) < dd * 0.5) dd += 0.5; if (FILLED.has(k) && !solid) dd += 0.5; return dd; };
    // 上に横棒がある記号（裏目の〜）は、上の方に長い横線がないなら遠ざける
    const pb = p.bits || p, topBar = (() => { for (let y = 0; y < Math.round(N * 0.3); y++) { let run = 0, best = 0; for (let x = 0; x < N; x++) { run = pb[y * N + x] ? run + 1 : 0; if (run > best) best = run; } if (best >= N * 0.55) return true; } return false; })();
    for (const d of SYM.list(craft)) {
      if (!T[d.k] || d.span || d.k === 'same' || d.k === 'care' || d.k === 'cable') continue;
      let dd = score(T[d.k], d.k);
      for (const t of (T.alt && T.alt[d.k]) || []) dd = Math.min(dd, score(t, d.k));
      if (!topBar && d.body && d.body.startsWith('<path d="M18 11H82"/>')) dd += 0.1;
      if (en && en[d.k]) { let de = score(en[d.k], d.k === 'p' ? 'bo' : d.k); if (d.k === 'p' && solid) de = rawFrac < 0.12 ? de - 0.3 : de + 0.3; dd = Math.min(dd, de); }
      // 英語式では、小さな黒い点は裏目。大きな丸は伏せ目や玉編み
      if (en && solid && rawFrac < 0.12 && d.k !== 'p') dd += 0.2;
      sc.push([dd, d.k]);
    }
    sc.sort((a, b) => a[0] - b[0]);
    const out = sc.slice(0, 3).map(s => s[1]);
    out.d = sc.length ? sc[0][0] : 1; out.m = sc.length > 1 ? sc[1][0] - sc[0][0] : 1;
    return out;
  }
  /* まとまりの中で、ほかの仲間と形がはっきり違うマス（読み違いの疑い）。戻り値：マスの番号の配列 */
  function outliers(feats, assign, groups) {
    const out = [];
    groups.forEach((G, g) => {
      if (!G || !G.count || G.blank || G.span || !G.p || G.count < 3) return;
      const mem = []; assign.forEach((a, i) => { if (a === g && feats[i] && !feats[i].inSpan && !feats[i].blank && feats[i].bits) mem.push(i); });
      if (mem.length < 3) return;
      const ds = mem.map(i => [i, dist2(feats[i], G.p)]), sorted = ds.map(d => d[1]).sort((a, b) => a - b), med = sorted[sorted.length >> 1];
      const lim = Math.max(0.32, med * 3 + 0.12);
      for (const [i, d] of ds) if (d > lim) out.push(i);
    });
    return out;
  }
  function groupDist(a, b) {
    if (!!a.nocell !== !!b.nocell || (a.span || 0) !== (b.span || 0)) return 1;
    return a.blank || b.blank ? (a.blank && b.blank ? 0 : 1) : dist2(a.p, b.p);
  }

  // 覚えておく形（利用者が選び直した記号を、次の編み図で使う）
  function sig(group) {
    if (!group || !group.p || group.blank || group.nocell) return null;
    if (group.span) { const q = group.p; return q.w ? { span: group.span, w: q.w, h: q.h, bits: Array.from(q.bits) } : null; }
    const r = normT(group.p.raw || group.p.bits); return { span: 0, w: N, h: N, bits: Array.from(r.bits) };
  }
  function sigDist(a, b) {
    if (!a || !b || a.span !== b.span || a.w !== b.w || a.h !== b.h) return 1;
    const mk = s => { const bits = Uint8Array.from(s.bits); let cnt = 0; for (const v of bits) cnt += v; return { bits, dil: dilateWH(bits, s.w, s.h), cnt }; };
    const A = mk(a), B = mk(b); if (Math.max(A.cnt, B.cnt) > 1.8 * Math.min(A.cnt, B.cnt) + 4) return 1;
    return dist2(A, B);
  }
  return { outliers, dist2, lineMap, countIn, fitBox, crochetScan, crochetCluster, repair, rectify, sig, sigDist, deskew, skewAngle, crossTop, detectGrid, findCorners, warp, enhance, cellFeatures, cluster, regroup, consistent, templates, guess, groupDist, canvasOf, scaled, otsu, lumOf };
})();

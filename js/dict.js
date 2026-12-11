/* 記号辞書：名前・絵・裏段での置き換え先・注意文 */
window.SYM = (() => {
  const D = {};
  const BAR = '<path d="M18 11H82"/>';
  const sub = b => BAR + '<g transform="translate(18 24) scale(.64)">' + b + '</g>';
  function add(k, craft, n, body, o = {}) { D[k] = Object.assign({ k, craft, n, short: n, body, ws: k, alias: '' }, o); }

  // ---- 棒針 ----
  const kB = '<path d="M50 12V88"/>';
  const pB = '<path d="M14 50H86"/>';
  const tw = '<path d="M38 36C38 22 44 14 52 14C61 14 66 22 66 31C66 41 59 47 51 47C44 47 38 42 38 34V66C38 78 32 84 30 80C28 74 40 72 52 80C58 84 64 82 68 76"/>';
  const k2 = '<path d="M68 10L18 90M47 46L82 90"/>';
  const s2 = '<path d="M32 10L82 90M53 46L18 90"/>';
  const k3 = '<path d="M68 10L18 90M47 46L82 90M50 58V90"/>';
  const s3 = '<path d="M32 10L82 90M53 46L18 90M50 58V90"/>';
  const c3 = '<path d="M50 10V90M16 90L50 36L84 90"/>';
  const mr = '<path d="M40 90V12M40 58L76 22"/>';
  const ml = '<path d="M60 90V12M60 58L24 22"/>';
  const m1 = '<path d="M50 90V64M50 64C28 46 30 16 50 16C70 16 72 46 50 64"/>';
  const bo = '<circle cx="50" cy="50" r="17" fill="currentColor"/>';
  add('k', 'knit', '表目', kB, { short: '表', ws: 'p', alias: 'おもて メリヤス' });
  add('kb', 'knit', '表目（空白のマス）', '', { short: '表', ws: 'p', blank: true, alias: 'くうはく 空白 おもて' });
  add('p', 'knit', '裏目', pB, { short: '裏', ws: 'k', alias: 'うら' });
  add('pb', 'knit', '裏目（空白のマス）', '', { short: '裏', ws: 'k', blank: true, alias: 'くうはく 空白 うら' });
  add('ktbl', 'knit', 'ねじり目', tw, { short: 'ねじり目', ws: 'ptbl', alias: 'ねじり' });
  add('ptbl', 'knit', '裏目のねじり目', sub(tw), { short: '裏ねじり目', ws: 'ktbl', alias: 'うら ねじり' });
  add('yo', 'knit', 'かけ目', '<circle cx="50" cy="50" r="25"/>', { alias: 'かけめ ○' });
  add('k2tog', 'knit', '左上2目一度', k2, { ws: 'p2tog', alias: 'ひだりうえ 減目 2目一度' });
  add('ssk', 'knit', '右上2目一度', s2, { ws: 'ssp', alias: 'みぎうえ 減目 2目一度' });
  add('p2tog', 'knit', '裏目の左上2目一度', sub(k2), { short: '裏の左上2目一度', ws: 'k2tog', alias: 'うら ひだりうえ' });
  add('ssp', 'knit', '裏目の右上2目一度', sub(s2), { short: '裏の右上2目一度', ws: 'ssk', alias: 'うら みぎうえ' });
  add('k3tog', 'knit', '左上3目一度', k3, { ws: 'p3tog', alias: 'ひだりうえ 3目一度' });
  add('sssk', 'knit', '右上3目一度', s3, { ws: 'sssp', alias: 'みぎうえ 3目一度' });
  add('cdd', 'knit', '中上3目一度', c3, { ws: 'cddp', alias: 'なかうえ 3目一度' });
  add('p3tog', 'knit', '裏目の左上3目一度', sub(k3), { short: '裏の左上3目一度', ws: 'k3tog' });
  add('sssp', 'knit', '裏目の右上3目一度', sub(s3), { short: '裏の右上3目一度', ws: 'sssk' });
  add('cddp', 'knit', '裏目の中上3目一度', sub(c3), { short: '裏の中上3目一度', ws: 'cdd',
    note: '裏目の中上3目一度：右針に2目を入れ替えてから3目を裏目で一度に編みます。難しいときは編み図の説明も確認してください。' });
  add('m1r', 'knit', '右増し目', mr, { ws: 'm1rp', alias: 'みぎ 増し目' });
  add('m1l', 'knit', '左増し目', ml, { ws: 'm1lp', alias: 'ひだり 増し目' });
  add('m1rp', 'knit', '裏目の右増し目', sub(mr), { short: '裏の右増し目', ws: 'm1r' });
  add('m1lp', 'knit', '裏目の左増し目', sub(ml), { short: '裏の左増し目', ws: 'm1l' });
  add('m1', 'knit', 'ねじり増し目', m1, { ws: 'm1p', alias: 'ねじり 増し目' });
  add('m1p', 'knit', '裏目のねじり増し目', sub(m1), { short: '裏のねじり増し目', ws: 'm1' });
  add('bo', 'knit', '伏せ目', bo, { ws: 'bop', alias: 'ふせ 伏せ止め ●' });
  add('bop', 'knit', '裏目の伏せ目', sub(bo), { short: '裏の伏せ目', ws: 'bo' });
  add('sl', 'knit', 'すべり目', '<path d="M24 16L50 84L76 16"/>', {
    alias: 'すべり V', wsNote: 'すべり目：裏段では糸を手前（自分側）に置いて、編まずに右針へ移します。' });
  add('slf', 'knit', '浮き目', '<path d="M24 16L50 84L76 16M28 88H72"/>', {
    alias: 'うき', wsNote: '浮き目：裏段では糸を向こう側に置いて、編まずに右針へ移します。' });
  add('co', 'knit', '巻き目', '<path d="M50 90V64C50 46 74 40 70 24C66 10 42 14 42 28C42 42 60 48 60 64"/>', { alias: 'まき' });
  // 複数のマスにまたがる記号（span はマスの数）
  const CW = 'その交差編みが裏段にあります。編み図の説明を確認してください。';
  const X = (n, top) => {
    // 交差の絵：上に重なる線を通し、下になる線は途中で切る
    // 右上交差は「＼」の線が上（途切れない）、左上交差は「／」の線が上
    const a = top === 'r' ? 'M10 20L90 80' : 'M10 80L90 20', b = top === 'r' ? 'M10 80L40 58M60 42L90 20' : 'M10 20L40 42M60 58L90 80';
    return '<path d="' + a + ' ' + b + '"/>' + (n ? '<text x="50" y="97" font-size="22" text-anchor="middle" fill="currentColor" stroke="none">' + n + '</text>' : '');
  };
  const spans = [
    ['c1r', '右上1目交差（下側裏目）', 2, 'r', '1目'], ['c1l', '左上1目交差（下側裏目）', 2, 'l', '1目'],
    ['c21r', '右上2目と1目の交差（下側裏目）', 3, 'r', '2・1'], ['c21l', '左上2目と1目の交差（下側裏目）', 3, 'l', '2・1'],
    ['c2r', '右上2目交差', 4, 'r', '2目'], ['c2l', '左上2目交差', 4, 'l', '2目'],
    ['ct2r', '右上の2目とび交差（間裏1目）', 5, 'r', 'とび'], ['ct2l', '左上の2目とび交差（間裏1目）', 5, 'l', 'とび'],
    ['c3r', '右上3目交差', 6, 'r', '3目'], ['c3l', '左上3目交差', 6, 'l', '3目']];
  for (const [k, n, len, t, lab] of spans) add(k, 'knit', n, X(lab, t), { span: len, alias: 'こうさ ケーブル なわ ' + (t === 'r' ? 'みぎうえ' : 'ひだりうえ'), wsNote: CW });
  add('knot', 'knit', '左目に通すノット', '<path d="M14 30V76H86M86 30C96 40 96 66 86 76"/><circle cx="50" cy="52" r="9"/>', { span: 3, alias: 'のっと' });
  /* 2目一度・3目一度を2〜3マスにまたがって描く書き方（vb は絵の横幅） */
  const W2 = { k: 'M51 10L13 82M33 46L150 86', b: 'M28 80H64' };
  const W3 = { k: 'M70 10L18 82M44 46L250 86M150 66V88', b: 'M36 80H84' };
  const flipX = (d, w) => d.replace(/([ML])(\d+(?:\.\d+)?) /g, (m, c, x) => c + (w - x) + ' ').replace(/H(\d+)/g, (m, x) => 'H' + (w - x));
  const wide = [
    ['k2tog_w', '左上2目一度', 2, W2.k, '', 'p2tog_w', 'k2tog'], ['ssk_w', '右上2目一度', 2, flipX(W2.k, 200), '', 'ssp_w', 'ssk'],
    ['p2tog_w', '裏目の左上2目一度', 2, W2.k, W2.b, 'k2tog_w', 'p2tog'], ['ssp_w', '裏目の右上2目一度', 2, flipX(W2.k, 200), flipX(W2.b, 200), 'ssk_w', 'ssp'],
    ['k3tog_w', '左上3目一度', 3, W3.k, '', 'p3tog_w', 'k3tog'], ['sssk_w', '右上3目一度', 3, flipX(W3.k, 300), '', 'sssp_w', 'sssk'],
    ['p3tog_w', '裏目の左上3目一度', 3, W3.k, W3.b, 'k3tog_w', 'p3tog'], ['sssp_w', '裏目の右上3目一度', 3, flipX(W3.k, 300), flipX(W3.b, 300), 'sssk_w', 'sssp']];
  for (const [k, n, len, d, bar, ws, base] of wide)
    add(k, 'knit', n, '<path d="' + d + (bar ? ' ' + bar : '') + '"/>', { span: len, vb: len * 100, dec: true, ws, short: (D[base] && D[base].short) || n, alias: '減目 2目一度 3目一度 ' + n });
  add('kbob', 'knit', '玉編み（棒針）', '<circle cx="50" cy="50" r="24" fill="currentColor"/>', { short: '玉編み', alias: 'たま ボッブル ●' });
  add('cable', 'knit', '交差編み（の一部）', '<path d="M14 82C40 82 60 18 86 18M14 18C30 18 40 34 45 43M55 57C60 66 70 82 86 82"/>', {
    alias: 'こうさ ケーブル なわ', wsNote: '交差編みが裏段にあります。編み図の説明を確認してください。' });

  // ---- かぎ針 ----
  const T = '<path d="M28 14H72M50 14V88"/>';
  const dc = '<path d="M28 12H72M50 12V88M38 58L62 44"/>';
  const sc = '<path d="M28 28L72 72M72 28L28 72"/>';
  const hookF = 'C50 96 70 96 70 80', hookB = 'C50 96 30 96 30 80';
  add('ch', 'crochet', 'くさり編み', '<ellipse cx="50" cy="50" rx="27" ry="14"/>', { short: 'くさり', alias: 'くさり 鎖' });
  add('sc', 'crochet', '細編み', sc, { short: '細編み', alias: 'こまあみ ×' });
  add('hdc', 'crochet', '中長編み', T, { alias: 'ちゅうなが T' });
  add('dc', 'crochet', '長編み', dc, { alias: 'ながあみ' });
  add('tr', 'crochet', '長々編み', '<path d="M28 10H72M50 10V90M38 50L62 36M38 70L62 56"/>', { alias: 'ながなが' });
  add('slst', 'crochet', '引き抜き編み', '<ellipse cx="50" cy="50" rx="17" ry="11" fill="currentColor"/>', { short: '引き抜き', alias: 'ひきぬき' });
  add('fpdc', 'crochet', '表引き上げ長編み', '<path d="M28 12H72M50 12V76' + hookF + 'M38 50L62 36"/>', { ws: 'bpdc', alias: 'おもて ひきあげ' });
  add('bpdc', 'crochet', '裏引き上げ長編み', '<path d="M28 12H72M50 12V76' + hookB + 'M38 50L62 36"/>', { ws: 'fpdc', alias: 'うら ひきあげ' });
  add('fphdc', 'crochet', '表引き上げ中長編み', '<path d="M28 14H72M50 14V76' + hookF + '"/>', { ws: 'bphdc', alias: 'おもて ひきあげ' });
  add('bphdc', 'crochet', '裏引き上げ中長編み', '<path d="M28 14H72M50 14V76' + hookB + '"/>', { ws: 'fphdc', alias: 'うら ひきあげ' });
  add('fpsc', 'crochet', '表引き上げ細編み', '<path d="M30 16L68 54M68 16L30 54M50 60V72' + 'C50 92 70 92 70 78' + '"/>', { ws: 'bpsc', alias: 'おもて ひきあげ' });
  add('bpsc', 'crochet', '裏引き上げ細編み', '<path d="M30 16L68 54M68 16L30 54M50 60V72' + 'C50 92 30 92 30 78' + '"/>', { ws: 'fpsc', alias: 'うら ひきあげ' });
  add('blo', 'crochet', 'すじ編み・うね編み（向こう半目）', '<path d="M30 18L70 58M70 18L30 58M22 76Q50 94 78 76"/>', {
    short: 'すじ編み', ws: 'flo', alias: 'すじ うね 半目' });
  add('flo', 'crochet', '手前半目を拾う細編み', '<path d="M30 18L70 58M70 18L30 58M22 88Q50 70 78 88"/>', {
    short: '手前半目の細編み', ws: 'blo', alias: 'てまえ 半目' });
  add('pc', 'crochet', 'パプコーン編み', '<ellipse cx="50" cy="46" rx="17" ry="27"/><path d="M50 73V92"/>', { ws: 'pcb', alias: 'ぱぷこーん' });
  add('pcb', 'crochet', '裏側に引き出すパプコーン編み', sub('<ellipse cx="50" cy="46" rx="17" ry="27"/><path d="M50 73V92"/>'), {
    short: '裏パプコーン', ws: 'pc', note: '裏段のパプコーン編み：最後の目を裏側（向こう側）へ引き出して、玉が表に出るようにします。' });
  add('bob', 'crochet', '玉編み', '<ellipse cx="50" cy="46" rx="16" ry="27" fill="currentColor"/><path d="M50 73V92"/>', { alias: 'たま' });
  add('loop', 'crochet', 'リング編み', '<path d="M30 18L70 58M70 18L30 58M50 62C24 96 76 96 50 62"/>', {
    alias: 'りんぐ', rsNote: 'リング編みは裏を見て編む目です。表段にあるときは編み図の説明を確認してください。' });
  add('inc', 'crochet', '増し目（2目編み入れる）', '<path d="M24 24L40 40M40 24L24 40M60 24L76 40M76 24L60 40M34 52L50 86L66 52"/>', { short: '増し目', alias: 'ふやし' });
  add('dec', 'crochet', '2目一度（減目）', '<path d="M24 60L40 76M40 60L24 76M60 60L76 76M76 60L60 76M34 48L50 14L66 48"/>', { short: '2目一度', alias: 'へらし' });
  add('cblank', 'crochet', '空白（方眼の空き）', '', { short: '空き', blank: true, alias: 'くうはく 方眼' });

  // ---- 共通 ----
  add('none', 'any', '目がない（グレーのマス）', '<path d="M14 86L86 14M14 50L50 14M50 86L86 50" stroke-width="5"/>', {
    short: '', skip: true, alias: 'ノット グレー なし' });
  add('same', 'any', 'その他（そのまま表示）', '<path d="M38 36C38 22 62 22 62 36C62 48 50 48 50 60M50 74V76"/>', { short: '図の記号', alias: 'そのほか' });
  add('care', 'any', 'その他（注意して編む）', '<path d="M50 18V58M50 74V78"/>', {
    short: '注意の目', alias: 'ちゅうい とくしゅ', note: '特殊な記号があります。編み図の説明を確認してください。' });

  const svg = (k, color = '#111', sw = 7) => {
    const d = D[k];
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + ((d && d.vb) || 100) + ' 100" style="color:' + color + '" fill="none" stroke="currentColor" stroke-width="' + sw +
      '" stroke-linecap="round" stroke-linejoin="round">' + (d ? d.body : '') + '</svg>';
  };
  const list = craft => Object.values(D).filter(d => d.craft === craft || d.craft === 'any');
  const ws = k => (D[k] && D[k].ws) || k;
  // 英語の編み図でよく使う形（名前の推測にだけ使う）。裏目は点、2目一度は斜め線1本など
  const EN = {
    p: '<circle cx="50" cy="50" r="10" fill="currentColor"/>',
    k2tog: '<path d="M24 82L76 18"/>',
    ssk: '<path d="M24 18L76 82"/>',
    cdd: '<path d="M18 80L50 22L82 80"/>',
    m1: '<path d="M24 78V26L50 58L76 26V78"/>',
    bo: '<path d="M24 50H76" stroke-width="16"/>'
  };
  const svgEN = (k, color = '#111', sw = 7) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="color:' + color + '" fill="none" stroke="currentColor" stroke-width="' + sw +
    '" stroke-linecap="round" stroke-linejoin="round">' + EN[k] + '</svg>';
  // 出版社によって形が違う記号の、別の描き方（名前の推測にだけ使う）
  const ALT = {
    ktbl: ['<path d="M32 82C44 68 58 46 58 28C58 16 52 12 47 15C40 20 42 48 52 68C57 79 63 85 72 80"/>']
  };
  ALT.ptbl = ALT.ktbl.map(b => BAR + '<g transform="translate(18 24) scale(.64)">' + b + '</g>');
  const svgALT = (k, i) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="#000" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">' + ALT[k][i] + '</svg>';
  /* 目数：記号ごとに［使う目数, できる目数］（マス数あたりではなく記号1つあたり）。null は「マス数のまま」 */
  const ST = { yo: [0, 1], m1r: [0, 1], m1l: [0, 1], m1rp: [0, 1], m1lp: [0, 1], m1: [0, 1], m1p: [0, 1],
    k2tog: [2, 1], ssk: [2, 1], p2tog: [2, 1], ssp: [2, 1], k3tog: [3, 1], sssk: [3, 1], cdd: [3, 1], p3tog: [3, 1], sssp: [3, 1], cddp: [3, 1] };
  for (const k in D) { const d = D[k]; if (d.craft !== 'knit') continue; d.st = ST[k] || (d.skip ? [0, 0] : d.dec ? [d.span || 2, 1] : null); }
  return { D, svg, list, ws, EN, svgEN, ALT, svgALT };
})();

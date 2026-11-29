// RAY ARASI — karayolu 41–100 ayarı (tarayıcısız): örnek çözüm hangi trafik yoğunluğuna kadar 3 yıldızla kazanıyor,
// düz deneme (her kesişim kavşak, tek yön / otoyol yok) kaybediyor mu? Çıktı: bölüm başına önerilen spawn.
// Kullanım: node test/kent-ayar.cjs 41,42      (ya da: node test/kent-ayar.cjs hepsi)
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = path.join(__dirname, '..', 'js') + path.sep;
const ctx = { console, Math, JSON, setTimeout: () => 0, clearTimeout: () => 0, performance: require('perf_hooks').performance, navigator: { userAgent: 'node', maxTouchPoints: 0 } };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
const fake2d = () => new Proxy({}, { get(t, k) { if (k in t) return t[k]; if (k === 'measureText') return () => ({ width: 10 }); if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }); if (/^create/.test(k)) return () => ({ addColorStop() {} }); return () => {}; }, set(t, k, v) { t[k] = v; return true; } });
const el = () => ({ style: {}, width: 64, height: 64, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, querySelector: () => el(), querySelectorAll: () => [], getContext: () => fake2d(), setAttribute() {}, appendChild() {}, dataset: {} });
ctx.document = { createElement: el, getElementById: el, querySelector: el, querySelectorAll: () => [], addEventListener() {}, body: el(), documentElement: el() };
ctx.localStorage = { getItem: (k) => (k === 'rayarasi.dil' ? '"tr"' : null), setItem() {} };
ctx.location = { search: '' };
ctx.matchMedia = () => ({ matches: false, addEventListener() {} });
vm.createContext(ctx);
for (const f of ['vendor/three.min.js', 'core.js', 'dil.js', 'en-arayuz.js', 'en-bolum.js', 'en-atolye.js', 'en-bolumler.js', 'models.js', 'lv-data.js', 'lv-net.js', 'lv-kent.js', 'lv-sim.js', 'lv-game.js']) vm.runInContext(fs.readFileSync(R + f, 'utf8'), ctx, { filename: f });
const LV = ctx.RA.LV;

// köprüsüz (hepsi kavşak / makas) denemede kaybedilmesi gereken bölümler: köprü burada gerçekten gerekir
const KUR = (level, def) => ({ level, mode: def.mode, tx: LV.TXT[def.mode], strokes: [], choices: {}, plans: [], nextId: 1, undoStack: [], running: false, view: { buildRoads() {}, sweep() {}, kiss() {}, spots() {}, plans() {}, hint() {}, preview() {}, pop() {} }, hud() {}, toast() {}, flash() {}, onDeliver() {}, onEnd() {}, onAmb() {}, onAmbVar() {}, onAksam() {}, scene: { add() {}, remove() {} } });
function play(id, opt) {
  opt = opt || {};
  const def = Object.assign({}, LV.find(id), opt.spawn ? { spawn: opt.spawn } : null, opt.budget ? { budget: opt.budget } : null);
  // opt.sil: çözümden çıkarılacak öğe (ör. 'round' → döner kavşaklar ışıklı kalır, 'ow' / 'hw' → tek yön / otoyol yok)
  if (opt.sil) def.solution = def.solution.filter((q) => !(q[0] === 'set' && q[2] === opt.sil) && !(opt.sil === 'otobus' && q[0] === 'otobus')).map((q) => (q[2] && typeof q[2] === 'object' && (opt.sil === 'ow' || opt.sil === 'hw') ? [q[0], q[1], Object.assign({}, q[2], { [opt.sil]: false })] : q));
  LV.setMode(def.mode); LV.setBoard(def.board ? def.board[0] : 20, def.board ? def.board[1] : 32);
  const level = LV.prep(def);
  const g = Object.create(LV.Game.prototype);
  Object.assign(g, KUR(level, def));
  g.sim = new LV.Sim(g); g.net = LV.buildNet(level, [], {}); g.sim.setup(level, g.net);
  let rejected = 0; const add = g.addStroke.bind(g); g.addStroke = (...q) => { const r = add(...q); if (!r) rejected++; return r; };
  g.playSolution(!!opt.naive); g.sim.setNet(g.net);
  for (let t = 0; t < 600 && !g.sim.ended; t += 1 / 60) g.sim.update(1 / 60);
  const u = g.net.usage, st = g.sim.stats;
  const stars = g.sim.ended === 'win' ? Math.max(1, 1 + (u.len <= def.star2 + 0.01 ? 1 : 0) + (st.peak <= 3 ? 1 : 0) - (st.ambLate ? 1 : 0)) : 0;
  const sets = level.solution.filter((q) => q[0] === 'set').length, ow = g.strokes.filter((s) => s.ow).length, hw = g.strokes.filter((s) => s.hw).length;
  const rn = g.net.nodes.filter((n) => n.round).length, br = u.bridges, tn = u.tunnels;
  return { ended: g.sim.ended, del: st.delivered, goal: def.goal, peak: st.peak, len: Math.round(u.len), budget: def.budget, star2: def.star2, rejected, stars, t: Math.round(g.sim.t), sets, ow, hw, rn, br, tn, amb: st.ambOk + '/' + st.ambLate };
}
const arg = process.argv[2] || 'hepsi', mod = process.argv[3] || 'bak';
const ids = arg === 'hepsi' ? LV.KENT.map((k) => k.id) : arg.split(',').map(Number);
for (const id of ids) {
  const L = LV.find(id);
  if (mod === 'bak') {
    const a = play(id), b = play(id, { naive: true });
    console.log(id, L.name, JSON.stringify(a), '| düz:', b.ended, b.del + '/' + b.goal, 'rej', b.rejected);
  } else if (mod === 'sik') {
    // tek evin araç sıklığını tara: otobüslü / otobüssüz sonuç
    const def = LV.find(id);
    for (const ev of (process.argv[4] || '0.7,0.8,0.9,1.0,1.1,1.2,1.35').split(',').map(Number)) { def.houses[0].every = ev; const a = play(id), b = play(id, { sil: 'otobus' }); console.log(id, 'every', ev, 'otobüslü:', a.ended, a.stars + '★ peak ' + a.peak, '| otobüssüz:', b.ended, b.del + '/' + b.goal, b.stars + '★'); }
  } else if (mod === 'para') {
    const def = LV.find(id); LV.setMode('road'); LV.setBoard(def.board[0], def.board[1]); const level = LV.prep(def); const g = Object.create(LV.Game.prototype); Object.assign(g, KUR(level, def));
    g.sim = new LV.Sim(g); g.net = LV.buildNet(level, [], {}); g.sim.setup(level, g.net);
    console.log('para', JSON.stringify(level.para), 'adım', level.solution.length);
    const add = g.addStroke.bind(g); let n = 0; g.addStroke = (...q) => { const r = add(...q); n++; if (!r || n < 4) console.log('adım', n, r ? 'tamam' : 'red: ' + (g.lastFail && g.lastFail.msg), 'harcanan', g.net.usage.para, 'bütçe', level.paraButce, 'kazanç', g.sim.stats.kazanc, 't', g.sim.t.toFixed(1), 'bekleyen', g.sim.houses.map((h) => h.pending).join(','), 'araç', g.sim.cars.length); return r; };
    g.playSolution(false);
    for (const c of g.sim.cars) console.log('araç', c.seg.kind, c.seg.kind === 'turn' ? 'düğüm ' + c.seg.node.kind + ' ctl ' + !!c.seg.node.ctl : 'şerit', 's', c.s.toFixed(2), '/', c.seg.len.toFixed(2), 'v', c.v.toFixed(2), 'idx', c.idx, '/', c.segs.length, 'sonraki', c.segs[c.idx + 1] && c.segs[c.idx + 1].kind, c.segs[c.idx + 1] && c.segs[c.idx + 1].node && c.segs[c.idx + 1].node.kind, 'cleared', c.cleared);
    console.log('ctl', [...g.sim.ctl.values()].map((q) => q.cur + '/' + q.n.phases.length + ' clearing ' + q.clearing).join(' | '), 'crossings', JSON.stringify(g.net.crossings.map((c) => c.type)));
  } else if (mod === 'hat') {
    const def = LV.find(id); console.log(JSON.stringify(def.solution), def.otobus, JSON.stringify(def.houses));
    LV.setMode('road'); LV.setBoard(def.board[0], def.board[1]); const level = LV.prep(def); const g = Object.create(LV.Game.prototype); Object.assign(g, KUR(level, def));
    g.sim = new LV.Sim(g); g.net = LV.buildNet(level, [], {}); g.sim.setup(level, g.net); g.playSolution(false);
    console.log('hatlar', JSON.stringify(g.net.hatlar), 'choices', JSON.stringify(g.choices), 'keys', JSON.stringify(level.blds.map((b) => b.key + ':' + b.kind)));
  } else if (mod === 'tekyon') {
    // tek yönlü ve çift yönlü çözümün en kalabalık evi (aynı trafik)
    const a = play(id), b = play(id, { sil: 'ow', budget: 9999 });
    console.log(id, 'tek yön:', a.ended, a.stars + '★ peak ' + a.peak, '| çift yön:', b.ended, b.stars + '★ peak ' + b.peak);
  } else if (mod === 'deney') {
    // ışıklı ve döner kavşakla kazanma sınırı (en yoğun trafik) karşılaştırması
    const sinir = (o) => { let lo = 0.8, hi = 8; if (play(id, Object.assign({ spawn: hi }, o)).ended !== 'win') return 99; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (play(id, Object.assign({ spawn: m }, o)).ended === 'win') hi = m; else lo = m; } return Math.round(hi * 100) / 100; };
    const s3 = (o) => { let lo = 0.8, hi = 8; if (play(id, Object.assign({ spawn: hi }, o)).stars < 3) return 99; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (play(id, Object.assign({ spawn: m }, o)).stars >= 3) hi = m; else lo = m; } return Math.round(hi * 100) / 100; };
    console.log(id, 'döner: kazanma', sinir({}), '3★', s3({}), '| ışıklı: kazanma', sinir({ sil: 'round' }), '3★', s3({ sil: 'round' }));
  } else if (mod === 'ayar3') {
    // öğret → pekiştir: s3 = çözümün 3★ sınırı; bölümdeki her yenilik (döner kavşak, otoyol) çıkarılınca
    // öğretme bölümünde kazanılamasın (vw), pekiştirmede 3. yıldız alınamasın (v3). Küçük spawn = yoğun trafik.
    const lim = (o, kosul) => { let lo = 0.8, hi = 8; if (!kosul(play(id, Object.assign({ spawn: hi }, o)))) return 99; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (kosul(play(id, Object.assign({ spawn: m }, o)))) hi = m; else lo = m; } return hi; };
    const yildiz3 = (r) => r.stars >= 3, kazan = (r) => r.ended === 'win';
    const K = LV.KENT.find((q) => q.id === id), oz = [].concat(K.doner ? ['round'] : [], K.otoyol ? ['hw'] : [], K.otobus ? ['otobus'] : []);
    const ogret = K.yeni === 'round' || K.yeni === 'highway' || K.yeni === 'otobus';
    const s3 = lim({}, yildiz3);
    let U = 99, not = '';
    const yeniOz = { round: 'round', highway: 'hw', otobus: 'otobus' }[K.yeni];
    for (const f of oz) { const v = ogret && f === yeniOz ? lim({ sil: f }, kazan) : lim({ sil: f }, yildiz3); not += f + ':' + Math.round(v * 100) / 100 + ' '; U = Math.min(U, v); }
    let sp, etki = U < 90 && U - 0.12 > s3 * 1.05;
    if (etki) sp = Math.max(s3 * 1.05, Math.min(s3 * 1.12, U - 0.12)); else sp = s3 * 1.12;
    sp = Math.round(sp * 10) / 10;
    let a = play(id, { spawn: sp });
    for (let k = 0; k < 6 && a.stars < 3; k++) { sp = Math.round((sp + 0.1) * 10) / 10; a = play(id, { spawn: sp }); }
    const b = play(id, { spawn: sp, naive: true });
    const vs = oz.map((f) => { const r = play(id, { spawn: sp, sil: f }); return f + '→' + r.ended + ' ' + r.stars + '★'; }).join(' ');
    console.log(JSON.stringify({ id, s3: Math.round(s3 * 100) / 100, sinirlar: not.trim(), spawn: sp, etki, cozum: a.ended + ' ' + a.stars + '★ peak ' + a.peak, ozelliksiz: vs, duz: b.ended + ' ' + b.del + '/' + b.goal + ' rej ' + b.rejected, zor: b.ended !== 'win' }));
  } else if (mod === 'ayar2') {
    // 1. turun 3★ sınırı (s3) + düz denemenin kazanabildiği en yoğun trafik (sn): mümkünse araya koy (düz kaybetsin)
    const s3 = JSON.parse(require('fs').readFileSync(process.argv[4], 'utf8').trim().split('\n').map((l) => JSON.parse(l)).find((q) => q.id === id) ? JSON.stringify(require('fs').readFileSync(process.argv[4], 'utf8').trim().split('\n').map((l) => JSON.parse(l)).find((q) => q.id === id).sinir) : '3');
    let lo = 1.0, hi = 8.0;
    const nw = (sp) => play(id, { spawn: sp, naive: true }).ended === 'win';
    let sn;
    if (!nw(hi)) sn = 99; // düz deneme hiç kazanmıyor (bütçe ya da tıkanma)
    else { for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (nw(m)) hi = m; else lo = m; } sn = hi; }
    let sp = Math.round(s3 * 1.12 * 10) / 10, zor = false;
    if (sn < 90 && sn > s3 * 1.12 + 0.25) { sp = Math.round(Math.min((s3 * 1.12 + sn) / 2, sn - 0.2) * 10) / 10; zor = true; }
    if (sn >= 90) zor = true;
    let a = play(id, { spawn: sp });
    for (let k = 0; k < 6 && a.stars < 3; k++) { sp = Math.round((sp + 0.1) * 10) / 10; a = play(id, { spawn: sp }); }
    const b = play(id, { spawn: sp, naive: true });
    console.log(JSON.stringify({ id, s3, sn: Math.round(sn * 100) / 100, spawn: sp, zor: zor && b.ended !== 'win', cozum: a.ended + ' ' + a.stars + '★ peak ' + a.peak, duz: b.ended + ' ' + b.del + '/' + b.goal + ' rej ' + b.rejected }));
  } else {
    // en yoğun trafik (en küçük spawn) ki çözüm 3 yıldızla kazansın; sonra %12 pay
    let lo = 1.2, hi = 6.0;
    if (play(id, { spawn: hi }).stars < 3) { console.log(id, 'KAZANMIYOR (spawn 6)', JSON.stringify(play(id, { spawn: hi }))); continue; }
    for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (play(id, { spawn: m }).stars >= 3) hi = m; else lo = m; }
    const sp = Math.round(hi * 1.12 * 10) / 10, a = play(id, { spawn: sp }), b = play(id, { spawn: sp, naive: true });
    console.log(JSON.stringify({ id, sinir: Math.round(hi * 100) / 100, spawn: sp, cozum: a.ended + ' ' + a.stars + '★ peak ' + a.peak + ' ' + a.len + '/' + a.budget, duz: b.ended + ' ' + b.del + '/' + b.goal + ' rej ' + b.rejected }));
  }
}

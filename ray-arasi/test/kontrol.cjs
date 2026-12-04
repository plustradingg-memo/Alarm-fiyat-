/*
 * RAY ARASI — uçtan uca kontrol (isteğe bağlı)
 * Çalıştırma:  npm i -D playwright  &&  npx playwright install chromium  &&  node test/kontrol.cjs
 * Gerçek dokunuş ve sürüklemelerle ana ekranı, 4 düz yolla başlayan şehri, çizim kurallarını, talepleri (mahalle,
 * okul…), otoparkları ve araç yolculuklarını, sıkışma ve memnuniyeti, yakınlaştırma/kaydırmayı, yapay zekâ ve elle
 * yönetimi, kaydı ve simülasyonu sınar. Ekran görüntülerini test/cikti/ klasörüne yazar.
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'cikti');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fails++; };

(async () => {
  // oyun küçük bir yerel sunucudan (http) açılır: file:// altında Chromium'un yerel deposu güvenilir değil (yenileyince
  // kayıt ara sıra boş geliyordu); telefondaki uygulama da oyunu gerçek bir adresle açar.
  const TUR = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
  const sunucu = require('http').createServer((q, r) => {
    const f = path.join(ROOT, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (!f.startsWith(ROOT + path.sep)) { r.writeHead(403); r.end(); return; }
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TUR[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise((bitti) => sunucu.listen(0, '127.0.0.1', bitti));
  const ADRES = 'http://127.0.0.1:' + sunucu.address().port + '/index.html';
  const tarayici = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'] });
  const browser = { close: async () => { await tarayici.close(); sunucu.close(); } };
  const ctx = await tarayici.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  // testler Türkçe metinleri denetler: dil Türkçeye sabitlenir (tarayıcının dili İngilizce olsa da)
  await page.addInitScript(() => { try { if (!localStorage.getItem('rayarasi.dil')) localStorage.setItem('rayarasi.dil', '"tr"'); } catch (e) {} });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/WebGL|GPU|swiftshader/i.test(m.text())) errors.push(m.text()); });
  await page.goto(ADRES);
  await page.waitForFunction(() => window.RA && RA.app);
  // atölye rehberi ve harita balonu en sonda ayrıca denenir; ana akışta balonlar sürüklemeyi kesmesin
  await page.evaluate(() => { localStorage.clear(); RA.WS.City.seed = 7; RA.store.set('ws.rehber', 9); RA.store.set('ws.haritaGordu', true); RA.store.set('ws.miniGordu', true); });
  const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
  const state = () => page.evaluate(() => RA.app.state);
  const cellXY = (i, j) => page.evaluate(([i, j]) => { const ws = RA.app.ws; const q = RA.project(new THREE.Vector3(ws.net.cx(i), 0, ws.net.cz(j)), ws.camera, RA.app.w, RA.app.h); const r = RA.app.stage.getBoundingClientRect(); return { x: q.x + r.left, y: q.y + r.top }; }, [i, j]);
  const drag = async (cells) => { const pts = []; for (const [i, j] of cells) pts.push(await cellXY(i, j)); await page.mouse.move(pts[0].x, pts[0].y); await page.mouse.down(); for (let k = 1; k < pts.length; k++) await page.mouse.move(pts[k].x, pts[k].y, { steps: 14 }); await page.mouse.up(); await page.waitForTimeout(60); };
  const pieces = (i, j) => page.evaluate(([i, j]) => RA.app.ws.grid.cell(i, j).pieces.map((q) => ({ t: q.type, n: RA.WS.portCount(q.m), lv: q.lv })), [i, j]);
  const toastTxt = () => page.evaluate(() => { const t = document.getElementById('ws-toast'); return { txt: t.textContent, err: t.classList.contains('err'), vis: !t.hidden }; });
  const uiTick = () => page.waitForTimeout(650); // üst şerit yarım saniyede bir güncellenir

  console.log('ANA EKRAN');
  ok(await page.locator('#menu').isVisible(), 'ana ekran görünür');
  ok((await page.locator('#lv-grid .lv-btn').count()) === 100, 'ana ekranda 100 karayolu bölümü var');
  ok(!(await page.locator('.lv-btn[data-lv="1"]').getAttribute('class')).includes('locked') && (await page.locator('.lv-btn[data-lv="2"]').getAttribute('class')).includes('locked'), 'ilk bölüm açık, sonrakiler kilitli');
  const oyna0 = await page.evaluate(() => ({ t: document.getElementById('oyna-t').textContent, d: document.getElementById('oyna-d').textContent, ilk: document.getElementById('btn-oyna').classList.contains('ilk'), at: document.querySelectorAll('#menu #btn-atolye').length, eski: document.querySelectorAll('#menu .free-btn').length }));
  ok(oyna0.t === 'Oyna' && oyna0.d === 'Bölüm 1: İlk yol' && oyna0.ilk, 'büyük Oyna düğmesi ilk bölümü gösteriyor: "' + oyna0.t + ' · ' + oyna0.d + '"');
  ok(oyna0.at === 1 && oyna0.eski === 0, 'alt kısımda tek "Serbest atölye" düğmesi var (tekrarlanan üç düğme kalktı)');
  await page.locator('#btn-oyna').tap({ force: true }); // nabız animasyonu yüzünden "durağan" beklemesi atlanır
  ok((await page.evaluate(() => RA.app.state + ' ' + RA.app.lv.level.id)) === 'level 1', 'Oyna düğmesi tek dokunuşla Bölüm 1\'i açtı');
  await page.evaluate(() => RA.app.showMenu());
  // serbest atölye: seçili sekmenin atölyesini açar (testte sekme kaydı değişmesin diye geri alınır)
  // eski kontroller hep 0. haritada (Körfez) koşar; üç harita kendi bölümünde denenir (window.haritaSerbest)
  const atolye = async (m) => { await page.evaluate((m) => { RA.WS.haritaZorla = window.haritaSerbest ? null : 0; RA.app.menu.set = m; RA.app.menu.refresh(); }, m); await page.locator('#btn-atolye').tap(); await page.evaluate(() => { RA.app.menu.set = RA.store.get('lv.set', 'road') || 'road'; }); };
  await page.waitForTimeout(600); await shot('00-ana-ekran');
  await page.locator('.lv-btn[data-lv="2"]').tap();
  ok((await state()) === 'menu', 'kilitli bölüme dokununca açılmıyor');

  console.log('\nBÖLÜM 1 — SERBEST ÇİZİM');
  const W = (x, z, y) => page.evaluate(([x, z, y]) => { const g = RA.app.lv; const q = RA.project(new THREE.Vector3(x, y || 0, z), g.camera, RA.app.w, RA.app.h); const r = RA.app.stage.getBoundingClientRect(); return { x: q.x + r.left, y: q.y + r.top }; }, [x, z, y]);
  const draw = async (pts) => { const sc = []; for (const [x, z] of pts) sc.push(await W(x, z)); await page.mouse.move(sc[0].x, sc[0].y); await page.mouse.down(); for (let k = 1; k < sc.length; k++) await page.mouse.move(sc[k].x, sc[k].y, { steps: 12 }); await page.mouse.up(); await page.waitForTimeout(80); };
  const lvToast = () => page.evaluate(() => { const t = document.getElementById('lv-toast'); return { txt: t.textContent, err: t.classList.contains('err') }; });
  await page.locator('.lv-btn[data-lv="1"]').tap();
  ok((await state()) === 'level' && (await page.locator('#lv-card').isVisible()), 'bölüm 1 açıldı; hedefi anlatan kart görünüyor');
  ok(/8 araç ulaştır/.test(await page.locator('#lv-card').textContent()), 'kartta hedef yazıyor: 8 araç ulaştır');
  await page.locator('#lv-card [data-act="start"]').tap();
  await page.evaluate(() => { RA.app.manual = true; });
  const b1 = await page.evaluate(() => RA.app.lv.level.blds.map((b) => [b.ex, b.ez]));
  // ev girişinin biraz yanından başla, eğri çiz, fabrika girişinin yanında bırak (uçlar yapışmalı)
  await draw([[b1[0][0] + 0.7, b1[0][1] - 0.4], [-4, 2], [1, -2], [4, -5], [b1[1][0] - 0.6, b1[1][1] + 0.5]]);
  const c1 = await page.evaluate(() => { const g = RA.app.lv; return { n: g.strokes.length, conn: g.net.bNodes.map((n) => n.deg), len: g.net.usage.len, pts: g.strokes[0] && g.strokes[0].pts.length }; });
  ok(c1.n === 1 && c1.conn.every((d) => d === 1), 'parmakla çizilen eğri yol evin ve fabrikanın girişine yapıştı (' + Math.round(c1.len) + ' m, ' + c1.pts + ' noktalı yumuşak eğri)');
  ok(/bağlandı/.test((await lvToast()).txt), 'not: "' + (await lvToast()).txt + '"');
  await page.waitForTimeout(150); await shot('10-bolum1-cizim');
  await page.locator('#lv-play').tap();
  ok(await page.evaluate(() => RA.app.lv.running), '▶ Başlat ile trafik başladı');
  const sp = [];
  for (let k = 0; k < 4; k++) { await page.locator('#lv-speed').tap(); sp.push(await page.locator('#lv-speed').textContent()); }
  ok(sp.join(',') === '2×,4×,8×,1×', 'hız düğmesi döngüsü: 1× → ' + sp.join(' → '));
  const t8 = await page.evaluate(() => { const g = RA.app.lv; g.setSpeed(8); const t0 = g.sim.t; RA.app.advance(1); const d = g.sim.t - t0; g.setSpeed(1); return d; });
  ok(Math.abs(t8 - 8) < 0.1, '8× hızda 1 saniyede trafik 8 saniye ilerledi (' + t8.toFixed(2) + ' sn)');
  const same = await page.evaluate(() => {
    const run = (v) => { RA.app.openLevel(10); RA.app.manual = true; const g = RA.app.lv; g.hideCard(); g.playSolution(); g.togglePlay(); g.setSpeed(v); for (let k = 0; k < 400 && !g.ended; k++) RA.app.advance(1 / v); return { ended: g.ended, t: g.sim.t.toFixed(2), del: g.sim.stats.delivered, peak: g.sim.stats.peak }; };
    const a = run(1), b = run(8); return { a, b };
  });
  ok(JSON.stringify(same.a) === JSON.stringify(same.b) && same.a.ended === 'win', '8× hızda sonuç 1×\'tekiyle birebir aynı (Bölüm 10: ' + same.b.del + ' araç, ' + same.b.t + ' sn, ' + same.b.ended + ')');
  await page.evaluate(() => { RA.app.openLevel(1); RA.app.manual = true; const g = RA.app.lv; g.hideCard(); const b = g.level.blds; g.addStroke([{ x: b[0].ex, z: b[0].ez }, { x: -4, z: 2 }, { x: 1, z: -2 }, { x: 4, z: -5 }, { x: b[1].ex, z: b[1].ez }], 'junction', true); g.togglePlay(); });
  const w1 = await page.evaluate(() => { const g = RA.app.lv; let t = 0; for (; t < 120 && !g.ended; t += 0.5) RA.app.advance(0.5); return { ended: g.ended, t, del: g.sim.stats.delivered }; });
  ok(w1.ended === 'win', 'turuncu araçlar fabrikaya ulaştı, bölüm kazanıldı (' + w1.del + ' araç, ' + w1.t + ' sn)');
  await page.waitForFunction(() => !document.getElementById('lv-card').hidden && /Harika/.test(document.getElementById('lv-card').textContent), null, { timeout: 5000 }).catch(() => {});
  ok(/Harika/.test(await page.locator('#lv-card').textContent()) && (await page.locator('#lv-card .lv-stars i.on').count()) >= 1, 'kazanma kartı ve yıldızlar (' + (await page.locator('#lv-card .lv-stars i.on').count()) + ' yıldız)');
  await shot('11-bolum1-kazandi');
  await page.locator('#lv-card [data-act="menu"]').tap();
  ok(!(await page.locator('.lv-btn[data-lv="21"]').getAttribute('class')).includes('locked'), 'bölüm 2 açıldı, yıldızlar ana ekranda görünüyor');

  console.log('\nBÖLÜM 3 — KESİŞİM: KAVŞAK, KÖPRÜ, ALT GEÇİT');
  await page.evaluate(() => { [21, 2, 22].forEach((id) => RA.LV.progress.set(id, 1)); RA.app.showMenu(); });
  await page.locator('.lv-btn[data-lv="3"]').tap();
  await page.locator('#lv-card [data-act="start"]').tap();
  await page.evaluate(() => { RA.app.manual = true; });
  const b3 = await page.evaluate(() => RA.app.lv.level.blds.map((b) => [b.ex, b.ez]));
  await draw([b3[0], [0, 0], b3[2]]);
  await draw([b3[1], [0, 0.2], b3[3]]);
  let x3 = await page.evaluate(() => RA.app.lv.net.crossings.map((c) => ({ type: c.type, x: c.x, z: c.z })));
  ok(x3.length === 1 && x3[0].type === 'pending' && !(await page.evaluate(() => RA.app.lv.net.nodes.some((n) => n.kind === 'j'))), 'iki yol kesişince kendiliğinden kavşak olmadı: kesişim belirsiz (turuncu ? işareti)');
  ok(/\? işaretine dokun/.test((await lvToast()).txt), 'not: "' + (await lvToast()).txt + '"');
  await page.locator('#lv-play').tap(); await page.waitForTimeout(60);
  ok(!(await page.evaluate(() => RA.app.lv.started)) && /Önce kesişimleri belirle/.test((await lvToast()).txt) && (await page.locator('#lv-pick').isVisible()), 'belirsiz kesişim varken trafik başlamadı; seçim kutusu açıldı');
  await page.waitForTimeout(150); await shot('12-bolum3-secim');
  await page.locator('#lv-pick [data-pick="junction"]').tap(); await page.waitForTimeout(60);
  ok((await page.evaluate(() => RA.app.lv.net.crossings[0].type === 'junction' && RA.app.lv.net.nodes.some((n) => n.kind === 'j' && n.deg === 4))) && !(await page.locator('#lv-pick').isVisible()), 'seçim kutusundan Kavşak: ışıklı dört kollu kavşak oldu');
  await page.waitForTimeout(150); await shot('12-bolum3-kavsak');
  const mk = await W(x3[0].x, x3[0].z, 2.0);
  await page.mouse.click(mk.x, mk.y); await page.waitForTimeout(80);
  ok(await page.locator('#lv-pick').isVisible() && (await page.locator('#lv-pick [data-pick="tunnel"]').isDisabled()), 'işarete dokununca seçim kutusu açıldı; hakkı olmayan Alt geçit kapalı');
  await page.locator('#lv-pick [data-pick="bridge"]').tap(); await page.waitForTimeout(60);
  x3 = await page.evaluate(() => ({ type: RA.app.lv.net.crossings[0].type, br: RA.app.lv.net.usage.bridges, nb: document.getElementById('lv-nb').textContent, up: RA.app.lv.net.edges.some((e) => e.y((e.s0 + e.s1) / 2) > 1) }));
  ok(x3.type === 'bridge' && x3.br === 1 && x3.nb === '0' && x3.up, 'Köprü seçildi: bir yol öbürünün üstünden geçiyor, köprü hakkı 0 kaldı');
  await page.waitForTimeout(150); await shot('13-bolum3-kopru');
  await page.mouse.click(mk.x, mk.y); await page.waitForTimeout(80);
  await page.locator('#lv-pick [data-pick="junction"]').tap(); await page.waitForTimeout(60);
  ok((await page.evaluate(() => RA.app.lv.net.crossings[0].type)) === 'junction', 'yeniden dokunup Kavşak seçince kavşağa döndü');
  // Köprü düğmesi: köprü yapılabilecek yerler parlar, oyuncu istediğine dokunur (kavşak olan kesişim de olur)
  await page.locator('#lv-tok-b').tap(); await page.waitForTimeout(80);
  const bm = await page.evaluate(() => { const g = RA.app.lv; return { tool: g.tool, spots: (g.spotList || []).filter((q) => q.act === 'set').length, on: document.getElementById('lv-tok-b').classList.contains('on'), marks: g.view.marks.every((m) => !m.sp.visible) }; });
  ok(bm.tool === 'bridge' && bm.spots === 1 && bm.on && bm.marks && /1 kesişim parlıyor/.test((await lvToast()).txt), '"Köprü"ye basınca köprü yapılabilecek yer parladı (kavşak olan kesişim): "' + (await lvToast()).txt + '"');
  await page.waitForTimeout(150); await shot('13a-kopru-yerleri');
  await page.mouse.click(mk.x, mk.y); await page.waitForTimeout(80);
  const bd = await page.evaluate(() => { const g = RA.app.lv; return { type: g.net.crossings[0].type, br: g.net.usage.bridges, tool: g.tool }; });
  ok(bd.type === 'bridge' && bd.br === 1 && bd.tool === 'road', 'parlayan yere dokununca köprü oldu; hak bitince Yol çiz\'e dönüldü (' + (await lvToast()).txt + ')');
  await page.locator('#lv-tok-b').tap(); await page.waitForTimeout(60);
  ok((await page.evaluate(() => RA.app.lv.tool)) === 'road' && /hakkın bitti/.test((await lvToast()).txt), 'hak bitmişken Köprü\'ye basınca nedeni yazdı: "' + (await lvToast()).txt + '"');
  await page.locator('#lv-tok-t').tap(); await page.waitForTimeout(60);
  ok(/alt geçit hakkın yok/.test((await lvToast()).txt), 'bu bölümde alt geçit yok: "' + (await lvToast()).txt + '"');
  await page.mouse.click(mk.x, mk.y); await page.waitForTimeout(80);
  await page.locator('#lv-pick [data-pick="junction"]').tap(); await page.waitForTimeout(60);
  // asfalt sınırı
  await page.evaluate(() => { RA.app.lv.level.budget = 50; });
  await draw([[-8.6, 7], [-8.6, -5]]);
  await page.evaluate(() => { RA.app.lv.level.budget = 60; });
  ok((await lvToast()).err && /Asfalt yetmiyor/.test((await lvToast()).txt), 'asfalt yetmeyince çizim reddedildi: "' + (await lvToast()).txt + '"');
  // sil ve geri al
  await page.locator('#lv [data-lvtool="erase"]').tap();
  const e3 = await page.evaluate(() => { const g = RA.app.lv; const st = g.net.S.find((q) => Math.hypot(q.pts[0].x - g.level.blds[1].ex, q.pts[0].z - g.level.blds[1].ez) < 0.5); const p = RA.LV.geo.at(st, st.len * 0.25); return [p.x, p.z]; });
  const ep = await W(e3[0], e3[1]); await page.mouse.click(ep.x, ep.y); await page.waitForTimeout(80);
  const d3 = await page.evaluate(() => RA.app.lv.net.bNodes.map((n) => n.deg).join(','));
  ok(/Yol silindi/.test((await lvToast()).txt) && d3.split(',').filter((v) => v === '0').length === 1, 'Sil: dokunulan yol parçası silindi, mavi ev bağlantısız kaldı (' + (await lvToast()).txt + ' · ' + d3 + ')');
  await page.locator('#lv-undo').tap();
  ok((await page.evaluate(() => RA.app.lv.net.bNodes.every((n) => n.deg === 1))), 'Geri al: silinen yol geri geldi');
  await page.locator('#lv [data-lvtool="road"]').tap();
  await page.mouse.click(mk.x, mk.y); await page.waitForTimeout(80); await page.locator('#lv-pick [data-pick="bridge"]').tap(); // yeniden köprü
  await page.locator('#lv-hint').tap();
  ok(await page.evaluate(() => !!RA.app.lv.view.hintG), 'İpucu: çözüm yolu tahtada yeşil gösterildi');
  const w3 = await page.evaluate(() => { const g = RA.app.lv; g.togglePlay(); let t = 0; for (; t < 200 && !g.ended; t += 0.5) RA.app.advance(0.5); return { ended: g.ended, del: g.sim.stats.delivered, peak: g.sim.stats.peak }; });
  ok(w3.ended === 'win', 'köprülü düzenle bölüm 3 kazanıldı (' + w3.del + ' araç, evde en çok ' + w3.peak + ' kişi bekledi)');

  console.log('\nTAŞAN UÇ VE AKAN TRAFİKTE KESİŞİM');
  await page.evaluate(() => { RA.app.openLevel(4); RA.app.manual = true; RA.app.lv.hideCard(); });
  const b4 = await page.evaluate(() => RA.app.lv.level.blds.map((q) => [q.ex, q.ez]));
  await draw([b4[3], [0, -2], [0, 7.5]]); // fabrikadan aşağı ana yol
  await draw([b4[0], [-3, 7.2], [1.5, 5.4]]); // turuncu ev → ana yolu 1,5 m aşıp boşta biter
  const t4 = await page.evaluate(() => { const g = RA.app.lv; const st = g.net.S.find((q) => q.id !== g.net.S[0].id); const e = st.pts[st.pts.length - 1]; return { pend: g.net.pending, conn: g.net.bNodes[0].deg, n: g.strokes.length, endX: e.x }; });
  ok(t4.n === 2 && t4.pend === 0 && t4.conn === 1 && Math.abs(t4.endX) < 0.05, 'ana yolu az farkla aşan uç kesildi: yol tam ana yolun üstünde bitip ona birleşti, kesişim sorusu çıkmadı');
  await page.evaluate(() => { const g = RA.app.lv; g.togglePlay(); RA.app.advance(3); });
  await draw([b4[2], [0, 1.4], [6.1, 1]]); // mavi yol ana yolu keser (trafik akarken)
  const r4 = await page.evaluate(() => ({ running: RA.app.lv.running, pend: RA.app.lv.net.pending, pick: !document.getElementById('lv-pick').hidden, toast: document.getElementById('lv-toast').textContent }));
  ok(!r4.running && r4.pend === 1 && r4.pick && /Trafik durdu/.test(r4.toast), 'trafik akarken çizilen kesişim için trafik durdu ve seçim kutusu açıldı');
  await page.locator('#lv-pick [data-pick="bridge"]').tap(); await page.waitForTimeout(60);
  await page.locator('#lv-play').tap();
  ok(await page.evaluate(() => RA.app.lv.running && RA.app.lv.net.pending === 0 && RA.app.lv.net.usage.bridges === 1), 'köprü seçilince trafik ▶ ile devam etti');

  console.log('\nYOL KALİTESİ');
  await page.evaluate(() => { RA.app.openLevel(2); RA.app.manual = true; RA.app.lv.hideCard(); });
  const b2 = await page.evaluate(() => RA.app.lv.level.blds.map((q) => [q.ex, q.ez]));
  let sd = 11; const rn = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const wob = []; for (let t = 0; t <= 1.0001; t += 0.04) wob.push([b2[0][0] + (b2[2][0] - b2[0][0]) * t + (rn() - 0.5) * 0.9, b2[0][1] + (b2[2][1] - b2[0][1]) * t + (rn() - 0.5) * 0.9]);
  wob[0] = b2[0]; wob[wob.length - 1] = b2[2];
  await draw(wob);
  const q1 = await page.evaluate(() => { const st = RA.app.lv.net.S[0]; if (!st) return null; let m = 0; for (let i = 1; i < st.pts.length - 1; i++) { const a = Math.atan2(st.pts[i].z - st.pts[i - 1].z, st.pts[i].x - st.pts[i - 1].x), b = Math.atan2(st.pts[i + 1].z - st.pts[i].z, st.pts[i + 1].x - st.pts[i].x); m = Math.max(m, Math.abs(RA.wrapAngle(b - a))); } const t0 = RA.LV.geo.tan(st, 0.3), t1 = RA.LV.geo.tan(st, st.len - 0.3); return { r: 0.3 / m, exit: -t0.z, enter: -t1.z }; });
  ok(q1 && q1.r > 1.6 && q1.exit > 0.99 && q1.enter > 0.99, 'titrek el çizimi düzgün yola dönüştü: en dar viraj ' + (q1 ? q1.r.toFixed(1) : '?') + ' m yarıçaplı, yol binadan dümdüz çıkıp binaya dümdüz giriyor');
  // dağınık çizimler reddedilmez: oyun yolu kendisi düzeltir (hata kutusu çıkmaz)
  await page.evaluate(() => { const g = RA.app.lv; window.__errs = []; if (!g.__errWrap) { g.__errWrap = true; const ot = g.toast.bind(g); g.toast = (m, e) => { if (e) window.__errs.push(m); ot(m, e); }; } });
  await draw([b2[1], [4, 5], [2, 2], [-2, 1], [-2, -3], [2, -3], [2, 1], [-1, 4], [-5, -4], b2[3]]);
  const lp = await page.evaluate(() => { const g = RA.app.lv, st = g.net.S[g.net.S.length - 1]; let self = false; for (let i = 0; i < st.pts.length - 1; i++) for (let j = i + 2; j < st.pts.length - 1; j++) if (RA.LV.geo.segX(st.pts[i].x, st.pts[i].z, st.pts[i + 1].x, st.pts[i + 1].z, st.pts[j].x, st.pts[j].z, st.pts[j + 1].x, st.pts[j + 1].z)) self = true; return { n: g.strokes.length, self, errs: window.__errs.slice() }; });
  ok(lp.n === 2 && !lp.self && !lp.errs.length, 'kendini kesen ilmekli çizim reddedilmedi: ilmek atılıp yol düzgün kuruldu ("' + (await lvToast()).txt + '")');
  const kissN = await page.evaluate(() => new Promise((res) => setTimeout(() => res(RA.app.lv.view.anims.length), 330)));
  ok(kissN > 0, 'yol binaya / yola kavuşunca öpüşme animasyonu oynadı (' + kissN + ' canlandırma)');
  await shot('11b-ilmek-duzeldi');
  await draw([b2[1], [6, 4], [5.6, 2], [5.2, 4.5], [-6, -9.1]]);
  ok(!(await page.evaluate(() => window.__errs.length)), 'saç tokası gibi keskin viraj hata vermeden düzeltildi: "' + (await lvToast()).txt + '"');
  await draw([[-3.72, 3.44], [0, 0.1], [3.72, -3.24]]); // turuncu yolu 15° ile kesen çizgi
  const sx = await page.evaluate(() => { const g = RA.app.lv, G = RA.LV.geo; let min = 9; for (let i = 0; i < g.net.S.length; i++) for (let j = i + 1; j < g.net.S.length; j++) for (const x of G.intersections(g.net.S[i], g.net.S[j])) { const a = G.tan(g.net.S[i], x.sa), b = G.tan(g.net.S[j], x.sb); min = Math.min(min, Math.abs(a.x * b.z - a.z * b.x)); } return { errs: window.__errs.length, min }; });
  ok(!sx.errs && sx.min > 0.5, 'öbür yolu çok yatık kesen çizim hata vermeden dikleştirildi (en yatık kesişim ' + Math.round(Math.asin(Math.min(1, sx.min)) * 180 / Math.PI) + '°)');
  // karşılıklı bağlanmış iki yol (dört kollu kavşak) da köprü yeri olur: iki yol birleşip öbürünün üstünden geçer
  const mg = await page.evaluate(() => {
    RA.app.openLevel(3); RA.app.manual = true; const g = RA.app.lv; g.hideCard();
    g.tryCommit([{ id: 1, pts: [{ x: -6, z: 0 }, { x: 6, z: 0 }] }, { id: 2, pts: [{ x: 0, z: -7 }, { x: 0, z: 0 }] }, { id: 3, pts: [{ x: 0, z: 0 }, { x: 0, z: 7 }] }], {}, null, null, true); g.nextId = 4;
    const deg = (g.net.nodes.find((q) => q.kind === 'j') || {}).deg;
    g.setTool('bridge');
    const s = (g.spotList || []).find((q) => q.act === 'merge'); if (s) g.useSpot(s);
    return { deg, merge: !!s, n: g.strokes.length, br: g.net.usage.bridges, j: g.net.nodes.filter((q) => q.kind === 'j').length };
  });
  ok(mg.deg === 4 && mg.merge && mg.n === 2 && mg.br === 1 && mg.j === 0, 'yolu kavşaklı çizsen de köprü olur: karşılıklı bağlanan iki yol birleşip ana yolun üstünden geçti');
  // rastgele karman çorman 40 çizim: hiçbirinde kırmızı hata yok
  const fz = await page.evaluate(() => {
    let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const g = RA.app.lv; let errs = 0, added = 0, slow = 0;
    for (let round = 0; round < 5; round++) {
      RA.app.openLevel(7 + (round % 3)); RA.app.manual = true; g.hideCard(); g.level.budget = 9999; g.level.bridges = 20; g.level.tunnels = 20;
      const B = g.level.blds; window.__errs = [];
      for (let k = 0; k < 8; k++) {
        const pick = () => { const r = rnd(); if (r < 0.55) { const b = B[Math.floor(rnd() * B.length)]; return { x: b.ex + (rnd() - 0.5) * 1.2, z: b.ez + (rnd() - 0.5) * 1.2 }; } if (r < 0.75 && g.net.S.length) { const st = g.net.S[Math.floor(rnd() * g.net.S.length)]; const q = RA.LV.geo.at(st, rnd() * st.len); return { x: q.x + (rnd() - 0.5) * 1.5, z: q.z + (rnd() - 0.5) * 1.5 }; } return { x: (rnd() - 0.5) * 18, z: (rnd() - 0.5) * 30 }; };
        const A = pick(), Z = pick(), wp = [A]; const nw = Math.floor(rnd() * 3);
        for (let i = 1; i <= nw; i++) { const t = i / (nw + 1); wp.push({ x: A.x + (Z.x - A.x) * t + (rnd() - 0.5) * 8, z: A.z + (Z.z - A.z) * t + (rnd() - 0.5) * 8 }); }
        wp.push(Z);
        const raw = []; for (let i = 0; i < wp.length - 1; i++) { const a = wp[i], b = wp[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.35)); for (let j = 0; j < n; j++) raw.push({ x: a.x + (b.x - a.x) * j / n + (rnd() - 0.5) * 0.25, z: a.z + (b.z - a.z) * j / n + (rnd() - 0.5) * 0.25 }); }
        raw.push(Z);
        const t0 = performance.now(); if (g.addStroke(raw)) added++; if (performance.now() - t0 > 1500) slow++;
      }
      errs += window.__errs.length;
    }
    return { errs, added, slow };
  });
  ok(fz.errs === 0 && fz.added >= 25 && fz.slow === 0, '40 rastgele karman çorman çizimin ' + fz.added + ' tanesi yol oldu, hiçbirinde kırmızı hata çıkmadı, hiçbiri 1,5 sn sürmedi');

  console.log('\nKAYBETME');
  await page.evaluate(() => { RA.app.openLevel(2); RA.app.manual = true; const g = RA.app.lv; g.hideCard(); const b = g.level.blds; g.addStroke([{ x: b[0].ex, z: b[0].ez }, { x: b[2].ex, z: b[2].ez }], 'junction', true); });
  const l2 = await page.evaluate(() => { const g = RA.app.lv; g.togglePlay(); let t = 0; for (; t < 120 && !g.ended; t += 0.5) RA.app.advance(0.5); return { ended: g.ended, t }; });
  await page.waitForFunction(() => /Trafik tıkandı/.test(document.getElementById('lv-card').textContent) && !document.getElementById('lv-card').hidden, null, { timeout: 5000 }).catch(() => {});
  ok(l2.ended === 'lose' && /Trafik tıkandı/.test(await page.locator('#lv-card').textContent()) && /yol yok/.test(await page.locator('#lv-card').textContent()), 'mavi evin yolu yokken bekleyenler 8 olunca bölüm kaybedildi ve nedeni yazdı');
  await shot('14-kaybetti');
  await page.locator('#lv-card [data-act="retry"]').tap();
  ok(await page.evaluate(() => RA.app.lv.strokes.length === 1 && !RA.app.lv.started), '"Yollarımla tekrar dene": çizilen yol duruyor, trafik baştan');

  console.log('\nBÜTÜN BÖLÜMLER ÇÖZÜLEBİLİR');
  const all = await page.evaluate(() => RA.LV.LEVELS.map((L) => {
    const run = (naive) => {
      RA.app.openLevel(L.id); RA.app.manual = true; const g = RA.app.lv; g.hideCard();
      const n = g.playSolution(naive);
      g.togglePlay(); let t = 0; for (; t < 500 && !g.ended; t += 0.5) RA.app.advance(0.5);
      return { n, ended: g.ended, del: g.sim.stats.delivered, peak: g.sim.stats.peak, len: Math.round(g.net.usage.len) };
    };
    const sol = run(false), naive = [3, 4, 9, 10, 14, 30, 32, 17, 36, 18, 19].includes(L.id) ? run(true) : null;
    return { id: L.id, n: L.n, name: L.name, goal: L.goal, board: (L.board || [20, 32]).join('×'), sol, naive };
  }));
  for (const r of all) ok(r.sol.n > 0 && r.sol.ended === 'win', 'Bölüm ' + r.n + ' (' + r.name + ', ' + r.board + ' m): çözüm yoluyla kazanıldı (' + r.sol.del + '/' + r.goal + ' araç, ' + r.sol.len + ' m asfalt, evde en çok ' + r.sol.peak + ' kişi)');
  for (const r of all) if (r.naive) ok(r.naive.ended === 'lose', 'Bölüm ' + r.n + ' (' + r.name + '): köprüsüz (hepsi kavşak) denemede kaybedildi (' + r.naive.del + '/' + r.goal + ')');
  // haritalar büyür; tahtanın tamamı ekrana sığar, yakınlaştırılıp kaydırılabilir
  const sizes = await page.evaluate(() => [1, 11, 14, 17].map((id) => {
    RA.app.openLevel(id); const g = RA.app.lv; g.hideCard();
    const hx = RA.LV.C.W / 2, hz = RA.LV.C.D / 2;
    const fit = [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]].every(([x, z]) => { const q = RA.project(new THREE.Vector3(x, 0, z), g.camera, RA.app.w, RA.app.h); return q.x > -2 && q.x < RA.app.w + 2 && q.y > 40 && q.y < RA.app.h - 100; });
    return { id, w: RA.LV.C.W, d: RA.LV.C.D, fit, zoomUI: getComputedStyle(document.querySelector('#lv .lv-zoom')).display !== 'none' };
  }));
  ok(sizes.map((q) => q.w + '×' + q.d).join(' → ') === '20×32 → 24×38 → 28×44 → 32×50' && sizes.every((q) => q.fit), 'bölümler ilerledikçe harita büyüyor ve tamamı ekrana sığıyor: ' + sizes.map((q) => q.w + '×' + q.d).join(' → '));
  ok(sizes.every((q) => !q.zoomUI), 'yakınlaştırma düğmeleri yok (tahtanın kenarını kapatmıyor); iki parmakla yakınlaştırılır');
  // iki parmak: aç → yakınlaş, fare tekerleği → uzaklaş, kapat → bütün tahta geri gelir
  const iki = (x0, x1, step) => page.evaluate(([x0, x1, step]) => {
    const el = RA.app.stage; const r = el.getBoundingClientRect();
    const ev = (type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: r.left + x, clientY: r.top + y, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: id === 11 }));
    ev('pointerdown', 11, x0, 420); ev('pointerdown', 12, x1, 420);
    for (let k = 1; k <= 8; k++) { ev('pointermove', 11, x0 - k * step, 420); ev('pointermove', 12, x1 + k * step, 420); }
    ev('pointerup', 11, x0 - 8 * step, 420); ev('pointerup', 12, x1 + 8 * step, 420);
    return RA.app.lv.cam.zoom;
  }, [x0, x1, step]);
  const zm = { z: await iki(170, 220, 14) };
  await page.mouse.move(120, 300); await page.mouse.wheel(0, 300); await page.waitForTimeout(50);
  const zw = await page.evaluate(() => RA.app.lv.cam.zoom);
  const zf = await iki(60, 330, -16);
  ok(zm.z > 1.9 && zw < zm.z && zf <= 1, 'iki parmakla açınca yakınlaşıyor (' + zm.z.toFixed(2) + '×), fare tekerleğiyle uzaklaşıyor (' + zw.toFixed(2) + '×), iki parmakla kapatınca tüm tahta geri geliyor');
  await page.evaluate(() => RA.app.showMenu());

  console.log('\n40 BÖLÜM, YILDIZ KAPILARI, YOĞUN SAAT, ÖNCEDEN KÖPRÜ');
  const sg = await page.evaluate(() => {
    const P = RA.LV.progress, saved = Object.assign({}, P.get()), L = RA.LV.LEVELS;
    const first9 = L.slice(0, 9).map((l) => l.id), g10 = L[9].id;
    RA.store.set('lv.stars', Object.fromEntries(first9.map((id) => [id, 1])));
    const low = { unlocked: P.unlocked(g10), need: P.need(g10), have: P.before(g10) };
    RA.store.set('lv.stars', Object.fromEntries(first9.map((id) => [id, 3])));
    const high = { unlocked: P.unlocked(g10), have: P.before(g10) };
    RA.store.set('lv.stars', saved);
    const sizes = L.map((l) => (l.board || [20, 32])[0]);
    return { n: L.length, low, high, gates: Object.entries(RA.LV.GATES).map(([k, v]) => k + ':' + v).join(' '), grows: sizes.slice(0, 40).filter((w, i) => !L[i].yeni).every((w, i, a) => !i || w >= a[i - 1]), first: sizes[0], last: sizes[39], kent: L.slice(40).every((l) => l.kent), rush: L.filter((l) => l.rush).length };
  });
  ok(sg.n === 100 && sg.grows && sg.first === 20 && sg.last === 32 && sg.kent, 'karayolu 100 bölüm; ilk 40\'ta harita bölüm bölüm büyüyor (20 m → 32 m), 41–100 çok adresli şehirler');
  ok(!sg.low.unlocked && sg.low.need === 20 && sg.high.unlocked, 'yıldız kapısı: 10. bölüm için 20 yıldız gerekiyor; ilk 9 bölüm 1 yıldızla bitince kilitli (' + sg.low.have + '), 3 yıldızla açık (' + sg.high.have + ') · kapılar ' + sg.gates);
  await page.evaluate(() => { RA.store.set('lv.set', 'road'); RA.app.showMenu(); });
  const mp = await page.evaluate(() => ({ ch: document.querySelectorAll('#lv-grid .lv-ch').length, gates: document.querySelectorAll('#lv-grid .lv-node .g').length, roads: document.querySelectorAll('#lv-grid .lv-road').length, next: !!document.querySelector('#lv-grid .lv-node.next') || RA.LV.LEVELS.every((l) => RA.LV.progress.stars(l.id) > 0), stars: document.getElementById('menu-stars').textContent }));
  ok(mp.ch === 10 && mp.gates === 10 && mp.roads === 10 && mp.next && /\/ 300/.test(mp.stars), 'ana ekran bölüm haritası: 10 bölge (Köy … Usta), kıvrılan yollar, 10 yıldız kapısı rozeti, sıradaki bölüm işaretli, toplam yıldız ' + mp.stars.trim());
  await page.waitForTimeout(400); await shot('19-bolum-haritasi');
  // kazanma kartı: sonraki bölüm yıldız kapısıyla kilitliyse not düşer
  const gc = await page.evaluate(() => {
    const P = RA.LV.progress, saved = Object.assign({}, P.get()), L = RA.LV.LEVELS;
    RA.store.set('lv.stars', Object.fromEntries(L.slice(0, 8).map((l) => [l.id, 1])));
    RA.app.openLevel(L[8].id); RA.app.manual = true; const g = RA.app.lv; g.hideCard(); g.playSolution(); g.togglePlay();
    for (let t = 0; t < 300 && !g.ended; t += 0.5) RA.app.advance(0.5);
    return new Promise((res) => setTimeout(() => { const txt = document.getElementById('lv-card').textContent; RA.store.set('lv.stars', saved); res({ ended: g.ended, txt, next: !!document.querySelector('#lv-card [data-act="next"]') }); }, 900));
  });
  ok(gc.ended === 'win' && /yıldız gerekiyor/.test(gc.txt) && !gc.next, '9. bölüm az yıldızla bitince kartta "10. bölüm için yıldız gerekiyor" yazıyor, Sonraki bölüm düğmesi yok');
  await shot('19b-yildiz-kapisi');
  // yoğun saat
  const rs = await page.evaluate(() => {
    const L = RA.LV.LEVELS.find((l) => l.rush); RA.app.openLevel(L.id); RA.app.manual = true; const g = RA.app.lv; g.hideCard(); g.playSolution(); g.togglePlay();
    let seen = false, k0 = 0; for (let t = 0; t < L.rush.every + 2 && !g.ended; t += 0.5) { RA.app.advance(0.5); if (document.getElementById('lv').dataset.rush === '1') { seen = true; break; } }
    return { name: L.name, seen, toast: document.getElementById('lv-toast').textContent };
  });
  ok(rs.seen && /Yoğun saat/.test(rs.toast), 'yoğun saat: ' + rs.name + ' bölümünde dalga başlayınca uyarı çıktı ve üst çubuk kırmızı atıyor');
  // yol yokken köprü kur, sonra yolları çiz
  await page.evaluate(() => { RA.app.openLevel(3); RA.app.manual = true; RA.app.lv.hideCard(); });
  await page.locator('#lv-tok-b').tap(); await page.waitForTimeout(60);
  ok((await page.evaluate(() => RA.app.lv.tool)) === 'bridge' && /kurmak istediğin yere dokun/.test((await lvToast()).txt), 'yol yokken "Köprü"ye basınca köprü modu açıldı: "' + (await lvToast()).txt + '"');
  const pq0 = await W(0.3, 0.4), pq1 = await W(0.3 + 0.48 * 3, 0.4 - 0.88 * 3);
  await page.mouse.move(pq0.x, pq0.y); await page.mouse.down(); await page.mouse.move(pq1.x, pq1.y, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(80);
  const pl = await page.evaluate(() => { const g = RA.app.lv; return { n: g.plans.length, nb: document.getElementById('lv-nb').textContent, ghost: !!g.view.planG, tool: g.tool }; });
  ok(pl.n === 1 && pl.nb === '0' && pl.ghost, 'boş yere sürükleyerek köprü kuruldu (yarı saydam köprü göründü, köprü hakkı ayrıldı): "' + (await lvToast()).txt + '"');
  await page.waitForTimeout(300); await shot('19c-onceden-kopru');
  const pb = await page.evaluate(() => {
    const g = RA.app.lv, b = g.level.blds; g.setTool('road');
    const line = (p0, p1) => { const o = []; for (let k = 0; k <= 30; k++) o.push({ x: p0.ex + (p1.ex - p0.ex) * k / 30 + Math.sin(k) * 0.15, z: p0.ez + (p1.ez - p0.ez) * k / 30 }); return o; };
    g.addStroke(line(b[0], b[2])); const mid = { plans: g.plans.length, cross: g.net.crossings.length };
    g.addStroke(line(b[1], b[3]));
    const c = g.net.crossings[0], ys = g.net.S.map((st) => g.net.strokeY.get(st.id)(RA.LV.geo.nearest(st, c.x, c.z).s));
    return { mid, type: c && c.type, plans: g.plans.length, ys, toast: document.getElementById('lv-toast').textContent, usage: g.net.usage.bridges };
  });
  ok(pb.mid.plans === 1 && pb.type === 'bridge' && pb.plans === 0 && pb.usage === 1 && pb.ys[0] > 1 && pb.ys[1] < 0.2 && /kurduğun köprüden/.test(pb.toast), 'sonra çizilen yollar kurulan köprüden geçti: köprü yönündeki turuncu yol üstte, mavi yol altta ("' + pb.toast + '")');
  // gerçekçi ışıklar
  const tl = await page.evaluate(() => { RA.app.openLevel(2); RA.app.manual = true; const g = RA.app.lv; g.hideCard(); g.playSolution(); g.togglePlay(); RA.app.advance(4); return { n: g.view.lamps.length, heads: g.view.lamps.every((l) => l.red && l.amber && l.green), lit: g.view.lamps.filter((l) => l.green.emissiveIntensity > 1).length }; });
  ok(tl.n >= 4 && tl.heads && tl.lit >= 1, 'ışıklı kavşakta her kolda üç renkli lamba başlığı (' + tl.n + ' lamba, ' + tl.lit + ' tanesi yeşil)');
  await page.waitForTimeout(300); await page.evaluate(() => { const g = RA.app.lv, n = g.net.nodes.find((q) => q.kind === 'j'); document.getElementById('lv-toast').hidden = true; if (n) { const q = RA.project(new THREE.Vector3(n.x, 0, n.z), g.camera, RA.app.w, RA.app.h); g.zoomAt(q.x, q.y, 0.35); } });
  await page.waitForTimeout(300); await shot('19d-gercekci-kavsak');
  await page.evaluate(() => RA.app.showMenu());

  console.log('\nDEMİRYOLU VE HAVALİMANI BÖLÜMLERİ');
  const tabs = await page.evaluate(() => Array.from(document.querySelectorAll('#menu .lv-tabs [data-set]')).map((b) => b.textContent));
  ok(tabs.join(',') === 'Karayolu,Demiryolu,Havalimanı', 'ana ekranda üç bölüm sekmesi: ' + tabs.join(', '));
  const tabInfo = () => page.evaluate(() => ({ n: document.querySelectorAll('#lv-grid .lv-btn').length, locked: document.querySelectorAll('#lv-grid .lv-btn.locked').length, t: document.getElementById('menu-set-t').textContent, scene: document.querySelector('.menu-banner [data-scene]').dataset.scene, ch: Array.from(document.querySelectorAll('#lv-grid .lv-ch .cn b')).map((b) => b.textContent).join(', '), gates: Array.from(document.querySelectorAll('#lv-grid .lv-node.gate')).map((b) => b.querySelector('.g').textContent).join(','), icons: document.querySelectorAll('#lv-grid .lv-ch .ci svg').length, stars: document.getElementById('menu-stars').textContent }));
  await page.locator('#menu .lv-tabs [data-set="rail"]').tap(); await page.waitForTimeout(150);
  const rt = await tabInfo();
  ok(rt.n === 40 && rt.locked === 39 && /Demiryolu/.test(rt.t) && rt.scene === 'rail', 'Demiryolu sekmesi: 40 bölüm, ilki açık, üstteki sahne treni gösteriyor');
  ok(rt.ch === 'Banliyö, Bölge hattı, Ana hat, Hızlı tren' && rt.icons === 4 && rt.gates === '20,42,62,80' && /\/ 120/.test(rt.stars), 'Demiryolu haritası: 4 bölge (' + rt.ch + '), bölge simgeleri, yıldız kapıları ' + rt.gates + ', toplam ' + rt.stars.trim());
  await shot('20-demiryolu-sekmesi');
  await page.locator('#menu .lv-tabs [data-set="air"]').tap(); await page.waitForTimeout(150);
  const at = await tabInfo();
  ok(at.n === 40 && at.locked === 39 && /Havalimanı/.test(at.t) && at.scene === 'air', 'Havalimanı sekmesi: 40 bölüm, ilki açık, sahne uçağı gösteriyor');
  ok(at.ch === 'Küçük havalimanı, Bölge havalimanı, Uluslararası, Mega havalimanı' && at.icons === 4 && at.gates === '20,42,62,80', 'Havalimanı haritası: 4 bölge (' + at.ch + '), yıldız kapıları ' + at.gates);
  await shot('20b-havalimani-sekmesi');
  // haritalar büyür, yoğun saatler ve yıldız kapıları demiryolu ve havalimanında da var
  const grow = await page.evaluate(() => ['RAIL', 'AIR'].map((k) => { const L = RA.LV[k], sz = L.map((l) => (l.board || [20, 32])[0] * (l.board || [20, 32])[1]); return { k, n: L.length, grows: sz.every((a, i) => !i || a >= sz[i - 1] || i < 10), first: (L[0].board || [20, 32]).join('×'), last: L[39].board.join('×'), rush: L.filter((l) => l.rush).length, need: RA.LV.progress.need(L[9].id) + '/' + RA.LV.progress.need(L[39].id), ids: new Set(L.map((l) => l.id)).size }; }));
  for (const gq of grow) ok(gq.n === 40 && gq.ids === 40 && gq.grows && gq.first === '20×32' && gq.last === '32×50' && gq.rush >= 15 && gq.need === '20/80', (gq.k === 'RAIL' ? 'Demiryolu' : 'Havalimanı') + ': 40 ayrı bölüm, harita ' + gq.first + ' → ' + gq.last + ' büyüyor, ' + gq.rush + ' bölümde yoğun saat, 10. ve 40. bölüm kapıları ' + gq.need + ' yıldız');
  await page.locator('#menu .lv-tabs [data-set="rail"]').tap();
  await page.locator('#lv-grid .lv-btn[data-lv="101"]').tap(); await page.waitForTimeout(200);
  const r1 = await page.evaluate(() => ({ title: document.getElementById('lv-title').textContent, draw: document.getElementById('lv-drawlbl').textContent, mat: document.getElementById('lv-matlbl').textContent, tun: document.getElementById('lv-tunlbl').textContent, card: document.getElementById('lv-card').textContent }));
  ok(/Demiryolu 1/.test(r1.title) && r1.draw === 'Ray döşe' && r1.mat === 'Ray' && r1.tun === 'Tünel' && /tren seferi/.test(r1.card), 'demiryolu bölümü açıldı: "' + r1.title + '", araç "' + r1.draw + '", malzeme "' + r1.mat + '", hedef tren seferi');
  await page.locator('#lv-card [data-act="start"]').tap();
  await page.evaluate(() => { RA.app.manual = true; });
  const b101 = await page.evaluate(() => RA.app.lv.level.blds.map((b) => [b.ex, b.ez]));
  await draw([b101[0], [0.6, 2], b101[1]]);
  ok(/istasyon ve turuncu liman bağlandı/.test((await lvToast()).txt), 'parmakla döşenen ray istasyonu limana bağladı: "' + (await lvToast()).txt + '"');
  const w101 = await page.evaluate(() => { const g = RA.app.lv; g.togglePlay(); let t = 0, trains = 0; for (; t < 120 && !g.ended; t += 0.5) { RA.app.advance(0.5); trains = Math.max(trains, g.sim.cars.filter((c) => c.units && c.units.length === 3).length); } return { ended: g.ended, t, trains, del: g.sim.stats.delivered }; });
  ok(w101.ended === 'win' && w101.trains >= 1, 'trenler (lokomotif + 2 vagon) limana ulaştı, bölüm kazanıldı (' + w101.del + ' sefer, ' + w101.t + ' sn)');
  await page.waitForFunction(() => !document.getElementById('lv-card').hidden, null, { timeout: 5000 }).catch(() => {});
  ok(/Sonraki bölüm/.test(await page.locator('#lv-card').textContent()) && /sefer tamamlandı/.test(await page.locator('#lv-card').textContent()), 'kazanma kartı demiryolu sözcükleriyle; sonraki demiryolu bölümü var');
  await page.locator('#lv-card [data-act="next"]').tap(); await page.waitForTimeout(100);
  ok((await page.evaluate(() => RA.app.lv.level.id)) === 102, '"Sonraki bölüm" Demiryolu 2\'yi (İki hat) açtı');
  // bütün demiryolu ve havalimanı bölümleri çözüm yoluyla kazanılır; köprüsüz denemede bazıları kaybedilir
  const SAMPLE = [101, 102, 103, 104, 105, 106, 107, 113, 115, 124, 137, 140, 201, 202, 203, 204, 205, 206, 207, 211, 216, 220, 226, 230, 238];
  const all2 = await page.evaluate((SAMPLE) => SAMPLE.map((id) => RA.LV.find(id)).map((L) => {
    const run = (naive) => {
      RA.app.openLevel(L.id); RA.app.manual = true; const g = RA.app.lv; g.hideCard();
      g.playSolution(naive);
      const info = { tun: g.net.usage.tunnels, runwayHold: g.net.gates.filter((q) => q.runway).length, hillTun: [].concat(...Array.from(g.net.strokeTun.values())).length };
      g.togglePlay(); let t = 0; for (; t < 500 && !g.ended; t += 0.5) RA.app.advance(0.5);
      return Object.assign(info, { ended: g.ended, del: g.sim.stats.delivered, launched: g.sim.stats.launched, peak: g.sim.stats.peak, len: Math.round(g.net.usage.len) });
    };
    const sol = run(false), naive = [204, 211, 238].includes(L.id) ? run(true) : null; // demiryolu: test/bolumler.cjs düz hat denemesi
    return { id: L.id, n: L.n, mode: L.mode, name: L.name, goal: L.goal, sol, naive };
  }), SAMPLE);
  for (const r of all2) ok(r.sol.ended === 'win', (r.mode === 'rail' ? 'Demiryolu ' : 'Havalimanı ') + r.n + ' (' + r.name + '): çözüm yoluyla kazanıldı (' + r.sol.del + '/' + r.goal + ', ' + r.sol.len + ' m, en çok ' + r.sol.peak + ' bekleyen)');
  for (const r of all2) if (r.naive) ok(r.naive.ended === 'lose', (r.mode === 'rail' ? 'Demiryolu ' : 'Havalimanı ') + r.n + ': köprüsüz denemede kaybedildi (' + r.naive.del + '/' + r.goal + ')');
  const r104 = all2.find((r) => r.id === 104), r203 = all2.find((r) => r.id === 203), r201 = all2.find((r) => r.id === 201);
  ok(r104.sol.hillTun === 1 && r104.sol.tun === 1, 'Demiryolu 4: iki hat dağdan önce birleşti, ana hat dağın içinden tek tünelle geçti');
  ok(r203.sol.runwayHold === 2, 'Havalimanı 3: pisti kesen iki taksi yolu bekleme çizgisi oldu');
  ok(r201.sol.launched >= 2 * r201.goal, 'Havalimanı 1: her uçak önce inip kapıya yanaştı, sonra kapıdan kalkışa gitti (' + r201.sol.launched + ' hareket, ' + r201.goal + ' kalkış)');
  const gl = await page.evaluate(() => { RA.app.openLevel(230); const g = RA.app.lv; g.hideCard(); return g.level.dests.filter((b) => b.role === 'gate').map((b) => g.bldName(b).replace('kapı ', '')).join(''); });
  ok(gl === 'ABCDEFG', 'Havalimanı 30: yedi kapı A–G harfleriyle adlandırıldı (' + gl + ')');
  await page.evaluate(() => { RA.app.openLevel(204); RA.app.manual = true; const g = RA.app.lv; g.hideCard(); g.playSolution(); g.togglePlay(); RA.app.advance(26); document.getElementById('lv-toast').hidden = true; });
  await page.waitForTimeout(1500); await page.evaluate(() => { const v = RA.app.lv.view; v.anims.forEach((a) => a.step(a, 10)); v.anims = []; }); await page.waitForTimeout(300);
  await shot('21-havalimani-kopru');
  await page.evaluate(() => { RA.store.set('lv.set', 'road'); RA.app.showMenu(); });

  console.log('\nYENİ ÖZELLİKLER (KARAYOLU 41–100)');
  // 44 Dörtyol: kesişime dokununca dört seçenek, Döner kavşak YENİ rozetli; seçince halka kurulur ve bölüm kazanılır
  const dn = await page.evaluate(() => {
    RA.store.set('yeniGordu', {}); RA.app.openLevel(44); const g = RA.app.lv; g.hideCard(); RA.app.manual = true;
    for (const st of g.level.solution) if (st[0] === 'road') g.addStroke(st[1].map(([x, z]) => ({ x, z })), null, true);
    const c = g.net.crossings[0]; g.openPick(c);
    const btn = [...document.querySelectorAll('#lv-pick [data-pick]')].filter((b) => !b.hidden);
    const r = { n: btn.length, yeni: btn.some((b) => b.dataset.pick === 'round' && b.classList.contains('yeni')), lab: btn.map((b) => b.querySelector('span').textContent).join(', ') };
    g.choose('round');
    r.round = g.net.nodes.some((q) => q.round) && g.net.lanes.filter((l) => l.ring).length >= 6;
    g.togglePlay(); for (let k = 0; k < 900 && !g.ended; k++) RA.app.advance(0.1);
    r.end = g.ended; return r;
  });
  ok(dn.n === 4 && dn.yeni && dn.round && dn.end === 'win', 'Dörtyol: seçim kutusunda ' + dn.lab + ' (Döner kavşak YENİ), döner kavşak kuruldu, bölüm kazanıldı');
  // 51 Tek yön: araç görünür ve parlar; tek yön aracıyla çizilen yol çizim yönünde tek yönlü ve daha ucuz
  const ow = await page.evaluate(() => {
    RA.app.openLevel(30); const g = RA.app.lv; g.hideCard(); // 25. bölüm: tek yönü öğretir
    const b = document.querySelector('#lv [data-lvtool="oneway"]'), r = { gorunur: !b.hidden, yeni: b.classList.contains('yeni') };
    const st = g.level.solution.find((q) => q[0] === 'road');
    g.setTool('oneway'); g.addStroke(st[1].map(([x, z]) => ({ x, z })), null, true);
    r.ow = g.strokes[0] && g.strokes[0].ow === 1; r.tek = g.net.lanes.length === g.net.edges.length; r.ucuz = g.net.usage.len < G_len(st[1]) * 0.7;
    r.sondu = !b.classList.contains('yeni'); g.setTool('road'); return r;
    function G_len(p) { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; }
  });
  ok(ow.gorunur && ow.yeni && ow.ow && ow.tek && ow.ucuz && ow.sondu, 'Tek yön (25. bölüm): düğme YENİ rozetiyle parladı, çizilen yol tek şerit ve %40 daha ucuz, kullanınca rozet söndü');
  // 61 Otoyol: örnek çözüm otoyol şeritleri kurar ve kazanır
  const hw = await page.evaluate(() => {
    RA.app.openLevel(61); const g = RA.app.lv; g.hideCard(); g.playSolution();
    const r = { hw: g.net.lanes.some((l) => l.vk > 1), gorunur: !document.querySelector('#lv [data-lvtool="highway"]').hidden };
    g.togglePlay(); for (let k = 0; k < 900 && !g.ended; k++) RA.app.advance(0.1);
    r.end = g.ended; return r;
  });
  ok(hw.hw && hw.gorunur && hw.end === 'win', 'Otoyol: otoyol aracı görünür, otoyol şeritleri hızlı, bölüm kazanıldı');
  // 71 Ambulans: ambulans çıkar, ışıklar yol verir, zamanında varır
  const am = await page.evaluate(() => {
    RA.app.openLevel(71); const g = RA.app.lv; g.hideCard(); g.playSolution(); g.togglePlay();
    let goruldu = false; for (let k = 0; k < 900 && !g.ended; k++) { RA.app.advance(0.1); if (g.sim.cars.some((c) => c.amb)) goruldu = true; }
    return { goruldu, ok: g.sim.stats.ambOk, gec: g.sim.stats.ambLate, end: g.ended, kart: (document.getElementById('lv-card').textContent || '').includes('Ambulans') };
  });
  ok(am.goruldu && am.ok > 0 && am.gec === 0 && am.end === 'win', 'Ambulans: ' + am.ok + ' ambulans zamanında vardı, bölüm kazanıldı');
  // strateji araçları
  const st = await page.evaluate(() => {
    const r = {};
    // ışık önceliği (3. bölüm): seçim kutusunda satır görünür, dikey öncelik evreyi seçer
    RA.app.openLevel(2); let g = RA.app.lv; g.hideCard(); g.playSolution(); const c = g.net.crossings[0]; g.openPick(c);
    r.isikSatir = !document.querySelector('.lv-pick-isik').hidden; r.donerYok = !document.querySelector('#lv-pick [data-pick="round"]') || document.querySelector('#lv-pick [data-pick="round"]').hidden;
    g.isikSec(1); r.oncelik = g.net.nodes.some((n) => n.kind === 'j' && n.oncelik >= 0); g.closePick();
    // trafik haritası (30. bölüm): şeritler boyanır
    RA.app.openLevel(34); g = RA.app.lv; g.hideCard(); g.playSolution(); g.togglePlay(); for (let k = 0; k < 200; k++) RA.app.advance(0.1); g.haritaAc(true);
    r.harita = !!(g.view.haritaG && g.view.haritaG.children.length > 0 && g.view.haritaG.children.length === g.net.lanes.filter((l) => l.len >= 0.3).length) && document.getElementById('lv-harita').getAttribute('aria-pressed') === 'true'; g.haritaAc(false);
    // otobüs (64. bölüm): hat açılır, bölüm kazanılır
    RA.app.openLevel(64); g = RA.app.lv; g.hideCard(); r.otobusDugme = !document.querySelector('#lv [data-lvtool="bus"]').hidden; g.playSolution(); r.hat = (g.net.hatlar || []).length === 1;
    g.togglePlay(); for (let k = 0; k < 1500 && !g.ended; k++) RA.app.advance(0.1); r.otobus = g.ended;
    // akşam dönüşü (52. bölüm): yarıda akşam olur, araçlar eve döner, bölüm kazanılır
    RA.app.openLevel(52); g = RA.app.lv; g.hideCard(); g.playSolution(); g.togglePlay(); for (let k = 0; k < 1500 && !g.ended; k++) RA.app.advance(0.1);
    r.aksam = g.sim.aksamOldu; r.aksamSon = g.ended; r.gorev = !!document.querySelector('#lv-card .lv-gorev') || !!(RA.store.get('lv.gorev', {}) || {})[52];
    // para (91. bölüm): göstergede para, örnek çözüm kazançla tamamlanır
    RA.app.openLevel(91); g = RA.app.lv; g.hideCard(); g.hud(true); r.paraEtiket = document.getElementById('lv-matlbl').textContent;
    g.playSolution(); g.sim.setNet(g.net); g.running = true; g.started = true; for (let k = 0; k < 1500 && !g.ended; k++) RA.app.advance(0.1); r.para = g.ended;
    RA.app.manual = false; RA.app.showMenu(); return r;
  });
  ok(st.isikSatir && st.oncelik && st.donerYok, 'Işık önceliği: seçim kutusunda satır var, dikey öncelik seçildi; 44. bölümden önce döner kavşak seçeneği yok');
  ok(st.harita, 'Trafik haritası: düğmeyle açıldı, şeritler beklemeye göre boyandı');
  ok(st.otobusDugme && st.hat && st.otobus === 'win', 'Otobüs (64): düğme görünür, hat açıldı, bölüm kazanıldı');
  ok(st.aksam && st.aksamSon === 'win', 'Akşam dönüşü (52): yarıda akşam oldu, araçlar eve döndü, bölüm kazanıldı');
  ok(st.paraEtiket === 'Para' && st.para === 'win', 'Para (91): göstergede para, örnek çözüm kazançla tamamlandı ve kazandı');
  await page.waitForTimeout(300);

  console.log('\nSERBEST ATÖLYE — GERÇEK ŞEHİR: İLK MAHALLE');
  await atolye('road');
  ok((await state()) === 'workshop', 'karta dokununca atölye açıldı');
  await page.evaluate(() => { RA.app.manual = true; });
  const start = await page.evaluate(() => { const ws = RA.app.ws; let n = 0, rail = 0, other = 0; ws.grid.each((c) => c.pieces.forEach((q) => (q.type === 'road' ? n++ : q.type === 'rail' ? rail++ : other++))); return { size: [ws.grid.cols, ws.grid.rows], n, rail, other, jc: ws.sim.jc.size, lots: ws.sim.lots.size, places: ws.city.places.length, acik: ws.world.acikSayi(), title: document.getElementById('ws-title').textContent }; });
  ok(start.size[0] === 40 && start.size[1] === 56 && start.title === 'Şehir', 'dünya 40 × 56 kare (5 × 7 bölge), başlık "Şehir"');
  ok(start.acik === 9, 'oyun ortadaki 3×3 bölgeyle (ilk mahalle, planlı büyümeye geniş kare alan) başlıyor; kalan bölgeler bulutların altında');
  ok(start.jc === 4 && start.lots === 0 && start.places === 0 && start.rail === 56 && start.other === 0, 'ilk mahallede dört ışıklı kavşak; batıdan ve güneyden şehirlerarası yol, kuzeyden güneye demiryolu (' + start.n + ' yol, ' + start.rail + ' ray karesi)');
  const arazi = await page.evaluate(() => { const ws = RA.app.ws, A = RA.WS.A, n = {}; for (const k in A) n[k] = 0; for (let j = 0; j < 56; j++) for (let i = 0; i < 40; i++) for (const k in A) if (ws.world.tur(i, j) === A[k]) n[k]++; return n; });
  ok(arazi.DENIZ > 150 && arazi.NEHIR > 25 && arazi.DAG > 40 && arazi.OVA > 100 && arazi.KUM > 20 && arazi.ORMAN > 40, 'haritada deniz, kumsal, nehir, dağ, orman ve ova var (' + Object.entries(arazi).map(([k, v]) => k.toLowerCase() + ' ' + v).join(', ') + ')');
  const bulut = await page.evaluate(() => { const w = RA.app.ws.world; return { perde: w.perde.length, levha: w.levhalar.length, adlar: w.sinirlar().map((s) => w.ad(s.cx, s.cz)) }; });
  ok(bulut.perde >= 20 && bulut.levha >= 4, 'kilitli bölgelerin üstünde bulut var; ilk mahalleye komşu bölgelerde ad levhası (' + bulut.adlar.join(', ') + ')');
  const corners = await page.evaluate(() => { const ws = RA.app.ws, n = ws.net; const pts = [[8, 24], [23, 24], [8, 39], [23, 39]].map(([i, j]) => RA.project(new THREE.Vector3(n.cx(i), 0, n.cz(j)), ws.camera, RA.app.w, RA.app.h)); return pts.every((q) => q.x > 0 && q.x < RA.app.w && q.y > 90 && q.y < RA.app.h - 120); });
  ok(corners, 'açılışta ilk mahallenin tamamı ekranda (üst şeridin altında)');
  ok(/İlk mahallen hazır/.test((await toastTxt()).txt), 'açılış notu: "' + (await toastTxt()).txt + '"');
  await page.waitForTimeout(300); await shot('01-sehir-baslangic');

  console.log('\nÇİZİM KURALLARI');
  await page.locator('#ws [data-tool="road"]').tap();
  await drag([[9, 31], [18, 31]]);
  ok([await pieces(12, 31), await pieces(16, 31)].every((pc) => pc.length === 1 && pc[0].n === 4), 'parmakla çizilen yol iki sokağı kesince iki dört kollu kavşak oluştu');
  ok(await page.evaluate(() => ['12,31,0', '16,31,0'].every((k) => RA.app.ws.sim.jc.has(k))), 'yeni kavşaklara ışık ve yapay zekâ denetleyicisi eklendi');
  await page.locator('#ws [data-style="bridge"]').tap();
  await drag([[14, 31], [14, 37]]);
  let pc = await pieces(14, 34);
  ok(pc.some((q) => q.lv === 1) && pc.some((q) => q.lv === 0), 'Köprü: yeni yol sokağın üstünden geçti');
  await page.locator('#ws [data-style="tunnel"]').tap();
  await drag([[18, 37], [23, 37]]);
  ok((await pieces(20, 37)).some((q) => q.lv === -1), 'Alt geçit (battı çıktı): yeni yol çevre yolunun altından geçti');
  await page.locator('#ws [data-style="grade"]').tap();
  await page.locator('#ws [data-tool="runway"]').tap();
  await drag([[13, 26], [13, 30]]);
  const tt = await toastTxt();
  ok(tt.err && tt.vis, 'geçersiz çizim reddedildi ve nedeni yazıldı: "' + tt.txt + '"');
  await page.locator('#ws [data-tool="road"]').tap();
  const n0 = await page.evaluate(() => { let n = 0; RA.app.ws.grid.each((c) => (n += c.pieces.length)); return n; });
  await page.evaluate(() => RA.app.ws.applyStroke([26, 25, 24, 23, 22, 21, 20, 19].map((j) => ({ i: 10, j }))));
  const bt = await toastTxt();
  ok(bt.err && /bulutların altı/.test(bt.txt) && n0 === (await page.evaluate(() => { let n = 0; RA.app.ws.grid.each((c) => (n += c.pieces.length)); return n; })), 'bulutlu bölgeye yol çizilemiyor: "' + bt.txt + '"');
  await page.locator('#ws [data-tool="erase"]').tap();
  await drag([[23, 37], [22, 37]]);
  ok((await pieces(23, 37)).length === 0, 'Sil aracı kareleri temizledi');
  await page.locator('#ws-undo').tap();
  ok((await pieces(23, 37)).length === 1, 'Geri al son değişikliği geri getirdi');

  console.log('\nOTOPARK');
  const lots0 = await page.evaluate(() => RA.app.ws.sim.lots.size);
  ok(lots0 === 0, 'oyuncunun çizdiği yolun açıkta biten uçları kendiliğinden otopark olmuyor (' + lots0 + ')');
  await page.locator('#ws [data-tool="lot"]').tap();
  const l45 = await cellXY(13, 29); await page.mouse.click(l45.x, l45.y); await page.waitForTimeout(60);
  pc = await pieces(13, 29);
  ok(pc.length === 1 && pc[0].n === 1 && (await page.evaluate(() => RA.app.ws.sim.lots.size)) === lots0 + 1, 'Otopark aracı: caddenin yanındaki boş kareye dokununca otopark eklendi');
  ok(await page.evaluate(() => RA.app.ws.net.yieldAt.has('13,28,0')), 'otopark girişi caddeye ışıksız, yol veren bir kavşakla bağlandı');
  await page.locator('#ws [data-tool="look"]').tap();

  console.log('\nTALEPLER');
  const dem = await page.evaluate(() => { RA.app.advance(9); const c = RA.app.ws.city; return c.places.map((p) => ({ type: p.type, i: p.i, j: p.j, conn: p.conn })); });
  ok(dem.length >= 1 && !dem[0].conn, 'birkaç saniye sonra ilk talep geldi: ' + dem.map((d) => d.type + ' (' + d.i + ',' + d.j + ')').join(', '));
  ok(dem[0].type === 'mahalle' && /İlk sakinler geliyor/.test((await toastTxt()).txt), 'ilk talep gerekçesiyle geldi: "' + (await toastTxt()).txt + '"');
  const placeOk = await page.evaluate(() => { const ws = RA.app.ws, g = ws.grid; return ws.city.places.every((p) => ws.world.acikMi(p.i, p.j) && [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => { const c = g.cell(p.i + a, p.j + b); return c && c.pieces.some((q) => q.type === 'road'); })); });
  ok(placeOk, 'talep açık bölgede, yolun yanında ya da bir kare içeride');
  await uiTick();
  ok((await page.locator('#ws-dem').getAttribute('data-st')) === 'dem' && /1/.test(await page.locator('#ws-dem').textContent()), 'üstteki talep düğmesi turuncu ve sayıyı gösteriyor');
  ok(await page.evaluate(() => RA.app.ws.city.pins.length === RA.app.ws.city.waiting().length && RA.app.ws.builder.reserved.size >= 1), 'talep karesinde işaret ve yarı saydam bina taslağı var, kare süslerden boşaltıldı');
  await page.waitForTimeout(150); await shot('02-talep-isareti');
  const d0 = await page.evaluate(() => RA.app.ws.view.d);
  await page.locator('#ws-dem').tap(); await page.waitForTimeout(120);
  const d1 = await page.evaluate(() => RA.app.ws.view.d);
  const dk = await page.evaluate(() => { const k = document.getElementById('ws-kart'); return { acik: !k.hidden, b: k.querySelector('b').textContent, p: k.querySelector('p').textContent, d: [...k.querySelectorAll('.dugmeler button')].map((x) => x.textContent) }; });
  ok(d1 < d0 * 0.5 && dk.acik && /istiyor/.test(dk.b) && /Yolu bu kareye kadar çiz/.test(dk.p) && dk.d.includes('Yol aracını seç'), 'talep düğmesi kamerayı talebe götürdü ve ne yapılacağını düğmeli kartta yazdı: "' + dk.b + '. ' + dk.p + '" [' + dk.d.join(' | ') + ']');
  await page.evaluate(() => RA.app.ws.kartKapat());
  await page.waitForTimeout(150); await shot('03-talebe-yakinlasma');
  await page.evaluate(() => RA.app.ws.fitView());
  // talebe giden yolu parmakla çiz (boş kareler boyunca en kısa yol)
  const pth = await page.evaluate(() => {
    const ws = RA.app.ws, WS = RA.WS, g = ws.grid, pl = ws.city.waiting()[0];
    const key = (i, j) => i + ',' + j; const prev = new Map([[key(pl.i, pl.j), null]]); const q = [[pl.i, pl.j]];
    while (q.length) {
      const [i, j] = q.shift();
      for (const d of ['N', 'E', 'S', 'W']) {
        const ni = i + WS.DV[d].x, nj = j + WS.DV[d].z; if (!g.inside(ni, nj) || prev.has(key(ni, nj)) || !ws.world.acikMi(ni, nj)) continue;
        const c = g.cell(ni, nj);
        const ramp = ['N', 'E', 'S', 'W'].some((e) => { const n2 = g.cell(ni + WS.DV[e].x, nj + WS.DV[e].z); return n2 && n2.pieces.some((x) => x.lv !== 0); });
        if (!ramp && c.pieces.some((x) => x.type === 'road' && x.lv === 0 && WS.portCount(x.m) === 2)) { const out = [[ni, nj]]; let cur = [i, j]; while (cur) { out.push(cur); cur = prev.get(key(cur[0], cur[1])); } return { type: pl.type, cells: out }; }
        if (c.pieces.length || ws.city.placeAt(ni, nj)) continue;
        prev.set(key(ni, nj), [i, j]); q.push([ni, nj]);
      }
    }
    return null;
  });
  await page.locator('#ws [data-tool="road"]').tap();
  await drag(pth.cells);
  const conn = await page.evaluate(() => { const ws = RA.app.ws; const p = ws.city.places[0]; const L = ws.sim.lots.get(p.i + ',' + p.j); return { conn: p.conn, cap: L && L.cap, place: L && L.place && L.place.type }; });
  ok(conn.conn && conn.place === pth.type && conn.cap >= 6, pth.type + ' yolla bağlandı; kendi binası ve ' + conn.cap + ' araçlık yeri oldu');
  ok(/bağlandı/.test((await toastTxt()).txt), 'bağlanma notu: "' + (await toastTxt()).txt + '"');
  await page.locator('#ws [data-tool="look"]').tap();
  await page.waitForTimeout(150); await shot('04-talep-baglandi');

  console.log('\nYOLCULUKLAR, SIKIŞMA VE MEMNUNİYET');
  const trips = await page.evaluate(() => {
    const ws = RA.app.ws, sim = ws.sim; const into = new Set(), out = new Set(); let uturn = 0, noDest = 0, maxStill = 0, maxCars = 0;
    const t0 = sim.carTarget();
    for (let k = 0; k < 240; k++) {
      RA.app.advance(0.5);
      for (const c of sim.cars) {
        if (c.fade) continue;
        if (c.mv.kind === 'uturn') uturn++;
        if (!c.dest) noDest++;
        if (c.mv.kind === 'park') into.add(c.id);
        if (c.mv.kind === 'unpark') out.add(c.id);
        maxStill = Math.max(maxStill, c.still);
      }
      maxCars = Math.max(maxCars, sim.cars.length);
    }
    return { into: into.size, out: out.size, uturn, noDest, maxStill, done: sim.stats.cars, giveUp: sim.stats.giveUp || 0, t0, t1: sim.carTarget(), maxCars, places: ws.city.places.length };
  });
  ok(trips.noDest === 0 && trips.uturn === 0, 'her aracın bir varış yeri var; amaçsız dönüş ve U dönüşü yok');
  ok(trips.into >= 5 && trips.out >= 10, 'araçlar otoparklara/binalara girip kayboldu (' + trips.into + '), sonra oradan başka araçlar çıktı (' + trips.out + ')');
  ok(trips.places >= 3, '2 dakikada yeni talepler geldi (' + trips.places + ' yer)');
  ok(trips.t1 > trips.t0, 'şehir büyüdükçe trafik artıyor (araç hedefi ' + trips.t0 + ' → ' + trips.t1 + ')');
  ok(trips.maxStill <= 46 && trips.giveUp <= 2, 'kalıcı kilitlenme yok (en uzun duruş ' + Math.round(trips.maxStill) + ' sn, ' + trips.giveUp + ' araç vazgeçti); ' + trips.done + ' yolculuk tamamlandı');
  const jam = await page.evaluate(() => { const ws = RA.app.ws, city = ws.city; city.jams = [{ n: 6, w: 20, i: 16, j: 28 }]; city.visuals(1, ws.view.d); return city.jamRings[0].visible; });
  ok(jam, 'sıkışan kavşakta kırmızı halka görünür');
  await uiTick();
  const moodTxt = await page.locator('#ws-mood b').textContent();
  ok(/^%\d+$/.test(moodTxt), 'üst şeritte memnuniyet (' + moodTxt + ') ve aşama (' + (await page.locator('#ws-popn .lv b').textContent()) + ', ' + (await page.locator('#ws-popn .lv > span:not(.meter)').textContent()) + ' kişi) görünüyor');
  await page.locator('#ws-mood').tap();
  ok(/^Memnuniyet %\d+/.test((await toastTxt()).txt), 'memnuniyete dokununca nedeni yazıyor: "' + (await toastTxt()).txt + '"');
  await page.locator('#ws-popn').tap();
  ok(/kişi/.test((await toastTxt()).txt), 'aşamaya dokununca sonraki aşama yazıyor: "' + (await toastTxt()).txt + '"');
  const roles = await page.evaluate(() => { const sim = RA.app.ws.sim; let home = 0, toHome = 0; for (let k = 0; k < 60; k++) { RA.app.advance(0.5); for (const c of sim.cars) if (c.role === 'home' && c.dest && !c.counted) { c.counted = true; home++; const L = c.dest.kind === 'lot' && sim.lots.get(c.dest.key); if (L && L.role === 'home') toHome++; } } return { home, toHome }; });
  ok(roles.home >= 3 && roles.toHome / roles.home < 0.3, 'mahalleden çıkan araçlar başka yerlere (iş, okul, otopark, şehir dışı) gidiyor (' + roles.home + ' araçtan ' + roles.toHome + ' tanesi başka mahalleye)');
  const gate = await page.evaluate(() => { const ws = RA.app.ws, c = ws.city; while (c.waiting().length) c.places.splice(c.places.indexOf(c.waiting()[0]), 1); const n0 = c.places.length, r0 = c.residents(); c.mood = 20; c.nextT = 0; c.gateHintT = 0; c.update(0.1); return { n0, n1: c.places.length, grew: c.residents() > r0 + 0.01, toast: document.getElementById('ws-toast').textContent }; });
  ok(gate.n1 === gate.n0 && !gate.grew && /büyümek istiyor/.test(gate.toast), 'memnuniyet düşükken şehir büyümüyor ve nedenini söylüyor: "' + gate.toast + '"');
  const lvl = await page.evaluate(() => { const c = RA.app.ws.city; const was = c.level(); c.places.push({ id: 999, i: 0, j: 0, type: 'mahalle', conn: true, grow: 1, age: 0, cAge: 0, face: 'S' }); c.mood = 90; c.update(0.1); const now = c.level(); c.places.pop(); c.lvl = was; return { was, now, toast: document.getElementById('ws-toast').textContent }; });
  ok(lvl.now > lvl.was && /Tebrikler/.test(lvl.toast), 'nüfus eşiği geçilince aşama atlanıyor: "' + lvl.toast + '"');
  await shot('05-sehir-buyudu');

  console.log('\nSAAT: SABAH VE AKŞAM TRAFİĞİ, GECE');
  const saat = await page.evaluate(() => {
    const ws = RA.app.ws, c = ws.city, sim = ws.sim, t0 = c.t, r = {};
    for (const [ad, h] of [['sabah', 8], ['gunduz', 13], ['aksam', 18], ['gece', 23]]) { c.t = ((h - 7 + 24) % 24) * 300 / 24; ws.world.gun(c.saat()); r[ad] = { dl: c.dilim(), hedef: sim.carTarget(), gece: ws.world.night, lamba: RA.WS.LAMBA.emissiveIntensity }; }
    c.t = ((18 - 7) * 300) / 24; ws.cityUI();
    r.chip = document.querySelector('#ws-saat b').textContent; r.chipDl = document.getElementById('ws-saat').dataset.dl;
    c.t = t0; ws.world.gun(c.saat());
    return r;
  });
  ok(saat.sabah.dl === 'sabah' && saat.aksam.dl === 'aksam' && saat.gece.dl === 'gece' && saat.gunduz.dl === 'gunduz', 'gün 5 dakika sürüyor: sabah, gündüz, akşam ve gece dilimleri');
  ok(saat.sabah.hedef > saat.gunduz.hedef && saat.gece.hedef < saat.gunduz.hedef, 'sabah ve akşam trafiği yoğun, gece sakin (araç hedefi sabah ' + saat.sabah.hedef + ', gündüz ' + saat.gunduz.hedef + ', gece ' + saat.gece.hedef + ')');
  ok(saat.gece.gece > 0.9 && saat.gece.lamba > 2 && saat.gunduz.lamba === 0, 'gece karanlık, sokak lambaları yanıyor; gündüz sönük');
  ok(saat.chip === '18:00' && saat.chipDl === 'aksam', 'üst şeritte saat (' + saat.chip + ') ve akşam trafiği rengi');
  await page.locator('#ws-saat').tap();
  ok(/^(İlkbahar|Yaz|Sonbahar|Kış), \d+\. gün · Saat \d\d:\d\d · /.test((await toastTxt()).txt), 'saate dokununca mevsim, gün ve trafiğin durumu yazıyor: "' + (await toastTxt()).txt + '"');

  console.log('\nHAVA: YAĞMUR, SİS, KAR');
  const hv = await page.evaluate(() => {
    const ws = RA.app.ws, c = ws.city, t0 = c.t, say = {};
    for (let d = 0; d < 80; d++) { c.t = d * 300 + 10; const h = c.hava(); say[h] = (say[h] || 0) + 1; }
    c.t = 0; const ilk = c.hava(); c.t = t0;
    const r = { say, ilk };
    c.havaSon = 'acik'; c.havaZorla = 'kar'; c.update(0.05); ws.cityUI(); ws.frame(0.016);
    r.k = c.havaK(); r.toast = document.getElementById('ws-toast').textContent; r.cip = document.getElementById('ws-saat').dataset.hava; r.katman = document.getElementById('ws-yagis').className;
    RA.app.advance(5); let enHizli = 0; for (let k = 0; k < 40; k++) { RA.app.advance(0.25); for (const q of ws.sim.cars) if (!q.ozel) enHizli = Math.max(enHizli, q.v / q.P.v0); }
    r.enHizli = enHizli;
    c.havaZorla = 'yagmur'; c.update(0.05); r.yagmur = document.getElementById('ws-toast').textContent;
    c.havaZorla = null; c.update(0.05); ws.frame(0.016);
    return r;
  });
  ok(hv.ilk === 'acik' && hv.say.acik === 80, 'hava olayları kapalı: 80 günün hepsinde hava açık');
  ok(hv.k < 0.75 && hv.enHizli <= hv.k + 0.02, 'karda araçlar yavaşlıyor (en hızlı araç azami hızının %' + Math.round(hv.enHizli * 100) + '\'i)');
  ok(/Kar yağıyor/.test(hv.toast) && hv.cip === 'kar' && /kar/.test(hv.katman), 'kar başlayınca söylendi, saatte kar simgesi ve ekranda kar taneleri var: "' + hv.toast + '"');
  ok(/Yağmur başladı/.test(hv.yagmur), 'yağmur başlayınca söylendi: "' + hv.yagmur + '"');

  console.log('\nMEVSİMLER');
  const mv = await page.evaluate(async () => {
    const ws = RA.app.ws, c = ws.city, W = ws.world, t0 = c.t, r = {};
    const gun = (d) => { c.t = d * 300 + 60; return c.mevsim().id; };
    r.sira = [0, 3, 6, 9, 12].map(gun).join(',');
    const say = { yaz: {}, kis: {} };
    for (let d = 1; d < 240; d++) { c.t = d * 300 + 10; const m = c.mevsim().id; if (say[m]) { const h = c.hava(); say[m][h] = (say[m][h] || 0) + 1; } }
    r.yazKar = say.yaz.kar || 0; r.kisKar = say.kis.kar || 0; r.yazAcik = say.yaz.acik || 0; r.kisAcik = say.kis.acik || 0;
    const okul = { type: 'okul', grow: 1 }, plaj = { type: 'plaj', grow: 1 };
    gun(4); r.yaz = [c.weight(okul), c.weight(plaj)]; gun(10); r.kis = [c.weight(okul), c.weight(plaj)];
    r.gunYaz = RA.WS.World.gecelik(19.6, 'yaz'); r.gunKis = RA.WS.World.gecelik(19.6, 'kis'); r.sabahKis = RA.WS.World.gecelik(6.8, 'kis'); r.sabahYaz = RA.WS.World.gecelik(6.8, 'yaz');
    // görünüş: sonbaharda yapraklar sarı-turuncu
    const im = W.ims.yuvarlak, n = Math.min(im.count, 200), ort = (m) => { W.mevsimAyarla(m); let rr = 0, gg = 0; for (let k = 0; k < n; k++) { rr += im.instanceColor.array[k * 3]; gg += im.instanceColor.array[k * 3 + 1]; } return [rr / n, gg / n]; };
    r.yazR = ort('yaz'); r.guzR = ort('sonbahar'); r.kisR = ort('kis');
    // mevsim değişince söylenir
    const eski = ws.onMevsim; let yeni = null; ws.onMevsim = (m) => { yeni = m.id; eski.call(ws, m); };
    c.t = 2 * 300 + 280; c.update(0.05); c.t = 3 * 300 + 5; c.update(0.05); ws.onMevsim = eski;
    await new Promise((s) => setTimeout(s, 60)); r.yeni = yeni; r.toast = document.getElementById('ws-toast').textContent;
    ws.toast(c.saatText()); r.saat = document.getElementById('ws-toast').textContent;
    gun(4); r.yazSabah = c.dilimYazi('sabah'); gun(7); r.guzSabah = c.dilimYazi('sabah');
    c.t = t0; c.mevsimSon = null; c.update(0.01); W.mevsimAyarla(c.mevsim().id);
    return r;
  });
  ok(mv.sira === 'ilkbahar,yaz,sonbahar,kis,ilkbahar', 'mevsimler üçer günde bir değişiyor: ' + mv.sira.replace(/,/g, ' → '));
  ok(mv.yazKar === 0 && mv.kisKar === 0, 'hava olayları kapalı: mevsimler değişse de yağmur ve kar yok');
  ok(mv.yaz[0] < mv.kis[0] && mv.yaz[1] > mv.kis[1] * 5, 'yazın okul tatil (trafik ' + mv.yaz[0].toFixed(2) + '), plaj dolu (' + mv.yaz[1].toFixed(2) + '); kışın plaj boş');
  ok(mv.gunYaz < 0.3 && mv.gunKis > 0.9 && mv.sabahKis > 0.3 && mv.sabahYaz === 0, 'yazın günler uzun, kışın kısa (19.36\'da yaz ışığı ' + mv.gunYaz.toFixed(2) + ', kış ' + mv.gunKis.toFixed(2) + ')');
  ok(mv.guzR[0] > mv.yazR[0] + 0.15 && mv.guzR[0] > mv.guzR[1] && Math.abs(mv.kisR[0] - mv.kisR[1]) < 0.12, 'ağaçlar sonbaharda sarı-turuncu, kışın yapraksız (gri-kahve)');
  ok(/tatil/.test(mv.yazSabah) && !/okula/.test(mv.yazSabah) && /okula/.test(mv.guzSabah), 'yaz sabahı yazısı okulların tatilde olduğunu söylüyor ("' + mv.yazSabah + '"); sonbaharda yine okula gidiliyor');
  ok(mv.yeni === 'yaz' && /Yaz geldi/.test(mv.toast) && /^Yaz, \d+\. gün/.test(mv.saat), 'mevsim değişince söylendi ("' + mv.toast + '"); saatte mevsim ve gün yazıyor');

  console.log('\nHIZ VE TRAFİK HARİTASI');
  const hiz = await page.evaluate(() => { const ws = RA.app.ws; ws.setHiz(1); const t0 = ws.sim.t; RA.app.advance(2); const a = ws.sim.t - t0; ws.setHiz(4); const t1 = ws.sim.t, c1 = ws.city.t; RA.app.advance(2); const b = ws.sim.t - t1, c = ws.city.t - c1; ws.setHiz(1); return { a, b, c }; });
  ok(Math.abs(hiz.b - hiz.a * 4) < 0.05 && Math.abs(hiz.c - hiz.b) < 0.05, 'hız 4× iken trafik ve şehir saati 4 kat hızlı akıyor (2 sn → ' + hiz.b.toFixed(1) + ' sn)');
  const etiket = []; for (let k = 0; k < 3; k++) { await page.locator('#ws-hiz').tap(); etiket.push(await page.locator('#ws-hiz b').textContent()); }
  ok(etiket.join(' ') === '2× 4× 1×', 'hız düğmesi 1× → 2× → 4× → 1× diye dönüyor (' + etiket.join(' → ') + ')');
  await page.locator('#ws-harita').tap();
  const har = await page.evaluate(() => { const ws = RA.app.ws, yol = ws.net.list.filter((x) => x.fam === 'road'); ws.bekle.set(yol[0].i + ',' + yol[0].j, 20); ws.haritaCiz(); const c = new THREE.Color(); ws.haritaIm.getColorAt(0, c); return { acik: ws.haritaAcik, n: ws.haritaIm.count, yol: yol.length, kirmizi: c.r > 0.8 && c.g < 0.4, basili: document.getElementById('ws-harita').getAttribute('aria-pressed'), toast: document.getElementById('ws-toast').textContent }; });
  ok(har.acik && har.n === har.yol && har.kirmizi && har.basili === 'true', 'trafik haritası açıldı: ' + har.n + ' yol karesi bekleme süresine göre boyandı, çok bekleyen kare kırmızı');
  ok(/kırmızı yollar/.test(har.toast), 'haritayı açınca ne gösterdiği yazıyor: "' + har.toast + '"');
  await page.locator('#ws-harita').tap();
  ok(await page.evaluate(() => !RA.app.ws.haritaAcik && !RA.app.ws.haritaIm.visible), 'harita düğmesine yeniden dokununca kapandı');
  const hb = await page.evaluate(() => { const ws = RA.app.ws; RA.store.set('ws.haritaGordu', false); ws.haritaBalon = false; ws.balonKapat(); ws.city.jams = [{ n: 6, w: 20, i: 16, j: 28 }]; ws.frame(0.016); const b = document.getElementById('ws-balon'); const r = { var: !!b && !b.hidden, yon: b && b.dataset.yon, txt: b && b.textContent }; b.click(); r.acildi = ws.haritaAcik; ws.haritaAc(false, true); return r; });
  ok(hb.var && hb.yon === 'sag' && /sıkışmaya başladı/.test(hb.txt) && hb.acildi, 'haritayı hiç açmamış oyuncuya ilk sıkışmada düğmeyi gösteren balon çıktı; balona dokununca harita açıldı');

  console.log('\nBULUTLAR DAĞILIR: YENİ BÖLGELER, LİMAN, GAR, HAVALİMANI');
  await page.evaluate(require('fs').readFileSync(path.join(__dirname, 'baglan.js'), 'utf8'));
  const buyu = await page.evaluate(() => {
    const ws = RA.app.ws, acilan = [];
    const eski = ws.onOpen.bind(ws); ws.onOpen = (b, p, w) => { acilan.push(b + ':' + p.type + ':' + document.getElementById('ws-toast').textContent); eski(b, p, w); acilan[acilan.length - 1] += ' → ' + document.getElementById('ws-toast').textContent; };
    const a0 = ws.world.acikSayi();
    for (let k = 0; k < 2000; k++) { RA.app.advance(0.5); if (k % 10 === 0) window.__baglan(); }
    ws.onOpen = eski;
    return { a0, a1: ws.world.acikSayi(), acilan, places: ws.city.places.filter((p) => p.conn).map((p) => p.type), lvl: ws.city.level(), gemi: ws.world.ships.size, tren: ws.sim.trains.length, seferler: ws.sim.stats.trains, kum: ws.city.places.filter((p) => p.type === 'plaj').every((p) => ws.world.tur(p.i, p.j) === RA.WS.A.KUM), kiyi: ws.city.places.filter((p) => p.type === 'liman').every((p) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => ws.world.tur(p.i + a, p.j + b) === RA.WS.A.DENIZ)), ova: ws.city.places.filter((p) => p.type === 'terminal').every((p) => ws.world.tur(p.i, p.j) === RA.WS.A.OVA) };
  });
  ok(buyu.a1 >= buyu.a0 + 4 && buyu.acilan.length >= 4, 'talepler geldikçe bulutlar dağıldı: ' + (buyu.a1 - buyu.a0) + ' yeni bölge açıldı');
  ok(/Yeni bölge açıldı/.test(buyu.acilan[0] || ''), 'bölge açılınca adıyla duyuruluyor: "' + (buyu.acilan[0] || '').split(' → ')[1] + '"');
  ok(buyu.places.includes('liman') && buyu.kiyi && buyu.gemi >= 1, 'kıyıda liman talebi geldi ve bağlandı; limana gemi geliyor');
  ok(buyu.places.includes('istasyon') && buyu.tren >= 1, 'şehirlerarası demiryolunda istasyon talebi geldi; trenler çalışıyor (' + buyu.tren + ' tren)');
  ok(buyu.places.includes('plaj') && buyu.kum, 'kumsalda plaj talebi geldi');
  ok(buyu.places.includes('terminal') && buyu.ova && buyu.lvl >= 2, 'ilçe olunca ovada havalimanı terminali talebi geldi (aşama ' + buyu.lvl + ')');
  await page.evaluate(() => { RA.app.manual = false; RA.app.ws.fitView(); }); await page.waitForTimeout(2200); await shot('06-sehir-buyudu'); await page.evaluate(() => { RA.app.manual = true; });
  // arazi kuralları: nehirde düz köprü, dağda tünel, denize yol yok
  const kural = await page.evaluate(() => {
    const ws = RA.app.ws, w = ws.world, A = RA.WS.A, g = ws.grid, r = {};
    for (let cz = 0; cz < 3; cz++) for (let cx = 0; cx < 5; cx++) w.ac(cx, cz);
    w.ac(3, 4); w.ac(4, 4); w.ac(4, 5); ws.rebuild();
    const toast = () => document.getElementById('ws-toast').textContent;
    const bos = (i, j) => g.inside(i, j) && !g.cell(i, j).pieces.length && !ws.city.placeAt(i, j);
    const kara = (i, j) => { const a = w.tur(i, j); return a !== A.DENIZ && a !== A.NEHIR && a !== A.DAG && a >= 0; };
    ws.setTool('road'); ws.style = 'grade';
    // nehir: kuzey ve güneyi kara olan boş bir nehir karesi
    let R = null; for (let j = 2; j < 21 && !R; j++) for (let i = 2; i < 29 && !R; i++) if (w.tur(i, j) === A.NEHIR && bos(i, j) && [-2, -1, 1, 2].every((d) => kara(i, j + d) && bos(i, j + d)) && w.tur(i + 1, j) !== A.DENIZ) R = { i, j };
    ws.applyStroke([{ i: R.i, j: R.j - 1 }, { i: R.i, j: R.j }, { i: R.i + 1, j: R.j }]); r.nehirDonus = toast();
    ws.applyStroke([{ i: R.i, j: R.j - 2 }, { i: R.i, j: R.j - 1 }, { i: R.i, j: R.j }, { i: R.i, j: R.j + 1 }, { i: R.i, j: R.j + 2 }]); r.nehirKopru = toast(); r.kopruVar = g.cell(R.i, R.j).pieces.length === 1;
    // dağ: kara – dağ… – kara diye giden boş bir satır ya da sütun (tünel); dağın içinde biten yol (çıkmaz) olmaz
    let D = null;
    for (const [di, dj] of [[1, 0], [0, 1]]) for (let j = 1; j < 23 && !D; j++) for (let i = 1; i < 30 && !D; i++) {
      if (!kara(i, j) || !bos(i, j) || w.tur(i + di, j + dj) !== A.DAG) continue;
      let k = 1; while (w.tur(i + di * k, j + dj * k) === A.DAG && bos(i + di * k, j + dj * k)) k++;
      if (k >= 2 && k <= 11 && kara(i + di * k, j + dj * k) && bos(i + di * k, j + dj * k)) { D = []; for (let q = 0; q <= k; q++) D.push({ i: i + di * q, j: j + dj * q }); }
    }
    ws.applyStroke(D); r.tunel = toast(); r.tunelVar = g.cell(D[1].i, D[1].j).pieces.length === 1;
    let C = null; for (let j = 1; j < 23 && !C; j++) for (let i = 1; i < 30 && !C; i++) for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!C && kara(i, j) && bos(i, j) && w.tur(i + d[0], j + d[1]) === A.DAG && bos(i + d[0], j + d[1]) && w.tur(i + 2 * d[0], j + 2 * d[1]) === A.DAG) C = [{ i, j }, { i: i + d[0], j: j + d[1] }];
    ws.applyStroke(C); r.dagKavsak = toast(); r.dagTek = !g.cell(C[1].i, C[1].j).pieces.length;
    // deniz: kıyıdan denize
    let K = null; for (let j = 33; j < 46 && !K; j++) for (let i = 24; i < 38 && !K; i++) if (kara(i, j) && bos(i, j) && w.tur(i + 1, j) === A.DENIZ && kara(i - 1, j) && bos(i - 1, j) && w.acikMi(i - 1, j) && w.acikMi(i + 2, j)) K = { i, j };
    ws.applyStroke([{ i: K.i - 1, j: K.j }, { i: K.i, j: K.j }, { i: K.i + 1, j: K.j }, { i: K.i + 2, j: K.j }]); r.deniz = toast(); r.denizBos = !g.cell(K.i + 1, K.j).pieces.length;
    ws.setTool('look');
    r.R = R; r.D = D; return r;
  });
  ok(/düz köprü/.test(kural.nehirDonus), 'nehrin üstünde dönen yol reddedildi: "' + kural.nehirDonus + '"');
  ok(kural.kopruVar && /köprü/.test(kural.nehirKopru), 'nehri dik geçen yol kendiliğinden köprü oldu: "' + kural.nehirKopru + '"');
  ok(kural.tunelVar && /tünel/.test(kural.tunel), 'dağın içinden geçen yol tünel oldu: "' + kural.tunel + '"');
  ok(kural.dagTek && /tünel geçer/.test(kural.dagKavsak), 'dağın içinde kavşak kurulamadı: "' + kural.dagKavsak + '"');
  ok(kural.denizBos && /Denize/.test(kural.deniz), 'denize yol yapılamadı: "' + kural.deniz + '"');
  console.log('\nMİNİ HARİTA');
  const mh = await page.evaluate(() => { const ws = RA.app.ws; ws.miniT = 0; ws.frame(0.05); const k = document.getElementById('ws-mini'); return { acik: ws.world.acikSayi(), gorunur: !k.hidden && k.offsetParent !== null, kucuk: k.classList.contains('kucuk') }; });
  ok(mh.acik > 4 && mh.gorunur && !mh.kucuk, 'harita açılmaya başlayınca sağ üstte mini harita göründü (' + mh.acik + ' bölge açık)');
  const renk = await page.evaluate(() => {
    const ws = RA.app.ws, M = ws.mini, W = ws.world, A = RA.WS.A, z = M.zemin.getContext('2d'), px = (i, j) => [...z.getImageData(i * M.K + 1, j * M.K + 1, 1, 1).data];
    let deniz = null, yol = null, bulut = null;
    for (let j = 0; j < RA.WS.ROWS && !deniz; j++) for (let i = 0; i < RA.WS.COLS && !deniz; i++) if (W.tur(i, j) === A.DENIZ && W.acikMi(i, j)) deniz = px(i, j);
    ws.grid.each((c, i, j) => { if (!yol && c.pieces.length === 1 && c.pieces[0].type === 'road' && c.pieces[0].m === (RA.WS.BIT.E | RA.WS.BIT.W) && !ws.city.placeAt(i, j)) yol = [...z.getImageData((i + 0.5) * M.K, (j + 0.5) * M.K, 1, 1).data]; });
    for (let cz = 0; cz < W.CH && !bulut; cz++) for (let cx = 0; cx < W.CW && !bulut; cx++) if (!W.open.has(cx + ',' + cz)) bulut = px(cx * RA.WS.K + 3, cz * RA.WS.K + 3);
    return { deniz, yol, bulut };
  });
  ok(renk.deniz && renk.deniz[2] > renk.deniz[0] + 60 && renk.yol && renk.yol[0] < 90 && renk.bulut && renk.bulut[0] > 200, 'mini haritada deniz mavi, yollar koyu, açılmamış bölgeler bulutlu (beyaz) çizildi');
  const mc = await page.evaluate(() => { const ws = RA.app.ws; ws.view.d = 20; ws.clampView(); ws.applyCam(); const r = document.querySelector('#ws-mini canvas').getBoundingClientRect(); return { x: r.left + r.width * (12.5 / 40), y: r.top + r.height * (30.5 / 56) }; });
  await page.mouse.click(mc.x, mc.y);
  const mt = await page.evaluate(() => { const ws = RA.app.ws; return { i: (ws.view.t.x - ws.net.ox) / RA.WS.S, j: (ws.view.t.z - ws.net.oz) / RA.WS.S }; });
  ok(Math.abs(mt.i - 12) < 2.5 && Math.abs(mt.j - 30) < 2.5, 'mini haritada dokunulan yere kamera gitti (kare ' + mt.i.toFixed(1) + ', ' + mt.j.toFixed(1) + ')');
  await page.locator('#ws-mini button').tap();
  const miniK = await page.evaluate(() => ({ kucuk: document.getElementById("ws-mini").classList.contains("kucuk"), kayit: RA.store.get("ws.mini", true) }));
  await page.locator('#ws-mini button').tap();
  const ma = await page.evaluate(() => !document.getElementById('ws-mini').classList.contains('kucuk'));
  ok(miniK.kucuk && miniK.kayit === false && ma, 'köşedeki düğmeyle mini harita küçülüp yeniden açıldı; seçim hatırlanıyor');
  await page.evaluate(() => RA.app.ws.fitView());

  console.log('\nBÜYÜYEN BİNALAR');
  const bb = await page.evaluate(() => {
    const ws = RA.app.ws, c = ws.city, r = {};
    const ev = c.places.filter((p) => p.conn && p.type === 'mahalle').sort((a, b) => a.id - b.id)[0];
    const sayEv = () => [...c.ekVar.keys()].filter((k) => k.endsWith(':' + ev.id)).length;
    ev.grow = 0.2; c.ekGuncelle(ws.net, false); r.s0 = sayEv();
    ev.grow = 0.5; c.ekT = 0; c.update(0.01); r.s1 = sayEv(); r.dogan = !!c.ekDogan;
    ev.grow = 1; c.ekT = 0; c.update(0.01); r.s3 = sayEv();
    r.parca = c.ekIm ? c.ekIm.duvar.count + c.ekIm.cati.count : 0; r.pencere = c.ekIm ? c.ekIm.pencere.count : 0;
    r.bos = [...c.ekVar.values()].every((e) => !ws.grid.cell(e.i, e.j).pieces.length && !c.placeAt(e.i, e.j));
    // yol çizilen kare boşalır: ek binalardan birinin karesine Otopark koymak yerine o kareyi dolu say
    r.toplam = c.ekVar.size;
    return r;
  });
  ok(bb.s0 === 2 && bb.s1 === 3 && bb.s3 >= 4 && bb.dogan, 'mahalle iki evle başlar, büyüdükçe yanına yeni evler yükselir (' + bb.s0 + ' → ' + bb.s1 + ' → ' + bb.s3 + ' kare)');
  ok(bb.parca > 0 && bb.pencere > 0 && bb.bos, 'ek binalar yalnızca boş karelerde; duvar, çatı ve gece yanan pencereleri çizildi (' + bb.toplam + ' kare)');
  const bbK = await page.evaluate(() => { const c = RA.app.ws.city, a = JSON.stringify([...c.ekVar.keys()].sort()); const d = JSON.parse(JSON.stringify(c.serialize())); const yeniden = d.places.filter((p) => p.conn).map((p) => c.asama(p)).join(','), simdi = c.places.filter((p) => p.conn).map((p) => c.asama(p)).join(','); return { ayni: a === JSON.stringify(c.ekHucreler().map((e) => e.i + ',' + e.j + ':' + e.p.id + (e.v ? ':a' : '')).sort()), kayit: yeniden === simdi }; });
  ok(bbK.ayni && bbK.kayit, 'ek binalar kayıttaki büyüme değerlerinden hesaplanıyor: şehir yeniden açılınca aynı yerlerde');

  console.log('\nACİL DURUMLAR: AMBULANS, KAZA, YOL ÇALIŞMASI, YANGIN');
  const ac = await page.evaluate(() => {
    const ws = RA.app.ws, sim = ws.sim, c = ws.city, r = {}, toast = () => document.getElementById('ws-toast').textContent;
    ws.acilKapali = true; // rastgele olaylar bu bölümü karıştırmasın
    r.hastane = sim.hastaneler().length;
    const amb = sim.ambulansGonder(); r.amb = !!amb && amb.type === 'amb';
    let kirmizi = 0, vardi = false; const n0 = sim.stats.acil || 0;
    for (let k = 0; k < 320 && amb && !vardi; k++) { RA.app.advance(0.25); kirmizi = Math.max(kirmizi, amb.wait); vardi = (sim.stats.acil || 0) > n0; }
    r.vardi = vardi; r.kirmizi = kirmizi;
    const kz = sim.kazaYap(); r.kaza = !!kz; r.kazaYazi = toast(); const key = kz && kz.i + ',' + kz.j;
    const ilk = new Set(sim.cars.filter((q) => q.mv && q.mv.i + ',' + q.mv.j === key).map((q) => q.id));
    let giren = 0; for (let k = 0; k < 40; k++) { RA.app.advance(0.25); for (const q of sim.cars) if (q.mv && q.mv.i + ',' + q.mv.j === key && !ilk.has(q.id)) giren++; }
    r.giren = giren; r.isaret = sim.acil.gorsel.has('kaza' + key); r.mem = c.moodText();
    for (let k = 0; k < 200 && sim.acil.kaza.size; k++) RA.app.advance(0.25);
    r.kazaBitti = !sim.acil.kaza.size && !sim.acil.gorsel.has('kaza' + key);
    const yc = sim.calismaYap(true); const yk = yc.i + ',' + yc.j; r.calismaYazi = toast(); let enHizli = 0, gecen = 0;
    for (let k = 0; k < 120; k++) { RA.app.advance(0.25); for (const q of sim.cars) if (q.mv && q.mv.i + ',' + q.mv.j === yk && !q.ozel) { gecen++; enHizli = Math.max(enHizli, q.v / q.P.v0); } }
    r.calisma = enHizli; r.gecen = gecen;
    const ev = c.places.find((p) => p.conn && p.type === 'mahalle' && !p.yangin), g0 = ev.grow;
    r.itfaiye = c.places.some((p) => p.type === 'itfaiye' && p.conn);
    c.yanginCikar(ev); r.yanginYazi = toast(); c.visuals(1, ws.view.d); r.ates = c.ates.size;
    for (let k = 0; k < 440 && ev.yangin > 0; k++) RA.app.advance(0.25);
    r.sonuc = toast(); r.hasar = ev.grow < g0 - 0.01; r.istek = c.needs().some((n) => n.type === 'itfaiye') || c.places.some((p) => p.type === 'itfaiye');
    c.visuals(1, ws.view.d); r.atesSondu = c.ates.size === 0;
    ws.acilKapali = false;
    return r;
  });
  ok(ac.hastane >= 1 && ac.amb && ac.vardi && ac.kirmizi < 2.5, 'hastaneden çıkan ambulans hedefine vardı; önündeki ışıklar ona yeşil yandı (kırmızıda en çok ' + ac.kirmizi.toFixed(1) + ' sn)');
  ok(ac.kaza && ac.isaret && ac.giren === 0 && /Kaza!/.test(ac.kazaYazi), 'kaza olunca yol kapandı (hiçbir araç kaza karesine girmedi), üstünde uyarı işareti var: "' + ac.kazaYazi + '"');
  ok(/yangın ya da kaza/.test(ac.mem), 'kaza memnuniyeti düşürüyor: "' + ac.mem + '"');
  ok(ac.kazaBitti, 'kaza bir süre sonra kalktı, yol yeniden açıldı');
  ok(ac.gecen > 0 && ac.calisma <= 0.55 && /Yol çalışması/.test(ac.calismaYazi), 'yol çalışmasında araçlar yavaş geçti (azami hızın %' + Math.round(ac.calisma * 100) + '\'i)');
  ok(/Yangın!/.test(ac.yanginYazi) && ac.ates === 1 && ac.atesSondu, 'yangın çıktı (alev ve duman göründü), sonra bitti: "' + ac.yanginYazi + '"');
  ok(ac.itfaiye ? /söndürdü/.test(ac.sonuc) && !ac.hasar : ac.hasar && ac.istek && /zarar verdi/.test(ac.sonuc), ac.itfaiye ? 'itfaiye yetişip yangını söndürdü: "' + ac.sonuc + '"' : 'itfaiye yokken bina hasar gördü ve şehir itfaiye istiyor: "' + ac.sonuc + '"');

  console.log('\nŞEHİR GÖREVLERİ');
  const gv = await page.evaluate(() => { const ws = RA.app.ws, c = ws.city; for (let k = 0; k < 6; k++) c.gorevBak(); ws.cityUI(); return { tamam: c.gorev.tamam.slice(), ozel: c.gorev.ozel, cip: document.getElementById('ws-gorev').textContent, acik: c.gorevler().map((g) => g.id) }; });
  ok(['ilk', 'uc', 'kasaba', 'liman', 'istasyon'].every((g) => gv.tamam.includes(g)), 'şehir büyürken görevler kendiliğinden tamamlandı (' + gv.tamam.join(', ') + ')');
  ok(gv.ozel.kopru && gv.ozel.tunel && gv.tamam.includes('kopru') && gv.tamam.includes('tunel'), 'nehre köprü ve dağa tünel çizilince o görevler de tamamlandı');
  ok(/^\d+\/16/.test(gv.cip) && gv.acik.length === 3, 'üstte görev şeridi: "' + gv.cip + '"; aynı anda üç görev açık (' + gv.acik.join(', ') + ')');
  await page.locator('#ws-gorev').tap();
  const gp = await page.evaluate(() => { const p = document.getElementById('ws-gpanel'); return { acik: !p.hidden, li: p.querySelectorAll('li').length, bar: p.querySelectorAll('.bar i').length, h: p.querySelector('h3').textContent }; });
  ok(gp.acik && gp.li === 3 && gp.bar === 3 && /Şehir görevleri/.test(gp.h), 'göreve dokununca panel açıldı: üç görev, ilerleme çubukları ve ipuçları (' + gp.h + ')');
  await page.mouse.click(60, 600); await page.waitForTimeout(100);
  ok(await page.evaluate(() => document.getElementById('ws-gpanel').hidden), 'panelin dışına dokununca kapandı');
  // havalimanı: ovaya pist ve taksi yolu çizilince uçaklar iner, kalkar
  const ucak = await page.evaluate(() => {
    const ws = RA.app.ws, w = ws.world; w.ac(1, 5); w.ac(0, 5); ws.rebuild();
    ws.setTool('runway'); ws.applyStroke([{ i: 3, j: 47 }, { i: 4, j: 47 }, { i: 5, j: 47 }, { i: 6, j: 47 }, { i: 7, j: 47 }, { i: 8, j: 47 }, { i: 9, j: 47 }]);
    ws.setTool('taxi'); ws.applyStroke([{ i: 6, j: 47 }, { i: 6, j: 46 }, { i: 6, j: 45 }]); ws.applyStroke([{ i: 8, j: 47 }, { i: 8, j: 46 }, { i: 8, j: 45 }]);
    ws.setTool('look');
    for (let k = 0; k < 160; k++) RA.app.advance(1);
    return { rw: ws.net.runways.length, land: ws.sim.stats.land, takeoff: ws.sim.stats.takeoff };
  });
  ok(ucak.rw === 1 && ucak.land >= 1, 'ovaya pist ve taksi yolu çizilince uçaklar indi (' + ucak.land + ' iniş, ' + ucak.takeoff + ' kalkış)');
  await page.waitForTimeout(150); await shot('07-havalimani');

  console.log('\nYAKINLAŞTIRMA VE KAYDIRMA');
  await page.evaluate(() => RA.app.ws.fitView());
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('#ws .ws-zoom')).display === 'none'), 'atölyede de yakınlaştırma düğmesi yok (iki parmakla)');
  const v0 = await page.evaluate(() => ({ d: RA.app.ws.view.d, x: RA.app.ws.view.t.x, z: RA.app.ws.view.t.z }));
  await page.evaluate(() => { const m = { x: RA.app.w / 2, y: RA.app.h / 2 }; RA.app.ws.zoomAt(m.x, m.y, 0.66); RA.app.ws.zoomAt(m.x, m.y, 0.66); });
  const a = { x: 200, y: 420 };
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x - 120, a.y + 160, { steps: 10 }); await page.mouse.up();
  const v2 = await page.evaluate(() => ({ x: RA.app.ws.view.t.x, z: RA.app.ws.view.t.z }));
  ok(Math.hypot(v2.x - v0.x, v2.z - v0.z) > 2, 'İzle aracında tek parmakla sürükleyince harita kaydı');
  const pinch = await page.evaluate(() => {
    const el = document.getElementById('gl'); const r = el.getBoundingClientRect();
    const ev = (type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: r.left + x, clientY: r.top + y, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: id === 1 }));
    const d0 = RA.app.ws.view.d;
    ev('pointerdown', 1, 160, 400); ev('pointerdown', 2, 230, 400);
    for (let k = 1; k <= 6; k++) { ev('pointermove', 1, 160 - k * 6, 400); ev('pointermove', 2, 230 + k * 6, 400); }
    ev('pointerup', 1, 124, 400); ev('pointerup', 2, 266, 400);
    const d1 = RA.app.ws.view.d;
    ev('pointerdown', 3, 120, 400); ev('pointerdown', 4, 270, 400);
    for (let k = 1; k <= 6; k++) { ev('pointermove', 3, 120 + k * 8, 400); ev('pointermove', 4, 270 - k * 8, 400); }
    ev('pointerup', 3, 168, 400); ev('pointerup', 4, 222, 400);
    return { d0, d1, d2: RA.app.ws.view.d };
  });
  ok(pinch.d1 < pinch.d0 && pinch.d2 > pinch.d1, 'iki parmakla açınca yakınlaştı, kapatınca uzaklaştı (' + pinch.d0.toFixed(0) + ' → ' + pinch.d1.toFixed(0) + ' → ' + pinch.d2.toFixed(0) + ')');
  const uzak = await page.evaluate(() => { const ws = RA.app.ws; ws.fitView(); for (let k = 0; k < 12; k++) ws.zoomAt(RA.app.w / 2, RA.app.h / 2, 1.4); return { d: ws.view.d, hepsi: ws.fitAll.d, acik: ws.fit.d }; });
  ok(uzak.d >= uzak.hepsi * 0.98 && uzak.d <= Math.max(uzak.hepsi * 1.03, uzak.acik * 1.05), 'uzaklaşınca bütün harita (bulutlu bölgeler, deniz, dağlar) görülebiliyor');
  await page.evaluate(() => RA.app.ws.fitView());

  console.log('\nYAPAY ZEKÂ VE ELLE YÖNETİM');
  const hist = await page.evaluate(() => { const seen = new Set(); for (let k = 0; k < 50; k++) { RA.app.advance(0.5); for (const J of RA.app.ws.sim.jc.values()) seen.add(J.key + ':' + (J.flash ? 'flash' : J.green || 'clear')); } return [...seen]; });
  ok(hist.some((h) => /:EW$/.test(h)) && hist.some((h) => /:NS$/.test(h)), 'yapay zekâ ışıkları trafiğe göre kendiliğinden değiştirdi (' + new Set(hist.map((h) => h.split(':')[0])).size + ' kavşak)');
  await page.locator('#ws-menu').tap(); await page.locator('#ws-ai').tap(); // yapay zekâ düğmesi ⋯ menüsünde
  const before2 = await page.evaluate(() => { const J = RA.app.ws.sim.jc.get('16,28,0'); return J.green + '/' + J.pending; });
  await page.evaluate(() => { const ws = RA.app.ws; ws.view.t.set(ws.net.cx(16), 0, ws.net.cz(28)); ws.view.d = 30; ws.clampView(); ws.applyCam(); });
  const c36 = await cellXY(16, 28); await page.mouse.click(c36.x, c36.y);
  const after2 = await page.evaluate(() => { const J = RA.app.ws.sim.jc.get('16,28,0'); return J.green + '/' + J.pending; });
  ok(before2 !== after2, 'yapay zekâ kapalıyken kavşağa dokununca ışık elle değişti (' + before2 + ' → ' + after2 + ')');
  await page.locator('#ws-menu').tap(); await page.locator('#ws-ai').tap();
  ok(await page.evaluate(() => RA.app.ws.sim.ai), 'yapay zekâ yeniden açıldı');

  console.log('\nKAYIT');
  await page.evaluate(() => RA.app.ws.save());
  const saved = await page.evaluate(() => JSON.stringify([RA.app.ws.grid.serialize(), RA.app.ws.city.places.map((p) => [p.type, p.i, p.j, p.conn]), RA.app.ws.world.serialize().sort()]));
  await page.reload(); await page.waitForFunction(() => window.RA && RA.app);
  await atolye('road');
  const loaded = await page.evaluate(() => JSON.stringify([RA.app.ws.grid.serialize(), RA.app.ws.city.places.map((p) => [p.type, p.i, p.j, p.conn]), RA.app.ws.world.serialize().sort()]));
  ok(loaded === saved, 'çizim, talepler ve açılan bölgeler kaydedildi: sayfa yenilenince aynı şehir geldi');
  await page.evaluate(() => RA.app.showMenu());
  await atolye('rail');
  ok(await page.evaluate((acik) => RA.app.state === 'workshop' && JSON.stringify(RA.app.ws.world.serialize().sort()) === JSON.stringify(acik), JSON.parse(saved)[2]), 'demiryolu sekmesinden de aynı şehir açılıyor');
  console.log('\nŞEHİRLERİM: ÜÇ AYRI ŞEHİR');
  // ölçümle kayıt arasında yeni talep gelmesin diye zaman durur
  const s1 = await page.evaluate(() => { RA.app.manual = true; return { yer: RA.app.ws.city.places.length, acik: RA.app.ws.world.acikSayi() }; });
  await page.locator('#ws-menu').tap(); await page.locator('#ws-sehirler').tap();
  const yuvalar = await page.evaluate(() => [...document.querySelectorAll('#ws-spanel .yuva')].map((b) => b.textContent));
  ok(yuvalar.length === 3 && /Şu an/.test(yuvalar[0]) && /Boş/.test(yuvalar[1]) && /Boş/.test(yuvalar[2]), 'Şehirlerim: üç yuva; şu anki şehrin aşaması ve nüfusu yazıyor ("' + yuvalar[0] + '")');
  await page.locator('#ws-spanel [data-yuva="2"]').tap();
  const s2 = await page.evaluate(() => ({ yuva: RA.app.ws.yuva, yer: RA.app.ws.city.places.length, acik: RA.app.ws.world.acikSayi(), baslik: document.getElementById('ws-title').textContent }));
  ok(s2.yuva === 2 && s2.yer === 0 && s2.acik === 9 && s2.baslik === 'Şehir 2', '2. yuvada yeni bir şehir kuruldu (başlık "' + s2.baslik + '")');
  await page.locator('#ws-menu').tap(); await page.locator('#ws-sehirler').tap(); await page.locator('#ws-spanel [data-yuva="1"]').tap();
  const s1b = await page.evaluate(() => { RA.app.manual = false; return { yuva: RA.app.ws.yuva, yer: RA.app.ws.city.places.length, acik: RA.app.ws.world.acikSayi() }; });
  ok(s1b.yuva === 1 && s1b.yer === s1.yer && s1b.acik === s1.acik, '1. yuvaya dönünce eski şehir olduğu gibi geldi (' + s1b.yer + ' yer, ' + s1b.acik + ' bölge)');
  await page.locator('#ws-menu').tap(); await page.locator('#ws-new').tap();
  const fresh = await page.evaluate(() => { const ws = RA.app.ws; let n = 0; ws.grid.each((c) => (n += c.pieces.length)); return { n, places: ws.city.places.length, acik: ws.world.acikSayi(), undo: !document.getElementById('ws-undo').disabled }; });
  ok(fresh.n === start.n + start.rail && fresh.places === 0 && fresh.acik === 9 && fresh.undo, '⋯ › Yeni şehir: ilk mahalleye döndü, talepler sıfırlandı, bölgeler yeniden bulutlandı, eski çizim ↶ ile geri alınabilir');
  // önceki sürümün (12 × 20 tahta) kaydı: şehir ilk mahalleyle baştan başlar
  await page.evaluate(() => { RA.app.showMenu(); RA.store.set('ws.sehir', { v: 2, cols: 12, rows: 20, p: [[3, 3, 'road', 5, 0, '']] }); });
  await atolye('road');
  const mig = await page.evaluate(() => { const ws = RA.app.ws; let n = 0; ws.grid.each((c) => (n += c.pieces.length)); return { n, toast: document.getElementById('ws-toast').textContent }; });
  ok(mig.n === start.n + start.rail && /İlk mahallen/.test(mig.toast), 'önceki sürümün kaydı varsa şehir ilk mahalleyle baştan başlar');
  console.log('\nREHBER: YENİ BAŞLAYANA ADIM ADIM');
  await page.evaluate(() => { RA.store.set('ws.rehber', 0); RA.store.set('ws.yuva', 3); RA.app.showMenu(); });
  await atolye('road');
  await page.evaluate(require('fs').readFileSync(path.join(__dirname, 'baglan.js'), 'utf8')); // sayfa yenilendiği için yardımcı yeniden yüklenir
  const rh = async () => page.evaluate(() => { const ws = RA.app.ws; ws.rehberT = 0; ws.frame(0.5); const b = document.getElementById('ws-balon'); return { r: ws.rehber, b: b && !b.hidden ? b.textContent : '', yon: b && b.dataset.yon, toast: document.getElementById('ws-toast').textContent }; });
  const ilkEkran = await page.evaluate(() => { const ws = RA.app.ws; ws.frame(0.05); const k = document.getElementById('ws-mini'), b = document.getElementById('ws-balon'); return { mini: !k.hidden, balon: b && !b.hidden ? b.textContent : '' }; });
  ok(!ilkEkran.mini && !/Mini harita/.test(ilkEkran.balon), 'yeni oyuncu: mini harita ve balonu rehberden önce çıkmadı (ilk balon rehberin)');
  await page.evaluate(() => { RA.app.manual = true; RA.app.advance(9); });
  let rhD = await rh();
  ok(rhD.r === 1 && rhD.yon === 'alt' && /Yeni talep geldi/.test(rhD.b), 'ilk talep gelince rehber talep düğmesini gösterdi: "' + rhD.b.replace(/^Rehber/, '') + '"');
  ok(!/talep düğmesi/.test(rhD.toast), 'rehber düğmeyi gösterirken üstteki yazı aynı şeyi tekrar etmedi: "' + rhD.toast + '"');
  await page.locator('#ws-dem').tap(); rhD = await rh();
  const kartRehber = await page.evaluate(() => ({ kart: RA.app.ws.kartAcik(), dugme: [...document.querySelectorAll('#ws-kart .dugmeler button')].map((b) => b.textContent).join('|') }));
  ok(rhD.r === 2 && kartRehber.kart && /Yol aracını seç/.test(kartRehber.dugme) && !rhD.b, 'talebe gidince tek yönerge: kart "Yol aracını seç" diyor, rehber balonu kartın üstüne binmedi');
  await page.evaluate(() => RA.app.ws.kartKapat()); rhD = await rh();
  ok(rhD.r === 2 && rhD.yon === 'alt' && /Yol aracını seç/.test(rhD.b), 'kart kapanınca rehber Yol aracını gösterdi');
  await page.locator('#ws [data-tool="road"]').tap(); rhD = await rh();
  ok(rhD.r === 3 && /sürükle/.test(rhD.toast), 'Yol seçilince ne yapacağını yazdı: "' + rhD.toast + '"');
  await page.evaluate(() => { window.__baglan(); RA.app.ws.setTool('look'); }); rhD = await rh();
  ok(rhD.r === 4 && /Şehir görevleri burada/.test(rhD.b), 'ilk bağlantıdan sonra görevleri gösterdi');
  await page.locator('#ws-gorev').tap(); rhD = await rh();
  ok(rhD.r === 5 && !rhD.b, 'görevlere bakınca rehber ilk bölge açılmasını bekliyor');
  await page.evaluate(() => { const ws = RA.app.ws; ws.gorevPanel(false); for (let k = 0; k < 600 && ws.world.acikSayi() === 9; k++) { RA.app.advance(0.5); if (k % 10 === 0) window.__baglan(); } ws.balon(document.getElementById('ws-dem'), 'x', 'x', 'ust'); ws.balonKapat(); ws.focusNext(); });
  rhD = await rh();
  ok(rhD.r === 9, 'ilk bölge açılıp oraya gidince rehber bitti; bir daha çıkmaz');
  console.log('\nBÖLÜM ARAÇLARI ATÖLYEDE: TEK YÖN, DÖNER KAVŞAK, OTOYOL, OTOBÜS HATTI');
  // üçüncü yuvada temiz bir şehir: araçlar ilk mahallenin yollarında denenir
  await page.evaluate(() => { RA.app.showMenu(); RA.WS.City.seed = 7; RA.store.set('ws.sehir.3', null); RA.store.set('ws.city.sehir.3', null); });
  await atolye('road');
  const ar = await page.evaluate(() => {
    const ws = RA.app.ws, g = ws.grid, sim = ws.sim, r = {}, toast = () => document.getElementById('ws-toast').textContent;
    RA.app.manual = true; ws.acilKapali = true;
    r.butonlar = ['oneway', 'otoyol', 'doner', 'bus'].every((t) => document.querySelector('#ws [data-tool="' + t + '"]'));
    ws.setTool('oneway'); ws.applyStroke([29, 30, 31, 32, 33].map((j) => ({ i: 12, j })));
    r.ow = [29, 30, 31, 32, 33].map((j) => g.cell(12, j).pieces[0].ow).join(''); r.owToast = toast();
    ws.setTool('doner'); ws.donerYap({ i: 16, j: 28 }, true); r.rd = !!g.cell(16, 28).pieces[0].rd && ws.net.roundAt.has('16,28,0') && !sim.jc.has('16,28,0'); r.rdToast = toast();
    ws.setTool('otoyol'); ws.applyStroke([35, 36, 37, 38, 39].map((j) => ({ i: 20, j }))); r.hw = [35, 37, 39].every((j) => g.cell(20, j).pieces[0].hw); r.hwToast = toast();
    ws.setTool('lot'); ws.placeLots([{ i: 13, j: 29 }]); ws.placeLots([{ i: 21, j: 37 }]);
    ws.setTool('look');
    let ters = 0, maxStill = 0, hwHiz = 0; const doner = new Set();
    for (let k = 0; k < 240; k++) { RA.app.advance(0.5); for (const c of sim.cars) { if (c.mv && c.mv.i === 12 && c.mv.j >= 29 && c.mv.j <= 33 && c.mv.dout !== 'S' && c.mv.dout !== 'C') ters++; if (c.mv && c.mv.i === 16 && c.mv.j === 28) doner.add(c.id); if (c.mv && c.mv.hw) hwHiz = Math.max(hwHiz, c.v / c.P.v0); maxStill = Math.max(maxStill, c.still); } }
    Object.assign(r, { ters, doner: doner.size, hwHiz, maxStill });
    const lots = [...sim.lots.keys()]; r.lots = lots.length;
    ws.setTool('bus'); const [i1, j1] = lots[0].split(',').map(Number), [i2, j2] = lots[lots.length - 1].split(',').map(Number);
    ws.durakEkle({ i: i1, j: j1 }); ws.durakEkle({ i: i2, j: j2 }); ws.setTool('look'); r.hat = ws.city.hatlar.length; r.hatToast = toast();
    for (let k = 0; k < 200; k++) RA.app.advance(0.5);
    r.otobus = sim.stats.otobus || 0;
    ws.save(); r.kayit = JSON.stringify(g.serialize()); r.hatKayit = JSON.stringify(ws.city.hatlar);
    return r;
  });
  ok(ar.butonlar, 'araç çubuğunda Tek yön, Otoyol, Döner kavşak ve Otobüs hattı düğmeleri var');
  ok(ar.ow === 'SSSSS' && ar.ters === 0, 'tek yön: yol boyunca yön oku kondu, hiçbir araç ters yöne girmedi ("' + ar.owToast + '")');
  ok(ar.rd && ar.doner >= 5 && ar.maxStill < 60, 'döner kavşak: ışıklı kavşak göbekli kavşağa döndü, ' + ar.doner + ' araç kilitlenmeden geçti ("' + ar.rdToast + '")');
  ok(ar.hw && ar.hwHiz > 1.4, 'otoyol: araçlar otoyolda normal hızın ' + ar.hwHiz.toFixed(2) + ' katına çıktı ("' + ar.hwToast + '")');
  ok(ar.lots >= 2 && ar.hat === 1 && ar.otobus >= 2 && /Hat|hat/.test(ar.hatToast), 'otobüs hattı: iki durak arasında hat kuruldu, otobüs ' + ar.otobus + ' kez sefere çıktı; araç değişince hat notu ekranda kaldı ("' + ar.hatToast + '")');
  await page.reload(); await page.waitForFunction(() => window.RA && RA.app);
  await page.evaluate(() => RA.store.set('ws.yuva', 3)); await atolye('road');
  const arK = await page.evaluate(() => ({ kayit: JSON.stringify(RA.app.ws.grid.serialize()), hat: JSON.stringify(RA.app.ws.city.hatlar), rd: RA.app.ws.net.roundAt.has('16,28,0') }));
  ok(arK.kayit === ar.kayit && arK.hat === ar.hatKayit && arK.rd, 'tek yön, döner kavşak, otoyol ve otobüs hattı kaydedildi: yenileyince aynen geldi');
  console.log('\nMETRO VE FERİBOT');
  await page.evaluate(() => { RA.app.showMenu(); RA.WS.City.seed = 7; RA.store.set('ws.sehir.3', null); RA.store.set('ws.city.sehir.3', null); });
  await atolye('road');
  const mf = await page.evaluate(() => {
    const ws = RA.app.ws, W = ws.world, sim = ws.sim, A = RA.WS.A, r = {}, toast = () => document.getElementById('ws-toast').textContent;
    RA.app.manual = true; ws.acilKapali = true;
    r.butonlar = !!document.querySelector('#ws [data-tool="metro"]') && !!document.querySelector('#ws [data-tool="feribot"]');
    // metro İlçe olunca açılır
    ws.cityUI(); r.kilitli = document.querySelector('#ws [data-tool="metro"]').classList.contains('kilit');
    ws.setTool('metro'); r.metroKilit = ws.tool !== 'metro' && /İlçe/.test(toast()); r.kilitToast = toast();
    // kıyı bölgesini aç, ilk mahalleden kıyıya yol çiz
    const j = 30; let iC = -1; for (let i = 39; i > 20; i--) if (W.tur(i, j) !== A.DENIZ && W.tur(i + 1, j) === A.DENIZ) { iC = i; break; }
    W.ac(3, 3); W.ac(4, 3); r.iC = iC;
    ws.setTool('feribot'); ws.iskeleYap({ i: 24, j: 31 }); r.yolsuz = toast();
    ws.setTool('road'); const seq = []; for (let i = 20; i <= iC; i++) seq.push({ i, j }); ws.applyStroke(seq);
    ws.setTool('feribot'); ws.iskeleYap({ i: iC, j }); r.iskToast = toast();
    const p = ws.grid.cell(iC, j).pieces[0]; r.isk = p && p.isk; r.giris = ws.net.entries.some((e) => e.isk && e.i === iC && e.j === j);
    r.gorev = !!ws.city.gorev.ozel.feribot;
    ws.setTool('lot'); ws.placeLots([{ i: 13, j: 29 }]); ws.placeLots([{ i: 21, j: 37 }]);
    ws.setTool('look');
    const F = () => W.feribot(iC, j);
    let gordu = new Set(), yanasti = 0, denize = 0, inen = 0; const binen = new Set();
    for (let k = 0; k < 360; k++) {
      RA.app.advance(0.5);
      const f = F(); if (f && f.st === 'yanas') yanasti++;
      for (const c of sim.cars) {
        if (c.feribot && !gordu.has(c.id)) { gordu.add(c.id); inen++; }
        if (c.mv.exitV && c.prev && c.prev.i === iC && c.prev.j === j && !binen.has(c.id)) { binen.add(c.id); if (!f || f.u - f.dock > 0.6) denize++; }
      }
    }
    Object.assign(r, { yanasti, inen, bindi: binen.size, denize, sefer: F() ? F().sefer : 0, gorunur: F() ? F().g.parent === W.g : false });
    // metro: şehir İlçe olunca iki yer arasında hat
    ws.city.lvl = 2; ws.cityUI(); r.acildi = !document.querySelector('#ws [data-tool="metro"]').classList.contains('kilit');
    const lots = [...sim.lots.keys()]; r.lots = lots.length;
    ws.setTool('metro'); r.metroArac = ws.tool === 'metro';
    const [i1, j1] = lots[0].split(',').map(Number), [i2, j2] = lots[lots.length - 1].split(',').map(Number);
    ws.istasyonEkle({ i: i1, j: j1 }); ws.istasyonEkle({ i: i2, j: j2 }); ws.setTool('look'); r.metro = ws.city.metrolar.length; r.metroToast = toast();
    for (let k = 0; k < 120; k++) RA.app.advance(0.5);
    r.yolcu = sim.stats.metro || 0; r.istasyon = sim.metroluYer ? sim.metroluYer.size : 0; r.tren = ws.city.trenler.length;
    r.gorevSay = RA.WS.City.GOREV.length;
    ws.save(); r.kayit = JSON.stringify(ws.grid.serialize()); r.metroKayit = JSON.stringify(ws.city.metrolar);
    return r;
  });
  ok(mf.butonlar && mf.kilitli && mf.metroKilit, 'Metro ve Feribot düğmeleri var; metro İlçe olmadan açılmıyor ("' + mf.kilitToast + '")');
  ok(/kıyıdaki bu kareye kadar|açık denize/.test(mf.yolsuz), 'yol çizilmemiş kıyıya iskele kurulmadı, nedeni yazdı ("' + mf.yolsuz + '")');
  ok(mf.iC > 0 && mf.isk === 'E' && mf.giris && mf.gorev, 'kıyıya kadar çizilen yolun ucuna feribot iskelesi kuruldu; deniz yanı şehre giriş oldu, görev işlendi ("' + mf.iskToast + '")');
  ok(mf.gorunur && mf.yanasti > 0 && mf.sefer >= 2, 'feribot denizden gelip iskeleye yanaştı ve ' + mf.sefer + ' sefer yaptı');
  ok(mf.inen >= 2 && mf.bindi >= 1 && mf.denize === 0, 'feribot ' + mf.inen + ' araç indirdi, ' + mf.bindi + ' araç bindi; feribot yokken hiçbir araç denize sürmedi (rampada bekledi)');
  ok(mf.acildi && mf.metroArac && mf.metro === 1 && /Metro hattı açıldı/.test(mf.metroToast), 'İlçe olunca metro açıldı; iki istasyonlu hat kuruldu ("' + mf.metroToast + '")');
  ok(mf.tren === 1 && mf.yolcu > 0 && mf.istasyon === 2, 'metro treni istasyonlar arasında gidip geldi, ' + mf.yolcu + ' yolcu taşıdı; iki istasyondan çıkan araba azaldı');
  ok(mf.gorevSay === 16, 'görev listesine "Feribot iskelesi kur" ve "Metro hattı aç" eklendi (16 görev)');
  await page.reload(); await page.waitForFunction(() => window.RA && RA.app);
  await page.evaluate(() => RA.store.set('ws.yuva', 3)); await atolye('road');
  const mfK = await page.evaluate(() => ({ kayit: JSON.stringify(RA.app.ws.grid.serialize()), metro: JSON.stringify(RA.app.ws.city.metrolar), giris: RA.app.ws.net.entries.some((e) => e.isk) }));
  ok(mfK.kayit === mf.kayit && mfK.metro === mf.metroKayit && mfK.giris, 'iskele ve metro hattı kaydedildi: yenileyince aynen geldi');
  console.log('\nDOKUN VE MÜDAHALE ET: KARTLAR, DANIŞMAN, TAŞIMA, YOLSUZ YAPI');
  {
  await page.evaluate(() => { RA.app.showMenu(); RA.WS.City.seed = 7; RA.store.set('ws.sehir.3', null); RA.store.set('ws.city.sehir.3', null); RA.store.set('ws.yuva', 3); });
  await atolye('road');
  await page.evaluate(require('fs').readFileSync(path.join(__dirname, 'baglan.js'), 'utf8'));
  await page.evaluate(() => { RA.app.manual = true; RA.app.ws.acilKapali = true; RA.app.advance(9); });
  const kartOku = () => page.evaluate(() => { const k = document.getElementById('ws-kart'); return k.hidden ? null : { b: k.querySelector('b').textContent, p: k.querySelector('p').textContent, d: [...k.querySelectorAll('.dugmeler button')].map((x) => x.textContent), tur: k.dataset.tur }; });
  const kareyeDokun = async (i, j) => { await page.evaluate(([i, j]) => { const ws = RA.app.ws; ws.view.t.set(ws.net.cx(i), 0, ws.net.cz(j) + 3); ws.view.d = 20; ws.clampView(); ws.applyCam(); }, [i, j]); const q = await cellXY(i, j); await page.mouse.click(q.x, q.y); await page.waitForTimeout(80); };
  const kartDugme = async (ad) => { await page.locator('#ws-kart .dugmeler button', { hasText: ad }).first().tap(); await page.waitForTimeout(80); };
  const talep = await page.evaluate(() => { const q = RA.app.ws.city.waiting()[0]; return { i: q.i, j: q.j }; });
  await kareyeDokun(talep.i, talep.j); let kt = await kartOku();
  ok(kt && kt.tur === 'talep' && /Mahalle yol istiyor/.test(kt.b) && kt.d.join() === 'Yol aracını seç,Yerini değiştir', 'talebe dokununca ne istediği ve ne yapılacağı kartta: "' + (kt && kt.b) + '" [' + (kt && kt.d.join(' | ')) + ']');
  await kartDugme('Yol aracını seç');
  ok(await page.evaluate(() => RA.app.ws.tool === 'road' && document.getElementById('ws-kart').hidden), 'karttaki düğme Yol aracını seçti, kart kapandı');
  await page.evaluate(() => RA.app.ws.setTool('look'));
  await kareyeDokun(16, 28); kt = await kartOku();
  const isik0 = await page.evaluate(() => RA.app.ws.sim.jc.get('16,28,0').green);
  ok(kt && kt.b === 'Işıklı kavşak' && !/YZ|kapat/i.test(kt.p) && ['Işığı değiştir', 'Döner kavşak yap', 'Köprüyle ayır', 'Alt geçitle ayır'].every((d) => kt.d.includes(d)), 'yapay zekâ açıkken kavşağa dokununca "YZ\'yi kapat" demiyor; seçenekleri gösteriyor [' + (kt && kt.d.join(' | ')) + ']');
  await kartDugme('Işığı değiştir');
  const isik = await page.evaluate(() => { const J = RA.app.ws.sim.jc.get('16,28,0'); RA.app.advance(1.5); const a = J.green || J.pending; RA.app.advance(5); const t = document.getElementById('ws-toast'); return { a, b: J.green, elle: J.elle, ai: RA.app.ws.sim.ai, top: t.getBoundingClientRect().top, h: innerHeight, txt: t.textContent }; });
  ok(isik.ai && isik.a !== isik0 && isik.b === isik.a && isik.elle > 0, 'Işığı değiştir: yapay zekâ açıkken ışık değişti (' + isik0 + ' → ' + isik.a + ') ve 12 sn oyuncunun dediği yandı');
  ok(isik.top < isik.h * 0.4 && /Işık değişti/.test(isik.txt), 'uyarılar artık üstte çıkıyor (y = ' + Math.round(isik.top) + ' px)');
  await kareyeDokun(16, 28); await kartDugme('Döner kavşak yap');
  const dn = await page.evaluate(() => { const ws = RA.app.ws, h = ws.grid.halkaAt(16, 28); const r = { h: !!h, ada: h && h.n === 3 && !ws.grid.cell(16, 28).pieces.length, kart: h && ws.kartBilgi({ i: h.i0, j: h.j0 }).baslik }; ws.undo(); r.geri = !ws.grid.halkaAt(16, 28) && ws.sim.jc.has('16,28,0'); return r; });
  ok(dn.h && dn.ada && dn.kart === 'Büyük döner kavşak' && dn.geri, 'karttan "Döner kavşak yap": kavşak büyük döner kavşak oldu (ortası ada); ↶ ile yeniden ışıklı kavşak');
  await kareyeDokun(16, 28); await kartDugme('Köprüyle ayır');
  const ayr = await page.evaluate(() => { const ws = RA.app.ws; const p = ws.grid.cell(16, 28).pieces.map((q) => q.m + ':' + q.lv).join(' '); let ust = 0; for (let k = 0; k < 160; k++) { RA.app.advance(0.5); for (const c of ws.sim.cars) if (c.mv && c.mv.i === 16 && c.mv.j === 28) ust++; } return { p, ust, jc: ws.sim.jc.has('16,28,0'), giveUp: ws.sim.stats.giveUp || 0 }; });
  ok(ayr.p === '5:0 10:1' && !ayr.jc && ayr.ust > 0, 'Köprüyle ayır: dört kollu kavşak köprü oldu, ışık kalktı, araçlar altından ve üstünden geçiyor');
  await page.locator('#ws-undo').tap();
  ok(await page.evaluate(() => RA.app.ws.grid.cell(16, 28).pieces.length === 1 && RA.app.ws.grid.cell(16, 28).pieces[0].m === 15), '↶ ile kavşak geri geldi');
  await kareyeDokun(10, 28); kt = await kartOku(); await kartDugme('Otoyol yap');
  const oy = await page.evaluate(() => { const g = RA.app.ws.grid; let n = 0; g.each((c) => c.pieces.forEach((q) => { if (q.hw) n++; })); return { n, ayni: !!g.cell(9, 28).pieces[0].hw && !g.cell(16, 30).pieces[0].hw }; });
  ok(kt && kt.b === 'Yol' && oy.n >= 2 && oy.ayni, 'yola dokununca kart; Otoyol yap o yolu kavşaktan kavşağa otoyola çevirdi (' + oy.n + ' kare)');
  // yol olmadan köprü: koy, çevir, altından yol geçir, uçlarını bağla
  await kareyeDokun(10, 31); kt = await kartOku(); await kartDugme('Köprü koy');
  const hk = await page.evaluate(() => [9, 10, 11].map((i) => RA.app.ws.grid.cell(i, 31).pieces.map((q) => q.m + ':' + q.lv + ':' + (q.on || 0)).join('/')).join(' | '));
  ok(kt && kt.b === 'Boş arazi' && hk === '10:0:1 | 10:1:0 | 10:0:1', 'boş araziye yol olmadan köprü kondu (iki rampa ve tabliye)');
  await kareyeDokun(10, 31); kt = await kartOku(); await kartDugme('Çevir');
  const hc = await page.evaluate(() => { const ws = RA.app.ws, g = ws.grid, r = {}; r.cevrik = [30, 31, 32].map((j) => g.cell(10, j).pieces.map((q) => q.m + ':' + q.lv + ':' + (q.on || 0)).join('/')).join(' | ');
    ws.setTool('road'); ws.applyStroke([8, 9, 10, 11].map((i) => ({ i, j: 31 }))); r.alt = g.cell(10, 31).pieces.map((q) => q.m + ':' + q.lv).join('/');
    ws.applyStroke([{ i: 12, j: 29 }, { i: 11, j: 29 }, { i: 10, j: 29 }, { i: 10, j: 30 }]); ws.applyStroke([{ i: 10, j: 32 }, { i: 10, j: 33 }, { i: 11, j: 33 }, { i: 12, j: 33 }]); ws.setTool('look');
    r.bagli = [30, 32].every((j) => !g.cell(10, j).pieces[0].on && !ws.sim.lots.has('10,' + j)); return r; });
  ok(kt && kt.b === 'Hazır köprü' && hc.cevrik === '5:0:1 | 5:1:0 | 5:0:1' && hc.alt === '10:0/5:1' && hc.bagli, 'hazır köprü çevrildi, altından yol geçirildi, uçlarına yol bağlandı (rampalar otopark olmadı)');
  // yol olmadan döner kavşak: koy, üç kol bağla
  await kareyeDokun(22, 31); await kartDugme('Döner kavşak koy');
  const hd = await page.evaluate(() => { const ws = RA.app.ws, g = ws.grid, r = {}; const q = g.cell(22, 31).pieces[0]; r.ilk = !!(q && q.rd && q.on && !q.m);
    ws.setTool('road'); ws.applyStroke([{ i: 20, j: 31 }, { i: 21, j: 31 }, { i: 22, j: 31 }]); r.tek = !!g.cell(22, 31).pieces[0].on && !ws.sim.lots.has('22,31');
    ws.applyStroke([{ i: 22, j: 31 }, { i: 22, j: 32 }, { i: 22, j: 33 }]); ws.applyStroke([{ i: 22, j: 31 }, { i: 22, j: 30 }, { i: 22, j: 29 }]); ws.setTool('look');
    const z = g.cell(22, 31).pieces[0]; r.son = !!z.rd && !z.on && ws.net.roundAt.has('22,31,0'); return r; });
  ok(hd.ilk && hd.tek && hd.son, 'boş araziye döner kavşak kondu; yollar sonradan bağlandı, üç kol olunca çalışan döner kavşak oldu');
  // yer taşıma
  await page.evaluate(() => { for (let k = 0; k < 60; k++) { RA.app.advance(0.5); if (k % 8 === 0) window.__baglan(); } });
  const tev = await page.evaluate(() => { const ws = RA.app.ws, c = ws.city, q = c.places.find((x) => x.conn && x.type === 'mahalle'); let h = null; for (let j = 26; j < 38 && !h; j++) for (let i = 9; i < 23 && !h; i++) if (c.yerUygun(q, i, j).ok) h = { i, j }; return { i: q.i, j: q.j, id: q.id, grow: q.grow, h }; });
  await kareyeDokun(tev.i, tev.j); kt = await kartOku(); await kartDugme('Yerini değiştir'); const kt2 = await kartOku();
  await kareyeDokun(16, 28); const tRed = (await toastTxt()).txt;
  await kareyeDokun(tev.h.i, tev.h.j);
  const tson = await page.evaluate((e) => { const ws = RA.app.ws, q = ws.city.places.find((x) => x.id === e.id); const r = { i: q.i, j: q.j, conn: q.conn, eski: ws.grid.cell(e.i, e.j).pieces.length, grow: q.grow }; for (let k = 0; k < 24; k++) { RA.app.advance(0.5); if (k % 4 === 0) window.__baglan(); } r.bagli = q.conn; return r; }, tev);
  ok(kt && kt.b === 'Mahalle' && /kişi yaşıyor/.test(kt.p) && kt2 && /yeni yerini seç/.test(kt2.b) && /Boş bir kare seç/.test(tRed), 'bağlı mahalleye dokununca bilgisi; Yerini değiştir taşıma kipini açtı, dolu kareyi reddetti ("' + tRed + '")');
  ok(tson.i === tev.h.i && tson.j === tev.h.j && !tson.conn && tson.eski === 0 && tson.grow >= tev.grow - 0.001 && tson.bagli, 'mahalle seçilen boş kareye taşındı: eski girişi kalktı, büyümesi korundu, yeni yerinde yola bağlandı');
  // danışman
  const dan = await page.evaluate(() => { const ws = RA.app.ws; ws.kartKapat(); ws.city.jams = [{ i: 12, j: 28, n: 7, w: 20 }]; ws.city.jamHintT = 0; const r = ws.danisman(ws.city.jams[0]); const k = document.getElementById('ws-kart'); const o = { r, b: k.querySelector('b').textContent, p: k.querySelector('p').textContent, d: [...k.querySelectorAll('.dugmeler button')].map((x) => x.textContent), tur: k.dataset.tur }; ws.city.jams = []; return o; });
  ok(dan.r && dan.tur === 'oneri' && /^Danışman/.test(dan.b) && /7 araç bekliyor/.test(dan.p) && dan.d.includes('Göster') && dan.d.includes('Döner kavşak yap'), 'sıkışınca danışman ne yapılabileceğini düğmeleriyle öneriyor: "' + dan.p + '" [' + dan.d.join(' | ') + ']');
  await kartDugme('Döner kavşak yap');
  ok(await page.evaluate(() => !!RA.app.ws.grid.halkaAt(12, 28)), 'danışman kartındaki düğme kavşağı büyük döner kavşağa çevirdi');
  await page.evaluate(() => { RA.app.ws.kartKapat(); RA.app.ws.fitView(); });
  }

  console.log('\nPLANLI GÖRÜNÜM VE ÖLÇEK: MAHALLE, AVM, GAR, ÇİFT HAT');
  {
  await page.evaluate(() => { RA.app.showMenu(); RA.WS.City.seed = 7; RA.store.set('ws.sehir.3', null); RA.store.set('ws.city.sehir.3', null); RA.store.set('ws.yuva', 3); });
  await atolye('road');
  await page.evaluate(require('fs').readFileSync(path.join(__dirname, 'baglan.js'), 'utf8'));
  const pg = await page.evaluate(() => {
    const ws = RA.app.ws, c = ws.city, W = ws.world, sim = ws.sim, r = {}; RA.app.manual = true; ws.acilKapali = true;
    // oynanan alanda dağınık süs evi yok; uzak manzarada var
    let ic = 0, dis = 0; const PAY = RA.WS.PAY;
    W.per.forEach((L, n) => { const ie = n % W.EW, je = Math.floor(n / W.EW), i = ie - PAY, j = je - PAY, icerde = i >= 0 && j >= 0 && i < W.cols && j < W.rows; for (const q of L) if (q[0] === 'ev') { if (icerde) ic++; else dis++; } });
    r.ic = ic; r.dis = dis;
    for (let k = 0; k < 40; k++) { RA.app.advance(0.5); if (k % 4 === 0) window.__baglan(); }
    const ev = c.places.find((q) => q.type === 'mahalle' && q.conn);
    const ekler = () => [...c.ekVar.entries()].filter(([k]) => k.includes(':' + ev.id)).map(([, v]) => v);
    r.evBas = ekler().length;
    const ana = (e) => e.L.filter((q) => q[0] === 'duvar').sort((a, b) => b[4] * b[6] - a[4] * a[6])[0];
    r.evEn = Math.max(...ekler().map((e) => Math.max(ana(e)[4], ana(e)[6])));
    r.araba = sim.cars.length ? sim.cars[0].L : 1.05;
    ev.grow = 1; c.ekT = 0; c.update(0.01); r.evSon = ekler().length; r.apartman = [...c.ekVar.keys()].filter((k) => k.endsWith(':a')).length;
    // AVM: giriş karesinin yanında büyük alışveriş bloğu
    const q = c.pickCell('avm', false); c.places.push({ id: c.uid++, i: q.i, j: q.j, type: 'avm', age: 0, cAge: 0, conn: false, face: q.face || 'S', grow: 0 }); ws.rebuild();
    for (let k = 0; k < 24; k++) { RA.app.advance(0.5); if (k % 4 === 0) window.__baglan(); }
    const avm = c.places.find((x) => x.type === 'avm'); c.ekT = 0; c.update(0.01);
    const ae = [...c.ekVar.entries()].filter(([k]) => k.includes(':' + avm.id)).map(([, v]) => v);
    r.avmBagli = avm.conn; r.avmKare = ae.length; r.avmParca = ae.length ? ae[0].L.length : 0; r.avmEn = ae.length ? Math.max(ana(ae[0])[4], ana(ae[0])[6]) : 0;
    return r;
  });
  ok(pg.ic === 0 && pg.dis > 0, 'oynanan alanda dağınık süs evi yok (evler yalnızca mahallelerde); uzak manzarada ' + pg.dis + ' köy evi duruyor');
  ok(pg.evBas === 2 && pg.evSon >= 4 && pg.apartman >= 1, 'mahalle bağlanınca iki evle bir topluluk olur, büyüdükçe ' + pg.evSon + ' kareye yayılır; tam büyüyünce ' + pg.apartman + ' karesi apartman');
  ok(pg.evEn > pg.araba * 1.15, 'evler artık arabadan büyük (ev ' + pg.evEn.toFixed(2) + ' m, araba ' + pg.araba.toFixed(2) + ' m)');
  ok(pg.avmBagli && pg.avmKare >= 1 && pg.avmParca >= 10 && pg.avmEn >= 1.7, 'AVM bağlanınca yanına büyük alışveriş bloğu kurulur (' + pg.avmParca + ' parça, ' + pg.avmEn.toFixed(2) + ' m genişlik)');
  const ch = await page.evaluate(() => {
    const ws = RA.app.ws, c = ws.city, sim = ws.sim, net = ws.net, r = {}; ws.world.ac(3, 3); ws.world.ac(3, 4);
    ws.setTool('rail'); ws.applyStroke([27, 26, 25, 24].map((i) => ({ i, j: 33 }))); ws.setTool('look');
    c.places.push({ id: c.uid++, i: 24, j: 33, type: 'istasyon', age: 0, cAge: 0, conn: false, face: 'E', grow: 0 }); ws.rebuild();
    r.gar = c.places.find((q) => q.type === 'istasyon').conn;
    // iki kollu rayda iki yönün yolu ayrı hatta ve blokları ayrı
    const k = ws.grid.cell(27, 30).pieces.findIndex((q) => q.type === 'rail'), a = ws.net.movement(27, 30, k, 'N', 'S'), b = ws.net.movement(27, 30, k, 'S', 'N');
    r.ara = Math.abs(a.path.at(0.5).x - b.path.at(0.5).x); r.blok = a.res !== b.res; r.garBlok = ws.net.movement(24, 33, 0, 'E', 'C').res === ws.net.movement(24, 33, 0, 'C', 'E').res;
    let gecis = 0, minAra = 9, garda = 0, kay = 0; const s0 = sim.stats.trains || 0;
    for (let n = 0; n < 600; n++) {
      RA.app.advance(0.5); const T = sim.trains.filter((x) => !x.fade);
      for (let x = 0; x < T.length; x++) { if (T[x].kay > 0) kay++; const h = T[x].mv.head(); if (h && h.dout === 'C') garda++;
        for (let y = x + 1; y < T.length; y++) { if (!T[x].units[0].g.visible || !T[y].units[0].g.visible) continue; let d = 9; for (const ua of T[x].units) for (const ub of T[y].units) d = Math.min(d, Math.hypot(ua.g.position.x - ub.g.position.x, ua.g.position.z - ub.g.position.z)); if (d < 1.0) gecis++; minAra = Math.min(minAra, d); } }
    }
    return Object.assign(r, { gecis, minAra, garda, kay, sefer: (sim.stats.trains || 0) - s0, takilan: sim.trains.filter((x) => x.mv.wait > 12).length });
  });
  ok(ch.ara > 0.6 && ch.blok && ch.garBlok, 'ray çift hat: iki yönün hattı ' + ch.ara.toFixed(2) + ' m arayla yan yana, blokları ayrı; gar tek blok');
  ok(ch.gecis > 0 && ch.minAra > 0.55 && ch.sefer >= 10 && ch.takilan === 0, 'karşıdan gelen trenler yan yana geçiyor (' + ch.gecis + ' kez, en yakın ' + ch.minAra.toFixed(2) + ' m), ' + ch.sefer + ' sefer, takılan yok');
  ok(ch.gar && ch.garda > 0 && ch.kay > 0, 'gar: tren sağ hattan girip peronda durdu, dönüşte makastan geçer gibi öbür hatta kayarak çıktı');
  const tl = await page.evaluate(() => {
    const c = RA.app.ws.city, asil = c.places, l0 = c.lvl;
    const yer = (tur, n, b) => Array.from({ length: n }, (_, k) => ({ id: 900 + b + k, i: 1 + k, j: b, type: tur, conn: true, grow: 1, age: 0, cAge: 0 }));
    const ister = (pl, lvl) => { c.places = pl; c.lvl = lvl; const r = c.needs(); return r; };
    const var_ = (L, t) => L.some((x) => x.type === t);
    const r = { a: var_(ister(yer('mahalle', 1, 1), 1), 'istasyon'), b: ister(yer('mahalle', 2, 1), 1).find((x) => x.type === 'istasyon'), c: var_(ister(yer('mahalle', 5, 1).concat(yer('istasyon', 1, 2)), 1), 'istasyon'), d: var_(ister(yer('mahalle', 6, 1).concat(yer('istasyon', 1, 2)), 1), 'istasyon'),
      e: var_(ister(yer('mahalle', 4, 1), 2), 'terminal'), f: ister(yer('mahalle', 5, 1), 2).find((x) => x.type === 'terminal') };
    r.b = r.b ? r.b.why : ''; r.f = r.f ? r.f.why : '';
    c.places = asil; c.lvl = l0;
    const m = c.places.find((q) => q.type === 'mahalle'), g = c.places.find((q) => q.type === 'istasyon');
    const eski = { i: m.i, j: m.j }; m.i = g.i + 2; m.j = g.j + 2; r.yakin = c.garYakin(m); m.i = g.i + 9; r.uzak = c.garYakin(m); m.i = eski.i; m.j = eski.j;
    return r;
  });
  ok(!tl.a && /tren istiyor/.test(tl.b) && !tl.c && tl.d, 'tren talebi mahallelerden gelir, makul oranda: ilk gar 2 mahallede ("' + tl.b + '"), sonraki 6 mahallede (5 mahallede yok)');
  ok(!tl.e && /uçak seferi/.test(tl.f), 'uçak talebi 5 mahalle olunca gelir ("' + tl.f + '"); 4 mahallede gelmez');
  ok(tl.yakin && !tl.uzak, 'gara 6 kare içindeki mahalle "gara yakın" sayılır (araba çıkışı azalır); uzaktaki sayılmaz');
  await page.evaluate(() => { RA.app.ws.fitView(); });
  }

  {
  const bah = await page.evaluate(() => {
    const ws = RA.app.ws, c = ws.city, im = c.ekIm && c.ekIm.top, r = { var: !!(im && im.count) }; if (!r.var) return r;
    const renk = () => { let g = 0, k = 0; const a = im.instanceColor.array; for (let n = 0; n < im.count; n++) { if (a[n * 3 + 1] > a[n * 3] * 1.15) g++; else k++; } return { g, k }; };
    RA.app.manual = true; c.mevsimZorla = 'yaz'; c.update(0.01); r.yaz = renk();
    c.mevsimZorla = 'sonbahar'; c.update(0.01); r.guz = renk();
    c.mevsimZorla = 'kis'; c.update(0.01); r.kis = renk();
    c.mevsimZorla = null; c.update(0.01);
    return r;
  });
  ok(bah.var && bah.yaz.k === 0 && bah.guz.k > bah.guz.g && bah.kis.g === 0, 'mahalle bahçelerindeki ağaçlar mevsime uyuyor (yazın yeşil: ' + (bah.yaz ? bah.yaz.g : 0) + ', sonbaharda sararan: ' + (bah.guz ? bah.guz.k : 0) + ', kışın yapraksız)');
  }

  console.log('\nBÜYÜK DÖNER KAVŞAK, TALEP İŞARETİ, BULUT KENARI, ÇAKIŞMAYAN BİLDİRİMLER');
  {
  await page.evaluate(() => { RA.app.manual = false; RA.app.showMenu(); RA.WS.City.seed = 7; RA.store.set('ws.sehir.3', null); RA.store.set('ws.city.sehir.3', null); RA.store.set('ws.yuva', 3); });
  await atolye('road');
  const dk = await page.evaluate(() => {
    const ws = RA.app.ws, WS = RA.WS, g = ws.grid, r = {}; RA.app.manual = true; ws.acilKapali = true; ws.city.nextT = 1e9; ws.kartKapat();
    const yol = (a, b) => { const s = []; if (a[0] === b[0]) for (let j = a[1]; j <= b[1]; j++) s.push({ i: a[0], j }); else for (let i = a[0]; i <= b[0]; i++) s.push({ i, j: a[1] }); WS.applyStroke(g, s, 'road', 'grade'); };
    yol([9, 36], [22, 36]); yol([9, 37], [22, 37]); yol([14, 35], [14, 39]); yol([15, 35], [15, 39]); ws.rebuild();
    const dort = () => [[14, 36], [14, 37], [15, 37], [15, 36]].map(([i, j]) => (ws.grid.cell(i, j).pieces[0].rd ? 1 : 0)).join('');
    ws.donerYap({ i: 15, j: 37 }); r.rd = dort(); r.toast = document.getElementById('ws-toast').textContent;
    const net = ws.net, B = net.blokOf(14, 36); r.blok = !!B && net.bloklar().length === 1 && [[14, 37], [15, 37], [15, 36]].every(([i, j]) => net.blokOf(i, j) && net.blokOf(i, j).i0 === 14);
    const mv = (a, b2) => { const m = net.movement(14, 36, 0, a, b2); return m ? m.kind : 'yok'; };
    r.mv = [mv('E', 'S'), mv('N', 'S'), mv('E', 'W'), mv('W', 'N'), mv('S', 'E'), mv('N', 'N')].join(',');
    r.halka = net.movement(14, 36, 0, 'E', 'S').len;
    r.kart = ws.kartBilgi({ i: 14, j: 36 }).baslik;
    r.isik = [[14, 36], [14, 37], [15, 37], [15, 36]].some(([i, j]) => ws.sim.jc.has(i + ',' + j + ',0'));
    ws.setDensity(5); let gecen = 0, enUzun = 0; const son = new Map();
    for (let k = 0; k < 1200; k++) {
      RA.app.advance(0.25); const gor = new Set();
      for (const c of ws.sim.cars) if (c.mv && !c.fade && net.blokOf(c.mv.i, c.mv.j)) { gor.add(c); son.set(c, (son.get(c) || 0) + 0.25); }
      for (const c of [...son.keys()]) if (!gor.has(c)) { son.delete(c); gecen++; }
      if (k >= 1000) for (const v of son.values()) enUzun = Math.max(enUzun, v);
    }
    r.gecen = gecen; r.enUzun = enUzun;
    const kb = ws.kartBilgi({ i: 14, j: 37 }); r.dug = kb.dugmeler.map((d) => d.ad).join('/'); kb.dugmeler.find((d) => /Işıklı/.test(d.ad)).yap(); r.geri = dort(); r.geriToast = document.getElementById('ws-toast').textContent;
    ws.undo(); r.undo = dort();
    return r;
  });
  ok(dk.rd === '1111' && dk.blok && /Büyük döner kavşak/.test(dk.toast) && dk.kart === 'Büyük döner kavşak' && !dk.isik, 'yan yana dört kavşaktan birine dokununca dördü birden tek büyük döner kavşak oluyor (ışıklar kalktı)');
  ok(dk.mv === 'round,straight,straight,yok,yok,yok' && dk.halka > 2 && dk.halka < 2.4, 'araçlar büyük adanın çevresinde tek halkada döner; halkaya ters girilmez, sola dönen halkayı dolanır (' + dk.mv + ')');
  ok(dk.gecen >= 15 && dk.enUzun < 100, 'büyük döner kavşaktan trafik akıyor: 5 dakikada ' + dk.gecen + ' araç geçti, içeride takılıp kalan yok');
  ok(dk.dug === 'Taşı/Işıklı kavşağa çevir/Kaldır' && dk.geri === '0000' && /yeniden ışıklı/.test(dk.geriToast) && dk.undo === '1111', 'kartından dördü birden ışıklı kavşağa döner; ↶ geri alır');
  const pn = await page.evaluate(() => {
    const ws = RA.app.ws, c = ws.city, g = ws.grid, r = {}; ws.kartKapat();
    const p = { id: c.uid++, i: 19, j: 31, type: 'mahalle', age: 0, cAge: 0, conn: false, face: 'E', grow: 0 }; c.places.push(p); ws.rebuild();
    ws.view.t.set(ws.net.cx(19), 0, ws.net.cz(31)); ws.view.d = 22; ws.clampView(); ws.applyCam(); RA.app.advance(0.1);
    const pin = c.pins.find((q) => q.p === p), v = new THREE.Vector3(); pin.sp.getWorldPosition(v); v.y += pin.sp.scale.y * 0.9;
    const e = RA.project(v, ws.camera, RA.app.w, RA.app.h, {});
    const yer = ws.cellAt(e.x, e.y), ig = ws.pinAt(e.x, e.y); r.arka = yer.i + ',' + yer.j; r.pin = ig && ig.i + ',' + ig.j; r.bos = ws.pinAt(e.x + 140, e.y);
    ws.setTool('look'); ws.tapAt(e.x, e.y); const k = document.getElementById('ws-kart'); r.kart = k.hidden ? '' : k.textContent; ws.kartKapat();
    ws.setTool('lot'); ws.placeLots([ws.pinAt(e.x, e.y)]); r.bagli = g.cell(19, 31).pieces.length === 1; ws.setTool('look');
    return r;
  });
  ok(pn.pin === '19,31' && pn.arka !== '19,31' && !pn.bos && /Mahalle/.test(pn.kart), 'havada duran talep işaretine dokununca arkasındaki kare (' + pn.arka + ') değil talebin kendisi seçiliyor; kartı açılıyor');
  ok(pn.bagli, 'Otopark aracıyla talep işaretine dokununca talep yanındaki yola bağlanıyor');
  const bk = await page.evaluate(() => {
    const ws = RA.app.ws, W = ws.world, g = ws.grid, r = {}; ws.setTool('road'); ws.kartKapat();
    r.kenar = [W.acikMi(7, 31), W.cizilir(7, 31), W.cizilir(6, 31), W.cizilir(5, 31)].join(',');
    const say = () => { let n = 0; g.each((c) => (n += c.pieces.length)); return n; };
    const n0 = say(); ws.applyStroke([10, 9, 8, 7, 6].map((i) => ({ i, j: 33 }))); r.kenarYol = say() - n0;
    const n1 = say(); ws.applyStroke([9, 8, 7, 6, 5, 4].map((i) => ({ i, j: 31 }))); r.red = say() - n1; const t = document.getElementById('ws-toast'); r.txt = t.textContent; r.err = t.classList.contains('err');
    r.halka = !!(ws.halka && ws.halka.visible) && Math.abs(ws.halka.position.x - ws.net.cx(5)) < 0.01;
    ws.setTool('look');
    return r;
  });
  ok(bk.kenar === 'false,true,true,false' && bk.kenarYol >= 4, 'bulutun seyreldiği kenarda (açık bölgeye iki kare) yol çizilebiliyor');
  ok(bk.red === 0 && bk.err && /bulutların altından/.test(bk.txt) && /Bulutsuz yerden dolaş/.test(bk.txt) && bk.halka, 'bulutun içine giren yol çizilmiyor; engel olan kare işaretleniyor ve ne yapılacağı yazıyor');
  const cb = await page.evaluate(async () => {
    const ws = RA.app.ws, r = {}, kut = (id) => document.getElementById(id).getBoundingClientRect();
    ws.toast('Deneme uyarısı'); const t0 = kut('ws-toast').top;
    ws.balon(document.getElementById('ws-mood'), 'Rehber', 'Bulutlar dağıldı, yeni bir bölge açıldı! Talep orada: dokun, kamera oraya gitsin.', 'ust', { mavi: true, sure: 0 });
    ws.toast('Deneme uyarısı'); const b = kut('ws-balon'), t = kut('ws-toast'); r.alt = t.top >= b.bottom; r.indi = t.top > t0;
    ws.kart({ baslik: 'Deneme', metin: 'Kart da balonun altında durur.' }); const kk = kut('ws-kart'), bar = document.querySelector('#ws .ws-bar').getBoundingClientRect(), dm = kut('ws-dem'); r.kart = kk.top >= b.bottom && kk.bottom <= bar.top && dm.bottom <= bar.top && dm.top > innerHeight / 2 && kk.top > innerHeight / 3; ws.kartKapat();
    ws.balonKapat(); ws.toast('Deneme uyarısı'); r.geri = Math.abs(kut('ws-toast').top - t0) < 1;
    return r;
  });
  ok(cb.alt && cb.indi && cb.kart && cb.geri, 'rehber balonu açıkken uyarı balonun altına iniyor (üst üste binmiyor); talep düğmesi ve bilgi kartı altta, araç çubuğunun hemen üstünde');
  await page.evaluate(() => { RA.app.manual = false; });
  }

  {
  // alanla ya da boş araziye kurulan büyük döner kavşak; taşıma; çıkmaz uç otopark değil; üstte ses düğmesi
  const hb = await page.evaluate(() => {
    const ws = RA.app.ws, WS = RA.WS, r = {}, t = () => document.getElementById('ws-toast').textContent; ws.kartKapat();
    ws.grid.halkalar = []; ws.setTool('erase'); ws.applyStroke([30, 31, 32, 33, 34].map((j) => ({ i: 9, j })).concat([10, 11].map((i) => ({ i, j: 34 }))));
    ws.setTool('doner'); ws.donerYap({ i: 10, j: 31 }); r.kur = t(); r.h = JSON.stringify(ws.grid.halkalar);
    r.isik = [...ws.sim.jc.keys()].some((k) => { const [i, j] = k.split(',').map(Number); return ws.grid.halkaAt(i, j); });
    ws.setTool('road'); const uc0 = ws.net.parkings.length;
    ws.applyStroke([{ i: 6, j: 31 }, { i: 7, j: 31 }, { i: 8, j: 31 }]);
    const h = ws.grid.halkalar[0]; r.bag = h ? WS.portCount(ws.grid.cell(9, 31).pieces[0].m) : 0; r.uc = ws.grid.cell(6, 31).pieces[0].cu ? 1 : 0; r.lot = ws.net.parkings.length - uc0;
    const o = ws.kartBilgi({ i: 6, j: 31 }); r.cuKart = o && o.baslik + ':' + o.dugmeler.map((d) => d.ad).join('/');
    const k2 = ws.kartBilgi({ i: 10, j: 31 }); r.kart = k2 && k2.baslik + ':' + k2.dugmeler.map((d) => d.ad).join('/');
    const un0 = ws.undoStack.length; ws.applyStroke([10, 11, 12, 13].map((i) => ({ i, j: 29 })).concat([]).length ? [{ i: 10, j: 27 }, { i: 10, j: 28 }, { i: 10, j: 29 }, { i: 10, j: 30 }, { i: 10, j: 31 }, { i: 10, j: 32 }, { i: 10, j: 33 }, { i: 10, j: 34 }, { i: 10, j: 35 }] : []); r.ada = t(); r.adaBos = !ws.grid.cell(10, 31).pieces.length; r.ust = WS.portCount(ws.grid.cell(10, 30).pieces[0].m); r.alt = WS.portCount(ws.grid.cell(10, 32).pieces[0].m); r.un = ws.undoStack.length - un0;
    ws.halkaTasiBasla(h); ws.halkaTasi({ i: 17, j: 26 }); r.tasi = t(); r.h2 = JSON.stringify(ws.grid.halkalar);
    ws.undo(); r.geri = JSON.stringify(ws.grid.halkalar);
    ws.setTool('doner'); ws.applyStroke([{ i: 21, j: 38 }, { i: 22, j: 38 }, { i: 22, j: 39 }]); r.alan = JSON.stringify(ws.grid.halkalar.map((q) => q.n)); r.alanT = t();
    ws.setTool('erase'); ws.applyStroke([{ i: 22, j: 39 }]); r.sil = ws.grid.halkalar.length;
    ws.save(); const d = RA.store.get(ws.gk(), null); r.kayit = JSON.stringify(d.h);
    ws.setTool('otoyol'); { const v = new THREE.Vector3(ws.net.cx(14), 0, ws.net.cz(28)), e = RA.project(v, ws.camera, RA.app.w, RA.app.h, {}); const hc = ws.cellAt(e.x, e.y); ws.tapAt(e.x, e.y); r.oto = ws.grid.cell(hc.i, hc.j).pieces.some((q) => q.hw) ? 1 : 0; r.otoT = t(); }
    ws.setTool('look');
    r.ses = !!document.querySelector('#ws .ws-top #ws-ses.btn-sound'); r.yzMenu = !!document.querySelector('#ws-pop #ws-ai');
    document.getElementById('ws-ses').click(); r.sesT = t(); document.getElementById('ws-ses').click(); document.getElementById('ws-ses').click();
    return r;
  });
  ok(/Büyük döner kavşak kuruldu/.test(hb.kur) && hb.h === '[{"i0":9,"j0":30,"n":3}]' && !hb.isik, 'Döner aracıyla boş araziye dokununca ortası o kare olan büyük (3×3) döner kavşak kuruluyor; içinde ışık yok');
  ok(hb.bag === 3 && hb.uc === 1 && hb.lot === 0 && /Çıkmaz yol:Otopark yap/.test(hb.cuKart), 'kenarına kadar çizilen yol halkaya kendiliğinden bağlanıyor; yolun öbür ucu otopark olmuyor (kartından istenirse otopark yapılır)');
  ok(/Büyük döner kavşak:Taşı\/Kaldır/.test(hb.kart) && /bağlandı/.test(hb.ada) && hb.adaBos && hb.ust === 3 && hb.alt === 3 && hb.un === 1, 'döner kavşağın kartında Taşı ve Kaldır var; adanın üstünden çizilen yol kendiliğinden iki yandan halkaya bağlanıyor (tek geri alma)');
  ok(/taşındı/.test(hb.tasi) && hb.h2 === '[{"i0":16,"j0":25,"n":3}]' && hb.geri === '[{"i0":9,"j0":30,"n":3}]', 'döner kavşak taşınabiliyor; ↶ geri alır');
  ok(hb.alan === '[3,2]' && hb.sil === 1 && hb.kayit === "[[9,30,3]]", 'sürüklenen alan (2×2) döner kavşak oluyor; bir karesi silinince tamamı kalkıyor; kayıtta saklanıyor (' + hb.alan + ' ' + hb.sil + ' ' + hb.kayit + ' ' + hb.alanT + ')');
  ok(hb.oto === 1 && /Otoyol oldu/.test(hb.otoT), 'Otoyol aracıyla bir yola dokununca yol doğrudan otoyola dönüyor: "' + hb.otoT + '"');
  ok(hb.ses && hb.yzMenu && /Müzik kapalı/.test(hb.sesT), 'üstte ses düğmesi var (YZ yerine; dokununca üstte durumu yazıyor); yapay zekâ ayarı ⋯ menüsünde');
  }

  {
  // küçük döner kavşak yok (orta ya da büyük); alandaki bina kayar; viyadük Şehir'de açılır, yolundaki binalar kayar; otoyol kestiği yolun üstünden köprüyle geçer
  await page.evaluate(() => { RA.app.manual = false; RA.app.showMenu(); RA.WS.City.seed = 7; RA.store.set('ws.sehir.3', null); RA.store.set('ws.city.sehir.3', null); RA.store.set('ws.yuva', 3); });
  await atolye('road');
  const vy = await page.evaluate(() => {
    const ws = RA.app.ws, c = ws.city; let g = ws.grid; const WS = RA.WS, r = {}, t = () => document.getElementById('ws-toast').textContent; RA.app.manual = true; ws.acilKapali = true; c.nextT = 1e9; ws.kartKapat();
    const yer = (i, j, type) => { const p = { id: c.uid++, i, j, type, age: 0, cAge: 0, conn: false, face: 'S', grow: 0 }; c.places.push(p); return p; };
    const m1 = yer(18, 31, 'mahalle'); ws.rebuild();
    ws.setTool('doner'); ws.donerYap({ i: 18, j: 31 }); r.h = JSON.stringify(g.halkalar); r.hT = t(); r.kaydi = !(m1.i >= 17 && m1.i <= 19 && m1.j >= 30 && m1.j <= 32);
    r.m1 = m1.i + ',' + m1.j; { const hh = g.halkalar.slice(); ws.undo(); r.geriYer = m1.i + ',' + m1.j; r.geriHalka = ws.grid.halkalar.length; ws.donerYap({ i: 18, j: 31 }); r.tekrar = m1.i + ',' + m1.j; g = ws.grid; } r.kucuk = 0; g.each((cl) => { for (const q of cl.pieces) if (q.rd && !q.hk) r.kucuk++; });
    ws.setTool('viyaduk'); r.kilit = ws.tool !== 'viyaduk' && /Şehir aşamasına/.test(t());
    c.lvl = 3; ws.cityUI && ws.cityUI(); ws.onLevel(RA.WS.City.LEVELS[3], 3, []); { const bl = document.getElementById('ws-balon'); r.yeniBalon = bl && !bl.hidden ? bl.textContent : ''; r.yeniHedef = bl && document.querySelector('#ws [data-tool="viyaduk"]').classList.contains('yeni'); ws.balonKapat(); } ws.setTool('viyaduk'); r.acik = ws.tool === 'viyaduk';
    const m2 = yer(13, 31, 'avm'); ws.rebuild();
    ws.applyStroke([25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36].map((j) => ({ i: 13, j }))); r.vT = t(); r.m2 = m2.i + ',' + m2.j; r.izler = [25,26,27,28,29,30,31,32,33,34,35,36].map((j) => g.cell(13, j).pieces.map((q) => q.lv + '/' + WS.portCount(q.m)).join('+') || '-').join(' ');
    r.ust = [27, 28, 29, 31, 33, 34].map((j) => g.cell(13, j).pieces.some((q) => q.lv === 1) ? 1 : 0).join('');
    r.alt28 = g.cell(13, 28).pieces.some((q) => q.lv === 0 && WS.axisOf(q.m) === 'EW') ? 1 : 0; r.kaydi2 = m2.i !== 13;
    ws.setTool('viyaduk'); ws.applyStroke([{ i: 22, j: 26 }, { i: 22, j: 27 }, { i: 23, j: 27 }]); r.kisa = t();
    ws.setTool('look'); ws.setDensity(5); let gecti = 0; for (let k = 0; k < 400; k++) { RA.app.advance(0.25); for (const car of ws.sim.cars) if (car.mv && car.mv.i === 13 && car.mv.j === 31 && car.mv.k === 1) gecti++; } r.gecti = gecti;
    c.lvl = 0; RA.app.manual = false;
    return r;
  });
  ok(/^\[\{"i0":17,"j0":30,"n":3\}\]$/.test(vy.h) && vy.kaydi && vy.kucuk === 0, 'döner kavşak hep büyük kuruluyor (tek karelik yok); alandaki bina kendiliğinden yana kaydı ve yola bağlandı (' + vy.h + ' ' + vy.m1 + ' ' + vy.kucuk + ' ' + vy.hT + ')');
  ok(vy.kilit && vy.acik, 'viyadük aracı Şehir aşamasında açılıyor (öncesinde kilitli, nedeni yazıyor)');
  ok(/Viyadük açıldı/.test(vy.yeniBalon) && vy.yeniHedef, 'Şehir olunca "Yeni araç" balonu viyadük düğmesini gösteriyor: "' + vy.yeniBalon.replace(/^Yeni araç/, '') + '"');
  ok(vy.geriYer === '18,31' && vy.geriHalka === 0 && vy.tekrar === vy.m1, '↶ döner kavşağı geri alınca yana kayan bina da eski yerine dönüyor (' + vy.m1 + ' → ' + vy.geriYer + ')');
  ok(vy.ust === '111111' && vy.alt28 && vy.kaydi2, 'viyadük yolu havadan geçiriyor; altındaki yol kalıyor, yolundaki bina yana kaydı: "' + vy.vT + '" ' + vy.ust + ' ' + vy.m2 + ' ' + vy.izler);
  ok(/en az 5 kare|düz bir çizgi/.test(vy.kisa), 'kısa ya da eğri viyadük reddediliyor ve nedeni yazıyor');
  }

  console.log('\nPLANLAMA: SOKAK IZGARASI VE BÖLGELER');
  {
  await page.evaluate(() => { RA.app.manual = false; RA.app.showMenu(); RA.WS.City.seed = 7; RA.store.set('ws.sehir.3', null); RA.store.set('ws.city.sehir.3', null); RA.store.set('ws.yuva', 3); });
  await atolye('road');
  const pl = await page.evaluate(() => {
    const ws = RA.app.ws, c = ws.city, r = {}, t = () => document.getElementById('ws-toast').textContent; RA.app.manual = true; ws.acilKapali = true; c.nextT = 1e9; ws.kartKapat();
    const kut = (a, b) => { const L = []; for (let j = a[1]; j <= b[1]; j++) for (let i = a[0]; i <= b[0]; i++) L.push({ i, j }); return L; };
    ws.setTool('izgara'); r.kucuk = (ws.applyStroke([{ i: 9, j: 36 }, { i: 11, j: 38 }]), t());
    ws.applyStroke([{ i: 9, j: 36 }, { i: 18, j: 45 }]); r.iz = t();
    let yol = 0, kav = 0; for (const q of kut([9, 36], [18, 45])) { const cl = ws.grid.cell(q.i, q.j); if (cl.pieces.length) yol++; if (cl.pieces.length === 1 && RA.WS.portCount(cl.pieces[0].m) >= 3) kav++; } r.yol = yol; r.kav = kav;
    r.bos = kut([10, 37], [11, 38]).every((q) => !ws.grid.cell(q.i, q.j).pieces.length);
    ws.setTool('road'); ws.applyStroke([18, 19, 20].map((i) => ({ i, j: 36 })));
    ws.setTool('bolge'); r.satir = document.getElementById('ws-styles').hidden && !document.getElementById('ws-bolgeler').hidden;
    ws.setBolge('k'); ws.applyStroke([{ i: 9, j: 36 }, { i: 15, j: 45 }]); r.k = t();
    ws.setBolge('i'); ws.applyStroke([{ i: 16, j: 36 }, { i: 18, j: 45 }]); r.i = t(); r.say = c.bolge.size;
    r.yoldaYok = [...c.bolge.keys()].every((k) => { const [i, j] = k.split(',').map(Number); return !ws.grid.cell(i, j).pieces.length; });
    // talepler kendi bölgesine gelir, başka bölgeye konmaz
    let mK = 0, mI = 0, fK = 0, fI = 0;
    for (let n = 0; n < 12; n++) { const a = c.pickCell('mahalle', false), b = c.pickCell('fabrika', false); const za = a && c.bolge.get(a.i + ',' + a.j), zb = b && c.bolge.get(b.i + ',' + b.j); if (za === 'k') mK++; if (za === 'i') mI++; if (zb === 'k') fK++; if (zb === 'i') fI++; }
    Object.assign(r, { mK, mI, fK, fI });
    ws.setBolge('sil'); ws.applyStroke([{ i: 16, j: 36 }, { i: 18, j: 45 }]); r.sil = c.bolge.size; ws.undo(); r.geri = c.bolge.size;
    ws.save(); const d = RA.store.get(ws.ck(), null); r.kayit = d.bolge && d.bolge.length;
    ws.setTool('look');
    return r;
  });
  ok(/en az 4×4/.test(pl.kucuk) && /Sokak ızgarası çizildi \(8 sokak\)/.test(pl.iz) && pl.yol === 64 && pl.kav >= 12 && pl.bos, 'Izgara aracı sürüklenen alana her üç karede bir sokak çiziyor (8 sokak, 64 kare); aralarda ikişer karelik arsalar boş kalıyor');
  ok(pl.satir && /24 kare konut/.test(pl.k) && /12 kare iş/.test(pl.i) && pl.say === 36 && pl.yoldaYok, 'Bölge aracında alt sırada bölge türleri çıkıyor; konut ve iş bölgesi boyandı, yol karelerine bölge konmadı');
  ok(pl.mI === 0 && pl.fK === 0 && pl.mK >= 8 && pl.fI >= 8, 'talepler kendi bölgesine geliyor: 12 denemede mahalle ' + pl.mK + ' kez konut bölgesine, fabrika ' + pl.fI + ' kez iş bölgesine; hiçbiri başka bölgeye konmadı');
  ok(pl.sil === 24 && pl.geri === 36 && pl.kayit === 36, 'bölge silinebiliyor, ↶ geri getiriyor ve bölgeler şehir kaydında saklanıyor');
  const plY = await page.evaluate(() => { const ws = RA.app.ws; ws.open('road'); return { say: ws.city.bolge.size, im: !!ws.city.bolgeIm }; });
  ok(plY.say === 36 && plY.im, 'şehir yeniden açılınca bölgeler yerinde ve boyalı görünüyor');
  await page.evaluate(() => { RA.app.manual = false; });
  }

  console.log('\nOTOYOL BAĞLANTI RAMPALARI');
  {
  await page.evaluate(() => { RA.app.manual = false; RA.app.showMenu(); RA.WS.City.seed = 7; RA.store.set('ws.sehir.3', null); RA.store.set('ws.city.sehir.3', null); RA.store.set('ws.yuva', 3); });
  await atolye('road');
  const rp = await page.evaluate(() => {
    const ws = RA.app.ws, c = ws.city, r = {}, t = () => document.getElementById('ws-toast').textContent; RA.app.manual = true; ws.acilKapali = true; c.nextT = 1e9; ws.kartKapat();
    const g = () => ws.grid, tek = (i, j) => { const cl = g().cell(i, j); return cl.pieces.length === 1 ? cl.pieces[0] : null; };
    ws.setTool('otoyol'); ws.applyStroke(Array.from({ length: 19 }, (_, k) => ({ i: 14, j: 22 + k })));
    r.kopru = g().cell(14, 28).pieces.some((q) => q.lv === 1 && q.hw) && g().cell(14, 28).pieces.some((q) => q.lv === 0);
    const k0 = ws.kartBilgi({ i: 14, j: 28 }); r.kart = k0.baslik + ':' + k0.dugmeler.map((d) => d.ad).join('/');
    const un0 = ws.undoStack.length;
    k0.dugmeler[0].yap(); r.t1 = t(); r.un = ws.undoStack.length - un0;
    const h1 = tek(14, 30), h2 = tek(14, 26); r.h = [h1, h2].every((h) => h && h.hw === 2 && RA.WS.portCount(h.m) === 3);
    r.bag = [[15, 29], [15, 30], [13, 27], [13, 26]].every(([i, j]) => tek(i, j) && tek(i, j).type === 'road');
    r.yield = ['14,30,0', '14,26,0'].every((k) => (ws.net.yieldAt.get(k) || {}).otoyol); r.isik = ['14,30,0', '14,26,0'].some((k) => ws.sim.jc.has(k));
    const k1 = ws.kartBilgi({ i: 14, j: 28 }); r.kart2 = k1.dugmeler.length; ws.rampaYap({ i: 14, j: 28 }); r.tekrar = t();
    // Otoyol aracıyla öbür köprüye dokunmak
    ws.view.t.set(ws.net.cx(14), 0, ws.net.cz(34)); ws.view.d = 20; ws.applyCam(); RA.app.advance(0.05);
    const e = RA.project(new THREE.Vector3(ws.net.cx(14), 0, ws.net.cz(34)), ws.camera, RA.app.w, RA.app.h, {}); ws.setTool('otoyol'); ws.tapAt(e.x, e.y); r.t2 = t();
    r.h3 = [tek(14, 32), tek(14, 36)].every((h) => h && h.hw === 2);
    ws.setTool('look'); for (const j of [22, 40]) for (const q of g().cell(14, j).pieces) delete q.cu; ws.rebuild(); ws.setDensity(5);
    const bag = new Set(['15,29', '15,30', '13,27', '13,26', '15,35', '15,36', '13,33', '13,32']), gor = new Set();
    for (let k = 0; k < 1200; k++) { RA.app.advance(0.25); for (const car of ws.sim.cars) if (car.mv && bag.has(car.mv.i + ',' + car.mv.j)) gor.add(car); }
    r.arac = gor.size;
    ws.undo(); ws.undo(); r.geri = !tek(14, 30) || tek(14, 30).hw !== 2;
    RA.app.manual = false;
    return r;
  });
  ok(rp.kopru && rp.kart === 'Otoyol köprüsü:Otoyola bağla', 'otoyolun köprüyle geçtiği yola dokununca kartta "Otoyola bağla" var');
  ok(/2 bağlantı yolu/.test(rp.t1) && rp.h && rp.bag && rp.yield && !rp.isik && rp.un === 1, 'Otoyola bağla: iki yana bağlantı yolu kuruldu; otoyol kavşaklarında ışık yok, yan yol yol veriyor (tek geri alma)');
  ok(rp.kart2 === 0 && /zaten var/.test(rp.tekrar) && /bağlantı yolu/.test(rp.t2) && rp.h3, 'bağlandıktan sonra kart düğmesiz; Otoyol aracıyla köprüye dokunmak da bağlıyor');
  ok(rp.arac >= 10 && rp.geri, 'araçlar bağlantı yollarından otoyola girip çıkıyor (' + rp.arac + ' araç); ↶ geri alıyor');
  }

  console.log('\nÜÇ FARKLI HARİTA');
  {
  await page.evaluate(() => { RA.app.showMenu(); window.haritaSerbest = true; RA.WS.City.seed = 7; for (const n of [2, 3]) { RA.store.set('ws.sehir.' + n, null); RA.store.set('ws.city.sehir.' + n, null); } });
  await page.evaluate(require('fs').readFileSync(path.join(__dirname, 'baglan.js'), 'utf8'));
  const hr = [];
  for (const n of [1, 2, 3]) {
    await page.evaluate((n) => { RA.app.manual = false; RA.app.showMenu(); RA.store.set('ws.yuva', n); }, n); await atolye('road');
    hr.push(await page.evaluate(() => {
      const ws = RA.app.ws, W = ws.world, WS = RA.WS, A = WS.A, H = WS.harita(), c = ws.city; RA.app.manual = true; ws.acilKapali = true; ws.kartKapat();
      const say = {}; let imza = '';
      for (let j = 0; j < WS.ROWS; j++) for (let i = 0; i < WS.COLS; i++) { const t = W.tur(i, j); say[t] = (say[t] || 0) + 1; imza += t; }
      const kenar = (fn) => { let n = 0, m = 0; fn((i, j) => { m++; if (W.tur(i, j) === A.DENIZ) n++; }); return n / m; };
      const dogu = kenar((f) => { for (let j = 0; j < WS.ROWS; j++) f(WS.COLS - 1, j); }), bati = kenar((f) => { for (let j = 0; j < WS.ROWS; j++) f(0, j); }), guney = kenar((f) => { for (let i = 0; i < WS.COLS; i++) f(i, WS.ROWS - 1); }), kuzey = kenar((f) => { for (let i = 0; i < WS.COLS; i++) f(i, 0); });
      let ilkDuz = true; for (let j = H.ilk[2]; j <= H.ilk[3]; j++) for (let i = H.ilk[0]; i <= H.ilk[1]; i++) { const t = W.tur(i, j); if (t === A.DAG || t === A.DENIZ) ilkDuz = false; }
      let yol = 0, ray = 0, suda = 0, acikYol = 0;
      ws.grid.each((cl, i, j) => { for (const p of cl.pieces) { if (p.type === 'road') { yol++; if (W.acikMi(i, j)) acikYol++; } else if (p.type === 'rail') ray++; if (W.tur(i, j) === A.DENIZ) suda++; } });
      // kıyıdaki bir karaya liman konsa gemi hangi yönden gelir?
      let rih = null; for (let j = 2; j < WS.ROWS - 2 && !rih; j++) for (let i = 2; i < WS.COLS - 2 && !rih; i++) { if (W.tur(i, j) !== A.KUM) continue; rih = W.rihtim({ i, j }); }
      const bulut = W.acikSayi();
      for (let k = 0; k < 360; k++) { RA.app.advance(0.5); if (k % 8 === 0) window.__baglan(); }
      ws.save();
      return { no: WS.haritaNo, ad: H.ad, say, imza, dogu, bati, guney, kuzey, ilkDuz, yol, ray, suda, acikYol, rih: rih && rih.yn, bagli: c.places.filter((p) => p.conn).length, araba: ws.sim.stats.cars, kayit: c.serialize().harita, baslangic: [...WS.BASLANGIC].join(' '), bulut };
    }));
  }
  const fark = (a, b) => { let n = 0; for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) n++; return n / a.length; };
  ok(hr.map((h) => h.no).join() === '0,1,2' && hr.map((h) => h.ad).join() === 'Körfez,İki Yaka,Dağ Geçidi', 'üç yuva üç ayrı haritada açılıyor: ' + hr.map((h) => h.ad).join(', '));
  ok(fark(hr[0].imza, hr[1].imza) > 0.4 && fark(hr[0].imza, hr[2].imza) > 0.4 && fark(hr[1].imza, hr[2].imza) > 0.4, 'haritalar birbirinden bambaşka (karelerin %' + Math.round(fark(hr[0].imza, hr[1].imza) * 100) + ', %' + Math.round(fark(hr[0].imza, hr[2].imza) * 100) + ', %' + Math.round(fark(hr[1].imza, hr[2].imza) * 100) + ' kadarı farklı)');
  ok(hr[0].dogu === 1 && hr[0].bati === 0 && hr[1].guney === 1 && hr[1].kuzey === 0 && hr[1].dogu < 0.3 && hr[2].bati === 1 && hr[2].dogu === 0, 'deniz Körfez\'de doğuda, İki Yaka\'da güneyde, Dağ Geçidi\'nde batıda');
  ok(hr.every((h) => h.ilkDuz && h.say[7] >= 150 && h.say[1] >= 20 && h.say[4] >= 80 && h.say[3] >= 30 && h.say[2] >= 150), 'her haritada deniz, kumsal, nehir, dağ ve ova var; ilk mahallenin yeri düz ve boş');
  ok(hr.every((h) => h.yol >= 30 && h.ray >= 40 && h.suda === 0 && h.acikYol >= 20 && h.bulut === 9), 'her harita kendi başlangıç yolları ve demiryoluyla kuruluyor (yol: ' + hr.map((h) => h.yol).join('/') + ', ray: ' + hr.map((h) => h.ray).join('/') + '); dokuz bölge (3×3) açık');
  ok(hr[0].rih && hr[0].rih.x === 1 && hr[1].rih && hr[1].rih.z === 1 && hr[2].rih && hr[2].rih.x === -1, 'gemiler limana denizin olduğu yönden geliyor (doğu, güney, batı)');
  ok(hr.every((h) => h.bagli >= 2 && h.araba > 0 && h.kayit === h.no), 'üç haritada da şehir canlanıyor (bağlı yer: ' + hr.map((h) => h.bagli).join('/') + ') ve kayıt haritasını saklıyor');
  // yuvalar arasında gidip gelince her şehir kendi haritasında açılır; haritasız eski kayıt Körfez'de kalır
  const gg = await page.evaluate(() => {
    const ws = RA.app.ws, WS = RA.WS, r = {};
    ws.yuvaAc(2); r.iki = WS.haritaNo; r.ikiYer = ws.city.places.length; r.ikiNehir = ws.world.tur(19, 5) === WS.A.NEHIR;
    ws.sehirlerPanel(true); r.panel = document.getElementById('ws-spanel').textContent; ws.sehirlerPanel(false);
    ws.yuvaAc(1); r.bir = WS.haritaNo;
    const d = RA.store.get('ws.city.sehir.2', null); delete d.harita; RA.store.set('ws.city.sehir.2', d);
    ws.yuvaAc(2); r.eski = WS.haritaNo; ws.yuvaAc(1);
    RA.store.set('ws.sehir.3', null); RA.store.set('ws.city.sehir.3', null);
    ws.yuvaAc(3); r.uc = WS.haritaNo; const k = document.getElementById('ws-kart'); r.kart = k.hidden ? '' : k.textContent; ws.kartKapat();
    return r;
  });
  ok(gg.iki === 1 && gg.ikiYer > 0 && gg.ikiNehir && gg.bir === 0, 'yuva değişince dünya o şehrin haritasına dönüyor (Şehir 2: İki Yaka, Şehir 1: Körfez)');
  ok(/Körfez/.test(gg.panel) && /İki Yaka/.test(gg.panel) && /Dağ Geçidi/.test(gg.panel) && /köprüyle/.test(gg.panel), 'Şehirlerim panelinde her şehrin haritası ve tanımı yazıyor');
  ok(gg.eski === 0, 'haritası yazılmamış eski kayıt kurulduğu haritada (Körfez) açılıyor');
  ok(gg.uc === 2 && /Dağ Geçidi/.test(gg.kart) && /tünelle/.test(gg.kart), 'yeni şehir kurulunca harita kartla tanıtılıyor: "' + gg.kart.slice(0, 70) + '…"');
  await page.evaluate(() => { for (const n of [2, 3]) { RA.store.set('ws.sehir.' + n, null); RA.store.set('ws.city.sehir.' + n, null); } RA.store.set('ws.yuva', 1); window.haritaSerbest = false; RA.app.manual = false; RA.app.showMenu(); });
  }

  console.log('\nBÖLÜMLERDE DOKUN → BİLGİ');
  {
  const bb = await page.evaluate(() => {
    RA.app.openLevel(1); RA.app.manual = true; const g = RA.app.lv, r = {}; g.hideCard();
    const t = () => document.getElementById('lv-toast').textContent;
    const ev = g.level.blds.find((b) => b.kind === 'house'), is = g.level.blds.find((b) => b.kind !== 'house');
    r.var = g.bilgiAt({ x: ev.x, z: ev.z }); r.ev0 = t();
    g.bilgiAt({ x: is.x, z: is.z }); r.is0 = t();
    r.bos = g.bilgiAt({ x: ev.x + 40, z: ev.z + 40 });
    g.playSolution(); g.bilgiAt({ x: ev.x, z: ev.z }); r.ev1 = t(); g.bilgiAt({ x: is.x, z: is.z }); r.is1 = t();
    g.togglePlay(); for (let k = 0; k < 20; k++) RA.app.advance(0.5);
    const l = g.net.lanes.find((q) => q.len > 3); r.sakin = g.yolBilgi(l.path.at(l.len / 2));
    g.sim.bekle.set(l, (g.sim.t + 8) * 2); r.sikisik = g.yolBilgi(l.path.at(l.len / 2)); r.yol = t();
    RA.app.manual = false; RA.app.showMenu();
    return r;
  });
  ok(bb.var && /hedefi/.test(bb.ev0) && /bağlı değil/.test(bb.ev0) && /bekliyor/.test(bb.is0) && /bağlı değil/.test(bb.is0) && !bb.bos, 'bölümde binaya dokununca ne istediği yazıyor: "' + bb.ev0 + '"');
  ok(/Yola bağlı/.test(bb.ev1) && /Yola bağlı/.test(bb.is1), 'yol çizilince bina kartı bağlı olduğunu söylüyor: "' + bb.is1 + '"');
  ok(!bb.sakin && bb.sikisik && /araçlar bekliyor/.test(bb.yol) && /döner kavşak/.test(bb.yol), 'sıkışan yola dokununca ne yapılabileceği yazıyor; akan yolda yazmıyor');
  await page.evaluate(() => RA.store.set('ws.yuva', 3)); await atolye('road'); // sonraki bölümler atölyede sürer
  }

  console.log('\nSES ORTAMI VE PUAN İSTEĞİ');
  const so = await page.evaluate(async () => {
    const ws = RA.app.ws, o = RA.ortam, r = {}, bekle = (ms) => new Promise((s) => setTimeout(s, ms));
    RA.audio.unlock(); RA.app.manual = true;
    ws.view.t.set(ws.net.cx(31), 0, ws.net.cz(30)); ws.view.d = 18; ws.applyCam(); ws.city.t = 2 * 300 / 24; ws.city.havaZorla = 'acik'; RA.app.advance(0.5);
    await bekle(500); r.deniz = o.hedef.deniz; r.kusGun = o.hedef.kus; r.geceGun = o.hedef.gece;
    ws.view.t.set(ws.net.cx(12), 0, ws.net.cz(30)); ws.applyCam(); await bekle(400); r.icerde = o.hedef.deniz;
    ws.city.t = 16 * 300 / 24; RA.app.advance(0.5); await bekle(400); r.gece = o.hedef.gece; r.kusGece = o.hedef.kus;
    ws.fitView(); for (let k = 0; k < 8; k++) ws.zoomAt(RA.app.w / 2, RA.app.h / 2, 1.4); await bekle(400); r.ruzgar = o.hedef.ruzgar;
    r.katman = !!(RA.audio.ctx && o.k && o.k.deniz && o.k.sehir && o.k.yagmur);
    ws.city.havaZorla = null; ws.city.t = 2 * 300 / 24; RA.app.advance(0.5);
    // puan isteği: tarayıcıda hiç; uygulamada 6. galibiyetten sonra üç yıldızlı kazanmada, sürüm başına bir kez
    const eski = RA.store.get('puan', null);
    r.web = RA.puan.kazandi(3);
    window.ReactNativeWebView = { m: [], postMessage(x) { this.m.push(x); } }; window.__uygulamaSurumu = '9.9.9';
    RA.store.set('puan', { kazanma: 3 }); r.seri = [3, 2, 3, 3, 3].map((y) => RA.puan.kazandi(y)).join(',');
    await bekle(2800); r.mesaj = window.ReactNativeWebView.m.join(',');
    delete window.ReactNativeWebView; delete window.__uygulamaSurumu; RA.store.set('puan', eski);
    return r;
  });
  ok(so.deniz > 0.8 && so.icerde < 0.2 && so.kusGun > 0.3 && so.geceGun === 0, 'kamera kıyıdayken dalga sesi (' + so.deniz.toFixed(2) + '), içeride susuyor (' + so.icerde.toFixed(2) + '); gündüz kuşlar');
  ok(so.gece > 0.5 && so.kusGece === 0 && so.ruzgar > 0.5 && so.katman, 'gece cırcır böcekleri, uzaktan bakınca rüzgâr; sesler kodla üretiliyor (dalga, şehir, yağmur katmanları kuruldu)');
  ok(so.web === false && so.seri === 'false,false,true,false,false' && so.mesaj === 'puan', 'puan isteği tarayıcıda çıkmıyor; uygulamada 6. galibiyetten sonraki üç yıldızda bir kez mağazanın penceresi isteniyor');
  await page.evaluate(() => { RA.store.set('ws.yuva', 1); RA.app.manual = false; });
  await page.locator('#ws-back').tap();
  ok((await state()) === 'menu', 'geri düğmesi ana ekrana döndü');

  console.log('\nMÜZİK VE ÜÇ DURUMLU SES DÜĞMESİ');
  await page.evaluate(() => { RA.app.showMenu(); RA.audio.unlock(); RA.audio.setEnabled(true); RA.muzik.ayarla(true); RA.app.sesGoster(false); });
  const muzikSay = (ms) => page.evaluate(async (ms) => { const n0 = RA.muzik.adimNo, s0 = RA.muzik.sayac; await new Promise((r) => setTimeout(r, ms)); return { adim: RA.muzik.adimNo - n0, nota: RA.muzik.sayac - s0 }; }, ms);
  const mz0 = await muzikSay(2500);
  ok(mz0.adim > 0 && (await page.evaluate(() => RA.audio.ctx && RA.audio.ctx.state)) === 'running', 'ana ekranda müzik çalıyor (' + mz0.adim + ' sekizlik zamanlandı, ' + mz0.nota + ' ezgi notası)');
  const dugme = async () => { await page.locator('#menu .btn-sound').tap(); await page.waitForTimeout(150); return page.evaluate(() => ({ d: document.querySelector('#menu .btn-sound').dataset.durum, etiket: (document.getElementById('ses-etiket') || {}).textContent, muzik: RA.muzik.acik, ses: RA.audio.enabled, kayit: RA.store.get('muzik', true), bek: { ses: RA.t('Müzik kapalı, sesler açık'), kapali: RA.t('Ses kapalı') } })); };
  const sd1 = await dugme(); const mz1 = await muzikSay(1200);
  ok(sd1.d === 'ses' && !sd1.muzik && sd1.ses && sd1.kayit === false && mz1.adim === 0 && sd1.etiket === sd1.bek.ses, 'birinci dokunuş müziği kapattı, sesler açık kaldı ("' + sd1.etiket + '")');
  const sd2 = await dugme();
  ok(sd2.d === 'kapali' && !sd2.ses && sd2.etiket === sd2.bek.kapali, 'ikinci dokunuş sesi de kapattı ("' + sd2.etiket + '")');
  const sd3 = await dugme(); const mz3 = await muzikSay(2000);
  ok(sd3.d === 'hepsi' && sd3.ses && sd3.muzik && mz3.adim > 0, 'üçüncü dokunuş ses ve müziği birlikte açtı; müzik yeniden çalıyor');
  await atolye('road');

  console.log('\nTABLET VE YATAY EKRAN');
  {
    const tc = await tarayici.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const tp = await tc.newPage();
    tp.on('pageerror', (e) => errors.push('tablet: ' + e.message));
    await tp.goto(ADRES); await tp.waitForFunction(() => window.RA && RA.app);
    await tp.evaluate(() => { localStorage.clear(); RA.store.set('ws.rehber', 9); RA.store.set('ws.haritaGordu', true); RA.store.set('ws.miniGordu', true); RA.store.set('haritaGordu', true); RA.app.resize(); });
    const olc = () => tp.evaluate(() => {
      const st = document.getElementById('stage').getBoundingClientRect(), r = (sel) => { const e = document.querySelector(sel); if (!e || e.offsetParent === null) return null; const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, w: q.width, t: q.top, b: q.bottom }; };
      return { vw: innerWidth, vh: innerHeight, sw: st.width, genis: document.getElementById('stage').dataset.genis || '', donder: getComputedStyle(document.getElementById('rotate')).display, oyna: r('#btn-play') || r('.menu-play') || r('#menu .play'), wsBar: r('#ws .ws-bar'), lvBar: r('#lv .lv-bar'), tools: (() => { const t = document.querySelector('#ws .ws-tools'); return t ? t.scrollWidth - t.clientWidth : 0; })() };
    });
    let m = await olc();
    ok(m.sw === m.vw && m.genis === 'yatay' && m.donder === 'none', 'tablet yatayken oyun tam ekran (' + m.sw + ' × ' + m.vh + '), "çevir" notu yok');
    await tp.evaluate(() => RA.app.openWorkshop('road')); await tp.waitForTimeout(400); m = await olc();
    ok(m.wsBar && m.wsBar.w <= 902 && Math.abs(m.wsBar.l - (m.vw - m.wsBar.w) / 2) < 3 && m.tools <= 1, 'atölye çubuğu ortada ve okunur genişlikte (' + Math.round(m.wsBar.w) + ' px), bütün araçlar sığıyor');
    const wsFit = await tp.evaluate(() => { const ws = RA.app.ws; return { asp: ws.camera.aspect, w: RA.app.w, h: RA.app.h }; });
    ok(Math.abs(wsFit.asp - wsFit.w / wsFit.h) < 0.01, 'atölye kamerası geniş ekrana göre ayarlandı');
    await tp.evaluate(() => { RA.app.showMenu(); RA.app.openLevel(7); }); await tp.waitForTimeout(500);
    const lvFit = await tp.evaluate(() => {
      const g = RA.app.lv, w = RA.app.w, h = RA.app.h, C = RA.LV.C, top = document.querySelector('#lv .lv-top').getBoundingClientRect().bottom, bar = document.querySelector('#lv .lv-bar').getBoundingClientRect().top;
      const pts = [[-C.W / 2, -C.D / 2], [C.W / 2, -C.D / 2], [-C.W / 2, C.D / 2], [C.W / 2, C.D / 2]].map(([x, z]) => RA.project(new THREE.Vector3(x, 0, z), g.camera, w, h));
      return { icerde: pts.every((p) => p.x > -2 && p.x < w + 2 && p.y > top - 4 && p.y < bar + 4), bar: document.querySelector('#lv .lv-bar').getBoundingClientRect().width };
    });
    ok(lvFit.icerde && lvFit.bar <= 902, 'bölümde tahtanın tamamı ekranda, alt çubuk ortada (' + Math.round(lvFit.bar) + ' px)');
    await tp.setViewportSize({ width: 820, height: 1180 }); await tp.waitForTimeout(500); m = await olc();
    ok(m.sw === 820 && m.genis === 'dikey' && m.lvBar && m.lvBar.w === 820, 'tablet dikey çevrilince düzen yeniden yerleşti (' + m.sw + ' × ' + m.vh + ')');
    await tp.evaluate(() => RA.app.showMenu()); await tp.waitForTimeout(300);
    await tp.setViewportSize({ width: 1180, height: 820 }); await tp.waitForTimeout(400);
    const menu = await tp.evaluate(() => { const b = [...document.querySelectorAll('#menu button')].map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0); return { sol: Math.min(...b.map((q) => q.left)), sag: Math.max(...b.map((q) => q.right)) }; });
    ok(menu.sag - menu.sol <= 780 && menu.sol > 150, 'yatay tablette menü ortada bir sütun (' + Math.round(menu.sag - menu.sol) + ' px)');
    await tc.close();
    const pc = await tarayici.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const pp = await pc.newPage(); await pp.goto(ADRES); await pp.waitForFunction(() => window.RA && RA.app);
    const tel = await pp.evaluate(() => ({ donder: getComputedStyle(document.getElementById('rotate')).display, sw: document.getElementById('stage').getBoundingClientRect().width, genis: document.getElementById('stage').dataset.genis || '' }));
    ok(tel.donder !== 'none' && tel.sw < 400 && !tel.genis, 'yatay tutulan telefonda dikey sütun kalır ve "telefonunu çevir" notu çıkar');
    await pc.close();
    // dar telefonda atölyenin üst sırası taşmaz (en uzun durum: Büyükşehir 14.000, %100, 12 talep)
    const dc = await tarayici.newContext({ viewport: { width: 360, height: 760 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const dp = await dc.newPage(); await dp.goto(ADRES); await dp.waitForFunction(() => window.RA && RA.app);
    const sira = await dp.evaluate(() => {
      localStorage.clear(); RA.store.set('ws.rehber', 9); RA.app.openWorkshop('road');
      document.querySelector('#ws-popn .lv b').textContent = RA.t('Büyükşehir'); document.querySelector('#ws-popn .lv > span:not(.meter)').textContent = '14.000';
      document.querySelector('#ws-mood b').textContent = '%100'; document.querySelector('#ws-dem b').textContent = '12';
      const q = (id) => document.getElementById(id).getBoundingClientRect(), b = document.querySelector('#ws-mood b').getBoundingClientRect();
      return { vw: innerWidth, mood: q('ws-mood'), yuzde: b.right, popn: q('ws-popn'), dem: q('ws-dem') };
    });
    ok(sira.dem.right <= sira.vw - 8 && sira.dem.top > 380 && sira.yuzde <= sira.mood.right && sira.mood.right <= sira.popn.left, '360 px telefonda atölyenin üst sırası taşmıyor; memnuniyet yüzdesi kutusunda kalıyor; talep düğmesi altta');
    await dc.close();
  }

  console.log('\nPİL, TİTREŞİM, DOKUNMA ALANI, PARÇA PARÇA KURULUM, KALİTE KADEMELERİ');
  {
    // kare hızı: 90/120/144 Hz ekranda en çok ~60 kare, durgunken 30 kare (ekranın kendi aralığına göre eşit atlama)
    const kc = await tarayici.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const kp = await kc.newPage(); kp.on('pageerror', (e) => errors.push('kare: ' + e.message));
    await kp.addInitScript(() => { try { localStorage.setItem('rayarasi.dil', '"tr"'); } catch (e) {} window.__msj = []; window.ReactNativeWebView = { postMessage: (m) => window.__msj.push(m) }; });
    await kp.goto(ADRES); await kp.waitForFunction(() => window.RA && RA.app);
    const kare = await kp.evaluate(() => {
      const a = RA.app, out = {}, eski = { sonTik: a.sonTik, raf: a.rafAralik, tik: a.tikSay, girdi: a.sonGirdi, state: a.state };
      const dene = (hz, sakin) => {
        const t0 = 1e6; a.sonTik = undefined; a.rafAralik = undefined; a.tikSay = 0; a.sonGirdi = sakin ? -1e9 : t0 + 1e9;
        const step = 1000 / hz, ara = new Set(); let ciz = 0, son = null;
        for (let k = 0; k < hz * 3; k++) { const now = t0 + k * step + (((k * 7919) % 11) / 11 - 0.5) * 0.6; if (!a.kareAtla(now)) { if (k >= hz && son != null) ara.add(Math.round(now - son)); if (k >= hz) ciz++; son = now; } }
        return { fps: ciz / 2, ara: [...ara].sort((x, y) => x - y) };
      };
      a.state = 'menu';
      out.h60 = dene(60, false); out.h120 = dene(120, false); out.h144 = dene(144, false); out.s60 = dene(60, true); out.s120 = dene(120, true);
      Object.assign(a, { sonTik: eski.sonTik, rafAralik: eski.raf, tikSay: eski.tik, sonGirdi: performance.now(), state: eski.state });
      return out;
    });
    ok(kare.h60.fps === 60 && kare.h120.fps === 60 && Math.max(...kare.h120.ara) - Math.min(...kare.h120.ara) <= 1 && kare.h144.fps === 72, 'kare sınırı: 60 Hz → ' + kare.h60.fps + ', 120 Hz → ' + kare.h120.fps + ' (aralıklar ' + kare.h120.ara.join('/') + ' ms), 144 Hz → ' + kare.h144.fps + ' kare/sn');
    ok(kare.s60.fps === 30 && kare.s120.fps === 30, 'durgunken (menü, duraklatılmış atölye, 2,5 sn dokunulmadı) 30 kare: 60 Hz → ' + kare.s60.fps + ', 120 Hz → ' + kare.s120.fps);

    // titreşim: oyun telefon kabuğuna "titresim:<tür>" iletisi yollar; ayardan kapatılınca susar
    const tit = await kp.evaluate(() => {
      const o = {}, al = () => { const m = window.__msj.filter((x) => x.startsWith('titresim:')); window.__msj = []; return m.join(','); };
      RA.store.set('ws.rehber', 9); RA.store.set('ws.miniGordu', true); RA.app.openWorkshop('road'); RA.app.manual = true; const ws = RA.app.ws; ws.acilKapali = true; al();
      ws.setTool('road'); ws.applyStroke([{ i: 12, j: 30 }, { i: 12, j: 31 }, { i: 12, j: 32 }]); o.cizim = al();
      ws.applyStroke([{ i: 0, j: 0 }, { i: 0, j: 1 }]); o.olmaz = al();
      document.getElementById('ws-titresim').click(); o.kapaliEtiket = document.getElementById('ws-titresim').textContent.trim(); al();
      ws.applyStroke([{ i: 14, j: 30 }, { i: 14, j: 31 }]); o.kapali = al();
      document.getElementById('ws-titresim').click(); o.acikEtiket = document.getElementById('ws-titresim').textContent.trim(); o.acinca = al();
      return o;
    });
    ok(tit.cizim.includes('titresim:hafif') && tit.olmaz.includes('titresim:uyari'), 'titreşim: yol bağlanınca hafif (' + tit.cizim + '), olmayan hamlede uyarı (' + tit.olmaz + ')');
    ok(tit.kapali === '' && tit.kapaliEtiket === 'Titreşim: kapalı' && tit.acikEtiket === 'Titreşim: açık' && tit.acinca === 'titresim:orta', 'titreşim düğmesi: kapalıyken ileti yok, açınca kısa bir titreşimle haber veriyor');

    // dokunma alanı: trafik −/+ düğmeleri görünenden geniş dokunulur ama geri al düğmesini çalmaz; yer adları okunur boyda
    await kp.addScriptTag({ path: path.join(ROOT, 'test/baglan.js') });
    await kp.evaluate(() => { const ws = RA.app.ws; for (let k = 0; k < 1500 && ws.world.acikSayi() <= 9; k++) { RA.app.advance(0.5); if (k % 8 === 0) window.__baglan(); } ws.balonKapat(); ws.kartKapat(); ws.miniT = 0; ws.frame(0.05); });
    await kp.waitForTimeout(700);
    const dok = await kp.evaluate(() => {
      const kim = (x, y) => { const e = document.elementFromPoint(x, y); const b = e && e.closest('button'); return b ? b.id || (b.closest('#ws-mini') ? 'mini' : b.textContent.trim().slice(0, 12)) : null; };
      const l = document.getElementById('ws-less').getBoundingClientRect(), m = document.getElementById('ws-more').getBoundingClientRect(), u = document.getElementById('ws-undo').getBoundingClientRect(), y = l.top + l.height / 2;
      const mb = document.querySelector('#ws-mini button'), mr = mb.getBoundingClientRect();
      // levha: uzak görünümde bölgesinden geniş olamaz (yan yana iki levha değmesin); yakınlaşınca ~110 px'e çıkar
      const ws = RA.app.ws, w = ws.world, sp = (w.levhalar || [])[0], px = () => (sp ? Math.round(sp.scale.x * w.pikselBirim / ws.view.d) : 0);
      const levhaPx = px(), bolgePx = Math.round(RA.WS.K * RA.WS.S * w.pikselBirim / ws.view.d), eskiD = ws.view.d;
      ws.view.d = ws.fit.d * 0.6; ws.clampView(); ws.applyCam(); ws.frame(0.016); const levhaYakin = px();
      ws.view.d = eskiD; ws.clampView(); ws.applyCam(); ws.frame(0.016);
      return { lessSol: kim(l.left - 5, y), moreSag: kim(m.right + 5, y), undo: kim(u.right - 1, y), gorunen: Math.round(l.width), mini: !document.getElementById('ws-mini').hidden, miniAlt: kim(mr.left + mr.width / 2, mr.bottom + 12), levhaPx, bolgePx, levhaYakin };
    });
    ok(dok.lessSol === 'ws-less' && dok.moreSag === 'ws-more' && dok.undo === 'ws-undo', 'trafik −/+ düğmeleri görünenin (' + dok.gorunen + ' px) dışından da dokunuluyor, geri al düğmesi ayrı kalıyor');
    ok(dok.mini && dok.miniAlt === 'mini', 'mini harita düğmesinin altına dokunmak da onu açıyor (küçük düğme)');
    ok(dok.levhaYakin >= 100 && dok.levhaPx >= Math.min(90, dok.bolgePx * 0.9) && dok.levhaPx <= dok.bolgePx, 'bölge adları okunur boyda: yakın görünümde ' + dok.levhaYakin + ' px, bütün şehir görünürken ' + dok.levhaPx + ' px (bölge ' + dok.bolgePx + ' px; levha komşusuna taşmıyor)');
    await kc.close();

    // parça parça kurulum: düzenlemede yalnızca değişen 8×8 parçalar kurulur; sonuç baştan kurulumla birebir aynı
    const pc2 = await tarayici.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const pp2 = await pc2.newPage(); pp2.on('pageerror', (e) => errors.push('parça: ' + e.message));
    await pp2.addInitScript(() => { try { localStorage.setItem('rayarasi.dil', '"tr"'); } catch (e) {} });
    await pp2.goto(ADRES); await pp2.waitForFunction(() => window.RA && RA.app);
    const parca = await pp2.evaluate(() => {
      RA.WS.City.seed = 7; RA.store.set('ws.rehber', 9); RA.store.set('ws.miniGordu', true); RA.app.openWorkshop('road'); RA.app.manual = true;
      const ws = RA.app.ws, WS = RA.WS, B = ws.builder, g = ws.grid; ws.acilKapali = true;
      const tanim = (mt) => [mt.type, mt.color && mt.color.getHex(), mt.emissive && mt.emissive.getHex(), mt.emissiveIntensity, mt.roughness, mt.metalness, mt.map ? mt.map.uuid : '', mt.transparent, mt.opacity].join('/');
      const parmak = (BB) => {
        const mats = new Map(); let say = 0;
        for (const ms of BB.statGrup.children) {
          const k = tanim(ms.material) + '|' + ms.castShadow + ms.receiveShadow, a = ms.geometry.attributes.position.array, nn = ms.geometry.attributes.normal.array; let sx = 0, sy = 0, sz = 0, sn = 0;
          for (let q = 0; q < a.length; q += 3) { sx += a[q]; sy += a[q + 1]; sz += a[q + 2]; sn += nn[q] * 1.3 + nn[q + 1] * 1.7 + nn[q + 2] * 1.1; }
          const o = mats.get(k) || { n: 0, sx: 0, sy: 0, sz: 0, sn: 0 }; o.n += a.length / 3; o.sx += sx; o.sy += sy; o.sz += sz; o.sn += sn; mats.set(k, o); say++;
        }
        const stat = new Set(BB.statGrup.children), tip = {};
        BB.root.traverse((o) => { if (stat.has(o) || o.isGroup) return; const k = o.type + (o.isInstancedMesh ? ':' + o.count : ''); tip[k] = (tip[k] || 0) + 1; });
        const dy = {}; for (const k in BB.dyn) dy[k] = BB.dyn[k].map((q) => [q.key, q.i, q.j, q.k, q.d, q.port, (q.ports || []).join(''), q.kind, q.rw ? q.rw.key : ''].join(',')).join(';');
        return { mats, tip, dy, delik: [...BB.delik].sort().join(' '), say };
      };
      const fark = (x, y) => {
        const h = [];
        for (const k of new Set([...x.mats.keys(), ...y.mats.keys()])) { const a = x.mats.get(k), c = y.mats.get(k), tol = (u, v) => Math.abs(u - v) <= 1e-3 * Math.max(1, Math.abs(u)); if (!a || !c || a.n !== c.n || !tol(a.sx, c.sx) || !tol(a.sy, c.sy) || !tol(a.sz, c.sz) || !tol(a.sn, c.sn)) h.push('malzeme ' + k.slice(0, 30)); }
        if (JSON.stringify(Object.entries(x.tip).sort()) !== JSON.stringify(Object.entries(y.tip).sort())) h.push('nesneler');
        for (const k in x.dy) if (x.dy[k] !== y.dy[k]) h.push('dyn ' + k);
        if (x.delik !== y.delik || x.say !== y.say) h.push('delik/çizim sayısı');
        return h;
      };
      const tam = () => { const B2 = new WS.Builder(new THREE.Scene()); B2.world = ws.world; B2.places = B.places; B2.build(ws.net); const f = parmak(B2); B2.dispose(); return f; };
      // zemin ve süs önbelleği: önbellekli yenileme ile sıfırdan yenileme aynı mı?
      const dunyaAn = () => { const w = ws.world, z = w.zgeo, o = { pos: z.attributes.position.array.slice(), nor: z.attributes.normal.array.slice(), idx: z.index.array.slice(), su: w.suIm.instanceMatrix.array.slice(0, w.suIm.count * 16), ims: {} }; for (const k in w.ims) { const im = w.ims[k]; o.ims[k] = [im.count, im.instanceMatrix.array.slice(0, im.count * 16)]; } return o; };
      const esit = (a, b) => { if (a.length !== b.length) return false; for (let q = 0; q < a.length; q++) if (Math.abs(a[q] - b[q]) > 1e-5) return false; return true; };
      const dunyaFark = () => { const A1 = dunyaAn(), w = ws.world; w.hs = null; w.susPer = null; w.delikK = null; ws.dunyaYenile(); const A2 = dunyaAn(); const h = []; for (const k of ['pos', 'nor', 'idx', 'su']) if (!esit(A1[k], A2[k])) h.push(k); for (const k in A2.ims) if (A1.ims[k][0] !== A2.ims[k][0] || !esit(A1.ims[k][1], A2.ims[k][1])) h.push(k); return h; };
      const r = { hatalar: [], dunya: [], parcalar: [], adim: 0 };
      ws.rebuild(); r.bos = B.sonKurulan;
      const rr = RA.rng(4242), araclar = ['road', 'road', 'road', 'rail', 'oneway', 'otoyol', 'lot', 'erase', 'road'], bx = ws.world.kutu();
      for (let n = 0; n < 24; n++) {
        const tool = araclar[Math.floor(rr() * araclar.length)], i0 = bx.i0 + Math.floor(rr() * (bx.i1 - bx.i0 + 1)), j0 = bx.j0 + Math.floor(rr() * (bx.j1 - bx.j0 + 1)), yat = rr() < 0.5, uz = 2 + Math.floor(rr() * 7);
        const hs = []; for (let s2 = 0; s2 < uz; s2++) { const i = yat ? i0 + s2 : i0, j = yat ? j0 : j0 + s2; if (g.inside(i, j)) hs.push({ i, j }); }
        const once = B.surum;
        if (rr() < 0.15) ws.undo(); else if (tool === 'lot') { ws.setTool('lot'); ws.placeLots([hs[0]]); } else { ws.setTool(tool); ws.applyStroke(hs); }
        if (B.surum !== once) r.parcalar.push(B.sonKurulan);
        r.adim++;
        r.hatalar.push(...fark(parmak(B), tam()).map((x) => 'adım ' + n + ': ' + x));
        if (n % 6 === 5) r.dunya.push(...dunyaFark().map((x) => 'adım ' + n + ': ' + x));
        if (r.hatalar.length > 5) break;
      }
      ws.rebuild(); r.degismeden = B.sonKurulan;
      // tek karelik düzenleme yalnızca kendi parçasını (sınırdaysa komşusunu) kurar
      ws.setTool('road'); let tek = null;
      for (let j = bx.j0 + 2; j < bx.j1 - 2 && tek == null; j++) for (let i = bx.i0 + 2; i < bx.i1 - 2 && tek == null; i++) { if (i % 8 < 2 || i % 8 > 5 || j % 8 < 2 || j % 8 > 5) continue; if (g.cell(i, j).pieces.length || g.cell(i + 1, j).pieces.length || g.cell(i, j + 1).pieces.length || g.cell(i - 1, j).pieces.length || g.cell(i, j - 1).pieces.length) continue; const s0 = B.surum; ws.applyStroke([{ i, j }, { i: i + 1, j }]); if (B.surum !== s0) tek = B.sonKurulan; }
      r.tek = tek; r.parcaSayisi = B.parcalar.size; r.cizim = B.statGrup.children.length;
      return r;
    });
    ok(parca.hatalar.length === 0, 'parça parça kurulum: ' + parca.adim + ' rastgele düzenlemede (yol, ray, tek yön, otoyol, otopark, silme, geri al) sahne her adımda baştan kurulumla aynı' + (parca.hatalar.length ? ' — ' + parca.hatalar.slice(0, 3).join('; ') : ''));
    ok(parca.degismeden === 0 && parca.tek != null && parca.tek <= 2 && Math.max(...parca.parcalar) <= 6, 'değişiklik yokken hiçbir parça kurulmuyor; tek karelik yol ' + parca.tek + ' parça kurdu (' + parca.parcaSayisi + ' parçadan); düzenleme başına en çok ' + Math.max(...parca.parcalar) + ' parça');
    ok(parca.dunya.length === 0, 'zemin ve süs önbelleği: önbellekli yenileme sıfırdan yenilemeyle aynı' + (parca.dunya.length ? ' — ' + parca.dunya.slice(0, 3).join('; ') : ''));
    await pc2.close();

    // kalite kademeleri: çözünürlük 3 → 2,5 → 2 → 1,5 → gölge haritası yarı boy → 1,25 → gölgesiz → 1; hatırlanır
    const qc = await tarayici.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const qp = await qc.newPage(); qp.on('pageerror', (e) => errors.push('kalite: ' + e.message));
    await qp.addInitScript(() => { try { localStorage.setItem('rayarasi.dil', '"tr"'); } catch (e) {} });
    await qp.goto(ADRES); await qp.waitForFunction(() => window.RA && RA.app);
    await qp.evaluate(() => { localStorage.clear(); localStorage.setItem('rayarasi.dil', '"tr"'); RA.store.set('ws.rehber', 9); });
    await qp.reload(); await qp.waitForFunction(() => window.RA && RA.app);
    await qp.evaluate(() => { RA.app.openWorkshop('road'); const app = RA.app; app.olc = () => {}; window.__olc = (dt, n) => { for (let q = 0; q < n; q++) { app.rafAralik = 16.7; app.kareBolen = 1; RA.App.prototype.olc.call(app, dt); } }; });
    const kad = await qp.evaluate(async () => {
      const app = RA.app, sun = app.ws.lights.sun, iz = [], bekle = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const tam = sun.shadow.mapSize.x;
      for (let k = 0; k < 9; k++) { app.perf.yavas = 0; window.__olc(1 / 16, 64); await bekle(); iz.push(app.dpr + (RA.quality.seviye ? '/K' + RA.quality.seviye : '')); }
      return { iz, tam, yari: RA.quality.shadow, golge: sun.castShadow, harita: !!sun.shadow.map, kayit: [RA.store.get('dpr', null), RA.store.get('kalite', null)] };
    });
    ok(kad.iz.slice(0, 8).join(' → ') === '2.5 → 2 → 1.5 → 1.5/K1 → 1.25/K1 → 1.25/K2 → 1/K2 → 1/K2' && kad.yari === kad.tam / 2, 'zayıf telefon: kalite kademe kademe düşüyor (3 → ' + kad.iz.slice(0, 7).join(' → ') + '); gölge haritası ' + kad.tam + ' → ' + kad.yari);
    ok(!kad.golge && !kad.harita && kad.kayit[0] === 1 && kad.kayit[1] === 2, 'en alt kademede güneş gölge düşürmüyor, gölge haritası bırakıldı; kademe kaydedildi');
    await qp.reload(); await qp.waitForFunction(() => window.RA && RA.app);
    await qp.evaluate(() => { RA.app.openWorkshop('road'); const app = RA.app; app.olc = () => {}; window.__olc = (dt, n) => { for (let q = 0; q < n; q++) { app.rafAralik = 16.7; app.kareBolen = 1; RA.App.prototype.olc.call(app, dt); } }; });
    const geri = await qp.evaluate(() => {
      const o = { acilis: RA.app.dpr + '/' + RA.quality.seviye + '/' + RA.app.ws.lights.sun.castShadow };
      window.__olc(1 / 64, 128 * 30); o.oneri = [RA.store.get('dpr', null), RA.store.get('kalite', null), RA.store.get('kaliteDeneme', 0)].join('/'); o.simdi = RA.app.dpr + '/' + RA.quality.seviye;
      return o;
    });
    await qp.reload(); await qp.waitForFunction(() => window.RA && RA.app);
    await qp.evaluate(() => { RA.app.openWorkshop('road'); const app = RA.app; app.olc = () => {}; window.__olc = (dt, n) => { for (let q = 0; q < n; q++) { app.rafAralik = 16.7; app.kareBolen = 1; RA.App.prototype.olc.call(app, dt); } }; });
    const dene = await qp.evaluate(() => { const o = { acilis: RA.app.dpr + '/' + RA.quality.seviye }; RA.app.perf.yavas = 0; window.__olc(1 / 16, 64); o.sonra = RA.app.dpr + '/' + RA.quality.seviye; o.bekleGun = Math.round((RA.store.get('kaliteBekle', 0) - Date.now()) / 864e5); window.__olc(1 / 64, 128 * 40); o.oneri = RA.store.get('kaliteDeneme', 0); return o; });
    ok(geri.acilis === '1/2/false' && geri.oneri === '1.25/2/1' && geri.simdi === '1/2', 'yeniden açılışta kademe hatırlandı; bir dakika akıcı oyundan sonra bir üst kademe sonraki açılış için saklandı (oyun ortasında değişmedi)');
    ok(dene.acilis === '1.25/2' && dene.sonra === '1/2' && dene.bekleGun === 3 && dene.oneri === 0, 'denenen üst kademe yetmeyince geri düştü ve 3 gün yeniden denenmeyecek');
    await qc.close();
  }

  console.log('\nKonsol hataları: ' + (errors.length ? errors.join('\n') : 'yok'));
  if (errors.length) fails++;
  console.log(fails ? '\nSONUÇ: ' + fails + ' kontrol başarısız' : '\nSONUÇ: tüm kontroller geçti');
  await browser.close();
  process.exit(fails ? 1 : 0);
})();

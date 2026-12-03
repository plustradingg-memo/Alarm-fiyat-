// RAY ARASI — İngilizce eksik denetimi: oyunu İngilizce açar, ekranda görünen bütün metinleri toplar
// (sayfadaki yazılar, uyarılar, kartlar, 3B sahnedeki tabela yazıları) ve Türkçe kalanları raporlar.
// Kullanım: node test/dil-kontrol.cjs [menu|bolum|atolye|hepsi]   (varsayılan: hepsi)
// Çıkış kodu: Türkçe kalan metin varsa 1.
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const KAPSAM = process.argv[2] || 'hepsi';
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html') + '?dil=en';
// Türkçeye özgü harfler ya da sık Türkçe sözcükler; oyun adı ve özel adlar hariç tutulabilir
const TR_HARF = /[çğıöşüÇĞİÖŞÜ]/;
const TR_SOZ = /(?<![’'\w])(ve|bir|bu|için|ile|yol|yolu|ev|evler|köprü|kavşak|bölüm|tamam|başlat|durdur|geri|sil|ipucu|yıldız|trafik|araç|tren|uçak|kapı|ray|hat|makas|tünel|pist|seç|çiz|şehir|nüfus|talep|neden|olsun|yok|var|daha|kaybettin|kazandın|harika)(?![’'\w])/i;
const IZINLI = new Set(['TR', 'EN']);

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US', hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const hatalar = [];
  p.on('pageerror', (e) => hatalar.push(e.message));
  await p.addInitScript(() => {
    window.__yazi = new Map(); // metin → kaynak
    const ekle = (t, k) => { t = String(t || '').replace(/\s+/g, ' ').trim(); if (t && !window.__yazi.has(t)) window.__yazi.set(t, k); };
    window.__ekle = ekle;
    for (const f of ['fillText', 'strokeText']) {
      const o = CanvasRenderingContext2D.prototype[f];
      CanvasRenderingContext2D.prototype[f] = function (t, ...a) { ekle(t, 'sahne'); return o.call(this, t, ...a); };
    }
    const tara = (root) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) { const pe = n.parentElement; if (pe && !/^(SCRIPT|STYLE)$/.test(pe.nodeName)) ekle(n.nodeValue, 'sayfa'); }
      if (root.querySelectorAll) for (const el of root.querySelectorAll('[aria-label],[title],[placeholder]')) for (const a of ['aria-label', 'title', 'placeholder']) if (el.hasAttribute(a)) ekle(el.getAttribute(a), 'etiket');
    };
    window.__tara = () => tara(document.body);
    const izle = () => new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') ekle(m.target.nodeValue, 'sayfa'); else for (const n of m.addedNodes) { if (n.nodeType === 3) ekle(n.nodeValue, 'sayfa'); else if (n.nodeType === 1) tara(n); } } })
      .observe(document.documentElement, { subtree: true, childList: true, characterData: true });
    if (document.documentElement) izle(); else document.addEventListener('DOMContentLoaded', izle);
  });
  await p.goto(URL);
  await p.waitForFunction(() => window.RA && RA.app);
  await p.waitForTimeout(500);
  const ev = (fn, a) => p.evaluate(fn, a);

  if (KAPSAM === 'hepsi' || KAPSAM === 'menu') {
    await ev(() => { window.__tara(); for (const m of ['road', 'rail', 'air']) { RA.app.menu.set = m; RA.app.showMenu(); window.__tara(); } });
  }
  if (KAPSAM === 'hepsi' || KAPSAM === 'bolum') {
    // her bölümün kartı; her setten örnekler oynanır (kazanma ve kaybetme), kesişim kutusu, köprü yerleri, önceden köprü
    await ev(() => {
      for (const L of RA.LV.ALL) { RA.LV.progress.set(L.id, 1); RA.app.openLevel(L.id); window.__tara(); }
      const oyna = (id, naive, sn) => {
        RA.app.openLevel(id); RA.app.manual = true; const g = RA.app.lv; g.hideCard(); window.__tara();
        for (const b of g.level.blds) { try { g.bilgiAt({ x: b.x, z: b.z }); } catch (e) {} window.__tara(); } // dokun → bina bilgisi
        g.playSolution(naive); window.__tara(); g.togglePlay();
        for (let t = 0; t < sn && !g.ended; t += 0.5) RA.app.advance(0.5);
        try { for (const b of g.level.blds) { g.bilgiAt({ x: b.x, z: b.z }); window.__tara(); } const r0 = g.running; g.running = true; for (const l of g.net.lanes) g.sim.bekle.set(l, 1e6); g.yolBilgi(g.net.lanes[0].path.at(1)); g.running = r0; window.__tara(); } catch (e) {}
        window.__tara();
      };
      for (const id of [1, 3, 10, 101, 104, 106, 201, 203, 204, 205, 206, 216]) oyna(id, false, 400);
      for (const id of [3, 104, 204]) oyna(id, true, 400);
      // kesişim kutusu ve araçlar
      RA.app.openLevel(3); RA.app.manual = true; let g = RA.app.lv; g.hideCard();
      for (const [, raw] of g.level.solution) g.addStroke(raw.map(([x, z]) => ({ x, z })));
      const c = g.net.crossings.find((q) => q.type === 'pending'); if (c) g.openPick(c); window.__tara(); g.closePick && g.closePick();
      for (const t of ['bridge', 'tunnel', 'erase', 'road']) { try { g.setTool(t); } catch (e) {} window.__tara(); }
      try { g.togglePlay(); RA.app.advance(1); } catch (e) {}
      RA.app.openLevel(3); g = RA.app.lv; g.hideCard(); try { g.setTool('bridge'); g.placePlan({ x: 0.3, z: 0.4 }, { x: 0.48, z: -0.88 }); } catch (e) {} window.__tara();
      // yolsuz eve başlatma, kısa çizgi, bina üstü uyarıları
      RA.app.openLevel(1); g = RA.app.lv; g.hideCard(); try { g.togglePlay(); RA.app.advance(1); } catch (e) {} window.__tara();
      try { g.addStroke([{ x: 0, z: 0 }, { x: 0.2, z: 0 }]); } catch (e) {} window.__tara();
      RA.app.showMenu();
    });
  }
  if (KAPSAM === 'hepsi' || KAPSAM === 'atolye') {
    await ev(() => {
      for (const m of ['road', 'rail', 'air']) {
        RA.app.openWorkshop(m); RA.app.manual = true; window.__tara();
        for (let k = 0; k < 120; k++) { RA.app.advance(1); if (k % 20 === 0) window.__tara(); }
        window.__tara();
        RA.app.showMenu();
      }
    });
    // gerçek şehir: bölge açılışı, bölge levhaları, saat dilimleri, arazi ve bulut kuralları
    await ev(() => {
      RA.app.openWorkshop('road'); RA.app.manual = true; const ws = RA.app.ws;
      ws.city.genis = 9; for (let k = 0; k < 200; k++) { RA.app.advance(1); if (k % 20 === 0) window.__tara(); }
      for (const h of [8, 13, 18, 23]) { ws.city.t = ((h - 7 + 24) % 24) * 300 / 24; ws.cityUI(); ws.toast(ws.city.saatText()); window.__tara(); }
      ws.setTool('road'); ws.applyStroke([{ i: 10, j: 26 }, { i: 10, j: 25 }, { i: 10, j: 24 }, { i: 10, j: 23 }, { i: 10, j: 22 }]); window.__tara();
      for (const b of ['Sahil', 'Ova', 'Dağ eteği', 'Nehir yakası', 'Orman', 'Tarlalar', 'Yeni mahalle']) { ws.onOpen(b, { type: 'liman' }, null); window.__tara(); }
      for (const t of ['liman', 'plaj', 'terminal', 'otel']) { ws.onDemand({ type: t }, RA.WS.City.TYPES[t].why); window.__tara(); }
      // görevler, şehir yuvaları, hız, trafik haritası, balonlar, rehber
      ws.gorevPanel(true); window.__tara(); ws.gorevPanel(false);
      for (const g of RA.WS.City.GOREV) { ws.toast(RA.t(g.ad) + ' ' + RA.t(g.ipucu)); window.__tara(); }
      ws.onGorev(RA.WS.City.GOREV[0], RA.WS.City.GOREV[1]); window.__tara();
      ws.sehirlerPanel(true); window.__tara(); ws.sehirlerPanel(false);
      for (const n of [2, 3]) { ws.toast(RA.t('Şehir {n}: yeni bir şehir kuruldu. Öbür şehirlerin olduğu gibi duruyor.', { n }) + RA.t('Şehir {n} açıldı.', { n })); window.__tara(); }
      for (const h of [2, 4, 1]) { ws.setHiz(h, true); window.__tara(); }
      ws.haritaAc(true); window.__tara(); RA.store.set('ws.haritaGordu', false); ws.haritaAc(false); ws.haritaAc(true); window.__tara(); ws.haritaAc(false); window.__tara();
      ws.balon(document.getElementById('ws-harita'), RA.t('Trafik haritası'), RA.t('Araçlar sıkışmaya başladı. Bu düğmeye dokun: araçların en çok beklediği yollar kırmızı yanar.'), 'sag'); window.__tara(); ws.balonKapat();
      for (const n of [1, 2, 3, 4]) { ws.balonKapat(); ws.rehber = n; ws.rehber3 = false; ws.rehberT = 0; ws.rehberBak(1); window.__tara(); }
      for (const h of ['yagmur', 'sis', 'kar', 'acik']) { ws.city.havaZorla = h; ws.city.update(0.05); window.__tara(); ws.toast(ws.city.saatText()); window.__tara(); }
      ws.city.havaZorla = null;
      // acil durumlar
      const pl = ws.city.places.find((q) => q.type) || { type: 'mahalle', i: 1, j: 1 };
      for (const [t, b] of [['ambulans', {}], ['kaza', { i: 1, j: 1, hastane: true }], ['kaza', { i: 1, j: 1 }], ['calisma', {}], ['yangin', { p: pl, arac: 1 }], ['yangin', { p: pl, ist: true }], ['yangin', { p: pl }], ['sondu', { p: pl }], ['hasar', { p: pl, ist: true }], ['hasar', { p: pl }]]) { ws.ambBildi = false; ws.onAcil(t, b); window.__tara(); }
      ws.onAcil('ambulans', { kaza: '1,1' }); window.__tara();
      // bölüm araçları: tek yön, otoyol, döner kavşak, otobüs hattı (ipuçları ve uyarılar)
      for (const t of ['oneway', 'otoyol', 'doner', 'bus']) { ws.setTool(t); window.__tara(); }
      ws.setTool('look'); window.__tara();
      for (const m of ['Tek yön için iki kollu bir yolun üstünde sürükle.', 'Döner kavşak için ışıklı bir kavşağa dokun.', 'Durak bir otopark ya da yola bağlı bir yer olmalı.', 'Durak kaldırıldı.', 'Bir hatta en çok 6 durak olur.', 'Hat için en az iki durak gerekir.']) { ws.toast(RA.t(m)); window.__tara(); }
      ws.toast(RA.t('Durak {n} eklendi. Bir durak daha seç ya da hattı bitirmek için başka bir araca geç.', { n: 2 })); window.__tara();
      ws.toast(RA.t('Otobüs hattı kuruldu: {n} durak. Otobüsler duraklar arasında gidip gelir; bu yerlerden daha az araba çıkar.', { n: 3 })); window.__tara();
      ws.setTool('oneway'); ws.applyStroke([29, 30, 31].map((j) => ({ i: 12, j }))); window.__tara();
      ws.setTool('doner'); ws.donerYap({ i: 16, j: 28 }); window.__tara();
      ws.setTool('otoyol'); ws.applyStroke([35, 36, 37].map((j) => ({ i: 20, j }))); window.__tara();
      // bilgi kartları: talep, bağlı yer, kavşak, döner kavşak, yol, boş arazi, hazır köprü, taşıma, danışman
      { const gor = new Set(), goster = (o) => { if (o && !gor.has(o.baslik + o.metin.slice(0, 20))) { gor.add(o.baslik + o.metin.slice(0, 20)); ws.kart(o); window.__tara(); } };
        ws.setTool('look');
        for (const p of ws.city.places) { goster(ws.kartYerBilgi(p)); p.age = 99; goster(ws.kartYerBilgi(p)); }
        const pb = ws.city.places.find((q) => q.conn); if (pb) { ws.tasiBasla(pb); window.__tara(); ws.kartKapat(); pb.yangin = 5; goster(ws.kartYerBilgi(pb)); pb.yangin = 0; }
        ws.hazirKoy({ i: 10, j: 31 }, 'kopru'); window.__tara(); ws.hazirKoy({ i: 14, j: 36 }, 'altgecit'); window.__tara(); ws.hazirKoy({ i: 22, j: 31 }, 'doner'); window.__tara();
        ws.city.jams = [{ i: 16, j: 28, n: 7, w: 20 }, { i: 12, j: 28, n: 6, w: 20 }];
        ws.grid.each((c, i, j) => { if (ws.world.acikMi(i, j)) goster(ws.kartBilgi({ i, j })); });
        ws.danisman({ i: 16, j: 28, n: 7 }); window.__tara(); ws.kartKapat();
        for (const m of ['Büyük döner kavşak', 'Büyük döner kavşak: dört kavşak tek adanın çevresinde birleşti. Araçlar halkayı dolanır, boşluk bulunca girer.', 'Kavşaklar yeniden ışıklı.', 'Bu kare bulutların altında (işaretli). Bulutsuz bir kareye dokun; yeni bölgeler talep geldikçe açılır.', 'Yol bulutların altından geçemez: işaretli kareden öteye çizilmez. Bulutsuz yerden dolaş; yeni bölgeler talep geldikçe açılır.']) { ws.toast(RA.t(m)); window.__tara(); }
        try { ws.setTool('izgara'); window.__tara(); ws.izgaraCiz([{ i: 9, j: 36 }, { i: 10, j: 37 }]); window.__tara(); ws.izgaraCiz([{ i: 0, j: 0 }, { i: 30, j: 30 }]); window.__tara(); ws.izgaraCiz([{ i: 9, j: 36 }, { i: 18, j: 45 }]); window.__tara();
          ws.setTool('bolge'); window.__tara(); for (const z of ['k', 'i', 't', 'sil']) { ws.setBolge(z); window.__tara(); ws.bolgeBoya([{ i: 10, j: 37 }, { i: 11, j: 38 }]); window.__tara(); } ws.setBolge('sil'); ws.bolgeBoya([{ i: 10, j: 37 }]); window.__tara(); ws.setBolge('k'); ws.bolgeBoya([{ i: 0, j: 0 }]); window.__tara(); ws.bolgeBoya([{ i: 9, j: 36 }]); window.__tara(); ws.setTool('look'); } catch (e) {}
        try { ws.setTool('otoyol'); ws.applyStroke(Array.from({ length: 19 }, (_, k) => ({ i: 14, j: 22 + k }))); window.__tara(); goster(ws.kartBilgi({ i: 14, j: 28 })); ws.rampaYap({ i: 14, j: 28 }); window.__tara(); goster(ws.kartBilgi({ i: 14, j: 28 })); ws.rampaYap({ i: 14, j: 28 }); window.__tara(); ws.setTool('look'); } catch (e) {}
        try { ws.yeniArac('metro'); window.__tara(); ws.yeniArac('viyaduk'); window.__tara(); ws.balonKapat(); } catch (e) {}
        try { ws.donerYap({ i: 10, j: 31 }); window.__tara(); const hk = ws.grid.halkalar[0]; if (hk) { goster(ws.kartBilgi({ i: hk.i0, j: hk.j0 })); ws.halkaTasiBasla(hk); window.__tara(); ws.kartKapat(); ws.applyStroke([{ i: hk.i0 + 1, j: hk.j0 + 1 }]); window.__tara(); } ws.halkaKur(0, 0, 3); ws.donerAlan([{ i: 0, j: 0 }, { i: 1, j: 1 }]); window.__tara(); ws.setTool('road'); ws.applyStroke([{ i: 12, j: 30 }, { i: 12, j: 31 }]); ws.grid.each((c, i, j) => { if (c.pieces[0] && c.pieces[0].cu) goster(ws.kartBilgi({ i, j })); }); ws.setTool('look'); document.getElementById('ws-ses').click(); window.__tara(); document.getElementById('ws-ses').click(); document.getElementById('ws-ses').click(); } catch (e) { console.log('dil-kontrol halka', e.message); }
        for (const H of RA.WS.HARITALAR) { ws.kart({ baslik: RA.t(H.ad), metin: RA.t(H.tanim) }); window.__tara(); } ws.kartKapat(); // yeni şehirde harita tanıtımı
        ws.donerYap({ i: 12, j: 28 }); ws.grid.each((c, i, j) => { if (ws.world.acikMi(i, j)) goster(ws.kartBilgi({ i, j })); });
        ws.kavsakAyir({ i: 16, j: 28 }, 1); window.__tara(); ws.kavsakAyir({ i: 12, j: 34 }, -1); window.__tara();
        ws.city.jams = [];
        for (const m of ['Işık değişti: 12 saniye senin dediğin yanar, sonra yapay zekâ devralır.', 'Makas çevrildi.', 'Döner kavşak kaldırıldı.', 'Yol yeniden normal yol.', 'Köprü için geçidin iki yanında düz, kavşaksız birer yol karesi gerekir.', 'Yol rayın üstünden köprüyle geçti: araçlar artık treni beklemiyor.', 'Döner kavşak boş, düz bir kareye konur.', 'Köprü ve alt geçit için yan yana üç boş, düz kare gerekir.', 'Köprü kaldırıldı.', 'Alt geçit kaldırıldı.', 'Çevirmek için öbür yönde de üç boş, düz kare gerekir.', 'Köprü çevrildi.', 'Alt geçit çevrildi.', 'Haritanın dışı.', 'Bu karede yol ya da ray var. Boş bir kare seç.', 'Bu karede başka bir yer var. Boş bir kare seç.', 'Buraya bina kurulmaz: su ya da dağ.', 'Liman deniz kıyısında olmalı.', 'Plaj kumsalda olmalı.', 'Havalimanı yapıları ovada olmalı.', 'Dağ oteli dağın eteğinde olmalı.', 'Köprünün ya da alt geçidin olduğu kareden yalnızca düz ve dik geçilir.', 'Döner kavşak için bir kavşağa ya da boş bir kareye dokun.', 'Kavşak alt geçitle ayrıldı: iki yol artık birbirini beklemiyor. Burada dönüş yok; araçlar başka kavşaktan döner.', 'Burası ayrılamıyor: kavşağın karşılıklı iki yanında düz, kavşaksız birer yol karesi gerekir. Döner kavşağı dene.']) { ws.toast(RA.t(m)); window.__tara(); }
        for (const [m, o] of [['Otoyol oldu: bu yolun {n} karesinde araçlar 1,6 kat hızlı gider.', { n: 5 }], ['{ad} taşındı. Şimdi yeni yerine bağla.', { ad: RA.t('Mahalle') }], ['Tren geçerken {n} araç bekliyor. Yolu rayın üstünden köprüyle geçirirsen araçlar hiç beklemez.', { n: 4 }], ['Feribot yanaşınca araç indirir, rampada bekleyenleri alır. Şimdiye kadar {n} araç taşıdı.', { n: 9 }], ['Burada {n} araç bekliyor. Döner kavşak da yetmiyorsa köprüyle ayır ya da trafiği dağıtacak yeni bir yol aç.', { n: 6 }]]) { ws.toast(RA.t(m, o)); window.__tara(); }
        for (const m of ['Hemzemin geçit', 'Makas', 'Feribot iskelesi', 'Otopark', 'Tek yönlü yol', 'Otoyol', 'Hazır alt geçit', 'Yolu köprüyle geçir', 'Makası çevir', 'Normal yola çevir', 'Kaldır', 'Ray aracını seç', 'Taksi yolu aracını seç', 'Tam büyüdü.', 'Trafik sıkışık olduğu için büyümüyor.', 'Tren geçerken bariyer iner, araçlar bekler. Yolu köprüyle geçirirsen beklemezler.', 'Trenleri yapay zekâ boş hatta yönlendirir. Çevirirsen bir dakika senin dediğin yöne giderler.']) { ws.toast(RA.t(m)); window.__tara(); }
        ws.kartKapat(); }
      // mahallelerden gelen tren ve uçak talebi
      for (const m of ['Mahalleler tren istiyor', 'Yeni mahalleler de tren istiyor', 'Mahalleler uçak seferi istiyor', 'Uçaklar için yolcu kapısı gerekiyor', 'Uçuşlar doldu: mahalleler yeni kapı istiyor', 'gara yakın: bir kısmı trenle gidiyor']) { ws.toast(RA.t(m)); window.__tara(); }
      // mevsimler
      for (const m of RA.WS.City.MEVSIM) { ws.city.mevsimZorla = m.id; ws.toast(RA.t(m.olay)); window.__tara(); ws.toast(ws.city.saatText()); window.__tara(); }
      ws.city.mevsimZorla = 'yaz'; ws.toast(ws.city.dilimYazi('sabah')); window.__tara();
      ws.city.mevsimZorla = null;
      // ses düğmesinin üç durumu (ana ekranda etiket ve düğme adı)
      RA.app.showMenu();
      for (const [ses, muzik] of [[true, false], [false, false], [true, true]]) { RA.audio.setEnabled(ses); RA.muzik.ayarla(muzik); RA.app.sesGoster(true); window.__tara(); }
      RA.app.openWorkshop('road');
      // mini harita
      RA.store.set('ws.miniGordu', false); ws.world.ac(3, 3); ws.miniT = 0; ws.balonKapat(); ws.frame(0.05); window.__tara(); ws.balonKapat();
      // metro ve feribot
      ws.city.lvl = 0; ws.setTool('metro'); window.__tara();
      ws.city.lvl = 2; for (const t of ['metro', 'feribot']) { ws.setTool(t); window.__tara(); }
      ws.setTool('look'); window.__tara();
      for (const m of ['İskele kaldırıldı.', 'Burası henüz bulutların altında. Şehir büyüyünce açılır.', 'İskele, açık denize bakan kıyıdaki bir yol karesine kurulur.', 'Önce yolu kıyıdaki bu kareye kadar çiz, sonra yeniden dokun.', 'Bu kare bir yerin girişi. İskeleyi kıyıda boş bir yol ucuna kur.', 'Bir şehirde en çok 3 iskele olur.', 'Feribot iskelesi kuruldu: feribot yanaşınca araç indirir, bekleyen araçları alıp götürür.', 'İstasyon bir otopark ya da yola bağlı bir yer olmalı.', 'İstasyon kaldırıldı.', 'Bir metro hattında en çok 6 istasyon olur.', 'Metro hattı için en az iki istasyon gerekir.']) { ws.toast(RA.t(m)); window.__tara(); }
      ws.toast(RA.t('İstasyon {n} eklendi. Bir istasyon daha seç ya da hattı bitirmek için başka bir araca geç.', { n: 2 })); window.__tara();
      ws.toast(RA.t('Metro hattı açıldı: {n} istasyon. Tren yerin altından gider; bu yerlerden çıkan araba yarıya iner.', { n: 3 })); window.__tara();
      ws.rehber = 5; ws.onOpen('Sahil', { type: 'liman' }, null); ws.balon(document.getElementById('ws-dem'), RA.t('Rehber'), RA.t('Bulutlar dağıldı, yeni bir bölge açıldı! Talep orada: dokun, kamera oraya gitsin.'), 'ust'); window.__tara(); ws.balonKapat(); ws.rehber = 9;
      ws.setTool('look'); RA.app.showMenu();
    });
    // atölye menüleri
    await p.evaluate(() => RA.app.openWorkshop('road'));
    for (const sel of ['#ws-menu', '#ws-ai', '#ws-play']) { const el = await p.$(sel); if (el) { await el.click().catch(() => {}); await p.waitForTimeout(150); await ev(() => window.__tara()); } }
  }
  const yazilar = await ev(() => Array.from(window.__yazi.entries()));
  const kalan = yazilar.filter(([t]) => !IZINLI.has(t) && (TR_HARF.test(t) || TR_SOZ.test(t)));
  for (const [t, k] of kalan) console.log(`[${k}] ${t}`);
  console.log(`\n${yazilar.length} metin tarandı; Türkçe kalan: ${kalan.length}` + (hatalar.length ? `\nSayfa hataları:\n${hatalar.join('\n')}` : ''));
  await b.close();
  process.exit(kalan.length || hatalar.length ? 1 : 0);
})();

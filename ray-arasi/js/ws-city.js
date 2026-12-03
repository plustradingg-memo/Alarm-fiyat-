/* RAY ARASI — Şehir: talepler (mahalle, okul, AVM, istasyon…), büyüyen trafik, memnuniyet ve sıkışan kavşaklar */
(function () {
  'use strict';
  const RA = window.RA;
  const WS = RA.WS;
  const T = THREE;
  const M = RA.M;
  const { DV } = WS;
  const rb = RA.rbox, mesh = RA.mesh;

  // Talep türleri. need: bağlanması gereken hat ailesi (o karede çıkmaz uç olmalı). role: yolculuk mantığı
  // (evden işe, okula, alışverişe; oradan eve). res: sakin, jobs: iş/hizmet yeri (yer büyüdükçe dolar).
  // cap: içerideki araç yeri, start: bağlanınca içerideki araç, w: trafiğe katkı, unlock: talep edilebildiği aşama.
  const TYPES = {
    mahalle: { name: 'Mahalle', need: 'road', role: 'home', cap: 8, w: 3.6, emit: 1.5, start: 4, res: 1000, jobs: 0, unlock: 0, col: '#e0662a', why: 'Yeni aileler geliyor', ask: 'Mahalle yol istiyor' },
    okul: { name: 'Okul', need: 'road', role: 'service', cap: 6, w: 1.5, emit: 0.9, start: 0, res: 0, jobs: 120, unlock: 0, col: '#d99a00', why: 'Çocuklar çoğaldı', ask: 'Okul yol istiyor' },
    fabrika: { name: 'Fabrika', need: 'road', role: 'work', cap: 8, w: 1.8, emit: 1.0, start: 0, res: 0, jobs: 700, unlock: 0, col: '#5f6b78', why: 'İş arayan çok', ask: 'Fabrika yol istiyor' },
    avm: { name: 'AVM', need: 'road', role: 'shop', cap: 10, w: 2.0, emit: 1.1, start: 0, res: 0, jobs: 400, unlock: 1, col: '#7a4fc2', why: 'Halk alışveriş yeri istiyor', ask: 'AVM yol istiyor' },
    ofis: { name: 'Ofis', need: 'road', role: 'work', cap: 8, w: 1.8, emit: 1.0, start: 0, res: 0, jobs: 650, unlock: 2, col: '#2f6fd6', why: 'İş arayan çok', ask: 'Ofis binası yol istiyor' },
    hastane: { name: 'Hastane', need: 'road', role: 'service', cap: 6, w: 1.4, emit: 0.9, start: 0, res: 0, jobs: 250, unlock: 2, col: '#d8432f', why: 'Nüfus büyüdü', ask: 'Hastane yol istiyor' },
    stadyum: { name: 'Stadyum', need: 'road', role: 'event', cap: 12, w: 2.4, emit: 1.2, start: 0, res: 0, jobs: 100, unlock: 3, col: '#1f9d61', why: 'Şehrin bir takımı olsun', ask: 'Stadyum yol istiyor' },
    istasyon: { name: 'İstasyon', need: 'rail', role: 'station', trains: 1, res: 0, jobs: 100, unlock: 1, col: '#d9861a', why: 'Banliyö yolcuları çoğaldı', ask: 'İstasyon ray istiyor' },
    kapi: { name: 'Kapı', need: 'taxi', role: 'gate', planes: 1, res: 0, jobs: 150, unlock: 2, col: '#4d7cff', why: 'Uçuşlar doldu', ask: 'Yeni yolcu kapısı taksi yolu istiyor', zone: 'ova' },
    // gerçek şehir: kıyıda liman, kumsalda plaj, ovada havalimanı, dağın eteğinde otel
    liman: { name: 'Liman', need: 'road', role: 'work', cap: 10, w: 2.2, emit: 1.1, start: 0, res: 0, jobs: 500, unlock: 1, col: '#1f6f9c', why: 'Gemiler yük getirecek', ask: 'Liman yol istiyor', zone: 'kiyi' },
    plaj: { name: 'Plaj', need: 'road', role: 'park', cap: 8, w: 1.4, emit: 0.9, start: 0, res: 0, jobs: 60, unlock: 1, col: '#e0a21f', why: 'Yaz geldi, herkes denize', ask: 'Plaj yol istiyor', zone: 'kum' },
    terminal: { name: 'Havalimanı', need: 'road', role: 'event', cap: 12, w: 2.4, emit: 1.2, start: 0, res: 0, jobs: 300, unlock: 2, col: '#3f6fe0', why: 'Şehir dünyaya açılıyor', ask: 'Havalimanı terminali yol istiyor', zone: 'ova' },
    itfaiye: { name: 'İtfaiye', need: 'road', role: 'service', cap: 4, w: 0.6, emit: 0.4, start: 0, res: 0, jobs: 80, unlock: 1, col: '#d8262c', why: 'Yangınlara karşı itfaiye gerekiyor', ask: 'İtfaiye istasyonu yol istiyor' },
    otel: { name: 'Dağ oteli', need: 'road', role: 'event', cap: 8, w: 1.6, emit: 0.9, start: 0, res: 0, jobs: 120, unlock: 3, col: '#7b5a3c', why: 'Kayak sezonu açıldı', ask: 'Dağ oteli yol istiyor', zone: 'dag' },
  };
  const HOW = { road: 'Yolu bu kareye kadar çiz; yol binada bitsin. Yanında yol varsa Otopark aracıyla bu kareye dokunmak da yeter.', rail: 'Hattan bu kareye bir ray kolu çek; ray burada bitsin.', taxi: 'Taksi yolunu bu kareye uzat; burada bitsin.' };
  // Şehrin aşamaları (nüfusa göre)
  const LEVELS = [{ name: 'Köy', min: 0 }, { name: 'Kasaba', min: 1500 }, { name: 'İlçe', min: 4000 }, { name: 'Şehir', min: 8000 }, { name: 'Büyükşehir', min: 14000 }];
  // Kim nereye gider: yolculuğun başladığı yerin türüne göre varış ağırlıkları (exit = şehir dışı)
  const ROLE_W = {
    home: { work: 1.0, shop: 0.7, service: 0.6, event: 0.5, park: 0.35, home: 0.12, station: 0, gate: 0, exit: 0.3 },
    work: { home: 1.5, shop: 0.3, service: 0.15, event: 0.15, park: 0.2, work: 0.1, exit: 0.35 },
    shop: { home: 1.5, shop: 0.1, work: 0.2, service: 0.15, event: 0.15, park: 0.2, exit: 0.35 },
    service: { home: 1.5, shop: 0.3, work: 0.2, service: 0.05, event: 0.1, park: 0.2, exit: 0.3 },
    event: { home: 1.5, shop: 0.4, work: 0.1, service: 0.05, park: 0.3, exit: 0.4 },
    park: { home: 0.7, work: 0.5, shop: 0.5, service: 0.3, event: 0.3, park: 0.2, exit: 0.5 },
    edge: { work: 1.0, shop: 0.8, event: 0.5, service: 0.3, park: 0.5, home: 0.4, exit: 0.7 },
  };
  const BASE_RES = 300, BASE_JOBS = 200;
  const MAX_WAITING = 2;
  // gün 5 dakika sürer; şehir sabah 07.00'de uyanır
  const GUN = 300, SAAT0 = 7;
  // hava: her gün 06.00'da belirlenir (ilk gün hep açık); araçlar havaya göre yavaşlar
  const HAVA = {
    acik: { k: 1, p: 0.48, yazi: 'Açık hava.', olay: 'Hava açtı: trafik yine hızlı akıyor.' },
    yagmur: { k: 0.85, p: 0.26, yazi: 'Yağmurlu: araçlar biraz yavaş, aralarını açıyor.', olay: 'Yağmur başladı: araçlar yavaşlar, aralarını açar.' },
    sis: { k: 0.8, p: 0.11, yazi: 'Sisli: görüş az, araçlar yavaş.', olay: 'Sis bastı: görüş az, araçlar yavaşladı.' },
    kar: { k: 0.68, p: 0.15, yazi: 'Karlı: yollar kaygan, araçlar çok yavaş.', olay: 'Kar yağıyor: yollar kaygan, araçlar çok yavaş gider.' },
  };
  // Mevsimler: her biri 3 oyun günü (15 dakika). Havanın olasılığı, trafik (yazın okul tatil, plaj dolu;
  // kışın kayak) ve görünüş (ağaç renkleri, zemin, gün uzunluğu) mevsime göre değişir.
  const MEVSIM_GUN = 3;
  const MEVSIM = [
    { id: 'ilkbahar', ad: 'İlkbahar', p: { acik: 0.55, yagmur: 0.3, sis: 0.15, kar: 0 }, k: { plaj: 0.6, otel: 0.7 }, olay: 'İlkbahar geldi: ağaçlar yeşerdi, çiçekler açtı. Plaj ve dağ oteli yavaş yavaş canlanıyor.' },
    { id: 'yaz', ad: 'Yaz', p: { acik: 0.82, yagmur: 0.13, sis: 0.05, kar: 0 }, k: { okul: 0.3, plaj: 2.2, otel: 0.6 }, olay: 'Yaz geldi: okullar tatilde, herkes plaja gidiyor. Günler uzun.' },
    { id: 'sonbahar', ad: 'Sonbahar', p: { acik: 0.45, yagmur: 0.32, sis: 0.23, kar: 0 }, k: { okul: 1.15, plaj: 0.4 }, olay: 'Sonbahar geldi: yapraklar sarardı, okullar açıldı. Sabah trafiği yine yoğun.' },
    { id: 'kis', ad: 'Kış', p: { acik: 0.36, yagmur: 0.12, sis: 0.17, kar: 0.35 }, k: { plaj: 0.15, otel: 2.0 }, olay: 'Kış geldi: günler kısa, ağaçlar yapraksız. Dağ otelinde kayak sezonu açıldı.' },
  ];
  const DILIM = { sabah: 'Sabah trafiği: herkes evden işe ve okula gidiyor.', gunduz: 'Gündüz: alışveriş, iş ve gezme.', aksam: 'Akşam trafiği: herkes işten eve dönüyor.', gece: 'Gece: yollar sakin, sokak lambaları yanıyor.' };
  const EK_COK = 2400; // ek bina örnek sınırı (parça türü başına)
  const GROW_MOOD = 45, SPAWN_MOOD = 50; // memnuniyet bunların altındaysa nüfus artmaz / yeni talep gelmez
  // Şehir görevleri: aynı anda ilk üç bitmemiş görev açıktır (hiçbiri ötekini beklemez); biri bitince sıradaki gelir.
  // olc(c) → [şimdiki, hedef]; ipucu oyuncuya ne yapacağını söyler.
  const bagli = (c, t) => c.places.filter((p) => p.conn && (!t || p.type === t)).length;
  const GOREV = [
    { id: 'ilk', ad: 'İlk mahalleyi yola bağla', ipucu: 'Turuncu işaretli mahalleye yolu sürükleyerek götür.', olc: (c) => [bagli(c, 'mahalle'), 1] },
    { id: 'uc', ad: '3 yeri yola bağla', ipucu: 'Gelen talepleri yola bağladıkça şehir büyür.', olc: (c) => [bagli(c), 3] },
    { id: 'kasaba', ad: 'Kasaba ol', ipucu: 'Mahalleleri bağla, iş ve okul taleplerini karşıla; trafik sıkışmasın.', olc: (c) => [c.population(), 1500], kisi: true },
    { id: 'liman', ad: 'Limanı yola bağla', ipucu: 'Kasaba olunca kıyıya liman talebi gelir. Yolu kıyıya götür; gemiler gelmeye başlar.', olc: (c) => [bagli(c, 'liman'), 1] },
    { id: 'feribot', ad: 'Feribot iskelesi kur', ipucu: 'Yolu deniz kıyısına kadar çiz, Feribot aracıyla kıyıdaki yol karesine dokun. Feribot denizden araç getirip götürür.', olc: (c) => [c.gorev.ozel.feribot ? 1 : 0, 1], ani: true },
    { id: 'kopru', ad: 'Nehrin üstüne köprü kur', ipucu: 'Yolu nehrin üstünden düz ve dik geçir: kendiliğinden köprü olur.', olc: (c) => [c.gorev.ozel.kopru ? 1 : 0, 1], ani: true },
    { id: 'istasyon', ad: 'Bir istasyonu raya bağla', ipucu: 'İstasyon talebi gelince şehirlerarası raydan istasyona bir kol çek.', olc: (c) => [bagli(c, 'istasyon'), 1] },
    { id: 'ilce', ad: 'İlçe ol', ipucu: 'Şehir büyüdükçe nüfus artar. Sıkışan kavşakları köprü ya da alt geçitle ayır.', olc: (c) => [c.population(), 4000], kisi: true },
    { id: 'terminal', ad: 'Havalimanı terminalini yola bağla', ipucu: 'İlçe olunca ovada havalimanı terminali talebi gelir.', olc: (c) => [bagli(c, 'terminal'), 1] },
    { id: 'metro', ad: 'Metro hattı aç', ipucu: 'İlçe olunca Metro aracı açılır. Metro aracıyla iki ya da daha çok yere dokun, sonra başka bir araca geç.', olc: (c) => [(c.metrolar || []).length ? 1 : 0, 1], ani: true },
    { id: 'ucak', ad: '5 uçak indir', ipucu: 'Ovaya en az üç karelik düz bir pist çiz, pisti taksi yoluyla kapılara bağla.', olc: (c) => [c.gorev.ucak, 5] },
    { id: 'tunel', ad: 'Dağın içinden tünel aç', ipucu: 'Yolu dağın bir yanından öbür yanına çiz: dağın içinden tünel geçer.', olc: (c) => [c.gorev.ozel.tunel ? 1 : 0, 1], ani: true },
    { id: 'sehir', ad: 'Şehir ol', ipucu: 'Talepleri karşılamaya ve trafiği akıcı tutmaya devam et.', olc: (c) => [c.population(), 8000], kisi: true },
    { id: 'memnun', ad: 'Bir gün boyunca memnuniyeti %70\'in üstünde tut', ipucu: 'Bir gün 5 dakika sürer. Trafik haritasında kırmızı yolları rahatlat.', olc: (c) => [Math.floor(c.gorev.mem), GUN], sure: true },
    { id: 'yirmi', ad: '20 yeri yola bağla', ipucu: 'Yeni bölgeler açıldıkça daha çok yer gelir.', olc: (c) => [bagli(c), 20] },
    { id: 'buyuk', ad: 'Büyükşehir ol', ipucu: 'Şehrin son aşaması.', olc: (c) => [c.population(), 14000], kisi: true },
  ];
  // tabela yazısı: o anki dilde ve o dilin büyük harf kuralıyla (tr: i → İ)
  const upName = (s) => RA.t(s).toLocaleUpperCase(RA.dil === 'en' ? 'en-US' : 'tr-TR');
  const num = (n) => n.toLocaleString(RA.dil === 'en' ? 'en-US' : 'tr-TR');

  /* ---------- yer modelleri (yerel +z yola bakar, taban yaklaşık x∈[-0.95,0.95], z∈[-0.55,0.45]) ---------- */
  function placeModel(type, seed) {
    const g = new T.Group();
    const rnd = RA.rng(seed || 7);
    const mat = RA.mat;
    if (type === 'mahalle') {
      const walls = [0xf2d7b6, 0xe9e3d3, 0xf5e6c4, 0xdfe7ea, 0xf1c9b5], roofs = [0xc0573c, 0x8e4a3a, 0xb5482f, 0x5c6f7d];
      const h = M.house(1.2, 0.8, 0.58 + rnd() * 0.08, RA.pick(walls, rnd), RA.pick(roofs, rnd), rnd); h.position.set(-0.3, 0, -0.1); g.add(h);
      g.add(mesh(rb(0.52, 0.4, 0.6, 0.03), mat(0xe9e3d3), 0.62, 0.2, -0.16)); g.add(mesh(rb(0.56, 0.05, 0.64, 0.02), mat(0x6f7a84), 0.62, 0.42, -0.16));
      g.add(mesh(rb(0.36, 0.26, 0.02, 0.005), mat(0x8f949b), 0.62, 0.15, 0.15, false));
    } else if (type === 'okul') {
      const b = M.block(1.55, 0.72, 0.9, 0xf2d49b, rnd); b.position.set(-0.12, 0, -0.08); g.add(b);
      g.add(mesh(rb(1.6, 0.08, 0.76, 0.02), mat(0xc0573c), -0.12, 0.92, -0.08));
      g.add(mesh(RA.geo('flagpole', () => new T.CylinderGeometry(0.018, 0.018, 1.25, 6)), mat(0xd0d4d8), 0.82, 0.62, 0.28));
      const fl = mesh(RA.geo('flag', () => new T.BoxGeometry(0.3, 0.19, 0.01)), mat(0xe30a17), 0.97, 1.13, 0.28, false); g.add(fl);
    } else if (type === 'avm') {
      g.add(mesh(rb(1.5, 0.62, 0.7, 0.04), mat(0xf1f3f5), -0.18, 0.31, -0.14));
      g.add(mesh(rb(1.56, 0.12, 0.76, 0.02), mat(0x7a4fc2), -0.18, 0.66, -0.14));
      g.add(mesh(rb(1.3, 0.36, 0.02, 0.005), RA.glow(0x8fd3ff, 0.55), -0.18, 0.24, 0.22, false));
      g.add(mesh(rb(0.7, 0.05, 0.3, 0.01), mat(0xd8432f), -0.18, 0.47, 0.34));
      // tabela direği: uzaktan görünen renkli kule
      g.add(mesh(rb(0.1, 1.5, 0.1, 0.02), mat(0xd0d4d8), 0.78, 0.75, 0.2));
      g.add(mesh(rb(0.42, 0.34, 0.14, 0.03), mat(0x7a4fc2), 0.78, 1.45, 0.2));
      g.add(mesh(rb(0.34, 0.1, 0.16, 0.02), mat(0xf2c230), 0.78, 1.45, 0.2));
    } else if (type === 'ofis') {
      const b = M.block(0.9, 0.72, 2.1, 0x8fb3c9, rnd); b.position.set(-0.4, 0, -0.1); g.add(b);
      const a = M.block(0.8, 0.6, 0.62, 0xd5dde3, rnd); a.position.set(0.5, 0, -0.05); g.add(a);
    } else if (type === 'hastane') {
      const b = M.block(1.5, 0.74, 1.15, 0xf6f7f8, rnd); b.position.set(-0.15, 0, -0.1); g.add(b);
      const red = mat(0xe02b23);
      g.add(mesh(rb(0.34, 0.1, 0.03, 0.01), red, -0.15, 0.95, 0.29, false)); g.add(mesh(rb(0.1, 0.34, 0.03, 0.01), red, -0.15, 0.95, 0.29, false));
      g.add(mesh(rb(0.36, 0.03, 0.1, 0.01), red, -0.15, 1.2, -0.1, false)); g.add(mesh(rb(0.1, 0.03, 0.36, 0.01), red, -0.15, 1.2, -0.1, false));
    } else if (type === 'fabrika') {
      g.add(mesh(rb(1.6, 0.5, 0.82, 0.03), mat(0xb7a58c), -0.1, 0.25, -0.12));
      const saw = RA.geo('saw', () => { const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(0.52, 0); sh.lineTo(0, 0.26); sh.lineTo(0, 0); const e = new T.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false }); e.translate(0, 0, -0.4); return e; });
      for (let a = 0; a < 3; a++) g.add(mesh(saw, mat(0x8a96a3), -0.86 + a * 0.52, 0.5, -0.12));
      g.add(mesh(RA.geo('chim', () => new T.CylinderGeometry(0.08, 0.1, 1.5, 10)), mat(0xe9e3d3), 0.78, 0.75, -0.3));
      for (const y of [1.15, 1.4]) g.add(mesh(RA.geo('chimb', () => new T.CylinderGeometry(0.087, 0.087, 0.1, 10)), mat(0xd8432f), 0.78, y, -0.3, false));
    } else if (type === 'stadyum') {
      const bowl = mesh(RA.geo('bowl', () => new T.CylinderGeometry(1, 0.82, 0.42, 28, 1, true)), mat(0xdfe3e6, { side: T.DoubleSide }), 0, 0.21, -0.12);
      bowl.scale.set(0.95, 1, 0.5); g.add(bowl);
      const pitch = mesh(RA.geo('pitch', () => new T.CircleGeometry(0.82, 28)), mat(0x3fae4f), 0, 0.03, -0.12, false); pitch.rotation.x = -Math.PI / 2; pitch.scale.set(0.95, 0.5, 1); g.add(pitch);
      g.add(mesh(rb(0.02, 0.01, 0.6, 0.004), mat(0xffffff), 0, 0.045, -0.12, false));
      for (const x of [-0.78, 0.78]) g.add(mesh(RA.geo('mast', () => new T.CylinderGeometry(0.02, 0.02, 0.9, 6)), mat(0x9aa1aa), x, 0.45, -0.12));
    } else if (type === 'istasyon') {
      const h = M.house(1.0, 0.42, 0.4, 0xf1dfc0, 0xb5482f, rnd); g.add(h);
    } else if (type === 'liman') {
      g.add(mesh(rb(1.0, 0.55, 0.7, 0.03), mat(0x8fa3b3), -0.45, 0.28, -0.12));
      g.add(mesh(rb(1.02, 0.06, 0.72, 0.02), mat(0x5c6f7d), -0.45, 0.58, -0.12));
      const cc = [0xd8432f, 0x2f6fd6, 0xf2c230, 0x1f9d61];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) g.add(mesh(rb(0.36, 0.2, 0.22, 0.01), mat(RA.pick(cc, rnd)), 0.42 + (b ? 0.0 : 0.0), 0.1 + b * 0.21, -0.38 + a * 0.26));
      // vinç
      g.add(mesh(rb(0.08, 1.2, 0.08, 0.01), mat(0xf2a516), 0.78, 0.6, 0.18));
      g.add(mesh(rb(0.9, 0.07, 0.07, 0.01), mat(0xf2a516), 0.5, 1.2, 0.18));
      g.add(mesh(rb(0.02, 0.4, 0.02, 0.005), mat(0x333333), 0.15, 1.0, 0.18));
    } else if (type === 'plaj') {
      g.add(mesh(rb(0.55, 0.42, 0.45, 0.03), mat(0xf6f1e6), -0.55, 0.21, -0.15));
      g.add(mesh(rb(0.66, 0.06, 0.56, 0.02), mat(0xe5372d), -0.55, 0.45, -0.15));
      for (const [x, z, c] of [[0.1, -0.2, 0xe5372d], [0.5, 0.05, 0x2f6fd6], [0.75, -0.3, 0xf2c230]]) {
        g.add(mesh(RA.geo('pjpole', () => new T.CylinderGeometry(0.015, 0.015, 0.5, 5)), mat(0xf2f2ec), x, 0.25, z));
        g.add(mesh(RA.geo('pjtop', () => new T.ConeGeometry(0.28, 0.12, 8)), mat(c), x, 0.52, z));
      }
    } else if (type === 'terminal') {
      g.add(mesh(rb(1.9, 0.5, 0.8, 0.04), mat(0xe9edf0), 0, 0.25, -0.12));
      g.add(mesh(rb(1.82, 0.22, 0.02, 0.005), RA.glow(0x8fd3ff, 0.55), 0, 0.3, 0.29, false));
      g.add(mesh(rb(2.0, 0.06, 0.9, 0.02), mat(0x3f6fe0), 0, 0.53, -0.12));
      g.add(mesh(RA.geo('ttow', () => new T.CylinderGeometry(0.08, 0.1, 1.3, 8)), mat(0xdfe5ea), 0.82, 0.65, -0.4));
      g.add(mesh(RA.geo('ttop', () => new T.CylinderGeometry(0.2, 0.16, 0.2, 8)), RA.glow(0x8fd3ff, 0.4), 0.82, 1.38, -0.4));
    } else if (type === 'otel') {
      const b = M.house(1.3, 0.8, 0.62, 0xe8d8bc, 0x7b5a3c, rnd); b.position.set(-0.15, 0, -0.1); g.add(b);
      g.add(mesh(rb(1.36, 0.08, 0.1, 0.02), mat(0x6a4a34), -0.15, 0.5, 0.33));
      g.add(mesh(RA.geo('chim', () => new T.CylinderGeometry(0.08, 0.1, 1.5, 10)), mat(0x9a8f84), 0.35, 0.75, -0.3));
    } else if (type === 'itfaiye') {
      const b = M.block(1.5, 0.75, 0.7, 0xe9e3d3, rnd); b.position.set(-0.15, 0, -0.12); g.add(b);
      for (const x of [-0.55, -0.15, 0.25]) g.add(mesh(rb(0.32, 0.42, 0.02, 0.01), mat(0xd8262c), x, 0.21, 0.27, false));
      g.add(mesh(rb(0.3, 1.25, 0.3, 0.02), mat(0xd8262c), 0.78, 0.62, -0.3));
      g.add(mesh(rb(0.34, 0.06, 0.34, 0.02), mat(0x6a4a34), 0.78, 1.27, -0.3));
    } else if (type === 'kapi') {
      g.add(mesh(rb(1.5, 0.42, 0.3, 0.03), mat(0xdfe5ea), 0, 0.21, 0));
      g.add(mesh(rb(1.4, 0.16, 0.02, 0.005), RA.glow(0x8fd3ff, 0.5), 0, 0.27, 0.16, false));
    }
    return g;
  }
  WS.placeModel = placeModel;

  // Ad levhası dokusu (bina tabelası)
  const texCache = {};
  function signTex(type) {
    const key = type + '|' + RA.dil;
    if (texCache[key]) return texCache[key];
    const t = TYPES[type];
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; roundRect(g, 0, 0, 256, 96, 18); g.fill();
    g.fillStyle = t.col; roundRect(g, 7, 7, 242, 82, 13); g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const txt = upName(t.name); let fs = 50; g.font = '900 ' + fs + 'px Overpass, Arial, sans-serif';
    while (g.measureText(txt).width > 220 && fs > 24) { fs -= 2; g.font = '900 ' + fs + 'px Overpass, Arial, sans-serif'; }
    g.fillText(txt, 128, 54);
    const tx = new T.CanvasTexture(c); tx.encoding = T.sRGBEncoding; texCache[key] = tx; return tx;
  }
  WS.placeSignTex = signTex;
  // Otobüs durağı levhası: hat renginde kare, beyaz otobüs
  function durakTex(renk) {
    const key = 'durak' + renk;
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; roundRect(g, 4, 4, 88, 88, 18); g.fill();
    g.fillStyle = '#' + (renk || 0x2f6fd6).toString(16).padStart(6, '0'); roundRect(g, 10, 10, 76, 76, 14); g.fill();
    g.fillStyle = '#ffffff'; roundRect(g, 26, 22, 44, 46, 8); g.fill();
    g.fillStyle = '#' + (renk || 0x2f6fd6).toString(16).padStart(6, '0'); g.fillRect(31, 28, 34, 16);
    g.fillStyle = '#ffffff'; g.fillRect(30, 66, 8, 10); g.fillRect(58, 66, 8, 10);
    const tx = new T.CanvasTexture(c); tx.encoding = T.sRGBEncoding; texCache[key] = tx; return tx;
  }
  // Metro istasyonu levhası: hat renginde kare, beyaz M
  function metroTex(renk) {
    const key = 'metro' + renk;
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; roundRect(g, 4, 4, 88, 88, 18); g.fill();
    g.fillStyle = '#' + (renk || 0xd8432f).toString(16).padStart(6, '0'); roundRect(g, 10, 10, 76, 76, 14); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(27, 70); g.lineTo(27, 28); g.lineTo(48, 54); g.lineTo(69, 28); g.lineTo(69, 70); g.stroke();
    const tx = new T.CanvasTexture(c); tx.encoding = T.sRGBEncoding; texCache[key] = tx; return tx;
  }
  // Bekleyen talep işareti: ünlemli ad levhası ve aşağı bakan uç
  function pinTex(type, urgent) {
    const key = 'pin' + type + (urgent ? 1 : 0) + '|' + RA.dil;
    if (texCache[key]) return texCache[key];
    const t = TYPES[type];
    const c = document.createElement('canvas'); c.width = 320; c.height = 150; const g = c.getContext('2d');
    const col = urgent ? '#e5372d' : '#ff8a1f';
    g.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(g, 6, 10, 308, 96, 26); g.fill();
    g.fillStyle = '#ffffff'; roundRect(g, 2, 2, 308, 96, 26); g.fill();
    g.fillStyle = col; roundRect(g, 9, 9, 294, 82, 20); g.fill();
    g.beginPath(); g.moveTo(132, 96); g.lineTo(156, 140); g.lineTo(180, 96); g.closePath(); g.fillStyle = '#ffffff'; g.fill();
    g.beginPath(); g.moveTo(140, 90); g.lineTo(156, 122); g.lineTo(172, 90); g.closePath(); g.fillStyle = col; g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(54, 50, 28, 0, Math.PI * 2); g.fill();
    g.fillStyle = col; g.font = '900 44px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 54, 54);
    g.fillStyle = '#ffffff'; g.textAlign = 'left';
    const txt = upName(t.name); let fs = 46; g.font = '900 ' + fs + 'px Overpass, Arial, sans-serif';
    while (g.measureText(txt).width > 205 && fs > 22) { fs -= 2; g.font = '900 ' + fs + 'px Overpass, Arial, sans-serif'; }
    g.fillText(txt, 94, 56);
    const tx = new T.CanvasTexture(c); tx.encoding = T.sRGBEncoding; texCache[key] = tx; return tx;
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // Bölgeler (oyuncu boyar): k konut, i iş, t ticaret. Talepler kendi bölgesine gelir, başka bölgeye konmaz;
  // binalar bölgelerinin içinde büyür. Bölgesi olmayan türler (liman, gar, havalimanı…) bölgeli karelere konmaz.
  const BOLGE_TUR = { mahalle: 'k', okul: 'k', hastane: 'k', itfaiye: 'k', fabrika: 'i', ofis: 'i', avm: 't', stadyum: 't' };
  const BOLGE_RENK = { k: 0x3fbf5a, i: 0xf2a52f, t: 0x3a86e8 };
  /* ================= Şehir ================= */
  class City {
    constructor(ws) {
      this.ws = ws;
      this.g = new T.Group(); ws.scene.add(this.g);
      this.ekG = new T.Group(); ws.scene.add(this.ekG); this.ekVar = new Map(); this.ekImza = null;
      this.ghostMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false });
      this.ringMat = new T.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.9, depthWrite: false });
      this.jamMat = new T.MeshBasicMaterial({ color: 0xff2a1f, transparent: true, opacity: 0.6, depthWrite: false });
      this.jamRings = [];
      this.reset();
    }
    reset() {
      this.places = []; this.t = 0; this.nextT = 5; this.mood = 85; this.ema = 0; this.uid = 1; this.lvl = 0; this.genis = 0; this.dilimSon = null;
      this.gorev = { tamam: [], ozel: {}, ucak: 0, mem: 0 }; this.gorevT = 0; this.sonInis = null;
      this.havaSon = null; this.havaZorla = null; this.mevsimSon = null; this.mevsimZorla = null;
      if (this.ekVar) { this.ekVar = new Map(); this.ekImza = null; this.ekIlk = false; if (this.ekIm) for (const k in this.ekIm) this.ekIm[k].count = 0; }
      this.bolge = new Map();
      this.yanginT = 240; this.yanginSay = 0; this.hatlar = []; this.metrolar = []; this.metroYolcu = 0; this.trenler = [];
      if (this.ws.world) this.ws.world.reset();
      this.jams = []; this.jt = 0; this.saveT = 0; this.jamHintT = 0; this.gateHintT = 0; this.focusN = 0;
      this.rnd = RA.rng(City.seed != null ? City.seed : (Date.now() % 100000) + 17); // testler sabit tohum verebilir
      this.havaTohum = Math.floor(RA.rng((City.seed != null ? City.seed : Date.now() % 100000) + 991)() * 1e6); // ayrı tohum: talep sırası değişmesin
      this.clearVisuals();
    }
    load(data) {
      this.reset();
      if (!data || !data.places || !data.v || data.v < 3) return; // önceki sürümün (dikdörtgen tahta) şehri yeni dünyaya taşınmaz
      if (this.ws.world) this.ws.world.load(data.acik);
      this.genis = data.genis || 0;
      if (data.havaTohum != null) this.havaTohum = data.havaTohum;
      this.yanginSay = data.yanginSay || 0;
      if (Array.isArray(data.bolge)) for (const [i, j, z] of data.bolge) if (z === 'k' || z === 'i' || z === 't') this.bolge.set(i + ',' + j, z);
      this.hatlar = Array.isArray(data.hatlar) ? data.hatlar.filter((h) => h && Array.isArray(h.duraklar)) : [];
      this.metrolar = Array.isArray(data.metrolar) ? data.metrolar.filter((h) => h && Array.isArray(h.duraklar)) : [];
      this.metroYolcu = data.metroYolcu || 0;
      if (data.gorev) this.gorev = { tamam: data.gorev.tamam || [], ozel: data.gorev.ozel || {}, ucak: data.gorev.ucak || 0, mem: data.gorev.mem || 0 };
      this.t = data.t || 0; this.nextT = data.nextT != null ? data.nextT : 5;
      this.mood = data.mood != null ? data.mood : 85; this.ema = data.ema || 0;
      this.places = data.places.filter((p) => TYPES[p.type]).map((p) => ({ id: this.uid++, i: p.i, j: p.j, type: p.type, age: p.age || 0, cAge: p.cAge || 0, conn: !!p.conn, face: p.face || 'S', grow: p.grow != null ? p.grow : p.conn ? Math.min(1, (p.cAge || 0) / 90) : 0 }));
      this.lvl = this.levelOf(this.residents());
    }
    serialize() {
      return { v: 3, bolge: [...this.bolge].map(([k, z]) => k.split(',').map(Number).concat(z)), harita: WS.haritaNo, havaTohum: this.havaTohum, yanginSay: this.yanginSay, hatlar: this.hatlar, metrolar: this.metrolar, metroYolcu: this.metroYolcu, ozet: { lvl: this.lvl, nufus: this.population(), gorev: this.gorev.tamam.length, harita: WS.haritaNo }, acik: this.ws.world ? this.ws.world.serialize() : [], genis: this.genis, gorev: { tamam: this.gorev.tamam, ozel: this.gorev.ozel, ucak: this.gorev.ucak, mem: Math.round(this.gorev.mem) }, t: Math.round(this.t), nextT: Math.round(this.nextT * 10) / 10, mood: Math.round(this.mood), ema: Math.round(this.ema * 100) / 100, places: this.places.map((p) => ({ i: p.i, j: p.j, type: p.type, age: Math.round(p.age), cAge: Math.round(p.cAge), conn: p.conn, face: p.face, grow: Math.round(p.grow * 1000) / 1000 })) };
    }
    type(p) { return TYPES[p.type]; }
    // bir yer bu kareye konabilir mi? (taşıma): boş, açık, türüne uygun arazi
    yerUygun(p, i, j) {
      const g = this.ws.grid, W = this.ws.world, A = WS.A, t = TYPES[p.type];
      const c = g.cell(i, j);
      if (!c) return { ok: false, neden: 'Haritanın dışı.' };
      if (W && !W.acikMi(i, j)) return { ok: false, neden: 'Burası henüz bulutların altında. Şehir büyüyünce açılır.' };
      if (c.pieces.length) return { ok: false, neden: 'Bu karede yol ya da ray var. Boş bir kare seç.' };
      if (this.placeAt(i, j)) return { ok: false, neden: 'Bu karede başka bir yer var. Boş bir kare seç.' };
      if (g.halkaIc(i, j)) return { ok: false, neden: 'Bu kare döner kavşağın adası. Boş bir kare seç.' };
      const a = W ? W.tur(i, j) : 0;
      if (a === A.DENIZ || a === A.NEHIR || a === A.DAG) return { ok: false, neden: 'Buraya bina kurulmaz: su ya da dağ.' };
      const komsu = (tur, r) => { for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) if ((x || y) && (!x || !y) && W && W.tur(i + x, j + y) === tur) return true; return false; };
      if (t.zone === 'kiyi' && !komsu(A.DENIZ, 1)) return { ok: false, neden: 'Liman deniz kıyısında olmalı.' };
      if (t.zone === 'kum' && a !== A.KUM) return { ok: false, neden: 'Plaj kumsalda olmalı.' };
      if (t.zone === 'ova' && a !== A.OVA) return { ok: false, neden: 'Havalimanı yapıları ovada olmalı.' };
      if (t.zone === 'dag' && !komsu(A.DAG, 1)) return { ok: false, neden: 'Dağ oteli dağın eteğinde olmalı.' };
      return { ok: true };
    }
    // yeri taşı: eski karesindeki giriş ucu kalkar, yeni yerinde yeniden bağlanmayı bekler (büyümesi korunur)
    tasi(p, i, j) {
      const g = this.ws.grid, eski = p.i + ',' + p.j, yeni = i + ',' + j;
      const cl = g.cell(p.i, p.j);
      if (p.conn && cl) { cl.pieces = cl.pieces.filter((q) => !(q.lv === 0 && WS.portCount(q.m) === 1)); WS.normalize(g); }
      for (const h of (this.hatlar || []).concat(this.metrolar || [])) h.duraklar = h.duraklar.map((k) => (k === eski ? yeni : k));
      p.i = i; p.j = j; p.conn = false; p.age = 0; p.cAge = 0; p.yangin = 0;
    }
    placeAt(i, j) { return this.places.find((p) => p.i === i && p.j === j) || null; }
    map() { const m = new Map(); for (const p of this.places) m.set(p.i + ',' + p.j, p); return m; }
    waiting() { return this.places.filter((p) => !p.conn); }
    connected(kind) { return this.places.filter((p) => p.conn && (!kind || TYPES[p.type].need === kind)).length; }
    counts() { const n = {}; for (const k in TYPES) n[k] = 0; for (const p of this.places) n[p.type]++; return n; }
    // sakinler ve iş/hizmet yerleri: bağlanan yer büyüdükçe dolar
    residents() { let n = BASE_RES; for (const p of this.places) if (p.conn) n += (TYPES[p.type].res || 0) * p.grow; return n; }
    jobs() { let n = BASE_JOBS; for (const p of this.places) if (p.conn) n += (TYPES[p.type].jobs || 0) * p.grow; return n; }
    population() { return Math.round(this.residents() / 10) * 10; }
    levelOf(n) { let l = 0; LEVELS.forEach((L, k) => { if (n >= L.min) l = k; }); return l; }
    level() { return this.lvl; }
    levelInfo() { return { cur: LEVELS[this.lvl], next: LEVELS[this.lvl + 1] || null, idx: this.lvl }; }
    // saat (0–24) ve günün dilimi: sabah ve akşam trafiği yoğun, gece sakin
    saat() { return (SAAT0 + (this.t / GUN) * 24) % 24; }
    dilim() { const h = this.saat(); return h >= 6.5 && h < 9.5 ? 'sabah' : h >= 16.5 && h < 20 ? 'aksam' : h >= 20 || h < 6.5 ? 'gece' : 'gunduz'; }
    saatYazi() { const h = this.saat(), sa = Math.floor(h), dk = Math.floor((h - sa) * 4) * 15; return (sa < 10 ? '0' : '') + sa + ':' + (dk < 10 ? '0' : '') + dk; }
    saatText() { return RA.t('{m}, {g}. gün', { m: RA.t(this.mevsim().ad), g: Math.max(1, this.gunNo() + 1) }) + ' · ' + RA.t('Saat {s}', { s: this.saatYazi() }) + ' · ' + this.dilimYazi(this.dilim()) + ' ' + RA.t(HAVA[this.hava()].yazi); }
    // günün dilimi yazısı: yazın okullar tatil olduğu için sabah trafiğinde okul yok
    dilimYazi(dl) { return dl === 'sabah' && this.mevsim().id === 'yaz' ? RA.t('Sabah trafiği: herkes evden işe gidiyor; okullar tatilde.') : RA.t(DILIM[dl]); }
    mevsim() { if (this.mevsimZorla) return MEVSIM.find((m) => m.id === this.mevsimZorla) || MEVSIM[0]; return MEVSIM[Math.floor(Math.max(0, this.gunNo()) / MEVSIM_GUN) % 4]; }
    // yer türünün mevsimdeki trafik çarpanı (yazın okul tatil, plaj dolu; kışın plaj boş, kayak oteli dolu)
    mevsimK(type) { const k = this.mevsim().k[type]; return k == null ? 1 : k; }
    // gün numarası 06.00'da artar; havası tohumla belirlenir (ilk gün açık)
    gunNo() { return Math.floor(this.t / GUN + (SAAT0 - 6) / 24); }
    // hava olayları (yağmur, sis, kar) atölyede kapalı: hava hep açık (testler havaZorla ile deneyebilir)
    hava() {
      if (this.havaZorla) return this.havaZorla;
      if (!City.havaOlaylari) return 'acik';
      const d = this.gunNo(); if (d <= 0) return 'acik';
      let r = RA.rng(this.havaTohum * 31 + d * 7919)(); r = RA.rng(Math.floor(r * 1e9) + d)();
      const P = (this.mevsimZorla ? this.mevsim() : MEVSIM[Math.floor(d / MEVSIM_GUN) % 4]).p;
      for (const k in HAVA) { r -= P[k]; if (r <= 0) return k; }
      return 'acik';
    }
    havaK() { return HAVA[this.hava()].k; }
    maxPlaces() { return 12 + 3 * (this.ws.world ? this.ws.world.acikSayi() : 4); }
    // trafiğe katkı (yer büyüdükçe artar)
    // bağlı bir gara yürüme uzaklığında mı (6 kare)? Yakındaki mahallenin sakinlerinin bir kısmı trenle gider.
    garYakin(p) { return this.places.some((q) => q.type === 'istasyon' && q.conn && Math.abs(q.i - p.i) + Math.abs(q.j - p.j) <= 6); }
    weight(p) { return (TYPES[p.type].w || 0) * (0.3 + 0.7 * p.grow) * this.mevsimK(p.type); }

    /* ---------- ızgara ile eşitleme: bağlandı mı? ---------- */
    sync(grid) {
      const events = [];
      this.places = this.places.filter((p) => {
        const c = grid.cell(p.i, p.j); if (!c) return false;
        const need = TYPES[p.type].need;
        const q = c.pieces[0];
        const dead = c.pieces.length === 1 && q.type === need && WS.portCount(q.m) === 1 && q.lv === 0;
        if (dead) { if (!p.conn) { p.conn = true; p.cAge = 0; p.grow = Math.max(p.grow, 0.15); events.push(p); } p.face = WS.ports(q.m)[0]; return true; }
        if (c.pieces.length) return false; // kareye başka bir şey yapıldı: talep kalkar
        p.conn = false;
        return true;
      });
      return events;
    }

    /* ---------- yeni talep: şehrin ihtiyacından doğar ---------- */
    hasFamily(fam) { let n = 0; this.ws.grid.each((c) => { if (c.pieces.some((q) => q.type === fam)) n++; }); return n > 0; }
    needs() {
      const R = this.residents(), J = this.jobs(), n = this.counts(), lvl = this.lvl;
      const ok = (t) => TYPES[t].unlock <= lvl && (TYPES[t].need === 'road' || this.hasFamily(TYPES[t].need));
      const out = [];
      const add = (t, s, why) => { if (ok(t) && s > 0) out.push({ type: t, s: s * (0.85 + this.rnd() * 0.3), why: why || TYPES[t].why }); };
      // konut: hiç yoksa, iş yerleri boş kalıyorsa ya da şehir büyüyorsa
      add('mahalle', n.mahalle === 0 ? 10 : 0.8 + Math.max(0, (J - R * 0.75) / 300), n.mahalle === 0 ? 'İlk sakinler geliyor' : J > R * 0.75 ? 'İş var ama çalışacak kimse yok' : 'Yeni aileler geliyor');
      // iş: işsizler çoğaldıysa
      const jobless = Math.max(0, R * 0.75 - J) / 300;
      add('fabrika', jobless / (1 + n.fabrika * 0.6));
      add('avm', jobless * 0.9 / (1 + n.avm * 0.8) + (n.avm === 0 ? 1 : 0));
      add('ofis', jobless / (1 + n.ofis * 0.6));
      // hizmetler: nüfus eşiklerinde
      add('okul', R > 900 + n.okul * 2400 ? 3 : 0);
      add('hastane', R > 3500 + n.hastane * 5500 ? 3 : 0);
      add('stadyum', n.stadyum === 0 ? 2.5 : 0);
      // gerçek şehir: kıyıya liman ve plaj, raya istasyon, ovaya havalimanı (sonra kapıları), dağa otel
      add('liman', n.liman === 0 ? 4 : R > 7000 + n.liman * 7000 ? 2 : 0);
      add('plaj', n.plaj === 0 ? 2.2 : 0);
      // tren ve uçak talebi mahallelerden gelir, makul oranda: ilk gar 2 mahallede, sonra her 4 mahallede bir;
      // havalimanı 5 mahallede, sonra her 4 mahallede bir kapı
      const mah = this.places.filter((p) => p.type === 'mahalle' && p.conn).length;
      add('istasyon', mah >= 2 + n.istasyon * 4 ? 3.5 : 0, n.istasyon === 0 ? 'Mahalleler tren istiyor' : 'Yeni mahalleler de tren istiyor');
      add('terminal', n.terminal === 0 && mah >= 5 ? 4 : 0, 'Mahalleler uçak seferi istiyor');
      add('kapi', n.terminal > 0 && this.places.some((p) => p.type === 'terminal' && p.conn) ? (n.kapi === 0 ? 4 : mah >= 5 + n.kapi * 4 ? 2.5 : 0) : 0, n.kapi === 0 ? 'Uçaklar için yolcu kapısı gerekiyor' : 'Uçuşlar doldu: mahalleler yeni kapı istiyor');
      add('otel', n.otel === 0 ? 2.6 : 0);
      add('itfaiye', n.itfaiye === 0 && (this.yanginSay > 0 || R > 2500) ? (this.yanginSay > 0 ? 6 : 3) : 0);
      return out.sort((a, b) => b.s - a.s);
    }
    // Yer seçimi. Açık bölgede: yol kenarında (en çok bir kare içeride), türüne uygun arazide.
    // genis=true (şehir büyüyor) ya da açık bölgede uygun yer yoksa: bulutlu bir sınır bölgesinde, ağa yakın bir kare
    // seçilir ve o bölge açılır (oyuncu oraya yol götürür: nehri köprüyle, dağı tünelle geçer).
    pickCell(type, genis) {
      const t = TYPES[type], need = t.need, role = t.role;
      const g = this.ws.grid, W = g.cols, H = g.rows, wd = this.ws.world, A = WS.A;
      const cell = (i, j) => g.cell(i, j);
      const tur = (i, j) => (wd ? wd.tur(i, j) : 0);
      const isRamp = (i, j) => ['N', 'E', 'S', 'W'].some((d) => { const c = cell(i + DV[d].x, j + DV[d].z); return c && c.pieces.some((q) => q.lv !== 0); });
      // kol eklenebilecek parça: o aileden, zemin seviyesinde, 2-3 kollu (4 kollu kavşak ve çıkmaz uç olmaz), rampa değil, köprü/tünel değil
      const src = (i, j) => { const c = cell(i, j); if (!c || c.pieces.length !== 1) return false; const q = c.pieces[0]; const n = WS.portCount(q.m); const a = tur(i, j); return q.type === need && q.lv === 0 && n >= 2 && n <= 3 && !isRamp(i, j) && a !== A.NEHIR && a !== A.DAG; };
      const dist = new Int16Array(W * H).fill(-1), face = new Array(W * H).fill(null);
      const q = [];
      const lvl = this.lvl;
      const acabilir = !wd || wd.acabilir(lvl);
      // ray/taksi yolu talebi: hat bulutlu bir sınır bölgesinden geçiyorsa oradaki hat da kaynak olur (istasyon o bölgeyi açar)
      const sinirKare = (i, j) => { if (!wd || !acabilir) return false; const ch = wd.chunk(i, j); return wd.sinirMi(ch.cx, ch.cz); };
      g.each((c, i, j) => { if (src(i, j) && (!wd || wd.acikMi(i, j) || (need !== 'road' && sinirKare(i, j)))) { dist[j * W + i] = 0; q.push([i, j]); } });
      const taken = this.map();
      // ağa uzaklık (sınır bölgeleri için): denizden geçmeden, dört komşulukla
      const uzak = new Int16Array(W * H).fill(-1), q2 = [];
      for (const [i, j] of q) { uzak[j * W + i] = 0; q2.push([i, j]); }
      for (let h = 0; h < q2.length; h++) {
        const [i, j] = q2[h], d0 = uzak[j * W + i]; if (d0 >= 14) continue;
        for (const d of ['N', 'E', 'S', 'W']) { const ni = i + DV[d].x, nj = j + DV[d].z; if (!g.inside(ni, nj) || uzak[nj * W + ni] >= 0 || tur(ni, nj) === A.DENIZ) continue; uzak[nj * W + ni] = d0 + 1; q2.push([ni, nj]); }
      }
      while (q.length) {
        const [i, j] = q.shift(); const d0 = dist[j * W + i];
        if (d0 >= 2) continue;
        for (const d of ['N', 'E', 'S', 'W']) {
          const ni = i + DV[d].x, nj = j + DV[d].z;
          if (!g.inside(ni, nj) || dist[nj * W + ni] >= 0) continue;
          const c = cell(ni, nj); if (c.pieces.length || taken.has(ni + ',' + nj)) continue;
          dist[nj * W + ni] = d0 + 1; face[nj * W + ni] = WS.OPP[d]; q.push([ni, nj]);
        }
      }
      const around = (i, j, r, fn) => { let n = 0; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const c = cell(i + a, j + b); if (c && fn(c, i + a, j + b)) n++; } return n; };
      const near = (i, j, r, types) => this.places.filter((p) => Math.abs(p.i - i) <= r && Math.abs(p.j - j) <= r && (!types || types.includes(p.type))).length;
      const komsu = (i, j, a, r) => { for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) if ((x || y) && (r > 1 || !x || !y) && tur(i + x, j + y) === a) return true; return false; };
      // araziye uygunluk
      const arazi = (i, j) => {
        const a = tur(i, j);
        if (a === A.DENIZ || a === A.NEHIR || a === A.DAG) return false;
        if (t.zone === 'kiyi') return komsu(i, j, A.DENIZ, 1);
        if (t.zone === 'kum') return a === A.KUM;
        if (t.zone === 'ova') return a === A.OVA;
        if (t.zone === 'dag') return komsu(i, j, A.DAG, 1) && a !== A.KUM;
        return a !== A.OVA && a !== A.KUM; // ova havalimanına, kumsal plaja kalsın
      };
      const cand = [];
      g.each((c, i, j) => {
        if (c.pieces.length || taken.has(i + ',' + j) || g.halkaIc(i, j)) return;
        if (i < 1 || j < 1 || i > W - 2 || j > H - 2) return; // dünyanın kenarına bina konmaz
        if (!arazi(i, j)) return;
        const bz = this.bolge.get(i + ',' + j); if (bz && bz !== BOLGE_TUR[type]) return; // başka bölgeye ayrılmış kare
        if (near(i, j, 1)) return; // başka bir yerin dibine konmaz
        let sinir = false, ch = null;
        if (wd && !wd.acikMi(i, j)) {
          ch = wd.chunk(i, j);
          if (!acabilir || !wd.sinirMi(ch.cx, ch.cz)) return;
          sinir = true;
        }
        const d = dist[j * W + i];
        if ((!sinir || need !== 'road') && d < 1) return;
        if (sinir && need === 'road') { const u = uzak[j * W + i]; if (u < 1 || u > 12) return; }
        // konut ve iş yerleri rayın, pistin, taksi yolunun dibine kurulmaz
        if (need === 'road' && around(i, j, 1, (cc) => cc.pieces.some((x) => x.type === 'rail' || x.type === 'runway' || x.type === 'taxi'))) return;
        const Mh = near(i, j, 3, ['mahalle']), F = near(i, j, 3, ['fabrika']), Wk = near(i, j, 3, ['ofis', 'avm', 'fabrika']);
        const Jn = around(i, j, 2, (cc) => cc.pieces.some((x) => x.type === 'road' && WS.portCount(x.m) >= 3));
        const edge = Math.min(i, j, W - 1 - i, H - 1 - j);
        let zone = 1;
        if (type === 'mahalle') zone = 1 + 0.4 * Mh - 0.8 * F + (Jn === 0 ? 0.4 : 0);
        else if (type === 'fabrika') zone = 1 + (edge <= 1 ? 0.9 : 0) - 0.6 * Mh;
        else if (role === 'service') zone = 1 + 0.5 * Mh;
        else if (role === 'shop' || role === 'work') zone = 1 + 0.35 * Jn + 0.2 * Wk;
        else if (role === 'event') zone = 1 + (edge <= 2 ? 0.6 : 0);
        else zone = 1 + 0.3 * Mh + (type === 'istasyon' ? 0.5 * near(i, j, 5, ['mahalle']) : 0); // gar, mahallelerin yakınına
        const s = sinir && need === 'road' ? (1 / (1 + 0.3 * uzak[j * W + i])) : (d === 1 ? 2.5 : 1);
        if (bz) zone *= 5; // kendi bölgesindeki kare çok daha çekici
        cand.push({ i, j, d, sinir, ch, face: face[j * W + i] || this.yuzOf(i, j, uzak, W), s: s * Math.max(0.1, zone) * (0.6 + this.rnd() * 0.8) });
      });
      if (!cand.length) return null;
      const acik = cand.filter((c) => !c.sinir), sin = cand.filter((c) => c.sinir);
      // özel yerler (liman, plaj, havalimanı, otel) açık bölgede yer yoksa sınırda; sıradan talepler şehir büyürken sınırda
      let pool = acik;
      if (sin.length && (genis || acik.length < 3 || (t.zone && !acik.length))) pool = genis || !acik.length ? sin : acik.concat(sin);
      if (!pool.length) return null;
      pool.sort((a, b) => b.s - a.s);
      return pool[0];
    }
    // sınırdaki yeni yerin yüzü: ağa doğru
    yuzOf(i, j, uzak, W) {
      let best = 'S', bv = 1e9;
      for (const d of ['N', 'E', 'S', 'W']) { const ni = i + DV[d].x, nj = j + DV[d].z; const v = uzak[nj * W + ni]; if (v >= 0 && v < bv) { bv = v; best = d; } }
      return best;
    }
    trySpawn() {
      const wd = this.ws.world;
      // her üç talepten biri (açılabilecek bölge varsa) şehri bulutların altındaki yeni bir bölgeye taşır
      const genis = !!wd && this.genis >= 2 && wd.acabilir(this.lvl) && wd.sinirlar().length > 0;
      for (const nd of this.needs()) {
        const c = this.pickCell(nd.type, genis);
        if (!c) continue;
        const p = { id: this.uid++, i: c.i, j: c.j, type: nd.type, age: 0, cAge: 0, conn: false, face: c.face || 'S', grow: 0 };
        this.places.push(p);
        let yeni = null;
        if (c.sinir) { yeni = wd.ac(c.ch.cx, c.ch.cz); this.genis = 0; } else this.genis++;
        this.ws.rebuild(); this.ws.save();
        if (yeni) this.ws.onOpen(yeni, p, nd.why);
        else this.ws.onDemand(p, nd.why);
        return true;
      }
      return false;
    }

    /* ---------- adım ---------- */
    update(dt) {
      this.t += dt;
      this.metroAdim(dt);
      const mv = this.mevsim().id; if (mv !== this.mevsimSon && this.ekIm) this.ekCiz(performance.now() / 1000); if (this.mevsimSon && mv !== this.mevsimSon && this.ws.onMevsim) this.ws.onMevsim(this.mevsim()); this.mevsimSon = mv;
      if ((this.ekT = (this.ekT || 0) - dt) <= 0) { this.ekT = 1; if (this.ekGuncelle(this.ws.net, false) && this.ws.dunyaYenile) this.ws.dunyaYenile(); }
      const happy = this.mood >= GROW_MOOD;
      for (const p of this.places) {
        p.age += dt;
        if (p.conn) { p.cAge += dt; if (happy) p.grow = Math.min(1, p.grow + dt / 90); } // trafik sıkışıkken nüfus artmaz
      }
      const L = this.levelOf(this.residents());
      if (L > this.lvl) { this.lvl = L; this.ws.onLevel(LEVELS[L], L, Object.keys(TYPES).filter((k) => TYPES[k].unlock === L && (TYPES[k].need === 'road')).map((k) => TYPES[k].name)); }
      // yeni talep: bekleyen az, memnuniyet yeterliyse
      const waiting = this.waiting().length;
      this.nextT -= dt;
      if (this.nextT <= 0) {
        if (waiting >= MAX_WAITING || this.places.length >= this.maxPlaces()) this.nextT = 6;
        else if (this.mood < SPAWN_MOOD) {
          this.nextT = 6;
          if (!this.gateHintT) { this.gateHintT = 60; this.ws.toast(RA.t('Şehir büyümek istiyor ama trafik sıkışık (memnuniyet %{n}). Kırmızı halkalı yerleri rahatlatınca nüfus artar ve yeni talepler gelir.', { n: Math.round(this.mood) })); }
        } else if (this.trySpawn()) this.nextT = 22 + this.rnd() * 12 + waiting * 8;
        else this.nextT = 8;
      }
      // görevler: inen uçaklar ve memnun geçen süre sayılır; saniyede bir bakılır
      const st = this.ws.sim && this.ws.sim.stats;
      if (st) { if (this.sonInis != null && st.land > this.sonInis) this.gorev.ucak += st.land - this.sonInis; this.sonInis = st.land; }
      this.gorev.mem = this.mood >= 70 ? this.gorev.mem + dt : 0;
      if ((this.gorevT += dt) >= 1) { this.gorevT = 0; this.gorevBak(); }
      // yangın: ara sıra bağlı bir binada çıkar; itfaiye zamanında gelmezse bina hasar görür
      for (const p of this.places) if (p.yangin > 0) { p.yangin -= dt; if (p.yangin <= 0) this.yanginHasar(p); }
      if (!this.ws.acilKapali && (this.yanginT -= dt) <= 0) { this.yanginT = 230 + this.rnd() * 140; const ad = this.places.filter((p) => p.conn && p.type !== 'itfaiye' && TYPES[p.type].need === 'road' && !p.yangin); if (this.lvl >= 1 && ad.length >= 6) this.yanginCikar(ad[Math.floor(this.rnd() * ad.length)]); }
      // hava değişince söyle
      const hv = this.hava();
      if (hv !== this.havaSon) { const ilk = this.havaSon == null; this.havaSon = hv; if (!ilk) this.ws.onHava && this.ws.onHava(hv, RA.t(HAVA[hv].olay)); }
      // sabah ve akşam trafiği başlarken bir kez söyle
      const dl = this.dilim();
      if (dl !== this.dilimSon) { const ilk = this.dilimSon == null; this.dilimSon = dl; if (!ilk && (dl === 'sabah' || dl === 'aksam')) this.ws.onDilim(dl, this.dilimYazi(dl)); }
      this.jt -= dt; if (this.jt <= 0) { this.jt = 0.5; this.measureJams(); }
      const parts = (this.parts = this.moodParts());
      this.mood += (parts.total - this.mood) * Math.min(1, dt * 0.12);
      this.jamHintT = Math.max(0, this.jamHintT - dt); this.gateHintT = Math.max(0, this.gateHintT - dt);
      this.saveT += dt; if (this.saveT > 10) { this.saveT = 0; this.ws.saveCity(); }
    }
    yanginCikar(p) {
      p.yangin = 100; this.yanginSay++;
      const sim = this.ws.sim, ist = [...sim.lots.values()].find((L) => L.place && L.place.type === 'itfaiye');
      const arac = ist ? sim.ozelArac('itfaiye', ist.key, p.i + ',' + p.j) : null;
      this.ws.onAcil && this.ws.onAcil('yangin', { p, arac, ist: !!ist });
      return arac;
    }
    yanginSondur(key) {
      const p = this.places.find((q) => q.i + ',' + q.j === key); if (!p || !(p.yangin > 0)) return;
      p.yangin = 0; this.ws.onAcil && this.ws.onAcil('sondu', { p });
    }
    yanginHasar(p) {
      p.yangin = 0; p.grow = Math.max(0.1, p.grow - 0.35);
      const ist = this.places.some((q) => q.type === 'itfaiye' && q.conn);
      this.ws.onAcil && this.ws.onAcil('hasar', { p, ist });
    }
    // memnuniyet: araçların yolda durarak geçirdiği süre, sıkışan kavşaklar, kımıldayamayan araçlar, uzun bekleyen talepler
    moodParts() {
      const traffic = Math.min(45, Math.max(0, this.ema - 3) * 3);
      const jam = Math.min(24, this.jams.length * 6);
      let st = 0; for (const c of this.ws.sim.cars) if (!c.fade && c.still > 20) st++;
      const stuck = Math.min(15, st * 1.5);
      let demand = 0; for (const p of this.places) if (!p.conn) demand += RA.clamp((p.age - 60) / 8, 0, 6);
      demand = Math.min(15, demand);
      // otobüs ve metro hatları memnuniyeti artırır (otobüs hattı +2, metro hattı +3; en çok +10)
      const hat = Math.min(10, (this.hatlar || []).filter((h) => h.duraklar.length >= 2).length * 2 + (this.metrolar || []).filter((h) => h.duraklar.length >= 2).length * 3);
      let acil = 0; for (const p of this.places) if (p.yangin > 0) acil += 5;
      acil = Math.min(15, acil + (this.ws.sim.acil ? this.ws.sim.acil.kaza.size * 3 : 0));
      return { traffic, jam, stuck, demand, acil, hat, total: RA.clamp(96 + hat - traffic - jam - stuck - demand - acil, 0, 100) };
    }
    moodText() {
      const p = this.parts || this.moodParts(), m = Math.round(this.mood), bits = [];
      if (p.traffic >= 2) bits.push(RA.t('araçlar yolda ortalama {sn} sn duruyor (−{p})', { sn: Math.round(this.ema), p: Math.round(p.traffic) }));
      if (p.jam > 0) bits.push(RA.t('{n} sıkışık kavşak (−{p})', { n: this.jams.length, p: Math.round(p.jam) }));
      if (p.stuck >= 2) bits.push(RA.t('kımıldayamayan araçlar (−{p})', { p: Math.round(p.stuck) }));
      if (p.demand >= 2) bits.push(RA.t('uzun bekleyen talep (−{p})', { p: Math.round(p.demand) }));
      if (p.acil >= 2) bits.push(RA.t('yangın ya da kaza (−{p})', { p: Math.round(p.acil) }));
      return RA.t('Memnuniyet %{n}', { n: m }) + (bits.length ? ': ' + bits.join(', ') + '.' : RA.t(': trafik akıyor, herkes memnun.')) + (m < SPAWN_MOOD ? RA.t(' %{n} altında şehir büyümez.', { n: SPAWN_MOOD }) : '');
    }
    // görevler: açık olanlar (ilk üç bitmemiş), ilerleme ve tamamlanma
    gorevler() { return GOREV.filter((g) => !this.gorev.tamam.includes(g.id)).slice(0, 3); }
    gorevSay() { return { bitti: this.gorev.tamam.length, hepsi: GOREV.length }; }
    gorevIlerleme(g) { const [n, h] = g.olc(this); return { n: Math.min(n, h), h, oran: RA.clamp(n / h, 0, 1) }; }
    gorevBak() {
      // açık üç görev; köprü, tünel, iskele, metro gibi bir kerelik işler sırası gelmeden yapılsa da hemen sayılır
      const acik = this.gorevler();
      for (const g of acik.concat(GOREV.filter((q) => q.ani && !acik.includes(q) && !this.gorev.tamam.includes(q.id)))) {
        const p = this.gorevIlerleme(g);
        if (p.n >= p.h) { this.gorev.tamam.push(g.id); this.ws.onGorev && this.ws.onGorev(g, this.gorevler()[0] || null); this.ws.saveCity(); return; }
      }
    }
    levelText() {
      const { cur, next } = this.levelInfo(), n = num(this.population());
      if (!next) return RA.t('{ad}: {n} kişi. En büyük aşamadasın!', { ad: RA.t(cur.name), n });
      return RA.t('{ad}: {n} kişi. {sonraki} olmak için {m} kişi gerekir. Mahalleleri bağla, iş ve okul taleplerini karşıla; trafik sıkışırsa nüfus artmaz.', { ad: RA.t(cur.name), n, sonraki: RA.t(next.name), m: num(next.min) });
    }
    onTrip(c) { this.ema += ((c.stopT || 0) - this.ema) * 0.08; }
    onGiveUp(c) { this.ema += (40 - this.ema) * 0.06; this.giveUps = (this.giveUps || 0) + 1; }

    // Kavşak/geçit önünde duran araçları say: 5+ araç ya da 15 sn'den uzun bekleme = sıkışma
    measureJams() {
      const sim = this.ws.sim, net = this.ws.net; if (!net) return;
      const q = new Map();
      const keyOf = (m) => {
        if (!m || m.exit || m.i == null) return null;
        const jk = m.i + ',' + m.j + ',' + m.k;
        if (sim.jc.has(jk) || net.yieldAt.has(jk)) return jk;
        if (sim.xc.has('c' + m.i + ',' + m.j)) return m.i + ',' + m.j + ',x';
        return null;
      };
      for (const c of sim.cars) {
        if (c.fade || c.v > 0.2) continue;
        let key = null, m = null;
        for (let n = 0; n < Math.min(4, c.plan.length) && !key; n++) { m = c.plan[n]; key = keyOf(m); }
        if (!key) continue;
        const e = q.get(key) || { n: 0, w: 0, i: m.i, j: m.j }; e.n++; e.w = Math.max(e.w, c.still || 0); q.set(key, e);
      }
      this.jams = [...q.values()].filter((e) => e.n >= 5 || e.w > 15).sort((a, b) => b.n - a.n);
      if (this.jams.length && !this.jamHintT && this.ws.tool === 'look') {
        if (this.ws.danisman && this.ws.danisman(this.jams[0])) this.jamHintT = 75; else this.jamHintT = 6;
      }
    }

    /* ---------- görseller ---------- */
    /* ---------- büyüyen binalar: bağlı yer büyüdükçe yanındaki boş karelere ev ya da ek bina yükselir ---------- */
    asama(p) { return !p.conn ? -1 : p.grow >= 0.995 ? 3 : p.grow >= 0.66 ? 2 : p.grow >= 0.33 ? 1 : 0; }
    // bağlanınca yanında kaç kare kaplar (aşama 0..3): mahalle 2 evle başlar 6 eve çıkar; AVM, fabrika, ofis, liman büyük binasıyla başlar
    ekSay(p, s) {
      if (s < 0) return 0;
      const r = TYPES[p.type].role;
      if (r === 'home') return [2, 3, 4, 6][s];
      if (p.type === 'avm') return [1, 1, 2, 2][s];
      if (r === 'work') return [1, 1, 2, 3][s];
      if (r === 'service') return s >= 3 ? 1 : 0;
      return 0;
    }
    // her yerin kullandığı komşu kareler: boş, açık, düz kara; önce bitişikler, sonra bir kare ötesi; sırası yere göre hep aynı
    ekHucreler() {
      const g = this.ws.grid, W = this.ws.world, A = WS.A, al = new Set(), out = [];
      if (!g || !W) return out;
      const bekleyen = new Set(this.places.filter((p) => !p.conn).map((p) => p.i + ',' + p.j));
      const uygun = (i, j, p) => {
        const k = i + ',' + j, c = g.cell(i, j);
        if (!c || c.pieces.length || bekleyen.has(k) || al.has(k) || this.placeAt(i, j) || !W.acikMi(i, j)) return false;
        const bz = this.bolge.get(k); if (bz && p && bz !== BOLGE_TUR[p.type]) return false; // binalar kendi bölgesinde büyür
        const a = W.tur(i, j); return a === A.CIM || a === A.TARLA || a === A.OVA || a === A.ORMAN || a === A.KUM;
      };
      for (const p of this.places.filter((q) => q.conn).sort((a, b) => a.id - b.id)) {
        if (p.type === 'istasyon') {
          // büyük gar: istasyonun iki yanındaki kareler peronlu hatlar ve gar binasının kanatları olur
          const d = this.garYon(p); if (!d) continue;
          for (const sg of [-1, 1]) { const q = { i: p.i + sg * (DV[d].z ? 1 : 0), j: p.j + sg * (DV[d].x ? 1 : 0) }; if (uygun(q.i, q.j, p)) { al.add(q.i + ',' + q.j); out.push({ p, i: q.i, j: q.j, n: sg > 0 ? 1 : 0, v: 0 }); } }
          continue;
        }
        const s = this.asama(p), n = this.ekSay(p, s); if (!n) continue;
        const rnd = RA.rng(p.i * 131 + p.j * 17 + 5), kom = [];
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { if (!a && !b) continue; const d = Math.max(Math.abs(a), Math.abs(b)); kom.push({ i: p.i + a, j: p.j + b, k: rnd() + (d > 1 ? 3 : a && b ? 0.7 : 0) }); }
        kom.sort((x, y) => x.k - y.k);
        let k = 0;
        for (const q of kom) {
          if (k >= n || out.length >= 260) break;
          if (!uygun(q.i, q.j, p)) continue;
          // bir kare ötedeki kare ancak aradaki komşusu bu yerin olduysa (site bitişik büyür)
          if (Math.max(Math.abs(q.i - p.i), Math.abs(q.j - p.j)) > 1 && !out.some((e) => e.p === p && Math.abs(e.i - q.i) <= 1 && Math.abs(e.j - q.j) <= 1)) continue;
          al.add(q.i + ',' + q.j);
          // tam büyüyen mahallede iki kare apartmana döner
          out.push({ p, i: q.i, j: q.j, n: k, v: TYPES[p.type].role === 'home' && s >= 3 && (k === 1 || k === 4) ? 1 : 0 }); k++;
        }
      }
      return out;
    }
    // bir ek karenin parçaları: [geometri, x, y, z, sx, sy, sz, dönüş, renk] (karenin ortasına göre). Evler arabadan büyüktür:
    // araba yaklaşık 1 m, ev 1,35 m genişlikte.
    // istasyonun rayının girdiği yön
    garYon(p) { const c = this.ws.grid.cell(p.i, p.j), q = c && c.pieces.find((x) => x.type === 'rail'); return q && WS.portCount(q.m) === 1 ? WS.ports(q.m)[0] : null; }
    ekParca(p, i, j, v) {
      const T0 = TYPES[p.type], r = T0.role, rnd = RA.rng(i * 7919 + j * 31 + 3), L = [];
      if (p.type === 'istasyon') {
        // gar kanadı: yerel +z hattın girdiği yön; iki peronlu hat, sundurma, tamponlar ve arkada gar binasının kanadı
        const d = this.garYon(p) || 'S', ry = Math.atan2(DV[d].x, DV[d].z), c = Math.cos(ry), sn = Math.sin(ry);
        const add = (k, x, y, z, sx, sy, sz, col) => L.push([k, x * c + z * sn, y, -x * sn + z * c, sx, sy, sz, ry, col]);
        add('duvar', 0, 0, 0.12, 1.98, 0.05, 1.7, 0x9a8f80); // balast
        for (const x of [-0.36, 0.36]) {
          for (let z = -0.6; z <= 0.95; z += 0.26) add('cit', x, 0.05, z, 0.62, 0.03, 0.09, 0x6b4a32); // traversler
          for (const g of [-0.215, 0.215]) add('cit', x + g, 0.08, 0.17, 0.05, 0.05, 1.66, 0x8b949c); // raylar
          add('duvar', x, 0, -0.66, 0.5, 0.22, 0.1, 0xd23b2f); // tampon
        }
        add('duvar', 0, 0, 0.18, 0.34, 0.2, 1.5, 0xd8d3c8); add('cit', 0, 0.2, 0.18, 0.03, 0.012, 1.5, 0xf2c230); // orta peron, sarı çizgi
        const dis = (i - p.i) * (DV[d].z ? 1 : 0) + (j - p.j) * (DV[d].x ? 1 : 0) >= 0 ? 1 : -1, xd = dis * (DV[d].z ? 1 : -1) * 0.86;
        add('duvar', xd, 0, 0.18, 0.26, 0.2, 1.5, 0xd8d3c8); // dış peron
        for (const x of [0, xd]) { add('duvar', x, 0.66, 0.2, 0.5, 0.05, 1.3, 0x6f7a84); for (const z of [-0.3, 0.7]) add('govde', x, 0, z, 0.8, 1.45, 0.8, 0x5d636b); } // peron sundurmaları (hatlar açıkta)
        add('duvar', 0, 0, -0.82, 2.0, 0.62, 0.42, 0xf1dfc0); add('duvar', 0, 0.62, -0.82, 2.04, 0.07, 0.5, 0xb5482f); // gar binası kanadı
        add('pencere', 0, 0.32, -0.82, 1.7, 0.22, 0.44, 0xffffff);
        return L;
      }
      // yüzü yerin giriş karesine dönük (AVM, fabrika, ofis); evler rastgele dört yöne
      const yuz = Math.atan2(p.i - i, p.j - j);
      const ry = r === 'home' ? Math.floor(rnd() * 4) * Math.PI / 2 : Math.round(yuz / (Math.PI / 2)) * (Math.PI / 2);
      const add = (k, x, y, z, sx, sy, sz, col, d) => { const c = Math.cos(ry), s = Math.sin(ry); L.push([k, x * c + z * s, y, -x * s + z * c, sx, sy, sz, ry + (d || 0), col]); };
      const DUVAR = [0xf2d7b6, 0xe9e3d3, 0xf5e6c4, 0xdfe7ea, 0xf1c9b5, 0xf3e2c8], CATI = [0xc0573c, 0x8e4a3a, 0xb5482f, 0x5c6f7d, 0x7a5a4a];
      if (r === 'home' && v === 1) {
        // apartman: üç kat, düz çatı, balkon şeritleri
        const w = 1.3, d = 1.15, h = 1.5, c1 = RA.pick([0xe9e3d3, 0xdfe7ea, 0xf1c9b5, 0xd9e2ea], rnd);
        add('duvar', 0, 0, 0, w, h, d, c1); add('duvar', 0, h, 0, w + 0.08, 0.07, d + 0.08, 0x7d858c);
        for (let f = 0; f < 3; f++) { add('pencere', 0, 0.34 + f * 0.44, 0, w + 0.02, 0.16, d + 0.02, 0xffffff); add('duvar', 0, 0.2 + f * 0.44, d / 2 + 0.06, w * 0.8, 0.04, 0.14, 0xcfd6dc); }
        add('duvar', 0, 0, d / 2 + 0.02, 0.26, 0.36, 0.06, 0x6a4a34);
        add('cit', 0, 0, -0.86, 1.7, 0.14, 0.07, 0x4f8f3e); add('govde', 0.72, 0, 0.7, 1, 1, 1, 0x7a5638); add('top', 0.72, 0.62, 0.7, 0.3, 0.3, 0.3, 0x5f9e45);
      } else if (r === 'home') {
        // müstakil ev: bahçe, çit, garaj, ağaç
        const iki = rnd() < 0.25, w = 1.25 + rnd() * 0.2, d = 0.9 + rnd() * 0.12, h = iki ? 0.95 : 0.58 + rnd() * 0.1;
        add('duvar', -0.1, 0, -0.12, w, h, d, RA.pick(DUVAR, rnd));
        add('cati', -0.1, h, -0.12, w + 0.16, 0.46, d + 0.16, RA.pick(CATI, rnd));
        add('pencere', -0.1, h * 0.36, -0.12, w * 0.74, 0.17, d + 0.03, 0xffffff);
        if (iki) add('pencere', -0.1, h * 0.74, -0.12, w * 0.74, 0.15, d + 0.03, 0xffffff);
        add('duvar', -0.1, 0, d / 2 - 0.1, 0.2, 0.34, 0.04, 0x6a4a34);
        add('duvar', 0.72, 0, -0.3, 0.42, 0.34, 0.6, 0xe6ded2); add('duvar', 0.72, 0.34, -0.3, 0.46, 0.04, 0.64, 0x6f7a84);
        add('duvar', 0.72, 0, 0.42, 0.34, 0.012, 0.8, 0xb9b4aa);
        add('cit', -0.2, 0, 0.9, 1.3, 0.16, 0.05, 0xf4f1ea); add('cit', -0.92, 0, 0.1, 0.05, 0.16, 1.6, 0xf4f1ea);
        add('govde', -0.62, 0, 0.62, 1, 1, 1, 0x7a5638); add('top', -0.62, 0.6, 0.62, 0.27, 0.27, 0.27, RA.pick([0x5f9e45, 0x4f8f3e, 0x6aa84f], rnd));
      } else if (p.type === 'avm') {
        // alışveriş merkezi: geniş iki katlı blok, cam giriş, renkli kuşak, çatıda klima üniteleri
        const renk = RA.pick([0x7a4fc2, 0xd8432f, 0x2f6fd6], rnd);
        add('duvar', 0, 0, -0.08, 1.82, 0.95, 1.56, 0xf1f3f5);
        add('duvar', 0, 0.74, -0.08, 1.88, 0.16, 1.62, renk);
        add('duvar', 0, 0.95, -0.08, 1.7, 0.05, 1.44, 0x9aa1aa);
        add('pencere', 0, 0.4, 0.74, 0.82, 0.62, 0.1, 0xffffff);
        add('duvar', 0, 0.76, 0.86, 1.0, 0.05, 0.3, 0xd8432f);
        for (const x of [-0.62, 0.62]) add('pencere', x, 0.3, 0.7, 0.4, 0.3, 0.04, 0xffffff);
        add('pencere', 0.92, 0.42, -0.08, 0.03, 0.3, 1.2, 0xffffff); add('pencere', -0.92, 0.42, -0.08, 0.03, 0.3, 1.2, 0xffffff);
        for (const [x, z] of [[-0.5, -0.4], [0.3, -0.2], [0.55, -0.55]]) add('duvar', x, 1.0, z, 0.26, 0.16, 0.26, 0xcfd6dc);
        add('duvar', 0, 1.0, 0.3, 0.7, 0.3, 0.08, renk); add('duvar', 0, 1.08, 0.31, 0.56, 0.14, 0.09, 0xf2c230);
      } else if (p.type === 'fabrika') {
        // fabrika: testere dişi çatılı üretim holü ve baca
        add('duvar', 0, 0, 0, 1.75, 0.6, 1.4, 0xb7a58c);
        for (let a = 0; a < 3; a++) add('cati', -0.58 + a * 0.58, 0.6, 0, 0.58, 0.3, 1.4, 0x8a96a3);
        add('pencere', 0, 0.32, 0, 1.78, 0.14, 1.2, 0xffffff);
        add('duvar', 0.7, 0, -0.5, 0.2, 1.7, 0.2, 0xe9e3d3); add('duvar', 0.7, 1.5, -0.5, 0.23, 0.1, 0.23, 0xd8432f);
        add('duvar', -0.5, 0, 0.74, 0.5, 0.42, 0.06, 0x6f7a84);
      } else if (p.type === 'liman') {
        // liman: depo ve konteyner yığınları
        add('duvar', -0.4, 0, -0.2, 1.0, 0.6, 1.3, 0x8fa3b3); add('cati', -0.4, 0.6, -0.2, 1.06, 0.24, 1.36, 0x5c6f7d);
        const cc = [0xd8432f, 0x2f6fd6, 0xf2c230, 0x1f9d61, 0xe0662a];
        for (let a = 0; a < 3; a++) for (let b = 0; b < 1 + Math.floor(rnd() * 3); b++) add('duvar', 0.55, b * 0.24, -0.6 + a * 0.56, 0.5, 0.23, 0.5, RA.pick(cc, rnd));
      } else if (r === 'work') {
        // ofis kulesi: cam şeritli yüksek blok ve alçak giriş
        const h = 1.7 + rnd() * 0.7, c1 = RA.pick([0x8fb3c9, 0xa9b5bf, 0xb7c4cf, 0x9fb6c9], rnd);
        add('duvar', -0.2, 0, -0.15, 1.15, h, 1.15, c1); add('duvar', -0.2, h, -0.15, 1.2, 0.07, 1.2, 0x6f7a84);
        for (let f = 0; 0.34 + f * 0.36 < h - 0.1; f++) add('pencere', -0.2, 0.34 + f * 0.36, -0.15, 1.17, 0.16, 1.17, 0xffffff);
        add('duvar', 0.6, 0, 0.35, 0.6, 0.45, 0.8, 0xd5dde3); add('pencere', 0.6, 0.24, 0.35, 0.62, 0.14, 0.82, 0xffffff);
      } else {
        // okul, hastane, itfaiye: tam büyüyünce alçak ek bina
        add('duvar', 0, 0, 0, 1.4, 0.55, 0.95, RA.pick([0xeee6d6, 0xe6ddd0], rnd)); add('duvar', 0, 0.55, 0, 1.46, 0.06, 1.01, 0x8f949b);
        add('pencere', 0, 0.3, 0, 1.42, 0.14, 0.97, 0xffffff);
      }
      return L;
    }
    // ek binaları güncelle; kareler değiştiyse true (dünyanın süsleri ve zemini yenilensin)
    ekGuncelle(net, zorla) {
      if (!net || !this.ws.world || !this.ws.world.M) return false;
      const imza = this.places.filter((p) => p.conn).map((p) => p.id + ':' + this.asama(p)).join('|');
      if (!zorla && imza === this.ekImza) return false;
      this.ekImza = imza;
      if (!this.ekIm) {
        const kutu = () => { const q = new T.BoxGeometry(1, 1, 1); q.translate(0, 0.5, 0); return q; };
        const cati = (() => { const sh = new T.Shape(); sh.moveTo(-0.5, 0); sh.lineTo(0.5, 0); sh.lineTo(0, 1); sh.lineTo(-0.5, 0); const q = new T.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); q.translate(0, 0, -0.5); return q; })();
        const Wm = this.ws.world.M;
        this.ekIm = {};
        const govde = (() => { const q = new T.CylinderGeometry(0.05, 0.06, 0.45, 6); q.translate(0, 0.225, 0); return q; })();
        for (const [k, geo, mat, golge] of [['duvar', kutu(), Wm.duz, true], ['cati', cati, Wm.duz, true], ['pencere', new T.BoxGeometry(1, 1, 1), Wm.pencere, false], ['cit', kutu(), Wm.duz, false], ['govde', govde, Wm.duz, false], ['top', new T.IcosahedronGeometry(1, 1), Wm.yaprak || Wm.duz, true]]) {
          const im = new T.InstancedMesh(geo, mat, EK_COK); im.count = 0; im.castShadow = golge; im.receiveShadow = true; im.frustumCulled = false; this.ekIm[k] = im; this.ekG.add(im);
        }
      }
      const eski = this.ekVar, yeni = new Map(), now = performance.now() / 1000;
      let degisti = false;
      for (const e of this.ekHucreler()) {
        const k = e.i + ',' + e.j + ':' + e.p.id + (e.v ? ':a' : '');
        let o = eski.get(k);
        if (!o) { o = { i: e.i, j: e.j, L: this.ekParca(e.p, e.i, e.j, e.v), t0: zorla && !this.ekIlk ? now - 9 : now }; degisti = true; }
        yeni.set(k, o);
      }
      if (eski.size !== yeni.size || [...eski.keys()].some((k) => !yeni.has(k))) degisti = true;
      this.ekVar = yeni; this.ekIlk = true;
      this.ekCiz(now);
      return degisti;
    }
    // örnekleri yerleştir; yeni çıkanlar yerden yükselerek büyür
    ekCiz(now) {
      if (!this.ekIm) return;
      const net = this.ws.net, o = this.ekO || (this.ekO = new T.Object3D()), col = new T.Color(), say = {};
      const mv = this.mevsim().id, tm = this.ekTm || (this.ekTm = new T.Color()), GUZ = [0xd9822b, 0xc94f2a, 0xe0b23a, 0xb86a2a, 0x9aa83a, 0xe39a3a]; // bahçe ağaçları mevsime uyar
      for (const k in this.ekIm) say[k] = 0;
      let dogan = false;
      for (const e of this.ekVar.values()) {
        const t = RA.clamp((now - e.t0) / 0.9, 0, 1); if (t < 1) dogan = true;
        const f = t >= 1 ? 1 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2), yan = 0.55 + 0.45 * Math.min(1, t * 1.6);
        const x0 = net.cx(e.i), z0 = net.cz(e.j);
        for (const [k, x, y, z, sx, sy, sz, ry, c] of e.L) {
          const im = this.ekIm[k]; if (!im || say[k] >= EK_COK) continue;
          o.position.set(x0 + x, y * f, z0 + z); o.rotation.set(0, ry, 0); o.scale.set(sx * yan, Math.max(0.001, sy * f), sz * yan); o.updateMatrix();
          col.setHex(c);
          if (k === 'top' && mv !== 'yaz') {
            const hs = (((e.i * 73 + e.j * 151 + say[k] * 37) * 2654435761) >>> 0) / 4294967296;
            if (mv === 'ilkbahar') { if (hs < 0.2) col.setHex(hs < 0.1 ? 0xf4a7c0 : 0xfbe3ea); else col.lerp(tm.setHex(0x9fd86a), 0.3); }
            else if (mv === 'sonbahar') col.lerp(tm.setHex(GUZ[Math.floor(hs * GUZ.length)]), 0.82);
            else col.lerp(tm.setHex(0x6e5a48), 0.8).lerp(tm.setHex(0xf2f5f9), hs < 0.5 ? 0.14 : 0.04);
          }
          im.setMatrixAt(say[k], o.matrix); im.setColorAt(say[k], col); say[k]++;
        }
      }
      for (const k in this.ekIm) { const im = this.ekIm[k]; im.count = say[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
      this.ekDogan = dogan;
    }
    clearVisuals() { while (this.g.children.length) this.g.remove(this.g.children[0]); this.pins = []; this.jamRings = []; }
    /* ---------- metro: istasyonlar arası yeraltı hattı; haritada yarı saydam çizgi ve üstünde giden tren ---------- */
    metroYol(net, h) {
      const P = []; const ist = [];
      h.duraklar.forEach((k, n) => {
        const [i, j] = k.split(',').map(Number), x = net.cx(i), z = net.cz(j);
        if (n) { const q = P[P.length - 1]; if (Math.abs(q.x - x) > 0.01 && Math.abs(q.z - z) > 0.01) P.push({ x, z: q.z }); }
        ist.push(P.length); P.push({ x, z });
      });
      const uz = [0]; for (let n = 1; n < P.length; n++) uz.push(uz[n - 1] + Math.hypot(P[n].x - P[n - 1].x, P[n].z - P[n - 1].z));
      return { P, uz, ist: ist.map((n) => uz[n]), L: uz[uz.length - 1] };
    }
    metroGorsel(net) {
      const acik = this.ws.tool === 'metro';
      const ciz = (h, duzen) => {
        const Y = this.metroYol(net, h), mat = new T.MeshBasicMaterial({ color: h.renk, transparent: true, opacity: acik ? 0.85 : 0.42, depthTest: false });
        for (let n = 1; n < Y.P.length; n++) {
          const a = Y.P[n - 1], b = Y.P[n], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 0.01) continue;
          const r = new T.Mesh(new T.PlaneGeometry(L + 0.14, 0.14), mat); r.rotation.set(-Math.PI / 2, 0, -Math.atan2(b.z - a.z, b.x - a.x));
          r.position.set((a.x + b.x) / 2, 0.08, (a.z + b.z) / 2); r.renderOrder = 17; this.g.add(r);
        }
        h.duraklar.forEach((k) => {
          const [i, j] = k.split(',').map(Number);
          const sp = new T.Sprite(new T.SpriteMaterial({ map: metroTex(h.renk), transparent: true, depthTest: false, opacity: duzen ? 0.85 : 1 }));
          sp.center.set(0.5, 0); sp.scale.set(0.75, 0.75, 1); sp.renderOrder = 19; sp.position.set(net.cx(i) - 0.55, 1.1, net.cz(j) + 0.55); this.g.add(sp);
        });
        return Y;
      };
      const eski = this.trenler || []; this.trenler = [];
      (this.metrolar || []).forEach((h, n) => {
        const Y = ciz(h, false); if (h.duraklar.length < 2 || Y.L < 0.5) return;
        const tr = { h: n, Y, s: eski[n] ? Math.min(eski[n].s, Y.L) : 0, yon: eski[n] ? eski[n].yon : 1, bekle: eski[n] ? eski[n].bekle : 2, sonIst: eski[n] ? eski[n].sonIst : 0, vagon: [] };
        const vm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.97, depthTest: false }), vk = new T.MeshBasicMaterial({ color: h.renk, transparent: true, opacity: 1, depthTest: false });
        for (let v = 0; v < 3; v++) {
          const m = new T.Mesh(RA.geo('wsMetroV', () => new T.BoxGeometry(0.46, 0.06, 0.28)), vk); m.renderOrder = 18;
          const ic = new T.Mesh(RA.geo('wsMetroVi', () => new T.BoxGeometry(0.38, 0.07, 0.18)), vm); ic.renderOrder = 18; m.add(ic);
          this.g.add(m); tr.vagon.push(m);
        }
        this.trenler.push(tr); this.trenYerlestir(tr);
      });
      if (this.ws.metroDuzen && this.ws.metroDuzen.duraklar.length) ciz(this.ws.metroDuzen, true);
    }
    trenYerlestir(tr) {
      const Y = tr.Y, at = (s) => { s = RA.clamp(s, 0, Y.L); let n = 1; while (n < Y.uz.length - 1 && Y.uz[n] < s) n++; const a = Y.P[n - 1], b = Y.P[n], f = (s - Y.uz[n - 1]) / Math.max(0.001, Y.uz[n] - Y.uz[n - 1]); return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2(b.z - a.z, b.x - a.x) }; };
      tr.vagon.forEach((m, v) => { const q = at(tr.s - tr.yon * v * 0.44); m.position.set(q.x, 0.1, q.z); m.rotation.y = -q.yaw; });
    }
    // tren istasyonlar arasında gider gelir; her istasyonda yolcu alır (o yerden çıkan araba azalır)
    metroAdim(dt) {
      for (const tr of this.trenler || []) {
        if (tr.bekle > 0) { tr.bekle -= dt; continue; }
        const once = tr.s; tr.s += tr.yon * 3.2 * dt;
        if (tr.s >= tr.Y.L || tr.s <= 0) { tr.s = RA.clamp(tr.s, 0, tr.Y.L); tr.yon = -tr.yon; }
        for (let n = 0; n < tr.Y.ist.length; n++) {
          const d = tr.Y.ist[n];
          if ((once < d && tr.s >= d) || (once > d && tr.s <= d) || (tr.s === d && once !== d)) {
            tr.s = d; tr.bekle = 2.2; tr.sonIst = n;
            const h = this.metrolar[tr.h], L = h && this.ws.sim.lots.get(h.duraklar[n]);
            const yolcu = 4 + (L && L.place ? Math.round(this.weight(L.place) * 2) : 2);
            this.metroYolcu += yolcu; this.ws.sim.stats.metro = (this.ws.sim.stats.metro || 0) + yolcu;
            break;
          }
        }
        this.trenYerlestir(tr);
      }
    }
    bolgeGorsel(net) {
      const g = this.ws.grid, L = [];
      for (const [k, z] of this.bolge) { const [i, j] = k.split(',').map(Number); const cl = g.cell(i, j); if (!cl || cl.pieces.length || this.placeAt(i, j)) continue; L.push([i, j, z]); }
      if (!L.length) return;
      this.bolgeMat = this.bolgeMat || new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.26, depthWrite: false });
      this.bolgeMat.opacity = this.ws.tool === 'bolge' ? 0.5 : 0.26;
      const im = new T.InstancedMesh(RA.geo('wsBolge', () => { const q = new T.PlaneGeometry(WS.S * 0.9, WS.S * 0.9); q.rotateX(-Math.PI / 2); return q; }), this.bolgeMat, L.length);
      const o = new T.Object3D(), col = new T.Color();
      L.forEach(([i, j, z], n) => { o.position.set(net.cx(i), 0.035, net.cz(j)); o.updateMatrix(); im.setMatrixAt(n, o.matrix); im.setColorAt(n, col.setHex(BOLGE_RENK[z])); });
      im.renderOrder = 3; im.frustumCulled = false; this.g.add(im); this.bolgeIm = im;
    }
    rebuildVisuals(net) {
      this.clearVisuals();
      for (const p of this.places) {
        if (p.conn) continue;
        const x = net.cx(p.i), z = net.cz(p.j), d = p.face || 'S';
        const grp = new T.Group(); grp.position.set(x, 0, z);
        // zemin çerçevesi
        const ring = new T.Mesh(RA.geo('dring', () => new T.RingGeometry(1.08, 1.24, 4, 1, Math.PI / 4)), this.ringMat);
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.renderOrder = 4; grp.add(ring);
        // yarı saydam bina taslağı
        const gh = placeModel(p.type, p.i * 31 + p.j * 7);
        gh.traverse((o) => { if (o.isMesh) { o.material = this.ghostMat; o.castShadow = false; o.receiveShadow = false; } });
        gh.position.set(-DV[d].x * 0.4, 0, -DV[d].z * 0.4); gh.rotation.y = Math.atan2(DV[d].x, DV[d].z);
        grp.add(gh);
        // talep işareti
        const sp = new T.Sprite(new T.SpriteMaterial({ map: pinTex(p.type, false), depthTest: false, transparent: true }));
        sp.center.set(0.5, 0); sp.renderOrder = 20; sp.position.y = 1.5; grp.add(sp);
        this.g.add(grp);
        this.pins.push({ p, sp, grp, urgent: false });
      }
      // otobüs durakları: hattın rengiyle levha
      (this.hatlar || []).forEach((h, n) => h.duraklar.forEach((k) => {
        const [i, j] = k.split(',').map(Number);
        const sp = new T.Sprite(new T.SpriteMaterial({ map: durakTex(h.renk), transparent: true, depthTest: false }));
        sp.center.set(0.5, 0); sp.scale.set(0.75, 0.75, 1); sp.renderOrder = 19; sp.position.set(net.cx(i) + 0.55, 1.1, net.cz(j) + 0.55); this.g.add(sp);
      }));
      this.metroGorsel(net);
      this.bolgeGorsel(net);
      this.ekGuncelle(net, true);
      if (this.ws.hatDuzen) for (const k of this.ws.hatDuzen.duraklar) {
        const [i, j] = k.split(',').map(Number);
        const sp = new T.Sprite(new T.SpriteMaterial({ map: durakTex(this.ws.hatDuzen.renk), transparent: true, depthTest: false, opacity: 0.85 }));
        sp.center.set(0.5, 0); sp.scale.set(0.9, 0.9, 1); sp.renderOrder = 19; sp.position.set(net.cx(i) + 0.55, 1.1, net.cz(j) + 0.55); this.g.add(sp);
      }
      // bağlı istasyon/kapı levhaları
      for (const p of this.places) {
        if (!p.conn || TYPES[p.type].need === 'road') continue;
        const sp = new T.Sprite(new T.SpriteMaterial({ map: signTex(p.type), transparent: true }));
        sp.center.set(0.5, 0); sp.scale.set(1.3, 0.49, 1); sp.position.set(net.cx(p.i), 1.0, net.cz(p.j)); this.g.add(sp);
      }
      for (let n = 0; n < 8; n++) {
        const r = new T.Mesh(RA.geo('jring', () => new T.RingGeometry(1.0, 1.28, 36)), this.jamMat);
        r.rotation.x = -Math.PI / 2; r.position.y = 0.09; r.visible = false; r.renderOrder = 4; this.g.add(r); this.jamRings.push(r);
      }
    }
    visuals(now, viewD) {
      const s = RA.clamp(viewD / 50, 0.8, 2.3);
      if (this.ekDogan) this.ekCiz(performance.now() / 1000);
      for (const pin of this.pins) {
        const urgent = pin.p.age > 45;
        if (urgent !== pin.urgent) { pin.urgent = urgent; pin.sp.material.map = pinTex(pin.p.type, urgent); pin.sp.material.needsUpdate = true; }
        pin.sp.scale.set(2.3 * s, 2.3 * s * (150 / 320), 1);
        pin.sp.position.y = 1.45 + Math.sin(now * 3 + pin.p.id) * 0.12;
      }
      this.ringMat.opacity = 0.6 + Math.sin(now * 4) * 0.3;
      const net = this.ws.net;
      this.jamRings.forEach((r, n) => {
        const e = this.jams[n];
        r.visible = !!e;
        if (e) { r.position.x = net.cx(e.i); r.position.z = net.cz(e.j); }
      });
      this.jamMat.opacity = 0.35 + (Math.sin(now * 5) * 0.5 + 0.5) * 0.45;
      // yangın: binanın üstünde titreyen turuncu ışık ve yükselen duman
      this.ates = this.ates || new Map();
      for (const p of this.places) {
        let a = this.ates.get(p.id);
        if (p.yangin > 0 && !a) {
          a = new T.Group(); a.position.set(this.ws.net.cx(p.i) - DV[p.face || 'S'].x * 0.4, 0, this.ws.net.cz(p.j) - DV[p.face || 'S'].z * 0.4);
          const isik = RA.glowSprite(0xff7a1a, 3.2, 0.95); isik.position.y = 0.9; a.add(isik); a.userData.isik = isik;
          for (let k = 0; k < 3; k++) { const al = new T.Mesh(RA.geo('wsAlev', () => new T.ConeGeometry(0.14, 0.5, 6)), RA.glow(k ? 0xff9a1f : 0xffd23f, 2.2)); al.position.set((k - 1) * 0.22, 0.85, 0); a.add(al); (a.userData.alev = a.userData.alev || []).push(al); }
          a.userData.duman = [];
          for (let k = 0; k < 6; k++) { const d = new T.Sprite(new T.SpriteMaterial({ map: RA.tex.glow(), color: 0x4a4a4a, transparent: true, opacity: 0.6, depthWrite: false })); d.userData.f = k / 6; a.add(d); a.userData.duman.push(d); }
          this.g.add(a); this.ates.set(p.id, a);
        } else if (!(p.yangin > 0) && a) { this.g.remove(a); this.ates.delete(p.id); a = null; }
        if (a) {
          a.userData.isik.material.opacity = 0.65 + Math.sin(now * 17 + p.id) * 0.2 + Math.sin(now * 9.3) * 0.12;
          (a.userData.alev || []).forEach((al, k) => { const f = 0.8 + Math.sin(now * (11 + k * 3) + k) * 0.25; al.scale.set(f, 0.8 + f * 0.5, f); });
          for (const d of a.userData.duman) { const f = (d.userData.f + now * 0.25) % 1; d.position.set(Math.sin(f * 6 + p.id) * 0.25, 1.0 + f * 2.6, f * 0.5); d.scale.setScalar(0.6 + f * 1.6); d.material.opacity = 0.55 * (1 - f); }
        }
      }
      for (const [id, a] of this.ates) if (!this.places.some((p) => p.id === id)) { this.g.remove(a); this.ates.delete(id); }
    }
  }
  City.TYPES = TYPES;
  City.HOW = HOW;
  City.LEVELS = LEVELS;
  City.MEVSIM = MEVSIM;
  City.ROLE_W = ROLE_W;
  City.GOREV = GOREV;
  City.HAVA = HAVA;
  WS.City = City;
  City.BOLGE_TUR = BOLGE_TUR; City.BOLGE_RENK = BOLGE_RENK;
})();

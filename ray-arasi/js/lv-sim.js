/* RAY ARASI — Bölümler: araçlar, kavşak ışıkları, trenler ve hemzemin geçitler, evler ve teslimatlar */
(function () {
  'use strict';
  const RA = window.RA;
  const LV = RA.LV;
  const T = THREE;
  const M = RA.M;
  const SC = 0.72;
  const CARP = { L: 1.45 * SC, v0: 2.7, a: 2.6, b: 3.2, T: 0.45, s0: 0.3 };
  const TRAIN_V = 3.4, WARN = 6;
  const PENDING_CAP = 8, GIVE_UP = 40;
  // demiryolu bölümlerinde tren, havalimanında uçak (uzun araç: makastan kuyruğu çıkınca ayrılır)
  const VEH = { rail: { v0: 3.2, a: 1.3, b: 2.6, T: 0.7, s0: 0.45 }, air: { v0: 2.3, a: 1.1, b: 2.4, T: 0.8, s0: 0.5 } };
  const TS = 0.52, PS = 0.56;
  const LAND = 2.4; // iniş süresi: inişin başlamasından uçağın pist çıkışında sıraya girmesine (oyun zamanlaması)
  const INIS_ONCE = 2.0; // iniş gösterisi bu kadar erken başlar: uçak tam sıraya girerken pist çıkışına varır
  let uid = 1;
  // araç modelleri (havuz anahtarı + kurucu); kurulan model havuza girer, yoldan çıkınca geri döner
  const golgesiz = (m) => { m.traverse((o) => { if (o.isMesh) o.castShadow = false; }); return m; };
  const KUR = {
    // tavanda rengin şekli (renk körü dostu): araba tavanı, otobüs çatısı, lokomotif kaputu, vagon çatısı
    car: (hex) => ['car' + hex, () => tavan(golgesiz(RA.compact(M.car(hex))), hex, 0.52, -0.1, 0.662)],
    bus: (hex) => ['bus' + hex, () => tavan(golgesiz(RA.compact(M.bus(hex))), hex, 0.66, 0.65, 0.987)],
    loco: (hex) => ['loco' + hex, () => tavan(golgesiz(RA.compact(M.loco(hex, 0xf6e7b8, 1.2))), hex, 0.44, -0.3, 0.877)],
    coach: (hex) => ['coach' + hex, () => tavan(golgesiz(RA.compact(M.coach(hex, 1.0))), hex, 0.5, 0, 1.042)],
    hopper: () => ['hopper', () => golgesiz(RA.compact(M.hopper(0x5a5048, 1.0)))],
    amb: () => ['amb', () => golgesiz(M.ambulance())],
    plane: (hex) => ['plane' + hex, () => M.plane(hex)],
    // bölüm uçağı: kapı renginde, üstünde rengin şekliyle rozet (küçük uçak uzaktan da seçilsin; renk körü dostu)
    lplane: (key) => {
      const c = LV.COLORS[key] || { hex: 0x7a8794, css: '#7a8794' };
      return ['lplane' + key, () => {
        const m = M.plane(c.hex);
        const mt = rozetMat(c.css, c.sym);
        if (mt) { const rz = new T.Sprite(mt); rz.center.set(0.5, 0); rz.scale.set(1.15, 1.15, 1); rz.position.set(0, 0.55, 0); rz.renderOrder = 17; m.add(rz); m.userData.rozet = rz; }
        return m;
      }];
    },
    // hattan geçen tren (hemzemin geçitli bölümler): birimleri birlikte havuza girer
    tren: (kind, cars, seed) => ['tren:' + kind + ':' + cars, () => { const us = M.train(kind, RA.rng(seed), cars); us.forEach((u) => RA.compact(u.g)); return us; }],
  };
  const arac = (k) => RA.havuz.al(k[0], k[1]);
  const ROZET = {};
  // rozet dokusu çizim katmanından gelir (lv-view.js); tarayıcısız testlerde yoktur, o zaman rozet eklenmez
  const rozetMat = (css, sym) => (!LV.tex ? null : ROZET[css + sym] || (ROZET[css + sym] = new T.SpriteMaterial({ map: LV.tex.rozetTex(css, sym), depthTest: false, transparent: true })));
  // tavan işareti: yatay düzlem, aracın renginin şekliyle (doku çizim katmanından; tarayıcısız testlerde eklenmez)
  const TAVAN = {};
  let TAVAN_GEO = null;
  const tavan = (m, hex, s, x, y) => {
    const c = Object.values(LV.COLORS).find((q) => q.hex === hex);
    if (!c || !LV.tex || !LV.tex.tavanTex) return m;
    const mt = TAVAN[c.css] || (TAVAN[c.css] = new T.MeshBasicMaterial({ map: LV.tex.tavanTex(c.css, c.sym), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    if (!TAVAN_GEO) TAVAN_GEO = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2); // şeklin tepesi aracın önüne bakar
    const d = new T.Mesh(TAVAN_GEO, mt); d.scale.set(s, 1, s); d.position.set(x, y, 0); d.renderOrder = 2; m.add(d);
    return m;
  };
  // uçak çizim ölçeği: taksi eden, kapıda duran, inen, kalkan ve pist trafiğindeki uçaklar aynı boyda (pistten çıkarken,
  // kapıya yanaşırken boyu değişmez). Çarpışma uzunluğu (c.L) ayrıdır; uçak ekranda ondan biraz uzun çizilir.
  const UO = 0.72, U_YOFF = UO * 0.32 + 0.035; // tekerlek altı yolun üstünde
  LV.UCAK = { olcek: UO, yOff: U_YOFF + 0.02 };
  const yonAci = (dx, dz) => -Math.atan2(dz, dx); // hareket yönü → model dönüşü (model +x ileri)
  const aciFark = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  // ikinci derece Bezier eğrisi örnekleri (pist çıkışı, kalkışta piste giriş)
  const bezier = (A, B, C, n) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push({ x: u * u * A.x + 2 * u * t * B.x + t * t * C.x, z: u * u * A.z + 2 * u * t * B.z + t * t * C.z }); } return out; };

  class LvSim {
    constructor(game) {
      this.game = game; this.scene = game.scene;
      this.cars = []; this.trains = []; this.fx = []; this.t = 0;
      this.rnd = RA.rng(7);
    }
    setup(level, net) {
      this.clear();
      this.level = level; this.t = 0; this.rnd = RA.rng(level.id * 101 + 7);
      this.mode = level.mode || 'road';
      this.hk = (LV.HAVA_K && LV.HAVA_K[level.hava]) || { v: 1, a: 1, T: 1 }; // hava: hız, hızlanma, takip aralığı çarpanları
      this.stats = { delivered: 0, giveUp: 0, peak: 0, launched: 0, ambOk: 0, ambLate: 0 };
      // ambulans: hastaneli bölümlerde (level.amb) ara sıra hastanenin rengindeki evden hastaneye
      this.hastane = this.mode === 'road' && level.amb ? level.blds.filter((b) => b.kind === 'dest' && b.type === 'hastane') : [];
      this.ambT = this.hastane.length ? (level.amb.first || 14) : Infinity; this.ambK = 0;
      this._hedef = null; this.aksamOldu = false;
      this.bekle = new Map(); // trafik haritası: şerit → araçların orada beklediği toplam süre (sn)
      this.ended = null;
      // üreten yerler: evler / istasyonlar / iniş noktaları; havalimanında kapılar da kalkış için uçak çıkarır
      this.houses = level.blds.filter((b) => b.kind === 'house' || b.role === 'gate').map((b, k) => ({ b, pending: 0, timer: b.role === 'gate' ? Infinity : 1.2 + k * 0.9, warnNoRoute: 0, k: 0, queue: [], dep: b.role === 'gate', landing: 0 }));
      this.railT = (level.rails || []).map((r, k) => ({ t: (r.first != null ? r.first : 3) + k * 2, dir: 1 }));
      this.setNet(net);
      this.hazirlikKur(level);
    }
    // Bölümde gerekecek araçlar oyuncu yol çizerken (simülasyon dururken) azar azar önceden kurulur:
    // trafik başlayınca yeni model kurulmaz, telefonda takılma olmaz.
    hazirlikKur(level) {
      const L = [], ekle = (k, n) => { const v = L.find((q) => q[0][0] === k[0]); if (v) v[1] = Math.max(v[1], n); else L.push([k, n]); };
      const renkler = (b) => (b.colors && b.colors.length ? b.colors : [b.color]).map((c) => (LV.COLORS[c] || { hex: 0x7a8794 }).hex);
      const ev = {}; // renk başına üretici sayısı
      for (const h of this.houses) for (const hex of renkler(h.b)) ev[hex] = (ev[hex] || 0) + 1;
      for (const hx of Object.keys(ev)) {
        const hex = +hx, n = ev[hx];
        // sayılar 120 bölümde ölçülen en kalabalık anlara göre (üretici başına aynı anda yolda olan araç)
        if (this.mode === 'road') { ekle(KUR.car(hex), Math.min(30, 9 * n)); ekle(KUR.bus(hex), Math.min(6, 2 * n)); }
        else if (this.mode === 'rail') { ekle(KUR.loco(hex), Math.min(20, 8 * n)); ekle(KUR.coach(hex), Math.min(40, 16 * n)); }
        else ekle(KUR.lplane(Object.keys(LV.COLORS).find((k) => LV.COLORS[k].hex === hex) || null), Math.min(12, 4 * n));
      }
      if (this.mode === 'rail' && level.blds.some((b) => b.kind === 'dest' && b.type === 'maden')) ekle(KUR.hopper(), 30);
      if (this.hastane && this.hastane.length) ekle(KUR.amb(), 3);
      (level.rails || []).forEach((r, k) => { if (!r.runway) ekle(KUR.tren(r.kind || 'passenger', r.cars || 3, k * 31), 2); });
      if ((level.rails || []).some((r) => r.runway)) for (const pc of [0xd8432f, 0x2f7fe0, 0x22a45a, 0x9050d8, 0x34495e]) ekle(KUR.plane(pc), 1);
      this.hazirlik = L;
    }
    // ms süresi dolana dek havuzda eksik olan modelleri kurar; iş bitince false döner
    hazirla(ms) {
      const L = this.hazirlik; if (!L || !L.length) return false;
      const t0 = performance.now();
      while (L.length && performance.now() - t0 < ms) {
        const [k, n] = L[0];
        if (RA.havuz.say(k[0]) >= n) { L.shift(); continue; }
        RA.havuz.ekle(k[0], k[1]());
      }
      return L.length > 0;
    }
    clear() {
      for (const c of this.cars) this.vehOut(c);
      for (const f of this.fx || []) this.fxAt(f);
      for (const h of this.houses || []) { h.bekleyen = []; h.onGorsel = false; }
      this.fx = [];
      for (const tr of this.trains) this.trainOut(tr);
      this.cars = []; this.trains = [];
    }
    // ağ değişti (çizim/silme): ışıklar yeniden kurulur, yoldaki araçlar en yakın şeride taşınır
    setNet(net) {
      this.ulas = null;
      const old = this.ctl || new Map();
      this.net = net;
      this.ctl = new Map();
      for (const n of net.nodes) n.resv = new Map(); // kavşağa girmiş ya da girmeye karar vermiş araçlar → dönüşleri
      for (const n of net.nodes) if (n.kind === 'j' && n.deg >= 4 && !n.round && !n.otoyol) {
        const key = Math.round(n.x * 4) + ',' + Math.round(n.z * 4);
        const o = old.get(key);
        this.ctl.set(key, { key, n, cur: o && o.cur < n.phases.length ? o.cur : 0, tg: 0, amber: 0, clearing: false, next: 0, dem: [] });
        n.ctl = this.ctl.get(key);
      }
      this.gateSt = new Map();
      for (const g of net.gates) this.gateSt.set(g.key, (this.gateSt.get(g.key)) || { closed: false, arm: 0 });
      for (const c of [...this.cars]) {
        if (c.fade) continue;
        c.cleared = false; c.arrive = null;
        const P = c.seg.path.at(c.s), Tn = c.seg.path.tan(c.s);
        let best = null, bd = 0.7;
        for (const l of net.lanes) {
          const q = l.path.nearest(P.x, P.z);
          if (q.d >= bd) continue;
          const t2 = l.path.tan(q.s);
          if (t2.x * Tn.x + t2.z * Tn.z < 0.6) continue;
          bd = q.d; best = { l, s: q.s };
        }
        const r = best && this.routeFor(best.l, c.color, c.dep, c.target);
        if (!r) { this.dropCar(c, true); continue; }
        c.segs = r.segs; c.idx = 0; c.seg = best.l; c.s = Math.min(best.s, best.l.len - 0.05);
      }
    }
    destNodes(color, dep) { return this.net.bNodes.filter((n) => n.in && (dep ? n.bld.role === 'dep' : n.bld.kind === 'dest' && n.bld.color === color)); }
    // aynı renkte birden çok iş yeri varsa evden çıkanlar onlara sırayla gider (her birine yol gerekir)
    hedefler(color) { const H = this._hedef || (this._hedef = {}); return H[color] || (H[color] = this.level.blds.filter((b) => b.kind === 'dest' && b.color === color)); }
    hedefSec(h, color) {
      if (this.mode !== 'road' || h.dep) return null;
      if (h.aksam) { const E = this.level.blds.filter((b) => b.kind === 'house' && b.color === color); return E[(h.dk || 0) % E.length] || null; } // akşam: iş yerinden eve
      let T = this.hedefler(color);
      if (this.level.para) { T = T.filter((b) => this.ulasir(h, b)); if (!T.length) return null; return T[(h.dk || 0) % T.length]; }
      return T.length > 1 ? T[(h.dk || 0) % T.length] : null;
    }
    // para bölümü: evden bu iş yerine yol var mı? (ağ değişene kadar önbellekte)
    ulasir(h, b) {
      const U = this.ulas || (this.ulas = new Map()), k = h.b.key + '>' + b.key;
      if (!U.has(k)) { const bn = this.net.bNodes.find((n) => n.bld === h.b); U.set(k, !!(bn && bn.out && this.routeFor(bn.out, b.color, false, b))); }
      return U.get(k);
    }
    // akşam: sabah hedefin yarısı (level.aksam.at) dolunca evler yeni araç çıkarmaz, iş yerleri o rengin evlerine gönderir
    aksamBasla() {
      this.aksamOldu = true;
      const L = this.level, evSay = this.houses.length, isler = L.blds.filter((b) => b.kind === 'dest');
      for (const h of this.houses) h.timer = Infinity;
      isler.forEach((b, k) => this.houses.push({ b, pending: 0, timer: 0.6 + k * 0.7, warnNoRoute: 0, k: 0, queue: [], dep: false, landing: 0, aksam: true, aralik: L.spawn * Math.max(1, isler.length / Math.max(1, evSay)) }));
      if (this.game.onAksam) this.game.onAksam();
    }
    routeFor(lane, color, dep, target) {
      const goals = target ? this.net.bNodes.filter((n) => n.in && n.bld === target) : this.destNodes(color, dep);
      if (!goals.length) return null;
      const load = (l) => (this.load && this.load.get(l)) || 0;
      return LV.route(this.net, lane, goals, (l) => load(l) * 0.9);
    }

    /* ---------- ana adım ---------- */
    update(dt) {
      if (this.ended) return;
      this.t += dt;
      // şerit yükleri (rota seçiminde sıkışık yoldan kaçınmak için)
      this.load = new Map();
      for (const c of this.cars) if (c.seg.kind === 'lane') this.load.set(c.seg, (this.load.get(c.seg) || 0) + 1);
      this.updateSignals(dt);
      this.updateTrains(dt);
      this.updateFx(dt);
      this.spawn(dt);
      this.ambulans(dt);
      this.updateCars(dt);
      this.checkEnd();
    }

    /* ---------- evler ---------- */
    spawn(dt) {
      const L = this.level;
      if (L.aksam && !this.aksamOldu && this.stats.delivered >= Math.ceil(L.goal * (L.aksam.at || 0.5))) this.aksamBasla();
      const prog = RA.clamp(this.stats.delivered / L.goal, 0, 1);
      // yoğun saat: belli aralıklarla bir süre evlerden daha sık araç çıkar
      let rushK = 1;
      if (L.rush) {
        const on = this.t % L.rush.every > L.rush.every - L.rush.dur;
        if (on !== !!this.rushOn) { this.rushOn = on; if (this.game.onRush) this.game.onRush(on); }
        if (on) rushK = L.rush.k;
      }
      for (const h of this.houses) {
        if (h.dep) { while (h.queue.length && h.queue[0] <= this.t) { h.queue.shift(); h.pending++; } } // kapıda işi biten uçak kalkışa hazır
        else {
          const iv = (h.aralik || h.b.every || L.spawn) * RA.lerp(1.2, 0.85, prog) * rushK;
          h.timer -= dt;
          // iniş gösterisi zamanlayıcıdan önce başlar (yaklaşma uzun sürer); oyun zamanlaması eskisi gibi kalır
          if (h.b.role === 'arr' && !h.onGorsel && !this.level.para && h.timer > 0 && h.timer <= INIS_ONCE) { h.onGorsel = true; this.inisGorsel(h, h.timer + LAND); }
          const bagli = !this.level.para || this.hedefler(h.b.color).some((b) => this.ulasir(h, b)); // para: ulaşabildiği iş yeri yoksa evden kimse çıkmaz
          if (h.timer <= 0 && !bagli) h.timer += iv; // para bölümü: yolu olmayan evden kimse yola çıkmaz
          else if (h.timer <= 0) {
            h.timer += iv;
            if (h.b.role === 'arr') { if (!h.onGorsel) this.inisGorsel(h, LAND); h.onGorsel = false; h.landing++; this.landFx(h); } // uçak iniyor: piste değince sıraya girer
            else h.pending++;
          }
        }
        const bn = this.net.bNodes.find((n) => n.bld === h.b);
        h.noRoute = false;
        // otobüs hattı: 5 sn'de bir, bekleyen en az 2 kişi varsa en çok 6'sını tek araçta götürür
        if (!h.aksam && !h.dep && this.mode === 'road' && this.net.hatlar && this.net.hatlar.includes(h.b.key)) {
          h.busT = (h.busT == null ? 2 : h.busT) - dt;
          // sefer zamanı: arabalar kısa süre bekler, otobüs için şeridin başı boşalınca otobüs kalkar
          h.busBekle = h.busT <= 0 && h.pending >= 2;
          if (h.busBekle && bn && bn.out && !this.cars.some((c) => c.seg === bn.out && c.s < 3.3 * SC + 0.6)) {
            const color = h.b.color, tgt = this.hedefSec(h, color), r = this.routeFor(bn.out, color, false, tgt);
            if (r) { const k = Math.min(6, h.pending); h.pending -= k; if (tgt) h.dk = (h.dk || 0) + 1; this.makeCar(h, r, tgt, k); h.busT = 5; h.busBekle = false; }
          }
        } else h.busBekle = false;
        if (h.pending > 0 && bn && bn.out && !h.busBekle) {
          const lane = bn.out;
          const free = !this.cars.some((c) => c.seg === lane && (this.mode === 'road' ? c.s < CARP.L + (lane.vk > 1 ? 0.35 : 0.7) : c.s - c.L < 0.7));
          if (free) {
            const color = h.b.colors ? h.b.colors[h.k % h.b.colors.length] : h.b.color;
            const tgt = this.hedefSec(h, color);
            const r = this.routeFor(lane, color, h.dep, tgt);
            if (r) { h.pending--; h.k++; h.eksik = null; if (tgt) h.dk = (h.dk || 0) + 1; if (this.mode === 'road') this.makeCar(h, r, tgt); else this.makeVeh(h, r, color); }
            else { h.noRoute = true; h.eksik = tgt; }
          }
        } else if (h.pending > 0) h.noRoute = true;
        this.stats.peak = Math.max(this.stats.peak, h.pending);
      }
    }
    // ambulans çıkışı: evin kuyruğunu tüketmez, hedefe varınca teslim sayılmaz; süre sınırı en kısa yolun ~2 katı
    ambulans(dt) {
      if ((this.ambT -= dt) > 0) return;
      this.ambT = 3; // yol yoksa ya da çıkış doluysa kısa süre sonra yeniden dener
      const hs = this.hastane[this.ambK % this.hastane.length];
      const evler = this.houses.filter((h) => !h.dep && h.b.color === hs.color), ev = evler.length ? evler[this.ambK % evler.length] : this.houses[this.ambK % this.houses.length];
      const bn = ev && this.net.bNodes.find((n) => n.bld === ev.b);
      if (!bn || !bn.out || this.cars.some((c) => c.seg === bn.out && c.s < CARP.L + 0.8)) return;
      const r = this.routeFor(bn.out, hs.color, false, hs);
      if (!r) return;
      this.ambT = this.level.amb.every || 26; this.ambK++;
      const g = arac(KUR.amb()); this.scene.add(g);
      let yol = 0; for (const sg of r.segs) yol += sg.len;
      const c = { id: uid++, color: hs.color, house: null, target: hs, amb: true, t0: this.t, limit: (yol / (CARP.v0 * 1.15)) * 2.0 + 8, g, segs: r.segs, idx: 0, seg: r.segs[0], s: 0, v: 0.8, L: 1.6 * SC, P: CARP, still: 0, appear: 0.0001, fade: 0 };
      g.scale.setScalar(SC * 0.3);
      this.cars.push(c); this.place(c);
      if (this.game.onAmb) this.game.onAmb(c);
    }
    makeCar(h, r, tgt, yolcu) {
      const col = LV.COLORS[h.b.color];
      const bus = yolcu ? true : this.rnd() < 0.12;
      const g = arac(bus ? KUR.bus(col.hex) : KUR.car(col.hex));
      const isBus = g.userData.L > 2;
      g.scale.setScalar(SC);
      this.scene.add(g);
      const c = { id: uid++, color: h.b.color, house: h, target: tgt || null, yolcu: yolcu || 1, g, segs: r.segs, idx: 0, seg: r.segs[0], s: 0, v: 0.6, L: isBus ? 3.3 * SC : CARP.L, P: isBus ? Object.assign({}, CARP, { v0: 2.3, a: 1.8 }) : CARP, still: 0, appear: 0.0001, fade: 0 };
      g.scale.setScalar(SC * 0.3);
      this.cars.push(c); this.stats.launched++;
      this.place(c);
      return c;
    }
    // tren (lokomotif + vagonlar) ya da uçak
    makeVeh(h, r, color) {
      const col = LV.COLORS[color] || { hex: 0x7a8794 };
      const c = { id: uid++, color, house: h, dep: h.dep, segs: r.segs, idx: 0, seg: r.segs[0], s: 0, v: 0.5, still: 0, appear: 0.0001, fade: 0, odo: 0, tailQ: [] };
      if (this.mode === 'rail') {
        const dst = this.level.blds.find((b) => b.kind === 'dest' && b.color === color);
        const freight = dst && dst.type === 'maden';
        const us = [{ g: arac(KUR.loco(col.hex)), len: 1.2 }];
        for (let i = 0; i < 2; i++) us.push(freight ? { g: arac(KUR.hopper()), len: 1.0 } : { g: arac(KUR.coach(col.hex)), len: 1.0 });
        let off = 0;
        for (const u of us) { u.off = off; u.len *= TS; off += u.len + 0.1 * TS; this.scene.add(u.g); }
        c.units = us; c.sc = TS; c.L = off; c.P = VEH.rail; c.long = true;
      } else {
        const g = arac(KUR.lplane(color)); g.userData.gear.visible = true; g.userData.landing.material.opacity = 0;
        g.scale.setScalar(UO); this.scene.add(g); // havuzdan gelen model küçülerek çıkmış olabilir
        c.g = g; c.sc = UO; c.L = 2.05 * PS; c.P = VEH.air; c.long = true; c.yOff = U_YOFF;
        // uçak belirmez: pist çıkışında bekleyen (inmiş) uçağın ya da kapıdaki uçağın yerinden aynı boyda yola çıkar.
        // Yolun ilk ve son 1,4 m'sinde şerit yerine bina girişinin ortasına doğru kayar (park yeriyle aynı nokta).
        const b = h.b, son = r.segs[r.segs.length - 1].to;
        c.e0 = { x: b.ex, z: b.ez, yaw: yonAci(b.ux, b.uz) };
        if (son && son.bld) c.e1 = { x: son.bld.ex, z: son.bld.ez, yaw: yonAci(-son.bld.ux, -son.bld.uz) };
        if (h.bekleyen && h.bekleyen.length) { const f = h.bekleyen.shift(); this.fxSil(f); }
        c.appear = 0;
        this.cars.push(c); this.stats.launched++;
        this.place(c);
        return c;
      }
      this.setScale(c, 0.3);
      this.cars.push(c); this.stats.launched++;
      this.place(c);
      return c;
    }
    setScale(c, f) { if (c.units) c.units.forEach((u) => u.g.scale.setScalar(c.sc * f)); else c.g.scale.setScalar((c.sc || SC) * f); }
    vehOut(c) { if (c.units) c.units.forEach((u) => { this.scene.remove(u.g); RA.havuz.birak(u.g); }); else { this.scene.remove(c.g); RA.havuz.birak(c.g); } }
    // pist uçakları ve hattan geçen trenler de havuza döner
    trainOut(tr) { if (tr.units.havuz) { tr.units.forEach((u) => this.scene.remove(u.g)); RA.havuz.birak(tr.units); } else tr.units.forEach((u) => { this.scene.remove(u.g); RA.havuz.birak(u.g); }); }
    // baştan geriye d metre: araç rotası boyunca (rota başından önceyse ilk parçanın gerisine uzatılır)
    posBack(c, d, out) {
      let s = c.s - d, k = c.idx;
      while (s < 0 && k > 0) { k--; s += c.segs[k].len; }
      const sg = c.segs[k];
      if (s < 0) { const P0 = sg.path.at(0), T0 = sg.path.tan(0); out.x = P0.x + T0.x * s; out.z = P0.z + T0.z * s; out.y = sg.y(0); return out; }
      s = Math.min(s, sg.len); sg.path.at(s, out); out.y = sg.y(s); return out;
    }
    dropCar(c, back) {
      if (back && c.house) c.house.pending += c.yolcu || 1;
      if (c.amb) this.stats.ambLate++; // yolda kalan ambulans geç kalmış sayılır
      this.release(c);
      this.vehOut(c);
      const i = this.cars.indexOf(c); if (i >= 0) this.cars.splice(i, 1);
    }

    /* ---------- kavşak ışıkları (yapay zekâ): bekleyen araç sayısına göre ---------- */
    phaseOf(ctl, t) { const e = t.inL.e.id; return ctl.n.phases.findIndex((p) => p.includes(e)); }
    // Yeşil yöne yakın araç kalmayınca (en az 4 sn yeşilden sonra) ya da en çok 12 sn sonra bekleyen yöne geçer.
    updateSignals(dt) {
      const near = new Map(), close = new Map();
      for (const c of this.cars) {
        if (c.fade || c.seg.kind !== 'lane') continue;
        const nx = c.segs[c.idx + 1];
        if (!nx || nx.kind !== 'turn' || !nx.node.ctl) continue;
        const rem = c.seg.len - c.s; if (rem > 8) continue;
        const ctl = nx.node.ctl, ph = this.phaseOf(ctl, nx);
        if (!near.has(ctl)) { near.set(ctl, []); close.set(ctl, []); }
        near.get(ctl)[ph] = (near.get(ctl)[ph] || 0) + 1;
        if (rem < 4.5) close.get(ctl)[ph] = (close.get(ctl)[ph] || 0) + 1;
      }
      // ambulans yaklaşınca ışık onun yönüne yeşil yakar (başka yöne geçmez)
      const ambPh = new Map();
      for (const c of this.cars) {
        if (!c.amb || c.fade || c.seg.kind !== 'lane') continue;
        const nx = c.segs[c.idx + 1];
        if (nx && nx.kind === 'turn' && nx.node.ctl && c.seg.len - c.s < 9) ambPh.set(nx.node.ctl, this.phaseOf(nx.node.ctl, nx));
      }
      for (const ctl of this.ctl.values()) {
        const dem = near.get(ctl) || [], cl = close.get(ctl) || [];
        ctl.dem = dem;
        const P = ctl.n.phases.length;
        if (ambPh.has(ctl)) {
          const ph = ambPh.get(ctl);
          if (ctl.clearing) { ctl.next = ph; ctl.amber -= dt; if (ctl.amber <= 0 && !this.cars.some((c) => c.seg.kind === 'turn' && c.seg.node === ctl.n && this.phaseOf(ctl, c.seg) === ctl.cur)) { ctl.cur = ph; ctl.clearing = false; ctl.tg = 0; } }
          else if (ctl.cur !== ph) { ctl.next = ph; ctl.clearing = true; ctl.amber = 0.5; }
          else ctl.tg += dt;
          continue;
        }
        if (ctl.clearing) {
          // önceki evrenin araçları kavşaktan çıkınca yeni evre yeşil
          const busy = this.cars.some((c) => c.seg.kind === 'turn' && c.seg.node === ctl.n && this.phaseOf(ctl, c.seg) === ctl.cur);
          ctl.amber -= dt;
          if (!busy && ctl.amber <= 0) { ctl.cur = ctl.next; ctl.clearing = false; ctl.tg = 0; }
          continue;
        }
        ctl.tg += dt;
        let best = -1, bv = 0;
        for (let k = 1; k < P; k++) { const q = (ctl.cur + k) % P; if ((dem[q] || 0) > bv) { bv = dem[q]; best = q; } }
        if (best < 0) continue;
        const gapOut = !(cl[ctl.cur] > 0) && ctl.tg > 2;
        // oyuncunun seçtiği öncelik: öncelikli yön uzun (en çok 22 sn), öbürü kısa (en çok 6 sn) yeşil; öncelikli yönde
        // bekleyen varsa öbür yön 3 sn'den sonra ona bırakır
        const fav = ctl.n.oncelik, ozel = fav != null && fav >= 0;
        const minG = !ozel ? 4 : ctl.cur === fav ? 7 : 2.5, maxG = !ozel ? 12 : ctl.cur === fav ? 22 : 6;
        if (ozel && ctl.cur !== fav && (dem[fav] || 0) > 0 && ctl.tg > 3) { ctl.next = fav; ctl.clearing = true; ctl.amber = 0.7; continue; }
        if ((gapOut && ctl.tg > (dem[ctl.cur] ? minG : 1)) || ctl.tg > maxG) { ctl.next = best; ctl.clearing = true; ctl.amber = 0.7; }
      }
    }
    green(ctl, t) { return !ctl.clearing && this.phaseOf(ctl, t) === ctl.cur; }

    /* ---------- trenler ve hemzemin geçitler ---------- */
    updateTrains(dt) {
      const net = this.net;
      (this.level.rails || []).forEach((r, k) => {
        const st = this.railT[k];
        st.t -= dt;
        if (st.t <= 0) {
          st.t = r.every || 10;
          const rail = net.rails[k];
          const path = new RA.Path(rail.pts);
          const dir = st.dir; st.dir = -st.dir;
          if (r.runway) {
            // pist trafiği: sırayla iniş ve kalkış (bekleme çizgisindeki uçaklar bunu bekler)
            const pc = RA.pick([0xd8432f, 0x2f7fe0, 0x22a45a, 0x9050d8, 0x34495e], this.rnd);
            const pl = arac(KUR.plane(pc)); pl.scale.setScalar(UO); this.scene.add(pl);
            const land = (st.n = (st.n || 0) + 1) % 2 === 1;
            this.trains.push({ k, dir, path, s: -1, len: 1.3, units: [{ g: pl, off: 0.65 / 0.85, len: 1.3 }], runway: true, land, v: 6.5 });
          } else {
            const units = arac(KUR.tren(r.kind || 'passenger', r.cars || 3, k * 31 + Math.floor(this.t)));
            let off = 0; units.forEach((u) => { u.off = off + u.len / 2; off += u.len + 0.12; u.g.scale.setScalar(0.85); u.g.visible = true; this.scene.add(u.g); });
            this.trains.push({ k, dir, path, s: -1, len: off * 0.85, units });
          }
        }
      });
      for (const tr of [...this.trains]) {
        if (tr.runway) {
          tr.s += tr.v * dt;
          const L = tr.path.length, g = tr.units[0].g, F = {}, R = {};
          const at = (d, out) => { tr.path.at(RA.clamp(tr.dir > 0 ? d : L - d, 0, L), out); return out; };
          at(tr.s, F); at(tr.s - 0.6, R);
          // iniş: tahtaya alçalarak girer; kalkış: pistin sonuna doğru yükselir
          const alt = (d) => (tr.land ? Math.max(0, (3.5 - d) * 0.28) : Math.max(0, (d - (L - 9)) * 0.26));
          const y = alt(tr.s);
          g.position.set(F.x, y + U_YOFF + 0.02, F.z);
          // burun: inişte havadayken hafif yukarıda, kalkışta tekerlek kesilmeden önce kalkar
          const pitch = tr.land ? (y > 0 ? (y < 0.5 ? 0.13 : 0.07) : 0) : y > 0 ? 0.2 : tr.s > L - 10.5 ? 0.12 : 0;
          g.rotation.set(0, -Math.atan2(F.z - R.z, F.x - R.x), pitch);
          if (tr.land && y <= 0 && !tr.indi) { tr.indi = true; if (g.visible) this.duman(F.x, F.z, (F.x - R.x) / 0.6, (F.z - R.z) / 0.6); }
          g.userData.gear.visible = y < 0.8; g.userData.landing.material.opacity = 0.9;
          g.visible = Math.abs(F.x) < LV.C.W / 2 + 0.6 && Math.abs(F.z) < LV.C.D / 2 + 0.6;
          if (tr.s - tr.len > L + 2) { this.trainOut(tr); this.trains.splice(this.trains.indexOf(tr), 1); }
          continue;
        }
        tr.s += TRAIN_V * dt;
        const railY = net.railY[tr.k];
        const L = tr.path.length;
        const F = {}, R = {};
        const pos = (d, out) => { const s = tr.dir > 0 ? d : L - d; tr.path.at(s, out); out.y = railY(RA.clamp(s, 0, L)); return out; };
        let vis = false;
        tr.units.forEach((u) => {
          const c = tr.s - u.off * 0.85, hh = (u.len / 2 - 0.26) * 0.85;
          pos(c + hh, F); pos(c - hh, R);
          const x = (F.x + R.x) / 2, z = (F.z + R.z) / 2;
          u.g.position.set(x, (F.y + R.y) / 2 + 0.06, z);
          u.g.rotation.set(0, -Math.atan2(F.z - R.z, F.x - R.x), Math.atan2(F.y - R.y, Math.hypot(F.x - R.x, F.z - R.z)));
          u.g.visible = Math.abs(x) < LV.C.W / 2 + 0.3 && Math.abs(z) < LV.C.D / 2 + 0.3;
          if (u.g.visible) vis = true;
          if (u.g.userData.wheels) u.g.userData.wheels.forEach((w) => (w.rotation.y -= TRAIN_V * dt * 3));
        });
        if (tr.s - tr.len > L + 2) { this.trainOut(tr); this.trains.splice(this.trains.indexOf(tr), 1); }
      }
      // geçit: tren yaklaşırken kapanır, geçince açılır
      for (const g of net.gates) {
        const gs = this.gateSt.get(g.key);
        const L = net.rails[g.rail].len;
        let closed = false;
        for (const tr of this.trains) {
          if (tr.k !== g.rail) continue;
          const sg = tr.dir > 0 ? g.sr : L - g.sr;
          if (tr.runway ? tr.s > sg - 13 && tr.s - tr.len < sg + 2.4 : tr.s > sg - WARN && tr.s - tr.len < sg + 1.4) closed = true;
        }
        gs.closed = closed;
        gs.arm = RA.clamp(gs.arm + (closed ? dt * 1.6 : -dt * 1.2), 0, 1);
      }
    }

    /* ---------- havalimanı: iniş ve kalkış gösterisi (yalnız görüntü) ---------- */
    runwayNear(x, z) {
      let best = null;
      (this.net.rails || []).forEach((r) => { if (!r.def.runway) return; const q = LV.geo.nearest(r, x, z); if (!best || q.d < best.q.d) best = { r, q }; });
      return best;
    }
    // gösteri nesnesini sahneden kaldır (havuz modeli havuza döner; kendi duman sprite'ı atılır)
    fxAt(f) { if (!f.g) return; this.scene.remove(f.g); if (f.own) f.g.material.dispose(); else RA.havuz.birak(f.g); }
    fxSil(f) { const i = this.fx.indexOf(f); if (i >= 0) this.fx.splice(i, 1); this.fxAt(f); }
    // iniş anında tekerlek dumanı (tarayıcısız testlerde yok)
    duman(x, z, gx, gz) {
      if (!LV.tex || !LV.tex.duman || typeof document === 'undefined') return;
      for (const sg of [-1, 1]) {
        const sp = new T.Sprite(new T.SpriteMaterial({ map: LV.tex.duman(), transparent: true, depthWrite: false, opacity: 0.8 }));
        const x0 = x - gz * sg * 0.12, z0 = z + gx * sg * 0.12; sp.position.set(x0, 0.12, z0); sp.renderOrder = 8; this.scene.add(sp);
        this.fx.push({ g: sp, own: true, t: 0, step: (f) => {
          const k = f.t / 0.9; sp.scale.setScalar(0.25 + k * 0.75); sp.material.opacity = 0.8 * (1 - k);
          sp.position.set(x0 - gx * f.t * 0.6, 0.12 + f.t * 0.15, z0 - gz * f.t * 0.6);
          return f.t < 0.9;
        } });
      }
    }
    // iniş (oyun zamanlaması): LAND saniye sonra uçak pist çıkışında sıraya girer (bekleyen sayısı artar)
    landFx(h) {
      const done = () => { h.landing--; h.pending++; };
      if (!this.runwayNear(h.b.x, h.b.z)) { done(); return; }
      this.fx.push({ g: null, t: 0, dur: LAND, step: (f) => { if (f.t >= f.dur) { done(); return false; } return true; } });
    }
    // İniş gösterisi: uçak tahtanın dışından pistin uzak ucuna alçalır, burnu hafif yukarıda yere değer (tekerlek
    // dumanı), pistte yavaşlar, pist çıkışından kıvrılıp iniş noktasının (bina girişi) önünde durur; sure saniye içinde
    // varır. Bekleyen ikinci uçak bir uçak boyu geride sıraya girer; daha fazlası görünmez. Taksi eden uçak sıradaki
    // ilk uçağın yerinden yola çıkar (makeVeh).
    inisGorsel(h, sure) {
      const b = h.b, rn = this.runwayNear(b.x, b.z); if (!rn) return;
      if (!h.bekleyen) h.bekleyen = [];
      const path = new RA.Path(rn.r.pts), L = path.length, sEx = rn.q.s, dir = sEx > L / 2 ? 1 : -1, R = 1.3;
      // renk: bu uçağın kalkış sırası (önce inenler önce taksiye çıkar)
      const cols = b.colors || [], ck = cols.length ? cols[(h.k + h.pending + h.landing) % cols.length] : null;
      const g = arac(KUR.lplane(ck)); g.userData.gear.visible = true; g.userData.landing.material.opacity = 0.9;
      g.scale.setScalar(UO); g.visible = false; this.scene.add(g);
      // pist çıkışı: pistte dönüş başı → köşe → pist dışı, sonra düz bina girişine
      const Q = path.at(sEx), T0 = path.tan(sEx), Tx = T0.x * dir, Tz = T0.z * dir, E = { x: b.ex, z: b.ez };
      let ux = E.x - Q.x, uz = E.z - Q.z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
      const sB0 = sEx - dir * R, B0 = path.at(sB0), C2 = { x: Q.x + ux * R, z: Q.z + uz * R };
      const cik = new RA.Path(bezier(B0, Q, C2, 10).concat(ul > R + 0.05 ? [E] : []));
      // A: yaklaşma ve pistte yavaşlama (tahtanın 2,8 m dışından dönüş başına, 3,5 m/sn'ye), B: çıkış yolunda sıradaki
      // yerine (2,4 m/sn² frenle). A'nın süresi B'nin tahmini süresine göre: uçak tam zamanında varır.
      const VB = 3.5, FB = 2.4, sStart = dir > 0 ? -2.0 : L + 2.0, D = Math.abs(sB0 - sStart), tdU = D - Math.min(7.5, D * 0.55);
      const TB = Math.max(0, cik.length - (VB * VB) / (2 * FB)) / VB + VB / FB;
      const TA = Math.min(RA.clamp(sure - TB, 1.2, Math.max(1.9, (2 * D) / 17.5)), (2 * D) / (2 * VB)), vA = (2 * D) / TA - VB;
      const yer = U_YOFF + 0.02;
      const f = { g, t: 0, keep: true, faz: 0, u: 0, v: VB, step: (f, dt) => {
        if (f.faz === 0) {
          const t = Math.min(f.t, TA), u = vA * t - ((vA - VB) * t * t) / (2 * TA), P = path.at(sStart + dir * u);
          const dd = Math.max(0, tdU - u), alt = (0.2 * dd * dd) / (dd + 0.8);
          const pitch = dd > 1.6 ? 0.06 : dd > 0 ? 0.06 + 0.07 * (1 - dd / 1.6) : 0.13 * Math.max(0, 1 - (u - tdU) / 2.2);
          if (dd <= 0 && !f.dumanOldu) { f.dumanOldu = true; this.duman(P.x, P.z, Tx, Tz); }
          g.position.set(P.x, yer + alt, P.z); g.rotation.set(0, yonAci(Tx, Tz), pitch);
          g.visible = Math.abs(P.x) < LV.C.W / 2 + 2.5 && Math.abs(P.z) < LV.C.D / 2 + 2.5;
          if (f.t >= TA) { f.faz = 1; f.u = 0; f.v = VB; g.userData.landing.material.opacity = 0; }
          return true;
        }
        // sıradaki yer: ilk uçak girişte, ikincisi 1,8 m geride; daha gerisi görünmez (ikincinin yerinde bekler)
        const sira = h.bekleyen.indexOf(f), hedef = cik.length - Math.min(1, Math.max(0, sira)) * 1.8, kalan = hedef - f.u;
        const vh = Math.min(VB, Math.sqrt(Math.max(0, 2 * FB * kalan)));
        f.v = kalan <= 0.005 ? 0 : Math.max(Math.min(vh, f.v + 2.5 * dt), Math.min(0.25, kalan / Math.max(dt, 1e-3)));
        f.u = Math.min(hedef, f.u + f.v * dt);
        const P = cik.at(f.u), A = cik.at(Math.max(0, f.u - 0.12)), B = cik.at(Math.min(cik.length, f.u + 0.12));
        g.position.set(P.x, yer, P.z); g.rotation.set(0, yonAci(B.x - A.x, B.z - A.z), 0);
        g.visible = sira <= 1;
        return true;
      } };
      h.bekleyen.push(f); this.fx.push(f);
    }
    // Kalkış: kalkış noktasına varan uçak (aynı yer ve yönden) piste kıvrılır, hizalanır, hızlanır, burnunu kaldırıp
    // havalanır; tekerlekler toplanır, tahtanın dışına tırmanır.
    takeoffFx(dn, color, c) {
      if (!dn) return;
      const rn = this.runwayNear(dn.x, dn.z); if (!rn) return;
      const path = new RA.Path(rn.r.pts), L = path.length, s0 = rn.q.s, dir = s0 < L / 2 ? 1 : -1, R = 1.3;
      const g = arac(KUR.lplane(color)); g.scale.setScalar(UO); g.userData.gear.visible = true; g.userData.landing.material.opacity = 0.9; this.scene.add(g);
      const p0 = c && c.g ? { x: c.g.position.x, z: c.g.position.z } : { x: dn.x, z: dn.z };
      const Q = path.at(s0), T0 = path.tan(s0), Tx = T0.x * dir, Tz = T0.z * dir, C2 = { x: Q.x + Tx * R, z: Q.z + Tz * R };
      const giris = new RA.Path(bezier(p0, Q, C2, 12)), v0 = RA.clamp(c ? c.v : 1.2, 0.6, 2.3), T1 = (2 * giris.length) / (v0 + 1.0);
      const yer = U_YOFF + 0.02, sC = s0 + dir * R;
      this.fx.push({ g, t: 0, step: (f) => {
        if (f.t < T1) {
          const t = f.t, u = v0 * t + ((1.0 - v0) * t * t) / (2 * T1), P = giris.at(u), A = giris.at(Math.max(0, u - 0.12)), B = giris.at(Math.min(giris.length, u + 0.12));
          g.position.set(P.x, yer, P.z); g.rotation.set(0, yonAci(B.x - A.x, B.z - A.z), 0); g.visible = true;
          return true;
        }
        const t = f.t - T1, u = 1.0 * t + 1.3 * t * t, P = path.at(sC + dir * u), alt = Math.max(0, (u - 8.5) * 0.25);
        const pitch = u < 7 ? 0 : u < 8.5 ? 0.14 * ((u - 7) / 1.5) : Math.min(0.2, 0.14 + (u - 8.5) * 0.02);
        g.position.set(P.x, yer + alt, P.z); g.rotation.set(0, yonAci(Tx, Tz), pitch);
        g.userData.gear.visible = alt < 0.5;
        g.visible = Math.abs(P.x) < LV.C.W / 2 + 2.5 && Math.abs(P.z) < LV.C.D / 2 + 2.5;
        return t < 7 && (g.visible || u < 6);
      } });
    }
    updateFx(dt) {
      for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; if (!f.step(f, dt)) { this.fx.splice(i, 1); this.fxAt(f); } }
    }

    /* ---------- araçlar ---------- */
    // Kavşağa giriş: ışıklı kavşakta (4+ kol) yeşil gerekir; yolunu kesen dönüşte araç varsa ya da o yönden
    // daha önce gelip bekleyen varsa girilmez (önce gelen önce geçer); çıkışta yer yoksa kavşak tıkanmaz.
    canEnter(c, t, bk) {
      const n = t.node;
      if (n.ctl && !this.green(n.ctl, t)) return false;
      // döner kavşak girişi: halkada girişe yaklaşan araç varsa yol ver (halkadaki önceliklidir)
      if (n.kind === 're' && t === n.entry && !c.amb && this.ringBusy(n, c, bk)) return false;
      // otoyol bağlantısı: yan yoldan gelen, otoyolda yaklaşan ve yolunu kesecek araç varsa bekler
      const otoyolda = (q) => !!(q.seg && q.seg.e && q.seg.e.st && q.seg.e.st.hw);
      if (n.otoyol && !otoyolda(c) && !c.amb) {
        for (const l of n.hwIn || (n.hwIn = this.net.lanes.filter((q) => q.to === n && q.e.st && q.e.st.hw))) for (const o of bk.get(l) || []) {
          if (o.fade || l.len - o.s > 4.2) continue;
          const ot = o.segs[o.idx + 1];
          if (ot && (t.conf.includes(ot) || ot.outL === t.outL)) return false;
        }
      }
      for (const [o, ot] of n.resv) if (o !== c && t.conf.includes(ot)) return false;
      if (n.kind === 'j' || n.kind === 're') {
        for (const o of this.waitAt.get(n) || []) {
          if (o === c || !o.arrive) continue;
          const ot = o.segs[o.idx + 1];
          if (!t.conf.includes(ot)) continue;
          if (n.ctl && !this.green(n.ctl, ot)) continue;
          if (o.amb && !c.amb) return false; // ambulansa yol ver
          if (c.amb || n.kind === 're') continue;
          if (n.otoyol) { const ch = otoyolda(c), oh = otoyolda(o); if (oh && !ch) return false; if (ch && !oh) continue; }
          const ca = c.arrive != null ? c.arrive : this.t;
          if (o.arrive < ca - 0.01 || (Math.abs(o.arrive - ca) <= 0.01 && o.id < c.id)) return false;
        }
      }
      const out = bk.get(t.outL) || [];
      for (const o of out) if (o.s - o.L < c.L + 0.4) return false;
      return true;
    }
    // halkada bu girişin önüne gelmek üzere olan araç var mı? (kısa yayda, önceki çıkıştan geçen ya da ona yaklaşan)
    ringBusy(n, c, bk) {
      for (const o of bk.get(n.ringIn) || []) if (o !== c && !o.fade) return true;
      if (n.prevCont) for (const o of bk.get(n.prevCont) || []) if (o !== c && !o.fade) return true;
      for (const o of bk.get(n.prevArc) || []) if (o !== c && !o.fade && n.prevArc.len - o.s < 1.1 && o.segs[o.idx + 1] === n.prevCont) return true;
      return false;
    }
    release(c) {
      if (c.resNode) { c.resNode.resv.delete(c); c.resNode = null; }
      if (c.tailQ) { for (const q of c.tailQ) q.node.resv.delete(c); c.tailQ = []; }
    }
    updateCars(dt) {
      const bk = new Map();
      for (const c of this.cars) { if (!bk.has(c.seg)) bk.set(c.seg, []); bk.get(c.seg).push(c); }
      // kavşak ağzında bekleyenler (geliş sırası için)
      this.waitAt = new Map();
      for (const c of this.cars) {
        if (c.fade || c.seg.kind !== 'lane') continue;
        const nx = c.segs[c.idx + 1];
        if (!nx || nx.kind !== 'turn' || c.seg.len - c.s > 1.4) { c.arrive = null; continue; }
        if (c.arrive == null) c.arrive = this.t;
        if (!this.waitAt.has(nx.node)) this.waitAt.set(nx.node, []);
        this.waitAt.get(nx.node).push(c);
      }
      for (let n = this.cars.length - 1; n >= 0; n--) {
        const c = this.cars[n];
        if (c.fade) { c.fade += dt; this.setScale(c, Math.max(0.01, 1 - c.fade / 0.35)); if (c.fade > 0.35) { this.vehOut(c); this.cars.splice(n, 1); } continue; }
        if (c.appear) { c.appear += dt; this.setScale(c, Math.min(1, 0.3 + c.appear * 2)); if (c.appear > 0.35) { c.appear = 0; this.setScale(c, 1); } }
        const P = c.P;
        let gap = 1e9, dv = 0;
        const rem = c.seg.len - c.s;
        for (const o of bk.get(c.seg) || []) if (o !== c && !o.fade && o.s > c.s) { const g2 = o.s - o.L - c.s; if (g2 < gap) { gap = g2; dv = c.v - o.v; } }
        // ileriki parçalardaki araçlar
        let acc = rem;
        for (let k = c.idx + 1; k < c.segs.length && acc < 7; k++) {
          const sg = c.segs[k];
          for (const o of bk.get(sg) || []) if (!o.fade) { const g2 = acc + o.s - o.L; if (g2 < gap) { gap = g2; dv = c.v - o.v; } }
          acc += sg.len;
        }
        // kavşağa giriş izni
        const nx = c.segs[c.idx + 1];
        if (nx && nx.kind === 'turn' && rem < 3 && !c.cleared) {
          if (this.canEnter(c, nx, bk)) { if (rem < 0.7) { c.cleared = true; nx.node.resv.set(c, nx); c.resNode = nx.node; } }
          else { const g2 = rem - 0.12; if (g2 < gap) { gap = Math.max(0.001, g2); dv = c.v; } }
        }
        // hemzemin geçit: bariyer kapalıysa ya da karşıda yer yoksa geçide girme
        if (c.seg.kind === 'lane') for (const gt of c.seg.gates) {
          const hold = gt.g.hold || 1.0;
          const d = gt.s - hold - c.s; if (d < -0.3 || d > 6) continue;
          const gs = this.gateSt.get(gt.g.key);
          let block = gs && (gs.closed || gs.arm > 0.05);
          if (!block) { for (const o of bk.get(c.seg) || []) if (o !== c && o.s > gt.s && o.s - o.L < gt.s + hold + 0.2 + c.L) block = true; }
          if (block && d > -0.05) { const g2 = Math.max(0.001, d); if (g2 < gap) { gap = g2; dv = c.v; } }
        }
        // otoyol: daha hızlı, daha çabuk hızlanır ve araçlar birbirini daha yakından izler (aynı yol daha çok araç taşır)
        const hk = c.seg.vk > 1, H = this.hk, T = (hk ? P.T * 0.55 : P.T) * H.T, ac = (hk ? P.a * 1.6 : P.a) * H.a;
        const sStar = P.s0 + Math.max(0, c.v * T + (c.v * dv) / (2 * Math.sqrt(ac * P.b)));
        const v0 = P.v0 * (c.seg.vk || 1) * (c.amb ? 1.15 : 1) * H.v; // ambulans biraz daha hızlı; yağmurda / karda yavaş
        let a = ac * (1 - Math.pow(c.v / v0, 4) - Math.pow(sStar / Math.max(gap, 0.01), 2));
        a = Math.max(a, -9);
        c.v = Math.max(0, c.v + a * dt);
        if (gap < 0.02) c.v = 0;
        c.s += c.v * dt;
        if (c.long) {
          // uzun araç: kuyruğu kavşaktan çıkınca kavşak serbest kalır
          c.odo += c.v * dt;
          while (c.tailQ.length && c.odo >= c.tailQ[0].at) c.tailQ.shift().node.resv.delete(c);
        }
        c.still = c.v < 0.12 ? c.still + dt : 0;
        if (c.v < 0.35 && c.seg.kind === 'lane') this.bekle.set(c.seg, (this.bekle.get(c.seg) || 0) + dt);
        if (c.still > GIVE_UP) { this.stats.giveUp++; this.dropCar(c, true); continue; }
        while (c.s >= c.seg.len) {
          if (c.idx >= c.segs.length - 1) break;
          if (c.seg.kind === 'turn') { // kavşaktan çıktı
            if (c.long) { c.tailQ.push({ node: c.seg.node, at: c.odo - (c.s - c.seg.len) + c.L + 0.1 }); if (c.resNode === c.seg.node) c.resNode = null; }
            else this.release(c);
          }
          c.s -= c.seg.len; c.idx++; c.seg = c.segs[c.idx]; c.cleared = false; c.arrive = null;
        }
        if (c.idx >= c.segs.length - 1 && c.s >= c.seg.len - 0.05) {
          // vardı: iş yerine girip kaybolur (havalimanında: kapıya yanaşır ya da kalkar)
          c.fade = 0.0001; this.release(c);
          if (this.mode === 'air') c.g.visible = false; // kapıdaki uçak ya da kalkış gösterisi aynı yerden devam eder
          const dn = c.seg.to; if (dn && dn.bld) dn.bld.pulse = 1;
          if (c.amb) { const gec = this.t - c.t0 > c.limit; if (gec) this.stats.ambLate++; else this.stats.ambOk++; if (this.game.onAmbVar) this.game.onAmbVar(c, gec); continue; }
          if (this.mode !== 'air' || c.dep) { this.stats.delivered += c.yolcu || 1; if (this.level.para) this.stats.kazanc = (this.stats.kazanc || 0) + this.level.para.gelir * (c.yolcu || 1); } // otobüs birden çok kişi taşır; para bölümünde kazanç
          if (this.mode === 'air') {
            if (c.dep) this.takeoffFx(dn, c.color, c);
            else { const gh = this.houses.find((q) => q.b === (dn && dn.bld)); if (gh) gh.queue.push(this.t + LvSim.kapiSure(this.level)); }
          }
          this.game.onDeliver(c);
          continue;
        }
        this.place(c);
      }
    }
    place(c) {
      if (c.units) {
        const F = this._F || (this._F = {}), R = this._R || (this._R = {});
        for (const u of c.units) {
          this.posBack(c, u.off + u.len * 0.18, F); this.posBack(c, u.off + u.len * 0.82, R);
          u.g.position.set((F.x + R.x) / 2, (F.y + R.y) / 2 + 0.02, (F.z + R.z) / 2);
          u.g.rotation.set(0, -Math.atan2(F.z - R.z, F.x - R.x), Math.atan2(F.y - R.y, Math.hypot(F.x - R.x, F.z - R.z)));
          if (u.g.userData.wheels) u.g.userData.wheels.forEach((w) => (w.rotation.y -= c.v * 0.05));
        }
        return;
      }
      const seg = c.seg, s = Math.min(c.s, seg.len);
      if (c.e0 || c.e1) { this.placeUcak(c, seg, s); return; }
      const P = seg.path.at(s), Tn = seg.path.tan(s);
      const y = seg.y(s);
      const yb = seg.y(Math.max(0, s - 0.5)), yf = seg.y(Math.min(seg.len, s + 0.5));
      c.g.position.set(P.x, y + 0.02 + (c.yOff || 0), P.z);
      c.g.rotation.set(0, -Math.atan2(Tn.z, Tn.x), Math.atan2(yf - yb, 1));
      if (c.amb && c.g.userData.isik) { const on = (this.t * 5) % 2 < 1; c.g.userData.isik[0].visible = on; c.g.userData.isik[1].visible = !on; }
    }

    // taksi eden uçak: rotanın başında ve sonunda bina girişinin ortasına kayar (kapıdaki / pist çıkışındaki uçakla aynı yer)
    placeUcak(c, seg, s) {
      const ilk = c.idx === 0 && c.e0, son = c.idx === c.segs.length - 1 && c.e1;
      const Ls = Math.min(1.4, seg.len * 0.8), P0 = ilk && seg.path.at(0), P1 = son && seg.path.at(seg.len);
      const pos = (q, out) => {
        q = RA.clamp(q, 0, seg.len); seg.path.at(q, out);
        if (ilk && q < Ls) { const k = 1 - RA.smooth(q / Ls); out.x += (c.e0.x - P0.x) * k; out.z += (c.e0.z - P0.z) * k; }
        if (son && seg.len - q < Ls) { const k = 1 - RA.smooth((seg.len - q) / Ls); out.x += (c.e1.x - P1.x) * k; out.z += (c.e1.z - P1.z) * k; }
        return out;
      };
      const P = pos(s, this._PA || (this._PA = { x: 0, z: 0 })), A = pos(s - 0.12, this._PB || (this._PB = { x: 0, z: 0 })), B = pos(s + 0.12, this._PC || (this._PC = { x: 0, z: 0 }));
      let yaw = yonAci(B.x - A.x, B.z - A.z);
      if (ilk && s < Ls) yaw = c.e0.yaw + aciFark(c.e0.yaw, yaw) * RA.smooth(s / Ls);
      if (son && seg.len - s < Ls) yaw = yaw + aciFark(yaw, c.e1.yaw) * (1 - RA.smooth((seg.len - s) / Ls));
      const y = seg.y(s), yb = seg.y(Math.max(0, s - 0.5)), yf = seg.y(Math.min(seg.len, s + 0.5));
      c.g.position.set(P.x, y + 0.02 + c.yOff, P.z);
      c.g.rotation.set(0, yaw, Math.atan2(yf - yb, 1));
    }
    checkEnd() {
      if (this.stats.delivered >= this.level.goal) { this.ended = 'win'; this.game.onEnd('win'); return; }
      const h = this.houses.find((q) => q.pending >= PENDING_CAP);
      if (h) { this.ended = 'lose'; this.game.onEnd('lose', h); }
    }
  }
  LvSim.PENDING_CAP = PENDING_CAP;
  // kapıda kalış: yolcu inip biner; yanaşma, geri itme ve dönüş bu sürenin içinde gösterilir (lv-view.js)
  LvSim.kapiSure = (level) => (level && level.dwell) || 2.5;
  // bölüm görevleri: ölçüm (oyun ve test/gorev-uret.cjs aynı ölçüyü kullanır) ve denetim
  LV.gorevOlc = (net, sim) => ({ sure: Math.round(sim.t * 10) / 10, kavsak: net.nodes.filter((n) => n.kind === 'j').length, gecis: (net.usage.bridges || 0) + (net.usage.tunnels || 0), peak: sim.stats.peak, len: Math.round(net.usage.len * 10) / 10 });
  LV.gorevTamam = (g, o) => (g[0] === 'sure' ? o.sure <= g[1] : g[0] === 'kavsak' ? o.kavsak <= g[1] : g[0] === 'gecis' ? o.gecis <= g[1] : g[0] === 'bekleme' ? o.peak <= g[1] : g[0] === 'asfalt' ? o.len <= g[1] : false);
  LV.Sim = LvSim;
})();

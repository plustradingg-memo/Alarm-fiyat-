/* RAY ARASI — Atölye: ızgaradan 3B maket (statik sahne + ışık/sinyal/bariyer nesneleri) */
(function () {
  'use strict';
  const RA = window.RA;
  const WS = RA.WS;
  const T = THREE;
  const M = RA.M;
  const { DV, OPP, BIT, FAMILY } = WS;
  const S = WS.S;
  const GH = 1.5;          // zemin kalınlığı (alt geçitler için)
  const TW = 1.72;         // yarma genişliği
  const W = { road: 1.5, rail: 1.5, taxi: 1.25, runway: 1.8 }; // ray çift hat: iki hat yan yana
  const GAUGE = 0.215;     // ray açıklığının yarısı (ölçekli trenler)
  const LR = WS.LR || 0.36; // çift hat: her hattın eksenden uzaklığı
  const rb = RA.rbox, mesh = RA.mesh;
  // feribot levhası: lacivert kare, beyaz feribot ve dalga
  let iskTx = null;
  function iskeleTex() {
    if (iskTx) return iskTx;
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect ? g.roundRect(4, 4, 88, 88, 18) : g.rect(4, 4, 88, 88); g.fill();
    g.fillStyle = '#1d4e89'; g.beginPath(); g.roundRect ? g.roundRect(10, 10, 76, 76, 14) : g.rect(10, 10, 76, 76); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(18, 52); g.lineTo(78, 52); g.lineTo(70, 64); g.lineTo(26, 64); g.closePath(); g.fill();
    g.fillRect(30, 40, 34, 10); g.fillRect(40, 30, 14, 9);
    g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath();
    for (let x = 16; x <= 80; x += 16) { g.moveTo(x, 74); g.quadraticCurveTo(x + 4, 69, x + 8, 74); g.quadraticCurveTo(x + 12, 79, x + 16, 74); }
    g.stroke();
    iskTx = new T.CanvasTexture(c); iskTx.encoding = T.sRGBEncoding; return iskTx;
  }

  // değişken yükseklikli süpürme: prof(s) -> [[yanal, y], ...]
  function ext(path, s0, s1, step, prof) {
    const n = Math.max(2, Math.ceil((s1 - s0) / step) + 1);
    const pos = [], idx = [];
    const P = {}, Tn = {};
    const samples = [];
    for (let a = 0; a < n; a++) { const s = s0 + ((s1 - s0) * a) / (n - 1); path.at(s, P); path.tan(s, Tn); samples.push({ x: P.x, z: P.z, rx: -Tn.z, rz: Tn.x, pr: prof(s) }); }
    const segs = samples[0].pr.length - 1;
    const g = new T.BufferGeometry();
    let base = 0;
    for (let k = 0; k < segs; k++) {
      for (const sm of samples) {
        const a = sm.pr[k], b = sm.pr[k + 1];
        pos.push(sm.x + sm.rx * a[0], a[1], sm.z + sm.rz * a[0], sm.x + sm.rx * b[0], b[1], sm.z + sm.rz * b[0]);
      }
      for (let a = 1; a < n; a++) { const q = base + (a - 1) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      base += n * 2;
    }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  WS.ext = ext;

  let MAT = null;
  function mats() {
    if (MAT) return MAT;
    MAT = {
      grass: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.grass(), 1, 1), roughness: 0.95 }),
      otoyol: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.asphalt(), 1, 1), color: 0x9a9ea8, roughness: 0.9 }),
      pave: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.sidewalk(), 3, 3), roughness: 0.9 }),
      apron: RA.mat(0xc9c6bd, { roughness: 0.9 }),
      soil: RA.mat(0x8f7a5e, { roughness: 1 }),
      wall: RA.mat(0xb9ad98, { roughness: 0.95 }),
      asphalt: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.asphalt(), 1, 1), roughness: 0.95 }),
      runway: RA.mat(0x34373e, { roughness: 0.9 }),
      concrete: RA.mat(0xb8b5ac, { roughness: 0.85 }),
      deck: RA.mat(0xa9a59b, { roughness: 0.8 }),
      gravel: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.gravel(), 1, 1), roughness: 1 }),
      steel: RA.mat(0x9aa1aa, { roughness: 0.35, metalness: 0.6 }),
      sleeper: RA.mat(0x6b4e3a, { roughness: 0.9 }),
      white: RA.mat(0xf2f2ec, { roughness: 0.6 }),
      yellow: RA.mat(0xf2c230, { roughness: 0.6 }),
      rail: RA.mat(0x3d4249, { roughness: 0.5 }),
      wood: RA.mat(0x9a6b43, { roughness: 0.8 }),
      table: RA.mat(0x3a4a52, { roughness: 1 }),
      platform: RA.mat(0xcfc6b5, { roughness: 0.9 }),
      blueL: RA.glow(0x4a7dff, 1.6), whiteL: RA.glow(0xfff4d6, 1.6), greenL: RA.glow(0x44ff88, 1.6),
    };
    return MAT;
  }

  class Builder {
    constructor(scene) {
      this.scene = scene;
      this.root = null;
      this.dyn = null;
      this.surum = 0;
      this.dispose();
    }
    // her şeyi bırak (parça önbelleği de): sonraki kurulum baştan yapılır
    dispose() {
      if (this.root) { this.scene.remove(this.root); birak(this.root); }
      this.root = null; this.statGrup = null;
      this.parcalar = new Map(); this.kovaMap = new Map(); this.genelNesne = []; this.genelImza = null;
    }
    centerPath(net, i, j, a, b) {
      const C = { x: net.cx(i), z: net.cz(j) };
      const e = (d) => ({ x: C.x + DV[d].x * S / 2, z: C.z + DV[d].z * S / 2 });
      if (b === 'C') return new RA.Path([e(a), C]);
      if (b === OPP[a]) return new RA.Path([e(a), e(b)]);
      const K = { x: C.x + (DV[a].x + DV[b].x) * S / 2, z: C.z + (DV[a].z + DV[b].z) * S / 2 };
      const A = e(a), B = e(b), r = S / 2;
      const a0 = Math.atan2(A.z - K.z, A.x - K.x), a1 = Math.atan2(B.z - K.z, B.x - K.x), da = RA.wrapAngle(a1 - a0);
      const pts = []; for (let t = 0; t <= 16; t++) { const q = a0 + (da * t) / 16; pts.push({ x: K.x + Math.cos(q) * r, z: K.z + Math.sin(q) * r }); }
      return new RA.Path(pts);
    }

    // Otopark binası: çok katlı, çatıda park etmiş arabalar (doluluk), giriş bariyeri, P levhası ve doluluk lambası
    buildLot(root, stat, dyn, net, i, j, k, d, m) {
      const x = net.cx(i), z = net.cz(j);
      const g = new T.Group();
      g.position.set(x - DV[d].x * 0.4, 0, z - DV[d].z * 0.4);
      g.rotation.y = Math.atan2(DV[d].x, DV[d].z); // yerel +z yola bakar
      const place = this.places && this.places.get(i + ',' + j);
      if (place && WS.placeModel) { g.add(WS.placeModel(place.type, i * 31 + j * 7)); stat.add(g); }
      else this.garage(g, stat);
      this.lotDyn(root, dyn, g, i, j, k, d, m, place, stat);
    }
    // feribot iskelesi: kıyıdan denize uzanan beton rıhtım, sarı kenar çizgileri, babalar ve levha
    iskele(root, stat, x, z, d, m) {
      const t = DV[d], L = 1.5, wd = W.road + 0.7, side = { x: -t.z, z: t.x };
      const cx = x + t.x * (S / 2 + L / 2), cz = z + t.z * (S / 2 + L / 2);
      const bx = (a, b) => (t.x ? a : b), bz = (a, b) => (t.x ? b : a);
      stat.add(mesh(rb(bx(L, wd), 0.55, bz(L, wd), 0.04), m.concrete, cx, -0.245, cz));
      stat.add(mesh(new T.BoxGeometry(bx(L, W.road), 0.02, bz(L, W.road)), m.asphalt, cx, 0.04, cz, false));
      for (const sgn of [-1, 1]) {
        stat.add(mesh(new T.BoxGeometry(bx(L, 0.06), 0.012, bz(L, 0.06)), m.yellow, cx + side.x * sgn * (W.road / 2 + 0.12), 0.05, cz + side.z * sgn * (W.road / 2 + 0.12), false));
        const ux = x + t.x * (S / 2 + L - 0.12) + side.x * sgn * (wd / 2 - 0.14), uz = z + t.z * (S / 2 + L - 0.12) + side.z * sgn * (wd / 2 - 0.14);
        stat.add(mesh(RA.geo('wsBaba', () => new T.CylinderGeometry(0.06, 0.08, 0.16, 10)), RA.mat(0x2b2f36), ux, 0.1, uz));
        for (const f of [0.3, 1.2]) stat.add(mesh(RA.geo('wsIskAyak', () => new T.CylinderGeometry(0.08, 0.08, 0.9, 8)), m.concrete, x + t.x * (S / 2 + f) + side.x * sgn * (wd / 2 - 0.2), -0.75, z + t.z * (S / 2 + f) + side.z * sgn * (wd / 2 - 0.2), false));
      }
      // rampa ucunda sarı-siyah uyarı bandı
      for (let q = -2; q <= 2; q++) stat.add(mesh(RA.geo('wsIskBant', () => new T.BoxGeometry(0.16, 0.014, 0.16)), q % 2 ? RA.mat(0x24272c) : m.yellow, x + t.x * (S / 2 + L - 0.1) + side.x * q * 0.3, 0.052, z + t.z * (S / 2 + L - 0.1) + side.z * q * 0.3, false));
      const lx = x + t.x * (S / 2 + 0.2) + side.x * (wd / 2 + 0.05), lz = z + t.z * (S / 2 + 0.2) + side.z * (wd / 2 + 0.05);
      stat.add(mesh(RA.geo('wsIskDirek', () => new T.CylinderGeometry(0.03, 0.03, 0.9, 6)), m.steel, lx, 0.45, lz));
      const sp = new T.Sprite(new T.SpriteMaterial({ map: iskeleTex(), transparent: true }));
      sp.center.set(0.5, 0); sp.scale.set(0.62, 0.62, 1); sp.position.set(lx, 0.88, lz); root.add(sp); // levha birleştirilen yapıya girmez
    }
    // gar: iki peron hattı tamponla biter; iki yanda sundurmalı peron; talep yeriyse arkada saat kuleli gar binası
    gar(stat, x, z, d, m, place) {
      const t = DV[d], side = { x: -t.z, z: t.x }, yat = !!t.x; // yat: hat doğu-batı ekseninde
      const kutu = (boy, yuk, en, mat, a, y, y2, golge) => stat.add(mesh(rb(yat ? boy : en, yuk, yat ? en : boy, 0.02), mat, x + t.x * a + side.x * y2, y, z + t.z * a + side.z * y2, golge)); // a: eksen boyunca, y2: yana
      const kirmizi = RA.mat(0xd23b2f), cati = RA.mat(0xb5482f), beyaz = m.white;
      // tamponlar (iki hat)
      for (const yan of [-LR, LR]) { kutu(0.1, 0.2, 0.5, kirmizi, -0.42, 0.3, yan); kutu(0.08, 0.3, 0.07, m.rail, -0.42, 0.15, yan - 0.17); kutu(0.08, 0.3, 0.07, m.rail, -0.42, 0.15, yan + 0.17); }
      // yan peronlar ve sundurmalar
      for (const sgn of [-1, 1]) {
        const py = sgn * 0.84;
        kutu(1.36, 0.2, 0.26, m.platform, 0.3, 0.1, py);
        kutu(1.36, 0.012, 0.05, m.yellow, 0.3, 0.206, py - sgn * 0.1, false);
        kutu(1.1, 0.05, 0.34, cati, 0.25, 0.66, py);
        for (const a of [-0.2, 0.7]) kutu(0.05, 0.46, 0.05, m.rail, a, 0.43, py + sgn * 0.06);
      }
      if (!place || place.type !== 'istasyon') { kutu(0.3, 0.2, 1.94, m.platform, -0.62, 0.1, 0); return; }
      // gar binası: hatların bittiği yerde, enine uzanan taş bina; ortada üçgen alınlık ve saat kulesi
      kutu(0.5, 0.2, 1.94, m.platform, -0.72, 0.1, 0);
      kutu(0.42, 0.62, 1.86, RA.mat(0xf1dfc0), -0.74, 0.51, 0);
      kutu(0.5, 0.07, 1.94, cati, -0.74, 0.86, 0);
      kutu(0.46, 0.34, 0.5, RA.mat(0xf1dfc0), -0.74, 1.06, 0); kutu(0.52, 0.07, 0.58, cati, -0.74, 1.26, 0);
      kutu(0.03, 0.22, 0.22, beyaz, -0.5, 1.06, 0, false); kutu(0.035, 0.03, 0.12, RA.mat(0x24272c), -0.495, 1.08, 0.03, false);
      for (const yy of [-0.66, -0.33, 0.33, 0.66]) kutu(0.02, 0.26, 0.18, RA.glow(0xffd98a, 0.5), -0.525, 0.56, yy, false);
      kutu(0.02, 0.36, 0.22, RA.mat(0x6a4a34), -0.525, 0.38, 0, false);
    }
    garage(g, stat) {
      const deck = RA.mat(0xd6d1c6, { roughness: 0.85 }), band = RA.mat(0x2f6fd6, { roughness: 0.6 }), pil = RA.mat(0xb3ada1);
      for (const y of [0.52, 0.9, 1.28]) { g.add(mesh(rb(1.86, 0.07, 1.12, 0.02), deck, 0, y, 0)); g.add(mesh(rb(1.88, 0.06, 0.04, 0.01), band, 0, y + 0.01, 0.58, false)); }
      for (const px of [-0.86, 0, 0.86]) for (const pz of [-0.5, 0.5]) g.add(mesh(rb(0.08, 1.28, 0.08, 0.01), pil, px, 0.64, pz));
      g.add(mesh(rb(1.6, 0.012, 0.95, 0.01), RA.mat(0x3a3d44), 0, 0.02, 0, false));
      stat.add(g);
    }
    lotDyn(root, dyn, g, i, j, k, d, m, place, stat) {
      // dinamik parçalar (aynı yerel çerçevede); kıpırdamayan parçalar (direkler, levha) birleşik yapıya gider: çizim çağrısı azalır
      const dg = new T.Group(); dg.position.copy(g.position); dg.rotation.copy(g.rotation);
      const sg = new T.Group(); sg.position.copy(g.position); sg.rotation.copy(g.rotation); (stat || dg).add(sg);
      // çatıdaki park yerleri: doluluk kadar araba görünür (yerlerde yalnızca sayaç)
      let inst = { count: 0 };
      if (!place) {
        const carG = RA.geo('lotcar', () => { const b = new T.BoxGeometry(0.42, 0.16, 0.24); b.translate(0, 0.08, 0); return b; });
        inst = new T.InstancedMesh(carG, new T.MeshStandardMaterial({ roughness: 0.4 }), 6);
        const o = new T.Object3D(); const rr = RA.rng(i * 37 + j * 101);
        const cols = [0xd8432f, 0x2f6fd6, 0xeeeeee, 0x2f9e5a, 0xf08a24, 0xf7c21b, 0x8a96a3];
        for (let n = 0; n < 6; n++) { o.position.set(-0.56 + (n % 3) * 0.56, 1.32, n < 3 ? -0.24 : 0.24); o.rotation.y = Math.PI / 2; o.updateMatrix(); inst.setMatrixAt(n, o.matrix); inst.setColorAt(n, new T.Color(cols[Math.floor(rr() * cols.length)])); }
        inst.count = 0; inst.castShadow = true; dg.add(inst);
      }
      // giriş bariyeri (iki şeridi birden kapatır)
      const post = mesh(rb(0.08, 0.3, 0.08, 0.02), RA.mat(0xf2f2ec), 0.9, 0.15, 0.78); sg.add(post);
      const arm = new T.Group();
      // kol: beyaz çubuk ve dört kırmızı şerit; şeritler bir kez birleştirilmiş ortak geometri (her otoparkta iki çizim)
      arm.add(new T.Mesh(RA.geo('lotarm', () => { const b = new T.BoxGeometry(1.72, 0.045, 0.04); b.translate(-0.86, 0, 0); return b; }), RA.mat(0xf2f2ec)));
      arm.add(new T.Mesh(RA.geo('lotSeritler', () => { const ak = new T.Group(); for (const ox of [-0.3, -0.75, -1.2, -1.6]) ak.add(mesh(new T.BoxGeometry(0.14, 0.05, 0.045), RA.mat(0xd23b2f), ox, 0, 0, false)); return RA.mergeStatic(ak).children[0].geometry; }), RA.mat(0xd23b2f)));
      arm.position.set(0.9, 0.28, 0.78); dg.add(arm);
      // P levhası ve doluluk lambası
      const sp = new T.Group(); sp.position.set(-0.95, 0, 0.7);
      const ss = new T.Group(); ss.position.set(-0.95, 0, 0.7); sg.add(ss);
      ss.add(mesh(RA.geo('lotpole', () => new T.CylinderGeometry(0.025, 0.025, 0.9, 6)), m.rail, 0, 0.45, 0));
      const LM = (this.levhaMat = this.levhaMat || {}), lk = (place ? place.type : '_lot') + '|' + RA.dil; // levha malzemesi türe göre ortak: hepsi tek çizimde
      LM[lk] = LM[lk] || new T.MeshBasicMaterial({ map: place ? WS.placeSignTex(place.type) : lotSignTex(), side: T.DoubleSide });
      const pm = place ? new T.Mesh(RA.geo('lotLevhaY', () => new T.PlaneGeometry(0.74, 0.28)), LM[lk]) : new T.Mesh(RA.geo('lotLevhaP', () => new T.PlaneGeometry(0.42, 0.42)), LM[lk]); 
      pm.position.set(place ? 0.12 : 0, place ? 1.02 : 0.98, 0); pm.rotation.x = -0.6; ss.add(pm);
      const lm = new T.MeshStandardMaterial({ color: 0x111111, emissive: 0x2bff6a, emissiveIntensity: 2.2 });
      const lamp = new T.Mesh(RA.geo('lamp', () => new T.SphereGeometry(0.055, 12, 8)), lm); lamp.position.set(0, 1.24, 0); sp.add(lamp);
      dg.add(sp);
      root.add(dg);
      dyn.lots.push({ key: i + ',' + j, i, j, k, port: d, arm, lm, inst });
    }

    build(net) {
      const m = mats();
      const g = net.g;
      const hEdge = (i, j, k, d) => net.edgeH(i, j, k, d);
      const A = WS.A || {}, ar = this.world && this.world.ar;
      const terr = (i, j) => (ar ? ar.t[j * g.cols + i] : 0);
      const PAYm = (WS.PAY || 0) * S;
      // Parça önbelleği: harita 8×8 karelik parçalara bölünür; her düzenlemede yalnızca içeriği değişen parçalar yeniden
      // kurulur (büyük şehirde her çizimden sonraki takılmayı giderir). Harita, dil ya da ızgara değişirse hepsi baştan.
      const genel = [WS.haritaNo, RA.dil, net.ox, net.oz, g.cols, g.rows, PAYm, WS.H_UP, WS.H_DN].join('|');
      if (genel !== this.genelImza || ar !== this.arRef) this.dispose();
      this.genelImza = genel; this.arRef = ar;
      if (!this.root) { this.root = new T.Group(); this.statGrup = new T.Group(); this.root.add(this.statGrup); this.scene.add(this.root); }
      const kok = this.root;
      for (const o of this.genelNesne) birak(o); // örneklenmiş traversler, ışıklar ve ızgara her seferinde yeniden kurulur
      this.genelNesne = [];
      const ekle = (o) => { kok.add(o); this.genelNesne.push(o); };

      // --- hücre bilgisi: yarma (alt geçit) ---
      const cellInfo = (i, j) => {
        const c = g.cell(i, j);
        let trench = null, use = null;
        c.pieces.forEach((p, k) => {
          const fam = FAMILY[p.type];
          use = use || fam;
          const ps = WS.ports(p.m);
          const neg = p.lv < 0 || ps.some((d) => hEdge(i, j, k, d) < 0);
          if (neg && WS.axisOf(p.m)) trench = { k, ax: WS.axisOf(p.m) };
        });
        return { c, trench, use };
      };

      // kareye düşen ray sinyalleri ve harita kenarından manzaraya uzanan yol/raylar (parçanın imzasına da girer)
      const sinyalK = new Map(), cikisK = new Map();
      const grupla = (Mp, q) => { const kk = q.i + ',' + q.j; let a = Mp.get(kk); if (!a) Mp.set(kk, (a = [])); a.push(q); };
      for (const sg of net.railSignals) grupla(sinyalK, sg);
      if (PAYm) for (const e of net.entries) if ((e.fam === 'road' || e.fam === 'rail') && !e.isk) grupla(cikisK, e);
      const CH = 8, PW = Math.ceil(g.cols / CH), PH = Math.ceil(g.rows / CH);
      const hucreler = (px, pz, f) => { const i1 = Math.min(g.cols, px * CH + CH), j1 = Math.min(g.rows, pz * CH + CH); for (let j = pz * CH; j < j1; j++) for (let i = px * CH; i < i1; i++) f(g.cell(i, j), i, j); };
      // parçanın imzası: çizimi etkileyen her şey (kare parçaları, kenar yükseklikleri, kavşak, geçit, yol ver, büyük döner kavşak,
      // talep yeri, sinyal, harita çıkışı). Arazi haritaya bağlı ve sabit; o değişirse genel imza zaten değişir.
      const imzaOf = (px, pz) => {
        let s = '';
        hucreler(px, pz, (c, i, j) => {
          const kk = i + ',' + j, jn = net.juncAt.get(kk + ',0'), cr = net.crossAt.get(kk), y0 = net.yieldAt.get(kk + ',0');
          if (!c.pieces.length && !jn && !cr && !y0) return;
          s += kk + JSON.stringify(c.pieces);
          c.pieces.forEach((p, k) => {
            s += '|' + hEdge(i, j, k, 'N') + ',' + hEdge(i, j, k, 'E') + ',' + hEdge(i, j, k, 'S') + ',' + hEdge(i, j, k, 'W');
            const y = net.yieldAt.get(kk + ',' + k); if (y) s += '|y' + y.minor + (y.otoyol || '');
            if (p.rd) { const bl = net.blokOf(i, j); if (bl) s += '|b' + [bl.n, bl.sira, bl.I, bl.O, bl.x, bl.z].join(','); }
          });
          if (jn) s += '|j' + jn.ports.join('');
          if (cr) s += '|x' + cr.kind;
          const pl = this.places && this.places.get(kk); if (pl) s += '|p' + pl.type;
          const sg = sinyalK.get(kk); if (sg) s += '|s' + sg.map((q) => q.k + q.d).join(',');
          const ce = cikisK.get(kk); if (ce) s += '|e' + ce.map((q) => q.fam + q.d + q.k).join(',');
          s += ';';
        });
        return s;
      };

      // bir parçayı kur: statik yapı kovalara (malzeme başına birleşik diziler), hareketli nesneler parçanın grubuna
      const kurParca = (px, pz) => {
        const stat = new T.Group(), root = new T.Group();
        const dyn = { junctions: [], crossings: [], railSignals: [], stopbars: [], buffers: [], lots: [] };
        const sleepers = [], uzunTravers = [], edgeLights = [], blueLights = [], lamps = [], delik = [];

        // --- zemin karoları: yalnızca üzerinde yol/ray olan kareler (boş kareleri, süsleri, suyu ve dağları ws-world çizer) ---
        hucreler(px, pz, (c, i, j) => {
          if (!c.pieces.length) return;
          const tr = terr(i, j);
          if (tr === A.NEHIR || tr === A.DAG) return; // nehirde köprü tabliyesi, dağda tünel
          const x = net.cx(i), z = net.cz(j);
          const inf = cellInfo(i, j);
          const gate = inf.use === 'air' && c.pieces.some((q) => q.type === 'taxi' && WS.portCount(q.m) === 1);
          const top = inf.use === 'road' ? m.pave : gate ? m.apron : m.grass;
          if (!inf.trench) { if (inf.use === 'road' || gate) { const t = mesh(RA.geo('wsZust', () => { const q = new T.PlaneGeometry(S, S); q.rotateX(-Math.PI / 2); return q; }), top, x, 0.006, z, false); t.castShadow = false; t.receiveShadow = true; stat.add(t); } }
          else {
            delik.push(i + ',' + j);
            const sw = (S - TW) / 2;
            for (const sgn of [-1, 1]) {
              const geo = inf.trench.ax === 'NS' ? new T.BoxGeometry(sw, GH, S) : new T.BoxGeometry(S, GH, sw);
              const ox = inf.trench.ax === 'NS' ? sgn * (TW / 2 + sw / 2) : 0, oz = inf.trench.ax === 'NS' ? 0 : sgn * (TW / 2 + sw / 2);
              const side = new T.Mesh(geo, [m.wall, m.wall, top, m.wall, m.wall, m.wall]); side.position.set(x + ox, -GH / 2, z + oz); side.receiveShadow = true; root.add(side);
            }
          }
          // sokak lambası: düz yolda her iki karede bir, yolun kenarında (gece yanar)
          const rp = c.pieces.length === 1 && c.pieces[0];
          if (rp && rp.type === 'road' && rp.lv === 0 && !rp.rd && WS.isStraight(rp.m) && (i + j) % 2 === 0) {
            const ns = WS.axisOf(rp.m) === 'NS';
            lamps.push([x + (ns ? 0.9 : 0), z + (ns ? 0 : 0.9)]);
          }
        });

        // --- parçalar ---
        hucreler(px, pz, (c, i, j) => {
          const x = net.cx(i), z = net.cz(j);
          const inf = cellInfo(i, j);
          c.pieces.forEach((p, k) => {
            const fam = FAMILY[p.type];
            const ps = WS.ports(p.m);
            const yjM = fam === 'road' && p.lv === 0 && ps.length === 3 ? ((net.yieldAt.get(i + ',' + j + ',' + k) || {}).otoyol || null) : null; // otoyola katılım kavşağı
            let w = p.type === 'road' && p.hw === 1 && p.lv === 0 ? 1.92 : W[p.type]; // otoyol dört şeritli: kareyi kaplar
            const yOf = (a, b) => { const h0 = a === 'C' ? 0 : hEdge(i, j, k, a), h1 = b === 'C' ? 0 : hEdge(i, j, k, b); return (s, L) => (h0 === h1 ? h0 : h0 + (h1 - h0) * RA.smooth(s / L)); };
            // bu parçanın çizim yolları
            const paths = [];
            if (p.type === 'runway') { const ax = p.ax || 'NS'; const [d0, d1] = ax === 'NS' ? ['N', 'S'] : ['W', 'E']; paths.push([d0, d1]); }
            else if (ps.length === 1) paths.push([ps[0], 'C']);
            else if (ps.length === 2) paths.push([ps[0], ps[1]]);
            else if (fam === 'rail') { for (let a = 0; a < ps.length; a++) for (let b = a + 1; b < ps.length; b++) paths.push([ps[a], ps[b]]); }
            else if (yjM) { paths.push([yjM[0], yjM[1]]); paths.push([ps.find((d) => !yjM.includes(d)), 'C']); } // otoyol düz geçer, yan yol katılır
            else ps.forEach((d) => paths.push([d, 'C']));
            const elev = p.lv !== 0 || ps.some((d) => hEdge(i, j, k, d) !== 0);
            const tr = terr(i, j);
            // makas karesi: gerçek makastaki gibi tek balast yatağı ve ana hatta dik uzun traversler; viraj rayları bunların üstünden geçer
            const makasK = fam === 'rail' && ps.length >= 3 && p.lv === 0 && !(inf.trench && inf.trench.k !== k) && terr(i, j) !== A.NEHIR;
            if (makasK) {
              const yatay = !(ps.includes('N') && ps.includes('S'));
              stat.add(mesh(RA.geo('wsMkBal', () => new T.BoxGeometry(S - 0.06, 0.1, S - 0.06)), m.gravel, x, 0.05, z, false));
              for (let s = -S / 2 + 0.15; s < S / 2; s += 0.3) uzunTravers.push(yatay ? [x + s, 0.11, z, 0] : [x, 0.11, z + s, Math.PI / 2]);
            }
            const BL = fam === 'road' && p.rd && p.lv === 0 ? net.blokOf(i, j) : null; // büyük döner kavşağın karesi
            for (const [a, b] of paths) {
              const hwY = yjM ? b !== 'C' : !!p.hw; if (yjM) w = hwY ? 1.92 : W.road;
              if (BL && (a === BL.I || a === BL.O)) continue; // iç kollar: büyük dairenin altında
              const path = this.centerPath(net, i, j, a, b);
              const L = path.length, yf = yOf(a, b);
              const yy = (s) => yf(s, L);
              // nehrin üstü: tabliye, korkuluk ve suya inen ayaklar
              if (tr === A.NEHIR && p.lv === 0) {
                stat.add(new T.Mesh(ext(path, 0, L, 0.25, () => [[-w / 2 - 0.14, -0.3], [-w / 2 - 0.14, 0.012], [w / 2 + 0.14, 0.012], [w / 2 + 0.14, -0.3]]), m.deck));
                for (const sgn of [-1, 1]) stat.add(new T.Mesh(ext(path, 0, L, 0.25, () => [[sgn * (w / 2 + 0.08) - 0.03, 0], [sgn * (w / 2 + 0.08) - 0.03, 0.2], [sgn * (w / 2 + 0.08) + 0.03, 0.2], [sgn * (w / 2 + 0.08) + 0.03, 0]]), m.white));
                const P = path.at(L / 2), Tn = path.tan(L / 2);
                for (const sgn of [-1, 1]) stat.add(mesh(rb(0.2, GH - 0.3, 0.2, 0.03), m.deck, P.x - Tn.z * sgn * (w / 2 - 0.1), -0.3 - (GH - 0.3) / 2, P.z + Tn.x * sgn * (w / 2 - 0.1)));
              }
              // köprü tabliyesi / dolgu / yarma tabanı
              if (p.lv > 0) {
                stat.add(new T.Mesh(ext(path, 0, L, 0.25, (s) => { const y = yy(s); return [[-w / 2 - 0.12, y - 0.28], [-w / 2 - 0.12, y + 0.01], [w / 2 + 0.12, y + 0.01], [w / 2 + 0.12, y - 0.28]]; }), m.deck));
                for (const sgn of [-1, 1]) {
                  stat.add(new T.Mesh(ext(path, 0, L, 0.25, (s) => { const y = yy(s); return [[sgn * (w / 2 + 0.06) - 0.03, y], [sgn * (w / 2 + 0.06) - 0.03, y + 0.2], [sgn * (w / 2 + 0.06) + 0.03, y + 0.2], [sgn * (w / 2 + 0.06) + 0.03, y]]; }), m.white));
                  for (const s of [0.12, L - 0.12]) { const P = path.at(s), Tn = path.tan(s); const pil = mesh(rb(0.22, H_UPv() - 0.25, 0.22, 0.03), m.deck, P.x - Tn.z * sgn * (w / 2), (H_UPv() - 0.25) / 2, P.z + Tn.x * sgn * (w / 2)); stat.add(pil); }
                }
              } else if (elev && p.lv === 0 && Math.max(hEdge(i, j, k, a === 'C' ? b : a), b === 'C' ? 0 : hEdge(i, j, k, b)) > 0) {
                stat.add(new T.Mesh(ext(path, 0, L, 0.2, (s) => { const y = yy(s); return [[-w / 2 - 0.1, 0], [-w / 2 - 0.1, y], [w / 2 + 0.1, y], [w / 2 + 0.1, 0]]; }), m.wall));
                for (const sgn of [-1, 1]) stat.add(new T.Mesh(ext(path, 0, L, 0.2, (s) => { const y = yy(s); const hh = RA.clamp(y * 0.3, 0, 0.2); return [[sgn * (w / 2 + 0.06) - 0.03, y], [sgn * (w / 2 + 0.06) - 0.03, y + hh], [sgn * (w / 2 + 0.06) + 0.03, y + hh], [sgn * (w / 2 + 0.06) + 0.03, y]]; }), m.white));
              }
              if (inf.trench && inf.trench.k === k) {
                stat.add(new T.Mesh(ext(path, 0, L, 0.2, (s) => { const y = yy(s); return [[-TW / 2, -GH + 0.02], [-TW / 2, y - 0.01], [TW / 2, y - 0.01], [TW / 2, -GH + 0.02]]; }), m.concrete));
              }
              // alt geçidin üstünden geçen parça: ince tabliye + korkuluk
              if (inf.trench && inf.trench.k !== k && p.lv === 0) {
                stat.add(new T.Mesh(ext(path, 0, L, 0.25, () => [[-w / 2 - 0.12, -0.26], [-w / 2 - 0.12, -0.0], [w / 2 + 0.12, -0.0], [w / 2 + 0.12, -0.26]]), m.deck));
                for (const sgn of [-1, 1]) stat.add(new T.Mesh(ext(path, S / 2 - TW / 2 - 0.05, S / 2 + TW / 2 + 0.05, 0.2, () => [[sgn * (w / 2 + 0.1) - 0.03, 0], [sgn * (w / 2 + 0.1) - 0.03, 0.18], [sgn * (w / 2 + 0.1) + 0.03, 0.18], [sgn * (w / 2 + 0.1) + 0.03, 0]]), m.white));
              }
              // yüzeyler
              if (fam === 'road') {
                stat.add(new T.Mesh(ext(path, 0, L, 0.15, (s) => { const y = yy(s) + 0.025; return [[-w / 2, y], [w / 2, y]]; }), hwY ? m.otoyol : m.asphalt));
                if (hwY) for (const sgn of [-1, 1]) stat.add(new T.Mesh(ext(path, 0, L, 0.15, (s) => { const y = yy(s) + 0.031; return [[sgn * (w / 2 - 0.1) - 0.025, y], [sgn * (w / 2 - 0.1) + 0.025, y]]; }), m.yellow));
                if (ps.length <= 2 && p.ow) {
                  // tek yön: yol boyunca beyaz oklar (gidiş yönüne bakar)
                  const ters = p.ow === a;
                  for (let s = 0.5; s < L - 0.2; s += 0.9) { const P = path.at(s), Tn = path.tan(s); const ok = mesh(RA.geo('wsOk', () => { const sh = new T.Shape(); sh.moveTo(0.2, 0); sh.lineTo(0.02, 0.14); sh.lineTo(0.02, 0.05); sh.lineTo(-0.2, 0.05); sh.lineTo(-0.2, -0.05); sh.lineTo(0.02, -0.05); sh.lineTo(0.02, -0.14); sh.lineTo(0.2, 0); const g2 = new T.ShapeGeometry(sh); g2.rotateX(-Math.PI / 2); return g2; }), m.white, P.x, yy(s) + 0.036, P.z, false); ok.rotation.y = -Math.atan2(Tn.z, Tn.x) + (ters ? Math.PI : 0); stat.add(ok); }
                } else if ((ps.length <= 2 || (yjM && b !== 'C')) && hwY && p.lv === 0) {
                  // dört şerit: ortada çift sarı çizgi, her yönde iki şeridi ayıran kesikli beyaz çizgi
                  for (const sgn of [-1, 1]) stat.add(new T.Mesh(ext(path, 0, L, 0.15, (s) => { const y = yy(s) + 0.031; return [[sgn * 0.05 - 0.02, y], [sgn * 0.05 + 0.02, y]]; }), m.yellow));
                  for (const off of [-0.52, 0.52]) for (let s = 0.25; s < L - 0.15; s += 0.5) { const P = path.at(s), Tn = path.tan(s); const d = mesh(RA.geo('wsdash', () => new T.BoxGeometry(0.26, 0.01, 0.05)), m.white, P.x - Tn.z * off, yy(s) + 0.035, P.z + Tn.x * off, false); d.rotation.y = -Math.atan2(Tn.z, Tn.x); stat.add(d); }
                } else if (ps.length <= 2) for (let s = 0.25; s < L - 0.15; s += 0.5) { const P = path.at(s), Tn = path.tan(s); const d = mesh(RA.geo('wsdash', () => new T.BoxGeometry(0.26, 0.01, 0.05)), p.hw ? m.yellow : m.white, P.x, yy(s) + 0.035, P.z, false); d.rotation.y = -Math.atan2(Tn.z, Tn.x); stat.add(d); }
              } else if (fam === 'rail') {
                const onDeck = p.lv > 0 || (inf.trench && inf.trench.k !== k);
                // çift hat: ortak balast yatağı, her yön için ayrı travers ve ray çifti
                if (!onDeck && !makasK) stat.add(new T.Mesh(ext(path, 0, L, 0.2, (s) => { const y = yy(s); return [[-0.86, y], [-0.7, y + 0.1], [0.7, y + 0.1], [0.86, y]]; }), m.gravel));
                for (const yan of [-LR, LR]) {
                  if (!makasK) for (let s = 0.16; s < L; s += 0.3) { const P = path.at(s), Tn = path.tan(s); sleepers.push([P.x - Tn.z * yan, yy(s) + 0.11, P.z + Tn.x * yan, Math.atan2(Tn.z, Tn.x)]); }
                  for (const sgn of [-1, 1]) stat.add(new T.Mesh(ext(path, 0, L, 0.12, (s) => { const y = yy(s) + 0.13; const o = yan + sgn * GAUGE; return [[o - 0.025, y], [o - 0.025, y + 0.06], [o + 0.025, y + 0.06], [o + 0.025, y]]; }), m.steel));
                }
              } else if (p.type === 'taxi') {
                stat.add(new T.Mesh(ext(path, 0, L, 0.15, (s) => { const y = yy(s) + 0.02; return [[-w / 2, y], [w / 2, y]]; }), m.concrete));
                stat.add(new T.Mesh(ext(path, 0, L, 0.15, (s) => { const y = yy(s) + 0.028; return [[-0.03, y], [0.03, y]]; }), m.yellow));
                if (ps.length === 2) for (let s = 0.35; s < L; s += 0.7) { const P = path.at(s), Tn = path.tan(s); for (const sgn of [-1, 1]) blueLights.push([P.x - Tn.z * sgn * 0.66, yy(s) + 0.06, P.z + Tn.x * sgn * 0.66]); }
              } else if (p.type === 'runway') {
                stat.add(new T.Mesh(ext(path, 0, L, 0.2, (s) => { const y = yy(s) + 0.022; return [[-w / 2, y], [w / 2, y]]; }), m.runway));
                for (let s = 0.3; s < L; s += 0.66) { const P = path.at(s), Tn = path.tan(s); const d = mesh(RA.geo('rwdash', () => new T.BoxGeometry(0.34, 0.01, 0.06)), m.white, P.x, 0.03, P.z, false); d.rotation.y = -Math.atan2(Tn.z, Tn.x); stat.add(d); for (const sgn of [-1, 1]) edgeLights.push([P.x - Tn.z * sgn * 0.88, 0.07, P.z + Tn.x * sgn * 0.88]); }
              }
            }
            // dağın içinden geçen tünel: dağ olmayan komşuya açılan kenarda tünel ağzı
            if (tr === A.DAG && p.lv === 0) {
              for (const d of ps) {
                if (terr(i + DV[d].x, j + DV[d].z) === A.DAG || !g.inside(i + DV[d].x, j + DV[d].z)) continue;
                const t = DV[d], side = { x: -t.z, z: t.x }, ex = x + t.x * (S / 2 - 0.05), ez = z + t.z * (S / 2 - 0.05);
                const wd = w + 0.5, ht = fam === 'rail' ? 1.05 : 0.95;
                for (const sgn of [-1, 1]) stat.add(mesh(rb(Math.abs(side.x) ? 0.22 : 0.3, ht, Math.abs(side.z) ? 0.22 : 0.3, 0.03), m.concrete, ex + side.x * sgn * wd / 2, ht / 2, ez + side.z * sgn * wd / 2));
                stat.add(mesh(rb(Math.abs(side.x) ? wd + 0.22 : 0.34, 0.26, Math.abs(side.z) ? wd + 0.22 : 0.34, 0.03), m.concrete, ex, ht + 0.1, ez));
                const ic = mesh(new T.BoxGeometry(Math.abs(side.x) ? wd - 0.2 : 0.05, ht - 0.05, Math.abs(side.z) ? wd - 0.2 : 0.05), RA.mat(0x16191d, { roughness: 1 }), ex - t.x * 0.08, (ht - 0.05) / 2, ez - t.z * 0.08, false);
                stat.add(ic);
              }
            }
            // kavşak/çıkmaz ortası
            const yC = p.lv > 0 ? WS.H_UP : p.lv < 0 ? WS.H_DN : 0;
            if (fam === 'road' && p.isk && p.lv === 0) this.iskele(root, stat, x, z, p.isk, m);
            if (fam === 'road' && ps.length === 1 && p.lv === 0 && !p.isk && !p.on && !p.cu) {
              this.buildLot(root, stat, dyn, net, i, j, k, ps[0], m);
            } else if (BL) {
              // büyük döner kavşak (2×2): tek büyük asfalt daire, bordürlü çimli ada, ortada ağaçlar ve çiçekler; bir kez çizilir
              if (BL.sira === 0) {
                const bx = BL.x, bz = BL.z, nn = BL.n || 2;
                const Rr = nn === 3 ? Math.hypot(2 + WS.LANE, 1) : 1 + WS.LANE, Ra = Rr - 0.47; // halka şeridinin ve adanın yarıçapı
                stat.add(mesh(RA.geo('wsBrAsf' + nn, () => new T.CylinderGeometry(Rr + 0.5, Rr + 0.5, 0.02, 56)), m.asphalt, bx, 0.027, bz, false));
                stat.add(mesh(RA.geo('wsBrBor' + nn, () => new T.CylinderGeometry(Ra + 0.06, Ra + 0.09, 0.09, 48)), m.white, bx, 0.05, bz, false));
                stat.add(mesh(RA.geo('wsBrAda' + nn, () => new T.CylinderGeometry(Ra, Ra, 0.1, 48)), m.grass, bx, 0.06, bz, false));
                const nd = nn === 3 ? 28 : 16;
                for (let q = 0; q < nd; q++) { const a = (q / nd) * Math.PI * 2; const d = mesh(RA.geo('wsdash', () => new T.BoxGeometry(0.26, 0.01, 0.05)), m.white, bx + Math.cos(a) * (Ra + 0.12), 0.041, bz + Math.sin(a) * (Ra + 0.12), false); d.rotation.y = -(a + Math.PI / 2); d.scale.set(0.8, 1, 0.8); stat.add(d); }
                const rr = RA.rng(i * 13 + j * 7);
                const ag = M.tree(rr, 'round', nn === 3 ? 1.15 : 0.8); ag.position.set(bx, 0.1, bz); stat.add(ag);
                const na = nn === 3 ? 6 : 3;
                for (let q = 0; q < na; q++) { const a = q * (Math.PI * 2 / na) + 0.4, r0 = Ra * 0.58; const cl = M.tree(rr, q % 2 ? 'cone' : 'round', nn === 3 ? 0.5 : 0.36); cl.position.set(bx + Math.cos(a) * r0, 0.1, bz + Math.sin(a) * r0); stat.add(cl); }
                const nc = nn === 3 ? 22 : 10;
                for (let q = 0; q < nc; q++) { const a = (q / nc) * Math.PI * 2 + 0.3, r0 = Ra * 0.84; stat.add(mesh(RA.geo('wsBrCic', () => new T.SphereGeometry(0.055, 6, 5)), RA.mat([0xf2c230, 0xe8453c, 0xffffff, 0xf4a7c0][q % 4]), bx + Math.cos(a) * r0, 0.13, bz + Math.sin(a) * r0, false)); }
              }
            } else if (fam === 'road' && p.rd) {
              // döner kavşak: yuvarlak asfalt, çimli orta ada, beyaz bordür ve ortada bir ağaç
              stat.add(mesh(RA.geo('wsRdAsf', () => new T.CylinderGeometry(1.0, 1.0, 0.02, 32)), m.asphalt, x, 0.027, z, false));
              stat.add(mesh(RA.geo('wsRdBor', () => new T.CylinderGeometry(0.44, 0.46, 0.09, 28)), m.white, x, 0.05, z, false));
              stat.add(mesh(RA.geo('wsRdAda', () => new T.CylinderGeometry(0.4, 0.4, 0.1, 28)), m.grass, x, 0.06, z, false));
              const ag = M.tree(RA.rng(i * 7 + j), 'round', 0.55); ag.position.set(x, 0.1, z); stat.add(ag);
            } else if ((fam === 'road' || p.type === 'taxi') && ps.length !== 2 && !yjM) {
              const pad = ps.length === 1 && !p.cu ? new T.BoxGeometry(1.75, 0.02, 1.75) : new T.BoxGeometry(w, 0.02, w);
              stat.add(mesh(pad, fam === 'road' ? m.asphalt : m.concrete, x, yC + 0.027, z, false));
              if (ps.length === 1 && p.type === 'taxi') { const bar = mesh(new T.BoxGeometry(0.9, 0.012, 0.07), m.yellow, x - DV[ps[0]].x * 0.55, 0.034, z - DV[ps[0]].z * 0.55, false); if (DV[ps[0]].x) bar.rotation.y = Math.PI / 2; stat.add(bar); }
            }
            if (fam === 'road' && ps.length >= 3 && !p.rd && !yjM) {
              // yaya geçidi ve dur çizgisi (döner kavşakta yok)
              for (const d of ps) {
                if (BL && (d === BL.I || d === BL.O)) continue; // büyük döner kavşağın içinde yaya geçidi olmaz
                const t = DV[d]; const rI = { x: -(-t.z), z: -t.x }; // gelen aracın sağı
                for (let a = 0; a < 5; a++) { const off = -0.6 + a * 0.3; const zz = mesh(RA.geo('zeb', () => new T.BoxGeometry(0.26, 0.011, 0.12)), m.white, x + t.x * 0.8 + (t.z !== 0 ? off : 0), 0.04, z + t.z * 0.8 + (t.x !== 0 ? off : 0), false); if (t.z !== 0) zz.rotation.y = Math.PI / 2; stat.add(zz); }
              }
            }
            if (fam === 'rail' && ps.length === 1) this.gar(stat, x, z, ps[0], m, this.places && this.places.get(i + ',' + j));
            if (p.type === 'taxi' && ps.length === 1) {
              const place = this.places && this.places.get(i + ',' + j);
              if (place && place.type === 'kapi') { const d = ps[0]; const side = { x: -DV[d].z, z: DV[d].x }; const h = WS.placeModel('kapi', i * 31 + j * 7); h.position.set(x + side.x * 0.82, 0, z + side.z * 0.82); h.rotation.y = Math.atan2(-side.x, -side.z); stat.add(h); }
            }
            if (p.type === 'runway') {
              // eşik çizgileri (şerit uçlarında)
              const ax = p.ax || 'NS'; const [d0, d1] = ax === 'NS' ? ['N', 'S'] : ['W', 'E'];
              for (const d of [d0, d1]) {
                if (p.m & BIT[d]) continue;
                for (let a = 0; a < 5; a++) { const off = -0.6 + a * 0.3; const th = mesh(RA.geo('thr', () => new T.BoxGeometry(0.1, 0.011, 0.5)), m.white, x + DV[d].x * 0.55 + (ax === 'NS' ? off : 0), 0.034, z + DV[d].z * 0.55 + (ax === 'EW' ? off : 0), false); if (ax === 'EW') th.rotation.y = Math.PI / 2; stat.add(th); }
                for (let a = 0; a < 5; a++) { const off = -0.72 + a * 0.36; const gl = mesh(RA.geo('thrl', () => new T.BoxGeometry(0.07, 0.05, 0.07)), m.greenL, x + DV[d].x * 0.95 + (ax === 'NS' ? off : 0), 0.07, z + DV[d].z * 0.95 + (ax === 'EW' ? off : 0), false); stat.add(gl); }
              }
              // yan bağlantılar (taksi yolu ağzı) ve dur ışıkları
              for (const d of ps) {
                if (WS.AXIS[d] === ax) continue;
                const P0 = { x: x + DV[d].x * 0.9, z: z + DV[d].z * 0.9 };
                const stub = mesh(new T.BoxGeometry(DV[d].x ? 0.2 : W.taxi, 0.02, DV[d].z ? 0.2 : W.taxi), m.concrete, P0.x, 0.024, P0.z, false); stat.add(stub);
                const bar = new T.Group(); bar.position.set(x + DV[d].x * 0.97, 0.06, z + DV[d].z * 0.97);
                const red = new T.MeshStandardMaterial({ color: 0x220808, emissive: 0xff2a1f, emissiveIntensity: 2.2 });
                for (const o of [-0.42, -0.14, 0.14, 0.42]) { const l = new T.Mesh(RA.geo('sbl', () => new T.BoxGeometry(0.08, 0.06, 0.08)), red); l.position.set(DV[d].z ? o : 0, 0, DV[d].x ? o : 0); bar.add(l); }
                root.add(bar);
                dyn.stopbars.push({ i, j, k, d, mat: red, rw: net.rwOfCell.get(i + ',' + j) });
              }
            }
          });
          // ışıksız (yol ver) kavşak: otopark kolunda kesik çizgi ve üçgen levha
          const yj = net.yieldAt.get(i + ',' + j + ',0');
          if (yj) {
            const d = yj.minor, t = DV[d], rI = { x: t.z, z: -t.x };
            for (let a = 0; a < 4; a++) { const off = 0.05 + a * 0.17; const dsh = mesh(RA.geo('ywd', () => new T.BoxGeometry(0.1, 0.012, 0.1)), m.white, x + t.x * 0.86 + rI.x * off, 0.04, z + t.z * 0.86 + rI.z * off, false); stat.add(dsh); }
            const sg = new T.Group(); sg.position.set(x + t.x * 0.9 + rI.x * 0.92, 0, z + t.z * 0.9 + rI.z * 0.92);
            sg.add(mesh(RA.geo('ysp', () => new T.CylinderGeometry(0.025, 0.025, 0.55, 6)), m.rail, 0, 0.27, 0));
            const tri = new T.Shape(); tri.moveTo(-0.17, 0.15); tri.lineTo(0.17, 0.15); tri.lineTo(0, -0.14); tri.lineTo(-0.17, 0.15);
            const tg = mesh(RA.geo('ytri', () => new T.ExtrudeGeometry(tri, { depth: 0.03, bevelEnabled: false })), RA.mat(0xd23b2f), 0, 0.66, 0);
            tg.rotation.y = Math.atan2(t.x, t.z); sg.add(tg); stat.add(sg);
          }
          // kavşak ışıkları
          const jn = net.juncAt.get(i + ',' + j + ',0');
          if (jn) {
            const head = M.trafficLightLite(); head.scale.setScalar(0.42); head.position.set(x + 0.9, 1.0, z + 0.9);
            root.add(head);
            const pole = mesh(RA.geo('jpole', () => new T.CylinderGeometry(0.03, 0.035, 1.0, 8)), m.rail, x + 0.9, 0.5, z + 0.9); stat.add(pole); // direk kıpırdamaz: birleşik yapıya
            const bars = {};
            const axM = { NS: new T.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.85, depthWrite: false }), EW: new T.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.85, depthWrite: false }) };
            const bg = new T.Group();
            for (const d of jn.ports) {
              const t = DV[d]; const rI = { x: t.z, z: -t.x }; // içeri giren aracın sağı = right(-t)
              const mt = axM[WS.AXIS[d]];
              const b = new T.Mesh(RA.geo('jbar', () => { const q = new T.PlaneGeometry(0.62, 0.12); q.rotateX(-Math.PI / 2); return q; }), mt);
              b.position.set(x + t.x * 0.94 + rI.x * WS.LANE, 0.045, z + t.z * 0.94 + rI.z * WS.LANE);
              if (t.z !== 0) b.rotation.y = 0; else b.rotation.y = Math.PI / 2;
              bg.add(b); bars[d] = mt;
            }
            const merged = RA.mergeStatic(bg); merged.children.forEach((q) => { q.castShadow = false; q.receiveShadow = false; q.renderOrder = 2; }); root.add(merged);
            dyn.junctions.push({ key: jn.key, i, j, k: 0, ports: jn.ports, head, bars, pos: new T.Vector3(x, 1.0, z) });
          }
          // hemzemin geçitler
          const cx = net.crossAt.get(i + ',' + j);
          if (cx && (cx.kind === 'level' || cx.kind === 'taxiRoad')) {
            const road = c.pieces.find((q) => q.type === 'road' && q.lv === 0);
            const rax = WS.axisOf(road.m);
            const gates = [];
            for (const d of WS.ports(road.m)) {
              const t = DV[d]; const rI = { x: t.z, z: -t.x };
              const post = new T.Group(); post.position.set(x + t.x * 0.95 + rI.x * 0.86, 0, z + t.z * 0.95 + rI.z * 0.86);
              post.add(mesh(rb(0.07, 0.62, 0.07, 0.02), RA.mat(0xf2f2ec), 0, 0.31, 0));
              const lm = new T.MeshStandardMaterial({ color: 0x220808, emissive: 0xff2a1f, emissiveIntensity: 0.1 });
              const lamp = new T.Mesh(RA.geo('xl', () => new T.SphereGeometry(0.055, 10, 8)), lm); lamp.position.set(0, 0.55, 0); post.add(lamp);
              const halo = RA.glowSprite(0xff3b2f, 0.55, 0); halo.position.set(0, 0.58, 0); post.add(halo);
              const x1 = mesh(rb(0.3, 0.04, 0.02, 0.01), m.white, 0, 0.72, 0, false); x1.rotation.z = 0.7; post.add(x1);
              const x2 = mesh(rb(0.3, 0.04, 0.02, 0.01), m.white, 0, 0.72, 0, false); x2.rotation.z = -0.7; post.add(x2);
              post.rotation.y = Math.atan2(-t.x, -t.z);
              let arm = null;
              if (cx.kind === 'level') {
                arm = new T.Group(); arm.position.set(0, 0.36, 0);
                const armM = new T.Mesh(RA.geo('barm', () => { const b = new T.BoxGeometry(0.9, 0.05, 0.04); b.translate(0.45, 0, 0); return b; }), RA.mat(0xf2f2ec)); arm.add(armM);
                for (const o of [0.2, 0.5, 0.8]) { const st = mesh(RA.geo('bst', () => new T.BoxGeometry(0.12, 0.055, 0.045)), RA.mat(0xd23b2f), o, 0, 0, false); arm.add(st); }
                post.add(arm);
              }
              root.add(post);
              gates.push({ post, arm, lm, halo, d });
            }
            dyn.crossings.push({ key: cx.key, kind: cx.kind, i, j, gates, rax });
          }
        });
        // haritanın kenarından dışarı çıkan yol ve rayların manzaradaki devamı (ufka doğru) ve ray sinyalleri
        hucreler(px, pz, (c, i, j) => {
          for (const e of cikisK.get(i + ',' + j) || []) {
            const t = DV[e.d], x0 = net.cx(e.i) + t.x * S / 2, z0 = net.cz(e.j) + t.z * S / 2;
            const cxm = x0 + t.x * PAYm / 2, czm = z0 + t.z * PAYm / 2, ry = t.x ? Math.PI / 2 : 0;
            const serit = (w, y, mat) => { const q = mesh(new T.PlaneGeometry(w, PAYm), mat, cxm, y, czm, false); q.rotation.set(-Math.PI / 2, 0, ry); q.receiveShadow = true; stat.add(q); };
            if (e.fam === 'road') {
              serit(W.road + 0.5, 0.008, m.pave); serit(W.road, 0.026, m.asphalt);
              for (let s2 = 0.25; s2 < PAYm; s2 += 0.5) { const d2 = mesh(RA.geo('wsdash', () => new T.BoxGeometry(0.26, 0.01, 0.05)), m.white, x0 + t.x * s2, 0.035, z0 + t.z * s2, false); d2.rotation.y = t.x ? 0 : Math.PI / 2; stat.add(d2); }
            } else {
              serit(1.72, 0.02, m.gravel);
              for (const yan of [-LR, LR]) {
                for (const sgn of [-1, 1]) { const o = yan + sgn * GAUGE; const r2 = mesh(new T.BoxGeometry(t.x ? PAYm : 0.05, 0.06, t.x ? 0.05 : PAYm), m.steel, cxm + (t.x ? 0 : o), 0.16, czm + (t.x ? o : 0), false); stat.add(r2); }
                for (let s2 = 0.16; s2 < PAYm; s2 += 0.3) sleepers.push([x0 + t.x * s2 + (t.x ? 0 : yan), 0.11, z0 + t.z * s2 + (t.x ? yan : 0), t.x ? 0 : Math.PI / 2]);
              }
            }
          }
          for (const sg of sinyalK.get(i + ',' + j) || []) {
            const t = DV[sg.d]; const rI = { x: t.z, z: -t.x };
            const s = M.signalLite(); s.scale.setScalar(0.5);
            const p = net.piece(sg.i, sg.j, sg.k);
            const y = p.lv > 0 ? WS.H_UP : 0;
            s.position.set(net.cx(sg.i) + t.x * 0.92 + rI.x * 0.48, y, net.cz(sg.j) + t.z * 0.92 + rI.z * 0.48);
            s.rotation.y = Math.atan2(t.x, t.z);
            root.add(s);
            dyn.railSignals.push(Object.assign({ obj: s, state: '' }, sg));
          }
        });
        const kovalar = RA.mergeKovalar(stat);
        for (const kv of kovalar.values()) kv.kutu = kutuOf(kv.pos);
        return { grup: root, dyn, sleepers, uzunTravers, edgeLights, blueLights, lamps, delik, kovalar, ver: ++this.surum };
      };

      // değişen parçaları kur, değişmeyenleri olduğu gibi kullan
      const eskiP = this.parcalar, yeniP = new Map();
      this.sonKurulan = 0;
      for (let pz = 0; pz < PH; pz++) for (let px = 0; px < PW; px++) {
        const id = px + ',' + pz, imza = imzaOf(px, pz), o = eskiP.get(id);
        if (o && o.imza === imza) { yeniP.set(id, o); eskiP.delete(id); continue; }
        const P = kurParca(px, pz); P.imza = imza; yeniP.set(id, P); kok.add(P.grup); this.sonKurulan++;
      }
      for (const o of eskiP.values()) birak(o.grup); // yerine yenisi kurulan parçaların hareketli nesneleri
      this.parcalar = yeniP;
      const liste = [...yeniP.values()];

      // birleşik statik yapı: malzeme başına tek çizim. Yalnızca içine giren parçalardan biri değişen malzemeler yeniden
      // birleştirilir; değişmeyen parçaların köşeleri eski birleşik diziden kopyalanır (dönüşüm yeniden hesaplanmaz).
      const katki = new Map();
      for (const P of liste) for (const key of P.kovalar.keys()) { let a = katki.get(key); if (!a) katki.set(key, (a = [])); a.push(P); }
      const eskiK = this.kovaMap, yeniK = new Map();
      for (const [key, list] of katki) {
        const imza = list.map((P) => P.ver).join(',');
        const old = eskiK.get(key);
        if (old && old.imza === imza) { yeniK.set(key, old); eskiK.delete(key); continue; }
        let n = 0; for (const P of list) n += P.kovalar.get(key).n;
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
        const kutu = new T.Box3(), yer = new Map(), OA = old && old.mesh.geometry.attributes;
        let v = 0, ilk = null;
        for (const P of list) {
          const kv = P.kovalar.get(key); ilk = ilk || kv;
          if (kv.pos) { pos.set(kv.pos, v * 3); nor.set(kv.nor, v * 3); uv.set(kv.uv, v * 2); }
          else {
            const b0 = old ? old.yer.get(P.ver) : undefined;
            if (b0 === undefined) { this.dispose(); return this.build(net); } // beklenmedik durum: baştan kur
            pos.set(OA.position.array.subarray(b0 * 3, (b0 + kv.n) * 3), v * 3);
            nor.set(OA.normal.array.subarray(b0 * 3, (b0 + kv.n) * 3), v * 3);
            uv.set(OA.uv.array.subarray(b0 * 2, (b0 + kv.n) * 2), v * 2);
          }
          yer.set(P.ver, v); kutu.union(kv.kutu); v += kv.n;
        }
        const mesh = RA.kovaMesh({ mat: ilk.mat, cast: ilk.cast, recv: ilk.recv, pos, nor, uv }, kutu);
        this.statGrup.add(mesh); yeniK.set(key, { mesh, imza, yer });
        if (old) { birak(old.mesh); eskiK.delete(key); }
      }
      for (const old of eskiK.values()) birak(old.mesh); // artık hiçbir parçada olmayan malzemeler
      this.kovaMap = yeniK;
      for (const P of liste) for (const kv of P.kovalar.values()) kv.pos = kv.nor = kv.uv = null; // veriler artık birleşik yapıda

      const topla = (ad) => { const a = []; for (const P of liste) for (const q of P[ad]) a.push(q); return a; };
      const sleepers = topla('sleepers'), uzunTravers = topla('uzunTravers'), edgeLights = topla('edgeLights'), blueLights = topla('blueLights'), lamps = topla('lamps');
      // örneklenmiş traversler ve ışıklar
      if (sleepers.length) {
        const im = new T.InstancedMesh(RA.geo('wssl', () => new T.BoxGeometry(0.11, 0.04, 0.62)), m.sleeper, sleepers.length);
        const o = new T.Object3D();
        sleepers.forEach((sp, a) => { o.position.set(sp[0], sp[1], sp[2]); o.rotation.set(0, -sp[3], 0); o.updateMatrix(); im.setMatrixAt(a, o.matrix); });
        im.receiveShadow = true; ekle(im);
      }
      if (uzunTravers.length) {
        const im = new T.InstancedMesh(RA.geo('wsslU', () => new T.BoxGeometry(0.11, 0.04, S - 0.16)), m.sleeper, uzunTravers.length);
        const o = new T.Object3D();
        uzunTravers.forEach((sp, a) => { o.position.set(sp[0], sp[1], sp[2]); o.rotation.set(0, -sp[3], 0); o.updateMatrix(); im.setMatrixAt(a, o.matrix); });
        im.receiveShadow = true; ekle(im);
      }
      const inst = (list, mat, size) => { if (!list.length) return; const im = new T.InstancedMesh(RA.geo('wsl' + size, () => new T.BoxGeometry(size, size * 0.7, size)), mat, list.length); const o = new T.Object3D(); list.forEach((q, a) => { o.position.set(q[0], q[1], q[2]); o.updateMatrix(); im.setMatrixAt(a, o.matrix); }); ekle(im); };
      inst(edgeLights, m.whiteL, 0.07); inst(blueLights, m.blueL, 0.06);
      // sokak lambaları (direk + gece yanan baş)
      if (lamps.length) {
        const pole = new T.InstancedMesh(RA.geo('wslp', () => { const q = new T.CylinderGeometry(0.022, 0.03, 0.95, 6); q.translate(0, 0.475, 0); return q; }), m.rail, lamps.length);
        const head = new T.InstancedMesh(RA.geo('wslh', () => new T.SphereGeometry(0.075, 10, 8)), WS.LAMBA, lamps.length);
        const o = new T.Object3D();
        lamps.forEach((q, a) => { o.position.set(q[0], 0, q[1]); o.updateMatrix(); pole.setMatrixAt(a, o.matrix); o.position.set(q[0], 0.98, q[1]); o.updateMatrix(); head.setMatrixAt(a, o.matrix); });
        pole.castShadow = false; head.castShadow = false; ekle(pole); ekle(head);
      }
      // kılavuz ızgara çizgileri (yalnızca açık bölgelerin kutusunda)
      const gl = [];
      const bx = this.world ? this.world.kutu() : { i0: 0, j0: 0, i1: g.cols - 1, j1: g.rows - 1 };
      const X0 = net.ox - S / 2 + bx.i0 * S, X1 = net.ox + S / 2 + bx.i1 * S, Z0 = net.oz - S / 2 + bx.j0 * S, Z1 = net.oz + S / 2 + bx.j1 * S;
      for (let a = bx.i0; a <= bx.i1 + 1; a++) { const xx = net.ox - S / 2 + a * S; gl.push(xx, 0.06, Z0, xx, 0.06, Z1); }
      for (let b = bx.j0; b <= bx.j1 + 1; b++) { const zz = net.oz - S / 2 + b * S; gl.push(X0, 0.06, zz, X1, 0.06, zz); }
      const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(gl, 3));
      this.gridLines = new T.LineSegments(gg, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }));
      this.gridLines.renderOrder = 5; ekle(this.gridLines);

      // hareketli nesnelerin listeleri: kare sırasıyla (tam kurulumdaki sırayla aynı)
      const dyn = { junctions: [], crossings: [], railSignals: [], stopbars: [], buffers: [], lots: [] };
      for (const P of liste) for (const ad in dyn) for (const q of P.dyn[ad]) dyn[ad].push(q);
      const sira = (q) => q.j * g.cols + q.i;
      for (const ad in dyn) dyn[ad].sort((a, b) => sira(a) - sira(b));
      for (const sb of dyn.stopbars) sb.rw = net.rwOfCell.get(sb.i + ',' + sb.j); // pist nesnesi her yeni ağda yeniden kurulur
      this.delik = new Set(); // alt geçit kareleri: zeminde delik açılır
      for (const P of liste) for (const d of P.delik) this.delik.add(d);
      this.dyn = dyn;
      return dyn;
    }
  }
  // nesneyi sahneden çıkar; kendine özgü geometrilerini, örnek tamponlarını ve çizgi malzemesini bırak (ortak geometriler kalır)
  function birak(o) {
    if (o.parent) o.parent.remove(o);
    o.traverse((q) => {
      if (q.isInstancedMesh) q.dispose();
      if ((q.isMesh || q.isLine) && q.geometry && !q.geometry.userData.cached) q.geometry.dispose();
      if (q.isLine && q.material) q.material.dispose();
    });
  }
  function kutuOf(pos) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let q = 0; q < pos.length; q += 3) {
      const x = pos[q], y = pos[q + 1], z = pos[q + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    return new T.Box3(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1));
  }
  function H_UPv() { return WS.H_UP; }
  let _lotTex = null;
  function lotSignTex() {
    if (_lotTex) return _lotTex;
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#1f5fc8'; g.fillRect(8, 8, 112, 112);
    g.fillStyle = '#ffffff'; g.font = '900 96px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 64, 70);
    _lotTex = new T.CanvasTexture(c); _lotTex.encoding = T.sRGBEncoding; return _lotTex;
  }
  WS.Builder = Builder;
  WS.GH = GH;
})();

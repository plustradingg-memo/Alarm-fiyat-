/* RAY ARASI — Atölye dünyası: deniz, nehir, dağ, orman, tarla ve ova olan bir şehir haritası.
 * Harita 8×8 karelik bölgelere ayrılır; oyun ortadaki dört bölgeyle (ilk mahalle) başlar, öbür bölgeler
 * bulutların altındadır ve şehre yeni talepler geldikçe birer birer açılır. Ayrıca gün/gece döngüsü,
 * sokak lambalarının ışığı ve limana gelip giden gemiler burada. */
(function () {
  'use strict';
  const RA = window.RA;
  const WS = RA.WS;
  const T = THREE;
  const S = WS.S, K = 8;
  const GH = 1.5;            // zemin kalınlığı (ws-build ile aynı)
  const SU_Y = -0.55;        // su yüzeyi: kıyıda toprak şev görünür
  // arazi türleri
  const A = { CIM: 0, KUM: 1, DENIZ: 2, NEHIR: 3, DAG: 4, ORMAN: 5, TARLA: 6, OVA: 7 };
  Object.assign(WS, { A, K, SU_Y });
  // aşamaya göre en çok açık bölge (Köy, Kasaba, İlçe, Şehir, Büyükşehir)
  const ACIK_SINIR = [6, 10, 15, 22, 40];
  WS.BASLANGIC = ['1,3', '2,3', '1,4', '2,4'];
  WS.ACIK_SINIR = ACIK_SINIR;

  /* ---------- arazi üretimi (her oyunda aynı harita: liman, gar, havalimanı yerleri hep var) ---------- */
  function hash(i, j, s) { let h = (i * 374761393 + j * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise(x, y, s) {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y, s) => noise(x, y, s) * 0.6 + noise(x * 2.1, y * 2.1, s + 7) * 0.3 + noise(x * 4.3, y * 4.3, s + 13) * 0.1;
  WS.kiyi = (j) => 32.6 + 2.2 * Math.sin(j * 0.17 + 0.6) + 1.0 * Math.sin(j * 0.43 + 2.0);

  WS.arazi = function (cols, rows) {
    const t = new Uint8Array(cols * rows), h = new Float32Array(cols * rows);
    const id = (i, j) => j * cols + i;
    const ilk = (i, j) => i >= 8 && i <= 23 && j >= 24 && j <= 39; // ilk mahalle düz ve boş
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      let a = A.CIM;
      if (i >= WS.kiyi(j)) a = A.DENIZ;
      else {
        const dm = 1 - Math.hypot((i - 3) / 13, (j - 4) / 12);
        const m = dm + (fbm(i * 0.35, j * 0.35, 3) - 0.5) * 0.7;
        if (m > 0.32 && !ilk(i, j)) { a = A.DAG; h[id(i, j)] = RA.clamp((m - 0.32) / 0.68, 0, 1); }
        else if (i >= 1 && i <= 15 && j >= 42 && j <= 54) a = A.OVA;
        else if (!ilk(i, j) && j >= 37 && i <= 19 && fbm(i * 0.3, j * 0.3, 23) > 0.45) a = A.TARLA;
        else if (!ilk(i, j) && fbm(i * 0.22, j * 0.22, 11) > 0.58) a = A.ORMAN;
      }
      t[id(i, j)] = a;
    }
    // nehir: dağlardan doğar, ilk mahallenin kuzeyinden geçip denize dökülür (karelere dik komşulukla)
    const P = [[4, 0], [5, 3], [8, 6], [12, 9], [16, 11], [20, 12], [24, 14], [28, 16], [33, 17], [38, 18]];
    let x = P[0][0], y = P[0][1];
    const isle = (i, j) => { if (i >= 0 && j >= 0 && i < cols && j < rows && t[id(i, j)] !== A.DENIZ) { t[id(i, j)] = A.NEHIR; h[id(i, j)] = 0; } };
    isle(x, y);
    for (let k = 1; k < P.length; k++) {
      const [tx, ty] = P[k];
      while (x !== tx || y !== ty) {
        const dx = tx - x, dy = ty - y;
        if (Math.abs(dx) * (1 + ((x + y) % 2) * 0.3) >= Math.abs(dy) && dx) x += Math.sign(dx); else y += Math.sign(dy);
        isle(x, y);
      }
    }
    // kumsal: denize değen kara
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = t[id(i, j)]; if (a === A.DENIZ || a === A.NEHIR || a === A.DAG) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a2, b2]) => { const ni = i + a2, nj = j + b2; return ni >= 0 && nj >= 0 && ni < cols && nj < rows && t[id(ni, nj)] === A.DENIZ; })) t[id(i, j)] = A.KUM;
    }
    return { t, h, cols, rows };
  };

  /* ---------- modeller ---------- */
  const LEAF = [0x5f9e45, 0x4f8f3e, 0x6aa84f, 0x7bb35a, 0x548c3f];
  function gemiModel(seed) {
    const g = new T.Group(), rnd = RA.rng(seed);
    const sh = new T.Shape(); sh.moveTo(-1.3, -0.42); sh.lineTo(0.85, -0.42); sh.lineTo(1.55, 0); sh.lineTo(0.85, 0.42); sh.lineTo(-1.3, 0.42); sh.lineTo(-1.3, -0.42);
    const hg = new T.ExtrudeGeometry(sh, { depth: 0.42, bevelEnabled: false }); hg.rotateX(-Math.PI / 2);
    g.add(RA.mesh(hg, RA.mat(RA.pick([0xb8342c, 0x2a4f7a, 0x2f3a44, 0x1f6f5c], rnd)), 0, -0.2, 0));
    g.add(RA.mesh(new T.BoxGeometry(2.5, 0.05, 0.8), RA.mat(0xe9e6df), -0.15, 0.24, 0));
    g.add(RA.mesh(RA.rbox(0.5, 0.55, 0.66, 0.04), RA.mat(0xf4f4f0), -0.95, 0.5, 0));
    g.add(RA.mesh(new T.BoxGeometry(0.52, 0.1, 0.68), RA.mat(0x24323f), -0.95, 0.66, 0));
    g.add(RA.mesh(new T.CylinderGeometry(0.06, 0.07, 0.4, 8), RA.mat(0xd8432f), -1.12, 0.92, 0));
    const cols = [0xd8432f, 0x2f6fd6, 0xf2c230, 0x1f9d61, 0xe0662a, 0x7a4fc2];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 1 + Math.floor(rnd() * 2); c++) {
      g.add(RA.mesh(new T.BoxGeometry(0.34, 0.2, 0.3), RA.mat(RA.pick(cols, rnd)), -0.42 + a * 0.38, 0.37 + c * 0.21, -0.17 + b * 0.34));
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    return g;
  }
  WS.gemiModel = gemiModel;

  // bölge levhası: kilitli bölgenin üstünde, açılınca ne geleceğini merak ettiren ad
  const levhaCache = {};
  function levhaTex(ad) {
    const key = ad + '|' + RA.dil;
    if (levhaCache[key]) return levhaCache[key];
    const c = document.createElement('canvas'); c.width = 384; c.height = 112; const g = c.getContext('2d');
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    g.fillStyle = 'rgba(20,34,48,0.30)'; rr(6, 10, 372, 96, 46); g.fill();
    g.fillStyle = '#ffffff'; rr(2, 2, 372, 96, 46); g.fill();
    g.fillStyle = '#2b3a42'; g.beginPath(); g.arc(52, 50, 30, 0, Math.PI * 2); g.fill();
    // asma kilit
    g.fillStyle = '#ffffff'; rr(39, 46, 26, 20, 4); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.arc(52, 45, 8, Math.PI, 0); g.stroke();
    g.fillStyle = '#2b3a42'; g.textAlign = 'left'; g.textBaseline = 'middle';
    const txt = RA.t(ad); let fs = 40; g.font = '900 ' + fs + 'px Overpass, Arial, sans-serif';
    while (g.measureText(txt).width > 280 && fs > 20) { fs -= 2; g.font = '900 ' + fs + 'px Overpass, Arial, sans-serif'; }
    g.fillText(txt, 96, 54);
    const tx = new T.CanvasTexture(c); tx.encoding = T.sRGBEncoding; levhaCache[key] = tx; return tx;
  }

  // sokak lambası malzemesi: gece yanar (ws-build lambaları bununla çizer)
  WS.LAMBA = new T.MeshStandardMaterial({ color: 0x6a6a60, emissive: 0xffd27a, emissiveIntensity: 0, roughness: 0.5 });

  /* ================= Dünya ================= */
  class World {
    constructor(ws) {
      this.ws = ws; this.scene = ws.scene;
      this.cols = WS.COLS; this.rows = WS.ROWS;
      this.CW = Math.ceil(this.cols / K); this.CH = Math.ceil(this.rows / K);
      this.ar = WS.arazi(this.cols, this.rows);
      this.ox = -((this.cols - 1) / 2) * S; this.oz = -((this.rows - 1) / 2) * S;
      this.land = []; // bölge başına kara kare sayısı
      for (let cz = 0; cz < this.CH; cz++) for (let cx = 0; cx < this.CW; cx++) { let n = 0; this.cellsOf(cx, cz, (i, j) => { const a = this.tur(i, j); if (a !== A.DENIZ && a !== A.NEHIR) n++; }); this.land[cz * this.CW + cx] = n; }
      this.g = new T.Group(); this.scene.add(this.g);
      this.dyn = new T.Group(); this.g.add(this.dyn);
      this.anims = []; this.ships = new Map(); this.night = 0;
      this.reset();
      this.mats();
      this.statik();
      this.plan();
    }
    cx(i) { return this.ox + i * S; }
    cz(j) { return this.oz + j * S; }
    tur(i, j) { return i < 0 || j < 0 || i >= this.cols || j >= this.rows ? -1 : this.ar.t[j * this.cols + i]; }
    yukseklik(i, j) { return this.ar.h[j * this.cols + i]; }
    cellsOf(cx, cz, fn) { for (let j = cz * K; j < Math.min(this.rows, cz * K + K); j++) for (let i = cx * K; i < Math.min(this.cols, cx * K + K); i++) fn(i, j); }
    chunk(i, j) { return { cx: Math.floor(i / K), cz: Math.floor(j / K) }; }
    karaSayi(cx, cz) { return this.land[cz * this.CW + cx] || 0; }
    // denizden ibaret bölgeler en baştan görünür (bulut yalnızca karanın üstünde)
    reset() { this.open = new Set(WS.BASLANGIC); for (let cz = 0; cz < this.CH; cz++) for (let cx = 0; cx < this.CW; cx++) if (this.karaSayi(cx, cz) < 4) this.open.add(cx + ',' + cz); this.anims = []; this.dirty = true; }
    load(list) { this.reset(); if (Array.isArray(list)) list.forEach((k) => this.open.add(k)); }
    serialize() { return [...this.open].filter((k) => { const [cx, cz] = k.split(',').map(Number); return this.karaSayi(cx, cz) >= 4; }); }
    acikMi(i, j) { if (i < 0 || j < 0 || i >= this.cols || j >= this.rows) return true; const c = this.chunk(i, j); return this.open.has(c.cx + ',' + c.cz); }
    acikSayi() { let n = 0; for (const k of this.open) { const [cx, cz] = k.split(',').map(Number); if (this.karaSayi(cx, cz) >= 4) n++; } return n; }
    acabilir(lvl) { return this.acikSayi() < ACIK_SINIR[Math.min(lvl, ACIK_SINIR.length - 1)]; }
    // açık bir bölgeye komşu, karası olan kilitli bölge
    sinirMi(cx, cz) {
      if (cx < 0 || cz < 0 || cx >= this.CW || cz >= this.CH || this.open.has(cx + ',' + cz) || this.karaSayi(cx, cz) < 4) return false;
      return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const k = (cx + a) + ',' + (cz + b); if (!this.open.has(k)) return false; const [x, z] = [cx + a, cz + b]; return this.karaSayi(x, z) >= 4; });
    }
    sinirlar() { const out = []; for (let cz = 0; cz < this.CH; cz++) for (let cx = 0; cx < this.CW; cx++) if (this.sinirMi(cx, cz)) out.push({ cx, cz }); return out; }
    // bölgenin adı: arazisine göre (Sahil, Nehir yakası, Dağ eteği, Ova, Orman, Tarlalar…)
    ad(cx, cz) {
      const n = {}; for (const k in A) n[A[k]] = 0;
      this.cellsOf(cx, cz, (i, j) => n[this.tur(i, j)]++);
      if (n[A.OVA] >= 20) return 'Ova';
      if (n[A.DAG] >= 14) return 'Dağ eteği';
      if (n[A.DENIZ] + n[A.KUM] >= 8) return 'Sahil';
      if (n[A.NEHIR] >= 4) return 'Nehir yakası';
      if (n[A.ORMAN] >= 18) return 'Orman';
      if (n[A.TARLA] >= 14) return 'Tarlalar';
      return 'Yeni mahalle';
    }
    ac(cx, cz) {
      const k = cx + ',' + cz; if (this.open.has(k)) return null;
      this.open.add(k); this.anims.push({ k, t0: performance.now() / 1000 }); this.dirty = true;
      return this.ad(cx, cz);
    }
    // açık karaların kutusu (kamera bunu sığdırır); hepsi=true ise bütün dünya
    kutu(hepsi) {
      let i0 = 1e9, j0 = 1e9, i1 = -1e9, j1 = -1e9;
      for (let cz = 0; cz < this.CH; cz++) for (let cx = 0; cx < this.CW; cx++) {
        if (!hepsi && (!this.open.has(cx + ',' + cz) || this.karaSayi(cx, cz) < 4)) continue;
        i0 = Math.min(i0, cx * K); j0 = Math.min(j0, cz * K); i1 = Math.max(i1, Math.min(this.cols, cx * K + K) - 1); j1 = Math.max(j1, Math.min(this.rows, cz * K + K) - 1);
      }
      return { i0, j0, i1, j1 };
    }

    /* ---------- çizim ---------- */
    mats() {
      const grassT = RA.tex.clone(RA.tex.grass(), 1, 1);
      this.M = {
        su: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.water(), this.cols / 3, this.rows / 3), color: 0xffffff, roughness: 0.22, metalness: 0.08 }),
        toprak: RA.mat(0x8f7a5e, { roughness: 1 }),
        cim: new T.MeshStandardMaterial({ map: grassT, roughness: 0.95 }),
        kum: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.sand(), 1, 1), roughness: 0.95 }),
        kaya: RA.mat(0x8a8577, { roughness: 1 }),
        dag: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }),
        kar: new T.MeshStandardMaterial({ color: 0xf6f8fb, roughness: 0.8, flatShading: true }),
        yaprak: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true }),
        duz: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
        pencere: new T.MeshStandardMaterial({ color: 0x2a2f38, emissive: 0xffc96b, emissiveIntensity: 0, roughness: 0.4 }),
        bulut: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true, emissive: 0xdfe8f5, emissiveIntensity: 0.25 }),
        perde: new T.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 1, transparent: true, opacity: 0.78, depthWrite: false, emissive: 0xdfe8f5, emissiveIntensity: 0.2 }),
      };
    }
    // bir kez kurulan: su ve dağlar
    statik() {
      const M = this.M;
      const su = new T.Mesh(new T.PlaneGeometry(this.cols * S, this.rows * S), M.su);
      su.rotation.x = -Math.PI / 2; su.position.set(0, SU_Y, 0); su.receiveShadow = true; this.g.add(su); this.suMesh = su;
      const koni = new T.ConeGeometry(1.5, 1, 7); koni.translate(0, 0.5, 0);
      const dags = [], kars = [];
      for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) {
        if (this.tur(i, j) !== A.DAG) continue;
        const r = RA.rng(i * 53 + j * 911 + 5), h = this.yukseklik(i, j);
        const H = 1.1 + h * 3.1 + r() * 0.4, s = 1 + r() * 0.2, ry = r() * Math.PI;
        const p = [this.cx(i) + (r() - 0.5) * 0.26, 0, this.cz(j) + (r() - 0.5) * 0.26];
        const col = new T.Color().setHSL(0.09 + r() * 0.05, 0.12 + (1 - h) * 0.18, 0.42 + h * 0.12 + r() * 0.05);
        if (h < 0.25) col.lerp(new T.Color(0x6f8a4e), 0.55);
        dags.push({ p, s: [s, H, s], ry, col });
        if (H > 2.9) kars.push({ p: [p[0], H * 0.62, p[2]], s: [s * 0.4, H * 0.385, s * 0.4], ry, col: new T.Color(0xffffff) });
      }
      const inst = (geo, mat, list, gol) => {
        if (!list.length) return null;
        const im = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D();
        list.forEach((q, n) => { o.position.set(q.p[0], q.p[1], q.p[2]); o.rotation.set(0, q.ry || 0, 0); o.scale.set(q.s[0], q.s[1], q.s[2]); o.updateMatrix(); im.setMatrixAt(n, o.matrix); im.setColorAt(n, q.col); });
        im.castShadow = !!gol; im.receiveShadow = true; this.g.add(im); return im;
      };
      inst(koni, M.dag, dags, true);
      inst(koni, M.kar, kars, false);
    }
    // her karenin süsleri (rastgelelik kareye bağlı, bir kez hesaplanır)
    plan() {
      const G = {
        govde: (() => { const g = new T.CylinderGeometry(0.07, 0.08, 0.5, 6); g.translate(0, 0.25, 0); return g; })(),
        yuvarlak: new T.IcosahedronGeometry(0.42, 1),
        koni: new T.ConeGeometry(0.36, 1.0, 7),
        cali: new T.IcosahedronGeometry(0.25, 1),
        ev: (() => { const g = new T.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; })(),
        cati: (() => { const sh = new T.Shape(); sh.moveTo(-0.5, 0); sh.lineTo(0.5, 0); sh.lineTo(0, 1); sh.lineTo(-0.5, 0); const g = new T.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g; })(),
        pencere: new T.BoxGeometry(1, 1, 1),
        ekin: new T.BoxGeometry(1.7, 0.12, 0.22),
        semsiye: new T.ConeGeometry(0.36, 0.16, 8),
        kaya: new T.DodecahedronGeometry(0.3, 0),
      };
      const MAT = { govde: this.M.duz, yuvarlak: this.M.yaprak, koni: this.M.yaprak, cali: this.M.yaprak, ev: this.M.duz, cati: this.M.duz, pencere: this.M.pencere, ekin: this.M.yaprak, semsiye: this.M.duz, kaya: this.M.yaprak };
      const GOLGE = { govde: true, yuvarlak: true, koni: true, ev: true, cati: true };
      const per = [];
      const say = {};
      for (const k in G) say[k] = 0;
      for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) {
        const a = this.tur(i, j), list = [];
        const r = RA.rng(i * 131 + j * 977 + 7), x = this.cx(i), z = this.cz(j);
        const add = (k, px, py, pz, sx, sy, sz, ry, col) => { list.push([k, px, py, pz, sx, sy, sz, ry, col]); };
        const agac = (px, pz, s) => {
          const round = r() < 0.6;
          add('govde', px, 0, pz, s, s, s, 0, 0x7a5638);
          const f = s * (0.85 + r() * 0.35);
          if (round) add('yuvarlak', px, 0.72 * s, pz, f, f, f, r() * 6, RA.pick(LEAF, r));
          else add('koni', px, 0.75 * s, pz, f, f, f, r() * 6, RA.pick([0x3f7a3a, 0x2f6b3a, 0x497f3f], r));
        };
        const ev = (px, pz) => {
          const w = 0.9 + r() * 0.3, d = 0.75 + r() * 0.2, h = 0.55 + r() * 0.2, ry = Math.floor(r() * 4) * Math.PI / 2;
          add('ev', px, 0, pz, w, h, d, ry, RA.pick([0xf2d7b6, 0xe9e3d3, 0xf5e6c4, 0xdfe7ea, 0xf1c9b5], r));
          add('cati', px, h, pz, w + 0.16, w * 0.42, d + 0.16, ry, RA.pick([0xc0573c, 0x8e4a3a, 0xb5482f, 0x5c6f7d], r));
          add('pencere', px, h * 0.55, pz, w * 0.72, 0.15, d + 0.03, ry, 0xffffff);
        };
        if (a === A.ORMAN) { const n = 3 + Math.floor(r() * 2); for (let q = 0; q < n; q++) agac(x + (r() - 0.5) * 1.5, z + (r() - 0.5) * 1.5, 0.7 + r() * 0.35); }
        else if (a === A.CIM) {
          const q = r();
          if (q < 0.42) { const n = 1 + Math.floor(r() * 3); for (let k = 0; k < n; k++) agac(x + (r() - 0.5) * 1.3, z + (r() - 0.5) * 1.3, 0.6 + r() * 0.3); }
          else if (q < 0.56) ev(x, z);
          else if (q < 0.66) for (let k = 0; k < 3; k++) add('cali', x + (r() - 0.5) * 1.4, 0.12, z + (r() - 0.5) * 1.4, 0.85, 0.6, 0.7, r() * 6, RA.pick(LEAF, r));
        } else if (a === A.TARLA) {
          const col = RA.pick([0x9cbf4a, 0xd9c35a, 0x7fae46, 0xc9a94e], r), ry = r() < 0.5 ? 0 : Math.PI / 2;
          for (let k = 0; k < 4; k++) { const o = -0.66 + k * 0.44; add('ekin', x + (ry ? o : 0), 0.06, z + (ry ? 0 : o), 1, 1, 1, ry, col); }
          if (r() < 0.12) agac(x + 0.7, z - 0.7, 0.7);
        } else if (a === A.KUM) {
          if (r() < 0.2) { const px = x + (r() - 0.5) * 1.1, pz = z + (r() - 0.5) * 1.1; add('govde', px, 0, pz, 0.3, 1.25, 0.3, 0, 0xf2f2ec); add('semsiye', px, 0.66, pz, 1, 1, 1, 0, RA.pick([0xe5372d, 0x2f6fd6, 0xf2c230, 0x1f9d61], r)); }
          else if (r() < 0.12) add('kaya', x + (r() - 0.5) * 1.2, 0.08, z + (r() - 0.5) * 1.2, 1, 0.7, 1, r() * 6, 0x9a958a);
        } else if (a === A.OVA) {
          if (r() < 0.05) add('cali', x + (r() - 0.5) * 1.4, 0.12, z + (r() - 0.5) * 1.4, 0.85, 0.6, 0.7, r() * 6, RA.pick(LEAF, r));
        } else if (a === A.DAG) {
          if (this.yukseklik(i, j) < 0.3 && r() < 0.6) { const px = x + (r() - 0.5) * 1.6, pz = z + (r() - 0.5) * 1.6; add('govde', px, 0, pz, 0.8, 0.8, 0.8, 0, 0x6e4d33); add('koni', px, 0.6, pz, 0.8, 0.8, 0.8, 0, 0x2f6b3a); }
          if (r() < 0.35) add('kaya', x + (r() - 0.5) * 1.8, 0.1, z + (r() - 0.5) * 1.8, 1.2, 0.9, 1.2, r() * 6, 0x8a8577);
        }
        per.push(list);
        for (const q of list) say[q[0]]++;
      }
      this.per = per;
      this.ims = {};
      for (const k in G) {
        if (!say[k]) continue;
        const im = new T.InstancedMesh(G[k], MAT[k], say[k]);
        im.castShadow = !!GOLGE[k]; im.receiveShadow = true; im.count = 0; im.frustumCulled = false;
        this.ims[k] = im; this.g.add(im);
      }
      this.ims.pencere.castShadow = false;
      // zemin: kara karelerin üst yüzü (türe göre) ve toprak yanları
      const ust = new T.PlaneGeometry(S, S); ust.rotateX(-Math.PI / 2);
      const yan = new T.BoxGeometry(S, GH, S); yan.translate(0, -GH / 2 - 0.006, 0);
      let nKara = 0, nCim = 0, nKum = 0, nKaya = 0;
      for (let n = 0; n < this.ar.t.length; n++) { const a = this.ar.t[n]; if (a === A.DENIZ || a === A.NEHIR) continue; nKara++; if (a === A.KUM) nKum++; else if (a === A.DAG) nKaya++; else nCim++; }
      const z0 = (geo, mat, n) => { const im = new T.InstancedMesh(geo, mat, Math.max(1, n)); im.receiveShadow = true; im.count = 0; im.frustumCulled = false; this.g.add(im); return im; };
      this.zemin = { yan: z0(yan, this.M.toprak, nKara), cim: z0(ust, this.M.cim, nCim), kum: z0(ust, this.M.kum, nKum), kaya: z0(ust, this.M.kaya, nKaya) };
    }

    /* ---------- her yeniden kurulumda: hangi karede süs/zemin, hangi bölgede bulut ---------- */
    refresh(grid, reserved) {
      const o = new T.Object3D(), col = new T.Color();
      const dolu = (i, j) => { const c = grid.cell(i, j); return (c && c.pieces.length) || (reserved && reserved.has(i + ',' + j)); };
      const Z = this.zemin; for (const k in Z) Z[k].count = 0;
      const TINT = { [A.CIM]: 0xffffff, [A.ORMAN]: 0xd4e6c8, [A.TARLA]: 0xf2ecc0, [A.OVA]: 0xf6faea };
      const put = (im, x, y, z, sx, sy, sz, ry, c) => { o.position.set(x, y, z); o.rotation.set(0, ry || 0, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); const n = im.count++; im.setMatrixAt(n, o.matrix); if (c != null) im.setColorAt(n, col.setHex(c)); };
      for (const k in this.ims) this.ims[k].count = 0;
      for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) {
        const a = this.tur(i, j); if (a === A.DENIZ || a === A.NEHIR) continue;
        const x = this.cx(i), z = this.cz(j), bos = !dolu(i, j);
        // dağın altındaki tünel karesi de dağ olarak çizilir; başka dolu kareleri ws-build çizer
        if (!bos && a !== A.DAG) continue;
        put(Z.yan, x, 0, z, 1, 1, 1, 0);
        if (a === A.KUM) put(Z.kum, x, 0, z, 1, 1, 1, 0); else if (a === A.DAG) put(Z.kaya, x, 0, z, 1, 1, 1, 0); else put(Z.cim, x, 0, z, 1, 1, 1, 0, TINT[a] || 0xffffff);
        if (!bos && a !== A.DAG) continue;
        for (const q of this.per[j * this.cols + i]) put(this.ims[q[0]], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8]);
      }
      for (const k in Z) { Z[k].instanceMatrix.needsUpdate = true; if (Z[k].instanceColor) Z[k].instanceColor.needsUpdate = true; }
      for (const k in this.ims) { const im = this.ims[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
      if (this.dirty) this.bulutlar();
    }
    // kilitli bölgelerin üstünde bulut perdesi ve bulut kümeleri; sınır bölgelerinde ad levhası
    bulutlar() {
      this.dirty = false;
      while (this.dyn.children.length) { const c = this.dyn.children[0]; this.dyn.remove(c); if (c.isSprite) c.material.dispose(); }
      const perde = [], top = [];
      for (let cz = 0; cz < this.CH; cz++) for (let cx = 0; cx < this.CW; cx++) {
        const k = cx + ',' + cz;
        const anim = this.anims.find((q) => q.k === k);
        if (this.open.has(k) && !anim) continue;
        if (this.karaSayi(cx, cz) < 4) continue;
        const x0 = this.cx(cx * K) - S / 2, z0 = this.cz(cz * K) - S / 2;
        const w = Math.min(K, this.cols - cx * K) * S, d = Math.min(K, this.rows - cz * K) * S;
        perde.push({ k, x: x0 + w / 2, z: z0 + d / 2, w, d });
        const r = RA.rng(cx * 97 + cz * 31 + 3);
        for (let n = 0; n < 6; n++) top.push({ k, x: x0 + (0.12 + r() * 0.76) * w, y: 1.25 + r() * 0.7, z: z0 + (0.12 + r() * 0.76) * d, s: 1.4 + r() * 1.3, ry: r() * 6 });
      }
      this.perde = perde; this.top = top;
      const kutu = new T.BoxGeometry(1, 1, 1); kutu.translate(0, 0.5, 0);
      if (perde.length) { this.perdeIm = new T.InstancedMesh(kutu, this.M.perde, perde.length); this.perdeIm.renderOrder = 3; this.perdeIm.frustumCulled = false; this.dyn.add(this.perdeIm); } else this.perdeIm = null;
      if (top.length) { this.topIm = new T.InstancedMesh(RA.geo('cloudball', () => new T.IcosahedronGeometry(1, 1)), this.M.bulut, top.length); this.topIm.castShadow = false; this.topIm.frustumCulled = false; this.dyn.add(this.topIm); } else this.topIm = null;
      this.levhalar = [];
      for (const s of this.sinirlar()) {
        const sp = new T.Sprite(new T.SpriteMaterial({ map: levhaTex(this.ad(s.cx, s.cz)), depthTest: false, transparent: true }));
        sp.center.set(0.5, 0); sp.renderOrder = 19;
        const ii = Math.min(this.cols - 1, s.cx * K + K / 2), jj = Math.min(this.rows - 1, s.cz * K + K / 2);
        sp.position.set(this.cx(ii) - S / 2, 2.4, this.cz(jj) - S / 2); this.dyn.add(sp); this.levhalar.push(sp);
      }
      this.bulutYerlestir();
    }
    bulutYerlestir() {
      const o = new T.Object3D();
      const now = performance.now() / 1000;
      const e = (k) => { const a = this.anims.find((q) => q.k === k); return a ? RA.smooth(RA.clamp((now - a.t0) / 1.6, 0, 1)) : 0; };
      if (this.perdeIm) this.perde.forEach((p, n) => { const f = e(p.k); o.position.set(p.x, 0.05 + f * 2.5, p.z); o.rotation.set(0, 0, 0); o.scale.set(p.w * (1 - f * 0.3), 0.95 * (1 - f), p.d * (1 - f * 0.3)); o.updateMatrix(); this.perdeIm.setMatrixAt(n, o.matrix); });
      if (this.topIm) this.top.forEach((p, n) => { const f = e(p.k); o.position.set(p.x, p.y + f * 4, p.z); o.rotation.set(0, p.ry, 0); const s = p.s * (1 - f); o.scale.set(s * 1.3, s * 0.75, s); o.updateMatrix(); this.topIm.setMatrixAt(n, o.matrix); });
      if (this.perdeIm) this.perdeIm.instanceMatrix.needsUpdate = true;
      if (this.topIm) this.topIm.instanceMatrix.needsUpdate = true;
    }

    /* ---------- gün / gece ---------- */
    // gecelik: 0 gündüz, 1 gece (gün doğumu/batımında yumuşak geçiş)
    static gecelik(h) {
      if (h >= 7 && h <= 18) return 0;
      if (h >= 20.5 || h <= 4.5) return 1;
      if (h > 18) return RA.smooth((h - 18) / 2.5);
      return 1 - RA.smooth((h - 4.5) / 2.5);
    }
    gun(h) {
      const n = World.gecelik(h); this.night = n;
      const L = this.ws.lights, alaca = 1 - Math.abs(n - 0.5) * 2; // gün doğumu/batımı turuncusu
      L.sun.intensity = RA.lerp(2.0, 0.25, n);
      L.sun.color.setHex(0xffe2b8).lerp(new T.Color(0xff9a5a), alaca * 0.7).lerp(new T.Color(0x9fb4ff), n * 0.8);
      L.hemi.intensity = RA.lerp(0.75, 0.34, n);
      L.hemi.color.setHex(0xe6f0ff).lerp(new T.Color(0x3b4c7e), n);
      this.scene.background.setHex(0x2b3a42).lerp(new T.Color(0x0b1220), n);
      WS.LAMBA.emissiveIntensity = n * 2.6;
      this.M.pencere.emissiveIntensity = n * 1.4;
      if (this.ims.pencere) this.ims.pencere.visible = n > 0.25;
      this.M.su.color.setHex(0xffffff).lerp(new T.Color(0x5a6a94), n);
    }

    /* ---------- gemiler: bağlı limana denizden gelir, yanaşır, yük boşaltır, gider ---------- */
    gemiler(dt) {
      const city = this.ws.city; if (!city) return;
      const limanlar = city.places.filter((p) => p.conn && p.type === 'liman');
      for (const [id, sh] of this.ships) if (!limanlar.some((p) => p.id === id)) { this.g.remove(sh.g); this.ships.delete(id); }
      for (const p of limanlar) {
        let sh = this.ships.get(p.id);
        if (!sh) {
          const rih = this.rihtim(p); if (!rih) continue;
          const g = gemiModel(p.id * 17 + 3); g.scale.setScalar(0.62); this.g.add(g);
          sh = { g, rih, x0: this.cx(this.cols - 1) + S * 2.5, st: 'gel', t: 0, x: 0 };
          sh.x = sh.x0; this.ships.set(p.id, sh);
        }
        const v = 1.5, hedef = sh.rih.x;
        if (sh.st === 'gel') { sh.x = Math.max(hedef, sh.x - v * dt); if (sh.x <= hedef) { sh.st = 'yanas'; sh.t = 14; } }
        else if (sh.st === 'yanas') { sh.t -= dt; if (sh.t <= 0) sh.st = 'git'; }
        else if (sh.st === 'git') { sh.x = Math.min(sh.x0, sh.x + v * dt); if (sh.x >= sh.x0) { sh.st = 'bekle'; sh.t = 4; } }
        else if (sh.st === 'bekle') { sh.t -= dt; if (sh.t <= 0) sh.st = 'gel'; }
        sh.g.visible = sh.st !== 'bekle';
        sh.g.position.set(sh.x, SU_Y + 0.08 + Math.sin(this.ws.sim.t * 1.3 + p.id) * 0.03, sh.rih.z);
        sh.g.rotation.y = sh.st === 'git' ? 0 : Math.PI;
      }
    }
    // limanın önündeki deniz karesi ve oradan açık denize düz rota
    rihtim(p) {
      for (let r = 1; r <= 3; r++) for (const [a, b] of [[1, 0], [0, 1], [0, -1], [-1, 0], [1, 1], [1, -1]]) {
        const i = p.i + a * r, j = p.j + b * r;
        if (this.tur(i, j) !== A.DENIZ) continue;
        let ok = true; for (let q = i; q < this.cols; q++) if (this.tur(q, j) !== A.DENIZ) { ok = false; break; }
        if (ok) return { x: this.cx(i) + 0.3, z: this.cz(j), i, j };
      }
      return null;
    }

    /* ---------- kare başına ---------- */
    update(dt) { this.gemiler(dt); }
    frame(dt, now, viewD) {
      if (this.M.su.map) { this.M.su.map.offset.x = (now * 0.006) % 1; this.M.su.map.offset.y = (now * 0.004) % 1; }
      if (this.anims.length) {
        const bitti = this.anims.some((a) => now - a.t0 > 1.7);
        this.anims = this.anims.filter((a) => now - a.t0 <= 1.7);
        if (bitti) { this.dirty = true; this.bulutlar(); } else this.bulutYerlestir();
      }
      const s = RA.clamp(viewD / 60, 0.9, 2.6);
      for (const sp of this.levhalar || []) sp.scale.set(2.6 * s, 2.6 * s * (112 / 384), 1);
    }
  }
  WS.World = World;
})();

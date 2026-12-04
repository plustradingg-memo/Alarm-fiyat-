/* RAY ARASI — Atölye dünyası: deniz, nehir, dağ, orman, tarla ve ova olan bir şehir haritası.
 * Zemin tek parça bir yükselti yüzeyidir: kıyılar suya eğimle iner, dağlar gerçek sıradağlardır, haritanın
 * dışında da manzara (deniz, ormanlar, köyler) sürer ve sise karışır; tahta ya da masa yoktur.
 * Harita 8×8 karelik bölgelere ayrılır; oyun ortadaki dört bölgeyle (ilk mahalle) başlar, öbür bölgeler
 * dağınık kenarlı bulutların altındadır ve şehre yeni talepler geldikçe birer birer açılır. Ayrıca gün/gece
 * döngüsü, sokak lambalarının ışığı ve limana gelip giden gemiler burada. */
(function () {
  'use strict';
  const RA = window.RA;
  const WS = RA.WS;
  const T = THREE;
  const S = WS.S, K = 8;
  const PAY = 14;            // haritanın dışında kalan manzara payı (kare)
  const SU_Y = -0.32;        // su yüzeyi
  // arazi türleri
  const A = { CIM: 0, KUM: 1, DENIZ: 2, NEHIR: 3, DAG: 4, ORMAN: 5, TARLA: 6, OVA: 7 };
  Object.assign(WS, { A, K, SU_Y, PAY });
  // aşamaya göre en çok açık bölge (Köy, Kasaba, İlçe, Şehir, Büyükşehir)
  const ACIK_SINIR = [11, 15, 20, 27, 45]; // ilk şehir 3×3 bölgeyle (24×24 kare, planlı büyümeye yer) başlar
  /* ---------- üç harita: her şehir yuvası başka bir coğrafyada kurulur ----------
   * yon: denizin yönü; derin(i,j): kare denizin kaç kare içinde (artı: deniz); dag: [x, z, rx, rz] kütleleri;
   * ova: havalimanı ovası [i0, i1, j0, j1]; ilk: düz ve boş ilk mahalle; nehir: kare kare çizilen kollar;
   * bas: baştan açık bölgeler. 0. harita ilk sürümdeki haritanın aynısıdır (eski kayıtlar ona açılır). */
  WS.HARITALAR = [
    { ad: 'Körfez', tanim: 'Deniz doğuda, dağlar kuzeybatıda, ova güneybatıda. Nehir şehrin kuzeyinden geçer.',
      yon: { x: 1, z: 0 }, derin: (i, j) => i - (32.6 + 2.2 * Math.sin(j * 0.17 + 0.6) + 1.0 * Math.sin(j * 0.43 + 2.0)),
      dag: [[3, 4, 13, 12]], ova: [1, 15, 42, 54], ilk: [8, 28, 24, 47], tarla: (i, j) => j >= 37 && i <= 19, tohum: 0,
      nehir: [[[1, -PAY], [3, -6], [4, 0]], [[4, 0], [5, 3], [8, 6], [12, 9], [16, 11], [20, 12], [24, 14], [28, 16], [33, 17], [38, 18]]],
      bas: ['1,3', '2,3', '3,3', '1,4', '2,4', '3,4', '1,5', '2,5', '3,5'] },
    { ad: 'İki Yaka', tanim: 'Nehir şehri ikiye böler: demiryolu ve ova karşı yakada, deniz güneyde. Karşıya köprüyle geçilir.',
      yon: { x: 0, z: 1 }, derin: (i, j) => j - (49.6 + 1.7 * Math.sin(i * 0.21 + 1.0) + 0.8 * Math.sin(i * 0.5 + 2.2)),
      dag: [[38, 3, 12, 13]], ova: [26, 38, 30, 43], ilk: [0, 18, 16, 39], tarla: (i, j) => i <= 14 && j <= 13, tohum: 100,
      nehir: [[[19, -PAY], [19, 14], [21, 22], [21, 30], [19, 38], [19, 46], [20, 54]]],
      bas: ['0,2', '1,2', '2,2', '0,3', '1,3', '2,3', '0,4', '1,4', '2,4'] },
    { ad: 'Dağ Geçidi', tanim: 'Şehir vadide kurulur; deniz batıda, sıradağların ardında. Kıyıya geçitten ya da tünelle ulaşılır, ova nehrin güneyinde.',
      yon: { x: -1, z: 0 }, derin: (i, j) => (4.4 + 1.6 * Math.sin(j * 0.19 + 2.0) + 0.8 * Math.sin(j * 0.47 + 0.4)) - i,
      dag: [[13, 11, 6.5, 21], [13, 49, 6.5, 21]], ova: [24, 38, 40, 53], ilk: [20, 39, 16, 39], tarla: (i, j) => i >= 25 && j <= 12, tohum: 200,
      nehir: [[[40 + PAY - 1, 36], [26, 36], [25, 33], [20, 33], [17, 30], [3, 30]]],
      bas: ['2,2', '3,2', '4,2', '2,3', '3,3', '4,3', '2,4', '3,4', '4,4'] },
  ];
  WS.haritaNo = 0;
  WS.harita = () => WS.HARITALAR[WS.haritaNo];
  WS.derin = (i, j) => WS.harita().derin(i, j);
  Object.defineProperty(WS, 'BASLANGIC', { get: () => WS.harita().bas });
  WS.ACIK_SINIR = ACIK_SINIR;
  const SU = (a) => a === A.DENIZ || a === A.NEHIR;

  /* ---------- arazi üretimi (her oyunda aynı harita: liman, gar, havalimanı yerleri hep var) ---------- */
  function hash(i, j, s) { let h = (i * 374761393 + j * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise(x, y, s) {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y, s) => noise(x, y, s) * 0.6 + noise(x * 2.1, y * 2.1, s + 7) * 0.3 + noise(x * 4.3, y * 4.3, s + 13) * 0.1;
  WS.kiyi = (j) => 32.6 + 2.2 * Math.sin(j * 0.17 + 0.6) + 1.0 * Math.sin(j * 0.43 + 2.0); // 0. haritanın kıyısı (eski ad)

  // Haritayı ve çevresindeki manzarayı (her yanda PAY kare) üretir. t/h: oynanan harita; te/he: manzara dahil.
  WS.arazi = function (cols, rows) {
    const EW = cols + 2 * PAY, EH = rows + 2 * PAY;
    const te = new Uint8Array(EW * EH), he = new Float32Array(EW * EH);
    const ie = (i, j) => (j + PAY) * EW + (i + PAY);
    const icerde = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows;
    const H = WS.harita(), s0 = H.tohum;
    const ilk = (i, j) => i >= H.ilk[0] && i <= H.ilk[1] && j >= H.ilk[2] && j <= H.ilk[3]; // ilk mahalle düz ve boş
    for (let j = -PAY; j < rows + PAY; j++) for (let i = -PAY; i < cols + PAY; i++) {
      let a = A.CIM;
      if (H.derin(i, j) >= 0) a = A.DENIZ;
      else {
        let dm = -9; for (const [x, z, rx, rz] of H.dag) dm = Math.max(dm, 1 - Math.hypot((i - x) / rx, (j - z) / rz));
        const m = dm + (fbm(i * 0.35, j * 0.35, 3 + s0) - 0.5) * 0.7;
        if (m > 0.32 && !ilk(i, j)) { a = A.DAG; he[ie(i, j)] = RA.clamp((m - 0.32) / 0.68, 0, 1); }
        else if (i >= H.ova[0] && i <= H.ova[1] && j >= H.ova[2] && j <= H.ova[3]) a = A.OVA;
        else if (!ilk(i, j) && H.tarla(i, j) && fbm(i * 0.3, j * 0.3, 23 + s0) > 0.45) a = A.TARLA;
        else if (!ilk(i, j) && fbm(i * 0.22, j * 0.22, 11 + s0) > 0.58) a = A.ORMAN;
        else if (!icerde(i, j) && fbm(i * 0.3, j * 0.3, 23 + s0) > 0.6) a = A.TARLA;
      }
      te[ie(i, j)] = a;
    }
    // nehir: dağlardan doğar, ilk mahallenin kuzeyinden geçip denize dökülür (karelere dik komşulukla)
    const isle = (i, j) => { if (i >= -PAY && j >= -PAY && i < cols + PAY && j < rows + PAY && te[ie(i, j)] !== A.DENIZ) { te[ie(i, j)] = A.NEHIR; he[ie(i, j)] = 0; } };
    const cizgi = (P) => {
      let x = P[0][0], y = P[0][1]; isle(x, y);
      for (let k = 1; k < P.length; k++) {
        const [tx, ty] = P[k];
        while (x !== tx || y !== ty) {
          const dx = tx - x, dy = ty - y;
          if (Math.abs(dx) * (1 + (((x + y) % 2) + 2) % 2 * 0.3) >= Math.abs(dy) && dx) x += Math.sign(dx); else y += Math.sign(dy);
          isle(x, y);
        }
      }
    };
    for (const P of H.nehir) cizgi(P);
    // (her haritanın nehri kendi tanımında)
    // kumsal: denize değen kara
    const kum = [];
    for (let j = -PAY; j < rows + PAY; j++) for (let i = -PAY; i < cols + PAY; i++) {
      const a = te[ie(i, j)]; if (SU(a) || a === A.DAG) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a2, b2]) => { const ni = i + a2, nj = j + b2; return ni >= -PAY && nj >= -PAY && ni < cols + PAY && nj < rows + PAY && te[ie(ni, nj)] === A.DENIZ; })) kum.push(ie(i, j));
    }
    for (const n of kum) te[n] = A.KUM;
    const t = new Uint8Array(cols * rows), h = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { t[j * cols + i] = te[ie(i, j)]; h[j * cols + i] = he[ie(i, j)]; }
    return { t, h, cols, rows, te, he, EW, EH };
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
  // çift başlı araba vapuru: lacivert gövde, beyaz üst yapı, açık araç güvertesi; dönmeden ileri geri gider
  function feribotModel() {
    const g = new T.Group(), HL = 2.1, HW = 0.8;
    const sh = new T.Shape(); sh.moveTo(-HL, -HW); sh.lineTo(HL, -HW); sh.lineTo(HL + 0.3, -HW + 0.3); sh.lineTo(HL + 0.3, HW - 0.3); sh.lineTo(HL, HW); sh.lineTo(-HL, HW); sh.lineTo(-HL - 0.3, HW - 0.3); sh.lineTo(-HL - 0.3, -HW + 0.3); sh.lineTo(-HL, -HW);
    const hg = new T.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false }); hg.rotateX(-Math.PI / 2);
    g.add(RA.mesh(hg, RA.mat(0x1d4e89), 0, -0.22, 0));
    g.add(RA.mesh(new T.BoxGeometry(2 * HL + 0.5, 0.06, 2 * HW + 0.02), RA.mat(0xf4f4f0), 0, 0.2, 0));
    g.add(RA.mesh(new T.BoxGeometry(2 * HL + 0.4, 0.02, 2 * HW - 0.3), RA.mat(0x4f545b), 0, 0.24, 0));
    for (let q = -1; q <= 1; q++) g.add(RA.mesh(new T.BoxGeometry(0.3, 0.012, 0.04), RA.mat(0xf2f2ec), q * 1.1, 0.255, 0));
    for (const s of [-1, 1]) g.add(RA.mesh(new T.BoxGeometry(2 * HL, 0.18, 0.08), RA.mat(0xf4f4f0), 0, 0.31, s * (HW - 0.06)));
    // ortada köprü üstü: iki yandaki kulelerin üstünde, araçlar altından geçer
    for (const s of [-1, 1]) g.add(RA.mesh(RA.rbox(0.7, 0.62, 0.14, 0.03), RA.mat(0xf4f4f0), 0, 0.55, s * (HW - 0.08)));
    g.add(RA.mesh(RA.rbox(0.8, 0.24, 2 * HW + 0.06, 0.05), RA.mat(0xf4f4f0), 0, 0.96, 0));
    g.add(RA.mesh(new T.BoxGeometry(0.82, 0.09, 2 * HW + 0.08), RA.mat(0x24323f), 0, 1.0, 0));
    for (const s of [-1, 1]) g.add(RA.mesh(new T.CylinderGeometry(0.09, 0.1, 0.3, 10), RA.mat(0xe5372d), 0, 1.22, s * 0.45));
    for (const s of [-1, 1]) g.add(RA.mesh(new T.BoxGeometry(0.1, 0.05, 2 * HW - 0.3), RA.mat(0xf2c230), s * (HL + 0.25), 0.25, 0));
    const ar = [], cols = [0xd8432f, 0x2f6fd6, 0xf2c230, 0x1f9d61, 0xe9e6df, 0x7a4fc2];
    for (let n = 0; n < 6; n++) { const a = RA.mesh(RA.rbox(0.62, 0.2, 0.32, 0.06), RA.mat(cols[n]), [-1.45, -0.75, 0.95][n % 3], 0.36, n < 3 ? -0.3 : 0.3); ar.push(a); g.add(a); }
    g.userData.arabalar = ar;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    return g;
  }
  WS.feribotModel = feribotModel;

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
  // zeminin ince dokusu: gri benekler (renk köşe renklerinden gelir)
  let detayTex = null;
  function detay() {
    if (detayTex) return detayTex;
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = RA.rng(91);
    g.fillStyle = '#ededed'; g.fillRect(0, 0, n, n);
    for (let k = 0; k < 2600; k++) { const v = 205 + Math.floor(r() * 50); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; const x = r() * n, y = r() * n, rr = 0.8 + r() * 2.6; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); }
    detayTex = new T.CanvasTexture(c); detayTex.wrapS = detayTex.wrapT = T.RepeatWrapping; detayTex.anisotropy = RA.maxAniso || 8; detayTex.encoding = T.sRGBEncoding;
    return detayTex;
  }

  // sokak lambası malzemesi: gece yanar (ws-build lambaları bununla çizer)
  WS.LAMBA = new T.MeshStandardMaterial({ color: 0x6a6a60, emissive: 0xffd27a, emissiveIntensity: 0, roughness: 0.5 });
  // gökyüzü: gündüz açık mavi, gece lacivert (sis de bu renge karışır)
  const GOK = 0xb9d4e6, GOK_GECE = 0x0b1220;

  /* ================= Dünya ================= */
  class World {
    constructor(ws) {
      this.ws = ws; this.scene = ws.scene;
      this.cols = WS.COLS; this.rows = WS.ROWS;
      this.CW = Math.ceil(this.cols / K); this.CH = Math.ceil(this.rows / K);
      this.araziKur();
      this.ox = -((this.cols - 1) / 2) * S; this.oz = -((this.rows - 1) / 2) * S;
      this.g = new T.Group(); this.scene.add(this.g);
      this.dyn = new T.Group(); this.g.add(this.dyn);
      this.anims = []; this.ships = new Map(); this.night = 0;
      this.havaW = { acik: 1, yagmur: 0, sis: 0, kar: 0 }; this.havaTur = 'acik';
      this.scene.background = new T.Color(GOK);
      this.scene.fog = new T.Fog(GOK, 60, 200);
      this.reset();
      this.mats();
      this.zemin();
      this.plan();
    }
    araziKur() {
      this.ar = WS.arazi(this.cols, this.rows);
      this.EW = this.ar.EW; this.EH = this.ar.EH;
      this.land = []; // bölge başına kara kare sayısı
      for (let cz = 0; cz < this.CH; cz++) for (let cx = 0; cx < this.CW; cx++) { let n = 0; this.cellsOf(cx, cz, (i, j) => { if (!SU(this.tur(i, j))) n++; }); this.land[cz * this.CW + cx] = n; }
    }
    // başka bir haritaya geç: zemin, süsler ve bulutlar yeniden kurulur (şehir yuvası değişince)
    haritaKur(n) {
      n = RA.clamp(n | 0, 0, WS.HARITALAR.length - 1);
      if (n === WS.haritaNo) return false;
      WS.haritaNo = n;
      this.scene.remove(this.g);
      this.g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
      if (this.zgeo) this.zgeo.dispose();
      if (this.ortuTex) { this.ortuTex.dispose(); this.ortuMat.dispose(); this.ortu.geometry.dispose(); }
      this.g = new T.Group(); this.scene.add(this.g);
      this.dyn = new T.Group(); this.g.add(this.dyn);
      this.ships = new Map(); this.feri = new Map(); this.yagmur = null; this.kar = null;
      this.ortuC = null; this.ortuSabit = null; this.hs = null; this.yaprakTaban = null; this.levhalar = []; this.topIm = null;
      this.araziKur();
      this.reset(); this.zemin(); this.plan();
      return true;
    }
    cx(i) { return this.ox + i * S; }
    cz(j) { return this.oz + j * S; }
    tur(i, j) { return i < 0 || j < 0 || i >= this.cols || j >= this.rows ? -1 : this.ar.t[j * this.cols + i]; }
    // manzara dahil arazi (haritanın dışı da)
    turE(i, j) { return i < -PAY || j < -PAY || i >= this.cols + PAY || j >= this.rows + PAY ? A.DENIZ : this.ar.te[(j + PAY) * this.EW + (i + PAY)]; }
    yukseklik(i, j) { return this.ar.h[j * this.cols + i]; }
    cellsOf(cx, cz, fn) { for (let j = cz * K; j < Math.min(this.rows, cz * K + K); j++) for (let i = cx * K; i < Math.min(this.cols, cx * K + K); i++) fn(i, j); }
    chunk(i, j) { return { cx: Math.floor(i / K), cz: Math.floor(j / K) }; }
    karaSayi(cx, cz) { return this.land[cz * this.CW + cx] || 0; }
    // denizden ibaret bölgeler en baştan görünür (bulut yalnızca karanın üstünde)
    reset() { this.open = new Set(WS.BASLANGIC); for (let cz = 0; cz < this.CH; cz++) for (let cx = 0; cx < this.CW; cx++) if (this.karaSayi(cx, cz) < 4) this.open.add(cx + ',' + cz); this.anims = []; this.dirty = true; }
    load(list) { this.reset(); if (Array.isArray(list)) list.forEach((k) => this.open.add(k)); }
    serialize() { return [...this.open].filter((k) => { const [cx, cz] = k.split(',').map(Number); return this.karaSayi(cx, cz) >= 4; }); }
    acikMi(i, j) { if (i < 0 || j < 0 || i >= this.cols || j >= this.rows) return true; const c = this.chunk(i, j); return this.open.has(c.cx + ',' + c.cz); }
    // çizilebilir mi: açık bölge ya da açık bölgenin iki kare yakını (bulutun seyreldiği kenar; oradaki yol görünür ve bağlanabilir)
    cizilir(i, j) {
      if (this.acikMi(i, j)) return true;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
        const ni = i + a, nj = j + b; if (ni < 0 || nj < 0 || ni >= this.cols || nj >= this.rows) continue;
        const c = this.chunk(ni, nj); if (this.open.has(c.cx + ',' + c.cz) && this.karaSayi(c.cx, c.cz) >= 4) return true;
      }
      return false;
    }
    acikSayi() { let n = 0; for (const k of this.open) { const [cx, cz] = k.split(',').map(Number); if (this.karaSayi(cx, cz) >= 4) n++; } return n; }
    acabilir(lvl) { return this.acikSayi() < ACIK_SINIR[Math.min(lvl, ACIK_SINIR.length - 1)]; }
    // açık bir bölgeye komşu, karası olan kilitli bölge
    sinirMi(cx, cz) {
      if (cx < 0 || cz < 0 || cx >= this.CW || cz >= this.CH || this.open.has(cx + ',' + cz) || this.karaSayi(cx, cz) < 4) return false;
      return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const k = (cx + a) + ',' + (cz + b); if (!this.open.has(k)) return false; return this.karaSayi(cx + a, cz + b) >= 4; });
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
    // açık karaların kutusu (kamera bunu sığdırır); hepsi=true ise bütün harita
    kutu(hepsi) {
      let i0 = 1e9, j0 = 1e9, i1 = -1e9, j1 = -1e9;
      for (let cz = 0; cz < this.CH; cz++) for (let cx = 0; cx < this.CW; cx++) {
        if (!hepsi && (!this.open.has(cx + ',' + cz) || this.karaSayi(cx, cz) < 4)) continue;
        i0 = Math.min(i0, cx * K); j0 = Math.min(j0, cz * K); i1 = Math.max(i1, Math.min(this.cols, cx * K + K) - 1); j1 = Math.max(j1, Math.min(this.rows, cz * K + K) - 1);
      }
      return { i0, j0, i1, j1 };
    }

    /* ---------- malzemeler ---------- */
    mats() {
      this.M = {
        zemin: new T.MeshStandardMaterial({ vertexColors: true, map: detay(), roughness: 0.96 }),
        su: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.water(), 1, 1), color: 0xffffff, roughness: 0.2, metalness: 0.08, transparent: true, opacity: 0.86, depthWrite: false }),
        yaprak: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true }),
        duz: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
        pencere: new T.MeshStandardMaterial({ color: 0x2a2f38, emissive: 0xffc96b, emissiveIntensity: 0, roughness: 0.4 }),
        bulut: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true, emissive: 0xdfe8f5, emissiveIntensity: 0.25, transparent: true, opacity: 0.96 }),
      };
    }

    /* ---------- zemin: tek parça yükselti yüzeyi ---------- */
    // karenin hedef yüksekliği: kara 0, kumsal biraz alçak, nehir ve deniz suyun altında, dağ türüne göre yüksek
    hedef(i, j) {
      const a = this.turE(i, j);
      if (a === A.DENIZ) return -0.9 - RA.clamp(WS.derin(i, j) * 0.16, 0, 1.8);
      if (a === A.NEHIR) return -0.85;
      if (a === A.KUM) return -0.05;
      if (a === A.DAG) return 0.7 + 3.4 * Math.pow(this.ar.he[(j + PAY) * this.EW + (i + PAY)], 0.85);
      return 0;
    }
    zemin() {
      const EW = this.EW, EH = this.EH, VX = 2 * EW + 1, VZ = 2 * EH + 1;
      this.VX = VX; this.VZ = VZ;
      const pos = new Float32Array(VX * VZ * 3), col = new Float32Array(VX * VZ * 3), uv = new Float32Array(VX * VZ * 2);
      this.taban = new Float32Array(VX * VZ); // yapılardan önceki yükseklik
      const RENK = { [A.CIM]: new T.Color(0x86b24a), [A.ORMAN]: new T.Color(0x5f8f3b), [A.TARLA]: new T.Color(0xb3b35c), [A.OVA]: new T.Color(0x95c15e), [A.KUM]: new T.Color(0xe2cf9b), [A.NEHIR]: new T.Color(0xb9a57c), [A.DENIZ]: new T.Color(0xc6b384) };
      const kayaAlt = new T.Color(0x7f8a58), kayaUst = new T.Color(0x958e82), kar = new T.Color(0xf3f6f9), dip = new T.Color(0x4d6f7c);
      const c = new T.Color(), tmp = new T.Color();
      for (let b = 0; b < VZ; b++) for (let a = 0; a < VX; a++) {
        const n = b * VX + a;
        const x = this.ox + (a / 2 - 0.5 - PAY) * S, z = this.oz + (b / 2 - 0.5 - PAY) * S;
        pos[n * 3] = x; pos[n * 3 + 2] = z; uv[n * 2] = x / S; uv[n * 2 + 1] = z / S;
        // bu köşeye değen kareler (köşe: 4, kenar ortası: 2, merkez: 1)
        const ii = a % 2 ? [(a - 1) / 2] : [a / 2 - 1, a / 2], jj = b % 2 ? [(b - 1) / 2] : [b / 2 - 1, b / 2];
        let hs = 0, nn = 0, su = 0, dag = 0; c.setRGB(0, 0, 0);
        for (const ci of ii) for (const cj of jj) {
          const i = RA.clamp(ci, 0, EW - 1) - PAY, j = RA.clamp(cj, 0, EH - 1) - PAY;
          const t = this.turE(i, j);
          hs += this.hedef(i, j); nn++;
          if (SU(t)) su++; if (t === A.DAG) dag++;
          c.add(t === A.DAG ? kayaAlt : RENK[t]);
        }
        let h = hs / nn; c.multiplyScalar(1 / nn);
        const wDag = dag / nn;
        if (wDag > 0) h += (fbm(x * 0.21, z * 0.21, 31) - 0.5) * 1.5 * wDag * Math.min(1, h / 1.2) + (noise(x * 0.9, z * 0.9, 33) - 0.5) * 0.35 * wDag;
        if (su > 0 && su < nn) h += (noise(x * 0.7, z * 0.7, 41) - 0.5) * 0.3; // kıyı çizgisi kıvrılsın
        this.taban[n] = h;
        // renk: dağda yükseldikçe kaya, tepede kar; suyun altında derinleştikçe koyu
        if (wDag > 0) { c.lerp(tmp.copy(kayaAlt).lerp(kayaUst, RA.clamp((h - 0.8) / 1.8, 0, 1)), wDag); if (h > 2.7) c.lerp(kar, RA.clamp((h - 2.7) / 0.6, 0, 1)); }
        if (h < SU_Y) c.lerp(dip, RA.clamp((SU_Y - h) / 1.6, 0, 0.85));
        const v = 0.9 + fbm(x * 0.12, z * 0.12, 51) * 0.2;
        col[n * 3] = c.r * v; col[n * 3 + 1] = c.g * v; col[n * 3 + 2] = c.b * v;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      geo.setAttribute('color', new T.BufferAttribute(col, 3));
      geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
      this.zgeo = geo;
      this.zmesh = new T.Mesh(geo, this.M.zemin); this.zmesh.receiveShadow = true; this.zmesh.castShadow = true; this.zmesh.frustumCulled = false;
      this.g.add(this.zmesh);
      // su: suyun altına inen karelerde (yolun battığı alt geçit karesi hariç), dışarıda ufka uzanan deniz
      this.suIm = new T.InstancedMesh(RA.geo('wsSu', () => { const q = new T.PlaneGeometry(S, S); q.rotateX(-Math.PI / 2); return q; }), this.M.su, EW * EH);
      this.suIm.count = 0; this.suIm.frustumCulled = false; this.suIm.receiveShadow = true; this.suIm.renderOrder = 1; this.g.add(this.suIm);
      const yn = WS.harita().yon; // ufuk denizi: denizin olduğu yanda
      const ufuk = new T.Mesh(new T.PlaneGeometry(yn.x ? 600 : 900, yn.x ? 900 : 600), this.M.su); ufuk.rotation.x = -Math.PI / 2; ufuk.position.set(yn.x * ((this.cols / 2 + PAY) * S + 300), SU_Y, yn.z * ((this.rows / 2 + PAY) * S + 300)); ufuk.renderOrder = 1; this.g.add(ufuk);
      this.yukseklikHesapla(null);
    }
    // düz kareler (yol, ray, bina) zemine oturur; alt geçit karelerinde zeminde delik açılır
    // Yükseklikler ve delikler öncekiyle aynıysa (düzenleme düz arazide kaldıysa) zemin ağı yeniden hesaplanmaz: false döner.
    yukseklikHesapla(duz, delik) {
      const VX = this.VX, VZ = this.VZ, EW = this.EW, EH = this.EH, pos = this.zgeo.attributes.position.array;
      const yeniGeo = this.hsGeo !== this.zgeo || !this.hs;
      const h = (this.hs = this.hs || new Float32Array(VX * VZ));
      const t = (this.hsT = this.hsT && this.hsT.length === VX * VZ ? this.hsT : new Float32Array(VX * VZ));
      t.set(this.taban);
      if (duz) for (const n of duz) { const ie = n % EW, je = Math.floor(n / EW); for (let b = 2 * je; b <= 2 * je + 2; b++) for (let a = 2 * ie; a <= 2 * ie + 2; a++) t[b * VX + a] = 0; }
      let yukDegisti = yeniGeo;
      if (!yukDegisti) for (let n = 0; n < t.length; n++) if (t[n] !== h[n]) { yukDegisti = true; break; }
      const delikK = delik && delik.size ? [...delik].sort((a, b) => a - b).join(',') : '';
      const delikDegisti = yeniGeo || delikK !== this.delikK;
      if (!yukDegisti && !delikDegisti) return false;
      this.hsGeo = this.zgeo; this.delikK = delikK;
      if (yukDegisti) {
        h.set(t);
        for (let n = 0; n < VX * VZ; n++) pos[n * 3 + 1] = h[n];
        this.zgeo.attributes.position.needsUpdate = true;
      }
      // üçgenler (alt geçit kareleri hariç): yalnızca delikler değişince
      if (delikDegisti) {
        const idx = [];
        for (let je = 0; je < EH; je++) for (let ie = 0; ie < EW; ie++) {
          if (delik && delik.has(je * EW + ie)) continue;
          for (let qb = 0; qb < 2; qb++) for (let qa = 0; qa < 2; qa++) {
            const a = 2 * ie + qa, b = 2 * je + qb, v0 = b * VX + a, v1 = v0 + 1, v2 = v0 + VX, v3 = v2 + 1;
            idx.push(v0, v2, v1, v1, v2, v3);
          }
        }
        this.zgeo.setIndex(idx);
      }
      this.zgeo.computeVertexNormals();
      // su kareleri
      const o = new T.Object3D(); this.suIm.count = 0;
      for (let je = 0; je < EH; je++) for (let ie = 0; ie < EW; ie++) {
        if (delik && delik.has(je * EW + ie)) continue;
        let alt = 1e9; for (let b = 2 * je; b <= 2 * je + 2; b++) for (let a = 2 * ie; a <= 2 * ie + 2; a++) alt = Math.min(alt, h[b * VX + a]);
        if (alt > SU_Y + 0.02) continue;
        o.position.set(this.ox + (ie - PAY) * S, SU_Y, this.oz + (je - PAY) * S); o.updateMatrix();
        this.suIm.setMatrixAt(this.suIm.count++, o.matrix);
      }
      this.suIm.instanceMatrix.needsUpdate = true;
      return true;
    }
    // bir noktadaki zemin yüksekliği (süsler yokuşa otursun)
    zeminY(x, z) {
      const fa = ((x - this.ox) / S + 0.5 + PAY) * 2, fb = ((z - this.oz) / S + 0.5 + PAY) * 2;
      const a = RA.clamp(Math.floor(fa), 0, this.VX - 2), b = RA.clamp(Math.floor(fb), 0, this.VZ - 2), u = RA.clamp(fa - a, 0, 1), v = RA.clamp(fb - b, 0, 1);
      const h = this.hs, n = b * this.VX + a;
      return (h[n] * (1 - u) + h[n + 1] * u) * (1 - v) + (h[n + this.VX] * (1 - u) + h[n + this.VX + 1] * u) * v;
    }

    /* ---------- süsler: ağaç, ev, tarla, şemsiye, kaya (manzara dahil; bir kez planlanır) ---------- */
    plan() {
      const G = {
        govde: (() => { const g = new T.CylinderGeometry(0.07, 0.08, 0.5, 5, 1, true); g.translate(0, 0.25, 0); return g; })(), // gövde ince: 5 yüz, kapaksız (az üçgen)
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
      const per = [], say = {};
      for (const k in G) say[k] = 0;
      for (let je = 0; je < this.EH; je++) for (let ie = 0; ie < this.EW; ie++) {
        const i = ie - PAY, j = je - PAY, a = this.turE(i, j), list = [];
        const r = RA.rng((i + 500) * 131 + (j + 500) * 977 + 7), x = this.cx(i), z = this.cz(j);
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
          const IL = WS.harita().ilk, ilkte = i >= IL[0] && i <= IL[1] && j >= IL[2] && j <= IL[3]; // ilk şehir alanı açık ve düzenli: seyrek ağaç
          const q = ilkte ? 0.42 + r() * 0.58 * (r() < 0.12 ? 0 : 1) : r();
          if (q < 0.42) { const n = 1 + Math.floor(r() * 3); for (let k = 0; k < n; k++) agac(x + (r() - 0.5) * 1.3, z + (r() - 0.5) * 1.3, 0.6 + r() * 0.3); }
          else if (q < 0.56) { if (i < 0 || j < 0 || i >= this.cols || j >= this.rows) ev(x, z); else agac(x + (r() - 0.5) * 1.1, z + (r() - 0.5) * 1.1, 0.6 + r() * 0.3); }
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
          const hh = this.ar.he[je * this.EW + ie];
          if (hh < 0.35 && r() < 0.75) { const n = 1 + Math.floor(r() * 3); for (let q = 0; q < n; q++) { const px = x + (r() - 0.5) * 1.6, pz = z + (r() - 0.5) * 1.6; add('govde', px, 0, pz, 0.8, 0.8, 0.8, 0, 0x6e4d33); add('koni', px, 0.6, pz, 0.8, 0.8, 0.8, r() * 6, RA.pick([0x2f6b3a, 0x3f7a3a], r)); } }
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
    }

    /* ---------- her yeniden kurulumda: zemin, süs, bulut ---------- */
    // net: dışarıya giden yolların devamı için; delikIc: alt geçit kareleri ("i,j")
    refresh(grid, reserved, net, delikIc) {
      const EW = this.EW, o = new T.Object3D(), col = new T.Color();
      const dolu = (i, j) => { const c = grid.cell(i, j); return (c && c.pieces.length) || (reserved && reserved.has(i + ',' + j)); };
      // düzleşen kareler: yol/ray/bina olan kara kareleri ve dışarıya giden yolların manzaradaki devamı
      const duz = [], bos = new Set();
      for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) {
        if (!dolu(i, j)) continue;
        const n = (j + PAY) * EW + (i + PAY); bos.add(n);
        const a = this.tur(i, j); if (a !== A.NEHIR && a !== A.DAG) duz.push(n);
      }
      this.disYol = [];
      if (net) for (const e of net.entries) {
        if ((e.fam !== 'road' && e.fam !== 'rail') || e.isk) continue;
        const dv = WS.DV[e.d]; this.disYol.push(e);
        for (let k = 1; k <= PAY; k++) { const i = e.i + dv.x * k, j = e.j + dv.z * k; const n = (j + PAY) * EW + (i + PAY); bos.add(n); if (!SU(this.turE(i, j)) && this.turE(i, j) !== A.DAG) duz.push(n); }
      }
      const delik = new Set(); if (delikIc) for (const s of delikIc) { const [i, j] = s.split(',').map(Number); delik.add((j + PAY) * EW + (i + PAY)); }
      this.yukseklikHesapla(duz, delik);
      // süsler: boş karelerde, zemine oturarak. Her süsün matrisi saklanır; yalnızca altındaki zemin yüksekliği değişenler
      // yeniden hesaplanır (büyük şehirde her düzenlemede on binlerce matris yeniden kurulmasın).
      for (const k in this.ims) this.ims[k].count = 0;
      if (this.susPer !== this.per) {
        let top = 0; for (const L of this.per) top += L.length;
        this.susPer = this.per; this.susM = new Float32Array(top * 16); this.susY = new Float32Array(top).fill(NaN);
      }
      const SM = this.susM, SY = this.susY;
      let di = 0;
      for (let n = 0; n < this.per.length; n++) {
        const L = this.per[n];
        if (bos.has(n)) { di += L.length; continue; }
        for (const q of L) {
          const im = this.ims[q[0]]; const y = this.zeminY(q[1], q[3]), d16 = di * 16;
          if (y < SU_Y + 0.05 && q[0] !== 'kaya') { di++; continue; } // suya düşen süs çizilmez
          if (SY[di] !== y) { o.position.set(q[1], q[2] + y, q[3]); o.rotation.set(0, q[7] || 0, 0); o.scale.set(q[4], q[5], q[6]); o.updateMatrix(); o.matrix.toArray(SM, d16); SY[di] = y; }
          const m = im.count++, ia = im.instanceMatrix.array, m16 = m * 16;
          for (let t = 0; t < 16; t++) ia[m16 + t] = SM[d16 + t];
          if (q[8] != null) im.setColorAt(m, col.setHex(q[8]));
          di++;
        }
      }
      for (const k in this.ims) { const im = this.ims[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
      this.yaprakTaban = null; if (this.mevsimId && this.mevsimId !== 'yaz') this.mevsimUygula(); // süsler yeniden dizildi: mevsim rengi yeniden
      if (this.dirty) this.bulutlar();
    }

    /* ---------- bulutlar: kilitli bölgelerin üstünde dağınık kenarlı bulut örtüsü ve bulut kümeleri ---------- */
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
        perde.push({ k, cx, cz, x: x0 + w / 2, z: z0 + d / 2, w, d });
        const r = RA.rng(cx * 97 + cz * 31 + 3);
        for (let n = 0; n < 7; n++) top.push({ k, x: x0 + (0.08 + r() * 0.84) * w, y: 2.0 + r() * 0.9, z: z0 + (0.08 + r() * 0.84) * d, s: 1.5 + r() * 1.4, ry: r() * 6 });
      }
      for (let je = 0; je < this.EH; je += 2) for (let ie = 0; ie < this.EW; ie += 2) {
        const i = ie - PAY, j = je - PAY, dOut = Math.max(-i, i - (this.cols - 1), -j, j - (this.rows - 1));
        if (dOut < 4 || this.turE(i, j) === A.DENIZ || hash(i, j, 71) > 0.3) continue;
        top.push({ k: 'dis', x: this.cx(i) + (hash(i, j, 72) - 0.5) * 2, y: 2.2 + hash(i, j, 73) * 0.8, z: this.cz(j) + (hash(i, j, 74) - 0.5) * 2, s: 1.5 + hash(i, j, 75) * 1.4, ry: hash(i, j, 76) * 6 });
      }
      this.perde = perde; this.top = top;
      // örtü: kare başına bir piksellik maske, kenarlarda gürültüyle dağıtılmış; tek düzlem
      if (!this.ortuC) {
        const R = 3; this.ortuR = R;
        this.ortuC = document.createElement('canvas'); this.ortuC.width = this.EW * R; this.ortuC.height = this.EH * R;
        this.ortuTex = new T.CanvasTexture(this.ortuC); this.ortuTex.minFilter = T.LinearFilter; this.ortuTex.magFilter = T.LinearFilter; this.ortuTex.generateMipmaps = false;
        this.ortuMat = new T.MeshBasicMaterial({ map: this.ortuTex, transparent: true, depthWrite: false, color: 0xf4f7fb, fog: true });
        const p = new T.PlaneGeometry(this.EW * S, this.EH * S); p.rotateX(-Math.PI / 2);
        this.ortu = new T.Mesh(p, this.ortuMat); this.ortu.position.set(this.ox + (this.cols - 1) / 2 * S, 1.7, this.oz + (this.rows - 1) / 2 * S); this.ortu.renderOrder = 18;
      }
      this.g.add(this.ortu);
      if (top.length) { this.topIm = new T.InstancedMesh(RA.geo('cloudball', () => new T.IcosahedronGeometry(1, 1)), this.M.bulut, top.length); this.topIm.castShadow = false; this.topIm.frustumCulled = false; this.topIm.renderOrder = 19; this.dyn.add(this.topIm); } else this.topIm = null;
      this.levhalar = [];
      for (const s of this.sinirlar()) {
        const sp = new T.Sprite(new T.SpriteMaterial({ map: levhaTex(this.ad(s.cx, s.cz)), depthTest: false, transparent: true, fog: false }));
        sp.center.set(0.5, 0); sp.renderOrder = 20;
        const ii = Math.min(this.cols - 1, s.cx * K + K / 2), jj = Math.min(this.rows - 1, s.cz * K + K / 2);
        sp.position.set(this.cx(ii) - S / 2, 3.2, this.cz(jj) - S / 2); this.dyn.add(sp); this.levhalar.push(sp);
      }
      this.bulutYerlestir();
    }
    bulutYerlestir() {
      const now = performance.now() / 1000;
      const e = (k) => { const a = this.anims.find((q) => q.k === k); return a ? RA.smooth(RA.clamp((now - a.t0) / 1.6, 0, 1)) : 0; };
      // maske: kilitli karelerde bulut; açık bölgeden uzaklaştıkça koyulaşır, kenarlar gürültüyle dağınık olur
      const R = this.ortuR, W = this.EW * R, H = this.EH * R, g = this.ortuC.getContext('2d');
      const C = this.cols, Rw = this.rows, uz = new Float32Array(C * Rw).fill(99), kilit = new Float32Array(C * Rw), q = [];
      for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) {
        const c = this.chunk(i, j), k = c.cx + ',' + c.cz, n = j * C + i;
        if (this.tur(i, j) === A.DENIZ || this.karaSayi(c.cx, c.cz) < 4) continue;
        if (!this.open.has(k)) kilit[n] = 1; else { const an = this.anims.find((x) => x.k === k); kilit[n] = an ? 1 - e(k) : 0; }
        if (kilit[n] < 1) { uz[n] = 0; q.push(n); }
      }
      for (let h = 0; h < q.length; h++) { const n = q[h], i = n % C, j = (n - i) / C; for (let b2 = -1; b2 <= 1; b2++) for (let a2 = -1; a2 <= 1; a2++) { const ni = i + a2, nj = j + b2; if (ni < 0 || nj < 0 || ni >= C || nj >= Rw) continue; const m = nj * C + ni, dd = uz[n] + (a2 && b2 ? 1.41 : 1); if (dd < uz[m]) { uz[m] = dd; q.push(m); } } }
      // değişmeyen gürültüler bir kez hesaplanır (animasyon her karede yalnızca yoğunluğu yeniler)
      const EW = this.EW, EH = this.EH;
      if (!this.ortuSabit) {
        const nzC = new Float32Array(C * Rw); for (let n = 0; n < C * Rw; n++) { const i = n % C, j = (n - i) / C; nzC[n] = fbm(i * 0.3, j * 0.3, 63) * 0.7 + noise(i * 0.9, j * 0.9, 64) * 0.3; }
        const rampa = new Float32Array(EW * EH), dOutA = new Float32Array(EW * EH);
        for (let je = 0; je < EH; je++) for (let ie = 0; ie < EW; ie++) { const i = ie - PAY, j = je - PAY, dOut = Math.max(-i, i - (C - 1), -j, j - (Rw - 1)); dOutA[je * EW + ie] = dOut; if (dOut > 0) rampa[je * EW + ie] = RA.smooth(RA.clamp((dOut + (fbm(i * 0.3, j * 0.3, 63) - 0.5) * 4.4 - 1.2) / 5.5, 0, 1)); }
        const pxN = new Float32Array(W * H); for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) pxN[py * W + px] = 0.78 + fbm(px / R * 0.9, py / R * 0.9, 61) * 0.45;
        this.ortuSabit = { nzC, rampa, dOutA, pxN };
      }
      const { nzC, rampa, dOutA, pxN } = this.ortuSabit;
      const yog = new Float32Array(C * Rw);
      for (let n = 0; n < C * Rw; n++) { if (!kilit[n]) continue; yog[n] = kilit[n] * RA.smooth(RA.clamp((uz[n] + (nzC[n] - 0.5) * 4.4 - 0.5) / 3.6, 0, 1)); }
      // manzara dahil yoğunluk: haritanın dışı kenardan uzaklaştıkça puslanır (denizde hafif); yanındaki harita karesi
      // bulutluysa dışarısı da bulutlu, böylece oyun alanı keskin bir dikdörtgen olarak görünmez
      const yE = new Float32Array(EW * EH);
      for (let je = 0; je < EH; je++) for (let ie = 0; ie < EW; ie++) {
        const n = je * EW + ie, i = ie - PAY, j = je - PAY;
        if (dOutA[n] <= 0) { yE[n] = yog[j * C + i]; continue; }
        const kom = yog[RA.clamp(j, 0, Rw - 1) * C + RA.clamp(i, 0, C - 1)];
        const v = Math.max(rampa[n], kom * RA.clamp(1.4 - dOutA[n] * 0.08, 0, 1));
        yE[n] = this.turE(i, j) === A.DENIZ ? v * 0.45 : v;
      }
      const img = g.createImageData(W, H), d = img.data;
      for (let py = 0; py < H; py++) {
        const fy = (py + 0.5) / R - 0.5, j0 = RA.clamp(Math.floor(fy), 0, EH - 2), v = RA.clamp(fy - j0, 0, 1);
        for (let px = 0; px < W; px++) {
          const fx = (px + 0.5) / R - 0.5, i0 = RA.clamp(Math.floor(fx), 0, EW - 2), u = RA.clamp(fx - i0, 0, 1), n = j0 * EW + i0;
          let k = (yE[n] * (1 - u) + yE[n + 1] * u) * (1 - v) + (yE[n + EW] * (1 - u) + yE[n + EW + 1] * u) * v;
          k = k * pxN[py * W + px]; if (k > 1) k = 1;
          const o4 = (py * W + px) * 4; d[o4] = d[o4 + 1] = d[o4 + 2] = 255; d[o4 + 3] = Math.round(k * 0.78 * 255);
        }
      }
      g.putImageData(img, 0, 0); this.ortuTex.needsUpdate = true;
      const o = new T.Object3D();
      if (this.topIm) this.top.forEach((p, n) => { const f = e(p.k); o.position.set(p.x, p.y + f * 4, p.z); o.rotation.set(0, p.ry, 0); const s = p.s * (1 - f); o.scale.set(s * 1.3, s * 0.7, s); o.updateMatrix(); this.topIm.setMatrixAt(n, o.matrix); });
      if (this.topIm) this.topIm.instanceMatrix.needsUpdate = true;
    }

    /* ---------- gün / gece ---------- */
    // gecelik: 0 gündüz, 1 gece (gün doğumu/batımında yumuşak geçiş)
    // mevsime göre gün uzunluğu: yazın güneş erken doğup geç batar, kışın geç doğup erken batar
    static gecelik(h, mevsim) {
      const ak = { yaz: 1, kis: -1.5, sonbahar: -0.5 }[mevsim] || 0, sa = { yaz: -1, kis: 1, sonbahar: 0.3 }[mevsim] || 0;
      if (h >= 7 + sa && h <= 18 + ak) return 0;
      if (h >= 20.5 + ak || h <= 4.5 + sa) return 1;
      if (h > 18 + ak) return RA.smooth((h - 18 - ak) / 2.5);
      return 1 - RA.smooth((h - 4.5 - sa) / 2.5);
    }
    // ağaç ve zemin renkleri mevsime göre (yaz: olduğu gibi)
    mevsimAyarla(id) { if (id === this.mevsimId) return; this.mevsimId = id; this.mevsimRenk = new T.Color({ ilkbahar: 0xf3fff0, yaz: 0xffffff, sonbahar: 0xfff0d2, kis: 0xe2e8e6 }[id] || 0xffffff); this.mevsimUygula(); }
    mevsimUygula() {
      const id = this.mevsimId || 'yaz', c = new T.Color(), t = new T.Color();
      const GUZ = [0xd9822b, 0xc94f2a, 0xe0b23a, 0xb86a2a, 0x9aa83a, 0xe39a3a];
      this.yaprakTaban = this.yaprakTaban || {};
      for (const k of ['yuvarlak', 'cali', 'koni']) {
        const im = this.ims[k]; if (!im || !im.instanceColor) continue;
        const a = im.instanceColor.array;
        if (!this.yaprakTaban[k]) this.yaprakTaban[k] = Float32Array.from(a.subarray(0, im.count * 3));
        const b = this.yaprakTaban[k];
        for (let n = 0; n < im.count; n++) {
          c.setRGB(b[n * 3], b[n * 3 + 1], b[n * 3 + 2]);
          const hs = ((n * 2654435761) >>> 0) / 4294967296;
          if (k === 'koni') { if (id === 'kis') c.lerp(t.setHex(0xf4f7fb), 0.3); }
          else if (id === 'ilkbahar') { if (k === 'yuvarlak' && hs < 0.16) c.setHex(hs < 0.08 ? 0xf4a7c0 : 0xfbe3ea); else c.lerp(t.setHex(0x9fd86a), 0.3); }
          else if (id === 'sonbahar') c.lerp(t.setHex(GUZ[Math.floor(hs * GUZ.length)]), 0.82);
          else if (id === 'kis') c.lerp(t.setHex(k === 'yuvarlak' ? 0x6e5a48 : 0x7d6f5c), 0.8).lerp(t.setHex(0xf2f5f9), hs < 0.5 ? 0.14 : 0.04);
          a[n * 3] = c.r; a[n * 3 + 1] = c.g; a[n * 3 + 2] = c.b;
        }
        im.instanceColor.needsUpdate = true;
      }
    }
    gun(h) {
      const n = World.gecelik(h, this.mevsimId); this.night = n;
      const L = this.ws.lights, alaca = 1 - Math.abs(n - 0.5) * 2; // gün doğumu/batımı turuncusu
      L.sun.intensity = RA.lerp(2.0, 0.25, n);
      L.sun.color.setHex(0xffe2b8).lerp(new T.Color(0xff9a5a), alaca * 0.7).lerp(new T.Color(0x9fb4ff), n * 0.8);
      L.hemi.intensity = RA.lerp(0.75, 0.34, n);
      L.hemi.color.setHex(0xe6f0ff).lerp(new T.Color(0x3b4c7e), n);
      this.scene.background.setHex(GOK).lerp(new T.Color(0xf2b48a), alaca * 0.45).lerp(new T.Color(GOK_GECE), n);
      if (this.scene.fog) this.scene.fog.color.copy(this.scene.background);
      WS.LAMBA.emissiveIntensity = n * 2.6;
      this.M.pencere.emissiveIntensity = n * 1.4;
      if (this.ims.pencere) this.ims.pencere.visible = n > 0.25;
      this.M.su.color.setHex(0xffffff).lerp(new T.Color(0x5a6a94), n);
      // hava: yağmurda gri ve loş, karda açık gri gök ve beyazlayan zemin, siste soluk
      const W = this.havaW, gun = 1 - n;
      L.sun.intensity *= 1 - (W.yagmur * 0.5 + W.kar * 0.22 + W.sis * 0.32);
      L.hemi.intensity *= 1 - (W.yagmur * 0.28 + W.sis * 0.12);
      this.M.zemin.color.setHex(0xffffff).lerp(new T.Color(0xb4bcc4), W.yagmur * 0.55); // ıslak zemin koyulaşır
      if (this.mevsimRenk) this.M.zemin.color.multiply(this.mevsimRenk);
      this.scene.background.lerp(new T.Color(0x8e9aa5), W.yagmur * 0.6 * gun).lerp(new T.Color(0xdde4ec), W.kar * 0.55 * gun).lerp(new T.Color(0xc9cfd4), W.sis * 0.75 * gun);
      if (this.scene.fog) this.scene.fog.color.copy(this.scene.background);
      this.M.zemin.emissive.setHex(0xe8eef6); this.M.zemin.emissiveIntensity = Math.max(W.kar, this.mevsimId === 'kis' ? 0.5 : 0) * 0.34 * (1 - n * 0.7);
      this.M.su.color.lerp(new T.Color(0x7d8c99), W.yagmur * 0.4);
      if (this.ortuMat) this.ortuMat.color.setHex(0xf4f7fb).lerp(new T.Color(0x263048), n);
      this.M.bulut.color.setHex(0xffffff).lerp(new T.Color(0x66708e), n); this.M.bulut.emissiveIntensity = 0.25 * (1 - n * 0.6);
    }
    // sis kameranın uzaklığına göre: yakındaki şehir net, ufuk sise karışır
    sis(d) { const f = this.scene.fog; if (!f) return; this.sonD = d; const w = this.havaW ? this.havaW.sis : 0; f.near = d * (1.25 - 0.7 * w); f.far = d * (3.2 - 1.4 * w); }

    /* ---------- hava: yağmur çizgileri, kar taneleri (kameranın baktığı yerin çevresinde) ---------- */
    havaAyarla(tur) { this.havaTur = tur; }
    yagisKur() {
      const N = 900, M = 1300;
      const yg = new T.BufferGeometry(); yg.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3));
      this.yagmur = new T.LineSegments(yg, new T.LineBasicMaterial({ color: 0xdfe8f2, transparent: true, opacity: 0, depthWrite: false }));
      this.yagmur.frustumCulled = false; this.yagmur.renderOrder = 21; this.g.add(this.yagmur);
      const kg = new T.BufferGeometry(); kg.setAttribute('position', new T.BufferAttribute(new Float32Array(M * 3), 3));
      this.kar = new T.Points(kg, new T.PointsMaterial({ color: 0xffffff, size: 0.3, map: RA.tex.glow(), transparent: true, opacity: 0, depthWrite: false }));
      this.kar.frustumCulled = false; this.kar.renderOrder = 21; this.g.add(this.kar);
      const r = RA.rng(5);
      this.yo = new Float32Array(N * 3); for (let k = 0; k < N * 3; k++) this.yo[k] = r();
      this.ko = new Float32Array(M * 3); for (let k = 0; k < M * 3; k++) this.ko[k] = r();
    }
    yagis(dt, now, viewD, hedef) {
      const W = this.havaW;
      if (W.yagmur < 0.02 && W.kar < 0.02) { if (this.yagmur) { this.yagmur.visible = false; this.kar.visible = false; } return; }
      if (!this.yagmur) this.yagisKur();
      const B = RA.clamp(viewD * 0.95, 30, 110), H = RA.clamp(viewD * 0.35, 12, 34), tx = hedef ? hedef.x : 0, tz = hedef ? hedef.z : 0;
      this.yagmur.visible = W.yagmur > 0.02; this.kar.visible = W.kar > 0.02;
      if (this.yagmur.visible) {
        this.yagmur.material.opacity = 0.55 * W.yagmur;
        const yo = this.yo, p = this.yagmur.geometry.attributes.position.array, n = yo.length / 3;
        for (let k = 0; k < n; k++) {
          yo[k * 3 + 1] = (yo[k * 3 + 1] - dt * 1.6 + 1) % 1;
          const x = tx + (yo[k * 3] - 0.5) * B, z = tz + (yo[k * 3 + 2] - 0.5) * B, y = yo[k * 3 + 1] * H;
          p[k * 6] = x; p[k * 6 + 1] = y; p[k * 6 + 2] = z; p[k * 6 + 3] = x + 0.05; p[k * 6 + 4] = y + 0.7; p[k * 6 + 5] = z + 0.03;
        }
        this.yagmur.geometry.attributes.position.needsUpdate = true;
      }
      if (this.kar.visible) {
        this.kar.material.opacity = 0.95 * W.kar; this.kar.material.size = RA.clamp(viewD / 160, 0.22, 0.6);
        const ko = this.ko, p = this.kar.geometry.attributes.position.array, n = ko.length / 3;
        for (let k = 0; k < n; k++) {
          ko[k * 3 + 1] = (ko[k * 3 + 1] - dt * 0.09 + 1) % 1;
          p[k * 3] = tx + (ko[k * 3] - 0.5) * B + Math.sin(now * 0.7 + k) * 0.4; p[k * 3 + 1] = ko[k * 3 + 1] * H; p[k * 3 + 2] = tz + (ko[k * 3 + 2] - 0.5) * B;
        }
        this.kar.geometry.attributes.position.needsUpdate = true;
      }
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
          sh = { g, rih, u0: rih.uz + S * 6, st: 'gel', t: 0, u: 0 };
          sh.u = sh.u0; this.ships.set(p.id, sh);
        }
        const v = 1.5, yn = sh.rih.yn;
        if (sh.st === 'gel') { sh.u = Math.max(0, sh.u - v * dt); if (sh.u <= 0) { sh.st = 'yanas'; sh.t = 14; } }
        else if (sh.st === 'yanas') { sh.t -= dt; if (sh.t <= 0) { sh.st = 'git'; if (RA.ortam && this.ws.sesGuc) RA.ortam.olay('vapur', this.ws.sesGuc(sh.rih.x, sh.rih.z) * 0.8); } }
        else if (sh.st === 'git') { sh.u = Math.min(sh.u0, sh.u + v * dt); if (sh.u >= sh.u0) { sh.st = 'bekle'; sh.t = 4; } }
        else if (sh.st === 'bekle') { sh.t -= dt; if (sh.t <= 0) sh.st = 'gel'; }
        sh.g.visible = sh.st !== 'bekle';
        sh.g.position.set(sh.rih.x + yn.x * sh.u, SU_Y + 0.08 + Math.sin(this.ws.sim.t * 1.3 + p.id) * 0.03, sh.rih.z + yn.z * sh.u);
        sh.g.rotation.y = sh.st === 'git' ? Math.atan2(-yn.z, yn.x) : Math.atan2(yn.z, -yn.x);
      }
    }
    // limanın önündeki deniz karesi ve oradan açık denize düz rota (denizin yönünde)
    rihtim(p) {
      const yn = WS.harita().yon, px = yn.z, pz = yn.x; // dik yön
      for (let r = 1; r <= 3; r++) for (const [a, b] of [[yn.x, yn.z], [px, pz], [-px, -pz], [-yn.x, -yn.z], [yn.x + px, yn.z + pz], [yn.x - px, yn.z - pz]]) {
        const i = p.i + a * r, j = p.j + b * r;
        if (this.tur(i, j) !== A.DENIZ) continue;
        let ok = true, q = 1; for (; ; q++) { const t = this.tur(i + yn.x * q, j + yn.z * q); if (t === -1) break; if (t !== A.DENIZ) { ok = false; break; } }
        if (ok) return { x: this.cx(i) + 0.3 * yn.x, z: this.cz(j) + 0.3 * yn.z, i, j, yn, uz: (q - 1) * S };
      }
      return null;
    }

    /* ---------- kare başına ---------- */
    /* ---------- feribot: iskeleye yanaşır, araç indirir/bindirir, açığa çıkıp geri gelir ---------- */
    feribotlar(dt) {
      const net = this.ws.net, isk = net ? net.entries.filter((e) => e.isk) : [];
      this.feri = this.feri || new Map();
      for (const [k, F] of this.feri) if (!isk.some((e) => e.i + ',' + e.j === k)) { this.g.remove(F.g); this.feri.delete(k); }
      for (const e of isk) {
        const k = e.i + ',' + e.j; let F = this.feri.get(k);
        const dv = WS.DV[e.d], rnd = this.feriRnd || (this.feriRnd = RA.rng(97));
        if (!F) {
          const g = feribotModel(); g.scale.setScalar(0.72); this.g.add(g);
          const dock = S / 2 + 1.5 + 2.4 * 0.72;
          F = { g, d: e.d, x: this.cx(e.i), z: this.cz(e.j), dock, far: dock + 22, u: dock + 14, st: 'gel', t: 0, yuk: 3, ind: 0, bin: 0, sefer: 0 };
          g.rotation.y = Math.atan2(dv.z, -dv.x); this.feri.set(k, F);
        }
        if (F.st === 'gel') { F.u = Math.max(F.dock, F.u - Math.min(2.4, 0.35 + (F.u - F.dock) * 0.45) * dt); if (F.u <= F.dock + 0.001) { F.st = 'yanas'; F.t = 12; F.ind = 0; F.bin = 0; } }
        else if (F.st === 'yanas') { F.t -= dt; if (F.t <= 0) { F.st = 'git'; F.sefer++; if (RA.ortam && this.ws.sesGuc) RA.ortam.olay('vapur', this.ws.sesGuc(F.x, F.z)); } }
        else if (F.st === 'git') { F.u = Math.min(F.far, F.u + Math.min(2.4, 0.35 + (F.u - F.dock) * 0.45) * dt); if (F.u >= F.far) { F.st = 'bekle'; F.t = 2; } }
        else if (F.st === 'bekle') { F.t -= dt; if (F.t <= 0) { F.st = 'gel'; F.yuk = 2 + Math.floor(rnd() * 3); } }
        const yuk = F.st === 'git' || F.st === 'bekle' ? F.bin : F.st === 'gel' ? F.yuk : Math.max(0, F.yuk - F.ind) + F.bin;
        F.g.userData.arabalar.forEach((a, n) => { a.visible = n < Math.min(6, yuk); });
        F.g.visible = F.st !== 'bekle';
        F.g.position.set(F.x + dv.x * F.u, SU_Y + 0.08 + Math.sin(this.ws.sim.t * 1.1 + F.x) * 0.025, F.z + dv.z * F.u);
      }
    }
    feribot(i, j) { return this.feri ? this.feri.get(i + ',' + j) || null : null; }
    update(dt) { this.gemiler(dt); this.feribotlar(dt); }
    frame(dt, now, viewD, hedef) {
      // hava geçişi birkaç saniyede yumuşakça olur
      for (const k in this.havaW) this.havaW[k] += ((k === this.havaTur ? 1 : 0) - this.havaW[k]) * Math.min(1, (dt || 0) * 0.5);
      if (this.sonD) this.sis(this.sonD);
      if (this.M.su.map) { this.M.su.map.offset.x = (now * 0.006) % 1; this.M.su.map.offset.y = (now * 0.004) % 1; }
      if (this.anims.length) {
        const bitti = this.anims.some((a) => now - a.t0 > 1.7);
        this.anims = this.anims.filter((a) => now - a.t0 <= 1.7);
        if (bitti) { this.dirty = true; this.bulutlar(); } else this.bulutYerlestir();
      }
      // bölge levhaları ekranda okunur boyda kalır (yaklaşık 110 piksel genişlik, yazı ~11 piksel); yan yana iki
      // bölgenin levhası birbirine değmesin diye en çok 15 birim (bölge 16 birim)
      const gen = RA.clamp((110 * (viewD || 60)) / (this.pikselBirim || 1700), 2.4, 15);
      for (const sp of this.levhalar || []) sp.scale.set(gen, gen * (112 / 384), 1);
    }
  }
  WS.World = World;
})();

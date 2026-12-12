/* RAY ARASI — Bölümler: 3B maket (tahta, binalar, nehir, ray, serbest yollar, köprüler, ışıklar, işaretler) */
(function () {
  'use strict';
  const RA = window.RA;
  const LV = RA.LV;
  const WS = RA.WS;
  const T = THREE;
  const M = RA.M;
  const rb = RA.rbox, mesh = RA.mesh;
  const GH = 0.6;

  let MAT = null;
  /* ---------- hava ve gün saati (bölümün `hava` alanı) ----------
     gok: gökyüzü (üst, orta, alt), hemi/gunes: ışık, sis: üstel sis yoğunluğu, zemin: çimen rengi çarpanı,
     yagis: 'yagmur' | 'kar', gece: sokak lambaları ve pencere ışıkları yanar */
  const HAVA = {
    gun: null,
    aksam: { gok: ['#3b3f7a', '#e0718a', '#ffc27a'], hemi: [0xffc9a8, 0x5a4a6a, 0.62], gunes: [0xff9a55, 1.5, [-24, 10, 8]], zemin: 0xe8c9a8 },
    gece: { gok: ['#070b1e', '#16244a', '#2b3d6b'], hemi: [0x5a72b8, 0x1b1e2e, 0.34], gunes: [0x9db6ff, 0.42, [10, 24, -8]], zemin: 0x6f84b8, gece: true, pozlama: 1.12 },
    yagmur: { gok: ['#3f4a57', '#66727e', '#8f9aa5'], hemi: [0xc2ccd8, 0x4a525c, 0.62], gunes: [0xd8e0ea, 0.62, [-12, 26, 10]], zemin: 0x8fa58a, sis: [0x8c97a2, 0.7, 1.9], yagis: 'yagmur', islak: true },
    kar: { gok: ['#5f7894', '#9bb0c6', '#cfdae5'], hemi: [0xdce8ff, 0x6c7a90, 0.66], gunes: [0xfff1de, 1.25, [-12, 26, 10]], zemin: 0xffffff, kar: true, sis: [0xc9d5e2, 1.15, 3.2], yagis: 'kar', pozlama: 0.84 },
    sis: { gok: ['#9aa6b2', '#bcc6cf', '#d6dde3'], hemi: [0xe6ebf0, 0x737981, 0.78], gunes: [0xf2f4f6, 0.8, [-12, 26, 10]], zemin: 0xa9bea2, sis: [0xc6cfd7, 0.72, 1.75], pozlama: 0.95 },
    firtina: { gok: ['#0b1020', '#1c2742', '#33415f'], hemi: [0x6f86c4, 0x22252f, 0.55], gunes: [0xa9bcf0, 0.55, [10, 24, -8]], zemin: 0x7486ad, sis: [0x2a3550, 1.0, 2.6], yagis: 'yagmur', gece: true, islak: true, pozlama: 1.12 },
  };
  LV.HAVA = HAVA;
  const gokDokusu = (r) => canvasTex('gok' + r.join(), 16, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, r[0]); gr.addColorStop(0.55, r[1]); gr.addColorStop(1, r[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const karDokusu = () => RA.tex.clone(canvasTexK('kar', 256, (g, s) => { g.fillStyle = '#dfe7f0'; g.fillRect(0, 0, s, s); const rnd = RA.rng(5); for (let i = 0; i < 2600; i++) { g.fillStyle = ['#cdd8e5', '#f4f7fb', '#c3cfdd', '#e8eef5', '#b8c6d6'][i % 5]; const r = 0.6 + rnd() * 2.6; const x = rnd() * s, y = rnd() * s; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); if (x < r) { g.beginPath(); g.arc(x + s, y, r, 0, Math.PI * 2); g.fill(); } if (y < r) { g.beginPath(); g.arc(x, y + s, r, 0, Math.PI * 2); g.fill(); } } }), 5, 8);
  // kare dokuyu (yinelenen) çizim katmanında üretir
  const texK = {};
  function canvasTexK(key, size, draw) {
    if (texK[key]) return texK[key];
    const K = 2, c = document.createElement('canvas'); c.width = c.height = size * K; const g = c.getContext('2d'); g.scale(K, K); draw(g, size);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = RA.maxAniso || 8; texK[key] = t; return t;
  }
  function mats() {
    if (MAT) return MAT;
    MAT = {
      grass: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.grass(), 5, 8), roughness: 0.95 }),
      asphalt: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.asphalt(), 1, 1), roughness: 0.92 }),
      curb: RA.mat(0xd9d6cc, { roughness: 0.9 }),
      deck: RA.mat(0x8f8b82, { roughness: 0.85 }),
      parapet: RA.mat(0xe8e4da, { roughness: 0.8 }),
      pillar: RA.mat(0xa9a59b, { roughness: 0.85 }),
      rail: RA.mat(0xf2f2ec, { roughness: 0.6 }),
      line: RA.mat(0xf4f4ee, { roughness: 0.7 }),
      dash: new T.MeshBasicMaterial({ map: RA.tex.dash(), transparent: true, depthWrite: false }),
      railing: RA.mat(0x7f8a96, { roughness: 0.4, metalness: 0.5 }),
      lampHead: new T.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffe9a8, emissiveIntensity: 0.9 }),
      water: new T.MeshStandardMaterial({ color: 0x3f8fd0, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.92 }),
      bank: RA.mat(0xc8b98f, { roughness: 1 }),
      gravel: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.gravel(), 1, 1), roughness: 1 }),
      steel: RA.mat(0x9aa1aa, { roughness: 0.35, metalness: 0.6 }),
      sleeper: RA.mat(0x6b4e3a, { roughness: 0.9 }),
      wood: RA.mat(0x9a6b43, { roughness: 0.8 }),
      table: RA.mat(0xf1e3c6, { roughness: 1 }),
      cloud: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true, emissive: 0xdfe8f5, emissiveIntensity: 0.25 }),
      drive: RA.mat(0x5a5e66, { roughness: 0.9 }),
      // demiryolu
      ballast: new T.MeshStandardMaterial({ map: RA.tex.clone(RA.tex.gravel(), 1, 1), color: 0xcfc6b8, roughness: 1 }),
      railSteel: RA.mat(0x8d949c, { roughness: 0.3, metalness: 0.7 }),
      tie: RA.mat(0x6b4e3a, { roughness: 0.9 }),
      hill: RA.mat(0x6e9b48, { roughness: 1, flatShading: true }),
      rock: RA.mat(0x8c8579, { roughness: 1, flatShading: true }),
      portal: RA.mat(0xb7ab96, { roughness: 0.95 }),
      dark: new T.MeshBasicMaterial({ color: 0x0d0f12 }),
      // havalimanı
      // taksi yolu ve apron koyu, sakin gri: renkli uçaklar ve rozetleri net seçilir (açık beton göz yoruyordu)
      concrete: RA.mat(0x565c63, { roughness: 0.92 }),
      apron: RA.mat(0x60666d, { roughness: 0.95 }),
      runway: RA.mat(0x3a3d44, { roughness: 0.9 }),
      yline: RA.mat(0xf2c230, { roughness: 0.6 }),
      blueL: new T.MeshStandardMaterial({ color: 0x0a1630, emissive: 0x3b6dff, emissiveIntensity: 1.6 }),
      glass: RA.mat(0x8fc3e0, { roughness: 0.15, metalness: 0.3 }),
      // gerçekçi havalimanı: taksi yolu beton çekirdek + koyu asfalt omuz, terminal, körük, çit, levhalar
      taxiCore: RA.mat(0x60666d, { roughness: 0.92 }),
      taxiShoulder: RA.mat(0x4a4f56, { roughness: 0.96 }),
      fence: RA.mat(0x8d949b, { roughness: 0.5, metalness: 0.4 }),
      signK: RA.mat(0x1d2126, { roughness: 0.6 }),
      signR: RA.mat(0xc8261e, { roughness: 0.6 }),
      term: RA.mat(0xeef0f2, { roughness: 0.7 }),
      termCam: RA.mat(0x5d8fb0, { roughness: 0.12, metalness: 0.45 }),
      koruk: RA.mat(0xd7dbe0, { roughness: 0.5, metalness: 0.2 }),
      papiR: new T.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1f, emissiveIntensity: 2.2 }),
      papiW: new T.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff4dc, emissiveIntensity: 2.0 }),
      esikL: new T.MeshStandardMaterial({ color: 0x002200, emissive: 0x3bff6a, emissiveIntensity: 1.8 }),
      taxiMavi: new T.MeshStandardMaterial({ color: 0x0a1630, emissive: 0x3b6dff, emissiveIntensity: 2.2 }),
      taxiYesil: new T.MeshStandardMaterial({ color: 0x002210, emissive: 0x33ff88, emissiveIntensity: 1.6 }),
    };
    return MAT;
  }
  // moda göre yol genişliği (yarım): kenar, köprü korkuluğu, belirsiz kesişim yüzeyi
  const HALF = { road: 0.86, rail: 0.66, air: 1.14 };
  // çokgenin kenarlarına en kısa uzaklık
  function polyDist(poly, x, z) {
    let d = 1e9;
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
      const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1, t = RA.clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1);
      d = Math.min(d, Math.hypot(ax + vx * t - x, az + vz * t - z));
    }
    return d;
  }
  // [x,z] çoklu çizgiye en kısa uzaklık; örnek çözümün çizgileri (havalimanı süslerini yolların dışına koymak için)
  function segDist(pts, x, z) {
    let d = 1e9;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1, t = RA.clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1);
      d = Math.min(d, Math.hypot(ax + vx * t - x, az + vz * t - z));
    }
    return d;
  }
  const cozumCizgi = (level) => (level.solution || []).filter((q) => Array.isArray(q[1]) && Array.isArray(q[1][0])).map((q) => q[1]);
  const HILL_B = 0.9; // dağın eteği: çokgenden bu kadar taşar
  const clipHill = (poly) => poly.map(([x, z]) => [RA.clamp(x, -LV.C.W / 2 + 0.05 + HILL_B, LV.C.W / 2 - 0.05 - HILL_B), RA.clamp(z, -LV.C.D / 2 + 0.05 + HILL_B, LV.C.D / 2 - 0.05 - HILL_B)]);
  // dağ yüksekliği: kenardan içeri doğru yumuşakça yükselir (eteği çokgenden HILL_B taşar), tepesi hafif engebeli
  function hillHeight(poly, x, z) {
    const inside = LV.geo.inPoly(poly, x, z), d = polyDist(poly, x, z), sd = inside ? d : -d;
    const k = RA.clamp((sd + HILL_B) / 1.6, 0, 1);
    const n = Math.sin(x * 1.7 + z * 0.6) * 0.5 + Math.sin(z * 1.3 - x * 0.9) * 0.5;
    return k <= 0 ? -0.05 : (k * k * (3 - 2 * k)) * (1.9 + Math.min(1, Math.max(0, sd) / 2.5) * 0.9) + (inside ? n * 0.18 * Math.min(1, sd) : 0);
  }

  // yüksekliği değişen şerit: üst yüzey (sağ vektör = (-tz, tx))
  function ribbonY(path, x0, x1, yf, lift, step, vScale) {
    const n = Math.max(2, Math.ceil(path.length / (step || 0.2)) + 1);
    const pos = [], nor = [], uv = [], idx = [];
    const P = {}, Tn = {};
    for (let i = 0; i < n; i++) {
      const s = (path.length * i) / (n - 1);
      path.at(s, P); path.tan(s, Tn);
      const rx = -Tn.z, rz = Tn.x, y = yf(s) + lift;
      pos.push(P.x + rx * x0, y, P.z + rz * x0, P.x + rx * x1, y, P.z + rz * x1);
      nor.push(0, 1, 0, 0, 1, 0);
      uv.push(0, s * (vScale || 1), 1, s * (vScale || 1));
      if (i > 0) { const q = (i - 1) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  // dikey yan yüzey (köprü kenarı): x ofsetinde y(s)+top ile y(s)+bot arası
  function wallY(path, x, yf, top, bot, step, flip) {
    const n = Math.max(2, Math.ceil(path.length / (step || 0.25)) + 1);
    const pos = [], idx = [];
    const P = {}, Tn = {};
    for (let i = 0; i < n; i++) {
      const s = (path.length * i) / (n - 1);
      path.at(s, P); path.tan(s, Tn);
      const rx = -Tn.z, rz = Tn.x, y = yf(s);
      pos.push(P.x + rx * x, y + top, P.z + rz * x, P.x + rx * x, Math.max(0.01, y + bot), P.z + rz * x);
      if (i > 0) { const q = (i - 1) * 2; if (flip) idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  const texCache = {};
  // tabela, rozet, işaret dokuları iki kat çözünürlükte çizilir (yüksek yoğunluklu ekranlarda keskin yazı)
  function canvasTex(key, w, h, draw) {
    if (texCache[key]) return texCache[key];
    const K = 2, c = document.createElement('canvas'); c.width = w * K; c.height = h * K; const g = c.getContext('2d'); g.scale(K, K);
    draw(g, w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = RA.maxAniso || 8; texCache[key] = t; return t;
  }
  // pist numarası (beyaz, saydam zemin): üstte paralel pist harfi (L/C/R), altta iki haneli yön
  const pistNoTex = (no, harf) => canvasTex('pistno' + no + harf, 64, harf ? 112 : 64, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 46px Fredoka, "Arial Narrow", Arial, sans-serif';
    if (harf) g.fillText(harf, w / 2, 26);
    g.fillText(no, w / 2, h - 30);
  });
  // iniş anında tekerlek dumanı: yumuşak beyaz-gri leke
  const dumanTex = () => canvasTex('duman', 64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(236,238,240,0.95)'); gr.addColorStop(0.5, 'rgba(220,224,228,0.55)'); gr.addColorStop(1, 'rgba(220,224,228,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  // biçilmiş çim: piste paralel açık-koyu şeritler (çimenin üstüne yarı saydam serilir)
  const bicimTex = () => { const t = canvasTex('bicim', 4, 64, (g, w, h) => { g.fillStyle = 'rgba(255,255,240,0.11)'; g.fillRect(0, 0, w, h / 2); g.fillStyle = 'rgba(20,40,10,0.05)'; g.fillRect(0, h / 2, w, h / 2); }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // gökyüzü: yukarıdan aşağı açılan mavi (menü için bulutlu ve tepeli)
  RA.skyTexture = function (menu) {
    return canvasTex('sky' + (menu ? 'm' : ''), menu ? 512 : 16, menu ? 1024 : 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5fb8ff'); gr.addColorStop(0.55, '#a9dcff'); gr.addColorStop(1, '#e6f7ff');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      if (!menu) return;
      const cloud = (x, y, s) => { g.fillStyle = 'rgba(255,255,255,0.92)'; for (const [dx, dy, r] of [[0, 0, 1], [0.9, 0.15, 0.8], [-0.9, 0.2, 0.75], [0.35, -0.45, 0.75], [-0.4, -0.3, 0.6]]) { g.beginPath(); g.arc(x + dx * s * 40, y + dy * s * 40, r * s * 34, 0, Math.PI * 2); g.fill(); } };
      cloud(90, 120, 1.1); cloud(400, 70, 0.9); cloud(300, 300, 0.7); cloud(60, 520, 0.8); cloud(450, 640, 1.0); cloud(220, 820, 0.7);
      const hill = (y, col, amp, ph) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / w * Math.PI * 2 + ph) * amp + Math.sin(x / w * Math.PI * 5 + ph * 2) * amp * 0.35); g.lineTo(w, h); g.fill(); };
      hill(h - 120, '#8fd36b', 26, 0.4); hill(h - 70, '#6cc251', 22, 2.1);
    });
  };
  function popTex(css) {
    return canvasTex('pop' + css, 128, 80, (g) => {
      g.fillStyle = '#ffffff'; rr(g, 6, 8, 116, 64, 30); g.fill();
      g.fillStyle = css; rr(g, 12, 14, 104, 52, 24); g.fill();
      g.fillStyle = '#ffffff'; g.font = '900 40px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+1', 64, 43);
    });
  }
  // kesişim işareti: kavşak (artı), köprü (kemer), alt geçit (tünel), hemzemin (bariyer)
  // köprü / alt geçit modunda var olanın işaretinde kaldırma rozeti (×) olur
  function removeTex(type) {
    return canvasTex('mkx' + type, 128, 128, (g) => {
      g.drawImage(markTex(type).image, 0, 0);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(100, 26, 22, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8453c'; g.beginPath(); g.arc(100, 26, 17, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(92, 18); g.lineTo(108, 34); g.moveTo(108, 18); g.lineTo(92, 34); g.stroke();
    });
  }
  function markTex(type) {
    return canvasTex('mk' + type, 128, 128, (g) => {
      const col = { junction: '#ffc531', round: '#2fbf71', level: '#ffc531', bridge: '#3d8bff', tunnel: '#a061f0', pending: '#ff7a1a' }[type];
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(64, 68, 54, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 62, 54, 0, Math.PI * 2); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(64, 62, 46, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.lineCap = 'round';
      if (type === 'pending') { g.fillStyle = '#ffffff'; g.font = '900 68px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 68); return; }
      g.beginPath();
      if (type === 'junction') { g.moveTo(64, 34); g.lineTo(64, 90); g.moveTo(36, 62); g.lineTo(92, 62); }
      else if (type === 'round') {
        // halka ve akış yönünde iki ok ucu
        g.arc(64, 62, 21, 0.35, Math.PI - 0.35); g.moveTo(64 + 21 * Math.cos(Math.PI + 0.35), 62 + 21 * Math.sin(Math.PI + 0.35)); g.arc(64, 62, 21, Math.PI + 0.35, Math.PI * 2 - 0.35);
        g.stroke(); g.beginPath(); g.fillStyle = '#ffffff';
        for (const a of [Math.PI - 0.35, Math.PI * 2 - 0.35]) { const x = 64 + 21 * Math.cos(a), y = 62 + 21 * Math.sin(a), tx = -Math.sin(a), ty = Math.cos(a); g.moveTo(x + tx * 12, y + ty * 12); g.lineTo(x - ty * 10 - tx * 2, y + tx * 10 - ty * 2); g.lineTo(x + ty * 10 - tx * 2, y - tx * 10 - ty * 2); g.closePath(); }
        g.fill(); return;
      }
      else if (type === 'level') { g.moveTo(36, 46); g.lineTo(92, 78); g.moveTo(36, 78); g.lineTo(92, 46); }
      else if (type === 'bridge') { g.moveTo(30, 52); g.lineTo(98, 52); g.moveTo(40, 86); g.quadraticCurveTo(64, 46, 88, 86); }
      else { g.moveTo(30, 84); g.lineTo(98, 84); g.moveTo(42, 84); g.lineTo(42, 66); g.quadraticCurveTo(64, 34, 86, 66); g.lineTo(86, 84); }
      g.stroke();
    });
  }
  // renk körü dostu şekiller: her rengin bir şekli var (LV.COLORS[..].sym); (cx, cy) merkezli, r yarıçaplı çizer
  function sekil(g, sym, cx, cy, r) {
    g.beginPath();
    if (sym === 'ucgen') { g.moveTo(cx, cy - r); g.lineTo(cx + r * 0.95, cy + r * 0.72); g.lineTo(cx - r * 0.95, cy + r * 0.72); g.closePath(); }
    else if (sym === 'kare') { const q = r * 0.8; g.rect(cx - q, cy - q, q * 2, q * 2); }
    else if (sym === 'elmas') { g.moveTo(cx, cy - r); g.lineTo(cx + r * 0.8, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r * 0.8, cy); g.closePath(); }
    else if (sym === 'yildiz') { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.45 : r; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.closePath(); }
    else if (sym === 'arti') { const t = r * 0.36; g.rect(cx - t, cy - r, t * 2, r * 2); g.rect(cx - r, cy - t, r * 2, t * 2); }
    else if (sym === 'kalp') { g.moveTo(cx, cy + r * 0.85); g.bezierCurveTo(cx - r * 1.3, cy - r * 0.05, cx - r * 0.75, cy - r * 1.1, cx, cy - r * 0.45); g.bezierCurveTo(cx + r * 0.75, cy - r * 1.1, cx + r * 1.3, cy - r * 0.05, cx, cy + r * 0.85); g.closePath(); }
    else g.arc(cx, cy, r * 0.82, 0, Math.PI * 2); // daire
    g.fill('nonzero');
  }
  // rengin üstünde okunur yazı/şekil rengi: açık renklerde (turkuaz) koyu, ötekilerde beyaz
  function ustRenk(css) {
    const v = parseInt(css.slice(1), 16), lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const Y = 0.2126 * lin(v >> 16) + 0.7152 * lin((v >> 8) & 255) + 0.0722 * lin(v & 255);
    return Y > 0.42 ? '#14202a' : '#ffffff';
  }
  function signTex(text, css, sym) {
    return canvasTex('sg' + text + css + (sym || ''), 256, 96, (g) => {
      g.fillStyle = '#ffffff'; rr(g, 0, 0, 256, 96, 22); g.fill();
      g.fillStyle = css; rr(g, 7, 7, 242, 82, 16); g.fill();
      // solda beyaz yuvarlak içinde rengin şekli (renk körü oyuncular eşleştirmeyi şekilden yapar)
      let x0 = 128, wMax = 220;
      const on = ustRenk(css);
      if (sym) { g.fillStyle = on; g.beginPath(); g.arc(52, 48, 32, 0, Math.PI * 2); g.fill(); g.fillStyle = css; sekil(g, sym, 52, 49, 21); x0 = 162; wMax = 150; }
      g.fillStyle = on; g.textAlign = 'center'; g.textBaseline = 'middle';
      let fs = 50; g.font = '900 ' + fs + 'px Overpass, Arial, sans-serif';
      while (g.measureText(text).width > wMax && fs > 20) { fs -= 2; g.font = '900 ' + fs + 'px Overpass, Arial, sans-serif'; }
      g.fillText(text, x0, 54);
    });
  }
  function anchorTex(css, sym) {
    return canvasTex('an' + css + (sym || ''), 128, 128, (g) => {
      g.strokeStyle = css; g.lineWidth = 12; g.setLineDash([16, 10]); g.beginPath(); g.arc(64, 64, 50, 0, Math.PI * 2); g.stroke();
      if (!sym) { g.fillStyle = css; g.beginPath(); g.arc(64, 64, 18, 0, Math.PI * 2); g.fill(); return; }
      g.fillStyle = ustRenk(css); g.beginPath(); g.arc(64, 64, 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = css; sekil(g, sym, 64, 65, 21);
    });
  }
  // araç rozeti: beyaz çerçeveli renkli yuvarlak, içinde beyaz şekil (uçakların üstünde)
  function rozetTex(css, sym) {
    return canvasTex('rz' + css + (sym || ''), 128, 128, (g) => {
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.arc(64, 69, 56, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 62, 56, 0, Math.PI * 2); g.fill();
      g.fillStyle = css; g.beginPath(); g.arc(64, 62, 46, 0, Math.PI * 2); g.fill();
      if (sym) { g.fillStyle = ustRenk(css); sekil(g, sym, 64, 63, 28); }
    });
  }
  // otobüs durağı tabelası: mavi yuvarlak köşeli kare, beyaz otobüs
  function durakTex() {
    return canvasTex('durak', 128, 128, (g) => {
      g.fillStyle = 'rgba(0,0,0,0.25)'; rr(g, 10, 14, 108, 108, 24); g.fill();
      g.fillStyle = '#ffffff'; rr(g, 8, 8, 108, 108, 24); g.fill();
      g.fillStyle = '#2f6fd6'; rr(g, 16, 16, 92, 92, 18); g.fill();
      g.fillStyle = '#ffffff'; rr(g, 36, 32, 52, 50, 10); g.fill();
      g.fillStyle = '#2f6fd6'; g.fillRect(42, 40, 40, 16); g.fillRect(36, 64, 52, 4);
      g.fillStyle = '#ffffff'; g.fillRect(42, 82, 8, 12); g.fillRect(74, 82, 8, 12);
    });
  }
  // araç tavanı işareti (arabalar, otobüsler, trenler): ince koyu çerçeveli beyaz halka, içinde renkli yuvarlakta şekil.
  // Yukarıdan bakılınca tavanda bir çıkartma gibi durur; renk körü oyuncu aracı evle şekilden eşleştirir.
  function tavanTex(css, sym) {
    return canvasTex('tv' + css + (sym || ''), 128, 128, (g) => {
      g.fillStyle = 'rgba(16,24,32,0.45)'; g.beginPath(); g.arc(64, 64, 63, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
      g.fillStyle = css; g.beginPath(); g.arc(64, 64, 47, 0, Math.PI * 2); g.fill();
      if (sym) { g.fillStyle = ustRenk(css); sekil(g, sym, 64, 65, 31); }
    });
  }
  // evde bekleyenler: 8 nokta
  function pendTex(n, cap) {
    return canvasTex('pd' + n + '/' + cap, 256, 64, (g) => {
      g.fillStyle = 'rgba(20,28,35,0.78)'; rr(g, 2, 6, 252, 52, 26); g.fill();
      const col = n >= cap - 2 ? '#ff4b3e' : n >= cap / 2 ? '#ffb400' : '#3ddc84';
      for (let k = 0; k < cap; k++) { g.fillStyle = k < n ? col : 'rgba(255,255,255,0.22)'; g.beginPath(); g.arc(30 + k * 28, 32, 10, 0, Math.PI * 2); g.fill(); }
    });
  }
  function heartTex() {
    return canvasTex('heart', 128, 128, (g) => {
      g.fillStyle = '#ff4d7a'; g.strokeStyle = '#ffffff'; g.lineWidth = 9;
      g.beginPath(); g.moveTo(64, 108); g.bezierCurveTo(10, 72, 12, 26, 42, 22); g.bezierCurveTo(56, 20, 62, 30, 64, 40); g.bezierCurveTo(66, 30, 72, 20, 86, 22); g.bezierCurveTo(116, 26, 118, 72, 64, 108); g.closePath();
      g.stroke(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(44, 44, 9, 6, -0.6, 0, Math.PI * 2); g.fill();
    });
  }
  LV.tex = { markTex, signTex, pendTex, heartTex, rozetTex, anchorTex, tavanTex, duman: dumanTex };

  class LvView {
    constructor(scene) { this.scene = scene; this.base = null; this.roads = null; this.prev = null; this.anims = []; this.lastNow = 0; this.pops = 0; }
    // bölümün havası: gökyüzü, ışıklar, sis, çimen (karda beyaz), ıslak asfalt, yağış; gece lambaları buildRoads/building'de
    setHava(ad, lights) {
      const m = mats(), h = HAVA[ad] || null;
      this.hv = h; this.havaAd = h ? ad : 'gun';
      if (!this.hv0) this.hv0 = { grassMap: m.grass.map, grassCol: m.grass.color.getHex(), asphRough: m.asphalt.roughness, asphCol: m.asphalt.color.getHex(), hemi: lights && [lights.hemi.color.getHex(), lights.hemi.groundColor.getHex(), lights.hemi.intensity], sun: lights && [lights.sun.color.getHex(), lights.sun.intensity, lights.sun.position.toArray()] };
      const d = this.hv0;
      this.scene.background = h ? gokDokusu(h.gok) : RA.skyTexture(false);
      this.scene.fog = h && h.sis ? new T.Fog(h.sis[0], 50, 200) : null; // uzaklıklar her karede kameraya göre (sisAyarla)
      if (lights) {
        const hm = h ? h.hemi : d.hemi, sn = h ? h.gunes : d.sun;
        lights.hemi.color.setHex(hm[0]); lights.hemi.groundColor.setHex(hm[1]); lights.hemi.intensity = hm[2];
        lights.sun.color.setHex(sn[0]); lights.sun.intensity = sn[1]; lights.sun.position.fromArray(sn[2]);
      }
      m.grass.map = h && h.kar ? (this.karMap || (this.karMap = karDokusu())) : d.grassMap;
      m.grass.color.setHex(h && h.zemin && !h.kar ? h.zemin : d.grassCol); m.grass.needsUpdate = true;
      m.asphalt.roughness = h && h.islak ? 0.42 : d.asphRough; m.asphalt.color.setHex(h && h.islak ? 0x9aa2ad : d.asphCol);
      // yağış parçacıkları
      if (this.yagis) { this.scene.remove(this.yagis); this.yagis.geometry.dispose(); this.yagis.material.dispose(); this.yagis = null; }
      if (h && h.yagis) {
        const W = LV.C.W + 6, D = LV.C.D + 6, H = 16, kar = h.yagis === 'kar', N = Math.round((W * D) * (kar ? 0.9 : 1.4));
        const pos = new Float32Array(N * (kar ? 3 : 6)), rnd = RA.rng(3);
        for (let i = 0; i < N; i++) {
          const x = (rnd() - 0.5) * W, y = rnd() * H, z = (rnd() - 0.5) * D;
          if (kar) pos.set([x, y, z], i * 3); else pos.set([x, y, z, x + 0.08, y + 0.9, z + 0.04], i * 6);
        }
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
        const mat = kar ? new T.PointsMaterial({ color: 0xffffff, size: 0.2, transparent: true, opacity: 0.95, depthWrite: false, map: RA.tex.blob(), alphaTest: 0.05 }) : new T.LineBasicMaterial({ color: h.gece ? 0xaec2e6 : 0xe8f0f8, transparent: true, opacity: h.gece ? 0.6 : 0.75, depthWrite: false, fog: false });
        this.yagis = kar ? new T.Points(geo, mat) : new T.LineSegments(geo, mat);
        this.yagis.frustumCulled = false; this.yagis.renderOrder = 30; this.yagis.userData = { kar, N, W, D, H, t: 0 };
        this.scene.add(this.yagis);
      }
    }
    // sis kameranın tahtaya uzaklığına göre: yakın kenar net, uzak kenar puslu (büyük haritada da tahta görünür kalır)
    sisAyarla(cam, hedef) {
      const f = this.scene.fog, h = this.hv; if (!f || !h || !h.sis) return;
      const d = cam.position.distanceTo(hedef); f.near = d * h.sis[1]; f.far = d * h.sis[2];
    }
    // trafik haritası: her şeridin üstünde, o şeritte beklenen süreye göre yeşil → sarı → kırmızı şerit
    harita(net, sim) {
      if (this.haritaG) { this.scene.remove(this.haritaG); this.haritaG.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); this.haritaG = null; }
      if (!net || !sim) return;
      const g = new T.Group(), t = Math.max(8, sim.t || 0);
      const renk = (f) => { const c = new T.Color(); if (f < 0.5) c.setRGB(0.18 + f * 1.5, 0.78, 0.3); else c.setRGB(0.95, 0.78 - (f - 0.5) * 1.4, 0.2); return c; };
      for (const l of net.lanes) {
        if (l.len < 0.3) continue;
        const w = (sim.bekle && sim.bekle.get(l)) || 0, f = Math.min(1, w / t / 0.6); // 0,6: şeritte sürekli ~1 araç bekliyor
        const m = new T.Mesh(ribbonY(l.path, -0.2, 0.2, l.y, 0.1, 0.25), new T.MeshBasicMaterial({ color: renk(f), transparent: true, opacity: 0.55 + f * 0.35, depthWrite: false }));
        m.renderOrder = 8; g.add(m);
      }
      this.scene.add(g); this.haritaG = g;
    }
    yagisAkit(dt) {
      const y = this.yagis; if (!y) return;
      const u = y.userData, a = y.geometry.attributes.position, p = a.array; u.t += dt;
      if (u.kar) { for (let i = 0; i < u.N; i++) { const k = i * 3; p[k + 1] -= dt * (1.2 + (i % 7) * 0.12); p[k] += Math.sin(u.t * 1.3 + i) * dt * 0.25; if (p[k + 1] < 0) p[k + 1] += u.H; } }
      else { const v = dt * 22; for (let i = 0; i < u.N; i++) { const k = i * 6; p[k + 1] -= v; p[k + 4] -= v; if (p[k + 1] < 0) { p[k + 1] += u.H; p[k + 4] += u.H; } } }
      a.needsUpdate = true;
    }

    /* ---------- şenlik: teslimat parıltısı, kazanınca konfeti ---------- */
    pop(x, z, css) {
      const now = performance.now(); if (now - this.pops < 120) return; this.pops = now; // çok sık olmasın
      const sp = new T.Sprite(new T.SpriteMaterial({ map: popTex(css || '#ffc531'), transparent: true, depthTest: false })); sp.renderOrder = 25; sp.scale.set(1.1, 0.7, 1);
      const grp = new T.Group(); grp.position.set(x, 1.6, z); grp.add(sp); this.scene.add(grp);
      const stars = []; for (let k = 0; k < 6; k++) { const s = RA.glowSprite(k % 2 ? 0xffe27a : 0xffffff, 0.35, 1); s.renderOrder = 24; grp.add(s); const a = (k / 6) * Math.PI * 2; stars.push({ s, vx: Math.cos(a) * 2, vz: Math.sin(a) * 2 }); }
      this.anims.push({ t: 0, step: (a, dt) => {
        a.t += dt; const t = a.t;
        sp.position.y = t * 1.4; sp.material.opacity = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4); const sc = t < 0.15 ? t / 0.15 : 1; sp.scale.set(1.1 * sc, 0.7 * sc, 1);
        for (const q of stars) { q.s.position.set(q.vx * t, 0.4 + 2 * t - 3 * t * t, q.vz * t); q.s.material.opacity = Math.max(0, 1 - t / 0.6); }
        if (t > 1) { this.scene.remove(grp); sp.material.dispose(); stars.forEach((q) => q.s.material.dispose()); return false; }
        return true;
      } });
    }
    confetti() {
      const W = LV.C.W, D = LV.C.D, n = 160, cols = [0xff5a5f, 0xffc531, 0x2fbf71, 0x2f7fe0, 0x9050d8, 0xff8a1f, 0x12a8a0];
      const geo = new T.PlaneGeometry(0.32, 0.18);
      const ps = [];
      const grp = new T.Group(); this.scene.add(grp);
      for (let i = 0; i < n; i++) {
        const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ color: cols[i % cols.length], side: T.DoubleSide, transparent: true }));
        mesh.position.set((Math.random() - 0.5) * W, 8 + Math.random() * 10, (Math.random() - 0.5) * D);
        grp.add(mesh); ps.push({ mesh, vy: -2.5 - Math.random() * 2.5, sx: (Math.random() - 0.5) * 2, rx: Math.random() * 6, rz: Math.random() * 6 });
      }
      this.anims.push({ t: 0, step: (a, dt) => {
        a.t += dt;
        for (const q of ps) { q.mesh.position.y += q.vy * dt; q.mesh.position.x += Math.sin(a.t * 3 + q.rx) * q.sx * dt; q.mesh.rotation.x += q.rx * dt; q.mesh.rotation.z += q.rz * dt; if (a.t > 3) q.mesh.material.opacity = Math.max(0, 1 - (a.t - 3) / 1); }
        if (a.t > 4) { this.scene.remove(grp); geo.dispose(); ps.forEach((q) => q.mesh.material.dispose()); return false; }
        return true;
      } });
    }
    // maketin çevresinde süzülen bulutlar
    clouds() {
      if (this.cloudG) this.scene.remove(this.cloudG);
      const g = new T.Group(), m = mats(), rnd = RA.rng(77), W = LV.C.W, D = LV.C.D;
      const spots = [[-W / 2 - 6, -D / 4], [W / 2 + 6, D / 6], [-W / 2 - 8, D / 3], [W / 2 + 7, -D / 3], [0, -D / 2 - 9], [-W / 3, D / 2 + 7], [W / 3, D / 2 + 8]];
      for (const [x, z] of spots) {
        const c = new T.Group();
        const k = 3 + Math.floor(rnd() * 3);
        for (let i = 0; i < k; i++) { const s = new T.Mesh(RA.geo('cloudball', () => new T.IcosahedronGeometry(1, 1)), m.cloud); const r = 1.2 + rnd() * 1.3; s.scale.set(r * 1.3, r * 0.8, r); s.position.set((i - k / 2) * 1.6, rnd() * 0.6, (rnd() - 0.5) * 1.2); c.add(s); }
        c.position.set(x, 4 + rnd() * 3, z); c.userData.v = 0.15 + rnd() * 0.2; c.userData.x0 = x; g.add(c);
      }
      g.children.forEach((c) => c.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }));
      this.scene.add(g); this.cloudG = g;
    }

    /* ---------- animasyonlar: yolun serilmesi ve yolların öpüşmesi ---------- */
    sweep(pts) {
      const path = new RA.Path(pts); if (path.length < 0.5) return;
      const g = ribbonY(path, -0.85, 0.85, () => 0, 0.32, 0.15);
      const n = g.index.count;
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending }));
      m.renderOrder = 21; g.setDrawRange(0, 0); this.scene.add(m);
      const dur = RA.clamp(path.length / 40, 0.25, 0.6);
      this.anims.push({ t: 0, step: (a, dt) => {
        a.t += dt;
        g.setDrawRange(0, Math.min(n, Math.floor((a.t / dur) * n / 6) * 6));
        if (a.t > dur) m.material.opacity = Math.max(0, 0.85 * (1 - (a.t - dur) / 0.35));
        if (a.t > dur + 0.35) { this.scene.remove(m); g.dispose(); m.material.dispose(); return false; }
        return true;
      } });
    }
    kiss(x, z, y) {
      y = y || 0.12;
      const grp = new T.Group(); grp.position.set(x, y, z); this.scene.add(grp);
      const ring = (col, r0) => { const r = new T.Mesh(RA.geo('kring', () => { const q = new T.RingGeometry(0.55, 0.75, 40); q.rotateX(-Math.PI / 2); return q; }), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 1, depthWrite: false, depthTest: false })); r.renderOrder = 22; r.scale.setScalar(r0); grp.add(r); return r; };
      const r1 = ring(0xffffff, 0.6), r2 = ring(0xff6f9a, 0.3);
      const sparks = [];
      for (let k = 0; k < 9; k++) { const sp = RA.glowSprite(k % 2 ? 0xffe27a : 0xff8fb0, 0.5, 1); sp.renderOrder = 23; grp.add(sp); const a = (k / 9) * Math.PI * 2; sparks.push({ sp, vx: Math.cos(a) * 3.2, vz: Math.sin(a) * 3.2, vy: 2 + (k % 3) }); }
      const heart = new T.Sprite(new T.SpriteMaterial({ map: heartTex(), transparent: true, depthTest: false })); heart.renderOrder = 24; heart.scale.set(0.2, 0.2, 1); grp.add(heart);
      this.anims.push({ t: 0, step: (a, dt) => {
        a.t += dt; const t = a.t;
        r1.scale.setScalar(0.6 + t * 4.5); r1.material.opacity = Math.max(0, 1 - t / 0.55);
        const t2 = Math.max(0, t - 0.1); r2.scale.setScalar(0.3 + t2 * 3.5); r2.material.opacity = t < 0.1 ? 0 : Math.max(0, 1 - t2 / 0.6);
        for (const s of sparks) { s.sp.position.set(s.vx * t, s.vy * t - 4 * t * t, s.vz * t); s.sp.material.opacity = Math.max(0, 1 - t / 0.6); }
        const hs = t < 0.25 ? RA.smooth(t / 0.25) * 1.25 : 1.25 - Math.min(0.15, (t - 0.25) * 0.4);
        heart.scale.set(hs, hs, 1); heart.position.y = 0.8 + t * 1.6; heart.material.opacity = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.35);
        if (t > 1.05) { this.scene.remove(grp); r1.material.dispose(); r2.material.dispose(); heart.material.dispose(); sparks.forEach((s) => s.sp.material.dispose()); return false; }
        return true;
      } });
    }
    dispose(g) { if (!g) return; this.scene.remove(g); g.traverse((o) => { if (o.isMesh && o.geometry && !o.geometry.userData.cached && !o.geometry.parameters) o.geometry.dispose(); }); }

    /* ---------- bölüm sahnesi (değişmeyen kısım) ---------- */
    buildBase(level, net) {
      this.dispose(this.base);
      this.aksamBolum = !!level.aksam;
      const m = mats();
      const root = new T.Group(), stat = new T.Group();
      const BW = LV.C.W, BD = LV.C.D;
      const table = mesh(new T.BoxGeometry(BW + 40, 0.4, BD + 40), m.table, 0, -GH - 0.5, 0); table.castShadow = false; root.add(table);
      for (const [x, z, w, d] of [[0, -BD / 2 - 0.3, BW + 1.2, 0.6], [0, BD / 2 + 0.3, BW + 1.2, 0.6], [-BW / 2 - 0.3, 0, 0.6, BD], [BW / 2 + 0.3, 0, 0.6, BD]]) stat.add(mesh(rb(w, GH + 0.3, d, 0.08), m.wood, x, -GH / 2 + 0.05, z));
      const ground = mesh(new T.BoxGeometry(BW, GH, BD), m.grass, 0, -GH / 2, 0); ground.castShadow = false; root.add(ground);
      // su
      for (const poly of level.water || []) {
        const cx = poly.reduce((q, p) => q + p[0], 0) / poly.length, cz = poly.reduce((q, p) => q + p[1], 0) / poly.length;
        const shape = (sc) => new T.Shape(poly.map(([x, z]) => new T.Vector2(cx + (x - cx) * sc, -(cz + (z - cz) * sc))));
        const bank = new T.Mesh(new T.ShapeGeometry(shape(1)), m.bank); bank.rotation.x = -Math.PI / 2; bank.position.y = 0.012; bank.receiveShadow = true; root.add(bank);
        const wm = new T.Mesh(new T.ShapeGeometry(shape(0.88)), m.water); wm.rotation.x = -Math.PI / 2; wm.position.y = 0.03; wm.receiveShadow = true; root.add(wm);
      }
      this.mode = level.mode || 'road';
      if (this.mode === 'air') {
        const bm = new T.Mesh(new T.PlaneGeometry(BW, BD), new T.MeshStandardMaterial({ map: RA.tex.clone(bicimTex(), 1, BD / 3.2), transparent: true, depthWrite: false, roughness: 1 }));
        bm.rotation.x = -Math.PI / 2; bm.position.y = 0.004; bm.renderOrder = 1; root.add(bm);
      }
      // dağlar (demiryolu): içinden geçen hat tünel olur
      for (const poly of level.hills || []) root.add(this.hillMesh(poly, level));
      // havalimanı: kapıların önünde apron, yan yana kapıları birleştiren terminal binası
      if (this.mode === 'air') {
        for (const b of level.blds) if (b.role === 'gate') { const ap = mesh(new T.BoxGeometry(b.ux ? 4.2 : b.w + 2.2, 0.03, b.uz ? 4.2 : b.d + 2.6), m.apron, b.x + b.ux * 1.2, 0.012, b.z + b.uz * 1.2, false); ap.receiveShadow = true; root.add(ap); }
      }
      // binalar
      for (const b of level.blds) root.add(this.building(b));
      // süs ağaçları (yolların altında kalanlar gizlenir)
      const rnd = RA.rng(level.id * 977 + 13);
      this.trees = [];
      const nT = this.mode === 'air' ? 0 : Math.round(70 * (BW * BD) / 640); // havalimanında pistlerin arası açık çim (ağaç yok)
      this.airYer = this.mode === 'air' ? this.airYerBul(level, net) : null;
      for (let k = 0; k < nT * 2 && this.trees.length < nT; k++) {
        const x = -BW / 2 + 0.6 + rnd() * (BW - 1.2), z = -BD / 2 + 0.6 + rnd() * (BD - 1.2);
        if (level.blds.some((b) => Math.hypot(b.x - x, b.z - z) < 2.6 || Math.hypot(b.ex - x, b.ez - z) < 1.4)) continue;
        if ((level.water || []).some((p) => LV.geo.inPoly(p, x, z))) continue;
        if ((level.hills || []).some((p) => LV.geo.inPoly(p, x, z) || polyDist(p, x, z) < HILL_B + 0.4)) continue;
        if (net.rails.some((r) => LV.geo.nearest(r, x, z).d < (r.def.runway ? 2.4 : 1.4))) continue;
        if (this.mode === 'air' && rnd() < 0.55) continue; // havalimanı daha açık
        this.trees.push({ x, z, kind: rnd() < 0.6 ? 'round' : 'cone', s: 0.9 + rnd() * 0.5, seed: Math.floor(rnd() * 1e6), bush: rnd() < 0.25 });
      }
      // demiryolu
      net.rails.forEach((r, k) => root.add(r.def.runway ? this.runwayMesh(r, net) : this.railMesh(r, (s) => net.railY[k](s))));
      root.add(RA.mergeStatic(stat));
      this.scene.add(root);
      this.base = root;
      this.railRoot = null;
    }
    // havalimanı süslerinin yeri (kule, hangar, rüzgâr tulumu, PAPI ışıkları): örnek çözümün taksi yollarından, pistlerden
    // ve binalardan uzak boş çim. Oyuncunun çizdiği yolun altında kalanlar buildRoads'da gizlenir.
    airYerBul(level, net) {
      const BW = LV.C.W, BD = LV.C.D, yollar = cozumCizgi(level);
      const pistler = net.rails.filter((r) => r.def.runway);
      const pc = pistler.map((r) => r.pts.map((p) => [p.x, p.z]));
      // binanın kapladığı dikdörtgene uzaklık (kapının önündeki park yeri ve pist bağlantısı dahil)
      const bina = (x, z) => {
        let d = 1e9;
        for (const b of level.blds) {
          const dx = x - b.x, dz = z - b.z, lz = dx * b.ux + dz * b.uz, lx = dx * b.uz - dz * b.ux;
          const [cz, hx, hz] = b.role === 'gate' ? [0.7, b.w / 2 + 0.9, 2.2] : b.role ? [-0.5, 1.6, 1.3] : [0, b.w / 2 + 0.2, b.d / 2 + 0.6];
          d = Math.min(d, Math.hypot(Math.max(0, Math.abs(lx) - hx), Math.max(0, Math.abs(lz - cz) - hz)));
        }
        return d;
      };
      const engel = (x, z) => (level.water || []).some((p) => LV.geo.inPoly(p, x, z) || polyDist(p, x, z) < 1) || (level.hills || []).some((p) => LV.geo.inPoly(p, x, z) || polyDist(p, x, z) < HILL_B + 0.6);
      const sdF = (x, z) => yollar.reduce((d, q) => Math.min(d, segDist(q, x, z)), 1e9);
      const rdF = (x, z) => pc.reduce((d, q) => Math.min(d, segDist(q, x, z)), 1e9);
      const aday = [];
      for (let x = -BW / 2 + 1.4; x <= BW / 2 - 1.4 + 1e-6; x += 0.5) for (let z = -BD / 2 + 1.4; z <= BD / 2 - 1.4 + 1e-6; z += 0.5) {
        if (engel(x, z)) continue;
        aday.push({ x, z, sd: sdF(x, z), rd: rdF(x, z), bd: bina(x, z) });
      }
      const enYakin = (liste, f) => { let best = null, bv = 1e9; for (const a of liste) { const v = f(a); if (v < bv) { bv = v; best = a; } } return best; };
      const kapilar = level.blds.filter((b) => b.role === 'gate');
      const gx = kapilar.length ? kapilar.reduce((q, b) => q + b.x, 0) / kapilar.length : 0, gz = kapilar.length ? kapilar.reduce((q, b) => q + b.z, 0) / kapilar.length : 0;
      const p0 = pistler[0], yon = p0 ? LV.geo.tan(p0, p0.len / 2) : { x: 1, z: 0 }, pistAci = -Math.atan2(yon.z, yon.x);
      // PAPI: her pist ucunda, inişe göre solda 4 ışık (içteki ikisi kırmızı, dıştaki ikisi beyaz); sol dolu ise sağda
      const papi = [];
      for (const r of pistler) for (const uc of [0, 1]) {
        const s = uc ? r.len - 5.3 : 5.3, P = LV.geo.at(r, s), Tn = LV.geo.tan(r, s), sol = uc ? 1 : -1;
        const birimler = (yan) => [0, 1, 2, 3].map((k) => { const lat = yan * (1.72 + k * 0.17); return { x: P.x - Tn.z * lat, z: P.z + Tn.x * lat, kirmizi: k < 2 }; });
        for (const yan of [sol, -sol]) {
          const bs = birimler(yan);
          if (bs.every((u) => bina(u.x, u.z) > 0.5 && sdF(u.x, u.z) > 1.3 && Math.abs(u.x) < BW / 2 - 0.4 && Math.abs(u.z) < BD / 2 - 0.4)) { bs.forEach((u) => papi.push(Object.assign(u, { a: -Math.atan2(Tn.z, Tn.x) }))); break; }
        }
      }
      const papiUzak = (a, r) => papi.every((u) => Math.hypot(u.x - a.x, u.z - a.z) > r);
      const kule = enYakin(aday.filter((a) => a.sd >= 2.4 && a.rd >= 3.6 && a.bd >= 2.6 && papiUzak(a, 1.6)), (a) => Math.hypot(a.x - gx, a.z - gz));
      const hangar = enYakin(aday.filter((a) => Math.abs(a.x) >= BW / 2 - 3.4 && Math.abs(a.x) <= BW / 2 - 1.8 && Math.abs(a.z) <= BD / 2 - 1.8 && a.sd >= 2.6 && a.rd >= 3.6 && a.bd >= 2.4 && papiUzak(a, 2) && (!kule || Math.hypot(a.x - kule.x, a.z - kule.z) >= 3.4)),
        (a) => Math.abs(a.z - gz) * 0.6 + (BW / 2 - Math.abs(a.x)));
      let tulum = null;
      if (p0) {
        const H = LV.geo.at(p0, Math.min(p0.len / 2, 9.5));
        tulum = enYakin(aday.filter((a) => a.rd >= 2.3 && a.rd <= 3.0 && a.sd >= 1.8 && a.bd >= 2.0 && papiUzak(a, 1.2) && (!kule || Math.hypot(a.x - kule.x, a.z - kule.z) > 2) && (!hangar || Math.hypot(a.x - hangar.x, a.z - hangar.z) > 2.4)), (a) => Math.hypot(a.x - H.x, a.z - H.z));
      }
      return {
        kule: kule && { x: kule.x, z: kule.z, a: pistAci },
        hangar: hangar && { x: hangar.x, z: hangar.z, a: hangar.x > 0 ? Math.PI : 0 },
        tulum: tulum && { x: tulum.x, z: tulum.z },
        papi,
      };
    }
    building(b) {
      const g = new T.Group();
      const mode = this.mode || 'road', m = mats();
      const col = LV.COLORS[b.color] || { hex: 0x5d6d7e, css: '#3f5163', roof: 0x4a5a6a };
      const ang = Math.atan2(b.ux, b.uz); // yerel +z giriş yönü
      const body = new T.Group(); body.position.set(b.x, 0, b.z); body.rotation.y = ang; g.add(body);
      // renkli taban (havalimanında yok: bina doğrudan apronda / çimde durur)
      if (mode !== 'air') {
        body.add(mesh(rb(b.w + 0.3, 0.06, b.d + 0.3, 0.05), RA.mat(col.hex, { roughness: 0.7 }), 0, 0.03, 0, false));
        body.add(mesh(rb(b.w + 0.05, 0.07, b.d + 0.05, 0.05), RA.mat(0xe9e4d6, { roughness: 0.9 }), 0, 0.045, 0, false));
      }
      const rnd = RA.rng(Math.round(b.x * 31 + b.z * 7));
      const front = b.d / 2;
      if (b.role === 'arr' || b.role === 'dep') {
        // pist çıkışı / kalkış bekleme noktası: pistten girişe uzanan beton bağlantı, piste bakan yanda bekleme
        // çizgisi (kesikli + düz çift sarı çizgi), iki yanda levha: solda kırmızı pist levhası, sağda sarı-siyah yer
        // levhası. Levhalar uçağın geçtiği yolun dışında durur. Pist bina merkezinin 2,6 m gerisindedir (-z).
        body.add(mesh(rb(b.w, 0.05, b.d, 0.03), m.taxiCore, 0, 0.05, 0, false));
        body.add(mesh(rb(1.7, 0.05, 0.75, 0.02), m.taxiCore, 0, 0.048, -0.8, false));
        for (const z of [-0.2, -0.29]) body.add(mesh(rb(b.w - 0.12, 0.012, 0.035, 0.005), m.yline, 0, 0.079, z, false));
        for (const z of [-0.4, -0.49]) for (let x = -0.85; x <= 0.86; x += 0.34) body.add(mesh(rb(0.19, 0.012, 0.035, 0.005), m.yline, x, 0.079, z, false));
        for (const [x, kirmizi] of [[-1.28, true], [1.28, false]]) {
          for (const px of [-0.17, 0.17]) body.add(mesh(rb(0.025, 0.2, 0.025, 0.005), RA.mat(0x3d4249), x + px, 0.1, -0.3, false));
          body.add(mesh(rb(0.5, 0.17, 0.05, 0.02), kirmizi ? m.signR : m.signK, x, 0.27, -0.3));
          body.add(mesh(rb(kirmizi ? 0.34 : 0.2, 0.08, 0.052, 0.01), kirmizi ? RA.mat(0xffffff) : m.yline, x + (kirmizi ? 0 : 0.11), 0.27, -0.3, false));
        }
      } else if (b.role === 'gate') {
        // terminal modülü: camlı cephe, beyaz çatı, kapı renginde şerit, çatıda klima kutuları; önünde apron işaretleri,
        // yolcu köprüsü (körük) ve uçak yanaşınca görünen yer araçları. Uçak burnu terminale dönük park eder; merkezi
        // bina girişindedir (taksi eden uçakla aynı yer ve ölçü: yanaşırken yer değiştirmez).
        const U = LV.UCAK || { olcek: 0.784, yOff: 0.286 };
        body.add(mesh(rb(b.w + 0.4, 0.05, 1.05, 0.02), m.term, 0, 0.025, -0.42));
        body.add(mesh(rb(b.w + 0.4, 0.62, 0.98, 0.03), m.termCam, 0, 0.36, -0.42));
        body.add(mesh(rb(b.w + 0.52, 0.09, 1.1, 0.03), m.term, 0, 0.71, -0.42));
        body.add(mesh(rb(b.w + 0.44, 0.08, 0.03, 0.01), RA.mat(col.hex), 0, 0.6, 0.085, false));
        for (const x of [-0.7, 0.55]) body.add(mesh(rb(0.32, 0.1, 0.26, 0.02), RA.mat(0xb9bec4), x, 0.8, -0.55));
        const burunZ = 1.3 - 0.93 * U.olcek;
        body.add(mesh(rb(0.035, 0.01, 2.75 - burunZ, 0.004), m.yline, 0, 0.032, (burunZ + 2.75) / 2, false));
        body.add(mesh(rb(0.36, 0.01, 0.04, 0.004), m.yline, 0, 0.032, burunZ - 0.05, false));
        // körük: terminalin önündeki döner gövdeden (rotunda) uçağın sol ön kapısına
        const kx = -0.14 * U.olcek - 0.1, kz = 1.3 - 0.48 * U.olcek, rx = -0.95, rz = 0.05;
        body.add(mesh(RA.geo('rotunda', () => new T.CylinderGeometry(0.11, 0.11, 0.44, 12)), m.koruk, rx, 0.22, rz));
        const dx = kx - rx, dz = kz - rz, kl = Math.hypot(dx, dz), kp = new T.Group(); kp.position.set(rx, 0, rz); body.add(kp);
        kp.add(mesh(rb(0.15, 0.15, kl - 0.14, 0.03), m.koruk, 0, 0.36, (kl - 0.14) / 2 + 0.04));
        kp.add(mesh(rb(0.16, 0.03, kl - 0.2, 0.01), RA.mat(0x9aa2ab), 0, 0.445, (kl - 0.14) / 2 + 0.04, false));
        kp.add(mesh(rb(0.2, 0.19, 0.17, 0.03), m.koruk, 0, 0.36, kl - 0.07));
        for (const sx of [-0.055, 0.055]) kp.add(mesh(rb(0.024, 0.27, 0.024, 0.005), RA.mat(0x5a6068), sx, 0.15, kl - 0.32, false));
        kp.add(mesh(rb(0.16, 0.045, 0.07, 0.01), RA.mat(0x2d3036), 0, 0.03, kl - 0.32, false));
        const a1 = Math.atan2(dx, dz); kp.rotation.y = a1 - 0.6;
        b.koruk = { g: kp, a1, a0: a1 - 0.6 };
        // yer araçları: sağda bant yükleyici ve bagaj treni (arka ambar), sağ kanadın önünde yakıt kamyonu
        const sv = new T.Group(); sv.visible = false; body.add(sv);
        const bl = M.bantYukleyici(); bl.position.set(0.42, 0.03, 1.3 + 0.5 * U.olcek); bl.rotation.y = Math.PI; sv.add(bl);
        const bt = M.bagajTreni(); bt.position.set(0.95, 0.03, 1.85); bt.rotation.y = Math.PI / 2; sv.add(bt);
        const yk = M.yakitKamyonu(); yk.position.set(0.98, 0.03, 0.85); yk.rotation.y = -Math.PI / 2; sv.add(yk);
        b.servis = sv;
        // uçak girişte (1,7) durur, 0,4 m ileri yanaşır; kalkışta çekici onu geri iterek döndürür (frame)
        const pk = M.plane(col.hex); pk.userData.gear.visible = true; pk.scale.setScalar(U.olcek); pk.rotation.y = Math.PI / 2; pk.position.set(0, U.yOff, 1.3); pk.visible = false; body.add(pk);
        const tg = M.tug(); tg.visible = false; body.add(tg); b.cekici = tg;
        if (col.sym && typeof document !== 'undefined') { const rz = new T.Sprite(new T.SpriteMaterial({ map: rozetTex(col.css, col.sym), depthTest: false, transparent: true })); rz.center.set(0.5, 0); rz.scale.set(1.15, 1.15, 1); rz.position.set(0, 0.55, 0); rz.renderOrder = 17; pk.add(rz); }
        b.parked = pk;
      } else if (mode === 'rail' && b.kind === 'house') {
        // istasyon: peron, sundurma, küçük bina
        body.add(mesh(rb(b.w * 0.95, 0.2, 0.75, 0.03), RA.mat(0xc9c1b2), 0, 0.1, front - 0.45));
        body.add(mesh(rb(b.w * 0.95, 0.02, 0.07, 0.01), m.yline, 0, 0.21, front - 0.1, false));
        const h = M.house(1.5, 0.75, 0.55, 0xf1dfc0, col.roof, rnd, { door: true }); h.position.set(0, 0.07, -0.35); body.add(h);
        body.add(mesh(rb(b.w * 0.8, 0.05, 0.55, 0.02), RA.mat(col.hex), 0, 0.62, front - 0.45));
        for (const x of [-0.9, 0, 0.9]) body.add(mesh(RA.geo('cpost', () => new T.CylinderGeometry(0.025, 0.025, 0.42, 6)), RA.mat(0x5a4636), x, 0.41, front - 0.2));
      } else if (mode === 'rail') {
        if (b.type === 'liman') {
          body.add(mesh(rb(b.w + 0.2, 0.06, 0.6, 0.02), RA.mat(0x3f8fd0), 0, 0.04, -b.d / 2 + 0.15, false));
          const cc = [0xd8432f, 0x2f7fe0, 0x22a45a, 0xf2c230, 0x9050d8];
          for (let i = 0; i < 6; i++) { const x = -0.95 + (i % 3) * 0.75, y = 0.27 + Math.floor(i / 3) * 0.34; body.add(mesh(rb(0.68, 0.32, 0.36, 0.02), RA.mat(RA.pick(cc, rnd)), x, y, 0.15)); }
          for (const x of [-1.2, 1.2]) body.add(mesh(rb(0.1, 1.5, 0.1, 0.02), RA.mat(0xf2c230), x, 0.78, -0.45));
          body.add(mesh(rb(2.6, 0.12, 0.14, 0.02), RA.mat(0xf2c230), 0, 1.52, -0.45));
          body.add(mesh(rb(0.14, 0.12, 1.2, 0.02), RA.mat(0xf2c230), 0.4, 1.52, -0.3));
        } else if (b.type === 'maden') {
          for (const [x, z] of [[-0.4, -0.5], [0.4, -0.5], [-0.4, 0.1], [0.4, 0.1]]) { const l = mesh(rb(0.07, 1.6, 0.07, 0.01), RA.mat(0x5a3f30), x * 0.7 - 0.6, 0.8, z * 0.7 - 0.1); l.rotation.z = x * 0.1; body.add(l); }
          const wh = mesh(RA.geo('mwheel', () => new T.TorusGeometry(0.26, 0.04, 6, 16)), RA.mat(0x3a3f45), -0.6, 1.6, -0.2); body.add(wh);
          for (const [x, z, r] of [[0.5, 0, 0.5], [1.05, -0.35, 0.38]]) body.add(mesh(new T.ConeGeometry(r, r * 1.1, 9), RA.mat(0x2d2a28, { flatShading: true }), x, r * 0.55, z));
          const sh = M.block(1.0, 0.7, 0.55, 0xb9ad98, rnd); sh.position.set(-0.3, 0, 0.2); body.add(sh);
        } else {
          const bl = M.block(2.4, 1.1, 0.95, 0xe9dcc5, rnd); bl.position.set(-0.2, 0, -0.15); body.add(bl);
          body.add(mesh(rb(0.55, 1.7, 0.55, 0.04), RA.mat(0xd9c8a8), 1.15, 0.85, -0.3));
          body.add(mesh(RA.geo('clock', () => new T.CylinderGeometry(0.18, 0.18, 0.04, 16)), RA.mat(0xffffff), 1.15, 1.4, -0.02).rotateX(Math.PI / 2));
          body.add(mesh(rb(0.6, 0.12, 0.6, 0.04), RA.mat(col.roof), 1.15, 1.76, -0.3));
        }
        body.add(mesh(rb(b.w * 0.9, 0.12, 0.06, 0.02), RA.mat(col.hex), 0, 0.42, b.d / 2 + 0.02, false));
      } else if (b.kind === 'house') {
        const walls = [0xf2d7b6, 0xe9e3d3, 0xf5e6c4, 0xdfe7ea];
        for (const x of [-0.82, 0, 0.82]) { const h = M.house(0.74, 0.7, 0.5 + rnd() * 0.16, RA.pick(walls, rnd), col.roof, rnd); h.position.set(x, 0.07, -0.2); body.add(h); }
      } else {
        const pm = WS.placeModel(b.type || 'fabrika', Math.round(b.x * 13 + b.z));
        pm.scale.setScalar(1.5); pm.position.set(0, 0.07, -0.1); body.add(pm);
        body.add(mesh(rb(b.w * 0.9, 0.12, 0.06, 0.02), RA.mat(col.hex), 0, 0.5, b.d / 2 + 0.02, false));
      }
      // giriş yolu
      if (b.role !== 'gate') { const drive = mesh(rb(mode === 'air' ? 1.6 : 0.9, 0.05, 0.9, 0.02), mode === 'rail' ? m.ballast : mode === 'air' ? m.taxiCore : m.drive, 0, mode === 'air' ? 0.05 : 0.03, b.d / 2 + 0.45, false); body.add(drive); }
      // tabela ve giriş işareti
      const label = b.role === 'arr' ? RA.t('İNİŞ') : b.role === 'dep' ? RA.t('KALKIŞ') : b.role === 'gate' ? RA.t('KAPI {g}', { g: RA.LV.GATE_L[b.color] || '' }) :
        RA.t(mode === 'rail' ? (b.kind === 'house' ? 'İSTASYON' : ({ gar: 'GAR', liman: 'LİMAN', maden: 'MADEN' }[b.type] || 'GAR')) :
          b.kind === 'house' ? 'EVLER' : ({ fabrika: 'FABRİKA', okul: 'OKUL', avm: 'AVM', ofis: 'OFİS', hastane: 'HASTANE', stadyum: 'STADYUM' }[b.type] || 'İŞ YERİ'));
      // tabela hep büyük harf (sözlükteki karşılık başka ekranda küçük harfle tanımlı olabilir: AVM → Mall)
      const sp = new T.Sprite(new T.SpriteMaterial({ map: signTex(label.toLocaleUpperCase(RA.dil === 'tr' ? 'tr-TR' : 'en-US'), col.css, col.sym), depthTest: false, transparent: true }));
      // kapı tabelası terminalin üstünde (önündeki park yerini ve yanaşan uçağı kapatmaz)
      const tk = b.role === 'gate' ? 1.15 : 0.6, ty = b.role === 'gate' ? 1.0 : 2.1;
      sp.center.set(0.5, 0); sp.scale.set(2.6, 0.98, 1); sp.position.set(b.x - b.ux * tk, ty, b.z - b.uz * tk); sp.renderOrder = 15; g.add(sp);
      // gece: pencerelerden sıcak ışık ve kapı önünde ışık havuzu
      if (this.hv && this.hv.gece) {
        const w = RA.glowSprite(0xffc56a, 3.2, 0.55); w.position.set(b.x, 1.0, b.z); w.renderOrder = 4; g.add(w);
        const pool = RA.glowDecal(0xffd28a, 2.4, 2.4, 0.5); pool.position.set(b.ex, 0.07, b.ez); g.add(pool);
      }
      const an = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), new T.MeshBasicMaterial({ map: anchorTex(col.css, col.sym), transparent: true, depthWrite: false }));
      an.rotation.x = -Math.PI / 2; an.position.set(b.ex, 0.05, b.ez); an.renderOrder = 5; g.add(an);
      b.anchor = an; b.sign = sp;
      if (b.kind === 'house' || (b.kind === 'dest' && this.aksamBolum)) { // akşamlı bölümde iş yerlerinde de bekleyen sayısı
        const pd = new T.Sprite(new T.SpriteMaterial({ map: pendTex(0, LV.Sim.PENDING_CAP), depthTest: false, transparent: true }));
        pd.center.set(0.5, 1); pd.scale.set(2.6, 0.65, 1); pd.position.set(b.x - b.ux * 0.6, 2.05, b.z - b.uz * 0.6); pd.renderOrder = 16; g.add(pd);
        b.pend = pd; b.pendN = -1;
      }
      return g;
    }
    // dağ: yuvarlak tepeli kabarık şekil (eteği çokgenden HILL_B taşar); üstünde kaya ve ağaçlar
    hillMesh(poly0, level) {
      const m = mats();
      const poly = clipHill(poly0);
      const g = new T.Group();
      const xs0 = poly.map((p) => p[0]), zs0 = poly.map((p) => p[1]);
      const x0 = Math.max(-LV.C.W / 2, Math.min(...xs0) - HILL_B - 0.3), x1 = Math.min(LV.C.W / 2, Math.max(...xs0) + HILL_B + 0.3), z0 = Math.max(-LV.C.D / 2, Math.min(...zs0) - HILL_B - 0.3), z1 = Math.min(LV.C.D / 2, Math.max(...zs0) + HILL_B + 0.3);
      const nx = Math.max(2, Math.ceil((x1 - x0) / 0.4)), nz = Math.max(2, Math.ceil((z1 - z0) / 0.4));
      const geo = new T.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); geo.rotateX(-Math.PI / 2); geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setY(i, hillHeight(poly, pos.getX(i), pos.getZ(i)));
      geo.computeVertexNormals();
      const hm = new T.Mesh(geo, m.hill); hm.castShadow = true; hm.receiveShadow = true; g.add(hm);
      const rnd = RA.rng(Math.round(poly[0][0] * 7 + poly[0][1] * 13) + 5);
      const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
      for (let k = 0; k < 60; k++) {
        const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + rnd() * (Math.max(...zs) - Math.min(...zs));
        if (!LV.geo.inPoly(poly, x, z) || polyDist(poly, x, z) < 0.6) continue;
        const y = hillHeight(poly, x, z) - 0.05;
        if (rnd() < 0.35) { const r = mesh(RA.geo('hrock', () => new T.DodecahedronGeometry(0.35, 0)), m.rock, x, y + 0.1, z); r.scale.set(1 + rnd(), 0.6 + rnd() * 0.5, 1 + rnd()); r.rotation.y = rnd() * 3; g.add(r); }
        else { const t = M.tree(rnd, rnd() < 0.7 ? 'cone' : 'round', 0.8 + rnd() * 0.4); t.position.set(x, y, z); g.add(t); }
      }
      return RA.mergeStatic(g);
    }
    // pist: asfalt, beyaz kenar çizgisi, kesik orta çizgi, kenar ışıkları; iki uçta: yeşil eşik ışıkları, eşik çizgileri
    // (piyano tuşları), pist numarası (pusula yönünün onda biri; paralel pistlerde L/C/R harfi), nişan noktası ve
    // konma bölgesi çizgileri. Pist uçları tahtanın 0,8 dışında: işaretler görünen kısımdan başlar.
    runwayMesh(r, net) {
      const m = mats();
      const g = new T.Group(), path = new RA.Path(r.pts), y0 = () => 0, L = path.length;
      g.add(new T.Mesh(ribbonY(path, -1.5, 1.5, y0, 0.02, 0.5), m.concrete));
      g.add(new T.Mesh(ribbonY(path, -1.2, 1.2, y0, 0.04, 0.5), m.runway));
      for (const x of [-1.08, 1.08]) g.add(new T.Mesh(ribbonY(path, x - 0.03, x + 0.03, y0, 0.05, 0.5), m.line));
      const serit = (key, l, w, mt, s, lat, y) => {
        const P = path.at(s), Tn = path.tan(s);
        const b = mesh(RA.geo(key, () => new T.BoxGeometry(l, 0.012, w)), mt, P.x - Tn.z * lat, y, P.z + Tn.x * lat, false); b.rotation.y = -Math.atan2(Tn.z, Tn.x); g.add(b);
      };
      for (let s = 4.4; s + 1.2 < L - 4.4; s += 2.15) serit('rwcl', 1.2, 0.055, m.line, s + 0.6, 0, 0.052);
      for (let s = 0.6; s < L - 0.6; s += 1.9) {
        const P = path.at(s), Tn = path.tan(s);
        for (const x of [-1.32, 1.32]) g.add(mesh(RA.geo('rwl', () => new T.SphereGeometry(0.05, 8, 6)), RA.glow(0xfff1c8, 1.6), P.x - Tn.z * x, 0.08, P.z + Tn.x * x, false));
      }
      // pist numarası: iniş yönünün pusula açısı (kuzey = -z); paralel pistler soldan sağa L, C, R
      const tum = net ? net.rails.filter((q) => q.def.runway) : [r];
      const genel = (q) => { const a = q.pts[0], b = q.pts[q.pts.length - 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l, mx: (a.x + b.x) / 2, mz: (a.z + b.z) / 2 }; };
      const bu = genel(r);
      for (const uc of [0, 1]) {
        const ic = uc ? -1 : 1, sAt = (d) => (uc ? L - d : d); // ic: pistin içine (iniş yönü) doğru işaret
        const Dx = bu.x * ic, Dz = bu.z * ic;
        for (let k = 0; k < 12; k++) { const P = path.at(sAt(0.85)), Tn = path.tan(sAt(0.85)), lat = -1.1 + k * 0.2; g.add(mesh(RA.geo('rwth', () => new T.SphereGeometry(0.038, 8, 6)), m.esikL, P.x - Tn.z * lat, 0.06, P.z + Tn.x * lat, false)); }
        for (let k = 0; k < 6; k++) for (const sg of [-1, 1]) serit('rwkey2', 1.2, 0.085, m.line, sAt(1.65), sg * (0.14 + k * 0.16), 0.052);
        serit('rwbar', 0.06, 2.2, m.line, sAt(1.0), 0, 0.052);
        for (const sg of [-1, 1]) serit('rwaim', 1.0, 0.2, m.line, sAt(5.3), sg * 0.4, 0.052);
        for (const sg of [-1, 1]) { for (const lat of [0.3, 0.46]) serit('rwtdz', 0.6, 0.075, m.line, sAt(6.6), sg * lat, 0.052); serit('rwtdz', 0.6, 0.075, m.line, sAt(7.6), sg * 0.38, 0.052); }
        let hd = Math.round((Math.atan2(Dx, -Dz) * 180) / Math.PI / 10); hd = ((hd % 36) + 36) % 36 || 36;
        const no = String(hd).padStart(2, '0');
        const paralel = tum.filter((q) => { const o = genel(q); return Math.abs(o.x * bu.z - o.z * bu.x) < 0.05; });
        let harf = '';
        if (paralel.length > 1) {
          const solu = (q) => { const o = genel(q); return o.mx * Dz - o.mz * Dx; }; // iniş yönüne göre sol tarafa uzaklık
          const sira = paralel.slice().sort((a, b) => solu(b) - solu(a)), i = sira.indexOf(r);
          harf = i === 0 ? 'L' : i === sira.length - 1 ? 'R' : 'C';
        }
        const tex = typeof document !== 'undefined' ? pistNoTex(no, harf) : null;
        if (tex) {
          const h = harf ? 1.66 : 0.95, P = path.at(sAt(2.65 + h / 2));
          const pm = new T.Mesh(RA.geo('rwno' + (harf ? 'h' : ''), () => { const q = new T.PlaneGeometry(0.95, h); q.rotateX(-Math.PI / 2); return q; }), new T.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.8 }));
          pm.position.set(P.x, 0.053, P.z); pm.rotation.y = Math.atan2(-Dx, -Dz); pm.renderOrder = 2; pm.receiveShadow = true; g.add(pm);
        }
      }
      return RA.mergeStatic(g);
    }
    railMesh(r, yf) {
      const m = mats();
      const g = new T.Group();
      const path = new RA.Path(r.pts);
      g.add(new T.Mesh(ribbonY(path, -0.62, 0.62, yf, 0.04, 0.25), m.gravel));
      for (const off of [-0.22, 0.22]) g.add(new T.Mesh(ribbonY(path, off - 0.035, off + 0.035, yf, 0.16, 0.25), m.steel));
      for (let s = 0.2; s < path.length; s += 0.42) {
        const P = path.at(s), Tn = path.tan(s);
        const sl = mesh(M.sleeperGeo(), m.sleeper, P.x, yf(s) + 0.1, P.z); sl.rotation.y = -Math.atan2(Tn.z, Tn.x); sl.scale.set(1, 1, 0.8); g.add(sl);
      }
      // ray köprüsü ayakları ve kenarları
      this.elevated(g, path, yf, 0.62);
      return RA.mergeStatic(g);
    }
    // yükseltilmiş kısımlar: yan duvarlar, korkuluk, ayaklar
    elevated(g, path, yf, hw) {
      const m = mats();
      let any = false;
      for (let s = 0; s < path.length; s += 0.3) if (yf(s) > 0.15) { any = true; break; }
      if (!any) return;
      // sadece yüksek kısımları kapsayan alt yol
      let a = null; const parts = [];
      for (let s = 0; s <= path.length + 0.001; s += 0.1) {
        const up = yf(Math.min(s, path.length)) > 0.12;
        if (up && a == null) a = s;
        if ((!up || s + 0.1 > path.length) && a != null) { parts.push([a, Math.min(s, path.length)]); a = null; }
      }
      for (const [s0, s1] of parts) {
        if (s1 - s0 < 0.3) continue;
        const sub = path.slice(s0, s1), yy = (s) => yf(s0 + s);
        // güverte yanları ve altı (kutu kiriş)
        g.add(new T.Mesh(wallY(sub, -hw - 0.08, yy, 0.02, -0.3, 0.25, true), m.deck));
        g.add(new T.Mesh(wallY(sub, hw + 0.08, yy, 0.02, -0.3, 0.25, false), m.deck));
        g.add(new T.Mesh(ribbonY(sub, -hw - 0.08, hw + 0.08, (s) => yy(s) - 0.3, 0, 0.25), m.deck));
        // alçak bordür
        for (const [x, f] of [[-hw - 0.08, true], [hw + 0.08, false]]) g.add(new T.Mesh(wallY(sub, x, yy, 0.1, 0.02, 0.25, f), m.parapet));
        for (const x of [-hw - 0.03, hw + 0.03]) g.add(new T.Mesh(ribbonY(sub, x - 0.06, x + 0.06, (s) => yy(s) + 0.1, 0, 0.25), m.parapet));
        // metal korkuluk: dikmeler ve üst küpeşte
        for (let s = 0.15; s < sub.length - 0.1; s += 0.42) {
          const P = sub.at(s), Tn = sub.tan(s), y = yy(s), a = -Math.atan2(Tn.z, Tn.x);
          for (const x of [-hw - 0.03, hw + 0.03]) { const po = mesh(RA.geo('rpost', () => new T.BoxGeometry(0.045, 0.24, 0.045)), m.railing, P.x - Tn.z * x, y + 0.22, P.z + Tn.x * x, false); po.rotation.y = a; g.add(po); }
        }
        for (const x of [-hw - 0.03, hw + 0.03]) g.add(new T.Mesh(ribbonY(sub, x - 0.035, x + 0.035, (s) => yy(s) + 0.34, 0, 0.2), m.railing));
        // ayaklar: iki sütun ve üstte başlık kirişi
        for (let s = 0.9; s < sub.length - 0.5; s += 2.3) {
          const y = yy(s); if (y < 0.6) continue;
          const P = sub.at(s), Tn = sub.tan(s), a = -Math.atan2(Tn.z, Tn.x), h = y - 0.42;
          for (const x of [-hw * 0.55, hw * 0.55]) { const c = mesh(RA.geo('pcol', () => new T.CylinderGeometry(0.1, 0.12, 1, 10)), m.pillar, P.x - Tn.z * x, h / 2, P.z + Tn.x * x); c.scale.y = h; g.add(c); }
          const cap = mesh(RA.geo('pcap' + hw.toFixed(2), () => new T.BoxGeometry(0.34, 0.14, hw * 2 + 0.2)), m.pillar, P.x, y - 0.37, P.z); cap.rotation.y = a; g.add(cap);
        }
        // uzun köprüde lamba direkleri (bir sağ, bir sol)
        if (sub.length > 4.5) {
          let side = 1;
          for (let s = 1.4; s < sub.length - 1; s += 3.2) {
            const P = sub.at(s), Tn = sub.tan(s), y = yy(s), x = (hw + 0.03) * side, a = -Math.atan2(Tn.z, Tn.x);
            const lp = mesh(RA.geo('blpole', () => new T.CylinderGeometry(0.025, 0.03, 0.9, 6)), m.railing, P.x - Tn.z * x, y + 0.55, P.z + Tn.x * x); g.add(lp);
            const hd = mesh(RA.geo('blhead', () => new T.BoxGeometry(0.1, 0.05, 0.26)), m.lampHead, P.x - Tn.z * (x - side * 0.12), y + 1.0, P.z + Tn.x * (x - side * 0.12), false); hd.rotation.y = a; g.add(hd);
            side = -side;
          }
        }
      }
    }

    /* ---------- yollar (her çizimde yeniden kurulur) ---------- */
    buildRoads(level, net) {
      this.spots(null);
      this.dispose(this.roads);
      const m = mats();
      const root = new T.Group(), stat = new T.Group();
      const mode = this.mode || 'road', HW = HALF[mode];
      // havalimanı gece / akşam: mavi kenar ve yeşil orta çizgi ışıkları
      const taksiIsik = mode === 'air' && this.hv && (this.hv.gece || this.havaAd === 'aksam');
      // kavşak dolgusunun beton yarıçapı (kenar çizgileri burada biter)
      const dolguR = (kind) => (kind === 'j' ? LV.C.JR + 0.35 : 1.15);
      for (const e of net.edges) {
        const path = new RA.Path(LV.geo.slicePts(e.st, e.s0, e.s1));
        const yf = (s) => e.y(e.s0 + (s / path.length) * e.len);
        if (mode === 'rail') { stat.add(new T.Mesh(ribbonY(path, -0.66, 0.66, yf, 0.04, 0.2), m.ballast)); this.elevated(stat, path, yf, HW); continue; }
        if (mode === 'air') {
          // taksi yolu: koyu asfalt omuz, beton gövde, tek sarı orta çizgi ve sarı kenar çizgileri (kavşak dolgusunda kesilir)
          stat.add(new T.Mesh(ribbonY(path, -1.14, 1.14, yf, 0.042, 0.2), m.taxiShoulder));
          stat.add(new T.Mesh(ribbonY(path, -0.8, 0.8, yf, 0.048, 0.2), m.taxiCore));
          if (path.length > 0.3) stat.add(new T.Mesh(ribbonY(path, -0.035, 0.035, yf, 0.058, 0.2), m.yline));
          const kes = (n) => (n.kind === 'j' || n.kind === 'joint' ? Math.sqrt(Math.max(0, dolguR(n.kind) ** 2 - 0.64)) : 0);
          const c0 = kes(e.a), c1 = path.length - kes(e.b);
          if (c1 - c0 > 0.2) {
            const cp = path.slice(c0, c1), cy = (q) => yf(c0 + q);
            for (const x of [-0.8, 0.8]) stat.add(new T.Mesh(ribbonY(cp, x - 0.022, x + 0.022, cy, 0.055, 0.2), m.yline));
            if (taksiIsik) for (let q = 0.3; q < cp.length - 0.1; q += 0.9) {
              const P = cp.at(q), Tn = cp.tan(q), y = cy(q);
              for (const x of [-0.98, 0.98]) stat.add(mesh(RA.geo('txl', () => new T.SphereGeometry(0.035, 8, 6)), m.taxiMavi, P.x - Tn.z * x, y + 0.075, P.z + Tn.x * x, false));
              stat.add(mesh(RA.geo('txc', () => new T.SphereGeometry(0.026, 8, 6)), m.taxiYesil, P.x, y + 0.062, P.z, false));
            }
          }
          this.elevated(stat, path, yf, HW);
          continue;
        }
        // döner kavşağa gelen kolun asfaltı halkanın dış kenarında biter (adanın içine girmez)
        const r0 = e.a.round ? e.ta - 0.75 : 0, r1 = path.length - (e.b.round ? e.tb - 0.75 : 0);
        const hwd = e.st.ow ? 0.6 : 0.78; // tek yönlü yol tek şerit: daha dar
        if (r0 > 0 || r1 < path.length) { const rp = path.slice(r0, r1); stat.add(new T.Mesh(ribbonY(rp, -hwd, hwd, (q) => yf(r0 + q), 0.045, 0.2), m.asphalt)); }
        else stat.add(new T.Mesh(ribbonY(path, -hwd, hwd, yf, 0.045, 0.2), m.asphalt));
        // kaldırım kavşağın içine girmez
        const c0 = e.ta, c1 = path.length - e.tb;
        if (c1 - c0 > 0.2) {
          const cp = path.slice(c0, c1), cy = (s) => yf(c0 + s);
          // otoyol: kaldırım yerine metal bariyer, sarı kenar çizgileri
          if (e.st.hw) for (const x of [-0.88, 0.88]) { stat.add(new T.Mesh(ribbonY(cp, x - 0.04, x + 0.04, (q) => cy(q) + 0.12, 0.06, 0.25), m.railing)); stat.add(new T.Mesh(ribbonY(cp, x - 0.07, x + 0.07, cy, 0.06, 0.25), m.curb)); }
          else for (const x of e.st.ow ? [-0.68, 0.68] : [-0.86, 0.86]) stat.add(new T.Mesh(ribbonY(cp, x - 0.09, x + 0.09, cy, 0.06, 0.25), m.curb));
          for (const x of e.st.ow ? [-0.48, 0.48] : [-0.64, 0.64]) stat.add(new T.Mesh(ribbonY(cp, x - 0.03, x + 0.03, cy, 0.05, 0.25), e.st.hw ? m.yline : m.line)); // kenar çizgisi
        }
        // orta çizgi (kavşak ağızlarında kesik); tek yönlü yolda orta çizgi yerine yön okları, otoyolda çift sarı çizgi
        const s0 = e.ta > 0 ? e.ta : 0.3, s1 = path.length - (e.tb > 0 ? e.tb : 0.3);
        if (e.st.ow) {
          for (let q = s0 + 1.0; q < s1 - 0.6; q += 2.6) {
            const P = path.at(q), Tn = path.tan(q), d = e.st.ow;
            const ar = mesh(RA.geo('owarrow', () => { const sh = new T.Shape([new T.Vector2(-0.34, -0.07), new T.Vector2(0.06, -0.07), new T.Vector2(0.06, -0.2), new T.Vector2(0.34, 0), new T.Vector2(0.06, 0.2), new T.Vector2(0.06, 0.07), new T.Vector2(-0.34, 0.07)]); const g = new T.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); return g; }), m.line, P.x, yf(q) + 0.056, P.z, false);
            ar.rotation.y = -Math.atan2(Tn.z * d, Tn.x * d); ar.renderOrder = 3; root.add(ar);
          }
        } else if (e.st.hw) {
          if (s1 - s0 > 0.6) for (const x of [-0.06, 0.06]) { const ym = new T.Mesh(ribbonY(path.slice(s0, s1), x - 0.025, x + 0.025, (q) => yf(s0 + q), 0.052, 0.2), m.yline); ym.renderOrder = 3; root.add(ym); }
        } else if (s1 - s0 > 0.6) { const dm = new T.Mesh(ribbonY(path.slice(s0, s1), -0.045, 0.045, (s) => yf(s0 + s), 0.052, 0.2, 1 / 0.9), m.dash); dm.renderOrder = 3; root.add(dm); }
        this.elevated(stat, path, yf, 0.86);
      }
      // raylar (her şeridin iki rayı ve traversleri) / taksi yolu sarı rehber çizgileri; kavşak içinde dönüş yolları boyunca
      {
        const tracks = net.lanes.map((l) => ({ path: l.path, y: l.y })).concat(net.turns.map((t) => ({ path: t.path, y: () => 0, turn: true })));
        if (mode !== 'road') for (const tr of tracks) {
          if (tr.path.length < 0.05) continue;
          if (mode === 'air') continue; // havalimanında şerit/dönüş çizgisi yok: yol başına tek orta çizgi yukarıda
          for (const x of [-0.12, 0.12]) stat.add(new T.Mesh(ribbonY(tr.path, x - 0.022, x + 0.022, tr.y, 0.125, 0.15), m.railSteel));
          for (let s = 0.12; s < tr.path.length; s += 0.34) {
            const P = tr.path.at(s), Tn = tr.path.tan(s);
            const sl = mesh(RA.geo('lvtie', () => new T.BoxGeometry(0.08, 0.04, 0.36)), m.tie, P.x, tr.y(s) + 0.09, P.z, false); sl.rotation.y = -Math.atan2(Tn.z, Tn.x); stat.add(sl);
          }
        }
        // dağın içinden geçen hattın tünel ağızları
        if (net.strokeTun) {
          const hills = (level.hills || []).map(clipHill);
          const under = (p) => hills.some((q) => hillHeight(q, p.x, p.z) > 0.85);
          for (const st of net.S) for (const t of net.strokeTun.get(st.id) || []) {
            for (const [s0, dir] of [[t.a, -1], [t.b, 1]]) {
              let s = s0; while (s > 0 && s < st.len && under(LV.geo.at(st, s))) s += dir * 0.1;
              const P = LV.geo.at(st, s), Tn = LV.geo.tan(st, s);
              const pg = new T.Group(); pg.position.set(P.x, 0, P.z); pg.rotation.y = -Math.atan2(Tn.z, Tn.x);
              pg.add(mesh(rb(0.3, 1.0, 1.7, 0.05), m.portal, -dir * 0.05, 0.5, 0));
              pg.add(mesh(rb(0.32, 0.74, 1.3, 0.04), m.dark, -dir * 0.06, 0.37, 0, false));
              stat.add(pg);
            }
          }
        }
      }
      // türü seçilmemiş kesişim: iki yolun üst üste binen çizgi ve kaldırımları yerine temiz bir yüzey
      const padM = mode === 'rail' ? m.ballast : mode === 'air' ? m.taxiCore : m.asphalt;
      for (const c of net.crossings) {
        if (c.type !== 'pending' || c.kind !== 'road' || !c.ta) continue;
        const k = (HW + 0.11) / Math.max(0.45, Math.abs(c.ta.x * c.tb.z - c.ta.z * c.tb.x));
        const P = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => new T.Vector2(c.x + (c.ta.x * i + c.tb.x * j) * k, -(c.z + (c.ta.z * i + c.tb.z * j) * k)));
        const geo = new T.ShapeGeometry(new T.Shape(P)); geo.rotateX(-Math.PI / 2);
        const pad = new T.Mesh(geo, padM); pad.position.y = mode === 'road' ? 0.068 : 0.14; pad.receiveShadow = true; stat.add(pad);
      }
      // kavşak ve birleşme yerleri
      for (const n of net.nodes) {
        if (mode === 'road' && n.kind === 'j') { if (n.round) this.roundJunction(stat, root, n, net, m); else this.roadJunction(stat, n, net, m); continue; }
        if (n.kind === 'j' || n.kind === 'joint') {
          // kavşak zemini: kolların arasını dolduran düz asfalt / balast / beton
          const r = mode === 'rail' ? (n.kind === 'j' ? LV.C.JR + 0.25 : 0.7) : mode === 'air' ? dolguR(n.kind) : n.kind === 'j' ? LV.C.JR + 0.02 : 0.9;
          const daire = (rr, mt, y) => { const pad = mesh(RA.geo('jpad' + rr.toFixed(3), () => { const c = new T.CircleGeometry(rr, 36); c.rotateX(-Math.PI / 2); return c; }), mt, n.x, y, n.z, false); pad.receiveShadow = true; stat.add(pad); };
          if (mode === 'air') { daire(r + 0.34, m.taxiShoulder, 0.043); daire(r, m.taxiCore, 0.049); } // taksi yolu kavşağı: geniş beton dolgu, çevresinde omuz
          else daire(r, padM, mode === 'road' ? 0.05 : 0.045);
          // kolların arasındaki köşeler: kaldırım kavisi
          if (n.kind === 'j' && mode === 'road') {
            const angs = n.arms.map((a) => a.ang).sort((p, q) => p - q);
            for (let k = 0; k < angs.length; k++) {
              const a0 = angs[k], a1 = k === angs.length - 1 ? angs[0] + Math.PI * 2 : angs[k + 1];
              const g0 = a0 + Math.asin(Math.min(1, 0.86 / (LV.C.JR + 0.02))), g1 = a1 - Math.asin(Math.min(1, 0.86 / (LV.C.JR + 0.02)));
              if (g1 - g0 < 0.05) continue;
              const pts = []; for (let t = 0; t <= 8; t++) { const a = g0 + ((g1 - g0) * t) / 8; pts.push({ x: n.x + Math.cos(a) * (LV.C.JR + 0.02), z: n.z + Math.sin(a) * (LV.C.JR + 0.02) }); }
              stat.add(new T.Mesh(ribbonY(new RA.Path(pts), -0.09, 0.09, () => 0, 0.06, 0.1), m.curb));
            }
          }
        }
        if (n.kind === 'j' && mode === 'road') {
          // her kolda yaya geçidi (zebra)
          for (const arm of n.arms) {
            const ang = arm.ang, dx = Math.cos(ang), dz = Math.sin(ang), rx = -dz, rz = dx;
            const cx = n.x + dx * (LV.C.JR + 0.32), cz = n.z + dz * (LV.C.JR + 0.32);
            for (let k = -2; k <= 2; k++) {
              const zb = mesh(RA.geo('zebra', () => new T.BoxGeometry(0.42, 0.012, 0.15)), m.line, cx + rx * k * 0.27, 0.058, cz + rz * k * 0.27, false);
              zb.rotation.y = -ang; stat.add(zb);
            }
          }
        }
      }
      const merged = RA.mergeStatic(stat);
      merged.children.forEach((o) => { o.castShadow = true; o.receiveShadow = true; }); // köprüler alttaki yola gölge düşürür
      root.add(merged);
      // gece: kavşaklarda ve uzun yolların kenarında sokak lambası (direk + sarı ışık + yerde ışık havuzu)
      if (this.hv && this.hv.gece && mode === 'road') {
        const direkM = RA.mat(0x30343b, { roughness: 0.6 }), yer = [];
        for (const n of net.nodes) if (n.kind === 'j') yer.push({ x: n.x + (n.round ? LV.C.RR + 1.3 : 1.35), z: n.z + (n.round ? 0 : 1.35) });
        for (const e of net.edges) { if (e.stub) continue; for (let q = e.ta + 3.5; q < e.len - e.tb - 2; q += 7) { const P = LV.geo.at(e.st, e.s0 + q), Tn = LV.geo.tan(e.st, e.s0 + q); yer.push({ x: P.x - Tn.z * 1.15, z: P.z + Tn.x * 1.15, y: e.y(e.s0 + q) }); } }
        for (const L of yer) {
          const yy = L.y || 0;
          root.add(mesh(RA.geo('sdirek', () => new T.CylinderGeometry(0.035, 0.05, 1.5, 8)), direkM, L.x, yy + 0.75, L.z, false));
          const gl = RA.glowSprite(0xffd27a, 1.5, 0.95); gl.position.set(L.x, yy + 1.55, L.z); gl.renderOrder = 6; root.add(gl);
          const pool = RA.glowDecal(0xffcf7a, 3.4, 3.4, 0.55); pool.position.set(L.x, yy + 0.075, L.z); root.add(pool);
        }
      }
      // trafik ışıkları: her kolda gelen şeridin sağında direk, şeridin üstüne uzanan kol ve üç renkli lamba başlığı
      this.lamps = [];
      const poleM = RA.mat(0x3d4249, { roughness: 0.5 }), headM = RA.mat(0x1c1f24, { roughness: 0.6 });
      for (const n of net.nodes) {
        if (n.kind !== 'j' || n.deg < 4 || n.round || n.otoyol) continue; // 3 kollu kavşak, döner kavşak ve otoyol bağlantısı ışıksız
        for (const arm of n.arms) {
          const dx = Math.cos(arm.ang), dz = Math.sin(arm.ang), rx = -dz, rz = dx;
          const ln = net.lanes.find((l) => l.e === arm.e && l.to === n);
          let side = -1;
          if (ln) { const E = ln.path.at(ln.len); side = Math.sign((E.x - n.x) * rx + (E.z - n.z) * rz) || -1; }
          if (mode === 'air') {
            // taksi yolu kavşağı: direk yerine yere gömülü durma çizgisi (kırmızı ışık sırası) ve gelen şeritte yeşil
            // yönlendirme ışıkları; parıltı gelen şeridin üstünde, ışığın rengini taşır
            const mk = (col) => new T.MeshStandardMaterial({ color: 0x111111, emissive: col, emissiveIntensity: 0.08, roughness: 0.3 });
            const red = mk(0xff2a1f), amber = mk(0xffb400), green = mk(0x22e06a), R = LV.C.JR + 0.45, lo = side * LV.C.LO;
            for (let k = -2; k <= 2; k++) { const b = new T.Mesh(RA.geo('sbar', () => new T.SphereGeometry(0.045, 8, 6)), red); b.position.set(n.x + dx * R + rx * k * 0.3, 0.07, n.z + dz * R + rz * k * 0.3); root.add(b); }
            for (const q of [0.4, 0.8]) { const b = new T.Mesh(RA.geo('sbar', () => new T.SphereGeometry(0.045, 8, 6)), green); b.position.set(n.x + dx * (R - q) + rx * lo, 0.07, n.z + dz * (R - q) + rz * lo); root.add(b); }
            const glow = RA.glowSprite(0xff3b2f, 0.5, 0.65); glow.position.set(n.x + dx * R + rx * lo, 0.12, n.z + dz * R + rz * lo); root.add(glow);
            this.lamps.push({ n, e: arm.e.id, red, amber, green, glow, air: true });
            continue;
          }
          const R = (mode === 'road' ? LV.C.JR : LV.C.JR + 0.2) + 0.75, off = mode === 'air' ? 1.35 : mode === 'rail' ? 0.95 : 1.12;
          const x = n.x + dx * R + rx * side * off, z = n.z + dz * R + rz * side * off;
          const grp = new T.Group(); grp.position.set(x, 0, z); grp.rotation.y = -Math.atan2(dz, dx); // yerel +x: koldan dışarı (gelen araca bakar)
          grp.add(mesh(RA.geo('tlpole', () => new T.CylinderGeometry(0.035, 0.045, 1.25, 8)), poleM, 0, 0.625, 0));
          grp.add(mesh(RA.geo('tlbase', () => new T.CylinderGeometry(0.08, 0.1, 0.06, 10)), poleM, 0, 0.03, 0));
          const armL = off - 0.32;
          const am = mesh(RA.geo('tlarm' + armL.toFixed(2), () => new T.BoxGeometry(0.05, 0.05, armL)), poleM, 0, 1.2, -side * armL / 2); grp.add(am);
          const hz = -side * (armL - 0.02);
          grp.add(mesh(RA.geo('tlhead', () => RA.rbox(0.1, 0.36, 0.13, 0.025)), headM, 0.03, 1.02, hz));
          grp.add(mesh(RA.geo('tlback', () => RA.rbox(0.02, 0.44, 0.2, 0.01)), headM, -0.03, 1.02, hz));
          const mk = (col) => new T.MeshStandardMaterial({ color: 0x111111, emissive: col, emissiveIntensity: 0.08, roughness: 0.3 });
          const red = mk(0xff2a1f), amber = mk(0xffb400), green = mk(0x22e06a);
          [[red, 1.13], [amber, 1.02], [green, 0.91]].forEach(([mt, y]) => { const b = new T.Mesh(RA.geo('tlbulb', () => new T.SphereGeometry(0.038, 10, 8)), mt); b.position.set(0.09, y, hz); grp.add(b); });
          const glow = RA.glowSprite(0xff3b2f, 0.42, 0.6); glow.position.set(0.14, 1.02, hz); grp.add(glow);
          root.add(grp);
          this.lamps.push({ n, e: arm.e.id, red, amber, green, glow });
        }
      }
      // hemzemin geçit bariyerleri
      this.gates = [];
      for (const gt of net.gates) {
        if (gt.runway) {
          // pist bekleme çizgisi: sarı çift çizgi ve kırmızı durma ışıkları (pistte trafik varken yanar)
          const lm = new T.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2010, emissiveIntensity: 0.1 });
          for (const sg of [-1, 1]) {
            const s = gt.s + sg * gt.hold, P = LV.geo.at(gt.st, RA.clamp(s, 0, gt.st.len)), Tn = LV.geo.tan(gt.st, RA.clamp(s, 0, gt.st.len)), ang = -Math.atan2(Tn.z, Tn.x);
            for (const off of [0, 0.16]) { const bar = mesh(RA.geo('hbar', () => new T.BoxGeometry(0.05, 0.012, 2.2)), m.yline, P.x + Tn.x * sg * off, 0.065, P.z + Tn.z * sg * off, false); bar.rotation.y = ang; root.add(bar); }
            for (let k = -2; k <= 2; k++) { const l = new T.Mesh(RA.geo('hlamp', () => new T.SphereGeometry(0.07, 10, 8)), lm); l.position.set(P.x - sg * Tn.x * 0.12 - Tn.z * k * 0.5, 0.1, P.z - sg * Tn.z * 0.12 + Tn.x * k * 0.5); root.add(l); }
          }
          this.gates.push({ key: gt.key, bar: true, lm });
          continue;
        }
        const t = LV.geo.tan(gt.st, gt.s); const nx = -t.z, nz = t.x;
        for (const sgn of [-1, 1]) {
          const bx = gt.x + t.x * 1.15 * sgn + nx * 1.0 * sgn, bz = gt.z + t.z * 1.15 * sgn + nz * 1.0 * sgn;
          const grp = new T.Group(); grp.position.set(bx, 0, bz); grp.rotation.y = -Math.atan2(-nz * sgn, -nx * sgn);
          grp.add(mesh(rb(0.12, 0.55, 0.12, 0.03), RA.mat(0xf2f2ec), 0, 0.275, 0));
          const arm = new T.Group(); arm.position.set(0, 0.5, 0);
          arm.add(mesh(RA.geo('garm', () => { const b = new T.BoxGeometry(1.6, 0.06, 0.05); b.translate(0.8, 0, 0); return b; }), RA.mat(0xf2f2ec), 0, 0, 0));
          for (const ox of [0.3, 0.75, 1.2]) arm.add(mesh(RA.geo('gst', () => new T.BoxGeometry(0.16, 0.065, 0.055)), RA.mat(0xd23b2f), ox, 0, 0, false));
          grp.add(arm);
          const lm = new T.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2010, emissiveIntensity: 0 });
          grp.add(new T.Mesh(RA.geo('gl', () => new T.SphereGeometry(0.07, 10, 8)), lm).translateY(0.62));
          root.add(grp);
          this.gates.push({ key: gt.key, arm, lm });
        }
      }
      // ağaçlar: yolların altında kalanlar konmaz
      const tg = new T.Group();
      const S = net.S;
      for (const tr of this.trees || []) {
        if (S.some((st) => LV.geo.nearest(st, tr.x, tr.z).d < 1.5)) continue;
        const r2 = RA.rng(tr.seed);
        const o = tr.bush ? M.bush(r2, 0.7) : M.tree(r2, tr.kind, tr.s);
        o.position.set(tr.x, 0, tr.z); tg.add(o);
      }
      root.add(RA.mergeStatic(tg));
      this.radar = this.tulum = null;
      if (mode === 'air') this.airSus(level, net, root);
      // bağlanan binaların giriş işareti kaybolur
      for (const bn of net.bNodes) if (bn.bld.anchor) bn.bld.anchor.visible = bn.deg === 0;
      // otobüs hattı açık evler: önünde mavi durak tabelası
      for (const key of net.hatlar || []) {
        const b = level.blds.find((q) => q.key === key); if (!b) continue;
        const sp = new T.Sprite(new T.SpriteMaterial({ map: durakTex(), depthTest: false, transparent: true }));
        sp.center.set(0.5, 0); sp.scale.set(1.1, 1.1, 1); sp.position.set(b.ex + b.uz * 1.1, 0.4, b.ez - b.ux * 1.1); sp.renderOrder = 15; root.add(sp);
      }
      // kesişim işaretleri (dokununca türü değişir)
      this.marks = [];
      for (const c of net.crossings) {
        const sp = new T.Sprite(new T.SpriteMaterial({ map: markTex(c.type), depthTest: false, transparent: true }));
        sp.scale.set(1.25, 1.25, 1); sp.position.set(c.x, 2.0, c.z); sp.renderOrder = 18; root.add(sp);
        this.marks.push({ c, sp });
      }
      // T kavşak işaretleri (döner kavşağa çevrilebilir): daha küçük
      for (const c of net.nodeMarks || []) {
        const sp = new T.Sprite(new T.SpriteMaterial({ map: markTex(c.type), depthTest: false, transparent: true, opacity: 0.92 }));
        sp.scale.set(0.95, 0.95, 1); sp.position.set(c.x, 1.7, c.z); sp.renderOrder = 18; root.add(sp);
        this.marks.push({ c, sp });
      }
      this.scene.add(root);
      this.roads = root;
    }

    // havalimanı çevresi (her yol çiziminde yeniden): tahta kenarında tel çit, yan yana kapıların terminallerini birleştiren
    // bina, kontrol kulesi, hangar, rüzgâr tulumu, PAPI ışıkları, gece apron projektörleri. Oyuncunun yolu üstüne
    // gelen parça konmaz (çit o noktada açılır).
    airSus(level, net, root) {
      const m = mats(), st = new T.Group(), BW = LV.C.W, BD = LV.C.D;
      const yakin = (x, z, r) => net.S.some((q) => x > q.bb[0] - r && x < q.bb[2] + r && z > q.bb[1] - r && z < q.bb[3] + r && LV.geo.nearest(q, x, z).d < r);
      const pistler = net.rails.filter((r) => r.def.runway);
      const engel = (x, z) => (level.water || []).some((p) => LV.geo.inPoly(p, x, z)) || (level.hills || []).some((p) => LV.geo.inPoly(p, x, z) || polyDist(p, x, z) < HILL_B);
      // çit: 1 m arayla direk, iki sıra tel; pist ağızlarında ve yolların geçtiği yerde açık
      const xs = BW / 2 - 0.3, zs = BD / 2 - 0.3;
      const kenarlar = [[[-xs, -zs], [xs, -zs]], [[xs, -zs], [xs, zs]], [[xs, zs], [-xs, zs]], [[-xs, zs], [-xs, -zs]]];
      for (const [[ax, az], [bx, bz]] of kenarlar) {
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.0)), dirs = [];
        for (let i = 0; i <= n; i++) {
          const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
          const ok = !yakin(x, z, 1.3) && !engel(x, z) && !pistler.some((r) => LV.geo.nearest(r, x, z).d < 1.8);
          dirs.push(ok ? { x, z } : null);
          if (ok) st.add(mesh(RA.geo('cdirek', () => new T.CylinderGeometry(0.018, 0.022, 0.5, 6)), m.fence, x, 0.25, z, false));
        }
        for (let i = 0; i < dirs.length - 1; i++) {
          const a = dirs[i], b = dirs[i + 1]; if (!a || !b) continue;
          for (const y of [0.22, 0.44]) { const t = mesh(RA.geo('ctel', () => new T.BoxGeometry(1, 0.012, 0.012)), m.fence, (a.x + b.x) / 2, y, (a.z + b.z) / 2, false); t.scale.x = Math.hypot(b.x - a.x, b.z - a.z); t.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); st.add(t); }
        }
      }
      // terminal: aynı yöne bakan yan yana kapıların binaları arasına bağlantı binası
      const kapilar = level.blds.filter((b) => b.role === 'gate'), siralar = new Map();
      for (const b of kapilar) { const key = b.ux + ',' + b.uz + ',' + Math.round((b.x * b.ux + b.z * b.uz) * 2); if (!siralar.has(key)) siralar.set(key, []); siralar.get(key).push(b); }
      for (const sira of siralar.values()) {
        const vk = (b) => b.x * b.uz - b.z * b.ux;
        sira.sort((a, b) => vk(a) - vk(b));
        for (let i = 0; i < sira.length - 1; i++) {
          const A = sira[i], B = sira[i + 1], bos = vk(B) - vk(A) - (A.w + 0.4) / 2 - (B.w + 0.4) / 2;
          if (bos < 0.05 || bos > 6.5) continue;
          const cx = (A.x + B.x) / 2 - A.ux * 0.42, cz = (A.z + B.z) / 2 - A.uz * 0.42, ang = Math.atan2(A.ux, A.uz);
          let kapali = false;
          for (let t = 0; t <= 1.001; t += 0.25) { const x = A.x + (B.x - A.x) * t - A.ux * 0.42, z = A.z + (B.z - A.z) * t - A.uz * 0.42; if (yakin(x, z, 1.5)) kapali = true; }
          if (kapali) continue;
          const bg = new T.Group(); bg.position.set(cx, 0, cz); bg.rotation.y = ang;
          bg.add(mesh(rb(bos + 0.04, 0.5, 0.72, 0.02), m.termCam, 0, 0.29, -0.05));
          bg.add(mesh(rb(bos + 0.08, 0.07, 0.82, 0.02), m.term, 0, 0.56, -0.05));
          bg.add(mesh(rb(bos + 0.04, 0.04, 0.74, 0.01), m.term, 0, 0.02, -0.05, false));
          st.add(bg);
        }
      }
      // PAPI: pist yanında dört kutu ışık
      const Y = this.airYer || {};
      for (const u of Y.papi || []) {
        if (yakin(u.x, u.z, 0.6)) continue;
        const k = mesh(rb(0.12, 0.07, 0.1, 0.015), RA.mat(0x2d3036), u.x, 0.045, u.z, false); k.rotation.y = u.a; st.add(k);
        st.add(mesh(RA.geo('papil', () => new T.SphereGeometry(0.035, 8, 6)), u.kirmizi ? m.papiR : m.papiW, u.x, 0.1, u.z, false));
      }
      root.add(RA.mergeStatic(st));
      if (Y.kule && !yakin(Y.kule.x, Y.kule.z, 1.6)) { const k = M.kule(); k.position.set(Y.kule.x, 0, Y.kule.z); k.rotation.y = Y.kule.a; root.add(k); this.radar = k.userData.radar; }
      if (Y.hangar && !yakin(Y.hangar.x, Y.hangar.z, 2.0)) { const h = M.hangar(); h.position.set(Y.hangar.x, 0, Y.hangar.z); h.rotation.y = Y.hangar.a; root.add(h); }
      if (Y.tulum && !yakin(Y.tulum.x, Y.tulum.z, 0.9)) { const t = M.ruzgarTulumu(); t.position.set(Y.tulum.x, 0, Y.tulum.z); t.rotation.y = 0.6; root.add(t); this.tulum = t.userData.tulum; }
      // gece: her kapının apronunda yüksek projektör direği ve yerde ışık havuzu
      if (this.hv && this.hv.gece) {
        const direkM = RA.mat(0x8d949b, { roughness: 0.5, metalness: 0.4 });
        for (const b of kapilar) {
          const vx = b.uz, vz = -b.ux, x = b.x - vx * (b.w / 2 + 0.45) + b.ux * 2.9, z = b.z - vz * (b.w / 2 + 0.45) + b.uz * 2.9;
          if (yakin(x, z, 1.3)) continue;
          root.add(mesh(RA.geo('adirek', () => new T.CylinderGeometry(0.035, 0.05, 2.2, 8)), direkM, x, 1.1, z, false));
          const gl = RA.glowSprite(0xfff0d0, 1.6, 0.9); gl.position.set(x, 2.25, z); gl.renderOrder = 6; root.add(gl);
          const pool = RA.glowDecal(0xffe6b8, 4.2, 4.2, 0.5); pool.position.set(x + vx * 1.1, 0.075, z + vz * 1.1); root.add(pool);
        }
      }
    }

    // döner kavşak: halka asfalt, ortada çimenli ada (kaldırımlı, çalılı), kollar arasında dış kaldırım,
    // girişlerde "yol ver" üçgenleri ve halkanın akış yönünü gösteren oklar
    roundJunction(stat, root, n, net, m) {
      const R = LV.C.RR, RI = R - 0.66, RO = R + 0.66;
      // halka: delikli şekil (dokusu yol asfaltıyla aynı ölçekte otursun diye dünya koordinatında)
      const sh = new T.Shape(), hole = new T.Path(), K = 56;
      for (let i = 0; i <= K; i++) { const a = (i / K) * Math.PI * 2, x = n.x + Math.cos(a) * (RO + 0.12), y = -(n.z + Math.sin(a) * (RO + 0.12)); if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
      for (let i = 0; i <= K; i++) { const a = -(i / K) * Math.PI * 2, x = n.x + Math.cos(a) * (RI - 0.05), y = -(n.z + Math.sin(a) * (RI - 0.05)); if (i) hole.lineTo(x, y); else hole.moveTo(x, y); }
      sh.holes.push(hole);
      const rgeo = new T.ShapeGeometry(sh); rgeo.rotateX(-Math.PI / 2);
      const ring = new T.Mesh(rgeo, m.asphalt); ring.position.y = 0.052; ring.receiveShadow = true; stat.add(ring);
      const isl = mesh(RA.geo('risl', () => { const g = new T.CircleGeometry(RI - 0.08, 40); g.rotateX(-Math.PI / 2); return g; }), m.grass, n.x, 0.1, n.z, false); stat.add(isl);
      const circ = (r, a0, a1) => { const pts = [], k = Math.max(4, Math.ceil((a1 - a0) / 0.12)); for (let i = 0; i <= k; i++) { const a = a0 + ((a1 - a0) * i) / k; pts.push({ x: n.x + Math.cos(a) * r, z: n.z + Math.sin(a) * r }); } return new RA.Path(pts); };
      stat.add(new T.Mesh(ribbonY(circ(RI - 0.04, 0, Math.PI * 2 + 0.05), -0.08, 0.08, () => 0, 0.11, 0.1), m.curb));
      // dış kaldırım: kolların ağızları açık
      const angs = n.arms.map((a) => a.ang).sort((p, q) => p - q), w = Math.asin(Math.min(1, 0.9 / (RO + 0.1)));
      for (let k = 0; k < angs.length; k++) {
        const a0 = angs[k] + w, a1 = (k === angs.length - 1 ? angs[0] + Math.PI * 2 : angs[k + 1]) - w;
        if (a1 - a0 > 0.08) stat.add(new T.Mesh(ribbonY(circ(RO + 0.12, a0, a1), -0.09, 0.09, () => 0, 0.06, 0.1), m.curb));
      }
      // adada çalılar
      const rnd = RA.rng(Math.round(n.x * 31 + n.z * 17));
      for (let k = 0; k < 3; k++) { const b = M.bush(rnd, 0.55); const a = (k / 3) * Math.PI * 2 + rnd(); b.position.set(n.x + Math.cos(a) * 0.4, 0.1, n.z + Math.sin(a) * 0.4); stat.add(b); }
      // giriş: yol ver üçgenleri (şeridin sonunda)
      const rg = (net.rounds || []).find((q) => q.n === n);
      if (rg) for (const E of rg.E) {
        const ln = E.armIn; if (!ln || ln.len < 0.6) continue;
        const P = ln.path.at(ln.len - 0.1), Tn = ln.path.tan(ln.len - 0.1), nx = -Tn.z, nz = Tn.x;
        for (let q = -2; q <= 2; q++) {
          const tri = mesh(RA.geo('yieldtri', () => { const sh = new T.Shape([new T.Vector2(-0.09, -0.06), new T.Vector2(0.09, -0.06), new T.Vector2(0, 0.09)]); const g = new T.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); return g; }), m.line, P.x + nx * q * 0.15, 0.06, P.z + nz * q * 0.15, false);
          tri.rotation.y = -Math.atan2(Tn.z, Tn.x) + Math.PI / 2; stat.add(tri);
        }
      }
      // akış okları (halkanın üstünde, her kolun arasında bir tane)
      if (rg) for (const E of rg.E) {
        const ln = E.long; if (!ln || ln.len < 1.2) continue;
        const s = ln.len / 2, P = ln.path.at(s), Tn = ln.path.tan(s);
        const ar = mesh(RA.geo('rarrow', () => { const sh = new T.Shape([new T.Vector2(-0.22, -0.06), new T.Vector2(0.05, -0.06), new T.Vector2(0.05, -0.15), new T.Vector2(0.24, 0), new T.Vector2(0.05, 0.15), new T.Vector2(0.05, 0.06), new T.Vector2(-0.22, 0.06)]); const g = new T.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); return g; }), m.line, P.x, 0.06, P.z, false);
        ar.rotation.y = -Math.atan2(Tn.z, Tn.x); stat.add(ar);
      }
    }
    // gerçekçi kavşak: kolların ağızlarını kavisli köşelerle birleştiren asfalt, köşe kaldırımları, yaya geçitleri, dur çizgileri
    roadJunction(stat, n, net, m) {
      const R = LV.C.JR, HA = 0.8, HC = 0.86;
      const arms = n.arms.slice().sort((p, q) => p.ang - q.ang);
      const D = arms.map((a) => ({ x: Math.cos(a.ang), z: Math.sin(a.ang) }));
      const P = (k, h, sg) => ({ x: n.x + D[k].x * R - D[k].z * h * sg, z: n.z + D[k].z * R + D[k].x * h * sg });
      const meet = (A, da, B, db) => { const det = da.x * -db.z - da.z * -db.x; if (Math.abs(det) < 1e-3) return null; const t = ((B.x - A.x) * -db.z - (B.z - A.z) * -db.x) / det; return { x: A.x + da.x * t, z: A.z + da.z * t }; };
      // köşe eğrisi: k kolunun yanından k+1 kolunun yanına (yol kenarlarının buluştuğu köşeye doğru kıvrılır)
      const corner = (k, h) => {
        const j = (k + 1) % arms.length;
        let gap = arms[j].ang - arms[k].ang; if (j === 0) gap += Math.PI * 2;
        const A = P(k, h, 1), B = P(j, h, -1);
        let C = gap > 1.2 && gap < 2.75 ? meet(A, { x: -D[k].x, z: -D[k].z }, B, { x: -D[j].x, z: -D[j].z }) : null;
        if (C && Math.hypot(C.x - n.x, C.z - n.z) > R * 1.6) C = null;
        if (!C) C = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 };
        const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10, u = 1 - t; pts.push({ x: u * u * A.x + 2 * u * t * C.x + t * t * B.x, z: u * u * A.z + 2 * u * t * C.z + t * t * B.z }); }
        return pts;
      };
      const poly = [];
      for (let k = 0; k < arms.length; k++) { poly.push(P(k, HA, -1)); poly.push(...corner(k, HA)); }
      const shp = new T.Shape(poly.map((p) => new T.Vector2(p.x, -p.z)));
      const geo = new T.ShapeGeometry(shp); geo.rotateX(-Math.PI / 2);
      const pad = new T.Mesh(geo, m.asphalt); pad.position.y = 0.05; pad.receiveShadow = true; stat.add(pad);
      // köşe kaldırımları
      for (let k = 0; k < arms.length; k++) stat.add(new T.Mesh(ribbonY(new RA.Path(corner(k, HC)), -0.09, 0.09, () => 0, 0.06, 0.08), m.curb));
      // yaya geçidi ve dur çizgisi
      for (let k = 0; k < arms.length; k++) {
        const ang = arms[k].ang, dx = D[k].x, dz = D[k].z, rx = -dz, rz = dx;
        const cx = n.x + dx * (R + 0.32), cz = n.z + dz * (R + 0.32);
        for (let q = -2; q <= 2; q++) {
          const zb = mesh(RA.geo('zebra', () => new T.BoxGeometry(0.42, 0.012, 0.15)), m.line, cx + rx * q * 0.27, 0.058, cz + rz * q * 0.27, false);
          zb.rotation.y = -ang; stat.add(zb);
        }
        const ln = net.lanes.find((l) => l.e === arms[k].e && l.to === n);
        // otoyol bağlantısı: yan yolun ağzında dur çizgisi yerine yol ver üçgenleri
        if (n.otoyol && ln && !arms[k].e.st.hw && ln.len > 0.6) {
          const P0 = ln.path.at(ln.len - 0.1), T0 = ln.path.tan(ln.len - 0.1), nx = -T0.z, nz = T0.x;
          for (let q = -2; q <= 2; q++) { const tri = mesh(RA.geo('yieldtri2', () => { const sh = new T.Shape([new T.Vector2(-0.09, -0.06), new T.Vector2(0.09, -0.06), new T.Vector2(0, 0.09)]); const g = new T.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); return g; }), m.line, P0.x + nx * q * 0.15, 0.06, P0.z + nz * q * 0.15, false); tri.rotation.y = -Math.atan2(T0.z, T0.x) + Math.PI / 2; stat.add(tri); }
          continue;
        }
        if (ln && ln.len > 1.2) {
          const S = ln.path.at(Math.max(0, ln.len - 0.68)), Tn = ln.path.tan(Math.max(0, ln.len - 0.68));
          const bar = mesh(RA.geo('stopbar', () => new T.BoxGeometry(0.07, 0.012, 0.66)), m.line, S.x, 0.058, S.z, false); bar.rotation.y = -Math.atan2(Tn.z, Tn.x); stat.add(bar);
        }
      }
    }

    /* ---------- önceden kurulmuş köprü / alt geçit (henüz yolu yok): yarı saydam taslak ---------- */
    plans(list) {
      if (this.planG) { this.scene.remove(this.planG); this.planG.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } else if (o.isSprite) o.material.dispose(); }); this.planG = null; }
      if (!list || !list.length) return;
      const g = new T.Group();
      for (const pl of list) {
        const col = pl.type === 'bridge' ? 0x3d8bff : 0xa061f0;
        const mat = new T.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.6, emissive: col, emissiveIntensity: 0.35, depthWrite: false, roughness: 0.5 });
        const grp = new T.Group(); grp.position.set(pl.x, 0, pl.z);
        // köprüde güverte planın yönünde; alt geçitte yön boyunca giden yol alttan geçer, güverte ona diktir
        const a = Math.atan2(pl.dz, pl.dx) + (pl.type === 'tunnel' ? Math.PI / 2 : 0);
        grp.rotation.y = -a;
        const H = 1.15;
        grp.add(new T.Mesh(new T.BoxGeometry(2.2, 0.16, 1.8), mat).translateY(H));
        for (const sg of [-1, 1]) {
          const ramp = new T.Mesh(new T.BoxGeometry(2.5, 0.14, 1.8), mat); ramp.position.set(sg * 2.25, H / 2, 0); ramp.rotation.z = -sg * Math.atan2(H, 2.3); grp.add(ramp);
          for (const zz of [-0.95, 0.95]) { const rail = new T.Mesh(new T.BoxGeometry(2.2, 0.22, 0.08), mat); rail.position.set(0, H + 0.18, zz); grp.add(rail); }
          const pier = new T.Mesh(new T.BoxGeometry(0.3, H, 1.4), mat); pier.position.set(sg * 0.85, H / 2, 0); grp.add(pier);
        }
        const ring = new T.Mesh(new T.RingGeometry(2.6, 2.85, 48), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; grp.add(ring);
        g.add(grp);
        const sp = new T.Sprite(new T.SpriteMaterial({ map: markTex(pl.type), depthTest: false, transparent: true }));
        sp.scale.set(1.1, 1.1, 1); sp.position.set(pl.x, 2.7, pl.z); sp.renderOrder = 18; sp.userData.bob = pl.id || 0; g.add(sp);
      }
      this.scene.add(g); this.planG = g;
    }

    /* ---------- köprü / alt geçit yapılabilecek yerler (parlayan işaretler) ---------- */
    spots(list, kind) {
      if (this.spotG) { this.scene.remove(this.spotG); this.spotG.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } else if (o.isSprite) o.material.dispose(); }); this.spotG = null; }
      this.spotL = list || null;
      if (this.marks) for (const mk of this.marks) mk.sp.visible = !list;
      if (!list) return;
      const g = new T.Group(), col = kind === 'bridge' ? 0x3d8bff : 0xa061f0;
      for (const s of list) {
        const add = s.act === 'set' || s.act === 'merge';
        const sp = new T.Sprite(new T.SpriteMaterial({ map: add ? markTex(kind) : removeTex(kind), depthTest: false, transparent: true }));
        sp.position.set(s.x, 2.0, s.z); sp.renderOrder = 19; sp.scale.set(1.25, 1.25, 1); g.add(sp); s.sp = sp;
        if (add) {
          const ring = new T.Mesh(new T.RingGeometry(0.95, 1.35, 40), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending }));
          ring.rotation.x = -Math.PI / 2; ring.position.set(s.x, 0.14, s.z); ring.renderOrder = 6; g.add(ring); s.ring = ring;
          const beam = new T.Mesh(new T.CylinderGeometry(0.08, 0.3, 1.7, 12, 1, true), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending }));
          beam.position.set(s.x, 1.0, s.z); g.add(beam);
        }
      }
      this.scene.add(g); this.spotG = g;
    }

    /* ---------- çizim önizlemesi ---------- */
    preview(pts, ok) {
      if (this.prev) { this.scene.remove(this.prev); this.prev.geometry.dispose(); this.prev = null; }
      if (!pts || pts.length < 2) return;
      const path = new RA.Path(pts);
      if (path.length < 0.1) return;
      const g = ribbonY(path, -0.75, 0.75, () => 0, 0.2, 0.15);
      this.prev = new T.Mesh(g, new T.MeshBasicMaterial({ color: ok ? 0xffffff : 0xff4433, transparent: true, opacity: ok ? 0.55 : 0.6, depthWrite: false }));
      this.prev.renderOrder = 20;
      this.scene.add(this.prev);
    }
    // ipucu: çözüm yolları yarı saydam
    hint(paths) {
      if (this.hintG) { this.dispose(this.hintG); this.hintG = null; }
      if (!paths) return;
      const g = new T.Group();
      for (const pts of paths) { const path = new RA.Path(pts); g.add(new T.Mesh(ribbonY(path, -0.5, 0.5, () => 0, 0.22, 0.15), new T.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, opacity: 0.55, depthWrite: false }))); }
      g.children.forEach((c) => (c.renderOrder = 19));
      this.scene.add(g); this.hintG = g;
    }

    // Kapıdaki uçak (oyun zamanlaması değişmez; kapıda kalış süresi içinde): girişte duran uçak 0,4 m yanaşır, körük
    // takılır, yer araçları gelir; kalkıştan 1,25 sn önce körük çekilir, çekici burna bağlanır ve uçağı geri iterek
    // 180° döndürür. Kalkışta uçak girişte, yüzü taksi yoluna dönük durur; taksi eden uçak tam buradan yola çıkar.
    // Çekici ayrılıp yana çekilir.
    kapiKare(h, b, sim, dt) {
      const DQ = LV.Sim.kapiSure ? LV.Sim.kapiSure(sim.level) : 2.5, U = LV.UCAK || { olcek: 0.72 }, zS = 1.3, zE = 1.7;
      const tq = h.queue.length ? h.queue[0] : null; if (tq != null) b.sonTq = tq;
      const td = tq != null ? tq - sim.t : b.sonTq != null ? b.sonTq - sim.t : -9, ta = tq != null ? sim.t - (tq - DQ) : 9;
      // aynı kapıdan önceki uçak hâlâ çıkıştaysa sıradaki gösterilmez
      const cikista = sim.cars.some((c) => c.house === h && c.idx === 0 && !c.fade && c.s < 2.6);
      const pk = b.parked, gor = h.queue.length + h.pending > 0 && !cikista;
      pk.visible = gor;
      let z = zS, yaw = Math.PI / 2;
      if (ta < 0.4) z = zE - (zE - zS) * (1 - (1 - ta / 0.4) * (1 - ta / 0.4));
      if (td < 1.0) { const k = RA.smooth(1 - Math.max(0, td)); z = zS + (zE - zS) * k; yaw = Math.PI / 2 + Math.PI * k; }
      pk.position.z = z; pk.rotation.y = yaw;
      const binis = gor && ta > 0.35 && td > 1.3;
      if (b.servis) b.servis.visible = binis;
      if (b.koruk) { const k = b.koruk, hd = binis ? k.a1 : k.a0; k.g.rotation.y += (hd - k.g.rotation.y) * Math.min(1, dt * 7); }
      // çekici: burna bağlı (geri itme), sonra sağa çekilip kaybolur
      const tg = b.cekici; if (!tg) return;
      const d = 0.93 * U.olcek + 0.2;
      if (td <= 1.25 && td > 0 && gor) {
        tg.visible = true; tg.scale.setScalar(Math.min(1, (1.25 - td) / 0.15));
        tg.position.set(Math.cos(yaw) * d, 0.03, z - Math.sin(yaw) * d); tg.rotation.y = yaw + Math.PI;
      } else if (td <= 0 && td > -1.0 && b.sonTq != null) {
        const q = -td, k = RA.smooth(q / 0.3);
        tg.visible = true; tg.scale.setScalar(q > 0.75 ? Math.max(0.01, 1 - (q - 0.75) / 0.25) : 1);
        tg.position.set(q * 1.4, 0.03, zE + d - k * 0.25); tg.rotation.y = Math.PI / 2 - (Math.PI / 2) * k;
      } else tg.visible = false;
    }

    /* ---------- her kare: ışıklar, bariyerler, bekleyen sayıları ---------- */
    frame(sim, now, running) {
      const dt = this.lastNow ? Math.min(0.05, Math.max(0, now - this.lastNow)) : 0.016; this.lastNow = now;
      if (this.anims.length) this.anims = this.anims.filter((a) => a.step(a, dt));
      this.yagisAkit(dt);
      if (this.lamps) for (const L of this.lamps) {
        const ctl = L.n.ctl; if (!ctl) continue;
        const ph = ctl.n.phases.findIndex((p) => p.includes(L.e));
        const st = ph === ctl.cur ? (ctl.clearing ? 'amber' : 'green') : 'red';
        L.red.emissiveIntensity = st === 'red' ? 2.6 : 0.08; L.amber.emissiveIntensity = st === 'amber' ? 2.6 : 0.08; L.green.emissiveIntensity = st === 'green' ? 2.6 : 0.08;
        L.glow.material.color.setHex(st === 'green' ? 0x3bff7a : st === 'amber' ? 0xffc23a : 0xff3b2f);
        if (!L.air) L.glow.position.y = st === 'red' ? 1.13 : st === 'amber' ? 1.02 : 0.91;
      }
      if (this.gates) for (const gt of this.gates) {
        const gs = sim.gateSt && sim.gateSt.get(gt.key); const a = gs ? gs.arm : 0;
        if (gt.bar) { gt.lm.emissiveIntensity = gs && gs.closed ? 2.6 : 0.1; continue; }
        gt.arm.rotation.z = (Math.PI / 2) * (1 - a) * 0.95;
        gt.lm.emissiveIntensity = gs && gs.closed && Math.floor(now * 3) % 2 === 0 ? 3 : 0;
      }
      for (const h of sim.houses || []) {
        const b = h.b;
        if (b.parked) this.kapiKare(h, b, sim, dt);
        if (!b.pend) continue;
        const n = Math.min(h.pending, LV.Sim.PENDING_CAP);
        if (n !== b.pendN) { b.pendN = n; b.pend.material.map = pendTex(n, LV.Sim.PENDING_CAP); b.pend.material.needsUpdate = true; }
        b.pend.visible = running || n > 0;
      }
      if (this.radar) this.radar.rotation.y = now * 1.6;
      if (this.tulum) { this.tulum.rotation.y = Math.sin(now * 0.7) * 0.18; this.tulum.rotation.z = -0.12 + Math.sin(now * 1.9) * 0.05; }
      if (this.cloudG) for (const c of this.cloudG.children) c.position.x = c.userData.x0 + Math.sin(now * c.userData.v * 0.3) * 2.5;
      if (this.planG) for (const o of this.planG.children) if (o.isSprite) o.position.y = 2.7 + Math.sin(now * 3 + o.userData.bob) * 0.15;
      if (this.spotL) for (const s of this.spotL) {
        if (s.act !== 'set' && s.act !== 'merge') continue;
        const k = 0.5 + 0.5 * Math.sin(now * 6), sc = 1.3 + k * 0.3;
        s.sp.scale.set(sc, sc, 1); s.ring.scale.setScalar(1 + k * 0.35); s.ring.material.opacity = 0.35 + 0.4 * k;
      }
      if (this.marks && !this.spotL) for (const mk of this.marks) {
        if (mk.c.type === 'pending') { const sc = 1.35 + Math.sin(now * 5) * 0.15; mk.sp.scale.set(sc, sc, 1); mk.sp.material.opacity = 1; continue; } // seçilmeyi bekliyor
        mk.sp.material.opacity = running ? 0.6 : 1; const sc = running ? 0.9 : 1.25; mk.sp.scale.set(sc, sc, 1);
      }
      if (sim.level) for (const b of sim.level.blds) {
        if (b.pulse > 0) { b.pulse = Math.max(0, b.pulse - 0.04); b.sign.scale.set(2.6 * (1 + b.pulse * 0.25), 0.98 * (1 + b.pulse * 0.25), 1); }
        if (b.anchor && b.anchor.visible) b.anchor.material.opacity = 0.65 + Math.sin(now * 4) * 0.35;
      }
    }
  }
  LV.View = LvView;
})();

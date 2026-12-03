/* RAY ARASI — Karayolu 41–100: aynı renkten birden çok iş yerine giden şehirler
 *
 * Her bölüm bir cadde ızgarasıdır: dikey ve yatay caddelerin iki ucunda birer bina (ev ya da iş yeri) durur.
 * Bir rengin evinden çıkan araçlar o rengin iş yerlerine SIRAYLA gider (lv-sim hedefSec), yani her birine yol
 * gerekir ve araçlar kesişimlerde dönmek zorunda kalır. Örnek çözüm üreteçte hesaplanır:
 *   - her ev → iş yeri yolculuğu ızgarada en kısa yoldan izlenir (dönüşlere ceza),
 *   - araçların döndüğü kesişimler kavşak (ya da bölüm döner kavşak öğretiyorsa döner kavşak),
 *   - yalnızca düz geçilen ve iki caddesinde de trafik olan kesişimler köprü / alt geçit adayıdır,
 *   - tek yöne akan caddeler tek yönlü (asfalt az), en kalabalık cadde otoyol olabilir.
 * Trafik yoğunluğu (spawn), asfalt bütçesi ve 2. yıldız sınırı test/kent-ayar.cjs ile simülasyonla ayarlandı.
 */
(function () {
  'use strict';
  const RA = window.RA;
  const LV = RA.LV;
  const RENK = ['or', 'bl', 'gr', 'pu', 'rd', 'tq', 'pk'];
  const EN_RENK = { or: 'orange', bl: 'blue', gr: 'green', pu: 'purple', rd: 'red', tq: 'turquoise', pk: 'pink' };
  const TUR = ['fabrika', 'okul', 'hastane', 'ofis', 'avm', 'stadyum'];
  const TR_TUR = { fabrika: 'fabrika', okul: 'okul', hastane: 'hastane', ofis: 'ofis', avm: 'AVM', stadyum: 'stadyum' };
  const EN_TUR = { fabrika: 'factory', okul: 'school', hastane: 'hospital', ofis: 'office', avm: 'mall', stadyum: 'stadium' };
  const r1 = (v) => Math.round(v * 10) / 10;
  const nehir = (W, zc) => [[-W / 2 - 0.5, zc - 1.0], [W / 2 + 0.5, zc - 0.6], [W / 2 + 0.5, zc + 1.2], [-W / 2 - 0.5, zc + 0.8]];
  const dag = (W, zc) => { const p = []; for (let i = 0; i <= 10; i++) { const x = -W / 2 - 0.5 + ((W + 1) * i) / 10; p.push([x, zc - 2.0 - (i % 2) * 0.3]); } for (let i = 10; i >= 0; i--) { const x = -W / 2 - 0.5 + ((W + 1) * i) / 10; p.push([x, zc + 2.0 + (i % 2) * 0.3]); } return p; };
  const renkAd = (c) => RA.t ? (LV.COLORS[c] || { name: '' }).name : c;

  function kent(o) {
    const [W, D] = o.board;
    const nv = o.v, nh = o.h, n = o.n, renk = RENK.slice(0, n);
    const rnd = RA.rng(o.id * 977 + 13);
    const xs = nv === 1 ? [0] : Array.from({ length: nv }, (_, i) => r1(-W / 2 + 6.8 + ((W - 13.6) * i) / (nv - 1)));
    const zs = nh === 1 ? [o.z0 || 0] : Array.from({ length: nh }, (_, j) => r1(-D / 2 + 8 + ((D - 16) * j) / (nh - 1)));
    const zB = D / 2 - 2, zT = -D / 2 + 2.3, xL = -W / 2 + 1.6, xR = W / 2 - 1.6, eh = 1.7, ed = 1.9;

    // caddeler ve uçları: dikey i → alt (güney) / üst (kuzey), yatay j → sol / sağ
    const hat = [];
    xs.forEach((x, i) => hat.push({ k: 'v', i, x, uc: [{ x, z: zB, dir: 'N', g: [x, zB - eh] }, { x, z: zT, dir: 'S', g: [x, zT + ed] }] }));
    zs.forEach((z, j) => hat.push({ k: 'h', j, z, uc: [{ x: xL, z, dir: 'E', g: [xL + eh, z] }, { x: xR, z, dir: 'W', g: [xR - eh, z] }] }));
    const uclar = []; hat.forEach((h, hi) => h.uc.forEach((u, ui) => uclar.push({ hi, ui, u })));
    const E = uclar.length;

    // elle yerleşim (öğretme bölümleri): o.yer = { v0a: ['ev', 'or'], v0u: ['is', 'bl', 'okul'], h0l: …, h0r: … }
    // anahtar: v{i}a dikeyin altı, v{i}u üstü, h{j}l yatayın solu, h{j}r sağı
    const ucBul = (key) => { const m = /^([vh])(\d+)([aulr])$/.exec(key); const hi = m[1] === 'v' ? +m[2] : nv + +m[2]; const ui = m[3] === 'a' || m[3] === 'l' ? 0 : 1; return uclar.findIndex((q) => q.hi === hi && q.ui === ui); };
    // her rengin iş yeri sayısı ve ikiz evli renkler (o.ev2: kaç renk iki evden çıkar): toplam bina = uç sayısı
    const ikiz = o.ev2 || 0;
    let sayi = o.hedef ? o.hedef.slice() : renk.map(() => 1);
    if (!o.hedef) { let kalan = E - n - ikiz - n; for (let q = 0; kalan > 0; q = (q + 1) % n) { if (sayi[q] < 3) { sayi[q]++; kalan--; } else if (sayi.every((s) => s >= 3)) break; } }
    // evler önce: dikey caddelerin altı, sonra yatayların sol/sağ uçları (karışık)
    const bos = new Set(uclar.map((_, k) => k));
    const al = (k) => { bos.delete(k); return uclar[k]; };
    const karistir = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const evAday = karistir(uclar.map((_, k) => k).filter((k) => (hat[uclar[k].hi].k === 'v' ? uclar[k].ui === 0 : true)));
    const evler = [], isler = [];
    if (o.yer) {
      for (const [key, v] of Object.entries(o.yer)) { const u = al(ucBul(key)); if (v[0] === 'ev') evler.push(Object.assign({ c: v[1], every: v[2] }, u)); else isler.push(Object.assign({ c: v[1], tur: v[2] }, u)); }
    } else {
      renk.forEach((c, q) => { const k = evAday.find((kk) => bos.has(kk) && !evler.some((e) => e.hi === uclar[kk].hi)) ?? evAday.find((kk) => bos.has(kk)); evler.push(Object.assign({ c }, al(k))); });
      // ikiz evler: ilk renklerin ikinci evi başka bir caddenin ucunda
      for (let q = 0; q < ikiz; q++) { const c = renk[q]; const k = evAday.find((kk) => bos.has(kk) && !evler.some((e) => e.c === c && e.hi === uclar[kk].hi)) ?? [...bos][0]; evler.push(Object.assign({ c }, al(k))); }
    }
    // iş yerleri: rengin evinin caddesinden başka caddelere, mümkünse her biri ayrı caddeye
    const turSira = karistir(TUR.slice());
    let tk = 0;
    if (!o.yer) renk.forEach((c, q) => {
      const ev = evler[q], kullan = new Set(evler.filter((e) => e.c === c).map((e) => e.hi));
      for (let m = 0; m < sayi[q]; m++) {
        const aday = karistir([...bos]);
        let k = aday.find((kk) => !kullan.has(uclar[kk].hi)); if (k == null) k = aday[0];
        if (k == null) break;
        kullan.add(uclar[k].hi);
        let tur = turSira[tk++ % turSira.length];
        isler.push(Object.assign({ c, tur }, al(k)));
      }
    });
    // ambulanslı bölümde bir hastane olmalı
    if (o.amb && !isler.some((b) => b.tur === 'hastane')) isler[0].tur = 'hastane';
    // aynı rengin iş yerleri farklı türde olsun
    for (const c of renk) { const L = isler.filter((b) => b.c === c), g = new Set(); for (const b of L) { if (g.has(b.tur)) b.tur = TUR.find((t) => !g.has(t) && (t !== 'hastane' || !o.amb || !isler.some((x) => x.tur === 'hastane'))) || b.tur; g.add(b.tur); } }

    const houses = evler.map((e) => Object.assign({ x: e.u.x, z: e.u.z, dir: e.u.dir, color: e.c }, e.every ? { every: e.every } : null));
    const dests = isler.map((b) => ({ x: b.u.x, z: b.u.z, dir: b.u.dir, color: b.c, type: b.tur }));

    // ---- ızgarada yolculuklar: düğümler kesişimler ve uçlar ----
    const kes = (i, j) => 'k' + i + ',' + j;
    const ucAd = (hi, ui) => 'u' + hi + '.' + ui;
    const P = new Map(); // düğüm → konum
    const komsu = new Map(); // düğüm → [{ to, hi, yon(+1/-1 cadde yönünde), len }]
    const ekle = (a, b, hi, len) => { if (!komsu.has(a)) komsu.set(a, []); if (!komsu.has(b)) komsu.set(b, []); komsu.get(a).push({ to: b, hi, yon: 1, len }); komsu.get(b).push({ to: a, hi, yon: -1, len }); };
    hat.forEach((h, hi) => {
      // cadde boyunca sıralı düğümler (çizim yönü: dikeyde alttan üste, yatayda soldan sağa)
      const dizi = [];
      dizi.push({ ad: ucAd(hi, 0), p: h.uc[0].g });
      if (h.k === 'v') zs.slice().sort((a, b) => b - a).forEach((z) => dizi.push({ ad: kes(h.i, zs.indexOf(z)), p: [h.x, z] }));
      else xs.slice().sort((a, b) => a - b).forEach((x) => dizi.push({ ad: kes(xs.indexOf(x), h.j), p: [x, h.z] }));
      dizi.push({ ad: ucAd(hi, 1), p: h.uc[1].g });
      dizi.forEach((d) => P.set(d.ad, d.p));
      for (let q = 0; q < dizi.length - 1; q++) ekle(dizi[q].ad, dizi[q + 1].ad, hi, Math.hypot(dizi[q + 1].p[0] - dizi[q].p[0], dizi[q + 1].p[1] - dizi[q].p[1]));
      h.dizi = dizi;
    });
    // en kısa yol (dönüşe ceza): durum = (düğüm, geldiği cadde)
    const yolBul = (a, b) => {
      const dist = new Map(), prev = new Map(), q = [[0, a, -1]];
      dist.set(a + '|-1', 0);
      while (q.length) {
        let bi = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[bi][0]) bi = i;
        const [d, u, hgel] = q.splice(bi, 1)[0];
        if (u === b) { const yol = []; let k = u + '|' + hgel; while (prev.has(k)) { const p = prev.get(k); yol.unshift(p.e); k = p.k; } return yol; }
        for (const e of komsu.get(u) || []) {
          const nd = d + e.len + (hgel >= 0 && e.hi !== hgel ? 3 : 0);
          const key = e.to + '|' + e.hi;
          if (nd < (dist.has(key) ? dist.get(key) : 1e9)) { dist.set(key, nd); prev.set(key, { k: u + '|' + hgel, e: Object.assign({ from: u }, e) }); q.push([nd, e.to, e.hi]); }
        }
      }
      return null;
    };
    const don = new Map(), duz = new Map(), hatYon = hat.map(() => new Set()), hatYuk = hat.map(() => 0);
    // yolculuklar: sabah evden işe; akşamlı bölümde ayrıca işten eve (cadde iki yöne akar → çift yönlü kalır)
    const yolculuk = [];
    for (const ev of evler) for (const is of isler.filter((b) => b.c === ev.c)) { yolculuk.push([ev, is]); if (o.aksam) yolculuk.push([is, ev]); }
    for (const [ev, is] of yolculuk) {
      const yol = yolBul(ucAd(ev.hi, ev.ui), ucAd(is.hi, is.ui));
      if (!yol) continue;
      yol.forEach((e, q) => { hatYon[e.hi].add(e.yon); hatYuk[e.hi]++; if (q > 0) { const k = e.from; if (yol[q - 1].hi !== e.hi) don.set(k, (don.get(k) || 0) + 1); else duz.set(k, (duz.get(k) || new Set()).add(e.hi)); } });
    }
    // ---- örnek çözüm ----
    const solution = [];
    const yuk = hatYuk.map((v, hi) => [v, hi]).sort((a, b) => b[0] - a[0]);
    const otoyol = new Set(o.otoyol ? yuk.slice(0, o.otoyol).filter((q) => q[0] > 0).map((q) => q[1]) : []);
    let len = 0;
    hat.forEach((h, hi) => {
      const a = h.uc[0].g, b = h.uc[1].g, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ow = o.tekyon && hatYon[hi].size === 1 ? [...hatYon[hi]][0] : 0;
      h.ow = ow;
      len += L * (ow ? LV.C.OW_K : 1) * (otoyol.has(hi) ? LV.C.HW_K : 1);
      // tek yönlü cadde akış yönünde çizilir (tek yön aracı çizim yönünde tek yönlü yol yapar)
      solution.push(['road', ow < 0 ? [b, a] : [a, b], Object.assign({}, otoyol.has(hi) ? { hw: true } : null, ow ? { ow: true } : null)]);
    });
    // kesişim türleri: dönülen yerler kavşak / döner kavşak; yalnız düz geçilen ve iki caddede trafik olan yerler köprü/alt geçit
    let nb = 0, nt = 0, nr = 0;
    const koprulu = o.kopru || 0, gecitli = o.gecit || 0;
    const turler = [];
    xs.forEach((x, i) => zs.forEach((z, j) => {
      const k = kes(i, j);
      if (don.get(k)) turler.push({ x, z, t: o.doner && don.get(k) >= (o.donerMin || 2) ? 'round' : 'junction', d: don.get(k) });
      else if ((duz.get(k) || new Set()).size >= 2) turler.push({ x, z, t: 'kopru' });
    }));
    // döner kavşak: aynı caddede komşu döner kavşaklar arası en az 6 m
    const donerler = turler.filter((q) => q.t === 'round').sort((a, b) => b.d - a.d), secilen = [];
    for (const q of donerler) { if (secilen.some((s) => (s.x === q.x && Math.abs(s.z - q.z) < 6.2) || (s.z === q.z && Math.abs(s.x - q.x) < 6.2)) || (o.donerEn && secilen.length >= o.donerEn)) q.t = 'junction'; else secilen.push(q); }
    for (const q of turler) {
      if (q.t === 'round') { solution.push(['set', [q.x, q.z], 'round']); nr++; }
      else if (q.t === 'kopru') {
        if (nb < koprulu) { solution.push(['set', [q.x, q.z], 'bridge']); nb++; }
        else if (nt < gecitli) { solution.push(['set', [q.x, q.z], 'tunnel']); nt++; }
      }
    }
    // otobüs hattı: en kalabalık evler (kendi araç sıklığı yüksek ya da çok iş yeri olan)
    if (o.otobus) {
      const puan = (e) => (e.every ? 10 / e.every : 0) + isler.filter((b) => b.c === e.c).length;
      evler.slice().sort((a, b) => puan(b) - puan(a)).slice(0, o.otobus).forEach((e) => solution.push(['otobus', [e.u.x, e.u.z]]));
    }
    // engeller: nehir / dağ iki yatay cadde arasında (yoksa tahtanın ortasında) — her dikey caddeyi keser
    const ara = (q) => { const zz = zs.slice().sort((a, b) => a - b); if (zz.length < 2) return r1(q < 0 ? (zT + zz[0]) / 2 + 1 : (zz[0] + zB) / 2 - 1); const k = Math.min(zz.length - 2, Math.max(0, q)); return r1((zz[k] + zz[k + 1]) / 2); };
    const water = (o.nehir || []).map((q) => nehir(W, ara(q))), hills = (o.dag || []).map((q) => dag(W, ara(q)));
    const nbW = water.length * nv, ntH = hills.length * nv;

    // ---- metinler ----
    const tr = [], en = [], trT = [], enT = [];
    if (o.metin) { tr.push(o.metin[0]); en.push(o.metin[1]); }
    const coklu = renk.map((c) => [c, isler.filter((b) => b.c === c)]).sort((a, b) => b[1].length - a[1].length)[0];
    if (coklu && coklu[1].length > 1 && !o.metin) {
      const c = coklu[0], cl = renkAd(c).toLocaleLowerCase('tr-TR'), yerler = coklu[1].map((b) => cl + ' ' + TR_TUR[b.tur]), yerlerEn = coklu[1].map((b) => 'the ' + EN_RENK[c] + ' ' + EN_TUR[b.tur]);
      const ve = (a, s) => (a.length === 1 ? a[0] : a.slice(0, -1).join(', ') + ' ' + s + ' ' + a[a.length - 1]);
      tr.push(renkAd(c) + ' evdekilerin işi ' + coklu[1].length + ' yerde: ' + ve(yerler, 've') + '. Araçlar sırayla hepsine gider, her birine yol gerekir.');
      en.push(EN_RENK[c][0].toUpperCase() + EN_RENK[c].slice(1) + ' residents work in ' + coklu[1].length + ' places: ' + ve(yerlerEn, 'and') + '. Cars take turns going to each one, so every one needs a road.');
    }
    if (ikiz && !o.metin) { const c = renk[0]; tr.push('İki ' + renkAd(c).toLocaleLowerCase('tr-TR') + ' ev var; ikisinden de aynı iş yerlerine araç çıkar.'); en.push('There are two ' + EN_RENK[c] + ' houses; cars from both head to the same workplaces.'); }
    if (water.length) { tr.push('Nehir caddeleri kesiyor; nehri geçen yollar kendiliğinden köprü olur.'); en.push('A river cuts across the avenues; roads over it become bridges on their own.'); }
    if (hills.length) { tr.push('Dağın içinden geçen yol tünel olur (bir alt geçit hakkı).'); en.push('A road through the mountain becomes a tunnel (uses an underpass).'); }
    if (o.tekyon && !o.metin) { tr.push('Asfalt az: tek yöne akan caddeleri tek yönlü yap.'); en.push('Asphalt is short: make the avenues that carry traffic one way into one-way roads.'); }
    if (o.otoyol && !o.metin) { tr.push('En kalabalık caddeyi otoyol yaparsan araçlar daha hızlı akar.'); en.push('Turn the busiest avenue into a highway and traffic flows faster.'); }
    if (o.para && !o.metin) { tr.push('Paran sınırlı: önce birkaç evi bağla, kazandıkça şehri büyüt.'); en.push('Money is limited: connect a few houses first and grow the city as you earn.'); }
    if (o.aksam && !o.metin) { tr.push('Akşam herkes eve döner: yollar iki yön için de çalışmalı.'); en.push('In the evening everyone heads home: roads must work both ways.'); }
    if (o.otobus && !o.metin) { tr.push('Bir otobüs hattı açabilirsin: en kalabalık eve koy.'); en.push('You can open a bus line: put it at the busiest house.'); }
    if (o.amb && !o.metin) { tr.push('Hastaneye ara sıra ambulans gider; geç kalmasın.'); en.push('Ambulances head to the hospital now and then; don’t let them be late.'); }
    if (o.rush) { tr.push('Yoğun saatlerde evlerden daha sık araç çıkar.'); en.push('Cars leave home more often at rush hour.'); }
    trT.push('Bütün caddeleri binadan binaya dümdüz çiz.');
    enT.push('Draw every avenue straight from building to building.');
    trT.push(nr ? 'Araçların döndüğü kesişimlerden en kalabalık ' + nr + ' tanesini döner kavşak yap, öbürleri ışıklı kavşak kalsın.' : 'Araçların döndüğü kesişimler kavşak olsun.');
    enT.push(nr ? 'Make the ' + (nr > 1 ? nr + ' busiest crossings where cars turn' : 'busiest crossing where cars turn') + ' a roundabout; leave the rest as traffic lights.' : 'Crossings where cars turn should be junctions.');
    if (nb + nt) { trT.push('Araçların yalnızca düz geçtiği kesişimleri ' + (nb && nt ? 'köprü ve alt geçit' : nb ? 'köprü' : 'alt geçit') + ' yap.'); enT.push('Turn the crossings that cars only go straight through into ' + (nb && nt ? 'bridges and underpasses' : nb ? 'bridges' : 'underpasses') + '.'); }
    if (hat.some((h) => h.ow)) { trT.push('Trafiğin tek yöne aktığı caddeleri Tek yön aracıyla, araçların gideceği yöne doğru çiz.'); enT.push('Draw the avenues where traffic flows only one way with the One-way tool, in the direction the cars travel.'); }
    if (otoyol.size) { trT.push('En kalabalık caddeyi Otoyol aracıyla çiz.'); enT.push('Draw the busiest avenue with the Highway tool.'); }
    if (o.otobus) { trT.push('Otobüs aracıyla en kalabalık eve dokunup hat aç.'); enT.push('Open a bus line by tapping the busiest house with the Bus tool.'); }

    const L = {
      id: o.id, name: o.ad[0], board: o.board, goal: o.goal || 10 * n, spawn: o.spawn || 3.2,
      bridges: (o.kopruHak != null ? o.kopruHak : nb) + nbW, tunnels: (o.gecitHak != null ? o.gecitHak : nt) + ntH,
      budget: o.budget || Math.ceil(len * (o.tekyon ? 1.12 : 1.22)), star2: o.star2 || Math.ceil(len * 1.06),
      intro: tr.join(' '), tip: trT.join(' '), houses, dests, solution, kent: true,
    };
    if (o.yeni) L.yeni = o.yeni; // bu bölümün öğrettiği yenilik (arayüz ilgili düğmeyi vurgular)
    // sayılı parçalar: döner kavşak (öğretildikten sonra; örnek çözüm kadar, en az 1) ve otoyol (örnek çözüm kadar)
    if (o.id >= 44) L.donerHak = o.donerHak != null ? o.donerHak : Math.max(1, nr);
    if (o.otoyol) L.otoyolHak = otoyol.size;
    if (o.tekyon) L.oneway = true;
    if (o.otoyol) L.highway = true;
    if (o.amb) L.amb = { every: o.amb.every || 24, first: o.amb.first || 10 };
    if (o.aksam) L.aksam = { at: 0.5 };
    if (o.otobus) L.otobus = o.otobus;
    if (o.para) {
      const F = LV.FIYAT, maliyet = len * F.m + (nb + nbW) * F.kopru + (nt + ntH) * F.gecit + nr * F.doner + (o.otobus || 0) * F.hat;
      const bas = Math.ceil((maliyet * (o.paraOran || 0.9)) / 5) * 5;
      L.para = { bas, gelir: Math.max(1, Math.ceil((maliyet - bas) / (L.goal * 0.15))) };
      L.star2 = Math.ceil(maliyet * 1.06); L.bridges = 99; L.tunnels = 99; delete L.budget;
    }
    if (water.length) L.water = water;
    if (hills.length) L.hills = hills;
    if (o.rush) L.rush = o.rush;
    RA.LV_EN = RA.LV_EN || {};
    RA.LV_EN[o.id] = { name: o.ad[1], intro: en.join(' '), tip: enT.join(' ') };
    return L;
  }
  LV.kent = kent;

  const RUSH = (every, k) => ({ every, dur: 12, k });
  // Ayarlanan değerler (spawn, goal) test/kent-ayar.cjs çıktısıdır; budget/star2 çözüm uzunluğundan hesaplanır.
  const KENT = [
    // Her yenilik aynı düzenle gelir: önce sade bir bölümde öğretilir (yeni: arayüz ilgili düğmeyi vurgular, bölge kartı
    // önceden haber verir), sonraki 2–3 bölümde pekiştirilir, ancak ondan sonra öbür yeniliklerle karışık kullanılır.
    // ---------- Banliyö (41–50): çoklu hedef, sonra döner kavşak ----------
    { id: 41, ad: ['Üç adres', 'Three Addresses'], spawn: 3, board: [24, 38], v: 2, h: 1, n: 2, hedef: [3, 1], yeni: 'coklu',
      metin: ['Turuncu evdekilerin işi artık üç yerde. Evden çıkan araçlar bu yerlere sırayla gider: her birine yol çiz.', 'Orange residents now work in three places. Cars leaving home visit them in turn: draw a road to each one.'] },
    { id: 42, ad: ['Okul ve fabrika', 'School and Factory'], spawn: 3.1, board: [24, 38], v: 2, h: 1, n: 2, hedef: [2, 2] },
    { id: 43, ad: ['Kasaba merkezi', 'Town Centre'], spawn: 4, board: [24, 40], v: 2, h: 2, n: 3 },
    { id: 44, ad: ['Dörtyol', 'Crossroads'], spawn: 2, board: [20, 32], v: 1, h: 1, n: 2, yeni: 'round', doner: true, donerMin: 1,
      yer: { v0a: ['ev', 'or'], h0r: ['is', 'or', 'fabrika'], h0l: ['ev', 'bl'], v0u: ['is', 'bl', 'okul'] },
      metin: ['İki renk aynı kesişimde dönüyor. Işıklı kavşakta sırayla beklerler. Kesişime dokun: başka bir seçenek var.', 'Two colours turn at the same crossing. At traffic lights they wait their turn. Tap the crossing: there is another option.'] },
    { id: 45, ad: ['Halka', 'The Ring'], spawn: 2.2, board: [24, 38], v: 2, h: 1, n: 2, hedef: [2, 2], doner: true, donerMin: 1 },
    { id: 46, ad: ['Çemberler', 'Circles'], spawn: 2.4, board: [24, 40], v: 2, h: 2, n: 3, doner: true, donerMin: 1 },
    { id: 47, ad: ['Köprü mü çember mi', 'Bridge or Circle'], spawn: 2.7, board: [26, 40], v: 2, h: 2, n: 3, doner: true, kopru: 1 },
    { id: 48, ad: ['Kalabalık sokak', 'Busy Street'], spawn: 3.6, board: [26, 40], v: 3, h: 1, n: 3, doner: true, kopru: 1 },
    { id: 49, ad: ['Üç durak', 'Three Stops'], spawn: 3.4, board: [26, 42], v: 3, h: 2, n: 4, doner: true, kopru: 1, gecit: 1 },
    { id: 50, ad: ['Banliyö sınavı', 'Suburb Exam'], spawn: 4.9, board: [26, 42], v: 3, h: 2, n: 4, doner: true, kopru: 1, gecit: 1, rush: RUSH(30, 0.65) },
    // ---------- Liman (51–60): tek yönlü yol, sonra nehirle birlikte ----------
    { id: 51, ad: ['Okların kasabası', 'Town of Arrows'], spawn: 2.5, board: [24, 38], v: 2, h: 1, n: 2, hedef: [2, 2], tekyon: true,
      metin: ['Asfalt yine az ve bu kez renklerin ikişer iş yeri var. Hangi caddeler tek yönlü olabilir?', 'Asphalt is short again, and this time each colour has two workplaces. Which avenues can be one-way?'] },
    { id: 52, ad: ['Akşam dönüşü', 'Evening Return'], spawn: 2, board: [24, 38], v: 2, h: 1, n: 2, hedef: [2, 2], aksam: true, yeni: 'aksam',
      metin: ['Sabah herkes işe gider, akşam eve döner. Hedefin yarısında akşam olur: iş yerlerinden evlere de yol gerekir.', 'In the morning everyone goes to work, in the evening they come home. Halfway to the goal evening comes: the workplaces need roads back to the houses too.'] },
    { id: 53, ad: ['Dar sokaklar', 'Narrow Streets'], spawn: 2, board: [26, 42], v: 3, h: 2, aksam: true, n: 4, tekyon: true },
    { id: 54, ad: ['Nehir kıyısı', 'Riverside'], spawn: 2.8, board: [26, 42], v: 2, h: 2, aksam: true, n: 3, tekyon: true, nehir: [0] },
    { id: 55, ad: ['Rıhtım', 'Quay'], spawn: 3.5, board: [28, 44], v: 3, h: 2, aksam: true, n: 4, tekyon: true, nehir: [0] },
    { id: 56, ad: ['Liman meydanı', 'Harbour Square'], spawn: 3.4, board: [28, 44], v: 3, h: 2, n: 4, tekyon: true, doner: true },
    { id: 57, ad: ['İki yaka', 'Two Shores'], spawn: 3.5, board: [28, 46], v: 3, h: 3, n: 5, nehir: [0], doner: true, kopru: 1 },
    { id: 58, ad: ['Tek yönlü halka', 'One-way Ring'], spawn: 2, board: [28, 46], v: 3, h: 3, n: 4, tekyon: true, doner: true },
    { id: 59, ad: ['Gemi saati', 'Ship Time'], spawn: 3.4, board: [28, 46], v: 3, h: 3, aksam: true, n: 5, tekyon: true, kopru: 1, rush: RUSH(30, 0.65) },
    { id: 60, ad: ['Liman sınavı', 'Harbour Exam'], spawn: 4, board: [28, 46], v: 3, h: 3, aksam: true, n: 5, tekyon: true, nehir: [1], doner: true, rush: RUSH(32, 0.65) },
    // ---------- Sanayi (61–70): otoyol, sonra dağlarla birlikte ----------
    { id: 61, ad: ['Otoyol bağlantısı', 'Highway Junction'], spawn: 3.0, board: [20, 36], v: 1, h: 1, n: 2, otoyol: 1, kopru: 1, goal: 40,
      yer: { v0a: ['ev', 'or', 0.9], v0u: ['is', 'or', 'fabrika'], h0l: ['ev', 'bl'], h0r: ['is', 'bl', 'okul'] },
      metin: ['Otoyolda ışık yok: yan yoldan gelenler otoyoldakilere yol verir. Bu otoyol çok kalabalık; mavi yol karşıya nasıl geçecek?', 'Highways have no traffic lights: cars from a side road give way to highway traffic. This highway is very busy; how will the blue road get across?'] },
    { id: 62, ad: ['Fabrika yolu', 'Factory Road'], spawn: 3.3, board: [26, 42], v: 3, h: 2, n: 4, otoyol: 1 },
    { id: 63, ad: ['Hızlı hat', 'Fast Lane'], spawn: 3, board: [26, 42], v: 3, h: 2, n: 4, otoyol: 1, tekyon: true },
    { id: 64, ad: ['Otobüs hattı', 'Bus Line'], spawn: 3.0, board: [20, 40], v: 1, h: 0, n: 1, otobus: 1, yeni: 'otobus', goal: 48, yer: { v0a: ['ev', 'or', 1.03], v0u: ['is', 'or', 'fabrika'] },
      metin: ['Bu evden arabaların taşıyamayacağı kadar çok kişi çıkıyor. Yeni Otobüs aracıyla eve dokun: otobüs bekleyenlerden 6 kişiyi birden götürür.', 'More people leave this house than cars can carry. Tap the house with the new Bus tool: a bus takes 6 waiting people at once.'] },
    { id: 65, ad: ['Vardiya', 'Shift Change'], spawn: 2.7, board: [28, 46], v: 3, h: 3, otobus: 1, n: 5, otoyol: 1, doner: true },
    { id: 66, ad: ['Maden ocağı', 'The Quarry'], spawn: 3.1, board: [28, 46], v: 3, h: 3, n: 5, dag: [0], doner: true, tekyon: true },
    { id: 67, ad: ['Dört cadde', 'Four Avenues'], spawn: 3.7, board: [32, 46], v: 4, h: 2, otobus: 1, n: 5, otoyol: 1, kopru: 1 },
    { id: 68, ad: ['Sanayi sitesi', 'Industrial Park'], spawn: 3.6, board: [32, 48], v: 4, h: 3, n: 5, otoyol: 1, tekyon: true },
    { id: 69, ad: ['Gece vardiyası', 'Night Shift'], spawn: 4.5, board: [32, 48], v: 4, h: 3, n: 6, otoyol: 1, dag: [1], rush: RUSH(30, 0.65) },
    { id: 70, ad: ['Sanayi sınavı', 'Industry Exam'], spawn: 4.5, board: [32, 48], v: 4, h: 3, otobus: 1, n: 6, otoyol: 1, tekyon: true, doner: true, kopru: 1, rush: RUSH(32, 0.65) },
    // ---------- Başkent (71–80): ambulans, sonra hepsiyle birlikte ----------
    { id: 71, ad: ['Ambulans', 'Ambulance'], spawn: 2.5, board: [24, 40], v: 2, h: 2, n: 3, amb: { every: 20, first: 8 }, yeni: 'amb',
      metin: ['Şehre hastane açıldı. Hastane rengindeki evden ara sıra ambulans çıkar: ışıklar ona yeşil yakar, araçlar yol verir. Geç kalmasın.', 'A hospital has opened. Now and then an ambulance leaves a house of the hospital’s colour: lights turn green for it and cars give way. Don’t let it be late.'] },
    { id: 72, ad: ['Acil servis', 'Emergency Room'], spawn: 4.1, board: [26, 42], v: 3, h: 2, n: 4, amb: { every: 22 } },
    { id: 73, ad: ['Yeşil dalga', 'Green Wave'], spawn: 6.4, board: [26, 42], v: 3, h: 2, n: 4, amb: { every: 22 }, doner: true },
    { id: 74, ad: ['Nöbetçi hastane', 'On-call Hospital'], spawn: 3.2, board: [28, 46], v: 3, h: 3, n: 5, amb: { every: 22 }, tekyon: true },
    { id: 75, ad: ['Hızlı ambulans', 'Fast Ambulance'], spawn: 5, board: [32, 48], v: 4, h: 3, n: 5, amb: { every: 20 }, otoyol: 1 },
    { id: 76, ad: ['Köprüden hastaneye', 'Bridge to Hospital'], spawn: 3.7, board: [32, 48], v: 4, h: 3, n: 6, amb: { every: 22 }, nehir: [0], kopru: 1 },
    { id: 77, ad: ['Dağdaki hastane', 'Hospital on the Hill'], spawn: 3.7, board: [32, 48], v: 4, h: 3, n: 6, amb: { every: 22 }, dag: [1], doner: true },
    { id: 78, ad: ['Bakanlıklar', 'Ministries'], spawn: 3.4, board: [32, 50], v: 4, h: 4, n: 6, amb: { every: 22 }, kopru: 1, gecit: 1 },
    { id: 79, ad: ['Mesai çıkışı', 'Rush Out'], spawn: 4.1, board: [32, 50], v: 4, h: 4, n: 6, amb: { every: 22 }, doner: true, rush: RUSH(30, 0.65) },
    { id: 80, ad: ['Başkent sınavı', 'Capital Exam'], spawn: 4.3, board: [32, 50], v: 4, h: 4, aksam: true, n: 7, amb: { every: 22 }, otoyol: 1, tekyon: true, doner: true, rush: RUSH(32, 0.65) },
    // ---------- Megakent (81–90): ikiz evler, sonra hepsi bir arada ----------
    { id: 81, ad: ['İkiz evler', 'Twin Houses'], spawn: 4.3, board: [32, 50], v: 4, h: 3, n: 5, ev2: 1, yeni: 'ikiz', doner: true },
    { id: 82, ad: ['Gökdelenler', 'Skyscrapers'], spawn: 3.5, board: [32, 50], v: 4, h: 4, n: 6, ev2: 1, doner: true, kopru: 2 },
    { id: 83, ad: ['Çevre yolu', 'Ring Road'], spawn: 3.5, board: [32, 50], v: 4, h: 4, n: 6, ev2: 2, otoyol: 2, tekyon: true },
    { id: 84, ad: ['Nehir şehri', 'River City'], spawn: 4, board: [32, 50], v: 4, h: 4, n: 6, nehir: [1], doner: true, amb: { every: 24 } },
    { id: 85, ad: ['Tüneller', 'Tunnels'], spawn: 3.8, board: [32, 50], v: 4, h: 4, n: 7, dag: [2], gecit: 2 },
    { id: 86, ad: ['Kavşak ormanı', 'Junction Forest'], spawn: 3.5, board: [32, 50], v: 4, h: 4, n: 6, ev2: 1, doner: true, tekyon: true },
    { id: 87, ad: ['Ekspres', 'Express'], spawn: 3.7, board: [32, 50], v: 4, h: 4, n: 7, otoyol: 2, amb: { every: 22 } },
    { id: 88, ad: ['Kıyı şeridi', 'Coastline'], spawn: 3.3, board: [32, 50], v: 4, h: 4, n: 6, ev2: 1, nehir: [0], kopru: 2, tekyon: true },
    { id: 89, ad: ['Gece yarısı', 'Midnight'], spawn: 5.2, board: [32, 50], v: 4, h: 4, n: 7, amb: { every: 20 }, doner: true, kopru: 1, rush: RUSH(28, 0.6) },
    { id: 90, ad: ['Megakent sınavı', 'Megacity Exam'], spawn: 3.1, board: [32, 50], v: 4, h: 4, aksam: true, n: 6, ev2: 1, otoyol: 1, tekyon: true, doner: true, amb: { every: 22 }, rush: RUSH(30, 0.6) },
    // ---------- Usta (91–100): en büyük şehirler, her şey birlikte ----------
    { id: 91, ad: ['Bütçe', 'Budget'], spawn: 3, board: [24, 40], v: 2, h: 2, n: 3, para: true, yeni: 'para',
      metin: ['Yeni: para. Asfalt yerine paran var ve başlangıçta her yola yetmiyor. Önce birkaç evi bağla: ulaşan her kişi para kazandırır, sonra şehri büyüt.', 'New: money. Instead of asphalt you have money, and at first it is not enough for every road. Connect a few houses first: everyone who arrives earns money, then grow the city.'] },
    { id: 92, ad: ['Ağ', 'The Web'], spawn: 3.7, board: [32, 50], v: 4, h: 5, para: true, n: 7, tekyon: true, kopru: 2 },
    { id: 93, ad: ['Hızlı şehir', 'Fast City'], spawn: 3.5, board: [32, 50], v: 4, h: 5, para: true, n: 7, otoyol: 2, doner: true },
    { id: 94, ad: ['Kırmızı alarm', 'Red Alert'], spawn: 4.3, board: [32, 50], v: 4, h: 5, para: true, n: 7, amb: { every: 18 }, tekyon: true },
    { id: 95, ad: ['Takımadalar', 'Archipelago'], spawn: 3.7, board: [32, 50], v: 4, h: 5, para: true, n: 7, nehir: [0, 3], doner: true },
    { id: 96, ad: ['Dağ geçidi', 'Mountain Pass'], spawn: 3.4, board: [32, 50], v: 4, h: 5, para: true, n: 7, dag: [1], otoyol: 1, gecit: 1 },
    { id: 97, ad: ['Sonsuz trafik', 'Endless Traffic'], spawn: 5.4, board: [32, 50], v: 4, h: 5, para: true, n: 7, doner: true, kopru: 2, gecit: 1, rush: RUSH(28, 0.6) },
    { id: 98, ad: ['Kriz masası', 'Crisis Desk'], spawn: 4.6, board: [32, 50], v: 4, h: 5, para: true, n: 6, ev2: 1, amb: { every: 18 }, otoyol: 1, doner: true },
    { id: 99, ad: ['Son prova', 'Final Rehearsal'], spawn: 6.6, board: [32, 50], v: 4, h: 5, para: true, n: 7, tekyon: true, otoyol: 1, doner: true, kopru: 1, rush: RUSH(30, 0.6) },
    { id: 100, ad: ['Trafik ustası', 'Traffic Maestro'], spawn: 3.9, board: [32, 50], v: 4, h: 5, aksam: true, para: true, n: 6, ev2: 1, tekyon: true, otoyol: 2, doner: true, kopru: 1, gecit: 1, amb: { every: 20 }, nehir: [2], rush: RUSH(28, 0.6) },
  ];
  LV.KENT = KENT;
  const yeni = KENT.map(kent);
  // karayolu setine ekle (LV.SETS[0].levels === LV.LEVELS), sıra numaraları ve tüm bölüm listesi yenilenir
  for (const L of yeni) LV.LEVELS.push(L);
  for (const set of LV.SETS) set.levels.forEach((L, k) => { L.mode = set.mode; L.n = k + 1; });
  LV.ALL = [].concat(...LV.SETS.map((s) => s.levels));
  // bölgeler ve yıldız kapıları (önceki bölümlerden gereken toplam yıldız)
  // Şehir (21–30) tek yönü, Metropol (31–40) otoyolu öğretir (25. ve 31. bölümler)
  LV.CHAPTERS[2].yeni = 'Tek yön'; LV.CHAPTERS[3].yeni = 'Otoyol';
  LV.CHAPTERS.push(
    { name: 'Banliyö', from: 41, to: 50, color: '#3fb5a3', sky: '#c9f1ea', yeni: 'Çok adres · Döner kavşak' },
    { name: 'Liman', from: 51, to: 60, color: '#3b7dd8', sky: '#cfe0fb', yeni: 'Akşam dönüşü' },
    { name: 'Sanayi', from: 61, to: 70, color: '#e0843a', sky: '#ffe2c9', yeni: 'Otoyol bağlantısı · Otobüs' },
    { name: 'Başkent', from: 71, to: 80, color: '#d9534f', sky: '#ffd9d6', yeni: 'Ambulans' },
    { name: 'Megakent', from: 81, to: 90, color: '#5b5fd6', sky: '#dcdcff', yeni: 'İkiz evler' },
    { name: 'Usta', from: 91, to: 100, color: '#c9a227', sky: '#fff0bf', yeni: 'Bütçe' },
  );
  Object.assign(LV.GATES, { 50: 100, 60: 120, 70: 140, 80: 160, 90: 180, 100: 200 });

  // ---- hava ve gün saati: bölge sınavları (kritik bölümler) ve adı uyan bölümler ----
  // v: hız, a: hızlanma, T: takip aralığı çarpanı (lv-sim); görünüm lv-view HAVA
  LV.HAVA_K = { yagmur: { v: 0.88, a: 0.9, T: 1.15 }, kar: { v: 0.76, a: 0.72, T: 1.3 }, sis: { v: 0.9, a: 1, T: 1.1 }, firtina: { v: 0.85, a: 0.88, T: 1.2 } };
  const HAVA_ATA = {
    // karayolu (kimlik → hava); sınavlar: 7 (10.), 13 (20.), 34 (30.), 20 (40.), 50, 60, …, 100
    7: 'aksam', 26: 'aksam', 13: 'yagmur', 31: 'gece', 34: 'gece', 38: 'gece', 20: 'kar',
    45: 'aksam', 50: 'yagmur', 57: 'yagmur', 60: 'sis', 65: 'sis', 69: 'gece', 70: 'kar', 73: 'aksam', 76: 'yagmur', 79: 'yagmur', 80: 'firtina',
    85: 'kar', 89: 'gece', 90: 'kar', 95: 'sis', 97: 'yagmur', 99: 'aksam', 100: 'firtina',
    // demiryolu ve havalimanı sınavları
    110: 'aksam', 115: 'yagmur', 120: 'kar', 130: 'sis', 135: 'gece', 140: 'gece',
    210: 'sis', 215: 'aksam', 220: 'gece', 230: 'aksam', 235: 'gece', 240: 'kar',
  };
  // hava olayları (yağmur, kar, sis, fırtına) kapalı: bölümler açık havada, akşam ya da gece geçer (fırtınalı gece → gece).
  // LV.HAVA_OLAYLARI = true yapılırsa eski havalar geri gelir.
  LV.HAVA_OLAYLARI = false;
  const sadeHava = (h) => (LV.HAVA_OLAYLARI ? h : h === 'firtina' ? 'gece' : h === 'aksam' || h === 'gece' ? h : null);
  for (const L of LV.ALL) { const h = HAVA_ATA[L.id] && sadeHava(HAVA_ATA[L.id]); if (h) L.hava = h; else if (HAVA_ATA[L.id]) L.eskiHava = HAVA_ATA[L.id]; } // eskiHava: bölümün ayarlı trafik sıklığı korunur
})();

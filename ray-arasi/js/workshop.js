/* RAY ARASI — Atölye modu: kendi yolunu, rayını, havalimanını kur; yapay zekâ yönetsin */
(function () {
  'use strict';
  const RA = window.RA;
  const WS = RA.WS;
  const T = THREE;
  const $ = (id) => document.getElementById(id);
  const TITLES = { road: 'Karayolu', rail: 'Demiryolu', air: 'Havalimanı' };
  const DEF_TOOL = { road: 'road', rail: 'rail', air: 'taxi' };
  const TOOL_COL = { road: 0x5b6270, rail: 0x9a6b43, taxi: 0xf2c230, runway: 0x2c2f36, erase: 0xe5372d, lot: 0x1f5fc8, oneway: 0xffffff, otoyol: 0x3a3f4a, doner: 0x2fbf71, bus: 0x2f6fd6, feribot: 0x1d4e89, metro: 0xd8432f, viyaduk: 0x8f98a3, izgara: 0x5b6270, bolge: 0x3fbf5a };
  const HAT_RENK = [0x2f6fd6, 0xe0662a, 0x1f9d61, 0x7a4fc2];
  const METRO_RENK = [0xd8432f, 0x8e44ad, 0x0f9b8e];
  const METRO_SEVIYE = 2; // metro İlçe olunca açılır
  const VIYADUK_SEVIYE = 3; // viyadük Şehir olunca açılır
  const num = (n) => n.toLocaleString(RA.dil === 'en' ? 'en-US' : 'tr-TR');
  // cümle içindeki yer adı: İngilizcede küçük harfle ("the station"), Türkçede olduğu gibi
  const icAd = (s) => (RA.dil === 'en' ? RA.t(s).toLowerCase() : RA.t(s));

  class Workshop {
    constructor(app) {
      this.app = app;
      this.scene = new T.Scene();
      this.scene.background = new T.Color(0x2b3a42);
      this.camera = new T.PerspectiveCamera(28, 0.5, 0.5, 420);
      this.view = null; this.ptrs = new Map(); this.gesture = null;
      this.lights = RA.makeLights(this.scene, { sky: 0xe6f0ff, ground: 0x7a6a4a, hemi: 0.75, sun: 0xffe2b8, sunI: 2.0, sunPos: [-14, 26, 12], sunTarget: [0, 0, 0], shadowSize: 18, fill: 0xbfd4ff, fillI: 0.25 });
      this.builder = new WS.Builder(this.scene);
      this.world = new WS.World(this); this.builder.world = this.world;
      this.sim = new WS.Sim(this);
      this.city = new WS.City(this);
      this.tool = 'look'; this.style = 'grade'; this.domain = 'sehir';
      this.paused = false; this.undoStack = [];
      this.hiz = 1; this.bekle = new Map(); this.haritaAcik = false; this.haritaT = 0;
      this.haritaIm = null;
      // çizim önizlemesi
      this.prev = new T.InstancedMesh(new T.BoxGeometry(WS.S * 0.92, 0.06, WS.S * 0.92), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false, depthTest: false }), 200);
      this.prev.count = 0; this.prev.renderOrder = 6; this.prev.frustumCulled = false; this.scene.add(this.prev);
      this.bindUI();
      this.bindInput();
    }

    /* ---------- arayüz ---------- */
    bindUI() {
      document.querySelectorAll('#ws [data-tool]').forEach((b) => b.addEventListener('click', () => this.setTool(b.dataset.tool)));
      document.querySelectorAll('#ws [data-style]').forEach((b) => b.addEventListener('click', () => this.setStyle(b.dataset.style)));
      document.querySelectorAll('#ws [data-bolge]').forEach((b) => b.addEventListener('click', () => this.setBolge(b.dataset.bolge)));
      $('ws-back').addEventListener('click', () => this.app.showMenu());
      $('ws-ai').addEventListener('click', () => { $('ws-pop').hidden = true; this.setAI(!this.sim.ai); });
      // titreşim aç/kapat (bütün oyun için; telefonun kendi titreşim ayarı kapalıysa zaten titremez)
      this.titresimEtiket = () => { const b = $('ws-titresim'); if (!b) return; const on = RA.titresim.acik; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.querySelector('span.lbl').textContent = RA.t(on ? 'Titreşim: açık' : 'Titreşim: kapalı'); };
      $('ws-titresim').addEventListener('click', () => { $('ws-pop').hidden = true; RA.titresimAyarla(!RA.titresim.acik); this.titresimEtiket(); this.toast(RA.t(RA.titresim.acik ? 'Titreşim açık: yol çizerken, bağlantıda ve uyarılarda telefon hafifçe titrer.' : 'Titreşim kapalı.')); if (RA.titresim.acik) RA.titret('orta'); RA.audio.play('tap'); });
      window.addEventListener('ra-dil', () => this.titresimEtiket());
      this.titresimEtiket();
      $('ws-play').addEventListener('click', () => this.setPaused(!this.paused));
      $('ws-undo').addEventListener('click', () => this.undo());
      $('ws-less').addEventListener('click', () => this.setDensity(this.sim.density - 1));
      $('ws-more').addEventListener('click', () => this.setDensity(this.sim.density + 1));
      $('ws-menu').addEventListener('click', (e) => { e.stopPropagation(); $('ws-pop').hidden = !$('ws-pop').hidden; });
      $('ws-new').addEventListener('click', () => { $('ws-pop').hidden = true; this.pushUndo(); this.grid = WS.start('sehir'); this.city.reset(); this.sim.clearAll(); this.commit(RA.t('Yeni şehir: ilk mahalle, şehirlerarası yol ve demiryolu. Talepler birazdan gelir. Eski çizim ↶ ile geri gelir.')); this.resize(this.app.w, this.app.h); this.fitView(); });
      $('ws-saat').addEventListener('click', () => this.toast(this.city.saatText()));
      $('ws-sehirler').addEventListener('click', (e) => { e.stopPropagation(); $('ws-pop').hidden = true; this.sehirlerPanel(true); });
      document.addEventListener('pointerdown', (e) => { if (this.sehirlerAcik && !e.target.closest('#ws-spanel') && !e.target.closest('#ws-sehirler')) this.sehirlerPanel(false); });
      $('ws-spanel').addEventListener('click', (e) => { const b = e.target.closest('[data-yuva]'); if (b) this.yuvaAc(Number(b.dataset.yuva)); });
      $('ws-gorev').addEventListener('click', (e) => { e.stopPropagation(); this.gorevPanel(!this.gorevPanelAcik); });
      document.addEventListener('pointerdown', (e) => { if (this.gorevPanelAcik && !e.target.closest('#ws-gpanel') && !e.target.closest('#ws-gorev')) this.gorevPanel(false); });
      $('ws-hiz').addEventListener('click', () => this.setHiz(this.hiz === 1 ? 2 : this.hiz === 2 ? 4 : 1, true));
      $('ws-harita').addEventListener('click', () => this.haritaAc(!this.haritaAcik));
      $('ws-sample').addEventListener('click', () => { $('ws-pop').hidden = true; this.pushUndo(); this.grid = WS.template(this.domain); this.commit(RA.t('Örnek düzen yüklendi.')); });
      $('ws-clear').addEventListener('click', () => { $('ws-pop').hidden = true; this.pushUndo(); this.grid = new WS.Grid(); this.city.reset(); this.commit(RA.t('Tahta temizlendi. Geri almak için ↶')); });
      $('ws-dem').addEventListener('click', () => this.focusNext());
      this.miniKur();
      $('ws-mood').addEventListener('click', () => this.toast(this.city.moodText()));
      $('ws-popn').addEventListener('click', () => this.toast(this.city.levelText()));
      const mid = () => ({ x: this.app.w / 2, y: this.app.h * 0.45 });
      $('ws-zin').addEventListener('click', () => { const m = mid(); this.zoomAt(m.x, m.y, 0.66); });
      $('ws-zout').addEventListener('click', () => { const m = mid(); this.zoomAt(m.x, m.y, 1.5); });
      $('ws-zfit').addEventListener('click', () => this.fitView());
      document.addEventListener('pointerdown', (e) => { if (!$('ws-pop').hidden && !e.target.closest('#ws-pop') && !e.target.closest('#ws-menu')) $('ws-pop').hidden = true; });
    }
    setTool(t) {
      if (this.kartAcik && this.kartAcik()) this.kartKapat();
      if (t === 'viyaduk' && this.city.lvl < VIYADUK_SEVIYE) { this.toast(RA.t('Viyadük, şehir Şehir aşamasına gelince açılır ({n} kişi).', { n: num(WS.City.LEVELS[VIYADUK_SEVIYE].min) }), true); RA.audio.play('denied'); return; }
      if (t === 'metro' && this.city.lvl < METRO_SEVIYE) { this.toast(RA.t('Metro, şehir İlçe olunca açılır ({n} kişi).', { n: num(WS.City.LEVELS[METRO_SEVIYE].min) }), true); RA.audio.play('denied'); return; }
      const onceki = this.tool;
      const hatMesaj = (this.tool === 'bus' && t !== 'bus' ? this.hatBitir() : false) || (this.tool === 'metro' && t !== 'metro' ? this.metroBitir() : false);
      this.tool = t;
      if (t === 'bus' && !this.hatDuzen) this.hatDuzen = { duraklar: [], renk: HAT_RENK[(this.city.hatlar || []).length % HAT_RENK.length] };
      if (t === 'metro' && !this.metroDuzen) this.metroDuzen = { duraklar: [], renk: METRO_RENK[(this.city.metrolar || []).length % METRO_RENK.length] };
      if ((onceki === 'metro') !== (t === 'metro') && this.net) this.city.rebuildVisuals(this.net); // metro aracında hatlar belirginleşir
      if (this.rehber === 2 && t === 'road') this.rehberIlerle(3);
      document.querySelectorAll('#ws [data-tool]').forEach((b) => { const on = b.dataset.tool === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      $('ws-styles').classList.toggle('dim', !(t === 'road' || t === 'rail' || t === 'taxi' || t === 'otoyol'));
      $('ws-styles').hidden = t === 'bolge'; $('ws-bolgeler').hidden = t !== 'bolge';
      if (t === 'bolge' && !this.bolgeTur) { this.bolgeTur = 'k'; document.querySelectorAll('#ws [data-bolge]').forEach((b) => b.classList.toggle('on', b.dataset.bolge === 'k')); }
      if ((onceki === 'bolge') !== (t === 'bolge') && this.city.bolgeMat) this.city.bolgeMat.opacity = t === 'bolge' ? 0.5 : 0.26;
      if (this.builder.gridLines) this.builder.gridLines.visible = t !== 'look';
      const tips = {
        look: this.sim.ai ? 'İzle: tek parmakla kaydır, iki parmakla yakınlaştır. Bir yere dokun: ne olduğunu ve ne yapabileceğini gösterir.' : 'Elle yönet: kavşağa, makasa ya da bekleyen uçağa dokun. Tek parmakla kaydır.',
        road: 'Yol: sürükleyerek çiz. Nehrin üstünde köprü, dağın içinde tünel olur. Yolu binanın karesinde bitirirsen bina bağlanır.',
        lot: 'Otopark: yolun yanındaki boş kareye dokun. Araçlar oraya park eder, sonra başka araçlar çıkar.',
        rail: 'Ray: sürükleyerek hat döşe. Hatta değen yeni hat makas olur.',
        taxi: 'Taksi yolu: pisti kapılara bağla. Çıkmaz uçlar uçak park yeridir.',
        runway: 'Pist: en az üç karelik düz bir çizgi çiz.',
        erase: 'Sil: üzerinden geçtiğin kareler temizlenir.',
        oneway: 'Tek yön: yolun üstünde gitmesini istediğin yöne sürükle. Tek yönlü yola dokununca yönü değişir, bir daha dokununca iki yönlü olur.',
        viyaduk: 'Viyadük: düz bir çizgi sürükle (en az 5 kare). Yol havadan geçer: altındaki yolların, rayların ve nehrin üstünden; yoldaki binalar yana kayar.',
        izgara: 'Izgara: bir dikdörtgen sürükle; içine düzenli sokaklar çizilir (her üç karede bir sokak). Planlı bir mahalle için en kolay yol.',
        bolge: 'Bölge: aşağıdan türü seç (konut, iş, ticaret), haritada sürükleyerek boya. Talepler kendi bölgesine gelir; yolu bölgenin kenarına götür.',
        otoyol: 'Otoyol: bir yola dokun, o yol doğrudan dört şeritli otoyola döner. Yeni otoyol için sürükle.',
        doner: 'Döner kavşak: bir kareye dokun, ortası orası olan büyük döner kavşak kurulur (boş araziye de). Alanını kendin seçmek için sürükle. Kenarına değen yollar bağlanır.',
        feribot: 'Feribot: yolu deniz kıyısına kadar çiz, sonra kıyıdaki yol karesine dokun. İskele kurulur; feribot denizden araç getirip götürür. İskeleye yeniden dokununca kalkar.',
        metro: 'Metro: istasyon olacak yerlere sırayla dokun (otopark ya da bağlı yerler). Hat yerin altından gider; başka bir araca geçince kurulur.',
        bus: 'Otobüs hattı: duraklara sırayla dokun (otopark ya da bağlı yerler). Başka bir araç seçince hat kurulur.',
      };
      if (!hatMesaj) this.toast(RA.t(tips[t])); // hat kurulduysa onun notu kalsın
    }
    setBolge(z) {
      this.bolgeTur = z;
      document.querySelectorAll('#ws [data-bolge]').forEach((b) => { const on = b.dataset.bolge === z; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      this.toast(RA.t({ k: 'Konut bölgesi: mahalleler, okul, hastane ve itfaiye buraya gelir.', i: 'İş bölgesi: fabrika ve ofisler buraya gelir.', t: 'Ticaret bölgesi: AVM ve stadyum buraya gelir.', sil: 'Bölge kaldır: sürüklediğin yerlerin bölgesi silinir.' }[z]));
    }
    setStyle(s) {
      this.style = s;
      document.querySelectorAll('#ws [data-style]').forEach((b) => { const on = b.dataset.style === s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      this.toast(RA.t({ grade: 'Kavşak: kesiştiği yere aynı seviyede bağlanır, ışıklar otomatik.', bridge: 'Köprü: kesiştiği yolun ya da rayın üstünden geçer.', tunnel: 'Alt geçit: kesiştiği yerin altından batıp çıkar.' }[s]));
    }
    setAI(on) {
      this.sim.ai = on;
      const b = $('ws-ai'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.querySelector('span.lbl').textContent = RA.t(on ? 'Yapay zekâ: açık' : 'Yapay zekâ: kapalı (elle yönetim)');
      b.setAttribute('aria-label', RA.t(on ? 'Yapay zekâ açık' : 'Yapay zekâ kapalı, elle yönetim'));
      this.toast(RA.t(on ? 'Yapay zekâ yönetiyor: ışıklar trafiğe göre kendiliğinden değişir, boşken sarı yanıp söner.' : 'Yapay zekâ kapalı: İzle aracıyla kavşaklara, makaslara ve uçaklara dokunarak sen yönet.'));
      RA.store.set('ws.ai', on);
    }
    setPaused(p) {
      this.paused = p;
      $('ws-play').classList.toggle('paused', p);
      $('ws-play').setAttribute('aria-label', RA.t(p ? 'Trafiği başlat' : 'Trafiği durdur'));
    }
    // zamanın hızı: 1×, 2×, 4× (gün, trafik ve şehir aynı oranda hızlanır)
    setHiz(h, soyle) {
      this.hiz = [1, 2, 4].includes(h) ? h : 1;
      const b = $('ws-hiz'); b.dataset.hiz = this.hiz; b.querySelector('b').textContent = this.hiz + '×';
      b.setAttribute('aria-label', RA.t('Zamanın hızı: {n}×', { n: this.hiz }));
      RA.store.set('ws.hiz', this.hiz);
      if (soyle) this.toast(RA.t(this.hiz === 1 ? 'Hız 1×: zaman normal akıyor.' : 'Hız {n}×: gün, trafik ve şehir {n} kat hızlı.', { n: this.hiz }));
    }
    // trafik haritası: yollar araçların son bir dakikada ne kadar beklediğine göre yeşil, sarı, kırmızı boyanır
    haritaAc(on, sessiz) {
      this.haritaAcik = !!on; const b = $('ws-harita'); b.setAttribute('aria-pressed', this.haritaAcik ? 'true' : 'false'); b.classList.remove('yeni');
      if (on) this.balonKapat();
      this.haritaCiz();
      if (sessiz) return;
      if (on) { if (!RA.store.get('ws.haritaGordu', false)) { RA.store.set('ws.haritaGordu', true); this.toast(RA.t('Trafik haritası: kırmızı yollar araçların en çok beklediği yerler. Oraya köprü, alt geçit ya da ikinci bir yol düşün.')); } else this.toast(RA.t('Trafik haritası açık: kırmızı yollar sıkışan yerler.')); }
      else this.toast(RA.t('Trafik haritası kapandı.'));
    }
    haritaCiz() {
      if (!this.haritaAcik || !this.net) { if (this.haritaIm) this.haritaIm.visible = false; return; }
      const yollar = this.net.list.filter((x) => x.fam === 'road');
      if (!this.haritaIm || this.haritaIm.userData.n < yollar.length) {
        if (this.haritaIm) { this.scene.remove(this.haritaIm); this.haritaIm.dispose(); }
        const q = new T.PlaneGeometry(WS.S * 0.84, WS.S * 0.84); q.rotateX(-Math.PI / 2);
        this.haritaIm = new T.InstancedMesh(q, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.62, depthWrite: false }), yollar.length + 32);
        this.haritaIm.userData.n = yollar.length + 32; this.haritaIm.renderOrder = 15; this.haritaIm.frustumCulled = false; this.scene.add(this.haritaIm);
      }
      const o = new T.Object3D(), c = new T.Color(), yesil = new T.Color(0x2fbf71), sari = new T.Color(0xffc531), kirmizi = new T.Color(0xe8453c);
      let n = 0;
      for (const x of yollar) {
        const v = RA.clamp((this.bekle.get(x.i + ',' + x.j) || 0) / 6, 0, 1);
        o.position.set(this.net.cx(x.i), (x.p.lv > 0 ? WS.H_UP : x.p.lv < 0 ? WS.H_DN : 0) + 0.07, this.net.cz(x.j)); o.updateMatrix();
        this.haritaIm.setMatrixAt(n, o.matrix);
        this.haritaIm.setColorAt(n, v < 0.5 ? c.copy(yesil).lerp(sari, v * 2) : c.copy(sari).lerp(kirmizi, (v - 0.5) * 2)); n++;
      }
      this.haritaIm.count = n; this.haritaIm.visible = true;
      this.haritaIm.instanceMatrix.needsUpdate = true; if (this.haritaIm.instanceColor) this.haritaIm.instanceColor.needsUpdate = true;
    }
    // durmuş araçların bekleme süresi kare başına birikir, yaklaşık bir dakikada söner
    bekleOlc(dt) {
      const k = Math.exp(-dt / 45);
      for (const [key, v] of this.bekle) { const nv = v * k; if (nv < 0.01) this.bekle.delete(key); else this.bekle.set(key, nv); }
      for (const c of this.sim.cars) { if (c.fade || c.v > 0.25 || !c.mv || c.mv.i == null) continue; const key = c.mv.i + ',' + c.mv.j; this.bekle.set(key, (this.bekle.get(key) || 0) + dt); }
    }
    /* ---------- yeni başlayana rehber: mavi balonlar adım adım gösterir (oyuncu başına bir kez) ----------
     * 1 talep düğmesi → 2 Yol aracı → 3 yolu talebe çiz → 4 görevler → 5 ilk açılan bölge → 9 bitti */
    rehberIlerle(n) {
      this.rehber = n; RA.store.set('ws.rehber', n);
      if (this.balonHedef && this.balonHedef.dataset.rehber) { delete this.balonHedef.dataset.rehber; this.balonKapat(); }
      this.rehberT = 0.4;
    }
    rehberBak(dt) {
      const r = this.rehber; if (r == null || r >= 9) return;
      if ((this.rehberT = (this.rehberT || 0) - dt) > 0 || this.balonAcik() || this.gorevPanelAcik || this.kartAcik()) return; // kart açıkken bekler: aynı anda tek yönerge
      this.rehberT = 0.4;
      const goster = (el, metin, yon, tap) => { if (this.balon(el, RA.t('Rehber'), metin, yon, { mavi: true, sure: 0, tap })) el.dataset.rehber = '1'; };
      if (r === 0 && this.city.waiting().length) { this.rehber = 1; RA.store.set('ws.rehber', 1); }
      if (this.rehber === 1 && this.city.waiting().length) goster($('ws-dem'), RA.t('Yeni talep geldi! Bu düğmeye dokun: kamera talebe gider.'), 'alt', () => this.focusNext());
      else if (this.rehber === 2) goster(document.querySelector('#ws [data-tool="road"]'), RA.t('Şimdi Yol aracını seç.'), 'alt', () => this.setTool('road'));
      else if (this.rehber === 3 && !this.rehber3) { this.rehber3 = true; this.toast(RA.t('Parmağını bir yoldan turuncu işaretli kareye kadar sürükle: yol talebe ulaşınca bağlanır.')); }
      else if (this.rehber === 4) goster($('ws-gorev'), RA.t('Harika, ilk bağlantın tamam! Şehir görevleri burada: dokun, hedeflerini gör.'), 'ust', () => this.gorevPanel(true));
    }
    // kılavuz balonu: bir düğmeyi gösterir (yon: 'ust' hedefin altında, 'alt' hedefin üstünde, 'sag' hedefin solunda)
    balon(el, baslik, metin, yon, ops) {
      ops = ops || {};
      const kok = $('ws'); if (!el || !kok || el.offsetParent === null) return false;
      let b = $('ws-balon');
      if (!b) { b = document.createElement('button'); b.id = 'ws-balon'; b.type = 'button'; b.className = 'balon'; kok.appendChild(b); b.addEventListener('click', () => { const f = this.balonTap; this.balonKapat(); if (f) f(); }); }
      b.className = 'balon' + (ops.mavi ? ' mavi' : ''); b.dataset.yon = yon;
      b.innerHTML = '<b>' + baslik + '</b><span>' + metin + '</span>';
      b.hidden = false; b.style.left = b.style.top = b.style.right = b.style.bottom = '';
      const r = el.getBoundingClientRect(), R = kok.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight;
      if (yon === 'sag') {
        const top = RA.clamp(r.top - R.top + r.height / 2 - h / 2, 70, R.height - h - 10);
        b.style.right = Math.round(R.right - r.left + 14) + 'px'; b.style.top = Math.round(top) + 'px';
        b.style.setProperty('--ok', Math.round(r.top - R.top + r.height / 2 - top - 9) + 'px');
      } else {
        const left = RA.clamp(r.left - R.left + r.width / 2 - w / 2, 10, R.width - w - 10);
        b.style.left = Math.round(left) + 'px';
        if (yon === 'ust') b.style.top = Math.round(r.bottom - R.top + 14) + 'px'; else b.style.bottom = Math.round(R.bottom - r.top + 14) + 'px';
        b.style.setProperty('--ok', Math.round(r.left - R.left + r.width / 2 - left - 9) + 'px');
      }
      b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
      if (this.balonHedef && this.balonHedef !== el) this.balonHedef.classList.remove('yeni');
      el.classList.add('yeni'); this.balonHedef = el; this.balonTap = ops.tap || null;
      clearTimeout(this.balonT); if (ops.sure !== 0) this.balonT = setTimeout(() => this.balonKapat(), ops.sure || 9000);
      this.ustYerles();
      return true;
    }
    // üstteki uyarı/kart alanı balonla üst üste binmez: balon o alandaysa alan balonun altına iner
    ustYerles() {
      const u = $('ws-ust'), b = $('ws-balon'); if (!u) return;
      u.style.marginTop = '';
      if (!b || b.hidden) return;
      const rb = b.getBoundingClientRect(), ru = u.getBoundingClientRect();
      if (rb.bottom > ru.top - 4 && rb.top < ru.top + 150 && rb.right > ru.left && rb.left < ru.right) u.style.marginTop = Math.round(rb.bottom - ru.top + 10) + 'px';
    }
    balonAcik() { const b = $('ws-balon'); return !!(b && !b.hidden); }
    balonKapat() { const b = $('ws-balon'); if (b) b.hidden = true; this.ustYerles(); clearTimeout(this.balonT); if (this.balonHedef) this.balonHedef.classList.remove('yeni'); this.balonHedef = null; this.balonTap = null; }
    setDensity(d) {
      this.sim.density = RA.clamp(d, 1, 5);
      document.querySelectorAll('#ws-dens i').forEach((el, n) => el.classList.toggle('on', n < this.sim.density));
      RA.store.set('ws.density', this.sim.density);
    }
    toast(msg, err) {
      const el = $('ws-toast');
      if (!msg) return;
      el.textContent = msg; el.hidden = false; el.classList.toggle('err', !!err);
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
      clearTimeout(this.toastT); this.toastT = setTimeout(() => { el.hidden = true; }, err ? 3200 : 2800);
    }

    /* ---------- aç / kaydet ---------- */
    open(domain) {
      // üç sekme de aynı şehre açılır: deniz, liman, demiryolu, havalimanı hepsi tek haritada
      this.domain = 'sehir'; this.giris = domain;
      this.yuva = RA.clamp(Number(RA.store.get('ws.yuva', 1)) || 1, 1, 3);
      $('ws-title').textContent = this.yuva > 1 ? RA.t('Şehir {n}', { n: this.yuva }) : RA.t('Şehir');
      const saved = RA.store.get(this.gk(), null);
      let g = null;
      try { if (saved && saved.v === WS.SAVE_V && saved.cols === WS.COLS && saved.rows === WS.ROWS) g = WS.Grid.load(saved); } catch (e) { g = null; }
      const fresh = !g;
      // her yuvanın haritası başka: yeni şehir yuvasının haritasında kurulur; eski kayıtlar kuruldukları haritada açılır
      const cd = fresh ? null : RA.store.get(this.ck(), null);
      const har = WS.haritaZorla != null ? WS.haritaZorla : fresh ? this.yuva - 1 : cd && cd.harita != null ? cd.harita : 0;
      this.world.haritaKur(har);
      this.grid = fresh ? WS.start('sehir') : g;
      this.city.load(cd); // bölgelerin açıklığı da şehirle gelir
      this.undoStack = []; $('ws-undo').disabled = true;
      this.sim.clearAll();
      this.sim.stats = { cars: 0, waitSum: 0, waitN: 0, trains: 0, land: 0, takeoff: 0 };
      this.sim.ai = RA.store.get('ws.ai', true) !== false; this.setAI(this.sim.ai);
      this.setDensity(RA.store.get('ws.density', 3));
      this.setHiz(RA.store.get('ws.hiz', 1));
      this.bekle = new Map(); this.haritaAc(false, true); this.balonKapat(); this.kartKapat(); this.haritaBalon = false; this.gorevPanel(false); this.sehirlerPanel(false);
      this.rehber = RA.store.get('ws.rehber', 0) || 0; this.rehber3 = false;
      if (this.rehber < 9 && this.city.places.some((p) => p.conn)) this.rehberIlerle(9);
      this.setPaused(false);
      this.rebuild();
      if (fresh) this.save();
      this.userView = false; if (this.fit) { this.resize(this.app.w, this.app.h); this.fitView(); }
      this.setTool('look');
      this.setStyle('grade');
      this.world.gun(this.city.saat());
      if (fresh) this.toast(RA.t('İlk mahallen hazır. Talepler geldikçe bulutlar dağılır; şehir denize, nehrin ötesine ve dağlara doğru büyür.'));
      else this.toast(RA.t('Yakınlaştırmak için iki parmağını aç. İzle aracıyla tek parmakla kaydır, diğer araçlarla sürükleyerek çiz.'));
      this.lastStats = 0;
    }
    // dünyanın zemini ve süsleri: yol, bekleyen talep ve büyüyen binaların kareleri düzleşir, ağaçlar kalkar
    dunyaYenile() {
      const rez = new Set(this.builder.reserved || []);
      for (const h of this.grid.halkalar || []) if (h.n === 3) rez.add((h.i0 + 1) + ',' + (h.j0 + 1)); // döner kavşağın adası
      for (const e of (this.city.ekVar || new Map()).values()) rez.add(e.i + ',' + e.j);
      this.world.refresh(this.grid, rez, this.net, this.builder.delik);
      this.miniKirli = true;
    }
    rebuild() {
      // talepler: hangisi bağlandı? Bağlananlar kendi binasıyla, bekleyenler işaretle çizilir
      const ev = this.city.sync(this.grid);
      this.builder.places = this.city.map();
      this.builder.reserved = new Set(this.city.waiting().map((p) => p.i + ',' + p.j));
      this.net = new WS.Net(this.grid);
      this.miniKirli = true;
      const dyn = this.builder.build(this.net);
      this.sim.setNet(this.net, dyn);
      this.city.rebuildVisuals(this.net);
      this.dunyaYenile();
      if (this.haritaAcik) this.haritaCiz();
      if (this.builder.gridLines) this.builder.gridLines.visible = this.tool !== 'look';
      if (ev.length) this.onConnect(ev);
    }
    // üç şehir yuvası: 1. yuva eski kayıt anahtarlarını kullanır
    gk(n) { n = n || this.yuva || 1; return 'ws.sehir' + (n > 1 ? '.' + n : ''); }
    ck(n) { n = n || this.yuva || 1; return 'ws.city.sehir' + (n > 1 ? '.' + n : ''); }
    save() { RA.store.set(this.gk(), this.grid.serialize()); this.saveCity(); }
    saveCity() { RA.store.set(this.ck(), this.city.serialize()); }
    sehirlerPanel(ac) {
      if (ac) this.kartKapat(); // kart panelin üstünü örtmesin
      this.sehirlerAcik = !!ac; const p = $('ws-spanel');
      if (!ac) { p.hidden = true; return; }
      const L = WS.City.LEVELS;
      let html = '<h3>' + RA.t('Şehirlerim') + '</h3>';
      for (let n = 1; n <= 3; n++) {
        const d = n === this.yuva ? this.city.serialize() : RA.store.get(this.ck(n), null);
        const oz = d && d.v >= 3 && d.ozet;
        const hn = n === this.yuva ? WS.haritaNo : oz ? (oz.harita != null ? oz.harita : 0) : n - 1, Hr = WS.HARITALAR[RA.clamp(hn, 0, WS.HARITALAR.length - 1)];
        const alt = (oz ? RA.t(L[RA.clamp(oz.lvl || 0, 0, L.length - 1)].name) + ' · ' + RA.t('{n} kişi', { n: num(oz.nufus || 0) }) + ' · ' + RA.t('{n} görev', { n: oz.gorev || 0 }) : RA.t('Boş: dokun, yeni bir şehir kur')) + '<br>' + RA.t(Hr.tanim);
        html += '<button type="button" class="yuva' + (n === this.yuva ? ' su-an' : '') + '" data-yuva="' + n + '"><span><b>' + RA.t('Şehir {n}', { n }) + ' · ' + RA.t(Hr.ad) + '</b><small>' + alt + '</small></span>' + (n === this.yuva ? '<i>' + RA.t('Şu an') + '</i>' : '') + '</button>';
      }
      p.innerHTML = html; p.hidden = false;
    }
    yuvaAc(n) {
      this.sehirlerPanel(false);
      if (n === this.yuva) return;
      this.save();
      const bos = !RA.store.get(this.ck(n), null);
      RA.store.set('ws.yuva', n);
      this.open(this.giris || 'road');
      this.toast(bos ? RA.t('Şehir {n}: yeni bir şehir kuruldu. Öbür şehirlerin olduğu gibi duruyor.', { n }) : RA.t('Şehir {n} açıldı.', { n }));
      const Hr = WS.harita(); // yeni şehirde haritayı tanıt
      if (bos) this.kart({ baslik: RA.t('Şehir {n}', { n }) + ' · ' + RA.t(Hr.ad), metin: RA.t(Hr.tanim) });
    }

    /* ---------- talepler ---------- */
    // talep bulutlu bir bölgeye düştü: bulutlar dağılır, kamera yeni bölgeyi de sığdırır
    onOpen(bolge, p, why) {
      this.miniKirli = true;
      const t = WS.City.TYPES[p.type];
      if (this.rehber === 5) setTimeout(() => this.balon($('ws-dem'), RA.t('Rehber'), RA.t('Bulutlar dağıldı, yeni bir bölge açıldı! Talep orada: dokun, kamera oraya gitsin.'), 'alt', { mavi: true, sure: 0, tap: () => this.focusNext() }), 1200);
      this.resize(this.app.w, this.app.h);
      this.toast(RA.t('Yeni bölge açıldı: {bolge}! {why}: {ask}.', { bolge: RA.t(bolge), why: RA.t(why || t.why), ask: RA.t(t.ask) }));
      RA.audio.play('record');
      const b = $('ws-dem'); b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping');
    }
    // görev bitti: kutla, sıradakini söyle
    onMevsim(m) {
      setTimeout(() => this.toast(RA.t(m.olay)), 0); RA.audio.play('point'); // aynı adımdaki hava notunun üstüne çıksın
      const b = $('ws-saat'); if (b) { b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping'); }
    }
    onGorev(g, sonraki) {
      const say = this.city.gorevSay();
      this.toast(RA.t('Görev tamam: {ad}!', { ad: RA.t(g.ad) }) + (sonraki ? ' ' + RA.t('Sıradaki: {ad}.', { ad: RA.t(sonraki.ad) }) : say.bitti >= say.hepsi ? ' ' + RA.t('Bütün görevleri bitirdin; şehir artık senin!') : ''));
      RA.audio.play('record');
      const b = $('ws-gorev'); b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping');
      this.gorevUI(); if (this.gorevPanelAcik) this.gorevPanel(true);
    }
    /* ---------- mini harita: sağ üstte bütün şehir; dokunulan ya da parmakla gezilen yere kamera gider ---------- */
    miniKur() {
      const kap = $('ws-mini'); if (!kap) return;
      const c = kap.querySelector('canvas'), K = 4;
      c.width = WS.COLS * K; c.height = WS.ROWS * K;
      const zemin = document.createElement('canvas'); zemin.width = c.width; zemin.height = c.height;
      this.mini = { kap, c, g: c.getContext('2d'), K, zemin };
      this.miniAcik = RA.store.get('ws.mini', true) !== false; this.miniKirli = true;
      const git = (e) => {
        if (!this.view || !this.net) return;
        const r = c.getBoundingClientRect();
        const i = RA.clamp(((e.clientX - r.left) / r.width) * WS.COLS - 0.5, 0, WS.COLS - 1), j = RA.clamp(((e.clientY - r.top) / r.height) * WS.ROWS - 0.5, 0, WS.ROWS - 1);
        this.view.t.set(this.net.ox + i * WS.S, 0, this.net.oz + j * WS.S); this.clampView(); this.applyCam(); this.userView = true;
        this.miniCiz();
      };
      let basili = false;
      c.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); basili = true; try { c.setPointerCapture(e.pointerId); } catch (x) { /* yok */ } RA.audio.unlock(); git(e); if (this.balonHedef === kap) this.balonKapat(); });
      c.addEventListener('pointermove', (e) => { if (basili) { e.preventDefault(); git(e); } });
      const birak = () => { basili = false; };
      c.addEventListener('pointerup', birak); c.addEventListener('pointercancel', birak);
      kap.querySelector('button').addEventListener('click', () => { this.miniAcik = !this.miniAcik; RA.store.set('ws.mini', this.miniAcik); this.miniGoster(); this.miniCiz(); RA.audio.play('tap'); });
    }
    // harita açılmaya başlayınca (ilk yeni bölge) ve rehber bitince görünür
    miniGoster() {
      const M = this.mini; if (!M) return;
      // başlangıç bölgeleri (3×3) dışında yeni bir bölge açılmış ve rehber bitmiş olmalı: yeni oyuncuya ilk balon rehberden gelsin
      const basSayi = (WS.harita().bas || []).length || 4;
      const goster = this.app.state === 'workshop' && this.world.acikSayi() > basSayi && !(this.rehber != null && this.rehber < 9) && !this.kartAcik();
      if (M.kap.hidden === goster) M.kap.hidden = !goster;
      const ust = $('ws-ust'); if (ust) ust.classList.toggle('mini', goster && this.miniAcik);
      M.kap.classList.toggle('kucuk', !this.miniAcik);
      if (goster && this.miniAcik && !RA.store.get('ws.miniGordu', false) && !this.balonAcik()) {
        RA.store.set('ws.miniGordu', true);
        this.balon(M.kap, RA.t('Mini harita'), RA.t('Bütün şehir burada: turuncu noktalar talep, kırmızılar sıkışma, beyaz çerçeve gördüğün yer. Dokun ya da parmağını gezdir, kamera oraya gider.'), 'ust', { mavi: true, sure: 14000 });
      }
    }
    // arazi, bulutlu bölgeler, yollar ve raylar (çizim değişince yeniden)
    miniZemin() {
      const M = this.mini, z = M.zemin.getContext('2d'), K = M.K, W = this.world, A = WS.A;
      const RENK = { [A.CIM]: '#86b85e', [A.KUM]: '#e3d197', [A.DENIZ]: '#3f86c6', [A.NEHIR]: '#5aa3de', [A.DAG]: '#9d9284', [A.ORMAN]: '#4a8441', [A.TARLA]: '#cdb45e', [A.OVA]: '#a8c66c' };
      for (let j = 0; j < WS.ROWS; j++) for (let i = 0; i < WS.COLS; i++) { z.fillStyle = RENK[W.tur(i, j)] || '#86b85e'; z.fillRect(i * K, j * K, K, K); }
      const BR = { k: 'rgba(63,191,90,0.55)', i: 'rgba(242,165,47,0.6)', t: 'rgba(58,134,232,0.55)' }; // bölgeler
      for (const [k, b] of this.city.bolge || []) { const [i, j] = k.split(',').map(Number); z.fillStyle = BR[b]; z.fillRect(i * K, j * K, K, K); }
      const kol = (i, j, d, w, renk) => { const v = WS.DV[d], cx = (i + 0.5) * K, cz = (j + 0.5) * K; z.fillStyle = renk; if (v.x) z.fillRect(Math.min(cx, cx + v.x * K / 2), cz - w / 2, K / 2, w); else z.fillRect(cx - w / 2, Math.min(cz, cz + v.z * K / 2), w, K / 2); };
      this.grid.each((cl, i, j) => {
        for (const p of cl.pieces) {
          const fam = WS.FAMILY[p.type], ps = WS.ports(p.m);
          if (p.type === 'runway') { z.fillStyle = '#2c2f36'; z.fillRect(i * K, j * K, K, K); continue; }
          const w = fam === 'rail' ? 1.2 : p.type === 'taxi' ? 1.4 : p.hw ? 2.6 : 2.2, renk = fam === 'rail' ? '#7a4b2c' : p.type === 'taxi' ? '#d9b23a' : p.hw ? '#23262c' : '#3b3f46';
          z.fillStyle = renk; z.fillRect((i + 0.5) * K - w / 2, (j + 0.5) * K - w / 2, w, w);
          for (const d of ps) kol(i, j, d, w, renk);
        }
      });
      for (const e of (this.city.ekVar || new Map()).values()) { z.fillStyle = '#e9dccb'; z.fillRect(e.i * K + 0.8, e.j * K + 0.8, K - 1.6, K - 1.6); }
      for (const p of this.city.places) if (p.conn) { z.fillStyle = '#fbf7ee'; z.fillRect(p.i * K + 0.6, p.j * K + 0.6, K - 1.2, K - 1.2); z.fillStyle = 'rgba(0,0,0,0.25)'; z.fillRect(p.i * K + 0.6, p.j * K + K - 1.4, K - 1.2, 0.8); }
      // bulutlu bölgeler
      for (let cz = 0; cz < W.CH; cz++) for (let cx = 0; cx < W.CW; cx++) {
        if (W.open.has(cx + ',' + cz)) continue;
        z.fillStyle = 'rgba(236,240,245,0.78)'; z.fillRect(cx * WS.K * K, cz * WS.K * K, WS.K * K, WS.K * K);
      }
    }
    miniCiz() {
      const M = this.mini; if (!M || M.kap.hidden || !this.miniAcik || !this.net) return;
      const g = M.g, K = M.K, W = this.world, net = this.net;
      if (this.miniKirli) { this.miniKirli = false; this.miniZemin(); }
      g.drawImage(M.zemin, 0, 0);
      const nab = 0.5 + 0.5 * Math.sin(performance.now() / 180);
      for (const e of this.city.jams) { g.fillStyle = '#e5372d'; g.beginPath(); g.arc((e.i + 0.5) * K, (e.j + 0.5) * K, K * 0.95, 0, 7); g.fill(); }
      for (const p of this.city.places) {
        if (p.conn || !W.acikMi(p.i, p.j)) continue;
        g.fillStyle = p.yangin > 0 ? '#e5372d' : '#ff8a1f'; g.beginPath(); g.arc((p.i + 0.5) * K, (p.j + 0.5) * K, K * (0.85 + 0.45 * nab), 0, 7); g.fill();
        g.strokeStyle = '#ffffff'; g.lineWidth = 1.2; g.stroke();
      }
      // kameranın gördüğü yer: ekranın dört köşesinin yerdeki izi
      const w = this.app.w, h = this.app.h, P = [];
      for (const [x, y] of [[0, h * 0.14], [w, h * 0.14], [w, h * 0.8], [0, h * 0.8]]) { const q = RA.screenToGround(x, y, this.camera, w, h, 0); if (q) P.push([((q.x - net.ox) / WS.S + 0.5) * K, ((q.z - net.oz) / WS.S + 0.5) * K]); }
      if (P.length === 4) {
        g.beginPath(); P.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
        g.lineWidth = 3.2; g.strokeStyle = 'rgba(16,24,32,0.55)'; g.stroke(); g.lineWidth = 1.6; g.strokeStyle = '#ffffff'; g.stroke();
      }
    }
    gorevYazi(g) {
      const p = this.city.gorevIlerleme(g);
      if (g.kisi) return RA.t('{n} / {h} kişi', { n: num(p.n), h: num(p.h) });
      if (g.sure) return RA.t('{n} / {h} dk', { n: Math.floor(p.n / 60), h: Math.round(p.h / 60) });
      return p.n + ' / ' + p.h;
    }
    gorevUI() {
      const c = this.city, say = c.gorevSay(), ak = c.gorevler(), b = $('ws-gorev');
      b.querySelector('.say').textContent = say.bitti + '/' + say.hepsi;
      b.querySelector('.ad').textContent = ak.length ? RA.t(ak[0].ad) : RA.t('Bütün görevler tamam');
      b.classList.toggle('bitti', !ak.length);
    }
    gorevPanel(ac) {
      this.gorevPanelAcik = !!ac; const p = $('ws-gpanel');
      if (ac && this.rehber === 4) this.rehberIlerle(5);
      if (!ac) { p.hidden = true; return; }
      const c = this.city, say = c.gorevSay(), ak = c.gorevler();
      p.innerHTML = '<h3>' + RA.t('Şehir görevleri ({b}/{h} tamam)', { b: say.bitti, h: say.hepsi }) + '</h3>' +
        (ak.length ? '<ul>' + ak.map((g) => { const q = c.gorevIlerleme(g); return '<li><span class="ilerle">' + this.gorevYazi(g) + '</span><b>' + RA.t(g.ad) + '</b><small>' + RA.t(g.ipucu) + '</small><span class="bar"><i style="width:' + Math.round(q.oran * 100) + '%"></i></span></li>'; }).join('') + '</ul><p>' + RA.t('Aynı anda üç görev açık; biri bitince sıradaki gelir.') + '</p>'
          : '<p>' + RA.t('Bütün görevleri bitirdin; şehir artık senin!') + '</p>');
      p.hidden = false;
    }
    // yağmur ve kar: ekranın önünde akan hafif katman (karo SVG, yalnızca kaydırılır; telefonda ucuz)
    yagisKatman(tur) {
      const el = $('ws-yagis'); if (!el) return;
      const t = tur === 'yagmur' || tur === 'kar' ? tur : null;
      if (t === this.yagisTur) return;
      this.yagisTur = t; el.classList.remove('yagmur', 'kar');
      if (!t) { el.style.opacity = 0; return; }
      const kat = el.querySelectorAll('i'), r = RA.rng(t === 'kar' ? 17 : 9);
      kat.forEach((k, n) => {
        const W = n ? 260 : 190, H = W, parca = [];
        for (let q = 0; q < (t === 'kar' ? 34 : 26); q++) {
          const x = (r() * W).toFixed(1), y = (r() * H).toFixed(1);
          if (t === 'kar') parca.push('<circle cx="' + x + '" cy="' + y + '" r="' + (1.2 + r() * (n ? 1.4 : 2.2)).toFixed(1) + '" fill="#fff" fill-opacity="' + (0.65 + r() * 0.3).toFixed(2) + '"/>');
          else { const L = 10 + r() * 12; parca.push('<line x1="' + x + '" y1="' + y + '" x2="' + (x - L * 0.18).toFixed(1) + '" y2="' + (+y + L).toFixed(1) + '" stroke="#e6eef7" stroke-opacity="' + (0.35 + r() * 0.3).toFixed(2) + '" stroke-width="' + (n ? 1 : 1.4) + '" stroke-linecap="round"/>'); }
        }
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '">' + parca.join('') + '</svg>';
        k.style.backgroundImage = 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '")';
        k.style.backgroundSize = W + 'px ' + H + 'px';
      });
      el.classList.add(t); el.style.opacity = t === 'kar' ? 0.95 : 0.85;
    }
    // acil durum bildirimleri
    onAcil(tur, b) {
      const ad = (p) => icAd(WS.City.TYPES[p.type].name);
      if (tur === 'ambulans') { if (!this.ambBildi) { this.ambBildi = true; this.toast(RA.t(b.kaza ? 'Ambulans kazaya gidiyor: önündeki kavşakların ışığı ona yeşil yanar.' : 'Ambulans yolda: önündeki kavşakların ışığı ona yeşil yanar.')); } return; }
      if (tur === 'kaza') { this.acilYer = { i: b.i, j: b.j }; this.toast(RA.t(b.hastane ? 'Kaza! Bir yol kısa süre kapandı; ambulans yola çıktı. Araçlar başka yoldan dolaşabilirse sıkışma azalır.' : 'Kaza! Bir yol kısa süre kapandı. Hastane olsaydı ambulans gelip yolu çabuk açardı.'), true); RA.audio.play('denied'); return; }
      if (tur === 'kazaBitti') { this.acilYer = null; return; }
      if (tur === 'calisma') { this.toast(RA.t('Yol çalışması başladı: o yoldan araçlar bir süre yavaş geçecek.')); return; }
      if (tur === 'yangin') { this.acilYer = { i: b.p.i, j: b.p.j }; this.toast(b.arac ? RA.t('Yangın! {ad} yanıyor; itfaiye yola çıktı.', { ad: ad(b.p) }) : b.ist ? RA.t('Yangın! {ad} yanıyor ama itfaiye oraya yol bulamıyor.', { ad: ad(b.p) }) : RA.t('Yangın! {ad} yanıyor ve şehirde itfaiye yok.', { ad: ad(b.p) }), true); RA.audio.play('denied'); return; }
      if (tur === 'sondu') { this.acilYer = null; this.toast(RA.t('İtfaiye yangını söndürdü; {ad} kurtuldu!', { ad: ad(b.p) })); RA.audio.play('clear'); return; }
      if (tur === 'hasar') { this.acilYer = null; this.toast(b.ist ? RA.t('Yangın {ad} binasına zarar verdi: itfaiye zamanında yetişemedi.', { ad: ad(b.p) }) : RA.t('Yangın {ad} binasına zarar verdi. Bir itfaiye istasyonu kurup yola bağla.', { ad: ad(b.p) }), true); }
    }
    onHava(tur, msg) {
      this.toast(msg);
      const b = $('ws-saat'); b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping');
    }
    onDilim(dl, msg) {
      if (this.tool === 'look') this.toast(msg);
      const b = $('ws-saat'); b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping');
    }
    onDemand(p, why) {
      const t = WS.City.TYPES[p.type];
      const rehberGosterir = this.rehber != null && this.rehber <= 1; // rehber balonu zaten "bu düğmeye dokun" diyecek
      if (rehberGosterir) this.toast(why ? RA.t('{why}: {ask}.', { why: RA.t(why), ask: RA.t(t.ask) }) : RA.t('Yeni talep: {ask}.', { ask: RA.t(t.ask) }));
      else this.toast(why ? RA.t('{why}: {ask}. Alttaki talep düğmesi seni oraya götürür.', { why: RA.t(why), ask: RA.t(t.ask) }) : RA.t('Yeni talep: {ask}. Alttaki talep düğmesi seni oraya götürür.', { ask: RA.t(t.ask) }));
      RA.audio.play('point');
      const b = $('ws-dem'); b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping');
    }
    // yeni araç açıldı: araç çubuğunda o düğmeyi gösterip ne işe yaradığını söyler; balona dokununca araç seçilir
    yeniArac(t) {
      const btn = document.querySelector('#ws [data-tool="' + t + '"]'); if (!btn) return false;
      try { btn.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) {}
      const metin = { metro: 'Metro açıldı! İstasyon olacak yerlere sırayla dokun; hat yerin altından gider ve yoldaki arabaları azaltır.', viyaduk: 'Viyadük açıldı! Düz bir çizgi sürükle: yol havadan, altındaki yolların, rayların ve nehrin üstünden geçer.' }[t];
      return this.balon(btn, RA.t('Yeni araç'), RA.t(metin), 'alt', { mavi: true, sure: 12000, tap: () => this.setTool(t) });
    }
    onLevel(L, idx, unlocked) {
      this.toast(RA.t('Tebrikler, artık bir {ad} oldun ({n} kişi)!', { ad: RA.t(L.name), n: num(L.min) }) + (unlocked.length ? RA.t(' Yeni talepler: {liste}.', { liste: unlocked.map((s) => RA.t(s)).join(', ') }) : ''));
      RA.audio.play('record');
      const b = $('ws-popn'); b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping');
      const yeni = idx === METRO_SEVIYE ? 'metro' : idx === VIYADUK_SEVIYE ? 'viyaduk' : null;
      if (yeni) { clearTimeout(this.yeniAracT); if (RA.app.manual) this.yeniArac(yeni); else this.yeniAracT = setTimeout(() => this.yeniArac(yeni), 1800); }
      this.saveCity();
    }
    onConnect(list) {
      if (this.rehber >= 1 && this.rehber <= 3) this.rehberIlerle(4);
      const p = list[list.length - 1], t = WS.City.TYPES[p.type];
      const msg = RA.t({ road: '{ad} bağlandı! Araçlar gelip gitmeye başladı.', rail: 'İstasyon bağlandı! Daha çok tren sefer yapacak.', taxi: 'Yeni kapı açıldı! Daha çok uçak gelecek.' }[t.need], { ad: RA.t(t.name) });
      this.pendingMsg = msg; // çizim mesajının yerine geçsin
      RA.audio.play('clear');
      this.saveCity();
    }
    // Talep düğmesi: sıradaki bekleyen talebe (yoksa sıkışan kavşağa) yakınlaş
    focusNext() {
      // önce süren acil durum (kaza, yangın)
      if (this.acilYer && !this.acilGosterildi) { this.acilGosterildi = true; const it = this.acilYer; this.view.t.set(this.net.cx(it.i), 0, this.net.cz(it.j) + 1.5); this.view.d = this.fit.d * 0.34; this.clampView(); this.applyCam(); this.userView = true; RA.audio.play('tap'); return; }
      this.acilGosterildi = false;
      if (this.rehber === 1) this.rehberIlerle(2);
      else if (this.rehber === 5) this.rehberIlerle(9);
      const w = this.city.waiting();
      const items = w.map((p) => ({ i: p.i, j: p.j, msg: RA.t(WS.City.TYPES[p.type].ask) + '. ' + RA.t(WS.City.HOW[WS.City.TYPES[p.type].need]) }));
      for (const e of this.city.jams) items.push({ i: e.i, j: e.j, msg: RA.t('Burası sıkışık ({n} araç bekliyor). Köprü, alt geçit ya da yeni bir yol dene.', { n: e.n }) });
      if (!items.length) { this.toast(RA.t('Şu an bekleyen talep yok. Yeni talepler kendiliğinden gelir.')); return; }
      const it = items[this.city.focusN++ % items.length];
      this.view.t.set(this.net.cx(it.i), 0, this.net.cz(it.j) + 1.5);
      this.view.d = this.fit.d * 0.34; this.clampView(); this.applyCam(); this.userView = true;
      const ko = this.kartBilgi({ i: it.i, j: it.j });
      if (ko) this.kart(ko); else this.toast(it.msg);
      RA.audio.play('tap');
    }
    // geri alma anlığı: ızgara ve binaların yeri (döner kavşak, viyadük ya da taşıma binaları kaydırabilir)
    anlik() { const o = this.grid.serialize(); o.yerler = this.city.places.map((p) => [p.id, p.i, p.j, p.face]); o.bolge = [...this.city.bolge]; return JSON.stringify(o); }
    geriYukle(s) {
      const o = JSON.parse(s); this.grid = WS.Grid.load(o);
      if (Array.isArray(o.bolge)) this.city.bolge = new Map(o.bolge);
      if (Array.isArray(o.yerler)) for (const [id, i, j, face] of o.yerler) {
        const p = this.city.places.find((q) => q.id === id); if (!p || (p.i === i && p.j === j)) continue;
        const eski = p.i + ',' + p.j, yeni = i + ',' + j;
        for (const h of (this.city.hatlar || []).concat(this.city.metrolar || [])) h.duraklar = h.duraklar.map((k) => (k === eski ? yeni : k));
        p.i = i; p.j = j; if (face) p.face = face;
      }
    }
    pushUndo() { this.undoStack.push(this.anlik()); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false; }
    undo() {
      const s = this.undoStack.pop();
      if (!s) return;
      this.geriYukle(s);
      this.commit(RA.t('Geri alındı.'));
      $('ws-undo').disabled = !this.undoStack.length;
    }
    commit(msg) { this.pendingMsg = null; this.save(); this.rebuild(); const m = this.pendingMsg || msg; this.pendingMsg = null; if (m) this.toast(m); RA.audio.play('switch'); }

    /* ---------- girdi ---------- */
    // havada duran talep işaretine dokunuldu mu? İşaret karenin üstünde durur; arkasındaki kare değil, talebin karesi seçilir
    pinAt(x, y) {
      const v = this.pinV || (this.pinV = new T.Vector3()), w = this.app.w, h = this.app.h;
      for (const pin of (this.city && this.city.pins) || []) {
        if (!pin.sp || !pin.grp.visible) continue;
        pin.sp.getWorldPosition(v); const alt = RA.project(v, this.camera, w, h, {}); if (alt.behind) continue;
        v.y += pin.sp.scale.y; const ust = RA.project(v, this.camera, w, h, {});
        const yar = Math.max(14, (alt.y - ust.y) * (pin.sp.scale.x / (pin.sp.scale.y || 1)) / 2);
        if (Math.abs(x - alt.x) <= yar + 4 && y >= ust.y - 4 && y <= alt.y + 6) return { i: pin.p.i, j: pin.p.j, x: this.net.cx(pin.p.i), z: this.net.cz(pin.p.j) };
      }
      return null;
    }
    cellAt(x, y) {
      const p = RA.screenToGround(x, y, this.camera, this.app.w, this.app.h, 0);
      if (!p) return null;
      return { i: Math.round((p.x - this.net.ox) / WS.S), j: Math.round((p.z - this.net.oz) / WS.S), x: p.x, z: p.z };
    }
    bindInput() {
      const st = this.app.stage;
      const local = (e) => { const r = st.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      const two = () => { const [a, b] = [...this.ptrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; };
      st.addEventListener('pointerdown', (e) => {
        if (this.app.state !== 'workshop' || e.target.closest('button, .ws-bar, .ws-top, .ws-city, #ws-pop, .ws-zoom, .ws-mini, .ws-kart')) return;
        RA.audio.unlock();
        e.preventDefault();
        const p = local(e);
        this.ptrs.set(e.pointerId, p);
        try { st.setPointerCapture(e.pointerId); } catch (err) { /* yok */ }
        if (this.ptrs.size === 1) {
          const pan = this.tool === 'look' || e.button === 1 || e.button === 2;
          this.gesture = { kind: pan ? 'pan' : 'draw', id: e.pointerId, x0: p.x, y0: p.y, last: p, moved: false };
          if (!pan && this.kartAcik() && !this.tasi) this.kartKapat();
          if (!pan) { const c = this.cellAt(p.x, p.y); this.drag = { id: e.pointerId, x0: p.x, y0: p.y, cells: c ? [c] : [], moved: false }; this.updatePreview(); }
        } else if (this.ptrs.size === 2) {
          // ikinci parmak: çizimi bırak, yakınlaştır/kaydır
          this.drag = null; this.prev.count = 0;
          const t = two(); this.gesture = { kind: 'pinch', d0: t.d, mid: t.m };
        }
      }, { passive: false });
      st.addEventListener('pointermove', (e) => {
        if (!this.ptrs.has(e.pointerId)) return;
        const p = local(e);
        this.ptrs.set(e.pointerId, p);
        const g = this.gesture; if (!g) return;
        if (g.kind === 'pinch' && this.ptrs.size >= 2) {
          const t = two();
          this.zoomAt(t.m.x, t.m.y, g.d0 / t.d); this.panBy(g.mid, t.m);
          g.d0 = t.d; g.mid = t.m;
        } else if (g.kind === 'pan' && e.pointerId === g.id) {
          if (Math.hypot(p.x - g.x0, p.y - g.y0) > 7) g.moved = true;
          if (g.moved) { this.panBy(g.last, p); g.last = p; }
        } else if (g.kind === 'draw' && this.drag && e.pointerId === this.drag.id) {
          if (Math.hypot(p.x - this.drag.x0, p.y - this.drag.y0) > 8) this.drag.moved = true;
          const c = this.cellAt(p.x, p.y);
          if (!c) return;
          const last = this.drag.cells[this.drag.cells.length - 1];
          if (!last || last.i !== c.i || last.j !== c.j) { this.drag.cells.push(c); this.updatePreview(); RA.titret('secim'); } // her yeni karede hafif tık
        }
      });
      const end = (e) => {
        if (!this.ptrs.has(e.pointerId)) return;
        this.ptrs.delete(e.pointerId);
        const g = this.gesture;
        const p = local(e);
        if (g && g.kind === 'draw' && this.drag && e.pointerId === this.drag.id) {
          const d = this.drag; this.drag = null;
          if (this.tool === 'lot' && e.type !== 'pointercancel') { this.prev.count = 0; const pn = !d.moved && this.pinAt(p.x, p.y); this.placeLots(pn ? [pn] : d.cells); }
          else if (!d.moved) { this.prev.count = 0; this.tapAt(p.x, p.y); }
          else if (e.type === 'pointercancel') this.prev.count = 0;
          else this.applyStroke(d.cells);
        } else if (g && g.kind === 'pan' && e.pointerId === g.id && !g.moved && e.type !== 'pointercancel') this.tapAt(p.x, p.y);
        if (!this.ptrs.size) this.gesture = null;
        else if (g && g.kind === 'pinch') this.gesture = { kind: 'none' };
      };
      st.addEventListener('pointerup', end);
      st.addEventListener('pointercancel', end);
      st.addEventListener('wheel', (e) => {
        if (this.app.state !== 'workshop') return;
        e.preventDefault();
        const p = local(e);
        this.zoomAt(p.x, p.y, Math.exp(RA.clamp(e.deltaY, -120, 120) * 0.0022));
      }, { passive: false });
      window.addEventListener('keydown', (e) => {
        if (this.app.state !== 'workshop') return;
        if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey)) { this.undo(); e.preventDefault(); return; }
        if (e.key === 'Escape') { this.app.showMenu(); return; }
        const c = { x: this.app.w / 2, y: this.app.h * 0.45 }, k = 60;
        const pan = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key];
        if (pan) { this.panBy({ x: c.x + pan[0], y: c.y + pan[1] }, c); e.preventDefault(); }
        if (e.key === '+' || e.key === '=') this.zoomAt(c.x, c.y, 0.75);
        if (e.key === '-' || e.key === '_') this.zoomAt(c.x, c.y, 1.33);
        if (e.key === '0') this.fitView();
      });
    }

    /* ---------- görünüm: yakınlaştır / kaydır ---------- */
    applyCam() {
      const v = this.view;
      this.camera.position.copy(v.t).addScaledVector(this.dir, v.d);
      this.camera.lookAt(v.t);
      this.camera.updateMatrixWorld(true);
      // gölge, görünen bölgeyi izler (büyük tahtada keskin kalsın)
      const sun = this.lights.sun, half = RA.clamp(v.d * 0.42, 9, 40);
      sun.target.position.set(v.t.x, 0, v.t.z); sun.position.set(v.t.x - 14, 26, v.t.z + 12);
      const sc = sun.shadow.camera; sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.far = 140; sc.updateProjectionMatrix();
      sun.target.updateMatrixWorld();
      if (this.world) this.world.sis(v.d);
    }
    clampView() {
      const v = this.view, f = this.fit, fa = this.fitAll || f;
      v.d = RA.clamp(v.d, f.d * 0.2, Math.max(f.d * 1.04, fa.d * 1.02));
      // hedef dünyanın içinde kalır (arayüz payı kadar kaydırılmış)
      const hw = (WS.COLS * WS.S) / 2, hd = (WS.ROWS * WS.S) / 2, oz = this.fitOz || 0;
      v.t.x = RA.clamp(v.t.x, -hw, hw);
      v.t.z = RA.clamp(v.t.z, -hd + oz, hd + oz);
    }
    zoomAt(sx, sy, factor) {
      if (!this.view) return;
      const P = RA.screenToGround(sx, sy, this.camera, this.app.w, this.app.h, 0);
      this.view.d *= factor; this.clampView(); this.applyCam();
      const Q = RA.screenToGround(sx, sy, this.camera, this.app.w, this.app.h, 0);
      if (P && Q) { this.view.t.x += P.x - Q.x; this.view.t.z += P.z - Q.z; this.clampView(); this.applyCam(); }
      this.userView = true;
    }
    panBy(a, b) {
      if (!this.view) return;
      const P = RA.screenToGround(a.x, a.y, this.camera, this.app.w, this.app.h, 0);
      const Q = RA.screenToGround(b.x, b.y, this.camera, this.app.w, this.app.h, 0);
      if (!P || !Q) return;
      this.view.t.x += P.x - Q.x; this.view.t.z += P.z - Q.z;
      this.clampView(); this.applyCam();
      this.userView = true;
    }
    fitView() { this.view = { t: this.fit.t.clone(), d: this.fit.d }; this.applyCam(); this.userView = false; }
    updatePreview() {
      const d = this.drag;
      if (!d || this.tool === 'look') { this.prev.count = 0; return; }
      const seq = this.tool === 'bolge' ? this.dikdortgen(d.cells) : this.tool === 'izgara' ? this.izgaraHatlar(d.cells).flat() : WS.strokeCells(d.cells.map((c) => ({ i: c.i, j: c.j })));
      const o = new T.Object3D();
      let n = 0;
      for (const c of seq) {
        if (!this.grid.inside(c.i, c.j) || n >= 200) continue;
        o.position.set(this.net.cx(c.i), 0.12, this.net.cz(c.j)); o.updateMatrix();
        this.prev.setMatrixAt(n++, o.matrix);
      }
      this.prev.count = n; this.prev.instanceMatrix.needsUpdate = true;
      this.prev.material.color.setHex(TOOL_COL[this.tool] || 0xffffff);
      this.prev.material.opacity = this.tool === 'erase' ? 0.5 : 0.42;
    }
    // Otopark: dokunulan boş kareyi yanındaki yola bağla (çıkmaz uç = otopark)
    placeLots(cells) {
      const before = this.anlik();
      const seen = new Set(); let n = 0, tried = 0;
      for (const c of cells) {
        const key = c.i + ',' + c.j; if (seen.has(key)) continue; seen.add(key);
        const cell = this.grid.cell(c.i, c.j);
        if (!cell || cell.pieces.length) continue;
        if (!this.world.cizilir(c.i, c.j)) { this.halkaGoster(c); this.toast(RA.t('Bu kare bulutların altında (işaretli). Bulutsuz bir kareye dokun; yeni bölgeler talep geldikçe açılır.'), true); return; }
        const tr = this.world.tur(c.i, c.j);
        if (tr === WS.A.DENIZ || tr === WS.A.NEHIR || tr === WS.A.DAG) continue;
        const pl = this.city.placeAt(c.i, c.j);
        if (pl && WS.City.TYPES[pl.type].need !== 'road') { this.toast(RA.t(WS.City.TYPES[pl.type].need === 'rail' ? '{ad} için ray gerekir.' : '{ad} için taksi yolu gerekir.', { ad: icAd(WS.City.TYPES[pl.type].name) }), true); return; }
        tried++;
        for (const d of ['S', 'N', 'E', 'W']) {
          const nb = this.grid.cell(c.i + WS.DV[d].x, c.j + WS.DV[d].z);
          if (!nb || !nb.pieces.some((q) => q.type === 'road' && q.lv === 0)) continue;
          const r = WS.applyStroke(this.grid, [{ i: c.i, j: c.j }, { i: c.i + WS.DV[d].x, j: c.j + WS.DV[d].z }], 'road', 'grade');
          if (r.ok) { n++; break; }
        }
      }
      if (n) { this.undoStack.push(before); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false; this.commit(n > 1 ? RA.t('{n} otopark eklendi.', { n }) : RA.t('Otopark eklendi: araçlar buraya park edecek, sonra buradan çıkacak.')); }
      else if (tried) { this.toast(RA.t('Otoparkı bir yolun yanındaki boş kareye koy.'), true); RA.audio.play('denied'); }
    }
    applyStroke(cells) {
      let seq = WS.strokeCells(cells.map((c) => ({ i: c.i, j: c.j })));
      this.prev.count = 0;
      if (this.tool === 'oneway') { this.tekYon(seq); return; }
      if (this.tool === 'doner') { this.donerAlan(seq); return; }
      if (this.tool === 'bolge') { this.bolgeBoya(cells); return; }
      if (this.tool === 'izgara') { this.izgaraCiz(cells); return; }
      if (this.tool === 'viyaduk') { this.viyadukYap(seq); return; } // sürüklenen alan döner kavşak olur
      if (this.tool === 'bus') return; // dokunma aracı
      if (this.tool === 'erase') {
        const before = this.anlik(), uc0 = this.ucSet();
        if (WS.eraseStroke(this.grid, seq.filter((c) => this.world.cizilir(c.i, c.j)))) { this.ucIsaretle(uc0); this.undoStack.push(before); $('ws-undo').disabled = false; this.commit(); }
        return;
      }
      // döner kavşağın üstünden geçen çizim: oyuncuyu uğraştırmadan yol halkanın iki yanında kesilir ve halkaya bağlanır
      if ((this.tool === 'road' || this.tool === 'otoyol') && !this.halkaParca && seq.some((c) => this.grid.halkaAt(c.i, c.j))) {
        const parcalar = []; let cur = [];
        for (const c of seq) { if (this.grid.inside(c.i, c.j) && this.grid.halkaAt(c.i, c.j)) { if (cur.length) parcalar.push(cur); cur = []; } else cur.push(c); }
        if (cur.length) parcalar.push(cur);
        const u0 = this.undoStack.length, once = this.anlik();
        this.halkaParca = true;
        try { for (const p of parcalar) if (p.length >= 2) this.applyStroke(p); } finally { this.halkaParca = false; }
        if (this.undoStack.length > u0) { this.undoStack.length = u0; this.undoStack.push(once); }
        if (this.halkaBagla()) this.rebuild();
        this.save(); this.toast(RA.t('Yol döner kavşağa bağlandı: araçlar halkadan dolaşıp karşıya geçer.'));
        return;
      }
      // bulutlu bölgeye ve denize çizilmez
      const red = (msg, yer) => { if (yer) this.halkaGoster(yer); this.toast(RA.t(msg), true); RA.audio.play('denied'); };
      const A = WS.A, W0 = this.world;
      for (const c of seq) {
        if (!this.grid.inside(c.i, c.j)) continue;
        if (!W0.cizilir(c.i, c.j)) return red('Yol bulutların altından geçemez: işaretli kareden öteye çizilmez. Bulutsuz yerden dolaş; yeni bölgeler talep geldikçe açılır.', c);
        if (W0.tur(c.i, c.j) === A.DENIZ) return red('Denize yol yapılamaz. Liman kıyıda kurulur, gemiler kendisi gelir.');
        if (this.grid.halkaIc(c.i, c.j)) return red('Döner kavşağın adasından yol geçmez. Yolu kenarına kadar çiz; kendiliğinden bağlanır.', c);
        if (this.tool === 'runway' && (W0.tur(c.i, c.j) === A.NEHIR || W0.tur(c.i, c.j) === A.DAG)) return red('Pist düz arazide olmalı: ovayı kullan.');
      }
      // talep kareleri: hat talebin karesinde biter (çıkmaz uç = bina girişi); başka tür hat oraya giremez
      let cut = seq;
      for (let k = 0; k < seq.length; k++) {
        const pl = this.city.placeAt(seq[k].i, seq[k].j); if (!pl) continue;
        const t = WS.City.TYPES[pl.type];
        if (pl.conn) { this.toast(RA.t('{ad} zaten bağlı; tek girişi var. Yolu yanından geçir.', { ad: icAd(t.name) }), true); RA.audio.play('denied'); return; }
        if (t.need !== (this.tool === 'otoyol' ? 'road' : this.tool)) { this.toast(RA.t('Bu kare {ad} için ayrıldı: {nasil}', { ad: icAd(t.name), nasil: RA.t(WS.City.HOW[t.need]) }), true); RA.audio.play('denied'); return; }
        if (k > 0) { cut = seq.slice(0, k + 1); break; }
      }
      seq = cut;
      const before = this.anlik();
      const g2 = this.grid.clone();
      let r = null;
      if (this.tool === 'otoyol' && this.style === 'grade') {
        // otoyol kesintisiz olsun: kestiği yolların üstünden köprüyle geçmeyi dene; olmazsa kavşakla bağlanır
        const g4 = this.grid.clone(), r4 = WS.applyStroke(g4, seq, 'road', 'bridge');
        if (r4.ok) { r = r4; g2.cells = g4.cells; g2.halkalar = g4.halkalar; }
      }
      if (!r) r = WS.applyStroke(g2, seq, this.tool === 'otoyol' ? 'road' : this.tool, this.style);
      if (r.ok && this.tool === 'otoyol') { for (const c of seq) { const cl = g2.cell(c.i, c.j); if (cl) for (const p of cl.pieces) if (p.type === 'road' && (cl.pieces.length === 1 || p.lv !== 0)) p.hw = 1; } if (!r.info) r.info = RA.t('Otoyol çizildi: araçlar burada çok daha hızlı gider.'); }
      if (!r.ok) { if (r.msg) { this.toast(r.msg, true); RA.audio.play('denied'); } return; }
      // nehrin üstünde yalnızca düz köprü, dağın içinde yalnızca tünel (kavşak ve çıkmaz yok)
      for (const c of seq) {
        if (!g2.inside(c.i, c.j)) continue;
        const a = W0.tur(c.i, c.j); if (a !== A.NEHIR && a !== A.DAG) continue;
        const ps = g2.cell(c.i, c.j).pieces;
        const tek = ps.length === 1 && ps[0].lv === 0 && WS.portCount(ps[0].m) === 2;
        if (a === A.NEHIR && !(tek && WS.isStraight(ps[0].m))) return red('Nehrin üstüne yalnızca düz köprü kurulur: nehri dik ve düz geç.');
        if (a === A.DAG && !tek) return red('Dağın içinden yalnızca tünel geçer: dağda kavşak ya da çıkmaz yol olmaz.');
      }
      const uc0 = this.ucSet();
      this.grid.cells = g2.cells; this.grid.halkalar = g2.halkalar; // ızgara nesnesi aynı kalır (başka yerler ona bakıyor olabilir)
      if (this.tool === 'road' || this.tool === 'otoyol') this.ucIsaretle(uc0); // biten yol ucu otopark olmaz (otopark, Otopark aracıyla konur)
      const suK = seq.some((c) => W0.tur(c.i, c.j) === A.NEHIR), dagK = seq.some((c) => W0.tur(c.i, c.j) === A.DAG);
      if (suK) this.city.gorev.ozel.kopru = true;
      if (dagK) this.city.gorev.ozel.tunel = true;
      if (!r.info && (suK || dagK)) r.info = RA.t(suK && dagK ? 'Nehrin üstüne köprü, dağın içine tünel yapıldı.' : suK ? 'Nehrin üstüne köprü yapıldı.' : 'Dağın içine tünel açıldı.');
      this.undoStack.push(before); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false;
      this.commit(r.info);
    }
    // tek yön: sürüklenen yönde; tek kareye dokununca yön döner (iki yönlü → bir yön → öbür yön → iki yönlü)
    tekYon(seq) {
      const yon = (a, b) => (b.i > a.i ? 'E' : b.i < a.i ? 'W' : b.j > a.j ? 'S' : 'N');
      const before = this.anlik(); let n = 0;
      seq.forEach((c, k) => {
        const cl = this.grid.cell(c.i, c.j); if (!cl || !this.world.acikMi(c.i, c.j)) return;
        const p = cl.pieces.find((q) => q.type === 'road'); if (!p || WS.portCount(p.m) !== 2) return;
        const ps = WS.ports(p.m);
        let ow = null;
        if (seq.length === 1) ow = !p.ow ? ps[0] : p.ow === ps[0] ? ps[1] : null;
        else if (k > 0) { const din = yon(c, seq[k - 1]); ow = ps.includes(din) ? ps.find((d) => d !== din) : null; }
        if (seq.length > 1 && !ow && k < seq.length - 1) { const d = yon(c, seq[k + 1]); ow = ps.includes(d) ? d : null; }
        if (seq.length > 1 && !ow) return;
        if (ow) p.ow = ow; else delete p.ow; n++;
      });
      if (!n) { this.toast(RA.t('Tek yön için iki kollu bir yolun üstünde sürükle.'), true); RA.audio.play('denied'); return; }
      this.undoStack.push(before); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false;
      this.commit(RA.t('Tek yön: araçlar yalnızca ok yönünde gider. Yola yeniden dokununca yön değişir.'));
    }
    // tek kollu zemin yolu olan kareler (çizimden önce): sonradan oluşan çıkmaz uçlar otopark sayılmasın diye
    ucSet() { const s = new Set(); this.grid.each((c, i, j) => { if (c.pieces.length === 1 && c.pieces[0].type === 'road' && c.pieces[0].lv === 0 && WS.portCount(c.pieces[0].m) === 1) s.add(i + ',' + j); }); return s; }
    // döner kavşağın kenarında biten yol halkaya bağlanır (yolu kenara kadar çizmek yeter)
    halkaBagla() {
      const g = this.grid, BIT = WS.BIT, DV = WS.DV, OPP = WS.OPP; let n = 0;
      for (const h of g.halkalar || []) {
        const ic = (i, j) => i >= h.i0 && j >= h.j0 && i < h.i0 + h.n && j < h.j0 + h.n;
        for (const q of WS.halkaHucre(h)) for (const d of WS.DIRS) {
          const ni = q.i + DV[d].x, nj = q.j + DV[d].z; if (ic(ni, nj)) continue;
          const c = g.cell(ni, nj), p = c && c.pieces.length === 1 ? c.pieces[0] : null;
          if (!p || p.type !== 'road' || p.lv !== 0 || p.isk || p.m & BIT[OPP[d]] || WS.portCount(p.m) !== 1 || this.city.placeAt(ni, nj)) continue;
          const dis = WS.ports(p.m)[0]; if (dis !== d) continue; // yalnızca halkaya doğru gelen (dışarıdan uzanan) çıkmaz uç
          p.m |= BIT[OPP[d]]; delete p.cu; g.cell(q.i, q.j).pieces[0].m |= BIT[d]; n++;
        }
      }
      if (n) WS.normalize(g);
      return n;
    }
    ucIsaretle(once) {
      this.halkaBagla();
      this.grid.each((c, i, j) => {
        const p = c.pieces.length === 1 ? c.pieces[0] : null;
        if (!p || p.type !== 'road' || p.lv !== 0 || WS.portCount(p.m) !== 1 || p.isk || p.on || p.cu || once.has(i + ',' + j) || this.city.placeAt(i, j)) return;
        p.cu = 1;
      });
    }
    // n×n alana büyük döner kavşak kur: alandaki yollar kalkar, dışarıdan alana değen her yol halkaya bağlanır
    halkaKur(i0, j0, n) {
      const g = this.grid, W = this.world, A = WS.A, BIT = WS.BIT, DV = WS.DV, OPP = WS.OPP;
      const kutu = []; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) kutu.push({ i: i0 + a, j: j0 + b });
      for (const q of kutu) {
        if (q.i < 1 || q.j < 1 || q.i > g.cols - 2 || q.j > g.rows - 2) return { ok: false, neden: 'Döner kavşak haritanın kenarına sığmıyor.', yer: q };
        if (!W.acikMi(q.i, q.j)) return { ok: false, neden: 'Bu alan bulutların altında. Döner kavşağı açık bölgeye kur.', yer: q };
        const t = W.tur(q.i, q.j); if (t === A.DENIZ || t === A.NEHIR || t === A.DAG) return { ok: false, neden: 'Döner kavşak düz arazide kurulur: suya ve dağa olmaz.', yer: q };
        if (g.halkaAt(q.i, q.j)) return { ok: false, neden: 'Burada zaten bir döner kavşak var.', yer: q };
        if (g.cell(q.i, q.j).pieces.some((p) => p.type !== 'road' || p.lv !== 0 || p.isk)) return { ok: false, neden: 'Bu alanda ray, köprü ya da alt geçit var. Döner kavşak yolların üstüne ya da boş araziye kurulur.', yer: q };
      }
      const H = WS.halkaHucre({ i0, j0, n }), ic = (i, j) => i >= i0 && j >= j0 && i < i0 + n && j < j0 + n;
      const ky = this.binaKaydir(kutu, ic, 'Bu alandaki binayı kaydıracak boş yer yok. Döner kavşağı biraz daha açık bir yere kur.'); if (!ky.ok) return ky; const tasinan = ky.tasinan;
      let kol = 0;
      const mask = H.map((q) => { let m = BIT[q.I] | BIT[q.O]; for (const d of WS.DIRS) { const ni = q.i + DV[d].x, nj = q.j + DV[d].z; if (ic(ni, nj)) continue; const c = g.cell(ni, nj); if (c && c.pieces.some((p) => p.type === 'road' && p.lv === 0 && (p.m & BIT[OPP[d]]))) { m |= BIT[d]; kol++; } } return m; });
      for (const q of kutu) g.cell(q.i, q.j).pieces = [];
      H.forEach((q, x) => { g.cell(q.i, q.j).pieces = [{ type: 'road', m: mask[x], lv: 0, rd: 1 }]; });
      g.halkalar.push({ i0, j0, n }); WS.normalize(g);
      return { ok: true, kol, tasinan: tasinan.length };
    }
    // alandaki binalar yol açar: her biri en yakın uygun boş kareye (tercihen yol kenarına) kayar ve yanındaki yola bağlanır
    binaKaydir(kutu, ic, neden) {
      const g = this.grid, DV = WS.DV;
      const tasinan = [], dolu = new Set();
      for (const q of kutu) {
        const pl = this.city.placeAt(q.i, q.j); if (!pl) continue;
        let en = null, eb = 1e9;
        for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) {
          const ni = q.i + a, nj = q.j + b; if (ic(ni, nj) || dolu.has(ni + ',' + nj) || !this.city.yerUygun(pl, ni, nj).ok) continue;
          const yolda = WS.DIRS.some((d) => { const mi = ni + DV[d].x, mj = nj + DV[d].z; if (ic(mi, mj)) return false; const c = g.cell(mi, mj); return c && c.pieces.some((p) => p.type === 'road' && p.lv === 0 && !p.rd); });
          const pu = Math.abs(a) + Math.abs(b) + (yolda || WS.City.TYPES[pl.type].need !== 'road' ? 0 : 3);
          if (pu < eb) { eb = pu; en = { i: ni, j: nj, yolda }; }
        }
        if (!en) return { ok: false, neden: neden, yer: q };
        dolu.add(en.i + ',' + en.j); tasinan.push({ pl, en });
      }
      for (const { pl, en } of tasinan) {
        this.city.tasi(pl, en.i, en.j);
        if (en.yolda && WS.City.TYPES[pl.type].need === 'road') for (const d of WS.DIRS) { const mi = en.i + DV[d].x, mj = en.j + DV[d].z; if (ic(mi, mj)) continue; const c = g.cell(mi, mj); if (c && c.pieces.some((p) => p.type === 'road' && p.lv === 0 && !p.rd) && WS.applyStroke(g, [{ i: en.i, j: en.j }, { i: mi, j: mj }], 'road', 'grade').ok) break; }
      }
      return { ok: true, tasinan };
    }
    // Viyadük: düz çizginin ortası havada (lv 1), iki ucu rampa ve yol; altındaki düz yol/ray/nehir üstünden geçer, binalar yana kayar
    viyadukYap(seq0) {
      const g = this.grid, W = this.world, A = WS.A, BIT = WS.BIT, DV = WS.DV, OPP = WS.OPP;
      const seq = seq0.filter((c) => g.inside(c.i, c.j)), red = (m, yer) => { if (yer) this.halkaGoster(yer); this.toast(RA.t(m), true); RA.audio.play('denied'); };
      const n = seq.length;
      if (n < 5) return red('Viyadük en az 5 kare uzunluğunda düz bir çizgi olmalı.');
      const duzI = seq.every((c) => c.i === seq[0].i), duzJ = seq.every((c) => c.j === seq[0].j);
      if (!duzI && !duzJ) return red('Viyadük düz bir çizgi olmalı: yatay ya da dikey sürükle.');
      const ax = duzI ? 'NS' : 'EW', M = ax === 'NS' ? BIT.N | BIT.S : BIT.E | BIT.W, d = WS.DIRS.find((x) => seq[0].i + DV[x].x === seq[1].i && seq[0].j + DV[x].z === seq[1].j);
      const ic = (i, j) => seq.some((c) => c.i === i && c.j === j);
      for (let k = 0; k < n; k++) {
        const c = seq[k], cl = g.cell(c.i, c.j), t = W.tur(c.i, c.j), ust = k >= 2 && k <= n - 3;
        if (!W.acikMi(c.i, c.j)) return red('Viyadük bulutların altından geçemez.', c);
        if (g.halkaAt(c.i, c.j)) return red('Viyadük döner kavşağın üstünden geçemez.', c);
        if (t === A.DENIZ || t === A.DAG || (!ust && t === A.NEHIR)) return red('Viyadüğün ayakları denize ya da dağa, rampaları nehre konmaz.', c);
        if (ust) { if (cl.pieces.length > 1 || (cl.pieces.length === 1 && (cl.pieces[0].lv !== 0 || !WS.isStraight(cl.pieces[0].m) || WS.axisOf(cl.pieces[0].m) === ax || cl.pieces[0].type === 'runway' || cl.pieces[0].type === 'taxi'))) return red('Viyadük düz bir yolun ya da rayın dik üstünden geçer; kavşağın ya da başka bir köprünün üstünden geçmez.', c); }
        else if (k === 1 || k === n - 2) { if (cl.pieces.length && !(cl.pieces.length === 1 && cl.pieces[0].type === 'road' && cl.pieces[0].lv === 0 && WS.axisOf(cl.pieces[0].m) === ax)) return red('Viyadüğün rampası boş bir kareye ya da aynı yöndeki düz yola iner.', c); }
        else if (cl.pieces.some((p) => p.type !== 'road' || p.lv !== 0)) return red('Viyadüğün ucu bir yola ya da boş kareye bağlanmalı.', c);
      }
      const before = this.anlik(), uc0 = this.ucSet();
      const ky = this.binaKaydir(seq, ic, 'Viyadüğün yolundaki binayı kaydıracak boş yer yok. Viyadüğü biraz kaydır.'); if (!ky.ok) return red(ky.neden, ky.yer);
      for (let k = 0; k < n; k++) {
        const c = seq[k], cl = g.cell(c.i, c.j);
        if (k >= 2 && k <= n - 3) cl.pieces.push({ type: 'road', m: M, lv: 1 });
        else if (k === 1 || k === n - 2) cl.pieces = [{ type: 'road', m: M, lv: 0 }];
        else { const yon = k === 0 ? d : OPP[d], p = cl.pieces.find((q) => q.type === 'road' && q.lv === 0); if (p) { p.m |= BIT[yon]; delete p.cu; } else cl.pieces = [{ type: 'road', m: BIT[yon], lv: 0, cu: 1 }]; }
      }
      WS.normalize(g);
      const ok = seq.slice(2, n - 2).every((c) => g.cell(c.i, c.j).pieces.some((p) => p.lv === 1));
      if (!ok) { this.geriYukle(before); this.rebuild(); return red('Viyadük buraya kurulamadı: rampaların önünde düz yol gerekir.'); }
      this.ucIsaretle(uc0);
      this.undoStack.push(before); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false;
      this.city.gorev.ozel.kopru = true;
      this.commit(RA.t('Viyadük kuruldu: yol {n} kare boyunca havadan geçiyor.', { n: n - 4 }) + (ky.tasinan.length ? ' ' + RA.t('Yolundaki {n} bina yana kaydırıldı ve yola bağlandı.', { n: ky.tasinan.length }) : ''));
    }
    // sürüklenen hücrelerin kutusu (bölge, ızgara)
    kutuOf(cells) { const ic = cells.filter((c) => this.grid.inside(c.i, c.j)); if (!ic.length) return null; return { i0: Math.min(...ic.map((c) => c.i)), j0: Math.min(...ic.map((c) => c.j)), i1: Math.max(...ic.map((c) => c.i)), j1: Math.max(...ic.map((c) => c.j)) }; }
    dikdortgen(cells) { const b = this.kutuOf(cells), out = []; if (!b) return out; for (let j = b.j0; j <= b.j1; j++) for (let i = b.i0; i <= b.i1; i++) out.push({ i, j }); return out; }
    // Bölge boyama: dikdörtgendeki açık, düz ve boş kareler seçilen bölge olur (ya da bölgesi silinir)
    bolgeBoya(cells) {
      const z = this.bolgeTur || 'k', W = this.world, A = WS.A, before = this.anlik(); let n = 0, kapali = 0;
      for (const c of this.dikdortgen(cells)) {
        const k = c.i + ',' + c.j;
        if (z === 'sil') { if (this.city.bolge.delete(k)) n++; continue; }
        if (!W.acikMi(c.i, c.j)) { kapali++; continue; }
        const t = W.tur(c.i, c.j); if (t === A.DENIZ || t === A.NEHIR || t === A.DAG) continue;
        const cl = this.grid.cell(c.i, c.j); if (cl.pieces.length || this.grid.halkaAt(c.i, c.j)) continue;
        if (this.city.bolge.get(k) !== z) { this.city.bolge.set(k, z); n++; }
      }
      if (!n) { this.toast(RA.t(kapali ? 'Bölge yalnızca bulutsuz, düz ve boş karelere boyanır.' : z === 'sil' ? 'Burada silinecek bölge yok.' : 'Bu karelerde zaten bu bölge var ya da yol/su var.'), true); return; }
      this.undoStack.push(before); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false;
      this.city.rebuildVisuals(this.net); this.saveCity(); this.miniKirli = true; RA.audio.play('tap');
      this.toast(z === 'sil' ? RA.t('{n} karenin bölgesi kaldırıldı.', { n }) : RA.t({ k: '{n} kare konut bölgesi oldu. Mahalleler buraya gelir; yolu bölgenin kenarına götür.', i: '{n} kare iş bölgesi oldu. Fabrika ve ofisler buraya gelir; yolu bölgenin kenarına götür.', t: '{n} kare ticaret bölgesi oldu. AVM ve stadyum buraya gelir; yolu bölgenin kenarına götür.' }[z], { n }));
    }
    // Sokak ızgarası: dikdörtgenin kenarlarına ve içine her üç karede bir sokak (aralarda ikişer karelik arsa sıraları)
    izgaraHatlar(cells) {
      const b = this.kutuOf(cells); if (!b) return [];
      const sira = (a0, a1) => { const L = []; for (let a = a0; a <= a1; a += 3) L.push(a); if (L[L.length - 1] !== a1) { if (a1 - L[L.length - 1] >= 2) L.push(a1); else L[L.length - 1] = a1; } return L; };
      const out = [];
      for (const i of sira(b.i0, b.i1)) { const s = []; for (let j = b.j0; j <= b.j1; j++) s.push({ i, j }); out.push(s); }
      for (const j of sira(b.j0, b.j1)) { const s = []; for (let i = b.i0; i <= b.i1; i++) s.push({ i, j }); out.push(s); }
      return out;
    }
    izgaraCiz(cells) {
      const b = this.kutuOf(cells), W = this.world, A = WS.A, g = this.grid;
      if (!b || b.i1 - b.i0 < 3 || b.j1 - b.j0 < 3) { this.toast(RA.t('Izgara için en az 4×4 karelik bir alan sürükle.'), true); RA.audio.play('denied'); return; }
      if (b.i1 - b.i0 > 20 || b.j1 - b.j0 > 20) { this.toast(RA.t('Izgara en çok 21×21 kare olabilir; daha küçük bir alan sürükle.'), true); RA.audio.play('denied'); return; }
      // sokak geçemeyen kareler: bulut, deniz, nehir, dağ, bina, döner kavşak, pist ve taksi yolu (sokak oralarda kesilir)
      const gecer = (i, j) => { if (!W.cizilir(i, j)) return false; const t = W.tur(i, j); if (t === A.DENIZ || t === A.NEHIR || t === A.DAG) return false; if (this.city.placeAt(i, j) || g.halkaAt(i, j)) return false; const cl = g.cell(i, j); return !cl.pieces.some((p) => p.type === 'runway' || p.type === 'taxi' || p.lv !== 0); };
      const before = this.anlik(), uc0 = this.ucSet(); let n = 0;
      for (const hat of this.izgaraHatlar(cells)) {
        let par = [];
        const bitir = () => { if (par.length >= 2) { const g2 = g.clone(); if (WS.applyStroke(g2, par, 'road', 'grade').ok) { g.cells = g2.cells; g.halkalar = g2.halkalar; n++; } } par = []; };
        for (const c of hat) { if (gecer(c.i, c.j)) par.push(c); else bitir(); }
        bitir();
      }
      if (!n) { this.toast(RA.t('Burada sokak çizilecek yer yok: bulutsuz, düz ve boş bir alan seç.'), true); RA.audio.play('denied'); return; }
      this.ucIsaretle(uc0);
      this.undoStack.push(before); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false;
      this.commit(RA.t('Sokak ızgarası çizildi ({n} sokak). Arsalara bölge boyarsan talepler oraya gelir.', { n }));
    }
    // otoyolun (lv 1) altından yol geçen kare mi? Bağlantı yollarının hücreleri ve kurulu olup olmadığı
    otoyolKoprusu(c) {
      const g = this.grid, cl = g.cell(c.i, c.j); if (!cl) return null;
      const ust = cl.pieces.find((p) => p.type === 'road' && p.lv === 1 && p.hw), alt = cl.pieces.find((p) => p.type === 'road' && p.lv === 0);
      if (!ust || !alt) return null;
      const DV = WS.DV, OPP = WS.OPP, ax = WS.axisOf(ust.m); if (!ax) return null;
      const dA = ax === 'NS' ? 'S' : 'E', dB = ax === 'NS' ? 'E' : 'S', at = (k, d, n) => ({ i: k.i + DV[d].x * n, j: k.j + DV[d].z * n });
      const yollar = [[dB, dA], [OPP[dB], OPP[dA]]].map(([b, a]) => { const S = at(c, b, 1); return { S, C1: at(S, a, 1), C2: at(S, a, 2), H: at(c, a, 2), a, b }; });
      const tek = (k) => { const q = g.cell(k.i, k.j); return q && q.pieces.length === 1 ? q.pieces[0] : null; };
      const bagli = yollar.some((y) => { const h = tek(y.H); return h && h.hw === 2 && (h.m & WS.BIT[y.b]); });
      return { yollar, bagli, tek };
    }
    // Otoyola bağla: köprünün iki yanında, çapraz köşelerde birer bağlantı yolu (yan yol → otoyol); otoyol kavşağında yan yol yol verir
    rampaYap(c) {
      const K = this.otoyolKoprusu(c); if (!K) return false;
      const g = this.grid, W = this.world, A = WS.A, red = (m, yer) => { if (yer) this.halkaGoster(yer); this.toast(RA.t(m), true); RA.audio.play('denied'); return false; };
      if (K.bagli) return red('Bu köprüde bağlantı yolları zaten var.');
      const uygun = [], neden = [];
      for (const y of K.yollar) {
        const s = K.tek(y.S), h = K.tek(y.H);
        if (!s || s.type !== 'road' || s.lv !== 0 || s.rd) { neden.push(['Köprünün yanındaki yol düz olmalı.', y.S]); continue; }
        if (!h || h.type !== 'road' || h.lv !== 0 || !h.hw || WS.portCount(h.m) !== 2 || h.rd) { neden.push(['Bağlantı için köprünün iki kare ötesinde düz otoyol gerekir.', y.H]); continue; }
        const bos = [y.C1, y.C2].every((q) => { const cl = g.cell(q.i, q.j); if (!cl || !W.acikMi(q.i, q.j) || g.halkaAt(q.i, q.j)) return false; const t = W.tur(q.i, q.j); return t !== A.DENIZ && t !== A.NEHIR && t !== A.DAG && !cl.pieces.length; });
        if (!bos) { neden.push(['Bağlantı yolu için köprünün çaprazında iki boş kare gerekir.', y.C1]); continue; }
        uygun.push(y);
      }
      if (!uygun.length) return red(neden[0][0], neden[0][1]);
      const before = this.anlik(), uc0 = this.ucSet();
      const hucre = [].concat(...uygun.map((y) => [y.C1, y.C2])), icinde = (i, j) => hucre.some((q) => q.i === i && q.j === j);
      const ky = this.binaKaydir(hucre, icinde, 'Bağlantı yolundaki binayı kaydıracak boş yer yok.'); if (!ky.ok) return red(ky.neden, ky.yer);
      const g2 = g.clone(); let n = 0;
      for (const y of uygun) { const r = WS.applyStroke(g2, [y.S, y.C1, y.C2, y.H], 'road', 'grade'); if (r.ok) { n++; const h = g2.cell(y.H.i, y.H.j).pieces.find((p) => p.lv === 0); if (h) h.hw = 2; for (const q of [y.C1, y.C2]) for (const p of g2.cell(q.i, q.j).pieces) delete p.hw; } }
      if (!n) { this.geriYukle(before); this.rebuild(); return red('Bağlantı yolu kurulamadı.'); }
      g.cells = g2.cells; g.halkalar = g2.halkalar; WS.normalize(g);
      this.ucIsaretle(uc0);
      this.undoStack.push(before); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false;
      this.commit(RA.t('Otoyol bağlantısı kuruldu: {n} bağlantı yolu. Yan yoldan gelenler otoyola yandan katılır, otoyoldan inenler yan yola geçer.', { n }) + (ky.tasinan.length ? ' ' + RA.t('Yolundaki {n} bina yana kaydırıldı ve yola bağlandı.', { n: ky.tasinan.length }) : ''));
      return true;
    }
    // kur + geri al + bildirim
    halkaYap(i0, j0, n) {
      const before = this.anlik(), uc0 = this.ucSet();
      const r = this.halkaKur(i0, j0, n);
      if (!r.ok) return r;
      this.ucIsaretle(uc0);
      this.undoStack.push(before); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false;
      this.commit(RA.t(r.kol ? 'Büyük döner kavşak kuruldu: {n} yol bağlandı. Araçlar adanın çevresinde döner, ışık yok.' : 'Büyük döner kavşak kuruldu. Şimdi yolları kenarına kadar çiz; değen her yol bağlanır.', { n: r.kol }) + (r.tasinan ? ' ' + RA.t('Alandaki {n} bina yana kaydırıldı ve yola bağlandı.', { n: r.tasinan }) : ''));
      return r;
    }
    // Döner aracıyla sürüklenen alan: 2×2 ya da 3×3 büyük döner kavşak (tek kare: ortası o kare olan 3×3)
    donerAlan(seq) {
      const ic = seq.filter((c) => this.grid.inside(c.i, c.j)); if (!ic.length) return;
      const i0 = Math.min(...ic.map((c) => c.i)), j0 = Math.min(...ic.map((c) => c.j)), w = Math.max(...ic.map((c) => c.i)) - i0 + 1, h = Math.max(...ic.map((c) => c.j)) - j0 + 1;
      if (w === 1 && h === 1) return this.donerYap(ic[0]);
      const n = Math.max(w, h) >= 3 ? 3 : 2;
      const r = this.halkaYap(i0, j0, n);
      if (!r.ok) { if (r.yer) this.halkaGoster(r.yer); this.toast(RA.t(r.neden), true); RA.audio.play('denied'); }
    }
    halkaKaldir(h) {
      const before = this.anlik(), uc0 = this.ucSet();
      WS.eraseStroke(this.grid, [{ i: h.i0, j: h.j0 }]); this.ucIsaretle(uc0);
      this.undoStack.push(before); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false;
      this.commit(RA.t('Döner kavşak kaldırıldı.'));
    }
    // 2×2 döner kavşak yeniden dört ışıklı kavşak olur (yollar kalır)
    halkaIsikli(h) {
      this.pushUndo();
      this.grid.halkalar = this.grid.halkalar.filter((x) => x !== h);
      for (const q of WS.halkaHucre(h)) for (const p of this.grid.cell(q.i, q.j).pieces) { delete p.rd; delete p.hk; }
      WS.normalize(this.grid);
      this.commit(RA.t('Kavşaklar yeniden ışıklı.'));
    }
    halkaTasiBasla(h) {
      this.setTool('look');
      this.kart({ tur: 'talep', baslik: RA.t('Döner kavşak: yeni yerini seç'), metin: RA.t('Döner kavşağın ortası olacak kareye dokun. Yeni yerinde kenarına değen yollar bağlanır.') });
      this.tasi = { halka: h };
    }
    halkaTasi(c) {
      const h = this.tasi && this.tasi.halka; if (!h) return false;
      this.kartKapat();
      const before = this.anlik(), uc0 = this.ucSet();
      WS.eraseStroke(this.grid, [{ i: h.i0, j: h.j0 }]);
      const r = this.halkaKur(h.n === 3 ? c.i - 1 : c.i, h.n === 3 ? c.j - 1 : c.j, h.n);
      if (!r.ok) { this.geriYukle(before); this.rebuild(); if (r.yer) this.halkaGoster(r.yer); this.toast(RA.t(r.neden), true); RA.audio.play('denied'); return false; }
      this.ucIsaretle(uc0);
      this.undoStack.push(before); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false;
      this.commit(RA.t('Döner kavşak taşındı. Eski yerindeki yol uçlarını istersen yeniden bağla.'));
      return true;
    }
    // Döner kavşak: dokunulan kare ortası olan büyük (3×3) döner kavşak; yan yana dört kavşakta 2×2.
    // Yer yoksa ve dokunulan yer bir kavşaksa tek karelik döner kavşak olur (kucuk=true: yalnızca tek karelik).
    donerYap(c, kucuk) {
      const cl = this.grid.cell(c.i, c.j), p = cl && cl.pieces.length === 1 ? cl.pieces[0] : null;
      if (this.grid.halkaAt(c.i, c.j)) { const o = this.kartBilgi(c); if (o) this.kart(o); return; }
      if (!kucuk && !(p && p.rd)) {
        const ob = this.kavsakObegi(c);
        const adaylar = (ob ? [[ob[0].i, ob[0].j, 2]] : []).concat([[c.i - 1, c.j - 1, 3], [c.i - 1, c.j - 1, 2], [c.i, c.j - 1, 2], [c.i - 1, c.j, 2], [c.i, c.j, 2]]);
        let r = null;
        for (const [i0, j0, n] of adaylar) { r = this.halkaYap(i0, j0, n); if (r.ok) return; if (!r.ilk) r.ilk = r; }
        const r0 = this.halkaYap(...adaylar[ob ? 1 : 0]); // ilk denemenin nedeni (büyük kavşağın) gösterilir
        if (r0.yer) this.halkaGoster(r0.yer); this.toast(RA.t(r0.neden), true); RA.audio.play('denied'); return;
      }
      if (cl && !cl.pieces.length) return this.hazirKoy(c, 'doner'); // boş kare: yolsuz küçük döner kavşak
      if (p && p.rd && p.on) { this.toast(RA.t('Yolları buraya doğru çiz: üç kol bağlanınca döner kavşak çalışmaya başlar.')); return; }
      if (!p || p.type !== 'road' || p.lv !== 0 || WS.portCount(p.m) < 3) { this.toast(RA.t('Döner kavşak için bir kavşağa ya da boş bir kareye dokun.'), true); RA.audio.play('denied'); return; }
      this.pushUndo();
      if (p.rd) delete p.rd; else p.rd = 1;
      this.commit(RA.t(p.rd ? 'Döner kavşak: ışıklar kalktı, araçlar adanın çevresinden döner ve boşluk bulunca girer.' : 'Kavşak yeniden ışıklı.'));
    }
    // dokunulan kavşak 2×2 bir kavşak öbeğinin parçasıysa (dördü de zemin kavşağı ve birbirine bağlı) o dört kare
    kavsakObegi(c) {
      const g = this.grid, ROL = [[0, 0, 'E', 'S'], [0, 1, 'N', 'E'], [1, 1, 'W', 'N'], [1, 0, 'S', 'W']];
      for (const [oi, oj] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
        const i0 = c.i + oi, j0 = c.j + oj;
        if (ROL.every(([a, b, I, O]) => { const cl = g.cell(i0 + a, j0 + b), p = cl && cl.pieces.length === 1 ? cl.pieces[0] : null; if (!p || p.type !== 'road' || p.lv !== 0 || p.on) return false; const ps = WS.ports(p.m); return ps.length >= 3 && ps.includes(I) && ps.includes(O); })) return ROL.map(([a, b]) => ({ i: i0 + a, j: j0 + b }));
      }
      return null;
    }
    // otobüs hattı: durakları sırayla seç; başka araç seçince hat kurulur
    durakEkle(c) {
      const key = c.i + ',' + c.j;
      if (!this.sim.lots.has(key)) { this.toast(RA.t('Durak bir otopark ya da yola bağlı bir yer olmalı.'), true); RA.audio.play('denied'); return; }
      const H = this.hatDuzen; if (!H) return;
      if (H.duraklar.includes(key)) { H.duraklar.splice(H.duraklar.indexOf(key), 1); this.toast(RA.t('Durak kaldırıldı.')); }
      else { if (H.duraklar.length >= 6) { this.toast(RA.t('Bir hatta en çok 6 durak olur.'), true); return; } H.duraklar.push(key); this.toast(RA.t('Durak {n} eklendi. Bir durak daha seç ya da hattı bitirmek için başka bir araca geç.', { n: H.duraklar.length })); }
      RA.audio.play('tap'); this.city.rebuildVisuals(this.net);
    }
    hatBitir() {
      const H = this.hatDuzen; this.hatDuzen = null;
      if (!H || !H.duraklar.length) { this.city.rebuildVisuals(this.net); return false; }
      if (H.duraklar.length < 2) { this.toast(RA.t('Hat için en az iki durak gerekir.'), true); this.city.rebuildVisuals(this.net); return true; }
      this.city.hatlar = (this.city.hatlar || []).concat([{ duraklar: H.duraklar, renk: H.renk }]).slice(-4);
      this.city.rebuildVisuals(this.net); this.saveCity();
      this.toast(RA.t('Otobüs hattı kuruldu: {n} durak. Otobüsler duraklar arasında gidip gelir; bu yerlerden daha az araba çıkar.', { n: H.duraklar.length }));
      RA.audio.play('clear');
      return true;
    }
    // feribot iskelesi: kıyıdaki yol karesinin denize bakan yanına rıhtım
    iskeleYap(c) {
      const W = this.world, A = WS.A, cl = this.grid.cell(c.i, c.j), p = cl && cl.pieces.length === 1 ? cl.pieces[0] : null;
      if (p && p.isk) { this.pushUndo(); p.m &= ~WS.BIT[p.isk]; delete p.isk; WS.normalize(this.grid); this.commit(RA.t('İskele kaldırıldı.')); return; }
      if (!W.acikMi(c.i, c.j)) { this.toast(RA.t('Burası henüz bulutların altında. Şehir büyüyünce açılır.'), true); RA.audio.play('denied'); return; }
      const denize = ['E', 'S', 'N', 'W'].find((d) => {
        const dv = WS.DV[d];
        for (let q = 1; q <= 60; q++) { const a = W.tur(c.i + dv.x * q, c.j + dv.z * q); if (a === -1) return q > 1; if (a !== A.DENIZ) return false; }
        return true;
      });
      if (!denize) { this.toast(RA.t('İskele, açık denize bakan kıyıdaki bir yol karesine kurulur.'), true); RA.audio.play('denied'); return; }
      if (!p || p.type !== 'road' || p.lv !== 0) { this.toast(RA.t('Önce yolu kıyıdaki bu kareye kadar çiz, sonra yeniden dokun.'), true); RA.audio.play('denied'); return; }
      if (this.city.placeAt(c.i, c.j)) { this.toast(RA.t('Bu kare bir yerin girişi. İskeleyi kıyıda boş bir yol ucuna kur.'), true); RA.audio.play('denied'); return; }
      let n = 0; this.grid.each((q) => q.pieces.forEach((r) => { if (r.isk) n++; }));
      if (n >= 3) { this.toast(RA.t('Bir şehirde en çok 3 iskele olur.'), true); RA.audio.play('denied'); return; }
      this.pushUndo();
      p.isk = denize; p.m |= WS.BIT[denize];
      this.city.gorev.ozel.feribot = 1;
      this.commit(RA.t('Feribot iskelesi kuruldu: feribot yanaşınca araç indirir, bekleyen araçları alıp götürür.'));
    }
    // metro: istasyonları sırayla seç; başka araç seçince hat kurulur
    istasyonEkle(c) {
      const key = c.i + ',' + c.j;
      if (!this.sim.lots.has(key)) { this.toast(RA.t('İstasyon bir otopark ya da yola bağlı bir yer olmalı.'), true); RA.audio.play('denied'); return; }
      const H = this.metroDuzen; if (!H) return;
      if (H.duraklar.includes(key)) { H.duraklar.splice(H.duraklar.indexOf(key), 1); this.toast(RA.t('İstasyon kaldırıldı.')); }
      else { if (H.duraklar.length >= 6) { this.toast(RA.t('Bir metro hattında en çok 6 istasyon olur.'), true); return; } H.duraklar.push(key); this.toast(RA.t('İstasyon {n} eklendi. Bir istasyon daha seç ya da hattı bitirmek için başka bir araca geç.', { n: H.duraklar.length })); }
      RA.audio.play('tap'); this.city.rebuildVisuals(this.net);
    }
    metroBitir() {
      const H = this.metroDuzen; this.metroDuzen = null;
      if (!H || !H.duraklar.length) return false;
      if (H.duraklar.length < 2) { this.toast(RA.t('Metro hattı için en az iki istasyon gerekir.'), true); return true; }
      this.city.metrolar = (this.city.metrolar || []).concat([{ duraklar: H.duraklar, renk: H.renk }]).slice(-3);
      this.saveCity();
      this.toast(RA.t('Metro hattı açıldı: {n} istasyon. Tren yerin altından gider; bu yerlerden çıkan araba yarıya iner.', { n: H.duraklar.length }));
      RA.audio.play('clear');
      return true;
    }
    tapAt(x, y) {
      const sim = this.sim, w = this.app.w, h = this.app.h;
      if (this.tasi) { const ct = this.cellAt(x, y); if (ct && this.grid.inside(ct.i, ct.j)) { if (this.tasi.halka) this.halkaTasi(ct); else this.tasiYap(ct); } return; }
      if (this.tool === 'otoyol') { // Otoyol aracıyla yola dokunmak: o yol (kavşaktan kavşağa) doğrudan otoyol olur
        const c0 = this.cellAt(x, y), cl0 = c0 && this.grid.cell(c0.i, c0.j), p0 = cl0 && cl0.pieces.find((q) => q.type === 'road' && !q.rd);
        if (p0 && this.otoyolKoprusu(c0)) { this.rampaYap(c0); return; } // köprüyle geçilen yola dokunmak: bağlantı yolları
        if (p0) { this.otoyolYap(c0, p0); return; }
        this.toast(RA.t('Otoyol: bir yola dokun, o yol otoyola döner. Yeni otoyol için sürükle.')); return;
      }
      if (this.tool === 'bolge') { const c0 = this.cellAt(x, y); if (c0 && this.grid.inside(c0.i, c0.j)) this.bolgeBoya([c0]); return; }
      if (this.tool === 'izgara') { this.toast(RA.t('Izgara: bir dikdörtgen sürükle; içine düzenli sokaklar çizilir (her üç karede bir sokak). Planlı bir mahalle için en kolay yol.')); return; }
      if (this.tool === 'doner' || this.tool === 'bus' || this.tool === 'oneway' || this.tool === 'feribot' || this.tool === 'metro') {
        const c0 = this.cellAt(x, y); if (!c0 || !this.grid.inside(c0.i, c0.j)) return;
        if (this.tool === 'doner') this.donerYap(c0); else if (this.tool === 'bus') this.durakEkle(c0); else if (this.tool === 'feribot') this.iskeleYap(c0); else if (this.tool === 'metro') this.istasyonEkle(c0); else this.tekYon([c0]);
        return;
      }
      // uçak: kule yapay zekâdayken de dokununca izin verilebilir
      let best = null, bd = 46;
      for (const p of sim.planes) {
        const q = RA.project(new T.Vector3(p.x, (p.gy || 0) + p.alt + 0.25, p.z), this.camera, w, h);
        const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = p; }
      }
      if (best) {
        const r = sim.tapPlane(best);
        if (r === 'ok') { RA.audio.play('select'); this.toast(RA.t('{kod} için izin verildi.', { kod: best.code })); }
        else if (r === 'busy') { RA.audio.play('denied'); this.toast(RA.t('Pist dolu: uçak bekliyor.'), true); }
        else if (sim.ai) this.toast(RA.t('{kod}: kule (yapay zekâ) sıraya aldı.', { kod: best.code }));
        return;
      }
      const c = this.pinAt(x, y) || this.cellAt(x, y);
      if (!c || !this.grid.inside(c.i, c.j)) { this.kartKapat(); return; }
      const cell = this.grid.cell(c.i, c.j);
      // yapay zekâ kapalıyken kavşağa ya da makasa dokunmak doğrudan çevirir (hızlı elle yönetim)
      const J = sim.jc.get(c.i + ',' + c.j + ',0');
      if (J && !sim.ai) { sim.tapJunction(J); RA.audio.play('light'); return; }
      const k = cell.pieces.findIndex((p) => p.type === 'rail' && WS.portCount(p.m) >= 3);
      if (k >= 0 && !sim.ai) { sim.tapSwitch(c.i, c.j, k); RA.audio.play('switch'); this.toast(RA.t('Makas çevrildi.')); return; }
      if (!this.world.acikMi(c.i, c.j)) { this.kartKapat(); const ch = this.world.chunk(c.i, c.j); this.toast(RA.t('{bolge}: bulutların altında. Şehre talep geldikçe yeni bölgeler açılır.', { bolge: RA.t(this.world.ad(ch.cx, ch.cz)) })); return; }
      // dokunulan şeyin kartı: ne olduğu ve ne yapılabileceği
      const o = this.kartBilgi(c);
      if (o) { this.kart(o); RA.audio.play('tap'); } else this.kartKapat();
    }

    /* ---------- bilgi kartı: dokunulan şeyin ne olduğu ve ne yapılabileceği (üstte, düğmeli) ---------- */
    kart(o) {
      const el = $('ws-kart'); if (!el) return false;
      el.dataset.tur = o.tur || 'bilgi';
      el.querySelector('b').textContent = o.baslik || '';
      el.querySelector('p').textContent = o.metin || '';
      const kutu = el.querySelector('.dugmeler'); kutu.textContent = '';
      const no = (this.kartNo = (this.kartNo || 0) + 1);
      (o.dugmeler || []).forEach((d, n) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = d.ad;
        if (d.ana != null ? d.ana : n === 0) b.className = 'ana';
        b.addEventListener('click', () => { RA.audio.play('tap'); d.yap(); if (this.kartNo === no) this.kartKapat(); }); // düğme yeni kart açmadıysa kapanır
        kutu.appendChild(b);
      });
      if (!this.kartBagli) { this.kartBagli = true; el.querySelector('.kapat').addEventListener('click', () => this.kartKapat()); }
      el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
      this.halkaGoster(o.yer || null);
      clearTimeout(this.kartT); if (o.sure) this.kartT = setTimeout(() => { if (this.kartNo === no) this.kartKapat(); }, o.sure);
      this.miniGoster();
      return true;
    }
    kartAcik() { const el = $('ws-kart'); return !!el && !el.hidden; }
    kartKapat() {
      const el = $('ws-kart'); if (el) el.hidden = true;
      clearTimeout(this.kartT); this.tasi = null; this.halkaGoster(null);
      if (this.mini) this.miniGoster();
    }
    // kartın anlattığı kareyi beyaz bir halka gösterir
    halkaGoster(yer) {
      if (!yer) { if (this.halka) this.halka.visible = false; return; }
      if (!this.halka) {
        this.halka = new T.Mesh(new T.RingGeometry(0.98, 1.22, 44), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false }));
        this.halka.rotation.x = -Math.PI / 2; this.halka.renderOrder = 16; this.scene.add(this.halka);
      }
      this.halka.position.set(this.net.cx(yer.i), 0.12, this.net.cz(yer.j)); this.halka.visible = true;
    }
    bak(c) { this.view.t.set(this.net.cx(c.i), 0, this.net.cz(c.j) + 1.5); this.view.d = Math.min(this.view.d, this.fit.d * 0.34); this.clampView(); this.applyCam(); this.userView = true; }
    bekleyenSay(c) { let n = 0; for (const a of this.sim.cars) { if (a.fade || a.v > 0.3) continue; const m = a.plan[0], v = a.mv; if ((m && !m.exit && m.i === c.i && m.j === c.j) || (v && v.i === c.i && v.j === c.j)) n++; } return n; }
    // bir karenin kartı (yoksa null)
    kartBilgi(c) {
      const g = this.grid, cell = g.cell(c.i, c.j), city = this.city, sim = this.sim, key = c.i + ',' + c.j, yer = { i: c.i, j: c.j }, t = (s, o) => RA.t(s, o);
      const pl = city.placeAt(c.i, c.j);
      if (pl) return this.kartYerBilgi(pl);
      const hk = g.halkaAt(c.i, c.j);
      if (hk) return { baslik: t('Büyük döner kavşak'), metin: t('Araçlar adanın çevresinde tek yönde döner; ışık yoktur. Kenarına değen her yol bağlanır.'), dugmeler: [{ ad: t('Taşı'), yap: () => this.halkaTasiBasla(hk) }].concat(hk.n === 2 ? [{ ad: t('Işıklı kavşağa çevir'), yap: () => this.halkaIsikli(hk), ana: false }] : []).concat([{ ad: t('Kaldır'), yap: () => this.halkaKaldir(hk), ana: false }]) };
      const cu = cell.pieces.length === 1 && cell.pieces[0].cu ? cell.pieces[0] : null;
      if (cu) return { baslik: t('Çıkmaz yol'), metin: t('Yol burada bitiyor. Uzatmak için buradan çizmeye devam et. Araçlar buraya park etsin istersen otopark yap.'), dugmeler: [{ ad: t('Otopark yap'), yap: () => { this.pushUndo(); delete cu.cu; this.commit(t('Otopark eklendi: araçlar buraya park edecek, sonra buradan çıkacak.')); } }] };
      const hz = this.hazirBul(c);
      if (hz) return { baslik: t(hz.lv > 0 ? 'Hazır köprü' : 'Hazır alt geçit'), metin: t('Henüz yola bağlı değil. İki ucuna yol çiz; altından ya da üstünden geçecek yolu ortadaki kareden dik geçir.'), dugmeler: [{ ad: t('Çevir'), yap: () => this.hazirCevir(hz) }, { ad: t('Kaldır'), yap: () => this.hazirKaldir(hz), ana: false }], yer };
      const ok0 = this.otoyolKoprusu(c);
      if (ok0) return { baslik: t('Otoyol köprüsü'), metin: ok0.bagli ? t('Otoyol bu yolun üstünden geçiyor; bağlantı yolları kurulu. Yan yoldan gelenler otoyola yandan katılır.') : t('Otoyol bu yolun üstünden geçiyor ama aralarında bağlantı yok. "Otoyola bağla" iki yana bağlantı yolu kurar; yoldaki binalar yana kayar.'), dugmeler: ok0.bagli ? [] : [{ ad: t('Otoyola bağla'), yap: () => this.rampaYap(c) }] };
      const yol = cell.pieces.find((p) => p.type === 'road' && p.lv === 0), ray = cell.pieces.find((p) => p.type === 'rail');
      const sikisik = city.jams.find((e) => e.i === c.i && e.j === c.j);
      if (yol && yol.rd) {
        const dug = [];
        if (yol.on && !yol.m) dug.push({ ad: t('Kaldır'), yap: () => { this.pushUndo(); cell.pieces = []; this.commit(t('Döner kavşak kaldırıldı.')); } });
        else { dug.push({ ad: t('Işıklı kavşağa çevir'), yap: () => this.donerYap(c), ana: false }); if (yol.m === 15) dug.push({ ad: t('Köprüyle ayır'), yap: () => this.kavsakAyir(c, 1) }); }
        return { tur: sikisik ? 'uyari' : 'bilgi', baslik: t(this.net && this.net.blokOf(c.i, c.j) ? 'Büyük döner kavşak' : 'Döner kavşak'), metin: yol.on ? t('Yolları buraya doğru çiz: üç kol bağlanınca döner kavşak çalışmaya başlar.') : sikisik ? t('Burada {n} araç bekliyor. Döner kavşak da yetmiyorsa köprüyle ayır ya da trafiği dağıtacak yeni bir yol aç.', { n: sikisik.n }) : t('Araçlar adanın çevresinden döner; içerideki araca yol verip boşluk bulunca girer.'), dugmeler: dug, yer };
      }
      if (yol && cell.pieces.length === 1 && WS.portCount(yol.m) >= 3) {
        const Jk = sim.jc.get(key + ',0'), n = sikisik ? sikisik.n : this.bekleyenSay(c), dug = [];
        if (Jk) dug.push({ ad: t('Işığı değiştir'), yap: () => { sim.elleIsik(Jk); RA.audio.play('light'); this.toast(t('Işık değişti: 12 saniye senin dediğin yanar, sonra yapay zekâ devralır.')); } });
        dug.push({ ad: t('Döner kavşak yap'), yap: () => this.donerYap(c), ana: !!sikisik || !Jk });
        if (yol.m === 15) dug.push({ ad: t('Köprüyle ayır'), yap: () => this.kavsakAyir(c, 1), ana: false }, { ad: t('Alt geçitle ayır'), yap: () => this.kavsakAyir(c, -1), ana: false });
        return { tur: sikisik ? 'uyari' : 'bilgi', baslik: t(Jk ? 'Işıklı kavşak' : 'Kavşak'), metin: sikisik ? t('Burada {n} araç bekliyor. Döner kavşak ışık beklemeyi kaldırır; köprü ya da alt geçit iki yolu birbirinden ayırır (o zaman burada dönüş olmaz).', { n }) : n > 0 ? t('{n} araç geçmeyi bekliyor. Işıkları yapay zekâ trafiğe göre değiştiriyor; istersen sen değiştir.', { n }) : t('Şu an bekleyen araç yok. Işıkları yapay zekâ trafiğe göre değiştiriyor.'), dugmeler: dug, yer };
      }
      if (yol && ray && ray.lv === 0) return { tur: sikisik ? 'uyari' : 'bilgi', baslik: t('Hemzemin geçit'), metin: sikisik ? t('Tren geçerken {n} araç bekliyor. Yolu rayın üstünden köprüyle geçirirsen araçlar hiç beklemez.', { n: sikisik.n }) : t('Tren geçerken bariyer iner, araçlar bekler. Yolu köprüyle geçirirsen beklemezler.'), dugmeler: [{ ad: t('Yolu köprüyle geçir'), yap: () => this.gecitAyir(c) }], yer };
      const mk = cell.pieces.findIndex((p) => p.type === 'rail' && WS.portCount(p.m) >= 3);
      if (mk >= 0) return { baslik: t('Makas'), metin: t('Trenleri yapay zekâ boş hatta yönlendirir. Çevirirsen bir dakika senin dediğin yöne giderler.'), dugmeler: [{ ad: t('Makası çevir'), yap: () => { sim.tapSwitch(c.i, c.j, mk); cell.pieces[mk].elleT = sim.t + 60; RA.audio.play('switch'); this.toast(t('Makas çevrildi.')); } }], yer };
      if (yol && yol.isk) return { baslik: t('Feribot iskelesi'), metin: t('Feribot yanaşınca araç indirir, rampada bekleyenleri alır. Şimdiye kadar {n} araç taşıdı.', { n: sim.stats.feribot || 0 }), dugmeler: [], yer };
      const L = sim.lots.get(key);
      if (L && !L.place) return { baslik: t('Otopark'), metin: t('Yolun bittiği yerde otopark olur. İçeride {a}/{b} araç var.', { a: L.count, b: L.cap }), dugmeler: [], yer };
      const herYol = cell.pieces.find((p) => p.type === 'road');
      if (herYol && WS.portCount(herYol.m) === 2) {
        const sn = Math.round(this.bekle.get(key) || 0);
        return { tur: sn >= 6 ? 'uyari' : 'bilgi', baslik: t(herYol.hw ? 'Otoyol' : herYol.ow ? 'Tek yönlü yol' : herYol.lv > 0 ? 'Köprü' : herYol.lv < 0 ? 'Alt geçit' : 'Yol'), metin: sn >= 3 ? t('Araçlar bu karede son bir dakikada {sn} sn bekledi. Sorun çoğu zaman öndeki kavşaktadır: ona dokun. Otoyol yaparsan araçlar burada 1,6 kat hızlı gider.', { sn }) : t('Trafik burada akıyor.'), dugmeler: [{ ad: t(herYol.hw ? 'Normal yola çevir' : 'Otoyol yap'), yap: () => this.otoyolYap(c, herYol), ana: sn >= 3 }, { ad: t('Tek yön aracı'), yap: () => this.setTool('oneway'), ana: false }], yer };
      }
      if (cell.pieces.length) return null;
      if (this.tool !== 'look') return null;
      const a = this.world.tur(c.i, c.j), A = WS.A;
      if (a === A.DENIZ || a === A.NEHIR || a === A.DAG) return null;
      return { baslik: t('Boş arazi'), metin: t('Yol çizmek için aşağıdan Yol aracını seç. Buraya yol olmadan da döner kavşak, köprü ya da alt geçit koyabilirsin; yolları sonra ona bağlarsın.'), dugmeler: [{ ad: t('Döner kavşak koy'), yap: () => this.hazirKoy(c, 'doner'), ana: false }, { ad: t('Köprü koy'), yap: () => this.hazirKoy(c, 'kopru'), ana: false }, { ad: t('Alt geçit koy'), yap: () => this.hazirKoy(c, 'altgecit'), ana: false }], yer };
    }
    // talep ya da bağlı yer kartı
    kartYerBilgi(p) {
      const T0 = WS.City.TYPES[p.type], yer = { i: p.i, j: p.j }, t = (s, o) => RA.t(s, o);
      const tasi = { ad: t('Yerini değiştir'), yap: () => this.tasiBasla(p), ana: false };
      if (!p.conn) {
        const arac = T0.need === 'road' ? ['road', 'Yol aracını seç'] : T0.need === 'rail' ? ['rail', 'Ray aracını seç'] : ['taxi', 'Taksi yolu aracını seç'];
        return { tur: 'talep', baslik: t(T0.ask), metin: t(WS.City.HOW[T0.need]) + (p.age > 45 ? ' ' + t('Uzun süredir bekliyor; memnuniyet düşüyor.') : ''), dugmeler: [{ ad: t(arac[1]), yap: () => this.setTool(arac[0]) }, tasi], yer };
      }
      const L = this.sim.lots.get(p.i + ',' + p.j), bits = [];
      if (T0.res) bits.push(t('{n} kişi yaşıyor', { n: num(Math.round(T0.res * p.grow)) }));
      if (T0.jobs) bits.push(t('{n} kişi çalışıyor', { n: num(Math.round(T0.jobs * p.grow)) }));
      bits.push(t('büyüme %{n}', { n: Math.round(p.grow * 100) }));
      if (L) bits.push(t('içeride {a}/{b} araç', { a: L.count, b: L.cap }));
      if (p.type === 'mahalle' && this.city.garYakin(p)) bits.push(t('gara yakın: bir kısmı trenle gidiyor'));
      const ek = p.yangin > 0 ? t('Yangın var! İtfaiye yola çıkmış olmalı; yolu açık tut.') : p.grow >= 1 ? t('Tam büyüdü.') : this.city.mood >= 45 ? t('Memnuniyet yüksek kaldıkça büyür.') : t('Trafik sıkışık olduğu için büyümüyor.');
      return { tur: p.yangin > 0 ? 'uyari' : 'bilgi', baslik: t(T0.name), metin: bits.join(' · ') + '. ' + ek, dugmeler: [tasi], yer };
    }
    // danışman: sıkışan yerde ne yapılabileceğini düğmeleriyle önerir
    danisman(e) {
      if (this.kartAcik() || this.balonAcik() || this.tool !== 'look' || this.gorevPanelAcik || this.sehirlerAcik || (this.rehber != null && this.rehber < 9)) return false;
      const c = { i: e.i, j: e.j }, o = this.kartBilgi(c); if (!o) return false;
      o.tur = 'oneri'; o.baslik = RA.t('Danışman') + ': ' + o.baslik; o.sure = 16000;
      o.dugmeler = [{ ad: RA.t('Göster'), yap: () => { this.bak(c); const o2 = this.kartBilgi(c); if (o2) this.kart(o2); }, ana: false }].concat(o.dugmeler);
      RA.audio.play('point');
      return this.kart(o);
    }
    // aynı yolun dokunulan kareden iki yana, kavşağa ya da uca kadar olan parçaları
    yolParcasi(c, p0) {
      const g = this.grid, out = [], gor = new Set();
      const yuru = (i, j, p) => { const k = i + ',' + j + ',' + p.lv; if (gor.has(k) || out.length >= 80) return; gor.add(k); out.push(p); for (const d of WS.ports(p.m)) { const m = WS.mate(g, i, j, d, 'road'); if (m && WS.portCount(m.p.m) === 2) yuru(m.i, m.j, m.p); } };
      yuru(c.i, c.j, p0); return out;
    }
    otoyolYap(c, p0) {
      const L = this.yolParcasi(c, p0), ac = !p0.hw;
      // otoyol yan yolların katıldığı üç kollu kavşaklardan düz devam eder (yan yol otoyola yandan katılır)
      if (WS.portCount(p0.m) === 2) {
        const g = this.grid, gor = new Set(L), kav = this.otoKav = [];
        const yuru = (i, j, d) => {
          for (let n = 0; n < 80; n++) {
            const mt = WS.mate(g, i, j, d, 'road'); if (!mt || mt.p.lv !== 0 || mt.p.rd || g.cell(mt.i, mt.j).pieces.length !== 1) return;
            const ps = WS.ports(mt.p.m), gel = WS.OPP[d];
            if (ps.length === 2) { if (!gor.has(mt.p)) { gor.add(mt.p); L.push(mt.p); } d = ps.find((x) => x !== gel); }
            else if (ps.length === 3 && ps.includes(d)) { if (!gor.has(mt.p)) { gor.add(mt.p); kav.push(mt.p); } } // kavşaktan düz geç: otoyol kavşağı (yan yol katılır)
            else return;
            i = mt.i; j = mt.j;
          }
        };
        for (const d of WS.ports(p0.m)) yuru(c.i, c.j, d);
      }
      this.pushUndo();
      for (const p of L) { if (ac) p.hw = 1; else delete p.hw; }
      for (const p of this.otoKav || []) { if (ac) p.hw = 2; else delete p.hw; } this.otoKav = null;
      this.commit(ac ? RA.t('Otoyol oldu: bu yolun {n} karesinde araçlar 1,6 kat hızlı gider.', { n: L.length }) : RA.t('Yol yeniden normal yol.'));
    }
    // dört kollu kavşağı köprüyle (lv 1) ya da alt geçitle (lv -1) ayır
    kavsakAyir(c, lv) {
      const p = this.grid.cell(c.i, c.j).pieces[0], B = WS.BIT, M = { NS: B.N | B.S, EW: B.E | B.W };
      if (!p || p.type !== 'road' || this.grid.halkaAt(c.i, c.j)) { this.toast(RA.t('Köprüyle ya da alt geçitle ayırmak için dört kollu bir kavşağa dokun.'), true); RA.audio.play('denied'); return false; }
      const dene = (ust) => {
        const g3 = this.grid.clone();
        g3.cell(c.i, c.j).pieces = [{ type: 'road', m: M[ust === 'EW' ? 'NS' : 'EW'], lv: 0, hw: p.hw }, { type: 'road', m: M[ust], lv, hw: p.hw }];
        let ok = true; g3.each((cc, i, j) => cc.pieces.forEach((q) => { if (q.lv !== 0 && !WS.elevatedOk(g3, i, j, q)) ok = false; }));
        return ok ? g3 : null;
      };
      const g3 = dene('EW') || dene('NS');
      if (!g3) { this.toast(RA.t('Burası ayrılamıyor: kavşağın karşılıklı iki yanında düz, kavşaksız birer yol karesi gerekir. Döner kavşağı dene.'), true); RA.audio.play('denied'); return false; }
      this.pushUndo(); WS.normalize(g3); this.grid.cells = g3.cells; this.grid.halkalar = g3.halkalar;
      this.commit(RA.t(lv > 0 ? 'Kavşak köprüyle ayrıldı: iki yol artık birbirini beklemiyor. Burada dönüş yok; araçlar başka kavşaktan döner.' : 'Kavşak alt geçitle ayrıldı: iki yol artık birbirini beklemiyor. Burada dönüş yok; araçlar başka kavşaktan döner.'));
      return true;
    }
    // hemzemin geçit: yol rayın üstünden köprüyle geçer
    gecitAyir(c) {
      const g3 = this.grid.clone(), yol = g3.cell(c.i, c.j).pieces.find((q) => q.type === 'road');
      if (yol) yol.lv = 1;
      let ok = !!yol; g3.each((cc, i, j) => cc.pieces.forEach((q) => { if (q.lv !== 0 && !WS.elevatedOk(g3, i, j, q)) ok = false; }));
      if (!ok) { this.toast(RA.t('Köprü için geçidin iki yanında düz, kavşaksız birer yol karesi gerekir.'), true); RA.audio.play('denied'); return false; }
      this.pushUndo(); WS.normalize(g3); this.grid.cells = g3.cells; this.grid.halkalar = g3.halkalar;
      this.commit(RA.t('Yol rayın üstünden köprüyle geçti: araçlar artık treni beklemiyor.'));
      return true;
    }
    /* ---------- yol olmadan döner kavşak, köprü, alt geçit: önce yapı konur, yollar sonra ona bağlanır ---------- */
    hazirKoy(c, tur, eksen) {
      const g = this.grid, W = this.world, A = WS.A, B = WS.BIT;
      const bos = (i, j) => { const cl = g.cell(i, j); if (!cl || cl.pieces.length || !W.acikMi(i, j) || this.city.placeAt(i, j)) return false; const a = W.tur(i, j); return a !== A.DENIZ && a !== A.NEHIR && a !== A.DAG; };
      const red = (m) => { this.toast(RA.t(m), true); RA.audio.play('denied'); return false; };
      if (tur === 'doner') {
        if (!bos(c.i, c.j)) return red('Döner kavşak boş, düz bir kareye konur.');
        this.pushUndo(); g.cell(c.i, c.j).pieces.push({ type: 'road', m: 0, lv: 0, rd: 1, on: 1 });
        this.commit(RA.t('Döner kavşak kondu. Şimdi yolları ona doğru çiz: üç kol bağlanınca çalışmaya başlar.'));
        return true;
      }
      const sira = (ax) => [-1, 0, 1].map((k) => ({ i: c.i + (ax === 'EW' ? k : 0), j: c.j + (ax === 'EW' ? 0 : k) }));
      const ax = (eksen ? [eksen] : ['EW', 'NS']).find((a) => sira(a).every((q) => bos(q.i, q.j)));
      if (!ax) return red('Köprü ve alt geçit için yan yana üç boş, düz kare gerekir.');
      const m = ax === 'EW' ? B.E | B.W : B.N | B.S, H = sira(ax), lv = tur === 'kopru' ? 1 : -1;
      this.pushUndo();
      g.cell(H[0].i, H[0].j).pieces.push({ type: 'road', m, lv: 0, on: 1 });
      g.cell(H[1].i, H[1].j).pieces.push({ type: 'road', m, lv });
      g.cell(H[2].i, H[2].j).pieces.push({ type: 'road', m, lv: 0, on: 1 });
      this.commit(RA.t(lv > 0 ? 'Köprü kondu. İki ucuna yol bağla; altından geçecek yolu ortadaki kareden dik geçir.' : 'Alt geçit kondu. İki ucuna yol bağla; üstünden geçecek yolu ortadaki kareden dik geçir.'));
      return true;
    }
    // dokunulan kare, henüz yola bağlanmamış hazır bir köprü ya da alt geçidin parçası mı?
    hazirBul(c) {
      const g = this.grid, tek = (i, j) => { const cl = g.cell(i, j); return cl && cl.pieces.length === 1 ? cl.pieces[0] : null; };
      const p = tek(c.i, c.j); if (!p || p.type !== 'road' || p.rd) return null;
      let d = null;
      if (p.lv !== 0) d = c;
      else if (p.on) for (const y of WS.ports(p.m)) { const v = WS.DV[y], q = tek(c.i + v.x, c.j + v.z); if (q && q.lv !== 0) d = { i: c.i + v.x, j: c.j + v.z }; }
      if (!d) return null;
      const dp = tek(d.i, d.j), ax = WS.axisOf(dp.m); if (!ax) return null;
      const H = [-1, 0, 1].map((k) => ({ i: d.i + (ax === 'EW' ? k : 0), j: d.j + (ax === 'EW' ? 0 : k) }));
      const r0 = tek(H[0].i, H[0].j), r2 = tek(H[2].i, H[2].j);
      if (!r0 || !r2 || !r0.on || !r2.on) return null; // bir ucu bağlandıysa artık sıradan köprü
      return { H, ax, lv: dp.lv };
    }
    hazirKaldir(hz, sessiz) { if (!sessiz) this.pushUndo(); for (const q of hz.H) this.grid.cell(q.i, q.j).pieces = []; if (!sessiz) this.commit(RA.t(hz.lv > 0 ? 'Köprü kaldırıldı.' : 'Alt geçit kaldırıldı.')); }
    hazirCevir(hz) {
      const once = this.anlik(), orta = hz.H[1];
      this.hazirKaldir(hz, true);
      const g = this.grid, W = this.world, A = WS.A, ax = hz.ax === 'EW' ? 'NS' : 'EW';
      const H = [-1, 0, 1].map((k) => ({ i: orta.i + (ax === 'EW' ? k : 0), j: orta.j + (ax === 'EW' ? 0 : k) }));
      const bos = (q) => { const cl = g.cell(q.i, q.j); if (!cl || cl.pieces.length || !W.acikMi(q.i, q.j) || this.city.placeAt(q.i, q.j)) return false; const a = W.tur(q.i, q.j); return a !== A.DENIZ && a !== A.NEHIR && a !== A.DAG; };
      if (!H.every(bos)) { this.grid.cells = WS.Grid.load(JSON.parse(once)).cells; this.toast(RA.t('Çevirmek için öbür yönde de üç boş, düz kare gerekir.'), true); RA.audio.play('denied'); return false; }
      const B = WS.BIT, m = ax === 'EW' ? B.E | B.W : B.N | B.S;
      this.undoStack.push(once); if (this.undoStack.length > 30) this.undoStack.shift(); $('ws-undo').disabled = false;
      g.cell(H[0].i, H[0].j).pieces.push({ type: 'road', m, lv: 0, on: 1 });
      g.cell(H[1].i, H[1].j).pieces.push({ type: 'road', m, lv: hz.lv });
      g.cell(H[2].i, H[2].j).pieces.push({ type: 'road', m, lv: 0, on: 1 });
      this.commit(RA.t(hz.lv > 0 ? 'Köprü çevrildi.' : 'Alt geçit çevrildi.'));
      return true;
    }
    /* ---------- yer taşıma: evin, okulun, AVM'nin yerini oyuncu seçer ---------- */
    tasiBasla(p) {
      const T0 = WS.City.TYPES[p.type], ipucu = { kiyi: 'Liman deniz kıyısında olmalı.', kum: 'Plaj kumsalda olmalı.', ova: 'Havalimanı yapıları ovada olmalı.', dag: 'Dağ oteli dağın eteğinde olmalı.' }[T0.zone];
      this.setTool('look');
      this.kart({ tur: 'talep', baslik: RA.t('{ad}: yeni yerini seç', { ad: RA.t(T0.name) }), metin: RA.t('Haritada boş bir kareye dokun.') + (ipucu ? ' ' + RA.t(ipucu) : '') + (p.conn ? ' ' + RA.t('Eski girişi kalkar; yeni yerinde yola yeniden bağlaman gerekir.') : ''), dugmeler: [{ ad: RA.t('Vazgeç'), yap: () => { this.tasi = null; }, ana: false }], yer: { i: p.i, j: p.j } });
      this.tasi = p;
    }
    tasiYap(c) {
      const p = this.tasi; if (!p) return false;
      if (c.i === p.i && c.j === p.j) { this.kartKapat(); return false; }
      const r = this.city.yerUygun(p, c.i, c.j);
      if (!r.ok) { this.toast(RA.t(r.neden), true); RA.audio.play('denied'); return false; }
      this.pushUndo();
      this.city.tasi(p, c.i, c.j);
      this.tasi = null; this.kartKapat();
      this.commit(RA.t('{ad} taşındı. Şimdi yeni yerine bağla.', { ad: RA.t(WS.City.TYPES[p.type].name) }));
      this.halkaGoster({ i: c.i, j: c.j }); clearTimeout(this.halkaT); this.halkaT = setTimeout(() => { if (!this.kartAcik()) this.halkaGoster(null); }, 2500);
      return true;
    }

    /* ---------- döngü ---------- */
    update(dt) {
      if (this.paused) return;
      for (let k = 0; k < this.hiz; k++) { this.sim.update(dt); this.city.update(dt); this.world.update(dt); this.bekleOlc(dt); }
    }
    frame(dt) {
      this.sim.visuals();
      this.city.visuals(performance.now() / 1000, this.view ? this.view.d : 60);
      this.world.havaAyarla(this.city.hava());
      this.world.mevsimAyarla(this.city.mevsim().id);
      this.yagisKatman(this.city.hava());
      this.world.frame(dt, performance.now() / 1000, this.view ? this.view.d : 60, this.view ? this.view.t : null);
      this.world.gun(this.city.saat());
      if (this.haritaAcik && (this.haritaT += dt) > 0.5) { this.haritaT = 0; this.haritaCiz(); }
      this.rehberBak(dt || 0.016);
      if (this.halka && this.halka.visible) this.halka.scale.setScalar(1 + 0.07 * Math.sin(performance.now() / 160));
      if ((this.miniT = (this.miniT || 0) - (dt || 0.016)) <= 0) { this.miniT = 0.25; this.miniGoster(); this.miniCiz(); }
      // trafik haritasını hiç açmamış oyuncuya ilk sıkışmada düğmeyi göster
      if (this.city.jams.length && !this.haritaAcik && !this.haritaBalon && !this.balonAcik() && !RA.store.get('ws.haritaGordu', false)) {
        this.haritaBalon = this.balon($('ws-harita'), RA.t('Trafik haritası'), RA.t('Araçlar sıkışmaya başladı. Bu düğmeye dokun: araçların en çok beklediği yollar kırmızı yanar.'), 'sag', { tap: () => this.haritaAc(true) });
      }
      const now = performance.now();
      if (now - this.lastStats > 500) {
        this.lastStats = now;
        const s = this.sim.stats, net = this.net, parts = [];
        if (net.list.some((x) => x.fam === 'road')) {
          const sources = this.sim.lots.size + net.entries.filter((e) => e.fam === 'road').length;
          const wait = s.waitN ? (s.waitSum / s.waitN).toFixed(1) : '';
          parts.push(sources ? RA.t('{a} yolculuk · {b} araç', { a: s.cars, b: this.sim.cars.length }) + (s.waitN ? RA.t(' · bekleme {sn} sn', { sn: RA.dil === 'en' ? wait : wait.replace('.', ',') }) : '') : RA.t('Araçlar için otopark ya da şehir dışı çıkışı ekle'));
        }
        if (net.list.some((x) => x.fam === 'rail')) parts.push(RA.t('{a} tren · {b} sefer', { a: this.sim.trains.length, b: s.trains }));
        if (net.runways.length) parts.push(RA.t('{a} iniş · {b} kalkış', { a: s.land, b: s.takeoff }));
        $('ws-stats').textContent = parts.length ? parts.join(' · ') : RA.t('Boş tahta: çizmeye başla');
        this.cityUI();
      }
    }
    // Şehir şeridi: memnuniyet, nüfus, bekleyen talep / sıkışma
    // ses ortamı: kamera denize yakınsa dalga, araçlar çoksa şehir uğultusu, uzaktan bakınca rüzgâr; gece cırcır böceği, gündüz kuş
    ortamDurum() {
      const W = this.world, v = this.view, d = v ? v.d : 60, t = v && v.t, net = this.net;
      if (!t || !net) return null;
      const yakin = RA.clamp(1 - (d - 14) / 70, 0, 1);
      const j = RA.clamp(Math.round((t.z - net.oz) / WS.S), 0, WS.ROWS - 1), i = (t.x - net.ox) / WS.S;
      const deniz = Math.max(RA.clamp(1 - (-WS.derin(i, j) - 1.5) / 9, 0, 1) * (0.4 + 0.6 * yakin), d > 70 ? 0.22 : 0);
      let n = 0; const R = 8 + d * 0.3;
      for (const c of this.sim.cars) { const p = c.g.position; if (Math.abs(p.x - t.x) < R && Math.abs(p.z - t.z) < R) n++; }
      const sehir = RA.clamp(n / 12, 0, 1) * (0.45 + 0.55 * yakin);
      const hw = W.havaW || {}, gece = W.night || 0, islak = RA.clamp((hw.yagmur || 0) + (hw.kar || 0) * 0.6, 0, 1);
      const dl = this.city.dilim ? this.city.dilim() : 'gunduz';
      const mv = this.city.mevsim ? this.city.mevsim().id : 'yaz', cir = { kis: 0, ilkbahar: 0.6, sonbahar: 0.7 }[mv], kusK = { kis: 0.2, sonbahar: 0.6, ilkbahar: 1.2 }[mv];
      return { deniz, sehir, ruzgar: RA.clamp((d - 55) / 90, 0, 0.8) + (hw.kar || 0) * 0.4 + (hw.sis || 0) * 0.15 + (mv === 'kis' ? 0.12 : 0), yagmur: hw.yagmur || 0, gece: gece * (1 - islak) * 0.9 * (cir == null ? 1 : cir), kus: RA.clamp((1 - gece) * (1 - islak) * (dl === 'sabah' ? 1 : 0.4) * (0.45 + 0.55 * yakin) * (kusK == null ? 1 : kusK), 0, 1) };
    }
    // bir sesin kameraya göre gücü (0–1)
    sesGuc(x, z) { const v = this.view; if (!v || !v.t) return 0; return RA.clamp(1 - Math.hypot(x - v.t.x, z - v.t.z) / (16 + v.d * 0.45), 0, 1); }
    cityUI() {
      const c = this.city, mood = Math.round(c.mood);
      const mb = document.querySelector('#ws [data-tool="metro"]'); if (mb) mb.classList.toggle('kilit', c.lvl < METRO_SEVIYE);
      const vb = document.querySelector('#ws [data-tool="viyaduk"]'); if (vb) vb.classList.toggle('kilit', c.lvl < VIYADUK_SEVIYE);
      const el = $('ws-mood');
      el.querySelector('b').textContent = RA.t('%{n}', { n: mood });
      el.querySelector('.meter i').style.width = mood + '%';
      el.dataset.lv = mood >= 70 ? 'ok' : mood >= 45 ? 'mid' : 'bad';
      const li = c.levelInfo(), pop = c.population();
      const pb = $('ws-popn');
      pb.querySelector('.lv b').textContent = RA.t(li.cur.name);
      pb.querySelector('.lv > span:not(.meter)').textContent = num(pop);
      pb.querySelector('.meter i').style.width = (li.next ? RA.clamp((pop - li.cur.min) / (li.next.min - li.cur.min), 0, 1) * 100 : 100) + '%';
      pb.title = li.next ? RA.t('{ad} için {n} kişi', { ad: RA.t(li.next.name), n: num(li.next.min) }) : RA.t('En büyük aşama');
      this.gorevUI(); if (this.gorevPanelAcik) this.gorevPanel(true);
      const sb = $('ws-saat'), dl = c.dilim();
      sb.querySelector('b').textContent = c.saatYazi(); sb.dataset.dl = dl;
      const hv = c.hava();
      if (sb.dataset.hava !== hv) {
        sb.dataset.hava = hv;
        const IK = { acik: '<circle cx="12" cy="12" r="4.2"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>', yagmur: '<path d="M7 15a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.5 3.5 0 0 1 17 15z"/><path d="M8 18l-1 2.5M12 18l-1 2.5M16 18l-1 2.5"/>', sis: '<path d="M4 8h16M3 12h18M5 16h14M7 20h10"/>', kar: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M10 4.5l2 1.5 2-1.5M10 19.5l2-1.5 2 1.5"/>' };
        sb.querySelector('.hv').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + IK[hv] + '</svg>';
      }
      const n = c.waiting().length, jam = c.jams.length;
      const b = $('ws-dem');
      b.dataset.st = n ? 'dem' : jam ? 'jam' : 'none';
      b.querySelector('b').textContent = n ? String(n) : jam ? String(jam) : '0';
      b.querySelector('span').textContent = n ? RA.t('{n:talep:talep}', { n }) : jam ? RA.t('{n:sıkışık:sıkışık}', { n: jam }) : RA.t('talep');
    }
    resize(w, h) {
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
      if (this.world) this.world.pikselBirim = h / 2 / Math.tan(T.MathUtils.degToRad(this.camera.fov / 2)); // 1 birim, d uzaklıkta pikselBirim / d piksel
      const top = $('ws-gorev') && $('ws-gorev').offsetHeight ? $('ws-gorev') : $('ws-city') && $('ws-city').offsetHeight ? $('ws-city') : $('ws').querySelector('.ws-top'), bar = $('ws').querySelector('.ws-bar');
      const tb = top && top.offsetHeight ? top.getBoundingClientRect().bottom - this.app.stage.getBoundingClientRect().top + 6 : 70;
      const zm = $('ws').querySelector('.ws-zoom');
      const lowTop = zm && zm.offsetHeight ? zm.getBoundingClientRect().top : bar && bar.offsetHeight ? bar.getBoundingClientRect().top : 0;
      const bb = lowTop ? this.app.stage.getBoundingClientRect().bottom - lowTop + 6 : 190;
      const tilt = T.MathUtils.degToRad(w / h > 0.75 ? 55 : 64);
      this.dir = new T.Vector3(0, Math.sin(tilt), Math.cos(tilt));
      // açık bölgelerin kutusu (açılış görünümü) ve bütün dünya (en uzak görünüm)
      // açık bölgelerin çevresinde bir kare pay: bulutlar ve komşu bölgelerin adları da görünsün
      const kutu = (bx, pay) => { const x0 = this.world.cx(bx.i0) - WS.S / 2 - pay, x1 = this.world.cx(bx.i1) + WS.S / 2 + pay, z0 = this.world.cz(bx.j0) - WS.S / 2 - pay, z1 = this.world.cz(bx.j1) + WS.S / 2 + pay; return [[x0, 0, z0], [x1, 0, z0], [x0, 0, z1], [x1, 0, z1], [(x0 + x1) / 2, 0.8, z0]]; };
      const fitOf = (pts) => { const r = RA.fitCamera(this.camera, { dir: this.dir, target: new T.Vector3(0, 0, 0), points: pts, margin: { top: tb / h, bottom: bb / h, left: 0.0, right: 0.0 } }); return { t: r.target.clone(), d: r.dist }; };
      const acik = this.world.kutu(false);
      this.fit = fitOf(kutu(acik, WS.S));
      this.fitAll = fitOf(kutu(this.world.kutu(true), 0.4));
      this.fitOz = this.fit.t.z - (this.world.cz(acik.j0) + this.world.cz(acik.j1)) / 2;
      if (!this.view || !this.userView) this.fitView();
      else { this.clampView(); this.applyCam(); }
    }
  }
  RA.Workshop = Workshop;
})();

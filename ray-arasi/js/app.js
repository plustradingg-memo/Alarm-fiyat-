/* RAY ARASI — uygulama kabuğu: oluşturucu, ana ekran ve Atölye döngüsü */
(function () {
  'use strict';
  const RA = window.RA;
  const T = THREE;
  const STEP = 1 / 60;
  const $ = (id) => document.getElementById(id);

  class App {
    constructor() {
      this.stage = $('stage');
      this.canvas = $('gl');
      this.state = 'menu';
      this.acc = 0;
      this.last = performance.now();
      this.manual = false; // testler için: gerçek zamanlı simülasyonu durdur

      this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(RA.quality.dpr);
      this.dpr = RA.quality.dpr;
      RA.maxAniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy() || 8);
      // kare ölçümü; deneme: bu açılış önceki oturumun önerdiği bir üst kalite kademesiyle başladı
      this.perf = { t: 0, n: 0, yavas: 0, hizli: 0, oneri: false, deneme: !!RA.store.get('kaliteDeneme', 0) };
      RA.store.set('kaliteDeneme', 0);
      this.renderer.outputEncoding = T.sRGBEncoding;
      this.renderer.toneMapping = T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.0;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = T.PCFSoftShadowMap;

      this.menu = new RA.Menu(this);
      this.bindUI();
      this.resize();
      window.addEventListener('resize', () => this.resize());
      window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
      // serbest atölye şehri 10 sn'de bir kaydedilir; uygulama kapanırken / arka plana geçerken de hemen kaydedilir
      this.kaydet = () => { try { if (this.ws && this.state === 'workshop') this.ws.save(); } catch (e) {} };
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.kaydet(); });
      window.addEventListener('pagehide', () => this.kaydet());
      this.showMenu();
      requestAnimationFrame((t) => this.loop(t));
    }

    bindUI() {
      this.stage.addEventListener('contextmenu', (e) => e.preventDefault());
      // son dokunuş zamanı: kare hızı oyuncu dokunurken hep tam (bkz. durgun)
      const girdi = () => { this.sonGirdi = performance.now(); };
      ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart'].forEach((t) => document.addEventListener(t, girdi, { capture: true, passive: true }));
      document.addEventListener('pointerdown', () => RA.audio.unlock(), { capture: true });
      // ses düğmesi üç durumlu: ses ve müzik → yalnız ses (müzik kapalı) → sessiz → ses ve müzik
      const sesDurum = () => (!RA.audio.enabled ? 'kapali' : RA.muzik && RA.muzik.acik ? 'hepsi' : 'ses');
      const sesGoster = (etiket) => {
        const d = sesDurum(), ad = { hepsi: 'Ses ve müzik açık', ses: 'Müzik kapalı, sesler açık', kapali: 'Ses kapalı' }[d];
        const sonraki = { hepsi: 'Müziği kapat', ses: 'Sesi kapat', kapali: 'Sesi ve müziği aç' }[d];
        document.querySelectorAll('.btn-sound').forEach((b) => { b.classList.toggle('off', d === 'kapali'); b.classList.toggle('muziksiz', d === 'ses'); b.setAttribute('aria-pressed', d === 'kapali' ? 'false' : 'true'); b.setAttribute('aria-label', RA.t(ad) + '. ' + RA.t(sonraki)); b.dataset.durum = d; });
        if (etiket) { let e = document.getElementById('ses-etiket'); if (!e) { e = document.createElement('div'); e.id = 'ses-etiket'; e.className = 'ses-etiket'; e.setAttribute('role', 'status'); document.querySelector('.menu-head').appendChild(e); } e.textContent = RA.t(ad); e.classList.remove('goster'); void e.offsetWidth; e.classList.add('goster'); }
      };
      const snd = () => {
        const d = sesDurum(); RA.audio.unlock();
        if (d === 'hepsi') RA.muzik.ayarla(false);
        else if (d === 'ses') RA.audio.setEnabled(false);
        else { RA.audio.setEnabled(true); RA.muzik.ayarla(true); }
        sesGoster(true);
        if (this.state === 'workshop' && this.ws) this.ws.toast(RA.t({ hepsi: 'Ses ve müzik açık', ses: 'Müzik kapalı, sesler açık', kapali: 'Ses kapalı' }[sesDurum()])); // atölyede: üstte bildirim
        if (RA.audio.enabled) RA.audio.play('tap');
      };
      this.sesGoster = sesGoster;
      window.addEventListener('ra-dil', () => sesGoster(false)); // dil değişince düğmenin adı da
      document.querySelectorAll('.btn-sound').forEach((b) => b.addEventListener('click', snd));
      sesGoster(false);
    }

    resize() {
      const app = $('app');
      const vh = app.clientHeight || window.innerHeight;
      const vw = app.clientWidth || window.innerWidth;
      // telefonda dikey tam ekran; tablette ve geniş pencerede (kısa kenar ≥ 560) dikey de yatay da tam ekran.
      // Yatay tutulan telefonda dikey sütun kalır ve "telefonunu çevir" notu çıkar.
      const tablet = Math.min(vw, vh) >= 560;
      const w = tablet ? vw : Math.min(vw, Math.round(vh * 0.62));
      if (w >= 600) this.stage.dataset.genis = w > vh ? 'yatay' : 'dikey'; else delete this.stage.dataset.genis;
      this.stage.style.width = w + 'px';
      this.stage.style.height = vh + 'px';
      this.w = w; this.h = vh;
      this.renderer.setSize(w, vh, false);
      this.canvas.style.width = w + 'px'; this.canvas.style.height = vh + 'px';
      if (this.ws) this.ws.resize(w, vh);
      if (this.lv) this.lv.resize(w, vh);
      this.menu.resize(w, vh);
    }

    showScreen(name) { ['menu', 'ws', 'lv'].forEach((s) => { $(s).hidden = s !== name; }); }
    showMenu() {
      this.sonGirdi = performance.now();
      if (this.lv) clearTimeout(this.lv.endT);
      if (this.kaydet) this.kaydet(); // atölyeden çıkarken şehir kaydedilir
      this.state = 'menu';
      this.showScreen('menu');
      this.stage.dataset.mode = '';
      if (this.menu) this.menu.refresh();
      if (RA.baslikSigdir) RA.baslikSigdir();
    }
    openLevel(id) {
      this.sonGirdi = performance.now();
      RA.audio.unlock();
      if (!this.lv) this.lv = new RA.LV.Game(this);
      this.state = 'level';
      this.stage.dataset.mode = 'lv';
      this.showScreen('lv');
      this.lv.resize(this.w, this.h);
      this.lv.open(id);
      this.lv.resize(this.w, this.h);
      if (RA.sayac) RA.sayac.bolum(this.lv.level);
      this.acc = 0; this.last = performance.now();
    }
    openWorkshop(domain) {
      this.sonGirdi = performance.now();
      RA.audio.unlock();
      if (!this.ws) this.ws = new RA.Workshop(this);
      this.state = 'workshop';
      this.stage.dataset.mode = 'ws';
      this.showScreen('ws');
      this.ws.resize(this.w, this.h);
      this.ws.open(domain);
      this.ws.resize(this.w, this.h);
      if (RA.sayac) RA.sayac.atolye();
      this.acc = 0; this.last = performance.now();
    }

    // testler için zamanı ileri sar
    advance(seconds) {
      const scr = this.state === 'workshop' ? this.ws : this.state === 'level' ? this.lv : null;
      if (!scr) return;
      const n = Math.round(seconds / STEP);
      for (let i = 0; i < n; i++) scr.update(STEP);
      scr.frame(0);
    }

    // Kare hızı (pil ve ısınma için): ekran 90/120/144 Hz olsa da en çok ~60 kare çizilir (simülasyon zaten 60'ta
    // ilerler). Ekranda bir şey kıpırdamıyorsa (ana ekran, duraklatılmış atölye, bölümde yol çizme aşaması) ve oyuncu
    // 2,5 sn dokunmadıysa 30 kare yeter. Dokunur dokunmaz tam hıza döner. Kareler ekranın kendi aralığına göre eşit
    // atlanır (120 Hz'de her ikinci kare), böylece akıcılık bozulmaz.
    durgun(now) {
      if (this.manual || now - (this.sonGirdi || 0) < 2500) return false;
      if (this.state === 'menu') return true;
      if (this.state === 'workshop') return !!(this.ws && this.ws.paused);
      if (this.state === 'level') return !!(this.lv && !this.lv.running);
      return false;
    }
    kareAtla(now) {
      const ham = now - (this.sonTik || now); this.sonTik = now;
      if (ham > 2 && ham < 50) this.rafAralik = this.rafAralik ? this.rafAralik * 0.9 + ham * 0.1 : ham; // ekranın yenileme aralığı (ms)
      const durgun = this.durgun(now), hedef = durgun ? 1000 / 30 : 1000 / 60;
      const n = Math.max(1, Math.floor(hedef / (this.rafAralik || 16.7) + 0.1));
      this.kareBolen = n; this.sakin = durgun;
      this.tikSay = ((this.tikSay || 0) + 1) % n;
      return this.tikSay !== 0;
    }

    loop(now) {
      requestAnimationFrame((t) => this.loop(t));
      if (this.kareAtla(now)) return; // bu kare çizilmez; geçen süre bir sonraki çizilen kareye eklenir
      let dt = (now - this.last) / 1000; this.last = now;
      if (dt < 0.1 && !this.sakin) this.olc(dt); // uzun aralar (arka plan, yükleme) ve bilerek yavaşlatılan kareler ölçülmez
      if (dt > 0.1) dt = 0.1;
      if (RA.muzik) { const ws = this.ws, lv = this.lv; RA.muzik.adim(dt, this.state === 'workshop' && ws ? { ekran: 'workshop', gece: ws.world ? ws.world.night : 0, mevsim: ws.city && ws.city.mevsim ? ws.city.mevsim().id : '' } : this.state === 'level' && lv ? { ekran: 'level', gece: lv.view && lv.view.hv && lv.view.hv.gece ? 1 : 0 } : { ekran: 'menu' }); }
      if (RA.ortam) { RA.ortam.ayarla(this.state === 'menu' ? { kus: 0.45, ruzgar: 0.12 } : this.state === 'workshop' ? this.ws.ortamDurum() : this.state === 'level' && this.lv.ortamDurum ? this.lv.ortamDurum() : null); RA.ortam.adim(dt); }
      if (this.state === 'menu') { this.renderer.toneMappingExposure = 1; this.menu.render(dt); return; }
      const scr = this.state === 'workshop' ? this.ws : this.state === 'level' ? this.lv : null;
      if (scr) {
        if (!this.manual) { this.acc += dt; let n = 0; while (this.acc >= STEP && n < 6) { scr.update(STEP); this.acc -= STEP; n++; } if (n >= 6) this.acc = 0; }
        scr.frame(dt);
        this.renderer.toneMappingExposure = (scr === this.lv && scr.view.hv && scr.view.hv.pozlama) || 1;
        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, this.w, this.h);
        RA.kaliteSahne(scr.scene);
        this.renderer.render(scr.scene, scr.camera);
      }
    }
  }

  // Kare süresi izlenir: art arda iki 2 sn'lik dilimde ortalama 1/40 sn'den uzunsa kalite bir kademe düşer ve sonraki
  // açılışlar için hatırlanır. Önce çözünürlük (3 → 2,5 → 2 → 1,5); hâlâ yetişemiyorsa ikinci kademe: gölge haritası yarı
  // boy, çözünürlük 1,25, gölgeler kapalı, en son çözünürlük 1. Güçlü telefon tam kalitede, zayıf olan akıcı kalır.
  App.prototype.olc = function (dt) {
    if (this.manual) return;
    const p = this.perf; p.t += dt; p.n++;
    if (p.t < 2) return;
    const ort = p.t / p.n; p.t = 0; p.n = 0;
    const beklenen = ((this.kareBolen || 1) * (this.rafAralik || 16.7)) / 1000; // 120 Hz ekranda bilerek atlanan kare yavaşlık sayılmaz
    p.yavas = ort > Math.max(1 / 40, beklenen * 1.5) ? p.yavas + 1 : 0;
    p.hizli = ort < beklenen * 1.15 ? p.hizli + 1 : 0;
    if (p.yavas >= 2 && this.kaliteDusur()) {
      p.yavas = 0; p.hizli = 0; p.oneri = true; // bu oturumda yükseltme önerilmez
      if (p.deneme) { p.deneme = false; RA.store.set('kaliteBekle', Date.now() + 3 * 864e5); } // denenen üst kademe yetmedi: 3 gün denenmez
    } else if (p.hizli >= 30 && !p.oneri) {
      // bir dakika boyunca tam hızda: bir üst kademe sonraki açılışta denenir (oyun ortasında gölge açıp takılma yapmaz)
      p.oneri = true;
      const ust = Date.now() > RA.store.get('kaliteBekle', 0) ? this.kaliteUstu() : null;
      if (ust) { RA.store.set('dpr', ust[0]); RA.store.set('kalite', ust[1]); RA.store.set('kaliteDeneme', 1); }
    }
  };
  // bir üst kademe [çözünürlük, kalite] (düşürme sırasının tersi); en üstteyse null
  App.prototype.kaliteUstu = function () {
    const Q = RA.quality, d = this.dpr, s = Q.seviye, e = 1e-6;
    if (s >= 2 && d < Math.min(1.25, Q.dprTam) - e) return [Math.min(1.25, Q.dprTam), 2];
    if (s >= 2) return [d, 1];
    if (d < Math.min(1.5, Q.dprTam) - e) return [Math.min(1.5, Q.dprTam), s];
    if (s >= 1) return [d, 0];
    if (d < Q.dprTam - e) return [Math.min(Q.dprTam, d + 0.5), 0];
    return null;
  };
  // bir kademe düşür; düşecek kademe kalmadıysa false
  App.prototype.kaliteDusur = function () {
    const Q = RA.quality, dpr = (v) => { this.dpr = v; this.renderer.setPixelRatio(v); this.resize(); RA.store.set('dpr', v); };
    if (this.dpr > 1.5) dpr(Math.max(1.5, this.dpr - 0.5));
    else if (Q.seviye < 1) RA.kaliteAyarla(1, true);
    else if (this.dpr > 1.25) dpr(1.25);
    else if (Q.seviye < 2) RA.kaliteAyarla(2, true);
    else if (this.dpr > 1) dpr(1);
    else return false;
    return true;
  };
  RA.App = App;
  function boot() {
    if (RA.app) return;
    try {
      RA.app = new App();
    } catch (e) {
      const f = document.getElementById('fatal');
      if (f) { f.hidden = false; f.querySelector('.res-sentence').textContent = RA.t('Bu tarayıcı WebGL çalıştıramadı. Güncel bir Chrome, Safari, Firefox veya Edge ile tekrar dene.'); }
      console.error(e);
    }
  }
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot); else boot();
})();

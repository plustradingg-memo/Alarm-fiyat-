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
      this.perf = { t: 0, n: 0, yavas: 0 };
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
      if (this.lv) clearTimeout(this.lv.endT);
      if (this.kaydet) this.kaydet(); // atölyeden çıkarken şehir kaydedilir
      this.state = 'menu';
      this.showScreen('menu');
      this.stage.dataset.mode = '';
      if (this.menu) this.menu.refresh();
      if (RA.baslikSigdir) RA.baslikSigdir();
    }
    openLevel(id) {
      RA.audio.unlock();
      if (!this.lv) this.lv = new RA.LV.Game(this);
      this.state = 'level';
      this.stage.dataset.mode = 'lv';
      this.showScreen('lv');
      this.lv.resize(this.w, this.h);
      this.lv.open(id);
      this.lv.resize(this.w, this.h);
      this.acc = 0; this.last = performance.now();
    }
    openWorkshop(domain) {
      RA.audio.unlock();
      if (!this.ws) this.ws = new RA.Workshop(this);
      this.state = 'workshop';
      this.stage.dataset.mode = 'ws';
      this.showScreen('ws');
      this.ws.resize(this.w, this.h);
      this.ws.open(domain);
      this.ws.resize(this.w, this.h);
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

    loop(now) {
      requestAnimationFrame((t) => this.loop(t));
      let dt = (now - this.last) / 1000; this.last = now;
      if (dt < 0.1) this.olc(dt); // uzun aralar (arka plan, yükleme) ölçülmez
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
        this.renderer.render(scr.scene, scr.camera);
      }
    }
  }

  // Kare süresi izlenir: art arda iki 2 sn'lik dilimde ortalama 1/40 sn'den uzunsa çözünürlük bir kademe düşer
  // (3 → 2,5 → 2 → 1,5) ve sonraki açılışlar için hatırlanır. Böylece güçlü telefon tam keskinlikte, zayıf olan akıcı kalır.
  App.prototype.olc = function (dt) {
    if (this.manual) return;
    const p = this.perf; p.t += dt; p.n++;
    if (p.t < 2) return;
    const ort = p.t / p.n; p.t = 0; p.n = 0;
    p.yavas = ort > 1 / 40 ? p.yavas + 1 : 0;
    if (p.yavas >= 2 && this.dpr > 1.5) {
      p.yavas = 0; this.dpr = Math.max(1.5, this.dpr - 0.5);
      this.renderer.setPixelRatio(this.dpr); this.resize(); RA.store.set('dpr', this.dpr);
    }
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

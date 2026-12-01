/* RAY ARASI — ses ortamı: dalga, şehir uğultusu, rüzgâr, yağmur, gece cırcır böcekleri, sabah kuşları,
 * tren ve vapur düdüğü. Hepsi WebAudio ile kodla üretilir (ses dosyası yok); ana ses düğmesine bağlıdır.
 * Ekranlar her karede RA.ortam.ayarla({...}) ile o anki ortamı (0–1) söyler; geçişler yumuşaktır. */
(function () {
  const RA = window.RA;
  const KATMAN = {
    // ad: [gürültü türü, süzgeç, frekans, Q, en yüksek ses]
    deniz: ['kahve', 'lowpass', 520, 0.6, 0.5],
    sehir: ['kahve', 'bandpass', 190, 0.55, 0.42],
    ruzgar: ['beyaz', 'bandpass', 430, 0.9, 0.12],
    yagmur: ['beyaz', 'highpass', 1700, 0.5, 0.1],
  };
  const ortam = (RA.ortam = {
    hedef: { deniz: 0, sehir: 0, ruzgar: 0, yagmur: 0, gece: 0, kus: 0 },
    deger: { deniz: 0, sehir: 0, ruzgar: 0, yagmur: 0 },
    k: null, t: 0, cirT: 1, kusT: 3, sayac: { cir: 0, kus: 0, tren: 0, vapur: 0 },
    // ses bağlamı açılınca (ilk dokunuşta) katmanlar kurulur
    kur() {
      const a = RA.audio, c = a.ctx; if (!c || this.k) return !!this.k;
      try {
        const n = Math.floor(c.sampleRate * 4);
        const beyaz = c.createBuffer(1, n, c.sampleRate), kahve = c.createBuffer(1, n, c.sampleRate);
        const b = beyaz.getChannelData(0), k = kahve.getChannelData(0);
        let son = 0;
        for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b[i] = w; son = (son + 0.02 * w) / 1.02; k[i] = son * 3.5; }
        // döngü sınırında çıt olmasın: uçlar yumuşakça birleşir
        const yum = Math.floor(c.sampleRate * 0.05);
        for (let i = 0; i < yum; i++) { const f = i / yum; b[n - yum + i] = b[n - yum + i] * (1 - f) + b[i] * f; k[n - yum + i] = k[n - yum + i] * (1 - f) + k[i] * f; }
        this.ana = c.createGain(); this.ana.gain.value = 0.9; this.ana.connect(a.master);
        this.k = {};
        for (const ad in KATMAN) {
          const [tur, ft, fr, q] = KATMAN[ad];
          const s = c.createBufferSource(); s.buffer = tur === 'kahve' ? kahve : beyaz; s.loop = true;
          s.loopStart = 0; s.loopEnd = (n - yum) / c.sampleRate;
          const f = c.createBiquadFilter(); f.type = ft; f.frequency.value = fr; f.Q.value = q;
          const g = c.createGain(); g.gain.value = 0;
          s.connect(f); f.connect(g); g.connect(this.ana);
          s.start(c.currentTime + Math.random() * 0.5);
          this.k[ad] = { s, f, g };
        }
      } catch (e) { this.k = null; }
      return !!this.k;
    },
    ayarla(o) { for (const ad in this.hedef) this.hedef[ad] = RA.clamp((o && o[ad]) || 0, 0, 1); },
    sustur() { this.ayarla(null); },
    // her kare: sesler hedefe doğru yumuşakça kayar; dalga sesi kabarıp çekilir
    adim(dt) {
      const a = RA.audio; if (!a.ctx || !a.enabled || a.ctx.state !== 'running') return;
      if (!this.kur()) return;
      this.t += dt;
      const c = a.ctx, now = c.currentTime;
      for (const ad in KATMAN) {
        const h = this.hedef[ad];
        this.deger[ad] += (h - this.deger[ad]) * Math.min(1, dt * 1.2);
        let v = this.deger[ad] * KATMAN[ad][4];
        if (ad === 'deniz') { const d = 0.5 + 0.5 * Math.sin(this.t * 0.82) * Math.sin(this.t * 0.31 + 1); v *= 0.35 + 0.65 * d * d; this.k.deniz.f.frequency.setTargetAtTime(380 + 420 * d, now, 0.3); }
        if (ad === 'ruzgar') { const d = 0.5 + 0.5 * Math.sin(this.t * 0.23) * Math.sin(this.t * 0.57 + 2); v *= 0.4 + 0.6 * d; this.k.ruzgar.f.frequency.setTargetAtTime(320 + 260 * d, now, 0.4); }
        this.k[ad].g.gain.setTargetAtTime(Math.max(0, v), now, 0.15);
      }
      // gece cırcır böcekleri: kısa, tiz üçlü cırlamalar
      if (this.hedef.gece > 0.05) {
        this.cirT -= dt;
        if (this.cirT <= 0) {
          this.cirT = 0.35 + Math.random() * 0.9;
          const f = 4200 + Math.random() * 600, v = 0.012 * this.hedef.gece, kac = 2 + Math.floor(Math.random() * 3);
          for (let i = 0; i < kac; i++) this.ton(f, 0.035, 'sine', v, i * 0.065);
          this.sayac.cir++;
        }
      }
      // gündüz kuşları: ara sıra iki-dört notalık cıvıltı
      if (this.hedef.kus > 0.05) {
        this.kusT -= dt;
        if (this.kusT <= 0) {
          this.kusT = 2.5 + Math.random() * 6 / this.hedef.kus;
          const f0 = 2300 + Math.random() * 1200, v = 0.018 * this.hedef.kus, kac = 2 + Math.floor(Math.random() * 3);
          for (let i = 0; i < kac; i++) this.ton(f0 * (1 + (i % 2) * 0.18), 0.07, 'sine', v, i * 0.11, f0 * (1.25 + (i % 2) * 0.2));
          this.sayac.kus++;
        }
      }
    },
    ton(f, sure, tur, v, ne, kay) {
      const c = RA.audio.ctx; if (!c || !this.ana) return;
      const t0 = c.currentTime + (ne || 0), o = c.createOscillator(), g = c.createGain();
      o.type = tur; o.frequency.setValueAtTime(f, t0); if (kay) o.frequency.exponentialRampToValueAtTime(kay, t0 + sure);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + Math.min(0.02, sure / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + sure);
      o.connect(g); g.connect(this.ana); o.start(t0); o.stop(t0 + sure + 0.05);
    },
    // tek seferlik ortam olayları (ses düzeyi uzaklığa göre: 0–1)
    olay(ad, guc) {
      const a = RA.audio; if (!a.ctx || !a.enabled || !this.kur()) return;
      const v = RA.clamp(guc == null ? 1 : guc, 0, 1); if (v < 0.05) return;
      if (ad === 'tren') { // iki tonlu tren düdüğü
        for (const [f, ne, s] of [[370, 0, 0.5], [466, 0, 0.5], [370, 0.6, 0.8], [466, 0.6, 0.8]]) this.ton(f, s, 'sawtooth', 0.025 * v, ne);
        this.sayac.tren++;
      } else if (ad === 'vapur') { // kalın, uzun vapur düdüğü
        for (const [f, ne, s] of [[98, 0, 1.6], [147, 0, 1.6], [196, 0.05, 1.5]]) this.ton(f, s, 'sawtooth', 0.04 * v, ne);
        this.sayac.vapur++;
      }
    },
  });
  RA.puan = {
    kazandi(yildiz) {
      const k = RA.store.get('puan', null) || {}; k.kazanma = (k.kazanma || 0) + 1; k.istendi = k.istendi || [];
      const surum = window.__uygulamaSurumu || '';
      const uygun = !!(window.ReactNativeWebView && surum && yildiz >= 3 && k.kazanma >= 6 && !k.istendi.includes(surum));
      if (uygun) { k.istendi = k.istendi.concat([surum]).slice(-6); setTimeout(() => { try { window.ReactNativeWebView.postMessage('puan'); } catch (e) { /* yok */ } }, 2600); }
      RA.store.set('puan', k);
      return uygun;
    },
  };
  /* ---------- arka plan müziği: kodla üretilen sakin parça (akor, bas, beşli dizide ezgi) ----------
   * Ekrana göre tempo ve yoğunluk değişir; gece ve kışın daha seyrek ve yumuşak, gece minör akorlarla.
   * Ses düğmesi üç durumludur: ses ve müzik → yalnız ses → sessiz. */
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const AKOR = { C: [60, 64, 67], Am: [57, 60, 64], F: [53, 57, 60], G: [55, 59, 62], Em: [52, 55, 59], Dm: [50, 53, 57] };
  const DIZI = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]; // do majör beşli
  const SIRA = { gun: ['C', 'G', 'Am', 'F'], gece: ['Am', 'F', 'C', 'G'], kis: ['F', 'C', 'Dm', 'G'], menu: ['C', 'Am', 'F', 'G'] };
  RA.muzik = {
    acik: RA.store.get('muzik', true) !== false, ana: null, sonraki: 0, adimNo: 0, son: 72, sayac: 0, durum: {},
    ayarla(acik) { this.acik = !!acik; RA.store.set('muzik', this.acik); if (this.ana && RA.audio.ctx) this.ana.gain.setTargetAtTime(this.acik ? 0.5 : 0, RA.audio.ctx.currentTime, 0.4); },
    kur() {
      const a = RA.audio; if (!a.ctx || this.ana) return !!this.ana;
      try { this.ana = a.ctx.createGain(); this.ana.gain.value = 0; this.ana.connect(a.master); this.ana.gain.setTargetAtTime(this.acik ? 0.5 : 0, a.ctx.currentTime, 0.8); } catch (e) { this.ana = null; }
      return !!this.ana;
    },
    // her kare: önümüzdeki 0,4 sn'nin notalarını zamanla (durum: ekran, gece, mevsim)
    adim(dt, durum) {
      const a = RA.audio; if (!a.ctx || !a.enabled || !this.acik || a.ctx.state !== 'running' || !this.kur()) return;
      this.durum = durum || {};
      const c = a.ctx, bpm = this.durum.ekran === 'workshop' ? 74 : this.durum.ekran === 'level' ? 82 : 88, sekiz = 30 / bpm;
      if (this.sonraki < c.currentTime) this.sonraki = c.currentTime + 0.12; // arka plandan dönüş: baştan
      while (this.sonraki < c.currentTime + 0.4) { this.cal(this.adimNo, this.sonraki, sekiz); this.sonraki += sekiz; this.adimNo++; }
    },
    cal(n, t, sekiz) {
      const d = this.durum, gece = d.gece > 0.5, kis = d.mevsim === 'kis';
      const sira = SIRA[d.ekran === 'menu' ? 'menu' : gece ? 'gece' : kis ? 'kis' : 'gun'];
      const olcu = Math.floor(n / 8), vurus = n % 8, ak = AKOR[sira[olcu % 4]];
      const ara = olcu % 16 >= 14; // her 16 ölçüde 2 ölçü yalnız akor: nefes
      if (vurus === 0) { // akor (yumuşak pad) ve bas
        for (const m of ak) this.nota(midi(m), t, sekiz * 8 + 0.6, 'triangle', gece ? 0.016 : 0.02, 0.7, 1.4, gece ? 900 : 1500);
        this.nota(midi(ak[0] - 24), t, sekiz * 3, 'sine', 0.06, 0.02, 0.9, 600);
      }
      if (vurus === 4 && !ara) this.nota(midi(ak[0] - 24 + (olcu % 2 ? 7 : 0)), t, sekiz * 3, 'sine', 0.045, 0.02, 0.8, 600);
      // ezgi: beşli dizide küçük adımlarla dolaşır; güçlü vuruşta akor sesine yakın durur
      const p = ara ? 0 : (d.ekran === 'menu' ? 0.5 : d.ekran === 'level' ? 0.38 : 0.26) * (gece ? 0.6 : 1) * (kis ? 0.75 : 1);
      if (Math.random() < p) {
        let i = DIZI.indexOf(this.son); if (i < 0) i = 4;
        i = Math.max(1, Math.min(DIZI.length - 2, i + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
        if (vurus % 4 === 0) { const yakin = DIZI.filter((m) => ak.some((q) => (m - q) % 12 === 0)); i = DIZI.indexOf(yakin.reduce((b, m) => (Math.abs(m - DIZI[i]) < Math.abs(b - DIZI[i]) ? m : b), yakin[0])); }
        this.son = DIZI[i];
        const f = midi(DIZI[i] - (gece ? 12 : 0));
        this.nota(f, t, sekiz * 1.6, 'sine', 0.05, 0.01, 0.55, 2600);
        this.nota(f * 2, t, sekiz * 0.8, 'triangle', 0.008, 0.01, 0.3, 3000);
        this.sayac++;
      }
    },
    nota(f, t, sure, tur, v, atak, birak, kesim) {
      const c = RA.audio.ctx, o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
      o.type = tur; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = kesim || 2000;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + atak);
      g.gain.setValueAtTime(v, t + Math.max(atak, sure - birak)); g.gain.exponentialRampToValueAtTime(0.0001, t + sure + birak);
      o.connect(fl); fl.connect(g); g.connect(this.ana); o.start(t); o.stop(t + sure + birak + 0.05);
    },
  };
  // ses kapatılınca ortam da susar; açılınca kaldığı yerden sürer (ana kazanç zaten ana sese bağlı)
  void ortam;
})();

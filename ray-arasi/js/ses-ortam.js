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
  // ses kapatılınca ortam da susar; açılınca kaldığı yerden sürer (ana kazanç zaten ana sese bağlı)
  void ortam;
})();

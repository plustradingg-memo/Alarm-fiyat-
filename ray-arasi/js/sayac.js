/* RAY ARASI — İsimsiz kullanım sayaçları (sahibinin bütün uygulamalarındaki ortak sistem).
 * Yalnızca mağaza uygulamasında çalışır: kabuk (ray-arasi-mobil/App.js) window.__uygulamaPlatformu'nu verir. Web
 * sürümünde, testlerde ve geliştirme derlemesinde (window.__sayacKapali) hiçbir şey gönderilmez.
 * Gönderilen yalnızca kısa olay adı ve kaba değerdir (ör. "bitti: karayolu"): kimlik, cihaz numarası, konum, IP,
 * puanın kendisi ya da serbest metin YOK. Sunucu tek tek olay saklamaz; uygulama + gün + olay + değer için toplam tutar.
 * Sunucu ve panel: iziyo'nun Supabase projesi (uyg_say), https://planet-merge.expo.app/istatistik.html
 * Kaynak: plustradingg-memo/9-Kas-m- deposundaki docs/ortak-sayac/sayac.ts (oradan kopyalandı, orada değiştirilmez). */
(function () {
  const RA = window.RA;
  const URL = 'https://ifuycikbntjmbdjejnlb.supabase.co/rest/v1/rpc/uyg_say';
  // Supabase projesinin herkese açık (anon) anahtarı: gizli değildir; bununla yalnızca uyg_say çağrılabilir.
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlmdXljaWtibnRqbWJkamVqbmxiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyMzMxNjcsImV4cCI6MjEwOTgwOTE2N30.1OB0DOrUC4vmy4yxCOYtkFxqFMCCnh0GuXv6MvLChS0';
  const UYGULAMA = 'trafik-ustasi';
  const platform = window.__uygulamaPlatformu || '';
  const kapali = !/^(ios|android)$/.test(platform) || !!window.__sayacKapali;
  const MOD = { road: 'karayolu', rail: 'demiryolu', air: 'havalimani' };
  const q = [];
  let timer = null, acilis = Date.now();
  const temiz = (v) => String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32);
  const al = (k, d) => RA.store.get('sayac.' + k, d);
  const koy = (k, v) => RA.store.set('sayac.' + k, v);

  function gonder() {
    clearTimeout(timer); timer = null;
    if (kapali || !q.length) return;
    const batch = q.splice(0, 30);
    const sakla = () => { try { koy('bekleyen', (al('bekleyen', []) || []).concat(batch).slice(-60)); } catch (e) { /* depolama kapalı */ } };
    try {
      fetch(URL, { method: 'POST', keepalive: true, headers: { apikey: ANON, authorization: 'Bearer ' + ANON, 'content-type': 'application/json' }, body: JSON.stringify({ uygulama: UYGULAMA, olaylar: batch }) })
        .then((r) => { if (!r.ok) sakla(); }, sakla); // internet yoksa sonraki açılışa (en çok 60 olay)
    } catch (e) { sakla(); }
    if (q.length) timer = setTimeout(gonder, 1000);
  }
  // olay adı ^[a-z][a-z0-9_]{0,23}$, değer ^[a-z0-9-]{0,32}$
  function say(olay, deger) {
    if (kapali || !/^[a-z][a-z0-9_]{0,23}$/.test(olay)) return;
    q.push({ o: olay, d: temiz(deger) });
    if (!timer) timer = setTimeout(gonder, 4000);
  }
  // açılışta bir kez: günlük ortak olaylar (gun, yeni, dil, surum, donus)
  function basla() {
    if (kapali) return;
    try { const b = al('bekleyen', []); koy('bekleyen', []); if (Array.isArray(b)) q.push(...b.slice(-60)); } catch (e) { /* yok say */ }
    const now = new Date(), gun = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
    let ilk = al('ilk', null);
    if (ilk == null) {
      // sayaçlardan önce de oynanmışsa (kayıtlı ilerleme, ayar) geri gelme hesabında "eski" sayılır
      let eski = false;
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) || ''; if (k.startsWith('rayarasi.') && !k.startsWith('rayarasi.sayac.')) { eski = true; break; } } } catch (e) { /* yok */ }
      ilk = eski ? 'eski' : gun; koy('ilk', ilk);
      if (!eski) say('yeni', platform);
    }
    if (al('gun', null) !== gun) {
      koy('gun', gun);
      say('gun', platform);
      say('dil', RA.dil);
      say('surum', String(window.__uygulamaSurumu || '').replace(/[^0-9]+/g, '-'));
      if (ilk === 'eski') say('donus', 'eski');
      else if (ilk !== gun) {
        const p = (x) => { const a = x.split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]).getTime(); };
        const n = Math.round((p(gun) - p(ilk)) / 86400000);
        if (n >= 1) say('donus', n <= 7 ? 'g' + n : n <= 30 ? 'g8-30' : 'g31-ust');
      }
    }
    if (q.length && !timer) timer = setTimeout(gonder, 4000);
  }
  // uygulama ön plana gelince / arka plana geçince (kabuk köprüsünden): oturum süresi kaba aralıkla, sonra gönder
  function durum(aktif) {
    if (kapali) return;
    if (aktif) { acilis = Date.now(); return; }
    const dk = (Date.now() - acilis) / 60000;
    say('sure', dk < 1 ? 'dk0-1' : dk < 3 ? 'dk1-3' : dk < 5 ? 'dk3-5' : dk < 10 ? 'dk5-10' : dk < 20 ? 'dk10-20' : dk < 40 ? 'dk20-40' : 'dk40-ust');
    gonder();
  }

  RA.sayac = {
    kapali, say, gonder, durum,
    // oyuna özgü olaylar
    bolum(L) { say('oyun', MOD[L && L.mode] || 'karayolu'); },
    atolye() { say('oyun', 'atolye'); },
    kazandi(L, yildiz) { say('bitti', MOD[L.mode] || 'karayolu'); say('bolum', L.id); say('yildiz', 'y' + yildiz); },
    kaybetti(L) { say('kaybetti', MOD[L.mode] || 'karayolu'); },
    ipucu(L) { say('ipucu', MOD[L.mode] || 'karayolu'); },
  };
  basla();
})();

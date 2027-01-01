// Android emülatöründe deneme APK'sını kurar, açar ve oyunun telefonda doğru çalıştığını dener.
// GitHub Actions'ta (bubu-mobil.yml → android-dene) çalışır. Her sonuç anında iş akışı notu (::notice / ::error) olarak yazılır;
// bir bölüm çökerse öbürleri yine çalışır. Ekran görüntüleri <çıktı-klasörü>'ne kaydedilir.
//
// Kullanım:  node emulator-check.mjs <app-debug.apk> <çıktı-klasörü>     (adb ve çalışan bir emülatör gerekir)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const { _android } = require('playwright-core');
const [apk, out = 'emu-shots'] = process.argv.slice(2);
const PKG = 'com.niniingilizce.app';
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', timeout: 180000 });
const results = [];
const note = (level, msg) => console.log(`::${level} title=Emülatör${level === 'error' ? ' HATA' : ''}::${String(msg).replace(/\r?\n/g, ' ').slice(0, 900)}`);
// GitHub bir adımda en çok 10 bilgi notu gösterir: geçen denetimler sonda tek notta toplanır, hatalar hemen yazılır.
const check = (name, ok, info = '') => { results.push({ name, ok, info }); if (!ok) note('error', `✗ ${name}${info ? ' — ' + info : ''}`); else console.log(`✓ ${name}${info ? ' — ' + info : ''}`); };
// Bir bölüm çökerse öbürleri yine çalışsın; çöküş nedeni not olarak yazılır.
// Sayfa beklenmedik biçimde kapandıysa Android'in kendi kapanış kaydı da yazılır (çökme mi, bellek mi, etkinlik mi yeniden kuruldu?).
let kapandi = false, surec = '';
const part = async (name, fn) => {
  try { await fn(); }
  catch (e) {
    const ne = e && e.message ? e.message.split('\n')[0] : String(e);
    if (/closed|crashed/i.test(ne) && !kapandi){
      kapandi = true;
      let simdi = ''; try { simdi = adb('shell', 'pidof', PKG).trim(); } catch (e2) {}
      // Aynı süreç yaşıyor ve yeni bir sayfa görünüyorsa oyun kapanmadı: Android etkinliği baştan kurdu (sistem ayarı değişince olur). Bölüm yeni sayfada yinelenir.
      if (simdi && simdi === surec && await gorunenSayfa()){
        note('warning', `Android sayfayı yeniden kurdu (${name}); süreç aynı (${simdi}), bölüm yeni sayfada yineleniyor`);
        try { await fn(); return; } catch (e2) { check(name + ' (yeniden kurulan sayfada çöktü)', false, e2.message.split('\n')[0]); return; }
      }
      note('error', `sayfa kapandı (${name}) · süreç ${surec || '?'} → ${simdi || 'yok'} · ${focusLine()}`); whyClosed();
    }
    check(name + ' (çöktü)', false, ne);
  }
};
// "dumpsys window" en başa sistemdeki son donmanın (ANR) eski pencere kaydını koyar: şimdiki durum ondan sonra gelir.
const pencere = () => { const d = execFileSync('adb', ['shell', 'dumpsys', 'window'], { encoding: 'utf8', timeout: 120000, maxBuffer: 64 << 20 }); return d.slice(Math.max(0, d.lastIndexOf('WINDOW MANAGER POLICY STATE'))); };
// Emülatörde donan ya da çöken uygulamalar (olay günlüğünden): "am_anr" ve "am_crash" satırları
const donanlar = () => { try { return execFileSync('adb', ['logcat', '-b', 'events', '-d', '-v', 'brief'], { encoding: 'utf8', timeout: 120000, maxBuffer: 64 << 20 }).split('\n').filter(l => /am_anr|am_crash/.test(l)).map(l => (/am_anr/.test(l) ? 'dondu: ' : 'çöktü: ') + l.replace(/^.*?:\s*/, '').slice(0, 170)); } catch (e) { return ['okunamadı: ' + e.message.split('\n')[0]]; } };
const focusLine = () => { try { return (pencere().split('\n').find(l => /mCurrentFocus/.test(l)) || '').trim(); } catch (e) { return 'odak okunamadı'; } };
const resumed = () => (adb('shell', 'dumpsys', 'activity', 'activities').split('\n').find(l => /mResumedActivity|topResumedActivity/.test(l)) || '').trim();
const launch = () => adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`);
// Uygulama kapanırsa nedeni: Android 11+ kapanış kaydı (çökme, yerel çökme, bellek, donma) ve çökme günlüğü.
const adbBig = (...a) => execFileSync('adb', a, { encoding: 'utf8', timeout: 120000, maxBuffer: 64 << 20 });
const whyClosed = () => {
  try {
    console.log('uygulama süreci: ' + ((() => { try { return adb('shell', 'pidof', PKG).trim(); } catch (e) { return ''; } })() || 'yok'));
    console.log('kapanış kayıtları (exit-info):\n' + adbBig('shell', 'dumpsys', 'activity', 'exit-info', PKG).split('\n').filter(l => /ApplicationExitInfo|reason=|description=|status=|importance=|timestamp=|pss=|rss=/.test(l)).slice(0, 30).map(l => l.trim()).join('\n'));
    console.log('----- çökme kaydı (logcat -b crash) -----\n' + adbBig('logcat', '-b', 'crash', '-d', '-v', 'brief').split('\n').filter(l => l.trim()).slice(-60).map(l => l.slice(0, 300)).join('\n'));
    console.log('----- logcat (son ilgili satırlar) -----\n' + adbBig('logcat', '-d', '-v', 'brief').split('\n').filter(l => /chromium|AndroidRuntime|FATAL|ANR|niniingilizce|lowmemorykiller|lmkd|DEBUG\s*\(|libc\s*\(|has died|Killing/i.test(l)).slice(-80).map(l => l.slice(0, 300)).join('\n'));
  } catch (e) { console.log('kapanış nedeni okunamadı: ' + String(e.message || e).split('\n')[0]); }
};

// Ekran kenarları: sistem çubuklarının ve çentiğin ekrandaki yeri (Android'in pencere kaydından, ekran pikseli).
function systemBars(){
  const d = pencere();
  const lines = d.split('\n');
  // Ekranın şu anki geçerli durumu: InsetsStateController altındaki InsetsState (Control map'e kadar).
  const s0 = lines.findIndex(l => /InsetsStateController/.test(l));
  const s1 = s0 < 0 ? -1 : lines.findIndex((l, i) => i > s0 && /Control map|InsetsSourceProvider/.test(l));
  const liveLines = s0 < 0 ? [] : lines.slice(s0, s1 < 0 ? undefined : s1);
  const parse = ls => ls.map(l => l.match(/type=(statusBars|navigationBars|displayCutout) frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/) && { m: l.match(/type=(statusBars|navigationBars|displayCutout) frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/), l })
    .filter(Boolean).map(({ m, l }) => ({ t: m[1], x1: +m[2], y1: +m[3], x2: +m[4], y2: +m[5], line: l.trim() })).filter(f => f.y2 > f.y1 && f.x2 > f.x1);
  const all = parse(lines), live = parse(liveLines), use = live.length ? live : all;
  const size = (adb('shell', 'wm', 'size').match(/(\d+)x(\d+)\s*$/m) || []).slice(1).map(Number);
  const H = size[1] || 0;
  // Çentiğin gerçek şekli (mDisplayCutout'un sınır dikdörtgenleri). Çentik "kayıtları" bazı emülatörlerde birbirini tutmayan
  // iki ayrı yükseklik verir (ör. 126 ve 128); pencere düzeni ve görünen engel çentiğin kendisidir.
  const dc = (liveLines.find(l => /mDisplayCutout=DisplayCutout\{/.test(l)) || lines.find(l => /mDisplayCutout=DisplayCutout\{/.test(l)) || '');
  const rect = t => (m => m ? { l: +m[1], t: +m[2], r: +m[3], b: +m[4] } : null)(t && t.match(/Rect\((-?\d+), (-?\d+) - (-?\d+), (-?\d+)\)/));
  const insets = rect((dc.match(/insets=(Rect\([^)]*\))/) || [])[1]);
  const bounds = [...((dc.match(/Bounds=\[([^\]]*)\]/) || [])[1] || '').matchAll(/Rect\([^)]*\)/g)].map(m => rect(m[0])).filter(r => r && r.b > r.t && r.r > r.l);
  const notch = Math.max(0, ...bounds.filter(r => r.t <= 0).map(r => r.b));
  const status = Math.max(0, ...use.filter(f => f.t === 'statusBars' && f.y1 <= 0).map(f => f.y2));
  const cutSrc = use.filter(f => f.t === 'displayCutout' && f.y1 <= 0);
  const topEdge = (dc && bounds.length) || status ? Math.max(status, notch) : Math.max(0, ...use.filter(f => f.y1 <= 0 && f.t !== 'navigationBars').map(f => f.y2));
  const bottomEdge = Math.min(H || 1e9, ...use.filter(f => H && f.y2 >= H && f.y1 > H / 2).map(f => f.y1));
  const cutDiff = new Set(cutSrc.map(f => f.y2)).size > 1 ? ' · ayrışan çentik kayıtları: ' + cutSrc.map(f => f.line.slice(0, 140)).join(' | ') : '';
  const cut = `durum çubuğu ${status}, çentik şekli ${bounds.length ? notch : 'yok'}${insets ? `, güvenli pay ${insets.t}` : ''}, çentik kayıtları ${[...new Set(cutSrc.map(f => f.y2))].join('/') || 'yok'}${cutDiff}`;
  return { found: all.length, topEdge, bottomEdge, H, src: live.length ? 'geçerli durum' : 'tüm döküm', cut, raw: all.length ? '' : (lines.filter(l => /statusBars|navigationBars/.test(l)).slice(0, 4).join(' | ').slice(0, 400)) };
}
// WebView'in ekrandaki yeri: DevTools hedef açıklaması (ekran pikseli). Playwright'tan ayrı, adb yönlendirmesiyle okunur.
async function webviewWindow(){
  const pid = adb('shell', 'pidof', PKG).trim().split(/\s+/)[0];
  adb('forward', 'tcp:9334', `localabstract:webview_devtools_remote_${pid}`);
  const list = await (await Promise.race([fetch('http://127.0.0.1:9334/json/list'), sleep(10000).then(() => { throw new Error('DevTools listesi 10 sn içinde gelmedi'); })])).json();
  const ds = list.filter(t => t.type === 'page').map(t => { try { return JSON.parse(t.description || '{}'); } catch (e) { return {}; } }).filter(d => d.visible && d.width);
  try { adb('forward', '--remove', 'tcp:9334'); } catch (e) {}
  return ds[ds.length - 1] || null;
}
// Sayfanın bildiği güvenli alan payı (CSS env()) ve Capacitor'ın yazdığı değişken.
const safeArea = () => {
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.appendChild(p); const c = getComputedStyle(p);
  const v = { t: parseFloat(c.paddingTop), r: parseFloat(c.paddingRight), b: parseFloat(c.paddingBottom), l: parseFloat(c.paddingLeft) }; p.remove();
  return v;
};

let dev = null, page = null;
const errors = [];
const shot = async name => { try { fs.writeFileSync(path.join(out, name + '.png'), await dev.screenshot()); } catch (e) { note('warning', `ekran görüntüsü alınamadı (${name}): ${e.message.split('\n')[0]}`); } };

// Emülatöre bağlanma bazen hiç yanıt vermiyor (27.12.2026: Android 14 ve 15 denemesi, uygulama kurulmadan 28 dakika asılı kaldı).
// Süre sınırı konur; yanıt gelmezse adb yeniden başlatılıp bir daha denenir.
const sureli = (p, ms, ne) => { let t = 0; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`${ne} ${ms / 1000} sn içinde gelmedi`)), ms); })]).finally(() => clearTimeout(t)); };
async function baglan(){
  for (let k = 1; k <= 4; k++){
    try {
      const [d] = await sureli(_android.devices(), 45000, 'cihaz listesi');
      if (d){ await sureli(d.shell('echo hazir'), 20000, 'cihaz yanıtı'); return d; }
      throw new Error('cihaz listesi boş');
    } catch (e) { note('warning', `emülatöre bağlanma ${k}. deneme olmadı: ${e.message.split('\n')[0]}`); }
    for (const a of [['kill-server'], ['start-server'], ['wait-for-device']]) try { execFileSync('adb', a, { timeout: 60000, stdio: 'ignore' }); } catch (e) {}
    await sleep(3000);
  }
  return null;
}

// Denetim aracının sayfaya bağlanması da asılı kalabiliyor (28.12.2026: Android 14, WebView 113, art arda üç kez 28 dakika).
// O zaman kusur uygulamada mı, bağlantıda mı? Araca hiç sormadan iki yoldan bakılır: ekranda büyük yeşil "Oyna" düğmesi var mı, sayfa DevTools'tan yanıt veriyor mu?
const oynaGorunuyor = () => {
  const b = execFileSync('adb', ['exec-out', 'screencap'], { timeout: 60000, maxBuffer: 64 << 20 });
  const w = b.readUInt32LE(0), h = b.readUInt32LE(4), bas = b.length - w * h * 4;
  let satir = 0;
  for (let y = 0; y < h; y += 4){
    let n = 0;
    for (let x = 0; x < w; x += 4){ const o = bas + (y * w + x) * 4, r = b[o], g = b[o + 1], m = b[o + 2]; if (g > 130 && g - r > 45 && g - m > 25) n++; }
    if (n * 4 > w * .3) satir++;
  }
  return satir >= 8;
};
// Her hata hangi sayfadan geldiğiyle saklanır: Android etkinliği baştan kurunca eski sayfa bir süre daha hata yazabiliyor.
const sayfalar = [];
const watch = p => {
  sayfalar.push(p); const no = sayfalar.length;
  const ekle = m => errors.push({ p, m: `${m} · sayfa ${no} · ${new Date().toISOString().slice(11, 19)}` });
  p.on('pageerror', e => ekle('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') ekle('console: ' + m.text() + (m.location() && m.location().url ? ' · ' + m.location().url : '')); });
};
async function sayfayaSor(){
  const pid = adb('shell', 'pidof', PKG).trim().split(/\s+/)[0];
  adb('forward', 'tcp:9335', `localabstract:webview_devtools_remote_${pid}`);
  try {
    const list = await (await fetch('http://127.0.0.1:9335/json/list', { signal: AbortSignal.timeout(10000) })).json();
    const t = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
    if (!t) return `sayfa listesi boş (${list.length})`;
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    try {
      return await sureli(new Promise((tamam, no) => {
        ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { returnByValue: true, expression: "document.readyState + ' · ana sayfa ' + (document.querySelector('#groups') ? 'var' : document.querySelector('.rw-ok') ? 'yerine kullanıcı adı ekranı' : 'yok')" } }));
        ws.onmessage = m => { const v = JSON.parse(m.data); if (v.id === 1) tamam(v.result && v.result.result ? String(v.result.result.value) : m.data.slice(0, 200)); };
        ws.onerror = () => no(new Error('DevTools bağlantısı açılmadı'));
      }), 20000, 'sayfanın yanıtı');
    } finally { try { ws.close(); } catch (e) {} }
  } finally { try { adb('forward', '--remove', 'tcp:9335'); } catch (e) {} }
}
async function sayfayaBaglan(){
  for (let k = 1; k <= 4; k++){
    try {
      const wv = await sureli(dev.webView({ pkg: PKG }, { timeout: 40000 }), 50000, 'WebView');
      page = await sureli(wv.page(), 40000, 'sayfa bağlantısı');
      surec = adb('shell', 'pidof', PKG).trim();
      return;
    } catch (e) {
      let gorunur = false, yanit;
      try { gorunur = oynaGorunuyor(); } catch (e2) { note('warning', 'ekran okunamadı: ' + e2.message.split('\n')[0]); }
      try { yanit = await sayfayaSor(); } catch (e2) { yanit = e2.message.split('\n')[0]; }
      note('warning', `WebView bağlantısı ${k}. deneme olmadı: ${e.message.split('\n')[0]} · ekranda Oyna düğmesi ${gorunur ? 'VAR' : 'YOK'} · sayfaya doğrudan sorulunca: ${yanit} · ${focusLine()} · ${donanlar().join(' | ') || 'donan yok'}`);
      // Ne ekranda görünüyor ne yanıt veriyor: bu, aracın değil uygulamanın takılmasıdır; gizlenmez.
      if (!gorunur && !/ana sayfa var/.test(yanit)){ check(`${k}. açılışta ana sayfa geldi`, false, `${yanit} · ${focusLine()}`); whyClosed(); }
    }
    // Takılan bağlantı aynı süreçte hep takılı kalır: uygulama kapatılıp yeniden açılır, cihaz bağlantısı da yenilenir.
    try { await sureli(dev.close(), 10000, 'cihazı kapatma'); } catch (e) {}
    dev = await baglan() || dev;
    adb('shell', 'am', 'force-stop', PKG); await sleep(2000); launch(); await sleep(3000);
  }
  throw new Error('WebView\'e bağlanılamadı');
}

// --- açılış: cihaz, kurulum, WebView bağlantısı ---
try {
  dev = await baglan();
  if (!dev) throw new Error('emülatör bulunamadı');
  let wvInfo = null; try { wvInfo = adb('shell', 'dumpsys', 'webviewupdate').match(/Current WebView package \(name, version\): \(([^)]*)\)/); } catch (e) {}
  note('notice', `cihaz: ${await dev.model()}, Android ${adb('shell', 'getprop', 'ro.build.version.release').trim()}, WebView ${wvInfo ? wvInfo[1] : 'bilinmiyor'}`);
  // Yapay çentik (geliştirici seçeneği "Çentikli ekran simülasyonu"): içerik çentiğin altında kalmamalı.
  try {
    const ov = adb('shell', 'cmd', 'overlay', 'list');
    const tall = (ov.match(/com\.android\.internal\.display\.cutout\.emulation\.tall/) || [])[0];
    if (tall){
      adb('shell', 'cmd', 'overlay', 'enable', tall); await sleep(3000);
      // Çentik bazen geç oturur (uygulama eski çentiğe göre yerleşir, ölçüm yenisini görür): üst kenar art arda 3 okumada aynı olana kadar beklenir.
      let last = -1, same = 0, seen = [];
      for (const end = Date.now() + 30000; Date.now() < end && same < 3;){ const e = systemBars().topEdge; seen.push(e); same = e === last ? same + 1 : 1; last = e; if (same < 3) await sleep(1000); }
      note('notice', `yapay çentik açıldı (tall), üst kenar ${last} px${new Set(seen).size > 1 ? ` (oturana kadar: ${[...new Set(seen)].join('→')})` : ''}`);
    }
    else note('notice', 'yapay çentik bu sistemde yok');
  } catch (e) { note('warning', 'yapay çentik açılamadı: ' + e.message.split('\n')[0]); }
  // Emülatörün kendi uygulamaları (ana ekran, sistem arayüzü) açılışta donabiliyor; onların "yanıt vermiyor" penceresi oyunun önüne geçmesin.
  adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
  const once = donanlar(); if (once.length) note('notice', 'oyun kurulmadan önce emülatörde donan/çöken: ' + once.join(' | '));
  adb('install', '-r', apk);
  launch();
  await sayfayaBaglan();
  watch(page);
  const t0 = Date.now();
  // Android sistem yapılandırmasını değiştirince (emülatörde açılıştan kısa süre sonra oluyor) etkinliği baştan kurar:
  // eski WebView görünmez kalır, yenisi aynı DevTools bağlantısında yeni sayfa olarak gelir. Bu çökme değildir: yeni sayfaya geçilir.
  const ctx = page.context();
  let homeOk = false;
  // Her turda açık sayfaların hepsine bakılır; ana sayfası gerçekten görünen sayfa seçilir (eski, silinmiş WebView'in boyutu sıfırdır).
  const gorunur = (p, sel) => Promise.race([p.locator(sel).first().isVisible().catch(() => false), sleep(3000).then(() => false)]);
  const seen = p => gorunur(p, '#groups');
  // Yeni kurulan oyunda ana sayfadan önce kullanıcı adı ekranı gelir: "Tamam" düğmesine çocuk gibi dokunulur, seçilen ad kaydedilmiş olmalı.
  let adSorundu = false;
  const adSec = async p => {
    if (!(await gorunur(p, '.rw-ok'))) return;
    if (!adSorundu){ adSorundu = true; await sleep(900); await shot('00-kullanici-adi'); }
    await p.locator('.rw-ok').click({ timeout: 6000 }).catch(e => note('warning', 'ad ekranında Tamam: ' + e.message.split('\n')[0]));
    await sleep(700);
  };
  for (const end = Date.now() + 60000; Date.now() < end && !homeOk;){
    for (const p of [page, ...ctx.pages().filter(p => p !== page)]){
      if (p.isClosed()) continue;
      if (!(await seen(p))){ await adSec(p); continue; }
      if (p !== page){ note('warning', `Android sayfayı yeniden kurdu (sistem yapılandırma değişikliği; uygulama süreci: ${(() => { try { return adb('shell', 'pidof', PKG).trim(); } catch (e) { return 'yok'; } })()}, açık sayfa: ${ctx.pages().length}); yeni sayfaya geçildi`); page = p; watch(page); }
      homeOk = true; break;
    }
    if (!homeOk) await sleep(1000);
  }
  try { if (!homeOk) throw new Error('ana sayfa görünmedi'); note('notice', `ana sayfa ${((Date.now() - t0) / 1000).toFixed(1)} sn'de göründü`); }
  catch (e1) {
    // Tanı: sayfa nerede kaldı? Sonra hata dinleyicileri takılıyken sayfa yeniden yüklenir (ilk yüklemedeki hatalar kaçmış olabilir).
    const st = await Promise.race([
      page.evaluate(() => ({ href: location.href, ready: document.readyState, title: document.title, app: (document.getElementById('app') || { innerHTML: '' }).innerHTML.slice(0, 160), bubu: !!window.__bubu, cap: !!window.Capacitor, vis: document.visibilityState, iw: innerWidth, ih: innerHeight, groups: (g => g ? (r => `${Math.round(r.width)}x${Math.round(r.height)} @${Math.round(r.top)} ${getComputedStyle(g).display}/${getComputedStyle(g).visibility}`)(g.getBoundingClientRect()) : 'yok')(document.getElementById('groups')), body: document.body.className })),
      sleep(8000).then(() => ({ evaluate: '8 sn içinde yanıt yok (sayfa meşgul)' }))
    ]).catch(err => ({ evaluateError: err.message.split('\n')[0] }));
    check('ilk açılışta ana sayfa görünür', false, `60 sn geçti · ${JSON.stringify(st)} · ${focusLine()}`);
    await page.reload({ timeout: 40000 }).catch(err => note('warning', 'yeniden yükleme: ' + err.message.split('\n')[0]));
    try { await page.waitForSelector('#groups', { timeout: 40000 }); note('warning', `yeniden yüklemede ana sayfa göründü · hatalar: ${JSON.stringify(errors.slice(0, 6).map(e => e.m))}`); }
    catch (e2) { note('error', `yeniden yüklemede de görünmedi · hatalar: ${JSON.stringify(errors.slice(0, 8).map(e => e.m))}`); throw e2; }
  }
  await sleep(1500);
  const ad = await page.evaluate(() => { try { return (JSON.parse(localStorage.getItem('bubu-english-v1') || '{}').race || {}).name || ''; } catch (e) { return ''; } }).catch(() => '');
  check('ilk açılışta kullanıcı adı seçilir ve saklanır', adSorundu && /^\S+ \S+ [1-9]\d\d$/.test(ad), `ekran ${adSorundu ? 'geldi' : 'GELMEDİ'}, ad: ${ad || 'yok'}`);
  await shot('01-ana-sayfa');
} catch (e) {
  if (dev) await shot('00-acilis-hatasi');
  check('uygulama açılıyor', false, (e && e.message ? e.message : String(e)).split('\n')[0] + ' · ' + focusLine());
  whyClosed();
  process.exit(1);
}
check('uygulama açılıyor', true);

// 1) Uygulama kendini yerel uygulama olarak tanıyor; service worker yok
await part('yerel uygulama', async () => {
  const env = await page.evaluate(async () => ({
    native: window.__bubu && window.__bubu.native,
    cap: window.Capacitor ? `${window.Capacitor.getPlatform()} isNative=${window.Capacitor.isNativePlatform()} eklentiler=${Object.keys(window.Capacitor.Plugins || {}).join('/')}` : 'Capacitor yok',
    sw: 'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0,
    proto: location.protocol + '//' + location.host,
    ua: navigator.userAgent.replace(/.*Chrome\/([\d.]+).*/, 'Chrome $1')
  }));
  check('yerel uygulama olarak açıldı, service worker yok', env.native === true && env.sw === 0, `native=${env.native}, sw=${env.sw}, ${env.cap}, ${env.proto}, ${env.ua}`);
});

// 2) Sesler uygulamanın içinden okunuyor ve çözülüyor
await part('ses', async () => {
  const a = await page.evaluate(async () => {
    const m = await fetch('audio/us.json').then(r => r.json());
    const buf = await fetch('audio/us-core.mp3').then(r => r.arrayBuffer());
    const core = m.packs.indexOf('core');
    const [name, e] = Object.entries(m.clips).find(([, v]) => v[0] === core);
    const ctx = new OfflineAudioContext(1, 44100, 44100);
    const d = await ctx.decodeAudioData(buf.slice(e[1], e[1] + e[2]));
    return { clips: Object.keys(m.clips).length, mb: (buf.byteLength / 1048576).toFixed(1), name, dur: d.duration };
  });
  check('ses paketi okunuyor ve çözülüyor', a.dur > 0.2, `${a.clips} klip, çekirdek paket ${a.mb} MB, “${a.name}” ${a.dur.toFixed(2)} sn`);
});

// 2b) Ses gerçekten çıkıyor: Nini'ye dokunulur; oyunun kendi ses yolunda dalga ölçülür ve Android'in ses oynatıcı listesine bakılır.
// (31.12.2026: "güncelledim, ses yok" bildirimi. Önceki denetim dosyayı çözüyor ama çalınan sesi ölçmüyordu.)
const sesOlc = async nerede => {
  await page.evaluate(() => {
    if (window.__olc) { window.__olc.tepe = 0; window.__olc.t0 = window.__olc.c ? window.__olc.c.currentTime : 0; return; }
    const O = window.__olc = { tepe: 0, c: null, an: null, t0: 0 }, eski = AudioNode.prototype.connect, z = new Float32Array(1024);
    AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AnalyserNode) { if (O.c !== d.context) O.t0 = d.context.currentTime; O.an = d; O.c = d.context; } return eski.call(this, d, ...a); };
    setInterval(() => { if (!O.an) return; O.an.getFloatTimeDomainData(z); for (const v of z) O.tepe = Math.max(O.tepe, Math.abs(v)); }, 25);
  });
  let dokundu = 'evet';
  await page.locator('.owl-btn').first().tap({ timeout: 6000 }).catch(async () => { dokundu = 'tıklandı'; await page.locator('.owl-btn').first().click({ timeout: 6000 }).catch(() => { dokundu = 'hayır'; }); });
  await sleep(900);
  let sistem = '';
  try { const uid = (adb('shell', 'dumpsys', 'package', PKG).match(/(?:userId|appId)=(\d+)/) || [])[1]; sistem = adbBig('shell', 'dumpsys', 'audio').split('\n').filter(l => /AudioPlaybackConfiguration/.test(l) && l.includes('/' + uid)).map(l => (l.match(/state:(\w+)/) || [])[1]).join(','); } catch (e) { sistem = 'okunamadı'; }
  await sleep(1600);
  const o = await page.evaluate(() => { const O = window.__olc; return { tepe: O.tepe, yol: O.c ? O.c.state : 'yok', saat: O.c ? O.c.currentTime - O.t0 : 0, soz: window.__bubu.clip.said.slice(-1)[0] || '' }; });
  check(`ses gerçekten çalıyor (${nerede})`, o.tepe > 0.02 && o.yol === 'running' && o.saat > 0.5, `dalga ${o.tepe.toFixed(2)}, ses yolu ${o.yol}, saat +${o.saat.toFixed(1)} sn, söz “${o.soz}”, dokunma ${dokundu}, Android oynatıcısı: ${sistem || 'yok'}`);
};
await part('ses çıkışı', async () => {
  await sesOlc('ad seçildikten sonra');
  adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); await sleep(4000); launch(); await sleep(2500);
  await sesOlc('arka plandan dönünce');
});

// Ekran kenarları: sayfanın bildiği güvenli alan, durum çubuğunu, çentiği ve gezinme çubuğunu örtmeli; üst çubuk da bu alanın altında başlamalı.
// Pay: 1 CSS pikseli (ekran pikseline çevrilmiş). Android 14 emülatöründe sistem pencereyi çentiğin altına 126 px'e yerleştirip
// çentiği 128 px bildirebiliyor (sistemin kendi yuvarlama farkı); 1 CSS pikselinden küçük bir fark ekranda görünmez.
async function kenarlar(){
  const l = await page.evaluate(() => ({ w: innerWidth, top: document.querySelector('.topbar').getBoundingClientRect().top })); l.env = await page.evaluate(safeArea);
  const bars = systemBars(), win = await webviewWindow();
  if (!bars.found || !win) return { olculdu: false, bars, win };
  const k = win.width / l.w, pay = Math.max(1, k);             // k: ekran pikseli / CSS pikseli
  const safeTop = win.screenY + l.env.t * k, safeBottom = win.screenY + win.height - l.env.b * k, barTop = win.screenY + l.top * k;
  return { olculdu: true, bars, win, ust: safeTop >= bars.topEdge - pay && barTop >= bars.topEdge - pay, alt: safeBottom <= bars.bottomEdge + pay, altPay: bars.H - bars.bottomEdge,
    info: `durum çubuğu+çentik ${bars.topEdge} px (${bars.src}), gezinme çubuğu ${bars.bottomEdge}/${bars.H} px · ${bars.cut} · WebView y=${win.screenY} h=${win.height} · güvenli alan ${Math.round(safeTop)}–${Math.round(safeBottom)} · üst çubuk ${Math.round(barTop)}` };
}
const cubukTani = () => {
  try {
    const d = pencere().split('\n').filter(l => /type=(navigationBars|statusBars) /.test(l)).map(l => l.trim().replace(/^.*?type=/, '').slice(0, 90));
    const o = adb('shell', 'cmd', 'overlay', 'list').split('\n').filter(l => /navbar/.test(l)).map(l => l.trim().replace('com.android.internal.systemui.navbar.', ''));
    return `mod ${adb('shell', 'settings', 'get', 'secure', 'navigation_mode').trim()} · ${o.join(', ')} · ${[...new Set(d)].slice(0, 8).join(' | ')} · ${focusLine()}`;
  } catch (e) { return 'okunamadı: ' + e.message.split('\n')[0]; }
};
// Sistem ayarı değişince Android etkinliği baştan kurabilir: görünen sayfa hangisiyse ona geçilir.
async function gorunenSayfa(sure = 30000){
  for (const end = Date.now() + sure; Date.now() < end; await sleep(1000)){
    for (const p of [page, ...page.context().pages().filter(p => p !== page)]){
      if (p.isClosed()) continue;
      const v = await Promise.race([p.evaluate(() => document.visibilityState === 'visible' && innerWidth > 0 && !!window.__bubu && !!document.querySelector('.topbar')).catch(() => false), sleep(3000).then(() => false)]);
      if (v){ if (p !== page){ page = p; watch(p); console.log(`görünen sayfa değişti: ${sayfalar.length}. sayfa · ${new Date().toISOString().slice(11, 19)}`); } return true; }
    }
  }
  return false;
}

// 3) Ekran: yatay taşma yok, üst çubuk görünür alanda
await part('ekran', async () => {
  const l = await page.evaluate(() => ({ wide: document.scrollingElement.scrollWidth - innerWidth, w: innerWidth, h: innerHeight, top: document.querySelector('.topbar').getBoundingClientRect().top, safe: getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top') || '-' }));
  l.env = await page.evaluate(safeArea);
  check('ekran taşmıyor', l.wide <= 0, `${l.w}×${l.h}, üst çubuk y=${Math.round(l.top)}, env üst/alt=${l.env.t}/${l.env.b}, capacitor-üst=${l.safe}`);
  // Sistem çubukları/çentik ölçümden hemen önce değiştiyse pencere yeniden yerleşene kadar birkaç kez yeniden ölçülür.
  let o = await kenarlar();
  if (!o.olculdu){ note('warning', `ekran kenarları ölçülemedi · çubuklar: ${o.bars.found} ${o.bars.raw} · WebView: ${JSON.stringify(o.win)}`); return; }
  for (let n = 1; n <= 3 && !(o.ust && o.alt); n++){
    const was = o.info; await sleep(4000); const y = await kenarlar(); if (y.olculdu) o = y;
    note('warning', `ekran kenarı ${n}. yeniden ölçüm (önce: ${was.slice(0, 90)}) · şimdi: ${o.info.slice(0, 90)}`);
  }
  if (!(o.ust && o.alt)){
    note('warning', 'sistem çubukları: ' + cubukTani());
    // Oyun mu geç kaldı, sistem kaydı mı eski? Arka plana gidip dönünce ikisi de tazelenir.
    adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); await sleep(2000); launch(); await sleep(4000); await gorunenSayfa();
    const y = await kenarlar(); note('warning', `arka plandan dönünce: ${y.olculdu ? (y.ust && y.alt ? 'uyuyor' : 'yine uymuyor') + ' · ' + y.info : 'ölçülemedi'}`);
  }
  check('üstte içerik durum çubuğunun ve çentiğin altında kalmıyor', o.ust, o.info);
  check('altta güvenli alan gezinme çubuğunu örtüyor', o.alt, o.info);
});

// 4) Konu yolu ve bir durak
await part('konu yolu ve durak', async () => {
  await page.evaluate(() => window.__bubu.go('group', 'animals'));
  await page.waitForSelector('#road .stop'); await sleep(1800);
  await shot('02-konu-yolu');
  const r = await page.evaluate(() => ({ stops: document.querySelectorAll('#road .stop').length, wide: document.scrollingElement.scrollWidth - innerWidth }));
  check('konu yolu çiziliyor', r.stops > 5 && r.wide <= 0, `${r.stops} durak`);
  await page.evaluate(() => document.querySelector('#road .stop.now').click()); await sleep(2500);
  await shot('03-durak');
  check('durak açılıyor', await page.evaluate(() => document.body.classList.contains('focus-mode')));
  // Etkinlik ekranı tam ekran: içindeki görünür öğeler güvenli alanın içinde olmalı.
  const env = await page.evaluate(safeArea);
  const a = await page.evaluate(env => {
    const act = document.querySelector('.act'); if (!act) return null;
    const els = [...act.querySelectorAll('button, .tell, .act-main, img, svg')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; });
    const top = Math.min(...els.map(e => e.getBoundingClientRect().top)), bottom = Math.max(...els.map(e => e.getBoundingClientRect().bottom));
    return { env, top, bottom, h: innerHeight, n: els.length };
  }, env);
  if (a) check('etkinlik ekranı güvenli alanın içinde', a.top >= a.env.t - 1 && a.bottom <= a.h - a.env.b + 1, `öğeler ${Math.round(a.top)}–${Math.round(a.bottom)} (CSS px), güvenli alan ${a.env.t}–${a.h - a.env.b}, ${a.n} öğe`);
});

// 5) Android geri tuşu: duraktan konuya, konudan başlık sayfasına, oradan ana sayfaya, açık pencere kapanır; ana sayfada uygulama arka plana alınır
await part('geri tuşu', async () => {
  // Tanı: tuş olayı uygulamaya ve JavaScript'e ulaşıyor mu? (ek sayaç dinleyicisi; oyunun kendi dinleyicisine dokunmaz)
  const pre = await page.evaluate(async () => {
    const A = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    let err = '';
    try { await A.addListener('backButton', () => { window.__bk = (window.__bk || 0) + 1; }); } catch (e) { err = String(e); }
    document.addEventListener('backbutton', () => { window.__bkDoc = (window.__bkDoc || 0) + 1; });
    return { app: !!A, err };
  });
  const f0 = focusLine();
  if (!f0.includes(PKG)){ try { adb('shell', 'am', 'broadcast', '-a', 'android.intent.action.CLOSE_SYSTEM_DIALOGS'); } catch (e) {} launch(); await sleep(1500); }
  note('notice', `geri tuşu tanısı: App eklentisi=${pre.app}${pre.err ? ' hata=' + pre.err : ''} · önce: ${f0.slice(0, 140)} · şimdi: ${focusLine().slice(0, 140)}`);
  const st = () => page.evaluate(() => ({ bk: window.__bk || 0, doc: window.__bkDoc || 0, focus: document.body.classList.contains('focus-mode'), road: !!document.querySelector('#road'), groups: !!document.querySelector('#groups'), sec: !!document.querySelector('#groups.sec-page'), modal: !document.querySelector('#modal-root').hidden, hist: history.length, oyun: window.__bubu.back ? window.__bubu.back.n : -1, hata: window.__bubu.back ? window.__bubu.back.err : '' }));
  // Önce adb ile; hiçbir şey olmazsa Playwright'ın kendi tuş gönderimiyle bir kez daha (hangi yolun çalıştığını ayırt etmek için)
  const back = async (ms = 1200) => {
    const a = await st();
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await sleep(ms);
    let b = await st();
    if (b.bk === a.bk && b.doc === a.doc){
      note('warning', 'adb geri tuşu uygulamaya ulaşmadı; Playwright ile deneniyor · odak: ' + focusLine().slice(0, 140));
      await dev.input.press('Back'); await sleep(ms);
      b = await st();
    }
    return b;
  };
  let s = await back();
  check('geri tuşu: duraktan konuya döner', !s.focus && s.road, JSON.stringify(s));
  s = await back(1000);
  // Konular ana sayfada başlıklar altında: geri tuşu önce başlık sayfasına, sonra ana sayfaya döner
  check('geri tuşu: konudan başlık sayfasına döner', s.sec && !s.road, JSON.stringify(s));
  s = await back(1000);
  check('geri tuşu: başlık sayfasından ana sayfaya döner', s.groups && !s.sec && !s.road, JSON.stringify(s));
  // Dostum: tuş ekrandaki geri oku gibi çalışır (odadan Dostlar'a, oradan ana sayfaya)
  await page.evaluate(() => window.__bubu.go('pet')); await sleep(1200);
  if (await page.evaluate(() => !!document.querySelector('.act-bar [data-act="petback"]'))){
    s = await back(1200);
    check('geri tuşu: dostun odasından Dostlar sayfasına döner', await page.evaluate(() => !!document.querySelector('#adopt')), JSON.stringify(s));
  }
  s = await back(1200);
  check('geri tuşu: Dostlar sayfasından ana sayfaya döner', s.groups && !s.focus, JSON.stringify(s));
  await page.evaluate(() => window.__bubu.settings()); await sleep(800);
  await shot('04-ebeveyn-kosesi');
  s = await back(800);
  check('geri tuşu: açık pencereyi kapatır', !s.modal, JSON.stringify(s));
  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await sleep(1500);
  const r = resumed();
  check('geri tuşu: ana sayfada uygulama arka plana alınır', !r.includes(PKG), r.slice(0, 140));
  launch(); await sleep(2000);
});

// 6) Kayıt yedeği: bir ayar değişince uygulamanın kalıcı alanına yazılır
await part('kayıt yedeği', async () => {
  await page.evaluate(() => window.__bubu.settings()); await sleep(600);
  // Oyun sesi düğmesi başlığa taşındı; ayarlarda kalan "Duraklar" ayarı değiştirilip geri alınır.
  const ayar = v => page.evaluate(v => document.querySelector(`.settings-modal [data-act="set"][data-k="durakAcik"][data-v="${v}"]`).click(), v);
  check('premium kod kutusu ayarların en altında', await page.evaluate(() => { const b = document.querySelector('#prem-box'); return !!b && !!document.querySelector('#prem-kod') && b.nextElementSibling.matches('.modal-actions'); }));
  await ayar('true'); await sleep(300); await ayar('false'); await sleep(1500);
  const keys = await page.evaluate(async () => { const r = await window.Capacitor.Plugins.Preferences.get({ key: 'bubu-yedek' }); return Object.keys(r && r.value ? JSON.parse(r.value) : {}); });
  check('kayıt uygulamanın kalıcı alanına yedekleniyor', keys.includes('bubu-english-v1'), keys.join(', '));
  await page.evaluate(() => { const c = document.querySelector('.settings-modal [data-act="close"]'); if (c) c.click(); });
});

// 6b) İsimsiz sayaçlar: emülatör test cihazı sayılır, hiçbir şey gönderilmez
await part('sayaç emülatörde kapalı', async () => {
  const r = await page.evaluate(() => ({ cihaz: !!(window.NiniCihaz && window.NiniCihaz.test && window.NiniCihaz.test()), gonderilen: window.__bubu.sayac.sent.length }));
  check('emülatör test cihazı sayılıyor, sayaç gönderilmiyor', r.cihaz && r.gonderilen === 0, JSON.stringify(r));
});

// 6c) Gezinme çubuğu: üç düğmeli çubuk kaydırma çizgisinden yüksektir. Oyun açıkken tür değişse de içerik çubuğun altında kalmamalı.
await part('gezinme çubuğu türü', async () => {
  const N = 'com.android.internal.systemui.navbar.', liste = () => adb('shell', 'cmd', 'overlay', 'list');
  const l0 = liste(), turler = ['threebutton', 'gestural'].filter(t => l0.includes(N + t));
  if (turler.length < 2){ note('warning', 'gezinme çubuğu türleri bu sistemde yok: ' + cubukTani()); return; }
  await page.evaluate(() => window.__bubu.go('home'));
  const olcum = {};
  for (const t of turler){
    adb('shell', 'cmd', 'overlay', 'enable-exclusive', '--category', N + t); await sleep(4000);
    let o = null;
    for (const end = Date.now() + 40000; Date.now() < end; await sleep(2000)){
      if (!(await gorunenSayfa(15000))) continue;
      const y = await kenarlar(); if (!y.olculdu) continue;
      o = y; if (o.ust && o.alt && (t === 'threebutton' ? o.altPay > 100 : o.altPay < 100)) break;
    }
    olcum[t] = o;
    await shot('08-cubuk-' + t);
    check(`${t === 'threebutton' ? 'üç düğmeli' : 'kaydırmalı'} gezinme çubuğunda içerik çubuğun altında kalmıyor`, !!o && o.ust && o.alt, o ? o.info : 'ölçülemedi · ' + cubukTani());
    if (!(o && o.ust && o.alt)) note('warning', 'sistem çubukları: ' + cubukTani());
  }
  const a = olcum.threebutton, b = olcum.gestural;
  if (a && b && a.altPay === b.altPay) note('warning', `gezinme çubuğunun yüksekliği türle değişmedi (${a.altPay} px): ` + cubukTani());
});

// 6d) Görünen sayfada bütün resim dosyaları açılıyor (sayfa yeniden kurulduysa yenisinde)
await part('resimler', async () => {
  // Ana sayfadaki tek çizim birkaç saniyede kaybolan ipucu parmağıdır (a2.webp): çizimler, hep bulundukları manavda sayılır.
  await page.evaluate(() => window.__bubu.go('market')); await sleep(2000);
  const r = await page.evaluate(async () => {
    const ad = [...Array(7)].map((_, k) => `art/a${k}.webp`), kotu = [];
    await Promise.all(ad.map(async a => { const i = new Image(); i.src = a; try { await i.decode(); if (!i.naturalWidth) kotu.push(a); } catch (e) { kotu.push(a); } }));
    return { kotu, bos: [...document.images].filter(i => i.complete && !i.naturalWidth && i.getAttribute('src')).map(i => i.getAttribute('src')), cizim: document.querySelectorAll('.emo.art').length, art: document.body.classList.contains('has-art') };
  });
  check('görünen sayfada bütün resimler yükleniyor', !r.kotu.length && !r.bos.length && r.art && r.cizim > 3, `${r.cizim} çizim, has-art ${r.art}${r.kotu.length || r.bos.length ? ' · açılmayan: ' + [...r.kotu, ...r.bos].join(', ') : ''}`);
});

// 7) Evcil dost ve uyku masalları kitaplığı (görüntü için)
await part('ekran görüntüleri', async () => {
  await page.evaluate(() => window.__bubu.go('pet')); await sleep(2500); await shot('05-minik-dostum');
  await page.evaluate(() => window.__bubu.go('group', 'bedtime')); await sleep(1500); await shot('06-uyku-masallari');
});

// 8) Telefonun koyu teması: uygulama açıkken değişince durum çubuğunun simgeleri de uymalı (koyu sayfada açık renk simge)
await part('koyu tema', async () => {
  // Playwright sayfaya kendiliğinden hep "açık tema" bildirir; null bunu kapatır ve telefonun gerçek ayarı görünür.
  const oku = async () => { await page.emulateMedia({ colorScheme: null }); const koyu = await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches);
    const d = pencere().split('\n'), i = d.findIndex(l => /^\s*Window #\d+ Window\{/.test(l) && l.includes(PKG + '/')), blok = i < 0 ? '' : d.slice(i, i + 30).join('\n');
    return { koyu, bilgi: /mAttrs=/.test(blok), koyuSimge: /LIGHT_STATUS_BARS/.test(blok) }; };
  const gece = v => adb('shell', 'cmd', 'uimode', 'night', v), o = {};
  for (const v of ['no', 'yes', 'no']){
    gece(v); await sleep(3000); if (!(await gorunenSayfa())) throw new Error('sayfa görünmüyor');
    let r = await oku(); for (let n = 0; n < 5 && (r.koyu !== (v === 'yes') || r.koyuSimge === r.koyu); n++){ await sleep(1500); r = await oku(); }
    o[v + (o[v] ? '2' : '')] = r; if (v === 'yes') await shot('08-koyu-tema');
  }
  if (!o.no.bilgi){ note('warning', 'koyu tema bu emülatörde ölçülemedi: ' + JSON.stringify(o)); return; }
  check('telefon koyu temaya geçince sayfa da geçiyor, açığa dönünce dönüyor', !o.no.koyu && o.yes.koyu && !o.no2.koyu, JSON.stringify(o));
  check('koyu temaya geçince durum çubuğunun simgeleri de değişiyor', o.no.koyuSimge && !o.yes.koyuSimge && o.no2.koyuSimge, JSON.stringify(o));
});

// 9) Telefonun yazı boyutu büyütülünce sayfanın yazısı büyümemeli (büyürse düğmelerden taşar). Ayar değişince Android etkinliği baştan kurar: en sonda denenir.
await part('büyük yazı ayarı', async () => {
  const en = () => page.evaluate(() => { const s = document.createElement('span'); s.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;white-space:nowrap;font:40px sans-serif'; s.textContent = 'Nini says hello'; document.body.appendChild(s); const w = s.getBoundingClientRect().width; s.remove(); return Math.round(w * 10) / 10; });
  const a = await en();
  adb('shell', 'settings', 'put', 'system', 'font_scale', '1.3'); await sleep(4000);
  let b = 0;
  try { launch(); await sleep(3000); if (!(await gorunenSayfa(60000))) throw new Error('yazı ayarı değişince sayfa görünmedi'); b = await en(); await shot('09-buyuk-yazi'); }
  finally { adb('shell', 'settings', 'put', 'system', 'font_scale', '1.0'); }
  check('telefonun büyük yazı ayarı sayfayı bozmuyor', a > 0 && a === b, `yazı genişliği ${a} → ${b}`);
});

const don = donanlar();
if (don.length) note('notice', 'emülatörde donan/çöken: ' + don.join(' | '));
check('oyun hiç donmadı ve çökmedi', !don.some(l => l.includes(PKG) || /^okunamadı/.test(l)), don.filter(l => l.includes(PKG) || /^okunamadı/.test(l)).join(' | '));
// Uygulamanın içindeki dosyaları (https://localhost) hep telefonun kendisi yanıtlar; "bağlantı reddedildi" ancak kapatılmakta olan eski sayfada görülebilir.
// Görünen sayfadaki her hata ve eski sayfanın öteki bütün hataları yine hatadır.
const eski = errors.filter(e => e.p !== page && /ERR_CONNECTION_REFUSED · https:\/\/localhost\//.test(e.m)), gercek = errors.filter(e => !eski.includes(e));
if (eski.length) note('warning', `Android'in kapattığı eski sayfada yarım kalan istek (görünen sayfa: ${sayfalar.indexOf(page) + 1}): ` + eski.slice(0, 3).map(e => e.m).join(' | '));
check('hiç sayfa hatası yok', gercek.length === 0, gercek.slice(0, 3).map(e => e.m).join(' | ') + (gercek.length ? ` · görünen sayfa: ${sayfalar.indexOf(page) + 1}` : ''));
try { await dev.close(); } catch (e) {}
const bad = results.filter(r => !r.ok).length;
note(bad ? 'warning' : 'notice', `${results.length - bad}/${results.length} denetim geçti: ` + results.filter(r => r.ok).map(r => '✓ ' + r.name).join(' · '));
process.exit(bad ? 1 : 0);

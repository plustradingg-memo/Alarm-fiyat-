// Tablet emülatöründe deneme APK'sını kurar ve sayfanın tablette büyütülerek açıldığını dener
// (index.html başındaki tablet betiği + MainActivity'deki useWideViewPort).
// Beklenen: kısa kenar 700 pikselden büyükse düzen genişliği = (yönelimdeki genişlik) × 600 / kısa kenar; değilse cihaz genişliği.
// GitHub Actions'ta (bubu-mobil.yml → android-tablet) çalışır. Ekran görüntüleri <çıktı-klasörü>'ne kaydedilir.
//
// Playwright kullanılmaz: tablet emülatörü sayfayı yavaş çizdiği için Playwright'ın WebView bağlantısı açılışta takılıyordu.
// Bunun yerine WebView'in DevTools soketine adb üzerinden doğrudan bağlanılır (Node'un kendi fetch ve WebSocket'i).
// Dokunuş da gerçek parmak gibi verilir: adb "input tap" ekran pikseliyle; sayfa koordinatı büyütme oranıyla çevrilir.
//
// Kullanım:  node tablet-check.mjs <app-debug.apk> <çıktı-klasörü>     (adb, Node 22 ve çalışan bir emülatör gerekir)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [apk, out = 'tablet-shots'] = process.argv.slice(2);
const PKG = 'com.niniingilizce.app';
const PORT = 9333;
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Her adb çağrısının süre sınırı var: bir yerde takılıp sessizce beklemesin.
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', timeout: 180000 });
const T0 = Date.now();
const step = msg => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)} sn] ${msg}`);
const within = (ms, what, p) => Promise.race([p, sleep(ms).then(() => { throw new Error(`${what}: ${ms / 1000} sn içinde bitmedi`); })]);
// Genel bekçi: 12 dakikada bitmezse nerede kaldığını yazar ve hatayla çıkar (iş akışının 30 dakikalık sınırına takılmadan).
let where = 'başlangıç';
setTimeout(() => { console.log(`::error title=Tablet HATA::12 dakikada bitmedi; son adım: ${where}`); process.exit(1); }, 12 * 60000).unref();
const at = msg => { where = msg; step(msg); };
const note = (level, msg) => console.log(`::${level} title=Tablet${level === 'error' ? ' HATA' : ''}::${String(msg).replace(/\r?\n/g, ' ').slice(0, 900)}`);
const launch = () => adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`);
const safe = (f, d = '') => { try { return f(); } catch (e) { return d || ('hata: ' + String(e.message || e).split('\n')[0]); } };
let bad = 0;
const check = (name, ok, info = '') => { if (ok) console.log(`✓ ${name} — ${info}`); else { bad++; note('error', `✗ ${name} — ${info}`); } };

// Ekran görüntüsü adb ile alınır (WebView'den bağımsız; ekranda ne varsa o).
const shot = name => { at('ekran görüntüsü: ' + name); try { fs.writeFileSync(path.join(out, name + '.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { timeout: 30000, maxBuffer: 64 << 20 })); } catch (e) { note('warning', `ekran görüntüsü alınamadı (${name})`); } };

// Büyük çıktılı adb komutları (logcat, dumpsys) için geniş arabellek.
const adbBig = (...a) => execFileSync('adb', a, { encoding: 'utf8', timeout: 120000, maxBuffer: 64 << 20 });
const appPid = () => safe(() => adb('shell', 'pidof', PKG).trim().split(/\s+/)[0], '');
// Android 11+ her kapanışın nedenini kaydeder (çökme, yerel çökme, bellek yetmezliği, donma...).
const exitInfo = () => safe(() => adbBig('shell', 'dumpsys', 'activity', 'exit-info', PKG), '').split('\n')
  .filter(l => /ApplicationExitInfo|reason=|description=|status=|importance=|timestamp=|pss=|rss=/.test(l)).slice(0, 30).map(l => l.trim()).join('\n');

// Bir şey ters giderse: uygulama yaşıyor mu, neden kapandı, ekranda ne var, Android ne diyor?
let probed = false;
function probe(){
  probed = true;
  console.log('----- yoklama -----');
  console.log('uygulama süreci:', appPid() || 'yok');
  console.log('odak:', safe(() => (adb('shell', 'dumpsys', 'window').split('\n').find(l => /mCurrentFocus/.test(l)) || '').trim()));
  console.log('soketler:', safe(() => adbBig('shell', 'cat', '/proc/net/unix').split('\n').filter(l => /devtools/.test(l)).map(l => l.split('@')[1]).join(', ')));
  console.log('kapanış kayıtları (exit-info):\n' + (exitInfo() || 'yok'));
  shot('00-takilma');
  console.log('----- çökme kaydı (logcat -b crash) -----');
  for (const l of safe(() => adbBig('logcat', '-b', 'crash', '-d', '-v', 'brief'), '').split('\n').filter(l => l.trim()).slice(-60)) console.log(l.slice(0, 300));
  console.log('----- logcat (son ilgili satırlar) -----');
  const lc = safe(() => adbBig('logcat', '-d', '-v', 'brief'), '');
  for (const l of lc.split('\n').filter(l => /chromium|AndroidRuntime|FATAL|ANR|Capacitor|cr_|niniingilizce|lowmemorykiller|lmkd|DEBUG\s*\(|libc\s*\(|has died|Killing/i.test(l)).slice(-80)) console.log(l.slice(0, 300));
}
const fail = msg => { note('error', msg); probe(); process.exit(1); };

// ---------- DevTools bağlantısı ----------
const getJSON = async u => { const r = await within(10000, u, fetch(`http://127.0.0.1:${PORT}${u}`)); return r.json(); };
let ws = null, nextId = 0, closedAt = 0;
const waiting = new Map(), errors = [];
function connect(url){
  return within(15000, 'WebSocket', new Promise((res, rej) => {
    ws = new WebSocket(url.replace(/^ws:\/\/[^/]+/, `ws://127.0.0.1:${PORT}`));
    ws.onopen = () => res();
    ws.onerror = () => rej(new Error('WebSocket açılmadı'));
    // Bağlantı koparsa (uygulama kapandıysa) bekleyen komutlar hemen hatayla döner.
    ws.onclose = () => { closedAt = Date.now(); for (const r of waiting.values()) r({ error: { message: 'DevTools bağlantısı koptu' } }); waiting.clear(); };
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id && waiting.has(d.id)){ waiting.get(d.id)(d); waiting.delete(d.id); return; }
      if (d.method === 'Runtime.exceptionThrown'){ const x = d.params.exceptionDetails; errors.push((x.exception && x.exception.description || x.text || '').split('\n')[0]); }
    };
  }));
}
const send = (method, params = {}, ms = 15000) => within(ms, method, new Promise(res => { const i = ++nextId; waiting.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }));
// Sayfada bir ifadeyi çalıştırır, değerini döndürür (sayfadaki hata da hata olarak gelir).
async function js(expression, ms){
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, ms);
  if (r.error) throw new Error(r.error.message);
  if (r.result.exceptionDetails) throw new Error('sayfa hatası: ' + (r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description || r.result.exceptionDetails.text).split('\n')[0]);
  return r.result.result.value;
}
async function waitFor(what, expression, ms){
  const end = Date.now() + ms;
  for (;;){
    if (closedAt) throw new Error(`${what}: DevTools bağlantısı koptu (uygulama süreci: ${appPid() || 'yok'})`);
    const v = await js(expression).catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`${what}: ${ms / 1000} sn içinde olmadı`);
    await sleep(500);
  }
}
async function findTarget(tries){
  for (let k = 0; k < tries; k++){
    const list = (await getJSON('/json/list').catch(() => [])).filter(t => t.type === 'page' && /^https:\/\/localhost\//.test(t.url) && t.webSocketDebuggerUrl);
    // Etkinlik yeniden kurulduysa kısa süre iki sayfa olabilir: görünür olan (yoksa en yenisi) seçilir.
    const vis = list.filter(t => safe(() => JSON.parse(t.description || '{}').visible, false) === true);
    const t = vis[vis.length - 1] || list[list.length - 1];
    if (t) return t;
    await sleep(1000);
  }
  return null;
}

// Uygulama sürecini ve WebView'in DevTools soketini bekler, soketi bilgisayara yönlendirir.
let lastPid = '';
async function forwardSocket(){
  at('uygulama süreci ve DevTools soketi bekleniyor');
  for (let k = 0; k < 60; k++){
    const pid = appPid();
    if (pid && /^\d+$/.test(pid) && safe(() => adbBig('shell', 'cat', '/proc/net/unix'), '').includes(`webview_devtools_remote_${pid}`)){
      lastPid = pid;
      safe(() => adb('forward', '--remove', `tcp:${PORT}`));
      adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
      return pid;
    }
    if (k === 30) launch();
    await sleep(1000);
  }
  throw new Error('WebView DevTools soketi 60 sn içinde açılmadı');
}
// Sayfaya bağlanır ve ana sayfanın gelmesini bekler.
async function attachPage(){
  at('sayfa hedefi bekleniyor');
  const target = await findTarget(60);
  if (!target) throw new Error('WebView sayfası DevTools listesinde görünmedi');
  at('sayfaya bağlanılıyor');
  closedAt = 0;
  await connect(target.webSocketDebuggerUrl);
  await send('Runtime.enable');
  at('ana sayfa bekleniyor');
  const t0 = Date.now();
  // Yeni kurulan oyun kullanıcı adı ekranıyla açılır: "Tamam" düğmesine basılınca ana sayfa gelir.
  await waitFor('ana sayfa', `(() => { if (document.readyState !== 'complete') return false; if (document.getElementById('groups')) return true; const b = document.querySelector('.rw-ok'); if (b && !window.__adBasildi){ window.__adBasildi = 1; setTimeout(() => b.click(), 900); } return false; })()`, 90000);
  step(`ana sayfa ${((Date.now() - t0) / 1000).toFixed(1)} sn'de geldi`);
}
// Uygulamanın açık ve ana sayfanın hazır olmasını sağlar.
// Android sistem yapılandırmasını değiştirince (emülatörde açılıştan kısa süre sonra oluyor) etkinliği baştan kurar:
// WebView silinip yenisi gelir, DevTools bağlantısı kopar ama uygulama süreci aynıdır. Bu çökme değildir: yeni sayfaya bağlanılır.
// Süreç kapanmışsa Android'in kapanış kaydına bakılır: çökme, donma ya da bellek yetmezliği hata sayılır.
const CRASH = /reason=\d+ \((CRASH|CRASH_NATIVE|ANR|LOW_MEMORY|INITIALIZATION_FAILURE|EXCESSIVE_RESOURCE_USAGE)\)/;
let rebuilt = 0, crashed = false;
async function ready(){
  let lastErr = null;
  for (let attempt = 0; attempt < 4; attempt++){
    try {
      if (!appPid()){ at('uygulama açılıyor'); launch(); }
      await forwardSocket();
      await attachPage();
      return;
    } catch (e) {
      lastErr = e;
      try { if (ws) ws.close(); } catch (x) {}
      const pid = appPid();
      if (pid && pid === lastPid){
        rebuilt++;
        note('warning', `sayfa yeniden kuruldu (${e.message}); uygulama süreci ${pid} çalışıyor, ekran: ${safe(() => (adb('shell', 'dumpsys', 'window').split('\n').find(l => /mCurrentFocus/.test(l)) || '').trim())} — yeni sayfaya bağlanılıyor`);
        await sleep(2000);
        continue;
      }
      const rec = exitInfo().split(/ApplicationExitInfo #1/)[0];   // en son kapanış kaydı
      const why = (rec.match(/reason=\d+ \([A-Z_]+\)/) || ['neden kaydı yok'])[0] + ((rec.match(/description=.*/) || [''])[0] ? ' · ' + rec.match(/description=.*/)[0] : '');
      if (CRASH.test(rec) && (!lastPid || rec.includes('pid=' + lastPid))){
        crashed = true;
        check('uygulama çökmeden açılıyor', false, `${e.message} · ${why}`);
        probe();
      } else note('warning', `uygulama süreci kapanmış ama çökme kaydı yok (${why}); yeniden açılıyor`);
    }
  }
  fail('ana sayfaya ulaşılamadı: ' + (lastErr && lastErr.message));
}
// Adımlar arasında sayfa yeniden kurulduysa yeniden bağlanır.
async function ensure(){ if (closedAt){ rebuilt++; note('warning', `DevTools bağlantısı koptu (uygulama süreci: ${appPid() || 'yok'}); yeniden bağlanılıyor`); await ready(); } }

// ---------- açılış ----------
at('emülatörün paket yöneticisi bekleniyor');
for (let k = 0; k < 30; k++){ try { if (adb('shell', 'pm', 'path', 'android').includes('package:')) break; } catch (e) {} await sleep(4000); }
note('notice', `cihaz: ${safe(() => adb('shell', 'getprop', 'ro.product.model').trim())}, ekran ${safe(() => adb('shell', 'wm', 'size').trim())}, ${safe(() => adb('shell', 'wm', 'density').trim())}`);
at('APK kuruluyor');
adb('install', '-r', apk);
await ready();
// Açılıştaki olası yeniden kurulum bitsin: sayfa birkaç saniye bağlı kalmalı.
await sleep(4000);
await ensure();
if (!crashed) check('uygulama çökmeden açılıyor', true, rebuilt ? `Android sayfayı ${rebuilt} kez yeniden kurdu (sistem yapılandırma değişikliği), uygulama kendini yeniledi` : 'ilk açılışta');
// Pencere ölçüsü (ekran pikseli): hedefin açıklaması sayfa görünür olunca dolar.
let desc = {};
for (let k = 0; k < 15 && !desc.width; k++){ const t = await findTarget(3); desc = safe(() => JSON.parse((t && t.description) || '{}'), {}); if (!desc.width) await sleep(1000); }
note('notice', `pencere ${desc.width}×${desc.height} (ekran pikseli), üstten ${desc.screenY}`);

// ---------- ölçüler ----------
await ensure();
const m = await js(`({
  meta: document.querySelector('meta[name="viewport"]').getAttribute('content'),
  iw: innerWidth, ih: innerHeight, sw: screen.width, sh: screen.height,
  scale: window.visualViewport ? Math.round(visualViewport.scale * 100) / 100 : null,
  dpr: devicePixelRatio, cw: document.documentElement.clientWidth,
  over: document.documentElement.scrollWidth > innerWidth + 1
})`);
note('notice', `ölçüler: ${JSON.stringify(m)}`);
const expectWidth = m => {
  const a = Math.min(m.sw, m.sh), b = Math.max(m.sw, m.sh), land = m.iw > m.ih;
  return a >= 700 ? Math.round((land ? b : a) * 600 / a) : (land ? b : a);
};
const want = expectWidth(m);
check('düzen genişliği tablete göre ayarlanıyor', Math.abs(m.iw - want) <= 2, `beklenen ${want}, olan ${m.iw}`);
check('sayfa ekranı yatayda taşmadan dolduruyor', m.cw <= m.iw + 1 && !m.over, `clientWidth ${m.cw}, innerWidth ${m.iw}, taşma ${m.over}`);
shot('01-ana-sayfa');

// Sayfa koordinatı (CSS pikseli) → ekran pikseli: pencere genişliği / sayfa genişliği; üstte durum çubuğu kadar kayma.
const winW = Number(desc.width) || 0, winX = Number(desc.screenX) || 0, winY = Number(desc.screenY) || 0;
const toScreen = (x, y) => { const k = winW / m.iw; return { x: Math.round(winX + x * k), y: Math.round(winY + y * k) }; };

// ---------- kelime kartı ve sürükle-bırak oyunu: büyütülmüş ekranda dokunuş doğru yere gidiyor mu? ----------
at('kelime kartı');
await ensure();
// Duraklar sırayla açıldığı için denetimde ayarlardan "hepsi açık" seçilir.
await js(`(() => { window.__bubu.settings(); const b = document.querySelector('.settings-modal [data-act="set"][data-k="durakAcik"][data-v="true"]'); if (b) b.click(); const c = document.querySelector('.settings-modal [data-act="close"]'); if (c) c.click(); return !!b; })()`).catch(e => note('warning', e.message));
await sleep(600);
await js(`window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === 'animals2'))`).catch(e => note('warning', e.message));
await sleep(3000);
shot('02-kelime-karti');

at('sınıflandırma oyunu');
await ensure();
try {
  await js(`window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === 'sort_animals'))`);
  await waitFor('sınıflandırma oyunu', `!!document.querySelector('#field[data-want]')`, 20000);
  await sleep(1500);
  const before = await js(`(() => {
    const f = document.querySelector('#field'), w = f.dataset.want, b = document.querySelector('.sort-bin[data-b="' + w + '"]');
    const r = b.getBoundingClientRect();
    return { want: w, x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (!winW) throw new Error('pencere ölçüsü bilinmiyor');
  const p = toScreen(before.x, before.y);
  note('notice', `dokunuş: kutu "${before.want}" sayfada (${Math.round(before.x)}, ${Math.round(before.y)}) → ekranda (${p.x}, ${p.y})`);
  adb('shell', 'input', 'tap', String(p.x), String(p.y));
  await sleep(1500);
  // Doğru kutuya dokunulunca kutu "chosen" olur ve resim kutuya uçar; sonraki tur cümle bitince gelir.
  const look = () => js(`(() => { const c = document.querySelector('.sort-bin.chosen'); return { chosen: c ? c.dataset.b : '', gone: !!document.querySelector('#sortitem.gone'), want: (document.querySelector('#field') || { dataset: {} }).dataset.want || '' }; })()`);
  let after = await look();
  if (!(after.chosen === before.want && after.gone) && after.want === before.want){
    // Tanı: dokunulan noktanın üstünde ne var, hangi kutu sallandı, odak uygulamada mı? Sonra bir kez daha dokunulur.
    const d = await js(`(() => { const e = document.elementFromPoint(${before.x}, ${before.y}); const soft = [...document.querySelectorAll('.sort-bin.soft')].map(b => b.dataset.b).join(','); return { at: e ? (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().replace(/\\s+/g, '.') : '')) : 'yok', soft, modal: !document.querySelector('#modal-root').hidden }; })()`).catch(e => ({ hata: e.message }));
    note('warning', `ilk dokunuş işlenmedi · noktadaki öğe: ${JSON.stringify(d)} · odak: ${safe(() => adb('shell', 'dumpsys', 'window').split('\n').find(l => l.includes('mCurrentFocus')) || '').trim().slice(0, 140)}; bir kez daha dokunuluyor`);
    adb('shell', 'input', 'tap', String(p.x), String(p.y));
    await sleep(1500);
    after = await look();
  }
  shot('03-siniflandirma');
  check('büyütülmüş ekranda dokunuş doğru kutuya gidiyor', (after.chosen === before.want && after.gone) || after.want !== before.want, `istenen kutu ${before.want}, seçilen ${after.chosen || 'yok'}`);
} catch (e) { check('sınıflandırma oyunu (çöktü)', false, e.message.split('\n')[0]); }

check('hiç sayfa hatası yok', errors.length === 0, errors.slice(0, 3).join(' | '));
at('bitti');
try { ws.close(); } catch (e) {}
safe(() => adb('forward', '--remove', `tcp:${PORT}`));
note(bad ? 'warning' : 'notice', bad ? `${bad} denetim geçmedi` : 'tablet denetimlerinin hepsi geçti');
if (bad && !probed) probe();
process.exit(bad ? 1 : 0);

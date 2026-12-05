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

// Bir şey ters giderse: uygulama yaşıyor mu, ekranda ne var, Android ne diyor?
function probe(){
  console.log('----- yoklama -----');
  console.log('uygulama süreci:', safe(() => adb('shell', 'pidof', PKG).trim(), 'yok') || 'yok');
  console.log('odak:', safe(() => (adb('shell', 'dumpsys', 'window').split('\n').find(l => /mCurrentFocus/.test(l)) || '').trim()));
  console.log('soketler:', safe(() => adb('shell', 'cat', '/proc/net/unix').split('\n').filter(l => /devtools/.test(l)).map(l => l.split('@')[1]).join(', ')));
  shot('00-takilma');
  console.log('----- logcat (son ilgili satırlar) -----');
  const lc = safe(() => adb('logcat', '-d', '-v', 'brief'), '');
  for (const l of lc.split('\n').filter(l => /chromium|AndroidRuntime|FATAL|ANR|Capacitor|cr_|niniingilizce/i.test(l)).slice(-60)) console.log(l.slice(0, 300));
}
const fail = msg => { note('error', msg); probe(); process.exit(1); };

// ---------- DevTools bağlantısı ----------
const getJSON = async u => { const r = await within(10000, u, fetch(`http://127.0.0.1:${PORT}${u}`)); return r.json(); };
let ws = null, nextId = 0;
const waiting = new Map(), errors = [];
function connect(url){
  return within(15000, 'WebSocket', new Promise((res, rej) => {
    ws = new WebSocket(url.replace(/^ws:\/\/[^/]+/, `ws://127.0.0.1:${PORT}`));
    ws.onopen = () => res();
    ws.onerror = () => rej(new Error('WebSocket açılmadı'));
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
    const v = await js(expression).catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`${what}: ${ms / 1000} sn içinde olmadı`);
    await sleep(500);
  }
}

// ---------- açılış ----------
at('emülatörün paket yöneticisi bekleniyor');
for (let k = 0; k < 30; k++){ try { if (adb('shell', 'pm', 'path', 'android').includes('package:')) break; } catch (e) {} await sleep(4000); }
note('notice', `cihaz: ${safe(() => adb('shell', 'getprop', 'ro.product.model').trim())}, ekran ${safe(() => adb('shell', 'wm', 'size').trim())}, ${safe(() => adb('shell', 'wm', 'density').trim())}`);
at('APK kuruluyor');
adb('install', '-r', apk);
at('uygulama açılıyor');
launch();

at('uygulama süreci ve DevTools soketi bekleniyor');
let sock = null;
for (let k = 0; k < 60 && !sock; k++){
  const pid = safe(() => adb('shell', 'pidof', PKG).trim().split(/\s+/)[0], '');
  if (pid && /^\d+$/.test(pid) && safe(() => adb('shell', 'cat', '/proc/net/unix'), '').includes(`webview_devtools_remote_${pid}`)) sock = `webview_devtools_remote_${pid}`;
  else { if (k === 30) launch(); await sleep(1000); }
}
if (!sock) fail('WebView DevTools soketi 60 sn içinde açılmadı');
adb('forward', `tcp:${PORT}`, `localabstract:${sock}`);

at('sayfa hedefi bekleniyor');
let target = null;
for (let k = 0; k < 60 && !target; k++){
  const list = await getJSON('/json/list').catch(() => []);
  target = list.find(t => t.type === 'page' && /^https:\/\/localhost\//.test(t.url) && t.webSocketDebuggerUrl) || null;
  if (!target) await sleep(1000);
}
if (!target) fail('WebView sayfası DevTools listesinde görünmedi');
const desc = safe(() => JSON.parse(target.description || '{}'), {});
note('notice', `sayfa: ${target.url} · pencere ${desc.width}×${desc.height} (ekran pikseli), üstten ${desc.screenY}`);

at('sayfaya bağlanılıyor');
try { await connect(target.webSocketDebuggerUrl); await send('Runtime.enable'); }
catch (e) { fail('DevTools bağlantısı: ' + e.message); }

at('ana sayfa bekleniyor');
try { await waitFor('ana sayfa', `document.readyState === 'complete' && !!document.getElementById('groups')`, 90000); }
catch (e) { fail(e.message); }
await sleep(2000);

// ---------- ölçüler ----------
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
await js(`window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === 'animals2'))`).catch(e => note('warning', e.message));
await sleep(3000);
shot('02-kelime-karti');

at('sınıflandırma oyunu');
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
  const after = await js(`(() => { const c = document.querySelector('.sort-bin.chosen'); return { chosen: c ? c.dataset.b : '', gone: !!document.querySelector('#sortitem.gone'), want: (document.querySelector('#field') || { dataset: {} }).dataset.want || '' }; })()`);
  shot('03-siniflandirma');
  check('büyütülmüş ekranda dokunuş doğru kutuya gidiyor', (after.chosen === before.want && after.gone) || after.want !== before.want, `istenen kutu ${before.want}, seçilen ${after.chosen || 'yok'}`);
} catch (e) { check('sınıflandırma oyunu (çöktü)', false, e.message.split('\n')[0]); }

check('hiç sayfa hatası yok', errors.length === 0, errors.slice(0, 3).join(' | '));
at('bitti');
try { ws.close(); } catch (e) {}
safe(() => adb('forward', '--remove', `tcp:${PORT}`));
note(bad ? 'warning' : 'notice', bad ? `${bad} denetim geçmedi` : 'tablet denetimlerinin hepsi geçti');
if (bad) probe();
process.exit(bad ? 1 : 0);

// Tablet emülatöründe deneme APK'sını kurar ve sayfanın tablette büyütülerek açıldığını dener
// (index.html başındaki tablet betiği + MainActivity'deki useWideViewPort).
// Beklenen: kısa kenar 700 pikselden büyükse düzen genişliği = (yönelimdeki genişlik) × 600 / kısa kenar; değilse cihaz genişliği.
// GitHub Actions'ta (bubu-mobil.yml → android-tablet) çalışır. Ekran görüntüleri <çıktı-klasörü>'ne kaydedilir.
//
// Kullanım:  node tablet-check.mjs <app-debug.apk> <çıktı-klasörü>     (adb ve çalışan bir emülatör gerekir)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// Tanı için Playwright'ın DevTools trafiği (son 80 satır, kısaltılmış) bellekte tutulur; takılırsa yazdırılır.
process.env.DEBUG = 'pw:protocol';
const ring = [];
const errWrite = process.stderr.write.bind(process.stderr);
process.stderr.write = (chunk, ...rest) => {
  const t = String(chunk);
  if (/pw:protocol/.test(t)){ for (const l of t.split('\n')) if (l.trim()){ ring.push(l.replace(/\s+/g, ' ').slice(0, 260)); if (ring.length > 80) ring.shift(); } return true; }
  return errWrite(chunk, ...rest);
};
const require = createRequire(import.meta.url);
const { _android } = require('playwright-core');
const [apk, out = 'tablet-shots'] = process.argv.slice(2);
const PKG = 'com.niniingilizce.app';
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Her adb çağrısının süre sınırı var: önceki sürüm bir yerde takılıp 30 dakika hiçbir şey yazmadan bekledi.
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
let bad = 0;
// Playwright'tan bağımsız yoklama: uygulama yaşıyor mu, sayfa (DevTools üzerinden) yanıt veriyor mu, Android ne diyor?
const safe = (f, d = '') => { try { return f(); } catch (e) { return d || ('hata: ' + String(e.message || e).split('\n')[0]); } };
async function probe(){
  console.log('----- Playwright DevTools trafiği (son satırlar) -----');
  for (const l of ring) console.log(l);
  console.log('----- yoklama -----');
  const pid = safe(() => adb('shell', 'pidof', PKG).trim(), 'yok');
  console.log('uygulama süreci:', pid || 'yok');
  console.log('odak:', safe(() => (adb('shell', 'dumpsys', 'window').split('\n').find(l => /mCurrentFocus/.test(l)) || '').trim()));
  console.log('soketler:', safe(() => adb('shell', 'cat', '/proc/net/unix').split('\n').filter(l => /devtools/.test(l)).map(l => l.split('@')[1]).join(', ')));
  try { fs.writeFileSync(path.join(out, '00-takilma.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { timeout: 30000, maxBuffer: 64 << 20 })); console.log('ekran görüntüsü: 00-takilma.png'); } catch (e) { console.log('ekran görüntüsü alınamadı'); }
  const sock = pid && pid !== 'yok' ? `webview_devtools_remote_${pid.split(' ')[0]}` : null;
  if (sock){
    try {
      safe(() => adb('forward', 'tcp:9333', 'localabstract:' + sock));
      const get = async u => { const r = await within(10000, u, fetch('http://127.0.0.1:9333' + u)); return r.json(); };
      console.log('json/version:', JSON.stringify(await get('/json/version')).slice(0, 300));
      const list = await get('/json/list');
      console.log('hedefler:', JSON.stringify(list.map(t => ({ type: t.type, url: t.url, title: t.title, attached: t.attached, empty: t.description }))).slice(0, 700));
      const pg = list.find(t => t.type === 'page');
      if (pg && pg.webSocketDebuggerUrl){
        const ws = new WebSocket(pg.webSocketDebuggerUrl.replace(/^ws:\/\/[^/]+/, 'ws://127.0.0.1:9333'));
        await within(10000, 'WebSocket', new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('WebSocket açılmadı')); }));
        let id = 0; const wait = new Map();
        ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)){ wait.get(d.id)(d); wait.delete(d.id); } };
        const send = (method, params = {}) => within(10000, method, new Promise(res => { const i = ++id; wait.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }));
        const ev = await send('Runtime.evaluate', { returnByValue: true, expression: `JSON.stringify({ rs: document.readyState, iw: innerWidth, ih: innerHeight, sw: screen.width, sh: screen.height, dpr: devicePixelRatio, vis: document.visibilityState, meta: document.querySelector('meta[name="viewport"]').content, groups: !!document.getElementById('groups'), app: (document.getElementById('app') || {}).innerHTML ? document.getElementById('app').innerHTML.length : 0 })` }).catch(e => ({ error: e.message }));
        console.log('Runtime.evaluate:', JSON.stringify(ev).slice(0, 600));
        const raf = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `new Promise(r => requestAnimationFrame(() => r('kare çizildi')))` }).catch(e => ({ error: e.message }));
        console.log('requestAnimationFrame:', JSON.stringify(raf).slice(0, 200));
        ws.close();
      }
    } catch (e) { console.log('DevTools yoklaması olmadı:', String(e.message || e).split('\n')[0]); }
  }
  console.log('----- logcat (son ilgili satırlar) -----');
  const lc = safe(() => adb('logcat', '-d', '-v', 'brief'), '');
  for (const l of lc.split('\n').filter(l => /chromium|AndroidRuntime|FATAL|ANR|Capacitor|cr_|WebView|niniingilizce/i.test(l)).slice(-60)) console.log(l.slice(0, 300));
}
const check = (name, ok, info = '') => { if (ok) console.log(`✓ ${name} — ${info}`); else { bad++; note('error', `✗ ${name} — ${info}`); } };

at('emülatörün paket yöneticisi bekleniyor');
for (let k = 0; k < 30; k++){ try { if (adb('shell', 'pm', 'path', 'android').includes('package:')) break; } catch (e) {} await sleep(4000); }
at(`ekran ${adb('shell', 'wm', 'size').trim()}, yoğunluk ${adb('shell', 'wm', 'density').trim()}`);
at('cihaza bağlanılıyor');
// Yardımcı sürücü kurulmaz: yalnızca WebView'e (Chrome DevTools) ve adb'ye ihtiyaç var; sürücü kurulumu tablette takılıyordu.
const [dev] = await within(120000, 'cihaz listesi', _android.devices({ omitDriverInstall: true }));
if (!dev) { note('error', 'emülatör bulunamadı'); process.exit(1); }
note('notice', `cihaz: ${dev.serial()}, ${adb('shell', 'getprop', 'ro.product.model').trim()}, ekran ${adb('shell', 'wm', 'size').trim()}`);
at('APK kuruluyor');
adb('install', '-r', apk);
at('uygulama açılıyor');
launch();
let wv = null;
for (let k = 0; k < 3 && !wv; k++){
  try { wv = await dev.webView({ pkg: PKG }, { timeout: 40000 }); }
  catch (e) { note('warning', `WebView bağlantısı ${k + 1}. deneme olmadı: ${e.message.split('\n')[0]}`); launch(); await sleep(3000); }
}
if (!wv) { note('error', 'WebView\'e bağlanılamadı'); process.exit(1); }
at('WebView sayfası açılıyor');
let page = null;
try { page = await within(60000, 'WebView sayfası', wv.page()); }
catch (e) { note('error', e.message); await probe(); process.exit(1); }
const errors = [];
page.on('pageerror', e => errors.push(e.message));
at('ana sayfa bekleniyor');
await page.waitForSelector('#groups', { timeout: 60000 });
await sleep(2000);
const shot = async name => { at('ekran görüntüsü: ' + name); try { fs.writeFileSync(path.join(out, name + '.png'), await within(30000, 'ekran görüntüsü', dev.screenshot())); } catch (e) { note('warning', e.message.split('\n')[0]); } };

const metrics = () => page.evaluate(() => ({
  meta: document.querySelector('meta[name="viewport"]').getAttribute('content'),
  iw: innerWidth, ih: innerHeight, sw: screen.width, sh: screen.height,
  scale: window.visualViewport ? Math.round(visualViewport.scale * 100) / 100 : null,
  dpr: devicePixelRatio, cw: document.documentElement.clientWidth
}));
const expectWidth = m => {
  const a = Math.min(m.sw, m.sh), b = Math.max(m.sw, m.sh), land = m.iw > m.ih;
  return a >= 700 ? Math.round((land ? b : a) * 600 / a) : (land ? b : a);
};
const m = await metrics();
note('notice', `ölçüler: ${JSON.stringify(m)}`);
const want = expectWidth(m);
check('düzen genişliği tablete göre ayarlanıyor', Math.abs(m.iw - want) <= 2, `beklenen ${want}, olan ${m.iw}`);
check('sayfa ekranı yatayda taşmadan dolduruyor', m.cw <= m.iw + 1 && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)), `scrollWidth/innerWidth`);
await shot('01-ana-sayfa');

// Bir kelime kartı ve bir sürükle-bırak oyunu: büyütülmüş ekranda dokunuş doğru yere gidiyor mu?
await page.evaluate(() => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === 'animals2')));
await sleep(3000);
await shot('02-kelime-karti');
at('sınıflandırma oyunu');
await page.evaluate(() => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === 'sort_animals')));
await page.waitForSelector('#field[data-want]', { timeout: 20000 });
await sleep(1500);
const want1 = await page.$eval('#field', e => e.dataset.want);
const box = await page.$eval(`.sort-bin[data-b="${want1}"]`, e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await page.touchscreen.tap(box.x, box.y);
await sleep(1500);
const after = await page.$eval('#field', e => e.dataset.want || '').catch(() => '');
const okCount = await page.$$eval('.dots .on, .round-dots .on, .progress .on', els => els.length).catch(() => 0);
await shot('03-siniflandirma');
check('büyütülmüş ekranda dokunuş doğru kutuya gidiyor', after !== want1 || okCount > 0, `istenen kutu ${want1}, sonra ${after || 'tur değişti'}`);

check('hiç sayfa hatası yok', errors.length === 0, errors.slice(0, 3).join(' | '));
at('bitti');
try { await within(10000, 'kapatma', dev.close()); } catch (e) {}
note(bad ? 'warning' : 'notice', bad ? `${bad} denetim geçmedi` : 'tablet denetimlerinin hepsi geçti');
process.exit(bad ? 1 : 0);

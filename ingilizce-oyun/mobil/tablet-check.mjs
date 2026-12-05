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

const require = createRequire(import.meta.url);
const { _android } = require('playwright-core');
const [apk, out = 'tablet-shots'] = process.argv.slice(2);
const PKG = 'com.bubuingilizce.app';
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8' });
const note = (level, msg) => console.log(`::${level} title=Tablet${level === 'error' ? ' HATA' : ''}::${String(msg).replace(/\r?\n/g, ' ').slice(0, 900)}`);
const launch = () => adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`);
let bad = 0;
const check = (name, ok, info = '') => { if (ok) console.log(`✓ ${name} — ${info}`); else { bad++; note('error', `✗ ${name} — ${info}`); } };

const [dev] = await _android.devices();
if (!dev) { note('error', 'emülatör bulunamadı'); process.exit(1); }
note('notice', `cihaz: ${await dev.model()}, ekran ${adb('shell', 'wm', 'size').trim()}, yoğunluk ${adb('shell', 'wm', 'density').trim()}`);
adb('install', '-r', apk);
launch();
let wv = null;
for (let k = 0; k < 3 && !wv; k++){
  try { wv = await dev.webView({ pkg: PKG }, { timeout: 40000 }); }
  catch (e) { note('warning', `WebView bağlantısı ${k + 1}. deneme olmadı: ${e.message.split('\n')[0]}`); launch(); await sleep(3000); }
}
if (!wv) { note('error', 'WebView\'e bağlanılamadı'); process.exit(1); }
const page = await wv.page();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.waitForSelector('#groups', { timeout: 60000 });
await sleep(2000);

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
fs.writeFileSync(path.join(out, '01-ana-sayfa.png'), await dev.screenshot());

// Bir kelime kartı ve bir sürükle-bırak oyunu: büyütülmüş ekranda dokunuş doğru yere gidiyor mu?
await page.evaluate(() => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === 'animals2')));
await sleep(3000);
fs.writeFileSync(path.join(out, '02-kelime-karti.png'), await dev.screenshot());
await page.evaluate(() => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === 'sort_animals')));
await page.waitForSelector('#field[data-want]', { timeout: 20000 });
await sleep(1500);
const want1 = await page.$eval('#field', e => e.dataset.want);
const box = await page.$eval(`.sort-bin[data-b="${want1}"]`, e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await page.touchscreen.tap(box.x, box.y);
await sleep(1500);
const after = await page.$eval('#field', e => e.dataset.want || '').catch(() => '');
const okCount = await page.$$eval('.dots .on, .round-dots .on, .progress .on', els => els.length).catch(() => 0);
fs.writeFileSync(path.join(out, '03-siniflandirma.png'), await dev.screenshot());
check('büyütülmüş ekranda dokunuş doğru kutuya gidiyor', after !== want1 || okCount > 0, `istenen kutu ${want1}, sonra ${after || 'tur değişti'}`);

check('hiç sayfa hatası yok', errors.length === 0, errors.slice(0, 3).join(' | '));
try { await dev.close(); } catch (e) {}
note(bad ? 'warning' : 'notice', bad ? `${bad} denetim geçmedi` : 'tablet denetimlerinin hepsi geçti');
process.exit(bad ? 1 : 0);

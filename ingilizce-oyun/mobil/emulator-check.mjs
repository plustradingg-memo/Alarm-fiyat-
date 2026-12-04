// Android emülatöründe deneme APK'sını kurar, açar ve oyunun telefonda doğru çalıştığını dener.
// GitHub Actions'ta (bubu-mobil.yml → android-dene) çalışır. Sonuçlar iş akışı notu (::notice / ::error) olarak yazılır,
// ekran görüntüleri emu-shots/ klasörüne kaydedilir.
//
// Kullanım:  node emulator-check.mjs <app-debug.apk> <çıktı-klasörü>     (adb ve çalışan bir emülatör gerekir)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const { _android } = require('playwright-core');
const [apk, out = 'emu-shots'] = process.argv.slice(2);
const PKG = 'com.bubuingilizce.app';
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8' });
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const shot = async (dev, name) => { fs.writeFileSync(path.join(out, name + '.png'), await dev.screenshot()); };

const [dev] = await _android.devices();
if (!dev) throw new Error('emülatör bulunamadı');
console.log('cihaz:', await dev.model(), 'Android', (await dev.shell('getprop ro.build.version.release')).toString().trim());
const wvInfo = adb('shell', 'dumpsys', 'webviewupdate').match(/Current WebView package \(name, version\): \(([^)]*)\)/);
console.log('WebView:', wvInfo ? wvInfo[1] : 'bilinmiyor');

adb('install', '-r', apk);
adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`);
const wv = await dev.webView({ pkg: PKG }, { timeout: 60000 });
const page = await wv.page();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.waitForSelector('#groups', { timeout: 30000 });
await sleep(1500);
await shot(dev, '01-ana-sayfa');

// 1) Uygulama kendini yerel uygulama olarak tanıyor; service worker yok
const env = await page.evaluate(async () => ({
  native: window.__bubu.native,
  cap: window.Capacitor ? `${window.Capacitor.getPlatform && window.Capacitor.getPlatform()} isNative=${window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()} eklentiler=${Object.keys(window.Capacitor.Plugins || {}).join('/')}` : 'Capacitor yok',
  sw: 'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0,
  proto: location.protocol + '//' + location.host,
  ua: navigator.userAgent.replace(/.*Chrome\/([\d.]+).*/, 'Chrome $1')
}));
check('yerel uygulama olarak açıldı, service worker yok', env.native === true && env.sw === 0, `native=${env.native}, sw=${env.sw}, ${env.cap}, ${env.proto}, ${env.ua}`);

// 2) Sesler uygulamanın içinden okunuyor ve çözülüyor
const audio = await page.evaluate(async () => {
  const m = await fetch('audio/us.json').then(r => r.json());
  const buf = await fetch('audio/us-core.mp3').then(r => r.arrayBuffer());
  const core = m.packs.indexOf('core'); const [name, e] = Object.entries(m.clips).find(([, v]) => v[0] === core) || [];
  let dur = 0;
  if (e){ const ctx = new OfflineAudioContext(1, 44100, 44100); const a = await ctx.decodeAudioData(buf.slice(e[1], e[1] + e[2])); dur = a.duration; }
  return { clips: Object.keys(m.clips).length, bytes: buf.byteLength, name, dur };
}).catch(e => ({ err: String(e) }));
check('ses paketi okunuyor ve çözülüyor', !audio.err && audio.dur > 0.2, audio.err || `${audio.clips} klip, çekirdek paket ${(audio.bytes / 1048576).toFixed(1)} MB, “${audio.name}” ${audio.dur.toFixed(2)} sn`);

// 3) Ekran: yatay taşma yok, üst çubuk görünür alanda
const lay = await page.evaluate(() => {
  const t = document.querySelector('.topbar').getBoundingClientRect();
  const cs = getComputedStyle(document.documentElement);
  return { wide: document.scrollingElement.scrollWidth - innerWidth, w: innerWidth, h: innerHeight, top: Math.round(t.top), safeTop: cs.getPropertyValue('--safe-area-inset-top') || '-' };
});
check('ekran taşmıyor', lay.wide <= 0, `${lay.w}×${lay.h}, üst çubuk y=${lay.top}, safe-area-top=${lay.safeTop}`);

// 4) Konu yolu ve bir durak
await page.evaluate(() => window.__bubu.go('group', 'animals'));
await page.waitForSelector('#road .stop'); await sleep(1800);
await shot(dev, '02-konu-yolu');
const road = await page.evaluate(() => ({ stops: document.querySelectorAll('#road .stop').length, wide: document.scrollingElement.scrollWidth - innerWidth }));
check('konu yolu çiziliyor', road.stops > 5 && road.wide <= 0, `${road.stops} durak`);
await page.click('#road .stop.now', { force: true }); await sleep(2500);
await shot(dev, '03-durak');
const inStop = await page.evaluate(() => document.body.classList.contains('focus-mode'));
check('durak açılıyor', inStop);

// 5a) Tanı: geri tuşu olayı JavaScript'e ulaşıyor mu? (sayaç dinleyicisi; oyunun kendi dinleyicisine dokunmaz)
const diag = async () => page.evaluate(() => ({ bk: window.__bk || 0, doc: window.__bkDoc || 0, focus: document.body.classList.contains('focus-mode'), road: !!document.querySelector('#road'), groups: !!document.querySelector('#groups'), hist: history.length, state: JSON.stringify(history.state) }));
await page.evaluate(() => { try { window.Capacitor.Plugins.App.addListener('backButton', () => { window.__bk = (window.__bk || 0) + 1; }); } catch (e) { window.__bkErr = String(e); } document.addEventListener('backbutton', () => { window.__bkDoc = (window.__bkDoc || 0) + 1; }); });
await sleep(500);
const focusWin = (adb('shell', 'dumpsys', 'window').split('\n').find(l => /mCurrentFocus/.test(l)) || '').trim();
console.log('odak:', focusWin, 'önce:', JSON.stringify(await diag()));
// 5) Android geri tuşu: duraktan konuya, konudan ana sayfaya; ana sayfada uygulama kapanmaz, arka plana alınır
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await sleep(1200);
const b1 = await diag();
check('geri tuşu: duraktan konuya döner', !b1.focus && b1.road, JSON.stringify(b1) + ' ' + focusWin.slice(0, 80));
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await sleep(1000);
check('geri tuşu: konudan ana sayfaya döner', await page.evaluate(() => !!document.querySelector('#groups')));
await page.evaluate(() => window.__bubu.settings()); await sleep(800);
await shot(dev, '04-ebeveyn-kosesi');
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await sleep(800);
check('geri tuşu: açık pencereyi kapatır', await page.evaluate(() => document.querySelector('#modal-root').hidden));
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await sleep(1500);
const resumed = adb('shell', 'dumpsys', 'activity', 'activities').split('\n').find(l => /mResumedActivity|topResumedActivity/.test(l)) || '';
check('geri tuşu: ana sayfada uygulama arka plana alınır', !resumed.includes(PKG), resumed.trim().slice(0, 120));
adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`); await sleep(1500);

// 6) Kayıt yedeği: bir ayar değişince uygulamanın kalıcı alanına yazılır
await page.evaluate(() => window.__bubu.settings()); await sleep(600);
await page.click('.settings-modal [data-act="set"][data-k="sfx"][data-v="false"]', { force: true });
await page.click('.settings-modal [data-act="set"][data-k="sfx"][data-v="true"]', { force: true }); await sleep(1500);
const backup = await page.evaluate(async () => { const r = await window.Capacitor.Plugins.Preferences.get({ key: 'bubu-yedek' }); const o = r && r.value ? JSON.parse(r.value) : {}; return Object.keys(o); }).catch(e => ['hata: ' + e]);
check('kayıt uygulamanın kalıcı alanına yedekleniyor', backup.includes('bubu-english-v1'), backup.join(', '));
await page.evaluate(() => document.querySelector('.settings-modal [data-act="close"]').click());

// 7) Evcil dost ve uyku masalları kitaplığı (görüntü için)
await page.evaluate(() => window.__bubu.go('pet')); await sleep(2500); await shot(dev, '05-minik-dostum');
await page.evaluate(() => window.__bubu.go('group', 'bedtime')); await sleep(1500); await shot(dev, '06-uyku-masallari');

check('hiç sayfa hatası yok', errors.length === 0, errors.slice(0, 3).join(' | '));
await dev.close();

for (const r of results) console.log(`::${r.ok ? 'notice' : 'error'} title=Emülatör${r.ok ? '' : ' HATA'}::${r.ok ? '✓' : '✗'} ${r.name}${r.info ? ' — ' + r.info : ''}`.replace(/\r?\n/g, ' '));
const bad = results.filter(r => !r.ok).length;
console.log(`${results.length - bad}/${results.length} denetim geçti`);
process.exit(bad ? 1 : 0);

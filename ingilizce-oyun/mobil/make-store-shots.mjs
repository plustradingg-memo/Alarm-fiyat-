// Mağaza ekran görüntüleri: Google Play telefon (1080×1920), App Store iPhone 6,9" (1320×2868) ve iPad 13" (2064×2752).
// Kullanım (ingilizce-oyun klasöründen):  node mobil/make-store-shots.mjs [çıktı-klasörü]
// Oyun yerel bir sunucudan açılır (resimler ve sesler yüklensin diye), örnek bir çocuğun kaydı yüklenir ve sekiz sahne çekilir.
// Çıktı varsayılan olarak mobil/store-shots/ klasörüne yazılır (depoya eklenmez).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const OUT = path.resolve(process.argv[2] || path.join(here, 'store-shots'));

const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.png': 'image/png', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  const rel = decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html');
  const f = path.join(root, path.normalize(rel));
  if (!f.startsWith(root)){ r.writeHead(403); r.end(); return; }
  fs.readFile(f, (e, d) => { if (e){ r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const URL_ = `http://127.0.0.1:${srv.address().port}/index.html`;

const DEVICES = [
  { dir: 'google-play-telefon', w: 360, h: 640, scale: 3 },     // 1080×1920
  { dir: 'app-store-iphone-6.9', w: 440, h: 956, scale: 3 },    // 1320×2868
  { dir: 'app-store-ipad-13', w: 1032, h: 1376, scale: 2 }      // 2064×2752
];

// isMobile: sayfanın viewport etiketi dikkate alınır (gerçek telefon/tablet gibi); iPad'de tablet büyütmesi görünür.
// Örnek çocuk: birkaç konuda ilerlemiş, evcil dostu var. Gerçek bir kişiye ait bilgi yok.
const done = ['animals1', 'colors1', 'chant1', 'fruits1', 'picnic', 'chant2', 'food1', 'market', 'numbers1'];
const BASE = {
  stars: 46, chest: 46, specials: [],
  settings: { slow: false, accent: 'us', showTr: true, sfx: false, music: false, trVoice: false },
  pet: { kind: 'puppy', day: 4, step: 0, days: 3, v: 3, outfit: [] },
  path: { ok: Object.fromEntries(done.map(id => [id, 1])) }
};
const S46 = { ...BASE, profiles: [{ id: 'p1', name: 'Ada', icon: '🦊' }], me: 'p1' };
// Duraklar sırayla açıldığı için ilerideki sahnelerde "hepsi açık" ayarı kullanılır.
const ACIK = { ...S46, settings: { ...BASE.settings, durakAcik: true } };
const SOK = { ...ACIK, profiles: [{ id: 'p1', name: 'Ada', icon: '🦊' }], me: 'p1', path: { ok: { ...BASE.path.ok, r1_snd1: 1, r1_snd2: 1 } } };

const sleep = ms => new Promise(r => setTimeout(r, ms));
const stopIndex = (p, id) => p.evaluate(id => window.__bubu.path.findIndex(st => st.id === id), id);
async function openStop(p, id){ await p.evaluate(i => window.__bubu.go('stop', i), await stopIndex(p, id)); await p.waitForSelector('.act-body'); }
// Hareketli resimli kitapta kapaktan geçip istenen sayfaya kadar ilerler ("bul" sorularını doğru cevaplar).
async function storyPage(p, n){
  await p.waitForSelector('.sb-cover .next-btn:not([hidden]), .sb[data-page]', { timeout: 40000 });
  await sleep(800);
  if (await p.locator('.sb-cover .next-btn').count()) await p.click('.sb-cover .next-btn', { force: true });
  for (let pg = 1; ; pg++){
    await p.waitForSelector('.sb[data-page]', { timeout: 40000 });
    if (pg === n){ await sleep(3500); return; }
    const want = await p.$eval('.sb', e => e.dataset.want || '');
    if (want){ for (let t = 0; t < 10 && await p.$eval('.sb', e => e.dataset.want || ''); t++){ await p.click(`.sb-a[data-id="${want}"] >> nth=0`, { force: true }).catch(() => {}); await sleep(300); } }
    await p.waitForSelector('.sb .next-btn:not([hidden])', { timeout: 40000 });
    const cur = await p.$eval('.sb', e => e.dataset.page);
    for (let t = 0; t < 10 && await p.$eval('.sb', e => e.dataset.page).catch(() => cur) === cur; t++){ await p.click('.sb .next-btn', { force: true }).catch(() => {}); await sleep(400); }
  }
}
async function next(p){ await p.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 }); await sleep(600); await p.click('.next-btn', { force: true }); }

const SCENES = [
  { name: '01-ana-sayfa', save: S46, act: async p => { await p.waitForSelector('#groups'); await sleep(900); } },
  { name: '02-konu-yolu', save: S46, act: async p => { await p.evaluate(() => window.__bubu.go('group', 'animals')); await p.waitForSelector('#road'); await sleep(1500); } },
  { name: '03-kelime-karti', save: ACIK, act: async p => { await openStop(p, 'animals2'); await p.waitForSelector('.teach'); await sleep(1800); } },
  { name: '04-resimli-kitap', save: ACIK, act: async p => { await openStop(p, 'book_see'); await next(p); await p.waitForSelector('.book-page'); await sleep(1500); } },
  { name: '05-evcil-dost', save: S46, act: async p => { await p.evaluate(() => window.__bubu.go('pet')); await sleep(2500); } },
  { name: '06-macera-kitabi', save: ACIK, act: async p => { await openStop(p, 'bk_pirate'); await storyPage(p, 3); } },
  { name: '07-oyun-parki', save: S46, act: async p => { await p.evaluate(() => window.__bubu.go('park')); await p.waitForSelector('.pk-game'); await sleep(1500); } },
  { name: '08-okuma-kitabi', save: SOK, act: async p => { await openStop(p, 'cls_book'); await p.waitForSelector('[data-act="rbmode"]'); await sleep(700); await p.click('[data-act="rbmode"][data-m="self"]', { force: true }); await p.waitForSelector('.rbook'); await sleep(1200); } }
];

// Sesler kullanıcı dokunuşu beklemeden çalsın; kitap sayfası anlatım bitince ilerler.
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const problems = [];
// Üç cihaz boyu aynı anda çekilir.
await Promise.all(DEVICES.map(async d => {
  fs.mkdirSync(path.join(OUT, d.dir), { recursive: true });
  for (const sc of SCENES){
    const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: d.scale, hasTouch: true, isMobile: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const p = await ctx.newPage();
    p.on('pageerror', e => problems.push(`${d.dir}/${sc.name}: ${e.message}`));
    await p.addInitScript(s => { window.__adsiz = true; localStorage.setItem('bubu-english-v1', JSON.stringify(s)); }, sc.save);
    // Görüntüler mevsimsiz olsun: yılbaşı, bayram gibi özel gün kartının çıkmadığı bir gün (15 Eylül, öğlen).
    await p.addInitScript(() => { const D = Date, fark = new D(2026, 8, 15, 12).getTime() - D.now(); window.Date = class extends D { constructor(...a){ if (a.length) super(...a); else super(D.now() + fark); } static now(){ return D.now() + fark; } }; });
    await p.goto(URL_);
    try {
      await sc.act(p);
      await p.evaluate(() => document.querySelectorAll('body > .hand').forEach(e => e.remove()));
      const file = path.join(OUT, d.dir, sc.name + '.png');
      await p.screenshot({ path: file });
      console.log('✓', path.relative(process.cwd(), file));
    } catch (e){ problems.push(`${d.dir}/${sc.name}: ${e.message.split('\n')[0]}`); }
    await ctx.close();
  }
}));
await browser.close(); srv.close();
if (problems.length){ console.log('\nSorunlar:\n' + problems.join('\n')); process.exit(1); }
console.log(`\n${DEVICES.length * SCENES.length} görüntü: ${OUT}`);

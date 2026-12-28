// iPhone ve iPad'in tarayıcı motoru WebKit'te bütün durakları açar: JS hatası, yatay taşma, ders ekranı ve
// bölüm sonu ekranı (kupa, kelimeler, düğmeler) ekrana sığıyor mu? GitHub Actions'ta (bubu-mobil.yml → webkit) çalışır.
// Sonuçlar iş akışı notu (::error / ::notice) olarak yazılır; ekran görüntüleri <çıktı-klasörü>'ne kaydedilir.
//
// Kullanım:  node webkit-check.mjs <oyun-klasörü> <çıktı-klasörü>      (BROWSER=chromium ile yerelde de denenebilir)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('playwright'); }
const BR = process.env.BROWSER || 'webkit';
const [rootArg = 'ingilizce-oyun', out = 'webkit-shots'] = process.argv.slice(2);
const root = path.resolve(rootArg);
fs.mkdirSync(out, { recursive: true });
const note = (level, msg) => console.log(`::${level} title=WebKit${level === 'error' ? ' HATA' : ''}::${String(msg).replace(/\r?\n/g, ' ').slice(0, 900)}`);
const problems = [];
const bad = (size, msg) => { problems.push(size + ': ' + msg); if (problems.length <= 40) note('error', size + ': ' + msg); };

// Oyun klasörünü yerel sunucudan aç (file:// WebKit'te yerel depolamayı kısıtlar)
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, s) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root)) { s.writeHead(403); s.end(); return; }
  if (f.endsWith(path.sep)) f = path.join(f, 'index.html');
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(d); });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${srv.address().port}/index.html`;

// Boyutlar: Claude uygulamasında / Safari'de iPhone (alt çubuk payı düşülmüş), küçük iPhone, büyük iPhone, iPad, yatay iPhone.
// every: kaç durakta bir bakılır (hepsi = 1).
const SIZES = [
  { tag: 'iphone-393x715', w: 393, h: 715, dark: true, every: 1, shots: ['book_hello', 'greet1'] },
  { tag: 'iphone-se-375x553', w: 375, h: 553, dark: false, every: 2 },
  { tag: 'iphone-max-430x830', w: 430, h: 830, dark: false, every: 5 },
  { tag: 'ipad-820x1180', w: 820, h: 1180, dark: true, every: 5 },
  { tag: 'yatay-844x390', w: 844, h: 390, dark: false, every: 5 },
];
const SAVE = { stars: 30, path: { done: 3, ok: {} }, pet: { kind: 'puppy', day: 1, step: 0, days: 0, v: 2 }, settings: { slow: false, accent: 'us', showTr: true, sfx: false, durakAcik: true } };
const browser = await pw[BR].launch();
let screens = 0;
// Yerel kısa deneme: WK_ONLY=<boyut adı parçası> WK_EVERY=<n>
for (const S of SIZES.filter(S => !process.env.WK_ONLY || S.tag.includes(process.env.WK_ONLY))) {
  if (process.env.WK_EVERY) S.every = +process.env.WK_EVERY;
  const ctx = await browser.newContext({ viewport: { width: S.w, height: S.h }, deviceScaleFactor: 2, hasTouch: true, isMobile: BR !== 'firefox', colorScheme: S.dark ? 'dark' : 'light' });
  await ctx.addInitScript(s => { window.__adsiz = true; try { window.speechSynthesis && (window.speechSynthesis.speak = () => {}); } catch (e) {} if (window.name !== 'wk') { localStorage.setItem('bubu-english-v1', JSON.stringify(s)); window.name = 'wk'; } }, SAVE);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 200)));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::|404/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
  const flushErrs = where => { if (errs.length) { bad(S.tag, `${where}: JS hatası: ${[...new Set(errs)].slice(0, 3).join(' | ')}`); errs.length = 0; } };
  try {
    await p.goto(URL0); await p.waitForTimeout(2500);
    await p.screenshot({ path: `${out}/${S.tag}-home.png` });
    const home = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, n: window.__bubu && window.__bubu.path.length, fin: !!(window.__bubu && window.__bubu.go) }));
    if (!home.fin) { bad(S.tag, 'oyun açılmadı (__bubu yok)'); continue; }
    if (home.wide > 1) bad(S.tag, `ana sayfa yatay taşıyor ${home.wide}px`);
    flushErrs('ana sayfa');
    for (const [v, k] of [['sec', 0], ['sec', 1], ['sec', 2], ['sec', 3], ['sec', 4], ['group', 'animals'], ['park'], ['park', 'pop'], ['park', 'pairs'], ['pet']]) {
      await p.evaluate(([v, k]) => window.__bubu.go(v, k), [v, k]); await p.waitForTimeout(900);
      const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 1) bad(S.tag, `${v} ${k == null ? '' : k}: yatay taşma ${w}px`);
      if (S.dark || S.w > 700) await p.screenshot({ path: `${out}/${S.tag}-${v}${k == null ? '' : '-' + k}.png` });
      flushErrs(`${v} ${k == null ? '' : k}`);
    }
    for (let i = 0; i < home.n; i += S.every) {
      const id = await p.evaluate(i => window.__bubu.path[i].id, i);
      await p.evaluate(i => window.__bubu.go('stop', i), i); await p.waitForTimeout(900);
      const a = await p.evaluate(() => {
        const sb = document.querySelector('#sb, .sb'), de = document.documentElement;
        return { wide: de.scrollWidth - innerWidth, over: sb ? sb.scrollHeight - sb.clientHeight : 0, cls: sb ? sb.className : '' };
      });
      if (a.wide > 1) bad(S.tag, `${i} ${id}: yatay taşma ${a.wide}px`);
      if (a.over > 2 && !/sb-cover|sb /.test(' ' + a.cls + ' ')) bad(S.tag, `${i} ${id}: ilk ekran kaydırma istiyor (${a.over}px taşma)`);
      if (S.shots && S.shots.includes(id)) {
        await p.screenshot({ path: `${out}/${S.tag}-${id}-0.png` });
        const nb = await p.$('.next-btn:not([hidden])'); if (nb) { await nb.click({ force: true }).catch(() => {}); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${S.tag}-${id}-1.png` }); }
      }
      // bölüm sonu ekranı
      const fin = await p.evaluate(() => { if (!window.__bubu.finish) return false; try { window.__bubu.finish(); return true; } catch (e) { return 'hata: ' + e.message; } });
      if (typeof fin === 'string') bad(S.tag, `${i} ${id}: bitiş ${fin}`);
      if (fin === true) {
        await p.waitForTimeout(1300);
        const d = await p.evaluate(() => {
          const body = document.querySelector('#sb'); if (!body || !document.querySelector('.stop-done')) return null;
          const B = body.getBoundingClientRect(), bottom = Math.min(B.top + body.clientHeight, innerHeight), cut = [];
          document.querySelectorAll('#sb .big-act, #sb .r-item, #sb .home-task, #sb .gift, #sb .rating, #sb .stop-done-ico').forEach(e => {
            const r = e.getBoundingClientRect(); if (r.height < 2) return;
            if (r.bottom > bottom + 1 || r.top < B.top - 1 || r.right > innerWidth + 1 || r.left < -1) cut.push(String(e.className).split(' ')[0] + ':' + Math.round(r.bottom - bottom));
          });
          return { over: body.scrollHeight - body.clientHeight, cut: cut.slice(0, 4) };
        });
        if (d && (d.over > 2 || d.cut.length)) {
          bad(S.tag, `${i} ${id}: bölüm sonu ekrana sığmıyor (taşma ${d.over}px; kesilen: ${d.cut.join(', ') || '-'})`);
          if (problems.length <= 40) await p.screenshot({ path: `${out}/${S.tag}-${String(i).padStart(3, '0')}-${id}-son.png` });
        }
        if (S.shots && S.shots.includes(id)) await p.screenshot({ path: `${out}/${S.tag}-${id}-son.png` });
      }
      flushErrs(`${i} ${id}`);
      screens++;
    }
  } catch (e) { bad(S.tag, 'denetim çöktü: ' + (e && e.message ? e.message.split('\n')[0] : e)); }
  await ctx.close();
}
await browser.close(); srv.close();
note('notice', `${BR}: ${screens} durak ekranı denendi; ${problems.length ? problems.length + ' sorun' : 'sorun yok'}`);
if (problems.length > 40) console.log(problems.slice(40).join('\n'));
process.exit(problems.length ? 1 : 0);

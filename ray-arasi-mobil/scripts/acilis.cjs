// iPhone açılış resmini üretir: ana ekranın "iskeleti" (gökyüzü, tepeler, başlık levhası, maket kartı, turuncu Oyna
// düğmesi, sekmeler, atölye düğmesi). Dokununca boş ekran yerine ana ekran görünür; oyun hazır olunca gerçek menü
// (yazılar, bölüm haritası) üstüne yumuşakça oturur. Dile ve ilerlemeye göre değişen her şey boş bırakılır, çünkü
// açılış resmi Türkçe ve İngilizce telefonlarda aynıdır.
// Kullanım: node scripts/paketle.cjs && node scripts/acilis.cjs   → assets/acilis-menu.png (Playwright gerekir)
'use strict';
const fs = require('fs'), path = require('path');
const KOK = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(KOK, 'oyun', 'oyun.js'), 'utf8');
const html = JSON.parse(src.slice(src.indexOf('export default ') + 15, src.lastIndexOf(';')));
const ADRES = 'https://oyun.rayarasi.local/';
// iPhone 15/16 (393×852 nokta, @3x). Uygulamada üstte çentik şeridi (gökyüzü), altta ev çubuğu şeridi (çimen) var:
// App.js ile aynı renkler. Başka boydaki iPhone'larda resim ekranı kaplayacak biçimde ölçeklenir.
const W = 393, H = 852, UST = 59, ALT = 34, DPR = 3;
const ISKELET = `
  #oyun-adi, .menu-banner-txt, #menu-stars, #oyna-t, #oyna-d, .free-one b, .free-one em, #btn-dil { color: transparent !important; text-shadow: none !important; }
  .menu-banner-txt, #menu-stars { visibility: hidden !important; }
  .lv-tabs button { color: transparent !important; background: rgba(255,255,255,0.8) !important; box-shadow: 0 3px 0 rgba(30,80,120,0.18) !important; }
  .lv-tabs button svg { fill: #142027 !important; } .lv-tabs button svg .c { stroke: #fff !important; }
  #lv-grid > * { visibility: hidden !important; }
  #lv-grid { background: rgba(255,255,255,0.55) !important; border-radius: 22px !important; }
  .btn-oyna { animation: none !important; }
`;
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H - UST - ALT }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('rayarasi.dil', '"tr"'); } catch (e) {} });
  const p = await ctx.newPage();
  await p.route('**/*', (r) => (r.request().url() === ADRES ? r.fulfill({ body: html, contentType: 'text/html; charset=utf-8' }) : r.abort()));
  await p.goto(ADRES); await p.waitForFunction(() => window.RA && RA.app); await p.waitForTimeout(1200);
  await p.addStyleTag({ content: ISKELET });
  await p.evaluate(() => { RA.app.menu.t = 2.4; }); await p.waitForTimeout(400);
  const ic = (await p.screenshot()).toString('base64');
  const k = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR })).newPage();
  await k.setContent(`<html><body style="margin:0"><div style="height:${UST}px;background:#87c3e1"></div><img style="display:block;width:${W}px;height:${H - UST - ALT}px" src="data:image/png;base64,${ic}"><div style="height:${ALT}px;background:#8cc966"></div></body></html>`);
  const cik = path.join(KOK, 'assets', 'acilis-menu.png');
  await k.screenshot({ path: cik });
  await b.close();
  console.log('Açılış resmi üretildi: ' + path.relative(KOK, cik) + ' (' + W * DPR + '×' + H * DPR + ')');
})();

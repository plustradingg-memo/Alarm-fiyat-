// Nini ile İngilizce — telefona kurulunca görünen simgeleri ve iPhone/iPad açılış ekranlarını üretir.
// Nini, oyundaki çizimin aynısıdır (index.html → owlSVG); sahne tools/nini-stage.mjs içinde çizilir. Başlık yazısı oyunun yazı tipiyle yazılır.
//
// Kullanım:  node tools/make-icons.mjs            (Playwright gerekli; çıktı icons/ klasörüne yazılır)
//
// Çıktı:
//   icons/icon-192.png, icons/icon-512.png   — her yerde kullanılan simge (kare, güneş ışınlı sarı zemin, el sallayan Nini)
//   icons/maskable-512.png                    — Android'in daire/damla biçimine kırptığı simge (Nini güvenli alanın içinde)
//   icons/apple-touch-icon.png (180)          — iPhone/iPad ana ekran simgesi
//   icons/favicon-32.png                      — tarayıcı sekmesi
//   icons/splash/<en>x<boy>.png               — iPhone/iPad açılış ekranları (dikey ve yatay)
//   icons/splash.json                         — açılış ekranlarının listesi (index.html'deki <link> satırları bundan yazılır)
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { drawStage } from './nini-stage.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const out = path.join(root, 'icons');
fs.mkdirSync(path.join(out, 'splash'), { recursive: true });

// iPhone ve iPad ekranları: CSS genişlik × yükseklik (dikey) ve piksel oranı. Açılış görüntüsü cihazın tam piksel boyutunda olmalı.
const DEVICES = [
  [440, 956, 3],   // iPhone 16 Pro Max
  [402, 874, 3],   // iPhone 16 Pro
  [430, 932, 3],   // iPhone 14 Pro Max, 15 Plus/Pro Max, 16 Plus
  [393, 852, 3],   // iPhone 14 Pro, 15, 15 Pro, 16
  [428, 926, 3],   // iPhone 12/13 Pro Max, 14 Plus
  [390, 844, 3],   // iPhone 12, 13, 14, 12/13 Pro
  [375, 812, 3],   // iPhone X, XS, 11 Pro, 12/13 mini
  [414, 896, 3],   // iPhone XS Max, 11 Pro Max
  [414, 896, 2],   // iPhone XR, 11
  [414, 736, 3],   // iPhone 6/7/8 Plus
  [375, 667, 2],   // iPhone 6/7/8, SE 2. ve 3. nesil
  [320, 568, 2],   // iPhone SE 1. nesil
  [1024, 1366, 2], // iPad Pro 12,9"
  [834, 1194, 2],  // iPad Pro 11"
  [820, 1180, 2],  // iPad Air (4. nesil ve sonrası), iPad 10. nesil
  [834, 1112, 2],  // iPad Air 3, iPad Pro 10,5"
  [810, 1080, 2],  // iPad 7.–9. nesil
  [768, 1024, 2],  // iPad mini 1–5, eski iPad'ler
  [744, 1133, 2],  // iPad mini 6
];

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1, colorScheme: 'light', reducedMotion: 'reduce' })).newPage();
await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.addStyleTag({ content: 'html::before,html::after,body::before,body::after{display:none!important;background:none!important} html,body{background-image:none!important} .wc-bg{display:none!important} *,*::before,*::after{animation:none!important;transition:none!important} html,body{background:transparent!important} body::before{display:none!important} body>*:not(#stage):not(#nini-defs){visibility:hidden!important} #stage{visibility:visible!important;position:fixed;left:0;top:0;z-index:99999;overflow:hidden}' });

// Ölçüler piksel olarak verilir; sahnenin kendisi nini-stage.mjs içindedir.
async function shot(file, w, h, o){
  await page.setViewportSize({ width: w, height: h });
  await page.evaluate(drawStage, { w, h, o });
  await page.locator('#stage').screenshot({ path: path.join(out, file), omitBackground: o.bg === 'none' });
}

const ICON = { bg: 'sun', owl: .93, owlTop: .075 };
await shot('icon-512.png', 512, 512, ICON);
await shot('icon-192.png', 192, 192, ICON);
await shot('apple-touch-icon.png', 180, 180, ICON);
// Kırpılan simgede güvenli alan, ortadaki %80'lik dairedir: Nini daha küçük ve ortada.
await shot('maskable-512.png', 512, 512, { bg: 'sun', owl: .62, owlTop: .2 });
await shot('favicon-32.png', 32, 32, { bg: 'none', owl: 1, owlTop: .02 });

const splash = [];
for (const [cw, ch, r] of DEVICES){
  for (const portrait of [true, false]){
    const w = (portrait ? cw : ch) * r, h = (portrait ? ch : cw) * r;
    const file = `splash/${w}x${h}.png`;
    if (!splash.some(x => x.file === file)){
      await shot(file, w, h, portrait ? { bg: 'sky', owl: .36, owlTop: .3, hill: .1, title: true, sun: true } : { bg: 'sky', owl: .4, owlTop: .2, hill: .14, title: true, sun: true });
    }
    splash.push({ file, media: `(device-width: ${cw}px) and (device-height: ${ch}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: ${portrait ? 'portrait' : 'landscape'})` });
  }
}
fs.writeFileSync(path.join(out, 'splash.json'), JSON.stringify(splash, null, 1) + '\n');
await browser.close();
// Açılış ekranları düz renkli: 128 renkli palete indirilince görüntü aynı kalır, dosyalar dörtte birine iner (Pillow gerekir; yoksa büyük kalır).
const shrink = spawnSync('python3', ['-c', `import glob, sys
from PIL import Image
for f in glob.glob(sys.argv[1] + '/*.png'):
    Image.open(f).convert('RGB').quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(f, optimize=True)`, path.join(out, 'splash')], { stdio: 'inherit' });
if (shrink.status !== 0) console.log('uyarı: açılış ekranları küçültülemedi (pip install pillow)');
console.log(`simgeler ve ${new Set(splash.map(x => x.file)).size} açılış ekranı yazıldı: ${out}`);

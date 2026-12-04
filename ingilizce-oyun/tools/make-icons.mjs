// Bubu ile İngilizce — telefona kurulunca görünen simgeleri ve iPhone/iPad açılış ekranlarını üretir.
// Bubu, oyunda görünen 3B baykuştur: icons/bubu-3d.png (Microsoft Fluent Emoji 3D "Owl", MIT lisansı; boş kenarları kırpılmış).
// Kaynak: https://github.com/microsoft/fluentui-emoji (assets/Owl/3D/owl_3d.png). Başlık yazısı oyunun yazı tipiyle yazılır.
//
// Kullanım:  node tools/make-icons.mjs            (Playwright gerekli; çıktı icons/ klasörüne yazılır)
//
// Çıktı:
//   icons/icon-192.png, icons/icon-512.png   — her yerde kullanılan simge (kare, kenara kadar gökyüzü)
//   icons/maskable-512.png                    — Android'in daire/damla biçimine kırptığı simge (Bubu güvenli alanın içinde)
//   icons/apple-touch-icon.png (180)          — iPhone/iPad ana ekran simgesi
//   icons/favicon-32.png                      — tarayıcı sekmesi
//   icons/splash/<en>x<boy>.png               — iPhone/iPad açılış ekranları (dikey ve yatay)
//   icons/splash.json                         — açılış ekranlarının listesi (index.html'deki <link> satırları bundan yazılır)
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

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
const OWL = 'data:image/png;base64,' + fs.readFileSync(path.join(out, 'bubu-3d.png')).toString('base64');
const OWL_AR = 178 / 224;                // kırpılmış resmin en/boy oranı
await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important} #stage{position:fixed;left:0;top:0;z-index:99999;overflow:hidden;background:#AEE2FF}' });

// Sahne: gökyüzü, iki tepe, tepenin üstünde Bubu; isteğe bağlı başlık. Ölçüler piksel olarak verilir.
async function shot(file, w, h, o){
  await page.setViewportSize({ width: w, height: h });
  await page.evaluate(({ w, h, o, OWL, OWL_AR }) => {
    let st = document.getElementById('stage');
    if (!st){ st = document.createElement('div'); st.id = 'stage'; document.body.appendChild(st); }
    const s = Math.min(w, h), oh = o.owl * s, ow = oh * OWL_AR;
    const ox = (w - ow) / 2, oy = o.owlTop * h;
    const hill = o.hill * h;
    st.style.width = w + 'px'; st.style.height = h + 'px';
    st.style.background = o.transparent ? 'transparent' : '#AEE2FF';
    st.innerHTML = (o.transparent ? '' : `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;inset:0">
        <circle cx="${w * .82}" cy="${h * .16}" r="${s * .075}" fill="#FFE27A" opacity="${o.sun ? 1 : 0}"/>
        <ellipse cx="${w * .22}" cy="${h - hill * .1}" rx="${w * .62}" ry="${hill}" fill="#86D873"/>
        <ellipse cx="${w * .86}" cy="${h + hill * .08}" rx="${w * .56}" ry="${hill * .92}" fill="#62C25C"/></svg>`)
      + `<img src="${OWL}" alt="" style="position:absolute;left:${ox}px;top:${oy}px;width:${ow}px;height:${oh}px">`
      + (o.title ? `<div style="position:absolute;left:0;right:0;top:${oy + oh + s * .05}px;text-align:center;font:800 ${s * .085}px/1 'Baloo 2',sans-serif;color:#1E2A4A">Bubu <span style="font-weight:700;color:#4D5C82">ile İngilizce</span></div>` : '');
  }, { w, h, o, OWL, OWL_AR });
  await page.waitForFunction(() => [...document.querySelectorAll('#stage img')].every(i => i.complete && i.naturalWidth));
  await page.locator('#stage').screenshot({ path: path.join(out, file), omitBackground: !!o.transparent });
}

const ICON = { owl: .7, owlTop: .17, hill: .2 };
await shot('icon-512.png', 512, 512, ICON);
await shot('icon-192.png', 192, 192, ICON);
await shot('apple-touch-icon.png', 180, 180, ICON);
// Kırpılan simgede güvenli alan, ortadaki %80'lik dairedir: Bubu daha küçük ve ortada.
await shot('maskable-512.png', 512, 512, { owl: .5, owlTop: .26, hill: .2 });
await shot('favicon-32.png', 32, 32, { owl: .98, owlTop: .01, transparent: true });

const splash = [];
for (const [cw, ch, r] of DEVICES){
  for (const portrait of [true, false]){
    const w = (portrait ? cw : ch) * r, h = (portrait ? ch : cw) * r;
    const file = `splash/${w}x${h}.png`;
    if (!splash.some(x => x.file === file)){
      await shot(file, w, h, portrait ? { owl: .3, owlTop: .32, hill: .1, title: true, sun: true } : { owl: .34, owlTop: .24, hill: .14, title: true, sun: true });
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

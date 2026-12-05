// Android ve iOS projesindeki simge ve açılış görüntülerini Nini'yle değiştirir (oyundaki simgenin aynısı: gökyüzü, tepeler, baykuş).
// Var olan her PNG dosyasının boyutu okunur ve aynı boyutta yeniden çizilir; dosya adları ve klasörler Capacitor'ın şablonundaki gibi kalır.
//
// Kullanım:  node make-native-icons.mjs      (Playwright ve Python + Pillow gerekli; "npx cap add" sonrasında bir kez)
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.join(here, '..');
const RES = path.join(here, 'android/app/src/main/res');
const XC = path.join(here, 'ios/App/App/Assets.xcassets');
const SKY = '#AEE2FF';

// Baykuş resmi küçük (178×224): büyük simgelerde yumuşak durmasın diye önce Lanczos ile 4 kat büyütülür.
const big = path.join(os.tmpdir(), 'bubu-owl-4x.png');
const up = spawnSync('python3', ['-c', `import sys
from PIL import Image, ImageFilter
im = Image.open(sys.argv[1]).convert('RGBA')
im = im.resize((im.width * 4, im.height * 4), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))
im.save(sys.argv[2])`, path.join(game, 'icons/bubu-3d.png'), big], { stdio: 'inherit' });
if (up.status !== 0) throw new Error('baykuş büyütülemedi (pip install pillow)');
const OWL = 'data:image/png;base64,' + fs.readFileSync(big).toString('base64');
const OWL_AR = 178 / 224;

const pngSize = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1, colorScheme: 'light', reducedMotion: 'reduce' })).newPage();
await page.goto(pathToFileURL(path.join(game, 'index.html')).href);
await page.evaluate(() => document.fonts.ready);
// Oyunun sayfası gizlenir: daire biçimli simgenin köşeleri gerçekten saydam kalsın.
await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important} html,body{background:transparent!important} body::before{display:none!important} body>*:not(#stage){visibility:hidden!important} #stage{position:fixed;left:0;top:0;z-index:99999;overflow:hidden;visibility:visible!important}' });

// o: owl (en küçük kenara göre baykuş yüksekliği), owlTop (yüksekliğe göre üst kenar), hill, title, sun, round (daire biçimi), bare (yalnızca baykuş, saydam)
async function shot(file, o){
  const [w, h] = pngSize(file);
  await page.setViewportSize({ width: w, height: h });
  await page.evaluate(({ w, h, o, OWL, OWL_AR, SKY }) => {
    let st = document.getElementById('stage');
    if (!st){ st = document.createElement('div'); st.id = 'stage'; document.body.appendChild(st); }
    const s = Math.min(w, h), oh = o.owl * s, ow = oh * OWL_AR, ox = (w - ow) / 2, oy = o.owlTop * h, hill = o.hill * h;
    st.style.cssText += `;width:${w}px;height:${h}px;background:${o.bare ? 'transparent' : SKY};border-radius:${o.round ? '50%' : '0'}`;
    st.innerHTML = (o.bare ? '' : `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;inset:0">
        <circle cx="${w * .82}" cy="${h * .16}" r="${s * .075}" fill="#FFE27A" opacity="${o.sun ? 1 : 0}"/>
        <ellipse cx="${w * .22}" cy="${h - hill * .1}" rx="${w * .62}" ry="${hill}" fill="#86D873"/>
        <ellipse cx="${w * .86}" cy="${h + hill * .08}" rx="${w * .56}" ry="${hill * .92}" fill="#62C25C"/></svg>`)
      + `<img src="${OWL}" alt="" style="position:absolute;left:${ox}px;top:${oy}px;width:${ow}px;height:${oh}px">`
      + (o.title ? `<div style="position:absolute;left:0;right:0;top:${oy + oh + s * .05}px;text-align:center;font:800 ${s * .085}px/1 'Baloo 2',sans-serif;color:#1E2A4A">Nini <span style="font-weight:700;color:#4D5C82">ile İngilizce</span></div>` : '');
  }, { w, h, o, OWL, OWL_AR, SKY });
  await page.waitForFunction(() => [...document.querySelectorAll('#stage img')].every(i => i.complete && i.naturalWidth));
  await page.locator('#stage').screenshot({ path: file, omitBackground: !!(o.bare || o.round) });
  return `${path.relative(here, file)} ${w}×${h}`;
}

const ICON = { owl: .7, owlTop: .17, hill: .2 };
const done = [];
const each = (dir, re, fn) => { if (!fs.existsSync(dir)) return []; return fs.readdirSync(dir, { recursive: true }).filter(f => re.test(f)).map(f => path.join(dir, f)); };
for (const f of each(RES, /ic_launcher\.png$/)) done.push(await shot(f, ICON));
for (const f of each(RES, /ic_launcher_round\.png$/)) done.push(await shot(f, { ...ICON, round: true }));
// Uyarlanabilir simgenin ön katmanı: 108 birimlik tuvalin ortadaki 66 birimi her biçimde görünür; Nini bu dairenin içinde.
for (const f of each(RES, /ic_launcher_foreground\.png$/)) done.push(await shot(f, { owl: .44, owlTop: .28, hill: .16 }));
for (const f of each(RES, /splash\.png$/)){
  const [w, h] = pngSize(f);
  done.push(await shot(f, h >= w ? { owl: .3, owlTop: .32, hill: .1, title: true, sun: true } : { owl: .34, owlTop: .24, hill: .14, title: true, sun: true }));
}
// iOS: tek 1024 simge (saydamlık olmamalı) ve kare açılış görüntüsü (ekrana kırpılarak yayılır: başlık yok, Nini ortada).
for (const f of each(XC, /AppIcon.*\.png$/)) done.push(await shot(f, ICON));
for (const f of each(XC, /splash-.*\.png$/)) done.push(await shot(f, { owl: .22, owlTop: .36, hill: .12, sun: false }));
await browser.close();

// Arka plan rengi ve saydamlığı kaldırılması gereken iOS simgesi
fs.writeFileSync(path.join(RES, 'values/ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${SKY}</color>\n</resources>\n`);
const flat = spawnSync('python3', ['-c', `import sys, glob
from PIL import Image
for f in glob.glob(sys.argv[1] + '/AppIcon.appiconset/*.png') + glob.glob(sys.argv[1] + '/Splash.imageset/*.png') + glob.glob(sys.argv[2] + '/drawable*/splash.png'):
    Image.open(f).convert('RGB').save(f, optimize=True)`, XC, RES], { stdio: 'inherit' });
if (flat.status !== 0) console.log('uyarı: iOS simgesinden saydamlık kaldırılamadı');
console.log(done.join('\n') + `\n${done.length} görüntü yazıldı.`);

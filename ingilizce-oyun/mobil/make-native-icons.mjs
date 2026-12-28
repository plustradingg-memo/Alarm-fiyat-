// Android ve iOS projesindeki simge ve açılış görüntülerini Nini'yle değiştirir (oyundaki simgenin aynısı: güneş ışınlı sarı zemin, el sallayan Nini; açılışta gökyüzü ve tepeler).
// Var olan her PNG dosyasının boyutu okunur ve aynı boyutta yeniden çizilir; dosya adları ve klasörler Capacitor'ın şablonundaki gibi kalır.
//
// Kullanım:  node make-native-icons.mjs      (Playwright ve Python + Pillow gerekli; "npx cap add" sonrasında bir kez)
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { drawStage, ICON_BG } from '../tools/nini-stage.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.join(here, '..');
const RES = path.join(here, 'android/app/src/main/res');
const XC = path.join(here, 'ios/App/App/Assets.xcassets');

const pngSize = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1, colorScheme: 'light', reducedMotion: 'reduce' })).newPage();
await page.goto(pathToFileURL(path.join(game, 'index.html')).href);
await page.evaluate(() => document.fonts.ready);
// Oyunun sayfası gizlenir: daire biçimli simgenin köşeleri gerçekten saydam kalsın.
await page.addStyleTag({ content: 'html::before,html::after,body::before,body::after{display:none!important;background:none!important} html,body{background-image:none!important} .wc-bg{display:none!important} *,*::before,*::after{animation:none!important;transition:none!important} html,body{background:transparent!important} body::before{display:none!important} body>*:not(#stage){visibility:hidden!important} #stage{position:fixed;left:0;top:0;z-index:99999;overflow:hidden;visibility:visible!important}' });

// Sahne tools/nini-stage.mjs içinde çizilir; burada yalnızca var olan dosyanın boyutu okunup aynı boyutta yazılır.
async function shot(file, o){
  const [w, h] = pngSize(file);
  await page.setViewportSize({ width: w, height: h });
  await page.evaluate(drawStage, { w, h, o });
  await page.locator('#stage').screenshot({ path: file, omitBackground: !!(o.bg === 'none' || o.round) });
  return `${path.relative(here, file)} ${w}×${h}`;
}

const ICON = { bg: 'sun', owl: .93, owlTop: .075 };
const done = [];
const each = (dir, re, fn) => { if (!fs.existsSync(dir)) return []; return fs.readdirSync(dir, { recursive: true }).filter(f => re.test(f)).map(f => path.join(dir, f)); };
for (const f of each(RES, /ic_launcher\.png$/)) done.push(await shot(f, ICON));
for (const f of each(RES, /ic_launcher_round\.png$/)) done.push(await shot(f, { ...ICON, round: true }));
// Uyarlanabilir simgenin ön katmanı: 108 birimlik tuvalin ortadaki 66 birimi her biçimde görünür; Nini bu dairenin içinde.
for (const f of each(RES, /ic_launcher_foreground\.png$/)) done.push(await shot(f, { bg: 'sun', owl: .5, owlTop: .26 }));
for (const f of each(RES, /splash\.png$/)){
  const [w, h] = pngSize(f);
  done.push(await shot(f, h >= w ? { bg: 'sky', owl: .36, owlTop: .3, hill: .1, title: true, sun: true } : { bg: 'sky', owl: .4, owlTop: .2, hill: .14, title: true, sun: true }));
}
// iOS: tek 1024 simge (saydamlık olmamalı) ve kare açılış görüntüsü (ekrana kırpılarak yayılır: başlık yok, Nini ortada).
for (const f of each(XC, /AppIcon.*\.png$/)) done.push(await shot(f, ICON));
for (const f of each(XC, /splash-.*\.png$/)) done.push(await shot(f, { bg: 'sky', owl: .26, owlTop: .36, hill: .12, sun: false }));
await browser.close();

// Arka plan rengi ve saydamlığı kaldırılması gereken iOS simgesi
fs.writeFileSync(path.join(RES, 'values/ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${ICON_BG}</color>\n</resources>\n`);
const flat = spawnSync('python3', ['-c', `import sys, glob
from PIL import Image
for f in glob.glob(sys.argv[1] + '/AppIcon.appiconset/*.png') + glob.glob(sys.argv[1] + '/Splash.imageset/*.png') + glob.glob(sys.argv[2] + '/drawable*/splash.png'):
    Image.open(f).convert('RGB').save(f, optimize=True)`, XC, RES], { stdio: 'inherit' });
if (flat.status !== 0) console.log('uyarı: iOS simgesinden saydamlık kaldırılamadı');
console.log(done.join('\n') + `\n${done.length} görüntü yazıldı.`);

// Google Play öne çıkan görseli (1024×500, saydamsız PNG): baykuş Nini, uygulamanın adı ve kısa tanıtım.
// Kullanım (ingilizce-oyun klasöründen):  node mobil/make-feature-graphic.mjs [çıktı-dosyası]
// Varsayılan çıktı: mobil/store-shots/google-play-kapak-1024x500.png (depoya eklenmez).
// Baykuş çizimi index.html'deki owlSVG'den, yazı tipi fonts/baloo2.woff2'den alınır. Ad değişirse aşağıdaki metin güncellenir.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const OUT = path.resolve(process.argv[2] || path.join(here, 'store-shots', 'google-play-kapak-1024x500.png'));

const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const m = /function owlSVG\(cls\)\{[\s\S]*?return `([\s\S]*?)`;\n\}/.exec(src);
if (!m) throw new Error('index.html içinde owlSVG bulunamadı');
const OWL = m[1]
  .replace("${cls || ''}", '')
  .replace(/\$\{ln\}/g, 'stroke:#1E2A4A')
  .replace(/<ellipse class="lid"[^>]*\/>/g, '')        // gözler açık
  .replace('class="owl "', 'class="owl"');
const FONT = fs.readFileSync(path.join(root, 'fonts', 'baloo2.woff2')).toString('base64');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:B;src:url(data:font/woff2;base64,${FONT}) format("woff2");font-weight:400 800}
*{margin:0;box-sizing:border-box}
body{width:1024px;height:500px;overflow:hidden;background:linear-gradient(#8FD3FF,#CDEFFF 70%);position:relative;font-family:B,sans-serif}
.sun{position:absolute;left:60px;top:38px;width:92px;height:92px;border-radius:50%;background:#FFD43B;box-shadow:0 0 0 14px rgba(255,212,59,.35)}
.cloud{position:absolute;background:#fff;border-radius:60px;height:40px}
.cloud::before,.cloud::after{content:"";position:absolute;background:#fff;border-radius:50%}
.cloud::before{width:52px;height:52px;left:18px;top:-26px}.cloud::after{width:40px;height:40px;left:56px;top:-18px}
.hill{position:absolute;border-radius:50%}
.owl{position:absolute;left:96px;top:118px;width:300px;height:315px;filter:drop-shadow(0 10px 0 rgba(30,42,74,.12))}
h1{position:absolute;left:430px;top:122px;font-size:86px;line-height:.95;font-weight:800;color:#1E2A4A;letter-spacing:-1px}
h1 span{color:#2F7FD0}
p{position:absolute;left:434px;top:332px;font-size:31px;font-weight:700;color:#1E2A4A}
.tags{position:absolute;left:434px;top:384px;display:flex;gap:12px}
.tags b{background:#fff;border:3px solid #1E2A4A;border-radius:999px;padding:4px 16px;font-size:22px;color:#1E2A4A}
.bub{position:absolute;width:62px;height:62px;border-radius:18px;border:3px solid #1E2A4A;display:grid;place-items:center;font-size:34px;font-weight:800;color:#fff}
</style></head><body>
<div class="sun"></div>
<div class="cloud" style="left:250px;top:60px;width:110px"></div>
<div class="cloud" style="left:840px;top:48px;width:120px"></div>
<div class="hill" style="left:-120px;top:400px;width:700px;height:300px;background:#7ED957"></div>
<div class="hill" style="left:420px;top:430px;width:800px;height:300px;background:#5CC948"></div>
${OWL}
<div class="bub" style="left:930px;top:132px;background:#FF7A59;transform:rotate(-8deg)">A</div>
<div class="bub" style="left:948px;top:214px;background:#4DABF7;transform:rotate(7deg)">b</div>
<div class="bub" style="left:926px;top:296px;background:#51CF66;transform:rotate(-5deg)">c</div>
<h1>Nini ile<br><span>İngilizce</span></h1>
<p>Oyunlarla, okumadan İngilizce</p>
<div class="tags"><b>4–9 yaş</b><b>Uyku masalları</b><b>İnternetsiz</b></div>
</body></html>`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
await p.setContent(html);
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(300);
await p.screenshot({ path: OUT });
await b.close();
console.log('kapak görseli: ' + OUT);

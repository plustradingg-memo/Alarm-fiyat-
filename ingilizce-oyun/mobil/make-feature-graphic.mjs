// Google Play öne çıkan görseli (1024×500, saydamsız PNG): baykuş Nini, uygulamanın adı ve kısa tanıtım.
// Kullanım (ingilizce-oyun klasöründen):  node mobil/make-feature-graphic.mjs [çıktı-dosyası]
// Varsayılan çıktı: mobil/store-shots/google-play-kapak-1024x500.png (depoya eklenmez).
// Baykuş ve çayır oyundaki suluboya resimlerdir (art/), yazı tipi fonts/baloo2.woff2'den alınır. Ad değişirse aşağıdaki metin güncellenir.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const OUT = path.resolve(process.argv[2] || path.join(here, 'store-shots', 'google-play-kapak-1024x500.png'));

const b64 = f => fs.readFileSync(path.join(root, f)).toString('base64');
const FONT = b64('fonts/baloo2.woff2');

// Suluboya görünüm: oyunun çayır resmi, Nini ve ahşap etiketler.
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:B;src:url(data:font/woff2;base64,${FONT}) format("woff2");font-weight:400 800}
*{margin:0;box-sizing:border-box}
body{width:1024px;height:500px;overflow:hidden;position:relative;font-family:B,sans-serif;background:#F3EBD3 url(data:image/webp;base64,${b64('art/wc-meadow.webp')}) 50% 62%/cover}
.veil{position:absolute;inset:0;background:linear-gradient(90deg,rgba(255,250,232,.15) 0,rgba(255,250,232,.82) 42%,rgba(255,250,232,.82) 100%)}
.owl{position:absolute;left:70px;top:70px;height:390px;filter:drop-shadow(0 8px 10px rgba(90,55,20,.3))}
h1{position:absolute;left:430px;top:104px;font-size:92px;line-height:.95;font-weight:800;color:#5A3A1E;letter-spacing:-1px}
h1 span{color:#3E9B4F}
p{position:absolute;left:434px;top:318px;font-size:31px;font-weight:700;color:#6B4A2A}
.tags{position:absolute;left:434px;top:376px;display:flex;gap:12px}
.tags b{background:linear-gradient(#FFF6DF,#F3DDB0);border:3px solid #B98B55;border-radius:999px;padding:4px 16px;font-size:22px;color:#5A3A1E;box-shadow:0 4px 0 #C9A36E}
</style></head><body>
<div class="veil"></div>
<img class="owl" src="data:image/webp;base64,${b64('art/wc-body.webp')}">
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

// Mağaza paketine girecek dosyaları www/ klasörüne toplar (Capacitor bu klasörü Android ve iOS projesine kopyalar).
// Yalnızca oyunun kendisi girer: sayfa, simgeler, resimler, sesler, yazı tipleri (lisans metinleriyle).
// Service worker ve manifest girmez: uygulamada her şey zaten cihazdadır (index.html bunu window.Capacitor ile anlar).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, '..'), out = path.join(here, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
// Uygulamada gerekmeyen satırlar: manifest ve iPhone açılış ekranı bağlantıları (açılışı yerel uygulama gösterir).
html = html.replace(/^\s*<link rel="manifest"[^>]*>\s*$/m, '').replace(/^\s*<link rel="apple-touch-startup-image"[^>]*>\s*$/gm, '');
fs.writeFileSync(path.join(out, 'index.html'), html);
const copy = (rel, filter = () => true) => {
  const from = path.join(src, rel), to = path.join(out, rel);
  if (fs.statSync(from).isDirectory()){
    fs.mkdirSync(to, { recursive: true });
    for (const f of fs.readdirSync(from)) if (filter(path.join(rel, f))) copy(path.join(rel, f), filter);
  } else fs.copyFileSync(from, to);
};
copy('art'); copy('audio'); copy('fonts');
copy('icons', f => !f.startsWith(path.join('icons', 'splash')));
let n = 0, bytes = 0;
(function walk(d){ for (const f of fs.readdirSync(d)){ const p = path.join(d, f); const s = fs.statSync(p); if (s.isDirectory()) walk(p); else { n++; bytes += s.size; } } })(out);
console.log(`www hazır: ${n} dosya, ${(bytes / 1048576).toFixed(1)} MB`);

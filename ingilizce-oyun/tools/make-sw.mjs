// Nini ile İngilizce — çevrimdışı çalışma dosyasını (sw.js) yazar.
// Her dosyanın içeriğinden kısa bir parmak izi hesaplanır ve sw.js'e yazılır. Böylece:
//   • bir dosya değişince sw.js de değişir, telefondaki uygulama yeni sürümü kendiliğinden alır;
//   • değişmeyen dosyalar (ör. 13 MB'lık ses paketi) yeniden indirilmez, yalnızca değişenler iner.
// Ayrıca index.html'in <head> bölümündeki iPhone/iPad açılış ekranı satırlarını icons/splash.json'dan yazar.
//
// Kullanım: node tools/make-sw.mjs        (index.html, ses, resim ya da simge her değiştiğinde; testler eskiyse uyarır)
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (...p) => path.join(root, ...p);

// 1) Açılış ekranı satırları (index.html <head>)
const A = '<!-- açılış ekranları: tools/make-sw.mjs yazar -->', B = '<!-- açılış ekranları: son -->';
let html = fs.readFileSync(rel('index.html'), 'utf8');
const splash = fs.existsSync(rel('icons', 'splash.json')) ? JSON.parse(fs.readFileSync(rel('icons', 'splash.json'), 'utf8')) : [];
const links = splash.map(s => `<link rel="apple-touch-startup-image" media="${s.media}" href="icons/${s.file}">`);
const a = html.indexOf(A), b = html.indexOf(B);
if (a < 0 || b < 0) throw new Error('index.html içinde açılış ekranı işaretleri yok');
html = html.slice(0, a) + [A, ...links, B].join('\n') + html.slice(b + B.length);
fs.writeFileSync(rel('index.html'), html);

// 2) Dosya listesi: CORE kurulurken hemen iner (oyunun açılması, resimler, temel konuşmalar, hayvan sesleri);
//    MORE geri kalan ses paketleridir: kullanıldıkça ya da "hepsini indir" denince iner (telefonda kurulu uygulamada kendiliğinden).
const list = dir => fs.readdirSync(rel(dir)).sort();
const CORE = ['index.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
  ...list('art').filter(f => f.endsWith('.webp')).map(f => 'art/' + f),
  'audio/us.json', 'audio/fx.json', 'audio/fx.mp3', 'audio/us-core.mp3',
  // Sonradan eklenen cümlelerin küçük paketi de açılışta yüklenir: ilk açılış internetsiz olsa da sessiz kalmasın.
  ...(fs.existsSync(rel('audio/us-extra.mp3')) ? ['audio/us-extra.mp3'] : [])];
const MORE = list('audio').filter(f => /^us-.+\.mp3$/.test(f) && !CORE.includes('audio/' + f)).map(f => 'audio/' + f);
const FILES = {};
for (const f of [...CORE, ...MORE]){
  const buf = fs.readFileSync(rel(f));
  FILES[f] = [crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12), buf.length];
}
const VERSION = crypto.createHash('sha256').update(JSON.stringify(FILES)).digest('hex').slice(0, 12);

// 3) sw.js
const sw = `// Nini ile İngilizce — çevrimdışı çalışma (service worker). tools/make-sw.mjs yazar: elle düzenlemeyin.
// Dosyalar parmak iziyle saklanır ("yol?v=iz"): değişmeyen dosya yeniden inmez, değişen dosyanın eskisi silinir.
// Yalnızca bu listedeki dosyalara karışır; başka hiçbir isteğe dokunmaz, dışarıya hiçbir şey göndermez.
const VERSION = ${JSON.stringify(VERSION)};
const CORE = ${JSON.stringify(CORE)};
const MORE = ${JSON.stringify(MORE)};
const FILES = ${JSON.stringify(FILES)};
const CACHE = 'bubu-files';
const BASE = new URL('./', self.location).pathname;
const key = p => p + '?v=' + FILES[p][0];

// Dosyayı sunucudan alır ve boyutu tutuyorsa saklar (yarım inen ya da başka sürümden gelen dosya saklanmaz).
async function store(cache, p){
  if (await cache.match(key(p))) return true;
  const r = await fetch(p, { cache: 'no-cache' });
  if (!r.ok) return false;
  const body = await r.blob();
  if (body.size !== FILES[p][1]) return false;
  await cache.put(key(p), new Response(body, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } }));
  return true;
}
// [inen, toplam, kalan bayt]
async function have(cache, ps){ let n = 0, left = 0; for (const p of ps){ if (await cache.match(key(p))) n++; else left += FILES[p][1]; } return [n, ps.length, left]; }
let pulling = null;
function pullMore(){
  if (!pulling) pulling = (async () => {
    const cache = await caches.open(CACHE);
    for (const p of MORE){ try { await store(cache, p); } catch (e) {} }
    const all = await self.clients.matchAll();
    const more = await have(cache, MORE);
    all.forEach(c => c.postMessage({ type: 'bubu-offline', more }));
  })().finally(() => { pulling = null; });
  return pulling;
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async cache => {
    for (const p of CORE) if (!(await store(cache, p))) throw new Error('indirilemedi: ' + p);
  }));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const want = new Set(Object.keys(FILES).map(p => BASE + key(p)));
    const cache = await caches.open(CACHE);
    for (const req of await cache.keys()){ const u = new URL(req.url); if (!want.has(u.pathname + u.search)) await cache.delete(req); }
    for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('bubu')) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => {
  const m = e.data || {}, port = e.ports && e.ports[0];
  if (m.type === 'skip') self.skipWaiting();
  else if (m.type === 'status' && port){
    e.waitUntil(caches.open(CACHE).then(async c => port.postMessage({ version: VERSION, core: await have(c, CORE), more: await have(c, MORE),
      bytes: Object.values(FILES).reduce((s, f) => s + f[1], 0), pulling: !!pulling })));
  }
  else if (m.type === 'pull') e.waitUntil(pullMore());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  let p = url.pathname.slice(BASE.length);
  if (req.mode === 'navigate' && (p === '' || p === 'index.html')) p = 'index.html';
  if (!FILES[p]) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // "reload" isteği: sayfa elindeki kopyanın bozuk olduğunu düşünüyor; önce sunucuya sorulur, olmazsa saklanan verilir.
    if (req.cache !== 'reload'){ const hit = await cache.match(key(p)); if (hit) return hit; }
    try {
      const r = await fetch(req.url, { cache: req.cache === 'reload' ? 'reload' : 'no-cache' });
      if (r.ok && r.status === 200){
        const body = await r.clone().blob();
        if (body.size === FILES[p][1]) e.waitUntil(cache.put(key(p), new Response(body, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } })));
      }
      return r;
    } catch (err){
      const hit = await cache.match(key(p));
      if (hit) return hit;
      throw err;
    }
  })());
});
`;
fs.writeFileSync(rel('sw.js'), sw);
const mb = n => (n / 1048576).toFixed(1) + ' MB';
const sum = ps => ps.reduce((s, p) => s + FILES[p][1], 0);
console.log(`sw.js yazıldı (sürüm ${VERSION}): hemen inen ${CORE.length} dosya ${mb(sum(CORE))}, sonra inen ${MORE.length} ses paketi ${mb(sum(MORE))}; ${links.length} açılış ekranı satırı`);

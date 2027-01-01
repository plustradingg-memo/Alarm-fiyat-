// Nini ile İngilizce — çevrimdışı çalışma (service worker). tools/make-sw.mjs yazar: elle düzenlemeyin.
// Dosyalar parmak iziyle saklanır ("yol?v=iz"): değişmeyen dosya yeniden inmez, değişen dosyanın eskisi silinir.
// Yalnızca bu listedeki dosyalara karışır; başka hiçbir isteğe dokunmaz, dışarıya hiçbir şey göndermez.
const VERSION = "9b14476a329d";
const CORE = ["index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","icons/apple-touch-icon.png","icons/favicon-32.png","art/a0.webp","art/a1.webp","art/a2.webp","art/a3.webp","art/a4.webp","art/a5.webp","art/a6.webp","art/s0.webp","art/s1.webp","art/s2.webp","art/wc-beak.webp","art/wc-blink1.webp","art/wc-blink2.webp","art/wc-body.webp","art/wc-butterfly.webp","art/wc-cheer.webp","art/wc-meadow.webp","art/wc-party.webp","art/wc-room.webp","art/wc-think.webp","art/wc-trophy.webp","art/wc-wing.webp","audio/us.json","audio/fx.json","audio/fx.mp3","audio/us-core.mp3","audio/us-extra.mp3"];
const MORE = ["audio/us-actions.mp3","audio/us-animals.mp3","audio/us-body.mp3","audio/us-bugs.mp3","audio/us-clothes.mp3","audio/us-colors.mp3","audio/us-feelings.mp3","audio/us-food.mp3","audio/us-fruits.mp3","audio/us-greetings.mp3","audio/us-home.mp3","audio/us-jobs.mp3","audio/us-letters.mp3","audio/us-more.mp3","audio/us-more3.mp3","audio/us-more4.mp3","audio/us-nature.mp3","audio/us-night.mp3","audio/us-night1.mp3","audio/us-night2.mp3","audio/us-night3.mp3","audio/us-night4.mp3","audio/us-night5.mp3","audio/us-night6.mp3","audio/us-numbers.mp3","audio/us-opposites.mp3","audio/us-people.mp3","audio/us-r79.mp3","audio/us-r79b.mp3","audio/us-r79c.mp3","audio/us-routine.mp3","audio/us-sea.mp3","audio/us-seasons.mp3","audio/us-shapes.mp3","audio/us-space.mp3","audio/us-story.mp3","audio/us-story2.mp3","audio/us-toys.mp3","audio/us-vegetables.mp3","audio/us-vehicles.mp3","audio/us-weather.mp3","audio/us-write.mp3"];
const FILES = {"index.html":["5faa93a8024a",1783221],"manifest.webmanifest":["a2395dcda1cb",762],"icons/icon-192.png":["7545b5daa6a6",65944],"icons/icon-512.png":["a78394f7ef01",388964],"icons/maskable-512.png":["9b73d19a9cf6",338958],"icons/apple-touch-icon.png":["2ffcda3dc4d4",58951],"icons/favicon-32.png":["b753719395d0",2287],"art/a0.webp":["1aaa7de8992f",314576],"art/a1.webp":["b881c76fa4e2",353758],"art/a2.webp":["10d90df68ac6",357290],"art/a3.webp":["f34f9e25cc74",309662],"art/a4.webp":["b19f31718c0b",325882],"art/a5.webp":["fe8378bc668e",359976],"art/a6.webp":["d30818782e9d",282532],"art/s0.webp":["8f6864a7b303",1343662],"art/s1.webp":["38b73443f50d",938302],"art/s2.webp":["08ccf6798e83",356694],"art/wc-beak.webp":["6f83f5178b30",886],"art/wc-blink1.webp":["ad2b6ffa22f1",3728],"art/wc-blink2.webp":["7f10745a3077",4650],"art/wc-body.webp":["b25b0f538bfa",44178],"art/wc-butterfly.webp":["d150177d3e90",4916],"art/wc-cheer.webp":["de756f861da7",44572],"art/wc-meadow.webp":["c61fe27b3ac5",146446],"art/wc-party.webp":["fbc95ae9ce8b",44722],"art/wc-room.webp":["f790bd3b03ad",137128],"art/wc-think.webp":["0947b3c3f482",36756],"art/wc-trophy.webp":["1ae057bd78f9",41278],"art/wc-wing.webp":["e7b0e340a1ff",10834],"audio/us.json":["23c75f779b91",296506],"audio/fx.json":["7a9cc4b252bd",9156],"audio/fx.mp3":["1498b4d4195c",730884],"audio/us-core.mp3":["860b6260b09b",13406937],"audio/us-extra.mp3":["b3623f0dd7b1",1061140],"audio/us-actions.mp3":["4c1331625030",119754],"audio/us-animals.mp3":["ba0c8e9bb8f7",517350],"audio/us-body.mp3":["984fb246fcef",284148],"audio/us-bugs.mp3":["3fc7098ee566",225234],"audio/us-clothes.mp3":["6b77bb1f2984",480420],"audio/us-colors.mp3":["3eb1c83191d0",358866],"audio/us-feelings.mp3":["034ea6be6811",206559],"audio/us-food.mp3":["3ed5ace0f920",632664],"audio/us-fruits.mp3":["3d2857846472",581100],"audio/us-greetings.mp3":["84311c3bb9db",182106],"audio/us-home.mp3":["3927f25f5def",257364],"audio/us-jobs.mp3":["1b2b03c1edc4",258246],"audio/us-letters.mp3":["9a3abe129e57",596118],"audio/us-more.mp3":["8920207f6f14",2854962],"audio/us-more3.mp3":["45e184cd278c",2234367],"audio/us-more4.mp3":["0dbe147c1112",1119772],"audio/us-nature.mp3":["889de9d22a8d",337365],"audio/us-night.mp3":["6647c406a89d",63342],"audio/us-night1.mp3":["5e561c20d3b9",985464],"audio/us-night2.mp3":["dd57ef70272e",1005470],"audio/us-night3.mp3":["7dbc8b212130",964872],"audio/us-night4.mp3":["518ba617743b",863595],"audio/us-night5.mp3":["af6eb5ca266a",863594],"audio/us-night6.mp3":["644a1ebfd129",643121],"audio/us-numbers.mp3":["b65c6c7f05e2",4257675],"audio/us-opposites.mp3":["56fa57d4ba96",228831],"audio/us-people.mp3":["b8663c6d050f",273600],"audio/us-r79.mp3":["16332e96124b",2420733],"audio/us-r79b.mp3":["fbe2e99a168d",3267402],"audio/us-r79c.mp3":["6247bcdd0311",1008639],"audio/us-routine.mp3":["ebb788316948",290088],"audio/us-sea.mp3":["08338d571f05",195300],"audio/us-seasons.mp3":["df4cd05b4ee2",196824],"audio/us-shapes.mp3":["aa2b937aa42d",189729],"audio/us-space.mp3":["4392a0c702e1",150813],"audio/us-story.mp3":["57a122b0d7fe",9336969],"audio/us-story2.mp3":["32434ada634f",753912],"audio/us-toys.mp3":["aed612aca5d5",357759],"audio/us-vegetables.mp3":["54a4b981d5be",535554],"audio/us-vehicles.mp3":["f7cd9c00ec98",366777],"audio/us-weather.mp3":["cee30005f7cd",86949],"audio/us-write.mp3":["fff802e62b9d",4083903]};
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

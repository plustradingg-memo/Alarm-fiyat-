// Nini ile İngilizce — çevrimdışı çalışma (service worker). tools/make-sw.mjs yazar: elle düzenlemeyin.
// Dosyalar parmak iziyle saklanır ("yol?v=iz"): değişmeyen dosya yeniden inmez, değişen dosyanın eskisi silinir.
// Yalnızca bu listedeki dosyalara karışır; başka hiçbir isteğe dokunmaz, dışarıya hiçbir şey göndermez.
const VERSION = "279d58c97b31";
const CORE = ["index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","icons/apple-touch-icon.png","icons/favicon-32.png","art/a0.webp","art/a1.webp","art/a2.webp","art/a3.webp","art/a4.webp","art/a5.webp","art/a6.webp","art/s0.webp","art/s1.webp","audio/us.json","audio/fx.json","audio/fx.mp3","audio/us-core.mp3"];
const MORE = ["audio/us-actions.mp3","audio/us-animals.mp3","audio/us-body.mp3","audio/us-bugs.mp3","audio/us-clothes.mp3","audio/us-colors.mp3","audio/us-dino.mp3","audio/us-feelings.mp3","audio/us-food.mp3","audio/us-fruits.mp3","audio/us-greetings.mp3","audio/us-home.mp3","audio/us-jobs.mp3","audio/us-letters.mp3","audio/us-more.mp3","audio/us-more3.mp3","audio/us-nature.mp3","audio/us-night.mp3","audio/us-night1.mp3","audio/us-night2.mp3","audio/us-night3.mp3","audio/us-night4.mp3","audio/us-night5.mp3","audio/us-night6.mp3","audio/us-numbers.mp3","audio/us-opposites.mp3","audio/us-people.mp3","audio/us-r79.mp3","audio/us-r79b.mp3","audio/us-r79c.mp3","audio/us-routine.mp3","audio/us-sea.mp3","audio/us-seasons.mp3","audio/us-shapes.mp3","audio/us-space.mp3","audio/us-story.mp3","audio/us-story2.mp3","audio/us-toys.mp3","audio/us-vegetables.mp3","audio/us-vehicles.mp3","audio/us-weather.mp3","audio/us-write.mp3"];
const FILES = {"index.html":["edf5af2915b7",1208036],"manifest.webmanifest":["31c815d623d9",788],"icons/icon-192.png":["2d0981634601",36729],"icons/icon-512.png":["2ab6e572330f",172091],"icons/maskable-512.png":["a0a281046e16",157263],"icons/apple-touch-icon.png":["2ab101781ea4",33512],"icons/favicon-32.png":["b5fc77f34cb5",2346],"art/a0.webp":["1aaa7de8992f",314576],"art/a1.webp":["b881c76fa4e2",353758],"art/a2.webp":["10d90df68ac6",357290],"art/a3.webp":["f34f9e25cc74",309662],"art/a4.webp":["b19f31718c0b",325882],"art/a5.webp":["fe8378bc668e",359976],"art/a6.webp":["d30818782e9d",282532],"art/s0.webp":["624368b100af",511850],"art/s1.webp":["06d8958481ba",364638],"audio/us.json":["0bbf31150114",194776],"audio/fx.json":["2b0120db9b08",6784],"audio/fx.mp3":["594736399fd8",574254],"audio/us-core.mp3":["0745d3cc7b9e",13577241],"audio/us-actions.mp3":["31ad6ae9b899",169578],"audio/us-animals.mp3":["eb6084065b02",623526],"audio/us-body.mp3":["77a86be8868a",344148],"audio/us-bugs.mp3":["cc50d355d4c9",274194],"audio/us-clothes.mp3":["f3982adc4795",549156],"audio/us-colors.mp3":["14900d11c5a8",435810],"audio/us-dino.mp3":["0c073475d6b1",275211],"audio/us-feelings.mp3":["c77ab6abee44",247167],"audio/us-food.mp3":["20992a5bb272",756072],"audio/us-fruits.mp3":["bc45cf69f8c7",656652],"audio/us-greetings.mp3":["d8aa806e2ee8",196266],"audio/us-home.mp3":["5715fb240c65",343572],"audio/us-jobs.mp3":["89ece5d583cf",321030],"audio/us-letters.mp3":["3b5d4f4aa89d",770742],"audio/us-more.mp3":["497a300bc6d0",2754546],"audio/us-more3.mp3":["830719e718cb",1797630],"audio/us-nature.mp3":["b3209cbcca59",406965],"audio/us-night.mp3":["73e4f7211e67",85134],"audio/us-night1.mp3":["1f7e8d3ca977",1154184],"audio/us-night2.mp3":["ebb22fbf2ea3",1203663],"audio/us-night3.mp3":["cd995e1a2f49",1019016],"audio/us-night4.mp3":["666181d6c828",1043547],"audio/us-night5.mp3":["8589316f433a",1066395],"audio/us-night6.mp3":["3a38a426538c",746898],"audio/us-numbers.mp3":["f06404e01176",4250475],"audio/us-opposites.mp3":["a2ce2cf377c7",259263],"audio/us-people.mp3":["bb5c4172a4c1",333408],"audio/us-r79.mp3":["0ead334e3210",2858109],"audio/us-r79b.mp3":["c75fac1db6e7",3851082],"audio/us-r79c.mp3":["eb707bf41962",1051137],"audio/us-routine.mp3":["5de8286c170b",319224],"audio/us-sea.mp3":["f0b3a011bf2b",219396],"audio/us-seasons.mp3":["362ef5e87a8a",233592],"audio/us-shapes.mp3":["6e11ded11f9a",212721],"audio/us-space.mp3":["6e3bc75aacff",187389],"audio/us-story.mp3":["84ccbca1a160",8857113],"audio/us-story2.mp3":["605e222b69cd",754440],"audio/us-toys.mp3":["13f5538b0658",439503],"audio/us-vegetables.mp3":["1a0343dcb728",641586],"audio/us-vehicles.mp3":["ed0589bb6a61",478185],"audio/us-weather.mp3":["520dc0f1cc89",100245],"audio/us-write.mp3":["1f43690b8dfc",3863727]};
const CACHE = 'bubu-files';
const BASE = new URL('./', self.location).pathname;
const key = p => p + '?v=' + FILES[p][0];

// Dosyayı sunucudan alır ve boyutu tutuyorsa saklar (yarım inen ya da başka sürümden gelen dosya saklanmaz).
async function store(cache, p){
  if (await cache.match(key(p))) return true;
  const r = await fetch(p, { cache: 'reload' });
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

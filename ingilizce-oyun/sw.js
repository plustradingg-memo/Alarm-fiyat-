// Bubu ile İngilizce — çevrimdışı çalışma (service worker). tools/make-sw.mjs yazar: elle düzenlemeyin.
// Dosyalar parmak iziyle saklanır ("yol?v=iz"): değişmeyen dosya yeniden inmez, değişen dosyanın eskisi silinir.
// Yalnızca bu listedeki dosyalara karışır; başka hiçbir isteğe dokunmaz, dışarıya hiçbir şey göndermez.
const VERSION = "56801bcec726";
const CORE = ["index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","icons/apple-touch-icon.png","icons/favicon-32.png","art/a0.webp","art/a1.webp","art/a2.webp","art/a3.webp","art/a4.webp","art/a5.webp","art/s0.webp","art/s1.webp","audio/us.json","audio/fx.json","audio/fx.mp3","audio/us-core.mp3"];
const MORE = ["audio/us-actions.mp3","audio/us-animals.mp3","audio/us-body.mp3","audio/us-clothes.mp3","audio/us-colors.mp3","audio/us-feelings.mp3","audio/us-food.mp3","audio/us-fruits.mp3","audio/us-greetings.mp3","audio/us-home.mp3","audio/us-letters.mp3","audio/us-nature.mp3","audio/us-night.mp3","audio/us-night1.mp3","audio/us-night2.mp3","audio/us-night3.mp3","audio/us-night4.mp3","audio/us-night5.mp3","audio/us-numbers.mp3","audio/us-opposites.mp3","audio/us-people.mp3","audio/us-r79.mp3","audio/us-routine.mp3","audio/us-seasons.mp3","audio/us-shapes.mp3","audio/us-story.mp3","audio/us-toys.mp3","audio/us-vegetables.mp3","audio/us-vehicles.mp3"];
const FILES = {"index.html":["c9c703b4eb49",1002019],"manifest.webmanifest":["804fd363d519",788],"icons/icon-192.png":["3b938a591591",16916],"icons/icon-512.png":["7a10bcb47c36",72880],"icons/maskable-512.png":["13ed7b7c2b86",48059],"icons/apple-touch-icon.png":["b0141ba3dc04",15320],"icons/favicon-32.png":["8de3955878d9",2050],"art/a0.webp":["b2a0b5237105",327598],"art/a1.webp":["d1770ea4b782",360112],"art/a2.webp":["32089e4a270c",361152],"art/a3.webp":["1df700406203",282054],"art/a4.webp":["ead8393925c1",351390],"art/a5.webp":["83298663757a",290110],"art/s0.webp":["6169655fdb7e",509514],"art/s1.webp":["b6e09d8e4aa2",352520],"audio/us.json":["2e19e37492b1",141796],"audio/fx.json":["2b0120db9b08",6784],"audio/fx.mp3":["594736399fd8",574254],"audio/us-core.mp3":["b3cf73b21e9d",13485906],"audio/us-actions.mp3":["31ad6ae9b899",169578],"audio/us-animals.mp3":["66e0d7407643",590751],"audio/us-body.mp3":["71a5e060c59f",341460],"audio/us-clothes.mp3":["de14d12773da",549540],"audio/us-colors.mp3":["2f8a21b747d7",440994],"audio/us-feelings.mp3":["c77ab6abee44",247167],"audio/us-food.mp3":["fa135b2b0a36",758568],"audio/us-fruits.mp3":["8e4aabfa7a5a",659532],"audio/us-greetings.mp3":["d8aa806e2ee8",196266],"audio/us-home.mp3":["d009eea3a310",344532],"audio/us-letters.mp3":["c9082198f400",771318],"audio/us-nature.mp3":["0e0addf2f78d",403701],"audio/us-night.mp3":["b47222ea7792",88206],"audio/us-night1.mp3":["9ca62a828719",1167816],"audio/us-night2.mp3":["d66a91ad2d18",1205967],"audio/us-night3.mp3":["31c5611c8144",1023432],"audio/us-night4.mp3":["6469cb82f391",1049883],"audio/us-night5.mp3":["e4774a8852b7",1065819],"audio/us-numbers.mp3":["279ee4fdbfee",4234539],"audio/us-opposites.mp3":["3638a176976c",257343],"audio/us-people.mp3":["fb4076453896",333600],"audio/us-r79.mp3":["03ec871ea995",2862141],"audio/us-routine.mp3":["5de8286c170b",319224],"audio/us-seasons.mp3":["0954aa75e1a5",233592],"audio/us-shapes.mp3":["08f55156002e",212529],"audio/us-story.mp3":["936a00acee19",8953428],"audio/us-toys.mp3":["6090aaa98e3e",442191],"audio/us-vegetables.mp3":["397a17620eeb",641586],"audio/us-vehicles.mp3":["73ffc6759f54",480681]};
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

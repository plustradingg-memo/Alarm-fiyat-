// Nini ile İngilizce — uçtan uca test (Playwright, Chromium).
// Çalıştırma (repo kökünden):
//   npm install --no-save playwright@1.48.2 && npx playwright install chromium   (bir kez)
//   node ingilizce-oyun/test/e2e.mjs            -> ekran görüntüleri: ingilizce-oyun/test/shots/
// Konuşma motoru sahtelenir: hangi cümlenin hangi dilde istendiği kaydedilir (gerçek ses çalınmaz).
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import http from 'node:http';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const PAGE = pathToFileURL(path.join(here, '..', 'index.html')).href;
const SHOTS = path.join(here, 'shots');
// Yerel test sunucusunun dosya türleri (sw.js doğru türle sunulmazsa tarayıcı konsola hata yazar).
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.png': 'image/png', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json' };
fs.mkdirSync(SHOTS, { recursive: true });

// --- sahte konuşma motoru (sayfa betiklerinden önce yüklenir) ---
function fakeSpeech(opts){
  window.__spoken = [];
  if (!/petgercek/.test(location.search)) window.__petFree = true;      // testler günleri art arda oynar; gerçek gün sınırı ayrı denenir
  window.__ev = [];                       // takılma olursa son dokunuş hedefleri raporlanır
  ['pointerdown', 'pointerup', 'click'].forEach(t => document.addEventListener(t, e => {
    const el = e.target && e.target.closest ? (e.target.closest('[data-key],[id]') || e.target) : e.target;
    window.__ev.push(t + ':' + (el && (el.dataset && el.dataset.key || el.id || el.className || el.tagName)) + '@' + Math.round(e.clientX) + ',' + Math.round(e.clientY));
    if (window.__ev.length > 30) window.__ev.shift();
  }, true));
  // Uygulama yalnızca kendi kayıtlarını çalar. Kaydı çalınamayan sözler buraya düşer; testler sözleri buradan okur.
  window.__sesDeneme = text => new Promise(res => {
    if (text.trim()){ window.__spoken.push({ text, lang: 'en-US' }); console.debug('__say__' + text); }
    setTimeout(res, Math.max(40, text.length * 6));
  });
  // Cihazın okuma sesi hiç kullanılmamalı: kullanılırsa burada görünür.
  window.__cihaz = [];
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speaking: false, pending: false, paused: false, speak(u){ window.__cihaz.push(u.text); }, cancel(){}, pause(){}, resume(){}, getVoices(){ return [{ name: 'Google US English', lang: 'en-US', localService: false }]; } } });
  window.SpeechSynthesisUtterance = function(t){ this.text = t; };
}

const OLD_SAVE = { // önceki sürümün kaydı: story/market/trVoice alanları yok
  stars: 12, chest: 12, seen: { 'animals:cat': 1, 'animals:dog': 1, 'fruits:banana': 1, 'fruits:apple': 1 },
  best: { 'animals:find': 3 }, specials: ['special:dragon'],
  settings: { slow: false, accent: 'us', showTr: true, sfx: false, durakAcik: true },
  path: { done: 65 }
};

const ONLY = (process.env.E2E_ONLY || '').split(',').filter(Boolean);
const want = k => !ONLY.length || ONLY.includes(k);
const results = [];
async function step(name, fn, section){
  if (section && !want(section)) return;
  if (process.env.E2E_GREP && !new RegExp(process.env.E2E_GREP, 'i').test(name)) return;      // tek bir testi çalıştırmak için
  try { await fn(); results.push(['ok', name]); console.log('  ✓', name); }
  catch (e){ results.push(['FAIL', name, e.message]); console.log('  ✗', name, '\n    ', e.message.split('\n').filter(l => /waiting for|Expected|actual|expected|Error|assert|^[^ ]/.test(l)).slice(0, 4).join(' / ')); }
}

// Testler boyunca cihaz sesine düşen (kaydı olmayan) bütün cümleler; sonda rapor edilir.
const SAID_ALL = new Set(); let SND_VALS = null;
async function openPage(browser, { viewport = { width: 375, height: 667 }, dark = false, reducedMotion = false, tr = 'local', en = 'local', save = OLD_SAVE, url = '', mobile = false, adSor = false } = {}){
  // mobile: tarayıcı sayfanın viewport etiketini dikkate alır (telefon/tablet tarayıcısı gibi); tablet büyütmesi böyle denenir.
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: true, isMobile: mobile, colorScheme: dark ? 'dark' : 'light', reducedMotion: reducedMotion ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  page.__errors = []; page.__requests = [];
  page.on('pageerror', e => page.__errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') page.__errors.push('console: ' + m.text()); else if (m.type() === 'debug' && m.text().startsWith('__say__')) SAID_ALL.add(m.text().slice(7)); });
  page.on('request', r => page.__requests.push(r.url()));
  // Test sayfası dosyadan (file://) açılır; ağır yükte Chromium bu sayfalarda yenilemeden sonra localStorage'ı boş veriyor (27.12.2026: uygulamasız düz
  // dosyada 69'da 23, http adresinde 0). Kayıt daha hiçbir kod çalışmadan boşsa geri yazılıp yeniden yenilenir; kaydı uygulama silerse test yine düşer.
  await page.addInitScript(() => { try { window.__ilkKayit = (localStorage.getItem('bubu-english-v1') || '').length; } catch (e) {} });
  const yenile = page.reload.bind(page);
  page.reload = async o => {
    const once = await page.evaluate(() => Object.assign({}, localStorage)).catch(() => ({}));
    for (let n = 0; ; n++){
      const r = await yenile(o);
      if (!once['bubu-english-v1'] || n > 8 || await page.evaluate(() => window.__ilkKayit)) return r;
      await page.evaluate(k => { localStorage.clear(); Object.keys(k).forEach(x => localStorage.setItem(x, k[x])); }, once); await page.waitForTimeout(300);
    }
  };
  await page.addInitScript(fakeSpeech, { tr, en });
  // İlk açılıştaki kullanıcı adı ekranı yalnızca kendi testlerinde (adSor) gelir. Yarış sunucusuna testten hiçbir istek gitmez.
  // (page.route tarayıcının önbelleğini kapatır, internetsiz kullanım testlerini bozar: öteki testlerde istek sayfanın içinde kesilir.)
  if (adSor) await page.route(/crldrjxdaabozzzatuvy\.supabase\.co/, x => x.abort());
  else await page.addInitScript(() => { window.__adsiz = true; const f = window.fetch; window.fetch = function(u, ...a){ return /crldrjxdaabozzzatuvy/.test(String((u && u.url) || u)) ? Promise.reject(new TypeError('testte kapalı')) : f.call(this, u, ...a); }; });
  if (/r79/.test(process.env.E2E_ONLY || '')) await page.addInitScript(() => { window.__yas79 = true; });
  if (save) await page.addInitScript(s => { if (window.name !== 'bubu-seeded'){ localStorage.setItem('bubu-english-v1', JSON.stringify(s)); window.name = 'bubu-seeded'; } }, save);
  await page.goto(url || PAGE);
  await page.waitForTimeout(300);
  if (!SND_VALS) SND_VALS = await page.evaluate(() => window.__bubu && Object.values(window.__bubu.sndTts)).catch(() => null);
  return page;
}
const spoken = page => page.evaluate(() => window.__spoken.slice());
const clearSpoken = page => page.evaluate(() => { window.__spoken.length = 0; });
// Yük altında Chromium, yeni yazılan kaydı bir an boş gösterebiliyor: boşsa kısa süre beklenip yeniden okunur.
const store = async page => { for (let n = 0; ; n++){ const v = await page.evaluate(() => JSON.parse(localStorage.getItem('bubu-english-v1'))); if (v || n > 9) return v; await page.waitForTimeout(200); } };
const tap = (page, sel) => { const m = /^\.gcard\[data-g="([a-z0-9]+)"\]$/.exec(sel); return m ? page.evaluate(g => window.__bubu.go('group', g), m[1]) : page.click(sel, { force: true }); };
// Günün ısınması kartı (aynı biçimdeki okul ünitesi, özel gün ve "Neler biliyor?" kartları sayılmaz)
const WARM = '.warm-card[data-act="warmup"]';
// Ekrana sığma ölçümü. Zıplama gibi kısa hareketler ölçüyü birkaç piksel şişirebilir; taşma görülürse hareket bitince yeniden ölçülür
// (kalıcı taşma her ölçümde aynı çıkar, geçici olan kaybolur).
async function fits(page){
  const once = () => page.evaluate(() => {
    const d = document.scrollingElement, body = document.querySelector('.act-body');
    return { docOverflow: d.scrollHeight - innerHeight, bodyOverflow: body ? body.scrollHeight - body.clientHeight : 0, wide: d.scrollWidth - innerWidth };
  });
  let f = await once();
  for (let k = 0; k < 2 && (f.bodyOverflow > 0 || f.docOverflow > 0); k++){
    await page.waitForTimeout(450);
    const g = await once();
    f = { docOverflow: Math.min(f.docOverflow, g.docOverflow), bodyOverflow: Math.min(f.bodyOverflow, g.bodyOverflow), wide: Math.max(f.wide, g.wide) };
  }
  return f;
}
async function drag(page, fromSel, toSel){
  const a = await page.locator(fromSel).boundingBox(), b = await page.locator(toSel).boundingBox();
  const x0 = a.x + a.width / 2, y0 = a.y + a.height / 2, x1 = b.x + b.width / 2, y1 = b.y + b.height / 2;
  await page.mouse.move(x0, y0); await page.mouse.down();
  for (let k = 1; k <= 12; k++) await page.mouse.move(x0 + (x1 - x0) * k / 12, y0 + (y1 - y0) * k / 12);
  await page.mouse.up();
}
// Konu sayfasından ana sayfaya geri düğmesiyle döner. Konu sayfası açıldıktan kısa süre sonra Nini'ye doğru kayar;
// dokunuş o kaymayla çakışırsa düğme ekrandan çıkar ve dokunuş boşa gider. Bu yüzden kayma bitince en üste çıkılıp dokunulur.
async function backHome(page){
  await page.waitForSelector('.group-head .back-btn'); await page.waitForTimeout(300);
  // Nini sıradaki durağa yürürken sayfa kendiliğinden kayar; kayma bitmeden dokunulursa düğme üst çubuğun altında kalır.
  for (let k = 0, dur = 0; k < 40 && dur < 3; k++){ await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150); dur = (await page.evaluate(() => Math.round(scrollY))) === 0 ? dur + 1 : 0; }
  await tap(page, '.back-btn'); await page.waitForSelector('#groups');
}
// Bir duraktan ana sayfaya: duraktan çıkış bilerek önce o durağın konu sayfasına döner, oradan ana sayfaya geçilir.
async function goHome(page){
  await page.evaluate(() => { window.__bubu.go('home'); if (!document.getElementById('groups')) window.__bubu.go('home'); });
  await page.waitForSelector('#groups');
}
// Durağı kimliğiyle açar: gerekirse önce konu kartına girer.
async function tapStop(page, id){
  await page.waitForSelector('#groups, #road', { timeout: 20000 });   // yavaş makinede ana sayfa henüz çizilmemiş olabilir
  if (!(await page.locator(`#road [data-act="stop"][data-id="${id}"]`).count())){
    // Konu sayfası sıradaki durağa kaymış olabilir (geri düğmesi üst çubuğun altında kalır): önce en üste çık.
    if (!(await page.locator('#groups').count())) await backHome(page);
    const g = await page.evaluate(k => { const st = window.__bubu.path.find(s => s.id === k); return window.__bubu.groups[st.g].id; }, id);
    await tap(page, `.gcard[data-g="${g}"]`);
    // yük altında dokunuş ana sayfanın giriş kaymasıyla çakışıp boşa gidebilir: konu sayfası açılmadıysa bir kez daha dokun
    try { await page.waitForSelector(`#road [data-act="stop"][data-id="${id}"]`, { timeout: 12000 }); }
    catch (e){
      if (await page.locator('#road').count()) throw e;
      await tap(page, `.gcard[data-g="${g}"]`); await page.waitForSelector(`#road [data-act="stop"][data-id="${id}"]`);
    }
  }
  // Uzun yolda durak üst çubuğun altında kalabilir: önce ekranın ortasına getir, sonra dokun.
  await page.$eval(`#road [data-act="stop"][data-id="${id}"]`, e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(150);
  await tap(page, `#road [data-act="stop"][data-id="${id}"]`);
}
// Konu sayfasındaki ilerleme ("2 / 16"); sonra ana sayfaya döner.
const topicN = async (page, g) => { await page.evaluate(g => window.__bubu.go('group', g), g); await page.waitForSelector('.group-head .learned'); const t = await page.locator('.group-head .learned').innerText(); await goHome(page); return t; };
const waitFor = (page, sel, timeout = 12000) => page.waitForSelector(sel, { timeout, state: 'attached' });
async function nextVisible(page){ await page.waitForSelector('.next-btn:not([hidden])', { timeout: 12000 }); await page.waitForTimeout(550); await tap(page, '.next-btn'); }

// Hikâyeyi baştan sona oynatır. mode: 'tap' | 'drag'. wrong: yanlış denemeler de yapılsın mı.
async function playStory(page, { mode = 'tap', wrong = true, shots = '' } = {}){
  await tapStop(page, 'picnic');
  await waitFor(page, '.scene-intro');
  if (shots) await page.screenshot({ path: path.join(SHOTS, shots + '-1-intro.png') });
  await page.waitForTimeout(550); await tap(page, '.next-btn');                       // intro
  await waitFor(page, '.teach'); if (shots) { await page.waitForSelector('.next-btn:not([hidden])'); await page.screenshot({ path: path.join(SHOTS, shots + '-2-teach.png') }); }
  await nextVisible(page);                                                         // teach apple
  await waitFor(page, '#field');
  // İlk oyunda gösterim biter, sonra kilit açılır.
  await page.waitForFunction(() => !document.querySelector('#demo-bread') || document.querySelector('#demo-bread').classList.contains('gone'), null, { timeout: 15000 });
  await page.waitForTimeout(600);
  if (shots) await page.screenshot({ path: path.join(SHOTS, shots + '-3-apple.png') });
  if (wrong){
    await tap(page, '#field [data-key="fruits:banana"]'); await tap(page, '#basket');
    await page.waitForTimeout(300);
    if (shots) await page.screenshot({ path: path.join(SHOTS, shots + '-4-apple-hint.png') });
  }
  if (mode === 'drag') await drag(page, '#field [data-key="fruits:apple"]', '#basket');
  else { await tap(page, '#field [data-key="fruits:apple"]'); await tap(page, '#basket'); }
  await waitFor(page, '.teach .blob');                                              // teach red
  await nextVisible(page);
  await waitFor(page, '#blankets');
  await page.waitForTimeout(550);
  if (wrong){ await tap(page, '.blanket[data-key="colors:blue"]'); await page.waitForTimeout(250); }
  if (shots) await page.screenshot({ path: path.join(SHOTS, shots + '-5-red.png') });
  await tap(page, '.blanket[data-key="colors:red"]');
  await waitFor(page, '.teach [data-act="teachhear"]');
  await page.waitForFunction(() => document.querySelector('.teach-word') && document.querySelector('.teach-word').textContent === 'rabbit');
  await nextVisible(page);                                                         // teach rabbit
  await waitFor(page, '#bushes'); await page.waitForTimeout(550);
  if (wrong){
    await tap(page, '.bush[data-key="animals:frog"]'); await page.waitForTimeout(500);
    if (shots) await page.screenshot({ path: path.join(SHOTS, shots + '-6-bush-hint.png') });
  }
  await tap(page, '.bush[data-key="animals:rabbit"]');
  await waitFor(page, '.scene-finale');
  await page.waitForTimeout(400);
  if (shots) await page.screenshot({ path: path.join(SHOTS, shots + '-7-finale.png') });
  await waitFor(page, '.stop-done', 30000);
  await page.waitForTimeout(600);
}


// Evcil hayvanın bir gününü oynatır. mode: 'tap' | 'drag'
// Evcil dostun gününü oynatır. Gün 9 adım, üç bölümdür; parts kadar bölüm oynanır (3 = bütün gün, güneşe kadar).
// Her adımda hayvanın isteğine uyan düğme seçilir (doğru düğme #acts[data-now] içinde yazılıdır).
async function playPetDay(page, { mode = 'tap', shots = '', parts = 3, wrongFirst = false } = {}){
  const t = sel => tap(page, sel);
  const seen = {};
  const place = async (itemSel, targetSel) => { if (mode === 'drag') await drag(page, itemSel, targetSel); else { await t(itemSel); await t(targetSel); } };
  const shot = async name => { if (shots && !seen[name]){ seen[name] = 1; await page.screenshot({ path: path.join(SHOTS, `${shots}-${name}.png`) }); } };
  const fit = async name => { const f = await fits(page); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, `${name} sığmıyor: ` + JSON.stringify(f)); };
  const roomReady = async label => {
    try { await page.waitForSelector('.pet-scene.room:not(.pet-rest):not(.hide-room):not(.friend-room)', { timeout: 20000 }); await page.waitForSelector('#acts[data-now]', { timeout: 15000 }); }
    catch (e){ const info = await page.evaluate(() => ({ screen: (document.querySelector('.pet-scene') || {}).className, said: window.__spoken.slice(-4).map(x => x.text), step: JSON.parse(localStorage.getItem('bubu-english-v1')).pet.step })); throw new Error('oda gelmedi (' + label + '): ' + JSON.stringify(info)); }
    await page.waitForTimeout(600);
  };
  const want = sel => page.$eval(sel, e => e.dataset.want);
  const wantChanges = (sel, old) => page.waitForFunction(([s, o]) => { const e = document.querySelector(s); return !e || e.dataset.want !== o; }, [sel, old], { timeout: 15000 });
  const SCREENS = {
    async feed(){
      await waitFor(page, '#bowl'); await page.waitForTimeout(650); await fit('mutfak'); await shot('feed');
      for (let r = 0; r < 2; r++){
        const k = await want('#field');
        await place(`#field [data-key="${k}"]`, '#bowl');
        await page.waitForFunction(n => document.querySelectorAll('#field .item.gone').length >= n, r + 1, { timeout: 6000 });
        if (r === 0) await wantChanges('#field', k);
        await page.waitForTimeout(500);
      }
    },
    async dress(){
      await waitFor(page, '#petdrop'); await page.waitForTimeout(650); await fit('giyinme');
      for (let r = 0; r < 2; r++){
        const k = await want('#field');
        await place(`#field [data-key="${k}"]`, '#petdrop');
        await page.waitForFunction(n => document.querySelectorAll('#pet .wear-item').length >= n, r + 1, { timeout: 6000 });
        if (r === 0) await wantChanges('#field', k);
        await page.waitForTimeout(500);
      }
      await shot('dress');
    },
    async walk(){
      await waitFor(page, '#park'); await page.waitForTimeout(650); await fit('gezi');
      for (let r = 0; r < 3; r++){
        const k = await want('#park');
        await t(`#park .park-obj[data-key="${k}"]`);
        await wantChanges('#park', k);
        await page.waitForTimeout(400);
      }
      await page.waitForSelector('.park-obj.ball:not([disabled])', { timeout: 6000 });
      await shot('trip-' + await page.$eval('#park', e => e.dataset.place));
      await t('.park-obj.ball');
    },
    async bath(){
      await waitFor(page, '.pet-scene.bathroom'); await page.waitForTimeout(650); await fit('banyo');
      assert.ok(await page.$eval('#pet', e => e.classList.contains('muddy')), 'banyodan önce kirli olmalı');
      await place('#field [data-key="tool:soap"]', '#petdrop');                 // sabun tek seferde uygulanır
      await page.waitForFunction(() => document.querySelector('#pet').classList.contains('c3'), null, { timeout: 8000 });
      await shot('bath');
      await page.waitForSelector('#shower:not([disabled])'); await t('#shower');
      await page.waitForSelector('#towel:not([disabled])'); await page.waitForTimeout(300);
      await place('#towel', '#petdrop');
    },
    async toys(){
      await waitFor(page, '#field[data-kind="toys"]'); await page.waitForTimeout(650); await fit('oyuncak');
      for (let r = 0; r < 3; r++){
        const k = await want('#field');
        if (r === 0 && wrongFirst){ const wr = await page.$$eval('#field .item', (els, k) => els.find(e => e.dataset.key !== k).dataset.key, k); await t(`#field [data-key="${wr}"]`); await page.waitForTimeout(500); }
        await shot('toys');
        await t(`#field [data-key="${k}"]`);
        if (r < 2) await wantChanges('#field', k);
        await page.waitForTimeout(400);
      }
    },
    async hide(){
      await waitFor(page, '#hide'); await page.waitForTimeout(650); await fit('saklambaç');
      for (let r = 0; r < 3; r++){
        const o = await want('#hide');
        if (r === 0 && wrongFirst){ const wr = await page.$$eval('#hide .hide-obj', (els, o) => els.find(e => e.dataset.o !== o).dataset.o, o); await t(`#hide [data-o="${wr}"]`); await page.waitForTimeout(500); assert.equal(await page.locator('#hide .hide-pet').count(), 0, 'yanlış yerde hayvan çıkmamalı'); }
        await t(`#hide [data-o="${o}"]`);
        await page.waitForSelector('#hide .hide-pet', { timeout: 6000 }); await page.waitForTimeout(300);
        await shot('hide');
        if (r < 2) await wantChanges('#hide', o);
        await page.waitForTimeout(400);
      }
    },
    async friend(){
      await waitFor(page, '#froom'); await page.waitForTimeout(650); await fit('arkadaş');
      await t('#door');
      let prev = '';
      for (const ph of ['hello', 'snack', 'bye']){
        await page.waitForSelector(`#froom[data-phase="${ph}"]`, { timeout: 15000 });
        // Yeni seçenekler arkadaşın sözü bitince gelir (gerçek kayıtla birkaç saniye): önceki aşamanın resimlerine dokunma.
        await page.waitForFunction(p => { const f = document.querySelector('#field'); return f && f.dataset.want && f.dataset.want !== p && f.querySelector(`[data-key="${CSS.escape(f.dataset.want)}"]`); }, prev, { timeout: 20000 });
        await page.waitForTimeout(550);
        if (ph === 'hello') await shot('friend');
        const k = await want('#field'); prev = k;
        if (ph === 'hello' && wrongFirst){ const wr = await page.$$eval('#field .item', (els, k) => els.find(e => e.dataset.key !== k).dataset.key, k); await t(`#field [data-key="${wr}"]`); await page.waitForTimeout(500); }
        await t(`#field [data-key="${k}"]`);
        await page.waitForFunction(p => (document.querySelector('#froom') || { dataset: {} }).dataset.phase !== p, ph, { timeout: 15000 });
      }
    },
    async vet(){
      await waitFor(page, '#vet'); await page.waitForTimeout(650); await fit('veteriner'); await shot('vet');
      for (let r = 0; r < 3; r++){
        const k = await want('#vet');
        if (r === 0 && wrongFirst){ const wr = await page.$$eval('#pet .spot', (els, k) => els.find(e => e.dataset.part !== k).dataset.part, k); await t(`#pet .spot[data-part="${wr}"]`); await page.waitForTimeout(500); assert.equal(await page.locator('#pet .spot.fixed').count(), 0, 'yanlış yere yara bandı yapışmamalı'); }
        await t(`#pet .spot[data-part="${k}"]`);
        await wantChanges('#vet', k); await page.waitForTimeout(400);
      }
      assert.equal(await page.locator('#pet .spot.fixed').count(), 3, 'üç yara bandı');
      await page.waitForSelector('#steth:not([disabled])', { timeout: 8000 }); await page.waitForTimeout(300);
      await t('#steth');
    },
    async tricks(){
      await waitFor(page, '#field[data-kind="tricks"]'); await page.waitForTimeout(650); await fit('numara');
      for (let r = 0; r < 3; r++){
        const k = await want('#field');
        if (r === 0 && wrongFirst){ const wr = await page.$$eval('#field .item', (els, k) => els.find(e => e.dataset.key !== k).dataset.key, k); await t(`#field [data-key="${wr}"]`); await page.waitForTimeout(500); }
        await shot('tricks');
        await t(`#field [data-key="${k}"]`);
        await page.waitForFunction(k => document.querySelector('#pet').classList.contains('do-' + k), k, { timeout: 4000 });
        if (r < 2) await wantChanges('#field', k);
        await page.waitForTimeout(400);
      }
    },
    async feel(){
      await waitFor(page, '#field[data-kind="feel"]'); await page.waitForTimeout(650); await fit('duygular'); await shot('feel');
      for (let r = 0; r < 3; r++){
        const k = await want('#field');
        if (r === 0 && wrongFirst){ const wr = await page.$$eval('#field .item', (els, k) => els.find(e => e.dataset.key !== k).dataset.key, k); await place(`#field [data-key="${wr}"]`, '#petdrop'); await page.waitForTimeout(600); assert.equal(await page.locator('#field .item.gone').count(), 0, 'yanlış şey verilmemeli'); }
        await place(`#field [data-key="${k}"]`, '#petdrop');
        await page.waitForFunction(n => document.querySelectorAll('#field .item.gone').length >= n, r + 1, { timeout: 6000 });
        if (r < 2) await wantChanges('#field', k);
        await page.waitForTimeout(500);
      }
    },
    async garden(){
      await waitFor(page, '#garden'); await page.waitForTimeout(650); await fit('bahçe');
      for (const tool of ['seed', 'water', 'sun']){
        await page.waitForSelector(`#garden[data-want="${tool}"]`, { timeout: 15000 }); await page.waitForTimeout(500);
        if (tool === 'seed' && wrongFirst){ await t('#field [data-tool="sun"]'); await page.waitForTimeout(500); assert.equal(await page.locator('.plot.seeded').count(), 0, 'yanlış alet bir şey yapmamalı'); }
        await t(`#field [data-tool="${tool}"]`);
      }
      await page.waitForSelector('#garden[data-want="pick"]', { timeout: 15000 }); await page.waitForTimeout(400);
      await shot('garden');
      for (let k = 0; k < 3; k++){ await t(`.plot[data-i="${k}"]`); await page.waitForTimeout(300); }
    },
    async groom(){
      await waitFor(page, '#groom'); await page.waitForTimeout(650); await fit('bakım'); await shot('groom');
      assert.ok(await page.$eval('#pet', e => e.classList.contains('messy')), 'bakımdan önce tüyler dağınık');
      const smudged = await page.$eval('#pet', e => e.classList.contains('smudge')), asked = [];
      for (let r = 0; r < 3; r++){
        const k = await want('#groom'); asked.push(k);
        if (r === 0 && wrongFirst){ await place('#field [data-key="tool:toothbrush"]', '#petdrop'); await page.waitForTimeout(600); assert.equal(await page.locator('#field .item.gone').count(), 0); }
        await place(`#field [data-key="tool:${k}"]`, '#petdrop');
        if (k === 'bow') break;                       // kurdele hep son adım (banyodan hemen sonra iki adım: tüy + kurdele)
        await wantChanges('#groom', k);
        await page.waitForTimeout(500);
      }
      assert.equal(asked.includes('sponge'), smudged, `yüz yalnızca kirliyse yıkanır (sorulan: ${asked.join(', ')})`);
      await page.waitForFunction(() => { const p = document.querySelector('#pet'); return !p || (p.classList.contains('bowed') && !p.classList.contains('messy')); }, null, { timeout: 6000 });
    },
    async dance(){
      await waitFor(page, '#dance'); await page.waitForTimeout(650); await fit('dans');
      const inst = await want('#dance');
      await t(`#field [data-key="${inst}"]`);
      await page.waitForSelector('#dance[data-phase="move"]', { timeout: 15000 }); await page.waitForTimeout(500);
      for (let r = 0; r < 3; r++){
        const k = await want('#dance');
        await shot('dance');
        await t(`#field [data-key="${k}"]`);
        if (r < 2) await wantChanges('#dance', k);
        await page.waitForTimeout(400);
      }
    },
    async shop(){
      await waitFor(page, '#shop'); await page.waitForTimeout(650); await fit('dükkân'); await shot('shop');
      for (let r = 0; r < 3; r++){
        const k = await want('#shop'), n = +(await page.$eval('#shop', e => e.dataset.n));
        for (let i = 0; i < n; i++){ await t(`#shelf [data-key="${k}"]`); await page.waitForTimeout(350); }
        await wantChanges('#shop', k);
        await page.waitForTimeout(400);
      }
    },
    async paint(){
      await waitFor(page, '#easel'); await page.waitForTimeout(650); await fit('boyama'); await shot('paint');
      for (let r = 0; r < 3; r++){
        const c = await want('#field');
        await t(`#field [data-key="colors:${c}"]`);
        if (r < 2) await wantChanges('#field', c);
      }
      await page.waitForSelector('#easel.framed', { timeout: 15000 });
    },
    async tidy(){
      await waitFor(page, '#tidy'); await page.waitForTimeout(650); await fit('toparlanma'); await shot('tidy');
      for (let r = 0; r < 3; r++){
        const k = await want('#tidy'), to = await page.$eval('#tidy', e => e.dataset.to);
        await t(`#tidy .tidy-item[data-key="${k}"]`);
        await page.waitForSelector('#tidy[data-phase="spot"]', { timeout: 10000 }); await page.waitForTimeout(200);
        await t(`#tidy [data-spot="${to}"]`);
        if (r < 2) await wantChanges('#tidy', k);
      }
    },
    async sleep(){
      await waitFor(page, '.pet-scene.bedroom'); await page.waitForTimeout(650); await fit('yatak odası');
      // Rutin: pijama → diş fırçası → kitap/süt/ayıcık (sırayla açılır) → yatak → öpücük → ışık → yıldızlar
      for (const id of ['pj', 'brush', 'treat']){
        await page.waitForSelector(`#${id}:not([disabled])`, { timeout: 15000 }); await page.waitForTimeout(300);
        await place(`#${id}`, '#petdrop'); await page.waitForSelector(`#${id}.gone`, { state: "attached", timeout: 5000 });
      }
      assert.ok(await page.$('#pet .wear-item[data-key="pj"]'), 'pijama giyilmeli');
      await page.waitForSelector('#petdrop[data-item]', { timeout: 15000 }); await page.waitForTimeout(300);
      await place('#petdrop', '#bed'); await page.waitForSelector('#bed[data-act="kiss"]', { timeout: 6000 });
      await shot('bed'); await page.waitForTimeout(300);
      await t('#bed'); await page.waitForSelector('#lamp:not([disabled])', { timeout: 10000 });
      await t('#lamp'); await page.waitForTimeout(600);
      for (let k = 0; k < 5; k++){ await t(`.star-btn[data-i="${k}"]`); await page.waitForTimeout(250); }
    }
  };
  const played = [];
  // Gün 5 adımdır: öğün, seçim, etkinlik, seçim, uyku. parts < 3 ise yalnızca ilk parts * 2 adım oynanır.
  const N = parts >= 3 ? 5 : parts * 2;
  for (let n = 0; n < N; n++){
    try { await page.waitForSelector('.pet-scene.room:not(.hide-room):not(.friend-room)', { timeout: 20000 }); await page.waitForSelector('#acts[data-now], #acts.pet-choose', { timeout: 15000 }); }
    catch (e){ const info = await page.evaluate(() => ({ screen: (document.querySelector('.pet-scene') || {}).className, said: window.__spoken.slice(-4).map(x => x.text), pet: JSON.parse(localStorage.getItem('bubu-english-v1')).pet })); throw new Error('oda gelmedi (adım ' + (n + 1) + '): ' + JSON.stringify(info)); }
    await page.waitForTimeout(600);
    if (n === 0) await shot('room');
    await fit('oda');
    if (await page.locator('#acts.pet-choose').count()){
      const o = await page.$$eval('#acts .pet-opt', els => els.map(e => ({ id: e.dataset.id, act: e.dataset.do })));
      assert.equal(o.length, 2, 'seçimde iki istek olmalı'); assert.notEqual(o[0].id, o[1].id);
      await shot('choose');
      const c = o[(n >> 1) % 2];
      await t(`#acts [data-id="${c.id}"]`);
      played.push(c.id);
      await (SCREENS[c.id] || SCREENS[c.act])();
      continue;
    }
    const cur = await page.$eval('#acts', e => ({ now: e.dataset.now, step: e.dataset.step }));
    assert.equal(await page.locator('#acts .pet-do.now').count(), 0, 'doğru düğme baştan parlamamalı');
    if (wrongFirst && n === 0){
      const wr = await page.$$eval('#acts .pet-do', (els, now) => els.find(e => e.dataset.do !== now).dataset.do, cur.now);
      await t(`#acts [data-do="${wr}"]`); await page.waitForSelector('#acts .pet-do.now', { timeout: 6000 });
      assert.equal(await page.locator('.pet-scene.room').count(), 1, 'yanlış düğme başka ekrana götürmemeli');
      await page.waitForTimeout(700);
    }
    await t(`#acts [data-do="${cur.now}"]`);
    played.push(cur.step);
    await (SCREENS[cur.step] || SCREENS[cur.now])();
  }
  if (parts >= 3){
    await page.waitForSelector('.sun-btn', { timeout: 20000 }); await page.waitForTimeout(600);
    await shot('night');
    await t('.sun-btn');
    await page.waitForFunction(() => !document.querySelector('.sun-btn') && (window.__spoken.some(x => x.text === 'Good morning!') || (window.__bubu.clip && window.__bubu.clip.man)) && document.querySelector('.pet-scene.room') && document.querySelector('#acts[data-now], #acts.pet-choose'), null, { timeout: 20000 });
    await page.waitForTimeout(900);
  }
  return played;
}

// Yol haritasındaki bir "öğren" durağını oynatır. wrongFirst: ilk soruda önce yanlış seç.
async function playLearnStop(page, { wrongFirst = false, shots = '', teach = 4, fitEach = false } = {}){
  for (let k = 0; k < teach; k++){
    if (k === 2){                                          // iki karttan sonra kısa oyun: iki resimden isteneni seç
      await page.waitForTimeout(900);
      const want = await page.$eval('#field[data-want]', e => e.dataset.want).catch(() => null);
      if (want){ assert.equal(await page.locator('#field .item').count(), 2, 'ara oyunda iki resim olmalı'); await tap(page, `#field [data-key="${want}"]`); }
    }
    await waitFor(page, '.teach'); await page.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 }); await page.waitForTimeout(550);
    if (shots && k === 0) await page.screenshot({ path: path.join(SHOTS, shots + '-teach.png') });
    await tap(page, '.next-btn');
  }
  const kinds = {};
  for (let r = 0; r < 24; r++){
    try { await page.waitForSelector('#field[data-kind]:not([data-busy]), .stop-done', { timeout: 20000 }); }
    catch (e){ const info = await page.evaluate(() => { const f = document.querySelector('#field'); return { field: f ? Object.assign({ cls: f.className }, f.dataset) : null, slots: document.querySelectorAll('.act-mid .slot.full').length + '/' + document.querySelectorAll('.act-mid .slot').length, said: window.__spoken.slice(-5).map(x => x.text), ev: (window.__ev || []).slice(-6) }; }); throw new Error(`oyun alanı gelmedi (${r}. tur): ` + JSON.stringify(info)); }
    if (await page.locator('.stop-done').count()) break;
    await page.waitForTimeout(550);
    const d = await page.$eval('#field', e => Object.assign({}, e.dataset)).catch(() => null);
    if (!d){ if (await page.locator('.stop-done').count()) break; continue; }      // tur arasında sahne yenilendi
    const full = await page.locator('.act-mid .slot.full').count();
    const firstOfKind = !kinds[d.kind]; kinds[d.kind] = 1;
    const otherKey = (sel, k) => page.$$eval(sel, (els, key) => els.find(e => e.dataset.key !== key).dataset.key, k);
    if (fitEach){                                          // her turda: sayfa taşmaz, oyun alanındaki hiçbir parça ekranın dışında kalmaz (çerçevesinin kırptığı arka plan resmi hariç)
      const f = await fits(page); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0 && f.docOverflow <= 0, `${d.kind} ${r}. tur sığmıyor: ` + JSON.stringify(f));
      const outs = await page.evaluate(() => [...document.querySelectorAll('#field *, .go-row *, .basket-row *')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 4 && !e.closest('.sb-bg') && (b.right > innerWidth + 1 || b.left < -1 || b.bottom > innerHeight + 1); }).map(e => e.className || e.tagName).slice(0, 4));
      assert.deepEqual(outs, [], `${d.kind} ${r}. tur: ekranın dışında kalan parçalar`);
    }
    if (d.kind === 'tap'){
      if (r === 0 && wrongFirst){
        const wr = await page.$$eval('#field .item', (els, k) => els.find(e => e.dataset.key !== k).dataset.key, d.want);
        await tap(page, `#field [data-key="${wr}"]`); await page.waitForTimeout(400);
        if (shots) await page.screenshot({ path: path.join(SHOTS, shots + '-quiz.png') });
      }
      await tap(page, `#field [data-key="${d.want}"]`);
    } else if (d.kind === 'drag'){
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-drag.png') });
      if (firstOfKind) await drag(page, `#field [data-key="${d.want}"]`, '#dropbox');
      else { await tap(page, `#field [data-key="${d.want}"]`); await tap(page, '#dropbox'); }
    } else if (d.kind === 'yesno'){
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-yesno.png') });
      if (firstOfKind && wrongFirst){ await tap(page, `.yn-btn.${d.answer === 'yes' ? 'no' : 'yes'}`); await page.waitForTimeout(400); }
      await tap(page, `.yn-btn.${d.answer}`);
    } else if (d.kind === 'sort'){
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-sort.png') });
      if (firstOfKind && wrongFirst){ await tap(page, `.sort-bin[data-b="${1 - d.want}"]`); await page.waitForTimeout(500); }
      await tap(page, `.sort-bin[data-b="${d.want}"]`);
    } else if (d.kind === 'count'){
      const n = await page.$eval('#field', e => +e.dataset.n);
      if (firstOfKind && wrongFirst){ const wr = await page.$$eval('#field .item', (els, k) => els.find(e => e.dataset.key !== k).dataset.key, d.want); await tap(page, `#field .item[data-key="${wr}"]`); await page.waitForTimeout(400); }
      for (let k = 0; k < n; k++){ await tap(page, `#field .item[data-key="${d.want}"]:not(.gone) >> nth=0`); await page.waitForTimeout(260); if (shots && firstOfKind && k === 0) await page.screenshot({ path: path.join(SHOTS, shots + '-count.png') }); }
    } else if (d.kind === 'paint'){
      if (firstOfKind && wrongFirst){ const wr = await page.$$eval('.paint-row .item', (els, k) => els.find(e => e.dataset.key !== k).dataset.key, d.want); await tap(page, `.paint-row [data-key="${wr}"]`); await page.waitForTimeout(500); }
      await tap(page, `.paint-row [data-key="${d.want}"]`);
      if (shots && firstOfKind){ await page.waitForTimeout(900); await page.screenshot({ path: path.join(SHOTS, shots + '-paint.png') }); }
    } else if (d.kind === 'touch'){                         // her resme bir kez dokun (Nini sayar), sonra rakamı seç
      const n = +d.n;
      for (let k = 0; k < n; k++){ await tap(page, '#field .tc-item:not(.on) >> nth=0'); await page.waitForTimeout(200); }
      await page.waitForSelector('#field[data-phase="pick"]', { timeout: 15000 }); await page.waitForTimeout(450);
      assert.deepEqual(await page.$$eval('#field .tc-n', els => els.map(e => +e.textContent).sort((x, y) => x - y)), Array.from({ length: n }, (_, k) => k + 1), 'her resim bir kez sayılır');
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-touch.png') });
      if (firstOfKind && wrongFirst){ await tap(page, `#num-row [data-key="${await otherKey('#num-row .item', d.want)}"]`); await page.waitForTimeout(450); }
      await tap(page, `#num-row [data-key="${d.want}"]`);
    } else if (d.kind === 'train'){
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-train.png') });
      if (firstOfKind && wrongFirst){ await tap(page, `#num-row [data-key="${await otherKey('#num-row .item', d.want)}"]`); await page.waitForTimeout(450); assert.equal(await page.locator('#gapw.gap').count(), 1, 'yanlış sayı vagona konmaz'); }
      await page.waitForFunction(() => { const L = window.__spoken; return L.length && /^What (comes next|is missing)\?$/.test(L[L.length - 1].text); }, null, { timeout: 12000 }).catch(() => {});      // soru sorulmadan cevap verilmesin
      await tap(page, `#num-row [data-key="${d.want}"]`);
    } else if (d.kind === 'rocket'){                        // büyükten küçüğe: 3, 2, 1 → roket kalkar
      if (firstOfKind && wrongFirst){ await tap(page, `.rk-tile[data-key="${await otherKey('.rk-tile', d.want)}"]`); await page.waitForTimeout(450); assert.equal(await page.locator('.rk-tile.lit').count(), 0, 'sırası gelmeyen sayı yanmaz'); }
      for (let k = 0; k < 12; k++){
        const w = await page.$eval('#field', e => e.dataset.want); if (!w) break;
        await tap(page, `.rk-tile[data-key="${w}"]`); await page.waitForTimeout(170);
        if (shots && firstOfKind && k === 0) await page.screenshot({ path: path.join(SHOTS, shots + '-rocket.png') });
      }
      assert.equal(await page.locator('.rk-tile.lit').count(), +d.from, 'bütün sayılar yandı');
    } else if (d.kind === 'cake'){                          // yaş kadar mum koy, sonra pastaya dokunup üfle
      const n = +d.n;
      // Dinleyen çocuk gibi: önce "How old are you? — I am three! — Three candles, please!" konuşması bitsin.
      await page.waitForFunction(() => window.__spoken.slice(-2).some(x => /candles, please!$/.test(x.text)), null, { timeout: 15000 });
      if (firstOfKind && wrongFirst){ await tap(page, '#cake'); await page.waitForTimeout(400); assert.equal(await page.$eval('#field', e => e.dataset.phase), 'candles', 'mumlar konmadan üflenmez'); }
      for (let k = 0; k < n; k++){ await tap(page, '#candles'); await page.waitForTimeout(210); }
      await page.waitForSelector('#field[data-phase="blow"]', { timeout: 15000 }); await page.waitForTimeout(400);
      assert.equal(await page.locator('#cake-top .candle').count(), n, 'pastada yaş kadar mum');
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-cake.png') });
      await tap(page, '#cake');
    } else if (d.kind === 'pop'){                           // istenen renkten istenen sayıda balon
      const n = +d.n;
      if (firstOfKind && wrongFirst){ await tap(page, `#field .bln[data-key="${await otherKey('#field .bln', d.want)}"] >> nth=0`); await page.waitForTimeout(450); assert.equal(await page.locator('#field .bln.gone').count(), 0, 'yanlış renkli balon patlamaz'); }
      for (let k = 0; k < n; k++){ await tap(page, `#field .bln[data-key="${d.want}"]:not(.gone) >> nth=0`); await page.waitForTimeout(210); if (shots && firstOfKind && k === 0) await page.screenshot({ path: path.join(SHOTS, shots + '-pop.png') }); }
    } else if (d.kind === 'fill'){                          // onluk kutusu: kaynağa dokunarak istenen sayıya kadar doldur, sonra rakamı seç
      const n = +d.n, base = +d.have;
      // Dinleyen çocuk gibi: ilk turda önce "Twenty-one apples, please!" isteği duyulsun.
      if (firstOfKind) await page.waitForFunction(() => window.__spoken.slice(-2).some(x => /, please!$/.test(x.text)), null, { timeout: 15000 });
      assert.equal(await page.locator('#num-row.wait').count(), 1, 'doldurmadan rakamlar gizli (seçilemez)');
      for (let k = base; k < n; k++){ await tap(page, '#fl-src'); await page.waitForTimeout(200); }
      await page.waitForSelector('#field[data-phase="pick"]', { timeout: 15000 });
      assert.equal(await page.locator('#field .tf i.on').count(), n, 'kutularda tam istenen sayı kadar');
      assert.equal(await page.locator('#fl-src').isDisabled(), true, 'sayıya ulaşınca kaynak kapanır (fazla eklenmez)');
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-fill.png') });
      await page.waitForTimeout(450);
      if (firstOfKind && wrongFirst){ await tap(page, `#num-row [data-key="${await otherKey('#num-row .item', d.want)}"]`); await page.waitForTimeout(450); assert.equal(await page.locator('#num-row .chosen').count(), 0, 'yanlış rakam kabul edilmez'); }
      await tap(page, `#num-row [data-key="${d.want}"]`);
    } else if (d.kind === 'hop'){                           // sayı yolu: söylenen taşa dokun; hayvan taş taş zıplar
      const t = +d.t, at = +d.at;
      if (firstOfKind && wrongFirst && await page.locator(`#field .np-pad[data-n="${t + 1}"]`).count()){
        await tap(page, `#field .np-pad[data-n="${t + 1}"]`); await page.waitForTimeout(450);
        assert.equal(await page.$eval('#field', e => +e.dataset.at), at, 'söylenmeyen taşa dokununca hayvan yürümez');
      }
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-hop.png') });
      await tap(page, `#field .np-pad[data-n="${t}"]`);
      await page.waitForFunction(v => { const f = document.querySelector('#field'); return document.querySelector('.stop-done') || !f || f.dataset.kind !== 'hop' || +f.dataset.at === v || +f.dataset.t !== v; }, t, { timeout: 15000 });
    } else if (d.kind === 'song'){                          // önce dinle, sonra birden ona sırayla dokun
      await page.waitForSelector('#field[data-phase="play"]', { timeout: 40000 }); await page.waitForTimeout(400);
      if (shots) await page.screenshot({ path: path.join(SHOTS, shots + '-song.png') });
      if (wrongFirst){ const bars = await page.$$eval('.xy-bar', els => els.map(e => e.dataset.key)); await tap(page, `.xy-bar[data-key="${bars[6]}"]`); await page.waitForTimeout(300); assert.equal(await page.$eval('#field', e => e.dataset.want), bars[0], 'sırası gelmeyen çubuk sayılmaz'); }
      for (let k = 0; k < 10; k++){ const w = await page.$eval('#field', e => e.dataset.want); await tap(page, `.xy-bar[data-key="${w}"]`); await page.waitForTimeout(160); }
      break;
    } else if (d.kind === 'trace'){                         // rakam / harf: ilkinde parmakla sürükle, ikincide noktalara dokun, üçüncüde klavye
      // Önceki tur ("bitti" hâli) birkaç yüz ms daha ekranda kalır: yeni turu (ya da durağın bitişini) bekle, noktaları ondan oku.
      await page.waitForSelector('#field[data-kind="trace"]:not(.done), .stop-done', { timeout: 15000 });
      if (await page.locator('.stop-done').count()) break;
      await page.waitForTimeout(450);
      const pts = await page.$$eval('.tr-pt', els => els.map(e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }));
      assert.equal(pts.length, await page.$eval('#field', e => +e.dataset.pts));
      const nth = kinds.traceN = (kinds.traceN || 0) + 1;
      if (nth % 3 === 1){
        await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down();
        for (let k = 1; k < pts.length; k++){ await page.mouse.move(pts[k][0], pts[k][1], { steps: 2 }); if (shots && firstOfKind && k === Math.floor(pts.length / 2)) await page.screenshot({ path: path.join(SHOTS, shots + '-trace.png') }); }
        await page.mouse.up();
      } else if (nth % 3 === 2){
        const far = pts.reduce((m, q) => Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]) > Math.hypot(m[0] - pts[0][0], m[1] - pts[0][1]) ? q : m);
        await page.mouse.click(far[0], far[1]); await page.waitForTimeout(150);
        assert.equal(await page.$eval('#field', e => +e.dataset.at), 0, 'sırası gelmeyen noktaya dokunmak çizmez');
        for (const q of pts){ await page.mouse.click(q[0], q[1]); await page.waitForTimeout(30); }
      } else { await page.focus('#field'); for (let k = 0; k < pts.length; k++) await page.keyboard.press('Enter'); }
      await page.waitForSelector('#field.done', { timeout: 8000 });
    } else if (d.kind === 'wrpick'){                       // sayı yazma: kaç tane / eksik sayı → üç rakamdan doğrusu (ilkinde önce yanlış)
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-wrpick.png') });
      if (firstOfKind && wrongFirst){
        const wr = await page.$$eval('#num-row .item', (els, n) => els.find(e => e.dataset.n !== n).dataset.n, d.want);
        await tap(page, `#num-row [data-n="${wr}"]`); await page.waitForTimeout(450);
        assert.equal(await page.locator('#field .wr-ans, #field .wr-cell.got').count(), 0, 'yanlış sayı yazılmaz');
      }
      await tap(page, `#num-row [data-n="${d.want}"]`);
      await page.waitForSelector('#field[data-kind="write"]', { timeout: 15000 });
    } else if (d.kind === 'write'){                        // sayı yazma: ilkinde parmakla sürükle, ikincide noktalara dokun, üçüncüde klavye
      // Önceki tur ("bitti" hâli) bir süre daha ekranda kalır: yeni turu (seçim, yazma ya da bitiş) bekle.
      await page.waitForSelector('#field[data-kind="write"]:not(.done):not([data-busy]), #field[data-kind="wrpick"], .stop-done', { timeout: 25000 });
      if (await page.locator('.stop-done').count()) break;
      if (await page.locator('#field[data-kind="wrpick"]').count()) continue;
      await page.waitForTimeout(300);
      const dw = await page.$eval('#field', e => Object.assign({}, e.dataset));
      const pts = await page.$$eval('.tr-pt', els => els.map(e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }));
      assert.equal(pts.length, +dw.pts);
      assert.equal(dw.sup, dw.lv, 'yardım turun düzeyinden başlar');
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-write.png') });
      const nth = kinds.writeN = (kinds.writeN || 0) + 1;
      if (nth % 3 === 1){
        await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down();
        for (let k = 1; k < pts.length; k++) await page.mouse.move(pts[k][0], pts[k][1], { steps: 2 });
        await page.mouse.up();
      } else if (nth % 3 === 2){
        const far = pts.reduce((m, q) => Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]) > Math.hypot(m[0] - pts[0][0], m[1] - pts[0][1]) ? q : m);
        await page.mouse.click(far[0], far[1]); await page.waitForTimeout(150);
        assert.equal(await page.$eval('#field', e => +e.dataset.at), 0, 'sırası gelmeyen noktaya dokunmak yazmaz');
        for (const q of pts){ await page.mouse.click(q[0], q[1]); await page.waitForTimeout(30); }
      } else { await page.focus('#field'); for (let k = 0; k < pts.length; k++) await page.keyboard.press('Enter'); }
      await page.waitForSelector('#field.done', { timeout: 8000 });
    } else if (d.kind === 'shadow' || d.kind === 'pair'){  // gölge / kime lazım: her resim kendi gölgesine (kişisine); ilkinde önce yanlış yer, ikincisi sürüklenir
      await page.waitForSelector('#field:not([data-busy]) #shw-items .item:not(.gone)', { timeout: 15000 }); await page.waitForTimeout(300);
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-' + d.kind + '.png') });
      const ks = await page.$$eval('#shw-items .item', els => els.map(e => e.dataset.k));
      for (let n = 0; n < ks.length; n++){
        const k = ks[n], before = await page.locator('.act-mid .slot.full').count();
        if (n === 0 && firstOfKind && wrongFirst){
          const wr = ks.find(x => x !== k);
          await tap(page, `#shw-items [data-k="${k}"]`); await tap(page, `#shw-spots [data-spot="${wr}"]`); await page.waitForTimeout(450);
          assert.equal(await page.locator('#shw-spots .shd.lit, #shw-items .item.gone').count(), 0, 'yanlış gölgeye konmaz');
          assert.equal(await page.locator(`#shw-items [data-k="${k}"].selected`).count(), 1, 'yanlıştan sonra resim seçili kalır');
        }
        if (n === 1 && firstOfKind) await drag(page, `#shw-items [data-k="${k}"]`, `#shw-spots [data-spot="${k}"]`);
        else { await tap(page, `#shw-items [data-k="${k}"]`); await tap(page, `#shw-spots [data-spot="${k}"]`); }
        await page.waitForFunction(n => document.querySelectorAll('.act-mid .slot.full').length > n, before, { timeout: 8000 })
          .catch(async e => { throw new Error('gölge takıldı: ' + JSON.stringify(await page.evaluate(() => ({ items: [...document.querySelectorAll('#shw-items .item')].map(e => e.dataset.k + e.className), spots: [...document.querySelectorAll('.shd')].map(e => e.dataset.spot + e.className), sp: window.__spoken.slice(-5).map(x => x.text), ev: window.__ev.slice(-8) }))) + ' k=' + k + ' n=' + n); });
        await page.waitForTimeout(200);
      }
    } else if (d.kind === 'hide'){                          // koy: hayvan söylenen yere (ilkinde önce yanlış yer, sonra sürükleme)
      await page.waitForSelector('#field[data-kind="hide"]:not([data-busy]) .hs-z', { timeout: 15000 }); await page.waitForTimeout(300);
      const want = await page.$eval('#field', e => e.dataset.want);
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-hide.png') });
      assert.equal(await page.locator('#hs-item.selected').count(), 1, 'hayvan baştan seçili: yere dokunmak yeter');
      if (firstOfKind && wrongFirst){
        await tap(page, `#field .hs-z:not([data-zone="${want}"]) >> nth=0`); await page.waitForTimeout(450);
        assert.equal(await page.locator('#field .hs-a').count(), 0, 'yanlış yere konmaz');
        await page.waitForSelector('#hs-item.selected', { timeout: 3000 });
      }
      if (firstOfKind) await drag(page, '#hs-item', `#field .hs-z[data-zone="${want}"]`);
      else { await tap(page, '#hs-item'); await tap(page, `#field .hs-z[data-zone="${want}"]`); }
      await page.waitForSelector(`#field .hs-a.p-${want}`, { timeout: 5000 });
    } else if (d.kind === 'hidefind'){                      // bul: söylenen yerdeki resim
      await page.waitForSelector('#field[data-kind="hidefind"]:not([data-busy])', { timeout: 15000 }); await page.waitForTimeout(300);
      const want = await page.$eval('#field', e => e.dataset.want);
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-hidefind.png') });
      if (firstOfKind && wrongFirst){ await tap(page, `#field .hs-pick:not([data-p="${want}"]) >> nth=0`); await page.waitForTimeout(450); assert.equal(await page.locator('#field .hs-pick.chosen').count(), 0); }
      await tap(page, `#field .hs-pick[data-p="${want}"]`);
    } else if (d.kind === 'dress'){                         // havaya göre giyin: istenen giysi Nini'ye (ilkinde önce havaya uymayan, sonra sürükleme)
      await page.waitForSelector('#field[data-kind="dress"]:not([data-busy])', { timeout: 15000 }); await page.waitForTimeout(300);
      const want = await page.$eval('#field', e => e.dataset.want);
      if (shots && firstOfKind) await page.screenshot({ path: path.join(SHOTS, shots + '-dress.png') });
      if (firstOfKind && wrongFirst){
        const wr = await page.$$eval('#dr-items .item:not(.gone)', (els, k) => els.find(e => e.dataset.key !== k).dataset.key, want);
        await tap(page, `#dr-items [data-key="${wr}"]`); await tap(page, '#dr-nini'); await page.waitForTimeout(450);
        assert.equal(await page.locator('#dr-nini .dr-w').count(), 0, 'istenmeyen giysi giyilmez');
      }
      if (firstOfKind) await drag(page, `#dr-items [data-key="${want}"]`, '#dr-nini');
      else { await tap(page, `#dr-items [data-key="${want}"]`); await tap(page, '#dr-nini'); }
    } else if (d.kind === 'name-done'){                     // adını yaz: ad bitti ekranı, sonra durak biter
      await page.waitForSelector('.stop-done', { timeout: 20000 }); break;
    } else if (d.kind === 'match'){
      if (shots) await page.screenshot({ path: path.join(SHOTS, shots + '-match.png') });
      const keys = await page.$$eval('#field .mcard', els => els.map(e => e.dataset.key));
      for (const k of [...new Set(keys)]){
        const idx = keys.map((x, n) => x === k ? n : -1).filter(n => n >= 0);
        await tap(page, `#field .mcard[data-i="${idx[0]}"]`); await page.waitForTimeout(250);
        await tap(page, `#field .mcard[data-i="${idx[1]}"]`); await page.waitForTimeout(900);
      }
      break;
    }
    if (d.kind === 'wrpick') continue;                      // seçimden sonra aynı turda yazma gelir: yıldız yazınca dolar
    await page.waitForFunction(n => document.querySelector('.stop-done') || document.querySelectorAll('.act-mid .slot.full').length > n, full, { timeout: 20000 });
    await page.waitForTimeout(250);
  }
  await waitFor(page, '.stop-done', 20000); await page.waitForTimeout(500);
}

(async () => {
  const browser = await chromium.launch();

  console.log('Kayıt uyumluluğu ve mevcut özellikler');
  let page = await openPage(browser);
  await step('eski kayıt bozulmaz; ana sayfada yalnızca yol ve evcil dost var', async () => {
    const st = await store(page);
    assert.equal(st.stars, 12); assert.deepEqual(st.specials, ['special:dragon']); assert.equal(st.seen['animals:cat'], 1);
    // Ana sayfa: Maceralar, Oyun Parkı ve evcil dost üstte; konular beş kartta; uyku masalları en altta.
    assert.equal(await page.evaluate(() => document.querySelector('#groups .gcard').dataset.g), 'adventure');
    assert.equal(await page.locator('#groups .door-park').count(), 1, 'Oyun Parkı kapısı');
    assert.equal(await page.locator('#groups .feature[data-act="pet"]').count(), 1, 'evcil dost kapısı');
    assert.equal(await page.locator('#groups [data-act="sec"]').count(), 5, 'konular beş kartta toplanır');
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('#groups button')].pop().classList.contains('bed-card')), 'uyku masalları en altta');
    // Eski kayıtta o zamanki bütün duraklar bitmişti; sonradan eklenen konular ve kitaplar bitmemiş görünür.
    const kart = [];
    for (let k = 0; k < 3; k++){ await page.evaluate(k => window.__bubu.go('sec', k), k); await page.waitForSelector('#groups.sec-page .gcard'); kart.push(...await page.$$eval('#groups .gcard', els => els.map(e => [e.dataset.g, e.classList.contains('complete')]))); }
    await page.evaluate(() => window.__bubu.go('home')); await page.waitForSelector('#groups .door-park');
    assert.equal(kart.filter(x => x[1]).length, 13, 'eski kayıtta o zamanki bütün duraklar bitmişti');
    assert.deepEqual(kart.filter(x => !x[1]).map(x => x[0]).sort(), ['bugs', 'jobs', 'letters', 'nature', 'opposites', 'sea', 'space', 'special', 'write100']);
    assert.equal(await page.locator('.cat-tile, #stat-stars, #stat-stickers, #chest-pill, .wod, .album-banner').count(), 0, 'eski bölümler kaldırılmış olmalı');
    assert.equal(await page.isVisible('.topbar'), true);
    await page.screenshot({ path: path.join(SHOTS, 'home-light.png') });
  });
  await step('Oyun Parkı: “Büyükler için” her dokunuşta soru sorar; geri oku bir önceki ekrana döner', async () => {
    const back = () => page.click('.act-btn[data-act="exit"]'), kids = () => page.waitForSelector('button.pk-big');
    await page.click('.door-park'); await kids(); await page.waitForTimeout(600);
    assert.ok(!/\d+\s*[–-]\s*\d+/.test(await page.innerText('.pk-hub')), 'parkta yaş yazmaz');
    await page.click('button.pk-big'); await page.waitForSelector('#pk-ans'); await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'pk-ans', 'klavye kendiliğinden açılır');
    await back(); await kids(); await page.waitForTimeout(600);
    await page.click('button.pk-big'); await page.waitForSelector('#pk-ans'); await page.waitForTimeout(500);
    const [a, c, d] = (await page.textContent('.pk-gate-row b')).match(/\d+/g).map(Number);
    await page.keyboard.type('1'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    assert.equal(await page.inputValue('#pk-ans'), '', 'yanlış cevap açmaz, kutu boşalır');
    await page.keyboard.type(String(a * c + d));
    await page.waitForSelector('.gz-menu'); await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => document.activeElement.id === 'pk-ans'), false, 'doğru cevapta klavye kapanır');
    assert.equal(await page.locator('.gz-menu .pk-game').count(), 6);
    await page.click('.pk-game[data-k="t_write"]'); await page.waitForSelector('.gz'); await page.waitForTimeout(600);
    await back(); await page.waitForSelector('.gz-menu'); await page.waitForTimeout(600);
    await back(); await kids(); await page.waitForTimeout(600);
    await page.click('button.pk-big'); await page.waitForSelector('#pk-ans'); await page.waitForTimeout(500);
    await back(); await kids(); await page.waitForTimeout(600);
    await back(); await page.waitForSelector('#groups .door-park'); await page.waitForTimeout(400);
  });

  console.log('Nini’nin Pikniği (ilk oyun, dokun-seç / dokun-bırak, yanlışlarla)');
  await clearSpoken(page);
  await step('ilk oyun: "önce ben yapayım" gösterimi ekmeği sepete koyar', async () => {
    await tapStop(page, 'picnic');
    assert.equal(await page.isVisible('.topbar'), false);        // odak modu
    await page.waitForTimeout(550); await tap(page, '.next-btn');
    await nextVisible(page);
    await waitFor(page, '#demo-bread');
    await page.waitForFunction(() => document.querySelector('#demo-bread').classList.contains('gone'), null, { timeout: 15000 });
    await page.waitForFunction(() => document.querySelector('#basket-in').textContent.includes('🍞'));
    const sp = await spoken(page);
    assert.ok(sp.some(s => /Watch me!/.test(s.text)), 'gösterim anlatılmalı');
    assert.equal(sp.filter(s => s.lang.startsWith('tr')).length, 0, 'uygulama Türkçe konuşmamalı');
    await tap(page, '[data-act="exit"]');
    await page.waitForSelector('.feature, #road');
    assert.equal(await page.isVisible('.topbar'), true);          // çıkışta üst çubuk geri gelir
    assert.equal(await page.locator('.hand, .drag-ghost, .fly-item').count(), 0);
  }, 'story');
  await clearSpoken(page);
  const before = await store(page);
  await step('hikâye baştan sona: elma, kırmızı, tavşan + ipuçları', async () => {
    await playStory(page, { mode: 'tap', wrong: true, shots: 'story-light' });
    const sp = await spoken(page);
    const all = sp.map(s => s.text).join(' | ');
    const en = sp.filter(s => s.lang.startsWith('en')).map(s => s.text);
    for (const w of ['Apple!', 'Red!', 'Rabbit!']) assert.ok(en.includes(w), 'İngilizce söylenmeli: ' + w);
    assert.match(all, /That's a banana\./, 'elma için açıklayıcı ipucu');
    assert.match(all, /That's blue\./, 'kırmızı için açıklayıcı ipucu');
    assert.match(all, /Look for the long ears!/, 'tavşan için açıklayıcı ipucu');
    assert.ok(sp.every(s => s.lang.startsWith('en')), 'yalnızca İngilizce konuşulmalı (Türkçe ses olsa bile)');
  }, 'story');
  await step('hikâye bitince durak ekranı gelir; yıldız/sandık değişmez', async () => {
    assert.equal(await page.locator('.stop-done').count(), 1);
    await page.screenshot({ path: path.join(SHOTS, 'story-light-9-done.png') });
    const st = await store(page);
    assert.equal(st.story.picnic.plays, 1);
    assert.equal(st.stars, before.stars); assert.equal(st.chest, before.chest); assert.deepEqual(st.seen, before.seen);
  }, 'story');
  await step('ikinci oynayış: sürükle-bırak, gösterim yok, sahip olunan çıkartmada ✓', async () => {
    await tap(page, '.end-actions [data-act="exit"]'); await page.waitForSelector('#road');
    await tapStop(page, 'picnic');
    await waitFor(page, '.scene-intro');
    await page.waitForTimeout(550); await tap(page, '.next-btn');
    await nextVisible(page);
    await waitFor(page, '#field');
    assert.equal(await page.locator('#demo-bread').count(), 0);
    await page.waitForTimeout(600);
    await drag(page, '#field [data-key="fruits:apple"]', '#basket');
    await waitFor(page, '.teach .blob');
    await page.goBack();                                          // telefonun "geri" hareketi = çıkış
    await page.waitForSelector('.feature, #road', { timeout: 5000 });
    assert.equal(await page.isVisible('.topbar'), true);
  }, 'story');
  if (want('story')){
    const tp = await openPage(browser, { save: { ...OLD_SAVE, story: { picnic: { plays: 2, stickers: [] } } } });
    await step('parmakla sürükleme (dokunmatik) elmayı sepete koyar', async () => {
      await tapStop(tp, 'picnic'); await tp.waitForTimeout(550); await tap(tp, '.next-btn');
      await nextVisible(tp); await waitFor(tp, '#field'); await tp.waitForTimeout(650);
      const a = await tp.locator('#field [data-key="fruits:apple"]').boundingBox(), b = await tp.locator('#basket').boundingBox();
      const cdp = await tp.context().newCDPSession(tp);
      const x0 = a.x + a.width / 2, y0 = a.y + a.height / 2, x1 = b.x + b.width / 2, y1 = b.y + b.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
      for (let k = 1; k <= 14; k++){ await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * k / 14, y: y0 + (y1 - y0) * k / 14 }] }); await tp.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await waitFor(tp, '.teach .blob', 8000);
      assert.deepEqual(tp.__errors, []);
    }, 'story');
    await tp.context().close();
  }

  console.log('Minik Market');
  await clearSpoken(page);
  await step('market: tanıtım, ısınma, ipuçları, sürükle + dokun, sepet', async () => { try {
    await tapStop(page, 'market');
    await page.waitForFunction(() => document.querySelectorAll('#shelf .item.waiting').length === 0, null, { timeout: 20000 });
    await page.screenshot({ path: path.join(SHOTS, 'market-light-1.png') });
    for (let r = 0; r < 4; r++){
      await page.waitForSelector('#mk[data-turn="child"]', { timeout: 15000 });   // önce sıra çocuğa geçsin,
      await page.waitForTimeout(550);
      const key = await page.$eval('#shelf', e => e.dataset.want);                  // sonra yeni hedef okunur
      if (r === 1){
        const wrongs = await page.$$eval('#shelf .item[data-item]', (els, k) => els.filter(e => e.dataset.key !== k).map(e => e.dataset.key), key);
        await tap(page, `#shelf [data-key="${wrongs[0]}"]`); await tap(page, '#basket'); await page.waitForTimeout(300);
        assert.equal(await page.$eval('#want-pic', e => e.className.includes('lvl1')), true);
        await tap(page, `#shelf [data-key="${wrongs[0]}"]`); await tap(page, '#basket'); await page.waitForTimeout(300);
        assert.equal(await page.$eval('#want-pic', e => e.className.includes('lvl1')), true, 'aynı yanlış tırmanmamalı');
        await tap(page, `#shelf [data-key="${wrongs[1]}"]`); await tap(page, '#basket'); await page.waitForTimeout(300);
        assert.equal(await page.$eval('#want-pic', e => e.className.includes('lvl2')), true);
        await page.screenshot({ path: path.join(SHOTS, 'market-light-2-hint.png') });
      }
      if (r === 2){
        const a = await page.locator(`#shelf [data-key="${key}"]`).boundingBox(), b = await page.locator('#basket').boundingBox();
        const x0 = a.x + a.width / 2, y0 = a.y + a.height / 2, x1 = b.x + b.width / 2, y1 = b.y + b.height / 2;
        await page.mouse.move(x0, y0); await page.mouse.down();
        for (let k = 1; k <= 6; k++) await page.mouse.move(x0 + (x1 - x0) * k / 12, y0 + (y1 - y0) * k / 12);
        const g = await page.locator('.drag-ghost').boundingBox();
        const fx = x0 + (x1 - x0) / 2, fy = y0 + (y1 - y0) / 2;
        assert.ok(g && Math.abs(g.x + g.width / 2 - fx) < 30 && Math.abs(g.y + g.height / 2 - (fy - 28)) < 30, 'sürüklenen kopya parmağın altında olmalı: ' + JSON.stringify({ g, fx, fy }));
        for (let k = 7; k <= 12; k++) await page.mouse.move(x0 + (x1 - x0) * k / 12, y0 + (y1 - y0) * k / 12);
        await page.mouse.up();
      }
      else { await tap(page, `#shelf [data-key="${key}"]`); await tap(page, '#basket'); }
      try { await page.waitForFunction(n => document.querySelectorAll('#slots .slot.full').length >= n, r + 1, { timeout: 8000 }); }
      catch (e){
        const info = await page.evaluate(() => ({ want: document.querySelector('#shelf') && document.querySelector('#shelf').dataset.want, turn: document.querySelector('#mk') && document.querySelector('#mk').dataset.turn, full: document.querySelectorAll('#slots .slot.full').length, sel: [...document.querySelectorAll('#shelf .selected')].map(x => x.dataset.key), last: window.__spoken.slice(-3).map(x => x.text), ev: window.__ev.slice(-12),
          items: [...document.querySelectorAll('#shelf [data-key]')].map(x => { const r = x.getBoundingClientRect(), cs = getComputedStyle(x), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return x.dataset.key.split(':')[1] + ' ' + x.className + ' ' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' vis=' + cs.visibility + ' pe=' + cs.pointerEvents + ' hit=' + (hit && (hit.closest('[data-key]') ? hit.closest('[data-key]').dataset.key : hit.className || hit.tagName)); }) }));
        throw new Error(`market turu ${r} takıldı (${r === 2 ? 'sürükle' : 'dokun'}): ` + JSON.stringify(info));
      }
    }
    await waitFor(page, '.full-basket', 15000);
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOTS, 'market-light-3-end.png') });
    const st = await store(page);
    assert.equal(st.market.visits, 1);
    assert.equal(Object.values(st.market.bought).reduce((a, b) => a + b, 0), 4);
    const sp = await spoken(page);
    assert.ok(sp.some(s => /please!$/.test(s.text) && s.lang.startsWith('en')));
    assert.ok(sp.some(s => /Tap it, then tap the basket!/.test(s.text)), 'ilk ziyarette ısınma gösterimi');
    assert.ok(sp.some(s => /^That's|^Those are/.test(s.text)), '1. yanlışta açıklayıcı ipucu');
    assert.ok(sp.every(s => s.lang.startsWith('en')), 'markette yalnızca İngilizce');
    await tap(page, '.end-actions [data-act="exit"]');
    await page.waitForSelector('.feature, #road');
  } catch (e){ const ev = await page.evaluate(() => window.__ev.slice(-14)).catch(() => []); e.message += ' | olaylar: ' + ev.join(' '); throw e; } }, 'market');
  await step('hiç konsol hatası yok', async () => { assert.deepEqual(page.__errors, []); });
  if (want('market')){
    const bp = await openPage(browser, { save: { ...OLD_SAVE, market: { visits: 3, bought: {} } } });
    await step('arka plana gidince market durur, dönünce konuşmadan bekler, dokununca sürer', async () => {
      await tapStop(bp, 'market');
      await bp.waitForFunction(() => document.querySelectorAll('#shelf .item:not(.waiting)').length >= 2, null, { timeout: 10000 });
      const setHidden = h => bp.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }, h);
      await setHidden(true);
      const shown = await bp.$$eval('#shelf .item:not(.waiting)', e => e.length);
      await bp.waitForTimeout(2500);
      assert.ok(await bp.$$eval('#shelf .item:not(.waiting)', e => e.length) <= shown + 1, 'gizliyken tanıtım ilerlememeli');
      await clearSpoken(bp);
      await setHidden(false);
      await bp.waitForTimeout(1500);
      assert.equal((await spoken(bp)).length, 0, 'dönünce kendiliğinden konuşmamalı');
      await bp.mouse.click(30, 300);                               // çocuğun ilk dokunuşu
      await bp.waitForFunction(() => window.__spoken.length > 0, null, { timeout: 5000 });
      await bp.waitForFunction(() => document.querySelectorAll('#shelf .item.waiting').length === 0, null, { timeout: 15000 });
      assert.deepEqual(bp.__errors, []);
    }, 'market');
    await bp.context().close();
  }
  await step('dışarıya hiç istek gitmiyor; yazı tipleri sayfanın içinde ve gerçekten kullanılıyor', async () => {
    const ext = page.__requests.filter(u => !u.startsWith('file:') && !u.startsWith('data:'));
    assert.deepEqual(ext, []);
    const f = await page.evaluate(async () => { await document.fonts.ready;
      const faces = [...document.fonts].map(x => `${x.family.replace(/"/g, '')} ${x.status}`);
      return { faces, baloo: document.fonts.check('800 24px "Baloo 2"', 'Ğİış'), nunito: document.fonts.check('700 16px "Nunito"', 'Ğİış'),
        h1: getComputedStyle(document.querySelector('h1, .logo-text')).fontFamily };
    });
    assert.ok(f.faces.includes('Baloo 2 loaded') && f.faces.includes('Nunito loaded'), JSON.stringify(f));
    assert.ok(f.baloo && f.nunito, JSON.stringify(f));
    // Gömülü yazı tipleri fonts/ klasöründeki dosyalarla aynı olmalı (tools/make-fonts.py ikisini birlikte yazar).
    const ROOT = path.join(here, '..'), html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    for (const n of ['baloo2', 'nunito']) assert.ok(html.includes(fs.readFileSync(path.join(ROOT, 'fonts', n + '.woff2')).toString('base64')), n + ' gömülü değil ya da eski');
  });
  await page.context().close();

  console.log('Yol haritası ve akıllı tekrar');
  if (want('path')){
    const rp = await openPage(browser, { save: { ...OLD_SAVE, path: { done: 0 }, settings: { ...(OLD_SAVE.settings || {}), durakAcik: false } } });
    await step('yol: ilk durak açık, kilitli durak açılmaz, öğren durağı tamamlanır', async () => {
      assert.equal(await rp.locator('#groups .gcard').count(), 1);
      assert.equal(await rp.locator('#road').count(), 0, 'ana sayfada yalnızca konu kartları');
      await rp.screenshot({ path: path.join(SHOTS, 'path-home.png') });
      await tap(rp, '.gcard[data-g="animals"]'); await rp.waitForSelector('#road');
      assert.equal(await rp.locator('#road .stop').count(), 16);
      assert.equal(await rp.locator('#road .stop.now').getAttribute('data-id'), 'animals1');
      await rp.screenshot({ path: path.join(SHOTS, 'path-group.png') });
      await tap(rp, '#road .stop[data-id="chant3"]'); await rp.waitForTimeout(400);
      assert.equal(await rp.locator('#road').count(), 1, 'kilitli durak açılmamalı');
      await backHome(rp);
      await tap(rp, '.gcard[data-g="animals"]'); await rp.waitForSelector('#road');
      await tap(rp, '#road .stop.now');
      assert.equal(await rp.isVisible('.topbar'), false);
      await playLearnStop(rp, { wrongFirst: true, shots: 'path' });
      await rp.screenshot({ path: path.join(SHOTS, 'path-done.png') });
      const st = await store(rp);
      assert.equal(st.path.done, 1);
      assert.equal(st.pet.treats, 2, 'ilk durak evcil hayvana 2 mama kazandırır');
      assert.equal(await rp.locator('#gift').count(), 1);
      assert.ok(['animals:cat', 'animals:dog', 'animals:bird', 'animals:fish'].every(k => st.know[k] && st.know[k].n >= 1), 'kelimeler izlenmeli');
      assert.ok(Object.values(st.know).some(e => e.n > e.s), 'yanlışla başlayan kelimenin gücü her soruda artmamalı');
      assert.equal(st.stars, OLD_SAVE.stars);
      const sp = (await spoken(rp)).map(x => x.text).join(' | ');
      assert.match(sp, /It's a (cat|dog|bird|fish)\./);
      // yanlışta açıklayıcı cümle yalnızca kaydı varsa ("That's a bird."); yoksa kelimenin kendisi ("Cat!") — cihaz sesine düşen cümle yok
      const CLP = JSON.parse(fs.readFileSync(path.join(here, '..', 'audio', 'us.json'), 'utf8')).clips;
      assert.doesNotMatch(sp, /That's a (cat|dog|fish)\./);
      assert.deepEqual([...new Set(sp.split(' | '))].filter(t => !CLP[t]), [], 'kelime durağında söylenen her cümlenin kaydı olmalı');
      assert.deepEqual(rp.__errors, []);
    }, 'path');
    if (process.env.KILITLI) await step('kilitli düzen: gerçek ders bitince sıradaki durak açılır', async () => {
      const kp = await openPage(browser, { save: { stars: 0, path: { done: 0, ok: {} }, settings: { slow: false, accent: 'us', showTr: true, sfx: false } } });
      const st = () => kp.$$eval('#road .stop', e => e.map(x => x.classList.contains('done') ? 'B' : x.classList.contains('now') ? 'S' : x.classList.contains('locked') ? 'K' : 'A').join(''));
      await kp.waitForSelector('#groups'); await kp.evaluate(() => window.__bubu.go('group', 'animals')); await kp.waitForSelector('#road'); const a = await st(); await kp.waitForTimeout(500);
      await tap(kp, '#road .stop.now'); await playLearnStop(kp, { wrongFirst: true }); await kp.waitForTimeout(800); await kp.screenshot({ path: path.join(SHOTS, 'kilitli-son.png') });
      await kp.evaluate(() => window.__bubu.go('group', 'animals')); await kp.waitForSelector('#road'); await kp.waitForTimeout(600); const b2 = await st(); console.log('   önce ' + a + ' sonra ' + b2); await kp.screenshot({ path: path.join(SHOTS, 'kilitli-yol.png') });
      assert.equal(b2.slice(0, 2), 'BS'); assert.deepEqual(kp.__errors, []);
    }, 'path');
    await step('sıradaki durak, tekrar kelimeleri, tekerleme ve hikâye durağı', async () => {
      await tap(rp, '[data-act="nextstop"]');                       // gruptaki sıradaki durak: tekerleme
      await waitFor(rp, '#chant'); await rp.waitForTimeout(600);
      await rp.screenshot({ path: path.join(SHOTS, 'path-chant.png') });
      await tap(rp, '.chant-row >> nth=1');
      await waitFor(rp, '.stop-done', 40000);
      let st = await store(rp);
      assert.equal(st.path.done, 2); assert.ok(st.path.ok.animals1 && st.path.ok.chant1);
      assert.deepEqual(st.pet.items, ['🖼️'], 'ikinci durak oda eşyası kazandırır');
      assert.ok((await spoken(rp)).some(x => /meow, meow, meow/.test(x.text)));
      await tap(rp, '[data-act="nextstop"]');                       // çiftlik hayvanları
      await playLearnStop(rp);
      st = await store(rp);
      assert.equal(st.path.done, 3); assert.ok(st.path.ok.animals2);
      assert.ok(['animals:cat', 'animals:dog', 'animals:bird', 'animals:fish'].some(k => st.know[k].n >= 3), 'önceki duraktan tekrar kelimesi sorulmalı');
      await tap(rp, '[data-act="exit"]'); await rp.waitForSelector('#road');
      assert.equal(await rp.isVisible('.topbar'), true);
      assert.equal(await rp.locator('#road .stop.done').count(), 3, 'duraktan çıkınca konu sayfasına dönülür');
      assert.equal(await rp.locator('#road .stop.now').getAttribute('data-id'), 'chant3');
      await backHome(rp);
      assert.match(await rp.locator('.gcard[data-g="animals"] .g-n').innerText(), /3\s*\/\s*16/);
      await tap(rp, '.gcard[data-g="food"]'); await rp.waitForSelector('#road');
      await tap(rp, '#road .stop[data-id="picnic"]'); await rp.waitForTimeout(400);
      assert.equal(await rp.locator('#road').count(), 1, 'başka grupta da sıra korunur');
      await rp.evaluate(() => { const s = JSON.parse(localStorage.getItem('bubu-english-v1')); s.path.ok.fruits1 = 1; localStorage.setItem('bubu-english-v1', JSON.stringify(s)); });
      await rp.waitForTimeout(700); await rp.reload(); await rp.waitForSelector('#groups');
      await tapStop(rp, 'picnic');                                   // hikâye durağı
      await waitFor(rp, '.scene-intro');
      assert.deepEqual(rp.__errors, []);
    }, 'path');
    await rp.context().close();
    const tp2 = await openPage(browser, { save: { ...OLD_SAVE, path: { done: 20 }, pet: { kind: 'puppy', day: 1, step: 0, days: 0 } } });
    await step('kısa kitaplar: doğum günü ve hayvanat bahçesi (kapak, üç "resimde bul", konu kelimeleri)', async () => {
      let r = await readBook(tp2, 'birthday', {}, 'mini');
      assert.equal(r.pages, 4); assert.equal(r.finds, 3);
      let st = await store(tp2);
      assert.equal(st.path.done, 21);
      assert.equal(st.pet.closet.length, 1, '21. durak (i=20) kıyafet kazandırır');
      assert.ok(st.know['food:cake'] && st.know['toys:gift'] && st.know['toys:balloon'], 'bulunan konu kelimeleri kaydedilir');
      const sp = (await spoken(tp2)).map(x => x.text).join(' | ');
      assert.match(sp, /It's Nini's birthday!/); assert.match(sp, /Find the cake!/); assert.match(sp, /Happy birthday, Nini!/);
      await tap(tp2, '.end-actions [data-act="exit"]'); await tp2.waitForSelector('#road'); await tp2.waitForTimeout(300);
      r = await readBook(tp2, 'zoo', {}, '');
      assert.equal(r.pages, 4); assert.equal(r.finds, 3);
      st = await store(tp2);
      assert.ok(st.path.ok.zoo && st.path.ok.birthday && st.know['animals:lion'] && st.know['animals:elephant']);
      assert.deepEqual(tp2.__errors, []);
    }, 'path');
    await tp2.context().close();
    await step('kelime kartı: somut kelime kendi yerinin önünde durur (kedi parkta), soyut kelimede arka plan yoktur; her ekrana sığar', async () => {
      for (const vp of [{ width: 375, height: 667 }, { width: 320, height: 568 }, { width: 667, height: 375 }]){
        const cp = await openPage(browser, { viewport: vp, save: { ...OLD_SAVE, settings: { ...OLD_SAVE.settings, durakAcik: true } } });
        for (const [id, word, scened] of [['animals1', 'cat', true], ['vehicles1', 'car', true], ['colors1', 'red', false]]){
          await cp.evaluate(k => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === k)), id);
          await cp.waitForFunction(w => { const e = document.querySelector('.teach-word'); return e && e.textContent === w; }, word, { timeout: 15000 });
          await cp.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 }); await cp.waitForTimeout(400);
          const c = await cp.$eval('.teach-pic', e => { const r = e.getBoundingClientRect(), g = e.querySelector('.sb-bg'), f = e.querySelector(':scope > :not(.sb-bg)').getBoundingClientRect();
            return { scened: e.classList.contains('scened'), bg: !!g, w: r.width, h: r.height, inside: f.left >= r.left - 1 && f.right <= r.right + 1 && f.bottom <= r.bottom + 1 }; });
          assert.equal(c.scened, scened, `${id} ${JSON.stringify(vp)}`); assert.equal(c.bg, scened);
          if (scened) assert.ok(c.inside && c.w > 90 && c.h > 70, 'resim çerçevenin içinde: ' + JSON.stringify(c));
          const f = await fits(cp); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, `${id} ${vp.width}×${vp.height}: ` + JSON.stringify(f));
          if (vp.width === 375 && id !== 'colors1') await cp.screenshot({ path: path.join(SHOTS, `card-${id}.png`) });
          await cp.evaluate(() => window.__bubu.go('home')); await cp.waitForTimeout(250);
        }
        assert.deepEqual(cp.__errors, []);
        await cp.context().close();
      }
    }, 'path');
    const qp = await openPage(browser, { save: { ...OLD_SAVE, path: { done: 11 } } });
    await step('soru-cevap durağı: "It says woof. What is it?" / "Where is the horse?" oynanır; evet/hayır yok', async () => {
      await tapStop(qp, 'q_what');
      await playLearnStop(qp, { wrongFirst: true, shots: 'qa', teach: 1 });
      await waitFor(qp, '.stop-done', 20000);
      const st = await store(qp);
      assert.equal(st.path.done, 12);
      assert.ok(st.know['animals:dog'] && st.know['animals:horse']);
      const sp = (await spoken(qp)).map(x => x.text).join(' | ');
      assert.match(sp, /What is it\?/); assert.match(sp, /It says woof\. What is it\?/); assert.match(sp, /It's a dog\./); assert.match(sp, /Where is the horse\?/); assert.match(sp, /Here it is! A horse!/);
      assert.doesNotMatch(sp, /Yes or no\?|Is it a /, 'evet/hayır turu kalmamalı');
      assert.deepEqual(qp.__errors, []);
    }, 'path');
    await qp.context().close();
    for (const [vw, vh, qid] of [[375, 548, 'q_howmany'], [667, 320, 'q_howmany'], [320, 480, 'q_howmany'], [375, 548, 'q_howmany2'], [667, 320, 'q_howmany2'], [320, 480, 'q_howmany2'], [375, 548, 'q_teens'], [667, 320, 'q_teens'], [320, 480, 'q_teens'], [320, 480, 'q_teenty'], [667, 320, 'q_teenty']]){
      const hp = await openPage(browser, { viewport: { width: vw, height: vh }, save: { ...OLD_SAVE, path: { done: 18 } } });
      await step(`${vw}×${vh}: "How many ...?" durağı (${qid}) sığar, her tur oynanır`, async () => {
        await tapStop(hp, qid);
        await waitFor(hp, '.teach'); await hp.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 }); await hp.waitForTimeout(550);
        let f = await fits(hp); assert.ok(f.bodyOverflow <= 2 && f.wide <= 0, 'model: ' + JSON.stringify(f));
        await hp.screenshot({ path: path.join(SHOTS, `qa-model-${vw}x${vh}.png`) });
        await tap(hp, '.next-btn');
        for (let r = 0; r < 8; r++){
          await hp.waitForSelector('#field[data-kind], .stop-done', { timeout: 20000 });
          if (await hp.locator('.stop-done').count()) break;
          await hp.waitForTimeout(550);
          const d = await hp.$eval('#field', e => ({ want: e.dataset.want, n: +(document.querySelector('.qa-show') || { dataset: { n: 1 } }).dataset.n }));
          f = await fits(hp); assert.ok(f.bodyOverflow <= 2 && f.wide <= 0, `tur ${r}: ` + JSON.stringify(f));
          const box = await hp.locator('.qa-wrap').boundingBox();
          assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= vw + 1 && box.y + box.height <= vh + 1, `tur ${r} taşıyor: ` + JSON.stringify(box));
          if (d.n >= 5) await hp.screenshot({ path: path.join(SHOTS, `qa-many${d.n}-${vw}x${vh}.png`) });
          if (d.n > 1){ const sh = await hp.locator('.qa-show').boundingBox(); assert.ok(sh.x >= 0 && sh.x + sh.width <= vw + 1, `tur ${r} resimler taşıyor: ` + JSON.stringify(sh)); }
          const full = await hp.locator('.act-mid .slot.full').count();
          await tap(hp, `#field [data-key="${d.want}"]`);
          await hp.waitForFunction(n => document.querySelector('.stop-done') || document.querySelectorAll('.act-mid .slot.full').length > n, full, { timeout: 20000 });
          await hp.waitForTimeout(250);
        }
        await waitFor(hp, '.stop-done', 20000);
        assert.ok((await store(hp)).path.ok[qid]);
        assert.deepEqual(hp.__errors, []);
      }, 'path');
      await hp.context().close();
    }
    const bs = await openPage(browser, { save: { ...OLD_SAVE, path: { ok: {} } } });
    await step('"Nini says": söylenen harekete dokunulur; şaşırtmaca turu ve el düğmesi yok', async () => {
      await tapStop(bs, 'says1');
      await bs.waitForSelector('.next-btn:not([hidden])'); await bs.waitForTimeout(550); await tap(bs, '.next-btn');
      let tricks = 0;
      for (let r = 0; r < 8; r++){
        await bs.waitForSelector('#field[data-kind="says"], .stop-done', { timeout: 20000 });
        if (await bs.locator('.stop-done').count()) break;
        await bs.waitForTimeout(550);
        const d = await bs.$eval('#field', e => ({ want: e.dataset.want, answer: e.dataset.answer }));
        const full = await bs.locator('.act-mid .slot.full').count();
        if (d.answer === 'freeze'){
          tricks++;
          if (tricks === 1){ await tap(bs, `#field [data-key="${d.want}"]`); await bs.waitForTimeout(500); await bs.screenshot({ path: path.join(SHOTS, 'says-trick.png') }); }
          await tap(bs, '.yn-btn.freeze');
        } else await tap(bs, `#field [data-key="${d.want}"]`);
        await bs.waitForFunction(n => document.querySelector('.stop-done') || document.querySelectorAll('.act-mid .slot.full').length > n, full, { timeout: 25000 });
        await bs.waitForTimeout(250);
      }
      await waitFor(bs, '.stop-done', 20000);
      assert.equal(tricks, 0, '4–6 yaşta şaşırtmaca turu yok');
      assert.equal(await bs.locator('.yn-btn').count(), 0);
      const st = await store(bs);
      assert.ok(st.path.ok.says1); assert.equal(st.path.done, 1);
      const sp = (await spoken(bs)).map(x => x.text).join(' | ');
      assert.match(sp, /Let's play Nini says!/); assert.match(sp, /Nini says: jump!/); assert.match(sp, /Now you!/); assert.doesNotMatch(sp, /Nini didn't say!|Tap the hand!/);
      assert.deepEqual(bs.__errors, []);
    }, 'path');
    await bs.context().close();
    for (const [vw, vh] of [[375, 548], [667, 320]]){
      const bk = await openPage(browser, { viewport: { width: vw, height: vh }, save: { ...OLD_SAVE, path: { ok: {} } } });
      await step(`${vw}×${vh}: resimli kitap sayfa sayfa okunur ve sığar; yer bildirme resimleri`, async () => {
        await tapStop(bk, 'book_see');
        await bk.waitForSelector('.book-cover'); await bk.waitForSelector('.next-btn:not([hidden])'); await bk.waitForTimeout(550); await tap(bk, '.next-btn');
        for (let n = 0; n < 6; n++){
          await bk.waitForSelector(`.book-page[data-p="${n}"]`, { timeout: 20000 });
          await bk.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 }); await bk.waitForTimeout(550);
          // "Devam" düğmesi nabız gibi büyüyüp küçülür; büyüdüğü anda kaydırma yüksekliği 3 px artar (görünür taşma değil).
          const f = await fits(bk); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, `sayfa ${n}: ` + JSON.stringify(f));
          const box = await bk.locator('.book-page').boundingBox();
          assert.ok(box.x >= 0 && box.x + box.width <= vw + 1 && box.y + box.height <= vh + 1, `sayfa ${n} taşıyor: ` + JSON.stringify(box));
          if (n === 1) await bk.screenshot({ path: path.join(SHOTS, `book-${vw}x${vh}.png`) });
          await tap(bk, '.next-btn');
        }
        await waitFor(bk, '.stop-done', 20000);
        const st = await store(bk);
        assert.ok(st.path.ok.book_see && st.know['animals:cat']);
        const sp = (await spoken(bk)).map(x => x.text).join(' | ');
        assert.match(sp, /Let's read!/); assert.match(sp, /I see a cat looking at me\./); assert.match(sp, /Frog, frog, what do you see\?/); assert.match(sp, /The end!/);
        await tap(bk, '.end-actions [data-act="exit"]'); await bk.waitForSelector('#road');
        await tapStop(bk, 'prep1'); await waitFor(bk, '.teach'); await bk.waitForSelector('.teach .prep'); await bk.waitForTimeout(700);
        let f = await fits(bk); assert.ok(f.bodyOverflow <= 2 && f.wide <= 0, 'yer bildirme: ' + JSON.stringify(f));
        await bk.screenshot({ path: path.join(SHOTS, `prep-${vw}x${vh}.png`) });
        await tap(bk, '[data-act="exit"]'); await bk.waitForSelector('#road');
        await tapStop(bk, 'q_opp'); await waitFor(bk, '.teach'); await bk.waitForTimeout(700);
        await bk.screenshot({ path: path.join(SHOTS, `opp-${vw}x${vh}.png`) });
        assert.deepEqual(bk.__errors, []);
      }, 'path');
      await bk.context().close();
    }
    for (const [vw, vh] of [[375, 548], [667, 320]]){
      const sb = await openPage(browser, { viewport: { width: vw, height: vh }, save: { ...OLD_SAVE, path: { ok: {} } } });
      await step(`${vw}×${vh}: bayram kitabı (sp_eid1) sayfa sayfa okunur ve sığar; tarihe göre özel gün kartı`, async () => {
        const days = await sb.evaluate(() => ['2026-12-14', '2027-01-20', '2027-03-06', '2027-03-12', '2027-04-23', '2027-05-17', '2027-07-01', '2027-09-15', '2027-10-29', '2028-02-25'].map(d => window.__bubu.special(d + 'T12:00:00')));
        assert.deepEqual(days, ['sp_newyear', 'sp_winter', 'sp_eid1', null, 'sp_kids', 'sp_eid2', 'sp_summer', null, 'sp_republic', 'sp_eid1']);
        await tapStop(sb, 'sp_eid1');
        await sb.waitForSelector('.book-cover'); await sb.waitForSelector('.next-btn:not([hidden])'); await sb.waitForTimeout(550); await tap(sb, '.next-btn');
        for (let n = 0; n < 6; n++){
          await sb.waitForSelector(`.book-page[data-p="${n}"]`, { timeout: 20000 });
          await sb.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 }); await sb.waitForTimeout(550);
          const f = await fits(sb); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, `sayfa ${n}: ` + JSON.stringify(f));
          if (n === 4) await sb.screenshot({ path: path.join(SHOTS, `bayram-${vw}x${vh}.png`) });
          await tap(sb, '.next-btn');
        }
        await waitFor(sb, '.stop-done', 20000);
        assert.ok((await store(sb)).path.ok.sp_eid1);
        const sp = (await spoken(sb)).map(x => x.text).join(' | ');
        assert.match(sp, /Happy Bayram!/); assert.match(sp, /We visit grandma and grandpa\./);
        assert.deepEqual(sb.__errors, []);
      }, 'path');
      await sb.context().close();
    }
    const gp = await openPage(browser, { save: { ...OLD_SAVE, pet: { kind: 'puppy', day: 1, step: 0, days: 0 }, path: { ok: { greet1: 1, chant18: 1, greet2: 1, q_greet: 1, book_hello: 1 } } } });
    await step('konu bitince evcil hayvana konuya özel büyük hediye gider', async () => {
      assert.equal(await gp.locator('.gcard[data-g="greetings"] .g-gift').count(), 0);
      await tapStop(gp, 'rv_greet');
      const asked = [];
      for (let n = 0; n < 12; n++){
        await gp.waitForSelector('#field[data-kind], .stop-done', { timeout: 20000 });
        if (await gp.locator('.stop-done').count()) break;
        await gp.waitForTimeout(550);
        const want = await gp.$eval('#field', e => e.dataset.want); asked.push(want);
        const full = await gp.locator('.act-mid .slot.full').count();
        await tap(gp, `#field [data-key="${want}"]`);
        await gp.waitForFunction(k => document.querySelector('.stop-done') || document.querySelectorAll('.act-mid .slot.full').length > k, full, { timeout: 20000 });
      }
      await waitFor(gp, '.stop-done', 20000);
      assert.ok(asked.length === 6 && asked.every(k => k.startsWith('greetings:')), 'selamlaşma kelimeleri: ' + asked.join(','));
      assert.equal(await gp.locator('#gift.big .gift-big').count(), 1);
      await gp.screenshot({ path: path.join(SHOTS, 'group-gift.png') });
      const st = await store(gp);
      assert.ok(st.pet.items.includes('💌'), JSON.stringify(st.pet.items));
      await gp.waitForFunction(() => window.__spoken.some(x => x.text === 'A big gift for your pet!'), null, { timeout: 15000 });
      const sp = (await spoken(gp)).map(x => x.text).join(' | ');
      assert.match(sp, /You finished it all!/); assert.match(sp, /A big gift for your pet!/); assert.match(sp, /Who says (hello|goodbye|good morning|good night|please|thank you|sorry|you're welcome)\?|Hello! How are you\?|Milk, please!/);
      await tap(gp, '.end-actions [data-act="exit"]'); await gp.waitForSelector('#road');
      await backHome(gp);
      assert.equal(await gp.locator('.gcard[data-g="greetings"] .g-gift').count(), 1);
      await gp.screenshot({ path: path.join(SHOTS, 'groups-home.png'), fullPage: true });
      await goHome(gp);
      await tap(gp, '[data-act="pet"]'); await waitFor(gp, '.pet-scene.room'); await gp.waitForTimeout(600);
      assert.equal(await gp.locator('.pet-scene .decor').count(), 1, 'hediye odada görünür');
      assert.deepEqual(gp.__errors, []);
    }, 'path');
    await gp.context().close();
    for (const [vw, vh] of [[375, 548], [667, 320]]){
      const ng = await openPage(browser, { viewport: { width: vw, height: vh }, save: { ...OLD_SAVE, path: { ok: {} } } });
      await step(`${vw}×${vh}: sınıflandırma, sayarak alışveriş ve boyama oynanır ve sığar`, async () => {
        for (const id of ['sort_animals', 'count1', 'paint1']){
          await tapStop(ng, id);
          await ng.waitForSelector('#field[data-kind]', { timeout: 20000 }); await ng.waitForTimeout(600);
          const f = await fits(ng); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, `${id}: ` + JSON.stringify(f));
          await playLearnStop(ng, { wrongFirst: true, teach: 0, shots: vw === 375 ? 'game' : '' });
          await waitFor(ng, '.stop-done', 20000);
          await tap(ng, '.end-actions [data-act="exit"]'); await ng.waitForSelector('#road');
        }
        const st = await store(ng);
        assert.ok(st.path.ok.sort_animals && st.path.ok.count1 && st.path.ok.paint1);
        assert.ok(st.know['animals:cow'] && st.know['fruits:apple'] && st.know['colors:red']);
        const sp = (await spoken(ng)).map(x => x.text).join(' | ');
        assert.match(sp, /Farm or jungle\?/); assert.match(sp, /The cow lives on the farm\./); assert.match(sp, /Three apples, please!/); assert.match(sp, /Three!/); assert.match(sp, /Color the apple red!/); assert.match(sp, /A red apple!/);
        assert.deepEqual(ng.__errors, []);
      }, 'path');
      await step(`${vw}×${vh}: gölge, kime lazım, nerede saklandı ve havaya göre giyin oynanır, her turda sığar`, async () => {
        const ids = ['shadow_sea', 'pair_jobs', 'hide_room', 'dress_weather'].concat(vw === 375 ? ['hide_garden', 'shadow_bugs'] : []);
        for (const id of ids){
          await tapStop(ng, id);
          await ng.waitForSelector('#field[data-kind]', { timeout: 20000 }); await ng.waitForTimeout(600);
          await playLearnStop(ng, { wrongFirst: true, teach: 0, fitEach: true, shots: vw === 375 ? id : id + '-l' });
          await waitFor(ng, '.stop-done', 20000);
          await tap(ng, '.end-actions [data-act="exit"]'); await ng.waitForSelector('#road');
        }
        const st = await store(ng);
        ids.forEach(id => assert.ok(st.path.ok[id], id + ' tamamlandı'));
        assert.ok(st.know['sea:crab'] && st.know['jobs:firefighter'] && st.know['opposites:under'] && st.know['weather:sunglasses'], 'bilinenler kaydedilir');
        const sp = (await spoken(ng)).map(x => x.text);
        for (const t of ['Find the shadow!', 'Who needs it?', 'Not here!', 'Put the cat in the box!', "It's sunny!", 'Nini is ready!']) assert.ok(sp.includes(t), 'söylenir: ' + t);
        assert.ok(!sp.some(t => /[çğışöüÇĞİŞÖÜ]/.test(t)), 'konuşma yalnızca İngilizce');
        assert.deepEqual(ng.__errors, []);
      }, 'path');
      await ng.context().close();
    }
    // Sayılar konusunun oyunları: dik ekranda 1–5, yatay ekranda büyük sayılar (10 yıldız, "10" rakamı) ve ses efektleri açık.
    const CLIPS_ON_DISK = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(PAGE)), 'audio', 'us.json'), 'utf8')).clips;
    for (const [vw, vh, ids, sfxOn, expect] of [
      [375, 548, ['touch1', 'train1', 'rocket1', 'cake1', 'pop1', 'trace1', 'numsong'], false, [/Tap and count!/, /How many ducks\?/, /Three ducks!/, /Look! A number train!/, /What comes next\?/, /One, two, three, four!/, /Bye-bye, train!/, /Let's count down!/, /Blast off!/, /How old are you\?/, /I am three!/, /Three candles, please!/, /Make a wish!/, /Blow out the candles!/, /Happy birthday!/, /Pop three red balloons!/, /Three red balloons!/, /Draw number one!/, /It's number one\./, /Let's sing!/, /One, two, three, four, five!/, /Now you! Tap the numbers!/, /I can count from one to ten!/]],
      [667, 320, ['touch2', 'train1', 'rocket1', 'cake1', 'pop1', 'trace2', 'numsong'], true, [/How many eggs\?/, /Ten stars!/, /Seven, eight, nine, ten!/, /Six candles, please!/, /Pop six pink balloons!/, /Draw number ten!/, /It's number ten\./]]]){
      const np = await openPage(browser, { viewport: { width: vw, height: vh }, save: { ...OLD_SAVE, settings: { ...OLD_SAVE.settings, sfx: sfxOn }, path: { ok: {} } } });
      await step(`${vw}×${vh}: sayı oyunları (dokunarak say, tren, roket, pasta, balon, rakam çizme, ksilofon) oynanır ve sığar`, async () => {
        for (const id of ids){
          await tapStop(np, id);
          await playLearnStop(np, { wrongFirst: true, teach: 0, fitEach: true, shots: vw === 375 ? 'num' : '' });
          const f = await fits(np); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0 && f.docOverflow <= 0, `${id} bitiş ekranı: ` + JSON.stringify(f));
          await tap(np, '.end-actions [data-act="exit"]'); await np.waitForSelector('#road');
        }
        const st = await store(np);
        assert.ok(ids.every(id => st.path.ok[id]), JSON.stringify(st.path.ok));
        assert.ok(['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].every(n => st.know['numbers:' + n]), 'ksilofon bütün sayıları kaydeder');
        assert.ok(st.know['colors:red'] && st.know['colors:pink'], 'balon oyunu renkleri kaydeder');
        const texts = (await spoken(np)).map(x => x.text), sp = texts.join(' | ');
        for (const re of expect) assert.match(sp, re);
        assert.deepEqual([...new Set(texts)].filter(t => !CLIPS_ON_DISK[t]), [], 'oyunlarda söylenen her cümlenin kayıtlı klibi olmalı');
        assert.ok(texts.every(t => !/[çğıöşüÇĞİÖŞÜ]/.test(t)), 'Türkçe konuşma yok');
        assert.deepEqual(np.__errors, []);
      }, 'path');
      await np.context().close();
    }
    // Uzay (3. parti): kartlar, bilmece, gölge, büyük/küçük, sayma, tekerleme ve kitap; her turda sığar, söylenen her cümlenin klibi var.
    for (const [vw, vh, ids, expect, known] of [
      [667, 320, ['space1', 'q_space', 'shadow_space', 'touch_space', 'chant30', 'book_space'],
        [/We live on Earth\./, /I have a long tail\. What am I\?/, /You are a comet!/, /How many planets\?/, /Three planets!/, /Alien, alien, beep, beep, beep!/, /Blast off!/, /Hop, hop, hop!/],
        ['space:Earth', 'space:planet', 'space:comet', 'space:telescope', 'jobs:astronaut']]]){
      const tp = await openPage(browser, { viewport: { width: vw, height: vh }, save: { ...OLD_SAVE, path: { ok: {} } } });
      await step(`${vw}×${vh}: yeni konu ${ids[0].replace(/\d/g, '')} (${ids.join(', ')}) baştan sona oynanır ve sığar`, async () => {
        for (const id of ids){
          await tapStop(tp, id);
          if (/^book_/.test(id)){
            await tp.waitForSelector('.book-cover'); await tp.waitForSelector('.next-btn:not([hidden])'); await tp.waitForTimeout(550); await tap(tp, '.next-btn');
            for (let n = 0; n < 6; n++){
              await tp.waitForSelector(`.book-page[data-p="${n}"]`, { timeout: 20000 });
              await tp.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 }); await tp.waitForTimeout(550);
              const f = await fits(tp); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, `${id} sayfa ${n}: ` + JSON.stringify(f));
              if (n === 1) await tp.screenshot({ path: path.join(SHOTS, `${id}-${vw}x${vh}.png`) });
              await tap(tp, '.next-btn');
            }
          } else if (!/^chant/.test(id)) await playLearnStop(tp, { wrongFirst: true, teach: /^space\d$/.test(id) ? 4 : /^q_/.test(id) ? 1 : 0, fitEach: true, shots: /^(shadow|sort|touch)_/.test(id) ? id : '' });
          await waitFor(tp, '.stop-done', 60000);
          const f = await fits(tp); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0 && f.docOverflow <= 0, `${id} bitiş ekranı: ` + JSON.stringify(f));
          await tap(tp, '.end-actions [data-act="exit"]'); await tp.waitForSelector('#road');
        }
        const st = await store(tp);
        ids.forEach(id => assert.ok(st.path.ok[id], id + ' tamamlandı'));
        known.forEach(k => assert.ok(st.know[k], 'bilinen: ' + k));
        const texts = (await spoken(tp)).map(x => x.text), sp = texts.join(' | ');
        for (const re of expect) assert.match(sp, re);
        assert.ok(!texts.some(t => /[çğışöüÇĞİŞÖÜ]/.test(t)), 'konuşma yalnızca İngilizce');
        assert.deepEqual([...new Set(texts)].filter(t => !CLIPS_ON_DISK[t]), [], 'söylenen her cümlenin kayıtlı klibi olmalı');
        assert.deepEqual(tp.__errors, []);
      }, 'path');
      await tp.context().close();
    }
    // Harfler sayfası: 26 harfin hepsi (ve sh, ch, th) kilitsiz tabloda; dokununca adı, sesi ve kelimesi söylenir, ses simgesi yazılmaz.
    for (const [vw, vh] of [[390, 844], [320, 568], [844, 390]]){
      const ab = await openPage(browser, { save: { ...OLD_SAVE }, viewport: { width: vw, height: vh } });
      await step(`harf tablosu ${vw}×${vh}: bütün harfler açık, ada–sese–kelimeye dokunulur, sayfa taşmaz`, async () => {
        await ab.evaluate(() => window.__bubu.go('group', 'letters')); await waitFor(ab, '.abc-board'); await ab.waitForTimeout(400);
        const ks = await ab.$$eval('.abc-k[data-k]', n => n.map(x => x.dataset.k));
        assert.equal(ks.join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZshchth');
        assert.equal(await ab.evaluate(() => scrollY), 0, 'sayfa tabloyla açılır');
        const o = await ab.evaluate(() => { const r = [...document.querySelectorAll('.abc-k')].map(x => x.getBoundingClientRect()); return { w: Math.min(...r.map(x => x.width)), h: Math.min(...r.map(x => x.height)), over: document.documentElement.scrollWidth - innerWidth }; });
        assert.ok(o.w >= 38 && o.h >= 44 && o.over <= 0, JSON.stringify(o));
        for (const [k, big, word, tr, snd] of [['V', 'Vv', 'violin', 'keman', 'v'], ['Q', 'Qq', 'queen', 'kraliçe', 'q'], ['I', 'Ii', 'insect', 'böcek', 'i'], ['sh', 'sh', 'ship', 'gemi', 'sh']]){
          await ab.locator(`.abc-k[data-k="${k}"]`).evaluate(e => e.scrollIntoView({ block: 'center' }));      // sabit üst çubuğun altında kalmasın
          await tap(ab, `.abc-k[data-k="${k}"]`);
          await ab.waitForFunction(t => window.__bubu.clip.said.includes(t), `/${snd}/`, { timeout: 15000 });
          assert.equal((await ab.locator('.abc-big').innerText()).replace(/\s/g, ''), big);
          assert.equal(await ab.locator('.abc-show .iki b').innerText(), word); assert.equal(await ab.locator('.abc-show .iki small').innerText(), tr);
          assert.equal(await ab.$$eval('.abc-k.on', n => n.map(x => x.dataset.k).join()), k);
          assert.ok(!/\//.test(await ab.locator('.abc-board').innerText()), 'ses simgesi ekrana yazılmaz');
        }
        await ab.locator('#abc-all').evaluate(e => e.scrollIntoView({ block: 'center' }));
        await tap(ab, '#abc-all'); await ab.waitForFunction(() => window.__bubu.clip.said.slice(-3).join('') === 'ABC', null, { timeout: 15000 });
        await tap(ab, '#abc-all'); assert.equal(await ab.locator('#abc-all.run').count(), 0, 'yeniden dokununca durur');
        assert.deepEqual(ab.__errors, []);
      }, 'path');
      await ab.context().close();
    }
    // Harf yaz: rakam çizmenin harf hâli. Çizgiler yazılış sırasında; bitince harfin resmi belirir ve "A! A is for apple." söylenir.
    // Küçük harf (write6–10): çizgili defter (4 çizgi), "Write the small letter A!", bitince yine "A! A is for apple."
    for (const [vw, vh, id, first, n, L, expect] of [
      [375, 548, 'write1', 'A', 3, 'ABCDE', [/Let's write!/, /Write the letter A!/, /A! \| A is for apple\./, /Write the letter E!/, /E is for egg\./]],
      [667, 320, 'write5', 'U', 1, 'UVWXYZ', [/Write the letter U!/, /Write the letter Z!/, /Z is for zebra\./]],
      [412, 915, 'write6', 'A', 2, 'ABCDE', [/Let's write small letters!/, /Write the small letter A!/, /A! \| A is for apple\./, /Write the small letter E!/, /E is for egg\./]],
      [667, 320, 'write10', 'U', 2, 'UVWXYZ', [/Write the small letter U!/, /Write the small letter Z!/, /Z is for zebra\./]]]){
      const small = /write(6|10)/.test(id);
      const lp = await openPage(browser, { viewport: { width: vw, height: vh }, save: { ...OLD_SAVE, path: { ok: {} } } });
      await step(`${vw}×${vh}: harf yaz (${id}): ${first} harfi ${n} çizgiyle yazılır; bitince harfin resmi çıkar, durak sığar`, async () => {
        await tapStop(lp, id);
        await lp.waitForSelector('#field[data-kind="trace"]', { timeout: 15000 });
        assert.equal(await lp.$eval('#field', e => e.dataset.want), 'letters:' + first);
        assert.equal(await lp.locator('#tr-svg .tr-guide').count(), n, 'harfin çizgi sayısı');
        assert.equal(await lp.locator('#tr-svg .tr-line').count(), small ? 4 : 0, 'küçük harfte defter çizgileri');
        await lp.waitForTimeout(700);                        // sahnenin giriş hareketi bitsin (noktaların yeri sabitlensin)
        // noktalara sırayla dokununca harf biter ve harfin resmi belirir (A → elma); kalan harfler ortak oynatıcıyla (sürükle / dokun / klavye)
        const pts = await lp.$$eval('.tr-pt', els => els.map(e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }));
        for (const q of pts){ await lp.mouse.click(q[0], q[1]); await lp.waitForTimeout(25); }
        await lp.waitForSelector('#field.done', { timeout: 8000 });
        await lp.waitForSelector('#tr-objs .ipic, #tr-objs .emo, #tr-objs img', { timeout: 4000 });
        await lp.waitForSelector('#field[data-kind="trace"]:not(.done)', { timeout: 15000 });   // sıradaki harf
        await playLearnStop(lp, { teach: 0, fitEach: true });
        const f = await fits(lp); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0 && f.docOverflow <= 0, `${id} bitiş ekranı: ` + JSON.stringify(f));
        const st = await store(lp);
        assert.ok(st.path.ok[id], 'durak bitti');
        assert.ok([...L].every(l => st.know['letters:' + l]), 'yazılan harfler tekrar motoruna işlenir');
        const texts = (await spoken(lp)).map(x => x.text), sp = texts.join(' | ');
        for (const re of expect) assert.match(sp, re);
        if (small) assert.ok(!/Write the letter/.test(sp), 'küçük harf durağında büyük harf cümlesi söylenmez');
        assert.deepEqual([...new Set(texts)].filter(t => !CLIPS_ON_DISK[t]), [], 'söylenen her cümlenin kayıtlı klibi olmalı');
        assert.deepEqual(lp.__errors, []);
      }, 'path');
      await lp.context().close();
    }
    // Adını yaz: profildeki ad harf harf (ilk harf büyük, gerisi küçük). Ad söylenmez; Türkçe harfler sessiz çizilir; ad yoksa Nini kendi adını yazdırır.
    for (const [vw, vh, name, word, expect, quiet] of [
      [412, 915, 'Ece', 'Ece', [/Let's write your name!/, /Write the letter E!/, /E!/, /Write the small letter C!/, /C!/, /That's your name!/], 0],
      [667, 320, 'çağrı Su', 'Çağrı', [/Let's write your name!/, /Write the small letter A!/, /Write the small letter R!/, /That's your name!/], 3],
      [375, 548, '  ', 'Nini', [/Let's write my name!/, /Write the letter N!/, /Write the small letter I!/, /That's my name!/], 0]]){
      const lp = await openPage(browser, { viewport: { width: vw, height: vh }, save: { ...OLD_SAVE, path: { ok: {} }, profiles: [{ id: 'p1', name, icon: '🦊' }], me: 'p1' } });
      await step(`${vw}×${vh}: adını yaz ("${name.trim() || 'ad yok'}" → ${word}): harf harf yazılır, ad söylenmez, sonunda ad büyükçe görünür`, async () => {
        await tapStop(lp, 'write_name');
        await lp.waitForSelector('#field[data-kind="trace"]', { timeout: 15000 });
        assert.equal(await lp.$$eval('#nm-row span', els => els.map(e => e.textContent).join('')), word, 'harf satırı adı gösterir');
        await playLearnStop(lp, { teach: 0, fitEach: true });
        const f = await fits(lp); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0 && f.docOverflow <= 0, 'bitiş ekranı: ' + JSON.stringify(f));
        const st = await store(lp); assert.ok(st.path.ok.write_name, 'durak bitti');
        const texts = (await spoken(lp)).map(x => x.text), sp = texts.join(' | ');
        for (const re of expect) assert.match(sp, re);
        if (word !== 'Nini') assert.ok(!texts.some(t => t.toLocaleLowerCase('tr').includes(word.toLocaleLowerCase('tr'))), 'çocuğun adı seslendirilmez');
        assert.equal(new Set(texts.filter(t => /^Write the/.test(t))).size, new Set([...word].filter(ch => /[A-Za-z]/.test(ch))).size, 'yalnızca İngilizce harflerde konuşur');
        if (quiet) assert.ok(!texts.some(t => /[çğıİöşüÇĞÖŞÜ]/.test(t)), 'Türkçe harflerde (ç, ğ, ı) Nini konuşmaz');
        assert.deepEqual([...new Set(texts)].filter(t => !CLIPS_ON_DISK[t]), [], 'söylenen her cümlenin kayıtlı klibi olmalı');
        assert.deepEqual(lp.__errors, []);
      }, 'path');
      await lp.context().close();
    }
    // Sayılar 11–20 ve 21–30: onluk kutusu (yumurta, elma), sayı yolu, iki basamaklı tren, rakam çizme ve ksilofon.
    const TEENS = ['eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
    const TWENTIES = ['twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five', 'twenty-six', 'twenty-seven', 'twenty-eight', 'twenty-nine', 'thirty'];
    for (const [vw, vh, ids, sfxOn, expect, known] of [
      [375, 548, ['eggs2', 'train11', 'trace11', 'hop1', 'song20'], false, [/Fifteen eggs, please!/, /Ten and five make fifteen!/, /Find number fifteen!/, /Two tens make twenty!/, /Look! A little chick!/, /What comes next\?/, /Draw number twelve!/, /Let's hop!/, /Hop to twelve!/, /The frog is home!/, /Now you! Tap the numbers!/], TEENS],
      [667, 320, ['apples1', 'train21', 'trace21', 'hop2', 'song30'], true, [/Twenty-one apples, please!/, /Twenty and one make twenty-one!/, /Draw number twenty-one!/, /Hop to twenty-one!/, /The rabbit is home!/], TWENTIES],
      [320, 480, ['apples2', 'hop2'], false, [/Thirty apples, please!/, /Three tens make thirty!/], []]]){
      const np = await openPage(browser, { viewport: { width: vw, height: vh }, save: { ...OLD_SAVE, settings: { ...OLD_SAVE.settings, sfx: sfxOn }, path: { ok: {} } } });
      await step(`${vw}×${vh}: sayılar 11–30 oyunları (${ids.join(', ')}) oynanır ve sığar`, async () => {
        for (const id of ids){
          await tapStop(np, id);
          await playLearnStop(np, { wrongFirst: true, teach: 0, fitEach: true, shots: vw === 375 ? 'num20' : vw === 667 ? 'num30' : '' });
          const f = await fits(np); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0 && f.docOverflow <= 0, `${id} bitiş ekranı: ` + JSON.stringify(f));
          await tap(np, '.end-actions [data-act="exit"]'); await np.waitForSelector('#road');
        }
        const st = await store(np);
        assert.ok(ids.every(id => st.path.ok[id]), JSON.stringify(st.path.ok));
        assert.ok(known.every(n => st.know['numbers:' + n]), 'ksilofon onluğun bütün sayılarını kaydeder');
        const texts = (await spoken(np)).map(x => x.text), sp = texts.join(' | ');
        for (const re of expect) assert.match(sp, re);
        assert.deepEqual([...new Set(texts)].filter(t => !CLIPS_ON_DISK[t]), [], 'oyunlarda söylenen her cümlenin kayıtlı klibi olmalı');
        assert.ok(texts.every(t => !/[çğıöşüÇĞİÖŞÜ]/.test(t)), 'Türkçe konuşma yok');
        assert.deepEqual(np.__errors, []);
      }, 'path');
      await np.context().close();
    }
    const tp = await openPage(browser, { viewport: { width: 375, height: 667 }, dark: true, save: { ...OLD_SAVE, path: { ok: { numbers1: 1, touch1: 1, numbers2: 1, trace1: 1, q_howmany: 1 } } } });
    await step('konu yolu: kıvrılan patika, Nini sıradaki durağın önünde; durak bitince bir sonrakine yürür (koyu modda da gündüz)', async () => {
      await tp.evaluate(() => window.__bubu.go('group', 'numbers')); await tp.waitForSelector('#road.trail'); await tp.waitForTimeout(400);
      const near = () => tp.evaluate(() => { const b = document.querySelector('#trail-bubu').getBoundingClientRect(), s = document.querySelector('#road .stop.now').getBoundingClientRect();
        return { d: Math.round(Math.hypot((b.left + b.width / 2) - (s.left + s.width / 2), b.bottom - (s.top + s.height / 2))), now: document.querySelector('#road .stop.now').dataset.id, walk: document.querySelector('#trail-bubu').classList.contains('walk') }; });
      assert.ok((await tp.getAttribute('#road .tp-fill', 'd') || '').split('C').length >= 18, 'patika her duraktan geçer');
      let r = await near(); assert.equal(r.now, 'count1'); assert.ok(r.d < 110, 'Nini sıradaki durağın yanında: ' + JSON.stringify(r));
      const vis = await tp.evaluate(() => { const b = document.querySelector('#road .stop.now').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; });
      assert.ok(vis, 'sayfa sıradaki durağa kayar');
      assert.equal(await tp.$eval('#road .stop.open', e => getComputedStyle(e).backgroundColor), 'rgb(255, 255, 255)', 'koyu modda da duraklar aydınlık manzarada beyaz');
      assert.equal(await tp.evaluate(() => document.scrollingElement.scrollWidth - innerWidth), 0, 'yan kaydırma yok');
      await tp.screenshot({ path: path.join(SHOTS, 'trail-dark.png') });
      await tp.evaluate(() => { window.__bubu.markDone('count1'); window.__bubu.go('home'); window.__bubu.go('group', 'numbers'); });
      await tp.waitForTimeout(800);
      assert.equal((await near()).walk, true, 'Nini yürüyor');
      await tp.waitForFunction(() => !document.querySelector('#trail-bubu').classList.contains('walk'), null, { timeout: 5000 });
      r = await near(); assert.equal(r.now, 'cake1'); assert.ok(r.d < 110, 'Nini yeni durağa vardı: ' + JSON.stringify(r));
      await tap(tp, '#road .stop.now'); await tp.waitForSelector('#field, .teach, .act-main', { timeout: 8000 });
      assert.deepEqual(tp.__errors, []);
    }, 'path');
    await tp.context().close();
    const ep = await openPage(browser, { viewport: { width: 375, height: 548 }, save: { ...OLD_SAVE, path: { ok: {} } } });
    await step('onluk kutusu: Nini sayarken hemen dokunan çocuk istenen sayıyı yine duyar', async () => {
      await tapStop(ep, 'apples2');
      await ep.waitForSelector('#field[data-kind="fill"]', { timeout: 15000 });
      await tap(ep, '#fl-src');                              // "Ten! Twenty!" bitmeden ağaca dokun
      await ep.waitForFunction(() => window.__spoken.some(x => x.text === 'Twenty-five apples, please!'), null, { timeout: 8000 });
      const texts = (await spoken(ep)).map(x => x.text), k = texts.indexOf('Twenty-one!');
      assert.ok(k >= 0 && texts.indexOf('Twenty-five apples, please!') > k, 'istek ilk sayıdan sonra söylenir: ' + texts.join(' | '));
      assert.equal(await ep.$eval('#field', e => +e.dataset.have), 21);
      assert.deepEqual(ep.__errors, []);
    }, 'path');
    await ep.context().close();
    const kb = await openPage(browser, { viewport: { width: 375, height: 548 }, save: { ...OLD_SAVE, path: { ok: {} } } });
    await step('sayı kitabı: her sayfada resimlere dokunarak sayılır; saymadan da sayfa çevrilir', async () => {
      await tapStop(kb, 'countbook');
      await kb.waitForSelector('.sb-cover'); await kb.waitForTimeout(600); await tap(kb, '.next-btn');
      let pages = 0;
      for (let pg = 0; pg < 12; pg++){
        await kb.waitForSelector('.sb[data-count], .stop-done', { timeout: 30000 });
        if (await kb.locator('.stop-done').count()) break;
        await kb.waitForTimeout(500);
        const d = await kb.$eval('.sb', e => ({ id: e.dataset.count, n: +e.dataset.n, page: +e.dataset.page }));
        pages++;
        assert.equal(d.n, d.page + 1, `${d.page + 1}. sayfada ${d.page + 1} tane olmalı`);
        assert.equal(await kb.locator(`.sb-a[data-id="${d.id}"]`).count(), d.n);
        const f = await fits(kb); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, `sayfa ${d.page}: ` + JSON.stringify(f));
        if (d.page !== 1){                                   // 2. sayfa sayılmadan geçilir: sayma isteğe bağlıdır
          // Her resme gerçek bir dokunuşla ulaşılabilmeli (önünde başka resim durmamalı).
          for (let k = 0; k < d.n; k++){
            const b = await kb.locator(`.sb-a[data-id="${d.id}"]:not([data-c])`).first().boundingBox();
            await kb.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await kb.waitForTimeout(200);
            assert.equal(await kb.locator('.sb-a[data-c]').count(), k + 1, `sayfa ${d.page}: ${k + 1}. resme dokunulamadı`);
          }
          assert.deepEqual(await kb.$$eval('.sb-num', els => els.map(e => +e.textContent)).then(a => a.sort((x, y) => x - y)), Array.from({ length: d.n }, (_, k) => k + 1));
          if (d.page === 2 || d.page === 9) await kb.screenshot({ path: path.join(SHOTS, `countbook-p${d.page}.png`) });
          await kb.waitForTimeout(600);
        }
        await tap(kb, '.next-btn'); await kb.waitForTimeout(450);
      }
      await waitFor(kb, '.stop-done', 30000); await kb.waitForTimeout(500);
      assert.equal(pages, 10);
      await kb.screenshot({ path: path.join(SHOTS, 'countbook-done.png') });
      const f = await fits(kb); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0 && f.docOverflow <= 0, 'bitiş ekranı: ' + JSON.stringify(f));
      const st = await store(kb);
      assert.ok(st.path.ok.countbook && st.know['numbers:one'] && st.know['numbers:ten'] && !st.know['numbers:two'], 'sayılan sayılar kaydedilir, sayılmayan kaydedilmez');
      const texts = (await spoken(kb)).map(x => x.text), sp = texts.join(' | ');
      for (const re of [/One little owl\./, /Tap and count!/, /One owl!/, /Three red apples\./, /One! \| Two! \| Three!/, /Three apples!/, /Ten bright stars\./, /Ten stars!/, /The end\./]) assert.match(sp, re);
      assert.doesNotMatch(sp, /Two dogs!/, 'sayılmayan sayfanın sonucu söylenmez');
      assert.deepEqual([...new Set(texts)].filter(t => !CLIPS_ON_DISK[t]), [], 'kitapta söylenen her cümlenin kayıtlı klibi olmalı');
      assert.deepEqual(kb.__errors, []);
    }, 'path');
    await kb.context().close();
    const kb2 = await openPage(browser, { viewport: { width: 667, height: 320 }, save: { ...OLD_SAVE, path: { ok: {} } } });
    await step('667×320: sayı kitabı sığar ve sonuna kadar okunur', async () => {
      const r = await readBook(kb2, 'countbook', {}, '');
      assert.equal(r.pages, 10); assert.equal(r.finds, 0);
      assert.deepEqual(kb2.__errors, []);
    }, 'path');
    await kb2.context().close();
    // Kitabı baştan sona okur: kapak, seçimler, sayfalar, "resimde bul" görevleri. Dönen: { pages, finds, moved }.
    async function readBook(ap, id, picks, tag){
      await tapStop(ap, id);
      let pages = 0, finds = 0, counts = 0, lastPage = '', missed = false, covers = 0, moved = 0;
      for (let i = 0; i < 400; i++){
        if (await ap.locator('.stop-done').count()) break;
        if (await ap.locator('.sb-cover').count()){
          await ap.waitForTimeout(600); covers++;
          const f = await fits(ap); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, 'kapak: ' + JSON.stringify(f));
          if (tag) await ap.screenshot({ path: path.join(SHOTS, `book-${tag}-cover.png`) });
          await tap(ap, '.next-btn'); await ap.waitForFunction(() => !document.querySelector('.sb-cover'), null, { timeout: 10000 });
          continue;
        }
        const fld = await ap.$('#field[data-kind="adv"]');
        if (fld){
          await ap.waitForTimeout(600);
          const stepName = await fld.getAttribute('data-step').catch(() => null);
          if (!stepName) continue;
          const f = await fits(ap); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, `seçim ${stepName}: ` + JSON.stringify(f));
          if (tag) await ap.screenshot({ path: path.join(SHOTS, `book-${tag}-choose-${stepName}.png`) });
          await tap(ap, `.adv-opt[data-k="${picks[stepName]}"]`);
          await ap.waitForFunction(s0 => { const e = document.querySelector('#field'); return !e || e.dataset.step !== s0; }, stepName, { timeout: 20000 });
          continue;
        }
        const d = await ap.evaluate(() => { const e = document.querySelector('.sb[data-page]'); return e ? { page: e.dataset.page, want: e.dataset.want || '', count: e.dataset.count || '', n: +e.dataset.n || 0, counted: +e.dataset.counted || 0, next: !!document.querySelector('.next-btn:not([hidden])') } : null; });
        if (!d){ await ap.waitForTimeout(300); continue; }
        if (d.page !== lastPage){
          lastPage = d.page; pages++;
          await ap.waitForTimeout(650);                   // sayfa çevirme hareketi bitsin
          const f = await fits(ap); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, `sayfa ${d.page}: ` + JSON.stringify(f));
          const box = await ap.evaluate(() => { const p = document.querySelector('.sb-plate').getBoundingClientRect(), t = document.querySelector('.sb-text').getBoundingClientRect(); return { pw: p.width, ph: p.height, th: t.height, bottom: Math.max(p.bottom, t.bottom), vh: innerHeight, vw: innerWidth, right: Math.max(p.right, t.right) }; });
          assert.ok(box.pw >= 200 && box.th >= 60 && box.bottom <= box.vh + 1 && box.right <= box.vw + 1, `sayfa ${d.page} yerleşimi: ` + JSON.stringify(box));
          if (tag) await ap.screenshot({ path: path.join(SHOTS, `book-${tag}-p${d.page}.png`) });
        }
        if (d.want){
          await ap.waitForTimeout(550);
          if (!missed){                                   // önce yanlış bir resme dokun: ceza yok, soru yinelenir
            missed = true;
            const other = await ap.evaluate(w => { const e = [...document.querySelectorAll('.sb-a[data-act]:not(.gone)')].find(x => x.dataset.id !== w); if (e) e.click(); return !!e; }, d.want);
            await ap.waitForTimeout(700);
            if (other) assert.equal(await ap.locator('.sb[data-want]').count(), 1, 'yanlış dokunuş görevi bitirmez');
          }
          await ap.evaluate(w => document.querySelector(`.sb-a[data-id="${w}"]`).click(), d.want);
          await ap.waitForFunction(() => !document.querySelector('.sb[data-want]'), null, { timeout: 10000 });
          finds++;
        } else if (d.count && d.counted < d.n){             // "Tap and count!": her resme bir kez dokunulur, Nini sayar
          await ap.waitForTimeout(400);
          for (let k = 0; k < d.n; k++){ await ap.evaluate(id => document.querySelector(`.sb-a[data-id="${id}"]:not([data-c])`).click(), d.count); await ap.waitForTimeout(250); }
          await ap.waitForFunction(n => +document.querySelector('.sb').dataset.counted === n, d.n, { timeout: 8000 });
          counts++;
        } else if (d.next){
          moved += await ap.evaluate(() => [...document.querySelectorAll('.sb-a[data-x]')].filter(e => Math.abs(parseFloat(e.style.left) - parseFloat(e.dataset.x)) < .5).length);
          await ap.waitForTimeout(550); await tap(ap, '.next-btn'); await ap.waitForTimeout(250);
        } else await ap.waitForTimeout(300);
      }
      await waitFor(ap, '.stop-done', 30000);
      assert.equal(covers, 1, 'her kitap kapakla başlar');
      return { pages, finds, counts, moved };
    }
    for (const [vw, vh, picks, expect] of [[375, 548, { hero: 1, place: 2, fork: 0 }, [/Mimi wakes up\./, /This is the desert\. It is hot!/, /Can you find the camel\?/, /Find water!/, /Gulp, gulp, gulp!/, /Good night, Mimi\. Sweet dreams\./, /The end\./]],
                                           [667, 320, { hero: 2, place: 3, fork: 1 }, [/Max walks to the forest\./, /Can you find the squirrel\?/, /The bees!/, /Can you find the flowers\?/, /This honey is for you, Max!/, /Good night, Max\. Sweet dreams\./]]]){
      const ap = await openPage(browser, { viewport: { width: vw, height: vh }, save: { ...OLD_SAVE, path: { ok: {} } } });
      await step(`${vw}×${vh}: resimli kitap — seçilen kahraman, yer ve yola göre hikâye baştan sona okunur`, async () => {
        const r = await readBook(ap, 'adv1', picks, vw === 375 ? 'adv' : '');
        assert.equal(r.pages, 8, 'bir okuyuşta 8 sayfa'); assert.equal(r.finds, 2, 'iki "resimde bul" görevi');
        assert.ok(r.moved >= 2, 'sayfaya giren karakterler yerine yürümüş olmalı: ' + r.moved);
        const sp = (await spoken(ap)).map(x => x.text).join(' | ');
        assert.match(sp, /The Big Adventure/); assert.match(sp, /Who is the hero\?/);
        expect.forEach(re => assert.match(sp, re));
        assert.doesNotMatch(sp, /\{N\}/);
        const st = await store(ap);
        assert.ok(st.path.ok.adv1);
        assert.ok(Object.keys(st.know || {}).length >= 1, 'bulunan kelimeler kaydedilir');
        assert.deepEqual(ap.__errors, []);
      }, 'path');
      await ap.context().close();
    }
    {
      const lb = await openPage(browser, { viewport: { width: 375, height: 667 }, save: { ...OLD_SAVE, settings: { ...OLD_SAVE.settings, durakAcik: false }, path: { ok: {} } } });
      await step('hikâye kitaplığı: üç rafta 12 kitap, sıralı modda da hepsi açık; düz kitap kapaktan sona okunur', async () => {
        await tap(lb, '.gcard[data-g="adventure"]'); await lb.waitForSelector('#road.lib');
        assert.equal(await lb.locator('.lib .lib-shelf').count(), 3); assert.equal(await lb.locator('.lib .book').count(), 12);
        assert.equal(await lb.locator('.lib .book .sb-plate').count(), 12, 'her kitabın kapak resmi var');
        assert.match(await lb.locator('.lib').innerText(), /Rocket to the Moon/);
        await lb.screenshot({ path: path.join(SHOTS, 'library.png'), fullPage: true });
        const r = await readBook(lb, 'bk_rocket', {}, 'rocket');
        assert.equal(r.pages, 6); assert.equal(r.finds, 2);
        const sp = (await spoken(lb)).map(x => x.text).join(' | ');
        [/Rocket to the Moon/, /Nini has a big rocket\./, /Three, two, one… Tap the rocket!/, /Whoosh! Up, up, up!/, /Can you find the star\?/, /Jump, jump, jump!/, /“Good night, moon!” says Nini\./, /The end\./].forEach(re => assert.match(sp, re));
        assert.ok((await store(lb)).path.ok.bk_rocket);
        await tap(lb, '.end-actions [data-act="exit"]'); await lb.waitForSelector('#road.lib');
        assert.equal(await lb.locator('.lib .book.done').count(), 1, 'okunan kitap işaretlenir');
        assert.deepEqual(lb.__errors, []);
      }, 'path');
      await lb.context().close();
    }
    for (const [vw, vh, id, pages, finds, counts, expect] of [[667, 320, 'bk_party', 6], [375, 548, 'bk_farm', 6],
      [375, 548, 'bk_fire', 6, 2, 0, [/The Fire Truck/, /Can you find the fire truck\?/, /“I can help!” says the firefighter\./, /Can you find the ladder\?/, /Bye-bye, fire truck!/]],
      [667, 320, 'bk_bee', 6, 1, 1, [/The Little Bee/, /Can you find the ladybug\?/, /“Fly over the fence!” says the snail\./, /Tap and count!/, /Three sunflowers!/, /“Thank you, little bee!” says the snail\./]]]){
      const bp = await openPage(browser, { viewport: { width: vw, height: vh }, save: { ...OLD_SAVE, path: { ok: {} } } });
      await step(`${vw}×${vh}: ${id} kitabı sığar ve sonuna kadar okunur`, async () => {
        const r = await readBook(bp, id, {}, expect ? id : '');
        assert.equal(r.pages, pages);
        if (finds != null){ assert.equal(r.finds, finds); assert.equal(r.counts, counts); }
        if (expect){ const sp = (await spoken(bp)).map(x => x.text).join(' | '); expect.forEach(re => assert.match(sp, re)); }
        assert.ok((await store(bp)).path.ok[id]);
        assert.deepEqual(bp.__errors, []);
      }, 'path');
      await bp.context().close();
    }
    const lp = await openPage(browser, { save: { ...OLD_SAVE, path: { ok: {} } } });
    await step('harfler durağı ve harf sorusu; uyku masalı dokunmadan sonuna kadar oynar', async () => {
      await tapStop(lp, 'abc1');
      await waitFor(lp, '.teach .letterpic'); await lp.waitForTimeout(600);
      await lp.screenshot({ path: path.join(SHOTS, 'letters-teach.png') });
      await playLearnStop(lp);
      await waitFor(lp, '.stop-done', 20000);
      let sp = (await spoken(lp)).map(x => x.text).join(' | ');
      assert.match(sp, /A is for apple\./); assert.match(sp, /Find the letter [ABCD]!/);
      await tap(lp, '.end-actions [data-act="exit"]'); await lp.waitForSelector('#road');
      await tapStop(lp, 'q_letter1');
      await playLearnStop(lp, { teach: 1 });
      await waitFor(lp, '.stop-done', 20000);
      assert.equal(await lp.locator('.stop-done').count(), 1);
      await tap(lp, '.end-actions [data-act="exit"]'); await lp.waitForSelector('#road');
      await clearSpoken(lp);
      // Uyku masalları: altı masal; kapakta düğme yok, ninni başlar, cümleler arasında uzun bekleme yok, masal "The end" ile biter.
      await lp.evaluate(() => window.__bubu.go('group', 'bedtime')); await lp.waitForSelector('.book, .scard, [data-act="stop"]');
      const tales = await lp.$$eval('[data-act="stop"][data-id^="night"]', els => els.map(e => e.dataset.id));
      assert.deepEqual(tales, ['night1', 'night2', 'night3', 'night4', 'night5', 'night6'], 'altı uyku masalı listelenmeli');
      await lp.screenshot({ path: path.join(SHOTS, 'night-list.png') });
      // Masal sürerken ekran açık tutulur (Android ve iPhone köprüsü), bitince bırakılır: dokunma olmadığı için telefon kilitlenip masalı kesmesin.
      await lp.evaluate(() => { window.__uyanik = []; window.NiniAwake = { keep: v => window.__uyanik.push('a' + (v ? 1 : 0)), dim(){} }; window.webkit = { messageHandlers: { niniAwake: { postMessage: v => window.__uyanik.push('i' + (v ? 1 : 0)) } } }; });
      await tapStop(lp, 'night1');
      await lp.waitForSelector('.act.nightly .sb-cover', { timeout: 10000 });
      assert.deepEqual(await lp.evaluate(() => window.__uyanik), ['a1', 'i1'], 'uyku masalı başlayınca ekran açık tutulmalı');
      assert.equal(await lp.locator('.next-btn').count(), 0, 'uyku masalında düğme yok: çocuk yalnızca dinler');
      assert.equal(await lp.evaluate(() => window.__bubu.lull.state.on), true, 'ninni masalla birlikte başlamalı (oyun sesleri kapalı olsa da)');
      await lp.waitForSelector('.sb[data-page="0"]', { timeout: 20000 });
      const t0 = Date.now();
      assert.equal(await lp.$eval('.sb-text .once', e => e.textContent), 'Once upon a time,', 'masal girişi süslü yazılır');
      await lp.waitForSelector('.sb[data-page="1"]', { timeout: 40000 }); await lp.waitForTimeout(900);     // sayfa giriş hareketi bitsin
      assert.equal(await lp.locator('.act.nightly .sb-plate.dusk .sb-stars').count(), 1, 'gece resmi: ay ve yıldızlar');
      const f = await fits(lp); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, 'uyku masalı: ' + JSON.stringify(f));
      await lp.screenshot({ path: path.join(SHOTS, 'night-page.png') });
      await waitFor(lp, '.stop-done', 180000);
      const took = (Date.now() - t0) / 1000;
      assert.ok(took < 75, 'cümle ve sayfa aralarında uzun bekleme olmamalı (16 sayfa ' + took.toFixed(1) + ' sn sürdü)');
      await lp.waitForFunction(() => window.__spoken.some(x => x.text === 'Sweet dreams!'), null, { timeout: 10000 });
      sp = (await spoken(lp)).map(x => x.text).join(' | ');
      assert.match(sp, /It's story time\./); assert.match(sp, /Once upon a time, there was a little owl\./); assert.match(sp, /“Close your eyes, little owl,” said the moon\./);
      assert.match(sp, /The end\. \| (?:[^|]+ \| )?Good night! \| Sweet dreams!/);   // arada hikâyenin öğüdü olabilir assert.doesNotMatch(sp, /You did it!/);
      assert.equal(await lp.textContent('.tale-end'), 'The end');
      assert.deepEqual(await lp.evaluate(() => window.__uyanik), ['a1', 'i1', 'a0', 'i0'], 'masal bitince ekran yine kendiliğinden kapanabilmeli');
      const lu = await lp.evaluate(() => ({ on: window.__bubu.lull.state.on, bars: window.__bubu.lull.state.bars }));
      assert.ok(lu.on && lu.bars >= 5, 'ninni masal boyunca çalar, bitişte de bir süre sürer: ' + JSON.stringify(lu));
      await lp.screenshot({ path: path.join(SHOTS, 'night-end.png') });
      assert.ok((await store(lp)).path.ok.night1);
      await tap(lp, '.end-actions [data-act="exit"]'); await lp.waitForSelector('.feature, #road, .book, #groups'); console.log('   cikis', await lp.evaluate(() => [window.__bubu.lull.state.on, !!document.querySelector('.act'), !!document.querySelector('#road')])); await lp.waitForTimeout(600); console.log('   sonra', await lp.evaluate(() => window.__bubu.lull.state.on));
      assert.equal(await lp.evaluate(() => window.__bubu.lull.state.on), false, 'masaldan çıkınca ninni susar');
      // Ebeveyn ninniyi kapatabilir: kapalıyken masal müziksiz oynar.
      await lp.evaluate(() => window.__bubu.settings()); await lp.waitForSelector('.settings-modal'); await lp.waitForTimeout(450);      // panel kayarak açılır; durmadan dokunulursa yandaki yazıya denk gelir
      await tap(lp, '.settings-modal [data-k="music"][data-v="false"]');
      assert.equal((await store(lp)).settings.music, false);
      await tap(lp, '.settings-modal [data-act="close"]');
      await tapStop(lp, 'night5');
      await lp.waitForSelector('.act.nightly .sb-cover', { timeout: 10000 });
      await lp.waitForSelector('.sb[data-page="3"]', { timeout: 40000 }); await lp.waitForTimeout(700);
      assert.equal(await lp.evaluate(() => window.__bubu.lull.state.on), false, 'ninni kapalıyken çalmaz');
      assert.equal(await lp.locator('.sb-plate.dusk.lit').count(), 1, 'yıldız gelince mağara aydınlanır');
      await lp.screenshot({ path: path.join(SHOTS, 'night-dragon.png') });
      assert.deepEqual(lp.__errors, []);
    }, 'path');
    await lp.context().close();
    {
      // Yavaş telefon: "geri" bildirimi geç gelir. Çocuk bu arada yeni bir durak açtıysa o durak kapanmamalı.
      const gp = await openPage(browser, { save: { ...OLD_SAVE, path: { ok: {} } } });
      await step('yavaş telefonda geç gelen geri bildirimi yeni açılan durağı kapatmaz', async () => {
        await gp.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { App: { addListener: async () => ({ remove(){} }) }, Preferences: { get: async () => ({ value: null }), set: async () => {}, remove: async () => {} } } }; });
        await gp.reload(); await gp.waitForFunction(() => window.__bubu && window.__bubu.native);
        await gp.evaluate(() => { const geri = history.back.bind(history); window.__geri = 0; history.back = () => { setTimeout(geri, 3000); }; addEventListener('popstate', () => { window.__geri++; }); });
        await tapStop(gp, 'abc1'); await waitFor(gp, '.act [data-act="exit"]'); await gp.waitForTimeout(500);
        await tap(gp, '.act [data-act="exit"]'); await gp.waitForSelector('#road', { timeout: 6000 });          // bildirim beklenmeden konu sayfasına dönülür
        await tapStop(gp, 'abc1'); await waitFor(gp, '.act [data-act="exit"]');
        await gp.waitForFunction(() => window.__geri > 0, null, { timeout: 12000 }); await gp.waitForTimeout(700);
        assert.equal(await gp.locator('.act [data-act="exit"]').count(), 1, 'geç gelen geri bildirimi yeni açılan durağı kapattı');
        await gp.goBack(); await gp.waitForSelector('#road', { timeout: 6000 });                                 // telefonun geri tuşu yine konu sayfasına götürür
        assert.equal(await gp.locator('.act').count(), 0);
        assert.deepEqual(gp.__errors, []);
      }, 'path');
      await gp.context().close();
    }
    {
      const np6 = await openPage(browser, { viewport: { width: 375, height: 548 }, save: { ...OLD_SAVE, path: { ok: {} } } });
      await step('375×548: yeni uyku masalı (iyi geceler bahçe) dokunmadan sonuna kadar oynar ve her sayfada sığar', async () => {
        await tapStop(np6, 'night6');
        await np6.waitForSelector('.act.nightly .sb-cover', { timeout: 10000 });
        let last = '';
        for (let i = 0; i < 400 && !(await np6.locator('.stop-done').count()); i++){
          const pg = await np6.evaluate(() => { const e = document.querySelector('.sb[data-page]'); return e ? e.dataset.page : ''; });
          if (pg && pg !== last){
            last = pg; await np6.waitForTimeout(900);
            const f = await fits(np6); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0, `sayfa ${pg}: ` + JSON.stringify(f));
            if (pg === '3' || pg === '9') await np6.screenshot({ path: path.join(SHOTS, `night6-p${pg}.png`) });
          }
          await np6.waitForTimeout(300);
        }
        await waitFor(np6, '.stop-done', 180000);
        const sp = (await spoken(np6)).map(x => x.text).join(' | ');
        [/Good night, garden/, /Once upon a time, a little bunny lived in a garden\./, /“Good night, little bee,” said the bunny\./, /And the frog closed two big eyes\./, /Good night, little bunny\. Sweet dreams\./].forEach(re => assert.match(sp, re));
        assert.equal(last, '10', 'on bir sayfa');
        assert.ok((await store(np6)).path.ok.night6);
        assert.deepEqual(np6.__errors, []);
      }, 'path');
      await np6.context().close();
    }
    const wp = await openPage(browser, { save: { ...OLD_SAVE, pet: { kind: 'puppy', day: 1, step: 0, days: 0, v: 2 }, path: { ok: { animals1: 1, chant1: 1, colors1: 1 } },
      know: { 'animals:cat': { s: 0, n: 3 }, 'animals:dog': { s: 5, n: 6 }, 'animals:bird': { s: 1, n: 2 }, 'animals:fish': { s: 4, n: 4 }, 'colors:red': { s: 0, n: 2 }, 'colors:blue': { s: 2, n: 2 }, 'fruits:apple': { s: 1, n: 2 }, 'food:milk': { s: 5, n: 5 } } } });
    await step('günün ısınması: en zayıf 5 kelime sorulur, günde bir kez; ebeveyn raporu ve evde görev', async () => {
      assert.equal(await wp.locator(WARM).count(), 1);
      await wp.screenshot({ path: path.join(SHOTS, 'warm-home.png') });
      await tap(wp, WARM);
      const asked = [];
      for (let n = 0; n < 8; n++){
        await wp.waitForSelector('#field[data-kind], .stop-done', { timeout: 20000 });
        if (await wp.locator('.stop-done').count()) break;
        await wp.waitForTimeout(550);
        const want = await wp.$eval('#field', e => e.dataset.want); asked.push(want);
        const full = await wp.locator('.act-mid .slot.full').count();
        await tap(wp, `#field [data-key="${want}"]`);
        await wp.waitForFunction(k => document.querySelector('.stop-done') || document.querySelectorAll('.act-mid .slot.full').length > k, full, { timeout: 20000 });
      }
      await waitFor(wp, '.stop-done', 20000);
      assert.equal(asked.length, 5);
      assert.ok(asked.includes('animals:cat') && asked.includes('colors:red') && !asked.includes('animals:dog') && !asked.includes('food:milk'), 'zayıf kelimeler: ' + asked.join(','));
      let st = await store(wp);
      assert.ok(st.warm, 'ısınma tarihi kaydedilmeli'); assert.equal(st.pet.treats, 1); assert.equal(st.path.done, 3, 'ısınma yol ilerlemesini değiştirmez');
      await tap(wp, '.end-actions [data-act="exit"]'); await wp.waitForSelector('#groups');
      assert.equal(await wp.locator(WARM).count(), 0, 'aynı gün ikinci kez önerilmez');
      await wp.evaluate(() => window.__bubu.report()); await wp.waitForSelector('.report-modal');
      const rep = await wp.locator('.report-modal').innerText();
      assert.match(rep, /İlerleme raporu/); assert.match(rep, /Hayvanlar/); assert.match(rep, /zorlanıyor/); assert.match(rep, /red|cat/);
      await wp.screenshot({ path: path.join(SHOTS, 'report.png') });
      await tap(wp, '.report-modal [data-act="close"]'); await wp.waitForTimeout(300);
      await tapStop(wp, 'animals2'); await playLearnStop(wp); await waitFor(wp, '.stop-done', 20000);
      assert.equal(await wp.locator('.home-task').count(), 1);
      await wp.waitForTimeout(700);
      await wp.screenshot({ path: path.join(SHOTS, 'done-hometask.png') });
      const hit = await wp.evaluate(() => { const h = document.querySelector('.home-task'), b = h.getBoundingClientRect(), e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { ok: !!e && h.contains(e), on: e && e.className, over: document.querySelector('.act-body').scrollHeight - document.querySelector('.act-body').clientHeight }; });
      assert.ok(hit.ok, 'ev görevi düğmesinin üstüne başka bir şey binmemeli: ' + JSON.stringify(hit));
      assert.ok(hit.over <= 4, 'bitiş ekranı kaydırmasız sığmalı: ' + JSON.stringify(hit));
      await tap(wp, '.home-task'); await wp.waitForSelector('.task-modal', { timeout: 5000 });
      assert.match(await wp.locator('.task-modal').innerText(), /Evde deneyin/);
      assert.ok((await spoken(wp)).every(s => s.lang.startsWith('en')), 'ev görevi seslendirilmez');
      assert.deepEqual(wp.__errors, []);
    }, 'path');
    await wp.context().close();
    const kp = await openPage(browser, { save: { ...OLD_SAVE, settings: { ...OLD_SAVE.settings, durakAcik: false }, path: { ok: {} }, know: {} } });
    await step('seviye quiz\'i: konu başına 2–3 soru; bilinen konunun durakları açılır, bilinmeyeninki sırayla kalır; yanlışta ceza yok, bilinmeyen kelime tekrara yazılmaz', async () => {
      assert.equal(await kp.locator('.place-card').count(), 0, 'ana sayfada ayrı kart yok');
      await kp.dispatchEvent('#lvl', 'pointerdown', { button: 0, bubbles: true }); await kp.waitForSelector('.level-modal', { timeout: 8000 }); await kp.dispatchEvent('#lvl', 'pointerup', { bubbles: true });
      await kp.waitForTimeout(500); await kp.evaluate(() => document.querySelector('.kn-btns [data-act="lvquiz"]').click());
      // Hayvanlar: 2 doğru (biliyor). Öbür konularda hep yanlış: aynı sırada arka arkaya 2 konu bilinmeyince sonraki sıraya geçilir.
      const asked = [];
      for (let n = 0; n < 60; n++){
        await kp.waitForSelector('#field[data-want], .kn-sum, [data-act="knend"]', { timeout: 20000 });
        if (await kp.locator('.kn-sum').count()) break;
        if (await kp.locator('[data-act="knend"]').count()){ await kp.waitForTimeout(600); await kp.evaluate(() => { const e = document.querySelector('[data-act="knend"]'); if (e) e.click(); }); await kp.waitForTimeout(300); continue; }
        await kp.waitForTimeout(550);
        const want = await kp.$eval('#field', e => e.dataset.want); asked.push(want);
        if (asked.length > 2){
          await kp.evaluate(w => [...document.querySelectorAll('#field [data-key]')].find(b => b.dataset.key !== w).click(), want);
          await kp.waitForSelector('#field .hint-glow', { timeout: 5000 });
        }
        await tap(kp, `#field [data-key="${want}"]`);
        await kp.waitForFunction(w => { const f = document.querySelector('#field'); return !f || f.dataset.want !== w; }, want, { timeout: 20000 });
      }
      await waitFor(kp, '.kn-sum', 20000);
      assert.ok(/^animals:/.test(asked[0]) && /^animals:/.test(asked[1]) && /^(colors|shapes):/.test(asked[2]), 'konu sırası: ' + asked.join(','));
      const sum = await kp.locator('.kn-sum').innerText();
      assert.match(sum, /1 konuyu zaten biliyor/); assert.match(sum, /Hayvanlar[\s\S]*Biliyor/); assert.match(sum, /Öğrenecek/);
      await kp.screenshot({ path: path.join(SHOTS, 'knows-sum.png') });
      const sp = (await spoken(kp)).map(x => x.text).join(' | ');
      assert.match(sp, /Let's play!/); assert.match(sp, /Look!|Find it!/);
      const st = await store(kp);
      assert.equal(st.path.quiz.animals.ok, 1); assert.equal(st.path.quiz.colors.ok, 0); assert.ok(st.path.placed);
      assert.ok(!Object.keys(st.path.known || {}).length, 'konu kendiliğinden geçilmiş sayılmaz (ebeveyn isterse geçer)');
      assert.deepEqual(Object.keys(st.know).sort(), asked.slice(0, 2).sort(), 'yalnız ilk denemede bilinen kelimeler tekrara yazılır');
      assert.equal(Object.keys(st.path.ok).length, 0, 'durak bitmiş sayılmaz, ödül yok');
      await tap(kp, '.end-actions [data-act="exit"]'); await kp.waitForSelector('#groups');
      const lock = async g => { await kp.evaluate(g => window.__bubu.go('group', g), g); await kp.waitForSelector('#road .stop'); return kp.locator('#road .stop.locked').count(); };
      assert.equal(await lock('animals'), 0, 'bilinen konunun durakları açık'); assert.ok(await lock('colors') > 5, 'bilinmeyen konu sırayla açılır');
      assert.deepEqual(kp.__errors, []);
    }, 'path');
    await kp.context().close();
    const kp2 = await openPage(browser, { save: { ...OLD_SAVE, path: { ok: {}, placed: '2026-1-1', known: { greetings: 1, body: 1, play: 1 } } } });
    await step('"Neler biliyor?": bilinen konular atlanır, "Oyna" sıradaki bilinmeyen konuyu açar', async () => {
      const lbl = await kp2.locator('.play-big').getAttribute('aria-label');
      assert.match(lbl, /^Oyna: Evim/, lbl);
      assert.equal(await kp2.locator('.place-card').count(), 0);
      assert.deepEqual(kp2.__errors, []);
    }, 'path');
    await kp2.context().close();
    const sc = await openPage(browser, { save: { ...OLD_SAVE, stars: 0, path: { ok: {} }, know: {} } });
    await step('isimsiz sayaçlar: testte ağa hiç çıkmaz; deneme kipinde günlük olaylar ve konu açılışı sıraya yazılır, ebeveyn kapatınca durur', async () => {
      await sc.waitForTimeout(4600);
      assert.equal(sc.__requests.filter(u => /supabase\.co/.test(u)).length, 0, 'testte sayaç gönderilmez');
      assert.equal(await sc.evaluate(() => window.__bubu.sayac.sent.length), 0);
      await sc.evaluate(() => { localStorage.setItem('bubu-sayac-deneme', '1'); localStorage.removeItem('bubu-english-v1-sayac'); });
      await sc.reload(); await sc.waitForTimeout(4600);
      const flat = () => sc.evaluate(() => [].concat(...window.__bubu.sayac.sent).map(x => x.o + ':' + x.d));
      let ev = await flat();
      for (const want of ['yeni:web', 'gun:web', 'dil:tr', 'surum:web']) assert.ok(ev.includes(want), want + ' yok: ' + ev.join(','));
      assert.ok(!ev.some(x => /^donus:/.test(x)), 'ilk gün dönüş sayılmaz');
      await sc.evaluate(() => { window.__bubu.go('home'); window.__bubu.go('group', 'animals'); window.__bubu.sayac.gonder(); });
      ev = await flat();
      assert.ok(ev.includes('bolum:animals'), ev.join(','));
      const st = await sc.evaluate(() => JSON.parse(localStorage.getItem('bubu-english-v1-sayac')));
      assert.ok(st.ilk && st.gun && !('id' in st), 'cihazda yalnızca ilk gün ve son gün tutulur');
      await sc.reload(); await sc.waitForTimeout(4600);
      ev = await flat();
      assert.ok(!ev.some(x => /^(gun|yeni):/.test(x)), 'aynı gün ikinci açılış sayılmaz: ' + ev.join(','));
      // Çıkışta kalınan süre (aralık) ve çıkılan ekran; ilk gün ayrıca sayılır, 5 saniyeden kısa bakış sayılmaz.
      const git = async (ekran, bekle) => { const n = (await flat()).length; await sc.evaluate(ekran); await sc.waitForTimeout(bekle); await sc.evaluate(() => { const g = d => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => d }); document.dispatchEvent(new Event('visibilitychange')); }; g(true); g(false); }); return (await flat()).slice(n); };
      ev = await git(() => { window.__bubu.go('park', 'pop'); }, 5400);
      for (const want of ['sure:0-1dk', 'cikis:oyun-parki', 'cikis_yer:pop', 'ilk_sure:0-1dk', 'ilk_cikis:oyun-parki', 'ilk_cikis_yer:pop']) assert.ok(ev.includes(want), want + ' yok: ' + ev.join(','));
      ev = await git(() => { window.__bubu.go('home'); }, 300);
      assert.ok(!ev.some(x => /cikis|sure/.test(x)), 'kısa bakış sayılmaz: ' + ev.join(','));
      ev = await git(() => { const o = JSON.parse(localStorage.getItem('bubu-english-v1-sayac')); o.ilk = '2026-1-1'; localStorage.setItem('bubu-english-v1-sayac', JSON.stringify(o)); window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === 'greet1')); }, 5400);
      assert.ok(ev.includes('cikis:durak') && ev.includes('cikis_yer:greet1'), ev.join(','));
      assert.ok(!ev.some(x => /^ilk_/.test(x)), 'ilk günden sonra "ilk" sayılmaz: ' + ev.join(','));
      await sc.evaluate(() => window.__bubu.go('home'));
      await sc.evaluate(() => window.__bubu.settings()); await sc.waitForSelector('.settings-modal'); await sc.waitForTimeout(450);
      assert.match(await sc.locator('.settings-modal').innerText(), /İsimsiz kullanım sayıları/);
      await tap(sc, '[data-act="set"][data-k="stat"][data-v="false"]'); await sc.waitForTimeout(200);
      await tap(sc, '.settings-modal [data-act="close"]'); await sc.waitForTimeout(300);
      const n0 = await sc.evaluate(() => window.__bubu.sayac.sent.length);
      await sc.evaluate(() => { window.__bubu.go('home'); window.__bubu.go('group', 'colors'); window.__bubu.sayac.gonder(); });
      assert.deepEqual(await git(() => { window.__bubu.go('home'); }, 5400), [], 'kapalıyken çıkış da sayılmaz');
      assert.equal(await sc.evaluate(() => window.__bubu.sayac.sent.length), n0, 'kapalıyken hiçbir şey sıraya yazılmaz');
      assert.equal(sc.__requests.filter(u => /supabase\.co/.test(u)).length, 0);
      assert.deepEqual(sc.__errors, []);
    }, 'path');
    await sc.context().close();
    const fp = await openPage(browser, { save: { ...OLD_SAVE, pet: { kind: 'puppy', day: 2, step: 0, days: 1, v: 2 }, path: { ok: { animals1: 1, chant1: 1 } }, know: { 'animals:cat': { s: 3, n: 3 } } } });
    await step('çocuk profilleri: yeni çocuk sıfırdan başlar, geri dönünce ilk çocuğun ilerlemesi ve hayvanı durur', async () => {
      assert.equal(await fp.locator('.who').count(), 0, 'tek çocukta "kim oynuyor" düğmesi yok');
      await fp.evaluate(() => window.__bubu.settings()); await fp.waitForSelector('.settings-modal');
      await fp.waitForTimeout(450); // pencere açılış animasyonu bitsin (yükte dokunuş kayıyordu)
      await fp.fill('#prof-name', 'Fırat'); await tap(fp, '[data-act="profname"]'); await fp.waitForTimeout(300);
      await fp.fill('#prof-name', 'Elif'); await tap(fp, '[data-act="profadd"]'); await fp.waitForTimeout(500);
      let st = await store(fp);
      assert.ok(st, 'kayıt bulunamadı: ' + await fp.evaluate(() => Object.keys(localStorage).join(',') + ' modal:' + document.querySelectorAll('.modal').length));
      assert.equal(st.me, 'p2'); assert.deepEqual(st.profiles.map(q => q.name), ['Fırat', 'Elif']);
      assert.equal(Object.keys(st.path.ok || {}).length, 0); assert.ok(!st.pet.kind, 'yeni çocuğun hayvanı yok');
      await fp.screenshot({ path: path.join(SHOTS, 'profiles-settings.png') });
      await tap(fp, '.settings-modal [data-act="close"]'); await fp.waitForTimeout(300);
      assert.match(await fp.locator('#greet').innerText(), /Merhaba Elif!/);
      assert.match(await topicN(fp, 'animals'), /0\s*\/\s*16/);
      await tap(fp, '.who'); await fp.waitForSelector('.who-modal');
      await fp.screenshot({ path: path.join(SHOTS, 'profiles-who.png') });
      await tap(fp, '.who-card[data-id="p1"]'); await fp.waitForTimeout(500);
      st = await store(fp);
      assert.equal(st.me, 'p1'); assert.equal(st.pet.kind, 'puppy'); assert.equal(st.pet.days, 1); assert.ok(st.path.ok.animals1 && st.know['animals:cat']);
      assert.match(await topicN(fp, 'animals'), /2\s*\/\s*16/);
      await fp.waitForTimeout(700); await fp.reload(); await fp.waitForSelector('#groups');
      st = await store(fp); assert.equal(st.me, 'p1'); assert.equal(st.profiles.length, 2);
      assert.deepEqual(fp.__errors, []);
    }, 'path');
    await fp.context().close();
    const kc = await browser.newContext({ viewport: { width: 393, height: 749 }, hasTouch: true, serviceWorkers: 'block' }), kq = []; await kc.addInitScript(() => { window.__adsiz = true; });
    await step('premium kod: tek kullanımlık kod ayarların en altında; kod yazılmadan istek gitmez; sıfırlama üyeliği silmez; iPhone uygulamasında yoktur', async () => {
      const cevap = ['yok', 'kullanildi', null, 'tamam'];
      await kc.route(/nini_kod_kullan/, r => { kq.push(r.request().postDataJSON()); const d = cevap[kq.length - 1]; return d ? r.fulfill({ json: { durum: d } }) : r.abort(); });
      const kp = await kc.newPage(), errs = []; kp.on('pageerror', e => errs.push(e.message)); await kp.goto(PAGE); await kp.waitForSelector('#groups');
      const ac = async () => { await kp.evaluate(() => window.__bubu.settings()); await kp.waitForSelector('#prem-box'); await kp.waitForTimeout(450); };
      const dene = async (kod, re) => { await kp.fill('#prem-kod', kod); await tap(kp, '[data-act="premkod"]'); await kp.waitForFunction(() => !/Bakılıyor/.test(document.querySelector('#prem-box').textContent)); if (re) assert.match(await kp.textContent('#prem-msg'), re); };
      await ac(); assert.ok(await kp.evaluate(() => document.querySelector('#prem-box').nextElementSibling.matches('.modal-actions')), 'ayarların en altında');
      await dene('abc12', /10 haneli/); assert.equal(kq.length, 0, 'eksik kod sunucuya sorulmaz');
      assert.equal(await kp.evaluate(() => { const i = document.querySelector('#prem-kod'); i.value = 'şİıi12345ç6'; document.querySelector('[data-act="premkod"]').click(); return /11 hane/.test(document.querySelector('#prem-msg').textContent); }), true, 'Türkçe harfler kaybolmaz: Ş→S, İ→I');
      await dene('acdfh-23456', /Böyle bir kod yok/); assert.deepEqual(Object.keys(kq[0]).sort(), ['p_kod', 'p_makbuz']); assert.equal(kq[0].p_kod, 'ACDFH23456');
      await dene('ACDFH23457', /daha önce kullanılmış/); assert.equal(await kp.evaluate(() => window.__bubu.premium()), false);
      await dene('ACDFH23458', /bakılamadı/); await dene('ACDFH23458'); await kp.waitForSelector('.prem-on');
      assert.equal(kq[2].p_makbuz, kq[3].p_makbuz, 'bağlantı kopunca aynı makbuzla sorulur'); assert.notEqual(kq[1].p_makbuz, kq[2].p_makbuz);
      await tap(kp, '[data-act="reset"]'); await tap(kp, '[data-act="reset"]'); await kp.waitForTimeout(500); await kp.reload(); await kp.waitForSelector('#groups');
      assert.equal(await kp.evaluate(() => window.__bubu.premium()), true, 'sıfırlama ve yeniden açma üyeliği silmez');
      await ac(); assert.equal(await kp.locator('#prem-kod').count(), 0); assert.equal(kq.length, 4); assert.deepEqual(errs, []);
      const ip = await kc.newPage(); await ip.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} }; });
      await ip.goto(PAGE); await ip.waitForSelector('#groups'); await ip.evaluate(() => window.__bubu.settings()); await ip.waitForSelector('.settings-modal'); assert.equal(await ip.locator('#prem-box').count(), 0, 'iPhone uygulamasında kutu yok');
    }, 'path');
    await kc.close();
    const cp = await openPage(browser, { save: { ...OLD_SAVE, pet: { kind: 'kitten', day: 1, step: 0, days: 0, closet: ['clothes:hat', 'clothes:scarf'], items: ['🖼️', '🧸'] } } });
    await step('gardırop: kıyafet giydirilir ve kalır; oda: eşya dokunarak ve sürükleyerek taşınır', async () => {
      await tap(cp, '[data-act="pet"]'); await waitFor(cp, '.pet-scene.room'); await cp.waitForTimeout(600);
      assert.equal(await cp.locator('.room-tools .tool-round').count(), 2);
      await tap(cp, '[data-to="closet"]'); await waitFor(cp, '.field.closet'); await cp.waitForTimeout(600);
      await tap(cp, '.closet [data-key="clothes:hat"]'); await cp.waitForTimeout(300);
      await cp.screenshot({ path: path.join(SHOTS, 'pet-closet.png') });
      assert.equal(await cp.locator('#pet .wear-item').count(), 1);
      assert.deepEqual((await store(cp)).pet.style, ['clothes:hat']);
      assert.ok((await spoken(cp)).some(x => x.text === 'Hat!'));
      await tap(cp, '[data-act="petroom"]'); await waitFor(cp, '.room-tools'); await cp.waitForTimeout(600);
      assert.equal(await cp.locator('#pet .wear-item').count(), 1, 'odada da giyili kalmalı');
      await tap(cp, '[data-to="decor"]'); await waitFor(cp, '#droom'); await cp.waitForTimeout(600);
      const room = await cp.locator('#droom').boundingBox();
      await tap(cp, '.decor-btn[data-it="🧸"]');
      await cp.mouse.click(room.x + room.width * .5, room.y + room.height * .3);
      await cp.waitForTimeout(200);
      const a = await cp.locator('.decor-btn[data-it="🖼️"]').boundingBox();
      await cp.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await cp.mouse.down();
      for (let k = 1; k <= 8; k++) await cp.mouse.move(a.x + a.width / 2 - 12 * k, a.y + a.height / 2 + 14 * k);
      await cp.mouse.up(); await cp.waitForTimeout(200);
      await cp.screenshot({ path: path.join(SHOTS, 'pet-decor.png') });
      const pl = (await store(cp)).pet.place;
      assert.ok(Math.abs(pl['🧸'][0] - 50) <= 3 && Math.abs(pl['🧸'][1] - 30) <= 3, 'dokunarak taşıma: ' + JSON.stringify(pl));
      assert.ok(pl['🖼️'] && pl['🖼️'][1] > 20, 'sürükleyerek taşıma: ' + JSON.stringify(pl));
      const f = await fits(cp); assert.ok(f.bodyOverflow <= 2 && f.wide <= 0, JSON.stringify(f));
      assert.deepEqual(cp.__errors, []);
    }, 'path');
    await cp.context().close();
    const vp2 = await openPage(browser, { save: { ...OLD_SAVE, path: { done: 34 }, know: { 'animals:cat': { s: 0, n: 3 }, 'animals:dog': { s: 4, n: 4 }, 'colors:red': { s: 1, n: 2 }, 'fruits:apple': { s: 0, n: 2 }, 'food:milk': { s: 2, n: 2 } } } });
    await step('tekrar durağı zayıf kelimeleri sorar; hareketler durağı ("I can run.") oynanır', async () => {
      await tapStop(vp2, 'rv_animals');
      const asked = [];
      for (let n = 0; n < 12; n++){
        await vp2.waitForSelector('#field[data-kind], .stop-done', { timeout: 20000 });
        if (await vp2.locator('.stop-done').count()) break;
        await vp2.waitForTimeout(550);
        const want = await vp2.$eval('#field', e => e.dataset.want); asked.push(want);
        const full = await vp2.locator('.act-mid .slot.full').count();
        await tap(vp2, `#field [data-key="${want}"]`);
        await vp2.waitForFunction(k => document.querySelector('.stop-done') || document.querySelectorAll('.act-mid .slot.full').length > k, full, { timeout: 20000 });
      }
      await waitFor(vp2, '.stop-done', 20000);
      assert.ok(asked.includes('animals:cat') && !asked.includes('animals:dog'), 'grubun zayıf kelimeleri sorulmalı: ' + asked.join(','));
      assert.ok(asked.every(k => k.startsWith('animals:')), 'yalnızca grubun kelimeleri: ' + asked.join(','));
      assert.equal((await store(vp2)).path.done, 35);
      assert.ok((await spoken(vp2)).some(x => x.text === "Let's remember!"));
      await tap(vp2, '.end-actions [data-act="exit"]'); await vp2.waitForSelector('#road'); await vp2.waitForTimeout(300);
      await tapStop(vp2, 'actions1');
      await playLearnStop(vp2, { wrongFirst: true });
      const sp = (await spoken(vp2)).map(x => x.text).join(' | ');
      assert.match(sp, /I can (run|swim|dance|sing)\./); assert.match(sp, /Who can /);
      assert.doesNotMatch(sp, /That's a (run|swim|dance|sing)/);
      assert.deepEqual(vp2.__errors, []);
    }, 'path');
    await vp2.context().close();
    const sp3 = await openPage(browser, { viewport: { width: 375, height: 548 }, dark: true, save: { ...OLD_SAVE, path: { done: 2 } } });
    await step('375×548 koyu: durak ekranları sığar', async () => {
      await tapStop(sp3, 'animals1'); await waitFor(sp3, '.teach'); await sp3.waitForTimeout(600);
      let f = await fits(sp3); assert.ok(f.docOverflow <= 0 && f.bodyOverflow <= 2 && f.wide <= 0, 'öğret ' + JSON.stringify(f));
      await tap(sp3, '[data-act="exit"]'); await sp3.waitForSelector('#road');
      await tapStop(sp3, 'chant1'); await waitFor(sp3, '#chant'); await sp3.waitForTimeout(600);
      f = await fits(sp3); assert.ok(f.bodyOverflow <= 2 && f.wide <= 0, 'tekerleme ' + JSON.stringify(f));
      await sp3.screenshot({ path: path.join(SHOTS, 'path-chant-dark.png') });
      assert.deepEqual(sp3.__errors, []);
    }, 'path');
    await sp3.context().close();
  }

  console.log('Sayı yazma dersi 0–100');
  if (want('write')){
    const CLIPS_ON_DISK = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(PAGE)), 'audio', 'us.json'), 'utf8')).clips;
    // Sayı yazma dersi 0–100: ayrı bölüm; 4–6 ve 7–9 ana sayfasında görünür; bütün duraklar oynanır, sığar, her cümlenin klibi vardır.
    const WR_ALL = ['wn_lines', 'wn_123', 'wn_456', 'wn_789', 'wn_0_10', 'wn_rev10', 'wn_11_15', 'wn_16_20', 'wn_tens', 'wn_21_40', 'wn_41_60', 'wn_61_80', 'wn_81_100', 'wn_rev100'];
    for (const [vw, vh, ids, expect, age] of [
      [375, 667, WR_ALL.slice(0, 7), [/Let's get ready to write!/, /Draw a line down!/, /Draw a circle!/, /Watch me!/, /Your turn!/, /Write one!/, /Three apples!/, /How many\?/, /Zero!/, /The basket is empty!/, /Ten and three make thirteen!/, /Two, four, six, eight!/], '46'],
      [667, 320, WR_ALL.slice(7, 11), [/Ten, twenty, thirty, forty!/, /Ten tens make one hundred!/, /Write one hundred!/, /Five, ten, fifteen, twenty!/, /Twenty, nineteen, eighteen, seventeen!/], '79'],
      [320, 480, WR_ALL.slice(11), [/Sixty and eight make sixty-eight!/, /Twenty, eighteen, sixteen, fourteen!/, /Eighty and five make eighty-five!/], '46']]){
      const before = WR_ALL.slice(0, WR_ALL.indexOf(ids[0])).reduce((a, id) => { a[id] = 1; return a; }, {});
      const save = { ...OLD_SAVE, path: { ok: before } };
      if (age === '79') Object.assign(save, { profiles: [{ id: 'p1', name: 'Ece', icon: '🦊', age: '79' }], me: 'p1' });
      const wp = await openPage(browser, { viewport: { width: vw, height: vh }, save });
      await step(`${vw}×${vh} (${age === '79' ? '7–9' : '4–6'} yaş): sayı yazma dersi (${ids.join(', ')}) oynanır ve sığar`, async () => {
        await wp.waitForSelector('#groups');
        for (const id of ids){
          await tapStop(wp, id);
          await playLearnStop(wp, { wrongFirst: true, teach: 0, fitEach: true, shots: id === 'wn_123' || id === 'wn_tens' || id === 'wn_rev100' ? 'write-' + id : '' });
          const f = await fits(wp); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0 && f.docOverflow <= 0, `${id} bitiş ekranı: ` + JSON.stringify(f));
          await tap(wp, '.end-actions [data-act="exit"]'); await wp.waitForSelector('#road');
        }
        const st = await store(wp);
        assert.ok(ids.every(id => st.path.ok[id]), JSON.stringify(st.path.ok));
        const texts = (await spoken(wp)).map(x => x.text), sp = texts.join(' | ');
        for (const re of expect) assert.match(sp, re);
        assert.deepEqual([...new Set(texts)].filter(t => !CLIPS_ON_DISK[t]), [], 'yazma dersinde söylenen her cümlenin kayıtlı klibi olmalı');
        assert.ok(texts.every(t => !/[çğıöşüÇĞİÖŞÜ]/.test(t)), 'Türkçe konuşma yok');
        assert.deepEqual(wp.__errors, []);
      }, 'write');
      await wp.context().close();
    }
    // Yardım adım adım: bakarak yazmada (iz yok) çocuk takılırsa önce silik iz, sonra noktalar geri gelir; Nini kalemle yolu gösterir.
    {
      const hp = await openPage(browser, { save: { ...OLD_SAVE, path: { ok: { wn_lines: 1, wn_123: 1, wn_456: 1, wn_789: 1, wn_0_10: 1 } } } });
      await step('sayı yazma: bakarak yazmada takılınca yardım bir basamak geri gelir (6,5 sn sonra), yanlış çizgi cezasız', async () => {
        await tapStop(hp, 'wn_rev10');
        await hp.waitForSelector('#field[data-kind="write"]:not([data-busy])', { timeout: 20000 });
        assert.equal(await hp.$eval('#field', e => e.dataset.sup), '3');
        assert.equal(await hp.locator('#wr-top .wr-model').count(), 1, 'bakarak yazarken üstte örnek rakam');
        assert.equal(await hp.$eval('.tr-guide', e => getComputedStyle(e).opacity), '0', 'iz görünmez');
        await hp.waitForFunction(() => !window.__bubu.clip.cur && !document.querySelector('.tell.talking'), null, { timeout: 15000 });
        await hp.waitForTimeout(3000);
        assert.equal(await hp.$eval('#field', e => e.dataset.sup), '3', 'yardım hemen gelmez');
        await hp.waitForFunction(() => document.querySelector('#field').dataset.sup === '2', null, { timeout: 8000 });
        // yanlış yerde iki uzun çizgi: noktalar geri gelir, puan/ceza yok
        const box = await hp.$eval('#tr-svg', e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
        for (let k = 0; k < 2; k++){ await hp.mouse.move(box[0] + 4, box[1] + box[3] - 6); await hp.mouse.down(); for (let j = 1; j <= 12; j++) await hp.mouse.move(box[0] + 4 + j * 3, box[1] + box[3] - 6); await hp.mouse.up(); await hp.waitForTimeout(120); }
        assert.equal(await hp.$eval('#field', e => e.dataset.sup), '1', 'iki yanlış çizgiden sonra noktalar görünür');
        assert.equal(await hp.$eval('#field', e => +e.dataset.at), 0);
        assert.deepEqual(hp.__errors, []);
      }, 'write');
      await hp.context().close();
    }
    {
      const cp = await openPage(browser, { save: { ...OLD_SAVE, path: { ok: WR_ALL.slice(0, -1).reduce((a, id) => { a[id] = 1; return a; }, {}) } } });
      await step('sayı yazma: "How many?" sorusunda takılınca Nini onlukları onar, birlikleri birer sayar (6,5 sn sonra)', async () => {
        await tapStop(cp, 'wn_rev100');
        await cp.waitForSelector('#field[data-kind="wrpick"]', { timeout: 20000 });
        assert.equal(await cp.locator('#field .rod').count(), 2, '26: iki onluk çubuğu');
        assert.equal(await cp.locator('#field .cubes i').count(), 6, '26: altı birlik küpü');
        await cp.waitForFunction(() => window.__spoken.some(x => x.text === 'How many?'), null, { timeout: 20000 });
        await cp.waitForFunction(() => !window.__bubu.clip.cur && !document.querySelector('.tell.talking'), null, { timeout: 15000 });
        await clearSpoken(cp);
        await cp.waitForTimeout(3000);
        assert.deepEqual((await spoken(cp)).map(x => x.text), [], 'yardım hemen gelmez');
        await cp.waitForFunction(() => window.__spoken.some(x => x.text === 'Twenty-six!'), null, { timeout: 15000 });
        const t = (await spoken(cp)).map(x => x.text);
        assert.deepEqual(t.slice(0, 8), ['Ten!', 'Twenty!', 'Twenty-one!', 'Twenty-two!', 'Twenty-three!', 'Twenty-four!', 'Twenty-five!', 'Twenty-six!']);
        assert.equal(await cp.locator('#field .wr-ans').count(), 0, 'cevabı Nini vermez, çocuk seçer');
        assert.deepEqual(cp.__errors, []);
      }, 'write');
      await cp.context().close();
    }
  }

  console.log('Minik Dostum (evcil hayvan)');
  if (want('pet')){
    const pp = await openPage(browser, { save: { ...OLD_SAVE } });
    await step('hayvan seçilir, bütün gün oynanır (dokunarak), büyür ve kaydedilir', async () => {
      await tap(pp, '[data-act="pet"]');
      assert.equal(await pp.isVisible('.topbar'), false);
      await waitFor(pp, '#adopt'); await pp.waitForTimeout(800);
      await pp.screenshot({ path: path.join(SHOTS, 'pet-0-adopt.png') });
      await tap(pp, '.adopt-card[data-kind="kitten"]');
      const played = await playPetDay(pp, { mode: 'tap', shots: 'pet-light', wrongFirst: true });
      assert.equal(played.length, 5); assert.equal(played[0], 'breakfast'); assert.equal(played[4], 'sleep'); assert.equal(new Set(played).size, 5, 'bir günde aynı etkinlik iki kez gelmez: ' + played);
      const st = await store(pp);
      assert.equal(st.pet.kind, 'kitten'); assert.equal(st.pet.day, 2); assert.equal(st.pet.days, 1); assert.equal(st.pet.step, 0);
      assert.ok(await pp.$eval('#pet', e => e.classList.contains('stage-baby') && parseFloat(e.style.getPropertyValue('--grow')) > .78), 'bir günden sonra biraz büyümüş, hâlâ bebek olmalı');
      assert.equal(st.stars, OLD_SAVE.stars, 'hayvan yıldız/sandık ekonomisini değiştirmez');
      const sp = await spoken(pp);
      assert.ok(sp.length > 20 && sp.every(x => x.lang.startsWith('en')), 'yalnızca İngilizce konuşulmalı');
      assert.ok(sp.some(x => x.text === "Look! I'm bigger!"));
      assert.deepEqual(pp.__errors, []);
    }, 'pet');
    await step('ikinci gün sürükleyerek oynanır; yanlış yiyecekte ipucu, ceza yok', async () => {
      await tap(pp, '#acts [data-do="feed"]'); await waitFor(pp, '#bowl'); await pp.waitForTimeout(650);
      const wantKey = await pp.$eval('#field', e => e.dataset.want);
      const wrong = await pp.$$eval('#field .item[data-item]', (els, k) => els.find(x => x.dataset.key !== k).dataset.key, wantKey);
      await clearSpoken(pp);
      await drag(pp, `#field [data-key="${wrong}"]`, '#bowl'); await pp.waitForTimeout(1500);
      const sp = (await spoken(pp)).map(x => x.text).join(' | ');
      assert.match(sp, /No, thank you!/);
      assert.equal(await pp.$$eval('#field .item.gone', e => e.length), 0, 'yanlış yiyecek yenmemeli, yerine dönmeli');
      await tap(pp, '[data-act="petroom"]'); await waitFor(pp, '.pet-scene.room');
      // Geri oku: odadan Dostlar sayfasına, oradan ana sayfaya
      await tap(pp, '.act-bar [data-act="petback"]'); await waitFor(pp, '#adopt[data-mine="kitten"]'); await pp.waitForTimeout(800);
      await tap(pp, '.act-bar [data-act="exit"]'); await pp.waitForSelector('.feature, #road');
      assert.equal(await pp.isVisible('.topbar'), true);
      assert.match(await pp.textContent('[data-act="pet"] small'), /1 yaşında/);
      await tap(pp, '[data-act="pet"]');
      const played2 = await playPetDay(pp, { mode: 'drag', shots: 'pet-day2' });
      assert.equal(played2.length, 5); assert.equal(played2[0], 'dinner', 'ikinci gün öğün değişir'); assert.equal(played2[4], 'sleep');
      const st2 = await store(pp);
      assert.equal(st2.pet.days, 2); assert.equal(st2.pet.day, 3);
      assert.deepEqual(pp.__errors, []);
    }, 'pet');
    await pp.context().close();
    {
      const lp = await openPage(browser, { url: PAGE + '?petgercek=1', save: { ...OLD_SAVE, pet: { kind: 'puppy', day: 1, step: 5, days: 0, v: 3 } } });
      await step('bir dost bir günde en çok bir yaş alır: günü bitince uyur, başka dost seçilir', async () => {
        await tap(lp, '[data-act="pet"]'); await lp.waitForSelector('.pet-scene.bedroom'); await lp.waitForTimeout(500);
        assert.equal(await lp.locator('[data-act="morning"]').count(), 0, 'bugün güneş çıkmaz');
        await tap(lp, '#pals'); await waitFor(lp, '#adopt'); await lp.waitForTimeout(2500);
        assert.match(await lp.getAttribute('.adopt-card[data-kind="puppy"]', 'aria-label'), /1 yaşında, bebek, bugün uyudu/);
        assert.match(await lp.textContent('.adopt-card[data-kind="puppy"] .adopt-info'), /1 yaşında\s*Bebek/);
        // uyuyan dost kartta yatağındadır, gözü kapalıdır; uyanık dostun gözü açıktır
        const goz = k => lp.$eval(`.adopt-card[data-kind="${k}"]`, c => ({ yatak: !!c.querySelector('.nap-back') && !!c.querySelector('.nap-front'), acik: getComputedStyle(c.querySelector('.eyes-open')).display !== 'none', kapali: getComputedStyle(c.querySelector('.eyes-closed')).display !== 'none' }));
        assert.deepEqual(await goz('puppy'), { yatak: true, acik: false, kapali: true });
        assert.deepEqual(await goz('kitten'), { yatak: false, acik: true, kapali: false });
        await tap(lp, '.adopt-card[data-kind="kitten"]'); await waitFor(lp, '.pet-scene.room'); await lp.waitForTimeout(400);
        let pet = (await store(lp)).pet;
        assert.equal(pet.kind, 'kitten'); assert.equal(pet.day, 1); assert.equal(pet.pets.puppy.step, 5);
        // çıkıp yeniden girince uyuyan dost değil, seçim ekranı gelir
        await lp.evaluate(() => { const p = JSON.parse(localStorage.getItem('bubu-english-v1')); p.pet.step = 5; p.pet.nightOn = p.pet.pets.puppy.nightOn; localStorage.setItem('bubu-english-v1', JSON.stringify(p)); });
        await lp.reload(); await lp.waitForSelector('[data-act="pet"]');
        assert.equal(await lp.locator('.door-pet .nap').count(), 1, 'ana sayfada da yatağında uyur'); assert.match(await lp.textContent('[data-act="pet"] small'), /uyuyor/);
        await tap(lp, '[data-act="pet"]'); await waitFor(lp, '#adopt');
        // uyuyana dokununca ses çıkarmaz: "Hi!" yerine iyi geceler denir, odasında yatarak uyur
        await lp.waitForTimeout(1200); await tap(lp, '.adopt-card[data-kind="puppy"]'); await waitFor(lp, '.pet-scene.bedroom'); await lp.waitForTimeout(900);
        const uy = (await spoken(lp)).map(x => x.text).join(' | '); assert.match(uy, /Good night, Max!/); assert.doesNotMatch(uy, /Hi! I'm Max!/);
        assert.equal(await lp.locator('.bed-wrap.yatti .pet-box.sleeping').count(), 1); assert.equal(await lp.locator('.pet-box.sleeping .eyes-open').isVisible(), false);
        await tap(lp, '#pals'); await waitFor(lp, '#adopt'); await lp.waitForTimeout(1200); await tap(lp, '.adopt-card[data-kind="kitten"]'); await waitFor(lp, '.pet-scene.bedroom');
        // ertesi gün: güneş çıkar, dost büyür
        await lp.evaluate(() => { const p = JSON.parse(localStorage.getItem('bubu-english-v1')); p.pet.nightOn = 20200101; localStorage.setItem('bubu-english-v1', JSON.stringify(p)); });
        await lp.reload(); await lp.waitForSelector('[data-act="pet"]'); await tap(lp, '[data-act="pet"]'); await lp.waitForSelector('[data-act="morning"]'); await lp.waitForTimeout(6000);
        await tap(lp, '[data-act="morning"]'); await waitFor(lp, '.pet-scene.room');
        pet = (await store(lp)).pet; assert.equal(pet.days, 1); assert.equal(pet.step, 0);
        assert.deepEqual(lp.__errors, []);
      }, 'pet');
      await lp.context().close();
    }
    {
      const yas = { puppy: 4, kitten: 5, budgie: 10, duckling: 11, pony: 17, hamster: 18 }, pets = {};
      for (const k in yas) pets[k] = { day: yas[k] + 1, step: 0, days: yas[k], cnt: {}, pick: null, outfit: [], muddy: false, pj: false, style: [] };
      const yp = await openPage(browser, { save: { ...OLD_SAVE, pet: { kind: 'bunny', day: 41, step: 0, days: 40, v: 3, pets } } });
      await step('dost yaşları: 0–4 bebek, 5–10 çocuk, 11–17 genç, 18 ve üstü yetişkin; her yaşta biraz uzar', async () => {
        await tap(yp, '[data-act="pet"]'); await waitFor(yp, '.pet-scene.room'); await yp.waitForTimeout(500); await tap(yp, '.act-bar [data-act="petback"]'); await waitFor(yp, '#adopt'); await yp.waitForTimeout(500);
        const k = await yp.$$eval('.adopt-card', c => Object.fromEntries(c.map(e => [e.dataset.kind, e.querySelector('.ad-chip').textContent])));
        assert.deepEqual(k, { puppy: 'Bebek', kitten: 'Çocuk', bunny: 'Yetişkin', budgie: 'Çocuk', duckling: 'Genç', pony: 'Genç', hamster: 'Yetişkin' });
        const boy = await yp.$$eval('.adopt-card', c => Object.fromEntries(c.map(e => [e.dataset.kind, parseFloat(getComputedStyle(e).getPropertyValue('--ag'))])));
        const s = ['puppy', 'kitten', 'budgie', 'duckling', 'pony', 'hamster'].map(x => boy[x]); assert.deepEqual(s, s.slice().sort((a, b) => a - b)); assert.equal(boy.bunny, 1);
        assert.deepEqual(yp.__errors, []);
      }, 'pet');
      await yp.context().close();
    }
    {
      const rp = await openPage(browser, { save: { ...OLD_SAVE, pet: { kind: 'puppy', day: 3, step: 3, days: 2, v: 3 } } });
      await step('yarım kalan gün: uygulama yeniden açılınca adım geri sarılmaz', async () => {
        await tap(rp, '[data-act="pet"]'); await rp.waitForSelector('.pet-scene.room'); await rp.waitForTimeout(600);
        assert.equal(await rp.locator('.steps .step.done').count(), 3, 'üç adım bitmiş görünmeli');
        assert.equal(await rp.locator('.steps .step').count(), 5);
        assert.deepEqual(rp.__errors, []);
      }, 'pet');
      await rp.context().close();
    }
    for (const [w, h, day, kind] of [[375, 548, 3, 'hamster'], [667, 320, 4, 'budgie'], [667, 320, 2, 'pony'], [320, 568, 1, 'duckling'], [390, 844, 5, 'puppy'], [667, 320, 6, 'bunny'], [320, 568, 5, 'kitten'], [390, 844, 7, 'puppy'], [390, 844, 8, 'kitten'], [390, 844, 10, 'bunny'], [390, 844, 11, 'pony'], [390, 844, 13, 'hamster'], [390, 844, 14, 'budgie']]){
      const dp = await openPage(browser, { viewport: { width: w, height: h }, save: { ...OLD_SAVE, pet: { kind, day, step: 0, days: 1, v: 2 } } });
      await step(`${w}×${h}: ${day}. günün bütün ekranları sığar (${kind})`, async () => {
        await tap(dp, '[data-act="pet"]');
        const played = await playPetDay(dp, { mode: 'tap', shots: `pet-d${day}-${w}x${h}` });
        assert.equal(played.length, 5);
        assert.deepEqual(dp.__errors, []);
      }, 'pet');
      await dp.context().close();
    }
    for (const [w, h, kind, name] of [[375, 548, 'budgie', 'Kiwi'], [667, 320, 'hamster', 'Nibbles'], [320, 460, 'pony', 'Star'], [390, 844, 'duckling', 'Sunny']]){
      const ap = await openPage(browser, { viewport: { width: w, height: h }, save: { ...OLD_SAVE } });
      await step(`${w}×${h}: sahiplenme ekranında yedi hayvan da görünür; ${kind} seçilir`, async () => {
        await tap(ap, '[data-act="pet"]'); await waitFor(ap, '#adopt'); await ap.waitForTimeout(900);
        const cards = await ap.$$eval('#adopt .adopt-card', els => els.map(e => { const r = e.getBoundingClientRect(), b = e.querySelector('b').getBoundingClientRect();
          return { kind: e.dataset.kind, in: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, w: Math.round(r.width), h: Math.round(r.height), label: b.left >= r.left - 1 && b.right <= r.right + 1 }; }));
        assert.deepEqual(cards.map(c => c.kind).sort(), ['budgie', 'bunny', 'duckling', 'hamster', 'kitten', 'pony', 'puppy']);
        assert.ok(cards.every(c => c.in), 'ekran dışında kart var: ' + JSON.stringify(cards.filter(c => !c.in)));
        assert.ok(cards.every(c => c.label), 'yazısı karttan taşan hayvan var: ' + JSON.stringify(cards.filter(c => !c.label)));
        assert.ok(Math.min(...cards.map(c => Math.min(c.w, c.h))) >= 56, 'kart çok küçük: ' + JSON.stringify(cards.map(c => [c.w, c.h])));
        const f = await fits(ap); assert.ok(f.docOverflow <= 0 && f.wide <= 0, 'sahiplenme ' + JSON.stringify(f));
        await ap.screenshot({ path: path.join(SHOTS, `pet-adopt-${w}x${h}.png`) });
        await clearSpoken(ap);
        await tap(ap, `.adopt-card[data-kind="${kind}"]`); await waitFor(ap, '.pet-scene.room'); await ap.waitForTimeout(500);
        assert.ok((await spoken(ap)).some(x => x.text === `Hi! I'm ${name}!`), 'hayvan kendini tanıtmalı');
        assert.equal((await store(ap)).pet.kind, kind);
        assert.equal(await ap.$eval('#pet', e => e.dataset.kind), kind, 'seçilen tür çizilmeli');
        const btns = await ap.$$eval('#acts .pet-do', els => els.map(e => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), in: r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 }; }));
        assert.equal(btns.length, 4, 'odada dört seçenek olmalı');
        assert.ok(btns.every(x => x.in && Math.min(x.w, x.h) >= 50), 'oda düğmeleri: ' + JSON.stringify(btns));
        await ap.screenshot({ path: path.join(SHOTS, `pet-room-new-${w}x${h}.png`) });
        assert.deepEqual(ap.__errors, []);
      }, 'pet');
      await ap.context().close();
    }
    for (const [w, h, dark] of [[375, 548, false], [667, 320, true]]){
      const PET0 = { kind: 'puppy', day: 3, step: 4, days: 2, v: 3, treats: 2, items: ['🧸', '🪴'], closet: ['clothes:hat', 'clothes:cap'], style: ['clothes:hat'] };
      const wp = await openPage(browser, { viewport: { width: w, height: h }, dark, save: { ...OLD_SAVE, pet: { ...PET0 } } });
      await step(`${w}×${h}${dark ? ' koyu' : ''}: odadaki "dostlarım" düğmesi yedi hayvanı yeniden gösterir; yalnızca hayvan değişir, kazanılanlar kalır`, async () => {
        const kept = p => JSON.stringify(['day', 'step', 'days', 'treats', 'items', 'closet', 'style'].map(k => p[k]));
        const pick = async () => { await tap(wp, '#pals'); await waitFor(wp, '#adopt[data-mine]'); await wp.waitForTimeout(700); };
        await tap(wp, '[data-act="pet"]'); await waitFor(wp, '.pet-scene.room'); await wp.waitForTimeout(600);
        const stepWas = await wp.$eval('#acts', e => e.dataset.step);
        const pb = await wp.$eval('#pals', e => { const r = e.getBoundingClientRect(), s = e.closest('.act-bar').getBoundingClientRect();
          const hit = sel => [...document.querySelectorAll(sel)].some(o => { const q = o.getBoundingClientRect(); return q.width && !(q.left >= r.right || q.right <= r.left || q.top >= r.bottom || q.bottom <= r.top); });
          return { size: Math.round(Math.min(r.width, r.height)), inside: r.left >= s.left && r.right <= s.right && r.top >= s.top && r.bottom <= s.bottom, onTools: hit('.act-bar .act-btn:not(#pals), .act-bar .steps, .room-tools .tool-round, #treat') }; });
        assert.ok(pb.size >= 50 && pb.inside && !pb.onTools, '"dostlarım" düğmesi: ' + JSON.stringify(pb));
        // 1) Seçim ekranı: yedi hayvan, şimdiki dost işaretli; geri düğmesi hiçbir şeyi değiştirmeden ana sayfaya döner; odadaki geri düğmesi de bu ekranı açar.
        await pick();
        await waitFor(wp, '#adopt .adopt-card.lit', 8000);                 // tanıtılan kart yerinde büyür; sıradan çıkıp ötekilerin üstüne binmez
        const lit = await wp.$$eval('#adopt .adopt-card', els => { const ws = els.map(e => e.offsetWidth); return { min: Math.min(...ws), max: Math.max(...ws), pos: els.map(e => getComputedStyle(e).position) }; });
        assert.ok(lit.max - lit.min <= 2 && lit.pos.every(p => p === 'relative'), 'tanıtılan kart yerinden çıkmamalı: ' + JSON.stringify(lit));
        const cards = await wp.$$eval('#adopt .adopt-card', els => els.map(e => { const r = e.getBoundingClientRect(); return { kind: e.dataset.kind, mine: e.classList.contains('mine'), in: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 }; }));
        assert.equal(cards.length, 7); assert.ok(cards.every(c => c.in), 'ekran dışında kart var');
        assert.deepEqual(cards.filter(c => c.mine).map(c => c.kind), ['puppy'], 'şimdiki dost işaretli olmalı');
        const f = await fits(wp); assert.ok(f.docOverflow <= 0 && f.wide <= 0, 'seçim ' + JSON.stringify(f));
        await wp.screenshot({ path: path.join(SHOTS, `pet-switch-${w}x${h}${dark ? '-dark' : ''}.png`) });
        await tap(wp, '.act-bar [data-act="exit"]'); await wp.waitForSelector('[data-act="pet"]'); await wp.waitForTimeout(500);
        await tap(wp, '[data-act="pet"]'); await waitFor(wp, '.pet-scene.room'); await wp.waitForTimeout(700);
        assert.equal(await wp.locator('.act-bar [data-act="exit"]').count(), 0, 'odadan geri ana sayfaya değil, Dostlar’a gitmeli');
        await tap(wp, '.act-bar [data-act="petback"]'); await waitFor(wp, '#adopt[data-mine="puppy"]'); await wp.waitForTimeout(800);
        await tap(wp, '.adopt-card.mine'); await waitFor(wp, '.pet-scene.room'); await wp.waitForTimeout(700);
        assert.equal((await store(wp)).pet.kind, 'puppy');
        // 2) Aynı dosta dokunmak: hiçbir şey değişmez.
        await pick(); await clearSpoken(wp);
        await tap(wp, '.adopt-card.mine'); await waitFor(wp, '.pet-scene.room'); await wp.waitForTimeout(700);
        let pet = (await store(wp)).pet, said = (await spoken(wp)).map(x => x.text);
        assert.equal(pet.kind, 'puppy'); assert.equal(kept(pet), kept(PET0));
        assert.ok(said.includes("Hi! I'm Max!") && !said.includes("Let's be friends!"), 'aynı dost: ' + said.join(' | '));
        // 3) Başka dost: kendi 1. gününden başlar; mama, eşyalar, kıyafetler ortaktır. Önceki dostun günü saklanır.
        await pick(); await clearSpoken(wp);
        await tap(wp, '.adopt-card[data-kind="pony"]'); await waitFor(wp, '.pet-scene.room'); await wp.waitForTimeout(500);
        pet = (await store(wp)).pet; said = (await spoken(wp)).map(x => x.text);
        assert.equal(pet.kind, 'pony'); assert.equal(pet.name, 'Star');
        assert.equal(pet.day, 1); assert.equal(pet.step, 0); assert.equal(pet.days, 0);
        assert.equal(pet.treats, PET0.treats); assert.deepEqual(pet.items, PET0.items); assert.deepEqual(pet.closet, PET0.closet);
        assert.equal(pet.pets.puppy.day, PET0.day); assert.equal(pet.pets.puppy.days, PET0.days);
        assert.ok(said.includes("Hi! I'm Star!") && said.includes("Let's be friends!"), 'yeni dost: ' + said.join(' | '));
        assert.equal(await wp.$eval('#pet', e => e.dataset.kind), 'pony', 'yeni tür çizilmeli');
        assert.ok(await wp.$eval('#pet', e => e.classList.contains('stage-baby')), 'yeni dost bebek başlar');
        assert.equal((await wp.textContent('#treat-n')).trim(), '2');
        // 4) Eski dosta dönüş: kaldığı günden ve adımdan sürer.
        await pick();
        assert.match(await wp.textContent('.adopt-card[data-kind="puppy"] .adopt-info'), /gün|yaşında/);
        await tap(wp, '.adopt-card[data-kind="puppy"]'); await waitFor(wp, '.pet-scene.room'); await wp.waitForTimeout(500);
        pet = (await store(wp)).pet;
        assert.equal(pet.kind, 'puppy'); assert.equal(kept(pet), kept(PET0), 'eski dost kaldığı yerden sürmeli');
        assert.equal(await wp.$eval('#acts', e => e.dataset.step), stepWas, 'gün kaldığı adımdan sürmeli');
        assert.equal(pet.pets.pony.day, 1);
        assert.deepEqual(wp.__errors, []);
      }, 'pet');
      await wp.context().close();
    }
    const mp0 = await openPage(browser, { save: { ...OLD_SAVE, pet: { kind: 'kitten', day: 2, step: 4, days: 1 } } });
    await step('eski kayıt: 6 adımlı gün 5 adımlı güne taşınır, oda açılır', async () => {
      await tap(mp0, '[data-act="pet"]'); await mp0.waitForSelector('#acts[data-now], #acts.pet-choose');
      await mp0.waitForTimeout(500);
      assert.equal(await mp0.locator('.steps .step').count(), 5);
      assert.equal(await mp0.locator('.steps .step.done').count(), 3, 'eski 4. adım yeni günde 3. adıma denk gelir');
      assert.deepEqual(mp0.__errors, []);
    }, 'pet');
    await mp0.context().close();
    for (const [w, h, dark] of [[375, 548, false], [375, 548, true], [667, 320, false]]){
      const sp2 = await openPage(browser, { viewport: { width: w, height: h }, dark, save: { ...OLD_SAVE, pet: { kind: 'bunny', day: 6, step: 0, days: 5, v: 3 } } });
      await step(`${w}×${h}${dark ? ' koyu' : ''}: hayvan odası ve mutfak sığar`, async () => {
        await tap(sp2, '[data-act="pet"]'); await waitFor(sp2, '.pet-scene.room'); await sp2.waitForTimeout(600);
        let f = await fits(sp2); assert.ok(f.docOverflow <= 0 && f.bodyOverflow <= 2 && f.wide <= 0, 'oda ' + JSON.stringify(f));
        await sp2.screenshot({ path: path.join(SHOTS, `pet-room-${w}x${h}${dark ? '-dark' : ''}.png`) });
        await tap(sp2, '#acts [data-do="feed"]'); await waitFor(sp2, '#bowl'); await sp2.waitForTimeout(600);
        f = await fits(sp2); assert.ok(f.bodyOverflow <= 2 && f.wide <= 0, 'mutfak ' + JSON.stringify(f));
        const sizes = await sp2.$$eval('#field .item, .act-btn, #bowl', els => els.map(e => Math.round(Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height))));
        assert.ok(Math.min(...sizes) >= 50, 'hedef çok küçük: ' + Math.min(...sizes));
        await sp2.screenshot({ path: path.join(SHOTS, `pet-kitchen-${w}x${h}${dark ? '-dark' : ''}.png`) });
        assert.deepEqual(sp2.__errors, []);
      }, 'pet');
      await sp2.context().close();
    }
  }

  console.log('Telefon ekranları (açık / koyu), sığma kontrolü');
  if (want('screens')) {
    // Nini çizimi, dokunma tepkisi, ekran geçişleri, ödül anı
    {
      const dp = await openPage(browser, { save: { ...OLD_SAVE, path: { ok: { dino1: 1, q_dino: 1, rv_dino: 1 }, done: 3 }, words: { ...(OLD_SAVE.words || {}), 'dino:T-rex': { n: 3, ok: 3 }, 'dino:fossil': { n: 1, ok: 0 } } } });
      await step('kaldırılan Dinozorlar konusu: eski kayıtta izi olsa da uygulama açılır, konu görünmez', async () => {
        await dp.waitForSelector('#groups .gcard');
        assert.equal(await dp.locator('.gcard[data-g="dino"]').count(), 0);
        assert.equal(await dp.evaluate(() => /dinozor/i.test(document.querySelector('#groups').textContent)), false);
        await tap(dp, '.gcard[data-g="space"]'); await dp.waitForSelector('.group-head');
        assert.deepEqual(dp.__errors, []);
      });
      await dp.context().close();
    }
    const np = await openPage(browser);
    await step('Nini: her yerde aynı çizim; düşünür, sevinir, esner', async () => {
      const a = await np.evaluate(() => ({ nini: document.querySelectorAll('.owl.nini.wcn').length, emo: document.querySelectorAll('.owl.emo').length, defs: !document.querySelector('svg.owl.nini'), sb: document.querySelectorAll('.sb-a .sb-nini').length,
        old: [...document.querySelectorAll('.sb-i,.emo')].filter(e => e.textContent.trim() === '🦉' && !e.querySelector('svg')).length }));
      assert.ok(a.nini >= 2 && a.defs, JSON.stringify(a)); assert.equal(a.emo, 0); assert.equal(a.old, 0, 'eski baykuş resmi kaldı'); assert.ok(a.sb >= 1, 'hikâye kapağında Nini yok');
      for (const st of ['cheer', 'think', 'yawn']){
        const names = await np.evaluate(st => { const o = document.querySelector('.owl-btn .owl'); window.__bubu.niniDo(o, st); return o.getAnimations({ subtree: true }).map(x => x.animationName).join(' '); }, st);
        assert.match(names, { cheer: /wcn-jump.*wcn-on|wcn-on.*wcn-jump|wcn-off.*wcn-on/, think: /wcn-tilt|wcn-q/, yawn: /wcn-drowse/ }[st], st + ': ' + names);
      }
      assert.equal(await np.evaluate(() => document.querySelector('.owl-btn .owl').getAttribute('class').split(' ').filter(c => ['cheer', 'think', 'yawn'].includes(c)).join()), 'yawn', 'durumlar üst üste binmemeli');
    });
    await step('dokunma tepkisi ve ekran geçişleri: ileri sağdan, geri soldan, etkinlik açılarak; yana taşma yok', async () => {
      const bb = await (await np.$('.gcard')).boundingBox();
      await np.touchscreen.tap(bb.x + 30, bb.y + 30); await np.waitForTimeout(60);
      const a = await np.evaluate(() => ({ ring: !!document.querySelector('.tap-ring'), nav: document.querySelector('#app').dataset.nav, sw: document.documentElement.scrollWidth, w: innerWidth, an: getComputedStyle(document.querySelector('#app > *')).animationName }));
      assert.ok(a.ring, 'dokunma halkası yok'); assert.equal(a.nav, 'fwd'); assert.equal(a.an, 'nav-fwd'); assert.ok(a.sw <= a.w, 'geçişte yana taşma: ' + a.sw);
      await np.waitForTimeout(600);
      assert.equal(await np.evaluate(() => document.querySelectorAll('.tap-ring').length), 0, 'halka kalmamalı');
      await np.evaluate(() => window.__bubu.go('home'));
      assert.equal(await np.evaluate(() => document.querySelector('#app').dataset.nav), 'back');
      await tapStop(np, 'picnic'); await np.waitForTimeout(200);
      const b = await np.evaluate(() => ({ nav: document.querySelector('#app').dataset.nav, sw: document.documentElement.scrollWidth, w: innerWidth }));
      assert.equal(b.nav, 'open'); assert.ok(b.sw <= b.w);
    });
    await step('ödül anı: Nini zıplayıp kutlar, dokunmayı engellemez, kendiliğinden gider', async () => {
      await np.evaluate(() => window.__bubu.party()); await np.waitForTimeout(500);
      const a = await np.evaluate(() => { const p = document.querySelector('.party'); return p && { pe: getComputedStyle(p).pointerEvents, owl: !!p.querySelector('.nini.wcn'), stars: p.querySelectorAll('.party-star').length, hid: p.getAttribute('aria-hidden') }; });
      assert.deepEqual(a, { pe: 'none', owl: true, stars: 5, hid: 'true' });
      await np.waitForTimeout(2300);
      assert.equal(await np.evaluate(() => document.querySelectorAll('.party').length), 0);
      assert.deepEqual(np.__errors, []);
    });
    await np.context().close();
    const rp2 = await openPage(browser, { reducedMotion: true });
    await step('hareketi azalt: halka, kutlama ve kayma yok', async () => {
      const bb = await (await rp2.$('.gcard')).boundingBox();
      await rp2.evaluate(() => window.__bubu.party());
      await rp2.touchscreen.tap(bb.x + 30, bb.y + 30); await rp2.waitForTimeout(60);
      const a = await rp2.evaluate(() => ({ ring: document.querySelectorAll('.tap-ring').length, party: document.querySelectorAll('.party').length, an: getComputedStyle(document.querySelector('#app > *')).animationName, owl: document.querySelector('.nini.wcn .w-b') ? getComputedStyle(document.querySelector('.nini.wcn .w-b')).animationName : '' }));
      assert.deepEqual(a, { ring: 0, party: 0, an: 'none', owl: 'none' });
    });
    await rp2.context().close();
  }
  if (want('screens')) {
  const VIEWS = [[375, 548, 'iphone-safari', 1], [360, 560, 'android', 0], [390, 664, 'iphone-se3', 0], [390, 844, 'iphone-pro', 1], [320, 460, 'tiny', 0], [667, 320, 'landscape', 1], [740, 360, 'landscape-wide', 0]];
  for (const [w, h, label, both] of VIEWS){
    for (const dark of (both ? [false, true] : [false])){
      const tag = `${label}-${dark ? 'dark' : 'light'}`;
      const p = await openPage(browser, { viewport: { width: w, height: h }, dark, save: { ...OLD_SAVE, story: { picnic: { plays: 1, stickers: ['story:sunflower'] } }, market: { visits: 1, bought: {} } } });
      await step(`${tag}: hikâye ve market ekranları kaydırmasız sığar`, async () => {
        await tapStop(p, 'picnic'); await p.waitForTimeout(600);
        const allow = label === 'tiny' ? 400 : 2;
        let f = await fits(p); assert.ok(f.docOverflow <= 0 && f.bodyOverflow <= allow && f.wide <= 0, 'intro ' + JSON.stringify(f));
        await tap(p, '.next-btn'); await nextVisible(p); await waitFor(p, '#field'); await p.waitForTimeout(700);
        f = await fits(p); assert.ok(f.bodyOverflow <= allow && f.wide <= 0, 'apple ' + JSON.stringify(f));
        await p.screenshot({ path: path.join(SHOTS, `${tag}-apple.png`) });
        await tap(p, '#field [data-key="fruits:apple"]'); await tap(p, '#basket');
        await nextVisible(p); await waitFor(p, '#blankets'); await p.waitForTimeout(500);
        f = await fits(p); assert.ok(f.bodyOverflow <= allow, 'red ' + JSON.stringify(f));
        await tap(p, '[data-act="exit"]'); await p.waitForSelector('.feature, #road');
        await tapStop(p, 'market');
        await p.waitForFunction(() => document.querySelectorAll('#shelf .item.waiting').length === 0, null, { timeout: 20000 });
        await p.waitForTimeout(400);
        f = await fits(p); assert.ok(f.bodyOverflow <= allow && f.wide <= 0, 'market ' + JSON.stringify(f));
        const shelfItems = await p.$$eval('#shelf .item', els => els.map(e => Math.round(e.getBoundingClientRect().width)));
        assert.ok(Math.min(...shelfItems) >= (label === 'tiny' ? 72 : 72), 'raf öğesi küçük: ' + Math.min(...shelfItems));
        await p.screenshot({ path: path.join(SHOTS, `${tag}-market.png`) });
        const sizes = await p.$$eval('#shelf .item, .act-btn, #basket', els => els.map(e => Math.round(Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height))));
        assert.ok(Math.min(...sizes) >= (56), 'dokunma hedefi çok küçük: ' + Math.min(...sizes));
        assert.deepEqual(p.__errors, []);
      });
      await p.context().close();
    }
  }

  }
  if (want('screens')){
    const overlap = (a, b) => a && b && !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
    const mp = await openPage(browser, { viewport: { width: 375, height: 548 }, save: { ...OLD_SAVE, market: { visits: 2, bought: {} } } });
    await step('375×548 market bitişi: düğmeler sepeti örtmez, hepsi ekranda', async () => {
      await tapStop(mp, 'market');
      for (let r = 0; r < 4; r++){
        await mp.waitForSelector('#mk[data-turn="child"]', { timeout: 20000 }); await mp.waitForTimeout(450);
        const key = await mp.$eval('#shelf', e => e.dataset.want);
        await tap(mp, `#shelf [data-key="${key}"]`); await tap(mp, '#basket');
        await mp.waitForFunction(n => document.querySelectorAll('#slots .slot.full').length >= n, r + 1, { timeout: 8000 });
      }
      await waitFor(mp, '.full-basket', 15000); await mp.waitForTimeout(500);
      await mp.screenshot({ path: path.join(SHOTS, 'end-market-375x548.png') });
      const basket = await mp.locator('.fb-basket').boundingBox();
      for (const btn of await mp.locator('.end-actions .big-round').all()){
        const bb = await btn.boundingBox();
        assert.ok(!overlap(bb, basket), 'düğme sepeti örtüyor');
        assert.ok(bb.y + bb.height <= 548, 'düğme ekran dışında');
      }
      assert.deepEqual(mp.__errors, []);
    });
    await mp.context().close();
    const sp = await openPage(browser, { viewport: { width: 667, height: 320 }, save: { ...OLD_SAVE, story: { picnic: { plays: 3, stickers: [] } } } });
    await step('667×320 yatay: çıkartma seçince bitiş düğmeleri görünür, balonu örtmez', async () => {
      await playStory(sp, { mode: 'tap', wrong: false });
      await sp.waitForSelector('.end-actions'); await sp.waitForTimeout(400);
      await sp.screenshot({ path: path.join(SHOTS, 'end-sticker-667x320.png') });
      const bubble = await sp.locator('.tell-bubble').boundingBox();
      const btns = await sp.locator('.end-actions .big-act').all();
      assert.ok(btns.length >= 2);
      for (const b of btns){
        const bb = await b.boundingBox();
        assert.ok(bb.y + bb.height <= 320 && bb.x + bb.width <= 667, 'düğme ekran dışında: ' + JSON.stringify(bb));
        assert.ok(!overlap(bb, bubble), 'düğme balonu örtüyor');
      }
      assert.deepEqual(sp.__errors, []);
    });
    await sp.context().close();
  }
  console.log('Ses durumları: Türkçe ses yok / bulutta, bulut İngilizce');
  if (want('notr'))
  for (const tr of ['none', 'remote']){
    const p = await openPage(browser, { tr });
    await step(`Türkçe ses ${tr}: yalnızca İngilizce konuşulur, hikâye tamamlanır`, async () => {
      await playStory(p, { mode: 'tap', wrong: true });
      const sp = await spoken(p);
      assert.ok(sp.length > 0);
      assert.ok(sp.every(s => s.lang.startsWith('en')), 'Türkçe metin İngilizce sesle okunmamalı / bulut sesi kullanılmamalı');
      await p.waitForSelector('.end-actions');
      assert.deepEqual(p.__errors, []);
    });
    await p.context().close();
  }

  if (want('notr')){
    const op = await openPage(browser, { save: { ...OLD_SAVE, settings: { ...OLD_SAVE.settings, onlineVoice: true } } });
    await step('eski kayıtta çevrim içi ses açık olsa da cihazın sesi hiç kullanılmaz; ayarlarda satırı yok', async () => {
      await tapStop(op, 'picnic'); await op.waitForTimeout(800);
      assert.ok((await spoken(op)).length > 0);
      assert.deepEqual(await op.evaluate(() => window.__cihaz), []);
      await op.evaluate(() => { window.__bubu.go('home'); document.querySelector('#gear').click(); }); await op.waitForSelector('.settings-modal');
      const t = await op.textContent('.settings-modal');
      assert.ok(!/Çevrim içi ses|cihaz/i.test(t), 'ayarda cihaz sesi yazısı kalmamalı'); assert.match(t, /kendi kayıtlarımız/);
      assert.deepEqual(op.__errors, []);
    });
    await op.context().close();
  }

  console.log('Kayıtlı doğal ses (http üzerinden)');
  if (want('voice') && fs.existsSync(path.join(here, '..', 'audio', 'us.json'))){
    const root = path.join(here, '..');
    const types = TYPES;
    const srv = http.createServer((q, r) => {
      const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); r.end(); return; }
      r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${srv.address().port}/index.html`;
    for (const acc of ['us']){            // İngiliz aksanı şimdilik kapalı (UK_ENABLED)
      const vp = await openPage(browser, { url, save: { ...OLD_SAVE, settings: { ...OLD_SAVE.settings, accent: acc } } });
      await vp.addInitScript(() => { window.__clipStarts = 0; const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function(){ window.__clipStarts++; return st.apply(this, arguments); }; });
      await vp.reload(); await vp.waitForTimeout(500);
      await step(`${acc}: hikâye, market ve hayvanın günü yalnızca kayıtlı kliplerle konuşur`, async () => {
        await vp.waitForFunction(() => window.__bubu.clip.man, null, { timeout: 8000 });
        await playStory(vp, { mode: 'tap', wrong: true });
        await vp.waitForSelector('.end-actions');
        await tap(vp, '.end-actions [data-act="exit"]'); await vp.waitForSelector('.feature, #road');
        await tapStop(vp, 'market');
        for (let r = 0; r < 4; r++){
          await vp.waitForSelector('#mk[data-turn="child"]', { timeout: 40000 }); await vp.waitForTimeout(500);
          const key = await vp.$eval('#shelf', e => e.dataset.want);
          if (r === 0){ const wr = await vp.$$eval('#shelf .item[data-item]', (els, k) => els.find(e => e.dataset.key !== k).dataset.key, key); await tap(vp, `#shelf [data-key="${wr}"]`); await tap(vp, '#basket'); await vp.waitForTimeout(4000); }
          await tap(vp, `#shelf [data-key="${key}"]`); await tap(vp, '#basket');
          await vp.waitForFunction(n => document.querySelectorAll('#slots .slot.full').length >= n, r + 1, { timeout: 8000 });
        }
        await waitFor(vp, '.full-basket', 20000); await vp.waitForTimeout(6000);
        await tap(vp, '.end-actions [data-act="exit"]'); await vp.waitForSelector('.feature, #road');
        const r = await vp.evaluate(() => ({ starts: window.__clipStarts, miss: window.__bubu.clip.miss, tts: window.__spoken.map(x => x.text) }));
        assert.ok(r.starts > 40, 'klip çalınmadı: ' + r.starts);
        assert.deepEqual(r.miss, [], 'klibi olmayan cümleler');
        assert.deepEqual(r.tts, [], 'cihaz sesine düşen cümleler');
        assert.deepEqual(vp.__errors, []);
      });
      await vp.context().close();
    }
    // iPhone uygulamasının kabuğu .mp3 dosyalarını durum kodu olmadan (0, ok: false) verir (1.2.0–1.3.0'da Nini iPhone'da hiç konuşmuyordu).
    // "olu": sistem ilk ses yolunu kesmiş; yol "running" görünür ama saati ilerlemez.
    for (const [ad, tur] of [['iPhone kabuğu (durum kodu 0)', 'iphone'], ['iPhone kabuğu, fetch hiç vermezse', 'iphone2'], ['ilk ses yolu ölü', 'olu']]){
      await step(`ses gerçekten çalıyor: ${ad}; ilk dokunuştan önce ses yolu açılmaz`, async () => {
        const cx = await browser.newContext({ viewport: { width: 393, height: 749 }, hasTouch: true, serviceWorkers: 'block' });
        await cx.addInitScript(mod => {
          if (mod !== 'olu'){
            const f = window.fetch;
            window.fetch = async (u, o) => { if (/supabase/.test(String(u))) throw new TypeError('kapalı'); const r = await f(u, o); if (!/\.mp3/.test(String(u))) return r; if (mod === 'iphone2') return Response.error(); return new Proxy(r, { get: (n, x) => x === 'ok' ? false : x === 'status' ? 0 : typeof n[x] === 'function' ? n[x].bind(n) : n[x] }); };
            window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { Preferences: { get: async () => ({ value: null }), set: async () => {}, remove: async () => {} }, App: { addListener(){} } } };
          }
          const K = window.AudioContext, conn = AudioNode.prototype.connect, z = new Float32Array(1024); window.__yol = []; window.__tepe = 0;
          window.AudioContext = class extends K {
            constructor(...a){ super(...a); window.__yol.push(this); if (mod === 'olu' && window.__yol.length === 1){ this.__olu = true; super.suspend(); } }
            get state(){ return this.__olu ? 'running' : super.state; }
            get currentTime(){ return this.__olu ? 0 : super.currentTime; }
            resume(){ return this.__olu ? Promise.resolve() : super.resume(); }
          };
          AudioNode.prototype.connect = function(d, ...a){ if (d instanceof AnalyserNode && !d.__o){ d.__o = 1; setInterval(() => { if (d.context.__olu) return; d.getFloatTimeDomainData(z); for (const v of z) window.__tepe = Math.max(window.__tepe, Math.abs(v)); }, 25); } return conn.call(this, d, ...a); };
        }, tur);
        const p = await cx.newPage(), hata = []; p.on('pageerror', e => hata.push(e.message));
        await p.goto(url); await p.waitForSelector('.rw-ok'); await p.waitForTimeout(1500);
        assert.equal(await p.evaluate(() => window.__yol.length), 0, 'dokunmadan önce ses yolu açılmamalı');
        await p.locator('.rw-ar').first().tap();
        await p.waitForFunction(() => window.__bubu.clip.said.includes("Hello! What's your name?") && window.__tepe > 0.05, null, { timeout: 9000 });
        await p.locator('.rw-ok').tap(); await p.waitForSelector('.owl-btn'); await p.waitForTimeout(1500); await p.evaluate(() => { window.__tepe = 0; });
        await p.locator('.owl-btn').tap(); await p.waitForFunction(() => window.__tepe > 0.05, null, { timeout: 6000 });      // çözümleyiciden yalnızca Nini'nin kayıtları geçer, dokunma sesi geçmez
        if (tur !== 'olu') await p.waitForFunction(() => window.__bubu.fx.pack, null, { timeout: 6000 });
        assert.deepEqual(hata, []);
        await cx.close();
      });
    }
    const sv = await openPage(browser, { url, save: { ...OLD_SAVE, path: { done: 0 } } });
    await step('yol durakları: öğren ve tekerleme cümlelerinin klibi var', async () => {
      await sv.waitForFunction(() => window.__bubu.clip.man, null, { timeout: 8000 });
      await tapStop(sv, 'animals1'); await playLearnStop(sv, { wrongFirst: true });
      await sv.evaluate(() => { const s = JSON.parse(localStorage.getItem('bubu-english-v1')); s.path.done = 6; localStorage.setItem('bubu-english-v1', JSON.stringify(s)); });
      await sv.reload(); await sv.waitForFunction(() => window.__bubu.clip.man, null, { timeout: 8000 });
      await tapStop(sv, 'chant2'); await waitFor(sv, '.stop-done', 60000);
      const r = await sv.evaluate(() => ({ miss: window.__bubu.clip.miss, tts: window.__spoken.map(x => x.text) }));
      assert.deepEqual(r.miss, []); assert.deepEqual(r.tts, []);
    });
    await sv.context().close();
    for (const acc of ['us']){            // İngiliz aksanı şimdilik kapalı (UK_ENABLED)
      const mp2 = await openPage(browser, { url, save: { ...OLD_SAVE, settings: { ...OLD_SAVE.settings, accent: acc } } });
      await step(`${acc}: uygulamanın söyleyebildiği her cümlenin kayıtlı klibi var`, async () => {
        await mp2.waitForFunction(() => window.__bubu.clip.man, null, { timeout: 8000 });
        // kayıt kuyruğunda bekleyen cümleler yalnızca yazıyla gösterilir; kuyrukta da olmayan eksik cümle hatadır
        const qf = path.join(here, '..', 'ses-uretim', 'gemini-is.json'), wait = new Set(fs.existsSync(qf) ? JSON.parse(fs.readFileSync(qf, 'utf8')).satirlar.map(x => x.k) : []);
        const missing = (await mp2.evaluate(a => Object.keys(window.__bubu.lines(a)).filter(t => !window.__bubu.clip.man.clips[t]), acc)).filter(t => !wait.has(t));
        assert.deepEqual(missing, []);
        const n = await mp2.evaluate(() => window.__bubu.path.length);
        assert.equal(n, 328);   // 236 durak 4–6 yaş + 71 durak 7–9 yaş + 14 durak sayı yazma (iki yaş için ortak) + 7 bayram ve özel gün
      });
      await mp2.context().close();
    }
    const pv = await openPage(browser, { url, save: { ...OLD_SAVE, pet: { kind: 'puppy', day: 1, step: 0, days: 0 } } });
    await step('hayvanın günü: bütün cümlelerin klibi var', async () => {
      await pv.waitForFunction(() => window.__bubu.clip.man, null, { timeout: 8000 });
      await tap(pv, '[data-act="pet"]');
      await playPetDay(pv, { mode: 'tap' });
      const r = await pv.evaluate(() => ({ miss: window.__bubu.clip.miss, tts: window.__spoken.map(x => x.text) }));
      assert.deepEqual(r.miss, []); assert.deepEqual(r.tts, []);
    });
    await pv.context().close();
    const nv = await openPage(browser, { url, save: { ...OLD_SAVE } });
    await step('uyku masalı (Ay Kayığı): bütün cümleler yumuşak sesli kayıttan gelir, ninni çalar', async () => {
      await nv.waitForFunction(() => window.__bubu.clip.man, null, { timeout: 8000 });
      await tapStop(nv, 'night4');
      await waitFor(nv, '.stop-done', 300000); await nv.waitForTimeout(6000);
      const r = await nv.evaluate(() => ({ miss: window.__bubu.clip.miss, tts: window.__spoken.map(x => x.text), soft: Object.keys(window.__bubu.clip.man.clips).filter(k => k[0] === '~').length, lull: window.__bubu.lull.state.bars,
        night: Object.keys(window.__bubu.clip.packs).filter(k => /night/.test(k)).sort() }));
      assert.deepEqual(r.miss, []); assert.deepEqual(r.tts, []);
      assert.ok(r.soft >= 200, 'yumuşak sesli klip sayısı: ' + r.soft);
      assert.deepEqual(r.night, ['us-night', 'us-night4'], 'masal açılınca yalnızca ortak gece paketi ile o masalın paketi iner');
      assert.ok(r.lull >= 8, 'ninni ölçüleri: ' + r.lull);
      assert.deepEqual(nv.__errors, []);
    });
    await nv.context().close();
    // Yeni etkinliklerin (bahçe, duygular, dükkân, dans, veteriner, bakım…) cümleleri de kayıttan gelmeli: 2., 3. ve 4. günler, yeni hayvanlarla.
    for (const [day, kind] of [[2, 'budgie'], [3, 'pony'], [4, 'hamster']]){
      const pv2 = await openPage(browser, { url, save: { ...OLD_SAVE, pet: { kind, day, step: 0, days: 1, v: 2 } } });
      await step(`hayvanın ${day}. günü (${kind}): bütün cümlelerin klibi var`, async () => {
        await pv2.waitForFunction(() => window.__bubu.clip.man, null, { timeout: 8000 });
        await tap(pv2, '[data-act="pet"]');
        await playPetDay(pv2, { mode: 'tap', wrongFirst: true });
        const r = await pv2.evaluate(() => ({ miss: window.__bubu.clip.miss, tts: window.__spoken.map(x => x.text) }));
        assert.deepEqual(r.miss, []); assert.deepEqual(r.tts, []);
        assert.deepEqual(pv2.__errors, []);
      });
      await pv2.context().close();
    }
    const fxp = await openPage(browser, { url, save: { ...OLD_SAVE, settings: { ...OLD_SAVE.settings, sfx: true }, pet: { kind: 'budgie', day: 1, step: 0, days: 1, v: 2 } } });
    await step('gerçek hayvan sesleri: paket yüklenir, her evcil hayvan ve çiftlik hayvanı kendi kaydını çalar', async () => {
      await fxp.waitForFunction(() => window.__bubu.fx.man && window.__bubu.fx.pack, null, { timeout: 8000 });
      // Ses yolu ancak ilk dokunuşla açılır; ondan önce hiçbir kayıt çalınmaz.
      assert.equal(await fxp.evaluate(() => { const B = window.__bubu; B.fx.played.length = 0; B.sfx.of('animals:cat'); return B.fx.played.length; }), 0, 'ilk dokunuştan önce hayvan sesi çalınmamalı');
      await fxp.mouse.click(3, 3); await fxp.waitForTimeout(200);
      const r = await fxp.evaluate(() => {
        const B = window.__bubu, out = {};
        const last = fn => { B.fx.played.length = 0; fn(); return (B.fx.played[0] || '').split('#')[0]; };
        ['puppy', 'kitten', 'bunny', 'budgie', 'duckling', 'pony', 'hamster'].forEach(k => { out[k] = last(() => B.sfx.pet(k)); });
        ['cat', 'dog', 'bird', 'cow', 'horse', 'sheep', 'duck', 'chicken', 'frog', 'lion', 'bear', 'elephant', 'monkey'].forEach(k => { out[k] = last(() => B.sfx.of('animals:' + k)); });
        return { out, size: B.fx.pack.byteLength, want: B.fx.man.size, credits: B.fx.man.credits.length };
      });
      assert.deepEqual(r.out, { puppy: 'yip', kitten: 'mew', bunny: '', budgie: 'budgie', duckling: 'quack', pony: 'neigh', hamster: 'squeak',
        cat: 'meow', dog: 'bark', bird: 'chirp', cow: 'moo', horse: 'neigh', sheep: 'baa', duck: 'quack', chicken: 'cluck', frog: 'ribbit', lion: 'roar', bear: 'growl', elephant: 'trumpet', monkey: 'ooh' });
      assert.equal(r.size, r.want, 'paket boyutu dizinle tutmalı');
      assert.ok(r.credits > 10, 'kayıt sahipleri listesi boş');
      // Odada hayvana dokununca da kendi sesi gelir (muhabbet kuşu: gerçek muhabbet kuşu kaydı).
      await tap(fxp, '[data-act="pet"]'); await waitFor(fxp, '.pet-scene.room'); await fxp.waitForTimeout(900);
      await fxp.evaluate(() => { window.__bubu.fx.played.length = 0; });
      await tap(fxp, '#pet'); await fxp.waitForTimeout(500);
      assert.ok((await fxp.evaluate(() => window.__bubu.fx.played.slice())).some(k => k.startsWith('budgie#')), 'kuşa dokununca kuş sesi gelmeli');
      await tap(fxp, '.act-bar [data-act="petback"]'); await waitFor(fxp, '#adopt'); await fxp.waitForTimeout(800);
      await tap(fxp, '.act-bar [data-act="exit"]'); await fxp.waitForSelector('.feature, #road');
      await fxp.evaluate(() => window.__bubu.settings()); await fxp.waitForSelector('.settings-modal .credits');
      const cr = await fxp.$eval('.settings-modal .credits', e => e.textContent);
      assert.match(cr, /gerçek kayıtlar/); assert.match(cr, /CC BY/); assert.match(cr, /freesound\.org/);
      assert.deepEqual(fxp.__errors, []);
    });
    await fxp.context().close();
    {
      const mp = await openPage(browser, { url });
      await step('ses belleği: çözülmüş kayıtlar birikmez, sınır aşılınca en eski kayıtlar atılır', async () => {
        await mp.waitForFunction(() => window.__bubu.clip.man, null, { timeout: 8000 });
        await mp.mouse.click(3, 3);
        await mp.evaluate(() => { const B = window.__bubu; B.clip.keep = 4; B.path.slice(0, 40).forEach(s => B.markDone(s.id)); });
        for (let i = 0; i < 10; i++){ await mp.evaluate(n => window.__bubu.go('stop', n), i); await mp.waitForTimeout(1100); }
        const r = await mp.evaluate(() => { const B = window.__bubu; let sn = 0; B.clip.bufs.forEach(x => { sn += x.duration; }); return { soylenen: B.clip.said.length, tutulan: B.clip.bufs.size, sn: +sn.toFixed(1) }; });
        assert.ok(r.soylenen >= 6, 'yeterince söz çalınmadı: ' + JSON.stringify(r));
        assert.ok(r.sn <= 10 && r.tutulan < r.soylenen, 'çözülmüş kayıtlar sınırı aşmamalı (sınır 4 sn + son kayıt): ' + JSON.stringify(r));
        assert.deepEqual(mp.__errors, []);
      });
      await mp.context().close();
    }
    srv.close();
  }

  console.log('Telefona kurma ve internetsiz kullanım (http üzerinden)');
  if (want('pwa')){
    const root = path.join(here, '..');
    const crypto = require('node:crypto');
    const sha = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 12);
    const pngSize = f => { const b = fs.readFileSync(path.join(root, f)); assert.equal(b.toString('latin1', 1, 4), 'PNG', f + ' PNG değil'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
    const swText = () => fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    const swConst = (t, n) => JSON.parse(t.match(new RegExp(`^const ${n} = (.*);$`, 'm'))[1]);
    await step('sw.js güncel: dosya listesi, parmak izleri ve boyutlar dosyalarla aynı (değilse: node tools/make-sw.mjs)', async () => {
      const t = swText(), files = swConst(t, 'FILES'), core = swConst(t, 'CORE'), more = swConst(t, 'MORE');
      assert.deepEqual(Object.keys(files).sort(), [...core, ...more].sort());
      for (const [f, [h, n]] of Object.entries(files)){ const b = fs.readFileSync(path.join(root, f)); assert.equal(n, b.length, f + ' boyutu'); assert.equal(h, sha(b), f + ' parmak izi eski'); }
      const packs = fs.readdirSync(path.join(root, 'audio')).filter(f => /^us-.+\.mp3$/.test(f)).map(f => 'audio/' + f).sort();
      assert.deepEqual([...core, ...more].filter(f => f.startsWith('audio/us-')).sort(), packs, 'her ses paketi listede olmalı');
      for (const f of ['index.html', 'audio/us.json', 'audio/fx.json', 'audio/fx.mp3', 'audio/us-core.mp3', 'manifest.webmanifest']) assert.ok(core.includes(f), f);
    });
    await step('manifest ve simgeler: ad, başlangıç adresi, tam ekran; simgeler doğru boyutta; iPhone açılış ekranları sayfada', async () => {
      const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
      assert.equal(m.name, 'Nini ile İngilizce'); assert.equal(m.short_name, 'Nini'); assert.equal(m.start_url, './'); assert.equal(m.scope, './'); assert.equal(m.display, 'standalone'); assert.equal(m.lang, 'tr');
      for (const ic of m.icons){ const [w, h] = pngSize(ic.src); assert.equal(`${w}x${h}`, ic.sizes, ic.src); }
      assert.ok(m.icons.some(i => i.purpose === 'maskable' && i.sizes === '512x512') && m.icons.some(i => i.purpose === 'any' && i.sizes === '192x192'));
      assert.deepEqual(pngSize('icons/apple-touch-icon.png'), [180, 180]); assert.deepEqual(pngSize('icons/favicon-32.png'), [32, 32]);
      const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), head = html.slice(0, html.indexOf('</head>'));
      for (const s of ['rel="manifest" href="manifest.webmanifest"', 'rel="apple-touch-icon" href="icons/apple-touch-icon.png"', 'name="apple-mobile-web-app-capable" content="yes"']) assert.ok(head.includes(s), s);
      const splash = JSON.parse(fs.readFileSync(path.join(root, 'icons', 'splash.json'), 'utf8'));
      assert.ok(splash.length >= 30);
      for (const s of splash){
        assert.ok(head.includes(`<link rel="apple-touch-startup-image" media="${s.media}" href="icons/${s.file}">`), s.file + ' sayfada yok');
        const [w, h] = pngSize('icons/' + s.file), m2 = s.media.match(/device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\) and \(orientation: (\w+)/);
        const [cw, ch, r] = [+m2[1], +m2[2], +m2[3]], want = m2[4] === 'portrait' ? [cw * r, ch * r] : [ch * r, cw * r];
        assert.deepEqual([w, h], want, s.file + ' boyutu');
      }
    });
    // Sunucu: istekleri kaydeder; "yeni sürüm" denemesinde index.html ve sw.js yerine verilen metni döndürür.
    const log = [], over = {};
    const srv = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split('?')[0]), rel = u.replace(/^\/+/, '') || 'index.html';
      log.push(rel);
      if (over[rel] != null){ r.writeHead(200, { 'content-type': TYPES[path.extname(rel)] }); r.end(over[rel]); return; }
      const f = path.join(root, rel);
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); r.end(); return; }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${srv.address().port}/index.html`;
    const ap = await openPage(browser, { url, save: { ...OLD_SAVE } });
    const cached = () => ap.evaluate(async () => (await caches.has('bubu-files')) ? (await (await caches.open('bubu-files')).keys()).map(k => new URL(k.url).pathname.slice(1) + new URL(k.url).search) : []);
    const core = swConst(swText(), 'CORE'), more = swConst(swText(), 'MORE');
    await step('web adresinden açılınca kurulur: oyun, resimler ve temel sesler saklanır; internet kesilince de açılır, resimli ve sesli çalışır', async () => {
      await ap.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 });
      await ap.waitForFunction(n => caches.open('bubu-files').then(c => c.keys()).then(k => k.length >= n), core.length, { timeout: 30000 });
      const keys = await cached();
      assert.equal(keys.length, core.length, keys.join('\n'));
      for (const f of core) assert.ok(keys.some(k => k.startsWith(f + '?v=')), f + ' saklanmadı');
      await ap.context().setOffline(true);
      await ap.reload(); await ap.waitForSelector('.feature, #road', { timeout: 10000 });
      // İnternet yokken: konuşma dizini, temel ses paketi, hayvan sesleri ve resim atlası cihazdan gelir.
      await ap.waitForFunction(() => window.__bubu.clip.man && window.__bubu.clip.packs['us-core'] && window.__bubu.fx.pack && document.body.classList.contains('has-art'), null, { timeout: 10000 });
      const r = await ap.evaluate(() => ({ fonts: document.fonts.check('800 24px "Baloo 2"'), title: document.title }));
      assert.ok(r.fonts); assert.equal(r.title, 'Nini ile İngilizce');
      await ap.context().setOffline(false);
      assert.deepEqual(ap.__errors.filter(e => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)), []);
    });
    await step('Ayarlarda kurulum kutusu yok (kaldırıldı); "bütün paketleri al" isteği hepsini cihaza indirir', async () => {
      await ap.evaluate(() => window.__bubu.settings()); await ap.waitForSelector('[data-act="close"]');
      assert.equal(await ap.locator('#offline-box').count(), 0);
      await ap.screenshot({ path: path.join(SHOTS, 'pwa-parent.png') });
      await tap(ap, '[data-act="close"]');
      await ap.evaluate(() => navigator.serviceWorker.controller.postMessage({ type: 'pull' }));
      const son = Date.now() + 60000; let keys = [];
      while (Date.now() < son){ keys = await cached(); if (keys.length === core.length + more.length) break; await ap.waitForTimeout(500); }
      assert.equal(keys.length, core.length + more.length);
    });
    await step('yeni sürüm: yalnızca değişen dosya iner (13 MB\'lık paket yeniden inmez); oynamaya başlamadan açılınca yeni sürüm hemen gelir', async () => {
      const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('</body>', '<!-- yeni sürüm -->\n</body>');
      let sw = swText();
      const old = swConst(sw, 'FILES')['index.html'];
      sw = sw.replace(`"index.html":${JSON.stringify(old)}`, `"index.html":${JSON.stringify([sha(Buffer.from(html)), Buffer.byteLength(html)])}`).replace(/^const VERSION = ".*";$/m, 'const VERSION = "deneme";');
      assert.ok(sw !== swText());
      over['index.html'] = html; over['sw.js'] = sw;
      log.length = 0;
      await ap.reload();                                        // eski sürüm açılır, tarayıcı arkada sw.js'i yoklar, yenisini kurar
      await ap.waitForFunction(() => document.documentElement.innerHTML.includes('<!-- yeni sürüm -->'), null, { timeout: 20000 });
      await ap.waitForSelector('.feature, #road');
      await ap.waitForFunction(() => caches.open('bubu-files').then(c => c.keys()).then(k => k.filter(x => x.url.includes('index.html')).length === 1), null, { timeout: 10000 });
      const keys = await cached();
      assert.equal(keys.length, core.length + more.length, 'eski index.html silinmeli, öteki dosyalar kalmalı');
      assert.ok(!log.includes('audio/us-core.mp3') && !log.some(f => f.startsWith('audio/us-') || f.startsWith('art/')), 'değişmeyen dosyalar yeniden indi: ' + log.join(', '));
      assert.ok(log.includes('sw.js') && log.includes('index.html'));
      delete over['index.html']; delete over['sw.js'];
      assert.deepEqual(ap.__errors, []);
    });
    await step('aynı sekmede ikinci güncelleme de hemen gelir (ilk güncellemenin işareti sayfayı eski sürümde bırakmaz)', async () => {
      await ap.evaluate(() => sessionStorage.setItem('bubu-sw-reload', '1'));      // önceki sürümlerin bıraktığı işaret
      const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('</body>', '<!-- ikinci sürüm -->\n</body>');
      over['index.html'] = html;
      over['sw.js'] = swText().replace(/"index\.html":\["[^"]*",\d+\]/, `"index.html":${JSON.stringify([sha(Buffer.from(html)), Buffer.byteLength(html)])}`).replace(/^const VERSION = ".*";$/m, 'const VERSION = "deneme2";');
      await ap.reload();
      await ap.waitForFunction(() => document.documentElement.innerHTML.includes('<!-- ikinci sürüm -->'), null, { timeout: 20000 });
      assert.ok(await ap.evaluate(() => +sessionStorage.getItem('bubu-sw-reload') > 1e12), 'işaret zamana bağlı olmalı');
      delete over['index.html']; delete over['sw.js'];
    });
    await step('sunucudaki ses paketi eldeki dizinden yeniyse dizin bir kez yenilenir: kelimeler sessiz kalmaz, paket tekrar tekrar inmez', async () => {
      const man = JSON.parse(fs.readFileSync(path.join(root, 'audio', 'us.json'), 'utf8')), k = man.packs.indexOf('animals'); assert.ok(k > -1 && man.sizes[k] > 0);
      man.sizes[k] += 6; over['audio/us.json'] = JSON.stringify(man);
      const sp = await openPage(browser, { url, save: { ...OLD_SAVE } });
      await sp.waitForFunction(() => window.__bubu.clip.man, null, { timeout: 15000 }); delete over['audio/us.json']; log.length = 0;
      const ac = () => sp.evaluate(() => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.g === 'animals' || /^animals/.test(s.id))));
      await ac(); await sp.waitForTimeout(1500); await sp.evaluate(() => window.__bubu.go('home')); await ac();
      await sp.waitForFunction(() => window.__bubu.clip.packs['us-animals'], null, { timeout: 15000 });
      assert.ok(log.filter(f => f === 'audio/us-animals.mp3').length <= 4, 'paket isteği: ' + log.filter(f => f === 'audio/us-animals.mp3').length);
      assert.deepEqual(sp.__errors, []); await sp.context().close();
    });
    await ap.context().close();
    srv.close();
  }

  // ---- 7–9 yaş: okumaya başlayan çocuklar (profilde yaş seçimi) ----
  console.log('7–9 yaş');
  if (want('r79')) {
    const SAVE79 = { ...OLD_SAVE, profiles: [{ id: 'p1', name: 'Ece', icon: '🦊', age: '79' }], me: 'p1', path: { ok: {} } };
    const slotsFull = p => p.locator('.act-mid .slot.full').count();
    // Doğru cevaptan sonra bir sonraki tura ya da bitişe geçilmesini bekler.
    const advance = (p, n) => p.waitForFunction(n => document.querySelector('.stop-done') || document.querySelectorAll('.act-mid .slot.full').length > n, n, { timeout: 30000 });
    const wrongOf = (p, sel, attr, want) => p.$$eval(sel, (els, a) => els.map(e => e.dataset[a.attr]).find(v => v !== a.want), { attr, want });
    async function letterRound(p, wrong){
      await p.waitForSelector('#field[data-kind="letter"]', { timeout: 30000 }); await p.waitForTimeout(550);
      const want = await p.$eval('#field', e => e.dataset.want), n = await slotsFull(p);
      if (wrong){ await tap(p, `#field [data-l="${await wrongOf(p, '#field [data-l]', 'l', want)}"]`); await p.waitForTimeout(400); }
      await tap(p, `#field [data-l="${want}"]`); await advance(p, n);
      return want;
    }
    async function blendRound(p, wrong){
      await p.waitForSelector('#rword.apart .ltile', { timeout: 30000 }); await p.waitForTimeout(550);
      const k = await p.locator('#rword .ltile').count();
      for (let i = 0; i < k; i++){ await tap(p, `#rword .ltile[data-k="${i}"]`); await p.waitForTimeout(150); }
      await p.waitForSelector('.r-join:not([hidden])', { timeout: 8000 }); await tap(p, '.r-join');
      await p.waitForSelector('#field[data-kind="tap"]:not([hidden])', { timeout: 30000 }); await p.waitForTimeout(300);
      const want = await p.$eval('#field', e => e.dataset.want), n = await slotsFull(p);
      if (wrong){ await tap(p, `#field [data-key="${await wrongOf(p, '#field [data-key]', 'key', want)}"]`); await p.waitForTimeout(400); }
      await tap(p, `#field [data-key="${want}"]`); await advance(p, n);
      return want;
    }
    async function pickRound(p, kind, attr, wrong){
      await p.waitForSelector(`#field[data-kind="${kind}"]`, { timeout: 30000 }); await p.waitForTimeout(550);
      const want = await p.$eval('#field', e => e.dataset.want), n = await slotsFull(p);
      const sel = v => attr === 'k' ? `#field [data-act$="pick"][data-k="${v}"]` : `#field [data-key="${v}"]`;
      if (wrong){ await tap(p, sel(await wrongOf(p, attr === 'k' ? '#field [data-act$="pick"]' : '#field [data-key]', attr, want))); await p.waitForTimeout(400); }
      await tap(p, sel(want)); await advance(p, n);
      return want;
    }
    // Sıraya dizme: parçalara sırayla dokunulur (dokunmak yeterli: seçilen doğru parça yerine gider).
    async function orderRound(p, wrong){
      await p.waitForSelector('#field[data-kind="order"]', { timeout: 30000 }); await p.waitForTimeout(550);
      const n = await slotsFull(p), slots = await p.locator('#slots .r-slot').count();
      const want = await p.$$eval('#field [data-item]', els => els.filter(e => +e.dataset.v >= 0).sort((a, b) => a.dataset.v - b.dataset.v).map(e => e.dataset.name));
      if (wrong){
        const bad = await p.$$eval('#field [data-item]', (els, w) => { const e = els.find(x => x.dataset.name !== w); return e && e.dataset.v; }, want[0]);
        if (bad != null){ await tap(p, `#field [data-item][data-v="${bad}"]`); await p.waitForTimeout(300); assert.equal(await p.locator('#slots .r-slot.full').count(), 0, 'yanlış parça yerleşmez'); }
      }
      for (let i = 0; i < slots; i++){
        const v = await p.$$eval('#field [data-item]:not([disabled])', (els, w) => els.find(e => e.dataset.name === w).dataset.v, want[i]);
        await tap(p, `#field [data-item][data-v="${v}"]`); await p.waitForTimeout(200);
      }
      await advance(p, n);
      return want;
    }
    const open79 = (o = {}) => openPage(browser, { save: SAVE79, ...o });
    const doneOk = async (p, id) => { await waitFor(p, '.stop-done', 30000); assert.ok((await store(p)).path.ok[id], id + ' kaydedilmedi'); };

    const ap = await openPage(browser, { save: { ...OLD_SAVE, path: { ok: { animals1: 1 } } } });
    await step('7–9: profilde yaş seçilince ana sayfa okuma/tema/tekrar düzenine geçer; geri alınınca eski düzen döner', async () => {
      await ap.waitForSelector('#groups'); assert.ok(!(await ap.locator('#groups.age79').count()));
      await ap.evaluate(() => window.__bubu.settings()); await ap.waitForSelector('.settings-modal'); await ap.waitForTimeout(450);
      await tap(ap, '[data-act="profage"][data-v="79"]'); await ap.waitForTimeout(300);
      assert.equal((await store(ap)).profiles[0].age, '79');
      await tap(ap, '.settings-modal [data-act="close"]'); await ap.waitForTimeout(300);
      await ap.waitForSelector('#groups.age79');
      for (const g of ['read1', 'read2', 'read3', 'read4', 'school', 'classroom', 'clock', 'town', 'family', 'animals', 'space']) assert.equal(await ap.locator(`.gcard[data-g="${g}"]`).count(), 1, g);
      assert.match(await ap.locator('#groups').innerText(), /Okuma[\s\S]*Temalar[\s\S]*Tekrar/);
      assert.match(await ap.locator('.gcard[data-g="animals"] .g-n').innerText(), /1\s*\/\s*16/, '4–6 ilerlemesi Tekrar bölümünde korunur');
      assert.match(await ap.locator('.gcard[data-g="read1"] .g-n').innerText(), /0\s*\/\s*7/);
      const cols = await ap.$eval('.gcard[data-g="read1"]', e => getComputedStyle(e.parentElement).gridTemplateColumns.split(' ').length);
      assert.equal(cols, 2, 'okuma ve tema kartları iki sütun');
      const f = await fits(ap); assert.ok(f.wide <= 0, 'yatay taşma: ' + JSON.stringify(f));
      await ap.screenshot({ path: path.join(SHOTS, 'r79-home.png'), fullPage: true });
      await ap.evaluate(() => window.__bubu.settings()); await ap.waitForSelector('.settings-modal'); await ap.waitForTimeout(450);
      await tap(ap, '[data-act="profage"][data-v="46"]'); await ap.waitForTimeout(300);
      assert.ok(!(await store(ap)).profiles[0].age);
      await tap(ap, '.settings-modal [data-act="close"]'); await ap.waitForTimeout(300);
      assert.ok(!(await ap.locator('#groups.age79').count()) && await ap.locator('.door-park').count());
      assert.deepEqual(ap.__errors, []);
    }, 'r79');
    await ap.context().close();

    const sp = await open79();
    await step('7–9 "Sesleri tanı": harf sesi + anahtar kelime, sesi duy-harfi bul (yanlışta harfin kendi sesi), birleştir ve resmi bul', async () => {
      await tapStop(sp, 'r2_a');
      await waitFor(sp, '.r-teach'); await sp.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 });
      assert.equal(await sp.locator('.r-big span').innerText(), 'a');
      await sp.waitForTimeout(550); await clearSpoken(sp); await tap(sp, '.next-btn');   // önce temizle: ilk tur sesi dokunur dokunmaz başlar
      for (let r = 0; r < 3; r++) await letterRound(sp, r === 0);
      let said = (await spoken(sp)).map(x => x.text);
      // Test sayfası file:// ile açılır, ses klipleri yüklenmez: harf sesleri cihaz sesine okunabilir yazımla gider ("/m/" -> "mmm").
      const PH = await sp.evaluate(() => Object.values(window.__bubu.sndTts));
      assert.ok(said.includes('Find this sound!') && said.some(t => PH.includes(t)), 'harf sesi söylenir: ' + said.slice(0, 8).join(' | '));
      for (let r = 0; r < 3; r++) await blendRound(sp, r === 0);
      await doneOk(sp, 'r2_a');
      said = (await spoken(sp)).map(x => x.text);
      assert.ok(said.includes("Let's blend!") && said.includes('Tap the letters!') && said.includes('Find the picture!'));
      assert.ok(said.every(t => !/[çğıöşüÇĞİÖŞÜ]/.test(t)), 'Türkçe konuşma yok');
      assert.deepEqual(sp.__errors, []);
    }, 'r79');
    await sp.context().close();

    const rp = await open79();
    await step('7–9 "Oku, resmi bul": kelime yazılı gösterilir, yanlışta harf harf seslendirilir, ikinci yanlışta doğru resim parlar', async () => {
      await tapStop(rp, 'r1_read');
      await rp.waitForSelector('#field[data-kind="tap"]', { timeout: 20000 }); await rp.waitForTimeout(550);
      const want = await rp.$eval('#field', e => e.dataset.want);
      const word = await rp.$eval('#rword', e => e.textContent.replace(/\s+/g, ''));
      await clearSpoken(rp);
      const wrong = await wrongOf(rp, '#field [data-key]', 'key', want);
      await tap(rp, `#field [data-key="${wrong}"]`);
      await rp.waitForFunction(n => window.__spoken.filter(x => Object.values(window.__bubu.sndTts).includes(x.text)).length >= n, word.length, { timeout: 15000 });
      const others = await rp.$$eval('#field [data-key]', (els, a) => els.map(e => e.dataset.key).filter(k => k !== a[0] && k !== a[1]), [want, wrong]);
      await tap(rp, `#field [data-key="${others[0]}"]`);
      await rp.waitForSelector(`#field [data-key="${want}"].hint-glow`, { timeout: 8000 });
      const n = await slotsFull(rp); await tap(rp, `#field [data-key="${want}"]`); await advance(rp, n);
      for (let r = 1; r < 6; r++) await pickRound(rp, 'tap', 'key', false);
      await doneOk(rp, 'r1_read');
      assert.deepEqual(rp.__errors, []);
    }, 'r79');
    await rp.context().close();

    const wp = await open79();
    await step('7–9 "Kelimeyi yaz" ve "Cümle kur": yanlış parça yerleşmez, doğru parçalar dokunarak sıraya girer', async () => {
      await tapStop(wp, 'r1_spell');
      for (let r = 0; r < 5; r++) await orderRound(wp, r === 0);
      await doneOk(wp, 'r1_spell');
      await goHome(wp);
      await clearSpoken(wp);
      await tapStop(wp, 'sch_build');
      const first = await orderRound(wp, true);
      assert.ok(first.length >= 3, 'cümle kelimelere bölünür');
      await wp.screenshot({ path: path.join(SHOTS, 'r79-build.png') });
      for (let r = 1; r < 3; r++) await orderRound(wp, false);
      await doneOk(wp, 'sch_build');
      const said = (await spoken(wp)).map(x => x.text);
      assert.ok(said.includes('Put the words in order!'));
      assert.deepEqual(wp.__errors, []);
    }, 'r79');
    await wp.context().close();

    const HN = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
    const dp = await open79();
    await step('7–9 Okuma 3: iki harfli ses (sh ch th) tek kart; sesleri tanı, birleştir, kelimeyi yaz', async () => {
      await tapStop(dp, 'r3_snd1');
      await waitFor(dp, '.r-teach');
      assert.equal(await dp.locator('.r-big span').innerText(), 'sh');
      assert.equal(await dp.locator('.r-key b u').innerText(), 'sh', 'anahtar kelimede iki harf birlikte işaretli');
      for (let k = 0; k < 3; k++){ await dp.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 }); await dp.waitForTimeout(450); await tap(dp, '.next-btn'); await dp.waitForTimeout(350); }
      for (let r = 0; r < 3; r++) assert.ok(['sh', 'ch', 'th'].includes(await letterRound(dp, r === 0)));
      for (let r = 0; r < 3; r++){
        await dp.waitForSelector('#rword.apart .ltile', { timeout: 30000 });
        const tiles = await dp.$$eval('#rword .ltile', els => els.map(e => e.textContent));
        assert.ok(tiles.some(t => t.length === 2), 'iki harfli ses tek kart: ' + tiles.join(' '));
        await blendRound(dp, r === 0);
      }
      await doneOk(dp, 'r3_snd1');
      await goHome(dp); await tapStop(dp, 'r3_spell');
      for (let r = 0; r < 5; r++){ const w = await orderRound(dp, r === 0); assert.ok(w.some(x => x.length === 2), 'yazımda iki harfli ses tek parça: ' + w.join(' ')); }
      await doneOk(dp, 'r3_spell');
      const said = (await spoken(dp)).map(x => x.text);
      assert.ok(said.every(t => !/[çğıöşüÇĞİÖŞÜ]/.test(t)), 'Türkçe konuşma yok');
      assert.deepEqual(dp.__errors, []);
    }, 'r79');
    await dp.context().close();

    const kp = await open79();
    await step('7–9 Saat kaç?: saat okunur (yanlışta hangi kola bakılacağı söylenir); rakama dokununca akrep döner, saat söylenir, tur bitmez', async () => {
      await tapStop(kp, 'clk_read');
      await kp.waitForSelector('#field[data-kind="talk"]', { timeout: 30000 }); await kp.waitForTimeout(550);
      await clearSpoken(kp);
      const bad = await kp.$$eval('#field .r-ans', els => els.map(e => e.dataset.k).find(k => k !== '0'));
      await tap(kp, `#field .r-ans[data-k="${bad}"]`);
      await kp.waitForFunction(() => window.__spoken.some(x => /^Look at the (short|long) hand!$/.test(x.text)), null, { timeout: 15000 });
      let n = await slotsFull(kp);
      assert.equal(n, 0, 'yanlış cevap turu bitirmez');
      await tap(kp, '#field .r-ans[data-k="0"]'); await advance(kp, n);
      for (let r = 1; r < 5; r++) await pickRound(kp, 'talk', 'k', false);
      await doneOk(kp, 'clk_read');
      await goHome(kp); await tapStop(kp, 'clk_set');
      for (let r = 0; r < 5; r++){
        await kp.waitForSelector('#field[data-kind="clockset"]', { timeout: 30000 }); await kp.waitForTimeout(650);
        const want = +(await kp.$eval('#field', e => e.dataset.want)); n = await slotsFull(kp);
        if (r === 0){
          await clearSpoken(kp);
          const before = await kp.$eval('#field .ck-h', e => e.style.transform);
          // akrep rastgele bir rakamda başlar; o rakama dokunmak akrebi döndürmez, başka rakam seç
          const deg = parseFloat(/rotate\(([-\d.]+)deg/.exec(before)[1]), cur = (Math.floor((deg % 360 + 360) % 360 / 30 + 0.01) + 11) % 12 + 1;
          let w1 = want % 12 + 1, w2 = (want + 1) % 12 + 1;
          if (w1 === cur){ w1 = w2; w2 = (want + 2) % 12 + 1; }
          await tap(kp, `#field .ck-n[data-n="${w1}"]`);
          await kp.waitForFunction(t => window.__spoken.some(x => x.text === t), `It's ${HN[w1]} o'clock.`, { timeout: 15000 });
          assert.notEqual(await kp.$eval('#field .ck-h', e => e.style.transform), before, 'akrep dokunulan rakama döner');
          assert.equal(await slotsFull(kp), n, 'yanlış rakam turu bitirmez');
          await kp.waitForTimeout(400); await tap(kp, `#field .ck-n[data-n="${w2}"]`);
          await kp.waitForSelector(`#field .ck-n[data-n="${want}"].hint-glow`, { timeout: 8000 });
        }
        await tap(kp, `#field .ck-n[data-n="${want}"]`); await advance(kp, n);
      }
      await doneOk(kp, 'clk_set');
      await goHome(kp); await clearSpoken(kp); await tapStop(kp, 'clk_half');
      const kinds = [];
      for (let r = 0; r < 6; r++){
        await kp.waitForSelector('#field[data-kind="talk"], #field[data-kind="clockset"]', { timeout: 30000 }); await kp.waitForTimeout(600);
        const kind = await kp.$eval('#field', e => e.dataset.kind); kinds.push(kind);
        if (kind === 'talk') await pickRound(kp, 'talk', 'k', false);
        else { const want = await kp.$eval('#field', e => e.dataset.want); n = await slotsFull(kp); await tap(kp, `#field .ck-n[data-n="${want}"]`); await advance(kp, n); }
      }
      await doneOk(kp, 'clk_half');
      assert.ok(kinds.includes('talk') && kinds.includes('clockset'), 'buçuklarda okuma ve kurma turları: ' + kinds.join(','));
      const said = (await spoken(kp)).map(x => x.text);
      for (const t of ['What time is it?', "It's half past seven.", 'Make it half past four!']) assert.ok(said.includes(t), t + ' söylenmeli: ' + said.slice(0, 12).join(' | '));
      assert.ok(said.every(t => !/[çğıöşüÇĞİÖŞÜ]/.test(t)), 'Türkçe konuşma yok');
      assert.deepEqual(kp.__errors, []);
    }, 'r79');
    await kp.context().close();

    const tm = await open79();
    await step('7–9 Kasabam: ipucuna göre kapalı yer bulunur; açık yere dokununca adı okunur, yanlış kapalı yer açılmaz; turun sonunda Nini\'nin evi açılır', async () => {
      await tapStop(tm, 'town_map');
      for (let c = 0; c < 6; c++){
        await tm.waitForSelector('#field[data-kind="townmap"]', { timeout: 30000 }); await tm.waitForTimeout(600);
        const want = await tm.$eval('#field', e => e.dataset.want), n = await slotsFull(tm);
        assert.ok(await tm.locator(`#field .tm-lot.hid[data-i="${want}"]`).count(), 'aranan yer kapalı');
        if (c === 0){
          await clearSpoken(tm);
          await tap(tm, '#field .tm-lot:not(.hid)');
          await tm.waitForFunction(() => window.__spoken.some(x => /^This is the [a-z ]+\.$/.test(x.text)), null, { timeout: 10000 });
          const wrong = await tm.$$eval('#field .tm-lot.hid', (els, w) => els.find(e => e.dataset.i !== w).dataset.i, want);
          await tm.waitForTimeout(300); await tap(tm, `#field .tm-lot[data-i="${wrong}"]`); await tm.waitForTimeout(400);
          assert.equal(await slotsFull(tm), n, 'yanlış yer turu bitirmez');
          assert.ok(await tm.locator(`#field .tm-lot.hid[data-i="${wrong}"]`).count(), 'yanlış yer açılmaz');
        }
        await tap(tm, `#field .tm-lot[data-i="${want}"]`); await advance(tm, n);
      }
      await doneOk(tm, 'town_map');
      const said = (await spoken(tm)).map(x => x.text);
      for (const t of ['The bank is between the hospital and the park.', 'Try again!', 'And this is my house!']) assert.ok(said.includes(t), t + ' söylenmeli');
      assert.equal(said.filter(t => t === 'And this is my house!').length, 3, 'her turun sonunda ev açılır');
      assert.deepEqual(tm.__errors, []);
    }, 'r79');
    await tm.context().close();

    // 3. parti 7–9: söylenen her cümlenin (harf sesleri dışında: file:// açılışta onlar cihaz sesine okunabilir yazımla gider) kaydı olmalı.
    const CL79 = JSON.parse(fs.readFileSync(path.join(here, '..', 'audio', 'us.json'), 'utf8')).clips;
    const unrecorded = async p => { const PH = await p.evaluate(() => Object.values(window.__bubu.sndTts)); return [...new Set((await spoken(p)).map(x => x.text))].filter(t => !CL79[t] && !PH.includes(t)); };
    const op4 = await open79();
    await step('7–9 Okuma 4 (c j w y x o u): Türkçede başka okunan harfe Türkçe not; x kelimenin içinde işaretli; sesler, birleştirme, yazma ve kitap', async () => {
      await tapStop(op4, 'r4_snd1');
      await waitFor(op4, '.r-teach');
      assert.equal(await op4.locator('.r-big span').innerText(), 'c');
      assert.match(await op4.locator('.act-main .r-hint').innerText(), /Türkçedeki c gibi okunmaz/, 'c için Türkçe not');
      for (let k = 0; k < 3; k++){ await op4.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 }); await op4.waitForTimeout(450); await tap(op4, '.next-btn'); await op4.waitForTimeout(350); }
      for (let r = 0; r < 3; r++) assert.ok(['c', 'j', 'w'].includes(await letterRound(op4, r === 0)));
      for (let r = 0; r < 3; r++) await blendRound(op4, r === 0);
      await doneOk(op4, 'r4_snd1');
      await goHome(op4); await tapStop(op4, 'r4_snd2');
      const keys = [];
      for (let k = 0; k < 4; k++){
        await waitFor(op4, '.r-teach'); await op4.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 });
        keys.push([await op4.locator('.r-big span').innerText(), await op4.locator('.r-key b').innerText(), await op4.locator('.r-key b u').innerText()]);
        if (k === 1) await op4.screenshot({ path: path.join(SHOTS, 'r79-x.png') });
        await op4.waitForTimeout(450); await tap(op4, '.next-btn'); await op4.waitForTimeout(350);
      }
      assert.deepEqual(keys, [['y', 'yes', 'y'], ['x', 'box', 'x'], ['o', 'octopus', 'o'], ['u', 'umbrella', 'u']]);
      for (let r = 0; r < 4; r++) assert.ok(['y', 'x', 'o', 'u'].includes(await letterRound(op4, false)));
      for (let r = 0; r < 4; r++) await blendRound(op4, false);
      await doneOk(op4, 'r4_snd2');
      // q, v, z: ses, kelimesi, harfi bul (birleştirme turu yok)
      await goHome(op4); await tapStop(op4, 'r4_snd3');
      const qvz = [];
      for (let k = 0; k < 3; k++){
        await waitFor(op4, '.r-teach'); await op4.waitForSelector('.next-btn:not([hidden])', { timeout: 20000 });
        qvz.push([await op4.locator('.r-big span').innerText(), await op4.locator('.r-key b').innerText(), await op4.locator('.r-key b u').innerText()]);
        await op4.waitForTimeout(450); await tap(op4, '.next-btn'); await op4.waitForTimeout(350);
      }
      assert.deepEqual(qvz, [['q', 'queen', 'q'], ['v', 'violin', 'v'], ['z', 'zebra', 'z']]);
      for (let r = 0; r < 3; r++) assert.ok(['q', 'v', 'z'].includes(await letterRound(op4, false)));
      await doneOk(op4, 'r4_snd3');
      await goHome(op4); await tapStop(op4, 'r4_spell');
      for (let r = 0; r < 5; r++) await orderRound(op4, r === 0);
      await doneOk(op4, 'r4_spell');
      await goHome(op4); await tapStop(op4, 'r4_book');
      await op4.waitForSelector('[data-act="rbmode"][data-m="listen"]'); await op4.waitForTimeout(550);
      await tap(op4, '[data-act="rbmode"][data-m="listen"]');
      const pages = await op4.evaluate(() => window.__bubu.path.find(s => s.id === 'r4_book').pages);
      for (let n = 0; n < pages.length; n++){
        await op4.waitForSelector('.rbook', { timeout: 20000 }); await op4.waitForSelector('.next-btn:not([hidden])', { timeout: 30000 });
        await op4.waitForTimeout(550); await tap(op4, '.next-btn');
      }
      await pickRound(op4, 'tap', 'k', true);
      await doneOk(op4, 'r4_book');
      const said = (await spoken(op4)).map(x => x.text);
      for (const pg of pages) for (const t of pg.t) assert.ok(said.includes(t), 'okunmadı: ' + t);
      for (const t of ['Find this sound!', "Let's blend!", 'What is in the box?', 'A pup is in the box.']) assert.ok(said.includes(t), t + ' söylenmeli');
      assert.ok(said.includes(await op4.evaluate(() => window.__bubu.sndTts.x)), 'x sesi ("ks") çalınır');
      assert.ok(said.every(t => !/[çğıöşüÇĞİÖŞÜ]/.test(t)), 'Türkçe konuşma yok');
      assert.deepEqual(await unrecorded(op4), [], 'söylenen her cümlenin kaydı olmalı');
      assert.deepEqual(op4.__errors, []);
    }, 'r79');
    await op4.context().close();

    const fm = await open79();
    await step('7–9 Ailem: aile kelimeleri, he/she ayırma, "Kim o?" konuşması, cümle kur ve "My Family" kitabı', async () => {
      await tapStop(fm, 'fam_words'); await playLearnStop(fm, { wrongFirst: true, teach: 4 }); await doneOk(fm, 'fam_words');
      await goHome(fm); await tapStop(fm, 'fam_sort'); await playLearnStop(fm, { wrongFirst: true, teach: 0, shots: 'r79-fam' }); await doneOk(fm, 'fam_sort');
      await goHome(fm); await tapStop(fm, 'fam_talk');
      await waitFor(fm, '#dialog'); await fm.waitForSelector('.next-btn:not([hidden])', { timeout: 30000 });
      await fm.waitForTimeout(550); await tap(fm, '.next-btn');
      for (let r = 0; r < 4; r++) await pickRound(fm, 'talk', 'k', r === 0);
      await doneOk(fm, 'fam_talk');
      await goHome(fm); await tapStop(fm, 'fam_build');
      for (let r = 0; r < 3; r++) await orderRound(fm, r === 0);
      await doneOk(fm, 'fam_build');
      await goHome(fm); await tapStop(fm, 'fam_book');
      await fm.waitForSelector('[data-act="rbmode"][data-m="listen"]'); await fm.waitForTimeout(550);
      await tap(fm, '[data-act="rbmode"][data-m="listen"]');
      for (let n = 0; n < 6; n++){
        await fm.waitForSelector('.rbook', { timeout: 20000 }); await fm.waitForSelector('.next-btn:not([hidden])', { timeout: 30000 });
        await fm.waitForTimeout(550); await tap(fm, '.next-btn');
      }
      await pickRound(fm, 'tap', 'k', true);
      await doneOk(fm, 'fam_book');
      const said = (await spoken(fm)).map(x => x.text);
      for (const t of ['This is my mom.', 'He or she?', 'He is my brother.', 'Who is he?', 'How old is he?', 'She is my sister.', 'I love my family!', 'She is seven.']) assert.ok(said.includes(t), t + ' söylenmeli');
      assert.ok(said.every(t => !/[çğıöşüÇĞİÖŞÜ]/.test(t)), 'Türkçe konuşma yok');
      assert.deepEqual(await unrecorded(fm), [], 'söylenen her cümlenin kaydı olmalı');
      assert.deepEqual(fm.__errors, []);
    }, 'r79');
    await fm.context().close();

    const tp = await open79();
    await step('7–9 "Konuşalım": örnek konuşma dinlenir, sonra karakterin sorusuna Nini için doğru cevap seçilir', async () => {
      await tapStop(tp, 'sch_hello');
      await waitFor(tp, '#dialog');
      await tp.waitForSelector('.next-btn:not([hidden])', { timeout: 30000 });
      const said = (await spoken(tp)).map(x => x.text);
      assert.ok(said.includes("Hello! I'm Nini. What's your name?") && said.includes('My name is Ela.'), said.join(' | '));
      await tp.waitForTimeout(550); await tap(tp, '.next-btn');
      const turns = await tp.evaluate(() => window.__bubu.path.find(s => s.id === 'sch_hello').turns.length);
      for (let r = 0; r < turns; r++) await pickRound(tp, 'talk', 'k', r === 0);
      await doneOk(tp, 'sch_hello');
      assert.ok((await spoken(tp)).some(x => x.text === 'Try again!'), 'yanlışta tekrar denemeye çağırır');
      assert.deepEqual(tp.__errors, []);
    }, 'r79');
    await tp.context().close();

    const bp = await open79();
    await step('7–9 okuma kitabı: "Nini okusun" her cümleyi okur, sonunda anlama sorusu; "Ben okuyayım" kendiliğinden okumaz, dokunulan kelime okunur', async () => {
      await tapStop(bp, 'r1_book');
      await bp.waitForSelector('[data-act="rbmode"][data-m="listen"]'); await bp.waitForTimeout(550);
      await tap(bp, '[data-act="rbmode"][data-m="listen"]');
      const pages = await bp.evaluate(() => window.__bubu.path.find(s => s.id === 'r1_book').pages);
      for (let n = 0; n < pages.length; n++){
        await bp.waitForSelector('.rbook', { timeout: 20000 }); await bp.waitForSelector('.next-btn:not([hidden])', { timeout: 30000 });
        if (n === 1) await bp.screenshot({ path: path.join(SHOTS, 'r79-book.png') });
        await bp.waitForTimeout(550); await tap(bp, '.next-btn');
      }
      const said = (await spoken(bp)).map(x => x.text);
      for (const pg of pages) for (const s of pg.t) assert.ok(said.includes(s), 'okunmadı: ' + s);
      await pickRound(bp, 'tap', 'k', true);
      await doneOk(bp, 'r1_book');
      await goHome(bp);
      await tapStop(bp, 'cls_book');
      await bp.waitForSelector('[data-act="rbmode"][data-m="self"]'); await bp.waitForTimeout(550);
      await tap(bp, '[data-act="rbmode"][data-m="self"]');
      await bp.waitForSelector('.rbook'); await bp.waitForTimeout(1500);
      const first = await bp.evaluate(() => window.__bubu.path.find(s => s.id === 'cls_book').pages[0].t);
      let s2 = (await spoken(bp)).map(x => x.text);
      assert.ok(first.every(s => !s2.includes(s)), 'kendi okurken cümleler okunmaz');
      assert.ok(await bp.locator('.next-btn:not([hidden])').count(), 'Devam düğmesi hemen görünür');
      await clearSpoken(bp);
      await bp.waitForTimeout(550); await tap(bp, '#rbtext .rw >> nth=1');
      await bp.waitForFunction(() => window.__spoken.length > 0, null, { timeout: 5000 });
      s2 = (await spoken(bp)).map(x => x.text);
      assert.ok(s2.length && !/\s/.test(s2[0]), 'tek kelime okunur: ' + s2.join(' | '));
      assert.deepEqual(bp.__errors, []);
    }, 'r79');
    await bp.context().close();

    const cp = await open79();
    await step('7–9 sınıf komutları: "Nini says" demeden söylenen turda el düğmesine basılır', async () => {
      await tapStop(cp, 'cls_says');
      await cp.waitForSelector('.next-btn:not([hidden])'); await cp.waitForTimeout(550); await tap(cp, '.next-btn');
      let tricks = 0;
      for (let r = 0; r < 8; r++){
        await cp.waitForSelector('#field[data-kind="says"], .stop-done', { timeout: 30000 });
        if (await cp.locator('.stop-done').count()) break;
        await cp.waitForTimeout(550);
        const d = await cp.$eval('#field', e => ({ want: e.dataset.want, answer: e.dataset.answer }));
        const n = await slotsFull(cp);
        if (d.answer === 'freeze'){ tricks++; await tap(cp, `#field [data-key="${d.want}"]`); await cp.waitForTimeout(400); await tap(cp, '.yn-btn.freeze'); }
        else await tap(cp, `#field [data-key="${d.want}"]`);
        await advance(cp, n);
      }
      await doneOk(cp, 'cls_says');
      assert.equal(tricks, 1, '7–9 yaşta bir şaşırtmaca turu var');
      const said = (await spoken(cp)).map(x => x.text);
      assert.ok(said.includes('No Nini says? Tap the hand!') && said.includes("Nini didn't say!"));
      assert.deepEqual(cp.__errors, []);
    }, 'r79');
    await cp.context().close();

    const hp = await open79({ save: { ...SAVE79, settings: { ...SAVE79.settings, showTr: false } } });
    await step('7–9: "Türkçe anlamı" kapalıyken ekranda Türkçe ipucu görünmez', async () => {
      await tapStop(hp, 'r1_find');
      await hp.waitForSelector('#field[data-kind="letter"]', { timeout: 20000 });
      assert.equal(await hp.locator('.r-hint').count(), 0);
      assert.deepEqual(hp.__errors, []);
    }, 'r79');
    await hp.context().close();

    for (const [vw, vh] of [[320, 480], [667, 320]]){
      const fp = await open79({ viewport: { width: vw, height: vh } });
      await step(`${vw}×${vh}: 7–9 duraklarının ilk iki ekranı taşmadan sığar`, async () => {
        const ids = await fp.evaluate(() => window.__bubu.path.filter(st => st.g != null && window.__bubu.groups[st.g].age === '79').map(st => st.id));
        assert.equal(ids.length, 71);
        const bad = [];
        for (const id of ids){
          const i = await fp.evaluate(id => window.__bubu.path.findIndex(st => st.id === id), id);
          await fp.evaluate(i => window.__bubu.go('stop', i), i); await fp.waitForTimeout(700);
          let f = await fits(fp); if (f.bodyOverflow > 4 || f.wide > 0 || f.docOverflow > 4) bad.push(id + '-a ' + JSON.stringify(f));
          await fp.evaluate(() => { const n = document.querySelector('.next-btn:not([hidden])'); const m = document.querySelector('[data-act="rbmode"]'); if (m) m.click(); else if (n) n.click(); });
          await fp.waitForTimeout(900);
          f = await fits(fp); if (f.bodyOverflow > 4 || f.wide > 0 || f.docOverflow > 4) bad.push(id + '-b ' + JSON.stringify(f));
        }
        await fp.screenshot({ path: path.join(SHOTS, `r79-${vw}x${vh}.png`) });
        assert.deepEqual(bad, [], 'taşan ekranlar: ' + bad.join(' | '));
        assert.deepEqual(fp.__errors, []);
      }, 'r79');
      await fp.context().close();
    }
  }

  // ---------- Kullanıcı adı ve yarış: ad ilk açılışta seçilir ve telefonda kalır; sunucuya ancak ebeveyn izniyle bağlanılır ----------
  if (want('yaris')) {
    console.log('Kullanıcı adı ve yarış');
    const KEY = 'bubu-english-v1', RENK = ['Mavi', 'Kırmızı', 'Yeşil', 'Sarı', 'Mor', 'Turuncu', 'Pembe', 'Turkuaz'], HAY = ['Kaplan', 'Tavşan', 'Panda', 'Kedi', 'Tilki', 'Aslan', 'Penguen', 'Kaplumbağa', 'Yunus', 'Baykuş', 'Koala', 'Zürafa'];
    // Sahte sunucu: gerçek SQL işlevleriyle aynı cevap biçimi (sunucu/yaris*.sql).
    const sunucu = async p => {
      p.istek = []; p.oy = {}; p.kapali = false; let no = 0; await p.unroute(/crldrjxdaabozzzatuvy\.supabase\.co/);
      await p.route(/crldrjxdaabozzzatuvy\.supabase\.co/, r => {
        const u = r.request().url().split('/').pop(), d = JSON.parse(r.request().postData() || '{}'), x = p.oy[d.p_id]; let j = null; p.istek.push([u, d]); if (p.kapali) return r.abort();
        if (u === 'nini_katil'){ const id = 'x' + ++no; p.oy[id] = { ad: `${RENK[d.p_renk]} ${HAY[d.p_hayvan]} ${d.p_sayi}`, renk: d.p_renk, hayvan: d.p_hayvan, puan: 0, k: 'k' + no }; j = { id, anahtar: 'k' + no, ad: p.oy[id].ad }; }
        else if (u === 'nini_bildir'){ if (!x || x.k !== d.p_anahtar) j = { yok: true }; else { x.puan += Math.min(30, d.p_puan); j = { ben: { puan: x.puan, sira: 2 }, liste: [{ renk: 1, hayvan: 0, ad: 'Kırmızı Kaplan 200', puan: 5000 }, { renk: x.renk, hayvan: x.hayvan, ad: x.ad, puan: x.puan, ben: true }] }; } }
        else if (u === 'nini_cik'){ j = !!x; delete p.oy[d.p_id]; }
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(j) });
      });
    };
    const HAFTA = () => { const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate()); t.setDate(t.getDate() - (t.getDay() + 6) % 7); return t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate(); };
    const ADLI = (ayar = {}, pts = 0) => ({ ...OLD_SAVE, settings: { ...(OLD_SAVE.settings || {}), ...ayar }, race: { ok: 1, v: 2, name: 'Mavi Kedi 555', icon: '🐱', col: '#5AA9E6', w: [0, 3, 555], week: HAFTA(), pts } });
    const evde = p => p.waitForSelector('.doors', { timeout: 15000 }), menu = p => p.waitForSelector('.pk-menu-act', { timeout: 15000 }), oku = p => store(p);
    const bekle = async (f, ne) => { for (let n = 0; n < 60; n++){ if (await f()) return; await new Promise(r => setTimeout(r, 150)); } assert.fail('beklenen olmadı: ' + ne); };
    const tut = async (p, sel, ms) => { const r = await p.locator(sel).boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.waitForTimeout(ms); await p.mouse.up(); };
    const cark = async p => { await tut(p, '#gear', 1400); await p.waitForSelector('.settings-modal'); };
    const kupa = async p => { await p.evaluate(() => window.__bubu.go('park')); await menu(p); await p.waitForTimeout(1600); await p.click('[data-act="racego"]'); };
    // düğme gerçekten en üstte mi (üstünü görünmeyen bir şey örtmesin)
    const ustte = (p, sel) => p.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(), y = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e.contains(y) && r.bottom <= innerHeight && r.top >= 0; }, sel);

    for (const [vw, vh, dark] of [[280, 653], [320, 480, true], [667, 320], [390, 844]]) await step(`${vw}×${vh}: oyun ilk açıldığında kullanıcı adı seçilir, ana sayfa gelir; parka ilk girişte ebeveyn izni bir kez çıkar`, async () => {
      const p = await openPage(browser, { viewport: { width: vw, height: vh }, dark: !!dark, save: null, adSor: true }); await sunucu(p);
      await p.waitForSelector('.rw-cols', { timeout: 15000 }); await p.waitForTimeout(700);
      assert.ok(await ustte(p, '.rw-ok'), '“Tamam” düğmesine dokunulabilir');
      const f = await fits(p); assert.ok(f.bodyOverflow <= 4 && f.wide <= 0 && f.docOverflow <= 4, 'ad ekranı sığar ' + JSON.stringify(f));
      await p.click('.rw-ok', { force: true }); await evde(p); const s = await oku(p);
      assert.match(s.race.name, /^\S+ \S+ [1-9]\d\d$/); assert.ok(Array.isArray(s.race.w) && !s.race.id); assert.deepEqual(p.istek, [], 'izin verilmeden sunucuya istek gitmez');
      await p.reload(); await evde(p); await p.waitForTimeout(600); assert.equal(await p.locator('.rw-cols').count(), 0);
      // parka ilk girişte ebeveyn izni bir kez sorulur: kısa yazı, ayrıntılar, iki düğme
      const izinSigar = async ne => { for (const d of ['.rz-ok', '.rz-no', '.rz-ayr']) assert.ok(await ustte(p, d), `${ne}: ${d} görünür`); const g = await fits(p); assert.ok(g.bodyOverflow <= 4 && g.wide <= 0 && g.docOverflow <= 4, ne + ' sığar ' + JSON.stringify(g)); };
      await p.click('.door-park', { force: true }); await p.waitForSelector('.rz-ok'); await p.waitForTimeout(1000); await izinSigar('izin');
      await p.click('.rz-ayr'); await p.waitForSelector('.rz-uzun:not([hidden])'); await izinSigar('ayrıntılar'); await p.click('.rz-ayr'); await p.waitForSelector('.rz-kisa:not([hidden])');
      await p.click('.rz-no'); await menu(p); assert.deepEqual(p.istek, [], '“Şimdi değil” denince istek gitmez');
      await p.reload(); await evde(p); await p.waitForTimeout(600); await p.click('.door-park', { force: true }); await menu(p); assert.equal(await p.locator('.rz-ok').count(), 0, 'bir daha kendiliğinden çıkmaz');
      await p.waitForTimeout(1500); await p.click('[data-act="racego"]'); await p.waitForSelector('.rz-ok'); assert.deepEqual(p.istek, []); assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'yaris');
    await step('ad seçimi geçilebilir: ana sayfa gelir, parka ilk girişte bir kez daha sorulur', async () => {
      const p = await openPage(browser, { save: null, adSor: true }); await p.waitForSelector('.rw-cols', { timeout: 15000 }); await p.waitForTimeout(700); await p.click('[data-act="exit"]'); await evde(p); await p.waitForTimeout(700);
      await p.click('.door-park', { force: true }); await p.waitForSelector('.rw-cols'); await p.waitForTimeout(900); await p.click('[data-act="exit"]'); await menu(p); await p.waitForTimeout(700); await p.click('[data-act="exit"]'); await evde(p); await p.waitForTimeout(700);
      await p.click('.door-park', { force: true }); await menu(p); assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'yaris');
    await step('parka girerken ad seçilince ebeveyn izni de sorulur; geri oku parka döner', async () => {
      const p = await openPage(browser, { save: null, adSor: true }); await sunucu(p); await p.waitForSelector('.rw-cols', { timeout: 15000 }); await p.waitForTimeout(700); await p.click('[data-act="exit"]'); await evde(p); await p.waitForTimeout(700);
      await p.click('.door-park', { force: true }); await p.waitForSelector('.rw-cols'); await p.waitForTimeout(900); await p.click('.rw-ok', { force: true }); await p.waitForSelector('.rz-ok', { timeout: 9000 }); await p.waitForTimeout(700);
      await p.click('[data-act="exit"]'); await menu(p); assert.equal(await p.locator('.rz-ok').count(), 0); assert.deepEqual(p.istek, []); assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'yaris');
    await step('ebeveyn izni: çift dokunuş onaylamaz; “Onayla” deyince park gelir, telefonda biriken puan taşınır, tablo kupadan açılır', async () => {
      const p = await openPage(browser, { save: ADLI({}, 70), adSor: true }); await sunucu(p); await p.evaluate(() => { window.__bubu.go('park'); document.querySelector('.rz-ok').click(); }); await p.waitForTimeout(500);
      assert.equal(await p.locator('.rz-ok').count(), 1, 'ekran gelir gelmez yapılan dokunuş sayılmaz'); assert.deepEqual(p.istek, []); await p.waitForTimeout(600);
      await p.click('.rz-ok'); await menu(p); await p.waitForTimeout(1600); assert.equal(await p.locator('.rc-table').count(), 0, 'tablo kendiliğinden açılmaz'); await p.click('[data-act="racego"]'); await p.waitForSelector('.rc-table'); await bekle(async () => ((p.oy.x1 || {}).puan) === 70, 'puan sunucuda'); await bekle(async () => (await oku(p)).race.pts === 70, 'puan telefonda');
      const s = await oku(p); assert.equal(s.settings.yaris, true); assert.equal(s.race.id, 'x1'); assert.equal(await p.locator('.rc-row').count(), 2); assert.ok(await p.locator('.rc-off').isHidden());
      assert.equal(p.istek.filter(x => x[1].p_yer).length, 0, 'izinden önce oynananlar gönderilmez'); assert.doesNotMatch(await p.locator('.rc-table').innerText(), /Deneme|örnek/i); assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'yaris');
    await step('ebeveyn köşesinden kapatınca sunucudaki kayıt silinir, ad telefonda kalır; internet yoksa silme sırada bekler', async () => {
      const p = await openPage(browser, { save: ADLI({ yaris: true }), adSor: true }); await sunucu(p); await bekle(async () => (await oku(p)).race.id === 'x1', 'katılma');
      await cark(p); await p.click('[data-k="yaris"][data-v="false"]'); await bekle(async () => !Object.keys(p.oy).length, 'silinme'); let s = await oku(p);
      assert.equal(s.settings.yaris, false); assert.ok(!s.race.id && !s.race.k); assert.equal(s.race.name, 'Mavi Kedi 555'); const n = p.istek.length; await p.waitForTimeout(1500); assert.equal(p.istek.length, n, 'kapalıyken istek gitmez');
      await p.click('.settings-modal [data-act="close"]'); await p.waitForTimeout(500); await p.evaluate(() => window.__bubu.go('park')); await menu(p); assert.equal(await p.locator('.rz-ok').count(), 0, 'ebeveyn kapattıysa parkta sorulmaz'); await p.evaluate(() => window.__bubu.go('home')); await evde(p); await p.waitForTimeout(500); await cark(p);
      await p.click('[data-k="yaris"][data-v="true"]'); await bekle(async () => (await oku(p)).race.id === 'x2', 'yeniden katılma'); p.kapali = true; await p.click('[data-k="yaris"][data-v="false"]'); await p.waitForTimeout(700);
      s = await oku(p); assert.equal(s.raceDel.length, 1); assert.ok(p.oy.x2); p.kapali = false; await p.reload(); await bekle(async () => !Object.keys(p.oy).length, 'bağlanınca silinme'); await bekle(async () => !(await oku(p)).raceDel, 'sıra boşalır'); await p.context().close();
    }, 'yaris');
    await step('sıfırlama ve profil silme sunucudaki kaydı da siler; her çocuğun adı ayrıdır', async () => {
      const p = await openPage(browser, { save: ADLI({ yaris: true }), adSor: true }); await sunucu(p); await bekle(async () => (await oku(p)).race.id === 'x1', 'katılma'); await cark(p);
      await p.fill('#prof-name', 'Ela'); await p.click('[data-act="profadd"]'); await p.waitForTimeout(700); if ((await oku(p)).me === 'p1'){ await p.click('.prof[data-id="p2"]'); await p.waitForTimeout(700); }
      let s = await oku(p); assert.equal(s.me, 'p2'); assert.ok(!s.race || !s.race.name, 'yeni çocuğun adı boş'); if (await p.locator('.settings-modal').count()) await p.click('.settings-modal [data-act="close"]'); await p.waitForTimeout(600);
      await p.click('.door-park', { force: true }); await p.waitForSelector('.rw-cols'); await p.waitForTimeout(900); await p.click('.rw-ok', { force: true }); await menu(p); await bekle(async () => Object.keys(p.oy).length === 2, 'ikinci çocuk katıldı'); await p.waitForTimeout(600); await p.click('[data-act="exit"]'); await evde(p); await p.waitForTimeout(600);
      await cark(p); await p.click('[data-act="profdel"]'); await p.waitForTimeout(300); await p.click('[data-act="profdel"]'); await bekle(async () => Object.keys(p.oy).join() === 'x1', 'silinen profilin kaydı'); s = await oku(p); assert.equal(s.race.name, 'Mavi Kedi 555');
      if (!(await p.locator('.settings-modal').count())) await cark(p); await p.click('[data-act="reset"]'); await p.waitForTimeout(300); await p.click('[data-act="reset"]'); await bekle(async () => !Object.keys(p.oy).length, 'sıfırlayınca silinme'); s = await oku(p); assert.ok(!s.race || !s.race.name); assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'yaris');
    await step('biten oyunun puanı sunucuya gider; internet yoksa tabloda söylenir ve puan sonra gider', async () => {
      const p = await openPage(browser, { save: ADLI({ yaris: true }), adSor: true }); await sunucu(p); await bekle(async () => (await oku(p)).race.id === 'x1', 'katılma'); p.kapali = true; await kupa(p); await p.waitForSelector('.rc-table'); await p.waitForTimeout(900); assert.ok(await p.locator('.rc-off').isVisible());
      p.kapali = false; await p.evaluate(() => window.__bubu.go('park')); await menu(p); await p.waitForTimeout(1500); await p.click('[data-act="racego"]'); await p.waitForSelector('.rc-table'); await p.waitForTimeout(900); assert.ok(await p.locator('.rc-off').isHidden()); await p.context().close();
    }, 'yaris');
    await step('bir ay girmeyen çocuk adını kaybetmez: sunucu kaydı silinmişse aynı adla yeniden katılır; yönetici engellediyse ad silinir', async () => {
      const p = await openPage(browser, { save: ADLI({ yaris: true }), adSor: true }); await sunucu(p); await bekle(async () => (await oku(p)).race.id === 'x1', 'katılma');
      // son görülme bir aydan eski: kayıt eskidiği için silinmiştir
      await p.addInitScript(() => { if (!sessionStorage.__eskit) return; const k = 'bubu-english-v1', s = JSON.parse(localStorage.getItem(k) || 'null'); if (s && s.race) s.race.son = Date.now() - 40 * 864e5; if (s) localStorage.setItem(k, JSON.stringify(s)); });
      await p.evaluate(() => { sessionStorage.__eskit = 1; });
      delete p.oy.x1; await p.reload(); await bekle(async () => (await oku(p)).race.id === 'x2', 'yeniden katılma'); let s = await oku(p);
      assert.equal(s.race.name, 'Mavi Kedi 555'); assert.ok(!s.raceDel); assert.equal(await p.locator('.rw-cols').count(), 0, 'ad yeniden sorulmaz');
      await p.route(/nini_bildir/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"engelli":true}' }));
      await p.reload(); await bekle(async () => !(await oku(p)).race.name, 'engelde ad silinir'); assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'yaris');
    await step('ebeveynin sildirdiği kayıt kendiliğinden geri gelmez: yakın zamanda görülmüş kayıt sunucuda yoksa ad silinir', async () => {
      const p = await openPage(browser, { save: ADLI({ yaris: true }), adSor: true }); await sunucu(p); await bekle(async () => (await oku(p)).race.son, 'ilk bildirim');
      delete p.oy.x1; await p.reload(); await bekle(async () => !(await oku(p)).race.name, 'ad silinir'); await p.waitForTimeout(800);
      assert.deepEqual(Object.keys(p.oy), [], 'sunucuda yeni kayıt açılmaz'); assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'yaris');
    await step('hafta değişince geçen haftanın puanı ve tablosu kalmaz (internet yokken de)', async () => {
      const k = ADLI({ yaris: true }, 90); k.race = { ...k.race, id: 'z9', k: 'k', week: 20200106, rank: 1, board: [[0, 3, 'Mavi Kedi 555', 90, 1], [1, 0, 'Kırmızı Kaplan 200', 80, 0]] }; delete k.race.w;
      const p = await openPage(browser, { save: k, adSor: true }); await kupa(p); await p.waitForSelector('.rc-table'); await p.waitForTimeout(400);
      assert.equal(await p.locator('.rc-row').count(), 1); assert.equal((await p.locator('.rc-row.me .rc-pts').innerText()).trim(), '0'); assert.doesNotMatch(await p.locator('.rc-row.me .rc-rank').innerText(), /🥇/, 'puansız çocuğa madalya çizilmez'); await p.context().close();
    }, 'yaris');
    await step('ad ekranından cevap gelmeden çıkılırsa sunucuda sahipsiz kayıt kalmaz', async () => {
      const k = ADLI({ yaris: true }); k.race = { ok: 1 }; const p = await openPage(browser, { save: k, adSor: true }); await sunucu(p);
      let birak; const tutulan = new Promise(r => { birak = r; }); await p.route(/nini_katil/, async r => { await tutulan; await r.fallback(); });
      await p.waitForSelector('.rw-cols', { timeout: 15000 }); await p.waitForTimeout(700); await p.click('.rw-ok', { force: true }); await p.waitForTimeout(200); await p.click('[data-act="exit"]'); await evde(p); birak();
      await bekle(async () => p.istek.some(x => x[0] === 'nini_cik'), 'silme isteği'); await bekle(async () => !Object.keys(p.oy).length, 'sunucuda kayıt kalmaz'); await p.context().close();
    }, 'yaris');
  }

  // ---------- 01.01.2027 taraması: bulunan kusurlar geri gelmesin ----------
  if (want('tarama')) {
    console.log('Tarama: kayıt ve çocuklar');
    await step('çocuğun adında < ve " olsa da düğmelerde tam görünür', async () => {
      const p = await openPage(browser, { save: { ...OLD_SAVE, me: 'p1', profiles: [{ id: 'p1', name: '<Ali>', icon: '🦊' }, { id: 'p2', name: 'Ece"<b', icon: '🐼' }] } });
      assert.equal((await p.locator('[data-act="who"] b').innerText()).trim(), '<Ali>'); await p.click('[data-act="who"]', { force: true }); await p.waitForSelector('.who-card');
      assert.deepEqual(await p.$$eval('.who-card b', e => e.map(x => x.textContent)), ['<Ali>', 'Ece"<b']); assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'tarama');
    await step('kayıt alanı doluysa çocuk değiştirmek ilerlemeyi silmez ve ebeveyne söylenir', async () => {
      const p = await openPage(browser, { save: { ...OLD_SAVE, me: 'p1', profiles: [{ id: 'p1', name: 'Ali', icon: '🦊' }, { id: 'p2', name: 'Ece', icon: '🐼' }] } });
      await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('dolu', 'QuotaExceededError'); }; });
      await p.click('[data-act="who"]', { force: true }); await p.click('.who-card[data-id="p2"]', { force: true }); await p.waitForTimeout(400);
      assert.match(await p.locator('#toast').innerText(), /değiştirilemedi/); assert.equal((await store(p)).me, 'p1'); await p.evaluate(() => window.__bubu.go('home')); assert.equal((await p.locator('[data-act="who"] b').innerText()).trim(), 'Ali'); await p.context().close();
    }, 'tarama');
    await step('iki sekme: öne gelen eski sekme, yeni ilerlemenin üstüne yazmadan önce yenilenir', async () => {
      // http üzerinden: dosyadan açılan sayfada Chromium yenilemeden sonra kaydı boş verebiliyor
      const sv = http.createServer((q, r) => { if (q.url !== '/') { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(fileURLToPath(PAGE)).pipe(r); }); await new Promise(r => sv.listen(0, r));
      const p = await openPage(browser, { url: `http://localhost:${sv.address().port}/` }); await p.evaluate(() => window.__bubu.markDone('greet1')); let n = 0; p.on('framenavigated', () => n++);
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(500); assert.equal(n, 0, 'değişiklik yoksa yenilenmez');
      await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('bubu-english-v1')); o.stars = 777; localStorage.setItem('bubu-english-v1', JSON.stringify(o)); document.dispatchEvent(new Event('visibilitychange')); });
      await p.waitForTimeout(1200); assert.equal(n, 1); await p.waitForSelector('#groups'); await p.evaluate(() => window.__bubu.markDone('greet1')); assert.ok((await store(p)).stars >= 777); await p.context().close(); sv.close();
    }, 'tarama');
    await step('mağaza uygulaması: ana kayıt okunamaz hâldeyse sağlam yedekten geri yüklenir, yedek ezilmez', async () => {
      const ctx = await browser.newContext({ viewport: { width: 375, height: 667 } }), p = await ctx.newPage();
      await p.addInitScript(() => {
        window.__adsiz = true; if (!window.name){ window.name = 'k'; localStorage.setItem('bubu-native-ok', '1'); localStorage.setItem('bubu-english-v1', '{"stars":5,"pa'); localStorage.setItem('__yedek', JSON.stringify({ 'bubu-english-v1': JSON.stringify({ stars: 41, path: { done: 0, ok: { greet1: 1 } }, settings: {} }) })); }
        window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { App: { addListener: async () => ({ remove(){} }) }, Preferences: { get: async () => ({ value: localStorage.getItem('__yedek') }), set: async o => { localStorage.setItem('__yedek', o.value); }, remove: async () => {} } } };
      });
      await p.goto(PAGE); await p.waitForTimeout(2500); const r = await p.evaluate(() => [JSON.parse(localStorage.getItem('bubu-english-v1')).stars, JSON.parse(JSON.parse(localStorage.getItem('__yedek'))['bubu-english-v1']).stars]);
      assert.deepEqual(r, [41, 41]); await ctx.close();
    }, 'tarama');
  }
  // ---------- 01.01.2027 taraması, ikinci bölüm: ses, dokunma, gezinme, uyku masalı, dostlar ----------
  if (want('tarama')) {
    console.log('Tarama: dokunma, gezinme, uyku masalı, dostlar');
    const SNC = { ...OLD_SAVE, settings: { ...OLD_SAVE.settings, durakAcik: true } };
    const durak = async (p, id) => { await p.evaluate(id => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === id)), id); await p.waitForSelector('#act'); };
    const gizle = (p, v) => p.evaluate(v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    const orta = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
    await step('resme uzun basılınca (0,9 sn) ve ekranda başka bir parmak dururken dokunma sayılır', async () => {
      const p = await openPage(browser, { save: SNC }), cdp = await p.context().newCDPSession(p);
      const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
      for (const kip of ['uzun', 'iki parmak']){
        await durak(p, 'rv_animals'); await p.waitForSelector('#field[data-want] .item'); await p.waitForTimeout(1200);
        const w = await p.evaluate(() => document.querySelector('#field').dataset.want), [x, y] = await orta(p, `#field [data-key="${w}"]`);
        await p.evaluate(() => { window.__tik = 0; if (!window.__say){ window.__say = 1; document.addEventListener('click', e => { if (e.target.closest('.item')) window.__tik++; }, true); } });
        if (kip === 'uzun'){ await T('touchStart', [[x, y, 1]]); await p.waitForTimeout(900); await T('touchEnd', []); }
        else { await T('touchStart', [[8, 300, 1]]); await p.waitForTimeout(200); await T('touchStart', [[8, 300, 1], [x, y, 2]]); await p.waitForTimeout(90); await T('touchEnd', [[x, y, 2]]); }
        await p.waitForTimeout(500); if (kip !== 'uzun') await T('touchEnd', [[8, 300, 1]]).catch(() => {});
        assert.equal(await p.evaluate(() => window.__tik), 1, kip + ': tam bir kez sayılmalı');
        assert.ok(await p.evaluate(() => !!document.querySelector('#field .chosen, .slot.full')), kip + ': doğru cevap sayılmalı');
      }
      assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'tarama');
    await step('bölüm kartına çift dokunuş altındaki konuyu açmaz; ayrı bir dokunuş hemen çalışır', async () => {
      const p = await openPage(browser, { save: SNC }); await p.evaluate(() => window.scrollTo(0, 0));
      const k = p.locator('.sec-card').nth(0); await k.scrollIntoViewIfNeeded(); const b = await k.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      await p.touchscreen.tap(x, y); await p.waitForTimeout(120); await p.touchscreen.tap(x, y); await p.waitForTimeout(700);
      assert.equal(await p.locator('.group-head.sec-head').count(), 1); assert.equal(await p.locator('#road').count(), 0);
      await p.evaluate(() => { window.__bubu.go('group', 'animals'); document.querySelector('#road .stop.now, #road .stop').click(); }); await p.waitForTimeout(500); assert.equal(await p.locator('#act').count(), 1);
      await p.context().close();
    }, 'tarama');
    await step('kitap kapağı açıkken ekran dönünce kapak yeni ekrana göre ölçülür', async () => {
      const p = await openPage(browser, { save: SNC }); const i = await p.evaluate(() => window.__bubu.path.findIndex(s => s.type === 'adventure' && s.story && !s.story.calm && !s.story.places));
      const olc = () => p.evaluate(() => { const r = document.querySelector('.sb-jacket').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); });
      await p.evaluate(i => window.__bubu.go('stop', i), i); await p.waitForSelector('.sb-jacket'); await p.waitForTimeout(900);
      await p.setViewportSize({ width: 667, height: 375 }); await p.waitForTimeout(900); const a = await olc();
      await p.evaluate(i => { window.__bubu.go('sec', 0); window.__bubu.go('stop', i); }, i); await p.waitForSelector('.sb-jacket'); await p.waitForTimeout(900); const b = await olc();
      a.forEach((v, k) => assert.ok(Math.abs(v - b[k]) <= 3, `dönünce ${a}, baştan açınca ${b}`)); assert.ok(a[3] <= 375, 'kapak ekrana sığar'); await p.context().close();
    }, 'tarama');
    await step('durak uygulama arka plandayken açılırsa dönünce takılmaz; tekerlemenin ritmi arka planda susar', async () => {
      const p = await openPage(browser, { save: SNC }); await gizle(p, true); await durak(p, 'rv_animals'); await p.waitForTimeout(500); await clearSpoken(p);
      await gizle(p, false); await p.waitForTimeout(300); await p.touchscreen.tap(6, 400); await p.waitForTimeout(1500);
      assert.ok((await spoken(p)).length > 0, 'dönüp dokununca Nini konuşmalı');
      await p.evaluate(() => { const s = window.__bubu.sfx; window.__vur = 0; const b = s.beat.bind(s); s.beat = x => { window.__vur++; return b(x); }; });
      await durak(p, 'chant1'); await p.waitForFunction(() => window.__vur >= 3, null, { timeout: 15000 }); await gizle(p, true); await p.waitForTimeout(200);
      const n = await p.evaluate(() => window.__vur); await p.waitForTimeout(1500); assert.equal(await p.evaluate(() => window.__vur), n, 'arka planda ritim sürmemeli'); await p.context().close();
    }, 'tarama');
    await step('karanlıkta dinle: uygulama uzun süre kapalı kalıp sabah açılınca siyah örtü kalkar', async () => {
      const p = await openPage(browser, { save: SNC }); await p.evaluate(() => window.__bubu.go('group', 'bedtime')); await p.click('[data-act="darkmenu"]', { force: true }); await p.click('[data-act="darkgo"]', { force: true });
      await p.waitForSelector('#dark-veil', { state: 'attached' }); await gizle(p, true); await p.evaluate(() => { const D = Date.now; Date.now = () => D() + 8 * 3600000; }); await gizle(p, false); await p.waitForTimeout(500);
      assert.equal(await p.locator('#dark-veil').count(), 0); assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'tarama');
    await step('gardıropta on iki giysinin hepsine ulaşılır (telefon dik, yatay ve tablet)', async () => {
      for (const [w, h] of [[375, 548], [667, 320], [820, 1180]]){
        const giysi = ['clothes:hat', 'clothes:scarf', 'clothes:cap', 'clothes:boots', 'clothes:shoes', 'clothes:T-shirt', 'clothes:dress', 'clothes:jacket', 'clothes:gloves', 'clothes:glasses', 'clothes:socks', 'clothes:trousers'];
        const p = await openPage(browser, { viewport: { width: w, height: h }, save: { ...SNC, pet: { kind: 'puppy', day: 1, step: 0, days: 0, v: 3, closet: giysi, items: [] } } });
        await p.evaluate(() => window.__bubu.go('pet')); await p.waitForSelector('[data-to="closet"]'); await p.waitForTimeout(500); await p.click('[data-to="closet"]', { force: true }); await p.waitForSelector('.field.closet .item'); await p.waitForTimeout(600);
        const r = await p.evaluate(async () => { const kotu = [], its = [...document.querySelectorAll('.field.closet .item')]; for (const e of its){ e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); await new Promise(r => setTimeout(r, 30)); const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (!t || t.closest('.item') !== e) kotu.push(e.dataset.key); } return { n: its.length, kotu }; });
        assert.ok(r.n >= 8, `${w}×${h}: ${r.n} giysi`); assert.deepEqual(r.kotu, [], `${w}×${h}: ulaşılamayan`); await p.context().close();
      }
    }, 'tarama');
    await step('"Sıfırla" çocuğun adını da siler; ad boş bırakılabilir', async () => {
      const p = await openPage(browser, { save: { ...SNC, me: 'p1', profiles: [{ id: 'p1', name: 'Zeynep', icon: '🦊' }] } });
      await p.evaluate(() => { window.__bubu.settings(); document.querySelector('[data-act=reset]').click(); document.querySelector('[data-act=reset]').click(); }); await p.waitForTimeout(600);
      assert.equal(/Zeynep/.test(await p.evaluate(() => JSON.stringify(Object.assign({}, localStorage)))), false, 'ad hiçbir kayıtta kalmaz');
      await p.evaluate(() => { window.__bubu.settings(); document.querySelector('#prof-name').value = 'Ada'; document.querySelector('[data-act=profname]').click(); }); await p.waitForTimeout(300);
      await p.evaluate(() => { window.__bubu.settings(); document.querySelector('#prof-name').value = ''; document.querySelector('[data-act=profname]').click(); }); await p.waitForTimeout(300);
      assert.equal(/Ada/.test(await p.evaluate(() => localStorage.getItem('bubu-english-v1'))), false); await p.context().close();
    }, 'tarama');
    await step('adını yaz: birleşik işaretli harf (ş = s + işaret) ve uzun ad doğru yazılır', async () => {
      for (const [ad, harf] of [['Ays\u0327e', 'Ayşe'], ['Abdurrahmanoğlu', 'Abdurrahmanoğl']]){
        const p = await openPage(browser, { save: { ...SNC, me: 'p1', profiles: [{ id: 'p1', name: ad, icon: '🦊' }] } });
        const id = await p.evaluate(() => window.__bubu.path.find(s => s.name && /name/.test(s.id)).id); await durak(p, id); await p.waitForTimeout(700);
        assert.match((await p.locator('#act').innerText()).replace(/\s+/g, ''), new RegExp(harf), ad); await p.context().close();
      }
    }, 'tarama');
    await step('mağaza uygulaması (iPhone): çalışma kâğıdı sistemin yazdırma penceresini ister', async () => {
      const ctx = await browser.newContext({ viewport: { width: 375, height: 667 } }), p = await ctx.newPage();
      await p.addInitScript(() => { window.__adsiz = true; window.__kagit = []; const f = { postMessage: v => window.__kagit.push(v) }; window.webkit = { messageHandlers: { niniAwake: { postMessage(){} }, niniPrint: f } };
        window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { App: { addListener: async () => ({ remove(){} }) }, Preferences: { get: async () => ({ value: null }), set: async () => {} } } }; });
      await p.goto(PAGE); await p.waitForFunction(() => window.__bubu); await p.waitForTimeout(800); await p.evaluate(() => window.__bubu.go('group', 'animals')); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('[data-act="sheet"]').click()); await p.waitForSelector('#ws-ios');
      const b = await p.locator('#ws-ios').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.waitForTimeout(1800); await p.mouse.up(); await p.waitForTimeout(400);
      assert.deepEqual(await p.evaluate(() => window.__kagit.filter(v => typeof v === 'string').length), 1); await ctx.close();
    }, 'tarama');
  }
  // ---------- 01.01.2027 incelemesinde çıkanlar: geri hareketi, avuç, iki parmak, ad kutusu, yazdırma ----------
  if (want('tarama')) {
    console.log('Tarama: geri hareketi, avuç, iki parmak, yazdırma');
    const SNC = { ...OLD_SAVE, settings: { ...OLD_SAVE.settings, durakAcik: true } };
    const parmak = async p => { const c = await p.context().newCDPSession(p), par = {}; const g = (type, l) => c.send('Input.dispatchTouchEvent', { type, touchPoints: l || Object.values(par) });
      return { bas: async (id, x, y) => { par[id] = { x, y, id }; await g('touchStart'); }, kay: async (id, x, y) => { par[id] = { x, y, id }; await g('touchMove'); }, kaldir: async id => { const q = par[id]; delete par[id]; await g('touchEnd', [q]); } }; };
    const merkez = (p, sel, n = 0) => p.evaluate(([s, n]) => { const r = document.querySelectorAll(s)[n].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [sel, n]);
    await step('web: durakta telefonun geri hareketi sırayla konu, bölüm ve ana sayfayı açar; geri giderken yeni kayıt eklenmez', async () => {
      const p = await openPage(browser, { save: SNC }); const derin = () => p.evaluate(() => (history.state && history.state.bubuAct) || 0);
      await p.locator('.sec-card').nth(0).click(); await p.waitForSelector('.sec-head'); await p.locator('.gcard').nth(0).click(); await p.waitForSelector('#road'); assert.equal(await derin(), 3, 'basamaklar dokunuşta eklenir');
      await p.evaluate(() => document.querySelector('#road .stop.now, #road .stop').click()); await p.waitForSelector('#act');
      await p.evaluate(() => { window.__ek = 0; const h = history.pushState.bind(history); history.pushState = (...a) => { window.__ek++; h(...a); }; });
      await p.goBack(); await p.waitForSelector('#road'); assert.equal(await p.locator('#act').count(), 0);
      await p.goBack(); await p.waitForSelector('.sec-head'); assert.equal(await p.locator('#road').count(), 0);
      await p.goBack(); await p.waitForSelector('body.on-home'); await p.waitForTimeout(300); assert.equal(await derin(), 0, 'ana sayfada basamak kalmaz');
      assert.equal(await p.evaluate(() => window.__ek), 0, 'geri hareketi içinde eklenen kaydı tarayıcı atlar ve siteden çıkarır');
      await p.locator('.sec-card').nth(0).click(); await p.waitForSelector('.sec-head'); await p.click('.back-btn'); await p.waitForSelector('body.on-home'); await p.waitForTimeout(300); assert.equal(await derin(), 0);
      assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'tarama');
    await step('yazarken avuç değince kalem izi parmakla avuç arasında gidip gelmez', async () => {
      const p = await openPage(browser, { save: SNC }), f = await parmak(p);
      await p.evaluate(() => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.type === 'write')));
      await p.waitForFunction(() => { const s = document.querySelector('.tr-svg'); return s && document.querySelector('.tr-pt') && !s.parentElement.dataset.busy; }, null, { timeout: 40000 }); await p.waitForTimeout(600);
      const n = await p.evaluate(() => [...document.querySelectorAll('.tr-svg .tr-pt')].map(c => { const r = c.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })), k = await p.evaluate(() => { const r = document.querySelector('.tr-svg').getBoundingClientRect(); return [r.x + r.width * .9, r.y + r.height * .92]; });
      await f.bas(1, ...n[0]); await f.bas(2, ...k);
      for (let i = 1; i < 4; i++){ await f.kay(1, ...n[i]); await p.waitForTimeout(25); await f.kay(2, k[0] + (i % 2) * 2, k[1]); await p.waitForTimeout(25); }
      const iz = await p.evaluate(() => { const d = [...document.querySelectorAll('.tr-svg path')].map(x => x.getAttribute('d') || '').find(d => (d.match(/M/g) || []).length === 2) || ''; return d.split('M').filter(Boolean).map(a => { const q = a.split('L').map(z => z.split(' ').map(Number)); let u = 0; for (let i = 1; i < q.length; i++) u = Math.max(u, Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); return [q.length, u]; }); });
      assert.equal(iz.length, 2, 'her parmağın izi ayrı'); assert.ok(iz.every(x => x[0] > 1 && x[1] < 90), 'iki iz arasında çizgi yok: ' + JSON.stringify(iz));
      await f.kaldir(2); await f.kaldir(1); await p.context().close();
    }, 'tarama');
    await step('iki parmak iki nesneye değince ilk kayan sürüklenir; ekranda dinlenen parmak kalkınca altındaki düğmeye basılmış sayılmaz', async () => {
      const p = await openPage(browser, { save: SNC }), f = await parmak(p);
      await p.evaluate(() => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.type === 'market'))); await p.waitForSelector('#act');
      const N = () => p.evaluate(() => [...document.querySelectorAll('[data-item]')].filter(e => !e.disabled && e.getBoundingClientRect().width > 10).map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
      let ok = false;
      for (let t = 0; t < 14 && !ok; t++){
        const y = await N(); if (y.length < 2){ await p.waitForTimeout(1000); continue; }
        await f.bas(1, ...y[0]); await p.waitForTimeout(40); await f.bas(2, ...y[1]); await p.waitForTimeout(40);
        for (let i = 1; i <= 6; i++){ await f.kay(1, y[0][0], y[0][1] - 8 * i); await p.waitForTimeout(20); }
        ok = await p.evaluate(() => { const g = document.querySelector('.drag-ghost'); return !!g && g.dataset.name === document.querySelectorAll('[data-item].dragging')[0].dataset.name; });
        await f.kaldir(1); await p.waitForTimeout(500); await f.kaldir(2); await p.waitForTimeout(900);
      }
      assert.ok(ok, 'ilk parmak sürükleyebilmeli');
      const [x, y] = await merkez(p, '[data-act="exit"]');
      await f.bas(1, x, y); await p.waitForTimeout(900); await f.bas(2, 187, 300); await p.waitForTimeout(80); await f.kaldir(2); await p.waitForTimeout(300); await f.kaldir(1); await p.waitForTimeout(900);
      assert.equal(await p.locator('#act').count(), 1, 'dinlenen parmak durağı kapatmamalı');
      assert.deepEqual(p.__errors, []); await p.context().close();
    }, 'tarama');
    await step('"Adı kaydet"e iki kez dokunmak adı silmez; "Çocuk ekle" aynı adı ikinci çocuğa vermez', async () => {
      const p = await openPage(browser, { save: SNC }); const adlar = () => p.evaluate(() => JSON.parse(localStorage.getItem('bubu-english-v1')).profiles.map(q => q.name));
      await p.evaluate(() => window.__bubu.settings()); await p.waitForSelector('#prof-name'); await p.fill('#prof-name', 'E"<la');
      for (let i = 0; i < 2; i++){ await p.evaluate(() => document.querySelector('[data-act="profname"]').click()); await p.waitForTimeout(200); }
      assert.equal((await adlar())[0], 'E"<la'); assert.equal(await p.inputValue('#prof-name'), 'E"<la');
      await p.evaluate(() => document.querySelector('[data-act="profadd"]').click()); await p.waitForTimeout(300); assert.deepEqual(await adlar(), ['E"<la', '']);
      await p.context().close();
    }, 'tarama');
    await step('çalışma kâğıdı: tarayıcı arka planları yazdırmasa da resimler basılır', async () => {
      const p = await openPage(browser, { save: SNC }); await p.evaluate(() => window.__bubu.go('group', 'animals')); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-act="sheet"]').click()); await p.waitForSelector('.ws-page'); await p.waitForTimeout(600);
      const say = async b => (await p.pdf({ format: 'A4', printBackground: b })).toString('latin1').split('/Subtype /Image').length - 1;
      const var_ = await say(true), yok = await say(false); assert.ok(var_ > 5, 'kâğıtta resim var: ' + var_); assert.equal(yok, var_, 'arka plan kapalıyken de aynı resimler basılır');
      await p.context().close();
    }, 'tarama');
  }

  console.log('Azaltılmış hareket ve klavye');
  if (want('a11y')) {
  page = await openPage(browser, { reducedMotion: true, save: { ...OLD_SAVE, story: { picnic: { plays: 2, stickers: [] } } } });
  await step('azaltılmış harekette ikinci yanlışta durağan halka ipucu', async () => {
    await tapStop(page, 'picnic'); await page.waitForTimeout(550); await tap(page, '.next-btn');
    await nextVisible(page); await waitFor(page, '#field'); await page.waitForTimeout(600);
    for (const k of ['vegetables:carrot', 'fruits:banana']){ await tap(page, `#field [data-key="${k}"]`); await tap(page, '#basket'); await page.waitForTimeout(200); }
    const sh = await page.$eval('#field [data-key="fruits:apple"]', e => getComputedStyle(e).boxShadow);
    assert.ok(/\b10px\b/.test(sh), 'durağan halka yok: ' + sh);
  });
  await step('klavye: Tab + Enter ile elma seçilip sepete konur', async () => {
    await page.focus('#field [data-key="fruits:apple"]'); await page.keyboard.press('Enter');
    await page.focus('#basket'); await page.keyboard.press('Enter');
    await waitFor(page, '.teach .blob');
  });
  await step('Escape ile ana sayfaya çıkılır', async () => {
    await page.keyboard.press('Escape');
    await page.waitForSelector('.feature, #road', { timeout: 5000 });
  });
  await page.context().close();
  }

  console.log('Tablet');
  if (want('tablet')) {
    {
      // Tablet yatayken (düzen 800×600) rakam yazma alanı eskiden boşuna yarı boya iniyordu; eski iPhone/iPad'de parmak da yanlış yere düşüyordu.
      const yp = await openPage(browser, { viewport: { width: 800, height: 600 } });
      await step('tablet yatay: rakam yazma alanı küçülmez, kutu küçültülse de çizgi parmakla izlenince ilerler', async () => {
        await yp.waitForSelector('#groups');
        await yp.evaluate(() => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === 'wn_rev10')));
        await yp.waitForSelector('#tr-svg', { timeout: 20000 }); await yp.waitForSelector('#field:not([data-busy])', { timeout: 20000 }); await yp.waitForTimeout(600);
        const r = await yp.evaluate(() => { const s = document.querySelector('#tr-svg'), R = s.getBoundingClientRect(); return { olcek: getComputedStyle(s.closest('.wr-wrap')).scale, h: Math.round(R.height) }; });
        assert.equal(r.olcek, 'none', 'yazma alanı küçültülmemeli: ' + JSON.stringify(r));
        assert.ok(r.h >= 220, 'yazma alanı küçük kaldı: ' + JSON.stringify(r));
        const iz = await yp.evaluate(async () => {
          const s = document.querySelector('#tr-svg'), f = document.querySelector('#field'), bekle = ms => new Promise(res => setTimeout(res, ms)), once = +f.dataset.at || 0;
          let enCok = once;      // çizim bitince hemen sıradaki rakama geçilebilir: ilerleme o an yakalanır
          const goz = new MutationObserver(() => { const x = document.querySelector('#field'); if (x) enCok = Math.max(enCok, +x.dataset.at || 0); }); goz.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-at'] });
          s.closest('.wr-wrap').style.scale = '.6';
          for (const el of s.querySelectorAll('.tr-guide')){
            const R = s.getBoundingClientRect(), v = s.viewBox.baseVal, k = Math.min(R.width / v.width, R.height / v.height), ox = R.left + (R.width - v.width * k) / 2, oy = R.top + (R.height - v.height * k) / 2;
            const L = el.getTotalLength(), ev = (ad, q) => s.dispatchEvent(new PointerEvent(ad, { bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: ox + q.x * k, clientY: oy + q.y * k }));
            ev('pointerdown', el.getPointAtLength(0)); for (let d = 4; d <= L; d += 4) ev('pointermove', el.getPointAtLength(d)); ev('pointermove', el.getPointAtLength(L)); ev('pointerup', el.getPointAtLength(L)); await bekle(350);
          }
          await bekle(300); goz.disconnect();
          return { once, enCok };
        });
        assert.ok(iz.enCok > iz.once + 5, 'çizgi izlenince ilerlemeli: ' + JSON.stringify(iz));
        assert.deepEqual(yp.__errors, []);
      });
      await yp.context().close();
    }
    {
      // iOS 15 (ve eski Android WebView) "overflow-x:clip" bilmez: sağdan kayarak açılan sayfa orada kırpılmaz ve sayfa geçiş boyunca
      // yana genişler (iOS 15.5 simülatöründe ölçüldü). Koşul burada kurulur: kırpma kapatılır, uygulamanın o cihazlar için yazdığı
      // kural (@supports not (overflow-x:clip)) elle devreye sokulur. Kural yokken taşma ölçülebilmeli, kuralla hiç olmamalı.
      const ep = await openPage(browser, { viewport: { width: 375, height: 667 } });
      await step('eski iPhone (iOS 15): konu ve bölüm sayfası açılırken sayfa yana genişlemez', async () => {
        await ep.waitForSelector('#groups');
        const r = await ep.evaluate(async () => {
          const de = document.documentElement, bekle = ms => new Promise(res => setTimeout(res, ms));
          const olc = async (v, k) => {
            window.__bubu.go('home'); await bekle(500); window.__bubu.go(v, k);
            let m = 0; const t = performance.now();
            while (performance.now() - t < 450){ m = Math.max(m, de.scrollWidth - de.clientWidth); await new Promise(requestAnimationFrame); }
            return m;
          };
          let kural = '';
          for (const sh of document.styleSheets) for (const cr of sh.cssRules) if (cr.constructor.name === 'CSSSupportsRule' && /not\s*\(overflow-x:\s*clip\)/.test(cr.conditionText)) kural += [...cr.cssRules].map(x => x.cssText).join('\n');
          const kirpmasiz = document.createElement('style'); kirpmasiz.textContent = '#app{overflow-x:visible !important}'; document.head.appendChild(kirpmasiz);
          const once = await olc('group', 'animals');
          const eski = document.createElement('style'); eski.textContent = kural; document.body.appendChild(eski);      // uygulamanın stilinden sonra gelsin (gerçekte aynı dosyada, sonra yazılı)
          const sonra = Math.max(await olc('group', 'animals'), await olc('sec', 0));
          kirpmasiz.remove(); eski.remove();
          return { kural, once, sonra };
        });
        assert.ok(/animation-name:\s*view-in/.test(r.kural), 'eski cihazlar için geçiş kuralı yok: ' + JSON.stringify(r));
        assert.ok(r.once > 20, 'deney düzeneği taşmayı ölçemiyor: ' + JSON.stringify(r));
        assert.ok(r.sonra <= 1, 'sayfa geçişte yana genişliyor: ' + JSON.stringify(r));
        assert.deepEqual(ep.__errors, []);
      });
      // iOS 15 ve öncesinde tarayıcının kendi stili düğmelere 2 piksel dış boşluk verir (iOS 16'da sıfır). Sıfırlanmazsa kartlar
      // 4 piksel daralır, araları açılır, bazı kart adları küçülür (31.12.2026, iOS 15.5 ile 16.2 simülatör ölçüleri karşılaştırılarak bulundu).
      await step('eski iPhone (iOS 15): tarayıcının düğmelere verdiği 2 piksel dış boşluk sıfırlanır (kartlar daralmaz, sayfa uzamaz)', async () => {
        const r = await ep.evaluate(async () => {
          const bekle = ms => new Promise(res => setTimeout(res, ms));
          const olc = async () => {
            const o = {};
            for (const [v, k] of [['home'], ['sec', 2], ['group', 'animals'], ['group', 'adventure']]){
              window.__bubu.go(v, k); await bekle(v === 'home' ? 1000 : 700);
              const a = document.getElementById('app');      // düzen ölçüleri (offset): basılma ve giriş animasyonları karışmaz
              o[v + (k == null ? '' : ' ' + k)] = Math.round(a.scrollHeight) + ' / ' + [...a.querySelectorAll('button')].reduce((s, e) => s + e.offsetWidth, 0);
            }
            return o;
          };
          const asil = await olc();
          // eski iOS'un kendi stili yerine: sayfanın en başına yazılır, uygulamanın aynı güçteki kuralı onu ezer
          const ua = document.createElement('style'); ua.textContent = 'button,input,select,textarea{margin:2px}'; document.head.insertBefore(ua, document.head.firstChild);
          const eski = await olc();
          ua.textContent = 'button,input,select,textarea{margin:2px !important}';      // düzenek duyarlı mı: sıfırlama ezilince ölçü değişmeli
          const ezik = await olc();
          ua.remove();
          return { asil, eski, ezik };
        });
        assert.deepEqual(r.eski, r.asil, 'düğmelerin dış boşluğu sıfırlanmıyor: ' + JSON.stringify(r));
        assert.ok(Object.keys(r.asil).every(k => r.ezik[k] !== r.asil[k]), 'deney düzeneği dış boşluğu ölçemiyor: ' + JSON.stringify(r));
        assert.deepEqual(ep.__errors, []);
      });
      await ep.context().close();
      // Ana sayfadaki büyük "oyna" kartının halkası 2,4 saniyede bir büyüyerek söner. Tablet genişliğinde (düzen 600 piksel) büyüyen
      // halka sayfanın sağ kenarını aşar; kırpma bilmeyen cihazda sayfa her atışta yana genişler (iPad iOS 15.5 simülatöründe
      // "ana sayfa 2px" ölçüldü; tek anlık ölçüme dört denemede bir kez denk gelmişti). O cihazlarda halka büyümeden söner.
      const tp = await openPage(browser, { viewport: { width: 810, height: 1080 }, mobile: true });
      await step('eski iPad (iOS 15): ana sayfadaki "oyna" kartının atan halkası sayfayı yana genişletmez', async () => {
        await tp.waitForSelector('.play-big');
        const r = await tp.evaluate(async () => {
          const de = document.documentElement, bekle = ms => new Promise(res => setTimeout(res, ms));
          const olc = async () => {      // halkanın bir tam atışı boyunca her karede
            window.__bubu.go('sec', 0); await bekle(300); window.__bubu.go('home'); await bekle(450);
            let m = 0; const t = performance.now();
            while (performance.now() - t < 2700){ m = Math.max(m, de.scrollWidth - de.clientWidth); await new Promise(requestAnimationFrame); }
            return m;
          };
          let kural = '';
          for (const sh of document.styleSheets) for (const cr of sh.cssRules) if (cr.constructor.name === 'CSSSupportsRule' && /not\s*\(overflow-x:\s*clip\)/.test(cr.conditionText)) kural += [...cr.cssRules].map(x => x.cssText).join('\n');
          const kirpmasiz = document.createElement('style'); kirpmasiz.textContent = '#app{overflow-x:visible !important}'; document.head.appendChild(kirpmasiz);
          const once = await olc();
          const eski = document.createElement('style'); eski.textContent = kural; document.body.appendChild(eski);
          const sonra = await olc();
          const halka = getComputedStyle(document.querySelector('.play-big'), '::after').animationName;
          kirpmasiz.remove(); eski.remove();
          return { en: innerWidth, kural: kural.length, once, sonra, halka };
        });
        assert.equal(r.en, 600, 'tablet düzeni kurulmadı: ' + JSON.stringify(r));
        assert.ok(r.once >= 2, 'deney düzeneği halkanın taşmasını ölçemiyor: ' + JSON.stringify(r));
        assert.equal(r.halka, 'pbring-eski', 'eski cihazlar için halka kuralı yok: ' + JSON.stringify(r));
        assert.equal(r.sonra, 0, 'halka sayfayı yana genişletiyor: ' + JSON.stringify(r));
        assert.deepEqual(tp.__errors, []);
      });
      await tp.context().close();
    }
    // Kısa kenarı 700 pikselden büyük ekranda düzen 600 piksellik kısa kenara göre kurulur, tarayıcı büyütür.
    for (const vp of [{ width: 1032, height: 1376 }, { width: 1280, height: 800 }, { width: 412, height: 915 }]){
      page = await openPage(browser, { viewport: vp, mobile: true, save: { ...OLD_SAVE, path: { ok: {} }, story: { picnic: { plays: 2, stickers: [] } } } });
      await step(`${vp.width}×${vp.height} (${Math.min(vp.width, vp.height) >= 700 ? 'tablet' : 'telefon'}): sayfa ${Math.min(vp.width, vp.height) >= 700 ? 'büyütülür' : 'büyütülmez'}, sığar, dokunma ve sürükleme doğru yere gider`, async () => {
        const short = Math.min(vp.width, vp.height), target = short >= 700 ? Math.round(vp.width * 600 / short) : vp.width;
        await page.waitForSelector('#groups');
        const iw = await page.evaluate(() => innerWidth);
        assert.ok(Math.abs(iw - target) <= 2, `düzen genişliği ${iw}, beklenen ${target}`);
        const f0 = await fits(page); assert.ok(f0.wide <= 1, 'ana sayfa yatay taşıyor: ' + f0.wide);
        // Sınıflandırma: her turda doğru kutuya dokunulur; her turda ekran sığar, hiçbir parça dışarıda kalmaz.
        await tapStop(page, 'sort_animals');
        await page.waitForSelector('#field[data-kind]', { timeout: 20000 }); await page.waitForTimeout(600);
        await playLearnStop(page, { teach: 0, fitEach: true });
        await waitFor(page, '.stop-done', 20000);
        await page.screenshot({ path: path.join(SHOTS, `tablet-${vp.width}x${vp.height}-sort.png`) });
        await tap(page, '.end-actions [data-act="exit"]'); await page.waitForSelector('#road');
        // Piknik: elma gerçek sürüklemeyle sepete taşınır.
        await tapStop(page, 'picnic'); await page.waitForTimeout(550); await tap(page, '.next-btn');
        await nextVisible(page); await waitFor(page, '#field'); await page.waitForTimeout(600);
        await drag(page, '#field [data-key="fruits:apple"]', '#basket');
        await waitFor(page, '.teach .blob');
        await page.screenshot({ path: path.join(SHOTS, `tablet-${vp.width}x${vp.height}-picnic.png`) });
        assert.deepEqual(page.__errors, []);
      });
      await page.context().close();
    }
  }

  await browser.close();
  { // bilgi: kaydı olmayan cümleler (uyku masallarının yumuşak "~" kayıtları sayılır; Türkçe ses denemeleri ve harf sesi yaklaşık okunuşları hariç)
    const CLIPS = JSON.parse(fs.readFileSync(path.join(here, '..', 'audio', 'us.json'), 'utf8')).clips;
    const miss = [...SAID_ALL].filter(t => !CLIPS[t] && !CLIPS['~' + t] && !(SND_VALS || []).includes(t) && !/[çğıöşüÇĞİÖŞÜ]/.test(t)).sort();
    console.log(`\nKaydı olmayan, cihaz sesine düşen cümleler (${miss.length}):` + (miss.length ? '\n  ' + miss.join('\n  ') : ' yok'));
  }
  const fails = results.filter(r => r[0] === 'FAIL');
  console.log(`\n${results.length - fails.length}/${results.length} geçti. Ekran görüntüleri: ${SHOTS}`);
  process.exit(fails.length ? 1 : 0);
})();

// Dil paketi denetimi: diller/<kod>.js içindeki çeviriler tam mı, o dildeki her durak baştan sona oynanıyor mu?
// Kullanım: node ingilizce-oyun/test/dil.mjs de            -> bütün duraklar, iki ekran boyunda (DIL_AYNI=24: aynı anda 24 sayfa)
//           node ingilizce-oyun/test/dil.mjs de animals1   -> yalnızca adı geçen duraklar
//           node ingilizce-oyun/test/dil.mjs de --liste    -> yalnızca seslendirilecek cümlelerin listesi (diller/de-cumleler.txt)
// Konuşma motoru sahtedir (ses çalmaz); söylenen her cümle kaydedilir.
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const [kod = 'de', ...rest] = process.argv.slice(2);
const LISTE = rest.includes('--liste'), secili = rest.filter(x => !x.startsWith('--'));
const PAGE = pathToFileURL(path.join(here, '..', 'index.html')).href + '?dil=' + kod;
const SHOTS = path.join(here, 'shots', 'dil-' + kod); fs.mkdirSync(SHOTS, { recursive: true });
const AYNI = +process.env.DIL_AYNI || 10;      // aynı anda açık sayfa
const EKRAN = [[375, 548], [667, 320]];

function sahteSes(kod){
  window.__spoken = [];
  const voices = [{ name: 'Samantha', lang: 'en-US', localService: true, default: true, voiceURI: 'en' }, { name: 'Deneme', lang: kod + '-' + kod.toUpperCase(), localService: true, voiceURI: kod }, { name: 'Yelda', lang: 'tr-TR', localService: true, voiceURI: 'tr' }];
  class U extends EventTarget { constructor(t){ super(); this.text = t; this.lang = ''; this.voice = null; this.rate = this.pitch = this.volume = 1; this.onend = this.onerror = null; } }
  let q = [], cur = null, timer = 0;
  const fire = (u, type) => { const ev = new Event(type); if (type === 'error') ev.error = 'interrupted'; u.dispatchEvent(ev); const h = u['on' + type]; if (h) h(ev); };
  const next = () => { cur = q.shift() || null; if (!cur) return; if (cur.text.trim()) window.__spoken.push({ text: cur.text, lang: cur.lang, voice: cur.voice && cur.voice.name }); timer = setTimeout(() => { const u = cur; cur = null; fire(u, 'end'); next(); }, 45); };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { get speaking(){ return !!cur; }, get pending(){ return q.length > 0; }, paused: false, speak(u){ q.push(u); if (!cur) next(); },
    cancel(){ clearTimeout(timer); const all = (cur ? [cur] : []).concat(q); q = []; cur = null; all.forEach(u => fire(u, 'error')); }, pause(){}, resume(){}, getVoices(){ return voices; }, onvoiceschanged: null } });
  window.SpeechSynthesisUtterance = U;
}
const browser = await chromium.launch();
const hata = [];
async function ac(w, h, kayit){
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  const p = await ctx.newPage(); p.__err = [];
  p.on('pageerror', e => p.__err.push('sayfa hatası: ' + e.message)); p.on('console', m => { if (m.type() === 'error') p.__err.push('konsol: ' + m.text()); });
  await p.addInitScript(sahteSes, kod);
  if (kayit) await p.addInitScript(([k, s]) => { if (window.name !== 'x'){ localStorage.setItem(k, JSON.stringify(s)); window.name = 'x'; } }, kayit);
  await p.goto(PAGE); await p.waitForSelector('#app *'); await p.waitForTimeout(300);
  return p;
}

/* ---------- 1) Sözlük denetimi: duraklarda geçen her cümlenin karşılığı var mı? ---------- */
const p0 = await ac(375, 667);
const S = await p0.evaluate(() => {
  const B = window.__bubu, soz = B.dil.soz, gerek = {}, ekle = (t, nerede) => { if (t && !gerek[t]) gerek[t] = nerede; };
  B.path.forEach(st => {
    (st.lines || []).forEach(l => ekle(l[1], st.id)); ekle(st.title, st.id); ekle(st.ask, st.id);
    if (st.model){ ekle(st.model.q, st.id); ekle(st.model.ans, st.id); } (st.qa || []).forEach(q => { ekle(q.q, st.id); ekle(q.ans, st.id); });
    (st.items || []).forEach(i => { ekle(i[2], st.id); if (typeof i[3] === 'string') ekle(i[3], st.id); });
    (st.pages || []).forEach(pg => (pg.lines || []).forEach(t => ekle(t, st.id)));
    if (st.story){ ekle(st.story.title, st.id); (st.story.pages || []).forEach(pg => { (pg.t || []).forEach(t => ekle(t, st.id)); if (pg.find){ ekle(pg.find.ask, st.id); ekle(pg.find.yes, st.id); } }); }
  });
  const kitapta = new Set(); B.path.forEach(st => st.story && (st.story.pages || []).forEach(pg => { (pg.t || []).forEach(t => kitapta.add(t)); if (pg.find) kitapta.add(pg.find.yes); }));
  return { kitapta: [...kitapta].map(t => soz.get(t)), ids: B.path.map(st => st.id), eksik: Object.keys(gerek).filter(t => !soz.has(t)).map(t => gerek[t] + ': ' + t), gerek: Object.keys(gerek), soz: [...soz], depo: window.NINI_DIL.depo, konular: window.NINI_DIL.konular };
});
console.log(`${S.ids.length} durak, ${S.soz.length} karşılık.`);
S.eksik.forEach(t => hata.push('çevrilmemiş → ' + t));
const DEGER = new Set(S.soz.map(x => x[1]));
if (LISTE){
  const f = path.join(here, '..', 'diller', kod + '-cumleler.txt');
  fs.writeFileSync(f, [...DEGER].filter(t => /[!?.“]$/.test(t)).sort((a, b) => a.localeCompare(b, kod)).join('\n') + '\n');
  console.log('yazıldı:', f);
}
await p0.context().close();

/* ---------- 2) Her durağı oyna ---------- */
const click = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);
async function oyna(p, id, ek){
  const notla = async ad => {
    const r = await p.evaluate(() => {
      const d = document.scrollingElement, b = document.querySelector('.act-body');
      const ing = [...document.querySelectorAll('[lang="en"]')].filter(e => /[A-Za-z]/.test(e.textContent) && !e.closest('.credits')).map(e => e.textContent.trim().slice(0, 60));
      // Kelimesi ya da cümlesi kendi kutusundan taşan yazılar
      const tasan = [...document.querySelectorAll('.act [lang]')].filter(e => { const q = e.getBoundingClientRect(); return q.width > 2 && !e.closest('.sr-only') && !e.classList.contains('sr-only') && (q.right > innerWidth + 1 || q.left < -1 || (e.closest('.learned-row') && e.scrollWidth > e.clientWidth + 1)); }).map(e => e.textContent.trim().slice(0, 60));
      // Kitap sayfası: bütün cümleler açılınca da yazı kutusuna sığmalı
      const kt = document.querySelector('.sb-text'); if (kt){ const g = [...kt.querySelectorAll('.l[hidden]')]; g.forEach(e => { e.hidden = false; }); if (kt.scrollHeight > kt.clientHeight + 2) tasan.push('kitap yazısı ' + kt.scrollHeight + '>' + kt.clientHeight); g.forEach(e => { e.hidden = true; }); }
      return { ing, tasan, yatay: d.scrollWidth - innerWidth, dikey: b ? b.scrollHeight - b.clientHeight : 0 };
    });
    if (r.ing.length) hata.push(`${id} ${ek} ${ad}: ekranda İngilizce kaldı → ${[...new Set(r.ing)].join(' | ')}`);
    if (r.yatay > 0 || r.dikey > 4 || r.tasan.length) return r; return null;
  };
  const sigar = async ad => { let r = await notla(ad); for (let k = 0; r && k < 9; k++){ await p.waitForTimeout(400); r = await notla(ad); } if (r) hata.push(`${id} ${ek} ${ad}: sığmıyor (yatay ${r.yatay}, dikey ${r.dikey})${r.tasan.length ? ' taşan yazı → ' + [...new Set(r.tasan)].join(' | ') : ''}`); };
  const cek = ad => p.screenshot({ path: path.join(SHOTS, `${id}-${ek}-${ad}.png`) });
  const tur = {}; let sayfa = '', son = '', ayni = 0;
  for (let n = 0; n < 500; n++){
    const d = await p.evaluate(() => {
      if (document.querySelector('.stop-done')) return { k: 'bitti' };
      const sb = document.querySelector('.sb[data-page]'), f = document.querySelector('#field:not([data-busy])'), nx = document.querySelector('.next-btn:not([hidden])');
      if (sb) return { k: 'kitap', page: sb.dataset.page, want: sb.dataset.want || '', next: !!nx };
      if (f && f.dataset.kind) return Object.assign({ k: 'oyun', full: document.querySelectorAll('.act-mid .slot.full').length }, f.dataset);
      return { k: nx ? 'devam' : 'bekle' };
    });
    const iz = JSON.stringify(d); ayni = iz === son ? ayni + 1 : 0; son = iz;
    if (ayni > 90) throw new Error('takıldı: ' + iz);
    if (d.k === 'bitti') break;
    if (d.k === 'bekle'){ await p.waitForTimeout(150); continue; }
    if (d.k === 'devam'){ await p.waitForTimeout(520); const ad = 'kart' + (tur.kart = (tur.kart || 0) + 1); await sigar(ad); await cek(ad); await click(p, '.next-btn:not([hidden])'); await p.waitForTimeout(200); continue; }
    if (d.k === 'kitap'){
      if (d.page !== sayfa){ sayfa = d.page; await p.waitForTimeout(700); await sigar('sayfa' + d.page); await cek('sayfa' + d.page);
        // Resimdeki her şeye dokun: adı söylenir
        if (!d.want){ const m = await p.evaluate(() => document.querySelectorAll('.sb-a[data-act]').length); for (let k = 0; k < m; k++){ await p.evaluate(i => { const e = document.querySelectorAll('.sb-a[data-act]')[i]; if (e) e.click(); }, k); await p.waitForTimeout(90); } }
        else { await p.evaluate(w => { const e = [...document.querySelectorAll('.sb-a[data-act]:not(.gone)')].find(x => x.dataset.id !== w); if (e) e.click(); }, d.want); await p.waitForTimeout(300); }
        continue; }
      if (d.want){ await click(p, `.sb-a[data-id="${d.want}"]`); await p.waitForTimeout(300); }
      else if (d.next){ await p.waitForTimeout(520); await click(p, '.next-btn:not([hidden])'); await p.waitForTimeout(250); } else await p.waitForTimeout(150);
      continue;
    }
    // oyun turu
    const ilk = !tur[d.kind]; tur[d.kind] = (tur[d.kind] || 0) + 1;
    await p.waitForTimeout(520); if (ayni < 1){ await sigar(d.kind + tur[d.kind]); if (tur[d.kind] <= 2) await cek(d.kind + tur[d.kind]); }
    const W = `[data-key="${d.want}"]`;
    const yanlis = async (kap, sonra) => { const k = await p.evaluate(([s, w]) => { const e = [...document.querySelectorAll(s)].find(x => x.dataset.key !== w); return e ? e.dataset.key : null; }, [kap, d.want]); if (k){ await click(p, `${kap}[data-key="${k}"]`); if (sonra){ await p.waitForTimeout(120); await click(p, sonra); } await p.waitForTimeout(500); } };
    if (d.kind === 'tap'){ await yanlis('#field .item'); await click(p, '#field ' + W); }
    else if (d.kind === 'drag'){ if (ilk){ await click(p, '#dropbox'); await p.waitForTimeout(300); await yanlis('#field .item', '#dropbox'); } await click(p, '#field ' + W); await p.waitForTimeout(120); await click(p, '#dropbox'); }
    else if (d.kind === 'sort'){ if (ilk){ await click(p, `.sort-bin[data-b="${1 - d.want}"]`); await p.waitForTimeout(500); } await click(p, `.sort-bin[data-b="${d.want}"]`); }
    else if (d.kind === 'paint'){ await yanlis('.paint-row .item'); await click(p, '.paint-row ' + W); }
    else if (d.kind === 'count'){ await yanlis('#field .item'); for (let k = 0; k < +d.n; k++){ await click(p, `#field .item${W}:not(.gone)`); await p.waitForTimeout(260); } }
    else if (d.kind === 'match'){ const ks = await p.$$eval('#field .mcard', e => e.map(x => x.dataset.key)); for (const k of new Set(ks)) for (let i = 0; i < ks.length; i++) if (ks[i] === k){ await click(p, `#field .mcard[data-i="${i}"]`); await p.waitForTimeout(i === ks.lastIndexOf(k) ? 900 : 250); } await p.waitForSelector('.stop-done', { timeout: 30000 }); continue; }
    else if (d.kind === 'says'){ if (d.answer === 'freeze') await click(p, '.yn-btn.freeze'); else { await yanlis('#field .item'); await click(p, '#field ' + W); } }
    else if (d.kind === 'yesno') await click(p, '.yn-btn.' + d.answer);
    else if (d.kind === 'touch'){ for (let k = 0; k < +d.n; k++){ await click(p, '#field .tc-item:not(.on)'); await p.waitForTimeout(200); } await p.waitForSelector('#field[data-phase="pick"]', { timeout: 15000 }); await p.waitForTimeout(450); await sigar('touch-sec'); await yanlis('#num-row .item'); await click(p, '#num-row ' + W); }
    else if (d.kind === 'train'){ await p.waitForTimeout(1500); await yanlis('#num-row .item'); await click(p, '#num-row ' + W); }
    else if (d.kind === 'rocket'){ for (let k = 0; k < 12; k++){ const w = await p.evaluate(() => { const f = document.querySelector('#field'); return f && f.dataset.kind === 'rocket' ? f.dataset.want : ''; }); if (!w) break; await click(p, `.rk-tile[data-key="${w}"]`); await p.waitForTimeout(170); } }
    else if (d.kind === 'cake'){ await p.waitForTimeout(2500); for (let k = 0; k < +d.n; k++){ await click(p, '#candles'); await p.waitForTimeout(210); } await p.waitForSelector('#field[data-phase="blow"]', { timeout: 15000 }); await p.waitForTimeout(400); await sigar('cake-ufle'); await click(p, '#cake'); }
    else if (d.kind === 'pop'){ await yanlis('#field .bln'); for (let k = 0; k < +d.n; k++){ await click(p, `#field .bln${W}:not(.gone)`); await p.waitForTimeout(210); } }
    else if (d.kind === 'fill'){ if (ilk) await p.waitForTimeout(2000); for (let k = +d.have; k < +d.n; k++){ await click(p, '#fl-src'); await p.waitForTimeout(200); } await p.waitForSelector('#field[data-phase="pick"]', { timeout: 15000 }); await p.waitForTimeout(450); await sigar('fill-sec'); await yanlis('#num-row .item'); await click(p, '#num-row ' + W); }
    else if (d.kind === 'hop'){ await click(p, `#field .np-pad[data-n="${d.t}"]`); await p.waitForFunction(v => { const f = document.querySelector('#field'); return document.querySelector('.stop-done') || !f || f.dataset.kind !== 'hop' || +f.dataset.at === v || +f.dataset.t !== v; }, +d.t, { timeout: 15000 }); await p.waitForTimeout(150); continue; }
    else if (d.kind === 'song'){ await p.waitForSelector('#field[data-phase="play"]', { timeout: 60000 }); await p.waitForTimeout(400); await sigar('song-cal'); for (let k = 0; k < 10; k++){ const w = await p.evaluate(() => document.querySelector('#field').dataset.want); await click(p, `.xy-bar[data-key="${w}"]`); await p.waitForTimeout(160); } break; }
    else if (d.kind === 'trace'){ await p.waitForSelector('#field[data-kind="trace"]:not(.done), .stop-done', { timeout: 15000 }); if (await p.$('.stop-done')) break; await p.waitForTimeout(450); const n = await p.evaluate(() => +document.querySelector('#field').dataset.pts); await p.focus('#field'); for (let k = 0; k < n; k++) await p.keyboard.press('Enter'); await p.waitForSelector('#field.done', { timeout: 8000 }); }
    else if (d.kind === 'shadow' || d.kind === 'pair'){ await p.waitForSelector('#field:not([data-busy]) #shw-items .item:not(.gone)', { timeout: 15000 }); await p.waitForTimeout(300); const ks = await p.$$eval('#shw-items .item', e => e.map(x => x.dataset.k));
      for (const k of ks){ const once = await p.evaluate(() => document.querySelectorAll('.act-mid .slot.full').length); await click(p, `#shw-items [data-k="${k}"]`); await p.waitForTimeout(120); await click(p, `#shw-spots [data-spot="${k}"]`); await p.waitForFunction(n => document.querySelector('.stop-done') || document.querySelectorAll('.act-mid .slot.full').length > n, once, { timeout: 12000 }); await p.waitForTimeout(200); } continue; }
    else if (d.kind === 'hide'){ await p.waitForSelector('#field[data-kind="hide"]:not([data-busy]) .hs-z', { timeout: 15000 }); await p.waitForTimeout(300); const w = await p.evaluate(() => document.querySelector('#field').dataset.want); await click(p, '#hs-item:not(.selected)'); await click(p, `#field .hs-z[data-zone="${w}"]`); }
    else if (d.kind === 'hidefind') await click(p, `#field .hs-pick[data-p="${d.want}"]`);
    else if (d.kind === 'dress'){ await click(p, `#dr-items [data-key="${d.want}"]`); await p.waitForTimeout(120); await click(p, '#dr-nini'); }
    else if (d.kind === 'adv') await click(p, '#field .adv-opt:nth-child(' + (ek.startsWith('375') ? 1 : 2) + ')');   // seçmeli macera: iki ekran boyunda ayrı yollar
    else throw new Error('bilinmeyen oyun: ' + d.kind);
    await p.waitForFunction(n => document.querySelector('.stop-done') || document.querySelectorAll('.act-mid .slot.full').length > n || !document.querySelector('#field[data-kind]'), d.full, { timeout: 20000 }).catch(() => { throw new Error('tur ilerlemedi: ' + iz); });
    await p.waitForTimeout(150);
  }
  await p.waitForSelector('.stop-done', { timeout: 30000 }); await p.waitForTimeout(1500);
  await sigar('bitis'); await cek('bitis');
}
const isler = [];
if (!LISTE) S.ids.filter(id => !secili.length || secili.includes(id)).forEach(id => EKRAN.forEach(([w, h]) => isler.push([id, w, h])));
const soylenen = new Set(); let biten = 0;
await Promise.all(Array.from({ length: AYNI }, async () => {
  for (let is; (is = isler.shift());){
    const [id, w, h] = is; let p;
    try {
      p = await ac(w, h, [S.depo, { settings: { showTr: true, sfx: false }, path: { ok: Object.fromEntries(S.ids.map(x => [x, 1])) } }]);
      await p.evaluate(k => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === k)), id);
      await oyna(p, id, `${w}x${h}`); biten++;
      const r = await p.evaluate(() => ({ said: window.__spoken, eksik: [...window.__bubu.dil.eksik] }));
      r.eksik.forEach(t => hata.push(`${id}: karşılığı yok → ${t}`));
      r.said.forEach(x => { soylenen.add(x.text); if (!x.lang.startsWith(kod) || x.voice !== 'Deneme') hata.push(`${id}: yanlış sesle söylendi → ${x.text} (${x.lang}, ${x.voice})`); x.text.split(/(?<=[!?.“]) (?=[A-ZÄÖÜ])/).length && !DEGER.has(x.text) && hata.push(`${id}: listede olmayan söz → ${x.text}`); });
      if (r.said.length < 3) hata.push(`${id}: neredeyse hiç konuşmadı (${r.said.length})`);
      p.__err.forEach(e => hata.push(`${id}: ${e}`));
    } catch (e){ hata.push(`${id} ${w}x${h}: ${e.message.split('\n')[0]}`); if (p) await p.screenshot({ path: path.join(SHOTS, `HATA-${id}-${w}x${h}.png`) }).catch(() => {}); }
    if (p) await p.context().close();
  }
}));

/* ---------- Söylenen her cümle Nini'nin iki satırlık balonuna sığıyor mu? (kitap sayfalarının kendi yazı kutusu var) ---------- */
if (!LISTE) await Promise.all([[320, 480], ...EKRAN].map(async ([w, h]) => {
  const p = await ac(w, h, [S.depo, { settings: { sfx: false }, path: { ok: Object.fromEntries(S.ids.map(x => [x, 1])) } }]);
  await p.evaluate(k => window.__bubu.go('stop', window.__bubu.path.findIndex(s => s.id === k)), S.ids[0]); await p.waitForSelector('.tell-bubble p');
  // Uzun cümlede balon yazıyı küçültür (dilBalon); küçülttükten sonra da sığmayan ya da 11 pikselin altına inen cümle hatadır.
  const uzun = await p.evaluate(async ([ts, kod]) => { const x = document.querySelector('.tell-bubble p'), b = x.closest('.tell-bubble'), o = []; for (const t of ts){ x.innerHTML = `<span lang="${kod}"></span>`; x.firstChild.textContent = t; await new Promise(r => setTimeout(r, 0)); const f = parseFloat(getComputedStyle(x).fontSize); if (x.scrollHeight > x.clientHeight + 2 || x.offsetHeight > b.clientHeight - 8 || f < 11) o.push(t + ' (' + f + 'px)'); } return o; }, [[...soylenen].filter(t => !S.kitapta.includes(t)), kod]);
  uzun.forEach(t => hata.push(`${w}x${h}: balona sığmıyor → ${t}`)); await p.context().close();
}));

/* ---------- 3) Ana sayfa, konu sayfaları, ebeveyn köşesi, çalışma kâğıdı ---------- */
if (!LISTE && !secili.length){
  const p = await ac(375, 667, [S.depo, { settings: { showTr: true, sfx: false }, path: { ok: { greet1: 1, animals1: 1 } }, know: { 'animals:cat': { s: 2, n: 3 }, 'fruits:orange': { s: 1, n: 1 } } }]);
  const bak = async ad => {
    await p.waitForTimeout(600); await p.screenshot({ path: path.join(SHOTS, ad + '.png'), fullPage: true });
    const r = await p.evaluate(() => ({ en: [...document.querySelectorAll('[lang="en"]')].filter(e => /[A-Za-z]/.test(e.textContent) && !e.closest('.credits')).map(e => e.textContent.trim().slice(0, 70)), ing: (document.body.innerText.match(/.*İngiliz.*/g) || []).slice(0, 5), bozuk: /undefined|NaN|\[object/.test(document.body.innerText), konu: document.querySelectorAll('.gcard').length }));
    r.en.forEach(t => hata.push(`${ad}: ekranda İngilizce kaldı → ${t}`)); r.ing.forEach(t => hata.push(`${ad}: "İngilizce" yazıyor → ${t}`)); if (r.bozuk) hata.push(ad + ': bozuk yazı (undefined/NaN)');
    return r;
  };
  const ana = await bak('ana'); if (ana.konu !== S.konular.length) hata.push(`ana sayfada ${ana.konu} konu var, ${S.konular.length} olmalı`);
  for (const k of S.konular){ await p.evaluate(g => window.__bubu.go('group', g), k); await bak('konu-' + k); }
  await p.evaluate(() => { window.__bubu.go('home'); window.__bubu.settings(); }); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await bak('ayarlar');
  await p.evaluate(() => window.__bubu.report()); await bak('rapor');
  await p.evaluate(() => { document.querySelector('.modal-actions [data-act="close"], [data-act="close"]').click(); window.__bubu.go('group', 'food'); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('[data-act="sheet"]').click()); await bak('calisma-kagidi');
  const eksik = await p.evaluate(() => [...window.__bubu.dil.eksik]); eksik.forEach(t => hata.push('sayfalar: karşılığı yok → ' + t));
  // İngilizcenin kaydına dokunulmamalı
  if (await p.evaluate(() => localStorage.getItem('bubu-english-v1'))) hata.push('İngilizce kaydına yazıldı');
  p.__err.forEach(e => hata.push('sayfalar: ' + e)); await p.context().close();
}
await browser.close();
const H = [...new Set(hata)];
console.log(LISTE ? '' : `${biten} oynanış bitti, ${soylenen.size} farklı cümle söylendi.`);
console.log(H.length ? `✗ ${H.length} sorun:\n  ` + H.join('\n  ') : '✓ sorun yok');
process.exit(H.length ? 1 : 0);

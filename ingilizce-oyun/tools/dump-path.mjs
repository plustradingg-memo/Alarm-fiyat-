// Yol haritasını MUFREDAT.md için Markdown tablo satırları olarak yazar: node dump-path.mjs
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html');
const b = await chromium.launch(), p = await b.newPage();
await p.goto(pathToFileURL(file).href);
const rows = await p.evaluate(() => {
  const EXTRA = { yesno: 'evet/hayır', drag: 'kutuya koy', match: 'eşleştirme' }, en = k => k.split(':')[1];
  const uniq = a => a.filter((x, i) => a.indexOf(x) === i);
  return window.__bubu.path.map((s, i) => {
    let kind, words = uniq((s.lines || []).map(l => en(l[0]))).join(', '), pat = s.lines && s.lines[0] ? s.lines[0][1] : '—', name = s.tr;
    if (s.type === 'learn') kind = 'Öğren + ' + EXTRA[s.extra];
    else if (s.type === 'chant'){ kind = 'Tekerleme'; name = s.title; }
    else if (s.type === 'tale'){ kind = 'Hikâye'; name = s.tale.intro[0]; pat = s.tale.scenes.map(x => x.ask).join(' / '); }
    else if (s.type === 'qa'){ kind = 'Soru-cevap'; pat = uniq([s.model.q + ' ' + s.model.ans].concat(s.qa.map(r => r.q.replace(/ (the|a|an) \w+\?$/, ' …?').replace(/How many \w+\?/, 'How many …?').replace(/says \w+\?/, 'says …?')))).slice(0, 4).join(' / '); }
    else if (s.type === 'says'){ kind = 'Bubu says'; pat = s.items.slice(0, 3).map(x => 'Bubu says: ' + x[1]).join(' / '); }
    else if (s.type === 'book'){ kind = 'Resimli kitap'; name = s.title; pat = s.pages[0].lines.join(' '); }
    else if (s.type === 'adventure'){ const B = s.story; name = B.title + ' (' + s.tr + ')'; const finds = uniq((B.pages || []).map(pg => pg.find && (pg.a.find(a => a[4] && a[4].id === pg.find.id) || [])[4]).filter(o => o && o.k).map(o => en(o.k)));
      kind = B.places ? 'Resimli kitap (seçimli)' : B.calm ? 'Uyku masalı (resimli, yumuşak ses)' : ['adventure', 'bedtime'].indexOf(window.__bubu.groups[s.g].id) < 0 ? 'Kısa resimli kitap (resimde bul)' : 'Resimli kitap'; words = B.places ? B.places.map(P => P.id).join(', ') : finds.join(', ') || '—'; pat = (B.pages ? B.pages[0].t : B.open[0].t).slice(0, 2).join(' ').replace(/\{N\}/g, 'Bubu'); }
    else if (s.type === 'listen'){ kind = 'Uyku masalı (dinleme)'; name = s.title; pat = s.pages[0].lines.join(' '); }
    else if (s.type === 'sort'){ kind = 'Sınıflandırma'; pat = s.ask + ' / ' + s.items[0][2]; }
    else if (s.type === 'count'){ kind = 'Sayarak alışveriş'; pat = s.items[0][2]; }
    else if (s.type === 'paint'){ kind = 'Boyama'; pat = s.items[0][2]; }
    else if (s.type === 'review'){ kind = 'Tekrar'; words = 'grubun en zayıf 6 kelimesi'; name = '**Tekrar**'; }
    else if (s.type === 'story'){ kind = 'Hikâye'; name = "Bubu'nun Pikniği"; words = 'apple, red, rabbit'; pat = 'Put the apple in the basket!'; }
    else if (s.type === 'market'){ kind = 'Oyun'; name = 'Minik Market'; words = 'meyve ve sebzeler'; pat = 'Banana, please! / Thank you!'; }
    const G = window.__bubu.groups[s.g];
    return (s.gn === 0 ? `\n### ${G.tr} (${G.en}) — ${G.stops.length} durak\n\n| # | Durak | Tür | Kelimeler | Kalıp |\n|---|---|---|---|---|\n` : '') + `| ${s.gn + 1} | ${name} | ${kind} | ${words} | ${pat} |`;
  });
});
await b.close();
console.log(rows.join('\n'));

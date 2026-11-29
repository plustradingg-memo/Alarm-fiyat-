// RAY ARASI — bölüm görevleri üreteci (tarayıcısız): her bölümün örnek çözümünü oynatır, ölçer (süre, kavşak, köprü /
// alt geçit, asfalt, en kalabalık ev) ve bu ölçülere göre örnek çözümün de başarabildiği 2 isteğe bağlı görev seçer.
// Çıktı: js/gorevler.js (RA.LV.GOREV). Kullanım: node test/gorev-uret.cjs   (yaklaşık 10 dakika)
'use strict';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'bolumler.cjs'), 'utf8');
// bölüm denetiminin kurulumunu (bağlam, dosyalar, KUR) olduğu gibi kullan; denetim döngüsünü çalıştırma
const kurulum = src.slice(0, src.indexOf('let fails = 0;'));
const m = { exports: {} };
new Function('require', '__dirname', 'module', kurulum + '\nmodule.exports = { LV, KUR };')(require, __dirname, m);
const { LV, KUR } = m.exports;
function olc(id) {
  const def = Object.assign({}, LV.find(id), { gorevler: null });
  LV.setMode(def.mode); LV.setBoard(def.board ? def.board[0] : 20, def.board ? def.board[1] : 32);
  const level = LV.prep(def);
  const g = Object.create(LV.Game.prototype);
  Object.assign(g, KUR(level, def));
  g.sim = new LV.Sim(g); g.net = LV.buildNet(level, [], {}); g.sim.setup(level, g.net);
  g.playSolution(false); g.sim.setNet(g.net);
  for (let t = 0; t < 600 && !g.sim.ended; t += 1 / 60) g.sim.update(1 / 60);
  return { win: g.sim.ended === 'win', ...LV.gorevOlc(g.net, g.sim) };
}
const out = {};
for (const L of LV.ALL) {
  const r = olc(L.id);
  if (!r.win) { console.log(L.id, 'kazanmadı, görev yok'); continue; }
  const aday = [];
  aday.push(['sure', Math.ceil((r.sure * 1.12) / 5) * 5]);
  if (r.kavsak >= 1) aday.push(['kavsak', r.kavsak]);
  if ((L.bridges || 0) + (L.tunnels || 0) > r.gecis && r.gecis >= 0 && L.mode !== 'air') aday.push(['gecis', r.gecis]);
  if (r.peak <= 2) aday.push(['bekleme', Math.max(1, r.peak)]);
  aday.push(['asfalt', Math.ceil(r.len + 1)]);
  // bölüme göre karışık iki görev (aynı tür üst üste gelmesin)
  const k = L.id % aday.length, sec = [aday[k], aday[(k + 1 + (L.id % 2)) % aday.length]].filter((q, i, a) => a.findIndex((z) => z[0] === q[0]) === i);
  out[L.id] = sec;
  console.log(L.id, JSON.stringify(sec), JSON.stringify(r));
}
const yaz = '/* RAY ARASI — bölüm görevleri (test/gorev-uret.cjs ile örnek çözümün ölçülerinden üretildi; elle değiştirilmez, betik yeniden çalıştırılır).\n   tür: sure (sn içinde bitir), kavsak (en çok n kavşak), gecis (en çok n köprü + alt geçit / tünel), bekleme (hiçbir yer n kişiden fazla bekletmesin), asfalt (en çok n m) */\n(function () {\n  window.RA.LV.GOREV = ' + JSON.stringify(out).replace(/\],"/g, '],\n    "') + ';\n})();\n';
fs.writeFileSync(path.join(__dirname, '..', 'js', 'gorevler.js'), yaz);
console.log('yazıldı:', Object.keys(out).length, 'bölüm');

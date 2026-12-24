# --- Yarış (yalnızca deneme): takma adla haftalık puan tablosu. Yazışma ve serbest yazı yok. Öbür oyuncular örnek veridir. ---
import os as _ros
rep("function viewPark(kind){", r"""/* ===== Yarış (deneme) ===== */
const RACE_COL = [['Mavi', '#5AA9E6'], ['Kırmızı', '#EF6F6C'], ['Yeşil', '#5FBF77'], ['Sarı', '#E9B93A'], ['Mor', '#A78BDA'], ['Turuncu', '#F59E4C'], ['Pembe', '#F08FB6'], ['Turkuaz', '#4FC1B8']];
const RACE_ANI = [['Kaplan', '🐯'], ['Tavşan', '🐰'], ['Panda', '🐼'], ['Kedi', '🐱'], ['Tilki', '🦊'], ['Aslan', '🦁'], ['Penguen', '🐧'], ['Kaplumbağa', '🐢'], ['Yunus', '🐬'], ['Baykuş', '🦉'], ['Koala', '🐨'], ['Zürafa', '🦒']];
const RACE_PTS = 10;
// Sunucu adresi ve herkese açık anahtar. Boşsa yarış örnek tabloyla çalışır (hiçbir yere istek gitmez).
const RACE_URL = '__RACE_URL__', RACE_KEY = '__RACE_KEY__';
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const raceLive = () => !!(RACE_URL && RACE_KEY);
async function raceCall(fn, body){
  const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetch(RACE_URL + '/rest/v1/rpc/' + fn, { method: 'POST', signal: c.signal, headers: { 'content-type': 'application/json', apikey: RACE_KEY, authorization: 'Bearer ' + RACE_KEY }, body: JSON.stringify(body) });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; } finally { clearTimeout(t); }
}
// Bekleyen puanı ve ilerlemeyi sunucuya bildirir, güncel tabloyu getirir. Bağlantı yoksa puan bekler, sonra gider.
let raceBusy = null;
function raceSync(yer){
  const r = raceRec(); if (!raceLive() || !r || !r.id) return Promise.resolve(null);
  if (yer) r.yer = yer;
  if (raceBusy) return raceBusy;
  raceBusy = (async () => {
    let out = null;
    for (let n = 0; n < 6; n++){
      const send = Math.min(30, r.pend || 0);
      const j = await raceCall('nini_bildir', { p_id: r.id, p_anahtar: r.k, p_puan: send, p_durak: Object.keys((S.path && S.path.ok) || {}).length, p_yer: r.yer || '' });
      if (!j) break;
      if (j.engelli || j.yok){ S.race = { ok: 1 }; save(); return { gone: true }; }
      r.pend = Math.max(0, (r.pend || 0) - send); out = j;
      if (j.ben) r.pts = j.ben.puan;
      r.board = (j.liste || []).slice(0, 20).map(x => [x.renk, x.hayvan, String(x.ad).slice(0, 40), x.puan, x.ben ? 1 : 0]); r.rank = j.ben ? j.ben.sira : 0;
      save();
      if (!r.pend) break;
    }
    return out;
  })();
  raceBusy.then(() => { raceBusy = null; }, () => { raceBusy = null; });
  return raceBusy;
}
function raceRnd(seed){ let s = seed % 2147483647 || 7; return () => (s = s * 48271 % 2147483647) / 2147483647; }
function raceName(r){ const ci = Math.floor(r() * RACE_COL.length), ai = Math.floor(r() * RACE_ANI.length), num = 10 + Math.floor(r() * 90), c = RACE_COL[ci], a = RACE_ANI[ai]; return { name: `${c[0]} ${a[0]} ${num}`, icon: a[1], col: c[1], ci, ai, num }; }
// Hafta pazartesi başlar; sayı o pazartesinin tarihidir.
function raceWeek(){ const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate()); t.setDate(t.getDate() - (t.getDay() + 6) % 7); return t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate(); }
function raceRec(){
  const r = S.race; if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const w = raceWeek(); if (r.week !== w){ r.week = w; r.pts = 0; }
  r.pts = Math.max(0, Math.floor(Number(r.pts) || 0));
  return r;
}
function raceAdd(n, yer){ const r = raceRec(); if (!r || !r.name) return 0; r.pts += n; if (raceLive()){ r.pend = (r.pend || 0) + n; } save(); raceSync(yer); return n; }
// Örnek tablo. Sunucu bağlanınca bu işlevin yerini gerçek tablo alır; ekran aynı kalır.
function raceBoard(){
  if (raceLive()){
    const m = raceRec(), rows = (m.board || []).map(x => ({ name: x[2], icon: (RACE_ANI[x[1]] || ['', '⭐'])[1], col: (RACE_COL[x[0]] || ['', '#ccc'])[1], pts: x[3], me: !!x[4], rank: 0 }));
    if (!rows.some(x => x.me)) rows.push({ name: m.name, icon: m.icon, col: m.col, pts: m.pts, me: true, rank: m.rank || 0 });
    return rows;
  }
  const me = raceRec(), rnd = raceRnd(raceWeek()), day = (new Date().getDay() + 6) % 7 + 1, rows = [];
  for (let i = 0; i < 9; i++){ const n = raceName(rnd); rows.push({ name: n.name, icon: n.icon, col: n.col, pts: Math.round((2 + rnd() * 6) * day) * 10 }); }
  rows.push({ name: me.name, icon: me.icon, col: me.col, pts: me.pts, me: true });
  return rows.sort((a, b) => b.pts - a.pts || (a.me ? -1 : b.me ? 1 : 0));
}
function viewPark(kind){""".replace("__RACE_URL__", _ros.environ.get("RACE_URL", "")).replace("__RACE_KEY__", _ros.environ.get("RACE_KEY", "")))

# menüde yarış düğmesi
rep("""<span aria-hidden="true">${PARK_ART[g.k]()}</span><b>${g.tr}</b><small lang="en">${g.en}</small></button>`).join('')}</div></div>` + emptyRow;""",
    """<span aria-hidden="true">${PARK_ART[g.k]()}</span><b>${g.tr}</b><small lang="en">${g.en}</small></button>`).join('')}<button class="pk-game pk-race" data-act="pgame" data-k="race" aria-label="Yarış: haftalık puan tablosu">
      <span aria-hidden="true"><span class="pk-art pk-a-race"><span class="emo">🏆</span></span></span><b>Yarış</b><small lang="en">Race</small></button></div></div>` + emptyRow;""")

# oyun bitince puan
rep("""    T.bubble('<b lang="en">You did it!</b>');
    try { sfx.win(); } catch (e) {}""", """    T.bubble('<b lang="en">You did it!</b>');
    if (raceAdd(RACE_PTS, 'park:' + kind)){ const d = $('.pk-done'); if (d) d.insertAdjacentHTML('beforeend', `<div class="rc-plus" lang="tr"><span class="emo">🏆</span> +${RACE_PTS} puan</div>`); }
    try { sfx.win(); } catch (e) {}""")

rep("""  const g = PARK_GAMES.find(x => x.k === kind);
  if (!g || !g.ok()) { kind = undefined; menu(); return; }""", r"""  /* ---------- Yarış ---------- */
  function raceGate(){
    const b = frame(actBar(''), 'pk-race-act');
    const a = 6 + Math.floor(Math.random() * 4), c = 5 + Math.floor(Math.random() * 4), ok = a + c;
    const opts = shuffle([ok, ok + 2, ok - 3]);
    b.innerHTML = tellHTML() + `<div class="act-main"><div class="rc-card rc-gate" lang="tr"><b>Büyükler için</b>
      <p>Yarışta çocuğunuz hazır listeden seçtiği bir takma adla haftalık puan tablosunda görünür. Yazışma, mesaj ya da fotoğraf yoktur; ad, yaş ve konum istenmez.</p>
      <p class="rc-q">Devam etmek için: ${a} + ${c} = ?</p>
      <div class="rc-opts">${opts.map(n => `<button class="rc-btn" data-act="rgate" data-n="${n}">${n}</button>`).join('')}</div></div></div>` + emptyRow;
    T.bubble('<span lang="tr">Bir büyüğünü çağır.</span>');
    viewActs.rgate = el => {
      if (+el.dataset.n !== ok){ sfx.hmm(); raceGate(); return; }
      sfx.tap(); S.race = { ok: 1 }; save(); raceNames();
    };
  }
  function raceNames(){
    const b = frame(actBar(''), 'pk-race-act');
    const rnd = raceRnd(Math.floor(Math.random() * 1e9) + 1), seen = {}, list = [];
    while (list.length < 3){ const n = raceName(rnd); if (!seen[n.name]){ seen[n.name] = 1; list.push(n); } }
    b.innerHTML = tellHTML() + `<div class="act-main"><div class="rc-card" lang="tr"><b>Yarış adını seç</b>
      <div class="rc-names">${list.map((n, i) => `<button class="rc-name" data-act="rname" data-i="${i}"><span class="rc-av" style="--c:${n.col}"><span class="emo">${n.icon}</span></span><span>${n.name}</span></button>`).join('')}</div>
      <button class="rc-more" data-act="rmore">${ICON.shuffle || ''}Başka adlar</button></div></div>` + emptyRow;
    let busy = false;
    T.bubble('<span lang="tr">Bir ad seç!</span>');
    T.demo = () => hopSeq($('.rc-names'));
    viewActs.rmore = () => { sfx.tap(); raceNames(); };
    viewActs.rname = el => {
      const n = list[+el.dataset.i]; if (!n || busy) return;
      const done = extra => { S.race = Object.assign({ ok: 1, name: n.name, icon: n.icon, col: n.col, week: raceWeek(), pts: 0 }, extra || {}); save(); try { sfx.win(); confettiAt(el, 40); } catch (e) {} T.later(raceTable, 700); };
      if (!raceLive()){ done(); return; }
      busy = true; el.classList.add('wait');
      raceCall('nini_katil', { p_renk: n.ci, p_hayvan: n.ai, p_sayi: n.num }).then(j => {
        if (!T.alive) return;
        if (!j || !j.id){ busy = false; el.classList.remove('wait'); sfx.hmm(); T.bubble('<span lang="tr">İnternet yok. Sonra yine dene.</span>'); return; }
        n.name = String(j.ad).slice(0, 40); done({ id: j.id, k: j.anahtar });
      });
    };
  }
  function raceTable(){
    const b = frame(actBar(''), 'pk-race-act');
    const rowsHTML = rows => rows.map((r, i) => `<li class="rc-row${r.me ? ' me' : ''}"><span class="rc-rank">${r.rank > 20 ? r.rank : i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span><span class="rc-av" style="--c:${r.col}"><span class="emo">${r.icon}</span></span><span class="rc-nm">${esc(r.name)}${r.me ? ' <i>sen</i>' : ''}</span><span class="rc-pts">${Number(r.pts) || 0}</span></li>`).join('');
    const rows = raceBoard();
    raceSync().then(j => { if (!T.alive || !$('.rc-list')) return; if (j && j.gone){ raceNames(); return; } if (j){ $('.rc-list').innerHTML = rowsHTML(raceBoard()); const m = $('.rc-row.me'); if (m) try { m.scrollIntoView({ block: 'nearest' }); } catch (e) {} } });
    b.innerHTML = tellHTML() + `<div class="act-main"><div class="rc-card rc-table" lang="tr"><div class="rc-head"><b>Bu haftanın yarışı</b><small>Her oyun ${RACE_PTS} puan · pazartesi yeniden başlar</small></div>
      <ol class="rc-list">${rowsHTML(rows)}</ol>
      ${raceLive() ? '' : '<small class="rc-note">Deneme: öbür oyuncular örnektir. <a href="yonetici.html">Yönetici paneli örneği</a></small>'}</div></div>
      <div class="go-row"><button class="next-btn rc-play" data-act="pmenu" aria-label="Oyna">${ICON.play}</button></div>`;
    T.bubble('<b lang="en">Let\'s play!</b>');
    T.talk([['en', "Let's play!"]]);
    const mine = $('.rc-row.me'); if (mine) try { mine.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    viewActs.pmenu = () => { if (!T.ready()) return; sfx.tap(); go('park'); };
    T.demo = () => pointHand($('.rc-play'));
  }
  if (kind === 'race'){ const me = raceRec(); if (me && me.name) raceTable(); else if (me && me.ok) raceNames(); else raceGate(); return; }
  const g = PARK_GAMES.find(x => x.k === kind);
  if (!g || !g.ok()) { kind = undefined; menu(); return; }""")

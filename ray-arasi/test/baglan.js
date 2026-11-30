// Test yardımcısı: bekleyen talepleri açık bölgelerde boş kareler boyunca en kısa yolla bağlar (nehri düz köprüyle, rayı hemzemin geçitle geçer).
window.__baglan = () => {
  const ws = RA.app.ws, WS = RA.WS, g = ws.grid, wd = ws.world, A = WS.A, out = [];
  for (const pl of ws.city.waiting()) {
    const need = WS.City.TYPES[pl.type].need;
    const key = (i, j, d) => i + ',' + j + ',' + (d || '');
    const start = { i: pl.i, j: pl.j, d: null };
    const prev = new Map([[key(pl.i, pl.j, null), null]]); const q = [start]; let found = null;
    while (q.length && !found) {
      const s = q.shift();
      const here = wd.tur(s.i, s.j), hc = g.cell(s.i, s.j), gecit = hc && hc.pieces.length === 1;
      for (const d of ['N', 'E', 'S', 'W']) {
        if ((here === A.NEHIR || gecit) && s.d && d !== s.d) continue;
        const ni = s.i + WS.DV[d].x, nj = s.j + WS.DV[d].z;
        if (!g.inside(ni, nj) || !wd.acikMi(ni, nj)) continue;
        const a = wd.tur(ni, nj); if (a === A.DENIZ) continue;
        if (here === A.NEHIR && s.d && d !== s.d) continue;
        const c = g.cell(ni, nj);
        const ramp = ['N', 'E', 'S', 'W'].some((e) => { const n2 = g.cell(ni + WS.DV[e].x, nj + WS.DV[e].z); return n2 && n2.pieces.some((x) => x.lv !== 0); });
        if (c.pieces.some((x) => x.type === need && x.lv === 0 && WS.portCount(x.m) === 2) && !ramp && a !== A.NEHIR && a !== A.DAG) { found = { ni, nj, s }; break; }
        const dik = c.pieces.length === 1 && c.pieces[0].type !== need && c.pieces[0].lv === 0 && WS.isStraight(c.pieces[0].m) && WS.axisOf(c.pieces[0].m) !== WS.AXIS[d] && a !== A.NEHIR && a !== A.DAG;
        if ((c.pieces.length && !dik) || ws.city.placeAt(ni, nj) || (need === 'road' && a === A.DAG)) continue;
        const k = key(ni, nj, d); if (prev.has(k)) continue;
        prev.set(k, s); q.push({ i: ni, j: nj, d });
      }
    }
    if (!found) { out.push(pl.type + ': yol yok'); continue; }
    const cells = [{ i: found.ni, j: found.nj }]; for (let s = found.s; s; s = prev.get(key(s.i, s.j, s.d))) cells.push({ i: s.i, j: s.j });
    ws.setTool(need); ws.style = 'grade'; ws.applyStroke(cells); ws.setTool('look');
    out.push(pl.type + (pl.conn ? ' bağlandı' : ' bağlanamadı: ' + document.getElementById('ws-toast').textContent));
  }
  return out;
};

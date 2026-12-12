// Simge ve açılış görüntülerinin ortak sahnesi. Nini, oyundaki çizimin aynısıdır (index.html → owlSVG); ayrı resim dosyası yoktur.
// Bu işlev tarayıcı sayfasının içinde çalışır (page.evaluate(drawStage, {...})): dışarıdaki hiçbir değişkene bakmaz.
//
// o.bg     'sun'  → sarı-turuncu güneş ışınları (uygulama simgesi)
//          'sky'  → gökyüzü ve tepeler (açılış ekranı; oyunun ana sayfasıyla aynı)
//          'none' → saydam, yalnızca Nini (tarayıcı sekmesi)
// o.owl    Nini'nin yüksekliği (kısa kenara oranı), o.owlTop üst kenarı (yüksekliğe oranı)
// o.round  daire biçimi, o.title başlık yazısı, o.sun gökyüzünde güneş, o.hill tepe yüksekliği
export function drawStage({ w, h, o }){
  let st = document.getElementById('stage');
  if (!st){ st = document.createElement('div'); st.id = 'stage'; document.body.appendChild(st); }
  if (!document.getElementById('stage-css')){
    const css = document.createElement('style'); css.id = 'stage-css';
    // El sallayan, başını hafif yana eğmiş Nini
    css.textContent = '#stage .owl{position:absolute;overflow:visible;display:block}'
      + '#stage .n-shadow{display:none}'
      + '#stage .n-wing-r{transform:translate(-6px,14px) rotate(-152deg)!important}'
      + '#stage .n-head{transform:rotate(-7deg)!important}';
    document.head.appendChild(css);
  }
  const s = Math.min(w, h), oh = o.owl * s, ow = oh * 240 / 264, ox = (w - ow) / 2, oy = o.owlTop * h, hill = (o.hill || 0) * h;
  const bg = o.bg || 'sun';
  st.style.width = w + 'px'; st.style.height = h + 'px'; st.style.borderRadius = o.round ? '50%' : '0';
  st.style.background = bg === 'none' ? 'transparent' : bg === 'sky' ? '#AEE2FF' : 'radial-gradient(circle at 50% 40%,#FFF2A8 0,#FFD23F 40%,#FF9F1C 100%)';
  const back = bg === 'sun'
    ? '<div style="position:absolute;inset:-40%;background:repeating-conic-gradient(from 0deg at 50% 47%,rgba(255,255,255,.22) 0 9deg,transparent 9deg 18deg)"></div>'
    : bg === 'sky' ? `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;inset:0">
        <circle cx="${w * .82}" cy="${h * .16}" r="${s * .075}" fill="#FFE27A" opacity="${o.sun ? 1 : 0}"/>
        <ellipse cx="${w * .22}" cy="${h - hill * .1}" rx="${w * .62}" ry="${hill}" fill="#86D873"/>
        <ellipse cx="${w * .86}" cy="${h + hill * .08}" rx="${w * .56}" ry="${hill * .92}" fill="#62C25C"/></svg>` : '';
  const owl = window.__bubu.nini('stage-nini').replace('<svg ', `<svg style="left:${ox}px;top:${oy}px;width:${ow}px;height:${oh}px" `);
  st.innerHTML = back + owl
    + (o.title ? `<div style="position:absolute;left:0;right:0;top:${oy + oh + s * .02}px;text-align:center;font:800 ${s * .085}px/1 'Baloo 2',sans-serif;color:#1E2A4A">Nini <span style="font-weight:700;color:#4D5C82">ile İngilizce</span></div>` : '');
}
// Simgenin arka plan rengi (Android uyarlanabilir simgesinin alt katmanı)
export const ICON_BG = '#FFD23F';

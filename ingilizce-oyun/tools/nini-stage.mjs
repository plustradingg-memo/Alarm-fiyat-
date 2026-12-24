// Simge ve açılış görüntülerinin ortak sahnesi. Nini ve çayır, oyundaki suluboya resimlerdir (art/wc-body.webp, art/wc-meadow.webp).
// Bu işlev tarayıcı sayfasının içinde çalışır (page.evaluate(drawStage, {...})): dışarıdaki hiçbir değişkene bakmaz.
//
// o.bg     'sun'  → sarı-turuncu güneş ışınları (uygulama simgesi)
//          'sky'  → gökyüzü ve tepeler (açılış ekranı; oyunun ana sayfasıyla aynı)
//          'none' → saydam, yalnızca Nini (tarayıcı sekmesi)
// o.owl    Nini'nin yüksekliği (kısa kenara oranı), o.owlTop üst kenarı (yüksekliğe oranı)
// o.round  daire biçimi, o.title başlık yazısı, o.sun gökyüzünde güneş, o.hill tepe yüksekliği
export async function drawStage({ w, h, o }){
  let st = document.getElementById('stage');
  if (!st){ st = document.createElement('div'); st.id = 'stage'; document.body.appendChild(st); }
  const s = Math.min(w, h), oh = o.owl * s, ow = oh * 422 / 500, ox = (w - ow) / 2, oy = o.owlTop * h;
  const bg = o.bg || 'sun';
  st.style.cssText = `position:fixed;left:0;top:0;z-index:99999;overflow:hidden;width:${w}px;height:${h}px;border-radius:${o.round ? '50%' : '0'};`
    + `background:${bg === 'none' ? 'transparent' : bg === 'sky' ? '#F3EBD3' : 'radial-gradient(circle at 50% 44%,#FFFBEA 0,#FFE9A8 34%,#FFD071 68%,#F5B04E 100%)'}`;
  // Suluboya görünüm: simgede yumuşak ışınlar ve kâğıt dokusu, açılışta oyunun çayır resmi.
  const back = bg === 'sun'
    ? `<div style="position:absolute;inset:-40%;background:repeating-conic-gradient(from 4deg at 50% 46%,rgba(255,255,255,.34) 0 8deg,transparent 8deg 20deg);filter:blur(${s * .012}px)"></div>`
      + `<div style="position:absolute;left:8%;right:8%;bottom:${s * .035}px;height:${s * .1}px;border-radius:50%;background:radial-gradient(closest-side,rgba(150,95,30,.3),transparent)"></div>`
    : bg === 'sky' ? `<img src="art/wc-meadow.webp" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 60%">`
      + `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% ${(o.owlTop + o.owl * s / h * .55) * 100}%,rgba(255,250,232,.78) 0,rgba(255,250,232,.35) ${s * .42}px,transparent ${s * .75}px)"></div>` : '';
  st.innerHTML = back
    + `<img src="art/wc-body.webp" style="position:absolute;left:${ox}px;top:${oy}px;width:${ow}px;height:${oh}px;filter:drop-shadow(0 ${s * .012}px ${s * .02}px rgba(90,55,20,.28))">`
    + (o.title ? `<div style="position:absolute;left:0;right:0;top:${oy + oh + s * .03}px;text-align:center;font:800 ${s * .09}px/1 'Baloo 2',sans-serif;color:#5A3A1E;text-shadow:0 ${s * .004}px 0 rgba(255,255,255,.8)">Nini <span style="font-weight:700;color:#8A6238">ile İngilizce</span></div>` : '');
  await Promise.all([...st.querySelectorAll('img')].map(im => im.decode().catch(() => {})));
}
// Simgenin arka plan rengi (Android uyarlanabilir simgesinin alt katmanı)
export const ICON_BG = '#FFD98A';

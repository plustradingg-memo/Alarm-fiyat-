// Derleme beklemeden telefonda denemek için oyunun web önizlemesini üretir: paketlenmiş oyunu (oyun/oyun.js) tek bir
// HTML parçasına çevirir ve bütün bölümleri açar (yalnız önizlemede; yıldızlar ve kayıt olağan). Çıktı, claude.ai
// Artifact olarak yayımlanır: sahibine özel bağlantı, telefonda tarayıcıda açılır.
// Kullanım: node scripts/paketle.cjs && node scripts/onizleme.cjs [çıktı.html]
'use strict';
const fs = require('fs'), path = require('path');
const KOK = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(KOK, 'oyun', 'oyun.js'), 'utf8');
let h = JSON.parse(src.slice(src.indexOf('export default ') + 15, src.lastIndexOf(';')));
// Artifact yayımı sayfayı kendi iskeletine sarar: doctype, html, head, body ve charset bizden gelmez
h = h.replace(/^<!doctype html>\s*/i, '').replace(/<html[^>]*>\s*/i, '').replace(/<head>\s*/i, '').replace(/<\/head>\s*/i, '')
  .replace(/<body>\s*/i, '').replace(/\s*<\/body>\s*<\/html>\s*$/i, '\n').replace(/<meta charset="utf-8">\s*/i, '');
h += `<script>
/* Önizleme kopyası: bütün bölümler açık (yıldızlar ve kayıt olağan). Uygulama sürümünde bu satırlar yok. */
(function () {
  function ac() { try { var P = window.RA && RA.LV && RA.LV.progress; if (!P) return false; P.unlocked = function () { return true; }; P.need = function () { return 0; }; P.gateOk = function () { return true; }; return true; } catch (e) { return true; } }
  if (!ac()) document.addEventListener('DOMContentLoaded', ac);
})();
</script>
`;
const cik = process.argv[2] || path.join(KOK, 'onizleme.html');
fs.writeFileSync(cik, h);
console.log('Önizleme üretildi: ' + cik + ' (' + Math.round(h.length / 1024) + ' KB)');

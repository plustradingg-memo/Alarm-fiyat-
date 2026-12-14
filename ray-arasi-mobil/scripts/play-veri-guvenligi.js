// Google Play "Veri güvenliği" formunu API ile doldurur. 1.0.3'ten bu yana uygulama isimsiz kullanım sayaçları gönderir
// (../ray-arasi/js/sayac.js): yalnızca "Uygulama etkinliği → Uygulama işlemleri" toplanır, amaç Analiz, paylaşılmaz,
// kısa süreli değil, zorunlu (kapatma düğmesi yok), aktarımda şifreli (HTTPS). Hesap yok. Apple'daki beyan: Kullanım
// Verileri → Ürün Etkileşimi → Analiz, kimliğe bağlı değil, izleme yok.
// Biçim: Play Console'daki Veri güvenliği CSV şablonu (ilk satır başlık).
//   NODE_USE_ENV_PROXY=1 node scripts/play-veri-guvenligi.js            (kaydeder)
//   NODE_USE_ENV_PROXY=1 node scripts/play-veri-guvenligi.js --goster   (yalnızca CSV'yi yazar)
//   NODE_USE_ENV_PROXY=1 node scripts/play-veri-guvenligi.js --hic      (eski beyan: hiç veri toplanmıyor)
const path = require('path');
const PKG = require(path.join(__dirname, '..', 'app.json')).expo.android.package;
const BASLIK = 'Question ID (machine readable),Response ID (machine readable),Response value,Answer requirement,Human-friendly question label';
const U = 'PSL_DATA_USAGE_RESPONSES:PSL_USER_INTERACTION:';
const SATIRLAR = process.argv.includes('--hic')
  ? [['PSL_DATA_COLLECTION_COLLECTS_PERSONAL_DATA', '', 'false', 'REQUIRED', 'Does your app collect or share any of the required user data types?']]
  : [
      ['PSL_DATA_COLLECTION_COLLECTS_PERSONAL_DATA', '', 'true', 'REQUIRED', 'Does your app collect or share any of the required user data types?'],
      ['PSL_DATA_COLLECTION_ENCRYPTED_IN_TRANSIT', '', 'true', 'MAYBE_REQUIRED', 'Is all of the user data collected by your app encrypted in transit?'],
      ['PSL_SUPPORTED_ACCOUNT_CREATION_METHODS', 'PSL_ACM_NONE', 'true', 'MAYBE_REQUIRED', 'My app does not allow users to create an account'],
      ['PSL_DATA_TYPES_APP_ACTIVITY', 'PSL_USER_INTERACTION', 'true', 'OPTIONAL', 'App activity: App interactions'],
      [U + 'PSL_DATA_USAGE_COLLECTION_AND_SHARING', 'PSL_DATA_USAGE_ONLY_COLLECTED', 'true', 'MAYBE_REQUIRED', 'App interactions: collected, not shared'],
      [U + 'PSL_DATA_USAGE_EPHEMERAL', '', 'false', 'MAYBE_REQUIRED', 'App interactions: processed ephemerally?'],
      [U + 'DATA_USAGE_USER_CONTROL', 'PSL_DATA_USAGE_USER_CONTROL_REQUIRED', 'true', 'MAYBE_REQUIRED', 'App interactions: collection is required'],
      [U + 'DATA_USAGE_COLLECTION_PURPOSE', 'PSL_ANALYTICS', 'true', 'MAYBE_REQUIRED', 'App interactions: purpose Analytics'],
    ];
const CSV = [BASLIK].concat(SATIRLAR.map((r) => r.map((h) => (/[",]/.test(h) ? '"' + h.replace(/"/g, '""') + '"' : h)).join(','))).join('\n') + '\n';
(async () => {
  if (process.argv.includes('--goster')) { process.stdout.write(CSV); return; }
  const play = await require('./play')();
  const r = await play.call('POST', `${PKG}/dataSafety`, { safetyLabels: CSV });
  console.log('Veri güvenliği formu kaydedildi:', process.argv.includes('--hic') ? 'veri toplanmıyor' : 'uygulama işlemleri (analiz), paylaşılmıyor', JSON.stringify(r || {}));
})().catch((e) => { console.error('HATA', e.message); process.exit(1); });

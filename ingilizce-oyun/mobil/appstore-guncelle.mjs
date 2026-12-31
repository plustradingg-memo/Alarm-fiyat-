// App Store'da yayındaki uygulamaya güncelleme gönderir: surum.json'daki sürümü oluşturur, "Yenilikler" metnini yazar,
// TestFlight'taki aynı numaralı paketi bağlar ve incelemeye gönderir. Onaylanınca kendiliğinden yayına girer.
// Kullanım (GitHub'da "Nini App Store bilgileri" iş akışı, işlem: guncelle):  node mobil/appstore-guncelle.mjs
// Anahtar ortam değişkenlerinden okunur (ASC_ISSUER, ASC_KEY_ID, ASC_KEY); hiçbir yere yazılmaz.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = 'com.niniingilizce.app';
const API = 'https://api.appstoreconnect.apple.com';
const S = JSON.parse(fs.readFileSync(path.join(here, 'surum.json'), 'utf8'));
const YENI = JSON.parse(fs.readFileSync(path.join(here, 'yenilikler.json'), 'utf8'));   // mağazadaki "Yenilikler" metni
const META = JSON.parse(fs.readFileSync(path.join(here, 'appstore-metin.json'), 'utf8'));   // açıklama, anahtar kelimeler, inceleme notu
for (const [dil, m] of Object.entries(META.diller)){   // Apple sınırları: ad ve alt başlık 30 harf, anahtar kelimeler 100 bayt (ç, ğ, ı, ö, ş, ü ikişer bayt)
  const n = [(m.ad || META.ad).length, m.altbaslik.length, Buffer.byteLength(m.anahtar), m.aciklama.length];
  if (n[0] > 30 || n[1] > 30 || n[2] > 100 || n[3] > 4000) throw new Error(`appstore-metin.json ${dil} sınırı aşıyor (ad, alt başlık, anahtar, açıklama): ${n.join(', ')}`);
}
const say = s => { console.log(s); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '- ' + s + '\n'); };

function token(){
  const { ASC_ISSUER: iss, ASC_KEY_ID: kid, ASC_KEY: key } = process.env;
  if (!iss || !kid || !key) throw new Error('ASC_ISSUER / ASC_KEY_ID / ASC_KEY eksik');
  const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const data = b64({ alg: 'ES256', kid, typ: 'JWT' }) + '.' + b64({ iss, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' });
  const sig = crypto.sign('sha256', Buffer.from(data), { key: key.includes('BEGIN') ? key : `-----BEGIN PRIVATE KEY-----\n${key}\n-----END PRIVATE KEY-----`, dsaEncoding: 'ieee-p1363' });
  return data + '.' + sig.toString('base64url');
}
const TOK = token();
async function api(method, p, body){
  for (let n = 0; ; n++){
    const r = await fetch(API + p, { method, headers: { authorization: 'Bearer ' + TOK, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    if ((r.status === 429 || r.status >= 500) && n < 3){ await new Promise(res => setTimeout(res, 3000 * (n + 1))); continue; }
    const txt = await r.text(); let j = {}; try { j = txt ? JSON.parse(txt) : {}; } catch (e) { j = { errors: [{ detail: txt.slice(0, 200) }] }; }
    if (!r.ok) throw new Error(`${method} ${p.split('?')[0]} → ${r.status} ` + (j.errors || []).map(x => `${x.code || ''} ${x.title || ''}: ${x.detail || ''}`).join(' | '));
    return j;
  }
}
const get = p => api('GET', p);

const app = (await get(`/v1/apps?filter[bundleId]=${BUNDLE}`)).data[0];
if (!app) throw new Error(BUNDLE + ' bulunamadı');
let versions = (await get(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=20`)).data;
versions.forEach(v => say(`sürüm ${v.attributes.versionString}: ${v.attributes.appStoreState}`));
// Apple aynı anda tek sürüm inceler. İncelemede bekleyen ESKİ bir sürüm varsa ve işlem "geri-cek-guncelle" ise (GERI_CEK=1)
// o gönderim geri çekilir; açık kalan sürümün numarası aşağıda yenisine çevrilir. Yayındaki sürüme dokunulmaz.
{
  const SIRADA = ['WAITING_FOR_REVIEW', 'IN_REVIEW'];
  const eski = versions.find(v => v.attributes.versionString !== S.surum && SIRADA.includes(v.attributes.appStoreState));
  if (eski){
    if (process.env.GERI_CEK !== '1') throw new Error(`Sürüm ${eski.attributes.versionString} incelemede (${eski.attributes.appStoreState}). Onu geri çekip ${S.surum} göndermek için işlem "geri-cek-guncelle" olmalı.`);
    const subs = (await get(`/v1/apps/${app.id}/reviewSubmissions?filter[platform]=IOS&filter[state]=WAITING_FOR_REVIEW,IN_REVIEW`)).data;
    if (!subs.length) throw new Error('Geri çekilecek inceleme gönderimi bulunamadı');
    for (const s of subs){
      await api('PATCH', `/v1/reviewSubmissions/${s.id}`, { data: { type: 'reviewSubmissions', id: s.id, attributes: { canceled: true } } });
      say(`Sürüm ${eski.attributes.versionString} incelemeden geri çekildi (gönderim ${s.attributes.state})`);
    }
    for (let n = 0; ; n++){
      const v = (await get(`/v1/appStoreVersions/${eski.id}`)).data;
      if (!SIRADA.includes(v.attributes.appStoreState)){ say(`sürüm ${v.attributes.versionString}: ${v.attributes.appStoreState}`); break; }
      if (n > 40) throw new Error('Geri çekme 10 dakikada tamamlanmadı; birazdan yeniden deneyin');
      await new Promise(res => setTimeout(res, 15000));
    }
    versions = (await get(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=20`)).data;
  }
}
let ver = versions.find(v => v.attributes.versionString === S.surum);
if (ver && ['WAITING_FOR_REVIEW', 'IN_REVIEW', 'PENDING_DEVELOPER_RELEASE', 'READY_FOR_SALE', 'PROCESSING_FOR_APP_STORE'].includes(ver.attributes.appStoreState)){
  say(`Sürüm ${S.surum} zaten gönderilmiş (${ver.attributes.appStoreState}); yapılacak bir şey yok.`); process.exit(0);
}
if (!ver){
  const open = versions.find(v => ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY'].includes(v.attributes.appStoreState));
  if (open){ ver = (await api('PATCH', `/v1/appStoreVersions/${open.id}`, { data: { type: 'appStoreVersions', id: open.id, attributes: { versionString: S.surum } } })).data; say(`Açık sürümün numarası ${S.surum} yapıldı`); }
  else { ver = (await api('POST', '/v1/appStoreVersions', { data: { type: 'appStoreVersions', attributes: { platform: 'IOS', versionString: S.surum, releaseType: 'AFTER_APPROVAL' }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data; say(`Sürüm ${S.surum} oluşturuldu`); }
}

// Ad ve alt başlık sürüme değil uygulama bilgisine bağlıdır; düzenlenebilir kopyası yeni sürümle birlikte açılır.
// Biri yazılamazsa (örneğin ad başka bir uygulamada varsa) mağazadaki eskisi kalır, sürüm yine gönderilir.
{
  const KAPALI = ['READY_FOR_SALE', 'READY_FOR_DISTRIBUTION', 'ACCEPTED', 'REPLACED_WITH_NEW_INFO', 'REMOVED_FROM_SALE'];
  const info = (await get(`/v1/apps/${app.id}/appInfos`)).data.find(i => !KAPALI.includes(i.attributes.state || i.attributes.appStoreState));
  if (!info) say('✗ Ad ve alt başlık: düzenlenebilir uygulama bilgisi yok, eskisi kalıyor');
  const L = info ? (await get(`/v1/appInfos/${info.id}/appInfoLocalizations?limit=50`)).data : [];
  for (const [locale, m] of info ? Object.entries(META.diller) : []){
    const x = L.find(l => l.attributes.locale === locale), ad = m.ad || META.ad;
    if (!x){
      try { await api('POST', '/v1/appInfoLocalizations', { data: { type: 'appInfoLocalizations', attributes: { locale, name: ad, subtitle: m.altbaslik, privacyPolicyUrl: META.gizlilik }, relationships: { appInfo: { data: { type: 'appInfos', id: info.id } } } } }); say(`${locale}: dil eklendi, ad "${ad}", alt başlık "${m.altbaslik}"`); }
      catch (e) { say(`✗ ${locale} dili eklenemedi: ${e.message}`); }
      continue;
    }
    for (const [k, v, isim] of [['name', ad, 'ad'], ['subtitle', m.altbaslik, 'alt başlık']]){
      if (x.attributes[k] === v) continue;
      try { await api('PATCH', `/v1/appInfoLocalizations/${x.id}`, { data: { type: 'appInfoLocalizations', id: x.id, attributes: { [k]: v } } }); say(`${locale}: ${isim} "${v}" yapıldı`); }
      catch (e) { say(`✗ ${locale} ${isim} yazılamadı, eskisi kalıyor: ${e.message}`); }
    }
  }
  // Uygulama bilgisinde olan ama sürümde olmayan dilin sürüm sayfası da açılır (Apple bazen kendisi açar: o zaman var olan kullanılır).
  const diller = info ? (await get(`/v1/appInfos/${info.id}/appInfoLocalizations?limit=50`)).data.map(l => l.attributes.locale) : [];
  const V = (await get(`/v1/appStoreVersions/${ver.id}/appStoreVersionLocalizations`)).data.map(l => l.attributes.locale);
  for (const locale of Object.keys(META.diller).filter(l => diller.includes(l) && !V.includes(l))){
    try { await api('POST', '/v1/appStoreVersionLocalizations', { data: { type: 'appStoreVersionLocalizations', attributes: { locale }, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: ver.id } } } } }); }
    catch (e) { if (!/409/.test(e.message)) throw e; }
  }
}

for (const L of (await get(`/v1/appStoreVersions/${ver.id}/appStoreVersionLocalizations`)).data){
  const t = YENI[L.attributes.locale] || YENI['en-US'], m = META.diller[L.attributes.locale];
  const metin = m ? { description: m.aciklama, keywords: m.anahtar, promotionalText: m.tanitim, supportUrl: META.destek } : {};
  await api('PATCH', `/v1/appStoreVersionLocalizations/${L.id}`, { data: { type: 'appStoreVersionLocalizations', id: L.id, attributes: { whatsNew: t, ...metin } } });
  say(`Yenilikler${m ? ' ve açıklama' : ''} (${L.attributes.locale}) yazıldı`);
}

// İnceleme notu yeni sürüme göre yazılır; iletişim bilgilerine dokunulmaz.
{
  let d = null; try { d = (await get(`/v1/appStoreVersions/${ver.id}/appStoreReviewDetail`)).data; } catch (e) { if (!/404/.test(e.message)) throw e; }
  if (d && d.attributes.notes !== META.inceleme_notu){
    await api('PATCH', `/v1/appStoreReviewDetails/${d.id}`, { data: { type: 'appStoreReviewDetails', id: d.id, attributes: { notes: META.inceleme_notu } } });
    say('İnceleme notu yazıldı');
  } else say(`İnceleme notu: ${d ? 'zaten güncel' : 'kayıt yok'}`);
}

// Ekran görüntüleri: mobil/magaza-gorselleri klasöründekiler yeni sürümün ana dildeki sayfasına yazılır (dosya adı aynı olsa da yenilenir).
{
  const SETS = [{ type: 'APP_IPHONE_67', dir: 'app-store-iphone-6.9' }, { type: 'APP_IPAD_PRO_3GEN_129', dir: 'app-store-ipad-13' }];
  const locs = (await get(`/v1/appStoreVersions/${ver.id}/appStoreVersionLocalizations`)).data;
  const main = locs.find(l => l.attributes.locale === 'tr') || locs[0];
  const sets = (await get(`/v1/appStoreVersionLocalizations/${main.id}/appScreenshotSets`)).data;
  const mine = [];
  for (const Q of SETS){
    const dir = path.join(here, 'magaza-gorselleri', Q.dir);
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /\.(png|jpe?g)$/i.test(f)).sort() : [];
    if (files.length < 2) continue;
    let set = sets.find(x => x.attributes.screenshotDisplayType === Q.type);
    if (!set) set = (await api('POST', '/v1/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: Q.type }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: main.id } } } } })).data;
    const have = (await get(`/v1/appScreenshotSets/${set.id}/appScreenshots?limit=50`)).data;
    const sums = files.map(f => crypto.createHash('md5').update(fs.readFileSync(path.join(dir, f))).digest('hex'));
    if (have.length === files.length && have.every((h, i) => h.attributes.sourceFileChecksum === sums[i] && ((h.attributes.assetDeliveryState || {}).state === 'COMPLETE'))){ say(`Ekran görüntüleri ${Q.type}: zaten güncel`); continue; }
    for (const h of have) await api('DELETE', `/v1/appScreenshots/${h.id}`);
    for (const [i, f] of files.entries()){
      const buf = fs.readFileSync(path.join(dir, f));
      const shot = (await api('POST', '/v1/appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName: f, fileSize: buf.length }, relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } } } })).data;
      for (const op of shot.attributes.uploadOperations || []){
        const headers = {}; (op.requestHeaders || []).forEach(h => { headers[h.name] = h.value; });
        const r = await fetch(op.url, { method: op.method, headers, body: buf.subarray(op.offset, op.offset + op.length) });
        if (!r.ok) throw new Error(`ekran görüntüsü yüklenemedi ${f}: ${r.status}`);
      }
      await api('PATCH', `/v1/appScreenshots/${shot.id}`, { data: { type: 'appScreenshots', id: shot.id, attributes: { uploaded: true, sourceFileChecksum: sums[i] } } });
    }
    mine.push(set.id);
    say(`Ekran görüntüleri ${Q.type}: ${files.length} yeni görüntü yüklendi`);
  }
  // Apple görüntüleri işleyene kadar beklenir; hatalı görüntüyle incelemeye gönderilmez.
  for (const id of mine){
    for (let n = 0; ; n++){
      const st = (await get(`/v1/appScreenshotSets/${id}/appScreenshots?limit=50`)).data.map(h => (h.attributes.assetDeliveryState || {}).state);
      if (st.includes('FAILED')) throw new Error('Apple bir ekran görüntüsünü kabul etmedi');
      if (st.every(x => x === 'COMPLETE')) break;
      if (n > 40) throw new Error('Ekran görüntüleri işlenmedi (zaman aşımı)');
      await new Promise(res => setTimeout(res, 15000));
    }
  }
}

let build = null;
for (let n = 0; n < 40; n++){
  const bs = (await get(`/v1/builds?filter[app]=${app.id}&filter[version]=${S.derleme}&filter[preReleaseVersion.version]=${S.surum}&limit=5`)).data;
  build = bs[0];
  if (build && build.attributes.processingState === 'VALID') break;
  if (build && ['FAILED', 'INVALID'].includes(build.attributes.processingState)) throw new Error('Paket Apple tarafında geçersiz: ' + build.attributes.processingState);
  console.log('paket henüz hazır değil (' + (build ? build.attributes.processingState : 'görünmüyor') + '), bekleniyor…');
  await new Promise(res => setTimeout(res, 30000));
}
if (!build || build.attributes.processingState !== 'VALID') throw new Error(`Paket ${S.surum} (${S.derleme}) TestFlight'ta hazır değil`);
if (build.attributes.usesNonExemptEncryption == null){
  try { await api('PATCH', `/v1/builds/${build.id}`, { data: { type: 'builds', id: build.id, attributes: { usesNonExemptEncryption: false } } }); say('Şifreleme beyanı: yok'); }
  catch (e) { console.log('şifreleme beyanı atlandı: ' + e.message); }
}
await api('PATCH', `/v1/appStoreVersions/${ver.id}/relationships/build`, { data: { type: 'builds', id: build.id } });
say(`Paket bağlandı: ${S.surum} (${S.derleme})`);

let sub = (await get(`/v1/apps/${app.id}/reviewSubmissions?filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`)).data[0];
for (let n = 0; !sub && process.env.GERI_CEK === '1' && n < 20; n++){
  const kapanan = (await get(`/v1/apps/${app.id}/reviewSubmissions?filter[platform]=IOS&filter[state]=CANCELING`)).data.length;
  if (!kapanan) break;
  console.log('geri çekilen gönderim kapanıyor, bekleniyor…'); await new Promise(res => setTimeout(res, 15000));
  sub = (await get(`/v1/apps/${app.id}/reviewSubmissions?filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`)).data[0];
}
if (!sub) sub = (await api('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data;
try { await api('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: { data: { type: 'reviewSubmissions', id: sub.id } }, appStoreVersion: { data: { type: 'appStoreVersions', id: ver.id } } } } }); }
catch (e) { if (!/409/.test(e.message)) throw e; console.log('sürüm zaten gönderim listesinde: ' + e.message); }
await api('PATCH', `/v1/reviewSubmissions/${sub.id}`, { data: { type: 'reviewSubmissions', id: sub.id, attributes: { submitted: true } } });
say(`İncelemeye gönderildi: ${S.surum} (${S.derleme}). Onaylanınca kendiliğinden yayına girer.`);

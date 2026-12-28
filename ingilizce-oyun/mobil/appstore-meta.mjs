// App Store Connect'e mağaza bilgilerini gönderir ya da durumu okur (App Store Connect API, ek paket gerekmez).
// Kullanım (ingilizce-oyun klasöründen; GitHub'da "Nini App Store bilgileri" iş akışı çalıştırır):
//   node mobil/appstore-meta.mjs durum                    → yalnızca okur, eksikleri listeler
//   node mobil/appstore-meta.mjs yaz [ekran-klasörü]      → metinler, ekran görüntüleri, paket, fiyat, ülkeler
// Ekran görüntüleri varsayılan olarak mobil/magaza-gorselleri/ klasöründen alınır (onaylanan görseller, make-store-shots.mjs çıktısı).
// Anahtar ortam değişkenlerinden okunur (ASC_ISSUER, ASC_KEY_ID, ASC_KEY); hiçbir yere yazılmaz.
// Metinler mobil/appstore-metin.json'dan gelir. Uygulama gizliliği (Usage Data → Product Interaction, Analytics, kimliğe bağlı değil) API'de yok, elle yapılır.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = 'com.niniingilizce.app';
const API = process.env.ASC_API_TEST || 'https://api.appstoreconnect.apple.com';
const MODE = process.argv[2] || 'durum';
const SHOTS = path.resolve(process.argv[3] || path.join(here, 'magaza-gorselleri'));
const META = JSON.parse(fs.readFileSync(path.join(here, 'appstore-metin.json'), 'utf8'));
// AB ülkeleri (Dijital Hizmetler Yasası: Apple orada geliştiricinin adresini gösterir) — karar: AB hariç bütün ülkeler.
// Çin anakarası da kapalı: orada yayın için ICP kayıt numarası gerekiyor.
const EU = ['AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'IRL', 'ITA', 'LVA', 'LTU', 'LUX', 'MLT', 'NLD', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE'];
const KAPALI = [...EU, 'CHN'];
const SHOT_SETS = [{ dir: 'app-store-iphone-6.9', type: 'APP_IPHONE_67' }, { dir: 'app-store-ipad-13', type: 'APP_IPAD_PRO_3GEN_129' }];

const out = [];
const say = (s) => { console.log(s); out.push(s); };
const missing = [];
const done = [];
function summary(){
  const f = process.env.GITHUB_STEP_SUMMARY; if (!f) return;
  const md = ['## App Store bilgileri (' + MODE + ')', ''];
  if (done.length) md.push('### Yapılanlar', ...done.map(x => '- ' + x), '');
  md.push('### Eksik kalanlar', ...(missing.length ? missing.map(x => '- ' + x) : ['- yok']), '');
  fs.appendFileSync(f, md.join('\n') + '\n');
}

function token(){
  const { ASC_ISSUER: iss, ASC_KEY_ID: kid, ASC_KEY: key } = process.env;
  if (!iss || !kid || !key) throw new Error('ASC_ISSUER / ASC_KEY_ID / ASC_KEY eksik');
  const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const data = b64({ alg: 'ES256', kid, typ: 'JWT' }) + '.' + b64({ iss, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' });
  const sig = crypto.sign('sha256', Buffer.from(data), { key: key.includes('BEGIN') ? key : `-----BEGIN PRIVATE KEY-----\n${key}\n-----END PRIVATE KEY-----`, dsaEncoding: 'ieee-p1363' });
  return data + '.' + sig.toString('base64url');
}
let TOK = '', TOK_AT = 0;
async function api(method, p, body){
  if (!TOK || Date.now() - TOK_AT > 15 * 60 * 1000){ TOK = token(); TOK_AT = Date.now(); }
  for (let tryNo = 0; ; tryNo++){
    const r = await fetch(p.startsWith('http') ? p : API + p, { method, headers: { authorization: 'Bearer ' + TOK, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    if ((r.status === 429 || r.status >= 500) && tryNo < 3){ await new Promise(res => setTimeout(res, 3000 * (tryNo + 1))); continue; }
    const txt = await r.text();
    let j = {}; try { j = txt ? JSON.parse(txt) : {}; } catch (e) { j = { errors: [{ detail: txt.slice(0, 200) }] }; }
    if (!r.ok){
      const e = (j.errors || []).map(x => `${x.code || ''} ${x.title || ''}: ${x.detail || ''}`).join(' | ');
      throw new Error(`${method} ${p.split('?')[0]} → ${r.status} ${e}`);
    }
    return j;
  }
}
const get = (p) => api('GET', p);
async function all(p){ let j = await get(p), d = j.data || []; while (j.links && j.links.next){ j = await get(j.links.next); d = d.concat(j.data || []); } return d; }

async function step(name, f){
  try { await f(); }
  catch (e){ say(`✗ ${name}: ${e.message}`); missing.push(`${name}: ${e.message}`); }
}

// ---------- uygulama, sürüm, yerelleştirmeler ----------
const app = (await get(`/v1/apps?filter[bundleId]=${BUNDLE}&fields[apps]=name,bundleId,primaryLocale,contentRightsDeclaration`)).data[0];
if (!app) throw new Error('App Store Connect\'te ' + BUNDLE + ' bulunamadı');
const A = app.attributes;
say(`uygulama: ${A.name} (${A.bundleId}), ana dil ${A.primaryLocale}, içerik hakları ${A.contentRightsDeclaration || 'beyan yok'}`);
if (!A.contentRightsDeclaration) missing.push('İçerik hakları beyanı (Uygulama Bilgileri → İçerik Hakları)');

const versions = await all(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&fields[appStoreVersions]=versionString,appStoreState,appVersionState,copyright,releaseType`);
const ver = versions.find(v => ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY'].includes(v.attributes.appStoreState)) || versions[0];
if (!ver) throw new Error('düzenlenebilir iOS sürümü yok');
say(`sürüm: ${ver.attributes.versionString} · durum ${ver.attributes.appStoreState} · telif ${ver.attributes.copyright || '-'}`);

const infos = await all(`/v1/apps/${app.id}/appInfos`);
const info = infos.find(i => ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED'].includes(i.attributes.appStoreState || i.attributes.state)) || infos[0];

const WRITE = MODE === 'yaz';
const LOCS = Object.keys(META.diller);

// Yaş derecesi ve Çocuklar kategorisi (yalnızca okunur; formu kullanıcı doldurdu)
await step('yaş derecesi', async () => {
  const ar = (await get(`/v1/appInfos/${info.id}/ageRatingDeclaration`)).data;
  const a = ar ? ar.attributes : {};
  const band = a.kidsAgeBand || info.attributes.kidsAgeBand;
  say(`yaş derecesi: çocuklar yaş bandı ${band || 'yok'} · ${info.attributes.appStoreAgeRating || ''}`);
  if (band !== 'FIVE_AND_UNDER') missing.push('Yaş derecelendirmesinde "Made for Kids" → 5 yaş ve altı');
});
await step('kategori', async () => {
  const c = (await get(`/v1/appInfos/${info.id}/primaryCategory`)).data;
  const c2 = (await get(`/v1/appInfos/${info.id}/secondaryCategory`)).data;
  say(`kategori: birincil ${c ? c.id : 'yok'}, ikincil ${c2 ? c2.id : 'yok'}`);
  if (!c || c.id !== 'EDUCATION'){
    // Eğitim ikincil olarak seçildiyse birincile taşınır (aynı kategori iki kez seçilemez)
    const rel = { primaryCategory: { data: { type: 'appCategories', id: 'EDUCATION' } } };
    if (c2 && c2.id === 'EDUCATION') rel.secondaryCategory = { data: null };
    if (WRITE){ await api('PATCH', `/v1/appInfos/${info.id}`, { data: { type: 'appInfos', id: info.id, relationships: rel } }); done.push('Birincil kategori: Eğitim' + (rel.secondaryCategory ? ' (ikincilden taşındı)' : '')); }
    else missing.push('Birincil kategori: Eğitim');
  }
});

// Uygulama bilgisi yerelleştirmeleri: ad, alt başlık, gizlilik adresi
await step('uygulama bilgisi metinleri', async () => {
  const L = await all(`/v1/appInfos/${info.id}/appInfoLocalizations`);
  for (const loc of LOCS){
    const m = META.diller[loc]; let x = L.find(l => l.attributes.locale === loc);
    const want = { name: m.ad || META.ad, subtitle: m.altbaslik, privacyPolicyUrl: META.gizlilik };
    if (!x){
      if (!WRITE){ missing.push(`${loc}: uygulama bilgisi dili yok (yazınca eklenir)`); continue; }
      x = (await api('POST', '/v1/appInfoLocalizations', { data: { type: 'appInfoLocalizations', attributes: { locale: loc, ...want }, relationships: { appInfo: { data: { type: 'appInfos', id: info.id } } } } })).data;
      done.push(`${loc}: uygulama bilgisi dili eklendi (ad, alt başlık, gizlilik adresi)`); continue;
    }
    const diff = Object.keys(want).filter(k => (x.attributes[k] || '') !== want[k]);
    say(`${loc} uygulama bilgisi: ad "${x.attributes.name}", alt başlık "${x.attributes.subtitle || ''}", gizlilik ${x.attributes.privacyPolicyUrl ? 'var' : 'yok'}`);
    if (!diff.length) continue;
    if (WRITE){ await api('PATCH', `/v1/appInfoLocalizations/${x.id}`, { data: { type: 'appInfoLocalizations', id: x.id, attributes: want } }); done.push(`${loc}: ${diff.join(', ')} güncellendi`); }
    else missing.push(`${loc}: ${diff.join(', ')}`);
  }
});

// Sürüm yerelleştirmeleri: açıklama, anahtar kelimeler, tanıtım metni, destek adresi
const vlocs = {};
await step('sürüm metinleri', async () => {
  const L = await all(`/v1/appStoreVersions/${ver.id}/appStoreVersionLocalizations`);
  for (const loc of LOCS){
    const m = META.diller[loc]; let x = L.find(l => l.attributes.locale === loc);
    const want = { description: m.aciklama, keywords: m.anahtar, promotionalText: m.tanitim, supportUrl: META.destek };
    if (!x){
      if (!WRITE){ missing.push(`${loc}: sürüm dili yok (yazınca eklenir)`); continue; }
      x = (await api('POST', '/v1/appStoreVersionLocalizations', { data: { type: 'appStoreVersionLocalizations', attributes: { locale: loc, ...want }, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: ver.id } } } } })).data;
      vlocs[loc] = x; done.push(`${loc}: sürüm dili eklendi (açıklama, anahtar kelimeler, tanıtım, destek adresi)`); continue;
    }
    vlocs[loc] = x;
    const diff = Object.keys(want).filter(k => (x.attributes[k] || '') !== want[k]);
    say(`${loc} sürüm metni: açıklama ${(x.attributes.description || '').length} harf, anahtar ${(x.attributes.keywords || '').length}, destek ${x.attributes.supportUrl ? 'var' : 'yok'}`);
    if (!diff.length) continue;
    if (WRITE){ await api('PATCH', `/v1/appStoreVersionLocalizations/${x.id}`, { data: { type: 'appStoreVersionLocalizations', id: x.id, attributes: want } }); done.push(`${loc}: ${diff.join(', ')} güncellendi`); }
    else missing.push(`${loc}: ${diff.join(', ')}`);
  }
});

// Telif
await step('telif', async () => {
  if ((ver.attributes.copyright || '') === META.telif) return;
  if (WRITE){ await api('PATCH', `/v1/appStoreVersions/${ver.id}`, { data: { type: 'appStoreVersions', id: ver.id, attributes: { copyright: META.telif } } }); done.push('Telif: ' + META.telif); }
  else missing.push('Telif bilgisi');
});

// Paket (build): sürüme bağlı mı? Değilse işlenmiş en yeni paket bağlanır.
await step('paket', async () => {
  const cur = (await get(`/v1/appStoreVersions/${ver.id}/build`)).data;
  const builds = await all(`/v1/builds?filter[app]=${app.id}&filter[preReleaseVersion.version]=${ver.attributes.versionString}&fields[builds]=version,processingState,uploadedDate,expired&sort=-uploadedDate&limit=20`);
  say(`paketler: ${builds.map(b => `${b.attributes.version} (${b.attributes.processingState})`).join(', ') || 'yok'} · bağlı: ${cur ? cur.id : 'yok'}`);
  // İncelemedeki sürümden sonra yüklenen paketler yukarıda görünmez; Apple'ın onları kabul edip etmediği buradan izlenir.
  const recent = (await get(`/v1/builds?filter[app]=${app.id}&fields[builds]=version,processingState,uploadedDate&sort=-uploadedDate&limit=5`)).data;
  say(`paketler (bütün sürümler, yeniden eskiye): ${recent.map(b => `${b.attributes.version} (${b.attributes.processingState})`).join(', ') || 'yok'}`);
  const ok = builds.find(b => b.attributes.processingState === 'VALID' && !b.attributes.expired);
  if (cur && ok && cur.id === ok.id) return;
  if (!ok){ missing.push('İşlenmiş paket yok (TestFlight işlemesi bitmemiş olabilir)'); return; }
  if (WRITE){ await api('PATCH', `/v1/appStoreVersions/${ver.id}/relationships/build`, { data: { type: 'builds', id: ok.id } }); done.push(`Paket bağlandı: ${ver.attributes.versionString} (${ok.attributes.version})`); }
  else missing.push('Sürüme paket seçilmemiş');
});

// İnceleme bilgileri: giriş gerekmiyor, not, iletişim adı ve e-postası (telefonu kullanıcı yazar)
await step('inceleme bilgileri', async () => {
  let d = null; try { d = (await get(`/v1/appStoreVersions/${ver.id}/appStoreReviewDetail`)).data; } catch (e) { if (!/404/.test(e.message)) throw e; }
  const want = { contactFirstName: META.iletisim.ad, contactLastName: META.iletisim.soyad, contactEmail: META.iletisim.eposta, demoAccountRequired: false, notes: META.inceleme_notu };
  const a = d ? d.attributes : {};
  say(`inceleme bilgileri: ${d ? `ad ${a.contactFirstName || '-'}, telefon ${a.contactPhone ? 'var' : 'yok'}, not ${a.notes ? 'var' : 'yok'}` : 'yok'}`);
  // Kullanıcının kendi girdiği ad ve e-posta korunur; yalnızca boşsa doldurulur
  for (const k of ['contactFirstName', 'contactLastName', 'contactEmail']) if (a[k]) delete want[k];
  const diff = Object.keys(want).filter(k => a[k] !== want[k]);
  // Apple bu kaydı telefonsuz oluşturmuyor: önce kullanıcı telefonu girip kaydeder, sonra gerisi buradan güncellenir.
  if (diff.length && d){
    if (WRITE){ await api('PATCH', `/v1/appStoreReviewDetails/${d.id}`, { data: { type: 'appStoreReviewDetails', id: d.id, attributes: want } }); done.push('İnceleme bilgileri: giriş gerekmiyor, not, iletişim adı ve e-postası'); }
    else missing.push('İnceleme bilgileri: ' + diff.join(', '));
  }
  if (!a.contactPhone) missing.push('İnceleme iletişim telefonu (Sürüm sayfası → Uygulama İnceleme Bilgileri; kullanıcı yazar)');
});

// Fiyat: ücretsiz
await step('fiyat', async () => {
  let has = false;
  try { const s = (await get(`/v1/apps/${app.id}/appPriceSchedule?include=manualPrices`)); has = !!(s.data && (s.included || []).length); } catch (e) { if (!/404/.test(e.message)) throw e; }
  say(`fiyat: ${has ? 'ayarlı' : 'yok'}`);
  if (has) return;
  if (!WRITE){ missing.push('Fiyat (ücretsiz)'); return; }
  const pts = await all(`/v1/apps/${app.id}/appPricePoints?filter[territory]=USA&fields[appPricePoints]=customerPrice&limit=200`);
  const free = pts.find(p => Number(p.attributes.customerPrice) === 0);
  if (!free) throw new Error('ücretsiz fiyat noktası bulunamadı');
  await api('POST', '/v1/appPriceSchedules', { data: { type: 'appPriceSchedules', relationships: { app: { data: { type: 'apps', id: app.id } }, baseTerritory: { data: { type: 'territories', id: 'USA' } }, manualPrices: { data: [{ type: 'appPrices', id: '${p0}' }] } } }, included: [{ type: 'appPrices', id: '${p0}', attributes: { startDate: null }, relationships: { appPricePoint: { data: { type: 'appPricePoints', id: free.id } } } }] });
  done.push('Fiyat: ücretsiz');
});

// Ülkeler: AB hariç hepsi
await step('ülkeler', async () => {
  let av = null; try { av = (await get(`/v1/apps/${app.id}/appAvailabilityV2`)).data; } catch (e) { if (!/404/.test(e.message)) throw e; }
  if (av){
    const ta = await all(`/v2/appAvailabilities/${av.id}/territoryAvailabilities?include=territory&limit=200`);
    const on = ta.filter(t => t.attributes.available).length;
    const euOn = ta.filter(t => t.attributes.available && KAPALI.includes((t.relationships.territory.data || {}).id)).length;
    say(`ülkeler: ${on}/${ta.length} açık, AB/Çin'de açık ${euOn}`);
    if (on && !euOn) return;
    if (WRITE){
      // Var olan kayıtlar tek tek güncellenir
      for (const t of ta){
        const code = (t.relationships.territory.data || {}).id, want = !KAPALI.includes(code);
        if (t.attributes.available !== want) await api('PATCH', `/v1/territoryAvailabilities/${t.id}`, { data: { type: 'territoryAvailabilities', id: t.id, attributes: { available: want } } });
      }
      done.push(`Ülkeler: AB ve Çin hariç ${ta.filter(t => !KAPALI.includes((t.relationships.territory.data || {}).id)).length} ülke`);
    } else missing.push('Ülkeler (AB ve Çin hariç hepsi)');
    return;
  }
  say('ülkeler: ayarlanmamış');
  if (!WRITE){ missing.push('Ülkeler (AB ve Çin hariç hepsi)'); return; }
  const terr = await all('/v1/territories?limit=200');
  const inc = terr.map((t, i) => ({ type: 'territoryAvailabilities', id: '${t' + i + '}', attributes: { available: !KAPALI.includes(t.id) }, relationships: { territory: { data: { type: 'territories', id: t.id } } } }));
  await api('POST', '/v2/appAvailabilities', { data: { type: 'appAvailabilities', attributes: { availableInNewTerritories: true }, relationships: { app: { data: { type: 'apps', id: app.id } }, territoryAvailabilities: { data: inc.map(x => ({ type: x.type, id: x.id })) } } }, included: inc });
  done.push(`Ülkeler: AB ve Çin hariç ${terr.filter(t => !KAPALI.includes(t.id)).length} ülke`);
});

// Ekran görüntüleri: ana dildeki sürüm yerelleştirmesine (diğer diller ana dilinkini kullanır)
await step('ekran görüntüleri', async () => {
  const main = vlocs[A.primaryLocale] || Object.values(vlocs)[0];
  if (!main){ missing.push('Ekran görüntüleri (sürüm dili yok)'); return; }
  const sets = await all(`/v1/appStoreVersionLocalizations/${main.id}/appScreenshotSets`);
  for (const S of SHOT_SETS){
    let set = sets.find(s => s.attributes.screenshotDisplayType === S.type);
    const have = set ? await all(`/v1/appScreenshotSets/${set.id}/appScreenshots`) : [];
    const ready = have.filter(h => ((h.attributes || {}).assetDeliveryState || {}).state === 'COMPLETE').length;
    const bad = have.filter(h => ((h.attributes || {}).assetDeliveryState || {}).state === 'FAILED').length;
    say(`ekran görüntüleri ${S.type} (${main.attributes.locale}): ${have.length} (hazır ${ready}${bad ? ', hatalı ' + bad : ''})`);
    const dir = path.join(SHOTS, S.dir);
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /\.(png|jpe?g)$/i.test(f)).sort() : [];
    // Aynı dosyalar zaten yüklüyse ve hatasızsa yeniden yüklenmez
    const same = have.length === files.length && have.every((h, i) => (h.attributes || {}).fileName === files[i]) && !bad;
    if (!WRITE || !files.length || same){ if (!have.length || bad) missing.push(`Ekran görüntüleri: ${S.type}`); continue; }
    if (!set) set = (await api('POST', '/v1/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: S.type }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: main.id } } } } })).data;
    for (const h of have) await api('DELETE', `/v1/appScreenshots/${h.id}`);
    for (const f of files){
      const buf = fs.readFileSync(path.join(dir, f));
      const shot = (await api('POST', '/v1/appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName: f, fileSize: buf.length }, relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } } } })).data;
      for (const op of shot.attributes.uploadOperations || []){
        const headers = {}; (op.requestHeaders || []).forEach(h => { headers[h.name] = h.value; });
        const r = await fetch(op.url, { method: op.method, headers, body: buf.subarray(op.offset, op.offset + op.length) });
        if (!r.ok) throw new Error(`yükleme ${f}: ${r.status}`);
      }
      await api('PATCH', `/v1/appScreenshots/${shot.id}`, { data: { type: 'appScreenshots', id: shot.id, attributes: { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(buf).digest('hex') } } });
    }
    done.push(`Ekran görüntüleri ${S.type}: ${files.length} adet`);
  }
});

missing.push('Uygulama Gizliliği: Usage Data → Product Interaction, Analytics, kimliğe bağlı değil (API ile okunamıyor; 25.12.2026 ekran görüntüsünde doğruydu) — yapıldıysa bu satırı yok sayın');
say('\nYAPILANLAR:\n' + (done.map(x => '  ✓ ' + x).join('\n') || '  (yok)'));
say('EKSİK:\n' + missing.map(x => '  • ' + x).join('\n'));
summary();

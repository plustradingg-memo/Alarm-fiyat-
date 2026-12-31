// TestFlight deneme: bir kişiyi uygulamanın deneme grubuna ekler; böylece yüklenen paket, mağazaya gitmeden önce
// o kişinin iPhone'undaki TestFlight uygulamasında görünür.
//   · Kişi App Store Connect ekibindeyse İÇ deneme grubuna girer: Apple incelemesi beklemez, paket işlenince görünür.
//   · Ekipte değilse DIŞ deneme grubuna girer: Apple paketi bir kez "deneme incelemesi"nden geçirir (genelde bir gün içinde).
// Kullanım (GitHub'da "Nini App Store bilgileri" iş akışı, işlem: testflight, isteğe bağlı girdi: eposta).
// E-posta girdisi olay dosyasından okunur, ortam değişkenine konmaz ve hiçbir kayda yazılmaz. Girdi yoksa hesap sahibi eklenir.
// Aynı işlem yeniden çalıştırılabilir: var olanı değiştirmez, eksik adımı tamamlar.
import crypto from 'node:crypto';
import fs from 'node:fs';

const BUNDLE = 'com.niniingilizce.app', API = 'https://api.appstoreconnect.apple.com';
const oku = ad => JSON.parse(fs.readFileSync(new URL('./' + ad, import.meta.url), 'utf8'));
const S = oku('surum.json'), META = oku('appstore-metin.json');
let EPOSTA = '';
try { EPOSTA = String(JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).inputs.eposta || '').trim().toLowerCase(); } catch (e) {}
if (EPOSTA) console.log('::add-mask::' + EPOSTA);
const temiz = s => String(s).replace(/[\w.+-]+@[\w.-]+/g, '<e-posta>');
const say = s => { s = temiz(s); console.log(s); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '- ' + s + '\n'); };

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
  const r = await fetch(API + p, { method, headers: { authorization: 'Bearer ' + TOK, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text(); let j = {}; try { j = txt ? JSON.parse(txt) : {}; } catch (e) { j = { errors: [{ detail: txt.slice(0, 200) }] }; }
  if (!r.ok){ const e = new Error(temiz(`${method} ${p.split('?')[0]} → ${r.status} ` + (j.errors || []).map(x => `${x.code || ''} ${x.title || ''}: ${x.detail || ''}`).join(' | '))); e.status = r.status; throw e; }
  return j;
}
const get = p => api('GET', p);
const dene = async (ne, f) => { try { return await f(); } catch (e) { say(`${ne}: yapılamadı · ${e.message}`); return null; } };

async function kisiEkle(grup, eposta, ad, soyad){
  const icinde = (await get(`/v1/betaGroups/${grup.id}/betaTesters?limit=200`)).data;
  if (icinde.some(t => String(t.attributes.email || '').toLowerCase() === eposta.toLowerCase())) return 'zaten grupta';
  const attributes = { email: eposta }; if (ad) attributes.firstName = ad; if (soyad) attributes.lastName = soyad;
  try {
    await api('POST', '/v1/betaTesters', { data: { type: 'betaTesters', attributes, relationships: { betaGroups: { data: [{ type: 'betaGroups', id: grup.id }] } } } });
    return 'eklendi';
  } catch (e) {
    if (e.status !== 409) throw e;
    const t = (await get(`/v1/betaTesters?filter[email]=${encodeURIComponent(eposta)}&filter[apps]=${app.id}&limit=5`)).data[0];
    if (!t) throw e;
    await api('POST', `/v1/betaGroups/${grup.id}/relationships/betaTesters`, { data: [{ type: 'betaTesters', id: t.id }] });
    return 'gruba alındı';
  }
}

const app = (await get(`/v1/apps?filter[bundleId]=${BUNDLE}`)).data[0];
if (!app) throw new Error(BUNDLE + ' bulunamadı');
const DIL = app.attributes.primaryLocale || 'tr';
const groups = (await get(`/v1/apps/${app.id}/betaGroups?limit=50`)).data;
say(`TestFlight grupları: ${groups.map(g => `${g.attributes.name} (${g.attributes.isInternalGroup ? 'iç' : 'dış'})`).join(', ') || 'yok'}`);
const users = (await get('/v1/users?limit=200')).data;
const uye = EPOSTA ? users.find(u => String(u.attributes.username || '').toLowerCase() === EPOSTA)
                   : (users.find(u => (u.attributes.roles || []).includes('ACCOUNT_HOLDER')) || users[0]);
const builds = (await get(`/v1/builds?filter[app]=${app.id}&sort=-uploadedDate&limit=6`)).data;
const paket = builds.find(b => b.attributes.version === String(S.derleme));
let dis = null;

if (uye){
  // ── İÇ deneme: ekip üyesi, inceleme beklemez ──
  let g = groups.find(x => x.attributes.isInternalGroup);
  if (!g){
    g = (await api('POST', '/v1/betaGroups', { data: { type: 'betaGroups', attributes: { name: 'Aile', isInternalGroup: true, hasAccessToAllBuilds: true }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data;
    say('TestFlight iç deneme grubu açıldı: Aile (bütün paketler kendiliğinden eklenir)');
  } else if (!g.attributes.hasAccessToAllBuilds){
    await dene('iç grup: bütün paketleri ekle', () => api('PATCH', `/v1/betaGroups/${g.id}`, { data: { type: 'betaGroups', id: g.id, attributes: { hasAccessToAllBuilds: true } } }));
  }
  const s = await kisiEkle(g, uye.attributes.username, uye.attributes.firstName, uye.attributes.lastName);
  say(`TestFlight İÇ deneme: ${EPOSTA ? 'verilen e-posta ekipte kayıtlı' : 'hesap sahibi'} · ${s}. Apple incelemesi beklemez; paket işlenince TestFlight'ta görünür.`);
} else {
  // ── DIŞ deneme: ekipte olmayan adres; paket bir kez Apple'ın deneme incelemesinden geçer ──
  say('Verilen e-posta App Store Connect ekibinde yok: DIŞ deneme grubuna ekleniyor (Apple paketi bir kez deneme incelemesinden geçirir)');
  dis = groups.find(x => !x.attributes.isInternalGroup);
  if (!dis){
    dis = (await api('POST', '/v1/betaGroups', { data: { type: 'betaGroups', attributes: { name: 'Aile ve arkadaşlar', isInternalGroup: false, publicLinkEnabled: false, feedbackEnabled: true }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data;
    say('TestFlight dış deneme grubu açıldı: Aile ve arkadaşlar (herkese açık bağlantı kapalı)');
  }
  say(`TestFlight DIŞ deneme: verilen e-posta · ${await kisiEkle(dis, EPOSTA)}`);

  // Apple'ın dış deneme için istediği bilgiler: açıklama, geri bildirim adresi, inceleme iletişimi
  await dene('deneme açıklaması', async () => {
    const istenen = { feedbackEmail: META.iletisim.eposta, privacyPolicyUrl: META.gizlilik, description: 'Nini ile İngilizce: çocuklar için oyunlarla İngilizce öğreten uygulama. Bu deneme sürümünde Nini’nin sesinin çıkmaması sorunu düzeltildi.' };
    const locs = (await get(`/v1/apps/${app.id}/betaAppLocalizations?limit=50`)).data;
    if (!locs.length) await api('POST', '/v1/betaAppLocalizations', { data: { type: 'betaAppLocalizations', attributes: { locale: DIL, ...istenen }, relationships: { app: { data: { type: 'apps', id: app.id } } } } });
    for (const l of locs){
      const eksik = Object.fromEntries(Object.entries(istenen).filter(([k]) => !l.attributes[k]));
      if (Object.keys(eksik).length) await api('PATCH', `/v1/betaAppLocalizations/${l.id}`, { data: { type: 'betaAppLocalizations', id: l.id, attributes: eksik } });
    }
    say('deneme açıklaması ve geri bildirim adresi: tamam');
  });
  await dene('deneme inceleme iletişimi', async () => {
    const bd = (await get(`/v1/apps/${app.id}/betaAppReviewDetail`)).data, a = bd.attributes;
    let c = {};   // iletişim bilgileri App Store inceleme kaydından kopyalanır; değerler kayda yazılmaz
    for (const v of (await get(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=5`)).data){
      try { const d = (await get(`/v1/appStoreVersions/${v.id}/appStoreReviewDetail`)).data; if (d && d.attributes.contactPhone){ c = d.attributes; break; } } catch (e) {}
    }
    const want = {};
    for (const k of ['contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail']) if (!a[k] && c[k]) want[k] = c[k];
    if (!a.notes) want.notes = META.inceleme_notu;
    if (a.demoAccountRequired !== false) want.demoAccountRequired = false;
    if (Object.keys(want).length) await api('PATCH', `/v1/betaAppReviewDetails/${bd.id}`, { data: { type: 'betaAppReviewDetails', id: bd.id, attributes: want } });
    say(`deneme inceleme iletişimi: telefon ${a.contactPhone || want.contactPhone ? 'var' : 'YOK'}, not ${a.notes || want.notes ? 'var' : 'yok'}`);
  });

  if (!paket || paket.attributes.processingState !== 'VALID'){
    say(`Paket ${S.surum} (${S.derleme}) Apple'da henüz hazır değil (${paket ? paket.attributes.processingState : 'yüklenmedi'}); hazır olunca bu işlem yeniden çalıştırılır ve paket deneme incelemesine gönderilir`);
  } else {
    await dene('deneme notu', async () => {
      const ls = (await get(`/v1/builds/${paket.id}/betaBuildLocalizations?limit=50`)).data, not = 'Nini’nin sesinin çıkmaması sorunu düzeltildi.';
      if (!ls.length) await api('POST', '/v1/betaBuildLocalizations', { data: { type: 'betaBuildLocalizations', attributes: { locale: DIL, whatsNew: not }, relationships: { build: { data: { type: 'builds', id: paket.id } } } } });
      for (const l of ls) if (!l.attributes.whatsNew) await api('PATCH', `/v1/betaBuildLocalizations/${l.id}`, { data: { type: 'betaBuildLocalizations', id: l.id, attributes: { whatsNew: not } } });
    });
    const durum = async () => (await get(`/v1/builds/${paket.id}/buildBetaDetail`)).data;
    let d = await durum();
    if (d.attributes.externalBuildState === 'READY_FOR_BETA_SUBMISSION'){
      await dene('deneme incelemesine gönderme', async () => {
        await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions', relationships: { build: { data: { type: 'builds', id: paket.id } } } } });
        say(`Paket ${S.surum} (${S.derleme}) Apple'ın deneme incelemesine gönderildi`);
      });
    }
    await dene('paketi dış gruba ekleme', async () => {
      try { await api('POST', `/v1/betaGroups/${dis.id}/relationships/builds`, { data: [{ type: 'builds', id: paket.id }] }); }
      catch (e) { if (e.status !== 409) throw e; }
      say(`Paket ${S.surum} (${S.derleme}) dış deneme grubuna eklendi`);
    });
    if (!d.attributes.autoNotifyEnabled) await dene('haber verme', () => api('PATCH', `/v1/buildBetaDetails/${d.id}`, { data: { type: 'buildBetaDetails', id: d.id, attributes: { autoNotifyEnabled: true } } }));
    d = await durum();
    say(`Paket ${S.surum} (${S.derleme}) dış deneme durumu: ${d.attributes.externalBuildState}`);
  }
}

for (const b of builds.slice(0, 4)){
  const d = await dene('paket durumu', async () => (await get(`/v1/builds/${b.id}/buildBetaDetail`)).data.attributes);
  say(`paket ${b.attributes.version}: ${b.attributes.processingState}${b.attributes.expired ? ', süresi dolmuş' : ''}${d ? ` · iç deneme ${d.internalBuildState} · dış deneme ${d.externalBuildState}` : ''}`);
}

// TestFlight iç deneme: hesap sahibini uygulamanın iç deneme grubuna ekler (grup yoksa açar).
// Böylece yüklenen her paket, mağazaya gitmeden önce sahibinin iPhone'undaki TestFlight uygulamasında görünür.
// Kullanım (GitHub'da "Nini App Store bilgileri" iş akışı, işlem: testflight):  node mobil/appstore-testflight.mjs
// Anahtar ortam değişkenlerinden okunur; e-posta adresi kayıtlara yazılmaz.
import crypto from 'node:crypto';
import fs from 'node:fs';

const BUNDLE = 'com.niniingilizce.app', API = 'https://api.appstoreconnect.apple.com';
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
  const r = await fetch(API + p, { method, headers: { authorization: 'Bearer ' + TOK, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text(); let j = {}; try { j = txt ? JSON.parse(txt) : {}; } catch (e) { j = { errors: [{ detail: txt.slice(0, 200) }] }; }
  if (!r.ok) throw new Error(`${method} ${p.split('?')[0]} → ${r.status} ` + (j.errors || []).map(x => `${x.code || ''} ${x.title || ''}: ${x.detail || ''}`).join(' | ').replace(/[\w.+-]+@[\w.-]+/g, '<e-posta>'));
  return j;
}
const get = p => api('GET', p);

const app = (await get(`/v1/apps?filter[bundleId]=${BUNDLE}`)).data[0];
if (!app) throw new Error(BUNDLE + ' bulunamadı');
const groups = (await get(`/v1/apps/${app.id}/betaGroups?limit=50`)).data;
say(`TestFlight grupları: ${groups.map(g => `${g.attributes.name} (${g.attributes.isInternalGroup ? 'iç' : 'dış'})`).join(', ') || 'yok'}`);
let g = groups.find(x => x.attributes.isInternalGroup);
if (!g){
  g = (await api('POST', '/v1/betaGroups', { data: { type: 'betaGroups', attributes: { name: 'Aile', isInternalGroup: true, hasAccessToAllBuilds: true }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data;
  say('TestFlight iç deneme grubu açıldı: Aile (bütün paketler kendiliğinden eklenir)');
} else if (!g.attributes.hasAccessToAllBuilds){
  try { await api('PATCH', `/v1/betaGroups/${g.id}`, { data: { type: 'betaGroups', id: g.id, attributes: { hasAccessToAllBuilds: true } } }); say('TestFlight grubu: bütün paketler kendiliğinden eklenecek'); }
  catch (e) { say('TestFlight grubu ayarı değişmedi: ' + e.message); }
}
const testers = (await get(`/v1/betaGroups/${g.id}/betaTesters?limit=50`)).data;
say(`TestFlight gruptaki kişi sayısı: ${testers.length}`);
if (!testers.length){
  const users = (await get('/v1/users?limit=50')).data;
  const u = users.find(x => (x.attributes.roles || []).includes('ACCOUNT_HOLDER')) || users[0];
  if (!u) throw new Error('hesap sahibi bulunamadı');
  await api('POST', '/v1/betaTesters', { data: { type: 'betaTesters', attributes: { email: u.attributes.username, firstName: u.attributes.firstName, lastName: u.attributes.lastName }, relationships: { betaGroups: { data: [{ type: 'betaGroups', id: g.id }] } } } });
  say('TestFlight: hesap sahibi iç deneme grubuna eklendi; Apple davet e-postası gönderir');
}
const builds = (await get(`/v1/builds?filter[app]=${app.id}&sort=-uploadedDate&limit=4`)).data;
say('TestFlight paketleri (yeniden eskiye): ' + builds.map(b => `${b.attributes.version} ${b.attributes.processingState}${b.attributes.expired ? ' süresi dolmuş' : ''}`).join(', '));

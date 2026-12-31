// Google Play'e imzalı AAB paketini yükler ve seçilen kanalda yayına/incelemeye gönderir (Google Play Developer API, ek paket gerekmez).
// Kullanım (GitHub'da "Nini Google Play yükleme" iş akışı çalıştırır):
//   node mobil/play-yukle.mjs kontrol                     → anahtar çalışıyor mu, sürümler incelemede mi yayında mı (hiçbir şey değiştirmez)
//   node mobil/play-yukle.mjs yukle <app-release.aab> [production|beta|alpha|internal]
// Hizmet hesabı anahtarı PLAY_SERVICE_ACCOUNT ortam değişkeninden okunur (JSON); hiçbir yere yazılmaz.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const S = JSON.parse(fs.readFileSync(path.join(here, 'surum.json'), 'utf8'));
const YENI = JSON.parse(fs.readFileSync(path.join(here, 'yenilikler.json'), 'utf8'));
const PKG = S.paket;
const METIN = JSON.parse(fs.readFileSync(path.join(here, 'play-metin.json'), 'utf8'));
for (const [dil, m] of Object.entries(METIN).filter(x => typeof x[1] === 'object'))
  for (const [k, sinir] of [['ad', 30], ['kisa', 80], ['uzun', 4000]]) if (!m[k] || m[k].length > sinir) throw new Error(`play-metin.json ${dil} "${k}": ${(m[k] || '').length} harf (1–${sinir} olmalı)`);
const [MODE = 'kontrol', AAB, TRACK = 'production'] = process.argv.slice(2);
const say = s => { console.log(s); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '- ' + s + '\n'); };

let SA;
try { SA = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT || ''); } catch (e) { throw new Error('PLAY_SERVICE_ACCOUNT okunamadı: indirilen JSON dosyasının tamamı yapıştırılmalı'); }
if (!SA.client_email || !SA.private_key) throw new Error('PLAY_SERVICE_ACCOUNT içinde client_email / private_key yok');

async function token(){
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const data = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: SA.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3000 });
  const sig = crypto.sign('RSA-SHA256', Buffer.from(data), SA.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + data + '.' + sig });
  const j = await r.json();
  if (!r.ok || !j.access_token) throw new Error('Google oturumu açılamadı: ' + (j.error_description || j.error || r.status));
  return j.access_token;
}
const TOK = await token();
const BASE = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + PKG;
async function api(method, url, body, type, n = 0){
  const r = await fetch(url.startsWith('http') ? url : BASE + url, { method, headers: { authorization: 'Bearer ' + TOK, ...(body ? { 'content-type': type || 'application/json' } : {}) }, body: body ? (type ? body : JSON.stringify(body)) : undefined });
  // Google bir an yanıt vermezse (503 gibi) beklenip yeniden denenir. POST denenmez: aynı görsel iki kez yüklenmesin, gönderim iki kez yapılmasın.
  if ((r.status === 429 || r.status >= 500) && method !== 'POST' && n < 4){ console.log(`Google ${r.status} verdi, yeniden deneniyor (${n + 1})`); await new Promise(res => setTimeout(res, 3000 * (n + 1))); return api(method, url, body, type, n + 1); }
  const txt = await r.text(); let j = {}; try { j = txt ? JSON.parse(txt) : {}; } catch (e) { j = { error: { message: txt.slice(0, 300) } }; }
  if (!r.ok) throw new Error(`${method} ${url.split('?')[0].replace(BASE, '')} → ${r.status} ${(j.error && j.error.message) || ''}`);
  return j;
}

const edit = await api('POST', '/edits', {});
if (MODE === 'kontrol'){
  const tracks = (await api('GET', `/edits/${edit.id}/tracks`)).tracks || [];
  tracks.forEach(t => say(`kanal ${t.track}: ` + ((t.releases || []).map(r => `${r.name || ''} [${(r.versionCodes || []).join(',')}] ${r.status}`).join(' · ') || 'boş')));
  // İnceleme durumu: "completed" yalnızca gönderildiğini söyler; Google'ın kararı (incelemede, yayında, reddedildi) buradan okunur.
  const HAL = { DRAFT: 'taslak', NOT_SENT_FOR_REVIEW: 'incelemeye gönderilmemiş', IN_REVIEW: 'incelemede', QUEUED: 'inceleme sırasında bekliyor', APPROVED_NOT_PUBLISHED: 'onaylandı, elle yayınlanmayı bekliyor', NOT_APPROVED: 'REDDEDİLDİ', PUBLISHED: 'yayında' };
  for (const t of tracks){
    try {
      const rs = (await api('GET', `/tracks/${t.track}/releases`)).releases || [];
      rs.forEach(r => { const h = String(r.releaseLifecycleState || '').replace('RELEASE_LIFECYCLE_STATE_', ''); say(`kanal ${t.track} inceleme: ${r.releaseName || ''} [${(r.activeArtifacts || []).map(x => x.versionCode).join(',')}] ${HAL[h] || h || 'bilinmiyor'}`); });
    } catch (e) { say(`kanal ${t.track} inceleme durumu okunamadı: ${e.message}`); }
  }
  for (const l of (await api('GET', `/edits/${edit.id}/listings`)).listings || []) console.log(`→ mağaza yazısı ${l.language}: ad "${l.title}" · kısa "${l.shortDescription}"\n` + String(l.fullDescription || '').split('\n').map(x => '→ ' + x).join('\n'));
  await api('DELETE', `/edits/${edit.id}`);
  say('Anahtar çalışıyor, uygulamaya erişim var. Hiçbir şey değiştirilmedi.');
  process.exit(0);
}
if (!AAB || !fs.existsSync(AAB)) throw new Error('AAB dosyası bulunamadı: ' + AAB);
// Aynı sürüm kodu daha önce başka bir kanala yüklendiyse (örneğin kapalı test) yeniden yüklenmez; o paket bu kanala alınır.
const onceki = ((await api('GET', `/edits/${edit.id}/tracks`)).tracks || []).some(t => (t.releases || []).some(r => (r.versionCodes || []).map(String).indexOf(String(S.derleme)) > -1));
let up;
if (onceki){ up = { versionCode: S.derleme }; say(`Sürüm kodu ${S.derleme} Play'de zaten var; aynı paket "${TRACK}" kanalına alınıyor.`); }
else {
  up = await api('POST', `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PKG}/edits/${edit.id}/bundles?uploadType=media`, fs.readFileSync(AAB), 'application/octet-stream');
  say(`Paket yüklendi: sürüm kodu ${up.versionCode}`);
}
if (String(up.versionCode) !== String(S.derleme)) throw new Error(`Yüklenen paketin sürüm kodu ${up.versionCode}, beklenen ${S.derleme}`);
const notes = [['tr-TR', YENI.tr], ['en-US', YENI['en-US']]].filter(x => x[1]).map(([language, text]) => ({ language, text: text.slice(0, 500) }));
await api('PUT', `/edits/${edit.id}/tracks/${TRACK}`, { track: TRACK, releases: [{ name: `${S.surum} (${S.derleme})`, versionCodes: [String(up.versionCode)], status: 'completed', releaseNotes: notes }] });
// Mağaza yazıları (mobil/play-metin.json): ad, kısa ve uzun açıklama. Mağazada olan dillerde, aynı gönderimde değişir.
for (const l of (await api('GET', `/edits/${edit.id}/listings`)).listings || []){
  const m = METIN[l.language]; if (!m) continue;
  const yeni = Object.fromEntries(Object.entries({ title: m.ad, shortDescription: m.kisa, fullDescription: m.uzun }).filter(([k, v]) => v && v !== l[k]));
  if (!Object.keys(yeni).length){ say(`Google Play yazıları zaten güncel (${l.language})`); continue; }
  await api('PATCH', `/edits/${edit.id}/listings/${l.language}`, yeni);
  say(`Google Play yazıları yenilendi (${l.language}): ${Object.keys(yeni).join(', ')}`);
}
// Mağaza görselleri: simge, kapak ve telefon ekran görüntüleri (mobil/magaza-gorselleri). Aynı gönderimde değişir; biri yüklenemezse hiçbir şey gönderilmez.
{
  const G = new URL('./magaza-gorselleri/', import.meta.url), TEL = new URL('google-play-telefon/', G);
  const shots = fs.existsSync(TEL) ? fs.readdirSync(TEL).filter(f => /\.(jpg|png)$/.test(f)).sort().map(f => new URL(f, TEL)) : [];
  const kapak = new URL('google-play-kapak-1024x500.png', G), simge = new URL('google-play-simge-512.png', G);
  if (shots.length >= 2){
    const langs = ((await api('GET', `/edits/${edit.id}/listings`)).listings || []).map(l => l.language);
    const put = async (lang, type, files) => {
      await api('DELETE', `/edits/${edit.id}/listings/${lang}/${type}`);
      for (const f of files) await api('POST', `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PKG}/edits/${edit.id}/listings/${lang}/${type}?uploadType=media`, fs.readFileSync(f), /\.png$/.test(f.pathname) ? 'image/png' : 'image/jpeg');
    };
    for (const lang of langs){
      await put(lang, 'phoneScreenshots', shots);
      if (fs.existsSync(kapak)) await put(lang, 'featureGraphic', [kapak]);
      if (fs.existsSync(simge)) await put(lang, 'icon', [simge]);
    }
    say(`Google Play mağaza görselleri yenilendi (${langs.join(', ')}): simge, kapak, ${shots.length} ekran görüntüsü.`);
  }
}
// Veri güvenliği formu (mobil/play-veri-guvenligi.csv): bütün formu baştan yazar, yalnızca surum.json'da "veriBeyani" bu sürümse gider.
// Paketten önce gönderilir: Google formu kabul etmezse sürüm de gönderilmez, mağazada eksik beyanlı sürüm kalmaz.
if (S.veriBeyani === S.surum){
  await api('POST', '/dataSafety', { safetyLabels: fs.readFileSync(path.join(here, 'play-veri-guvenligi.csv'), 'utf8') });
  say('Google Play veri güvenliği formu gönderildi.');
}
try { await api('POST', `/edits/${edit.id}:commit`); say(`Google Play "${TRACK}" kanalına gönderildi: ${S.surum} (${S.derleme}). Google'ın incelemesinden sonra yayına girer.`); }
catch (e){
  if (!/changesNotSentForReview/.test(e.message)) throw e;
  await api('POST', `/edits/${edit.id}:commit?changesNotSentForReview=true`);
  say(`Paket "${TRACK}" kanalına kaydedildi ama Google incelemeye elle gönderilmesini istiyor: Play Console → Yayın genel bakışı → "Değişiklikleri incelemeye gönder".`);
}

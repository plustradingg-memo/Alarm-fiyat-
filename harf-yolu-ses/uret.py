#!/usr/bin/env python3
"""Harf Yolu sözlerini Gemini TTS (Nini'nin sesi: Autonoe) ile Türkçe seslendirir, her klibi konuşma tanımayla denetler.

Kullanım: python3 uret.py sozler.json cikti   (anahtar GEMINI_API_KEY ortam değişkeninden; hiçbir yere yazılmaz)
  ORNEK="id1,id2": önce bu sözler tek tek istekle üretilir (çabuk örnek). Kalanlar toplu işle (batch) üretilir.
  YALNIZ_ORNEK=1: yalnız örnekler üretilir.
Çıktı: cikti/<id>.mp3 + cikti/rapor.json
"""
import base64, difflib, json, os, re, subprocess, sys, time, traceback, urllib.error, urllib.request, wave
import numpy as np

KEY = os.environ.get('GEMINI_API_KEY', '').strip()
SOZ, OUT = sys.argv[1], sys.argv[2]
API = 'https://generativelanguage.googleapis.com/v1beta'
MODEL = os.environ.get('MODEL', 'gemini-3.8-flash-tts')
SES = os.environ.get('SES', 'Autonoe')
TUR = int(os.environ.get('TUR', '3'))
SON = time.time() + float(os.environ.get('SURE', '17000'))
SR = 24000
os.makedirs(OUT, exist_ok=True)
sozler = json.load(open(SOZ, encoding='utf-8'))
RAPOR = os.path.join(OUT, 'rapor.json')
rapor = json.load(open(RAPOR, encoding='utf-8')) if os.path.exists(RAPOR) else {'model': MODEL, 'ses': SES, 'sozler': {}, 'gunluk': []}
def kaydet(): json.dump(rapor, open(RAPOR, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
def gunluk(*a):
    s = ' '.join(str(x) for x in a); print(s, flush=True); rapor['gunluk'].append(s[:400]); kaydet()

PROFIL = "Baykuş Öğretmen, a kind, cheerful owl teacher in a Turkish reading app for Turkish children aged 4 to 6."
NOT = ("Style: warm, smiling, bright and gentle, like a loving preschool teacher talking to one small child. "
       "Language: Turkish, spoken by a native speaker with clear standard Istanbul pronunciation. "
       "Pace: natural and clear, not slow. Never sing-song. "
       "Read the transcript exactly as written, word for word. Add nothing before or after it: no greeting, no laugh, no extra words.")
def govde(t):
    return {'contents': [{'parts': [{'text': f"# AUDIO PROFILE\n{PROFIL}\n\n### DIRECTOR'S NOTES\n{NOT}\n\n#### TRANSCRIPT\n{t}"}]}],
            'generationConfig': {'responseModalities': ['AUDIO'],
                                 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': SES}}}}}

def pcm_al(raw, rate=SR):
    if raw[:4] != b'RIFF': return np.frombuffer(raw[:len(raw) // 2 * 2], dtype=np.int16), rate
    i, data = 12, None
    while i + 8 <= len(raw):
        cid, size = raw[i:i + 4], int.from_bytes(raw[i + 4:i + 8], 'little')
        if cid == b'fmt ': rate = int.from_bytes(raw[i + 12:i + 16], 'little')
        if cid == b'data': data = raw[i + 8:i + 8 + size]; break
        i += 8 + size + (size & 1)
    data = data or b''
    return np.frombuffer(data[:len(data) // 2 * 2], dtype=np.int16), rate
def f32(pcm, rate):
    a = pcm.astype(np.float32) / 32768
    if rate != SR: a = np.interp(np.arange(int(len(a) * SR / rate)) * rate / SR, np.arange(len(a)), a).astype(np.float32)
    return a
def coz(part):
    rate = SR
    for x in part.get('mimeType', '').split(';'):
        if x.strip().startswith('rate='): rate = int(x.split('=')[1])
    return f32(*pcm_al(base64.b64decode(part['data']), rate))
def kirp(a):
    f = 240; n = len(a) // f
    if n == 0: return a
    e = np.sqrt(np.mean(a[:n * f].reshape(n, f) ** 2, axis=1))
    on = np.where(e > max(e.max() * 0.03, 1e-4))[0]
    if not len(on): return a
    return a[max(0, on[0] * f - int(SR * 0.04)):min(len(a), (on[-1] + 1) * f + int(SR * 0.10))]

def api(method, path, body=None):
    req = urllib.request.Request(f'{API}/{path}', method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'x-goog-api-key': KEY, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=900) as r: return json.load(r)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'HTTP {e.code}: {e.read().decode("utf-8", "replace")[:500]}')

from faster_whisper import WhisperModel
ASR = WhisperModel(os.environ.get('ASR', 'small'), device='cpu', compute_type='int8')
def sade(s):
    s = (s or '').replace('I', 'ı').replace('İ', 'i').lower().replace('â', 'a').replace('î', 'i').replace('û', 'u')
    return re.sub(r'[^a-zçğıöşü0-9]+', ' ', s).split()
def dinle(a):
    a16 = a[(np.arange(int(len(a) * 16000 / SR)) * SR / 16000).astype(int)]
    segs, _ = ASR.transcribe(a16, beam_size=3, language='tr')
    return ' '.join(s.text.strip() for s in segs)
def puan(duyulan, metin):
    h, w = sade(duyulan), sade(metin)
    if ''.join(h) == ''.join(w): return 1.0
    return round(difflib.SequenceMatcher(None, ' '.join(h), ' '.join(w)).ratio(), 3)

def yaz(kimlik, a):
    wav = os.path.join(OUT, kimlik + '.wav')
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', 'loudnorm=I=-17:TP=-1.5:LRA=11', '-ar', '24000', '-ac', '1',
                    '-b:a', '64k', os.path.join(OUT, kimlik + '.mp3')], check=True)
    os.remove(wav)

def degerlendir(kimlik, a, tur):
    """Klibi dinler; şimdiye kadarkinden iyiyse kaydeder. Tuttuysa True."""
    a = kirp(a)
    if len(a) < SR * 0.15: return False
    d = dinle(a); p = puan(d, sozler[kimlik])
    onceki = rapor['sozler'].get(kimlik)
    if not onceki or p > onceki['puan']:
        yaz(kimlik, a)
        rapor['sozler'][kimlik] = {'metin': sozler[kimlik], 'duyulan': d, 'puan': p, 'sure': round(len(a) / SR, 2), 'tur': tur}
        kaydet()
    return rapor['sozler'][kimlik]['puan'] >= ESIK
ESIK = float(os.environ.get('ESIK', '0.88'))
def tamam(k): return k in rapor['sozler'] and rapor['sozler'][k]['puan'] >= ESIK and rapor['sozler'][k]['metin'] == sozler[k]

# ---- 1) ücretsiz kip (GRUP>0): tek istekte birkaç söz, aralarındaki sessizlikten bölünür ----
GRUP = int(os.environ.get('GRUP', '0'))
ARALIK = float(os.environ.get('ARALIK', '25'))
ISTEK = int(os.environ.get('ISTEK', '40'))   # bu koşuda en fazla istek
def bol(a, n):
    """Sesi en uzun n-1 sessizlikten n parçaya böler; olmazsa None."""
    f = 240; m = len(a) // f
    e = np.sqrt(np.mean(a[:m * f].reshape(m, f) ** 2, axis=1))
    sessiz = e < max(e.max() * 0.03, 1e-4)
    bos, i = [], 0
    while i < m:
        if sessiz[i]:
            j = i
            while j < m and sessiz[j]: j += 1
            if i > 0 and j < m and j - i >= 35: bos.append((j - i, (i + j) // 2))   # en az 0,35 sn
            i = j
        else: i += 1
    if len(bos) < n - 1: return None
    kes = sorted(c for _, c in sorted(bos, reverse=True)[:n - 1])
    uc = [0] + [c * f for c in kes] + [len(a)]
    return [a[uc[k]:uc[k + 1]] for k in range(n)]
def govde_grup(metinler):
    notlar = NOT + (" The transcript has several separate lines. Read each line as its own utterance, in order, "
                    "and leave a clear silent pause of about one and a half seconds between lines.")
    t = "\n\n".join(metinler)
    return {'contents': [{'parts': [{'text': f"# AUDIO PROFILE\n{PROFIL}\n\n### DIRECTOR'S NOTES\n{notlar}\n\n#### TRANSCRIPT\n{t}"}]}],
            'generationConfig': {'responseModalities': ['AUDIO'],
                                 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': SES}}}}}
if GRUP > 0:
    once = [k for k in os.environ.get('ORNEK', '').split(',') if k in sozler]
    sira = once + [k for k in sozler if k not in once]
    istek, kota = 0, False
    deneme = {}
    while istek < ISTEK and not kota and time.time() < SON:
        kalan = [k for k in sira if not tamam(k) and deneme.get(k, 0) < 3]
        if not kalan: break
        # ilk iki denemede grup, sonra tek tek
        g = [k for k in kalan if deneme.get(k, 0) < 2][:GRUP] or kalan[:1]
        for k in g: deneme[k] = deneme.get(k, 0) + 1
        try:
            r = api('POST', f'models/{MODEL}:generateContent', govde_grup([sozler[k] for k in g]) if len(g) > 1 else govde(sozler[g[0]]))
            istek += 1
            a = coz(r['candidates'][0]['content']['parts'][0]['inlineData'])
            parca = bol(a, len(g)) if len(g) > 1 else [a]
            if parca is None: gunluk('bölünemedi', len(g), 'söz,', round(len(a) / SR, 1), 'sn')
            else:
                tutan = sum(1 for k, x in zip(g, parca) if degerlendir(k, x, deneme[k]))
                gunluk('istek', istek, ':', tutan, '/', len(g), 'tuttu')
        except Exception as e:
            m = str(e); gunluk('hata', m[:300])
            if '429' in m or '402' in m or 'RESOURCE_EXHAUSTED' in m:
                if 'PerDay' in m or 'per day' in m.lower() or '402' in m or istek == 0: kota = True
                else: time.sleep(65)
            for k in g: deneme[k] -= 1
            istek += 1
        time.sleep(ARALIK)
    eksik = [k for k in sozler if not tamam(k)]
    gunluk(f'bu koşu bitti: {len(sozler) - len(eksik)} tuttu, {len(eksik)} kaldı' + (' (günlük kota doldu)' if kota else ''))
    sys.exit(0)

# ---- 2) kalanlar: toplu iş ----
BITTI = ('JOB_STATE_SUCCEEDED', 'JOB_STATE_FAILED', 'JOB_STATE_CANCELLED', 'JOB_STATE_EXPIRED',
         'BATCH_STATE_SUCCEEDED', 'BATCH_STATE_FAILED', 'BATCH_STATE_CANCELLED', 'BATCH_STATE_EXPIRED')
def gonder(idler, etiket):
    reqs = [{'request': govde(sozler[k]), 'metadata': {'key': k}} for k in idler]
    op = api('POST', f'models/{MODEL}:batchGenerateContent', {'batch': {'display_name': etiket, 'input_config': {'requests': {'requests': reqs}}}})
    return op.get('name') or op.get('metadata', {}).get('name')
def durum(name):
    b = api('GET', name)
    st = b.get('metadata', {}).get('state') or b.get('state')
    if not (b.get('done') or st in BITTI): return None
    resp = b.get('response') or b.get('metadata', {}).get('output') or {}
    items = (resp.get('inlinedResponses') or {}).get('inlinedResponses') or resp.get('inlinedResponses') or []
    out = {}
    for it in items:
        k = (it.get('metadata') or {}).get('key')
        try: out[k] = coz(it['response']['candidates'][0]['content']['parts'][0]['inlineData'])
        except Exception as e: gunluk('yanıt yok', k, str(it.get('error', e))[:200])
    gunluk('toplu iş bitti:', name, st, len(out), '/', len(items))
    if not items: gunluk('çıktı boş:', json.dumps(b)[:600])
    return out

for tur in range(1, TUR + 1):
    kalan = [k for k in sozler if not tamam(k)]
    gunluk(f'tur {tur}: {len(kalan)} söz kaldı')
    if not kalan or time.time() > SON: break
    dilimler, d, harf = [], [], 0
    for k in kalan:
        if d and (len(d) >= 80 or harf + len(sozler[k]) > 4000): dilimler.append(d); d, harf = [], 0
        d.append(k); harf += len(sozler[k])
    if d: dilimler.append(d)
    isler = []
    for i, d in enumerate(dilimler):
        try: isler.append(gonder(d, f'harf-yolu-{tur}-{i}')); gunluk('gönderildi', isler[-1], len(d))
        except Exception as e: gunluk('gönderilemedi', i, str(e)[:400])
        time.sleep(2)
    while isler and time.time() < SON:
        time.sleep(45)
        for name in list(isler):
            try: out = durum(name)
            except Exception as e: gunluk('durum hata', name, str(e)[:300]); continue
            if out is None: continue
            isler.remove(name)
            for k, a in out.items():
                try: degerlendir(k, a, tur)
                except Exception: gunluk('değerlendirme hata', k, traceback.format_exc()[-300:])
eksik = [k for k in sozler if not tamam(k)]
gunluk(f'bitti: {len(sozler) - len(eksik)} tuttu, {len(eksik)} tutmadı ya da yok')

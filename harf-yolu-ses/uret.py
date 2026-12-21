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

# ---- 1) örnekler: tek tek istek ----
ornek = [k for k in os.environ.get('ORNEK', '').split(',') if k in sozler]
for k in ornek:
    if tamam(k): continue
    for deneme in range(2):
        try:
            r = api('POST', f'models/{MODEL}:generateContent', govde(sozler[k]))
            ok = degerlendir(k, coz(r['candidates'][0]['content']['parts'][0]['inlineData']), 0)
            gunluk('örnek', k, rapor['sozler'].get(k, {}).get('puan'), rapor['sozler'].get(k, {}).get('duyulan'))
            if ok: break
        except Exception as e:
            gunluk('örnek hata', k, str(e)[:300]); time.sleep(20)
        time.sleep(4)
if os.environ.get('YALNIZ_ORNEK') == '1':
    gunluk('yalnız örnek: bitti'); sys.exit(0)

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

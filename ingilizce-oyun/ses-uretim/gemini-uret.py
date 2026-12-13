#!/usr/bin/env python3
"""Gemini TTS ile iş dosyasındaki cümleleri tek tek seslendirir (GitHub Actions içinde; anahtar GEMINI_API_KEY'den).

Kullanım: python3 gemini-uret.py <iş.json> <çıktı-klasörü>
  iş.json = {"ad": "parti-1", "model": "...", "satirlar": [{"n": 1, "k": "<uygulamadaki anahtar>", "t": "<okunacak>", "stil": "nini"}]}

Her klip konuşma tanımayla (faster-whisper) dinlenir. Model bazen yönetmen notunu da sesli okuyor ya da
kelime atlıyor: metni tutmayan klip en fazla 3 kez yeniden üretilir, en iyisi tutulur.
Çıktı: <klasör>/NNNN.wav + liste.json. Anahtar hiçbir yere yazılmaz.
"""
import base64, difflib, json, os, re, sys, time, urllib.error, urllib.request, wave
import numpy as np

KEY = os.environ.get('GEMINI_API_KEY', '').strip()
JOB, OUT = sys.argv[1], sys.argv[2]
API = 'https://generativelanguage.googleapis.com/v1beta'
os.makedirs(OUT, exist_ok=True)
job = json.load(open(JOB, encoding='utf-8'))
MODEL = job.get('model', 'gemini-3.8-flash-tts')
ozet = {'ad': job['ad'], 'model': MODEL, 'satirlar': [], 'kota': None, 'durdu': None}

def kaydet():
    json.dump(ozet, open(os.path.join(OUT, 'liste.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# Stil başına ses ve yönetmen notu. Model yalnız TRANSCRIPT altını okumalı.
STIL = {
    'nini': ('Autonoe', "Nini, a kind, cheerful owl teacher in an English app for Turkish children aged 4 to 6.",
             "Style: warm, smiling, bright and gentle, like a loving preschool teacher. Accent: American English. "
             "Pace: natural and clear, not slow. Never sing-song."),
    'hikaye': ('Autonoe', "Nini, a kind owl, reading a picture book aloud to a 4-year-old.",
               "Style: warm and expressive storytelling. Accent: American English. Pace: natural, clear, short pauses at full stops."),
    'uyku': ('Vindemiatrix', "A gentle narrator reading a bedtime story to a sleepy small child.",
             "Style: very soft, calm, almost a whisper. Accent: American English. Pace: slow and sleepy."),
    'mimi': ('Laomedeia', "Mimi, a cheerful little girl about 6 years old, in a picture book for small children.",
             "Style: happy, bright, playful. Accent: American English. Pace: natural and clear."),
}
def prompt(stil, text):
    _, profil, notlar = STIL[stil]
    return f"# AUDIO PROFILE\n{profil}\n\n### DIRECTOR'S NOTES\n{notlar}\n\n#### TRANSCRIPT\n{text}"

class Kota(Exception): pass

def uret(stil, text):
    voice = STIL[stil][0]
    body = {'contents': [{'parts': [{'text': prompt(stil, text)}]}],
            'generationConfig': {'responseModalities': ['AUDIO'],
                                 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}}
    for deneme in range(6):
        req = urllib.request.Request(f'{API}/models/{MODEL}:generateContent', data=json.dumps(body).encode(),
                                     headers={'x-goog-api-key': KEY, 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=180) as r: d = json.load(r)
            part = d['candidates'][0]['content']['parts'][0]['inlineData']
            rate = 24000
            for p in part.get('mimeType', '').split(';'):
                if p.strip().startswith('rate='): rate = int(p.split('=')[1])
            return np.frombuffer(base64.b64decode(part['data']), dtype=np.int16), rate
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')
            if e.code == 429:
                ozet['kota'] = msg[:1500]
                if 'PerDay' in msg or 'per day' in msg.lower(): raise Kota(msg[:300])
                m = re.search(r'"retryDelay":\s*"(\d+)', msg)
                time.sleep(int(m.group(1)) + 2 if m else 30 * (deneme + 1)); continue
            if e.code in (500, 503, 504): time.sleep(15 * (deneme + 1)); continue
            raise RuntimeError(f'HTTP {e.code} {msg[:300]}')
        except (KeyError, IndexError) as e:
            time.sleep(5); continue
    raise RuntimeError('yanıt alınamadı')

# ---- dinleyerek denetim ----
from faster_whisper import WhisperModel
ASR = WhisperModel('Systran/faster-whisper-small.en', device='cpu', compute_type='int8')
NUM = dict(zip('0 1 2 3 4 5 6 7 8 9 10'.split(), 'zero one two three four five six seven eight nine ten'.split()))
def words(s):
    w = re.findall(r"[a-z0-9']+", s.lower().replace('-', ' '))
    out = []
    for x in w:
        x = NUM.get(x, x).replace("'", '')
        if re.fullmatch(r'n[iey]+n[iey]*s?', x): x = 'nini'
        out.append(x)
    return out
def dinle(pcm, rate):
    a = pcm.astype(np.float32) / 32768
    idx = (np.arange(int(len(a) * 16000 / rate)) * rate / 16000).astype(int)
    segs, _ = ASR.transcribe(a[idx], beam_size=3, language='en')
    return ' '.join(s.text.strip() for s in segs)
def puan(heard, want):
    h, w = words(heard), words(want)
    if not w: return 1.0
    r = difflib.SequenceMatcher(None, h, w).ratio()
    if len(h) > len(w) + 3: r = min(r, 0.5)          # tarifi de okumuş
    return r

if not KEY:
    ozet['durdu'] = 'GEMINI_API_KEY yok'; kaydet(); sys.exit(0)
for s in job['satirlar']:
    kayit = {'n': s['n'], 'k': s['k'], 't': s['t'], 'stil': s.get('stil', 'nini'), 'dosya': None, 'duyulan': None, 'puan': 0, 'deneme': 0}
    en = None
    try:
        for deneme in range(3):
            pcm, rate = uret(kayit['stil'], s['t'])
            heard = dinle(pcm, rate); p = puan(heard, s['t'])
            kayit['deneme'] = deneme + 1
            if en is None or p > en[0]: en = (p, pcm, rate, heard)
            if p >= 0.8: break
            time.sleep(2)
    except Kota as e:
        ozet['durdu'] = f'günlük kota doldu: {e}'; print(ozet['durdu']); break
    except Exception as e:
        kayit['hata'] = str(e)[:300]; print('hata', s['n'], kayit['hata'])
    if en:
        p, pcm, rate, heard = en
        fn = f"{s['n']:04d}.wav"
        with wave.open(os.path.join(OUT, fn), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(pcm.tobytes())
        kayit.update(dosya=fn, duyulan=heard, puan=round(p, 2))
        print(f"{s['n']:04d} {p:.2f} | {s['t']} | {heard}")
    ozet['satirlar'].append(kayit); kaydet()
    time.sleep(float(os.environ.get('ARA', '1')))
kaydet()
iyi = sum(1 for x in ozet['satirlar'] if x['puan'] >= 0.8)
print(f'bitti: {len(ozet["satirlar"])} satır, {iyi} tanesi tuttu')

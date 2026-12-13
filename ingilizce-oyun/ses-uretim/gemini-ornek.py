#!/usr/bin/env python3
"""Gemini TTS ile birkaç örnek ses üretir (GitHub Actions içinde çalışır; anahtar GEMINI_API_KEY gizli değişkeninden gelir).

Çıktı: ornek/ klasörüne WAV dosyaları + ozet.json (hangi ses, hangi model, hata varsa hata).
Anahtar hiçbir yere yazılmaz ve günlüğe basılmaz.
"""
import base64, json, os, sys, time, urllib.error, urllib.request, wave

KEY = os.environ.get('GEMINI_API_KEY', '').strip()
OUT = sys.argv[1] if len(sys.argv) > 1 else 'ornek'
API = 'https://generativelanguage.googleapis.com/v1beta'
os.makedirs(OUT, exist_ok=True)
ozet = {'model': None, 'tts_modelleri': [], 'ornekler': [], 'hata': None}

def kaydet():
    json.dump(ozet, open(os.path.join(OUT, 'ozet.json'), 'w'), ensure_ascii=False, indent=1)

def istek(url, body=None):
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'x-goog-api-key': KEY, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.load(r)

if not KEY:
    ozet['hata'] = 'GEMINI_API_KEY gizli değişkeni yok'; kaydet(); print(ozet['hata']); sys.exit(0)

# Hesabın erişebildiği TTS modelleri
try:
    names, tok = [], ''
    while True:
        d = istek(f'{API}/models?pageSize=1000' + (f'&pageToken={tok}' if tok else ''))
        names += [m['name'].split('/')[-1] for m in d.get('models', [])]
        tok = d.get('nextPageToken')
        if not tok: break
    ozet['tts_modelleri'] = sorted(n for n in names if 'tts' in n)
except urllib.error.HTTPError as e:
    ozet['hata'] = f'model listesi: HTTP {e.code} {e.read().decode(errors="replace")[:600]}'; kaydet(); print(ozet['hata']); sys.exit(0)

tts = ozet['tts_modelleri']
pref = [n for n in tts if 'preview' not in n] or tts
def surum(n):
    import re
    m = re.search(r'(\d+(?:\.\d+)?)', n); return float(m.group(1)) if m else 0
model = os.environ.get('GEMINI_TTS_MODEL') or (sorted(pref, key=lambda n: ('lite' not in n, surum(n), 'pro' in n), reverse=True)[0] if pref else None)
ozet['model'] = model
if not model:
    ozet['hata'] = 'TTS modeli bulunamadı'; kaydet(); print(ozet['hata']); sys.exit(0)
print('model:', model, '| TTS modelleri:', tts)

TEACH = ("You are Nini, a kind owl teacher talking to a 4-year-old who is just starting to learn English. "
         "Speak warm, smiling, gentle, very clear American English, a little slower than normal, with a short pause between lines. "
         "Read ONLY the given words; never read these directions aloud.")
LINES = "Hello! I am Nini. Let's learn English!\nGreat job!\nApple!\nPut the apple in the basket!\nLook! The apple is red.\nSeven!"
GIRL = ("You are Mimi, a cheerful little girl about 6 years old, in a picture book for small children. "
        "Speak happily and clearly in American English. Read ONLY the given words.")
NIGHT_S = ("You are reading a bedtime story to a sleepy small child: very soft, calm, almost a whisper, slow and sleepy "
           "American English. Read ONLY the given words; never read these directions aloud.")
NIGHT = "It's story time. The moon is up. The little bunny is in bed. Good night, little bunny. Sweet dreams."

def tek(voice): return {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}
JOBS = [(f'nini-{v.lower()}', TEACH, LINES, tek(v), f'Nini (anlatıcı) — {v}') for v in ['Sulafat', 'Achernar', 'Leda', 'Aoede', 'Autonoe']]
JOBS += [('mimi-laomedeia', GIRL, "What a nice day! Let's go out!", tek('Laomedeia'), 'Mimi (küçük kız) — Laomedeia'),
         ('uyku-vindemiatrix', NIGHT_S, NIGHT, tek('Vindemiatrix'), 'Uyku masalı — Vindemiatrix')]

def govde(style, text, speech, yol):
    g = {'responseModalities': ['AUDIO'], 'speechConfig': speech}
    if yol == 'sistem':
        return {'systemInstruction': {'parts': [{'text': style}]}, 'contents': [{'parts': [{'text': text}]}], 'generationConfig': g}
    return {'contents': [{'parts': [{'text': f'{style}\n\nSay:\n{text}'}]}], 'generationConfig': g}

YOL = {'v': 'sistem'}
for i, (ad, style, text, speech, etiket) in enumerate(JOBS):
    kayit = {'ad': ad, 'etiket': etiket, 'dosya': None, 'hata': None, 'metin': text}
    for deneme in range(4):
        try:
            d = istek(f'{API}/models/{model}:generateContent', govde(style, text, speech, YOL['v']))
            part = d['candidates'][0]['content']['parts'][0]['inlineData']
            pcm = base64.b64decode(part['data'])
            rate = 24000
            for p in part.get('mimeType', '').split(';'):
                if p.strip().startswith('rate='): rate = int(p.split('=')[1])
            fn = os.path.join(OUT, ad + '.wav')
            with wave.open(fn, 'wb') as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(pcm)
            kayit['dosya'] = ad + '.wav'; kayit['saniye'] = round(len(pcm) / 2 / rate, 1); kayit['hata'] = None
            print('tamam:', ad, kayit['saniye'], 'sn'); break
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:600]
            kayit['hata'] = f'HTTP {e.code} {msg}'; print('hata:', ad, e.code, msg[:200])
            if e.code == 400 and YOL['v'] == 'sistem' and 'nstruction' in msg: YOL['v'] = 'metin'; ozet['yol'] = 'metin'; continue
            if e.code in (429, 500, 503): time.sleep(40 * (deneme + 1)); continue
            break
        except Exception as e:
            kayit['hata'] = repr(e)[:300]; print('hata:', ad, kayit['hata']); time.sleep(10)
    ozet['ornekler'].append(kayit); kaydet()
    time.sleep(22)   # ücretsiz katmanda dakikada birkaç istek sınırı var
kaydet()

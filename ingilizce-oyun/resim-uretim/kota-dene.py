#!/usr/bin/env python3
"""Ücretsiz anahtarda hangi resim modelinin hakkı var? Her resim modeline tek, küçük bir istek gönderir; sonucu yazar.
Başarılı olanın resmi cikti/<model>.png olarak saklanır. Anahtar GEMINI_API_KEY'den (iş akışı GEMINI_FREE_KEY verir)."""
import base64, json, os, urllib.error, urllib.request
API = 'https://generativelanguage.googleapis.com/v1beta'
KEY = os.environ['GEMINI_API_KEY'].strip()
os.makedirs('cikti', exist_ok=True)
def api(method, path, body=None):
    req = urllib.request.Request(f'{API}/{path}', method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'x-goog-api-key': KEY, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=300) as r: return json.load(r)
ms, tok = [], None
while True:
    r = api('GET', 'models?pageSize=1000' + (f'&pageToken={tok}' if tok else '')); ms += r.get('models', []); tok = r.get('nextPageToken')
    if not tok: break
P = ("Children's picture-book illustration, square: a ginger kitten sitting on green grass, soft painterly digital art, "
     "warm light, simple background. No text.")
for m in ms:
    n = m['name'].replace('models/', ''); yol = m.get('supportedGenerationMethods', [])
    if not ('image' in n or n.startswith('imagen')): continue
    try:
        if 'predict' in yol:
            r = api('POST', f'models/{n}:predict', {'instances': [{'prompt': P}], 'parameters': {'sampleCount': 1, 'aspectRatio': '1:1'}})
            b = base64.b64decode(r['predictions'][0]['bytesBase64Encoded'])
        elif 'generateContent' in yol:
            r = api('POST', f'models/{n}:generateContent', {'contents': [{'parts': [{'text': P}]}],
                    'generationConfig': {'responseModalities': ['TEXT', 'IMAGE']}})
            b = next(base64.b64decode(p['inlineData']['data']) for c in r.get('candidates', []) for p in c['content']['parts'] if 'inlineData' in p)
        else:
            print(f'{n}: atlandı {yol}'); continue
        open(f'cikti/{n}.png', 'wb').write(b); print(f'{n}: ÇALIŞTI ({len(b)} bayt)')
    except urllib.error.HTTPError as e:
        t = e.read().decode(errors='replace')
        try:
            d = json.loads(t)['error']; q = [v for x in d.get('details', []) for v in x.get('violations', [])]
            print(f'{n}: {e.code} {d.get("status")} {[(v.get("quotaId"), v.get("quotaValue")) for v in q] or d.get("message", "")[:160]}')
        except Exception: print(f'{n}: {e.code} {t[:200]}')
    except Exception as e:
        print(f'{n}: hata {str(e)[:200]}')

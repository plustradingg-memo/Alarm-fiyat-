#!/usr/bin/env python3
"""Hikâye resimlerini Gemini görüntü modeliyle çizer, arka planı siler.

Kullanım: python3 resim-uret.py resim-is.json cikti
  iş dosyası: {"ad": ..., "model": "" (boşsa en yeni flash görüntü modeli seçilir), "oran": "1:1", "satir": [{"k": anahtar, "p": istem}]}
  satırda isteğe bağlı: "g": örnek resim (depo köküne göre yol; model bu düzeni yeniden çizer), "oran": "4:3", "kes": false (arka plan silinmez)
Çıktı: cikti/ham/NNN.png (gri arka planlı), cikti/kes/NNN.png (saydam), cikti/liste.json
Anahtar GEMINI_API_KEY ortam değişkeninden okunur (GitHub gizli değişkeni).
"""
import base64, json, os, re, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

API = 'https://generativelanguage.googleapis.com/v1beta'
KEY = os.environ['GEMINI_API_KEY']
job = json.load(open(sys.argv[1], encoding='utf-8'))
out = sys.argv[2]
os.makedirs(f'{out}/ham', exist_ok=True); os.makedirs(f'{out}/kes', exist_ok=True)


def api(method, path, body=None, timeout=300):
    req = urllib.request.Request(f'{API}/{path}', method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'x-goog-api-key': KEY, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as r: return json.load(r)


def modeller():
    ms, tok = [], ''
    while True:
        r = api('GET', 'models?pageSize=1000' + (f'&pageToken={tok}' if tok else ''))
        ms += r.get('models', []); tok = r.get('nextPageToken')
        if not tok: return ms


def surum(n):
    m = re.search(r'(\d+(?:\.\d+)?)', n); return float(m.group(1)) if m else 0


ms = modeller()
gor = [m for m in ms if 'image' in m['name'] and ('generateContent' in m.get('supportedGenerationMethods', []) or 'predict' in m.get('supportedGenerationMethods', []))]
print('Görüntü modelleri:'); [print('  ', m['name'], m.get('supportedGenerationMethods')) for m in gor]
MODEL = job.get('model') or os.environ.get('MODEL') or ''
if not MODEL:
    adaylar = [m['name'] for m in gor if 'generateContent' in m.get('supportedGenerationMethods', []) and 'flash' in m['name']] or \
              [m['name'] for m in gor if 'generateContent' in m.get('supportedGenerationMethods', [])]
    adaylar.sort(key=lambda n: (surum(n), 'preview' not in n), reverse=True)
    MODEL = adaylar[0]
MODEL = MODEL.replace('models/', '')
print('Seçilen model:', MODEL, flush=True)
PREDICT = MODEL.startswith('imagen')


def ciz(p, g=None, oran='1:1'):
    if PREDICT:
        r = api('POST', f'models/{MODEL}:predict', {'instances': [{'prompt': p}], 'parameters': {'sampleCount': 1, 'aspectRatio': oran}})
        return base64.b64decode(r['predictions'][0]['bytesBase64Encoded'])
    for mod in (['IMAGE'], ['TEXT', 'IMAGE']):
        try:
            parts = [{'text': p}]
            if g:
                mt = 'image/png' if g.lower().endswith('.png') else 'image/jpeg'
                parts.insert(0, {'inlineData': {'mimeType': mt, 'data': base64.b64encode(open(g, 'rb').read()).decode()}})
            r = api('POST', f'models/{MODEL}:generateContent', {'contents': [{'parts': parts}],
                    'generationConfig': {'responseModalities': mod, 'imageConfig': {'aspectRatio': oran}}})
        except urllib.error.HTTPError as e:
            if e.code == 400 and mod == ['IMAGE']: continue
            raise
        for c in r.get('candidates', []):
            for part in c.get('content', {}).get('parts', []):
                d = part.get('inlineData') or part.get('inline_data')
                if d: return base64.b64decode(d['data'])
        raise RuntimeError('resim yok: ' + json.dumps(r)[:300])


sonuc = {}


def isle(n_s):
    n, s = n_s
    for deneme in range(6):
        try:
            b = ciz(s['p'], s.get('g'), s.get('oran') or job.get('oran') or '1:1')
            open(f'{out}/ham/{n:03d}.png', 'wb').write(b)
            sonuc[n] = {'k': s['k'], 'dosya': f'{n:03d}.png', 'kes': s.get('kes', job.get('kes', True))}
            print('tamam', n, s['k'], flush=True); return
        except Exception as e:
            bekle = 20 * (deneme + 1)
            print('hata', n, s['k'], str(e)[:200], f'— {bekle} sn sonra yeniden', flush=True)
            if isinstance(e, urllib.error.HTTPError):
                try: print('   ', e.read()[:300])
                except Exception: pass
            time.sleep(bekle)
    sonuc[n] = {'k': s['k'], 'hata': 1}


with ThreadPoolExecutor(int(os.environ.get('ESZAMAN', '4'))) as ex:
    list(ex.map(isle, enumerate(job['satir'])))

# Arka planı sil (yapay zekâ kesici; model GitHub'dan iner)
from rembg import new_session, remove
from PIL import Image
ses = new_session(os.environ.get('KESICI', 'isnet-general-use'))
for n, r in sorted(sonuc.items()):
    if r.get('hata') or not r.get('kes'): continue
    im = Image.open(f'{out}/ham/{r["dosya"]}').convert('RGB')
    remove(im, session=ses, post_process_mask=True).save(f'{out}/kes/{r["dosya"]}')
json.dump({'model': MODEL, 'satir': [sonuc[n] for n in sorted(sonuc)]}, open(f'{out}/liste.json', 'w'), ensure_ascii=False, indent=0)
print('bitti', sum(1 for r in sonuc.values() if not r.get('hata')), '/', len(job['satir']))

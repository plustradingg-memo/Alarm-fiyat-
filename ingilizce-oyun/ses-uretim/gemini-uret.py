#!/usr/bin/env python3
"""Gemini TTS ile iş dosyasındaki cümleleri toplu işle (batch) seslendirir (GitHub Actions içinde; anahtar GEMINI_API_KEY'den).

Kullanım: python3 gemini-uret.py <iş.json> <çıktı-klasörü>
  iş.json = {"ad": "parti-3", "model": "...", "satirlar": [{"n": 1, "k": "<uygulamadaki anahtar>", "t": "<okunacak>",
             "stil": "nini|hikaye|uyku", "kim": "<karakter, isteğe bağlı>"}]}
  DILIM="i/N" ortam değişkeni: satırların yalnız i. dilimini (n'e göre i::N) işler; paralel koşular için.

Karakterli satırlarda tırnak içi karakter sesiyle, tırnak dışı anlatıcı sesiyle ayrı ayrı üretilip birleştirilir.
Her parça konuşma tanımayla (faster-whisper) dinlenir; kelimeler birebir tutmazsa:
  - model başa/sona fazladan söz eklediyse ("Oh,", "Hi there!") ve arada sessizlik varsa fazlalık kesilir, yeniden dinlenir;
  - olmazsa parça sonraki turda yeniden üretilir (en fazla TUR tur).
Çıktı: <klasör>/NNNN.wav (16 bit mono) + liste.json ("tuttu": kelimeler birebir tuttu mu). Anahtar hiçbir yere yazılmaz.
"""
import base64, difflib, json, os, re, sys, time, urllib.error, urllib.request, wave
import numpy as np

KEY = os.environ.get('GEMINI_API_KEY', '').strip()
JOB, OUT = sys.argv[1], sys.argv[2]
API = 'https://generativelanguage.googleapis.com/v1beta'
os.makedirs(OUT, exist_ok=True)
job = json.load(open(JOB, encoding='utf-8'))
MODEL = job.get('model', 'gemini-3.8-flash-tts')
DIL = job.get('dil', 'en')   # 'de': Almanca metin; yönetmen notu, tırnaklar, kelime karşılaştırma ve konuşma tanıma Almancaya göre
TUR = int(os.environ.get('TUR', job.get('tur', 3)))
PARCA = int(os.environ.get('PARCA', '120'))       # bir toplu işteki en fazla istek
PARCA_HARF = int(os.environ.get('PARCA_HARF', '4000'))  # bir toplu işteki en fazla metin uzunluğu
ESZAMAN = int(os.environ.get('ESZAMAN', '4'))     # aynı anda bekleyen toplu iş
SON = time.time() + float(os.environ.get('SURE', '18000'))  # bu süreden sonra yeni iş gönderilmez
# Ücretsiz kip (TEKLI=1): toplu iş yerine tek tek istek; ücretsiz katmanın dakika ve gün sınırına göre aralıklı ve sınırlı.
TEKLI = os.environ.get('TEKLI') == '1'
GUNLUK = int(os.environ.get('GUNLUK', '1000'))   # tekli kipte bu koşuda en fazla istek (asıl sınır Google'ın günlük kotası)
ARALIK = float(os.environ.get('ARALIK', '25'))   # tekli kipte iki istek arası saniye
SR = 24000

satirlar = job['satirlar']
if os.environ.get('DILIM'):
    i, n = map(int, os.environ['DILIM'].split('/'))
    satirlar = [s for j, s in enumerate(satirlar) if j % n == i]
ozet = {'ad': job['ad'], 'model': MODEL, 'dil': DIL, 'kullanim': {}, 'dilim': os.environ.get('DILIM'), 'satirlar': [], 'toplu': [], 'durdu': None}

def kaydet():
    json.dump(ozet, open(os.path.join(OUT, 'liste.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# ---- sesler ve yönetmen notları (model yalnız TRANSCRIPT altını okumalı) ----
EXACT = (" Read the transcript exactly as written, word for word. Add nothing before or after it: "
         "no greeting, no laugh, no extra words.")
STIL = {
    'nini': ('Autonoe', "Nini, a kind, cheerful owl teacher in an English app for Turkish children aged 4 to 6.",
             "Style: warm, smiling, bright and gentle, like a loving preschool teacher. Accent: American English. "
             "Pace: natural and clear, not slow. Never sing-song."),
    'hikaye': ('Autonoe', "Nini, a kind owl, reading a picture book aloud to a 4-year-old.",
               "Style: warm and expressive storytelling. Accent: American English. Pace: natural, clear, short pauses at full stops."),
    'uyku': ('Vindemiatrix', "A gentle narrator reading a bedtime story to a sleepy small child.",
             "Style: very soft, calm and soothing. Accent: American English. Pace: gentle and unhurried."),
}
KUCUK = "Style: cute, small and friendly character voice, cheerful. Accent: American English. Pace: natural and clear."
CAST = {
    'max': ('Puck', "Max, a cheerful little boy about 6 years old, in a picture book for small children.",
            "Style: happy, lively, playful boy. Accent: American English. Pace: natural and clear."),
    'mimi': ('Laomedeia', "Mimi, a cheerful little girl about 6 years old, in a picture book for small children.",
             "Style: happy, bright, playful. Accent: American English. Pace: natural and clear."),
    'mum': ('Sulafat', "A warm, loving mother in a picture book for small children.",
            "Style: warm, kind and grateful. Accent: American English. Pace: natural and clear."),
    'baby': ('Leda', "A tiny baby turtle in a picture book, lost and a little sad.",
             "Style: small, soft, worried voice. Accent: American English. Pace: natural and clear."),
    'firefighter': ('Charon', "A brave, kind firefighter in a picture book for small children.",
                    "Style: confident, friendly, reassuring. Accent: American English. Pace: natural and clear."),
    'dragon': ('Fenrir', "A friendly little dragon in a picture book for small children.",
               "Style: big, warm, a bit dramatic but never scary. Accent: American English. Pace: natural and clear."),
    'crab': ('Fenrir', "A proud, funny little crab on the beach in a picture book.", KUCUK),
    'monkey': ('Fenrir', "A playful little monkey in a picture book.", KUCUK),
    'turtle': ('Umbriel', "A slow, kind old turtle in a picture book.",
               "Style: calm, friendly, a little slow and wise. Accent: American English."),
    'snail': ('Enceladus', "A gentle, slow little snail in a picture book.",
              "Style: soft, calm, friendly. Accent: American English. Pace: a little slow."),
    'pig': ('Algenib', "A funny farm pig in a picture book.", KUCUK),
    'cow': ('Gacrux', "A calm, friendly farm cow in a picture book.",
            "Style: deep, calm, friendly. Accent: American English. Pace: natural."),
    'camel': ('Orus', "A friendly desert camel in a picture book.",
              "Style: warm, friendly, a little tired. Accent: American English. Pace: natural and clear."),
    'elephant': ('Charon', "A big, gentle elephant in a picture book.",
                 "Style: deep, warm and kind. Accent: American English. Pace: natural and clear."),
    'whale': ('Gacrux', "A big, gentle whale in the sea in a picture book.",
              "Style: deep, calm and kind. Accent: American English. Pace: natural and clear."),
}
for ad, ses in (('bee', 'Leda'), ('bees', 'Leda'), ('ladybug', 'Laomedeia'), ('hedgehog', 'Puck'), ('rabbit', 'Leda'),
                ('duck', 'Puck'), ('hen', 'Laomedeia'), ('mouse', 'Leda'), ('parrot', 'Puck'), ('penguin', 'Puck'),
                ('sheep', 'Leda')):
    CAST.setdefault(ad, (ses, f"A little {ad.rstrip('s') if ad == 'bees' else ad} in a picture book for small children.", KUCUK))

def ayar(stil, kim=None):
    return CAST[kim] if kim else STIL[stil]

def prompt(ses, text):
    _, profil, notlar = ses
    if DIL == 'de':
        profil = profil.replace('an English app for Turkish children', 'a German app for children')
        notlar = notlar.replace('Accent: American English.', 'Language: German. Native, clear standard German (Hochdeutsch) pronunciation.')
    return f"# AUDIO PROFILE\n{profil}\n\n### DIRECTOR'S NOTES\n{notlar}{EXACT}\n\n#### TRANSCRIPT\n{text}"

def govde(ses, text):
    return {'contents': [{'parts': [{'text': prompt(ses, text)}]}],
            'generationConfig': {'responseModalities': ['AUDIO'],
                                 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': ses[0]}}}}}

QUOTE = re.compile(r'[“„"]([^”“"]+)[”“"]')   # Almanca tırnak: „…“
def parcala(s):
    """Satırı parçalara böler: [(metin, ses-ayarı)]. Karakter yoksa tek parça. 'ek': yönetmen notuna eklenen söyleyiş notu."""
    ps = parcala0(s)
    if s.get('ek'): ps = [(t, (v[0], v[1], v[2] + ' ' + s['ek'])) for t, v in ps]
    return ps

def parcala0(s):
    stil, kim = s.get('stil', 'nini'), (s.get('kim') or '').lower() or None
    if s.get('not'):
        return [(s['t'], (STIL[stil][0], STIL[stil][1], s['not']))]
    if not kim or kim not in CAST or not QUOTE.search(s['t']):
        return [(s['t'], ayar(stil))]
    out, i = [], 0
    for m in QUOTE.finditer(s['t']):
        dis = s['t'][i:m.start()].strip()
        if re.search(r'[A-Za-z]', dis): out.append((dis, ayar(stil)))
        out.append((m.group(1).strip(), ayar(stil, kim)))
        i = m.end()
    dis = s['t'][i:].strip()
    if re.search(r'[A-Za-z]', dis): out.append((dis, ayar(stil)))
    return out

def pcm_al(raw, rate=SR):
    """Yanıt ham PCM ya da tam WAV (RIFF başlığı, data parçası, sonda C2PA künyesi) olabilir: yalnız data parçasını al."""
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

# ---- kelime karşılaştırma ----
ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split()
def sayi(n):
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ('' if n % 10 == 0 else ' ' + ONES[n % 10])
    if n == 100: return 'one hundred'
    return str(n)
YAZIM = {'okay': 'ok', 'mum': 'mom', 'mummy': 'mommy', 'colour': 'color', 'colours': 'colors', 'favourite': 'favorite',
         'grey': 'gray', 'neighbour': 'neighbor', 'centre': 'center', 'theatre': 'theater', 'metre': 'meter', 'hmm': 'hm',
         # sesteşler: konuşma tanıma hangisini yazacağını bilemez, iki taraf da aynı biçime çevrilir
         'pair': 'pear', 'pairs': 'pears', 'ella': 'ela', 'right': 'write', 'b': 'bee', 'bs': 'bees', 'nay': 'neigh',
         'russell': 'rustle', 'nos': 'nose', 'oh': 'o', 'tens': 'tens', 'shown': 'shone', 'see': 'sea', 'c': 'sea',
         'i': 'eye', 'to': 'two', 'too': 'two', 'bah': 'baa', 'son': 'sun', 'r': 'are',
         # harf adları (iş dosyasında okunuşlarıyla yazılır: H → Aitch)
         'h': 'aitch', 'u': 'you', 'y': 'why', 'x': 'ex', 's': 'ess', 't': 'tee', 'n': 'en', 'w': 'doubleyou'}
def tok(s):
    out = []
    for x in re.findall(r"[a-z0-9']+", (s or '').lower().replace('-', ' ')):
        x = x.replace("'", '')
        m = re.fullmatch(r'(\d+)(s?)', x)
        if m: w = sayi(int(m.group(1))).split(); w[-1] += m.group(2); out += w; continue
        if re.fullmatch(r'n[iey]+n[iey]*s?', x) and x not in ('nine', 'nines'): x = 'nini'
        x = re.sub(r'(.)\1\1+', r'\1\1', x)   # Mooooo → moo, Shhh → shh
        out.append(YAZIM.get(x, x))
    return out
def ayni(a, b):
    # Bitişik/ayrı yazım farkı (good night / goodnight, ice cream / icecream) sayılmaz.
    return ''.join(tok(a)) == ''.join(tok(b))
def puan(heard, want):
    if (heard or '').strip().endswith('-'): return 0.9   # konuşma tanıma yarım kalan sözü "He-" diye yazar
    if ayni(heard, want): return 1.0
    r = difflib.SequenceMatcher(None, tok(heard), tok(want)).ratio()
    return round(min(r, 0.95), 3)

# ---- Almanca kelime karşılaştırma ----
BIR = 'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn'.split()
ONLUK = 'x x zwanzig dreissig vierzig fünfzig sechzig siebzig achtzig neunzig'.split()
def sayi_de(n):
    if n < 20: return BIR[n]
    if n < 100: return ('' if n % 10 == 0 else ('ein' if n % 10 == 1 else BIR[n % 10]) + 'und') + ONLUK[n // 10]
    if n == 100: return 'hundert'
    return str(n)
def tok_de(s):
    out = []
    for x in re.findall(r'[a-zäöü0-9]+', (s or '').lower().replace('ß', 'ss').replace("'", '').replace('’', '')):
        if x.isdigit(): out.append(sayi_de(int(x))); continue
        if re.fullmatch(r'n[iey]+n[iey]*s?', x): x = 'nini'
        out.append(re.sub(r'(.)\1\1+', r'\1\1', x))
    return out
if DIL == 'de': tok = tok_de

def kullan(r):
    """Yanıttaki kullanım sayılarını toplar (maliyeti görmek için)."""
    for k, v in ((r or {}).get('usageMetadata') or {}).items():
        if isinstance(v, int): ozet['kullanim'][k] = ozet['kullanim'].get(k, 0) + v

# ---- dinleme ve kurtarma ----
LANG = 'de' if DIL == 'de' else 'en'
from faster_whisper import WhisperModel
ASR = WhisperModel('Systran/faster-whisper-small' if DIL == 'de' else 'Systran/faster-whisper-small.en', device='cpu', compute_type='int8',
                   cpu_threads=int(os.environ.get('CPU', '0')))
def a16(a):
    return a[(np.arange(int(len(a) * 16000 / SR)) * SR / 16000).astype(int)]
def dinle(a, ipucu=None):
    segs, _ = ASR.transcribe(a16(a), beam_size=3, language=LANG, initial_prompt=ipucu)
    return ' '.join(s.text.strip() for s in segs)
def kelimeler(a):
    segs, _ = ASR.transcribe(a16(a), beam_size=3, language=LANG, word_timestamps=True)
    return [(w.word, w.start, w.end) for s in segs for w in (s.words or [])]

def sessiz_kes(a, t0, t1):
    """t0..t1 (sn) arasında en uzun sessiz bölümün ortası; yoksa None."""
    f = int(SR * 0.01)
    e = np.sqrt(np.mean(a[:len(a) // f * f].reshape(-1, f) ** 2, axis=1))
    thr = max(e.max() * 0.04, 3e-4)
    i0, i1 = max(0, int(t0 * 100)), min(len(e), int(t1 * 100) + 1)
    best, run, start = (0, None), 0, None
    for i in range(i0, i1):
        if e[i] < thr:
            if run == 0: start = i
            run += 1
            if run > best[0]: best = (run, start)
        else: run = 0
    if best[0] >= 8: return (best[1] + best[0] / 2) * f   # en az 80 ms sessizlik
    return None

def kurtar(a, want):
    """Model istenen sözlerin önüne/arkasına fazladan söz eklediyse ve arada sessizlik varsa fazlalığı keser."""
    ws = kelimeler(a)
    toks = []  # (token, başlangıç, bitiş)
    for w, s, e in ws:
        for t in tok(w): toks.append((t, s, e))
    w = tok(want)
    h = [t for t, _, _ in toks]
    hj, wj = ''.join(h), ''.join(w)
    if not w or wj not in hj or hj == wj: return None
    # birleşik yazım farkına dayanıklı hizalama: token sınırlarında başlayan/biten eşleşmeyi ara
    starts = [0]
    for t in h: starts.append(starts[-1] + len(t))
    for i in range(len(h)):
        if hj[starts[i]:starts[i] + len(wj)] != wj: continue
        jend = starts[i] + len(wj)
        if jend not in starts: continue
        j = starts.index(jend) - 1
        bas, son = 0, len(a)
        if i > 0:
            c = sessiz_kes(a, toks[i - 1][2] - 0.15, toks[i][1] + 0.1)
            if c is None: continue
            bas = int(c)
        if j < len(h) - 1:
            c = sessiz_kes(a, toks[j][2] - 0.1, toks[j + 1][1] + 0.15)
            if c is None: continue
            son = int(c)
        b = a[bas:son]
        if len(b) < SR * 0.2: continue
        heard = dinle(b)
        if ayni(heard, want): return b, heard
    return None

def kirp(a):
    f = 240
    n = len(a) // f
    if n == 0: return a
    e = np.sqrt(np.mean(a[:n * f].reshape(n, f) ** 2, axis=1))
    on = np.where(e > max(e.max() * 0.03, 1e-4))[0]
    if not len(on): return a
    return a[max(0, on[0] * f - int(SR * 0.03)):min(len(a), (on[-1] + 1) * f + int(SR * 0.06))]

def rms(a):
    f = 240
    n = len(a) // f
    if n == 0: return float(np.sqrt(np.mean(a ** 2)) + 1e-9)
    e = np.sqrt(np.mean(a[:n * f].reshape(n, f) ** 2, axis=1))
    on = e[e > e.max() * 0.1]
    return float(np.sqrt(np.mean(on ** 2)) if len(on) else e.mean()) + 1e-9

# ---- toplu iş ----
def api(method, path, body=None):
    req = urllib.request.Request(f'{API}/{path}', method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'x-goog-api-key': KEY, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=900) as r: return json.load(r)

def gonder(isler, etiket):
    reqs = [{'request': govde(p['ses'], p['t']), 'metadata': {'key': p['id']}} for p in isler]
    op = api('POST', f'models/{MODEL}:batchGenerateContent',
             {'batch': {'display_name': etiket, 'input_config': {'requests': {'requests': reqs}}}})
    return op.get('name') or op.get('metadata', {}).get('name')

# Tekli kip: istek hemen yanıtlanır; sonuç, toplu işin yanıtı gibi ana akışa verilir.
TEK = {}
def tek_uret(p):
    r = api('POST', f'models/{MODEL}:generateContent', govde(p['ses'], p['t'])); kullan(r)
    part = r['candidates'][0]['content']['parts'][0]['inlineData']
    rate = SR
    for x in part.get('mimeType', '').split(';'):
        if x.strip().startswith('rate='): rate = int(x.split('=')[1])
    return f32(*pcm_al(base64.b64decode(part['data']), rate))

BITTI = ('JOB_STATE_SUCCEEDED', 'JOB_STATE_FAILED', 'JOB_STATE_CANCELLED', 'JOB_STATE_EXPIRED',
         'BATCH_STATE_SUCCEEDED', 'BATCH_STATE_FAILED', 'BATCH_STATE_CANCELLED', 'BATCH_STATE_EXPIRED')
def durum(name):
    if name in TEK: return TEK.pop(name)
    b = api('GET', name)
    st = b.get('metadata', {}).get('state') or b.get('state')
    if not (b.get('done') or st in BITTI): return None
    resp = b.get('response') or b.get('metadata', {}).get('output') or {}
    items = (resp.get('inlinedResponses') or {}).get('inlinedResponses') or resp.get('inlinedResponses') or []
    out = {}
    for it in items:
        k = (it.get('metadata') or {}).get('key')
        try:
            kullan(it.get('response'))
            part = it['response']['candidates'][0]['content']['parts'][0]['inlineData']
            rate = SR
            for p in part.get('mimeType', '').split(';'):
                if p.strip().startswith('rate='): rate = int(p.split('=')[1])
            out[k] = f32(*pcm_al(base64.b64decode(part['data']), rate))
        except Exception as e:
            print('yanıt yok', k, str(it.get('error', e))[:200])
    print('toplu iş bitti:', name, st, len(out), '/', len(items), 'yanıt')
    if not items: print('çıktı boş:', json.dumps(b)[:800])
    return out

# ---- ana akış ----
parcalar = {}   # id -> {'t','ses','n','i','tur','en':(puan, ses, duyulan, kesildi)}
satir_p = {}
for s in satirlar:
    ps = parcala(s)
    satir_p[s['n']] = [f"{s['n']}.{i}" for i in range(len(ps))]
    for i, (t, ses) in enumerate(ps):
        kel = s.get('kelime') and re.search(s['kelime'], t, re.I)
        parcalar[f"{s['n']}.{i}"] = {'id': f"{s['n']}.{i}", 't': t, 'ses': ses, 'tur': 0, 'en': None, 'fonem': s.get('fonem'),
                                     'icerir': s.get('icerir') if kel else None, 'yasak': s.get('yasak') if kel else None}

# ---- harf sesleri: konuşma tanıma /m/ gibi tek sesi yazamaz; ses birimi (fonem) tanıyıcıyla denetlenir ----
FON = None
def fonemler(a):
    """wav2vec2 (espeak IPA) ile sesteki fonemleri yazar: 'm', 'bə', 'æ'."""
    global FON
    if FON is None:
        import torch
        from transformers import Wav2Vec2ForCTC, Wav2Vec2FeatureExtractor
        from huggingface_hub import hf_hub_download
        ad = 'facebook/wav2vec2-lv-60-espeak-cv-ft'
        voc = json.load(open(hf_hub_download(ad, 'vocab.json')))
        FON = (torch, Wav2Vec2FeatureExtractor.from_pretrained(ad), Wav2Vec2ForCTC.from_pretrained(ad).eval(), {v: k for k, v in voc.items()})
    torch, fe, model, inv = FON
    x = fe(a16(a), sampling_rate=16000, return_tensors='pt').input_values
    with torch.no_grad(): ids = model(x).logits[0].argmax(-1).tolist()
    out, prev = [], None
    for i in ids:
        if i != prev:
            t = inv.get(i, '')
            if t and not t.startswith('<') and t != '|': out.append(t)
        prev = i
    return ' '.join(out)
def fonem_tamam(heard, hedef):
    h = re.sub(r'(.)\1+', r'\1', heard.replace(' ', '').replace('ː', '').replace('ɡ', 'g'))
    return h in hedef

def dinle_isle(p, a):
    if p.get('fonem'):
        try: heard = fonemler(a)
        except Exception as e: heard = f'fonem hatası: {str(e)[:150]}'
        sc = 1.0 if fonem_tamam(heard, p['fonem']) else 0.5
        if p['en'] is None or sc > p['en'][0]: p['en'] = (sc, a, heard, False)
        return sc
    heard = dinle(a); sc = puan(heard, p['t']); kes = False
    if sc < 1.0 and len(tok(p['t'])) > 0 and len(p['t'].strip('!.? ')) > 2:
        # Sesteşler (sea/see, ant/and, Ela/Ella) için ikinci dinleme: beklenen metin ipucu olarak verilir.
        # Tek harflerde yapılmaz; orada ipucu yanlış sesi de "doğru" yazdırabilir.
        h2 = dinle(a, p['t'])
        if ayni(h2, p['t']): heard, sc = h2, 1.0
    if sc < 1.0:
        try:
            r = kurtar(a, p['t'])
        except Exception as e:
            r = None; print('kurtarma hatası', p['id'], str(e)[:200])
        if r: a, heard, sc, kes = r[0], r[1], 1.0, True
    # Çok okunuşlu kelime (lives /lɪvz/, close /kloʊz/, bow /boʊ/): doğru söyleyiş fonemlerde olmalı, yanlışı olmamalı.
    if p.get('icerir') or p.get('yasak'):
        try: h = fonem_duz(fonemler(a))
        except Exception as e: h = f'hata {str(e)[:80]}'
        ok = (not p.get('icerir') or any(x in h for x in p['icerir'])) and not any(y in h for y in (p.get('yasak') or []))
        if not ok: sc = min(sc, 0.5); heard = f'{heard} [fonem {h}]'
        print('   fonem', p['id'], '✓' if ok else '✗', h)
    if p['en'] is None or sc > p['en'][0]: p['en'] = (sc, a, heard, kes)
    return sc

def fonem_duz(heard):
    return re.sub(r'(.)\1+', r'\1', heard.replace(' ', '').replace('ː', '').replace('ɡ', 'g').replace('ɹ', 'r'))

if not KEY:
    ozet['durdu'] = 'GEMINI_API_KEY yok'; kaydet(); sys.exit(0)

kuyruk = list(parcalar.values())
bekleyen = {}   # ad -> [parça]
sayac = 0
istek = 0
def kota(msg):
    """429 yanıtı: (günlük sınır mı, önerilen bekleme sn). Çözülemezse günlük sayılır (durulur)."""
    try: d = json.loads(msg)['error'].get('details', [])
    except Exception: return True, 0
    gun, sn = not d, 0
    for x in d:
        for v in x.get('violations', []):
            if 'PerDay' in v.get('quotaId', ''): gun = True
        if 'retryDelay' in x:
            try: sn = float(str(x['retryDelay']).rstrip('s'))
            except ValueError: pass
    return gun, sn

def doldur_tek():
    global sayac, istek
    if not kuyruk or time.time() >= SON: return True
    if istek >= GUNLUK:
        ozet['durdu'] = f'koşu sınırı ({GUNLUK} istek)'; return False
    p = kuyruk.pop(0); istek += 1; sayac += 1
    ad = f"tek-{sayac}"
    bekle = 0
    while True:
        try:
            TEK[ad] = {p['id']: tek_uret(p)}; break
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')
            print('istek olmadı', e.code, msg[:1500])
            if e.code == 429:
                gun, sn = kota(msg)
                if not gun and bekle < 10:   # dakikalık sınır: bekleyip aynı isteği yinele
                    bekle += 1; print(f'dakika sınırı, {max(sn, 30) + 3:.0f} sn bekleniyor'); time.sleep(max(sn, 30) + 3); continue
            if e.code in (500, 503) and bekle < 3:   # model geçici olarak meşgul
                bekle += 1; time.sleep(30); continue
            if e.code in (429, 402, 403):
                ozet['durdu'] = f'kota/izin: {e.code}'; kuyruk.insert(0, p); return False
            TEK[ad] = {}; break
        except Exception as e:
            print('istek olmadı', str(e)[:300]); TEK[ad] = {}; break
    bekleyen[ad] = [p]
    time.sleep(ARALIK)
    return True

def doldur():
    global sayac
    if TEKLI: return doldur_tek()
    while kuyruk and len(bekleyen) < ESZAMAN and time.time() < SON:
        grup, harf = [], 0
        while kuyruk and len(grup) < PARCA and (not grup or harf + len(kuyruk[0]['t']) <= PARCA_HARF):
            p = kuyruk.pop(0); grup.append(p); harf += len(p['t'])
        sayac += 1
        etiket = f"{job['ad']}-{os.environ.get('DILIM', '0/1').replace('/', 'v')}-{sayac}"
        ad = None
        for deneme in range(6):
            try:
                ad = gonder(grup, etiket); break
            except urllib.error.HTTPError as e:
                msg = e.read().decode(errors='replace')[:400]
                print('gönderilemedi', e.code, msg); ozet['hata'] = f'{e.code} {msg}'
                if e.code in (429, 500, 503, 504): time.sleep(60 * (deneme + 1)); continue
                ad = None; break
            except Exception as e:
                print('gönderilemedi', str(e)[:300]); ozet['hata'] = str(e)[:300]; time.sleep(30); ad = None
        if not ad:
            ozet['durdu'] = 'toplu iş gönderilemedi'; kuyruk[:0] = grup; return False
        print('gönderildi:', ad, len(grup), 'parça', harf, 'harf'); ozet['toplu'].append(ad)
        bekleyen[ad] = grup
    return True

t0 = time.time()
while kuyruk or bekleyen:
    if not doldur() and not bekleyen: break
    if not bekleyen: break
    if not TEKLI: time.sleep(20)
    for ad in list(bekleyen):
        try:
            res = durum(ad)
        except Exception as e:
            print('durum alınamadı', ad, str(e)[:200]); continue
        if res is None:
            if time.time() > SON + 1800: print('beklemekten vazgeçildi', ad); bekleyen.pop(ad)
            continue
        grup = bekleyen.pop(ad)
        tutan = 0
        for p in grup:
            p['tur'] += 1
            if p['id'] in res and dinle_isle(p, res[p['id']]) >= 1.0: tutan += 1; continue
            if p['tur'] < TUR: kuyruk.append(p)
        print(f'{ad}: {tutan}/{len(grup)} tuttu; kuyruk {len(kuyruk)}; {int(time.time() - t0)} sn')
    kaydet()

# ---- satırları birleştir ve yaz ----
for s in satirlar:
    ids = satir_p[s['n']]
    ps = [parcalar[i] for i in ids]
    kayit = {'n': s['n'], 'k': s['k'], 't': s['t'], 'stil': s.get('stil', 'nini'), 'kim': s.get('kim'), 'paket': s.get('paket'),
             'dosya': None, 'duyulan': None, 'puan': 0, 'tuttu': False, 'deneme': max(p['tur'] for p in ps),
             'kesildi': any(p['en'] and p['en'][3] for p in ps)}
    if all(p['en'] for p in ps):
        if len(ps) == 1:
            a = ps[0]['en'][1]
        else:
            bos = np.zeros(int(SR * 0.3), np.float32)
            hedef = rms(kirp(ps[0]['en'][1]))
            a = np.concatenate(sum([[kirp(p['en'][1]) * min(3.0, hedef / rms(kirp(p['en'][1]))), bos] for p in ps], [])[:-1])
        a = np.clip(a, -1, 1)
        fn = f"{s['n']:04d}.wav"
        with wave.open(os.path.join(OUT, fn), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a * 32767).astype(np.int16).tobytes())
        kayit.update(dosya=fn, duyulan=' '.join(p['en'][2] for p in ps), puan=min(p['en'][0] for p in ps),
                     tuttu=all(p['en'][0] >= 1.0 for p in ps))
    ozet['satirlar'].append(kayit)
    print(f"{s['n']:04d} {'✓' if kayit['tuttu'] else '✗'} {kayit['puan']:.2f} | {s['t']} | {kayit['duyulan']}")
kaydet()
print(f"bitti: {sum(1 for x in ozet['satirlar'] if x['tuttu'])} / {len(satirlar)} tuttu, "
      f"{sum(1 for x in ozet['satirlar'] if x['kesildi'] and x['tuttu'])} tanesi kesilerek; {int(time.time() - t0)} sn")

# Eski kliplerde çok okunuşlu kelime doğru mu söylenmiş? (yalnız rapor)
if any(s.get('icerir') for s in satirlar):
    import subprocess
    try:
        adir = os.path.join(os.path.dirname(os.path.abspath(JOB)), '..', 'audio')
        man = json.load(open(os.path.join(adir, 'us.json'), encoding='utf-8'))
        for s in satirlar:
            if not s.get('icerir') or s['k'] not in man['clips']: continue
            e = man['clips'][s['k']]
            b = open(os.path.join(adir, f"us-{man['packs'][e[0]]}.mp3"), 'rb').read()[e[1]:e[1] + e[2]]
            r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ar', str(SR), '-ac', '1', 'pipe:1'],
                               input=b, capture_output=True, check=True)
            h = fonem_duz(fonemler(np.frombuffer(r.stdout, np.float32)))
            ok = any(x in h for x in s['icerir']) and not any(y in h for y in (s.get('yasak') or []))
            print(f"eski söyleyiş {'✓' if ok else '✗'} {s['k']} | {h}")
    except Exception as e:
        print('eski söyleyiş denetimi yapılamadı:', str(e)[:300])

# Ayar denetimi: eski (Kokoro) harf seslerini de aynı tanıyıcıdan geçir; denetimin kendisi doğru mu, buradan görülür.
if any(s.get('fonem') for s in satirlar):
    import subprocess
    try:
        adir = os.path.join(os.path.dirname(os.path.abspath(JOB)), '..', 'audio')
        man = json.load(open(os.path.join(adir, 'us.json'), encoding='utf-8'))
        for k in sorted({s['k'] for s in satirlar if s.get('fonem')}):
            e = man['clips'][k]
            b = open(os.path.join(adir, f"us-{man['packs'][e[0]]}.mp3"), 'rb').read()[e[1]:e[1] + e[2]]
            r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ar', str(SR), '-ac', '1', 'pipe:1'],
                               input=b, capture_output=True, check=True)
            h = fonemler(np.frombuffer(r.stdout, np.float32))
            hedef = next(s['fonem'] for s in satirlar if s['k'] == k)
            print(f"eski {k}: {h} {'✓' if fonem_tamam(h, hedef) else '✗'}")
    except Exception as e:
        print('ayar denetimi yapılamadı:', str(e)[:300])

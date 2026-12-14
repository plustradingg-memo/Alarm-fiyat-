#!/usr/bin/env python3
"""Gemini ile üretilmiş klipleri (ses-uretim/gemini-uret.py çıktısı) uygulamanın ses paketlerine yerleştirir.

Kullanım: python3 tools/gemini-birlestir.py <çıktı-klasörü>... [audio/]
  <çıktı-klasörü>: liste.json + NNNN.wav (GitHub taslak sürümündeki zip açılmış hâli); birden çok verilebilir, sonraki öncekini ezer

Yalnız konuşma tanımada kelimeleri birebir tutan klipler alınır; geçmeyenlerde eski klip kalır.
Uygulamada henüz klibi olmayan cümle, iş satırında "paket" yazıyorsa o pakete eklenir (ör. yeni cümleler için 'extra').
Her klibin baştaki/sondaki sessizliği kırpılır, kısa pay ve yumuşak giriş/çıkış eklenir, 64 kb/sn MP3'e çevrilir.
Ses düzeyi eşitlemesi klibin kendisine değil us.json'daki kazanç alanına yazılır (eski kliplerle aynı yöntem).
Paketler yeniden yazılır: değişmeyen kliplerin baytları aynen taşınır, yalnız konumları güncellenir.
Uyarı: tools/make-voice.py bu paketleri yeniden üretirse Gemini klipleri gider; us.json'daki "gemini" listesine bakın.
"""
import json, os, re, subprocess, sys, wave
import numpy as np

ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split()
def sayi(n):
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ('' if n % 10 == 0 else ' ' + ONES[n % 10])
    return 'one hundred' if n == 100 else str(n)
YAZIM = {'okay': 'ok', 'mum': 'mom', 'mummy': 'mommy', 'colour': 'color', 'colours': 'colors', 'favourite': 'favorite',
         'grey': 'gray', 'neighbour': 'neighbor', 'centre': 'center', 'theatre': 'theater', 'metre': 'meter', 'hmm': 'hm',
         # sesteşler: konuşma tanıma hangisini yazacağını bilemez, iki taraf da aynı biçime çevrilir
         'pair': 'pear', 'pairs': 'pears', 'ella': 'ela', 'right': 'write', 'b': 'bee', 'bs': 'bees', 'nay': 'neigh',
         'russell': 'rustle', 'nos': 'nose', 'oh': 'o', 'tens': 'tens', 'shown': 'shone', 'see': 'sea', 'c': 'sea',
         'i': 'eye', 'to': 'two', 'too': 'two', 'bah': 'baa', 'son': 'sun', 'r': 'are',
         # harf adları (iş dosyasında okunuşlarıyla yazılır: H → Aitch)
         'h': 'aitch', 'u': 'you', 'y': 'why', 'x': 'ex', 's': 'ess', 't': 'tee', 'n': 'en', 'w': 'doubleyou'}
def words(s):
    # ses-uretim/gemini-uret.py ile aynı karşılaştırma: sayılar yazıya, bitişik/ayrı yazım farkı sayılmaz.
    out = []
    for x in re.findall(r"[a-z0-9']+", (s or '').lower().replace('-', ' ')):
        x = x.replace("'", '')
        m = re.fullmatch(r'(\d+)(s?)', x)
        if m: w = sayi(int(m.group(1))).split(); w[-1] += m.group(2); out += w; continue
        if re.fullmatch(r'n[iey]+n[iey]*s?', x) and x not in ('nine', 'nines'): x = 'nini'
        x = re.sub(r'(.)\1\1+', r'\1\1', x)   # Mooooo → moo, Shhh → shh
        out.append(YAZIM.get(x, x))
    return ''.join(out)

SR = 24000
BITRATE = os.environ.get('BITRATE', '48k')   # 24 kHz tek kanal konuşma için yeterli; ana paket yapıt sınırının (15 MB) altında kalır
args = sys.argv[1:]
if args and os.path.exists(os.path.join(args[-1], 'us.json')): adir, srcs = args[-1], args[:-1]
else: adir, srcs = os.path.join(os.path.dirname(__file__), '..', 'audio'), args
man_path = os.path.join(adir, 'us.json')
man = json.load(open(man_path, encoding='utf-8'))
packs, clips = man['packs'], man['clips']

def decode_mp3(b):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ar', str(SR), '-ac', '1', 'pipe:1'],
                       input=b, capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32)

def active_rms(a):
    f = 240
    n = len(a) // f
    if n == 0: return float(np.sqrt(np.mean(a ** 2)) + 1e-9)
    fr = a[:n * f].reshape(n, f)
    e = np.sqrt(np.mean(fr ** 2, axis=1))
    on = e[e > e.max() * 0.1]
    return float(np.sqrt(np.mean(on ** 2)) if len(on) else e.mean()) + 1e-9

# Eski kliplerin çalınırken duyulan düzeyi (rms × kazanç): yeni klipler buna eşitlenir.
pack_bytes = {}
def pack(i):
    if i not in pack_bytes:
        fn = os.path.join(adir, f'us-{packs[i]}.mp3')
        pack_bytes[i] = open(fn, 'rb').read() if os.path.exists(fn) else b''
    return pack_bytes[i]
# Hedef düzey bir kez, yalnız eski (Gemini olmayan) kliplerden ölçülüp us.json'a yazılır; sonraki partiler aynı düzeye eşitlenir.
if 'hedef' in man:
    TARGET = man['hedef']
else:
    gem, ref = set(man.get('gemini', [])), []
    for t, e in list(clips.items())[:1600:4]:
        if t.startswith('~') or t.startswith('/') or t in gem: continue
        ref.append(active_rms(decode_mp3(pack(e[0])[e[1]:e[1] + e[2]])) * (e[3] if len(e) > 3 else 1))
    TARGET = man['hedef'] = round(float(np.median(ref)), 4)

def inner(raw, rate):
    # İlk sürüm Gemini'nin gönderdiği tam WAV dosyasını (başlık + C2PA künyesi dahil) ses diye yazmıştı: data parçasını ayıkla.
    if raw[:4] != b'RIFF': return raw, rate
    i = 12
    while i + 8 <= len(raw):
        cid, size = raw[i:i + 4], int.from_bytes(raw[i + 4:i + 8], 'little')
        if cid == b'fmt ': rate = int.from_bytes(raw[i + 12:i + 16], 'little')
        if cid == b'data': return raw[i + 8:i + 8 + size], rate
        i += 8 + size + (size & 1)
    return b'', rate

def load_wav(fn):
    with wave.open(fn) as w:
        raw, rate = inner(w.readframes(w.getnframes()), w.getframerate())
        a = np.frombuffer(raw[:len(raw) // 2 * 2], dtype=np.int16).astype(np.float32) / 32768
    if rate != SR:
        a = np.interp(np.arange(int(len(a) * SR / rate)) * rate / SR, np.arange(len(a)), a).astype(np.float32)
    return a

def trim(a):
    f = 240
    n = len(a) // f
    e = np.sqrt(np.mean(a[:n * f].reshape(n, f) ** 2, axis=1))
    on = np.where(e > max(e.max() * 0.03, 1e-4))[0]
    if not len(on): return a
    s, t = max(0, on[0] * f - int(SR * 0.03)), min(len(a), (on[-1] + 1) * f + int(SR * 0.08))
    a = a[s:t].copy()
    fi, fo = int(SR * 0.01), int(SR * 0.04)
    a[:fi] *= np.linspace(0, 1, fi); a[-fo:] *= np.linspace(1, 0, fo)
    return np.concatenate([np.zeros(int(SR * 0.04), np.float32), a, np.zeros(int(SR * 0.12), np.float32)])

def encode(a):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0',
                        '-codec:a', 'libmp3lame', '-b:a', BITRATE, '-f', 'mp3', 'pipe:1'], input=a.tobytes(), capture_output=True, check=True)
    return p.stdout

yeni, atlanan = {}, []
for src in srcs:
  liste = json.load(open(os.path.join(src, 'liste.json'), encoding='utf-8'))
  for k in liste['satirlar']:
      key = k['k']
      if key not in clips and not k.get('paket'): atlanan.append((key, 'uygulamada yok')); continue
      tuttu = words(k.get('duyulan')) == words(k['t'])  # "tuttu" alanına değil, güncel karşılaştırmaya bakılır
      if not k.get('dosya') or not tuttu: atlanan.append((key, f"duyulan: {k.get('duyulan')}")); continue
      if key not in clips:
          # Yeni cümle: iş satırındaki pakete eklenir (paket yoksa açılır). Konumu aşağıda paket yeniden yazılırken verilir.
          pk = k['paket']
          if pk not in packs:
              packs.append(pk); pack_bytes[len(packs) - 1] = b''
          clips[key] = [packs.index(pk), 1 << 40, 0, 1]
      a = trim(load_wav(os.path.join(src, k['dosya'])))
      gain = round(min(2.5, max(0.3, TARGET / active_rms(a))), 2)
      yeni[key] = (encode(a), gain)

# Paketleri yeniden yaz
etkilenen = sorted({clips[k][0] for k in yeni})
for pi in etkilenen:
    old = pack(pi)
    keys = sorted([t for t, e in clips.items() if e[0] == pi], key=lambda t: (clips[t][1], t))
    out, moved = bytearray(), {}
    for t in keys:
        e = clips[t]
        if t in yeni:
            b, g = yeni[t]
            clips[t] = [pi, len(out), len(b), g]; out += b
        else:
            span = (e[1], e[2])
            if span not in moved: moved[span] = len(out); out += old[e[1]:e[1] + e[2]]
            clips[t] = [pi, moved[span], e[2]] + list(e[3:])
    open(os.path.join(adir, f'us-{packs[pi]}.mp3'), 'wb').write(out)

man['sizes'] = [os.path.getsize(os.path.join(adir, f'us-{p}.mp3')) for p in packs]
gl = set(man.get('gemini', [])) | set(yeni)
man['gemini'] = sorted(gl)
json.dump(man, open(man_path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(f'yerleşen: {len(yeni)}  atlanan: {len(atlanan)}  hedef düzey: {TARGET:.4f}  paketler: {[packs[i] for i in etkilenen]}')
for a in atlanan: print('  atlandı:', a[0], '|', a[1])
# Otomatik üretim (bubu-gemini-ucretsiz.yml) yerleşenleri iş dosyasından düşmek için bu listeyi okur
if os.environ.get('YERLESEN'):
    json.dump(sorted(yeni), open(os.environ['YERLESEN'], 'w', encoding='utf-8'), ensure_ascii=False)

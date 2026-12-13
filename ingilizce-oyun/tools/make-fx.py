#!/usr/bin/env python3
"""Gerçek hayvan seslerini hazırlar: tools/fx-sources.json'daki kayıt kesitlerini keser, düzeyler ve tek pakete koyar.

  audio/fx.mp3            bütün kesitler art arda (her biri kendi başına çözülebilir MP3)
  audio/fx.json           dizin: { fmt, size, clips: { ad: [[başlangıç baytı, uzunluk, saniye], ...] }, credits: [...] }
  audio/fx-kaynaklar.md   kayıtların sahipleri ve lisansları (CC BY kayıtlar için atıf zorunludur)

Kullanım:
  pip install numpy            (ffmpeg kurulu olmalı)
  python tools/make-fx.py <wav-klasörü> [çıktı-klasörü=audio] [yamnet-klasörü]

<wav-klasörü> içinde <kayıt no>.wav yoksa kayıt FSD50K derlemesinden indirilir (Hugging Face: Fhrozen/FSD50k).
FSD50K'de olmayan kayıtlar (kaynakta "laion": [parça, satır grubu, satır]) LAION'un Freesound derlemesinden
<kayıt no>.flac olarak alınır (Hugging Face: benjamin-paine/freesound-laion-640k; pip install pyarrow).
[yamnet-klasörü] verilirse (yamnet.onnx + yamnet_class_map.csv; pip install onnxruntime) her kesit bir ses
sınıflandırıcısına dinletilir ve "bu gerçekten miyav mı?" puanı fx-denetim.json dosyasına yazılır.

Kaynak seçerken: yalnızca CC0 ve CC BY lisanslı, gerçek hayvan kaydı olan klipler alınır. Açıklamasında taklit,
insan sesi, perde kaydırma ya da yapay üretim geçen kayıtlar alınmaz. Yeni bir ses eklemek için fx-sources.json'a
kaydı (sounds + sources) yazıp bu aracı yeniden çalıştırmak yeterlidir.
"""
import sys, os, json, subprocess, urllib.request
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 44100
PRE, POST = .03, .09          # kesitin önünde ve arkasında bırakılan doğal pay (sn)
GAP = .11                     # bir çeşidi oluşturan kesitler arasındaki boşluk (sn)
PEAK = 10 ** (-1.5 / 20)      # tepe sınırı
HF = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{split}/{id}.wav'


LAION = 'https://huggingface.co/datasets/benjamin-paine/freesound-laion-640k/resolve/main/'


class RangeFile:
    """Uzaktaki büyük dosyanın yalnızca okunan baytlarını indirir (HTTP Range). Parquet dipnotu için dosyanın sonu bir kerede alınır."""
    def __init__(self, url, tail=1 << 20):
        self.url, self.pos, self.closed = url, 0, False
        self.size = int(self._get(0, 0)[1]['Content-Range'].split('/')[1])
        self.tail_at = self.size - min(tail, self.size); self.tail = self._get(self.tail_at, self.size - 1)[0]

    def _get(self, a, b):
        req = urllib.request.Request(self.url, headers={'Range': f'bytes={a}-{b}'})
        with urllib.request.urlopen(req, timeout=300) as r: return r.read(), r.headers

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.size + off
        return self.pos

    def read(self, n=-1):
        n = self.size - self.pos if n is None or n < 0 else min(n, self.size - self.pos)
        if n <= 0: return b''
        a = self.pos; self.pos += n
        return self.tail[a - self.tail_at:a - self.tail_at + n] if a >= self.tail_at else self._get(a, a + n - 1)[0]


def fetch_laion(path, cid, where):
    """FSD50K'de olmayan Freesound kayıtları: LAION'un Freesound derlemesinden (lisans bilgisi satırda yazılıdır) tek satır okunur.
    Derleme parça başına ≈500 MB'tır; yalnızca kaydın bulunduğu satır grubunun ses sütunu (≈100 MB) indirilir. pip install pyarrow"""
    import pyarrow.parquet as pq
    shard, group, row = where
    t = pq.ParquetFile(RangeFile(LAION + shard)).read_row_group(group, columns=['audio', 'freesound_id', 'commercial_use']).slice(row, 1).to_pylist()[0]
    if str(t['freesound_id']) != cid or not t['commercial_use']: sys.exit(f'{cid}: derlemedeki satır beklenen kayıt değil ya da ticari kullanıma kapalı')
    with open(path + '.part', 'wb') as f: f.write(t['audio']['bytes'])
    os.replace(path + '.part', path)


def fetch(wavdir, cid, src):
    laion = src.get('laion')
    path = os.path.join(wavdir, cid + ('.flac' if laion else '.wav'))
    if not os.path.exists(path) or not os.path.getsize(path):
        os.makedirs(wavdir, exist_ok=True)
        print('  indiriliyor', cid, flush=True)
        if laion: fetch_laion(path, cid, laion)
        else:
            urllib.request.urlretrieve(HF.format(split=src['split'], id=cid), path + '.part')
            os.replace(path + '.part', path)
    return path


def load(path, a, b):
    """Kesiti (paylarıyla) tek kanal 44,1 kHz olarak okur."""
    a0 = max(0, a - PRE)
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-ss', f'{a0:.3f}', '-t', f'{b + POST - a0:.3f}', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', 'pipe:1'],
                       capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32).astype(np.float64)


def highpass(w, f0=70.0):
    """Mikrofon uğultusunu ve DC kaymasını alır (yumuşak geçişli)."""
    n = len(w); spec = np.fft.rfft(w); f = np.fft.rfftfreq(n, 1 / SR)
    spec *= np.clip((f - f0 * .5) / (f0 * .5), 0, 1) ** 2
    return np.fft.irfft(spec, n)


def fade(w, fin, fout):
    w = w.copy(); i = min(len(w) // 2, int(fin * SR)); o = min(len(w) // 2, int(fout * SR))
    if i: w[:i] *= np.sin(np.linspace(0, np.pi / 2, i)) ** 2
    if o: w[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
    return w


def active_rms(w):
    """Sesin duyulan bölümünün RMS'i: en yüksek 20 ms'lik parçaya 20 dB'den yakın parçalar."""
    hop = SR // 50; n = max(1, len(w) // hop)
    fr = np.array([np.sqrt(np.mean(w[i * hop:(i + 1) * hop] ** 2) + 1e-12) for i in range(n)])
    keep = fr > fr.max() * .1
    return float(np.sqrt(np.mean(fr[keep] ** 2)))


def encode(w):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0', '-codec:a', 'libmp3lame', '-b:a', '80k', '-f', 'mp3', 'pipe:1'],
                       input=w.astype(np.float32).tobytes(), capture_output=True, check=True)
    return p.stdout


def decode16k(mp3):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ar', '16000', '-ac', '1', 'pipe:1'], input=mp3, capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32).copy()


class Ears:
    """YAMNet: 521 ses sınıfı tanıyan açık model. Kesitin beklenen hayvana benzeyip benzemediğini söyler."""
    BAD = ['Speech', 'Music', 'Child speech, kid speaking', 'Conversation', 'Narration, monologue', 'Laughter', 'Vehicle']

    def __init__(self, d):
        import csv, onnxruntime as ort
        self.names = [r[2] for r in csv.reader(open(os.path.join(d, 'yamnet_class_map.csv')))][1:]
        self.ix = {n: i for i, n in enumerate(self.names)}
        self.sess = ort.InferenceSession(os.path.join(d, 'yamnet.onnx'), providers=['CPUExecutionProvider'])

    def hear(self, w, want):
        if len(w) < 15600:
            pad = (15600 - len(w)) // 2 + 1; w = np.concatenate([np.zeros(pad, np.float32), w, np.zeros(pad, np.float32)])
        s = self.sess.run(None, {'waveform': w.astype(np.float32)})[0].max(0)
        return {'score': round(float(max(s[self.ix[c]] for c in want)), 3), 'bad': round(float(max(s[self.ix[c]] for c in self.BAD)), 3),
                'top': [self.names[i] for i in np.argsort(-s)[:3]]}


def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    wavdir = sys.argv[1]
    outdir = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'audio')
    ears = Ears(sys.argv[3]) if len(sys.argv) > 3 else None
    spec = json.load(open(os.path.join(HERE, 'fx-sources.json')))
    src = spec['sources']
    os.makedirs(outdir, exist_ok=True)
    pack = bytearray(); clips = {}; audit = {}; weak = []
    for name, snd in spec['sounds'].items():
        long = name in ('purr', 'clop')
        clips[name] = []
        for vi, parts in enumerate(snd['variants']):
            segs = []
            for cid, a, b in parts:
                w = highpass(load(fetch(wavdir, cid, src[cid]), a, b))
                segs.append(fade(w, .15 if long else .012, .4 if long else .07))
            w = segs[0]
            for s in segs[1:]: w = np.concatenate([w, np.zeros(int(GAP * SR)), s])
            g = 10 ** (snd['level'] / 20) / max(1e-9, active_rms(w))
            g = min(g, PEAK / max(1e-9, np.abs(w).max()))          # tepeyi aşacaksa kırpmak yerine kısılır
            w = w * g
            mp3 = encode(w)
            clips[name].append([len(pack), len(mp3), round(len(w) / SR, 2)])
            pack += mp3
            row = {'from': [f'{c}:{a}-{b}' for c, a, b in parts], 'sec': round(len(w) / SR, 2), 'rms_db': round(20 * np.log10(active_rms(w)), 1), 'peak_db': round(20 * np.log10(np.abs(w).max()), 1)}
            if ears:
                row.update(ears.hear(decode16k(mp3), snd['check']))
                if row['score'] < .5 or row['bad'] > .1: weak.append(f'{name}#{vi}')
            audit[f'{name}#{vi}'] = row
            print(f"  {name}#{vi:<2} {row['sec']:5.2f} sn  {row['rms_db']:6.1f} dB" + (f"  benzerlik {row['score']:.2f}  istenmeyen {row['bad']:.2f}  {', '.join(row['top'])}" if ears else ''), flush=True)
    used = sorted({c for s in spec['sounds'].values() for v in s['variants'] for c, _, _ in v}, key=int)
    sound_of = {c: sorted({n for n, s in spec['sounds'].items() for v in s['variants'] for cc, _, _ in v if cc == c}) for c in used}
    credits = [{'id': c, 'sounds': sound_of[c], 'title': src[c]['title'], 'by': src[c]['by'], 'license': src[c]['license'], 'url': src[c]['url']} for c in used]
    with open(os.path.join(outdir, 'fx.mp3'), 'wb') as f: f.write(pack)
    with open(os.path.join(outdir, 'fx.json'), 'w') as f:
        json.dump({'fmt': 1, 'size': len(pack), 'clips': clips, 'credits': credits}, f, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(outdir, 'fx-kaynaklar.md'), 'w') as f:
        f.write('# Ses kayıtlarının kaynakları (hayvan, yeme-içme, çamur, top)\n\nBu dosyayı `tools/make-fx.py` üretir; elle düzenlemeyin.\n\n')
        f.write('Uygulamadaki hayvan sesleri gerçek kayıtlardır. Kayıtlar [Freesound](https://freesound.org) topluluğuna aittir ve '
                'FSD50K ve LAION-Freesound derlemeleri üzerinden alınmıştır. Kesitler kısaltılmış ve ses düzeyleri eşitlenmiştir.\n\n')
        f.write('**CC BY** lisanslı kayıtlarda sahibinin adını göstermek zorunludur (uygulamada Ebeveyn Köşesi → Ses kayıtları). '
                '**CC0** kayıtlar kamu malıdır; teşekkür için listelenmiştir.\n\n| Ses | Kayıt | Sahibi | Lisans |\n|---|---|---|---|\n')
        for c in credits: f.write(f"| {', '.join(c['sounds'])} | [{c['title']}]({c['url']}) | {c['by']} | {c['license']} |\n")
    if ears:
        with open(os.path.join(outdir, '..', 'fx-denetim.json'), 'w') as f: json.dump({'weak': weak, 'clips': audit}, f, ensure_ascii=False, indent=1)
    n = sum(len(v) for v in clips.values())
    print(f"{len(clips)} ses, {n} kesit, {len(pack) / 1024:.0f} KB; {sum(1 for c in credits if c['license'] != 'CC0')} kayıt atıf ister" + (f"; zayıf: {', '.join(weak) or 'yok'}" if ears else ''))


if __name__ == '__main__':
    main()

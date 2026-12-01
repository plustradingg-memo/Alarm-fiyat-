#!/usr/bin/env python3
"""Bubu ile İngilizce — doğal ses kliplerini üretir.

Uygulamanın söylediği her İngilizce cümleyi Kokoro-82M (Apache-2.0) sinir ağı sesiyle seslendirir ve
audio/ klasörüne paketler. Üretim tamamen bu bilgisayarda yapılır; oyun oynanırken hiçbir yere metin gitmez.

Kullanım:
  pip install kokoro-onnx onnxruntime numpy            (ffmpeg kurulu olmalı)
  # https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX adresinden:
  #   onnx/model.onnx, voices/af_heart.bin, voices/bf_emma.bin  ->  <model-klasörü>/
  node tools/dump-lines.mjs > lines.json
  python3 tools/make-voice.py lines.json <model-klasörü> audio/

Çıktı (her aksan için): audio/us.json  = { packs: [...], clips: { "metin": [paketNo, başlangıç, uzunluk] } }
                        audio/us-<paket>.mp3 = art arda eklenmiş MP3 klipleri
"""
import json, os, subprocess, sys, time
import numpy as np
import onnxruntime as ort
from kokoro_onnx.tokenizer import Tokenizer

VOICES = {'us': ('af_heart', 'en-us'), 'uk': ('bf_emma', 'en-gb')}
SR = 24000
SPEED = 0.88          # çocuklar için sakin ama doğal; daha yavaşı sesi titretiyor (hız ya da FMT değişirse bütün klipler yeniden üretilir)
FMT = 2               # 2: 64 kb/sn, yumuşak kırpma, baş ve sona sessizlik payı

def main(lines_path, model_dir, out_dir):
    lines = json.load(open(lines_path, encoding='utf-8'))
    os.makedirs(out_dir, exist_ok=True)
    so = ort.SessionOptions(); so.intra_op_num_threads = os.cpu_count() or 4
    sess = ort.InferenceSession(os.path.join(model_dir, 'onnx', 'model.onnx'), so)
    tok = Tokenizer()
    for acc, (voice, lang) in VOICES.items():
        if acc not in lines: continue
        styles = np.fromfile(os.path.join(model_dir, 'voices', voice + '.bin'), dtype=np.float32).reshape(-1, 1, 256)
        by_pack = {}
        for text, pack in lines[acc].items(): by_pack.setdefault(pack, []).append(text)
        packs = ['core'] + sorted(k for k in by_pack if k != 'core')
        # Daha önce üretilmiş klipler yeniden kullanılır; yalnızca yeni cümleler seslendirilir.
        old = {}
        mpath = os.path.join(out_dir, acc + '.json')
        if os.path.exists(mpath):
            m = json.load(open(mpath, encoding='utf-8'))
            if m.get('voice') == voice and m.get('speed') == SPEED and m.get('fmt') == FMT:
                blobs = {}
                for text, (pi, off, ln) in m['clips'].items():
                    f = os.path.join(out_dir, f"{acc}-{m['packs'][pi]}.mp3")
                    if f not in blobs: blobs[f] = open(f, 'rb').read() if os.path.exists(f) else b''
                    if blobs[f]: old[text] = blobs[f][off:off + ln]
        clips, t0, n, made = {}, time.time(), 0, 0
        for pi, pack in enumerate(packs):
            blob = bytearray()
            for text in sorted(by_pack.get(pack, [])):
                mp3 = old.get(text)
                if mp3 is None: mp3 = encode(synth(sess, tok, styles, lang, text)); made += 1
                clips[text] = [pi, len(blob), len(mp3)]
                blob += mp3; n += 1
                if n % 100 == 0: print(f'{acc}: {n}/{len(lines[acc])}  {time.time() - t0:.0f}s', flush=True)
            open(os.path.join(out_dir, f'{acc}-{pack}.mp3'), 'wb').write(blob)
        json.dump({'voice': voice, 'speed': SPEED, 'fmt': FMT, 'packs': packs, 'clips': clips}, open(os.path.join(out_dir, acc + '.json'), 'w', encoding='utf-8'),
                  ensure_ascii=False, separators=(',', ':'))
        print(f'{acc}: {made} yeni klip üretildi')
        print(f'{acc}: {n} klip, {sum(os.path.getsize(os.path.join(out_dir, f"{acc}-{p}.mp3")) for p in packs) / 1e6:.1f} MB', flush=True)

def synth(sess, tok, styles, lang, text):
    # Tek kelimeler düz bir cümle gibi okunsun diye nokta eklenir ("cat" -> "Cat.")
    spoken = text if text[-1] in '.!?' else text[0].upper() + text[1:] + '.'
    ids = tok.tokenize(tok.phonemize(spoken, lang))[:500]
    audio = sess.run(None, {'input_ids': np.array([[0, *ids, 0]], dtype=np.int64), 'style': styles[len(ids)],
                            'speed': np.array([SPEED], dtype=np.float32)})[0].reshape(-1)
    # Baştaki/sondaki boşluğu kırp. Eşik düşük ve pay geniş: "h", "f", "s" gibi yumuşak başlangıçlar ve kelime sonları kesilmesin.
    idx = np.where(np.abs(audio) > 0.004)[0]
    if len(idx): audio = audio[max(0, idx[0] - 1200): idx[-1] + 3600]
    fi, fo = min(240, len(audio) // 8), min(1440, len(audio) // 4)
    audio[:fi] *= np.linspace(0, 1, fi); audio[-fo:] *= np.linspace(1, 0, fo)
    peak = float(np.max(np.abs(audio))) or 1.0
    audio = (audio * min(1.0, 0.89 / peak) if peak > 0.89 else audio * min(1.6, 0.8 / peak)).astype(np.float32)
    # Baş ve sona sessizlik: çözücü ya da ses donanımı ilk/son kareleri yutsa bile söz tam duyulur.
    return np.concatenate([np.zeros(int(SR * 0.06), dtype=np.float32), audio, np.zeros(int(SR * 0.22), dtype=np.float32)])

def encode(audio):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0',
                        '-codec:a', 'libmp3lame', '-b:a', '64k', '-f', 'mp3', 'pipe:1'], input=audio.tobytes(), capture_output=True, check=True)
    return p.stdout

if __name__ == '__main__':
    if len(sys.argv) != 4: sys.exit(__doc__)
    main(*sys.argv[1:])

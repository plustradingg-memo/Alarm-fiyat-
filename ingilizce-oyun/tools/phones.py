#!/usr/bin/env python3
"""Ses tanıyıcı yardımcısı (make-voice.py çağırır): sözcük bilgisi kullanmadan, yalnızca duyulan sesleri IPA olarak yazar.

Model: facebook/wav2vec2-lv-60-espeak-cv-ft (Apache-2.0). Sözcük tanıyıcı (whisper) bilmediği bir adı en yakın kelimeye
benzetir ("Nini" -> "Nanny"); bu model ise ünlünün kendisini yazar ("n iː n i" ya da "n eɪ n i").

Kullanım:  BUBU_PHONES="<python> tools/phones.py <model-klasörü>" python3 tools/make-voice.py ...
           (<python>: torch ve transformers kurulu olan Python; model klasöründe config.json, vocab.json, pytorch_model.bin)
Konuşma: stdin'den [4 bayt örnek sayısı (little-endian)] + [16 kHz float32 örnekler]; her ses için stdout'a bir satır IPA.
"""
import json, struct, sys
import numpy as np, torch
from transformers import Wav2Vec2ForCTC, Wav2Vec2FeatureExtractor

P = sys.argv[1]
fe = Wav2Vec2FeatureExtractor.from_pretrained(P)
model = Wav2Vec2ForCTC.from_pretrained(P).eval()
inv = {v: k for k, v in json.load(open(P + '/vocab.json', encoding='utf-8')).items()}
SKIP = {'<pad>', '<s>', '</s>', '<unk>'}
inp, out = sys.stdin.buffer, sys.stdout
while True:
    head = inp.read(4)
    if len(head) < 4: break
    n = struct.unpack('<I', head)[0]
    a = np.frombuffer(inp.read(n * 4), dtype=np.float32)
    with torch.no_grad():
        ids = model(**fe(a, sampling_rate=16000, return_tensors='pt')).logits.argmax(-1)[0].tolist()
    res, prev = [], None
    for i in ids:
        if i != prev and inv[i] not in SKIP: res.append(inv[i])
        prev = i
    out.write(' '.join(res) + '\n'); out.flush()

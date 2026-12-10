#!/usr/bin/env python3
"""Ses tanıyıcı yardımcısı (make-voice.py çağırır): sözcük bilgisi kullanmadan, yalnızca duyulan sesleri IPA olarak yazar.

Model: facebook/wav2vec2-lv-60-espeak-cv-ft (Apache-2.0). Sözcük tanıyıcı (whisper) bilmediği bir adı en yakın kelimeye
benzetir ("Nini" -> "Nanny"); bu model ise ünlünün kendisini yazar ("n iː n i" ya da "n eɪ n i").

Kullanım:  BUBU_PHONES="<python> tools/phones.py <model-klasörü>" python3 tools/make-voice.py ...
           Model klasörü iki biçimde olabilir:
           - ONNX (torch gerekmez, yalnızca onnxruntime): onnx/model.onnx + vocab.json
             (onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX)
           - PyTorch: config.json, vocab.json, pytorch_model.bin (torch ve transformers kurulu olmalı)
Konuşma: stdin'den [4 bayt örnek sayısı (little-endian)] + [16 kHz float32 örnekler]; her ses için stdout'a bir satır IPA.
"""
import json, os, struct, sys
import numpy as np

P = sys.argv[1]
inv = {v: k for k, v in json.load(open(P + '/vocab.json', encoding='utf-8')).items()}
if os.path.exists(os.path.join(P, 'onnx', 'model.onnx')):
    import onnxruntime as ort
    so = ort.SessionOptions(); so.intra_op_num_threads = os.cpu_count() or 4
    sess = ort.InferenceSession(os.path.join(P, 'onnx', 'model.onnx'), so)
    def logits_ids(a):
        x = (a - a.mean()) / np.sqrt(a.var() + 1e-7)                      # Wav2Vec2FeatureExtractor do_normalize ile aynı
        return sess.run(None, {sess.get_inputs()[0].name: x[None, :].astype(np.float32)})[0][0].argmax(-1).tolist()
else:
    import torch
    from transformers import Wav2Vec2ForCTC, Wav2Vec2FeatureExtractor
    fe = Wav2Vec2FeatureExtractor.from_pretrained(P)
    model = Wav2Vec2ForCTC.from_pretrained(P).eval()
    def logits_ids(a):
        with torch.no_grad(): return model(**fe(a, sampling_rate=16000, return_tensors='pt')).logits.argmax(-1)[0].tolist()
SKIP = {'<pad>', '<s>', '</s>', '<unk>'}
inp, out = sys.stdin.buffer, sys.stdout
while True:
    head = inp.read(4)
    if len(head) < 4: break
    n = struct.unpack('<I', head)[0]
    a = np.frombuffer(inp.read(n * 4), dtype=np.float32)
    ids = logits_ids(a)
    res, prev = [], None
    for i in ids:
        if i != prev and inv[i] not in SKIP: res.append(inv[i])
        prev = i
    out.write(' '.join(res) + '\n'); out.flush()

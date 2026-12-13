#!/usr/bin/env python3
"""Gemini ile çizilmiş gerçekçi hikâye resimlerini kitap atlaslarına yerleştirir.

Kullanım: python3 resim-uretim/atlas-yap.py <resim-çıktı-klasörü>   (içinde liste.json ve kes/NNN.png)
  - art/s0.webp, art/s1.webp: aynı ızgarada (8×8) eski Fluent resminin yerine yenisi; her resim eski resmin kapladığı
    kutuya sığdırılır, alt kenarı aynı yere gelir (sahnelerdeki yerleşim bozulmaz). Yenisi olmayanlar (yıldız, kalp gibi
    işaretler) eski resimle kalır.
  - art/s2.webp: uyuyan hâller (gözü kapalı, yatmış). index.html'deki SB_ZZ haritası bu atlasın yerlerini gösterir.
Yön: hikâyeler resmin eski yönüne göre çevirir (f: 1). Yeni resim ters bakıyorsa CEVIR listesine yazılır.
"""
import json, re, sys, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
SRC = sys.argv[1]
CELL, OLD = 384, 256
CEVIR = {'🐇', '👟', '👢', '🦜'}            # yeni resim eski Fluent resminin tersine bakıyor
DONDUR = {'🚀': -45}                          # eski resim 45° eğik (burnu sağ üstte); hikâyeler buna göre döndürür
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
SB = json.loads(re.search(r'const SBART = (\{.*?\});/\*END-SBART\*/', html).group(1))
liste = json.load(open(os.path.join(SRC, 'liste.json')))['satir']
yeni, uyku = {}, {}
for r in liste:
    if r.get('hata'): continue
    k = r['k']; (uyku if k.endswith('#uyku') else yeni)[k.split('#')[0]] = os.path.join(SRC, 'kes', r['dosya'])
eski = [Image.open(os.path.join(ROOT, f'art/s{i}.webp')).convert('RGBA') for i in range(2)]

def kutu(e):
    a, x, y = SB[e]
    c = eski[a].crop((x * OLD, y * OLD, x * OLD + OLD, y * OLD + OLD))
    bb = c.point(lambda v: 255 if v > 24 else 0, None).getchannel('A').getbbox() if False else c.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    return c, bb

def hazirla(path, e):
    im = Image.open(path).convert('RGBA')
    if e in CEVIR: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if e in DONDUR: im = im.rotate(DONDUR[e], resample=Image.BICUBIC, expand=True)
    a = im.getchannel('A').point(lambda v: 255 if v > 24 else 0)
    return im.crop(a.getbbox())

def yerlestir(im, bb, cell):
    k = CELL / OLD
    bx0, by0, bx1, by1 = [v * k for v in bb]; bw, bh = bx1 - bx0, by1 - by0
    s = min(bw / im.width, bh / im.height)
    w, h = max(1, round(im.width * s)), max(1, round(im.height * s))
    im = im.resize((w, h), Image.LANCZOS)
    cell.alpha_composite(im, (round(bx0 + (bw - w) / 2), round(by1 - h)))

atlas = [Image.new('RGBA', (CELL * 8, CELL * 8), (0, 0, 0, 0)) for _ in range(2)]
for e, (a, x, y) in SB.items():
    c, bb = kutu(e)
    cell = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    if e in yeni: yerlestir(hazirla(yeni[e], e), bb, cell)
    else: cell = c.resize((CELL, CELL), Image.LANCZOS)
    atlas[a].alpha_composite(cell, (x * CELL, y * CELL))
s2 = Image.new('RGBA', (CELL * 8, CELL * 8), (0, 0, 0, 0)); zz = {}
for n, e in enumerate(sorted(uyku)):
    _, bb = kutu(e); cell = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    yerlestir(hazirla(uyku[e], e), bb, cell)
    s2.alpha_composite(cell, ((n % 8) * CELL, (n // 8) * CELL)); zz[e] = [n % 8, n // 8]
for i, im in enumerate(atlas + [s2]):
    im.save(os.path.join(ROOT, f'art/s{i}.webp'), 'WEBP', quality=84, method=6)
print('SB_ZZ =', json.dumps(zz, ensure_ascii=False, separators=(',', ':')))
print('yeni:', len(yeni), 'uyku:', len(uyku), 'eski kalan:', [e for e in SB if e not in yeni])

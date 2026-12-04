#!/usr/bin/env python3
"""Yazı tiplerini uygulamanın içine alır: fonts/baloo2.woff2 ve fonts/nunito.woff2 (dışarıya istek gitmez, çevrimdışı çalışır).

Kaynak: Google Fonts deposundaki değişken yazı tipleri (SIL Open Font License 1.1). Yalnızca uygulamanın kullandığı
kalınlıklar (600–800) ve Latin + Türkçe harfler bırakılır; lisans metinleri fonts/ klasörüne konur.

Kullanım:
  pip install fonttools brotli
  python tools/make-fonts.py [indirme-klasörü=/tmp/bubu-fonts] [çıktı-klasörü=fonts]
"""
import io, os, sys, urllib.request
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'
FONTS = {'baloo2': ('baloo2/Baloo2%5Bwght%5D.ttf', 'baloo2/OFL.txt'), 'nunito': ('nunito/Nunito%5Bwght%5D.ttf', 'nunito/OFL.txt')}
# Latin, Latin-1, Latin Genişletilmiş-A (Türkçe: ğ ş ı İ), tırnaklar, tireler, üç nokta, madde imi, çarpı, eksi, oklar
RANGES = 'U+0020-007E,U+00A0-00FF,U+0100-017F,U+02C6-02DC,U+2010-2027,U+2030-203A,U+2044,U+20AC,U+2122,U+2190-2193,U+2212,U+2215,U+2022,U+00D7'


def get(url, path):
    if not os.path.exists(path) or not os.path.getsize(path):
        print('  indiriliyor', url.rsplit('/', 1)[-1], flush=True)
        urllib.request.urlretrieve(url, path + '.part'); os.replace(path + '.part', path)
    return path


def main():
    dl = sys.argv[1] if len(sys.argv) > 1 else '/tmp/bubu-fonts'
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'fonts')
    os.makedirs(dl, exist_ok=True); os.makedirs(out, exist_ok=True)
    for name, (ttf, lic) in FONTS.items():
        src = get(RAW + ttf, os.path.join(dl, name + '.ttf'))
        f = TTFont(src)
        f = instancer.instantiateVariableFont(f, {'wght': (600, 800)})      # yalnızca kullanılan kalınlık aralığı
        buf = io.BytesIO(); f.save(buf); buf.seek(0); f = TTFont(buf)       # yeniden yükle: değişim tablosu her harf için tamamlanır
        opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['*']; opt.unicodes = subset.parse_unicodes(RANGES)
        opt.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]; opt.notdef_outline = True; opt.hinting = False
        s = subset.Subsetter(opt); s.populate(unicodes=opt.unicodes); s.subset(f)
        f.flavor = 'woff2'
        dst = os.path.join(out, name + '.woff2'); f.save(dst)
        cmap = TTFont(dst).getBestCmap()
        missing = [c for c in 'ğĞşŞıİöÖüÜçÇ’“”…–—' if ord(c) not in cmap]
        print(f'{name}.woff2  {os.path.getsize(dst) / 1024:.0f} KB  {len(cmap)} harf' + (f'  EKSİK: {missing}' if missing else ''))
        with open(get(RAW + lic, os.path.join(dl, name + '-OFL.txt')), encoding='utf-8') as fi, open(os.path.join(out, f'OFL-{name}.txt'), 'w', encoding='utf-8') as fo:
            fo.write(fi.read())


if __name__ == '__main__':
    main()

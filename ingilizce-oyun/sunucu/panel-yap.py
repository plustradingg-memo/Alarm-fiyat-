# Yönetici panelini tek dosya olarak üretir.
# Örnek veriyle: python3 panel-yap.py cikti.html      Gerçek sunucuyla: python3 panel-yap.py cikti.html https://PROJE.supabase.co ACIK_ANAHTAR
import json, os, sys
D = os.path.dirname(os.path.abspath(__file__)); oku = lambda n: open(os.path.join(D, n), encoding='utf-8').read()
out, url, key = (sys.argv[1:] + ['', ''])[:3]
s = oku('yonetici.html').replace('__RACE_URL__', url).replace('__RACE_KEY__', key).replace('"__SQL__"', json.dumps(oku('yaris-guncelle-2.sql') if url else '', ensure_ascii=False).replace('</', '<\\/'))
assert '__' + 'SQL__' not in s and '__RACE' not in s
open(out, 'w', encoding='utf-8').write(s); print('ok', out, len(s))

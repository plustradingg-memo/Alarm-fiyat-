# Yönetici panelini tek dosya olarak üretir.
# Örnek veriyle: python3 panel-yap.py cikti.html
# Gerçek sunucuyla: python3 panel-yap.py cikti.html https://PROJE.supabase.co ACIK_ANAHTAR kodlar.json
# kodlar.json: 200 premium kodun listesi. Depoya KONMAZ; bu listeyle üretilen panel de kodları içerir, yalnızca sahibine verilir.
import json, os, re, sys
D = os.path.dirname(os.path.abspath(__file__)); oku = lambda n: open(os.path.join(D, n), encoding='utf-8').read()
out, url, key, kodlar = (sys.argv[1:] + ['', '', ''])[:4]
js = lambda t: json.dumps(t, ensure_ascii=False).replace('</', '<\\/')
ksql = ''
if url and kodlar:
    K = json.load(open(kodlar)); assert len(K) == len(set(K)) and all(re.fullmatch('[2-9A-Z]{10}', k) for k in K)
    ksql = oku('premium.sql'); a = "string_to_array('__KODLAR__'"; assert ksql.count(a) == 1
    ksql = ksql.replace(a, "string_to_array('" + ' '.join(K) + "'")
s = oku('yonetici.html').replace('__RACE_URL__', url).replace('__RACE_KEY__', key).replace('"__SQL__"', js(oku('yaris-guncelle-2.sql') if url else '')).replace('"__KSQL__"', js(ksql))
assert '__' + 'SQL__' not in s and '__' + 'KSQL__' not in s and '__RACE' not in s
open(out, 'w', encoding='utf-8').write(s); print('ok', out, len(s))

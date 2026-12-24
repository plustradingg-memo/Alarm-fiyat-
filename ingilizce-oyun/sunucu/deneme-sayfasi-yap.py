# Gerçek sunucuya bağlı, asıl siteden ayrı duran deneme sayfası (ingilizce-oyun/yaris-deneme.html)
import re, sys
s = open('site/yaris-canli.html', encoding='utf-8').read()
def rp(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:80]); s = s.replace(a, b)
rp("const STORE_KEY = 'bubu-english-v1';", "const STORE_KEY = 'nini-yaris-deneme-v1';")
rp("  const yer = NATIVE || /(^|\\.)github\\.io$/.test(location.hostname);", "  const yer = false;   // deneme sayfası: kullanım sayısı gönderilmez")
rp("  if (!top || !/^https?:$/.test(location.protocol) || !('serviceWorker' in navigator)) return;", "  return;   // deneme sayfası: çevrimdışı kurulum yok\n  if (!top || !/^https?:$/.test(location.protocol) || !('serviceWorker' in navigator)) return;")
rp('<link rel="manifest" href="manifest.webmanifest">', '<meta name="robots" content="noindex,nofollow">')
s, n = re.subn(r'<title>[^<]*</title>', '<title>Nini · yarış denemesi</title>', s, count=1); assert n == 1
assert 'crldrjxdaabozzzatuvy' in s
open(sys.argv[1], 'w', encoding='utf-8').write(s); print('ok', len(s))

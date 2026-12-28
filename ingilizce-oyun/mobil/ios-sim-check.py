#!/usr/bin/env python3
"""iPhone/iPad simülatör denetimi: uygulama açılıyor mu, ana sayfa çiziliyor mu, arka plandan dönünce yaşıyor mu?

kullanım: ios-sim-check.py <App.app> <ekran görüntüsü klasörü> "iPhone 18 Pro Max" "iPad Pro 13" ...
Ana sayfanın geldiği, ekran görüntüsündeki büyük yeşil "Play / Oyna" düğmesinden anlaşılır (ek paket gerekmez, BMP okunur).
İlk iki cihaz şarttır; ötekiler süre kalırsa denenir, kalmazsa "denenmedi" diye yazılır. Betik SURE saniyeyi (varsayılan 1200) aşamaz.
Uygulamadan önce simülatörün kendi ekranı da çekilir: o da gelmiyorsa sorun uygulamada değil makinededir.
"""
import json, os, re, signal, struct, subprocess, sys, tempfile, threading, time

APP, OUT, ADLAR = sys.argv[1], sys.argv[2], sys.argv[3:]
BAS, SURE = time.time(), int(os.environ.get('SURE', '1200'))
PKG = 'com.niniingilizce.app'
os.makedirs(OUT, exist_ok=True)
hata = 0

def komut(a, ms, kontrol=True):
    """Komutu çalıştırır; süre dolunca bütün grubu öldürür ve beklemeden döner (takılan simctl betiği kilitlemesin)."""
    t = time.time()
    with tempfile.TemporaryFile() as c, tempfile.TemporaryFile() as h:
        p = subprocess.Popen(a, stdin=subprocess.DEVNULL, stdout=c, stderr=h, start_new_session=True)
        try: kod = p.wait(ms)
        except subprocess.TimeoutExpired:
            try: os.killpg(p.pid, signal.SIGKILL)
            except OSError: pass
            kod = None
        c.seek(0); h.seek(0); cikti, hatasi = c.read().decode('utf-8', 'replace'), h.read().decode('utf-8', 'replace')
    gecen = time.time() - t
    if gecen > 5 or kod: print(f'  {gecen:5.0f} sn · {" ".join(a[2:5])[:90]} · {"SÜRE DOLDU" if kod is None else kod}', flush=True)
    if kod is None: raise OSError(f'{" ".join(a[2:4])}: {ms} saniyede bitmedi')
    if kod and kontrol: raise OSError(f'{" ".join(a[2:4])}: hata {kod} {hatasi[:200]}')
    return cikti

def sim(*a, ms=120, kontrol=True):
    return komut(['xcrun', 'simctl', *a], ms, kontrol)

def makine(ne):
    # makine ne durumda? (yük, bellek, en çok çalışan işler): takılırsa nedeni kayıtta görünsün
    print(f'· {time.time() - BAS:4.0f}. sn · {ne} · yük {os.getloadavg()[0]:.1f}', flush=True)
    try:
        b = [x for x in komut(['top', '-l', '1', '-n', '0'], 60, False).splitlines() if x.startswith(('Processes', 'CPU usage', 'PhysMem', 'VM:'))]
        b += [komut(['sysctl', 'vm.swapusage'], 30, False).strip()]
        for x in komut(['ps', '-Aro', 'pcpu,rss,comm'], 60, False).splitlines()[1:9]:
            c, r, yol = x.split(None, 2); b.append(f'%{c} · {int(r) // 1024} MB · {yol.rsplit("/", 1)[-1][:70]}')
        print('   ' + '\n   '.join(b), flush=True)
    except (OSError, ValueError) as e: print('  ', e, flush=True)

def durul(ne, sure):
    """Simülatör ilk açılışta arka planda çok iş yapıyor: işlemci biraz boşalana kadar bekler (en çok `sure` saniye)."""
    son, bos = time.time() + sure, 0
    while time.time() < son:
        try: b = re.findall(r'([\d.]+)% idle', komut(['top', '-l', '2', '-s', '3', '-n', '0'], 60, False)); bos = float(b[-1]) if b else 100
        except OSError: bos = 0
        if bos > 30: break
        time.sleep(8)
    makine(f'{ne} (boşta %{bos:.0f})')

def nerede():
    # ekran gelmedi: uygulamanın süreçleri o anda ne yapıyordu?
    for ad in ('App.app/App', 'com.apple.WebKit.WebContent', 'com.apple.WebKit.GPU'):
        try:
            for pid in komut(['pgrep', '-f', ad], 30, False).split()[:1]:
                c = komut(['sample', pid, '1', '-mayDie'], 90, False); k = c.find('Call graph:')
                print(f'--- {ad} ({pid})\n' + '\n'.join(x[:170] for x in c[k:].splitlines()[:40]), flush=True)
        except OSError as e: print('  ', ad, e, flush=True)

def kapat():
    # simülatörler açık kalırsa makine işin geri kalanında (kayıt yükleme) sürünüyor
    for a in (['xcrun', 'simctl', 'shutdown', 'all'], ['pkill', '-9', '-f', 'CoreSimulator'], ['pkill', '-9', '-x', 'Simulator']):
        try: komut(a, 60, False)
        except OSError as e: print('  ', e, flush=True)

def nobetci():
    time.sleep(max(1, SURE - (time.time() - BAS)))
    print(f'::error title=iOS::✗ denetim {SURE} saniyede bitmedi', flush=True); kapat(); os._exit(1)
threading.Thread(target=nobetci, daemon=True).start()

def yaz(iyi, metin):
    global hata
    hata += 0 if iyi else 1
    print(f"::{'notice' if iyi else 'error'} title=iOS::{'✓' if iyi else '✗'} {metin}", flush=True)

def bul(ad):
    """Adı uyan simülatörler; önce kurulu Xcode'un tanıdığı en yeni iOS (daha yenisinin ilk açılışı çok uzun sürebiliyor)."""
    s = []
    for calisma, dd in json.loads(sim('list', 'devices', 'available', '-j', ms=300))['devices'].items():
        m = re.search(r'iOS-(\d+)-(\d+)', calisma)
        s += [((int(m[1]), int(m[2])), d['udid'], d['name']) for d in dd if m and d['name'].startswith(ad)]
    return sorted(s, key=lambda d: (d[0] <= SDK, d[0]), reverse=True)

def ekran(u, dosya):
    """Ekran görüntüsünü alır; (yeşil düğmenin yeri %, renk sayısı) döndürür."""
    bmp, png = (os.path.join(OUT, dosya + x) for x in ('.bmp', '.png'))
    sim('io', u, 'screenshot', png, ms=300); komut(['sips', '-s', 'format', 'bmp', png, '--out', bmp], 60)
    b = open(bmp, 'rb').read(); os.unlink(bmp)
    bas, = struct.unpack_from('<I', b, 10); w, h = struct.unpack_from('<ii', b, 18); bpp, = struct.unpack_from('<H', b, 28)
    ters, h, adim, sat = h > 0, abs(h), bpp // 8, (w * bpp + 31) // 32 * 4
    renk, satirlar, xs = set(), [], []
    for y in range(0, h, 4):
        o, yesil = bas + (h - 1 - y if ters else y) * sat, []
        for x in range(0, w, 4):
            m, g, r = b[o + x * adim], b[o + x * adim + 1], b[o + x * adim + 2]
            renk.add((r >> 3, g >> 3, m >> 3))
            if g > 130 and g - r > 45 and g - m > 25: yesil.append(x)
        if len(yesil) * 4 > w * .3: satirlar.append(y); xs += [yesil[0], yesil[-1]]
    yer = tuple(round(100 * v) for v in (min(xs) / w, max(xs) / w, satirlar[0] / h, satirlar[-1] / h)) if satirlar else None
    return yer, len(renk), (w, h)

def yasiyor(u, pid):
    m = re.search(r'^(\d+)\s.*UIKitApplication:' + re.escape(PKG), sim('spawn', u, 'launchctl', 'list'), re.M)
    return bool(m) and m[1] == pid

def bekle(u, dosya, sure):
    son = time.time() + sure
    while True:
        s = ekran(u, dosya)
        if s[0] or time.time() > son: return s
        time.sleep(4)

def ayni(a, b):
    # düğme nefes alır gibi hafifçe büyüyüp küçülür: iki puana kadar fark aynı yer sayılır
    return a == b or bool(a and b and max(abs(x - y) for x, y in zip(a, b)) <= 2)

def ac(u):
    m = re.search(r': (\d+)', sim('launch', u, PKG, '-CapacitorStorage.bubu-ci', '1'))      # test cihazı: isimsiz sayaçlar gönderilmez
    return m[1] if m else ''

SDK = tuple(int(x) for x in (komut(['xcrun', '--sdk', 'iphonesimulator', '--show-sdk-version'], 120).strip().split('.') + ['0'])[:2])
print('simülatör SDK', SDK, flush=True); makine('başlangıç')
denenen = 0
for sira, ad in enumerate(ADLAR):
    if sira > 1 and time.time() - BAS > SURE * .6:
        print(f'::notice title=iOS::süre kalmadı, denenmedi: {", ".join(ADLAR[sira:])}', flush=True); break
    adaylar = bul(ad)
    if not adaylar: print(f'simülatör yok: {ad}'); continue
    (a, k), u, tam = adaylar[0]; kim = f'{tam}, iOS {a}.{k}'; ek = re.sub(r'\W+', '-', kim).strip('-')
    try:
        sim('boot', u, ms=240); sim('bootstatus', u, '-b', ms=420); durul(kim + ' açıldı', 240)
        t = time.time(); ekran(u, ek + '-bos'); print(f'  uygulamasız ekran {time.time() - t:.0f} sn', flush=True)
        sim('install', u, APP, ms=300); pid = ac(u); denenen += 1; time.sleep(20); durul(kim + ' uygulama açık', 60)
        yer, renk, boy = bekle(u, ek, 90)
        yaz(bool(yer) and renk > 300 and yasiyor(u, pid), f'{kim}: ana sayfa {"açıldı" if yer else "GÖRÜNMEDİ"} · yeşil düğme yatay %{yer[0]}–{yer[1]}, dikey %{yer[2]}–{yer[3]}' if yer else f'{kim}: ana sayfa görünmedi, {renk} renk, süreç {"yaşıyor" if yasiyor(u, pid) else "kapandı"}')
        sim('launch', u, 'com.apple.Preferences'); time.sleep(6)
        pid2 = ac(u); time.sleep(4); yer2, renk2, _ = bekle(u, ek + '-donus', 30)
        yaz(pid2 == pid and ayni(yer, yer2) and yasiyor(u, pid), f'{kim}: arka plandan dönüş · süreç {"aynı" if pid2 == pid else "YENİDEN BAŞLADI"}, düğme {"aynı yerde" if ayni(yer, yer2) else f"{yer} → {yer2}"} · ekran {boy[0]}×{boy[1]}, {renk} renk')
    except (OSError, struct.error) as e:
        yaz(False, f'{kim}: {e}'.replace('\n', ' ')); makine('takıldı'); nerede()
    finally:
        try: sim('shutdown', u, kontrol=False)
        except OSError as e: print('  kapanmadı:', e)
D = os.path.expanduser('~/Library/Logs/DiagnosticReports')
cokme = [f for f in (os.listdir(D) if os.path.isdir(D) else []) if f.startswith('App-')]
yaz(not cokme, f'çökme kaydı: {len(cokme)}')
if not denenen: yaz(False, 'hiçbir simülatörde denenemedi')
makine('bitti'); kapat(); sys.stdout.flush(); os._exit(1 if hata else 0)      # takılı kalmış bir simctl çıkışı bekletmesin

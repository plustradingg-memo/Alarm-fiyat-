#!/usr/bin/env python3
"""iPhone/iPad simülatör denetimi: uygulama açılıyor mu, ilk ekran (kullanıcı adı) çiziliyor mu, arka plandan dönünce yaşıyor mu?

kullanım: ios-sim-check.py <App.app> <ekran görüntüsü klasörü> "iPhone 17e|iPhone 17" "iPad mini|iPad" ...
("a|b": a yoksa b)
Ana sayfanın geldiği, ekran görüntüsündeki büyük yeşil düğmeden anlaşılır (yeni kurulumda kullanıcı adı ekranının "Tamam" düğmesi, sonra "Play / Oyna") (ek paket gerekmez, BMP okunur).
İlk iki cihaz şarttır; ötekiler süre kalırsa denenir, kalmazsa "denenmedi" diye yazılır. Betik SURE saniyeyi (varsayılan 1200) aşamaz.
GitHub'ın Mac'i küçük (3 çekirdek, 7 GB): simülatörün uygulamayla ilgisiz arka plan işleri (Siri, Sağlık, araç takımları, kayıt yayını…) kapalı başlatılır.
Xcode 27'li GitHub makinesinde 16.12.2026'dan beri açık simülatör makineyi 400+ yükte kilitliyor (actions/runner-images 15553):
bu yüzden orada, uygulamayla ilgisiz süreçler denetim sürerken duraklatılır (`sustur`). Uygulama, sayfa ve ekran süreçlerine dokunulmaz.
Uygulamadan önce simülatörün kendi ekranı da çekilir: o da gelmiyorsa sorun uygulamada değil makinededir.
IOS_SURUM=16.2 → yalnızca o (eski) iOS sürümünde dener, cihazı kendisi oluşturur (sürüm makineye önceden kurulmuş olmalı: bubu-ios-eski.yml).
GEZ=1 → ilk ekran denetimlerinden sonra uygulamayı yeniden açıp bütün sayfaları ve bütün durakları da gezer (cihaz başına 8–10 dakika).
"""
import glob, json, os, plistlib, re, signal, struct, subprocess, sys, tempfile, threading, time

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
        try: b = komut(['iostat', '-n', '0', '-c', '2', '-w', '4'], 60, False).split('\n'); bos = float([x for x in b if x.strip()][-1].split()[2])
        except (OSError, ValueError, IndexError): bos = 0
        if bos > 30: break
        time.sleep(12)
    makine(f'{ne} (boşta %{bos:.0f})')

def nerede(adlar=('App.app/App', 'com.apple.WebKit.WebContent', 'com.apple.WebKit.GPU'), satir=40):
    # ekran gelmedi: uygulamanın süreçleri o anda ne yapıyordu?
    for ad in adlar:
        try:
            for pid in komut(['pgrep', '-f', ad], 30, False).split()[:1]:
                c = komut(['sample', pid, '1', '-mayDie'], 90, False); k = c.find('Call graph:')
                print(f'--- {ad} ({pid})\n' + '\n'.join(x[:170] for x in c[k:].splitlines()[:satir]), flush=True)
        except OSError as e: print('  ', ad, e, flush=True)

# simülatörde uygulamanın açılmasıyla ilgisi olmayan servisler (çökme kaydı, SpringBoard, WebKit, yazı tipi ve kurulum servislerine dokunulmaz)
GEREKSIZ = re.compile(r'com\.apple\.(diagnosticd|chronod|health\w*|triald.*|assistant\w*|siri.*|suggestd|spotlightknowledged.*|corespotlight.*|photoanalysisd|mediaanalysisd.*|'
    r'apsd|ams\w*|itunesstored|itunescloudd|intelligence.*|knowledgeconstructiond|routined|calaccessd|dataaccess.*|AddressBook.*|newsd|weatherd|homed|financed|passd|gamed|'
    r'navd|Maps.*|parsec.*|nanoregistry.*|remindd|ScreenTime.*|UsageTracking.*|voiceshortcuts?.*|shortcuts.*|generativeexperiences.*|modelcatalog.*|modelmanager.*|proactive.*|duetexpertd|'
    r'cloudd|bird|icloud.*|appintents.*|tipsd|podcasts.*|BTServer.*|bluetoothd)', re.I)

def servisler(calisma):
    ad = [r for r in json.loads(sim('list', 'runtimes', '-j', ms=300))['runtimes'] if r['identifier'] == calisma]
    kok, e = (ad[0].get('runtimeRoot') or ad[0].get('bundlePath', '') + '/Contents/Resources/RuntimeRoot') if ad else '', set()
    for f in glob.glob(kok + '/System/Library/LaunchDaemons/*.plist') + glob.glob(kok + '/System/Library/LaunchAgents/*.plist'):
        try: ad = plistlib.load(open(f, 'rb')).get('Label', '')
        except Exception: continue
        if GEREKSIZ.match(ad): e.add(ad)
    return sorted(e)

def baslat(u, calisma):
    """Simülatörü gereksiz servisler kapalı başlatır; bu Xcode seçeneği tanımıyorsa ya da öyle açılmıyorsa olduğu gibi açar."""
    yardim = komut(['bash', '-c', 'xcrun simctl help boot 2>&1'], 120, False); secenek = re.search(r'--disabled-?job', yardim, re.I); k = servisler(calisma)
    print(f'  kapatılan servis: {len(k) if secenek else "yok (seçenek bulunamadı)"} · ' + ' '.join(x.replace('com.apple.', '') for x in k)[:1500], flush=True)
    if not secenek: print(yardim[:1500], flush=True)
    try: sim('boot', u, *([f'{secenek[0]}={x}' for x in k] if secenek else []), ms=240); sim('bootstatus', u, '-b', ms=360)
    except OSError as e:
        print('   hafif açılmadı, olduğu gibi deneniyor:', e, flush=True)
        sim('shutdown', u, kontrol=False); sim('boot', u, ms=240); sim('bootstatus', u, '-b', ms=420)
        secenek = None
    if not secenek:      # açıldıktan sonra kapat: en ağır üçü
        for x in ('diagnosticd', 'chronod', 'healthd'):
            try: sim('spawn', u, 'launchctl', 'disable', f'system/com.apple.{x}', kontrol=False); komut(['pkill', '-9', '-f', f'RuntimeRoot/.*/{x}$'], 60, False)
            except OSError as e: print('  ', e, flush=True)

# --- yalnızca GitHub'ın geçici Mac'inde: ilgisiz süreçleri duraklat ---
CI = os.environ.get('GITHUB_ACTIONS') == 'true'
EVRE = 0            # 0: yalnızca Mac'in kendi işleri · 1: simülatör açıldı, oradaki gürültücüler de
GORULEN, YAZILAN, ONDE = {}, set(), set()
# Mac'in kendi arka plan işleri (çökme kaydı tutan ReportCrash'a dokunulmaz: denetim ona bakıyor)
# mds (Spotlight) durdurulmaz: CoreSimulator ekran görüntüsünde ve kurulumda "CSBackupSetItemExcluded" ile onu bekleyip takılıyor
MAC_SUS = re.compile(r'(spindump|searchd|Spotlight|siri\w*|Siri AI|assistant\w*|BackgroundShortcutRunner|warmd|SetStoreUpdateService|triald\w*|ams\w+|'
    r'photo\w+d|mediaanalysisd.*|suggestd|duetexpertd|parsec.*|knowledgeconstructiond|intelligence\w+|generativeexperiences\w*|modelcatalog\w*|routined|chronod|weatherd|newsd|'
    r'findmylocateagent|ScreenSharingSubscriber|softwareupdated|ScreenTimeAgent|UsageTrackingAgent|tipsd|homed|cloudd|bird)', re.I)
# diagnosticd durdurulmaz: kayıt gönderen her süreç (ekran, kurulum) onu bekleyip takılıyor
SIM_SUS = re.compile(MAC_SUS.pattern + r'|(health\w*|spotlightknowledged.*|corespotlightd|dasd|biome\w*|itunes\w*|geod|navd|passd|remindd|calaccessd|dataaccessd|gamed|financed|nanoregistry\w*|proactive\w*)', re.I)
# duraklatma simülatörü takarsa sırayla serbest bırakılanlar: önce Mac'in işleri (28.12.2026: altı takılmanın altısı da ancak onlar yürüyünce açıldı), sonra simülatörünkiler
GEVSET = [(False, '.*'), (True, '.*')]
SERBEST = []
ONCELIK = re.compile(r'(App|com\.apple\.WebKit.*|SpringBoard|backboardd|SimRenderServer|SimMetalHost|com\.apple\.CoreSimulator\.CoreSimulatorService|simdiskimaged|runningboardd|launchd_sim)')

def surecler():
    e = []
    for x in komut(['ps', '-Axww', '-o', 'pid=,stat=,time=,comm='], 120, False).splitlines():
        p = x.split(None, 3)
        try: e.append((int(p[0]), p[1], sum(float(v) * 60 ** i for i, v in enumerate(reversed(p[2].split(':')))), p[3].rsplit('/', 1)[-1], 'RuntimeRoot/' in p[3]))
        except (ValueError, IndexError): pass
    return e

def sustur():
    while True:
        try:
            mac, sim_, one = [], [], []
            for pid, durum, sn, ad, simde in surecler():
                GORULEN.setdefault((simde, ad), {})[pid] = sn
                if ONCELIK.fullmatch(ad) and pid not in ONDE: one.append(str(pid)); ONDE.add(pid)
                if durum.startswith('T'): continue
                if any(k == simde and r.fullmatch(ad) for k, r in SERBEST): continue
                if simde and EVRE == 1 and SIM_SUS.fullmatch(ad): sim_.append((pid, ad))
                elif not simde and MAC_SUS.fullmatch(ad): mac.append((pid, ad))
            for pid, _ in sim_:
                try: os.kill(pid, signal.SIGSTOP)
                except OSError: pass
            if mac: komut(['sudo', '-n', 'kill', '-STOP', *(str(p) for p, _ in mac)], 60, False)
            if one: komut(['sudo', '-n', 'renice', '-n', '-10', '-p', *one], 60, False)
            yeni = {('sim ' if k else 'mac ') + ad for k, l in ((1, sim_), (0, mac)) for _, ad in l} - YAZILAN
            if yeni: YAZILAN.update(yeni); print(f'  {time.time() - BAS:4.0f}. sn · duraklatıldı ({len(sim_) + len(mac)}): ' + ', '.join(sorted(yeni))[:1500], flush=True)
        except OSError as e: print('   susturma:', e, flush=True)
        time.sleep(5)

def surdur(simde_, kalip):
    # duraklatılmış süreçleri yeniden yürütür
    if not CI: return
    time.sleep(1)
    try:
        p = [str(pid) for pid, durum, _, ad, simde in surecler() if simde == simde_ and durum.startswith('T') and re.fullmatch(kalip, ad)]
        if p: komut([*([] if simde_ else ['sudo', '-n']), 'kill', '-CONT', *p], 60, False)
        print(f'  {time.time() - BAS:4.0f}. sn · yeniden yürüyen: {len(p)}', flush=True)
    except OSError as e: print('   sürdürme:', e, flush=True)

def evre(n):
    global EVRE
    geri, EVRE = n < EVRE, n
    if geri: surdur(True, '.*')

def zorla(ne, is_):
    """İşi yapar; duraklatılan bir süreç yüzünden takılırsa duraklatmayı adım adım gevşetip yeniden dener."""
    while True:
        try: return is_(90 if CI and GEVSET else 600)
        except OSError as e:
            if not CI or not GEVSET: raise
            print(f'   {ne} takıldı: {e}', flush=True)
            simde, kalip = GEVSET.pop(0); SERBEST.append((simde, re.compile(kalip)))
            print(f"   serbest: {'simülatör' if simde else 'Mac'} · {kalip}", flush=True); surdur(simde, kalip)

def agirlar():
    # en çok işlemci harcayanlar; "×" sürecin kaç kez yeniden doğduğu (çöküp duran servis buradan görülür)
    t = sorted(((sum(p.values()), len(p), ('sim ' if k[0] else 'mac ') + k[1]) for k, p in GORULEN.items()), reverse=True)
    if t: print('  en çok çalışanlar: ' + ' · '.join(f'{ad} {sn:.0f} sn' + (f' ×{n}' if n > 1 else '') for sn, n, ad in t[:30]), flush=True)
    t = sorted(((n, ad) for sn, n, ad in t if n > 5), reverse=True)
    if t: print('  yeniden doğanlar: ' + ' · '.join(f'{ad} ×{n}' for n, ad in t[:20]), flush=True)

def makineyi_hafiflet():
    if not CI: return
    for a in (['sudo', '-n', 'mdutil', '-a', '-i', 'off'], ['sudo', '-n', 'renice', '-n', '-10', '-p', str(os.getpid())]):
        try: komut(a, 60, False)
        except OSError as e: print('  ', e, flush=True)
    threading.Thread(target=sustur, daemon=True).start()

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

ISTENEN = os.environ.get('IOS_SURUM', '').strip()      # örn. "15" ya da "16.2": yalnızca bu (eski) iOS sürümünde dene

def eski_cihaz(adlar):
    """İstenen eski iOS için cihaz yoksa oluşturur (hazır cihazlar yalnızca makinenin kendi sürümleri için gelir)."""
    kalip = 'iOS-' + ISTENEN.replace('.', '-')
    uyan = [r for r in json.loads(sim('list', 'runtimes', '-j', ms=300))['runtimes'] if r.get('isAvailable', True) and (r['identifier'].split('SimRuntime.')[-1] + '-').startswith(kalip + '-')]
    if not uyan: print(f'  iOS {ISTENEN} simülatör sürümü kurulu değil', flush=True); return
    calisma = sorted(uyan, key=lambda r: [int(x) for x in re.findall(r'\d+', r['version'])])[0]['identifier']
    turler = json.loads(sim('list', 'devicetypes', '-j', ms=300))['devicetypes']
    for ad in adlar.split('|'):
        for tur in turler:
            if tur['name'] == ad:
                try: print(f"  cihaz oluşturuldu: {ad}, {calisma.split('.')[-1]} · {sim('create', ad, tur['identifier'], calisma, ms=300).strip()}", flush=True); return
                except OSError as e: print(f'  oluşturulamadı: {ad} · {str(e)[:200]}', flush=True)

def bul(adlar):
    """Adı uyan simülatör; önce kurulu Xcode'un tanıdığı en yeni iOS (daha yenisinin ilk açılışı çok uzun sürebiliyor)."""
    if ISTENEN: eski_cihaz(adlar)
    hepsi = json.loads(sim('list', 'devices', 'available', '-j', ms=300))['devices'].items()
    if ISTENEN: hepsi = [(c, dd) for c, dd in hepsi if (c.split('SimRuntime.')[-1] + '-').startswith('iOS-' + ISTENEN.replace('.', '-') + '-')]
    for ad in adlar.split('|'):
        s = []
        for calisma, dd in hepsi:
            m = re.search(r'iOS-(\d+)-(\d+)', calisma)
            s += [((int(m[1]), int(m[2])), d['udid'], d['name'], calisma) for d in dd if m and d['name'].startswith(ad)]
        if s: return sorted(s, key=lambda d: (d[0] <= SDK, d[0], d[2] == ad), reverse=True)[0]

def ekran(u, dosya):
    """Ekran görüntüsünü alır; (yeşil düğmenin yeri %, renk sayısı) döndürür."""
    bmp, png = (os.path.join(OUT, dosya + x) for x in ('.bmp', '.png'))
    zorla('ekran', lambda ms: sim('io', u, 'screenshot', png, ms=ms)); komut(['sips', '-s', 'format', 'bmp', png, '--out', bmp], 60)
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
        if len(yesil) * 4 > w * .12: satirlar.append(y); xs += [yesil[0], yesil[-1]]
    yer = tuple(round(100 * v) for v in (min(xs) / w, max(xs) / w, satirlar[0] / h, satirlar[-1] / h)) if satirlar else None
    return yer, len(renk), (w, h)

def yasiyor(pid):
    # simülatördeki süreçler Mac'in de süreçleridir: simctl'e sormadan (yavaş) doğrudan bakılır
    return bool(pid) and '/App.app/App' in komut(['ps', '-p', pid, '-o', 'comm='], 60, False)

def web_yasiyor():
    return bool(komut(['pgrep', '-f', 'com.apple.WebKit.WebContent'], 60, False).strip())

def kayitlar(u):
    # sayfanın telefona yazdığı kayıtların adları: varsa oyunun kodu ve telefon köprüsü gerçekten çalışmış demektir
    e = set()
    for f in glob.glob(os.path.expanduser(f'~/Library/Developer/CoreSimulator/Devices/{u}/data/Containers/Data/Application/*/Library/Preferences/{PKG}.plist')):
        try: e |= set(plistlib.load(open(f, 'rb')))
        except Exception: pass
    return sorted(e)

# Ses denetimi (31.12.2026: iPhone'da hiç ses yoktu; iPhone kabuğu .mp3 dosyasını durum kodu olmadan (0) veriyor, oyun da onu bozuk sayıyordu).
# Yalnızca simülatördeki kopyaya küçük bir betik eklenir: ilk ekranda "yeniden dinle" düğmesine basar, ses yolundaki dalgayı ölçer, sonucu telefona yazar.
SES_JS = """<script>(function(){
  var O = { tepe: 0, hata: [] }, an = null, cx = null, t0 = 0, z = new Float32Array(1024), eski = AudioNode.prototype.connect;
  window.addEventListener('error', function(e){ O.hata.push(String(e.message || e).slice(0, 120) + (e.lineno ? ' @' + e.lineno + ':' + e.colno : '')); });
  window.addEventListener('unhandledrejection', function(e){ O.hata.push('söz: ' + String((e.reason && e.reason.message) || e.reason).slice(0, 120)); });
  AudioNode.prototype.connect = function(d){ if (d instanceof AnalyserNode && an !== d){ an = d; cx = d.context; t0 = cx.currentTime; } return eski.apply(this, arguments); };
  setInterval(function(){ if (!an) return; an.getFloatTimeDomainData(z); for (var i = 0; i < z.length; i++) O.tepe = Math.max(O.tepe, Math.abs(z[i])); }, 30);
  var bekle = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };
  var yaz = function(){ try { O.tepe = +O.tepe.toFixed(3); window.Capacitor.Plugins.Preferences.set({ key: 'ses-olcum', value: JSON.stringify(O) }); } catch (e) {} };
  // Gezinti (uygulama "-CapacitorStorage.gez 1" ile açılınca): bütün sayfalar ve bütün duraklar sırayla açılır, her durakta
  // "ileri" düğmesine basılır ve bölüm sonu ekranı da açılır. Her ekranda sayfa hatası, yatay taşma, boş ekran ve yüklenmeyen
  // resim aranır. Eski iOS'un tarayıcı motorunda yalnızca belli bir etkinlikte çıkan hatayı yakalamak içindir.
  var gezinti = async function(){
    var PARCA = ['ana sayfa', 'bölüm 2', 'konu greetings', 'konu adventure', 'konu read1'];
    var B = window.__bubu, t1 = Date.now(), G = { n: 0, son: '', bitti: 0, sure: 0, say: { hata: 0, tasma: 0, bos: 0, resim: 0 }, hata: [], tasma: [], bos: [], resim: [], boy: {}, parca: {}, en: innerWidth };
    var yazG = function(){ try { G.sure = Math.round((Date.now() - t1) / 1000); window.Capacitor.Plugins.Preferences.set({ key: 'gez-olcum', value: JSON.stringify(G) }); } catch (e) {} };
    var not = function(tur, s){ G.say[tur]++; if (G[tur].length < 25) G[tur].push(s); };
    // Gözcü: gezinti boyunca HER KAREDE yana taşmaya bakar; bak() son ölçümden beri görülen en büyüğünü alır. Tek anlık ölçüm,
    // birkaç saniyede bir atan bir halkayı ya da kısa bir geçişi ancak denk gelirse yakalar (ana sayfadaki "oyna" halkası iPad
    // iOS 15.5'te dört denemede bir kez yakalanmıştı). Sayfa küçültülüp sığdırılsa da (innerWidth büyür) yakalansın diye iki ölçünün büyüğü.
    var enTas = 0, tasOlc = function(){ var de = document.documentElement; return Math.max(de.scrollWidth - de.clientWidth, de.scrollWidth - innerWidth); };
    var gozcu = function(){ var w = tasOlc(); if (w > enTas) enTas = w; if (!G.bitti) requestAnimationFrame(gozcu); }; requestAnimationFrame(gozcu);
    var bak = async function(ad, ms, olc){
      await bekle(ms);
      O.hata.splice(0).forEach(function(h){ not('hata', ad + ': ' + h); });
      // yana taşma: bu ekran açıldığından beri herhangi bir karede görülen en büyüğü (gözcü) ile şu anki
      var w = Math.max(enTas, tasOlc()); enTas = 0; if (w > 1) not('tasma', ad + ' ' + w + 'px');
      var app = document.getElementById('app'); if (!app || !app.firstElementChild || app.getBoundingClientRect().height < 40) not('bos', ad);
      var kr = [].filter.call(document.images, function(i){ return i.complete && !i.naturalWidth; }).length; if (kr) not('resim', ad + ' ×' + kr);
      // Nini'nin gövdesi genişliğini yalnızca en-boy oranından alır: eski tarayıcı motoru bunu çözemezse Nini görünmez
      // yerleşim ölçüsü (dönüşümsüz) okunur: hikâyede sayfa çevrilirken eski yaprak yan döner, çizilen genişlik bir an 1 piksele iner
      var nEn = 0, nKotu = ''; [].forEach.call(document.querySelectorAll('.wcn .w-b'), function(ng){ if (!ng.offsetParent) return; var nw = ng.offsetWidth, nh = ng.offsetHeight; nEn = Math.max(nEn, nw); if (nw < 2 || nh < 2) nKotu = nw + '×' + nh; });      // küçük resimlerdeki minik Nini 11 piksel olabilir; aranan, hiç çizilmemiş olanı
      if (nKotu) not('bos', ad + ': Nini görünmüyor ' + nKotu);
      // sayfa boyu ve en büyük Nini: aynı cihazda iOS sürümleri arasında karşılaştırılır (sessizce yok sayılan bir stil kuralı bunları değiştirir)
      if (olc && app) G.boy[ad] = Math.round(app.scrollHeight) + '/' + nEn;
      // birkaç sayfanın parça boyları: sürümler arasında sayfa boyu ayrışırsa hangi parçadan geldiği buradan okunur
      if (olc && app && PARCA.indexOf(ad) >= 0) G.parca[ad] = [].filter.call(app.querySelectorAll(':scope > * > *, :scope > * > * > *, :scope > * > * > * > *'), function(e){ return !e.ownerSVGElement; }).slice(0, 150).map(function(e){      // çizimlerin iç parçaları alınmaz
        var c = e.className && e.className.baseVal != null ? e.className.baseVal : e.className; return (e.tagName.toLowerCase() + '.' + String(c || '').trim().split(' ').join('.')).slice(0, 26) + ' ' + Math.round(e.getBoundingClientRect().height); });
      G.n++; G.son = ad;
    };
    var git = async function(ad, v, k, ms, olc){ try { B.go(v, k); } catch (e) { O.hata.push('go: ' + String((e && e.message) || e).slice(0, 100)); } await bak(ad, ms || 600, olc); };
    try {
      window.__adsiz = true;                                    // ad ekranı araya girmesin
      ['pointerdown', 'pointerup'].forEach(function(a){ document.body.dispatchEvent(new PointerEvent(a, { bubbles: true })); });      // ilk dokunuş: ses yolu açılır, sözler çalar
      O.hata.splice(0).forEach(function(h){ not('hata', 'açılış: ' + h); });
      B.path.forEach(function(s){ B.markDone(s.id); });        // bütün duraklar açık
      await git('ana sayfa', 'home', undefined, 3000, 1);      // "oyna" kartının halkası 2,4 saniyede bir atar: bir tam atış görülsün
      for (var s = 0; s < 5; s++) await git('bölüm ' + s, 'sec', s, 900, 1);
      for (var g = 0; g < B.groups.length; g++) await git('konu ' + B.groups[g].id, 'group', B.groups[g].id, 900, 1);
      var pk = [undefined, 'pop', 'pairs', 'miss', 'order', 'peek'];
      for (var p = 0; p < pk.length; p++) await git('park ' + (pk[p] || 'menü'), 'park', pk[p], 900, p === 0);
      await git('dostlar', 'pet', undefined, 900); await git('neler biliyor', 'knows', undefined, 900); await git('ana sayfa (dönüş)', 'home');
      yazG();
      for (var i = 0; i < B.path.length; i++){
        var ad = i + ' ' + B.path[i].id;
        B.finish = null;
        await git(ad, 'stop', i, 550, i % 16 === 0);
        var nb = document.querySelector('.next-btn:not([hidden])'); if (nb){ try { nb.click(); } catch (e) {} await bak(ad + ' (ileri)', 350); }
        if (B.finish){ try { B.finish(); } catch (e) { O.hata.push('bitiş: ' + String((e && e.message) || e).slice(0, 100)); } await bak(ad + ' (son)', 450); }
        if (i % 12 === 0) yazG();
      }
      await git('ana sayfa (son)', 'home');
    } catch (e) { not('hata', 'gezinti: ' + String((e && e.message) || e).slice(0, 120)); }
    G.bitti = 1; yazG();
  };
  setTimeout(async function(){
    try { if ((await window.Capacitor.Plugins.Preferences.get({ key: 'gez' })).value === '1'){ await gezinti(); return; } } catch (e) {}
    try {
      var B = window.__bubu, m = B.clip.man;
      O.dokunmadan = B.clip.said.length + (an ? 1 : 0);
      var r = await fetch('audio/us-core.mp3'); O.durum = r.status; O.ok = r.ok; O.boy = (await r.arrayBuffer()).byteLength;
      for (var k = 0; k < 3; k++){
        ['pointerdown', 'pointerup'].forEach(function(a){ document.body.dispatchEvent(new PointerEvent(a, { bubbles: true })); });
        var b = document.querySelector('.act-btn.replay') || document.querySelector('.owl-btn'); if (b) b.click(); await bekle(3500);
      }
      O.paket = Object.keys(B.clip.packs).join(','); O.efekt = !!B.fx.pack; O.soz = B.clip.said.slice(-1)[0] || ''; O.yol = cx ? cx.state : 'yok'; O.saat = cx ? cx.currentTime - t0 : 0;
      O.oturum = navigator.audioSession ? navigator.audioSession.type : 'yok';
      O.uyanik = false;
      try {
        const k = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.niniAwake;
        // yanıt yerel taraftan gelir; yavaş simülatörde gecikebilir: sabit süre yerine 8 saniyeye kadar beklenir
        const gor = async v => { for (let i = 0; i < 80 && window.__niniUyanik !== v; i++) await new Promise(r => setTimeout(r, 100)); return window.__niniUyanik === v; };
        if (k){ k.postMessage(true); const ac = await gor(true); k.postMessage(false); O.uyanik = (await gor(false)) && ac; O.kopru = 1; }
        // çalışma kâğıdını yazdırma köprüsü: false gönderilince pencere açılmaz, yalnızca yanıt gelir
        const y = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.niniPrint;
        if (y){ y.postMessage(false); for (let i = 0; i < 80 && window.__niniYazdir === undefined; i++) await new Promise(r => setTimeout(r, 100)); }
        O.yazdir = y ? (window.__niniYazdir === undefined ? 'yanıt yok' : 'var, yazdırma ' + (window.__niniYazdir ? 'açık' : 'kapalı')) : 'yok';
      } catch (e) { O.hata.push('uyanik: ' + e); }
      O.resim = [].filter.call(document.images, function(i){ return i.complete && !i.naturalWidth; }).length;
      O.yazi = document.fonts ? Array.from(document.fonts).filter(function(f){ return f.status === 'error'; }).length : -1;
      yaz();
      // her ses paketinden bir kayıt: dosya geliyor, boyutu dizinle aynı ve iPhone'un ses çözücüsü onu açıyor mu?
      var K = window.OfflineAudioContext || window.webkitOfflineAudioContext, oc = new K(1, 44100, 44100), ad = Object.keys(m.clips);
      O.paketSay = m.packs.length; O.coz = 0; O.bozuk = [];
      for (var p = 0; p < m.packs.length; p++){
        try {
          var e = null; for (var i = 0; i < ad.length; i++) if (m.clips[ad[i]][0] === p){ e = m.clips[ad[i]]; break; }
          if (!e){ O.coz++; continue; }
          var buf = await (await fetch('audio/us-' + m.packs[p] + '.mp3')).arrayBuffer();
          if (buf.byteLength !== m.sizes[p]){ O.bozuk.push(m.packs[p] + ': boy ' + buf.byteLength); continue; }
          var d = await new Promise(function(res, rej){ oc.decodeAudioData(buf.slice(e[1], e[1] + e[2]), res, rej); });
          if (d.duration > .15) O.coz++; else O.bozuk.push(m.packs[p] + ': kısa');
        } catch (er) { O.bozuk.push(m.packs[p] + ': ' + String((er && er.message) || er).slice(0, 50)); }
      }
    } catch (e) { O.hata.push('ölçüm: ' + e); }
    O.bitti = 1; yaz();
  }, 7000);
})();</script>"""

def ses_betigi():
    f = os.path.join(APP, 'public', 'index.html'); t = open(f, encoding='utf-8').read()
    if 'ses-olcum' not in t: open(f, 'w', encoding='utf-8').write(t.replace('<head>', '<head>' + SES_JS, 1) if '<head>' in t else SES_JS + t)

def olcum_oku(u, anahtar):
    o = None
    for f in glob.glob(os.path.expanduser(f'~/Library/Developer/CoreSimulator/Devices/{u}/data/Containers/Data/Application/*/Library/Preferences/{PKG}.plist')):
        try: v = plistlib.load(open(f, 'rb')).get('CapacitorStorage.' + anahtar)
        except Exception: v = None
        if v: o = json.loads(v)
    return o

def ses_sonucu(u, sure=300):
    son, o = time.time() + sure, None
    while time.time() < son:
        o = olcum_oku(u, 'ses-olcum') or o
        if o and o.get('bitti'): break
        time.sleep(5)
    return o

GEZ = os.environ.get('GEZ', '').strip() == '1'      # bütün sayfaları ve durakları da gez (uzun sürer: cihaz başına 8–10 dakika)

def gez_sonucu(u, sure=1500):
    """Gezintinin bitmesini bekler. İlerleme 5 dakika durursa ya da sayfa süreci kapanırsa beklemeyi bırakır."""
    bas, o, n, t = time.time(), None, -1, time.time()
    while time.time() - bas < sure:
        o = olcum_oku(u, 'gez-olcum') or o
        if o and o.get('bitti'): break
        if o and o.get('n') != n: n, t = o.get('n'), time.time()
        if time.time() - t > 300 or (time.time() - bas > 60 and not web_yasiyor()): break
        time.sleep(5)
    return o

def bekle(u, dosya, sure):
    son = time.time() + sure
    while True:
        s = ekran(u, dosya)
        if s[0] or time.time() > son: return s
        time.sleep(4)

def ayni(a, b):
    # düğme nefes alır gibi hafifçe büyüyüp küçülür: iki puana kadar fark aynı yer sayılır
    return a == b or bool(a and b and max(abs(x - y) for x, y in zip(a, b)) <= 2)

def ac(u, ms=120, ek=()):
    m = re.search(r': (\d+)', sim('launch', u, PKG, '-CapacitorStorage.bubu-ci', '1', *ek, ms=ms))      # test cihazı: isimsiz sayaçlar gönderilmez
    return m[1] if m else ''

SDK = tuple(int(x) for x in (komut(['xcrun', '--sdk', 'iphonesimulator', '--show-sdk-version'], 120).strip().split('.') + ['0'])[:2])
print('simülatör SDK', SDK, flush=True); makineyi_hafiflet(); makine('başlangıç')
denenen = 0; ses_betigi()
try: _g = plistlib.load(open(os.path.join(APP, 'PrivacyInfo.xcprivacy'), 'rb'))      # Apple'ın gizlilik dosyası pakete girmiş mi?
except Exception as e: _g = {'hata': str(e)[:120]}
yaz(_g.get('NSPrivacyTracking') is False and bool(_g.get('NSPrivacyAccessedAPITypes')) and bool(_g.get('NSPrivacyCollectedDataTypes')), 'pakette gizlilik dosyası (PrivacyInfo) var' + (' · ' + _g['hata'] if 'hata' in _g else ''))
for sira, ad in enumerate(ADLAR):
    if sira > 1 and time.time() - BAS > SURE * .6:
        print(f'::notice title=iOS::süre kalmadı, denenmedi: {", ".join(ADLAR[sira:])}', flush=True); break
    aday = bul(ad)
    if not aday: print(f'simülatör yok: {ad}'); continue
    (a, k), u, tam, calisma = aday; kim = f'{tam}, iOS {a}.{k}'; ek = re.sub(r'\W+', '-', kim).strip('-')
    try:
        evre(0); baslat(u, calisma); evre(1); durul(kim + ' açıldı', 240); agirlar()
        t = time.time(); ekran(u, ek + '-bos'); print(f'  uygulamasız ekran {time.time() - t:.0f} sn', flush=True)
        zorla('kurulum', lambda ms: sim('install', u, APP, ms=ms)); pid = zorla('açılış', lambda ms: ac(u, ms)); denenen += 1; time.sleep(20); durul(kim + ' uygulama açık', 120)
        yer, renk, boy = bekle(u, ek, 240)
        yaz(bool(yer) and renk > 300 and yasiyor(pid) and web_yasiyor(), f'{kim}: ilk ekran ' + (f'açıldı · yeşil düğme yatay %{yer[0]}–{yer[1]}, dikey %{yer[2]}–{yer[3]}' if yer else 'GÖRÜNMEDİ')
            + f' · {renk} renk · uygulama {"yaşıyor" if yasiyor(pid) else "KAPANDI"}, sayfa süreci {"yaşıyor" if web_yasiyor() else "KAPANDI"}')
        print('  telefona yazılan kayıtlar:', kayitlar(u), flush=True)
        o = ses_sonucu(u); print('  ses ölçümü:', json.dumps(o, ensure_ascii=False), flush=True)
        yaz(bool(o) and 'us-core' in o.get('paket', '') and o.get('efekt') is True, f'{kim}: ses kayıtları yükleniyor' + (f" · dosya durumu {o.get('durum')}, {o.get('boy', 0) // 1024} KB · yüklenen paket: {o.get('paket') or 'YOK'}, efektler {'var' if o.get('efekt') else 'YOK'}{' · ' + o['hata'] if o.get('hata') else ''}" if o else ' · ÖLÇÜM GELMEDİ'))
        if o and 'paketSay' in o: yaz(o.get('coz') == o['paketSay'] and not o.get('bozuk'), f"{kim}: {o.get('coz')}/{o['paketSay']} ses paketi iPhone'da açılıyor" + (f" · açılmayan: {'; '.join(o['bozuk'])[:400]}" if o.get('bozuk') else ''))
        elif o: yaz(False, f'{kim}: ses paketleri denenemedi (ölçüm yarıda kaldı)')
        if o: yaz(not o.get('hata') and not o.get('resim') and o.get('yazi', 0) <= 0, f"{kim}: sayfa hatası {len(o.get('hata') or [])}, yüklenmeyen resim {o.get('resim')}, yüklenmeyen yazı tipi {o.get('yazi')}" + (f" · {' | '.join(o['hata'])[:400]}" if o.get('hata') else ''))
        if o and 'uyanik' in o: yaz(o['uyanik'] is True, f"{kim}: uyku masalında ekranı açık tutma köprüsü " + ('çalışıyor' if o['uyanik'] else ('yanıt vermedi' if o.get('kopru') else 'yok')))
        if o and 'yazdir' in o: yaz(o['yazdir'].startswith('var'), f"{kim}: çalışma kâğıdını yazdırma köprüsü {o['yazdir']}")
        if o: yaz(o.get('dokunmadan') == 0, f"{kim}: ekrana dokunulmadan Nini konuşmuyor" + ('' if o.get('dokunmadan') == 0 else ' · KONUŞTU'))
        # Mac'te hoparlör olmayabilir: ses yolunun saati ilerlemiyorsa dalga ölçülemez, yalnızca yazılır
        if o and o.get('saat', 0) > .5: yaz(o['tepe'] > .02, f"{kim}: ses gerçekten çalıyor · dalga {o['tepe']}, ses yolu {o.get('yol')}, oturum {o.get('oturum')}, söz “{o.get('soz')}”")
        elif o: print(f"::notice title=iOS::dalga ölçülemedi: ses yolu {o.get('yol')}, saat +{o.get('saat', 0):.1f} sn, dalga {o['tepe']}", flush=True)
        sim('launch', u, 'com.apple.Preferences', ms=300); time.sleep(6)
        pid2 = ac(u, 300); time.sleep(4); yer2, renk2, _ = bekle(u, ek + '-donus', 60)
        yaz(pid2 == pid and ayni(yer, yer2) and yasiyor(pid), f'{kim}: arka plandan dönüş · süreç {"aynı" if pid2 == pid else "YENİDEN BAŞLADI"}, uygulama {"yaşıyor" if yasiyor(pid) else "KAPANDI"}, düğme {"aynı yerde" if ayni(yer, yer2) else f"{yer} → {yer2}"} · ekran {boy[0]}×{boy[1]}')
        if GEZ:
            # ayrı bir açılış: sayfa baştan yüklenir ve yalnızca gezinti çalışır (bkz. SES_JS → gezinti)
            sim('terminate', u, PKG, kontrol=False); time.sleep(3)
            pid3 = zorla('gezinti açılışı', lambda ms: ac(u, ms, ('-CapacitorStorage.gez', '1'))); time.sleep(10)
            g = gez_sonucu(u); print('  gezinti:', json.dumps(g, ensure_ascii=False), flush=True)
            s = (g or {}).get('say') or {}; canli = yasiyor(pid3) and web_yasiyor()
            ayr = ' · '.join(f"{ad}: {' | '.join(g[k][:4])}" for k, ad in (('hata', 'hata'), ('tasma', 'taşma'), ('bos', 'boş'), ('resim', 'resim')) if g and g.get(k))
            yaz(bool(g) and g.get('bitti') == 1 and not any(s.values()) and canli, f'{kim}: '
                + (f"{g.get('n')} ekran gezildi ({g.get('sure')} sn{'' if g.get('bitti') else ', YARIDA KALDI · son ekran: ' + str(g.get('son'))}) · sayfa hatası {s.get('hata')}, yatay taşma {s.get('tasma')}, boş ekran {s.get('bos')}, yüklenmeyen resim {s.get('resim')}" if g else 'gezinti sonucu okunamadı')
                + f" · uygulama {'yaşıyor' if canli else 'KAPANDI'}" + (f' · {ayr[:500]}' if ayr else ''))
    except (OSError, struct.error) as e:
        yaz(False, f'{kim}: {e}'.replace('\n', ' ')); makine('takıldı'); nerede()
    finally:
        agirlar(); evre(0)
        try: sim('shutdown', u, kontrol=False)
        except OSError as e: print('  kapanmadı:', e)
D = os.path.expanduser('~/Library/Logs/DiagnosticReports')
cokme = [f for f in (os.listdir(D) if os.path.isdir(D) else []) if f.startswith('App-')]
yaz(not cokme, f'çökme kaydı: {len(cokme)}')
say = {}
for f in (os.listdir(D) if os.path.isdir(D) else []): ad = re.split(r'[-_]20\d\d', f)[0]; say[ad] = say.get(ad, 0) + 1
print('  makinedeki bütün kayıtlar:', ' · '.join(f'{ad} ×{n}' for ad, n in sorted(say.items(), key=lambda x: -x[1])[:20]) or 'yok', flush=True)
if not denenen: yaz(False, 'hiçbir simülatörde denenemedi')
makine('bitti'); kapat(); sys.stdout.flush(); os._exit(1 if hata else 0)      # takılı kalmış bir simctl çıkışı bekletmesin

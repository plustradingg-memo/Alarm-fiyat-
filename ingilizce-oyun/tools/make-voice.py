#!/usr/bin/env python3
"""Nini ile İngilizce — doğal ses kliplerini üretir.

Uygulamanın söylediği her İngilizce cümleyi Kokoro-82M (Apache-2.0) sinir ağı sesiyle seslendirir ve
audio/ klasörüne paketler. Üretim tamamen bu bilgisayarda yapılır; oyun oynanırken hiçbir yere metin gitmez.

Kullanım:
  pip install kokoro-onnx onnxruntime numpy            (ffmpeg kurulu olmalı)
  pip install faster-whisper                           (isteğe bağlı: her klibi konuşma tanımayla denetler)
  # https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX adresinden:
  #   onnx/model.onnx, voices/af_heart.bin, voices/bf_emma.bin  ->  <model-klasörü>/
  node tools/dump-lines.mjs > lines.json
  python3 tools/make-voice.py lines.json <model-klasörü> audio/ [denetim-modeli-klasörü [hızlı-denetim-modeli-klasörü]]
  Üretim yarıda kesilirse aynı komut yeniden çalıştırılır: biten paketler yeniden kullanılır.
  Ortam değişkenleri: BUBU_REDO=1 (denetimi geçemeyenleri yeniden dene), BUBU_AUDIT=1 (hazır klipleri yeniden dinle).
                      BUBU_PHONES="<python> tools/phones.py <wav2vec2-model-klasörü>" (baykuşun adı "Nini" geçen kliplerde adın
                      "Nii-ni" okunduğunu ayrıca ses tanıyıcıyla denetle; model: facebook/wav2vec2-lv-60-espeak-cv-ft).
                      Bu verilince her klibin söyleyişi de denetlenir (tools/phonecheck.py): "Six" -> "zix" gibi ünsüz ve
                      vurgulu ünlü kaymaları tutmazsa sıradaki söyletme yolu denenir. Kapatmak için BUBU_PHONECHECK=0.
                      ONNX model (torch gerekmez): onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX.
                      BUBU_REDO_FILE=<json listesi>: listedeki cümleleri yeniden üret.

Çıktı (her aksan için): audio/us.json  = { packs: [...], sizes: [...], clips: { "metin": [paketNo, başlangıç, uzunluk, kazanç] } }
                        audio/us-<paket>.mp3 = art arda eklenmiş MP3 klipleri

Neden "üç kez söylet, ortadakini al": model çok kısa metinlerde ("two", "six") cümlenin başına ve sonuna
fazladan ses ekliyor (tanıma modeli "two"yu "it's you" diye duyuyordu). Aynı cümle üç kez art arda
söyletilince ortadaki söyleyişin başı ve sonu temiz çıkıyor; ortadaki, aradaki sessizliklerden kesilip alınır.
Denetim modeli verilirse her klip tanımadan geçirilir; metni tutmayanlar başka yöntemle yeniden denenir ve
en iyi sonuç seçilir. Tutmayanların listesi audio klasörünün yanına <aksan>-denetim.json olarak yazılır.
"""
import difflib, json, os, re, shlex, struct, subprocess, sys, time
import numpy as np
import onnxruntime as ort
from kokoro_onnx.tokenizer import Tokenizer

VOICES = {'us': ('af_heart', 'en-us'), 'uk': ('bf_emma', 'en-gb')}
# Çok kısa birkaç kelimede ("soup", "sick", "key") asıl ses, sondaki sessizden sonra fazladan bir ünlü ekliyor ("sup-ı").
# Hiçbir söyletme yolu denetimi geçmezse, son çare olarak asıl sese bu yakın ses az bir oranda karıştırılır (dosyası varsa).
BLEND = {'us': 'af_bella', 'uk': 'bf_alice'}
MIX = {}              # main() doldurur: {'styles': karıştırılacak sesin biçem tablosu}
# Uyku masalları: metni "~" ile başlayan satırlar yumuşak, fısıltıya yakın bir sesle ve daha yavaş okunur (dosyası varsa).
NIGHT_VOICE, NIGHT_MIX, NIGHT_SPEED = 'af_nicole', 0.7, 0.8
NIGHT = {'on': False, 'styles': None}
# Paketlere özgü hız: resimli kitaplar biraz daha yavaş okunur (4–5 yaş için tane tane).
PACK_SPEED = {'story': 0.84, 'story2': 0.84}
CUR = {'pack': 'core'}
# Karakter sesleri: hikâyelerde tırnak içindeki söz karakterin sesiyle, gerisi anlatıcının sesiyle okunur.
# kim: (ses dosyası, perde oranı). Perde, hızı değiştirmeden kaydırılır (küçük hayvanlar ince, büyükler kalın). Nini anlatıcının sesidir.
CAST = {'mimi': ('af_bella', 1.06), 'max': ('am_puck', 1.04), 'duck': ('af_nova', 1.14), 'rabbit': ('af_sky', 1.18), 'turtle': ('am_michael', 0.94),
        'crab': ('am_liam', 1.16), 'camel': ('am_fenrir', 0.9), 'hedgehog': ('af_jessica', 1.18), 'bees': ('af_aoede', 1.22), 'mouse': ('af_sky', 1.24),
        'parrot': ('am_puck', 1.22), 'dragon': ('am_liam', 1.08), 'whale': ('am_fenrir', 0.84), 'elephant': ('am_michael', 0.86), 'monkey': ('am_puck', 1.16),
        'hen': ('af_sarah', 1.06), 'cow': ('am_michael', 0.9), 'pig': ('am_liam', 0.96), 'sheep': ('af_aoede', 1.12), 'penguin': ('af_nova', 1.2),
        'baby': ('af_sky', 1.26), 'mum': ('af_sarah', 1.0),
        'firefighter': ('am_michael', 1.02), 'bee': ('af_aoede', 1.22), 'ladybug': ('af_nova', 1.16), 'snail': ('am_liam', 0.92)}
CAST_VER = 1          # CAST değişince artırılır: karakter sesli klipler yeniden üretilir
VOX = {'on': False, 'pitch': 1.0}
STYLES = {}
SR = 24000
SPEED = 0.9           # dinleyenin duyduğu hız. Model doğal hızda (1.0) üretir, ses sonra perde bozulmadan yavaşlatılır:
                      # modeli doğrudan yavaşlatmak kısa kelimelerin başını bozuyor (140 cümlede 118 yerine 132 doğru tanınıyor).
FMT = 4               # 4: doğal hızda üretim + sonradan yavaşlatma + tanımayla denetim; 64 kb/sn; baş ve sona sessizlik payı

# ---- konuşma tanımayla denetim için metin eşitleme (eş sesliler aynı sayılır) ----
HOMO = [('two', 'to', 'too', '2'), ('four', 'for', '4'), ('eight', 'ate', '8'), ('one', 'won', '1'), ('sea', 'see', 'c'), ('bear', 'bare'), ('pear', 'pair', 'pare'), ('pears', 'pairs'), ('baa', 'bah', 'ba'), ('neigh', 'nay'),
        ('flower', 'flour'), ('rustle', 'russell'), ('i', 'eye', 'aye'), ('hi', 'high'), ('bye', 'by', 'buy'), ('sun', 'son'), ('red', 'read'), ('blue', 'blew'), ('no', 'know'), ('yum', 'yam'),
        ('bubu', 'boo boo', 'booboo', 'boubou', 'bobo', 'boobu', 'boo-boo', 'bu bu', 'bubo', 'booba', 'buba', 'boba'), ('three', '3'), ('five', '5'), ('six', '6'), ('seven', '7'), ('nine', '9'), ('ten', '10'),
        ('ela', 'ella', 'ellar'), ('bubus', 'booboos', 'boobooz', 'boo boos'),
        ('nini', 'neenee', 'nee nee', 'neeny', 'nee-nee', 'neeni'), ('ninis', 'neenees', 'nee nees', 'neenys', 'neenis'), ('ok', 'okay'), ('hooray', 'hurray', 'hurrah', 'horay'), ('t shirt', 'tshirt', 't-shirt'), ('grey', 'gray'), ('colour', 'color'), ('aeroplane', 'airplane'), ('yoyo', 'yo yo', 'yo-yo'),
        ('im', "i'm", 'i am'), ('its', "it's", 'it is'), ('lets', "let's"), ('whats', "what's", 'what is'), ('thats', "that's", 'that is'), ('youre', "you're", 'you are'),
        ('mimi', 'mimie', 'mimmy', 'me me', 'meme', 'mimi\'s'), ('max', 'macs', 'maxx'), ('whee', 'we', 'wee'), ('wheres', "where's", 'where is'), ('cheep', 'cheap'), ('brr', 'burr', 'bur', 'brrr'), ('bzz', 'buzz'), ('grr', 'gurr', 'gur', 'grrr', 'ger'), ('aww', 'aw', 'awe', 'ah'), ('didnt', "didn't"), ('dont', "don't"), ('isnt', "isn't"), ('cant', "can't"), ('hee hee', 'hehe', 'he he'), ('oops', 'whoops'), ('mum', 'mom'), ('meow', 'miaow'),
        ('goodbye', 'good bye', 'good-bye'), ('bye bye', 'bye-bye', 'byebye'), ('teddy bear', 'teddybear'), ('ice cream', 'icecream', 'ice-cream'), ('good night', 'goodnight'),
        # harf adları: tanıma modeli "B"yi "be/bee", "R"yi "are" diye yazabilir
        ('a', 'ay'), ('b', 'be', 'bee'), ('d', 'dee'), ('e', 'ee'), ('f', 'eff', 'ef'), ('g', 'gee', 'jee'), ('h', 'aitch', 'eich', 'age'), ('j', 'jay'), ('k', 'kay'),
        ('l', 'el', 'elle', 'ell'), ('m', 'em'), ('n', 'en'), ('o', 'oh'), ('p', 'pee', 'pea'), ('q', 'queue', 'cue'), ('r', 'are', 'ar'), ('s', 'es', 'ess'),
        ('t', 'tea', 'tee'), ('u', 'you'), ('v', 'vee'), ('w', 'double u', 'double you', 'double-u'), ('x', 'ex'), ('y', 'why'), ('z', 'zee', 'zed')]
MAP = {w: g[0] for g in HOMO for w in g}
DIGITS = dict(zip('0123456789', 'zero one two three four five six seven eight nine'.split()))
TEENS = 'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = dict(zip(range(2, 10), 'twenty thirty forty fifty sixty seventy eighty ninety'.split()))
def numword(n):
    """10–99 arası sayının İngilizcesi: 13 -> thirteen, 21 -> twenty one, 30 -> thirty."""
    return TEENS[n - 10] if n < 20 else TENS[n // 10] + ('' if n % 10 == 0 else ' ' + DIGITS[str(n % 10)])
def norm(t):
    t = re.sub(r'(?<!\d)100(?!\d)', ' one hundred ', t.lower())                                       # "100" -> one hundred
    t = re.sub(r'(?<!\d)([1-9]\d)([1-9]\d)(?!\d)', lambda m: ' ' + numword(int(m.group(1))) + ' ' + numword(int(m.group(2))) + ' ', t)   # "2019" -> twenty nineteen
    t = re.sub(r'(?<!\d)([1-9]\d)(?!\d)', lambda m: ' ' + numword(int(m.group(1))) + ' ', t)   # tek başına iki basamaklı sayı: "21" -> twenty one
    t = re.sub(r'\d', lambda m: ' ' + DIGITS[m.group()] + ' ', t.replace('10', ' ten '))     # "678-910" -> six seven eight nine ten
    t = re.sub(r"[^a-z0-9' -]+", ' ', t.lower().replace('’', "'"))
    for k in sorted(MAP, key=len, reverse=True):
        if ' ' in k or "'" in k or '-' in k: t = re.sub(r'(?<![a-z0-9])' + re.escape(k) + r'(?![a-z0-9])', MAP[k], t)
    t = re.sub(r"[^a-z0-9 ]+", ' ', t.replace("'", ''))
    return ' '.join(MAP.get(w, w) for w in t.split())

def same(heard, want):
    """Tanınan metin istenenle aynı mı? Yalnızca kelime aralığı farkı sayılmaz ("HIJK" = "H, I, J, K"; "catcat" = "cat, cat")."""
    a, b = norm(heard), norm(want)
    return a == b or a.replace(' ', '') == b.replace(' ', '')

def main(lines_path, model_dir, out_dir, asr_dir=None, fast_dir=None):
    lines = json.load(open(lines_path, encoding='utf-8'))
    os.makedirs(out_dir, exist_ok=True)
    so = ort.SessionOptions(); so.intra_op_num_threads = os.cpu_count() or 4
    sess = ort.InferenceSession(os.path.join(model_dir, 'onnx', 'model.onnx'), so)
    tok = Tokenizer()
    asr = None
    if asr_dir:
        from faster_whisper import WhisperModel
        asr = WhisperModel(asr_dir, device='cpu', compute_type='int8', cpu_threads=os.cpu_count() or 4)
        # İsteğe bağlı küçük model: önce o dinler; tutarsa büyük modele gerek kalmaz (çok daha hızlı).
        if fast_dir: asr = (WhisperModel(fast_dir, device='cpu', compute_type='int8', cpu_threads=os.cpu_count() or 4), asr)
    for acc, (voice, lang) in VOICES.items():
        if acc not in lines: continue
        styles = np.fromfile(os.path.join(model_dir, 'voices', voice + '.bin'), dtype=np.float32).reshape(-1, 1, 256)
        bpath = os.path.join(model_dir, 'voices', BLEND.get(acc, '') + '.bin')
        MIX['styles'] = np.fromfile(bpath, dtype=np.float32).reshape(-1, 1, 256) if os.path.exists(bpath) else None
        npath = os.path.join(model_dir, 'voices', NIGHT_VOICE + '.bin')
        NIGHT['styles'] = np.fromfile(npath, dtype=np.float32).reshape(-1, 1, 256) if os.path.exists(npath) else None
        by_pack, who_of = {}, {}
        for text, spec in lines[acc].items():
            pack, _, who = spec.partition('@')                                   # "story@duck": paket + konuşan karakter
            by_pack.setdefault(pack, []).append(text)
            vfile = os.path.join(model_dir, 'voices', CAST.get(who, ('',))[0] + '.bin')
            if who in CAST and '“' in text and os.path.exists(vfile): who_of[text] = who
        def sty(name):
            if name not in STYLES: STYLES[name] = np.fromfile(os.path.join(model_dir, 'voices', name + '.bin'), dtype=np.float32).reshape(-1, 1, 256)
            return STYLES[name]
        packs = ['core'] + sorted(k for k in by_pack if k != 'core')
        # Daha önce üretilmiş klipler yeniden kullanılır; yalnızca yeni cümleler seslendirilir.
        old, gains = {}, {}
        mpath = os.path.join(out_dir, acc + '.json')
        rpath = os.path.join(os.path.dirname(os.path.abspath(out_dir)), f'{acc}-denetim.json')
        report = {}
        if os.path.exists(mpath):
            m = json.load(open(mpath, encoding='utf-8'))
            if m.get('voice') == voice and m.get('speed') == SPEED and m.get('fmt') == FMT:
                blobs = {}
                for text, entry in m['clips'].items():
                    pi, off, ln = entry[:3]
                    pname = m['packs'][pi]
                    if m.get('pack_speed', {}).get(pname, SPEED) != PACK_SPEED.get(pname, SPEED): continue       # bu paketin hızı değişti
                    if (text in who_of) != (text in m.get('voiced', [])) or (text in who_of and m.get('cast') != CAST_VER): continue   # karakter sesi değişti
                    if re.fullmatch(r'/.+/', text) and m.get('phonics') != PHONIC_VER: continue                   # harf sesi yöntemi değişti
                    if m.get('chosen', {}).get(text) != CHOSEN.get(text): continue                             # seçilen söyleyiş değişti
                    f = os.path.join(out_dir, f"{acc}-{m['packs'][pi]}.mp3")
                    if f not in blobs: blobs[f] = open(f, 'rb').read() if os.path.exists(f) else b''
                    if blobs[f]:
                        old[text] = blobs[f][off:off + ln]
                        if len(entry) > 3: gains[text] = entry[3]
                if os.path.exists(rpath): report = json.load(open(rpath, encoding='utf-8'))
                # BUBU_REDO=1: önceki denetimi geçemeyen klipler yeniden denenir (yeni söyletme yolları eklendiyse işe yarar).
                # BUBU_REDO=<ifade>: ayrıca "metin | ses simgeleri" bu düzenli ifadeye uyan cümleler de yeniden üretilir (örn. BUBU_REDO='(?i)bzz').
                redo = os.environ.get('BUBU_REDO')
                if redo and redo != '1':
                    for text in [t for t in old if re.search(redo, t + ' | ' + phon(tok, t, lang))]: del old[text]; gains.pop(text, None)
                # BUBU_REDO_FILE=<json>: bu listedeki cümleler (ör. söyleyiş denetiminde tutmayanlar) yeniden üretilir.
                if os.environ.get('BUBU_REDO_FILE'):
                    for text in json.load(open(os.environ['BUBU_REDO_FILE'], encoding='utf-8')):
                        if old.pop(text, None) is not None: gains.pop(text, None)
                for text in list(report):
                    if same(report[text].get('duyulan', ''), text): del report[text]          # eşitleme kuralı genişlediyse artık tutuyor
                    elif redo: old.pop(text, None); gains.pop(text, None)
        clips, t0, n, made = {}, time.time(), 0, 0
        meta = {'voice': voice, 'speed': SPEED, 'fmt': FMT, 'pack_speed': PACK_SPEED, 'cast': CAST_VER, 'phonics': PHONIC_VER, 'chosen': CHOSEN, 'voiced': sorted(who_of)}
        for pi, pack in enumerate(packs):
            blob = bytearray(); CUR['pack'] = pack
            for text in sorted(by_pack.get(pack, [])):
                mp3 = old.get(text)
                NIGHT['on'] = text.startswith('~')
                if mp3 is not None and asr and os.environ.get('BUBU_AUDIT'):          # hazır klibi yeniden dinle (denetim raporu kaybolduysa)
                    heard, lp = listen(asr, decode(mp3), text)
                    if same(heard, text): report.pop(text, None)
                    else: report[text] = {'yöntem': '?', 'duyulan': heard, 'güven': round(lp, 2), 'tuttu': False}
                if mp3 is None:
                    if text in who_of: mp3, info = voiced(sess, tok, styles, sty(CAST[who_of[text]][0]), CAST[who_of[text]][1], lang, text, asr)
                    else: mp3, info = best(sess, tok, styles, lang, text, asr)
                    made += 1
                    if info: report[text] = info
                    elif text in report: del report[text]
                if mp3 is not old.get(text) or text not in gains: gains[text] = level_gain(mp3)
                clips[text] = [pi, len(blob), len(mp3), gains[text]]
                blob += mp3; n += 1
                if n % 100 == 0: print(f'{acc}: {n}/{len(lines[acc])}  {time.time() - t0:.0f}s  denetimde tutmayan: {len(report)}', flush=True)
            open(os.path.join(out_dir, f'{acc}-{pack}.mp3'), 'wb').write(blob)
            # Ara kayıt: üretim yarıda kesilirse (elektrik, yeniden başlatma) biten paketler yeniden kullanılır.
            json.dump(dict(meta, partial=True, packs=packs, clips=clips), open(mpath, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
            if asr or report: json.dump(report, open(rpath, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        sizes = [os.path.getsize(os.path.join(out_dir, f'{acc}-{p}.mp3')) for p in packs]     # uygulama, eski kalmış paketi boyutundan tanır
        json.dump(dict(meta, packs=packs, sizes=sizes, clips=clips), open(mpath, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        report = {k: v for k, v in report.items() if k in clips}
        if asr or report: json.dump(report, open(rpath, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print(f'{acc}: {made} yeni klip üretildi; denetimde tutmayan: {len(report)}')
        print(f'{acc}: {n} klip, {sum(os.path.getsize(os.path.join(out_dir, f"{acc}-{p}.mp3")) for p in packs) / 1e6:.1f} MB', flush=True)

# Model, espeak'in yazdığı IPA ile değil kendi ses alfabesiyle (misaki) eğitildi: çift ünlüler tek harftir (ɔɪ = Y, eɪ = A, aɪ = I ...).
# En belirgin fark "oy" sesinde: IPA ile verilince "boy" kelimesi "bye", "toy" kelimesi "tie" gibi okunuyor; bu yüzden ɔɪ her zaman Y yazılır.
# Öteki dönüşümler her cümlede daha iyi sonuç vermiyor ("walk", cümle başındaki "I" bozulabiliyor); onlar yalnızca denetimi
# geçemeyen klipler için ek bir söyletme yolu olarak denenir (native=True).
E2M = sorted({'ʔˌn\u0329': 'tn', 'ʔn\u0329': 'tn', 'ʔn': 'tn', 'ʔ': 't', 'a^ɪ': 'I', 'a^ʊ': 'W', 'd^ʒ': 'ʤ', 'e^ɪ': 'A', 'e': 'A', 't^ʃ': 'ʧ', 'ɔ^ɪ': 'Y', 'ə^l': 'ᵊl',
              'ʲo': 'jo', 'ʲə': 'jə', 'ʲ': '', 'ɚ': 'əɹ', 'r': 'ɹ', 'x': 'k', 'ç': 'k', 'ɐ': 'ə', 'ɬ': 'l', '\u0303': ''}.items(), key=lambda kv: -len(kv[0]))
BACKENDS = {}
# Okutucunun harf harf okuduğu ses taklitleri ("Bzz" -> "bi-zi-zi") okunabilir bir yazımla verilir; ekrandaki yazı değişmez.
RESPELL = {'bzz': 'buzz', 'brr': 'burr', 'grr': 'gurr', 'aww': 'aw'}
def respell(text):
    return re.sub(r"[A-Za-z]+", lambda m: (lambda w, r: w if r is None else (r.capitalize() if w[0].isupper() else r))(m.group(), RESPELL.get(m.group().lower())), text)

# Tek başına okunan birkaç kelimede model doğru ses simgelerini yanlış seslendiriyor: "Ela" (ˈɛlə) -> "e-ley". Bu kelimeler
# yalnızca kendi başlarına okunurken elle verilen ses simgeleriyle okunur (cümle içinde doğru çıkıyor). Sondaki a, adın Türkçesine de yakın.
WORD_PH = {'ela': 'ˈɛlɑ'}
# Baykuşun adı Nini, Türkçedeki gibi "Nii-ni" okunur. Okutucu onu İngilizcedeki "ninny" (aptal) gibi "nˈɪni" okuyor.
# Model de adı cümlenin içinde bazen "Ney-ni" ya da "Na-ni" söylüyor (en çok "Thank you, Nini!" gibi seslenmelerde) ve
# sözcük tanıyıcı bunu yakalayamıyor: adı bilmediği için ne duyarsa en yakın kelimeyi yazıyor. Bu yüzden BUBU_PHONES
# verilirse adın geçtiği her klip ayrıca yalnızca sesleri yazan bir tanıyıcıyla (tools/phones.py) dinlenir ve "n iː n i"
# duyulana kadar adın aşağıdaki yazılışları ve bütün söyletme yolları denenir.
NAME_FORMS = ['nˈiːni', 'nˈiːnˌi', 'nˈiːniː', 'nˈiː nˈiː']
NAME = {'form': NAME_FORMS[0], 'proc': None}
NAME_OK = re.compile(r'(?:^| )n (?:iː|i) n (?:iː|i)(?= |$)')
def fix_names(ph): return re.sub(r'(?<![^\s"“(])nˈɪni', NAME['form'], ph)
def name_check(text): return bool(os.environ.get('BUBU_PHONES')) and 'nini' in text.lower()
def phones(audio):
    """24 kHz sesi tools/phones.py'ye verir, duyulan sesleri (IPA) döndürür. Yardımcı süreç bir kez açılır."""
    if NAME['proc'] is None:
        NAME['proc'] = subprocess.Popen(shlex.split(os.environ['BUBU_PHONES']), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    a16 = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0', '-f', 'f32le', '-ar', '16000', 'pipe:1'],
                                       input=np.asarray(audio, dtype=np.float32).tobytes(), capture_output=True, check=True).stdout, dtype=np.float32)
    pr = NAME['proc']; pr.stdin.write(struct.pack('<I', len(a16)) + a16.tobytes()); pr.stdin.flush()
    return pr.stdout.readline().decode('utf-8').strip()
def name_ok(audio, text):
    """Adın her geçişi "n iː n i" (ya da "n i n i") duyuluyor mu? Ad denetimi kapalıysa ya da adı geçmiyorsa hep doğru."""
    if not name_check(text): return True
    return len(NAME_OK.findall(phones(audio))) >= len(re.findall(r'(?i)nini', text))

# Söyleyiş denetimi (tools/phonecheck.py): BUBU_PHONES verilince her klip ayrıca yalnızca sesleri yazan tanıyıcıyla dinlenir.
# Sözcük tanıyıcı "zix" duyduğunda da "Six." yazar; bu denetim s→z gibi ünsüz ve vurgulu ünlü kaymalarını yakalar.
# Beklenen sesler, modele verilen ses simgelerinden (phon) alınır: adın "Nii-ni" okunuşu ve elle verilen okunuşlar da sayılır.
PHONECHECK = {}
def say_check(audio, text, lang):
    """Klip doğru söylenmiş mi? Dönen: None (denetim kapalı) ya da (geçti, toplam, en kötü, açıklama, duyulan)."""
    if not os.environ.get('BUBU_PHONES') or os.environ.get('BUBU_PHONECHECK') == '0': return None
    if not PHONECHECK:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import phonecheck; PHONECHECK['m'] = phonecheck; PHONECHECK['tok'] = Tokenizer()
    pc = PHONECHECK['m']
    want = phon(PHONECHECK['tok'], text, lang)
    for a, b in (('Y', 'ɔɪ'), ('A', 'eɪ'), ('I', 'aɪ'), ('W', 'aʊ'), ('O', 'oʊ'), ('ʤ', 'dʒ'), ('ʧ', 'tʃ'), ('ᵊ', 'ə')): want = want.replace(a, b)
    want = re.sub(r'[“”"!?.,;:…]', ' ', want)
    heard = phones(audio)
    ok, tot, worst, why = pc.check(text, heard, want)
    return ok, tot, worst, why, heard

def phon(tok, spoken, lang, native=False):
    """Metni modelin okuyacağı ses simgelerine çevirir."""
    one = re.fullmatch(r"\s*([A-Za-z']+)([.!?,]?)\s*", spoken.lstrip('~'))
    if one and one.group(1).lower() in WORD_PH: return WORD_PH[one.group(1).lower()] + one.group(2)
    spoken = respell(spoken.lstrip('~'))
    if not native:
        ph = tok.phonemize(spoken, lang)
        # "A is for apple": harf adı "ey" okunmalı; okutucu onu belirsiz tanımlık ("ı") sanıyor.
        ph = re.sub(r'(?<![^\s])ɐ(?= ɪz fɔː)', 'ˈeɪ', ph)
        return fix_names(ph).replace('ɔɪ', 'Y')
    import phonemizer
    if lang not in BACKENDS: BACKENDS[lang] = phonemizer.backend.EspeakBackend(language=lang, preserve_punctuation=True, with_stress=True, tie='^')
    ps = BACKENDS[lang].phonemize([Tokenizer.normalize_text(spoken)])[0].strip()
    ps = re.sub(r'(?<![^\s])ɐ(?= ɪz fɔː)', 'ˈe^ɪ', ps)
    for o, n in E2M: ps = ps.replace(o, n)
    ps = re.sub(r'(\S)\u0329', r'ᵊ\1', ps).replace(chr(809), '')
    if lang == 'en-gb': ps = ps.replace('e^ə', 'ɛː').replace('iə', 'ɪə').replace('ə^ʊ', 'Q')
    else: ps = ps.replace('o^ʊ', 'O').replace('ɜːɹ', 'ɜɹ').replace('ɜː', 'ɜɹ').replace('ɪə', 'iə').replace('ː', '')
    ps = fix_names(ps.replace('o', 'ɔ').replace('^', ''))
    return ''.join(c for c in ps if c in tok.vocab).strip()

def run(sess, tok, styles, lang, spoken, speed, shift=0, mix=0.0, native=False):
    ids = tok.tokenize(phon(tok, spoken, lang, native))
    if len(ids) > 500: return None
    style = styles[min(len(styles) - 1, len(ids) + shift)]      # shift: biraz daha uzun cümlelerin biçemi (tonlama değişir)
    if mix and MIX.get('styles') is not None: style = ((1 - mix) * style + mix * MIX['styles'][len(ids)]).astype(np.float32)
    if NIGHT['on'] and NIGHT['styles'] is not None: style = ((1 - NIGHT_MIX) * style + NIGHT_MIX * NIGHT['styles'][len(ids)]).astype(np.float32)
    return sess.run(None, {'input_ids': np.array([[0, *ids, 0]], dtype=np.int64), 'style': style,
                           'speed': np.array([speed], dtype=np.float32)})[0].reshape(-1)

def envelope(a, win=240):
    n = len(a) // win
    return np.sqrt(np.mean(a[:n * win].reshape(n, win) ** 2, axis=1)) if n else np.zeros(0)

def cut_part(a, parts, which):
    """Aynı cümlenin `parts` kez art arda söylendiği sesten `which`. söyleyişi keser.
    Sınır: beklenen yerin (uzunluk / parts) çevresindeki en uzun sessizliğin ortası. Bulunamazsa None."""
    env = envelope(a); thr = max(0.006, 0.04 * float(env.max() if len(env) else 0))
    quiet = env < thr
    runs, i = [], 0
    while i < len(quiet):
        if quiet[i]:
            j = i
            while j < len(quiet) and quiet[j]: j += 1
            if j - i >= 6: runs.append((i, j))          # en az 60 ms sessizlik
            i = j
        else: i += 1
    voiced = np.where(~quiet)[0]
    if not len(voiced): return None
    v0, v1 = voiced[0], voiced[-1] + 1
    span = (v1 - v0) / parts
    bounds = [v0]
    for k in range(1, parts):
        want = v0 + span * k
        near = [(j - i, (i + j) / 2) for i, j in runs if abs((i + j) / 2 - want) < span * 0.3 and i > v0 and j < v1]
        if not near: return None
        bounds.append(max(near)[1])
    bounds.append(v1)
    return a[int(bounds[which] * 240): int(bounds[which + 1] * 240)]

def from_hiss(a, win=240):
    """Baştaki /s/ hışırtısının başından sonuna kadar keser ("Mom, sip." -> "sip."). Hışırtı: 4 kHz üstü enerjinin baskın
    olduğu, en az 60 ms süren bölüm. Bulunamazsa None."""
    if a is None: return None
    n = len(a) // win; fr = a[:n * win].reshape(n, win) * np.hanning(win)
    S = np.abs(np.fft.rfft(fr, axis=1)) ** 2; f = np.fft.rfftfreq(win, 1 / SR)
    rms = np.sqrt(np.mean(fr ** 2, axis=1))
    m = (S[:, f > 4000].sum(1) / (S.sum(1) + 1e-12) > 0.55) & (rms > 0.02 * rms.max())
    i = 0
    while i < n:
        if m[i]:
            j = i
            while j < n and m[j]: j += 1
            if j - i >= 6: return a[(i - 1) * win:]
            i = j
        else: i += 1
    return None

def from_gap(a):
    """İlk iç sessizliğin (patlamalı ünsüzün kapanışı) sonundan keser ("A pig." -> "pig."). Bulunamazsa None."""
    if a is None: return None
    env = envelope(a); quiet = env < max(0.006, 0.04 * float(env.max() if len(env) else 0))
    voiced = np.where(~quiet)[0]
    if not len(voiced): return None
    i = voiced[0]
    while i < voiced[-1]:
        if quiet[i]:
            j = i
            while j < len(quiet) and quiet[j]: j += 1
            if j - i >= 3: return a[(j - 1) * 240:]
            i = j
        else: i += 1
    return None

def cut_release(a, keep_ms=35):
    """Sondaki patlamalı ünsüzden sonra modelin eklediği fazladan heceyi keser ("pup" -> "pup-i" duyuluyordu):
    ana ünlüden sonraki ilk kapanışın (alçak dizinin) bitiminden `keep_ms` sonra kesilir, yalnızca patlama kalır. Bulunamazsa None."""
    if a is None: return None
    win = 240; k = len(a) // win
    if k < 8: return None
    env = np.sqrt((a[:k * win].reshape(k, win) ** 2).mean(1)); top = float(env.max())
    loud = np.where(env > 0.3 * top)[0]
    if not len(loud): return None
    i = int(loud[0])
    while i < k and env[i] > 0.1 * top: i += 1
    j = i
    while j < k and env[j] <= 0.1 * top: j += 1
    if j >= k or j - i < 2: return None
    seg = a[:j * win + int(SR * keep_ms / 1000)].astype(np.float32).copy(); fo = int(SR * 0.012); seg[-fo:] *= np.linspace(1, 0, fo)
    return np.concatenate([seg, np.zeros(int(SR * 0.25), dtype=np.float32)])

def stretch(audio, tempo):
    """Perdeyi değiştirmeden hızı değiştirir (ffmpeg atempo)."""
    if abs(tempo - 1) < 0.01: return audio
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0', '-filter:a', f'atempo={tempo:.3f}',
                        '-f', 'f32le', '-ar', str(SR), '-ac', '1', 'pipe:1'], input=audio.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32)

def finish(audio):
    """Baş/son sessizliği kırpar, yumuşatır, ses düzeyini eşitler ve baş/sona sessizlik payı ekler."""
    env = np.abs(audio)
    idx = np.where(env > max(0.004, 0.012 * float(env.max())))[0]
    if len(idx): audio = audio[max(0, idx[0] - 960): idx[-1] + 2880]
    audio = audio.copy()
    fi, fo = min(240, len(audio) // 8), min(1440, len(audio) // 4)
    audio[:fi] *= np.linspace(0, 1, fi); audio[-fo:] *= np.linspace(1, 0, fo)
    peak = float(np.max(np.abs(audio))) or 1.0
    audio = (audio * min(1.0, 0.89 / peak) if peak > 0.89 else audio * min(1.6, 0.8 / peak)).astype(np.float32)
    # Baş ve sona sessizlik: çözücü ya da ses donanımı ilk/son kareleri yutsa bile söz tam duyulur.
    return np.concatenate([np.zeros(int(SR * 0.06), dtype=np.float32), audio, np.zeros(int(SR * 0.22), dtype=np.float32)])

def target_speed(): return NIGHT_SPEED if NIGHT['on'] else PACK_SPEED.get(CUR['pack'], SPEED)

def pitch(audio, ratio):
    """Hızı değiştirmeden perdeyi kaydırır (karakter sesleri için)."""
    if abs(ratio - 1) < 0.005: return audio
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0', '-filter:a', f'rubberband=pitch={ratio:.3f}:formant=preserved',
                        '-f', 'f32le', '-ar', str(SR), '-ac', '1', 'pipe:1'], input=audio.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32)

def candidates(sess, tok, styles, lang, text):
    # Tek kelimeler düz bir cümle gibi okunsun diye nokta eklenir ("cat" -> "Cat.")
    spoken = text if text[-1] in '.!?' else text[0].upper() + text[1:] + '.'
    def mid3(speed):
        a = run(sess, tok, styles, lang, ' '.join([spoken] * 3), speed)
        return None if a is None else cut_part(a, 3, 1)
    def first2(speed):
        a = run(sess, tok, styles, lang, ' '.join([spoken] * 2), speed)
        return None if a is None else cut_part(a, 2, 0)
    slow = lambda a, model_speed: None if a is None else pitch(stretch(a, target_speed() / model_speed), VOX['pitch'])
    yield 'düz', lambda: slow(run(sess, tok, styles, lang, spoken, 1.0), 1.0)
    yield 'orta', lambda: slow(mid3(1.0), 1.0)
    yield 'düz-canlı', lambda: slow(run(sess, tok, styles, lang, spoken, 1.06), 1.06)
    yield 'ünlem', lambda: slow(run(sess, tok, styles, lang, spoken[:-1] + ('.' if spoken[-1] == '!' else '!'), 1.0), 1.0)
    yield 'ilk', lambda: slow(first2(1.0), 1.0)
    yield 'düz-yavaş', lambda: slow(run(sess, tok, styles, lang, spoken, 0.94), 0.94)
    # Tireli sayılar ("fifty-six") tek kelime gibi okununca son hecenin ünlüsü kayabiliyor ("fifty-sex"); tiresiz de denenir.
    if re.search(r'[a-z]-[a-z]', spoken):
        yield 'tiresiz', lambda: slow(run(sess, tok, styles, lang, re.sub(r'(?<=[a-z])-(?=[a-z])', ' ', spoken), 1.0), 1.0)
    # Buradan sonrası yalnızca yukarıdakilerin hiçbiri denetimi geçmediyse denenir.
    bare = spoken.rstrip('.!?')
    yield 'öz-abc', lambda: slow(run(sess, tok, styles, lang, spoken, 1.0, native=True), 1.0)     # modelin kendi ses alfabesiyle
    yield 'yalın', lambda: slow(run(sess, tok, styles, lang, bare, 1.0), 1.0)                    # noktasız: "six" sonundaki fazladan ünlü kayboluyor
    yield 'virgül', lambda: slow(run(sess, tok, styles, lang, bare + ',', 1.0), 1.0)
    yield 'hızlı', lambda: slow(run(sess, tok, styles, lang, spoken, 1.15), 1.15)
    yield 'biçem', lambda: slow(run(sess, tok, styles, lang, spoken, 1.0, 25), 1.0)
    yield 'öz-abc-yalın', lambda: slow(run(sess, tok, styles, lang, bare, 1.0, native=True), 1.0)
    yield 'ikinci', lambda: slow((lambda a: None if a is None else cut_part(a, 2, 1))(run(sess, tok, styles, lang, ' '.join([spoken] * 2), 1.0)), 1.0)
    alt = bare + ('.' if spoken[-1] == '!' else '!')
    yield 'hızlı-ünlem', lambda: slow(run(sess, tok, styles, lang, alt, 1.15), 1.15)
    yield 'biçem-ünlem', lambda: slow(run(sess, tok, styles, lang, alt, 1.0, 25), 1.0)
    if ' ' not in text.strip() and MIX.get('styles') is not None and not VOX['on']:
        for w in (0.25, 0.5):
            yield f'karışım-{w}', lambda w=w: slow(run(sess, tok, styles, lang, bare, 1.0, 0, w), 1.0)
            yield f'karışım-{w}-nokta', lambda w=w: slow(run(sess, tok, styles, lang, spoken, 1.0, 0, w), 1.0)
            yield f'karışım-{w}-ünlem', lambda w=w: slow(run(sess, tok, styles, lang, alt, 1.0, 0, w), 1.0)
    for sh in (50, 120, 250):                                                   # daha uzun cümlelerin biçemi: tonlama ve ünlü rengi değişir
        yield f'biçem{sh}', lambda sh=sh: slow(run(sess, tok, styles, lang, spoken, 1.0, sh), 1.0)
    # "s" ile başlayan tek kelime: tek başına söylenince başına "ən", sonuna ünlü ekleniyor ve ünlü "e"ye kayıyordu ("sip" -> "ən-sep-a").
    # Önüne bir seslenme konup ("Mom, sip.") kelime /s/ hışırtısından kesilince ünlü de, son ünsüz de temiz çıkıyor.
    if re.fullmatch(r"[Ss][a-z]+", bare) and MIX.get('styles') is not None and not VOX['on']:
        end = '!' if spoken[-1] == '!' else '.'
        yield 'önek', lambda: slow(from_hiss(run(sess, tok, styles, lang, 'Mom, ' + bare.lower() + end, 1.0, 0, 0.5)), 1.0)
    # Patlamalı ünsüzle başlayan tek kelime ("pig" -> "peg" duyuluyordu): "A pig." söyletilip p'nin kapanış sessizliğinden kesilir.
    if re.fullmatch(r"[PTKBDGptkbdg][a-z]+", bare) and MIX.get('styles') is not None and not VOX['on']:
        end = '!' if spoken[-1] == '!' else '.'
        yield 'önek-a', lambda: slow(from_gap(run(sess, tok, styles, lang, 'A ' + bare.lower() + end, 1.0, 0, 0.5)), 1.0)
    # p ile biten tek kelime ("pup"): model sondaki p'yi bir hece gibi bırakıyor ("pup-i", tanıyıcılar "puppy" duyuyor).
    # Karışık sesle söyletilir ve son kapanıştan hemen sonra kesilir (cut_release): yalnızca p patlaması kalır.
    if re.fullmatch(r"[A-Za-z][a-z]*p", bare) and MIX.get('styles') is not None and not VOX['on']:
        yield 'kesik-son', lambda: cut_release(slow(run(sess, tok, styles, lang, bare, 1.0, 0, 0.5), 1.0))

def hear(asr, audio, beam=3):
    a16 = np.interp(np.arange(0, len(audio), 1.5), np.arange(len(audio)), audio).astype(np.float32)   # 24 kHz -> 16 kHz
    segs = list(asr.transcribe(a16, language='en', beam_size=beam, condition_on_previous_text=False, without_timestamps=True)[0])
    return ' '.join(s.text.strip() for s in segs), min([s.avg_logprob for s in segs], default=-9.0)

TARGET_DB = -18.5     # konuşulan kısmın hedef düzeyi; uygulama her klibi bu düzeye getiren kazançla çalar
def level_gain(mp3):
    """Klibin çalınma kazancı: kayıtlar arasındaki ses düzeyi farkını (ölçülen: 6 dB'e kadar) giderir. Tepe değeri taşmaz."""
    a = decode(mp3); n = len(a) // 480
    if n < 3: return 1
    f = np.sort(np.sqrt(np.mean(a[:n * 480].reshape(n, 480) ** 2, axis=1) + 1e-12))[int(n * .4):]      # en yüksek %60: sessizlik sayılmaz
    level = 20 * np.log10(float(np.sqrt(np.mean(f ** 2))) + 1e-9)
    gain = min(10 ** ((TARGET_DB - level) / 20), 0.98 / (float(np.max(np.abs(a))) or 1))
    return round(float(min(1.6, max(0.5, gain))), 2)

def listen(asr, audio, text):
    """İki aşamalı dinleme: önce küçük model; o tutturamazsa büyük model."""
    if isinstance(asr, tuple):
        heard, lp = hear(asr[0], audio, 1)
        return (heard, lp) if same(heard, text) and lp > -0.9 else hear(asr[1], audio)
    return hear(asr, audio)

def decode(mp3):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ar', str(SR), '-ac', '1', 'pipe:1'], input=mp3, capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32)

def best(sess, tok, styles, lang, text, asr, want_pcm=False, skip=0):
    """En iyi söyleyişi seçer ve MP3 olarak döndürür. Dönen bilgi None ise klip denetimi geçti (ya da denetim yok).
    Denetim, uygulamanın çalacağı dosyanın kendisi üzerinde yapılır: ses önce MP3'e çevrilir, sonra o MP3 dinlenir.
    skip: denetimi geçen ilk `skip` söyleyiş atlanır (karakter sesli cümlede bütün klip tutmazsa sıradaki denenir)."""
    top = None
    text = text.lstrip('~')
    ph = re.fullmatch(r'/(.+)/', text)
    if ph and ph.group(1) in PHONICS:
        pcm = phonic(sess, tok, styles, ph.group(1))
        return (pcm if want_pcm else encode(pcm)), None
    if text in CHOSEN:
        pcm = finish(dict(candidates(sess, tok, styles, lang, text))[CHOSEN[text]]())
        return (pcm if want_pcm else encode(pcm)), None
    try:
        for form in (NAME_FORMS if name_check(text) else [NAME['form']]):
            NAME['form'] = form
            for name, make in candidates(sess, tok, styles, lang, text):
                raw = make()
                if raw is None or len(raw) < SR * 0.12: continue
                pcm = finish(raw); mp3 = encode(pcm)
                done = lambda info, pcm=pcm, mp3=mp3: (pcm, info) if want_pcm else (mp3, info)
                def passed():
                    nonlocal skip
                    if skip > 0: skip -= 1; return False
                    return True
                if asr is None and not name_check(text):
                    if passed(): return done(None)
                    continue
                audio = decode(mp3)
                nm = name_ok(audio, text)
                sc = {}
                def say_ok():                                           # söyleyiş denetimi yalnızca gerekince (sözcük denetimi geçince) çalışır
                    if 'r' not in sc: sc['r'] = say_check(audio, text, lang)
                    return sc['r'] is None or sc['r'][0]
                if asr is None:
                    if nm and say_ok() and passed(): return done(None)
                    heard, lp, ok = '', -9.0, False
                else:
                    if isinstance(asr, tuple):
                        heard, lp = hear(asr[0], audio, 1)
                        if nm and same(heard, text) and lp > -0.9 and say_ok() and passed(): return done(None)
                        heard, lp = hear(asr[1], audio)
                    else: heard, lp = hear(asr, audio)
                    ok = same(heard, text)
                    if nm and ok and lp > -0.75 and say_ok() and passed(): return done(None)
                # Hiçbiri tutmazsa: istenen metne en çok benzeyen söyleyiş seçilir (tanımanın kendine güveni değil; emin olunan yanlış daha kötüdür).
                # Adın doğru duyulması önce gelir; sonra iki denetimi birden geçmesi, sonra sözcüklerin doğru duyulması
                # (söyleyiş denetimine uyan ama sözcüğü bozuk söyleyiş seçilmez: "lid" -> "Z L I D"), en son söyleyiş bedeli.
                say_ok()
                r = sc.get('r')
                pok = r is None or r[0]
                score = (1 if nm else 0, 1 if (ok and pok) else 0, 1 if ok else 0, 1 if pok else 0, -(r[2] if r else 0), -(r[1] if r else 0),
                         lp if ok else round(difflib.SequenceMatcher(None, norm(heard), norm(text)).ratio(), 2), lp)
                info = {'yöntem': name if form == NAME_FORMS[0] else f'{name} ({form})', 'duyulan': heard, 'güven': round(lp, 2), 'tuttu': ok and nm and pok}
                if not nm: info['ad'] = 'adın okunuşu tutmadı'
                if r and not r[0]: info.update(sesler=r[4], söyleyiş=r[3], bedel=r[1])
                if top is None or score > top[0]: top = (score, pcm if want_pcm else mp3, info)
    finally: NAME['form'] = NAME_FORMS[0]
    if top is None:
        pcm = finish(pitch(stretch(run(sess, tok, styles, lang, text, 1.0), target_speed()), VOX['pitch']))
        return (pcm if want_pcm else encode(pcm)), {'yöntem': 'düz', 'duyulan': '', 'güven': -9, 'tuttu': False}
    return top[1], (None if top[2]['tuttu'] else top[2])

def voiced(sess, tok, styles, cstyles, cpitch, lang, text, asr):
    """Karakter sesli cümle: tırnak içindeki söz karakterin sesiyle (cstyles, cpitch), gerisi anlatıcının sesiyle okunur;
    parçalar kısa bir nefesle birleştirilir. Her parça ayrı ayrı, sonra bütün klip tanımayla denetlenir."""
    segs = [p.strip() for p in re.split(r'(“[^”]*”)', text.lstrip('~')) if p.strip()]
    made = {}
    def part(k, seg, skip):
        if (k, skip) not in made:
            quote = seg.startswith('“')
            VOX.update(on=quote, pitch=cpitch if quote else 1.0)
            try: made[k, skip] = best(sess, tok, cstyles if quote else styles, lang, seg.strip('“”').strip() if quote else seg, asr, want_pcm=True, skip=skip)
            finally: VOX.update(on=False, pitch=1.0)
        return made[k, skip]
    # Ad geçiyorsa bütün klip ayrıca dinlenir: parça tek başına "Nii-ni" duyulup birleşince kayabiliyor. Tutmazsa adın geçtiği
    # parçalar için sıradaki söyleyişler denenir.
    tries = 4 if name_check(text) else 1
    for attempt in range(tries):
        out, bad = [], None
        for k, seg in enumerate(segs):
            pcm, info = part(k, seg, attempt if 'nini' in seg.lower() else 0)
            bad = bad or info
            head, tail = int(SR * 0.06), int(SR * 0.22)                      # finish() baş ve sona bu kadar sessizlik ekler
            if k > 0: pcm = pcm[head:]
            if k < len(segs) - 1: pcm = pcm[:len(pcm) - tail + int(SR * 0.13)]   # parçalar arasında ~130 ms nefes
            out.append(pcm)
        mp3 = encode(np.concatenate(out))
        if tries == 1 or name_ok(decode(mp3), text): break
    else: bad = dict(bad or {'yöntem': 'karakter', 'duyulan': '', 'güven': -9, 'tuttu': False}, ad='adın okunuşu tutmadı')
    if asr is None: return mp3, None
    heard, lp = listen(asr, decode(mp3), text)
    if same(heard, text) and not (bad and bad.get('ad')): return mp3, None
    return mp3, (bad or {'yöntem': 'karakter', 'duyulan': heard, 'güven': round(lp, 2), 'tuttu': False})

# Harf sesleri ("/m/", "/e/"): okuma oyunları harfin adını ("em") değil sesini çalar. Metinden okutulamaz (okutucu "mmm"
# yazısını "em em em" diye heceler); tek başına verilen ses simgesini de model ünlüyle sarar ("ˈsːː" -> "e-s-e").
# Bu yüzden her ses, modelin doğal söylediği kısa bir kelimenin içinden kesilip alınır:
#   'tail'  sürdürülebilen ünsüzler (m, n, l, s, f): "um", "un", "all", "is", "uff" kelimesinin sonundaki ünsüz; uzatılır ("mmm")
#   'vowel' ünlüler (e, i, a, r, ə): "et", "it", "at", "ert", "up" kelimesinde t/p kapanışının sessizliğinden önceki ünlü
#   'clip'  patlamalı sesler (t, p, k, b, d, g, h): patlama + çok kısa ünlü başlangıcı (uzun "tı" değil, kısa "t")
#   'coda'  ünsüz öbeği (x = "ks"): "ex" kelimesinde ünlüden sonraki her şey
# Kareler kaba ses sınıflarına ayrılır (V ünlü, N burun/yan ses, S sızıcı, . sessiz) ve istenen sınıfın en uzun dizisi kesilir.
# Tanıma modeli tek sesleri denetleyemez; bu kliplerin dinlenerek onaylanması gerekir.
PHONICS = {'m': ('tail', 'ˈʌm', 'N'), 'n': ('tail', 'ˈʌn', 'N'), 'l': ('tail', 'ˈɔl', 'N'), 's': ('tail', 'ˈɪs', 'S'), 'f': ('tail', 'ˈʌf', 'S'),
           'e': ('vowel', 'ˈɛt'), 'i': ('vowel', 'ˈɪt'), 'a': ('vowel', 'ˈæt'), 'r': ('vowel', 'ˈɜɹt'), 'ə': ('vowel', 'ˈʌp'),
           't': ('clip', 'tə'), 'p': ('clip', 'pə'), 'k': ('clip', 'kə'), 'b': ('clip', 'bə'), 'd': ('clip', 'də'), 'g': ('clip', 'ɡə'), 'h': ('clip', 'hə'),
           # Okuma 3: iki harf, tek ses. sh ve th sızıcı (kelime sonundan kesilir), ch patlamalı-sızıcı (başından kısa kesilir).
           'sh': ('tail', 'ˈɪʃ', 'S'), 'th': ('tail', 'ˈɪθ', 'S'), 'ch': ('clip', 'tʃə'),
           # Okuma 4: c (cat) "k" sesi; j, w, y başlangıç sesleri; o (hot) ve u (sun) kısa ünlüler;
           # x kelime sonundaki "ks": 'coda' ile "ex" kelimesinde ünlüden sonra gelen bütün kapanış kesilir.
           'c': ('clip', 'kə'), 'j': ('clip', 'dʒə'), 'w': ('clip', 'wə'), 'y': ('clip', 'jə'),
           'x': ('coda', 'ˈɛks'), 'o': ('vowel', 'ˈɑt'), 'u': ('vowel', 'ˈʌt')}
PHONIC_VER = 2

# Okuma kelimelerinde ünlü açık seçik duyulmalı: "pin" ile "pen", "tin" ile "ten" karışmamalı; kelimenin sonunda fazladan
# bir ünlü ("sip-ı") olmamalı. Tanıma denetimi bunu tek başına sağlayamıyor: tanıma modeli belirsiz seste sık kelimeyi seçiyor
# ("tin" -> "10") ve ünlünün rengini değil kelimeyi yazıyor. Bu kelimelerin söyleyişi, adayların hepsi üretilip ayrıca sözcük
# bilgisi kullanmayan bir ses tanıyıcıyla (wav2vec2, IPA çıktısı) ve "pin mi pen mi" türünden iki seçenekli bir tanıma sınavıyla
# ölçülerek seçildi. metin: candidates() içindeki yöntemin adı. Bir girdi değişirse yalnızca o klip yeniden üretilir.
CHOSEN = {'pin': 'karışım-0.5', 'Pin!': 'ilk', 'tin': 'düz', 'Tin!': 'düz', 'pig': 'önek-a', 'Pig!': 'önek-a',
          'sit': 'önek', 'Sit!': 'önek', 'sip': 'önek', 'Sip!': 'önek', 'sits': 'önek', 'mint': 'ünlem',
          'Ela': 'düz', 'ela': 'düz', 'pup': 'kesik-son', 'Pup!': 'kesik-son'}

def frame_classes(a, win=480, hop=240):
    n = max(0, (len(a) - win) // hop)
    if not n: return ''
    F = np.stack([a[i * hop:i * hop + win] * np.hanning(win) for i in range(n)])
    S = np.abs(np.fft.rfft(F, axis=1)) ** 2; f = np.fft.rfftfreq(win, 1 / SR)
    tot = S.sum(1) + 1e-12; low = S[:, f < 500].sum(1) / tot; mid = S[:, (f >= 500) & (f < 3000)].sum(1) / tot; hi = S[:, f >= 3500].sum(1) / tot
    E = 10 * np.log10(tot); top = E.max(); out = []
    for t in range(n):
        if E[t] < top - 45: out.append('.')
        elif hi[t] > 0.5: out.append('S')
        elif low[t] > 0.8: out.append('N')
        elif mid[t] > 0.35 and E[t] > top - 20: out.append('V')
        else: out.append('w')
    return ''.join(out)

def runs_of(lab, ch, start=0):
    return [(m.start(), m.end()) for m in re.finditer(re.escape(ch) + '+', lab) if m.start() >= start]

def stretch_to(seg, secs):
    """Sesi perdesini bozmadan yaklaşık `secs` saniyeye uzatır (gerekirse atempo art arda)."""
    tempo = len(seg) / SR / secs
    if tempo >= 0.95: return seg
    chain = []
    while tempo < 0.5: chain.append('atempo=0.5'); tempo /= 0.5
    chain.append(f'atempo={tempo:.3f}')
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0', '-filter:a', ','.join(chain),
                        '-f', 'f32le', '-ar', str(SR), '-ac', '1', 'pipe:1'], input=seg.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32)

def phonic(sess, tok, styles, sym):
    kind, ph, *cls = PHONICS[sym]
    ids = tok.tokenize(ph)
    a = sess.run(None, {'input_ids': np.array([[0, *ids, 0]], dtype=np.int64), 'style': styles[min(len(styles) - 1, len(ids))],
                        'speed': np.array([1.0], dtype=np.float32)})[0].reshape(-1)
    env = envelope(a); peak = float(env.max())
    on = np.where(env > 0.05 * peak)[0]; i0, i1 = int(on[0]), int(on[-1]) + 1
    if kind == 'tail':
        lab = frame_classes(a)
        vow = max(runs_of(lab, 'V'), key=lambda r: r[1] - r[0])
        # zayıf sızıcılar ("th") yüksek frekans sınıfına girmeyebilir: ünlüden sonraki sessiz olmayan en uzun dizi alınır
        tail = runs_of(lab, cls[0], vow[1]) or [(m.start(), m.end()) for m in re.finditer(r'[^V.]+', lab) if m.start() >= vow[1]] or [(vow[1], len(lab))]
        s0, s1 = max(tail, key=lambda r: r[1] - r[0])
        seg = stretch_to(a[(s0 + 1) * 240:s1 * 240 + 240], 0.45)
    elif kind == 'vowel':
        k = i0 + int(np.argmax(env[i0:i1]))
        while k < i1 and env[k] > 0.12 * peak: k += 1
        seg = stretch_to(a[i0 * 240:k * 240], 0.4)
    elif kind == 'coda':
        lab = frame_classes(a)
        vow = max(runs_of(lab, 'V'), key=lambda r: r[1] - r[0])
        seg = a[vow[1] * 240:max(i1, vow[1] + 4) * 240]
    else: seg = a[max(0, i0 - 2) * 240:i0 * 240 + int(SR * 0.17)]
    seg = seg.astype(np.float32).copy()
    fi, fo = min(len(seg) // 6, int(SR * 0.02)), min(len(seg) // 3, int(SR * 0.07))
    if kind in ('tail', 'coda'): seg[:fi] *= np.linspace(0, 1, fi)
    seg[-fo:] *= np.linspace(1, 0, fo)
    return finish(seg)

def encode(audio):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0',
                        '-codec:a', 'libmp3lame', '-b:a', '64k', '-f', 'mp3', 'pipe:1'], input=audio.tobytes(), capture_output=True, check=True)
    return p.stdout

if __name__ == '__main__':
    if len(sys.argv) not in (4, 5, 6): sys.exit(__doc__)
    main(*sys.argv[1:])

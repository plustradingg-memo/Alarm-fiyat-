#!/usr/bin/env python3
"""Söyleyiş denetimi: klipte duyulan sesler (tools/phones.py, sözcük bilgisi kullanmayan wav2vec2) ile cümlenin
olması gereken sesleri (espeak, en-us, vurgulu) karşılaştırılır.

Neden gerekli: sözcük tanıyıcı (whisper) duyduğunu en yakın kelimeye düzeltir. "Six!" klibi "zix" gibi çıksa da
whisper "Six." yazar ve klip denetimi geçer. Bu denetim ise "z ɪ k s" duyar ve s→z hatasını yakalar.

Zararsız farklar ucuzdur: vurgusuz ünlülerin rengi (ə/ɪ/ʌ), t/d dilçarpması (ɾ), sözcük sonunda s/z, t/d yutulması.
Pahalı (≥ 1) olanlar: bir ünsüzün başka ünsüze dönmesi (s→z, f→v, p→b sözcük başında), ünsüz düşmesi ya da eklenmesi,
vurgulu ünlünün başka bir ünlüye dönmesi (six → "sex": ɪ→ɛ).

Kullanım (deneme):  python3 tools/phonecheck.py "Six!" "z ɪ k s"
"""
import re, sys

VOW = set('a e i o u ɪ ɛ æ ʌ ə ɐ ɑ ɔ ʊ ɜ ɚ ᵻ ɒ ɝ y ø œ ɨ'.split())
# espeak en-us çıktısındaki çok harfli birimler (uzundan kısaya)
MULTI = ['aɪ', 'aʊ', 'eɪ', 'oʊ', 'ɔɪ', 'iː', 'uː', 'ɑː', 'ɔː', 'ɜː', 'dʒ', 'tʃ', 'oː', 'eː']
# tanıyıcının birleşik birimleri parçalarına ayrılır (beklenen tarafla aynı ölçüde karşılaştırmak için)
SPLIT = {'ɑːɹ': ['ɑː', 'ɹ'], 'ɔːɹ': ['ɔː', 'ɹ'], 'oːɹ': ['oː', 'ɹ'], 'ɛɹ': ['ɛ', 'ɹ'], 'ɪɹ': ['ɪ', 'ɹ'], 'ʊɹ': ['ʊ', 'ɹ'],
         'aɪɚ': ['aɪ', 'ɚ'], 'aɪə': ['aɪ', 'ə'], 'aʊɚ': ['aʊ', 'ɚ'], 'əl': ['ə', 'l'], 'iə': ['i', 'ə'], 'ʊə': ['ʊ', 'ə'],
         'eə': ['e', 'ə'], 'l̩': ['ə', 'l'], 'n̩': ['ə', 'n'], 'ju': ['j', 'u'], 'ja': ['j', 'a'], 'ɪː': ['iː'], 'ts': ['t', 's']}
def is_v(p): return p[0] in VOW

_ESPEAK = {}
def expected(text):
    """Cümlenin espeak (en-us) sesleri, vurgu işaretleriyle."""
    if not _ESPEAK:
        from phonemizer.backend.espeak.wrapper import EspeakWrapper
        try:
            import espeakng_loader
            EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
        except ImportError: pass
        from phonemizer.backend import EspeakBackend
        _ESPEAK['b'] = EspeakBackend('en-us', with_stress=True, preserve_punctuation=False)
    t = re.sub(r'[“”"]', '', text.lstrip('~'))
    return _ESPEAK['b'].phonemize([t], strip=True)[0]

def toks(s):
    """Beklenen IPA dizgesi -> [(ses, vurgu 0/1/2)], sözcük sınırı '#'."""
    out, stress, i = [], 0, 0
    while i < len(s):
        c = s[i]
        if c == 'ˈ': stress = 2; i += 1; continue
        if c == 'ˌ': stress = max(stress, 1); i += 1; continue
        if c.isspace() or c == '-': out.append(('#', 0)); i += 1; continue
        if c in 'ːˑ̩': i += 1; continue
        t = next((m for m in MULTI if s.startswith(m, i)), c)
        out.append((t, stress if is_v(t) else 0))
        if is_v(t): stress = 0
        i += len(t)
    return out

def heard_toks(h):
    """Tanıyıcı çıktısı ("z ɪ k s" ya da liste) -> ses listesi (birleşik birimler ayrılmış)."""
    out = []
    for p in (h.split() if isinstance(h, str) else h):
        p = re.sub(r'\d', '', p)                                 # çok dilli sözlükteki ton işaretleri ("i5")
        if p: out += SPLIT.get(p, [p])
    return out

# Ünlü aileleri: aynı aile içinde vurgusuz değişim zararsız. (Tanıyıcı çok dilli: Amerikan ʌ'yı çoğu kez "a" yazar.)
FAM = {}
for k, g in enumerate(['ə ɐ ʌ ᵻ ɪ ɨ', 'i iː ɪ', 'ɑ ɑː ɔ ɔː ɒ a aː', 'u uː ʊ', 'ɚ ɜ ɜː ɝ', 'eɪ e eː ɛ', 'oʊ o oː ɔ ɔː', 'æ ɛ a aː',
                       'aɪ a', 'aʊ a', 'ɔɪ ɔ oɪ', 'ʌ a aː ɑ ɑː ɐ', 'ʊ ʌ ɔ']):
    for p in g.split(): FAM.setdefault(p, set()).add(k)
SOFT = [{'t', 'ɾ', 'd', 'ʔ', 'r', 'ɹ', 'n'}, {'ð', 'd'}, {'ð', 'θ'}, {'ɹ', 'r'}, {'l', 'ɫ'}, {'dʒ', 'ʒ'}, {'tʃ', 'ʃ'}, {'w', 'ʍ'}, {'ŋ', 'n'}]
VOICE = ({'s', 'z'}, {'f', 'v'}, {'d', 't'}, {'ɡ', 'k'}, {'b', 'p'}, {'θ', 'ð'}, {'ʃ', 'ʒ'}, {'tʃ', 'dʒ'})
NEAR = ({'θ', 's'}, {'θ', 'f'}, {'ð', 'z'}, {'ð', 'v'}, {'d', 'dʒ'}, {'t', 'tʃ'})          # çok dilli tanıyıcının sık karıştırdığı ünsüzler
# Vurgulu hecede asla eşit sayılmayan ünlü çiftleri (anlam değiştirir: six/sex, big/beg, sit/seat)
HARD_V = ({'ɪ', 'ɛ'}, {'ɪ', 'e'}, {'ɪ', 'eː'}, {'ɪ', 'eɪ'}, {'ɪ', 'iː'}, {'ɪ', 'i'})
MID_V = ({'æ', 'ɛ'}, {'oʊ', 'aʊ'}, {'ɛ', 'eɪ'}, {'iː', 'eɪ'}, {'ʌ', 'æ'}, {'ʊ', 'uː'})   # şüpheli ama tanıyıcı da karıştırabiliyor: toplamda sayılır

AFFR = {('tʃ', 't', 'ɹ'), ('tʃ', 't', 'r'), ('tʃ', 't', 'ʃ'), ('dʒ', 'd', 'ɹ'), ('dʒ', 'd', 'r'), ('dʒ', 'd', 'ʒ')}

def sub(p, st, q, ctx):
    """ctx: (sözcük başı mı, sözcük sonu mu, önceki ses, sonraki ses)"""
    if p == q: return 0
    first, final, prev, nxt = ctx
    if is_v(p) and is_v(q):
        if nxt == 'ɹ' and ({p, q} <= {'ɪ', 'iː', 'i', 'ɪː'} or {p, q} <= {'ɛ', 'eɪ', 'e', 'eː', 'æ'} or {p, q} <= {'ʊ', 'ɔː', 'oː', 'ɔ', 'uː'}): return 0.15  # r'li ünlüler (here, bear, your)
        fam = FAM.get(p, set()) & FAM.get(q, set())
        if st == 2:
            if {p, q} in HARD_V: return 1.0
            if {p, q} in MID_V: return 0.6
            return 0.35 if fam else 1.0
        return 0.15 if fam else 0.45
    if is_v(p) != is_v(q):
        return 0.25 if {p, q} in ({'ɹ', 'ɚ'}, {'ɹ', 'ɜː'}, {'ɹ', 'ɜ'}, {'ɹ', 'ɝ'}, {'j', 'i'}, {'w', 'u'}) else 1.0
    if any(p in g and q in g for g in SOFT): return 0.25
    if {p, q} in NEAR: return 0.5
    if {p, q} in VOICE:
        if prev == 's': return 0.15                        # s'den sonra patlamalı ünsüz nefessizdir (spoon, stop, school)
        if final: return 0.3
        return 1.0 if first else 0.5
    return 1.0

def align(want, heard):
    """want: toks() çıktısı; heard: heard_toks() çıktısı. Dönen: (toplam, en pahalı tek hata, [(bedel, 'a→b'), ...])."""
    W = []
    for i, (p, st) in enumerate(want):
        if p == '#': continue
        nxt = next((x for x, _ in want[i + 1:]), '#')
        W.append([p, st, i == 0 or want[i - 1][0] == '#', nxt == '#'])
    for k, w in enumerate(W): w += [W[k - 1][0] if k else '', W[k + 1][0] if k + 1 < len(W) else '']
    ctx = lambda w: (w[2], w[3], w[4], w[5])
    H, n, m = heard, len(W), len(heard)
    INF = 1e9; D = [[INF] * (m + 1) for _ in range(n + 1)]; B = [[None] * (m + 1) for _ in range(n + 1)]
    D[0][0] = 0
    def dele(w):
        p, st, first, final, prev, nxt = w
        if p in ('ə', 'ɐ', 'ᵻ', 'ɾ', 'ʔ', 'h') or (is_v(p) and st == 0): return 0.2
        if is_v(p): return 0.6
        if p in (prev, nxt) or {p, nxt} in VOICE: return 0.1     # ikiz ünsüz sözcük sınırında tek duyulur ("bus stop", "is Star")
        if p in ('d', 't') and prev in ('n', 'l'): return 0.3   # "friends", "and"
        if p == 'ð' and prev in ('t', 'd', 'n', 's', 'z'): return 0.3   # "write the" -> "wri-tə"
        if p == 's' and prev == 't' and final: return 0.5        # "that's a" -> "tha-ta"
        if p == 'ɹ' and is_v(prev or '#'): return 0.3            # ünlüden sonraki r çoğu kez ünlünün içinde duyulur
        if p == 'j' and prev and not is_v(prev): return 0.3      # "cucumber", "Q": kj -> k
        if p == 't' and prev == 'n': return 0.3                  # "twenty" -> "twenny"
        if final and p in ('t', 'd'): return 0.4                # sözcük sonu t/d yutulması bağlamda olağan ("find number")
        return 1.0
    def ins(h, prev):
        if h in ('ə', 'ɐ', 'ᵻ', 'ɨ', 'ʔ', 'h'): return 0.2
        if h == prev: return 0.1
        return 0.6 if is_v(h) else 0.9
    for i in range(n + 1):
        for j in range(m + 1):
            d = D[i][j]
            if d >= INF: continue
            if i < n and d + dele(W[i]) < D[i + 1][j]: D[i + 1][j] = d + dele(W[i]); B[i + 1][j] = (i, j, 'del')
            if j < m:
                c = ins(H[j], H[j - 1] if j else '')
                if d + c < D[i][j + 1]: D[i][j + 1] = d + c; B[i][j + 1] = (i, j, 'ins')
            if i < n and j < m:
                c = sub(W[i][0], W[i][1], H[j], ctx(W[i]))
                if d + c < D[i + 1][j + 1]: D[i + 1][j + 1] = d + c; B[i + 1][j + 1] = (i, j, 'sub')
            if i < n and j + 1 < m and (W[i][0], H[j], H[j + 1]) in AFFR and d + 0.25 < D[i + 1][j + 2]:
                D[i + 1][j + 2] = d + 0.25; B[i + 1][j + 2] = (i, j, 'affr')
    errs, i, j = [], n, m
    while (i, j) != (0, 0):
        pi, pj, op = B[i][j]
        if op == 'sub' and W[pi][0] != H[pj]: errs.append((sub(W[pi][0], W[pi][1], H[pj], ctx(W[pi])), f'{W[pi][0]}→{H[pj]}'))
        elif op == 'del': errs.append((dele(W[pi]), f'{W[pi][0]}→∅'))
        elif op == 'ins': errs.append((ins(H[pj], H[pj - 1] if pj else ''), f'∅→{H[pj]}'))
        elif op == 'affr': errs.append((0.25, f'{W[pi][0]}→{H[pj]}{H[pj + 1]}'))
        i, j = pi, pj
    errs.reverse()
    return round(D[n][m], 2), max([e[0] for e in errs] or [0]), errs

def check(text, heard, want=None):
    """Klip doğru söylenmiş mi? Dönen: (geçti mi, toplam bedel, en pahalı hata, kısa açıklama).
    Geçme koşulu: hiçbir tek hata pahalı değil (< 1) ve toplam, ses sayısına göre küçük."""
    w = toks(want if want is not None else expected(text))
    n = sum(1 for p, _ in w if p != '#')
    tot, worst, errs = align(w, heard_toks(heard))
    ok = worst < 1.0 and tot <= 1.0 + 0.12 * n
    return ok, tot, worst, ' '.join(e[1] for e in errs if e[0] >= 0.3)

if __name__ == '__main__':
    text, heard = sys.argv[1], sys.argv[2]
    print(expected(text), '|', heard, '|', check(text, heard))

# Ses kararları (Gemini TTS)

- Model: `gemini-3.8-flash-tts` (lite modeli tarifleri sesli okuyor, kullanılmaz).
- Nini (anlatıcı): **Autonoe** — kullanıcı seçti.
- Mimi: Laomedeia (tek aday; kullanıcı itiraz etmedi).
- Uyku masalı: Vindemiatrix (tek aday).
- Hız: örnekler kullanıcıya yavaş geldi; tarifte "slightly slower" yerine doğal, net bir hız istenecek.
- Komut biçimi: `# AUDIO PROFILE` + `### DIRECTOR'S NOTES` + `#### TRANSCRIPT`. Model bazen yine de tarifi okuyor:
  her klip konuşma tanımayla denetlenip metni tutmayan yeniden üretilecek.
- Anahtar: GitHub Secrets `GEMINI_API_KEY`; üretim GitHub Actions'ta (`.github/workflows/bubu-gemini-ses.yml`).
- Ücretsiz katman günde ~17 istekte doldu; tam üretim (4302 cümle) için Google AI Pro kredisi ya da faturalandırma gerekli.
- Dinleme sayfası: https://claude.ai/artifact/XRgmkveUFQ7yD3d87AqSJg

## Üretim notları
- Ücretli 1. seviyede `gemini-3.8-flash-tts` için **günde 100 istek** sınırı var (model başına). Bu yüzden üretim
  toplu iş (batch) kipinde: `gemini-is.json` içinde `"kip": "toplu"`.
- Yanıt ham PCM değil, **tam WAV dosyası** (RIFF başlığı + data + sonda C2PA künyesi). Yalnız `data` parçası ses;
  ilk sürüm başlığı ve künyeyi de ses sanıp klip sonuna cızırtı eklemişti (düzeltildi, `pcm_al`).
- Denetim katı: tanınan kelimeler metinle birebir aynı olmalı. Model bazen "Oh,", "Haha!" ekliyor ya da tarifi okuyor.
- Yerleştirme: `python3 tools/gemini-birlestir.py <zip-açılmış-klasör> audio` ve sonra `node tools/make-sw.mjs`.
  Sonuç zip'leri GitHub'da taslak sürümlerde ("Gemini ses: parti-N").

## Üretici v2 (parti-3)
- Yalnız toplu iş; `DILIM=i/4` ile 4 paralel koşu (akış matrisi). Her dilim kendi taslak sürüm zip'ini yükler.
- Yönetmen notuna "transcript'i aynen oku, başa/sona söz ekleme" eklendi.
- Model başa "Hi!", "Oh," ya da tarifi eklerse: kelime zamanlarına bakılır, arada en az 80 ms sessizlik varsa fazlalık kesilir ve klip yeniden dinlenir (parti-2'nin 28 hatasının 24'ü böyle kurtuldu).
- Karakterli satırlar (91): tırnak içi karakter sesiyle, tırnak dışı Nini sesiyle ayrı üretilir, 0,3 sn arayla birleştirilir.
- Karşılaştırmada sayılar yazıya çevrilir, Good night/Goodnight gibi bitişik-ayrı yazım farkı sayılmaz (birleştirme aracıyla aynı kural).

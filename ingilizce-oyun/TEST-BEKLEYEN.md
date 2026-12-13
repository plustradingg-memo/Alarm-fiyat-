# Tam testi bekleyen değişiklikler

Çalışma şekli (kullanıcıyla kararlaştırıldı):
- İstek gelince hemen yapılır; yalnız kısa denetim (söz dizimi + değişen ekranın kendi testi), sonra link.
- Her değişiklik aşağıya yazılır.
- Tam test (`node test/e2e.mjs`, ~1 saat) birkaç değişiklik birikince, yeni APK'dan önce ya da kullanıcı "test et" deyince arka planda çalışır.
- Mağazaya göndermeden önce tam test şart.
- Tam test geçince liste boşaltılır.

## Bekleyenler

- Ses: 174 cümle Gemini (Autonoe) sesiyle değişti (`audio/us-*.mp3`, `audio/us.json`, `sw.js`; liste `us.json` → `gemini`). Kısa denetim: klipler çözülüyor, süreleri ve ses düzeyi makul.

# Tam testi bekleyen değişiklikler

Çalışma şekli (kullanıcıyla kararlaştırıldı):
- İstek gelince hemen yapılır; yalnız kısa denetim (söz dizimi + değişen ekranın kendi testi), sonra link.
- Her değişiklik aşağıya yazılır.
- Tam test (`node test/e2e.mjs`, ~1 saat) birkaç değişiklik birikince, yeni APK'dan önce ya da kullanıcı "test et" deyince arka planda çalışır.
- Mağazaya göndermeden önce tam test şart.
- Tam test geçince liste boşaltılır.

## Bekleyenler

- Ses: 4211 cümle Gemini sesiyle değişti (Nini: Autonoe, uyku masalı: Vindemiatrix, hikâye karakterleri kendi sesleriyle). Bütün `audio/us-*.mp3` paketleri yeniden yazıldı (48 kb/sn), `audio/us.json`, `sw.js`. Kısa denetim: tarayıcıda 602 örnek klip çözüldü, paket boyları dizinle tutuyor, ses düzeyi sabit hedefe eşit. Tam testte: hikâye ve uyku masalı akışlarında seslerin sırası ve süreleri.

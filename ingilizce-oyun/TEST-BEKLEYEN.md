# Tam testi bekleyen değişiklikler

Çalışma şekli (kullanıcıyla kararlaştırıldı):
- İstek gelince hemen yapılır; yalnız kısa denetim (söz dizimi + değişen ekranın kendi testi), sonra link.
- Her değişiklik aşağıya yazılır.
- Tam test (`node test/e2e.mjs`, ~1 saat) birkaç değişiklik birikince, yeni APK'dan önce ya da kullanıcı "test et" deyince arka planda çalışır.
- Mağazaya göndermeden önce tam test şart.
- Tam test geçince liste boşaltılır.

## Bekleyenler

(yok — son tam test: 143 testin 140'ı geçti, kalan 3 test düzeltmesiyle geçti)

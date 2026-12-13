# Tam testi bekleyen değişiklikler

Çalışma şekli (kullanıcıyla kararlaştırıldı):
- İstek gelince hemen yapılır; yalnız kısa denetim (söz dizimi + değişen ekranın kendi testi), sonra link.
- Her değişiklik aşağıya yazılır.
- Tam test (`node test/e2e.mjs`, ~1 saat) birkaç değişiklik birikince, yeni APK'dan önce ya da kullanıcı "test et" deyince arka planda çalışır.
- Mağazaya göndermeden önce tam test şart.
- Tam test geçince liste boşaltılır.

## Bekleyenler

- Ses: 4327 cümle (harf seslerinden /d/ /h/ /m/ /n/ /j/ /o/ /w/, X ve he dahil; 20 harf sesi kullanıcı seçimini bekliyor) Gemini sesiyle değişti (Nini: Autonoe, uyku masalı: Vindemiatrix, hikâye karakterleri kendi sesleriyle). Bütün `audio/us-*.mp3` paketleri yeniden yazıldı (48 kb/sn), `audio/us.json`, `sw.js`. Kısa denetim: tarayıcıda 602 örnek klip çözüldü, paket boyları dizinle tutuyor, ses düzeyi sabit hedefe eşit. Tam testte: hikâye ve uyku masalı akışlarında seslerin sırası ve süreleri.
- Sade ana sayfa (4–6 ve 7–9): en üstte büyük yeşil "Oyna" kartı (son oynanan konunun sıradaki durağı; konu bittiyse ana sayfa sırasındaki ilk yarım konu; `S.path.last` yeni alan). Hikâyeler, uyku masalları ve Dostum üç kapı olarak "Oyna"nın altında (4–6); "Dostum" bölümü 4–6'da ayrıca yok. Konu kartlarındaki "0 / 6" sayaçları ve "0 / 236 durak" görünmez (kartta yalnız çubuk). Ana sayfada 7 sn dokunulmazsa el "Oyna"yı gösterir (en çok iki kez). Konunun son durağı bitince "Tekrar" yerine "Sıradaki" sonraki konuya geçer (kitap ve yazma dersi hariç). Selamlama yazısı "Yeşil düğmeye bas" der. Kısa denetim: telefon (390×844, 360×640) görüntüsü, Oyna durağı açıyor, konu sonu sıradaki konuya geçiyor, ilgili e2e adımları.

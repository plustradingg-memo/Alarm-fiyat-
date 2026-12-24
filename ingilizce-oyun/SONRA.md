# Sonra yeniden ele alınacaklar

Şimdilik kapatılan ama silinmeyen işler. Yeni bir sürüm planlarken buraya bak.

## Okulda hangi temadasınız? (24.12.2026'da kapatıldı)

- **Neydi:** Ayarlarda sınıf ve MEB teması seçiliyordu; ana sayfada "Okulda" kartı çıkıyor, o temanın konuları öne geliyordu.
- **Neden kapandı:** Bu haliyle yetersiz bulundu. İleride daha kapsamlı haliyle yeniden değerlendirilecek.
- **Nerede:** Deneme sürümünde `okulAcik()` anahtarı kapalı. `unitBoxHTML`, `unitCardHTML`, `viewUnit`, `MEB_UNITS`, `MEB_THEMES` ve kayıttaki `S.unit` duruyor. Mağazadaki sürümde hâlâ açık.
- **Yeniden açarken düşünülecekler:** temaya özel sesli alıştırmalar ve kısa quiz, haftalık plan, "Seviye" sayfasıyla birleşme, öğretmenin sırasına göre ilerleme, tema bitince özet.

## Yaş grubu seçimi: 4–6 / 7–9 (24.12.2026'da kapatıldı)

- **Neydi:** Ayarlarda her çocuk için yaş grubu seçiliyordu; 7–9 seçilince ana sayfa Okuma, Temalar ve Tekrar düzenine geçiyordu.
- **Neden kapandı:** Yaşa göre içerik sonra geliştirilecek. Şimdilik ayarlarda yalnızca çocuk profili seçilir, herkes aynı ana sayfayı görür.
- **Nerede:** Deneme sürümünde `yasAcik()` anahtarı kapalı (`window.__yas79 = true` açar). Profildeki `age` alanı, `GROUPS` içindeki `age: '79'`, 7–9 ana sayfası, `PLAY_ORDER79`, `PLACE79` ve `profage` duruyor. Mağazadaki sürümde hâlâ açık.
- **İçerik nerede:** Okuma 1–4 "Okuma", beş tema "Temalar" başlığında; hepsi Konular altında.

## Zor sesler: Okuma 3 ve 4 (24.12.2026)

- **Neydi:** 27 harf sesinden 20'si eski sesle kaydedilmişti ve kötü duyuluyordu.
- **Ne yapıldı:** 20'sinin hepsi Nini'nin kendi kayıtlarından kesilen temiz seslerle değişti (ek ücret yok). Yeni dosyalar şimdilik yalnız deneme sayfasında: `us.json`, `us-r79.mp3`, `us-r79b.mp3`, `us-r79c.mp3`. Ana uygulamaya taşınırken `audio/` içine kopyalanır.
- **Bekleyen:** Okuma 3 (sh, ch, th) ve Okuma 4 (c, j, w, y, x, o, u) "Oyna" sırasına, quize ve seviye yüzdesine henüz girmiyor (`OKUMA_ZOR` listesi). Sesler kulakla onaylanınca liste boşaltılır.

## Deneme sürümünden ana uygulamaya taşırken (onay gelince)

- **Durak kilidi:** duraklar sırayla açılır; ayarı `S.settings.durakAcik`. `test/e2e.mjs` içindeki eski `openAll` ayarları `durakAcik` olur.
- **Oyun Parkı:** ana sürümde park 4 kelime öğrenilene kadar gizlidir (`PARK_DEMO` kapalı). 11–15 yaş bölümü için park hep açık olmalı.
- **11–15 yaş oyunları:** soruyla açılır; en iyi eşleştirme süresi `S.parkBest` alanında durur. Yalnız kaydı olan cümleler kullanılır.
- **İki dilli yazılar:** çocuk ekranlarında İngilizce büyük, Türkçesi altında küçük (`iki(en, tr)`). Büyüklerin ekranları (ayarlar, rapor, seviye, izin yazısı) Türkçedir.
- **Yürüyen Nini:** "Sıradaki"ne basınca konu yolu görünür, Nini yeni durağa yürür, durak kendiliğinden açılır (`walkNext`, `initTrail`). Yol testindeki bekleme 150 ms yerine 800 ms olur.
- **Yarış:** gerçek sürüme girmeden önce gizlilik sayfası ve iki mağazanın veri beyanı değişir (takma ad, puan, oynama zamanı ve oynanan oyunlar); "Yarıştan çık" düğmesi eklenir.

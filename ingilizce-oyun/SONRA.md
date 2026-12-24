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
- **İçerik nerede:** Okuma 1–2 "Okuma", Okuma 3–4 "Zor sesler", beş tema "Temalar" başlığında; hepsi Konular altında.

## Zor sesler: hatalı harf sesleri (24.12.2026'da ayrı başlığa alındı)

- **Durum:** Okuma 3 (sh, ch, th) ve Okuma 4 (c, j, w, y, x, o, u) ayrı başlıkta durur. "Oyna" sırasına, quize ve seviye yüzdesine girmez (`HOME_SECTIONS` içinde `bekle: 1`). Sesler düzelince `bekle` kaldırılır.
- **Ölçüm:** 27 harf sesinden yalnız 7'si Nini'nin sesiyle (d, h, m, n, j, o, w). Kalan 20'si eski sesle: a b e f g i k l p r s t ə ch sh th c u x y.
- **Okuma 1–2 de etkilenir:** ses birimi tanıyıcı e, i, l, r seslerini yanlış duyuyor ya da hiç tanımıyor; b, g, k, p, ch seslerinin sonunda "a" duyuluyor; f, s, sh, th çok kısık.
- **Düzeltme yolu:** sesleri Nini'nin kayıtlı kelimelerinden kesmek (ek ücret yok) ya da yeniden kaydettirmek. Sonuç kulakla da onaylanmalı.

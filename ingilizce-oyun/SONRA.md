# Sonra yeniden ele alınacaklar

Şimdilik kapatılan ama silinmeyen işler. Yeni bir sürüm planlarken buraya bak.

## Okulda hangi temadasınız? (24.12.2026'da kapatıldı)

- **Neydi:** Ayarlarda sınıf ve MEB teması seçiliyordu; ana sayfada "Okulda" kartı çıkıyor, o temanın konuları öne geliyordu.
- **Neden kapandı:** Bu haliyle yetersiz bulundu. İleride daha kapsamlı haliyle yeniden değerlendirilecek.
- **Nerede:** Deneme sürümünde `okulAcik()` anahtarı kapalı. `unitBoxHTML`, `unitCardHTML`, `viewUnit`, `MEB_UNITS`, `MEB_THEMES` ve kayıttaki `S.unit` duruyor. Mağazadaki sürümde hâlâ açık.
- **Yeniden açarken düşünülecekler:** temaya özel sesli alıştırmalar ve kısa quiz, haftalık plan, "Seviye" sayfasıyla birleşme, öğretmenin sırasına göre ilerleme, tema bitince özet.

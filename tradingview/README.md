# Yatay Piyasa Çift Kırılım Botu (TradingView)

Yatay giden piyasalar için TradingView stratejisi (Pine Script v6). Kripto ve forex/emtia, **15 dk – 1 saat** için ayarlandı.
Kod: [`yatay-cift-kirilim-botu.pine`](yatay-cift-kirilim-botu.pine)

## Fikir

Piyasalar çoğu zaman yatay gider. Bandın tepesinin hemen üstünde ve dibinin hemen altında stoplar birikir; fiyat bu
seviyeleri kısa süreliğine kırıp stopları alır (stop avı) ve banda geri döner. Bu bot stop avına yakalanmak yerine
**onu sinyal olarak kullanır**.

## Çift kırılım: kırılım → geri dönüş → 2. kırılım

SAT kurulumu (bandın tepesinde):

```
        av tepesi  ──┐   ← stop bunun biraz üstünde
                     │
  ━━━━ bant tepesi ━━┿━━━  1) Fiyat bandın tepesini yukarı kırar (stop avı)            → "1"
                     │     2) Birkaç bar içinde kapanış tekrar bandın içine döner      → "↩"
                     └───  3) Avın en uç fitilini yapan mumun dibi kırılır → SAT      → "ÇK SAT"

  ┄┄┄┄ bant ortası ┄┄┄┄┄  Hedef 1: pozisyonun yarısı kapanır, stop giriş fiyatına çekilir
  ━━━━ bant dibi  ━━━━━━  Hedef 2: kalan pozisyon bandın dibine biraz kala kapanır
```

AL kurulumu bandın dibinde bunun aynasıdır: dip kırılır (av), fiyat banda döner, av mumunun tepesi kırılınca AL;
hedefler bant ortası ve bant tepesi.

**Kurulum iptal olur** (gri "✗"), eğer:

- Fiyat bandın 1.5 ATR'den fazla dışına taşarsa: gerçek kırılım, trend başlıyor olabilir.
- Kapanış 3 bar içinde banda dönmezse: kırılım tuttu.
- Banda döndükten sonra yeniden bant dışında kapanırsa ya da 6 bar içinde 2. kırılım gelmezse.

**İşlem açılmaz** (gri "×"), eğer stop 3 ATR'den uzaksa, hedef 2'ye göre ödül/risk 1.5'ten küçükse ya da fiyat
bandın ortasını zaten geçmişse.

## Yatay rejim filtresi

Kurulum yalnızca piyasa yataydayken başlar:

| Koşul | Varsayılan | Neden |
|---|---|---|
| ADX | < 25 | ADX yüksekse trend vardır, uçlardan dönüş beklenmez |
| Bant genişliği | 3 – 15 ATR | Çok dar = hedef yok; çok geniş = trend |
| Seviyenin yaşı | ≥ 5 bar | Az önce yapılmış tepeyi kırmak trenddir; eski seviyede stoplar birikir |
| Choppiness (isteğe bağlı) | > 50 | Ek yatay piyasa teyidi |

Trend dönemleri grafikte gri boyanır; bu dönemlerde bot yeni kurulum aramaz.

## Pine Editör'e kurulum

1. TradingView'de grafiği açın (ör. BTCUSDT veya XAUUSD, 15 dk), alttaki **Pine Editör** sekmesine tıklayın.
2. **Aç → Yeni strateji** (Open → New strategy) seçin, editördeki örnek kodun **tamamını silin**.
3. [`yatay-cift-kirilim-botu.pine`](yatay-cift-kirilim-botu.pine) dosyasının içeriğini yapıştırın.
4. **Kaydet** → **Grafiğe ekle**. Sonuçlar alttaki **Strateji Test Edici** sekmesinde görünür.
5. Ayarlar için strateji adının yanındaki ⚙ simgesine tıklayın. **Özellikler** sekmesinde başlangıç sermayesini,
   hesap para birimini, komisyonu ve kaymayı kendi borsanıza / aracı kurumunuza göre girin.

Grafikte:

| İşaret | Anlamı |
|---|---|
| Mavi bant (tepe, orta, dip) | Yatay bant; gri ise rejim trend, kurulum aranmıyor |
| **1** | Bant dışına taşma (stop avı) |
| **↩** | Kapanış banda geri döndü |
| **ÇK AL / ÇK SAT** | 2. kırılım → işlem açıldı |
| **✗** | Kurulum iptal (kırılım gerçek çıktı) |
| **×** | 2. kırılım oldu ama işlem açılmadı (ödül/risk, stop mesafesi, filtre ya da zaten pozisyonda) |
| Kalın kırmızı / yeşil çizgiler | Açık pozisyonun stopu ve hedefleri |

Sağ üstteki panel rejimi, ADX/CHOP, bant seviyelerini, iki kurulumun o anki durumunu, pozisyonu ve test özetini gösterir.

## Başlangıç önerileri

| Piyasa | Zaman dilimi | Öneri |
|---|---|---|
| Kripto vadeli | 15 dk / 1 saat | İşlem yönü: **Her ikisi**; kaldıraç sınırı istediğiniz değer; adet adımını borsaya göre girin (BTC: 0.001) |
| Kripto spot | 15 dk / 1 saat | **Sadece AL (long)**, kaldıraç 1 |
| Forex | 15 dk / 1 saat | Seans filtresini açın (10:00–20:00 TSİ); kaldıraç 5–10; hacim filtresi kapalı kalsın |
| Altın / petrol | 15 dk / 1 saat | Avlar daha sert: `en çok taşma` 2 ATR, `stop payı` 0.3–0.5 ATR deneyin |

- **Bant uzunluğu:** 15 dk'da 50 bar ≈ 12,5 saat, 1 saatte 50 bar ≈ 2 gün. Daha uzun bant = daha önemli seviyeler, daha az sinyal.
- **Forex için fikir:** 15 dk'da `Bant uzunluğu` 32 (≈ 8 saatlik Asya seansı) ve seans filtresini Londra açılışına
  (ör. 10:00–14:00 TSİ) ayarlayarak Asya bandının Londra açılışında avlanmasını yakalamayı deneyebilirsiniz.
- **Daha fazla sinyal:** `2. kırılım` = "Banda dönüş kapanışı" (daha erken giriş), `En az ödül/risk` 1.2.
- **Daha seçici:** "Av mumunda hacim artışı" filtresini açın (kripto), Choppiness filtresini açın, `Seviyenin en az yaşı` 10.
- Parametreleri bir dönemde seçip **başka bir dönemde ve başka sembollerde** test edin; tek grafiğe aşırı uydurulmuş ayar
  canlıda tutmaz.

## Alarm ve bot (webhook) bağlantısı

Her olayda **⑦ Alarm / webhook → Mesaj şablonu** ayarından bir mesaj üretilir. Varsayılan şablon:

```json
{"sembol":"BTCUSDT","borsa":"BINANCE","islem":"short_giris","fiyat":97250.5,"stop":97810.0,"tp1":96400.0,"tp2":95620.0,"adet":0.012,"zd":"15"}
```

Yer tutucular: `{sembol}` `{borsa}` `{islem}` `{fiyat}` `{stop}` `{tp1}` `{tp2}` `{adet}` `{zd}`. Giriş mesajı stop
ve iki hedefi birlikte taşır; botunuz girişte stop + hedef emirlerini (bracket) doğrudan borsaya koyabilir. Botunuz
(3Commas, WunderTrading, PineConnector, kendi sunucunuz…) başka format istiyorsa şablonu ona göre yazın.

| `islem` | Bot ne yapmalı |
|---|---|
| `long_giris` / `short_giris` | Pozisyon aç (ters pozisyon varsa önce kapat); `stop`, `tp1`, `tp2` emirlerini koy |
| `long_kismi_cikis` / `short_kismi_cikis` | `adet` kadar kapat (hedef 1); stopu giriş fiyatına çek |
| `long_cikis` / `short_cikis` | Pozisyonun tamamını kapat |
| `long_av`, `long_donus`, `short_av`, `short_donus` | Yalnızca "Kurulum adımları için de alarm gönder" açıksa gelir; bilgi amaçlı, bot yok saymalı |

**Alarmı kurmak:** grafikte ⏰ **Alarm oluştur** → **Koşul:** "Yatay Piyasa Çift Kırılım Botu" → iki yoldan **birini** seçin:

- **A) Bot için (önerilen): "Yalnızca emir dolumları"** (Order fills only), mesaj kutusuna tam olarak
  `{{strategy.order.alert_message}}` yazın. Giriş, hedef ve stop dolumları strateji emri gerçekleştirdiğinde sırayla gelir.
- **B) Bildirim için: "Yalnızca alert() fonksiyon çağrıları"** (alert() function calls only). Girişler mum kapanışında,
  stop/hedef dolumları dolumun olduğu mumun kapanışında bildirilir.

"Emir dolumları **ve** alert() çağrıları" seçeneğini kullanmayın; her olay iki kez gelir. Webhook URL ücretli TradingView
planı gerektirir; webhook olmadan da uygulama bildirimi veya e-posta alabilirsiniz.

## Uyarılar

- Bu bir yatırım tavsiyesi değildir. Geçmiş test sonuçları gelecekteki kazancı garanti etmez.
- Yatay strateji, bant **gerçekten** kırıldığında zarar eder: stop tam av tepesinin/dibinin ötesindedir ve trend başladığında
  orası alınır. Rejim filtresi bunu azaltır ama sıfırlamaz; işlem başına riski küçük tutun (%0.5–1).
- Düşük zaman dilimlerinde komisyon ve kayma sonucu ciddi etkiler; Özellikler sekmesine gerçekçi değerler girin.
- Gerçek parayla çalıştırmadan önce birkaç hafta **paper trading** ile canlı sinyalleri izleyin.

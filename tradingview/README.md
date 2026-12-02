# Çift Kırılım Trend Botu (TradingView)

TradingView için **çift kırılım** üzerine kurulu bir trend takip stratejisi (Pine Script v6).
Kod: [`cift-kirilim-trend-botu.pine`](cift-kirilim-trend-botu.pine)

## Strateji nasıl çalışır?

**Çift kırılım** = fiyatın kısa bir pencere içinde **iki ayrı seviyeyi birden** kapanış bazında kırması:

```
AL  : Düşen trend çizgisi kırıldı (▲)  ──┐
                                          ├─ ikisi de ≤ 10 bar içinde → ÇİFT KIRILIM ─► filtreler ─► AL
      Yatay direnç kırıldı (◆)         ──┘    (son 20 barın tepesi)

SAT : Yükselen trend çizgisi kırıldı (▼) ─┐
                                          ├─ ikisi de ≤ 10 bar içinde → ÇİFT KIRILIM ─► filtreler ─► SAT
      Yatay destek kırıldı (◆)          ──┘    (son 20 barın dibi)
```

- **Düşen trend çizgisi:** onaylanmış son iki pivot tepe alçalıyorsa bu iki tepeyi birleştiren çizgi.
  **Yükselen trend çizgisi:** son iki pivot dip yükseliyorsa bu iki dibi birleştiren çizgi.
- **Yatay direnç / destek:** son N barın en yüksek / en düşük fiyatı (mevcut bar hariç).
- Her trend çizgisi yalnızca **bir** sinyal üretir; aynı kırılım tekrar tekrar işlem açmaz.
- **Filtreler** (varsayılan): kapanış **EMA 200**'ün üstünde (AL) / altında (SAT), sinyal mumunun hacmi
  ortalamanın üstünde. İsteğe bağlı: ADX trend gücü, üst zaman dilimi (ör. günlük) EMA yönü.

**Çıkışlar (trend takibi):**

| Kural | Varsayılan |
|---|---|
| İlk stop | Giriş − 2 × ATR (ya da son salınım dibi/tepesi) |
| İz süren stop (Chandelier) | Girişten beri en yüksek − 3 × ATR; stop sadece kâr yönüne gider |
| Başa baş | Fiyat 1.5R kâra geçince stop giriş fiyatına çekilir |
| Kısmi kâr al | Kapalı (açarsanız 2R'de %50 kapatır, kalanı iz süren stopla taşır) |
| Ters çift kırılım | Pozisyonu kapatır; ters yön açıksa ve filtreler uygunsa pozisyonu çevirir |

**Pozisyon büyüklüğü:** varsayılan olarak işlem başına sermayenin **%1'i riske edilir**; adet, ilk stop mesafesine göre
hesaplanır (en fazla sermayenin %95'i). Hisse ve vadelide adet tam sayıya yuvarlanır.

**Repaint yok:** Her şey kapanmış mumla hesaplanır ve emirler bir sonraki mumun açılışında gerçekleşir. Pivotlar
`sağ bar` kadar gecikmeyle onaylanır, üst zaman dilimi verisi son kapanmış mumdan alınır. Geçmişte gördüğünüz sinyaller
canlıda da aynı şekilde oluşur.

## Pine Editör'e kurulum

1. TradingView'de istediğiniz sembolün grafiğini açın, alttaki **Pine Editör** (Pine Editor) sekmesine tıklayın.
2. **Aç → Yeni strateji** (Open → New strategy) seçin ve editördeki örnek kodun **tamamını silin**.
3. [`cift-kirilim-trend-botu.pine`](cift-kirilim-trend-botu.pine) dosyasının içeriğini kopyalayıp yapıştırın.
4. **Kaydet** (Save) → **Grafiğe ekle** (Add to chart).
5. Sonuçlar alttaki **Strateji Test Edici** (Strategy Tester) sekmesinde: net kâr, işlem listesi, düşüş vb.
6. Ayarları değiştirmek için grafikteki strateji adının yanındaki ⚙ simgesine tıklayın. Komisyon ve kayma (slippage)
   **Özellikler** (Properties) sekmesindedir; kendi aracı kurumunuza göre düzenleyin.

Grafikte göreceğiniz işaretler:

| İşaret | Anlamı |
|---|---|
| Kesikli kırmızı / yeşil çizgi | Aktif düşen / yükselen trend çizgisi |
| Kalın düz çizgi | Kırılmış trend çizgisi |
| Basamaklı çizgiler | Yatay direnç (üst) ve destek (alt) |
| ▲ ▼ küçük üçgen | Trend çizgisi kırılımı |
| ◆ küçük elmas | Yatay seviye kırılımı |
| **ÇK AL / ÇK SAT** etiketi | Çift kırılım + filtreler → işlem açıldı |
| Gri × | Çift kırılım oldu ama filtreye takıldı (ya da zaten pozisyondaydı) |
| Kalın kırmızı / yeşil çizgi | Açık pozisyonun stop seviyesi |

Sağ üstteki **bilgi paneli** trend yönünü, aktif çizgileri, pozisyonu, stopu ve test özetini gösterir.

## Başlangıç önerileri

| Piyasa | Zaman dilimi | Öneri |
|---|---|---|
| BIST hisseleri | Günlük | İşlem yönü: **Sadece AL**; komisyon ~%0.04–0.2 |
| Kripto (spot) | 4 saat / Günlük | **Sadece AL**; üst ZD filtresi: 1G |
| Kripto (vadeli) | 1 saat / 4 saat | **Her ikisi**; üst ZD filtresi: 4S veya 1G |
| Forex / emtia | 1 saat / 4 saat | Hacim filtresi hacim verisi yoksa kendiliğinden devre dışı kalır |

İnce ayar ipuçları:

- **Daha az ama daha kaliteli sinyal:** `Kırılım payı` 0.1–0.3, `Çift kırılım penceresi` 3–5, ADX filtresini açın.
- **Daha fazla sinyal:** `Pivot: sol bar` 3, `Yatay seviye uzunluğu` 10–15.
- **Dipten dönüşleri de yakalamak** (klasik "düşen trend + yatay direnç" çift kırılımı) için EMA filtresini kapatın;
  bu durumda strateji trend takibinden çok dönüş yakalamaya kayar.
- Optimizasyon yaparken parametreleri bir dönemde seçip **başka bir dönemde** (veya başka sembollerde) test edin;
  tek bir grafiğe aşırı uydurulmuş ayarlar canlıda tutmaz.

## Alarm ve bot (webhook) bağlantısı

Strateji, her olayda **⑦ Alarm / webhook → Mesaj şablonu** ayarından bir mesaj üretir. Varsayılan şablon JSON'dur:

```json
{"sembol":"THYAO","borsa":"BIST","islem":"long_giris","fiyat":312.5,"stop":298.1,"adet":21,"zd":"1D"}
```

Yer tutucular: `{sembol}` `{borsa}` `{islem}` `{fiyat}` `{stop}` `{adet}` `{zd}`. Botunuz (3Commas, WunderTrading,
PineConnector, kendi sunucunuz…) başka bir format istiyorsa şablonu ona göre değiştirmeniz yeterli.

| `islem` | Bot ne yapmalı |
|---|---|
| `long_giris` | Long aç (açık short varsa önce kapat). `stop` = ilk stop seviyesi |
| `short_giris` | Short aç (açık long varsa önce kapat) |
| `long_kismi_cikis` / `short_kismi_cikis` | Pozisyonun `adet` kadarını kapat |
| `long_cikis` / `short_cikis` | Pozisyonun tamamını kapat |

**Alarmı kurmak:** grafikte ⏰ **Alarm oluştur** → **Koşul:** "Çift Kırılım Trend Botu" → sonra iki yoldan **birini** seçin:

- **A) Bot için (önerilen): "Yalnızca emir dolumları"** (Order fills only) ve mesaj kutusuna tam olarak
  `{{strategy.order.alert_message}}` yazın. Girişler, stoplar, iz süren stop ve kısmi kâr satışları, strateji emri
  gerçekleştirdiği anda doğru sırayla gönderilir.
- **B) Bildirim için: "Yalnızca alert() fonksiyon çağrıları"** (alert() function calls only). Mesaj şablondan otomatik
  gelir. Girişler mum kapanışında, stop çıkışları ise stopun tetiklendiği mumun kapanışında bildirilir.

"Emir dolumları **ve** alert() çağrıları" seçeneğini kullanmayın; her olay iki kez gönderilir.
Bildirimler sekmesinde **Webhook URL** kutusuna botunuzun adresini yazın (webhook ücretli TradingView planı gerektirir).
Webhook olmadan da TradingView uygulama bildirimi veya e-postayla sinyalleri alabilirsiniz.

## Uyarılar

- Bu bir yatırım tavsiyesi değildir. Geçmiş test sonuçları gelecekteki kazancı garanti etmez.
- Gerçek parayla çalıştırmadan önce birkaç hafta **kağıt üzerinde işlem** (paper trading) ile canlı sinyalleri izleyin.
- Komisyon ve kayma ayarlarını gerçekçi girin; düşük zaman dilimlerinde maliyet sonuçları ciddi biçimde değiştirir.
- Trend takip sistemleri genellikle **%35–45 kazanma oranıyla** çalışır: çok sayıda küçük zarar, az sayıda büyük kazanç.
  Art arda zararlar normaldir; risk yüzdesini buna göre seçin.

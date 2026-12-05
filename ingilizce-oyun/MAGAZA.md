# Mağaza hazırlığı: Google Play ve App Store

Bu belge, uygulamanın mağazalara çıkması için neyin hazır olduğunu, senin yapman gereken adımları ve mağaza formlarına yazılacak cevapları toplar.

## Durum (5 Aralık 2026)

**Hazır olanlar**
- Android ve iOS projesi (`mobil/`, Capacitor 8.6.2). Bütün oyun dosyaları uygulamanın içinde: internet izni gerekmeden, ilk açılıştan itibaren internetsiz çalışır.
- Bubu simgeleri ve açılış görüntüleri (`mobil/make-native-icons.mjs`). Telefonun ana ekranındaki ad kısa: **Bubu**.
- Uygulamaya özel davranışlar (`index.html`):
  - Android geri tuşu önce açık pencereyi kapatır, sonra etkinlikten ve konudan çıkar. Ana sayfada uygulamayı kapatmaz, arka plana alır.
  - Çocuğun ilerlemesi ayrıca uygulamanın kalıcı alanına yedeklenir. İşletim sistemi tarayıcı belleğini silerse ilerleme geri gelir.
  - iPhone'un sessiz düğmesi açıkken de ses gelir.
- 7–9 yaş bölümü: ebeveyn çocuğun profilinde yaşı seçince okumaya başlangıç konuları öne çıkar (4 konu, 33 durak).
- Lisans notları ebeveyn köşesinde. Resimler Microsoft Fluent Emoji (MIT), yazı tipleri OFL lisanslı.
- Gizlilik politikası (`gizlilik.html`, Türkçe ve İngilizce). Site açılınca adresi: `https://plustradingg-memo.github.io/Alarm-fiyat-/gizlilik.html`.
  - **Site henüz açık değil:** GitHub'da depo **Settings → Pages → Build and deployment → Source: “GitHub Actions”** seçilmeli. Seçilmediği için “Bubu ile İngilizce sitesi” iş akışı her gönderimde hata veriyor. Mağazalar gizlilik politikası adresini zorunlu istiyor.
- Otomatik deneme derlemesi (`.github/workflows/bubu-mobil.yml`):
  - Her gönderimde imzasız bir Android deneme APK'sı ve iOS simülatör derlemesi üretilir.
  - APK'yı GitHub'da **Actions → “Bubu mobil uygulama” → son çalışma → Artifacts → bubu-android-deneme** yolundan indirirsin.
  - Telefonda kurmak için “bilinmeyen kaynaklardan yükleme”ye izin vermen gerekir.

**Karar bekleyenler**
1. **Ad.** Çocuk uygulamalarında “Bubbu” (Bubadu), App Store'da “BUBU” adlı bir İngilizce oyunu ve Lingubi'nin “Bubi” karakteri var. Mağazaya yüklemeden önce isme karar verilmeli; TÜRKPATENT'te 9. ve 41. sınıf araştırması önerilir.
2. **Paket kimliği.** Şimdilik `com.bubuingilizce.app`. Mağazaya ilk yüklemeden sonra **asla değişmez**; ada karar verilince kesinleştirilir.
3. **Fiyat.** Ücretsiz mi, tek seferlik ücretli mi? Uygulama içi satın alma ve reklam yok, öyle kalması önerilir.
4. **İletişim e-postası.** Mağaza sayfasında ve gizlilik politikasında herkese görünür. Ayrı bir e-posta açman önerilir. Gizlilik sayfasındaki `[İLETİŞİM E-POSTASI]` yerine yazılacak.

## Senin yapacakların (sırayla)

1. **Ad kararı ve marka araştırması.** turkpatent.gov.tr → Marka Araştırma → “Bubu” (ve seçeceğin ad), 9. sınıf (yazılım) ve 41. sınıf (eğitim).
2. **İletişim e-postası** aç ve bana yaz. Gizlilik sayfasına ben eklerim.
3. **Google Play Console hesabı:** play.google.com/console → tek seferlik **25 dolar**, kimlik doğrulama.
   - **Kişisel hesap:** Üretime çıkmadan önce **en az 12 testçiyle, aralıksız 14 gün kapalı test** zorunlu (Kasım 2023'ten sonra açılan kişisel hesaplar). Testçiler aile ve arkadaşlar olabilir, Google hesabıyla katılırlar.
   - **Kuruluş hesabı:** Bu test şartı yok, ama D-U-N-S numarası gerekir (almak 30 güne kadar sürebilir).
   - Geliştirici adı ve iletişim e-postası mağazada herkese görünür.
4. **Apple Developer Program:** developer.apple.com → yıllık **99 dolar**.
   - Bireysel hesapta satıcı olarak kendi adın görünür. Kuruluşta D-U-N-S gerekir.
   - AB ülkelerinde yayınlarsan Apple “tacir” bilgisi (adres, telefon) ister ve bunları gösterir. İstersen ilk sürümü yalnızca Türkiye'de yayınlarsın.
   - Mac şart değil: paketleme ve TestFlight'a yükleme GitHub'ın Mac makinesinde otomatik yapılabilir.
5. **İmza anahtarları:** Hesaplar açılınca birlikte yapacağız.
   - Android yükleme anahtarı ve Apple App Store Connect API anahtarı **GitHub Secrets**'a girilir. Ben anahtarları görmem, sohbete de yazılmaz.
   - Sonra imzalı paketleri üreten ve yükleyen iş akışını eklerim.

## Mağaza metinleri

Sınırlar: ad 30, Google kısa açıklama 80, Apple alt başlık 30, Apple anahtar kelimeler 100 karakter. Aşağıdakiler sınırların içinde (sayıldı).

**Ad:** Bubu ile İngilizce (18)

**Google Play kısa açıklama**
- TR (77): Okul öncesine oyunlarla İngilizce: kelimeler, kitaplar, şarkılar. Reklam yok.
- EN (78): English for little kids through play: words, books, songs. No ads, no account.

**App Store alt başlık**
- TR (30): Oyunlarla İngilizce, reklamsız
- EN (26): Learn English through play

**App Store anahtar kelimeler**
- TR (94): ingilizce,çocuk,okul öncesi,kelime,oyun,masal,şarkı,sayılar,renkler,hayvanlar,harfler,anaokulu
- EN (91): english,kids,preschool,toddler,words,phonics,stories,songs,numbers,colors,animals,abc,learn

**Uzun açıklama (TR)**

> Bubu ile İngilizce, 4–6 yaş çocukların okuma bilmeden, tek başına oynayarak İngilizce öğrendiği bir uygulamadır. Sevimli baykuş Bubu her şeyi İngilizce söyler; çocuk dokunur, dinler, bulur ve oynar.
>
> • 18 konu, 184 durak: selamlaşma, hayvanlar, renkler ve şekiller, yiyecekler, vücudumuz ve ailemiz, evimiz ve kıyafetler, doğa ve hava, oyunlar ve duygular, zıtlıklar, günlük rutin, mevsimler, harfler, 1'den 30'a sayılar
> • Her konu bir patika: Bubu sıradaki durağa yürür, çocuk okumadan nerede olduğunu görür
> • Resimli kitaplar ve dallanan maceralar; karakterler kendi sesleriyle konuşur
> • Yumuşak sesli, yavaş anlatılan uyku masalları ve hafif bir ninni
> • Minik Dostum: yedi hayvandan birini sahiplen; besle, yıkat, giydir, veterinere götür, birlikte dans et
> • Şarkılar, tekerlemeler, sayma ve eşleştirme oyunları, rakam çizme
> • Ceza yok: yanlışta ipucu verilir, hiçbir şey kaybedilmez; rastgele ödül ve günlük seri baskısı yok
> • Ebeveyn köşesi: ilerleme raporu, evde yapılacak küçük görevler, birden çok çocuk profili
> • 7–9 yaş için okumaya başlangıç: harf sesleri, sesleri birleştirerek okuma, kelime yazma, okul ve sınıf konuşmaları, 4 okuma kitabı (ebeveyn profilde yaşı seçer)
> • Tamamen internetsiz çalışır
>
> Reklam yok. Uygulama içi satın alma yok. Hesap yok. Mikrofon ve kamera kullanılmaz. Hiçbir kişisel veri toplanmaz; çocuğun ilerlemesi yalnızca cihazda kalır.

**Uzun açıklama (EN)**

> Bubu ile İngilizce helps children aged 4–6 learn English on their own through play, before they can read. Bubu the friendly owl says everything in English; the child taps, listens, finds and plays.
>
> • 18 topics, 184 stops: greetings, animals, colours and shapes, food, body and family, home and clothes, nature and weather, play and feelings, opposites, daily routine, seasons, letters, numbers 1 to 30
> • Every topic is a winding path: Bubu walks to the next stop, so children always know where they are
> • Picture books and branching adventures, with characters speaking in their own voices
> • Gentle, slow bedtime stories with a soft lullaby
> • My Little Pet: adopt one of seven animals; feed, bathe, dress, visit the vet and dance together
> • Songs, chants, counting and matching games, number tracing
> • No punishment: wrong answers get hints, nothing is ever lost; no random rewards and no streak pressure
> • Parent corner: progress report, little tasks to do at home, several child profiles
> • For ages 7–9, first steps in reading: letter sounds, blending sounds into words, spelling, school and classroom talk, 4 reader books (parents choose the age in the profile)
> • Works completely offline
>
> No ads. No in-app purchases. No account. No microphone or camera. No personal data is collected; the child’s progress stays on the device.

## Formlara verilecek cevaplar

### Google Play Console
- **Uygulama mı oyun mu:** Uygulama · **Kategori:** Eğitim · **Ücretsiz/ücretli:** karar bekliyor
- **Hedef kitle ve içerik:** “5 yaş ve altı” ve “6–8” (7–9 yaş bölümü olduğu için “9–12” de işaretlenebilir; asıl kitle 4–6). Uygulama çocuklara yöneliktir, bu yüzden **Aileler politikası** geçerlidir. Reklam, satın alma ve veri toplama olmadığı için ek bir şey gerekmez.
- **Reklamlar:** Reklam içermiyor.
- **Uygulama erişimi:** Bütün işlevler kısıtlamasız (giriş yok).
- **Veri güvenliği:**
  - “Uygulamanız gerekli kullanıcı veri türlerinden herhangi birini topluyor veya paylaşıyor mu?” → **Hayır**.
  - Ebeveynin yazdığı çocuk adı yalnızca cihazda saklanır, cihazdan çıkmaz. Google'ın tanımında bu “toplama” sayılmaz.
- **İçerik derecelendirmesi (IARC anketi):** Kategori “Referans, haber veya eğitim”. Şiddet, korku, cinsellik, küfür, kumar, uyuşturucu, kullanıcılar arası iletişim, konum paylaşımı, dijital satın alma: hepsine **Hayır**. Beklenen sonuç: PEGI 3 / Everyone.
- **Haber, sağlık, finans, devlet uygulaması:** Hayır.
- **Teacher Approved (öğretmen onaylı):** Aileler politikasına uyan uygulamalar değerlendirmeye alınabilir; seçilme garantisi yoktur.

### App Store Connect
- **Kategori:** Eğitim. **Kids** kategorisi seçilirse tek bir yaş bandı seçilir: asıl kitle 4–6 olduğu için “5 ve altı” önerilir (7–9 bölümü de var; “6–8” de seçilebilir).
  - Kids kategorisinde dış bağlantı, satın alma ve izin isteği için ebeveyn kapısı gerekir. Uygulamada bunların hiçbiri yok. Ebeveyn köşesi zaten basılı tutarak açılıyor.
- **Uygulama gizliliği:** “Veri toplanmıyor” (Data Not Collected).
- **Yaş derecelendirmesi:** Bütün sorulara “Yok”. Beklenen sonuç: 4+.
- **Şifreleme beyanı:** Standart dışı şifreleme yok. Bu beyan `Info.plist` içinde hazır, her yüklemede ayrıca sorulmaz.
- **Gizlilik politikası adresi:** `…/gizlilik.html` (site açılınca).

## Görseller

| Ne | Boyut | Durum |
|---|---|---|
| Google Play simgesi | 512×512 PNG | `icons/icon-512.png` |
| App Store simgesi | 1024×1024, saydamsız | projede (`mobil/ios/…/AppIcon-512@2x.png`) |
| Google Play öne çıkan görsel | 1024×500 | ad kesinleşince üretilecek |
| Google Play telefon ekran görüntüleri | 1080×1920, 2–8 adet | `mobil/make-store-shots.mjs` ile üretilir |
| App Store iPhone 6,9" | 1320×2868 | aynı araçla |
| App Store iPad 13" | 2064×2752 | aynı araçla (uygulama iPad'de de çalıştığı için gerekli) |

## Teknik notlar
- **Destek:** Android 7.0 ve üstü (minSdk 24, hedef SDK 36); iOS 15 ve üstü; iPhone ve iPad.
- **Sürüm numarası:**
  - Android: `mobil/android/app/build.gradle` → `versionCode` (her yüklemede bir artar) ve `versionName`.
  - iOS: Xcode projesinde `MARKETING_VERSION` ve `CURRENT_PROJECT_VERSION`.
- **Oyun değişince paketi güncellemek:** `cd mobil && npm run sync`. Bu komut oyun dosyalarını `www/`'ye toplar, Android ve iOS projesine kopyalar. Otomatik derleme bunu kendisi yapar.
- **Simgeleri yeniden üretmek:** `cd mobil && npm run icons`
- **Mağaza sürümünde kapalı olanlar:** Service worker, “Ana ekrana ekle”, ses paketi indirme. Hepsi zaten uygulamanın içinde.

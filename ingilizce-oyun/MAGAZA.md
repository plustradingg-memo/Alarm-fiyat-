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
- İmzalı mağaza paketi iş akışı (`.github/workflows/bubu-magaza.yml`): Google Play için imzalı AAB, App Store için TestFlight'a otomatik yükleme. Anahtarlar girilince çalışır, adımlar aşağıda: **“İmzalı paketler”**.

**Karar bekleyenler**
1. **Ad ve baykuşun adı: marka vekiline danışılıyor.** Cevap gelene kadar mağazaya yükleme yapılmaz.
   - **Önemli bulgu:** Brezilya yapımı “Bubu and the Little Owls” (Bubu e as Corujinhas, 2018) adlı çocuk dizisinin kahramanı **Bubu adında bir baykuş**.
     - Yan dizisi **“Learn with Bubu”** küçük çocuklara İngilizce öğretiyor.
     - Dizi Apple TV ve Prime Video'da, Prime Video'nun Türkiye sayfasında da var.
     - Araştırmaya göre ABD'de “BUBU AND THE LITTLE OWLS” adına tescilli bir marka da var (kayıt no 6091652). Bunu ayrıca doğrulayamadım.
     - Bizim uygulamada da Bubu adlı bir baykuş çocuklara İngilizce öğretiyor: ad, hayvan ve konu aynı.
   - **Diğer benzer adlar:**
     - Türkiye'de “Bubu” adlı bir çocuk boya ve kırtasiye markası satılıyor.
     - Mağazalarda “Bubbu” (Bubadu, sanal evcil hayvan oyunu; Bubbu School 6–8 yaşa İngilizce kelime öğretiyor) ve “BUBU English Learning RPG” var.
     - Lingubi'nin rehber karakteri “Bubi” (bir robot).
   - **Mağaza adı adayı (beğenilen): “Huhu İngilizce”**, ana ekranda “Huhu”. Baykuşun adı da Huhu olabilir (“Thank you, Huhu!”).
     - Web aramasında aynı türde bir uygulama çıkmadı; yalnız “Huhu Games” adlı bir aile kelime oyunu ve Yeni Zelanda'da Maori dilinde bir çocuk programı var.
     - Diğer adaylar: “Hello Baykuş: İngilizce Öğren” (çakışma bulunamadı), “Baykuş Bubu ile İngilizce” (dizi yüzünden riskli).
   - **Marka vekiline sorulacaklar:**
     - Bubu adlı baykuşun İngilizce öğreten bir uygulamada kullanılması, Brezilya dizisinin ve markasının hakları açısından Türkiye'de ve yayınlanacak ülkelerde sorun olur mu?
     - TÜRKPATENT'te ve WIPO Global Brand Database'de “Bubu” ve “Huhu” için 9. sınıf (yazılım) ve 41. sınıf (eğitim, eğlence) araştırması. İleride oyuncak veya kitap düşünülürse 16. ve 28. sınıflar da.
     - “Huhu İngilizce” tescil ettirilebilir mi?
   - **Baykuşun adı değişirse ne yapılır:** Adın geçtiği yazılar değişir ve yaklaşık 200 ses kaydı aynı seslerle yeniden üretilir. Kayıtlı ilerleme bozulmaz. Bunu ben yaparım; sesleri dinleyemediğim için kontrolü sen yaparsın.
2. **Paket kimliği.** Şimdilik `com.bubuingilizce.app`. Mağazaya ilk yüklemeden sonra **asla değişmez**. Ad Huhu olursa ilk yüklemeden önce `com.huhuingilizce.app` gibi yeni ada uygun bir kimliğe geçilmeli (Android, iOS, iş akışı ve belgeler; bunu ben yaparım).
3. **Fiyat.** Ücretsiz mi, tek seferlik ücretli mi? Uygulama içi satın alma ve reklam yok, öyle kalması önerilir.
   - Google Play'de ücretsiz yayınlanan uygulama sonradan ücretliye çevrilemez (ücretliden ücretsize geçilebilir). Karar ilk yayından önce verilmeli.
4. **İletişim e-postası.** Mağaza sayfasında ve gizlilik politikasında herkese görünür. Ayrı bir e-posta açman önerilir. Gizlilik sayfasındaki `[İLETİŞİM E-POSTASI]` yerine yazılacak.

## Senin yapacakların (sırayla)

1. **Ad kararı:** marka vekiline yukarıdaki soruları sor. Cevaba göre baykuşun adı, mağaza adı ve paket kimliği kesinleşir.
2. **İletişim e-postası** aç ve bana yaz. Gizlilik sayfasına ben eklerim.
3. **Google Play Console hesabı:** play.google.com/console → tek seferlik **25 dolar**, kimlik doğrulama.
   - **Kişisel hesap:** Üretime çıkmadan önce **en az 12 testçiyle, aralıksız 14 gün kapalı test** zorunlu (Kasım 2023'ten sonra açılan kişisel hesaplar). Testçiler aile ve arkadaşlar olabilir, Google hesabıyla katılırlar.
   - **Kuruluş hesabı:** Bu test şartı yok, ama D-U-N-S numarası gerekir (almak 30 güne kadar sürebilir).
   - Geliştirici adı ve iletişim e-postası mağazada herkese görünür.
4. **Apple Developer Program:** developer.apple.com → yıllık **99 dolar**.
   - Bireysel hesapta satıcı olarak kendi adın görünür. Kuruluşta D-U-N-S gerekir.
   - AB ülkelerinde yayınlarsan Apple “tacir” bilgisi (adres, telefon) ister ve bunları gösterir. İstersen ilk sürümü yalnızca Türkiye'de yayınlarsın.
   - Mac şart değil: paketleme ve TestFlight'a yükleme GitHub'ın Mac makinesinde otomatik yapılabilir.
5. **İmza anahtarları ve ilk paketler:** aşağıdaki **“İmzalı paketler”** bölümü, adım adım.
   - Anahtarlar yalnızca **GitHub Secrets**'a girilir. Ben anahtarları görmem, sohbete de yazılmaz.

## İmzalı paketler

İş akışının adı GitHub'da **“Bubu mağaza paketi (imzalı)”**. Anahtarlar yalnızca GitHub Secrets'ta durur; depoda, çalışma kayıtlarında ve sohbette görünmez.

**Secret eklemek:** GitHub → depo → **Settings → Secrets and variables → Actions → New repository secret**. Ad ve değer girilir, kaydedilir. Kaydedilen değer bir daha görüntülenemez, yalnızca değiştirilebilir.

**Bir çalışmayı yeniden çalıştırmak:** GitHub → **Actions** → soldan **“Bubu mağaza paketi (imzalı)”** → en üstteki (en yeni) çalışma → sağ üstte **Re-run jobs → Re-run all jobs**. Çalışma bitince sayfanın üstündeki özet ne yapılacağını Türkçe yazar.

**Depo herkese açık.** Çalışma kayıtları ve indirilecek dosyalar (Artifacts) GitHub hesabı olan herkese görünür. Bu yüzden:
- Android anahtar dosyası parolayla kilitli üretilir. Parola **en az 20 karakter** olmalı (örneğin birbiriyle ilgisiz 5–6 kelime). Parolayı bir yere yaz ve sakla.
- Anahtar indirmesi 1 gün sonra kendiliğinden silinir. İndirdikten hemen sonra çalışma sayfasından sen de sil (Artifacts satırındaki çöp kutusu).
- Google Play'in “Uygulama imzalama” özelliği açıkken (varsayılan), yükleme anahtarı kaybolsa ya da başkasının eline geçse bile Play Console'dan yenisi istenebilir.

### Google Play (Android)
1. Play Console → **Uygulama oluştur**. Ad sonradan değiştirilebilir. Ücretsiz/ücretli seçimine dikkat: yukarıdaki fiyat notu.
2. Secret: **ANDROID_KEYSTORE_PASSWORD** = kendi uydurduğun uzun parola.
3. İş akışını yeniden çalıştır. Özette “yükleme anahtarı üretildi” yazar.
4. Artifacts → **bubu-android-anahtar** dosyasını indir ve aç:
   - **ANDROID_KEYSTORE_BASE64.txt** içindeki metnin hepsini kopyala → secret **ANDROID_KEYSTORE_BASE64**.
   - **bubu-upload.p12** dosyasını parolanla birlikte güvenli bir yerde sakla (yedek).
   - İndirmeyi çalışma sayfasından sil.
5. İş akışını yeniden çalıştır. Artifacts → **bubu-google-play-1.0-1** → içindeki **app-release.aab**.
6. Play Console → **Test et ve yayınla → Test → Kapalı test → Yeni sürüm oluştur** → AAB'yi yükle. “Google Play Uygulama İmzalama” sorulursa kabul et.
   - **Paket kimliği (`com.bubuingilizce.app`) bu ilk yüklemede kesinleşir.**
   - İlk yükleme elle yapılmak zorunda. İstersen sonraki sürümler için Play'e otomatik yüklemeyi de eklerim.
7. Kişisel hesapta üretime çıkmadan önce 12 testçiyle 14 gün kapalı test.

### App Store (iOS)
1. developer.apple.com → **Certificates, IDs & Profiles → Identifiers → +** → App IDs → App → **Explicit** Bundle ID: `com.bubuingilizce.app`, açıklama “Bubu”. Ek özellik seçmeye gerek yok.
2. appstoreconnect.apple.com → **Uygulamalar → + → Yeni Uygulama**: iOS, ad (sonradan değiştirilebilir; App Store'da başka bir uygulamada kullanılmıyor olmalı), birincil dil, Bundle ID `com.bubuingilizce.app`, SKU `bubu-ingilizce`.
3. App Store Connect → **Kullanıcılar ve Erişim → Entegrasyonlar → App Store Connect API → Ekip Anahtarları**. İlk kez açıyorsan önce **Erişim İste**.
   - **+** ile anahtar oluştur: ad “GitHub”, erişim **Admin** (Apple'ın bulut imzası için gerekli).
   - Sayfanın üstündeki **Issuer ID** → secret **APPSTORE_ISSUER_ID**.
   - Anahtarın **Key ID**'si → secret **APPSTORE_KEY_ID**.
   - **API Anahtarını İndir** → `AuthKey_….p8` dosyası. **Yalnızca bir kez indirilebilir.** Metin düzenleyiciyle aç, `-----BEGIN PRIVATE KEY-----` ve `-----END PRIVATE KEY-----` satırları dahil hepsini kopyala → secret **APPSTORE_API_KEY**. Dosyayı güvenli bir yerde sakla.
4. developer.apple.com → **Account → Membership details → Team ID** (10 karakter) → secret **APPLE_TEAM_ID**.
5. İş akışını yeniden çalıştır. Paket imzalanıp TestFlight'a yüklenir; 10–30 dakika sonra App Store Connect → **TestFlight** sekmesinde görünür. Kendi iPhone'una **TestFlight** uygulamasıyla kurarsın.

### Yeni sürüm çıkarmak
- `mobil/surum.json` iki sayı tutar: **surum** (mağazada görünen sürüm: 1.0, 1.1…) ve **derleme** (her yüklemede bir artar; mağazalar aynı derleme numarasını ikinci kez kabul etmez).
- Bana “yeni sürüm çıkar” demen yeterli: numarayı artırırım, gönderince iş akışı kendiliğinden çalışır, Android paketi hazırlanır ve iOS TestFlight'a gider.
- İş akışı dosyası değişince yalnızca deneme yapılır (geçici anahtarla, hiçbir yere yüklenmez).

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
- **Tablet:** Kısa kenarı 700 pikselden büyük ekranlarda (iPad, 8–13 inç Android tabletler) sayfa büyütülür; düzen kısa kenarı 600 piksel olan bir ekrana göre kurulur. Telefonlarda değişiklik yok. Android'de `MainActivity` WebView'e sayfanın viewport genişliğini kullandırır; iOS'ta iPad mobil içerik modunda açılır. CI'da tablet emülatörü ve iPad simülatörüyle denenir.
- **Sürüm numarası:** `mobil/surum.json`. İş akışı Android'e `-PbubuVersionCode`/`-PbubuVersionName`, iOS'a `CURRENT_PROJECT_VERSION`/`MARKETING_VERSION` olarak verir. Elle derlemede varsayılan 1 / 1.0.
- **Oyun değişince paketi güncellemek:** `cd mobil && npm run sync`. Bu komut oyun dosyalarını `www/`'ye toplar, Android ve iOS projesine kopyalar. Otomatik derleme bunu kendisi yapar.
- **Simgeleri yeniden üretmek:** `cd mobil && npm run icons`
- **Mağaza sürümünde kapalı olanlar:** Service worker, “Ana ekrana ekle”, ses paketi indirme. Hepsi zaten uygulamanın içinde.

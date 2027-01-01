# Mağaza hazırlığı: Google Play ve App Store

Bu belge, uygulamanın mağazalara çıkması için neyin hazır olduğunu, senin yapman gereken adımları ve mağaza formlarına yazılacak cevapları toplar.

## Durum (5 Aralık 2026)

**Hazır olanlar**
- Android ve iOS projesi (`mobil/`, Capacitor 8.6.2). Bütün oyun dosyaları uygulamanın içinde: internet izni gerekmeden, ilk açılıştan itibaren internetsiz çalışır.
- Nini simgeleri ve açılış görüntüleri (`mobil/make-native-icons.mjs`). Telefonun ana ekranındaki ad kısa: **Nini**.
- Uygulamaya özel davranışlar (`index.html`):
  - Android geri tuşu önce açık pencereyi kapatır, sonra etkinlikten ve konudan çıkar. Ana sayfada uygulamayı kapatmaz, arka plana alır.
  - Çocuğun ilerlemesi ayrıca uygulamanın kalıcı alanına yedeklenir. İşletim sistemi tarayıcı belleğini silerse ilerleme geri gelir.
  - iPhone'un sessiz düğmesi açıkken de ses gelir.
- Bütün konular ana sayfada başlıklar altında (33 konu, 328 durak; mağaza metninde “320'den fazla” yazar ki her sürümde doğru kalsın). Yaş seçimi yok; duraklar sırayla açılır, sayılar hep açık. Ebeveyn seviye quiz'iyle bilinen bölümleri geçebilir.
- Lisans notları ebeveyn köşesinde. Resimler Microsoft Fluent Emoji (MIT), yazı tipleri OFL lisanslı.
- Gizlilik politikası (`gizlilik.html`, Türkçe ve İngilizce). Site açılınca adresi: `https://plustradingg-memo.github.io/Alarm-fiyat-/gizlilik.html`.
  - **Site henüz açık değil:** GitHub'da depo **Settings → Pages → Build and deployment → Source: “GitHub Actions”** seçilmeli. Seçilmediği için “Nini ile İngilizce sitesi” iş akışı her gönderimde hata veriyor. Mağazalar gizlilik politikası adresini zorunlu istiyor.
- Otomatik deneme derlemesi (`.github/workflows/bubu-mobil.yml`):
  - Her gönderimde imzasız bir Android deneme APK'sı ve iOS simülatör derlemesi üretilir.
  - APK'yı GitHub'da **Actions → “Nini mobil uygulama” → son çalışma → Artifacts → nini-android-deneme** yolundan indirirsin.
  - Telefonda kurmak için “bilinmeyen kaynaklardan yükleme”ye izin vermen gerekir.
- İmzalı mağaza paketi iş akışı (`.github/workflows/bubu-magaza.yml`): Google Play için imzalı AAB, App Store için TestFlight'a otomatik yükleme. Anahtarlar girilince çalışır, adımlar aşağıda: **“İmzalı paketler”**.

**Kararlar**
1. **Ad: “Nini ile İngilizce” (5 Aralık 2026). Marka vekiline soruldu, sorun yok (6 Aralık 2026).** Baykuşun adı Nini, telefonun ana ekranında “Nini”, paket kimliği `com.niniingilizce.app`. Mağazaya ilk yüklemeden önce vekilin cevabı beklenmeli.
   - **Neden değişti:** Önceki ad Bubu'ydu. Brezilya yapımı “Bubu and the Little Owls” (Bubu e as Corujinhas, 2018) dizisinin kahramanı da **Bubu adında bir baykuş**, yan dizisi “Learn with Bubu” küçük çocuklara İngilizce öğretiyor (Apple TV ve Prime Video'da, Prime Video'nun Türkiye sayfasında da var). ABD'de “BUBU AND THE LITTLE OWLS” adına tescilli bir marka olduğu da yazılıyor (kayıt no 6091652; ayrıca doğrulayamadım). Ad, hayvan ve konu aynı olduğu için ad değiştirildi.
   - **“Nini” araştırması (web araması):** İngilizce öğreten Nini adlı bir baykuş ya da “Nini” adlı bir İngilizce uygulaması bulunamadı. Benzer adlar:
     - “Nini learns to count” (Tangible Fun): sayma öğreten bir çocuk uygulaması.
     - NiniNana (22MEDIA): kahramanı Nini adlı bir tavşan, 2–6 yaş için.
     - Pinkfong'un “Ninimo” adlı kedi karakteri; “Ni Ni's Treehouse”; uyku masalı uygulaması “Ninni”.
     - Türkçede “nini” bebek dilinde uyku demek. Uygulamadaki uyku masallarıyla uyumlu, ama ad aramasında uyku içerikleri de çıkar.
   - **Marka vekiline sorulacaklar:**
     - TÜRKPATENT'te ve WIPO Global Brand Database'de “Nini” ve “Nini ile İngilizce” için 9. sınıf (yazılım) ve 41. sınıf (eğitim, eğlence) araştırması. İleride oyuncak veya kitap düşünülürse 16. ve 28. sınıflar da.
     - Yukarıdaki benzer adlar (özellikle çocuk uygulamaları) sorun olur mu? “Nini ile İngilizce” tescil ettirilebilir mi?
   - **Vekil itiraz ederse:** ad, ilk yüklemeden önce yine değiştirilebilir. Yazılar değişir, adın geçtiği yaklaşık 200 ses kaydı aynı seslerle yeniden üretilir, paket kimliği yeni ada göre değişir. Kayıtlı ilerleme bozulmaz.
   - **Sesler:** adın geçtiği bütün cümleler Nini adıyla yeniden üretildi. Ses modeli “Nini”yi İngilizcedeki “ninny” (aptal) gibi “Nı-ni” okuyordu; Türkçedeki gibi “Nii-ni” okunacak şekilde düzeltildi. Model adı bazı cümlelerde yine “Ney-ni” ya da “Na-ni” söylüyordu; bu yüzden her klip ayrıca yalnızca sesleri yazan bir tanıyıcıyla denetlendi ve tutmayanlar tutana kadar yeniden üretildi (202 klibin hepsi geçti). Karakter seslerinde ad hiç tutmayan üç cümle değiştirildi: ördek ve yengeç “Thank you, friend!”, tavuk “Nini, thank you!” diyor. Ben sesleri dinleyemiyorum: birkaç cümleyi dinleyip okunuşu kontrol etmen gerekir (örneğin ana sayfada baykuşa dokun: “Hello! I am Nini.”).
2. **Paket kimliği:** `com.niniingilizce.app`. Mağazaya ilk yüklemeden sonra **asla değişmez**. Ad yine değişirse ilk yüklemeden önce yeni ada uygun bir kimliğe geçilir (Android, iOS, iş akışı ve belgeler; bunu ben yaparım).
3. **Fiyat: ücretsiz (6 Aralık 2026).** Uygulama içi satın alma yok.
   - Google Play'de ücretsiz yayınlanan uygulama sonradan ücretliye çevrilemez.
4. **İletişim: Mehmet Karakoç, mhmtkarakoc21@gmail.com (6 Aralık 2026).** Gizlilik sayfasına yazıldı. Mağaza sayfalarında da bu adres kullanılır, herkese görünür.
5. **Reklam: yalnızca Android'de, menülerde küçük bant (6 Aralık 2026).**
   - Yer: menü ve konu seçme ekranlarının en altında tek bir bant. Oyun, kitap, şarkı ve uyku masalı sırasında reklam yok. Tam ekran reklam yok.
   - iPhone ve iPad sürümü reklamsız kalır; Apple çocuk uygulamalarında dış reklamı çok kısıtlıyor. Web sürümünde de reklam yok.
   - Zamanlama: kapalı test reklamsız ilk paketle başlar. Reklamlı sürüm test sürerken eklenir; herkese açık yayın reklamlı olur. Mağaza formları şimdiden “reklam var” diye doldurulur.
   - Google Play Aileler politikası (uygulama yalnızca çocuk yaş gruplarına yönelik işaretlenir): yalnızca Aileler programına uygun reklam yazılımı (Google AdMob), kişiye özel reklam ve yeniden pazarlama yok, reklam kimliği gönderilmez, `AD_ID` izni istenmez, sayfada birden fazla reklam yok, açılışta tam ekran reklam yok. Reklam isteklerinde “çocuklara yönelik” (COPPA) ve “rıza yaşının altında” (Avrupa) işaretleri, en yüksek içerik derecesi G.
   - Senin yapacağın: AdMob hesabı açmak ve uygulamayı orada kaydetmek. Uygulama kimliği ve reklam birimi kimliği gizli değildir, sohbete yazılabilir.
   - Gelir notu: çocuk uygulamalarında kişiye özel reklam yasak olduğu için reklam geliri düşüktür.

## Senin yapacakların (sırayla)

1. ~~**Ad kontrolü**~~ yapıldı: vekil sorun görmedi (6 Aralık 2026).
2. ~~**İletişim e-postası**~~ yapıldı: gizlilik sayfasında (6 Aralık 2026).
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

İş akışının adı GitHub'da **“Nini mağaza paketi (imzalı)”**. Anahtarlar yalnızca GitHub Secrets'ta durur; depoda, çalışma kayıtlarında ve sohbette görünmez.

**Secret eklemek:** GitHub → depo → **Settings → Secrets and variables → Actions → New repository secret**. Ad ve değer girilir, kaydedilir. Kaydedilen değer bir daha görüntülenemez, yalnızca değiştirilebilir.

**Bir çalışmayı yeniden çalıştırmak:** GitHub → **Actions** → soldan **“Nini mağaza paketi (imzalı)”** → en üstteki (en yeni) çalışma → sağ üstte **Re-run jobs → Re-run all jobs**. Çalışma bitince sayfanın üstündeki özet ne yapılacağını Türkçe yazar.

**Depo herkese açık.** Çalışma kayıtları ve indirilecek dosyalar (Artifacts) GitHub hesabı olan herkese görünür. Bu yüzden:
- Android anahtar dosyası parolayla kilitli üretilir. Parola **en az 20 karakter** olmalı (örneğin birbiriyle ilgisiz 5–6 kelime). Parolayı bir yere yaz ve sakla.
- Parolada **yalnızca İngilizce harf, rakam ve tire** olsun: **ç, ğ, ı, İ, ö, ş, ü kullanma**. Java'nın anahtar aracı Türkçe harfli parolayı kabul etmiyor ("Password is not ASCII" hatası; 6 Aralık 2026'da yaşandı).
- Anahtar indirmesi 1 gün sonra kendiliğinden silinir. İndirdikten hemen sonra çalışma sayfasından sen de sil (Artifacts satırındaki çöp kutusu).
- Google Play'in “Uygulama imzalama” özelliği açıkken (varsayılan), yükleme anahtarı kaybolsa ya da başkasının eline geçse bile Play Console'dan yenisi istenebilir.

### Google Play (Android)
1. Play Console → **Uygulama oluştur**. Ad sonradan değiştirilebilir. Ücretsiz/ücretli seçimine dikkat: yukarıdaki fiyat notu.
2. Secret: **ANDROID_KEYSTORE_PASSWORD** = kendi uydurduğun uzun parola.
3. İş akışını yeniden çalıştır. Özette “yükleme anahtarı üretildi” yazar.
4. Artifacts → **nini-android-anahtar** dosyasını indir ve aç:
   - **ANDROID_KEYSTORE_BASE64.txt** içindeki metnin hepsini kopyala → secret **ANDROID_KEYSTORE_BASE64**.
   - **nini-upload.p12** dosyasını parolanla birlikte güvenli bir yerde sakla (yedek).
   - İndirmeyi çalışma sayfasından sil.
5. İş akışını yeniden çalıştır. Artifacts → **nini-google-play-1.0-1** → içindeki **app-release.aab**.
6. Play Console → **Test et ve yayınla → Test → Kapalı test → Yeni sürüm oluştur** → AAB'yi yükle. “Google Play Uygulama İmzalama” sorulursa kabul et.
   - **Paket kimliği (`com.niniingilizce.app`) bu ilk yüklemede kesinleşir.**
   - İlk yükleme elle yapılmak zorunda. İstersen sonraki sürümler için Play'e otomatik yüklemeyi de eklerim.
7. Kişisel hesapta üretime çıkmadan önce 12 testçiyle 14 gün kapalı test.

### App Store (iOS)
1. developer.apple.com → **Certificates, IDs & Profiles → Identifiers → +** → App IDs → App → **Explicit** Bundle ID: `com.niniingilizce.app`, açıklama “Nini”. Ek özellik seçmeye gerek yok.
2. appstoreconnect.apple.com → **Uygulamalar → + → Yeni Uygulama**: iOS, ad (sonradan değiştirilebilir; App Store'da başka bir uygulamada kullanılmıyor olmalı), birincil dil, Bundle ID `com.niniingilizce.app`, SKU `nini-ingilizce`.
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
- Google'ın kararı “Nini Google Play yükleme” → **kontrol** ile görülür: `kanal production inceleme: … yayında / incelemede / REDDEDİLDİ`. Apple'ınki “Nini App Store bilgileri” → **durum**.
- App Store aynı anda tek sürümü inceler: yeni sürüm (**guncelle**) ancak öncekinin onayından sonra gönderilir. Beklemeden göndermek gerekirse **geri-cek-guncelle**: incelemede bekleyen eski sürümü geri çeker, yenisini gönderir (yayındaki sürüme dokunmaz).
- **Önce kendi iPhone'unda dene (TestFlight):** her yükleme TestFlight'a da düşer. “Nini App Store bilgileri” → **testflight** işlemi bir kişiyi deneme grubuna ekler (e-posta girdisi kayıtlara yazılmaz). Kişi App Store Connect ekibindeyse iç denemeye girer ve Apple incelemesi beklemez; değilse dış denemeye girer, Apple paketi bir kez deneme incelemesinden geçirir. iPhone'da **TestFlight** uygulaması aynı Apple hesabıyla açılır, paket orada görünür. Mağazaya göndermeden önce ses ve ilk açılış burada denenir.

## Mağaza metinleri

Sınırlar: ad 30, Google kısa açıklama 80, Apple alt başlık 30 harf; Apple anahtar kelimeler 100 **bayt** (ç, ğ, ı, ö, ş, ü ikişer bayt). Gönderim betikleri sınırı aşan metni göndermez.

**Arama düzeni (28.12.2026):** insanlar “ingilizce öğrenme programı”, “ingilizce kelime öğrenme”, “ingilizce oyunlar” diye arıyor; bu sözler ada, kısa açıklamaya, alt başlığa ve açıklamanın ilk maddelerine doğal cümlelerle kondu. “Çeviri” ve “sözlük” bilerek yok: uygulama bunları yapmıyor, iki mağaza da ilgisiz anahtar kelimeyi reddediyor. Apple, Türkiye'de yalnızca **Türkçe ve İngilizce (UK)** sayfalarını arar, İngilizce (US) sayfasını aramaz; bu yüzden `en-GB` sayfası eklendi. Apple ad, alt başlık ve anahtar kelimeleri aynı dilin içinde birleştirir: adda geçen kelime anahtarlarda tekrar edilmez.

**Ad**
- TR (26): Nini ile İngilizce Öğrenme
- App Store İngilizce sayfaları (18): Nini ile İngilizce

**Google Play kısa açıklama** (Android'de reklam olduğu için “reklam yok” yazmaz)
- TR (77): Çocuklar için oyunlarla İngilizce kelime öğrenme programı: masallar, şarkılar

**App Store alt başlık**
- tr (29): Çocuklar için kelime oyunları
- en-US (26): Learn English through play
- en-GB (30): English words & games for kids

**App Store anahtar kelimeler** (bayt)
- tr (99): öğren,programı,çocuk,oyunlar,okul öncesi,anaokulu,masal,hikaye,şarkı,hayvanlar,renkler,sayı
- en-US (91): english,kids,preschool,toddler,words,phonics,stories,songs,numbers,colors,animals,abc,learn
- en-GB (94): learn,children,preschool,vocabulary,stories,songs,phonics,öğrenme,çocuk,oyun,kelime,program

**Uzun açıklama (TR)** (iki mağazada aynı; yalnızca “internetsiz” maddesi ve son paragraf farklı, ikisi de aşağıda)

> Nini ile İngilizce, çocuklar için hazırlanmış bir İngilizce öğrenme programıdır. Çocuk okuma bilmese de tek başına, oynayarak öğrenir: sevimli baykuş Nini her şeyi İngilizce söyler; çocuk dokunur, dinler, bulur ve oynar.
>
> • İngilizce kelime öğrenme (33 konu, 320'den fazla durak): selamlaşma, hayvanlar, renkler ve şekiller, yiyecekler, vücudumuz ve ailemiz, evimiz ve kıyafetler, taşıtlar, doğa ve hava, oyunlar ve duygular, zıtlıklar, günlük rutin, mevsimler, bayramlar, harfler, sayılar, meslekler, deniz canlıları, böcekler ve bahçe, uzay, okul, saat, kasaba
> • İngilizce oyunlar: Oyun Parkı’nda balon patlatma, eş bulma, hangisi kayboldu; büyükler için kelime yazma, cümle kurma, boşluk doldurma, kelime avı
> • Haftalık yarış (isteğe bağlı, ebeveyn izniyle): çocuk hayvan, renk ve sayıdan bir takma ad seçer, oynadıkça puan toplar; gerçek ad, yazışma ve arkadaş ekleme yok
> • Her konu bir patika: Nini sıradaki durağa yürür, çocuk okumadan nerede olduğunu görür. Duraklar sırayla açılır; ebeveyn isterse kısa bir seviye quiz’iyle çocuğun bildiği bölümleri geçer
> • Resimli İngilizce hikâyeler ve dallanan maceralar; karakterler kendi sesleriyle konuşur
> • Yumuşak sesli, yavaş anlatılan uyku masalları ve hafif bir ninni
> • Minik Dostum: yedi hayvandan birini sahiplen; besle, yıkat, giydir, veterinere götür, birlikte dans et, büyüdüğünü gör
> • Şarkılar, tekerlemeler, sayma ve eşleştirme oyunları, gölge eşleştirme, saklambaçla yer bildiren sözler (in, on, under), havaya göre giyinme, parmakla rakam ve harf yazma (büyük ve küçük harfler, kendi adını yazma)
> • Ceza yok: yanlışta ipucu verilir, hiçbir şey kaybedilmez; rastgele ödül ve günlük seri baskısı yok
> • Ebeveyn köşesi: ilerleme raporu, evde yapılacak küçük görevler, birden çok çocuk profili
> • Okumaya başlangıç: harf sesleri, sesleri birleştirerek okuma, kelime yazma, sh/ch/th sesleri, Türkçede başka okunan harfler (c, j, w, x…), saat okuma, kasabada yol tarifi, okul, sınıf ve aile konuşmaları, 9 okuma kitabı
> • İnternetsiz çalışır; internet yalnızca yarış tablosu için gerekir
>
> Reklam yok. Uygulama içi satın alma yok. Hesap yok. Mikrofon ve kamera kullanılmaz. Çocuğun ilerlemesi cihazda kalır. Haftalık yarış kapalı gelir: yalnızca ebeveyn onaylarsa takma ad, puan ve oynanan oyunlar sunucumuza gider; ebeveyn köşesinden kapatılınca silinir. İsimsiz kullanım sayıları da ebeveyn köşesinden kapatılabilir.

Google Play'de son madde ve son paragraf şöyle (Android'de reklam bandı var):

> • İnternetsiz de çalışır; internet yalnızca yarış tablosu için gerekir (internet yokken reklam da gösterilmez)
>
> Oyun, kitap, şarkı ve uyku masalı sırasında reklam yok: yalnızca menü ekranlarının altında, çocuklara uygun ve kişiye özel olmayan küçük bir reklam bandı var. Uygulama içi satın alma yok. Hesap yok. Mikrofon ve kamera kullanılmaz. Çocuğun ilerlemesi cihazda kalır. Haftalık yarış kapalı gelir: yalnızca ebeveyn onaylarsa takma ad, puan ve oynanan oyunlar sunucumuza gider; ebeveyn köşesinden kapatılınca silinir. İsimsiz kullanım sayıları da ebeveyn köşesinden kapatılabilir.

**Uzun açıklama (EN)** (aynı şekilde: App Store metni, altında Google Play farkı; `en-GB` aynısı, yalnızca “colours” yazımıyla)

> Nini ile İngilizce helps children learn English on their own through play, even before they can read. Nini the friendly owl says everything in English; the child taps, listens, finds and plays.
>
> • 33 topics, more than 320 stops: greetings, animals, colors and shapes, food, body and family, home and clothes, vehicles, nature and weather, play and feelings, opposites, daily routine, seasons, holidays, letters, numbers, jobs, sea animals, bugs and garden, space, school, telling the time, my town
> • Every topic is a winding path: Nini walks to the next stop, so children always know where they are. Stops open one after another; parents can use a short level quiz to skip what a child already knows
> • Playground: balloon popping, matching pairs and “what is missing?”; plus spelling, sentence building, gap filling and word search for bigger kids
> • Weekly race (optional, with a parent’s permission): the child picks a nickname made of an animal, a color and a number and earns points by playing; no real names, no chat, no friend requests
> • Picture books and branching adventures, with characters speaking in their own voices
> • Gentle, slow bedtime stories with a soft lullaby
> • My Little Pet: adopt one of seven animals; feed, bathe, dress, visit the vet, dance together and watch it grow up
> • Songs, chants, counting and matching games, shadow matching, hide-and-seek with in, on and under, dressing for the weather, tracing numbers and letters
> • No punishment: wrong answers get hints, nothing is ever lost; no random rewards and no streak pressure
> • Parent corner: progress report, little tasks to do at home, several child profiles
> • First steps in reading: letter sounds, blending sounds into words, spelling, the sh/ch/th sounds, letters Turkish reads differently (c, j, w, x…), telling the time, asking the way in town, school, classroom and family talk, 9 reader books
> • Works offline; only the race table needs the internet
>
> No ads. No in-app purchases. No account. No microphone or camera. The child’s progress stays on the device. The weekly race is off until a parent approves it: only then do the nickname, the points and the games played go to our server, and turning it off in the parent corner deletes them. Anonymous usage counts can also be turned off in the parent corner.

Google Play:

> • Works offline too (no ads are shown without internet)
>
> No ads during games, books, songs or bedtime stories: only a small, child-safe, non-personalised banner at the bottom of the menu screens. No in-app purchases. No account. No microphone or camera. The child’s progress stays on the device. The weekly race is off until a parent approves it. Anonymous usage counts can be turned off in the parent corner.

## Formlara verilecek cevaplar

### Google Play Console
- **Uygulama mı oyun mu:** Uygulama · **Kategori:** Eğitim · **Ücretsiz/ücretli:** Ücretsiz
- **Hedef kitle ve içerik:** “5 yaş ve altı”, “6–8” ve “9–12” (asıl kitle 4–8; Oyun Parkı'ndaki “Büyükler için” bölümü daha büyük kardeşler içindir, uygulamada yaş yazmaz). Uygulama çocuklara yöneliktir, bu yüzden **Aileler politikası** geçerlidir. Yalnızca çocuk yaş gruplarını işaretle (13 ve üstünü işaretleme); böylece yaş sorma ekranı gerekmez.
- **Reklamlar:** **Evet, reklam içeriyor** (Android'de menü bandı; kapalı testteki ilk paket henüz reklamsız).
- **Uygulama erişimi:** Bütün işlevler kısıtlamasız (giriş yok).
- **Veri güvenliği** (Android'deki AdMob reklamı yüzünden; kaynak: Google'ın “Play data disclosure” sayfası, AdMob SDK'sı IP adresi, uygulama etkileşimleri, tanılama bilgileri ve cihaz kimliklerini reklam, analiz ve sahtekârlığı önleme için toplar ve paylaşır, hepsi TLS ile şifreli):
  - “Gerekli kullanıcı veri türlerinden herhangi birini topluyor veya paylaşıyor mu?” → **Evet**.
  - “Toplanan bütün veriler aktarım sırasında şifreleniyor mu?” → **Evet**.
  - “Kullanıcılar verilerinin silinmesini isteyebiliyor mu?” → **Hayır** (hesap yok; reklam verileri Google'da).
  - Veri türleri, her biri **toplanıyor ve paylaşılıyor**, **zorunlu** (kullanıcı kapatamaz), anlık işlenmiyor; amaçlar **Reklam veya pazarlama**, **Analiz**, **Dolandırıcılığı önleme, güvenlik ve uyumluluk**:
    - Konum → **Yaklaşık konum** (IP adresinden tahmin)
    - Uygulama etkinliği → **Uygulama etkileşimleri**
    - Uygulama bilgileri ve performansı → **Kilitlenme günlükleri**, **Teşhis**
    - Cihaz veya diğer kimlikler → **Cihaz veya diğer kimlikler** (reklam kimliği gönderilmez ama “app set ID” gönderilir)
  - Kapalı testteki ilk paket henüz reklamsız; form şimdiden reklamlı sürüme göre doldurulur, fazla beyan sorun değildir.
  - Ebeveynin yazdığı çocuk adı yalnızca cihazda saklanır, cihazdan çıkmaz. Google'ın tanımında bu “toplama” sayılmaz.
  - İsimsiz kullanım sayıları (14 Aralık 2026) da **Uygulama etkinliği → Uygulama etkileşimleri** türüne, **Analiz** amacına girer; bu tür ve amaç yukarıda zaten işaretli, ek bir şey gerekmez. Sayaçlar kimseyle paylaşılmaz (paylaşma işareti AdMob yüzünden).
  - Premium kod (25 Aralık 2026): kod yalnızca ebeveyn yazarsa, kodu denetlemek için gider; yanındaki makbuz numarası koda aittir, kişiyi ya da cihazı tanımlamaz. Formda ek tür işaretlenmez.
  - **Yarışlı sürümle (1.3.0) birlikte form değişir** (28 Aralık 2026'da kullanıcı onayladı). `surum.json` içindeki `veriBeyani` o sürüme eşitse `play-yukle.mjs` formu paketle birlikte gönderir; Google formu kabul etmezse sürüm de gitmez. Hazır dosya: `mobil/play-veri-guvenligi.csv` (Google'ın örnek dosyasının biçimi; içe aktarma bütün formu baştan yazar, bu yüzden yukarıdaki reklam cevaplarını da içerir). Eklenenler:
    - Kişisel bilgiler → **Kullanıcı kimlikleri** (kullanıcı adı ve rastgele oyuncu numarası): yalnız toplanır, **isteğe bağlı**, amaç uygulama işlevi + analiz.
    - Uygulama etkinliği → **Diğer işlemler** (puan, biten oyun ve duraklar, oynama süresi): yalnız toplanır, **isteğe bağlı**, amaç uygulama işlevi + analiz.
    - Uygulama etkileşimleri → amaçlara **uygulama işlevi** eklenir.
    - Silme sorusu **Hayır** kalır: yarış kaydı uygulamadan silinir ama reklam verisi Google'da kalır; "Evet" bütün veriler için söz olurdu.
- **İçerik derecelendirmesi (IARC anketi):** Kategori “Referans, haber veya eğitim”. Şiddet, korku, cinsellik, küfür, kumar, uyuşturucu, kullanıcılar arası iletişim, konum paylaşımı, dijital satın alma: hepsine **Hayır**. Beklenen sonuç: PEGI 3 / Everyone.
- **Haber, sağlık, finans, devlet uygulaması:** Hayır.
- **Teacher Approved (öğretmen onaylı):** Aileler politikasına uyan uygulamalar değerlendirmeye alınabilir; seçilme garantisi yoktur.

### App Store Connect
- **Kategori:** Eğitim. **Kids (Çocuklar) kategorisi: evet, “5 yaş ve altı” (karar 6 Aralık 2026).** Yaş derecelendirmesinde “Made for Kids” sorusuyla seçilir.
- **Ülkeler: AB hariç bütün ülkeler (karar 6 Aralık 2026).** AB'de Apple geliştiricinin adresini ve telefonunu gösteriyor (Dijital Hizmetler Yasası); AB sonra açılabilir.
- **İçerik hakları:** üçüncü taraf içerik var (lisanslı birkaç gerçek hayvan sesi), gerekli haklar var.
- **Destek adresi:** `https://plustradingg-memo.github.io/Alarm-fiyat-/destek.html`
  - Kids kategorisinde dış bağlantı, satın alma ve izin isteği için ebeveyn kapısı gerekir. Uygulamada bunların hiçbiri yok. Ebeveyn köşesi zaten basılı tutarak açılıyor.
- **Uygulama gizliliği (14 Aralık 2026'dan beri, isimsiz kullanım sayıları yüzünden):** Veri topluyor musunuz → **Evet** →
  **Kullanım Verileri → Ürün Etkileşimi** → amaç **Analiz** → kimliğe bağlı **Hayır** → izleme için **Hayır** → Yayınla.
  Başka hiçbir tür işaretlenmez. (25 Aralık 2026: App Store Connect’te böyle, kullanıcının ekran görüntüsünde görüldü.)
  Kids kategorisine uygundur: başka şirketin analiz yazılımı yok, kimlik ya da cihaz bilgisi gönderilmiyor.
  **Yarışlı sürümle (1.3) birlikte** üç tür olur (Apple'ın bunun için API'si yok, App Store Connect'te elle işaretlenir; izleme hepsinde **Hayır**, kimliğe bağlı hepsinde **Evet**):
  - **Tanımlayıcılar → Kullanıcı Kimliği** (kullanıcı adı) → amaç **Uygulama İşlevselliği**.
  - **Kullanıcı İçeriği → Oynanış İçeriği** (puan, tablo) → amaç **Uygulama İşlevselliği**.
  - **Kullanım Verileri → Ürün Etkileşimi** → amaç **Analiz** + **Uygulama İşlevselliği**.
  Aynı üç tür uygulamanın içindeki `mobil/ios/App/App/PrivacyInfo.xcprivacy` dosyasında da yazılıdır (1.3.2'den beri): burada bir şey değişirse o dosya da değişir.
  Kids kategorisi: bilgi ancak ebeveyn izin ekranında (Oyun Parkı'na ilk girişte bir kez çıkar) “Onayla” denince gider; ebeveyn köşesinden kapatınca sunucudaki kayıt silinir. İnceleme notuna da bu yazılır.
- **Yaş derecelendirmesi:** Bütün sorulara “Yok”. Beklenen sonuç: 4+.
- **Şifreleme beyanı:** Standart dışı şifreleme yok. Bu beyan `Info.plist` içinde hazır, her yüklemede ayrıca sorulmaz.
- **Gizlilik politikası adresi:** `https://plustradingg-memo.github.io/Alarm-fiyat-/gizlilik.html`

## Görseller

| Ne | Boyut | Durum |
|---|---|---|
| Google Play simgesi | 512×512 PNG | `icons/icon-512.png` |
| App Store simgesi | 1024×1024, saydamsız | projede (`mobil/ios/…/AppIcon-512@2x.png`) |
| Google Play öne çıkan görsel | 1024×500 | `mobil/make-feature-graphic.mjs` ile üretilir |
| Google Play telefon ekran görüntüleri | 1080×1920, 2–8 adet | `mobil/make-store-shots.mjs` ile üretilir |
| App Store iPhone 6,9" | 1320×2868 | aynı araçla |
| App Store iPad 13" | 2064×2752 | aynı araçla (uygulama iPad'de de çalıştığı için gerekli) |

## Teknik notlar
- **Destek:** Android 7.0 ve üstü (minSdk 24, hedef SDK 36); iOS 15 ve üstü; iPhone ve iPad.
- **Tablet:** Kısa kenarı 700 pikselden büyük ekranlarda (iPad, 8–13 inç Android tabletler) sayfa büyütülür; düzen kısa kenarı 600 piksel olan bir ekrana göre kurulur. Telefonlarda değişiklik yok. Android'de `MainActivity` WebView'e sayfanın viewport genişliğini kullandırır; iOS'ta iPad mobil içerik modunda açılır. CI'da tablet emülatörü ve iPad simülatörüyle denenir.
- **Sürüm numarası:** `mobil/surum.json`. İş akışı Android'e `-PbubuVersionCode`/`-PbubuVersionName`, iOS'a `CURRENT_PROJECT_VERSION`/`MARKETING_VERSION` olarak verir. Elle derlemede varsayılan 1 / 1.0.
- **Oyun değişince paketi güncellemek:** `cd mobil && npm run sync`. Bu komut oyun dosyalarını `www/`'ye toplar, Android ve iOS projesine kopyalar. Otomatik derleme bunu kendisi yapar.
- **Simgeleri yeniden üretmek:** `cd mobil && npm run icons`
- **iPhone'da ses dosyaları (31 Aralık 2026):** Capacitor'ın iPhone kabuğu yerel `mp3` dosyalarını durum kodu olmadan verir; sayfada `fetch` sonucu `status 0`, `ok false` görünür (Android'de 200). Uygulama bunu `fileBuf()` ile kabul eder, dosyanın boyutunu `audio/us.json` içindeki boyutla doğrular, olmazsa `XMLHttpRequest` ile yeniden dener. 1.2.0, 1.2.2 ve 1.3.0 iPhone sürümlerinde Nini'nin kayıtları bu yüzden hiç yüklenmiyordu (yalnızca üretilen dokunma sesleri çıkıyordu); 1.3.1'de düzeldi. Ses dosyası okuyan her yeni kod `fileBuf()` kullanmalı, `r.ok` denetimi yapmamalı.
- **Ses denemeleri:** iPhone denemesi (`mobil/ios-sim-check.py`) paketin içinde ölçer: 44 ses paketinin hepsi geliyor ve iPhone'un çözücüsü açıyor mu, çalan sesin dalgası, ekrana dokunmadan konuşma olmaması, yüklenmeyen resim ve yazı tipi, sayfa hatası. Android denemesi (`mobil/emulator-check.mjs`) çalan sesi ad seçildikten sonra ve arka plandan dönünce ölçer. Tarayıcı testinde (`test/e2e.mjs`, ses grubu) iPhone kabuğunun durum 0 yanıtı taklit edilir. Bir sürüm bu ölçümler geçmeden mağazaya gönderilmez.
- **Ekranı açık tutma:** Android'de `MainActivity` içindeki `NiniAwake.keep`, iPhone'da `SceneDelegate.swift` içindeki `NiniViewController` (`niniAwake` iletisi, `isIdleTimerDisabled`). Sayfa ikisini de `awakeSync()` ile çağırır: karanlıkta dinleme ve uyku masalı sürerken açık, bitince kapalı. iPhone denemesi köprünün varlığını denetler.
- **Nini ilk dokunuştan önce konuşmaz:** ses yolu ilk dokunuşla açılır (`touched`). Telefon sesi keserse ya da ses yolunun saati durursa uygulama yolu kendisi yeniden kurar (`acReady`).
- **Mağaza sürümünde kapalı olanlar:** Service worker, “Ana ekrana ekle”, ses paketi indirme. Hepsi zaten uygulamanın içinde.

## İsimsiz kullanım sayıları (14 Aralık 2026)

- Sahibin bütün uygulamalarındaki ortak sistem: panel `https://planet-merge.expo.app/istatistik.html` (üstten “Nini ile İngilizce” seçilir).
  Sunucu: iziyo'nun Supabase projesi, işlev `uyg_say(uygulama, olaylar)`; uygulama adı **`nini-ingilizce`**.
- Gönderilen olaylar: `gun`, `yeni` (platform), `dil`, `surum`, `donus` (ilk açılıştan bu yana gün aralığı), `bolum` (ana sayfadan açılan konu),
  `bitti` (ilk kez biten durağın konusu), `ozellik` (`karanlik`, `yazdir`, `biliyor`, `unite`). Kimlik yok; sunucu gün başına toplar.
- Yalnızca mağaza uygulamasında ve yayındaki sitede (github.io) gönderilir; testte, önizlemede ve yerelde gönderilmez. Ebeveyn köşesinden kapatılır.
- **Panele kayıt (bir kez, sahibi yapar):** Supabase SQL Editor'da
  `insert into public.uyg_uygulama (ad, baslik) values ('nini-ingilizce', 'Nini ile İngilizce') on conflict do nothing;`
  Kayıt yapılmadan gelen sayılar sunucuda sessizce atlanır (hata vermez).


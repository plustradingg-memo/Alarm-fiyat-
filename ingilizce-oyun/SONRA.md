# Sonra yeniden ele alınacaklar

Şimdilik kapatılan ama silinmeyen işler. Yeni bir sürüm planlarken buraya bak.

## Sürüm 1.3.1: iPhone'da Nini'nin sesi (31.12.2026)
- iPhone'da 1.2.0, 1.2.2 ve 1.3.0 sürümlerinde Nini'nin kayıtları yüklenmiyordu (neden ve çözüm: `MAGAZA.md` → Teknik notlar). 1.3.1 (derleme 9) bunu düzeltir; ayrıca Nini ilk dokunuştan önce konuşmaz ve ses yolu kendini onarır.
- Ders: iPhone'da ses hiç ölçülmüyordu. Artık her iki mağaza paketi de çalan sesi ölçen denemeden geçiyor ve sürüm önce TestFlight'ta gerçek telefonda deneniyor.

## Sonraki sürüme hazır düzeltmeler (31.12.2026, kod taramasından; depoda, mağazaya henüz gitmedi)
1.3.1 incelemedeyken yapıldı; 1.3.1 onaylanınca, sahibinin onayıyla yeni sürümle (1.3.2) gönderilir. Tam tarayıcı testi 208/208; Android 14/15/16 ve tablet denemeleri, iPhone iOS 27, iPad iOS 26 ve iPad iOS 27 simülatörleri geçti (köprü aç/kapa yanıtıyla ölçüldü). Deneme sayfası ve yarış denemesi de aynı düzeltmelerle yenilendi.
- **Uyku masalında ekran kilitlenmesi:** uyku masalları kendiliğinden ilerler, çocuk ekrana dokunmaz; telefon ekranı kendi süresinde kapatınca uygulama durur, masal yarıda kesilirdi. “Karanlıkta dinle” bunu yalnızca Android'de önlüyordu. Artık masal sürerken ekran iki telefonda da açık kalır (`calmAwake`, `keepAwake`); iPhone'da `SceneDelegate.swift` içindeki `NiniViewController` köprüsü (`niniAwake`) kullanılır. Masal bitince, çıkılınca ya da en geç 20 dakika sonra bırakılır.
- **Tablet yatayken rakam ve harf yazma:** sığdırma kuralı (`fitLand`) bu ekranda boşuna en küçük boya iniyordu (yazma alanı 263×348 yerine 100×133 piksel). Küçültmek taşmayı azaltmıyorsa artık vazgeçilir. Parmağın yeri de kutudan hesaplanır (`svgPt`); eski iPhone/iPad'de küçültülmüş kutuda parmak yanlış yere düşüyordu.
- **Ses belleği:** çalınan her kaydın çözülmüş hâli bellekte kalıyordu (saniyesi yaklaşık 190 KB, sınırsız). Uzun kullanımda iPhone sayfayı kapatıp baştan yükleyebilirdi. Artık en son çalınanlardan yaklaşık 4 dakikalık ses tutulur (`CLIP.keep`).
- **Eski iPhone/iPad'de (iOS 15) sayfa geçişi:** konu ve bölüm sayfası açılırken sayfa bir an yana genişliyordu; o cihazlarda sayfa artık alttan belirerek açılır. Ayrıntı aşağıda (“Eski iPhone/iPad denemesi”).
- **Eski iPhone/iPad'de (iOS 15) kart ölçüleri:** iOS 15 ve öncesi her düğmeye kendiliğinden 2 piksel dış boşluk verir (iOS 16'dan beri sıfır); uygulama bunu sıfırlamıyordu. Kartlar 4 piksel dar, araları geniş çıkıyor, bazı kart adları küçülüyor, sayfalar 4–30 piksel uzuyordu. Artık sıfırlanır (`button,input,select,textarea{margin:0}`); yeni cihazlarda hiçbir şey değişmez.
- **Eski iPad'de (iOS 15) ana sayfa:** büyük “oyna” kartının atan halkası tablet genişliğinde sayfanın kenarını 5 piksel aşıyor, sayfa her atışta o kadar yana genişliyordu. O cihazlarda halka büyümeden, yerinde sönerek atar (`pbring-eski`).

## Büyük tarama (1.1.2027; depoda, mağazaya henüz gitmedi)
Uygulamanın tamamı 11 alanda tarandı, bulunan her kusur ikinci bir denemeyle doğrulandı. 1.3.2 ile gidecek. Testleri: `test/e2e.mjs` → `E2E_ONLY=tarama`, `pwa` ve `yaris` bölümleri.
- **Ses:** Arka plandayken efektler birikip dönüşte üst üste çalmıyor; telefon kilitlenince yarıda kalan söz dönüşte ilk dokunuşta yeniden okunuyor; ses yolu yenilenince ninni de yeni yola geçiyor; Android'de arka planda ses yolu kapanıyor (pil).
- **Karanlıkta dinle:** En çok 45 dakika sürer; sabah uygulama açılınca siyah örtü kalkar; arka plandayken başlayan masal dönüşte sürer.
- **Dokunma:** Uzun basış (Android yarım saniyeden uzun basışta "tıklama" göndermiyor) ve ekranda başka bir parmak dururken yapılan dokunuş sayılır; bölüm kartına çift dokunuş altındaki konuyu açmaz. Akan listeyi durduran parmak ve ekranda dinlenen el ise dokunuş sayılmaz. Yazarken avuç değince kalem izi parmakla avuç arasında gidip gelmez.
- **Ekran:** Kitap kapağı ekran dönünce yeniden ölçülür; bölüm sonu ekranı küçük telefonda ve çentikli telefonda yatayda taşmaz; gardırop her boyda sığar; iki haneli sayı yazma kartı kesilmez.
- **Kayıt:** İki sekme birbirinin ilerlemesini ezmez; kayıt alanı dolunca çocuk değiştirmek ilerlemeyi silmez; ana kayıt bozulursa sağlam yedekten geri gelir; "Sıfırla" çocuğun adını da siler.
- **Yarış:** 30 gün girmeyen çocuğun silinen kaydı aynı adla yeniden açılır; yakın zamanda görülmüş kayıt sunucuda yoksa (ebeveyn sildirmiştir) kendiliğinden geri açılmaz (`S.race.son`); yeni haftada puan telefonda da sıfırlanır; izin yazısında "oynama saatleri" de geçer.
- **Android kabuğu:** Telefonun "büyük yazı" ayarı artık sayfayı büyütmüyor (`setTextZoom(100)`): büyük yazıda düğmeler taşıyor, bazı duraklar oynanmıyordu. Koyu temaya geçince durum çubuğunun simgeleri de değişir.
- **iPhone kabuğu:** Çalışma kâğıdı iPhone ve iPad'de de yazdırılır (`niniPrint`). Gizlilik bildirimi dosyası (`PrivacyInfo.xcprivacy`) ve uygulama dilleri (tr, en) eklendi.
- **Web:** İlk açılışta ses gecikmesi; eski ses dizini kalınca sessiz kalan kelimeler; geri tuşu sayfa sayfa geri gider (durak → konu → bölüm → ana sayfa); kayıtlar dokunuşta üç basamak eklenir (`actPush`), çünkü tarayıcı geri hareketi içinde eklenen kaydı atlayıp siteden çıkarıyor. Çalışma kâğıdının resimleri, yazdırırken arka planlar kapalı olsa da basılır.
- **Son deneme (1–2.1.2027, son derleme):** Android 14, 15, 16 ve tablet; iPhone ve iPad iOS 26 ve 27; iPhone 8 ve iPad (9. nesil) iOS 15.2, 15.5, 16.2 (748'er ekran); Safari motorunda 690 durak ekranı; 320×568, 360×740, 768×1024 ve 844×390 boylarında 749'ar ekran kare kare. Hepsi temiz. Koyu tema telefonun gerçek ayarıyla, yazdırma ve gizlilik dosyası gerçek pakette denetlenir.
- **Denenemeyen:** gerçek iPad'de yazdırma penceresinin yeri (simülatörde yalnızca düğme ve köprü denetlenir).
- **Bilerek bırakılanlar:**
  - Cevabı yolda kaybolan puan bildirimi iki kez sayılabilir (hep çocuğun yararına, günde en çok 600 puan). Düzeltmesi sunucuya sıra numarası eklemek ister.
  - Yeni oyuncu sayısına günlük sınır hazır (`sunucu/yaris-guncelle-4.sql`), sunucu erişimi gelince uygulanacak.
  - **Reklam:** Android sürümünde bugün reklam yok; ama mağaza yazısı, veri güvenliği formu, gizlilik ve destek sayfaları "küçük reklam bandı"ndan söz ediyor. Reklam gelmeyecekse bu yazılar kaldırılmalı (karar sahibinde).

## Eski iPhone/iPad denemesi (31.12.2026, buluttaki eski iOS simülatörlerinde)
Elde eski cihaz yok. `bubu-ios-eski.yml` (elle çalıştırılır) GitHub'ın Mac'ine eski iOS simülatörünü kurar, en son derlenmiş uygulamayı iPhone 8 ve iPad (9. nesil) üzerinde açar: ilk ekran, ses (44 paket), ekranı açık tutma köprüsü, arka plandan dönüş; ardından bütün sayfalar, park oyunları ve 328 durak tek tek gezilir (748 ekran; her durakta “ileri” düğmesi ve bölüm sonu ekranı). Her ekranda sayfa hatası, yana taşma, boş ekran, yüklenmeyen resim ve Nini'nin çizilip çizilmediği ölçülür; liste sayfalarının boyları sürümler arasında karşılaştırılmak üzere yazılır (`ios-sim-check.py`, `IOS_SURUM` ve `GEZ=1`).
- **iOS 15.2, 15.5 ve 16.2 (düzeltmeden sonra, iki cihazda da):** 748 ekran, sayfa hatası 0, yana taşma 0, boş ekran 0, yüklenmeyen resim 0; ses çalıyor, Nini her ekranda çiziliyor, çökme yok.
- **Bulunan ve düzeltilen kusur (iOS 15):** konu ve bölüm sayfaları sağdan kayarak açılırken sayfa geçiş boyunca 70–120 piksel yana genişliyordu, çünkü iOS 15 `overflow-x:clip` bilmiyor (`#app` kayan içeriği kırpamıyor). Bu cihazlarda sayfa artık sağdan kaymak yerine alttan belirerek açılır (`@supports not (overflow-x:clip)`); öteki cihazlarda hiçbir şey değişmedi. Düzeltmeden önce iOS 15.5'te iPhone'da 6, iPad'de 11 sayfada ölçülmüştü; sonra 0. Test: “eski iPhone (iOS 15): konu ve bölüm sayfası açılırken sayfa yana genişlemez”.
- **iOS 15.2 ayrıca denendi** çünkü 15.4 öncesi motor `svh` birimini, `overflow-wrap:anywhere` kuralını bilmez ve Nini'nin gövdesi (`.wcn .w-b`) genişliğini `height:100%` + `aspect-ratio` ile alır. Üçü de sorun çıkarmadı (Nini 63–152 piksel genişliğinde çiziliyor, taşan yazı yok).
- **Sayfa boyları (nedeni bulundu, düzeltildi):** iOS 15, iOS 16.2'ye göre konu sayfalarında 4, ana sayfada 30 piksel daha uzundu. Yeni stil özellikleri tek tek çıkarılınca boy değişmedi; gezintiye eklenen parça ölçüleri (15.5 ile 16.2 yan yana) kartların 4 piksel dar, satır aralarının 8 piksel geniş olduğunu gösterdi. Neden: iOS 15 ve öncesinde tarayıcının kendi stili düğmelere 2 piksel dış boşluk veriyor. Yerelde bu boşluk taklit edilince 39 sayfanın 34'ü aynı biçimde uzadı; sıfırlama eklenince 39'un 39'u yeni iOS ile aynı boyda. Test: “eski iPhone (iOS 15): tarayıcının düğmelere verdiği 2 piksel dış boşluk sıfırlanır”.
- **Ana sayfada 2 piksellik taşma (iPad iOS 15.5'te dört denemede bir kez):** büyük “oyna” kartının halkası 2,4 saniyede bir büyüyerek söner; tablet genişliğinde (düzen 600 piksel) kenarı 5 piksel aşar, `overflow-x:clip` bilmeyen cihazda sayfa o kadar genişler. Gezinti her ekranda tek bir an ölçtüğü için ancak denk gelince yakalıyordu. O cihazlarda halka artık büyümez. Test: “eski iPad (iOS 15): ana sayfadaki "oyna" kartının atan halkası sayfayı yana genişletmez”.
- **Gezinti artık her karede ölçüyor:** yana taşma, ekran açıkken her karede izlenir (`gozcu`); birkaç saniyede bir atan bir süs ya da kısa bir geçiş kaçmaz. Aynı ölçüm yerelde de yapıldı (kırpma kuralı çıkarılarak): düzeltmeden sonra tablet (810×1080), küçük telefon (375×667) ve büyük telefon (428×926) boyutunda bütün sayfalar, park oyunları ve 328 durak kare kare tarandı; üçünde de 749 ekran, yana taşan 0. Düzeltmeden önceki sürümde aynı tarama yalnızca ana sayfayı yakalıyor (5 piksel). Tam tarayıcı testi 211/211.
- **Son deneme (01.01.2027, üç düzeltmeyle, bulutta):** iOS 15.2, 15.5 ve 16.2; iPhone 8 ve iPad (9. nesil); her birinde 748 ekran. Her karede ölçülen yana taşma 0, sayfa hatası 0, boş ekran 0, yüklenmeyen resim 0. Sayfa boyları artık iOS 15.5 ile 16.2'de 61 sayfanın 61'inde aynı (iki cihazda da); iOS 15.2'de yalnızca iki sayfada 1 piksellik yuvarlama farkı var.
- **iOS 15.0:** simülatörü iniyor ama çalışmıyor (“macOS 14.99'dan sonraki makinelerde desteklenmiyor”); GitHub'da macOS 14 makinesi de kalmadı. 15.2 ona en yakın çalışan sürüm.
- **Kod taraması:** eski iOS'ta olmayan JavaScript özelliği kullanımı yok. Stillerde `svh/dvh` birimleri için sayfanın başındaki betik (birimi bilmeyen cihazda `vh` yapar), `color-mix` ve kapsayıcı birimleri için yedek kurallar var.
- **Sessiz anahtarı (iOS 16.4 öncesi):** `navigator.audioSession` olmadığı için telefonun yandaki sessiz anahtarı açıkken (iPad'de Denetim Merkezi'ndeki zil kapalıyken) uygulamadan hiç ses çıkmaz. Bilinen çözüm, ilk dokunuşta sessiz bir `<audio>` öğesini döngüde çalmaktır; bu, ses yolunu “ortam”dan “oynatma”ya geçirir. Simülatörde sessiz anahtarı olmadığı ve eski bir cihaz bulunmadığı için denenemedi; denenmeden eklenmedi (çalışan telefonlarda sesi bozma riski var). iOS 15 kullanan bir iPhone/iPad bulunursa TestFlight ile denenip eklenir.

## Okulda hangi temadasınız? (24.12.2026'da kapatıldı)

- **Neydi:** Ayarlarda sınıf ve MEB teması seçiliyordu; ana sayfada "Okulda" kartı çıkıyor, o temanın konuları öne geliyordu.
- **Neden kapandı:** Bu haliyle yetersiz bulundu. İleride daha kapsamlı haliyle yeniden değerlendirilecek.
- **Nerede:** Deneme sürümünde `okulAcik()` anahtarı kapalı. `unitBoxHTML`, `unitCardHTML`, `viewUnit`, `MEB_UNITS`, `MEB_THEMES` ve kayıttaki `S.unit` duruyor. Mağazadaki 1.1.0'da hâlâ açık, sonraki sürümde kapalı.
- **Yeniden açarken düşünülecekler:** temaya özel sesli alıştırmalar ve kısa quiz, haftalık plan, "Seviye" sayfasıyla birleşme, öğretmenin sırasına göre ilerleme, tema bitince özet.

## Yaş grubu seçimi: 4–6 / 7–9 (24.12.2026'da kapatıldı)

- **Neydi:** Ayarlarda her çocuk için yaş grubu seçiliyordu; 7–9 seçilince ana sayfa Okuma, Temalar ve Tekrar düzenine geçiyordu.
- **Neden kapandı:** Yaşa göre içerik sonra geliştirilecek. Şimdilik ayarlarda yalnızca çocuk profili seçilir, herkes aynı ana sayfayı görür.
- **Nerede:** Deneme sürümünde `yasAcik()` anahtarı kapalı (`window.__yas79 = true` açar). Profildeki `age` alanı, `GROUPS` içindeki `age: '79'`, 7–9 ana sayfası, `PLAY_ORDER79`, `PLACE79` ve `profage` duruyor. Mağazadaki sürümde hâlâ açık.
- **İçerik nerede:** Okuma 1–4 "Okuma", beş tema "Temalar" başlığında; hepsi Konular altında.

## Zor sesler: Okuma 3 ve 4 (24.12.2026)

- **Neydi:** 27 harf sesinden 20'si eski sesle kaydedilmişti ve kötü duyuluyordu.
- **Ne yapıldı:** 20'sinin hepsi Nini'nin kendi kayıtlarından kesilen temiz seslerle değişti (ek ücret yok). 25.12.2026'da ana uygulamaya da kondu.
- **Son denetim (25.12.2026):** 26 harf sesi, Nini'nin kelimelerindeki aynı seslerle karşılaştırıldı (iki ayrı model, her ses 24 farklı ortamda). 25'i kendi sesi olarak duyuluyor; zayıf a (/ə/) tek başına "uh" duyulur, doğrusu da budur. x iki sesten (k+s) oluştuğu için bu ölçüme girmedi; ses tanıyıcı onu "k s" duyuyor. Ölçümü modeller yaptı, insan kulağı değil.
- **Bu denetimde yeniden kesilen 3 ses:** /j/ (bazen "d" ile karışıyordu, "juice" kelimesinden), /u/ (çok kısaydı, "Bus!" kelimesinden), /th/ (bazen "f" ile karışıyordu, "birthday", "three" ve "healthy" kelimelerindeki th'den; hâlâ en zayıfı bu: 24 ortamın hepsinde doğru, ortalama %88). Diğer kayıtlar bayt bayt aynı kaldı.
- **Bekleyen:** Okuma 3 (sh, ch, th) ve Okuma 4 (c, j, w, y, x, o, u) "Oyna" sırasına, quize ve seviye yüzdesine henüz girmiyor (`OKUMA_ZOR` listesi). Artık sesler engel değil; liste boşaltılınca oynayan çocukların seviye yüzdesi de değişeceği için önce kullanıcıya sorulur.

## Dostların yaş dönemleri (28.12.2026, mağazaya henüz gitmedi)

- **Kural (sahibi verdi):** 0–4 bebek, 5–10 çocuk, 11–17 genç, 18 ve üstü yetişkin (`PET_AGES`). “11-18 genç, 18-40 yetişkin” denmişti; 18 yaş yetişkin sayıldı, 40'tan sonra da yetişkin kalır. Eskiden 1 yavru, 2 genç, 3 yetişkindi.
- **Boy:** her yaşta azıcık uzar, 18 yaşında tamamlanır (`petTall`). “Look! I'm bigger!” ilk yaş gününde ve 5, 11, 18 yaşlarında söylenir.
- **Eski kayıtlar:** yaşlar aynen durur, yalnızca adı değişir (3 yaşındaki “Yetişkin” artık “Bebek”).

## Uyuyan dostlar yatağında (28.12.2026, mağazaya henüz gitmedi)

- **İstek:** “Uyuyanlar yatakta ve gözleri kapalı olursa daha inandırıcı olur.” Dostlar sayfasında “yarın uyanır” yazan dost gözü açık oturuyordu.
- **Kart ve ana sayfa:** uyuyan dost önden görünen küçük yatağında, yorganın altında, gözü kapalı (`napHTML`, `NAP_BACK`, `NAP_FRONT`; kural `petNaps`). Sabah olmuş ama daha uyandırılmamış dost da yatağındadır, yanında güneş vardır.
- **Oda:** uyuyunca yatakta oturmaz; başı yastıkta yan yatar, yorgan üstünde kabarır (`.bed-wrap.yatti`).
- **Ses:** uyuyan dost tanıtımda havlamaz, miyavlamaz; dokununca “Hi! I'm Max!” yerine “Good night, Max!” denir. Uyurken gözlük ve şapka çıkar, pijaması kalır (`petBare`).
- **Hikâyeler:** uyuyan bütün karakterlerin kapalı gözlü resmi zaten vardı, dokunulmadı.

## Harfler: A–Z tablosu ve q, v, z sesleri (28.12.2026, mağazaya henüz gitmedi)

- **İstek:** “Harfler çok az, eksik kalmış.” 26 harf hep vardı ama duraklar kilitli olduğu için ilk açılışta yalnızca A, B, C, D görünüyordu. Gerçek eksik, q, v ve z'nin **sesiydi**.
- **MEB İngilizce programı (2025, 2.–4. sınıf)** her harfin adını ve sesini ister: 1. tema a b, 2. tema c d (4. sınıfta e de), 3. tema e i f g h j, 4. tema o k l m n p, 5. tema q r s t v (2. sınıfta w de), 6. tema u w x y z. Ses simgeleri öğrenciye gösterilmez; tabloda da yazılmaz.
- **Tablo:** Harfler sayfasının üstünde (`abcHTML`), 26 harf ve sh, ch, th kilitsiz. Dokununca adı, sesi ve kelimesi (“V! · v · V is for violin.”); yeşil düğme bütün harfleri sırayla söyler. I harfi “ice cream” değil “insect” ile söylenir, çünkü kısa i sesi orada duyulur.
- **Yeni durak:** Okuma 4 → `r4_snd3` “Sesler: q v z” (toplam 328 durak). Okuma 4 hâlâ `OKUMA_ZOR` listesinde.
- **Yeni kayıtlar (ücretsiz, hepsi Nini'nin kendi kayıtlarından kesildi, `r79c` paketinin sonuna eklendi):** /v/ “very”den, /z/ “zero”dan (ikisi perdesi değişmeden 0,42 saniyeye uzatıldı), /q/ (kw) “quack”ten; Queen!, Violin!, Zebra! ise “Q is for queen.” gibi cümlelerin sonundan. v ve z iki modelde 16 denemenin 16'sında doğru tanındı; q'yu ses tanıyıcı “k w” duyuyor; üç kelimeyi iki tanıyıcı da doğru yazdı. Ölçümü modeller yaptı, insan kulağı değil.

## Sürüm 1.2.2 (27.12.2026)

- **İçinde:** 1.2.1'in hepsi (yeni j, u, th sesleri; yavaş telefonda durağın kendi kendine kapanması düzeltmesi) ve isimsiz süre / çıkış ekranı ölçümü. Kullanıcı “1.2.2'yi gönder” dedi.
- **Derleme 7 (28.12.2026):** Apple'ın “SDK version issue” (ITMS-90725) uyarısı için iPhone paketi Xcode 27 / iOS 27 SDK ile derlendi; içerik derleme 6 ile aynı. Xcode 27 ile derlenen uygulama `mobil/ios-sim-check.py` ile iPhone ve iPad'de iOS 27 ve 26 simülatöründe açıldı, arka plandan dönüşte aynı yerde kaldı, çökme kaydı yok (ayrı çalışmalarda; GitHub'ın Mac'i çok yavaş olduğu için iş çoğu kez süre sınırından kırmızı biter: sonuç, günlükteki ✓/✗ satırlarından okunur). ITMS-90984 (Vision Pro) yalnızca bilgi, çocuk uygulamaları orada desteklenmiyor.
- **Android 14 denetimi (28.12.2026):** art arda üç kez 28 dakika asılı kalan iş oyundan değilmiş: oyun ekranda açık ve sayfa yanıt verirken denetim aracı bağlanamıyordu (emülatörün kendi ana ekranı donduğunda sık oluyor). `emulator-check.mjs` artık süre sınırıyla yeniden bağlanıyor, takılınca oyunun durumunu ayrı yoldan okuyor, donan/çöken uygulamaları yazıyor ve üç düğmeli gezinme çubuğunu da deniyor. Küçük iş akışı `bubu-android-ac.yml` yeniden derlemeden dener.
- **Sonraki sürümde bakılacak – ana sayfa hiç durmuyor:** sahnedeki güneş, bulut, kuş ve hayvan (SVG içi animasyonlar) kimse dokunmasa da sürekli yeniden çiziliyor. Simülatörde ekran kartı olmadığından yükün çoğu bu. Gerçek telefonda pil/ısınma ölçülmedi. Fikir: bir süre dokunulmayınca sahneyi durdurmak, ekran dışındaki animasyonları hiç yürütmemek (ör. 7 parıltı ekran dışında da dönüyor).
- **Sıra:** App Store'a 1.2.0 onaylanınca 1.2.1 yerine doğrudan 1.2.2 gider. Google Play'e 1.2.1 yayına girince gider.
- **Mağaza beyanları değişmez:** İkisi de zaten beyan edilen “uygulama etkileşimleri” (Google) / “Product Interaction” (Apple) altındadır, amaç analiz, kimliğe bağlı değil.

## İsimsiz ölçüm: süre ve çıkış ekranı (27.12.2026)

- **Neden:** Sahibi “indirenler ne kadar vakit geçiriyor, nerede sıkılıp çıkıyor” diye sordu; uygulama bunu ölçmüyordu.
- **Yeni olaylar (panelde kendi kartlarında çıkar):** `sure` (0-1dk … 40dk-ust), `cikis` (ana-sayfa, konu, durak, durak-bitti, oyun-parki, dostum, uyku-masali, quiz, ebeveyn), `cikis_yer` (konu, durak ya da oyun adı). İlk açılış gününde aynıları `ilk_sure`, `ilk_cikis`, `ilk_cikis_yer` olarak ayrıca sayılır: yeni indirenlerin nerede bıraktığı buradan okunur.
- **Okurken dikkat:** Sayı kişi değil, giriş sayısıdır; araya giren telefon görüşmesi tek girişi ikiye böler. 5 saniyeden kısa bakışlar sayılmaz. `durak-bitti` ile çıkmak iyi, `durak` ile çıkmak yarıda bırakmaktır.
- Kimlik gönderilmez; ebeveyn “İsimsiz kullanım sayıları”nı kapatınca bunlar da durur. Gizlilik sayfası iki dilde güncellendi.
- **Test notu:** Sayfa `file://` ile açılınca Chromium ağır yükte yenilemeden sonra localStorage'ı boş verebiliyor (uygulamasız düz dosyada da olur, http'de olmaz). `openPage` bunu tanıyıp kaydı geri yazar; uygulama kaydı kendisi silerse test yine düşer.

## Sürüm 1.2.1 (25.12.2026)

- **Ne değişti:** /j/, /u/ ve /th/ sesleri; bir de yavaş telefonda duraktan çıkıp hemen başka durak açınca o durağın kendi kendine kapanması düzeltildi.
- **Hatanın nedeni:** Duraktan çıkarken telefonun “geri” bildirimi 450 ms içinde gelmezse uygulama beklemeden geçiyor. Bildirim sonradan gelince yeni açılan durak kapanıyordu. Artık geç gelen bildirim tanınıyor (`lateBack`), durak açık kalıyor.
- **Testi:** `test/e2e.mjs` → “yavaş telefonda geç gelen geri bildirimi yeni açılan durağı kapatmaz” (1.2.0'da kalıyor, 1.2.1'de geçiyor).

## Bütün seslerin denetimi (25.12.2026)

- 4466 kaydın hepsi iki ayrı tanıyıcıyla dinletildi; tek kelimelerin hepsi 585 kelimelik dağarcıkla karşılaştırıldı; şüphelilere üçüncü bir tanıyıcı baktı.
- **Düzeltilen 24 kayıt:** "A bow!" (arkasından yönerge metni okuyordu); iki kez söylenen 6 cümle; "I read a story. Find it!" (iki kez ve geçmiş zaman gibi "red"); yanlış duyulan "Frog!, Five!, Net!, Soap!, Chick!, gem, Fall!, Nini!, H!, Shy!, Up!, up, Pear!"; adı "Nimi" duyulan 3 cümle. Hepsi Nini'nin kendi kayıtlarından kesildi.
- **Kaydı olmayan 6 söz:** "Hay!" ve "Happy Bayram!" kendi kayıtlarından kuruldu; 23 Nisan, 29 Ekim ve Kurban Bayramı kitaplarındaki 4 söz kayıtlı olanlarla değişti ("Children's Day!", "Republic Day!", "Bayram!", "It's Bayram!").

## Ana uygulamaya taşınanlar (25.12.2026, yarış hariç)

- Duraklar sırayla açılır (`S.settings.durakAcik`), iki dilli yazılar (`iki(en, tr)`), yürüyen Nini (`walkNext`, `initTrail`), seviye quiz'i, Oyun Parkı (üstte küçük “Büyükler için” düğmesi: her dokunuşta klavyeyle cevaplanan soru; geri okuyla çıkınca yeniden kilitlenir; uygulamada yaş yazmaz; park hep açık; az kelime bilen çocukta `PARK_DEMO_KEYS` ile tamamlanır).
- **Yarış ana uygulamada (28.12.2026, kullanıcının onayıyla):** Oyun Parkı'na ilk girişte ebeveyn izin ekranı bir kez gelir (`raceAsk`, `S.settings.yarisSor`): kısa yazı, “Ayrıntılar”, “Şimdi değil” ve “Onayla”. İzin `S.settings.yaris`. “Şimdi değil” diyen 🏆 ile ya da ebeveyn köşesinden sonra açabilir. Basılı tutma kullanıcının isteğiyle kaldırıldı (28.12.2026); Apple düğmeyi yetersiz bulursa basılı tutma geri konur. İzin yokken yarışla ilgili hiçbir istek gitmez, puan telefonda birikir ve izinle birlikte taşınır (en çok 600). Ebeveyn köşesi → Yarış → Kapalı, "İlerlemeyi sıfırla" ve profil silme sunucudaki kaydı siler (`nini_cik`; internet yoksa `S.raceDel` sırasında bekler). Yarış çocuk profiline aittir. Sunucuda `pg_cron` her gün 30 gündür girmeyenleri siler (`sunucu/yaris-guncelle-3.sql`).
- **Yarışlı sürüm 1.3.0 (derleme 8), kullanıcı 31.12.2026'da mağazalara gönderilmesini istedi:** Google Play'e 1.2.2 yayına girdiği için hemen, App Store'a 1.2.2 onaylanınca; `mobil/play-veri-guvenligi.csv` ile Google beyanı, App Store Connect'te gizlilik etiketi (MAGAZA.md), mağaza yazılarında yarıştan söz etme, inceleme notu.
  - Yenilikler (taslak): "Kullanıcı adını seç: hayvan, renk ve sayı · Ebeveyn izniyle haftalık yarış · Eksik harfler için yeni okuma durağı · Uyuyan dostlar artık yatakta". / "Pick a username: animal, color and number · Weekly race with a parent's permission · New reading stop for more letters · Sleeping pets are now in bed".
  - Apple inceleme notu (taslak): "The weekly race is optional and off by default. The first time the Playground is opened, a parent permission screen is shown once, with 'Not now' and 'Approve' buttons. Nothing about the race is sent before approval. Nicknames come from preset lists (no free text); there is no communication between users. Parent corner → Yarış → Kapalı withdraws consent and deletes the record from our server immediately."
- **Kullanıcı adı ilk açılışta (28.12.2026):** adı olmayan çocukta oyun ad seçme ekranıyla açılır, seçince ana sayfaya geçilir. Geri okuyla geçilebilir; o zaman Oyun Parkı'na ilk girişte bir kez daha sorulur. Yarış tablosu yalnızca 🏆 düğmesiyle açılır. İnternet yoksa ad telefonda kalır (`S.race.w`), ebeveyn izin verdiyse bağlantı gelince sunucuya kaydolur. Testlerde ad ekranı `window.__adsiz` ile geçilir.

## Premium kod (25.12.2026)

- **Ne:** Ayarların en altında 10 haneli kod alanı. Her kod bir kez çalışır; kodu kullanan cihaz premium olur, bütün çocuk profillerinde geçerlidir, "İlerlemeyi sıfırla" silmez.
- **Şu an ne değiştirir:** Reklam ve ücretli bölüm olmadığı için görünürde bir şey değişmez; hazırlıktır. **Reklam ya da ücretli bölüm eklenirken tek ölçüt `premium()` işlevidir:** doğruysa reklam yüklenmez, sınır uygulanmaz.
- **Durak sırası ve evcil dostun günde bir yaşı** öğretim düzenidir, premium ile kalkmaz (durakları ebeveyn ayarlardan zaten açabilir).
- **iPhone/iPad:** Alan gösterilmez. Apple 3.1.1, uygulamanın kendi koduyla özellik açmasını yasaklıyor. iPhone'da ücretli bölüm olursa Apple'ın uygulama içi satın alması ve App Store kodları kullanılır.
- **Android:** Kodlar hediye olarak dağıtılır. Ücretli özelliğin satışı Google Play ödemesiyle olmalıdır; kodu parayla satmak kurala takılabilir.
- **Kodlar nerede:** Sunucuda (`nini_kod`); ilk 200 kodun listesi sahibinde de var. Depoya konmaz. Yönetici panelinin "Premium kodlar" sekmesinde kullanılmamış ve kullanılmış kodlar görünür, yeni kod oradan oluşturulur (elle ya da hazır).

# Trafik Ustası / Traffic Maestro — mobil uygulama (Expo)

Bu klasör, `../ray-arasi` içindeki oyunu (mağaza adı Türkçe "Trafik Ustası: Yol Çiz", İngilizce "Traffic Maestro: Draw
Roads"; ilk çalışma adı Ray Arası idi) **App Store** ve **Google Play** için bir Expo (React Native) uygulamasına
sarar. Oyun kodu değişmez: `scripts/paketle.cjs` oyunun HTML, CSS, JS dosyalarını ve yazı tiplerini tek bir HTML'e
gömer (`oyun/oyun.js`), uygulama da bunu tam ekran bir WebView içinde **çevrimdışı** çalıştırır. Oyun dışarıya
hiçbir istek göndermez; ilerleme cihazda saklanır.

- Expo SDK 58 (React Native 0.88), `react-native-webview`, `expo-splash-screen`, `react-native-safe-area-context`,
  `expo-store-review`, `expo-haptics`
- iPhone ve Android telefonda dikey ekran. iPad ve Android tablette tam ekran, dikey de yatay da (oyun düzeni geniş
  ekranda ortalanır): iPhone'un yönünü `ios.infoPlist` → `UISupportedInterfaceOrientations` (yalnız dikey), iPad'inkini
  `UISupportedInterfaceOrientations~ipad` (dört yön, iPad çoklu görev için gerekli; `requireFullScreen: false`) belirler.
  Android'de `orientation: portrait` telefonu dikey tutar; kısa kenarı 600 dp ve üstü olan tablette `App.js` açılışta
  `expo-screen-orientation` ile dönmeyi açar. iPad açılışında menü iskeleti yerine düz gökyüzü rengi gösterilir
  (`tabletImage`), çünkü tablet düzeni telefonunkinden farklı
- Android geri tuşu: bölümde ya da atölyedeyken ana ekrana döner, ana ekranda uygulamadan çıkar
- Açılış: iPhone'da açılış resmi ana ekranın iskeletidir (`assets/acilis-menu.png`, `scripts/acilis.cjs` üretir; yazılar ve
  bölüm haritası boş, çünkü resim her dilde aynı). Oyun ilk kareyi çizince uygulamaya `hazir` der ve gerçek menü iskeletin
  üstüne solarak oturur (yedek: sayfa yüklendikten 2,5 sn sonra). Android 12+ açılışta yalnızca simge gösterebildiği için
  orada simgesiz, gökyüzü renginde (#87c3e1) açılır. Ana ekranın görünüşü değişirse açılış resmi yeniden üretilir:
  `npm run paketle && node scripts/acilis.cjs`
- Uygulama arka plana geçince ses kesilir, çalışan bölüm duraklar
- Titreşim: oyun `titresim:<tür>` mesajı gönderir (`secim`, `hafif`, `orta`, `basari`, `uyari`, `hata`); `App.js`
  bunu `expo-haptics` ile çalar. iPhone'da seçim, hafif/orta vuruş ve başarı/uyarı/hata bildirimi titreşimi; Android'de
  sistemin dokunma geri bildirimi (`performAndroidHapticsAsync`: saat tıkı, bağlam tıkı, sanal tuş; onay ve ret
  Android 11+, eski sürümde yedek tür çalar). Android titreşim izni (`VIBRATE`) paketle gelir. Yerel modül olduğu
  için 1.0.2 ve sonrası derlemelerde çalışır; eski derlemede oyun mesajı gönderir ama kabuk yok sayar. Oyuncu
  atölyenin ⋯ menüsünden kapatabilir
- Çentik ve alt çubuk alanı o anki ekranın rengini alır
- İsimsiz kullanım sayaçları (1.0.3 ve sonrası): kabuk oyuna `window.__uygulamaPlatformu` (`ios`/`android`) ve
  `window.__sayacKapali` (`__DEV__`) verir; oyundaki `js/sayac.js` olayları iziyo'nun Supabase projesine (`uyg_say`)
  gönderir, panel https://planet-merge.expo.app/istatistik.html. Uygulamanın dışarıya yaptığı tek istek budur;
  oyun internetsiz de oynanır. Beyanlar: gizlilik politikası, App Store "Ürün Etkileşimi → Analiz", Play "Uygulama
  işlemleri → Analiz" (`scripts/play-veri-guvenligi.js`)
- Oyun cihazın diliyle açılır (Türkçe ya da İngilizce); uygulama cihaz dilini oyuna iletir
- Mağazada puan isteği: uygulama sürümünü (`app.json` → `expo.version`) oyuna `window.__uygulamaSurumu` olarak iletir.
  Oyun, en az 6 bölüm kazanılmışken üç yıldızlı bir galibiyette (sürüm başına bir kez) `puan` mesajı gönderir; uygulama
  da `expo-store-review` ile mağazanın kendi puan penceresini ister (iOS SKStoreReviewController, Android Play uygulama
  içi değerlendirme). Önceden soru sorulmaz; pencerenin görünüp görünmeyeceğine mağaza karar verir. TestFlight ve
  dahili test kanalında pencere görünmeyebilir ya da gönder düğmesi çalışmaz; bu normaldir.

## Klasörler

```
ray-arasi-mobil/
├── App.js                  Uygulama kabuğu (WebView, geri tuşu, arka plan, güvenli alan)
├── app.json                Ad, paket kimliği (com.trafikustasi.oyun), simgeler, açılış ekranı, izinler
├── locales/                Telefonda görünen ad: Türkçe "Trafik Ustası", diğer diller "Traffic Maestro"
├── eas.json                EAS derleme ve mağazaya gönderme profilleri
├── oyun/
│   ├── oyun.js             Üretilir (git'e girmez): tek HTML olarak paketlenmiş oyun
│   └── fontlar/            Overpass yazı tipleri (SIL Open Font License, OFL.txt)
├── assets/                 Uygulama simgesi, Android uyarlanabilir simge katmanları, açılış görseli
├── magaza/                 Mağaza metinleri, gizlilik politikası, ekran görüntüleri, Play görselleri
└── scripts/
    ├── paketle.cjs         Oyunu ../ray-arasi'den paketler (npm install sonrası kendiliğinden çalışır)
    ├── simge.cjs           Simgeleri SVG'den üretir (Playwright gerekir)
    ├── magaza.cjs          Mağaza ekran görüntülerini üretir (Playwright gerekir)
    ├── acilis.cjs          iPhone açılış resmini (ana ekran iskeleti) üretir (Playwright gerekir)
    ├── asc.js, play.js     App Store Connect ve Google Play API yardımcıları (anahtarlar her çalışmada Expo'dan)
    ├── ios-yayinla.js      iPhone sürümünü hazırlar ve incelemeye gönderir
    ├── ios-inceleme-eki.js İncelemeye dosya ekler (ör. Apple'ın istediği ekran kaydı)
    ├── play-yayinla.js     Android sürümünü, mağaza metnini ve görselleri Google Play'e yükler
    ├── play-veri-guvenligi.js  Google Play "Veri güvenliği" formunu doldurur (isimsiz sayaçlar: uygulama işlemleri, analiz)
    └── durum.js            İki mağazanın durumunu okur (yalnızca okur)
```

## Geliştirme

```bash
npm install
```

```bash
npm start
```

Oyunda bir değişiklik yaptıktan sonra `npm run paketle` uygulamadaki kopyayı yeniler (`npm start` bunu kendisi de yapar).
Paket eklerken her zaman `npx expo install <paket>` kullan; SDK ile uyumlu sürümü seçer.

## Derlemesiz önizleme

Yeni derleme (ücretli) beklemeden değişikliği telefonda denemek için `node scripts/paketle.cjs && node scripts/onizleme.cjs <çıktı.html>`
oyunun web önizlemesini üretir (bütün bölümler açık). Bu dosya claude.ai'de sahibine özel bir sayfa olarak yayımlanır
(https://claude.ai/artifact/VuCQsznKKRtKNjijBmh4j7); sahibi bağlantıyı telefonda tarayıcıda açar. Her düzeltmeden sonra aynı
sayfa yeniden yayımlanır.

## Derleme ve mağazaya gönderme

**Kurallar** (sahibinin isteği, 28 Kasım 2026):

- Bütün derlemeler Expo'da (EAS) yapılır. Ekip hesabı `plustradinggs-team` (Starter planı), proje `@plustradinggs-team/ray-arasi`.
- **Derlemeden önce sahibine sorulur.** Küçük değişiklikler bir sonraki sürümle gidebilir; kararı sahibi verir.
- Derlemeden sonra App Store ve Google Play adımları betiklerle yapılır, sahibine yalnızca sonuç yazılır. iPhone
  sürümü onaylanınca kendiliğinden yayına girer. Reddedilirse sebebi okunup düzeltilir. İnceleme sonuçları
  zamanlanmış kontrolle izlenir.
- Anahtarlar Expo ekip hesabında durur ve her çalışmada oradan okunur, diske yazılmaz: Apple için App Manager
  rolündeki App Store Connect API anahtarı, Google için Play Console'da yönetici olan hizmet hesabı.
- Planet Merge (`plustradingg-memo/9-Kas-m-`) başka bir oturumda geliştirilir: o depoya ve o uygulamanın mağaza
  sayfalarına dokunulmaz. Buradaki betikler oradakilerden uyarlanmıştır.

**Bir kez yapılanlar** (28 Kasım 2026): Apple'da `com.trafikustasi.oyun` paket kimliği kaydedildi
(`scripts/eas-ios-anahtar.js` App Store Connect anahtarını bu uygulamanın iOS kimlik bilgilerine bağladı,
`scripts/eas-ios-imza.js` ekibin dağıtım sertifikasıyla bir App Store profili oluşturup Expo'ya bağladı). Bu sayede
iOS derlemesi bilgisayarsız, etkileşimsiz yapılır. Android imza anahtarını EAS ilk derlemede oluşturdu.

**Her sürümde:**

1. Oyun değiştiyse `npm run paketle`. `app.json` içindeki `version` ile `magaza/metinler.json` içindeki `surum`
   aynı olmalı; `yenilikler` (TR/EN) ve gerekiyorsa açıklama ve görseller güncellenir.
2. Sahibine sorulur, onay gelirse derlenir:

```bash
npx eas-cli build --platform ios --profile production --non-interactive --no-wait
```

```bash
npx eas-cli build --platform android --profile production --non-interactive --no-wait
```

3. **iPhone:** derleme App Store Connect'e yüklenir, sonra sürüm hazırlanıp incelemeye gönderilir. Betik
   işlenmeyi bekler, sürümü açar, derlemeyi bağlar, metinleri ve değişmişse ekran görüntülerini yükler; ilk
   sürümde telif, kategori, yaş derecelendirmesi, ücretsiz fiyat ve ülkeleri de ayarlar.

```bash
npx eas-cli submit --platform ios --id <derleme-kimliği> --profile production --non-interactive --no-wait
```

```bash
NODE_USE_ENV_PROXY=1 node scripts/ios-yayinla.js --build <derleme-numarası>
```

4. **Android:** AAB indirilir (`npx eas-cli build:view <kimlik> --json` → `artifacts.buildUrl`) ve yüklenir:

```bash
NODE_USE_ENV_PROXY=1 node scripts/play-yayinla.js --aab <dosya.aab> --kanal alpha
```

5. Durum (yalnızca okur): `npm run durum`. Google Play üretim kanalı boşken "üretim erişimi var/yok" satırı da
   yazılır (deneme düzenlemesi doğrulanıp atılır, hiçbir şey kaydedilmez).
6. **Google Play üretim:** kişisel hesapta üretime ancak Google'ın onayladığı erişim başvurusundan sonra çıkılır
   (13 Aralık 2026'da başvuruldu). Onaydan sonra Play Console'da **Üretim → Ülkeler/bölgeler** seçilir, sonra:

```bash
NODE_USE_ENV_PROXY=1 node scripts/play-yayinla.js --surum-kodu <N> --kanal production --gorselsiz
```

Node'un `fetch`i bu ortamda vekil sunucuyu ancak `NODE_USE_ENV_PROXY=1` ile kullanır. Gereken ağ izinleri:
`api.expo.dev`, `expo.dev`, `wf-artifacts.eascdn.net`, `api.appstoreconnect.apple.com`,
`northamerica-1.object-storage.apple.com`, `androidpublisher.googleapis.com`, `oauth2.googleapis.com`.

Google, yeni bir uygulamanın **ilk** sürümünü yalnızca Play Console'dan elle yüklemeye izin verir; Apple da uygulama
kaydının ilk açılışını yalnızca App Store Connect sitesinden yaptırır. Sahibine kalan bu adımlar
`magaza/YAPILACAKLAR.md` dosyasında.

## Mağaza materyalleri

`magaza/metinler.json` iki mağazanın bütün metinlerini (ad, alt başlık, açıklamalar, anahtar kelimeler, sürüm
notları, inceleme notu, yaş derecelendirmesi yanıtları) tek dosyada tutar; betikler buradan okur.
`magaza/metinler.md` aynı bilgilerin okunur hâli ve form yanıtlarıdır. `magaza/gorseller/` App Store 6,9" (1320 × 2868),
App Store 13" iPad (2048 × 2732, `ipad/` ve `ipad-en/`; uygulama iPad'de tam ekran çalıştığı için gerekli), Google Play
telefon (1080 × 1920) ve Google Play tablet (7": 1200 × 1920 `tablet7/`, 10": 1600 × 2560 `tablet10/`; `-en` İngilizce)
ekran görüntülerini, Play öne çıkan görselini (1024 × 500) ve 512 × 512 simgeyi içerir.
Gizlilik politikası ve destek sayfası depoda (`magaza/gizlilik-politikasi.md`, `magaza/destek.md`) ve GitHub'da
giriş istemeden açılır; adresleri `magaza/metinler.json` ve `magaza/YAPILACAKLAR.md` dosyalarında.

Sana kalan adımlar (hesap gerektiren işler) ve hazır form yanıtları: `magaza/YAPILACAKLAR.md`.

Görselleri yeniden üretmek için (Playwright ve Chromium gerekir):

```bash
npm run paketle && node scripts/magaza.cjs
```

Sekiz sahne (dosya adındaki sayı mağazadaki sırayı belirler): 1-sehir (atölye: sokak ızgarası, bölgeler, büyük döner
kavşak), 2-bolumler, 3-ciz, 4-otoyol (atölye: otoyol, bağlantı rampası, viyadük), 5-kesisim, 6-demiryolu,
7-havalimani, 8-yildiz. Atölye sahneleri her seferinde temiz bir şehir kurup zamanı elle ilerletir; bekleyen talepleri
`../ray-arasi/test/baglan.js` bağlar.

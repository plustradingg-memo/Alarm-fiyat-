# Nini ile İngilizce — Proje Analiz Paketi

> Üretim: depo `plustradingg-memo/Alarm-fiyat-`, dal `claude/nice-gates-0qq937`, commit `b9bb693`.
> Bu paket uygulamanın mimarisini, UX/UI'ını ve animasyonlarını dışarıda incelettirmek için hazırlandı.
> **API anahtarları, `.env`, `google-services.json`, token, imza ve parola bilgileri bilerek dahil edilmedi**
> (isimsiz sayaç modülü `SAYAC` sunucu adresi ve genel anahtar içerdiği için paketin dışında; Gradle imza bloğu çıkarıldı).

**Önemli yapı notu:** Uygulama tek bir dosyadır: `ingilizce-oyun/index.html` (1375 KB, 13518 satır). HTML iskeleti, bütün CSS'i
ve bütün JavaScript'i bu dosyadadır. Framework, paketleyici ya da bileşen dosyası yoktur. Bu yüzden 4. bölümdeki “dosyalar”,
`index.html` içindeki ilgili fonksiyonların **satır aralığıyla, kısaltılmadan** alınmış hâlleridir. Yalnızca veri olan uzun
satırlar (gömülü yazı tipi base64'ü, emoji atlas haritası) yer tutucuyla gösterildi; bu, belirtildiği yerde yazılıdır.

## İçindekiler
1. Proje özeti, akış ve teknoloji yığını
2. Klasör ve dosya ağacı
3. Tasarım sistemi, görsel ve animasyon envanteri
4. Çekirdek ekranların ve ortak bileşenlerin tam kodları
5. Teknik değerlendirme ve bilinen eksikler

---

## 1. Proje özeti, akış ve teknoloji yığını

### 1.1 Teknoloji yığını
| Katman | Kullanılan | Sürüm / not |
|---|---|---|
| Uygulama | Saf HTML + CSS + JavaScript (ES2020+), tek dosya | Framework yok; görünümler şablon dizgisi (template literal) + `innerHTML` ile çizilir |
| Web dağıtımı | PWA: `manifest.webmanifest` + `sw.js` (service worker) | `tools/make-sw.mjs` üretir; hemen inen 21 dosya ~20 MB, sonra inen 42 ses paketi ~41 MB |
| Mobil kabuk | Capacitor | `@capacitor/core`, `android`, `ios` 8.6.2; `@capacitor/app` 8.1.2; `@capacitor/preferences` 8.0.1 |
| Android | Gradle (AGP 8.13.0) | compileSdk/targetSdk 36, minSdk 24; `MainActivity.java` içinde 3 yerel köprü: `NiniPrint` (yazdırma), `NiniAwake` (ekranı açık tut + parlaklık), `NiniCihaz` (emülatör/test cihazı) |
| iOS | Capacitor iOS (Xcode projesi `mobil/ios`) | Yazdırma köprüsü yok |
| Yazı tipi | Baloo 2 (başlık), Nunito (metin) | Alt küme woff2, CSS'e base64 gömülü (`tools/make-fonts.py`) |
| Ses | Kayıtlı Gemini TTS klipleri + Web Audio | 4362 klip, 43 paket (`audio/us-*.mp3` + `audio/us.json` dizini); klip yoksa cihazın `speechSynthesis` sesi |
| Efekt sesleri | Gerçek kayıtlar (`audio/fx.mp3` + `fx.json`) + Web Audio ile sentez (`tone`, `noise`, `hiss`) + üretken ninni (`LULL`) | Lisans listesi `audio/fx-kaynaklar.md` |
| Test | Playwright uçtan uca (`test/e2e.mjs`), Android emülatör (API 34/35/36), iOS simülatör, tablet denetimi | GitHub Actions `bubu-mobil.yml`; tam e2e ~1 saat |
| CI / dağıtım | GitHub Actions (`bubu-*.yml`) | Pages (web), mobil derleme, mağaza yükleme, Gemini ses üretimi |
| Sayaçlar | İsimsiz kullanım sayıları (kimliksiz, ebeveyn kapatabilir) | Test cihazlarında ve önizlemede kapalı |

### 1.2 Bağımlılık dosyaları (tam içerik)

`ingilizce-oyun/mobil/package.json`
```json
{
  "name": "bubu-mobil",
  "private": true,
  "description": "Nini ile İngilizce — Google Play ve App Store paketi (Capacitor). Bütün dosyalar uygulamanın içindedir.",
  "scripts": {
    "www": "node build-www.mjs",
    "sync": "node build-www.mjs && cap sync",
    "icons": "node make-native-icons.mjs"
  },
  "dependencies": {
    "@capacitor/android": "8.6.2",
    "@capacitor/app": "8.1.2",
    "@capacitor/core": "8.6.2",
    "@capacitor/ios": "8.6.2",
    "@capacitor/preferences": "8.0.1"
  },
  "devDependencies": {
    "@capacitor/cli": "8.6.2"
  }
}
```

`ingilizce-oyun/mobil/capacitor.config.json`
```json
{
  "appId": "com.niniingilizce.app",
  "appName": "Nini ile İngilizce",
  "webDir": "www",
  "backgroundColor": "#AEE2FF",
  "android": {
    "allowMixedContent": false,
    "captureInput": false
  },
  "ios": {
    "contentInset": "never",
    "backgroundColor": "#AEE2FF",
    "limitsNavigationsToAppBoundDomains": false,
    "preferredContentMode": "mobile"
  },
  "plugins": {
    "SplashScreen": {
      "launchShowDuration": 0
    }
  }
}
```

`ingilizce-oyun/mobil/android/app/build.gradle` (imza bloğu çıkarıldı)
```gradle
apply plugin: 'com.android.application'

android {
    namespace = "com.niniingilizce.app"
    compileSdk = rootProject.ext.compileSdkVersion
    defaultConfig {
        applicationId "com.niniingilizce.app"
        minSdkVersion rootProject.ext.minSdkVersion
        targetSdkVersion rootProject.ext.targetSdkVersion
        // Mağaza paketinde sürüm numaraları mobil/surum.json'dan gelir (iş akışı -PbubuVersionCode ve -PbubuVersionName verir).
        versionCode Integer.parseInt((project.findProperty('bubuVersionCode') ?: '1').toString())
        versionName((project.findProperty('bubuVersionName') ?: '1.0').toString())
        testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"
        aaptOptions {
             // Files and dirs to omit from the packaged assets dir, modified to accommodate modern web apps.
             // Default: https://android.googlesource.com/platform/frameworks/base/+/282e181b58cf72b6ca770dc7ca5f91f135444502/tools/aapt/AaptAssets.cpp#61
            ignoreAssetsPattern = '!.svn:!.git:!.ds_store:!*.scc:.*:!CVS:!thumbs.db:!picasa.ini:!*~'
        }
    }
    // [imza yapılandırması bu pakete alınmadı]
    buildTypes {
        release {
            // [imza ataması bu pakete alınmadı]
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
        }
    }
}

repositories {
    flatDir{
        dirs '../capacitor-cordova-android-plugins/src/main/libs', 'libs'
    }
}

dependencies {
    implementation fileTree(include: ['*.jar'], dir: 'libs')
    implementation "androidx.appcompat:appcompat:$androidxAppCompatVersion"
    implementation "androidx.coordinatorlayout:coordinatorlayout:$androidxCoordinatorLayoutVersion"
    implementation "androidx.core:core-splashscreen:$coreSplashScreenVersion"
    implementation project(':capacitor-android')
    testImplementation "junit:junit:$junitVersion"
    androidTestImplementation "androidx.test.ext:junit:$androidxJunitVersion"
    androidTestImplementation "androidx.test.espresso:espresso-core:$androidxEspressoCoreVersion"
    implementation project(':capacitor-cordova-android-plugins')
}

apply from: 'capacitor.build.gradle'

try {
    def servicesJSON = file('google-services.json')
    if (servicesJSON.text) {
        apply plugin: 'com.google.gms.google-services'
    }
} catch(Exception e) {
    logger.info("google-services.json not found, google-services plugin not applied. Push Notifications won't work")
}
```

`ingilizce-oyun/mobil/android/build.gradle`
```gradle
// Top-level build file where you can add configuration options common to all sub-projects/modules.

buildscript {
    
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath 'com.android.tools.build:gradle:8.13.0'
        classpath 'com.google.gms:google-services:4.4.4'

        // NOTE: Do not place your application dependencies here; they belong
        // in the individual module build.gradle files
    }
}

apply from: "variables.gradle"

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

task clean(type: Delete) {
    delete rootProject.buildDir
}
```

`ingilizce-oyun/mobil/android/variables.gradle`
```gradle
ext {
    minSdkVersion = 24
    compileSdkVersion = 36
    targetSdkVersion = 36
    androidxActivityVersion = '1.11.0'
    androidxAppCompatVersion = '1.7.1'
    androidxCoordinatorLayoutVersion = '1.3.0'
    androidxCoreVersion = '1.17.0'
    androidxFragmentVersion = '1.8.9'
    coreSplashScreenVersion = '1.2.0'
    androidxWebkitVersion = '1.14.0'
    junitVersion = '4.13.2'
    androidxJunitVersion = '1.3.0'
    androidxEspressoCoreVersion = '3.7.0'
    cordovaAndroidVersion = '14.0.1'
}
```

`ingilizce-oyun/manifest.webmanifest`
```json
{
  "id": "./",
  "name": "Nini ile İngilizce",
  "short_name": "Nini",
  "description": "4–6 yaş için oyunlarla İngilizce: kelimeler, resimli kitaplar, şarkılar, uyku masalları ve minik dost. Reklam yok, hesap yok, dışarıya veri gitmez.",
  "lang": "tr",
  "dir": "ltr",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "orientation": "any",
  "background_color": "#AEE2FF",
  "theme_color": "#AEE2FF",
  "categories": ["education", "kids"],
  "icons": [
    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

Web tarafında npm bağımlılığı yoktur (`index.html` dışarıdan kütüphane yüklemez). Testler sistemde kurulu Playwright ile çalışır.

### 1.3 Hedef kitle
- **Çocuk:** Türkçe konuşan 4–6 yaş (okuma öncesi) ve 7–9 yaş (okumaya başlayan) çocuklar. Profil başına yaş grubu seçilir;
  7–9 profili okuma (phonics) ve MEB temalarıyla açılır, 4–6 içeriği "Tekrar" bölümünde kalır.
- **Ebeveyn:** "Ebeveyn köşesi" (dişli düğmesi, basılı tutarak açılır): profiller, yaş, okul sınıfı ve ünitesi, yavaş konuşma,
  Türkçe altyazı, ses efektleri, bütün durakları açık tutma, "Neler biliyor?" yerleştirme oyunu, rapor, internetsiz kullanım,
  isimsiz sayaç anahtarı, lisanslar.
- **Dil kuralı:** Konuşma (ses) İngilizce, menüler ve yönergeler Türkçe.
- **Bilinçli tasarım kuralları:** mikrofon ve kamera yok, hesap zorunlu değil, ceza yok, seri (streak) yok, rastgele ödül yok,
  her sürükle-bırakın dokunarak yapılan karşılığı var; reklam yalnız Android'de ve çocuk güvenli olacak (henüz yok).

### 1.4 İçerik ve öğrenme mekanikleri
- **Yol haritası:** 33 konu (`GROUPS`), 327 durak (`PATH`), 36 etkinlik türü. Her konu, kıvrılan bir patika üzerinde sıralı duraklardır.
  Sıradaki durak açıktır; bitmemiş sonraki duraklar kilitlidir (ebeveyn "hepsi açık" diyebilir). Kitaplar ve bilinen konular hep açıktır.
- **Kelime:** 451 kelime tanımı (`W(en, tr, emoji)`), konulara göre kategoriler (`CATS`); her kelimenin kayıtlı sesi vardır.
- **Etkinlik türleri (durak tipleri):**
  `learn` (resimli kelime kartı + ses), `chant` (tekerleme / ritim), `qa` (soru-cevap: doğru resmi seç), `review` (akıllı tekrar),
  `book` (resimli kitap), `adventure` (seçmeli etkileşimli hikâye: kahraman, yer, yol), `story` (piknik), `market` (alışveriş),
  `sort` (sınıflandırma), `paint` (boyama), `count` (sayarak alışveriş/abaküs), `touch` (dokunarak say), `trace` (rakam çizme),
  `cake`, `train`, `rocket`, `pop` (sayı oyunları), `song` (şarkı), `says` (Simon says), `dress` (havaya göre giyin),
  `hide` (nerede saklandı: in/on/under), `shadow` (gölge eşleştirme), `fill` (eksik sayı/harf), `hop` (sekerek say),
  `ltrace` (harf çizme), `write` (sayı yazma 0–100), 7–9 için: `sounds` (harf sesi), `findl` (sesi duyup harfi bul), `blend` (ses birleştirme),
  `readpic` (oku ve resmi bul), `spell` (heceleme), `reader` (okunabilir kısa kitap), `talk` (diyalog), `build` (cümle kur), `clock` (saat), `townmap` (kasaba haritası).
- **Konuşma:** Mikrofon kullanılmaz (ölçme yok). Nini sorar, model cümleyi söyler, çocuk dinler ve dokunur.
- **Akıllı tekrar:** Her kelime için 0–5 güç puanı (`S.know`): ilk denemede doğru +1, yanlış −1. Zayıf kelimeler daha sık sorulur;
  "Günün ısınması" kartı günde bir kısa tekrar önerir.
- **Oyunlaştırma (XP/seri yerine):** Her durak ilk kez bitince evcil dosta belirli (rastgele olmayan) bir hediye verilir (`rewardOf`:
  mama, oda eşyası ya da giysi); konu bitince konuya özel büyük hediye. Bitiş ekranında her zaman 3 yıldız animasyonu (başarıya göre değişmez),
  öğrenilen kelimeler (dokununca söylenir), "Evde deneyin" ebeveyn görevi. Hikâye çıkartma albümü.
- **Minik Dostum (sanal evcil hayvan):** Hayvan seçimi, 6 günlük etkinlik döngüsü (besle, banyo, yatma rutini, park, boya, toparla,
  geziler, veteriner, numaralar, gardırop); bütün komutlar İngilizce.
- **Diğer:** Uyku masalları + "Karanlıkta dinle" (ekran kararır, ninni çalar), "Neler biliyor?" yerleştirme oyunu,
  okul ünitesi (MEB 2–4. sınıf temaları), yazdırılabilir çalışma kâğıdı, bayram/özel gün kitapları (tarihe göre kapı),
  çoklu çocuk profili, internetsiz kullanım (PWA) ve mağaza uygulaması.

### 1.5 Konular ve durak dağılımı
| Konu id | Türkçe | İngilizce | Durak |
|---|---|---|---|
| `greetings` | Selamlaşma | Hello! | 6 |
| `animals` | Hayvanlar | Animals | 16 |
| `colors` | Renkler ve şekiller | Colours and shapes | 11 |
| `food` | Yiyecekler | Food | 14 |
| `numbers` | Sayılar 1–10 | Numbers | 18 |
| `body` | Vücudum ve ailem | My body and family | 10 |
| `vehicles` | Taşıtlar | Vehicles | 9 |
| `home` | Evim ve kıyafetler | My home and clothes | 9 |
| `nature` | Doğa ve hava | Nature and weather | 8 |
| `play` | Oyun ve duygular | Play and feelings | 14 |
| `opposites` | Zıtlıklar ve yerler | Opposites and places | 9 |
| `routine` | Günüm | My day | 6 |
| `seasons` | Mevsimler | Seasons | 6 |
| `letters` | Harfler | Letters | 22 |
| `bedtime` | Uyku masalları | Bedtime stories | 6 |
| `adventure` | Maceralar | Adventures | 12 |
| `numbers20` | Sayılar 11–20 | Numbers 11–20 | 12 |
| `numbers30` | Sayılar 21–30 | Numbers 21–30 | 12 |
| `read1` | Okuma 1: Tanıdık sesler | Reading 1 | 7 |
| `read2` | Okuma 2: Yeni sesler | Reading 2 | 8 |
| `school` | Okul hayatı | School Life | 9 |
| `classroom` | Sınıf hayatı | Classroom Life | 9 |
| `jobs` | Meslekler | Jobs | 9 |
| `sea` | Deniz canlıları | Sea animals | 9 |
| `bugs` | Böcekler ve bahçe | Bugs and garden | 9 |
| `read3` | Okuma 3: sh, ch, th | Reading 3 | 6 |
| `clock` | Saat kaç? | What time is it? | 8 |
| `town` | Kasabam | My town | 8 |
| `space` | Uzay | Space | 9 |
| `read4` | Okuma 4: c, j, w, y, x, o, u | Reading 4 | 7 |
| `family` | Ailem | Family Life | 8 |
| `write100` | Sayı yazma 0–100 | Writing numbers | 14 |
| `special` | Bayramlar | Holidays and special days | 7 |

(Durak sayıları çalışma anında `PATH`'ten hesaplanır; tablo özet içindir. Toplam 327 durak.)

### 1.6 Ekranlar arası akış
Görünümler `VIEWS` tablosundadır: `home`, `group`, `unit`, `story`, `market`, `pet`, `stop`, `knows`. Geçiş tek fonksiyondur: `go(name, arg)`.
Etkinlik görünümleri (`story`, `market`, `pet`, `stop`, `knows`) "odak modu"nda açılır (üst çubuk gizlenir, tarayıcı geçmişine kayıt eklenir,
telefonun "geri" hareketi ve Escape etkinlikten çıkar).

```mermaid
flowchart TD
  A[Açılış: kayıt yüklenir, ses dizini ve efektler yüklenir] --> H[Ana sayfa]
  H -->|Büyük yeşil Oyna| S[Durak: etkinlik ekranı]
  H -->|Kapılar| B[Maceralar / Uyku masalları kitaplığı]
  H -->|Dostum kapısı| P[Minik Dostum]
  H -->|Özel gün kapısı| S
  H -->|Günün ısınması| S
  H -->|Okulda kartı| U[Okul ünitesi]
  H -->|Konu kartı| G[Konu sayfası: patika + duraklar]
  H -->|Dişli basılı tut| E[Ebeveyn köşesi penceresi]
  G -->|Durağa dokun| S
  B --> S
  U -->|Oyna| S
  S -->|Bitti| D[Bitiş ekranı: yıldızlar, hediye, kelimeler]
  D -->|Sıradaki| S
  D -->|Dostum| P
  D -->|Ana sayfa| G
  S -->|Geri / Ana sayfa| G
  E -->|Neler biliyor?| K[Yerleştirme oyunu]
```
Not: Bir duraktan "Ana sayfa"ya dönülünce o durağın konu sayfasına dönülür (`go` içinde `lastGroup`).

---

## 2. Klasör ve dosya ağacı
Depo kökünde ayrıca ilgisiz bir fiyat takip sitesi vardır (`app.js`, `style.css`, `data/` vb.); aşağıdaki ağaç yalnız bu uygulamayı
(`ingilizce-oyun/`) ve onun iş akışlarını içerir. Derleme çıktıları (`node_modules`, `build`, `.gradle`, `www`, `Pods`) ve git'e
girmeyen dosyalar hariçtir. Tekrarlı dosyalar (açılış ekranları, ses paketleri) tek satırda listelendi.

```text
├── .github/
│   └── workflows/
│       ├── bubu-appstore.yml
│       ├── bubu-gemini-kota.yml
│       ├── bubu-gemini-resim.yml
│       ├── bubu-gemini-ses.yml
│       ├── bubu-gemini-ucretsiz.yml
│       ├── bubu-gemini-uret.yml
│       ├── bubu-magaza.yml
│       ├── bubu-mobil.yml
│       └── bubu-pages.yml
└── ingilizce-oyun/
    ├── art/
    │   ├── a0.webp
    │   ├── a1.webp
    │   ├── a2.webp
    │   ├── a3.webp
    │   ├── a4.webp
    │   ├── a5.webp
    │   ├── a6.webp
    │   ├── s0.webp
    │   ├── s1.webp
    │   └── s2.webp
    ├── audio/
    │   ├── fx-kaynaklar.md
    │   ├── fx.json
    │   ├── fx.mp3
    │   ├── us.json
    │   └── [43 ses paketi MP3: us-actions.mp3, us-animals.mp3, us-body.mp3, us-bugs.mp3, us-clothes.mp3, us-colors.mp3, us-core.mp3, us-extra.mp3, us-feelings.mp3, us-food.mp3, us-fruits.mp3, us-greetings.mp3, us-home.mp3, us-jobs.mp3, us-letters.mp3, us-more.mp3, us-more3.mp3, us-nature.mp3, us-night.mp3, us-night1.mp3, us-night2.mp3, us-night3.mp3, us-night4.mp3, us-night5.mp3, us-night6.mp3, us-numbers.mp3, us-opposites.mp3, us-people.mp3, us-r79.mp3, us-r79b.mp3, us-r79c.mp3, us-routine.mp3, us-sea.mp3, us-seasons.mp3, us-shapes.mp3, us-space.mp3, us-story.mp3, us-story2.mp3, us-toys.mp3, us-vegetables.mp3, us-vehicles.mp3, us-weather.mp3, us-write.mp3]
    ├── fonts/
    │   ├── baloo2.woff2
    │   ├── nunito.woff2
    │   ├── OFL-baloo2.txt
    │   └── OFL-nunito.txt
    ├── icons/
    │   ├── splash/
    │   │   └── [38 açılış ekranı PNG: 1125x2436.png, 1136x640.png, 1170x2532.png, 1179x2556.png, 1206x2622.png, 1242x2208.png, 1242x2688.png, 1284x2778.png, 1290x2796.png, 1320x2868.png, 1334x750.png, 1488x2266.png, 1536x2048.png, 1620x2160.png, 1640x2360.png, 1668x2224.png, 1668x2388.png, 1792x828.png, 2048x1536.png, 2048x2732.png, 2160x1620.png, 2208x1242.png, 2224x1668.png, 2266x1488.png, 2360x1640.png, 2388x1668.png, 2436x1125.png, 2532x1170.png, 2556x1179.png, 2622x1206.png, 2688x1242.png, 2732x2048.png, 2778x1284.png, 2796x1290.png, 2868x1320.png, 640x1136.png, 750x1334.png, 828x1792.png]
    │   ├── apple-touch-icon.png
    │   ├── favicon-32.png
    │   ├── icon-192.png
    │   ├── icon-512.png
    │   ├── maskable-512.png
    │   └── splash.json
    ├── mobil/
    │   ├── android/
    │   │   ├── app/
    │   │   │   ├── src/
    │   │   │   │   ├── androidTest/
    │   │   │   │   │   └── java/
    │   │   │   │   │       └── com/
    │   │   │   │   │           └── getcapacitor/
    │   │   │   │   │               └── myapp/
    │   │   │   │   │                   └── ExampleInstrumentedTest.java
    │   │   │   │   ├── main/
    │   │   │   │   │   ├── java/
    │   │   │   │   │   │   └── com/
    │   │   │   │   │   │       └── niniingilizce/
    │   │   │   │   │   │           └── app/
    │   │   │   │   │   │               └── MainActivity.java
    │   │   │   │   │   ├── res/
    │   │   │   │   │   │   ├── drawable-land-hdpi/
    │   │   │   │   │   │   │   └── splash.png
    │   │   │   │   │   │   ├── drawable-land-mdpi/
    │   │   │   │   │   │   │   └── splash.png
    │   │   │   │   │   │   ├── drawable-land-xhdpi/
    │   │   │   │   │   │   │   └── splash.png
    │   │   │   │   │   │   ├── drawable-land-xxhdpi/
    │   │   │   │   │   │   │   └── splash.png
    │   │   │   │   │   │   ├── drawable-land-xxxhdpi/
    │   │   │   │   │   │   │   └── splash.png
    │   │   │   │   │   │   ├── drawable-port-hdpi/
    │   │   │   │   │   │   │   └── splash.png
    │   │   │   │   │   │   ├── drawable-port-mdpi/
    │   │   │   │   │   │   │   └── splash.png
    │   │   │   │   │   │   ├── drawable-port-xhdpi/
    │   │   │   │   │   │   │   └── splash.png
    │   │   │   │   │   │   ├── drawable-port-xxhdpi/
    │   │   │   │   │   │   │   └── splash.png
    │   │   │   │   │   │   ├── drawable-port-xxxhdpi/
    │   │   │   │   │   │   │   └── splash.png
    │   │   │   │   │   │   ├── drawable-v24/
    │   │   │   │   │   │   │   └── ic_launcher_foreground.xml
    │   │   │   │   │   │   ├── drawable/
    │   │   │   │   │   │   │   ├── ic_launcher_background.xml
    │   │   │   │   │   │   │   └── splash.png
    │   │   │   │   │   │   ├── layout/
    │   │   │   │   │   │   │   └── activity_main.xml
    │   │   │   │   │   │   ├── mipmap-anydpi-v26/
    │   │   │   │   │   │   │   ├── ic_launcher.xml
    │   │   │   │   │   │   │   └── ic_launcher_round.xml
    │   │   │   │   │   │   ├── mipmap-hdpi/
    │   │   │   │   │   │   │   ├── ic_launcher.png
    │   │   │   │   │   │   │   ├── ic_launcher_foreground.png
    │   │   │   │   │   │   │   └── ic_launcher_round.png
    │   │   │   │   │   │   ├── mipmap-mdpi/
    │   │   │   │   │   │   │   ├── ic_launcher.png
    │   │   │   │   │   │   │   ├── ic_launcher_foreground.png
    │   │   │   │   │   │   │   └── ic_launcher_round.png
    │   │   │   │   │   │   ├── mipmap-xhdpi/
    │   │   │   │   │   │   │   ├── ic_launcher.png
    │   │   │   │   │   │   │   ├── ic_launcher_foreground.png
    │   │   │   │   │   │   │   └── ic_launcher_round.png
    │   │   │   │   │   │   ├── mipmap-xxhdpi/
    │   │   │   │   │   │   │   ├── ic_launcher.png
    │   │   │   │   │   │   │   ├── ic_launcher_foreground.png
    │   │   │   │   │   │   │   └── ic_launcher_round.png
    │   │   │   │   │   │   ├── mipmap-xxxhdpi/
    │   │   │   │   │   │   │   ├── ic_launcher.png
    │   │   │   │   │   │   │   ├── ic_launcher_foreground.png
    │   │   │   │   │   │   │   └── ic_launcher_round.png
    │   │   │   │   │   │   ├── values/
    │   │   │   │   │   │   │   ├── ic_launcher_background.xml
    │   │   │   │   │   │   │   ├── strings.xml
    │   │   │   │   │   │   │   └── styles.xml
    │   │   │   │   │   │   └── xml/
    │   │   │   │   │   │       └── file_paths.xml
    │   │   │   │   │   └── AndroidManifest.xml
    │   │   │   │   └── test/
    │   │   │   │       └── java/
    │   │   │   │           └── com/
    │   │   │   │               └── getcapacitor/
    │   │   │   │                   └── myapp/
    │   │   │   │                       └── ExampleUnitTest.java
    │   │   │   ├── .gitignore
    │   │   │   ├── build.gradle
    │   │   │   ├── capacitor.build.gradle
    │   │   │   └── proguard-rules.pro
    │   │   ├── gradle/
    │   │   │   └── wrapper/
    │   │   │       ├── gradle-wrapper.jar
    │   │   │       └── gradle-wrapper.properties
    │   │   ├── .gitignore
    │   │   ├── build.gradle
    │   │   ├── capacitor.settings.gradle
    │   │   ├── gradle.properties
    │   │   ├── gradlew
    │   │   ├── gradlew.bat
    │   │   ├── settings.gradle
    │   │   └── variables.gradle
    │   ├── ios/
    │   │   ├── App/
    │   │   │   ├── App.xcodeproj/
    │   │   │   │   ├── project.xcworkspace/
    │   │   │   │   │   └── xcshareddata/
    │   │   │   │   │       └── IDEWorkspaceChecks.plist
    │   │   │   │   └── project.pbxproj
    │   │   │   ├── App/
    │   │   │   │   ├── Assets.xcassets/
    │   │   │   │   │   ├── AppIcon.appiconset/
    │   │   │   │   │   │   ├── AppIcon-512@2x.png
    │   │   │   │   │   │   └── Contents.json
    │   │   │   │   │   ├── Splash.imageset/
    │   │   │   │   │   │   ├── Contents.json
    │   │   │   │   │   │   ├── splash-2732x2732-1.png
    │   │   │   │   │   │   ├── splash-2732x2732-2.png
    │   │   │   │   │   │   └── splash-2732x2732.png
    │   │   │   │   │   └── Contents.json
    │   │   │   │   ├── Base.lproj/
    │   │   │   │   │   ├── LaunchScreen.storyboard
    │   │   │   │   │   └── Main.storyboard
    │   │   │   │   ├── AppDelegate.swift
    │   │   │   │   ├── Info.plist
    │   │   │   │   └── SceneDelegate.swift
    │   │   │   └── CapApp-SPM/
    │   │   │       ├── Sources/
    │   │   │       │   └── CapApp-SPM/
    │   │   │       │       └── CapApp-SPM.swift
    │   │   │       ├── .gitignore
    │   │   │       ├── Package.swift
    │   │   │       └── README.md
    │   │   ├── .gitignore
    │   │   └── debug.xcconfig
    │   ├── magaza-gorselleri/
    │   │   ├── app-store-ipad-13/
    │   │   │   ├── 01-ana-sayfa.jpg
    │   │   │   ├── 02-konu-yolu.jpg
    │   │   │   ├── 03-kelime-karti.jpg
    │   │   │   ├── 04-resimli-kitap.jpg
    │   │   │   ├── 05-evcil-dost.jpg
    │   │   │   ├── 06-macera-kitabi.jpg
    │   │   │   ├── 07-okuma-7-9-yas.jpg
    │   │   │   └── 08-okuma-kitabi.jpg
    │   │   └── app-store-iphone-6.9/
    │   │       ├── 01-ana-sayfa.jpg
    │   │       ├── 02-konu-yolu.jpg
    │   │       ├── 03-kelime-karti.jpg
    │   │       ├── 04-resimli-kitap.jpg
    │   │       ├── 05-evcil-dost.jpg
    │   │       ├── 06-macera-kitabi.jpg
    │   │       ├── 07-okuma-7-9-yas.jpg
    │   │       └── 08-okuma-kitabi.jpg
    │   ├── .gitignore
    │   ├── appstore-meta.mjs
    │   ├── appstore-metin.json
    │   ├── build-www.mjs
    │   ├── capacitor.config.json
    │   ├── emulator-check.mjs
    │   ├── make-feature-graphic.mjs
    │   ├── make-native-icons.mjs
    │   ├── make-store-shots.mjs
    │   ├── package-lock.json
    │   ├── package.json
    │   ├── surum.json
    │   └── tablet-check.mjs
    ├── resim-uretim/
    │   ├── atlas-yap.py
    │   ├── kapak-deneme.json
    │   ├── kota-dene.py
    │   ├── resim-is.json
    │   └── resim-uret.py
    ├── ses-uretim/
    │   ├── gemini-is.json
    │   ├── gemini-ornek.py
    │   ├── gemini-uret.py
    │   ├── KARAR.md
    │   ├── nini-ses-listesi.csv
    │   └── nini-ses-talimat.txt
    ├── test/
    │   └── e2e.mjs
    ├── tools/
    │   ├── dump-lines.mjs
    │   ├── dump-path.mjs
    │   ├── fx-sources.json
    │   ├── gemini-birlestir.py
    │   ├── make-art.py
    │   ├── make-fonts.py
    │   ├── make-fx.py
    │   ├── make-icons.mjs
    │   ├── make-sw.mjs
    │   ├── make-voice.py
    │   ├── nini-stage.mjs
    │   ├── phonecheck.py
    │   └── phones.py
    ├── destek.html
    ├── gizlilik.html
    ├── index.html
    ├── MAGAZA.md
    ├── manifest.webmanifest
    ├── MUFREDAT-7-9.md
    ├── MUFREDAT.md
    ├── PLAN.md
    ├── README.md
    ├── sw.js
    └── TEST-BEKLEYEN.md
```

---

## 3. Tasarım sistemi, görsel ve animasyon envanteri

### 3.1 Tasarım dili (özet)
- **Sahne:** gökyüzü mavisi zemin (`--sky`), bulutlar ve tepeler (ana sayfada gizli), kalın kenarlı "oyuncak blok" kartlar,
  sert alt gölge (`box-shadow: 0 5px 0 var(--lip)`) ve basınca 3 px aşağı inme. Ana sayfanın yeni "sade" düzeni beyaz kartlar,
  yumuşak gölge (`--shade-1/2`) ve konu renginde açık "resim yuvası" (`--well-tint`) kullanır.
- **Renk:** 10 konu rengi (`--c-red` … `--c-sand`), işlev renkleri (`--go` yeşil "oyna", `--sun` sarı vurgu, `--good-soft` başarı),
  metin `--text` / `--text-soft`. Açık ve koyu tema aynı değişken adlarıyla; koyu tema `prefers-color-scheme` ve `data-theme` ile.
- **Tipografi:** başlık `--font-display` (Baloo 2, 700–800), metin `--font-body` (Nunito), emoji yedeği `--font-emoji`.
  Başlıklarda `text-wrap: balance`, boyutlar çoğunlukla `clamp()`.
- **Köşe:** `--r-lg: 26px`, `--r-md: 18px`; kartlarda 16–30 px.
- **Erişilebilirlik:** `:focus-visible` kesik çizgi, `aria-label`'lar Türkçe, `prefers-reduced-motion` desteği (kısmi),
  ekran okuyucu duyuruları (`#sr-live`), dokunma hedefleri ≥ 44 px.

### 3.2 Görsel varlıklar
| Varlık | Biçim | Nerede |
|---|---|---|
| **Nini** (maskot baykuş) | Satır içi SVG, `owlSVG()` + paylaşılan `NINI_DEFS` | Logo, ana sayfa konuşma balonu, patikada yürüyen Nini, kutlama (`partyNini`), hikâyeler; `🦉` emojisi her yerde Nini'ye çevrilir |
| **Kelime resimleri** | Microsoft Fluent Emoji 3D atlasları `art/a0–a6.webp` (MIT) | Her `.emo` öğesi `artify()` ile atlastan arka plan alır (MutationObserver); atlas yoksa cihaz emojisi |
| **Konu çizimleri** (`TOPIC_ART`) | 98 satır içi düz vektör SVG (64×64): 39 konu/kapı, 28 durak türü (`st_*`), 31 manzara süsü (`d_*`) | Ana sayfa kartları, kapılar, "Oyna", konu başlığı, patika durakları ve kenar süsleri |
| **Arayüz simgeleri** (`ICON`) | Satır içi SVG (24×24, `currentColor`) | Geri, oynat, hoparlör, ana sayfa, tekrar, onay, yazdır, karıştır… |
| **Evcil dost** | Satır içi SVG, `petSVG(kind, wear)`; 10+ tür, giysi katmanları | Minik Dostum, kapı, bitiş ekranı |
| **Sahneler** (`SCENES`) | Satır içi SVG manzaralar (park, çiftlik, deniz, uzay, orman…) | Konu patikasının gökyüzü başlığı, kelime kartı arka planları |
| **Resimli kitap** (`SB_*`) | Satır içi SVG sahneler + `art/s0–s2.webp` resimli kitap çizimleri | Maceralar, uyku masalları, kitap kapakları |
| **Sınıf eşyaları** (`PIC_SVG`) | Satır içi SVG (emojisi olmayan nesneler) | 7–9 temaları |
| **Uygulama simgeleri** | `icons/` PNG (192, 512, maskable, apple-touch) + 38 iOS açılış ekranı | PWA ve mağaza |
| **Mağaza görselleri** | `mobil/magaza-gorselleri/` PNG | Google Play / App Store |

| Ses varlığı | Biçim | Nerede |
|---|---|---|
| Konuşma klipleri | 4362 klip, 43 MP3 paket, `audio/us.json` bayt aralığı dizini | Bütün İngilizce cümleler; Nini (Autonoe), uyku masalı (Vindemiatrix), hikâye karakterleri kendi sesleri |
| Efekt kayıtları | `audio/fx.mp3` + `fx.json` | Çıtırtı, çiğneme, yudum, çamur, top sekmesi, hayvan sesleri… |
| Sentez efektler | Web Audio (`sfx` nesnesi) | Dokunma, doğru, yanlış/hmm, pop, kutlama |
| Ninni | Web Audio üretken müzik (`LULL`) | Uyku masalı ve "Karanlıkta dinle" |

### 3.3 Animasyon envanteri
- **Yöntemler:** CSS `@keyframes` (185 tanım, 349 `animation` bildirimi, 81 `transition`);
  Web Animations API (`el.animate`, 16 yer: uçan nesneler, sayfa çevirme, evcil dost hareketleri);
  `requestAnimationFrame` (6 yer: patikada Nini'nin yürüyüşü `getPointAtLength` ile, konfeti);
  tek `<canvas id="confetti">` üzerinde parçacık efektleri (`fx`, `burst`, `confettiAt`, `confettiBig`, kalp/yıldız).
  Kütüphane (Lottie/Rive/GSAP) yoktur.
- **Yeniden tetikleme:** `retrigger(el, ad)` sınıfı kaldırıp ekleyerek CSS animasyonunu yeniden başlatır (zıpla, salla, boing…).
- **Sayfa geçişleri:** `#app[data-nav]` = `fwd` (sağdan kayar), `back` (soldan), `open` (etkinlik açılır, ölçekle), `same`; `nav-fwd`,
  `nav-back`, `nav-open` 0.36–0.38 s `cubic-bezier`. Pencereler `modal-in`, sahne öğeleri `view-in`.
- **Düğme / kart etkileşimi:** oyuncak blok kartlarda `:active { transform: translateY(3px); box-shadow küçülür }`; yeni beyaz kartlarda
  `:active { transform: scale(.96–.98) }`; her dokunuşta sarı halka (`tap-ring`) ve hafif ölçek sıçraması (`el.animate` 0.93→1.06→1);
  "Oyna" ve sıradaki durakta sürekli nefes (`breathe`); 7 sn dokunulmazsa el işareti "Oyna"yı gösterir.
- **Geri bildirim:** doğru → `hop`/`pop-in` + konfeti + Nini kutlaması (`party-*`); yanlış → `shake`/`boing` + doğru cevap parlar (`glow`).
- **Gruplara göre keyframe listesi:**
  - *Maskot Nini (baykuş)* (25): `n-breathe`, `n-head`, `n-blink2`, `n-head2`, `n-look2`, `n-look`, `n-talk`, `n-flap-l`, `n-flap-r`, `n-shut`, `n-show`, `n-think`, `n-think-look`, `n-think-wing`, `n-yawn`, `n-drowse`, `n-yawn-head`, `n-wave-l`, `n-wave-r`, `flapl`, `flapr`, `tear`, `flap-l`, `flap-r`, `blink`
  - *Dokunma, ödül ve kutlama* (10): `tap-ring`, `party-pop`, `party-sway`, `party-in`, `party-dance`, `party-star`, `star-in`, `prize-up`, `pbring`, `playbob`
  - *Minik Dostum (evcil hayvan)* (64): `pant`, `dozeO`, `dozeC`, `wear-on`, `eatenout`, `puddlehit`, `mudsplat`, `petshake`, `bt-flip`, `bt-bookin`, `bt-bookout`, `bt-yawn`, `bt-kiss`, `bt-tuck`, `intobed`, `petbob`, `wag`, `chew`, `zzz`, `petjump`, `petgrow`, `nopehead`, `throwball`, `twaddle`, `shadowjump`, `gallop`, `munch`, `wagfast`, `foam-in`, `foam-off`, `headshake`, `shiver`, `fluff`, `headidle`, `breathing`, `headbreath`, `eartwitch`, `earflop`, `headnod`, `sleephead`, `scrubpath`, `rubpath`, `showerdrip`, `hugtilt`, `hugsqueeze`, `taphop`, `bites`, `slurpdown`, `drain`, `bx-gulp`, `mvjump`, `mvspin`, `mvroll`, `mvlie`, `mvshake`, `mvwave`, `mvwing`, `mvclapl`, `mvclapr`, `thump`, `boxbump`, `spotpulse`, `pp-done`, `pot-dip`
  - *Sahne ve çevre canlılığı* (28): `splash`, `rustle`, `drift`, `tsway`, `flutter`, `wingbeat`, `birdhop`, `waves`, `cloudsdrift`, `ripple`, `rainfall`, `snowfall`, `sunspin`, `sunglow`, `boatrock`, `drip`, `floaty`, `dv-drift`, `hatchpop`, `flick`, `puff`, `ding`, `trpulse`, `twinkle`, `tilt`, `cardbob`, `firefly`, `shoot`
  - *Genel geri bildirim (zıpla, salla, nefes...)* (14): `breathe`, `glow`, `handtap`, `bob`, `boing`, `shake`, `pop-in`, `bump`, `wobble`, `popped`, `hop`, `jiggle`, `spin`, `sway`
  - *Sayfa geçişi ve pencereler* (6): `modal-in`, `fade`, `nav-fwd`, `nav-back`, `nav-open`, `view-in`
  - *Sayı oyunları (tren, roket, balon, pasta)* (8): `train-in`, `train-out`, `rk-shake`, `rk-up`, `rk-flame`, `bfloat`, `bpop`, `bup`
  - *Resimli kitap / hikâye sahneleri* (28): `sbturn`, `sbhop`, `sbjump`, `sbhint`, `sbfade`, `sbdrift`, `sbwave`, `sbfoam`, `sbflap`, `sbswim`, `sbwalk`, `sbchop`, `sbcshake`, `sbcspin`, `sbctalk`, `sbcgrow`, `sbcwave`, `sbccheer`, `sbsnow`, `sbbub`, `sbshoot`, `sbbreath`, `sbleaf`, `sbleafshade`, `sbcam`, `sbrays`, `sbbird`, `sbmark`
- **Tekrarlı tanım:** `petbob`, `petjump` (iki kez tanımlı; sonraki geçerli). **Kullanılmayan:** `nopehead`, `showerdrip`.

### 3.4 Tema, renk, tipografi ve bütün stil kodu
Uygulamanın tek stil dosyası `index.html` içindeki `<style>` bloğudur (satır 80–2784, yazı tipi verisi olmadan ~231 KB).
Aşağıda **tamamı** vardır; yalnız iki `@font-face` içindeki base64 yazı tipi verisi yer tutucuyla değiştirildi.
Okuma kılavuzu: tasarım değişkenleri en baştaki `:root` blokları; "/* ---------- … ---------- */" başlıkları bölümleri ayırır;
dosyanın sonundaki "ana sayfa: sade düzen" ve "Konu çizimleri (TOPIC_ART)" blokları en yeni katmandır ve öncekileri ezer.

```css
<style>
/* yazı tipleri: tools/make-fonts.py yazar */
@font-face{font-family:"Baloo 2";src:url(data:font/woff2;base64,…GÖMÜLÜ ALT KÜME YAZI TİPİ VERİSİ ÇIKARILDI…) format("woff2");font-weight:600 800;font-style:normal;font-display:swap}
@font-face{font-family:"Nunito";src:url(data:font/woff2;base64,…GÖMÜLÜ ALT KÜME YAZI TİPİ VERİSİ ÇIKARILDI…) format("woff2");font-weight:600 800;font-style:normal;font-display:swap}
/* yazı tipleri: son */
/* Layout: oyuncak kutusu — kalın çizgili, sert gölgeli "oyuncak blok" kartlar; gökyüzü + tepeler sahnesi; her ekranda tek iş */
:root{
  --sky:#AEE2FF; --sky-deep:#79C8F2; --cloud:#FFFFFF; --twinkle:transparent;
  --hill-1:#86D873; --hill-2:#62C25C;
  --paper:#FFFFFF; --paper-2:#EAF4FF; --empty:#DCE6F2;
  --edge:rgba(30,42,74,.13); --lip:rgba(30,42,74,.2);
  --line:#2B3760; --text:#1E2A4A; --text-soft:#4D5C82; --on-candy:#1E2A4A;
  --sun:#FFC52E; --hl:#FFE27A; --good-soft:#C9F3D9; --focus:#1E2A4A;
  --go:#3CC46E; --wood:#E9BC80; --wood-2:#C98F4E;
  --orb:#FFC52E; --orb-shade:transparent; --sil-hint:brightness(0) opacity(.5);
  --scrim:rgba(22,34,70,.55);
  --sil:brightness(0) opacity(.14);
  --c-red:#FF8A7A; --c-orange:#FFB347; --c-yellow:#FFD84D; --c-lime:#CBE96A; --c-green:#8BDB76;
  --c-teal:#6ED9C6; --c-blue:#8DC4FF; --c-violet:#BCA4FF; --c-pink:#FFA3CF; --c-sand:#F5CF94;
  --font-display:"Baloo 2","Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif;
  --font-body:"Nunito","Segoe UI",system-ui,-apple-system,sans-serif;
  --font-emoji:"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif;
  --r-lg:26px; --r-md:18px;
}
@media (prefers-color-scheme: dark){
  :root:not([data-theme="light"]){
    --sky:#14204A; --sky-deep:#0C1636; --cloud:#1E2C5E; --twinkle:#FFF3B8;
    --hill-1:#1C4A3A; --hill-2:#15392D;
    --paper:#24366A; --paper-2:#1B2A58; --empty:#31447A;
    --edge:rgba(255,255,255,.12); --lip:rgba(0,0,0,.42);
    --line:#0B1130; --text:#F3F6FF; --text-soft:#B7C3EA; --on-candy:#1E2A4A;
    --sun:#FFCB3D; --hl:rgba(255,203,61,.38); --good-soft:#1E5C46; --focus:#FFCB3D;
  --go:#46D07C; --wood:#8C6236; --wood-2:#6B4723;
  --orb:#F3EDC4; --orb-shade:#D3CA94; --sil-hint:brightness(0) invert(1) opacity(.55);
    --scrim:rgba(0,0,0,.62);
    --sil:brightness(0) invert(1) opacity(.16);
    --c-red:#F58676; --c-orange:#F7AA42; --c-yellow:#F7D24A; --c-lime:#C2E063; --c-green:#80D06D;
    --c-teal:#62CDBB; --c-blue:#82B9F5; --c-violet:#AF98F5; --c-pink:#F598C4; --c-sand:#EAC487;
    color-scheme:dark;
  }
}
:root[data-theme="dark"]{
  --sky:#14204A; --sky-deep:#0C1636; --cloud:#1E2C5E; --twinkle:#FFF3B8;
  --hill-1:#1C4A3A; --hill-2:#15392D;
  --paper:#24366A; --paper-2:#1B2A58; --empty:#31447A;
  --edge:rgba(255,255,255,.12); --lip:rgba(0,0,0,.42);
    --line:#0B1130; --text:#F3F6FF; --text-soft:#B7C3EA; --on-candy:#1E2A4A;
  --sun:#FFCB3D; --hl:rgba(255,203,61,.38); --good-soft:#1E5C46; --focus:#FFCB3D;
  --go:#46D07C; --wood:#8C6236; --wood-2:#6B4723;
  --orb:#F3EDC4; --orb-shade:#D3CA94; --sil-hint:brightness(0) invert(1) opacity(.55);
  --scrim:rgba(0,0,0,.62);
  --sil:brightness(0) invert(1) opacity(.16);
  --c-red:#F58676; --c-orange:#F7AA42; --c-yellow:#F7D24A; --c-lime:#C2E063; --c-green:#80D06D;
  --c-teal:#62CDBB; --c-blue:#82B9F5; --c-violet:#AF98F5; --c-pink:#F598C4; --c-sand:#EAC487;
  color-scheme:dark;
}

*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--sky);color:var(--text);font-family:var(--font-body);font-size:16px;line-height:1.4;min-height:100vh;-webkit-tap-highlight-color:transparent;overflow-x:hidden}
body::before{content:"";position:fixed;inset:0 0 auto;height:env(safe-area-inset-top,0px);z-index:40;background:var(--sky)}
button{font:inherit;color:inherit;cursor:pointer;-webkit-user-select:none;user-select:none;touch-action:manipulation}
:focus-visible{outline:3px dashed var(--focus);outline-offset:3px}
h1,h2,h3{font-family:var(--font-display);line-height:1.05;margin:0;text-wrap:balance}
.emo{display:inline-block;line-height:1;font-family:var(--font-emoji)}
.emo.art{width:1.12em;height:1.12em;overflow:hidden;white-space:nowrap;color:transparent;vertical-align:middle;background:var(--a) calc(var(--ax) * 100% / 7) calc(var(--ay) * 100% / 7) / 800% 800% no-repeat;-webkit-user-select:none;user-select:none}

/* ---------- sahne ---------- */
.scene{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
.scene::before{content:"";position:absolute;inset:0;background:
  radial-gradient(circle at 8% 12%,var(--twinkle) 0 1.6px,transparent 2.4px),
  radial-gradient(circle at 23% 30%,var(--twinkle) 0 1.2px,transparent 2px),
  radial-gradient(circle at 41% 9%,var(--twinkle) 0 2px,transparent 2.8px),
  radial-gradient(circle at 62% 22%,var(--twinkle) 0 1.3px,transparent 2px),
  radial-gradient(circle at 78% 8%,var(--twinkle) 0 1.8px,transparent 2.6px),
  radial-gradient(circle at 92% 28%,var(--twinkle) 0 1.4px,transparent 2.2px),
  radial-gradient(circle at 54% 44%,var(--twinkle) 0 1.2px,transparent 2px),
  radial-gradient(circle at 14% 58%,var(--twinkle) 0 1.5px,transparent 2.3px),
  radial-gradient(circle at 86% 52%,var(--twinkle) 0 1.6px,transparent 2.4px)}
.cloud{position:absolute;width:96px;height:30px;border-radius:30px;background:var(--cloud);opacity:.85;animation:drift linear infinite}
.cloud::before,.cloud::after{content:"";position:absolute;border-radius:50%;background:inherit}
.cloud::before{width:46px;height:46px;left:14px;top:-24px}
.cloud::after{width:36px;height:36px;left:48px;top:-15px}
.cloud.k1{top:16%;animation-duration:80s;animation-delay:-20s}
.cloud.k2{top:38%;animation-duration:110s;animation-delay:-70s;transform:scale(.7)}
.cloud.k3{top:64%;animation-duration:95s;animation-delay:-45s}
.hill{position:absolute;border-radius:50%}
.hill.h1{left:-12%;bottom:-70px;width:72%;height:170px;background:var(--hill-1)}
.hill.h2{right:-18%;bottom:-110px;width:78%;height:210px;background:var(--hill-2)}

/* ---------- üst çubuk ---------- */
/* Çentik / durum çubuğu payı üst çubuğun içinde: çubuk payın altına itilip içeriğin üstüne binmesin (çentikli iPhone, Android 15+ kenardan kenara). */
.topbar{position:sticky;top:0;padding-top:env(safe-area-inset-top,0px);z-index:30;background:var(--sky)}
.topbar-in{max-width:1000px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;padding-block:10px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.logo{display:flex;align-items:center;gap:6px;background:none;border:0;padding:0;min-width:0}
.logo .owl{width:40px;height:42px;flex:none}
.logo-text{font-family:var(--font-display);font-weight:800;font-size:25px;line-height:.85;display:flex;flex-direction:column;text-align:left}
.logo-text small{font-family:var(--font-body);font-size:11px;font-weight:800;letter-spacing:.05em;color:var(--text-soft);line-height:1.3}
.stats{display:flex;align-items:center;gap:6px;flex:none}
.pill{display:inline-flex;align-items:center;gap:5px;height:40px;padding:0 11px 0 7px;background:var(--paper);border:2px solid var(--edge);border-radius:999px;box-shadow:0 3px 0 var(--lip);font-family:var(--font-display);font-weight:800;font-size:18px;font-variant-numeric:tabular-nums;color:var(--text)}
.pill svg{width:24px;height:24px;flex:none}
.pill.bump{animation:bump .4s}
.chest-pill{width:40px;padding:0;justify-content:center;background:conic-gradient(var(--sun) calc(var(--p,0) * 1%),var(--paper) 0)}
.chest-pill .ring-in{width:27px;height:27px;border-radius:50%;background:var(--paper);display:grid;place-items:center}
.chest-pill .chest{width:22px;height:20px}
.chest-pill.ready{animation:jiggle 1.4s infinite}
.gear{position:relative;width:40px;height:40px;flex:none;border-radius:50%;border:2px solid var(--edge);background:var(--paper);box-shadow:0 3px 0 var(--lip);display:grid;place-items:center;padding:0;color:var(--text-soft);overflow:hidden}
.gear::before{content:"";position:absolute;inset:0;border-radius:50%;background:var(--sun);transform:scale(0);transition:transform .15s}
.gear.holding::before{transform:scale(1);transition:transform 1.1s linear}
.gear svg{position:relative;width:21px;height:21px}
.gear-hole{fill:var(--paper)}

/* ---------- genel ---------- */
.wrap{max-width:1000px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));padding-block:6px 120px;outline:none}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:8px 20px;background:var(--paper);color:var(--text);border:2px solid var(--edge);border-radius:16px;box-shadow:0 4px 0 var(--lip);font-family:var(--font-display);font-weight:800;font-size:19px;line-height:1.1;transition:transform .08s,box-shadow .08s}
.btn.small{min-height:42px;font-size:16px;padding:6px 14px}
.btn.primary{background:var(--sun);color:var(--on-candy)}
.btn.danger{background:var(--paper-2);color:var(--text)}
.btn.armed{background:var(--c-red);color:var(--on-candy)}
.btn svg{width:20px;height:20px;flex:none}
.btn:active,.cat-tile:active,.word-card:active,.choice:active,.game-btn:active,.back:active,.say-btn:active,.pill:active,.album-banner:active,.wod:active,.sticker:active{transform:translateY(3px);box-shadow:0 1px 0 var(--lip)}
.star-ico .st{fill:var(--sun);stroke:var(--line);stroke-width:7;stroke-linejoin:round}
.star-ico.off .st{fill:var(--empty)}
.stk{fill:var(--c-pink);stroke:var(--line);stroke-width:2;stroke-linejoin:round}
.stk-fold{fill:var(--paper);stroke:var(--line);stroke-width:2;stroke-linejoin:round}

/* ---------- resimler ---------- */
.blob{display:inline-block;width:1em;height:1em;background:var(--blob);border:.055em solid var(--line);border-radius:58% 42% 55% 45% / 48% 58% 42% 52%;box-shadow:inset -.07em -.09em 0 rgba(0,0,0,.14),inset .07em .07em 0 rgba(255,255,255,.4)}
.shape{display:block;width:1em;height:1em;overflow:visible}
.numpic{display:flex;flex-direction:column;align-items:center;gap:.05em}
.digit{font-family:var(--font-display);font-weight:800;line-height:.85;color:var(--d);-webkit-text-stroke:.035em var(--line);paint-order:stroke fill}
.numpic .digit{font-size:.78em}
.ndots{display:grid;grid-template-columns:repeat(5,.15em);gap:.05em;justify-content:center}
.ndots i{width:.15em;height:.15em;border-radius:50%;background:var(--d);border:.025em solid var(--line)}

/* ---------- maskot: Nini ---------- */
.owl{overflow:visible}
.nini .n-lid{transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0);animation:blink 5s infinite}
.nini .n-happy{opacity:0}
.nini .n-body{transform-box:fill-box;transform-origin:50% 100%;animation:n-breathe 3.4s ease-in-out infinite}
.nini .n-head{transform-box:fill-box;transform-origin:50% 92%;animation:n-head 11s ease-in-out infinite}
.nini .n-look{animation:n-look 9s ease-in-out infinite}
.nini .n-wing{transform-box:fill-box}
.nini .n-wing-l{transform-origin:73% 6%}
.nini .n-wing-r{transform-origin:27% 6%}
.nini .n-beak-lo{transform-box:fill-box;transform-origin:50% 0}
@keyframes n-breathe{50%{transform:scale(1.025,.985)}}
@keyframes n-head{0%,38%,62%,100%{transform:rotate(0)}44%,56%{transform:rotate(-6deg)}82%,90%{transform:rotate(5deg)}}
@keyframes n-blink2{0%,93%,100%{transform:scaleY(0)}96%{transform:scaleY(1)}}
@keyframes n-head2{0%,38%,62%,100%{transform:rotate(0)}44%,56%{transform:rotate(-6deg)}82%,90%{transform:rotate(5deg)}}
@keyframes n-look2{0%,20%,34%,70%,84%,100%{transform:translate(0,0)}24%,30%{transform:translate(4px,-1px)}74%,80%{transform:translate(-4px,1px)}}
@keyframes n-look{0%,20%,34%,70%,84%,100%{transform:translate(0,0)}24%,30%{transform:translate(4px,-1px)}74%,80%{transform:translate(-4px,1px)}}
/* konuşurken gaga oynar */
.tell.talking .nini .n-beak-lo,.nini.talk .n-beak-lo{animation:n-talk .34s ease-in-out infinite}
@keyframes n-talk{0%,100%{transform:translateY(0)}30%{transform:translateY(7px)}60%{transform:translateY(2px)}80%{transform:translateY(8px)}}
/* sevinç: zıplar, kanat çırpar, gözleri güler */
.owl.cheer{animation:hop .75s cubic-bezier(.3,1.4,.5,1)}
.nini.cheer .n-wing-l{animation:n-flap-l .25s 3}
.nini.cheer .n-wing-r{animation:n-flap-r .25s 3}
.nini.cheer .n-lid{animation:n-shut .9s,n-blink2 5s .9s infinite}
.nini.cheer .n-happy{animation:n-show .9s}
@keyframes n-flap-l{50%{transform:rotate(62deg)}}
@keyframes n-flap-r{50%{transform:rotate(-62deg)}}
@keyframes n-shut{0%,82%{transform:scaleY(1)}100%{transform:scaleY(0)}}
@keyframes n-show{0%,82%{opacity:1}100%{opacity:0}}
/* düşünme: başını yana eğer, yukarı bakar */
.nini.think .n-head{animation:n-think 1.5s ease-in-out,n-head2 11s 1.5s ease-in-out infinite}
.nini.think .n-look{animation:n-think-look 1.5s ease-in-out,n-look2 9s 1.5s ease-in-out infinite}
.nini.think .n-wing-r{animation:n-think-wing 1.5s ease-in-out}
@keyframes n-think{0%,100%{transform:rotate(0)}20%,80%{transform:rotate(11deg)}}
@keyframes n-think-look{0%,100%{transform:translate(0,0)}20%,80%{transform:translate(-5px,-5px)}}
@keyframes n-think-wing{0%,100%{transform:rotate(0)}25%,75%{transform:rotate(-34deg)}}
/* beklerken esner */
.nini.yawn .n-beak-lo{animation:n-yawn 2.4s ease-in-out}
.nini.yawn .n-lid{animation:n-drowse 2.4s ease-in-out,n-blink2 5s 2.4s infinite}
.nini.yawn .n-head{animation:n-yawn-head 2.4s ease-in-out,n-head2 11s 2.4s ease-in-out infinite}
@keyframes n-yawn{0%,100%{transform:translateY(0) scaleY(1)}30%,65%{transform:translateY(9px) scaleY(1.5)}}
@keyframes n-drowse{0%,100%{transform:scaleY(0)}25%,70%{transform:scaleY(.72)}}
@keyframes n-yawn-head{0%,100%{transform:rotate(0)}30%,65%{transform:rotate(-5deg) translateY(-3px)}}
/* 🦉 emojisinin yerine geçen Nini */
.sb-nini .n-shadow{display:none}
.emo.art.nini-emo{background:none;overflow:visible;color:inherit}
.emo.art.nini-emo > svg{display:block;width:100%;height:100%}
@media (prefers-reduced-motion:reduce){.nini *,.owl.cheer{animation:none!important}}

/* ---------- dokunma tepkisi ---------- */
.tap-ring{position:fixed;z-index:9998;left:0;top:0;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;border:4px solid #fff;box-shadow:0 0 0 3px rgba(255,197,46,.75),inset 0 0 0 2px rgba(255,197,46,.5);pointer-events:none;animation:tap-ring .45s ease-out forwards}
@keyframes tap-ring{from{opacity:.9;transform:scale(.25)}to{opacity:0;transform:scale(1.25)}}

/* ---------- ödül anı: Nini kutlaması ---------- */
.party{position:fixed;z-index:9997;left:50%;top:22%;width:120px;pointer-events:none;translate:-50% -50%;transform-origin:50% 90%;animation:party-in 2.3s cubic-bezier(.3,1.3,.5,1) forwards}
.party .owl{display:block;width:100%;height:auto;animation:party-dance .46s ease-in-out .35s 4}
.party .n-wing-l{animation:n-flap-l .23s .35s 8}
.party .n-wing-r{animation:n-flap-r .23s .35s 8}
.party .nini .n-lid{animation:n-shut 2.2s,n-blink2 5s 2.2s infinite}
.party .nini .n-happy{animation:n-show 2.2s}
.party .nini .n-beak-lo{animation:n-talk .34s ease-in-out 6}
.party-star{position:absolute;z-index:-1;left:50%;top:0;width:28%;text-align:center;font-size:clamp(16px,5vw,26px);animation:party-star 1.3s ease-out .3s both}
.stop-done{position:relative}
.party.stay{position:relative;left:auto;top:auto;z-index:3;margin:0 0 -6px;translate:none;transform-origin:50% 100%;animation:party-pop .55s cubic-bezier(.3,1.5,.5,1) both}
.party.stay.float{position:absolute;top:auto;margin:0;translate:-50% 0}
.party.stay .owl{animation:party-dance .46s ease-in-out .45s 4,party-sway 2.8s ease-in-out 2.4s infinite}
.party.stay .nini .n-lid{animation:none;transform:scaleY(1)}
.party.stay .nini .n-happy{animation:none;opacity:1}
.party.stay .nini .n-beak-lo{animation:none}
.party.stay .n-wing-l{animation:n-flap-l .23s .45s 8,n-wave-l 2.8s ease-in-out 2.4s infinite}
.party.stay .n-wing-r{animation:n-flap-r .23s .45s 8,n-wave-r 2.8s ease-in-out 2.4s infinite}
@keyframes party-pop{from{transform:scale(0);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes party-sway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes n-wave-l{0%,100%{transform:rotate(8deg)}50%{transform:rotate(26deg)}}
@keyframes n-wave-r{0%,100%{transform:rotate(-26deg)}50%{transform:rotate(-8deg)}}
@keyframes party-in{0%{transform:scale(0);opacity:0}12%{transform:scale(1.15);opacity:1}18%,84%{transform:scale(1);opacity:1}100%{transform:scale(0);opacity:0}}
@keyframes party-dance{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-9%) rotate(-8deg)}75%{transform:translateY(-9%) rotate(8deg)}}
@keyframes party-star{from{opacity:1;translate:-50% 0;scale:.3}to{opacity:0;translate:calc(-50% + var(--dx)) var(--dy);scale:1.2;rotate:140deg}}
@media (prefers-reduced-motion:reduce){.tap-ring,.party{display:none}}

/* ---------- ana sayfa ---------- */
.hero{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:end;gap:6px 16px;margin-block:10px 26px}
.owl-btn{background:none;border:0;padding:0;width:clamp(92px,25vw,150px)}
.owl-btn .owl{width:100%;height:auto;display:block}
.bubble{position:relative;background:var(--paper);border:2px solid var(--edge);border-radius:var(--r-lg);box-shadow:0 5px 0 var(--lip);padding:14px 16px 16px;display:grid;gap:12px;margin-bottom:22px;min-width:0}
.bubble::before,.prompt-bubble::before{content:"";position:absolute;left:-13px;bottom:24px;width:22px;height:22px;background:var(--paper);border-left:3px solid var(--line);border-bottom:3px solid var(--line);transform:rotate(45deg) skew(10deg,10deg)}
.bubble-text{margin:0;font-weight:800;font-size:clamp(16px,4.2vw,20px);line-height:1.3}
.wod{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:2px 12px;text-align:left;background:var(--cat);color:var(--on-candy);border:2px solid var(--edge);border-radius:var(--r-md);box-shadow:0 4px 0 var(--lip);padding:9px 12px 11px;transition:transform .08s,box-shadow .08s}
.wod-tag{grid-column:1/-1;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.wod-pic{font-size:46px;line-height:1;display:grid;place-items:center}
.wod-words{min-width:0}
.wod-words b{display:block;font-family:var(--font-display);font-size:clamp(19px,6vw,30px);line-height:1;overflow-wrap:anywhere}
.wod-words small{font-weight:800;font-size:14px}
.wod-say{width:46px;height:46px;border-radius:50%;background:var(--paper);color:var(--text);border:2px solid var(--edge);display:grid;place-items:center}
.wod-say svg{width:24px;height:24px}

.section-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 10px;margin-block:4px 14px}
.section-head h2{font-size:30px}
.section-head .en{font-family:var(--font-display);font-weight:700;color:var(--text-soft);font-size:18px}
.section-head .learned{margin-left:auto;font-weight:800;font-size:14px;color:var(--text-soft);font-variant-numeric:tabular-nums}

.cats{display:grid;grid-template-columns:repeat(auto-fill,minmax(152px,1fr));gap:16px 14px}
.cat-tile{position:relative;display:flex;flex-direction:column;align-items:flex-start;text-align:left;background:var(--cat);color:var(--on-candy);border:2px solid var(--edge);border-radius:var(--r-lg);box-shadow:0 6px 0 var(--lip);padding:12px 14px 13px;transition:transform .08s,box-shadow .08s;min-width:0}
.cat-icon{font-size:48px;line-height:1.1;transition:transform .2s}
.cat-tile:hover .cat-icon{transform:rotate(-8deg) scale(1.08)}
.cat-name{font-family:var(--font-display);font-weight:800;font-size:21px;line-height:1.05;margin-top:4px}
.cat-en{font-weight:800;font-size:13px;opacity:.78;letter-spacing:.02em}
.cat-foot{display:flex;align-items:center;gap:8px;margin-top:10px;width:100%}
.bar{flex:1;height:11px;border-radius:99px;background:rgba(255,255,255,.6);border:2px solid var(--edge);overflow:hidden}
.bar i{display:block;height:100%;background:var(--line);border-radius:99px}
.medals{display:flex;gap:1px}
.medals svg{width:15px;height:15px}
.medals .star-ico.off .st{fill:rgba(255,255,255,.6)}
.crown{position:absolute;top:-18px;right:8px;font-size:32px;transform:rotate(14deg);filter:drop-shadow(0 2px 0 var(--lip))}

.album-banner{margin-top:26px;width:100%;display:flex;align-items:center;gap:16px;text-align:left;background:var(--paper);border:2px solid var(--edge);border-radius:var(--r-lg);box-shadow:0 6px 0 var(--lip);padding:14px 16px;transition:transform .08s,box-shadow .08s}
.fan{display:flex;flex:none;padding-left:18px}
.fan span{width:50px;height:58px;border:2px solid var(--edge);border-radius:12px;background:var(--paper-2);display:grid;place-items:center;font-size:28px;margin-left:-18px;transform:rotate(var(--r));box-shadow:0 3px 0 var(--lip)}
.ab-text{min-width:0;display:grid;gap:2px}
.ab-text b{font-family:var(--font-display);font-size:22px;line-height:1.1}
.ab-text small{font-weight:700;color:var(--text-soft);font-size:14px}

/* ---------- sayfa başlığı ---------- */
.page-head{display:flex;align-items:center;gap:10px;margin-block:6px 18px}
.back{width:50px;height:50px;flex:none;border-radius:16px;background:var(--paper);border:2px solid var(--edge);box-shadow:0 4px 0 var(--lip);display:grid;place-items:center;padding:0;color:var(--text);transition:transform .08s,box-shadow .08s}
.back svg{width:26px;height:26px}
.ph-icon{width:54px;height:54px;flex:none;display:grid;place-items:center;font-size:32px;background:var(--cat);border:2px solid var(--edge);border-radius:16px;transform:rotate(-5deg)}
.ph-title{min-width:0;flex:1}
.ph-title h1{font-size:clamp(23px,6.4vw,34px)}
.ph-title span{display:block;font-family:var(--font-display);font-weight:700;color:var(--text-soft);font-size:16px;line-height:1.2}
.ph-icon svg{width:100%;height:100%}
.ph-count{flex:none;font-family:var(--font-display);font-weight:800;font-size:18px;background:var(--paper);border:2px solid var(--edge);border-radius:99px;padding:3px 12px;font-variant-numeric:tabular-nums}

/* ---------- bölüm: oyunlar + kelimeler ---------- */
.games{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:18px}
.game-btn{position:relative;display:flex;flex-direction:column;align-items:center;padding:10px 6px 10px;background:var(--paper);border:2px solid var(--edge);border-radius:var(--r-md);box-shadow:0 5px 0 var(--lip);text-align:center;transition:transform .08s,box-shadow .08s;min-width:0}
.game-ico{font-size:36px;line-height:1.15}
.game-name{font-family:var(--font-display);font-weight:800;font-size:16px;line-height:1.05}
.game-en{font-size:12px;font-weight:800;color:var(--text-soft)}
.game-btn .rate{display:flex;gap:1px;margin-top:5px}
.game-btn .rate svg{width:15px;height:15px}
.game-btn.locked{background:var(--paper-2)}
.game-btn.locked .game-ico{filter:grayscale(1);opacity:.45}
.lock{margin-top:5px;font-size:12px;font-weight:800;background:var(--sun);color:var(--on-candy);border:2px solid var(--edge);border-radius:99px;padding:0 8px;font-variant-numeric:tabular-nums}
.games.fresh .game-btn{animation:pop-in .55s backwards}
.games.fresh .game-btn:nth-child(2){animation-delay:.12s}
.games.fresh .game-btn:nth-child(3){animation-delay:.24s}
.nope{animation:shake .45s}

.explore-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px}
.explore-bar p{margin:0;font-weight:800;color:var(--text-soft)}
.words{display:grid;grid-template-columns:repeat(auto-fill,minmax(102px,1fr));gap:14px 12px}
.word-card{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:142px;padding:12px 4px 10px;background:var(--paper);border:2px solid var(--edge);border-radius:var(--r-md);box-shadow:0 5px 0 var(--lip);transition:transform .08s,box-shadow .08s;min-width:0}
.word-card.is-new{background:var(--paper-2)}
.word-card.is-new::after{content:"YENİ";position:absolute;top:-11px;right:-6px;background:var(--sun);color:var(--on-candy);font-weight:800;font-size:11px;letter-spacing:.06em;padding:1px 7px;border:2px solid var(--edge);border-radius:99px;transform:rotate(9deg)}
.word-card .pic{font-size:clamp(48px,13vw,64px);line-height:1;display:grid;place-items:center;min-height:1.1em}
.word-card .label{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:2.5em;text-align:center;max-width:100%}
.word-card .label b{font-family:var(--font-display);font-weight:800;font-size:20px;line-height:1}
.word-card .label b.long{font-size:16px}
.word-card .label b.xlong{font-size:14px}
.word-card .label small{font-weight:700;font-size:13px;color:var(--text-soft);line-height:1.2}
.word-card .label .q{color:var(--text-soft);letter-spacing:.18em;font-size:22px}
.word-card.bounce .pic{animation:boing .55s}
.word-card.reveal .label{animation:pop-in .45s}
.word-card.glow{box-shadow:0 5px 0 var(--lip),0 0 0 6px var(--sun)}

/* ---------- oyun ekranları ---------- */
.dots{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;max-width:118px;flex:none}
.dots i{width:13px;height:13px;border-radius:50%;border:2px solid var(--edge);background:var(--paper);transition:background .2s,transform .2s}
.dots i.on{background:var(--sun)}
.dots i.now{transform:scale(1.3)}
.prompt{display:flex;align-items:flex-end;gap:12px;margin-bottom:18px}
.mini-owl{width:clamp(62px,17vw,84px);flex:none}
.mini-owl .owl{width:100%;height:auto;display:block}
.prompt-bubble{position:relative;flex:1;min-width:0;display:flex;align-items:center;gap:10px;justify-content:space-between;background:var(--paper);border:2px solid var(--edge);border-radius:var(--r-lg);box-shadow:0 5px 0 var(--lip);padding:12px 12px 12px 18px;margin-bottom:14px}
.ask{font-family:var(--font-display);font-weight:700;font-size:clamp(21px,5.8vw,32px);line-height:1.1;min-width:0}
.ask b{font-weight:800;background:linear-gradient(transparent 62%,var(--hl) 62%);padding:0 .08em}
.say-btn{width:56px;height:56px;flex:none;border-radius:50%;background:var(--sun);color:var(--on-candy);border:2px solid var(--edge);box-shadow:0 4px 0 var(--lip);display:grid;place-items:center;padding:0;transition:transform .08s,box-shadow .08s}
.say-btn svg{width:28px;height:28px}
.hint{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px 12px;font-weight:800;color:var(--text-soft);margin:0 auto 14px;max-width:640px}
.hint b{color:var(--text);font-variant-numeric:tabular-nums}

.choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;max-width:560px;margin:0 auto}
.choice{position:relative;aspect-ratio:1;max-width:100%;display:grid;place-items:center;background:var(--paper);border:2px solid var(--edge);border-radius:var(--r-lg);box-shadow:0 6px 0 var(--lip);font-size:clamp(64px,21vw,112px);padding:0;line-height:1;transition:transform .08s,box-shadow .08s,opacity .2s}
.choices.fresh .choice{animation:pop-in .45s backwards}
.choices.fresh .choice:nth-child(2){animation-delay:.07s}
.choices.fresh .choice:nth-child(3){animation-delay:.14s}
.choices.fresh .choice:nth-child(4){animation-delay:.21s}
.choices .choice.right{background:var(--good-soft);animation:boing .6s}
.choices .choice.wrong{animation:shake .45s;opacity:.5}
.choice .tag{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);font-size:17px;font-family:var(--font-display);font-weight:800;background:var(--paper-2);border:2px solid var(--edge);border-radius:99px;padding:0 10px;white-space:nowrap;line-height:1.5}
.choice .ok{position:absolute;top:-12px;right:-10px;width:40px;height:40px;border-radius:50%;background:var(--sun);border:2px solid var(--edge);display:grid;place-items:center;color:var(--on-candy);animation:pop-in .35s}
.choice .ok svg{width:22px;height:22px}

.memory{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;max-width:500px;margin:0 auto;perspective:900px}
.mcard{aspect-ratio:1;max-width:100%;padding:0;border:0;background:none}
.mc-inner{position:relative;display:block;width:100%;height:100%;transition:transform .42s cubic-bezier(.3,1.3,.5,1);transform-style:preserve-3d}
.mcard.open .mc-inner,.mcard.done .mc-inner{transform:rotateY(180deg)}
.mc-back,.mc-front{position:absolute;inset:0;border:2px solid var(--edge);border-radius:var(--r-md);box-shadow:0 5px 0 var(--lip);backface-visibility:hidden;-webkit-backface-visibility:hidden;display:grid;place-items:center}
.mc-back{background:repeating-linear-gradient(45deg,transparent 0 11px,rgba(255,255,255,.28) 11px 22px),var(--cat)}
.mc-back::after{content:"?";font-family:var(--font-display);font-weight:800;font-size:44px;color:var(--on-candy)}
.mc-front{transform:rotateY(180deg);background:var(--paper);font-size:clamp(40px,11vw,54px);align-content:center;gap:4px;line-height:1}
.mc-front small{font-family:var(--font-display);font-weight:800;font-size:14px;line-height:1}
.mcard.done .mc-front{background:var(--good-soft)}

.sky-area{position:relative;height:clamp(380px,62vh,620px);height:clamp(380px,62dvh,620px);border:2px solid var(--edge);border-radius:var(--r-lg);overflow:hidden;background:linear-gradient(var(--sky-deep),var(--sky));box-shadow:0 6px 0 var(--lip);touch-action:manipulation;-webkit-user-select:none;user-select:none}
.sky-area::after{content:"";position:absolute;left:0;right:0;bottom:0;height:34px;background:var(--hill-1);border-top:3px solid var(--line);z-index:3}
.sky-hint{position:absolute;inset:0;display:grid;place-items:center;font-family:var(--font-display);font-weight:800;font-size:24px;color:var(--text-soft);z-index:1}
.balloon{position:absolute;left:0;top:0;z-index:2;aspect-ratio:5/6;border:2px solid var(--edge);border-radius:50% 50% 48% 48% / 56% 56% 44% 44%;background:radial-gradient(circle at 30% 26%,rgba(255,255,255,.6) 0 9%,transparent 10%),var(--b);padding:0;display:grid;place-items:center;will-change:transform;line-height:1}
.balloon::before{content:"";position:absolute;left:50%;top:calc(100% - 2px);width:14px;height:10px;margin-left:-7px;background:var(--b);border:2px solid var(--edge);border-radius:3px 3px 6px 6px}
.balloon::after{content:"";position:absolute;left:50%;top:calc(100% + 7px);width:2.5px;height:48px;margin-left:-1px;background:var(--line);border-radius:2px}
.balloon .b-face{display:grid;place-items:center;pointer-events:none}
.balloon.gold .b-face svg{width:.95em;height:.95em}
.balloon.wobble{animation:wobble .5s}
.balloon.popped{animation:popped .2s forwards;pointer-events:none}

/* ---------- albüm ---------- */
.album-sec{margin-bottom:26px}
.album-sec h3{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;font-size:24px;margin-bottom:10px}
.album-sec h3 small{font-size:16px;color:var(--text-soft);font-weight:700}
.album-sec h3 em{margin-left:auto;font-style:normal;font-size:16px;font-family:var(--font-body);font-weight:800;color:var(--text-soft);font-variant-numeric:tabular-nums}
.album-sec.treasure{background:var(--paper);border:2px solid var(--edge);border-radius:var(--r-lg);box-shadow:0 6px 0 var(--lip);padding:14px 14px 16px}
.album-sec.treasure .sticker{background:var(--paper-2)}
.stickers{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:10px}
.sticker{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 4px 8px;background:var(--paper);border:2px solid var(--edge);border-radius:16px;box-shadow:0 4px 0 var(--lip);transition:transform .08s,box-shadow .08s;min-width:0}
.sticker .pic{font-size:36px;line-height:1;display:grid;place-items:center;min-height:1.1em}
.sticker .st-label{font-family:var(--font-display);font-weight:800;font-size:14px;line-height:1.05;text-align:center;max-width:100%;overflow-wrap:anywhere}
.sticker.bounce .pic{animation:boing .55s}
.sticker.locked{background:var(--paper-2);box-shadow:0 4px 0 var(--lip);border-style:dashed}
.sticker.locked .pic{filter:var(--sil)}
.sticker.locked .st-label{color:var(--text-soft)}

/* ---------- pencereler ---------- */
#modal-root{position:fixed;inset:0;z-index:60}
.modal-back{position:absolute;inset:0;background:var(--scrim);display:flex;flex-direction:column;align-items:center;overflow-y:auto;padding:max(70px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) max(24px,env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));animation:fade .2s}
.modal{position:relative;margin-block:auto;flex:none;width:min(440px,100%);background:var(--paper);border:2px solid var(--edge);border-radius:28px;box-shadow:0 8px 0 var(--lip);padding:22px 20px 20px;text-align:center;display:grid;gap:14px;animation:modal-in .4s cubic-bezier(.2,1.4,.4,1)}
.modal h2{font-size:32px}
.modal h2 span{display:block;font-size:18px;color:var(--text-soft);font-weight:700;margin-top:4px}
.modal > .owl{width:112px;height:auto;margin:-82px auto -4px}
.modal p{margin:0}
.rating{display:flex;justify-content:center;gap:8px}
.rating svg{width:60px;height:60px}
.rating .on{animation:star-in .55s cubic-bezier(.3,1.5,.5,1) backwards}
.earned{font-weight:800;font-size:18px}
.modal-actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.chest-btn{position:relative;isolation:isolate;background:none;border:0;padding:0;width:190px;max-width:100%;margin:6px auto 0}
.chest-btn .chest{width:100%;height:auto;display:block}
.chest-btn:not(.opened) .chest{animation:jiggle 1.3s infinite}
.chest .lid{transform-box:fill-box;transform-origin:0 100%;transition:transform .55s cubic-bezier(.3,1.6,.5,1)}
.chest-btn.opened .lid{transform:translate(-6px,-26px) rotate(-22deg)}
.rays{position:absolute;left:50%;top:50%;width:300px;height:300px;margin:-150px 0 0 -150px;z-index:-1;border-radius:50%;background:repeating-conic-gradient(var(--hl) 0 10deg,transparent 10deg 20deg);-webkit-mask:radial-gradient(circle,#000 25%,transparent 68%);mask:radial-gradient(circle,#000 25%,transparent 68%);opacity:0;transition:opacity .5s;animation:spin 14s linear infinite}
.chest-btn.opened .rays{opacity:1}
.sub{font-weight:800;color:var(--text-soft)}
.prize{display:grid;justify-items:center;gap:2px}
.prize .pic{font-size:88px;line-height:1.05;animation:prize-up .7s cubic-bezier(.2,1.5,.4,1)}
.prize b{font-family:var(--font-display);font-size:36px;line-height:1}
.prize small{font-weight:800;font-size:16px;color:var(--text-soft)}
.prize p{font-weight:700;margin-top:6px}
.settings-modal{text-align:left}
.settings-modal h2{text-align:center}
.set-list{display:grid;gap:10px}
.set-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-weight:800}
.seg{display:inline-flex;border:2px solid var(--edge);border-radius:14px;overflow:hidden;background:var(--paper-2)}
.seg button{border:0;background:none;padding:7px 12px;font-weight:800;font-size:15px;min-height:40px}
.seg button + button{border-left:3px solid var(--line)}
.seg button[aria-pressed="true"]{background:var(--sun);color:var(--on-candy)}
.voice-box{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:var(--paper-2);border-radius:14px;padding:10px 12px}
.voice-box p{font-size:14px;font-weight:700;min-width:0;overflow-wrap:anywhere}
.credits{background:var(--paper-2);border-radius:14px;padding:8px 12px;font-size:13px;line-height:1.45;text-align:left}
.credits summary{font-weight:800;font-size:14px;cursor:pointer;padding:4px 0;min-height:32px}
.credits p{margin:6px 0 0;overflow-wrap:anywhere}
.credits ul{margin:4px 0 0;padding-left:18px}
.credits li{overflow-wrap:anywhere}
.note{font-size:14px;color:var(--text-soft);font-weight:700}
.offline-box{display:grid;gap:8px;background:var(--paper-2);border-radius:14px;padding:10px 12px}
.offline-box p{margin:0;font-size:14px;font-weight:700;overflow-wrap:anywhere}
.offline-box .prof-title{font-size:16px}
.offline-box .btn{margin-top:2px}
.tally{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:14px;font-weight:700;color:var(--text-soft)}
.tally b{color:var(--text);font-size:17px;font-variant-numeric:tabular-nums}

/* ---------- bildirimler ---------- */
#toast{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 70px);z-index:70;transform:translate(-50%,-16px);opacity:0;pointer-events:none;max-width:calc(100vw - 32px);width:max-content;background:var(--sun);color:var(--on-candy);border:2px solid var(--edge);border-radius:999px;box-shadow:0 4px 0 var(--lip);padding:7px 18px;font-family:var(--font-display);font-weight:800;font-size:18px;text-align:center;transition:opacity .2s,transform .25s cubic-bezier(.3,1.5,.5,1)}
#toast.show{opacity:1;transform:translate(-50%,0)}
#toast.big{font-size:30px;padding:8px 24px;top:40%;border-radius:22px}
#toast.big.show{transform:translate(-50%,0) rotate(-4deg) scale(1.05)}
#caption{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:65;transform:translate(-50%,12px);opacity:0;pointer-events:none;max-width:calc(100vw - 32px);width:max-content;display:flex;align-items:center;gap:8px;background:var(--paper);color:var(--text);border:2px solid var(--edge);border-radius:999px;box-shadow:0 4px 0 var(--lip);padding:6px 16px 6px 10px;font-family:var(--font-display);font-weight:700;font-size:19px;transition:opacity .2s,transform .2s}
#caption svg{width:22px;height:22px;flex:none;color:var(--text-soft)}
#caption.show{opacity:1;transform:translate(-50%,0)}
#confetti{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:80}
.fly-star{position:fixed;width:30px;height:30px;z-index:90;pointer-events:none}
.fly-star svg{width:100%;height:100%;display:block}

/* ---------- ana sayfa: hikâye ve oyun kartları ---------- */
.features{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px;margin-bottom:28px}
.feature{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:14px;text-align:left;background:var(--cat);color:var(--on-candy);border:2px solid var(--edge);border-radius:var(--r-lg);box-shadow:0 6px 0 var(--lip);padding:12px 14px 12px 10px;min-height:104px;transition:transform .08s,box-shadow .08s}
.feature:active{transform:translateY(3px);box-shadow:0 1px 0 var(--lip)}
.f-art{position:relative;width:78px;height:72px;flex:none}
.f-main{position:absolute;left:4px;top:6px;font-size:54px}
.f-a,.f-b{position:absolute;font-size:30px}
.f-a{right:-2px;top:0;transform:rotate(12deg)}
.f-b{right:4px;bottom:-4px;transform:rotate(-8deg)}
.f-text{display:grid;gap:1px;min-width:0}
.f-tag{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.f-text b{font-family:var(--font-display);font-size:23px;line-height:1.05}
.f-text small{font-weight:800;font-size:14px;opacity:.8}
.f-play{width:58px;height:58px;border-radius:50%;background:var(--paper);color:var(--text);border:2px solid var(--edge);display:grid;place-items:center}
.f-play svg{width:28px;height:28px;margin-left:3px}
.f-badge{position:absolute;top:-14px;left:-8px;width:40px;height:40px;border-radius:50%;background:var(--paper);border:2px solid var(--edge);display:grid;place-items:center;font-size:22px;line-height:1;transform:rotate(-10deg)}

/* ---------- hikâye ve market: odak modu (tam ekran, kaydırmasız) ---------- */
body.focus-mode{overflow:hidden}
body.focus-mode .topbar,body.focus-mode #caption{display:none}
.sr-only{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.act{position:fixed;inset:0;z-index:20;max-width:760px;margin:0 auto;display:flex;flex-direction:column;gap:8px;
  padding:max(8px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) max(12px,env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));
  --item:clamp(72px,min(26vw,16vh),116px); --item:clamp(72px,min(26vw,16svh),116px);
  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.act-bar{position:relative;z-index:7;flex:none;display:flex;align-items:center;justify-content:space-between;gap:16px}
.act-btn{position:relative;width:64px;height:64px;flex:none;border-radius:20px;border:2px solid var(--edge);background:var(--paper);color:var(--text);box-shadow:0 4px 0 var(--lip);display:grid;place-items:center;padding:0;transition:transform .08s,box-shadow .08s}
.act-btn svg{width:32px;height:32px}
.act-btn.replay{border-radius:50%;background:var(--sun);color:var(--on-candy)}
.act-btn.muted::after{content:"";position:absolute;width:46px;height:5px;border-radius:3px;background:var(--line);transform:rotate(-45deg)}
.act-btn:active,.next-btn:active,.big-act:active .big-round,.item:active,.blanket:active,.pick:active,.r-item:active,.teach-pic:active,.want-pic:active{box-shadow:0 1px 0 var(--lip);transform:translateY(3px)}
.act-mid{flex:1;min-width:0;display:flex;justify-content:center;pointer-events:none}
.steps,.slots{display:flex;align-items:center;gap:6px}
.step{width:40px;height:40px;border-radius:50%;background:var(--paper-2);display:grid;place-items:center;font-size:24px;line-height:1;filter:grayscale(1);opacity:.55}
.step svg{width:24px;height:24px}
.step .blob{font-size:22px}
.step.done{filter:none;opacity:1;background:var(--good-soft)}
.step.now{filter:none;opacity:1;background:var(--paper);box-shadow:0 0 0 4px var(--sun)}
.slot{width:36px;height:36px;border-radius:12px;border:3px dashed var(--line);background:var(--paper-2);display:grid;place-items:center;font-size:21px;line-height:1}
.slot.full{border-style:solid;background:var(--paper);animation:pop-in .4s}
/* çok turlu oyunlarda kutucuklar araya sığacak kadar küçülür */
.act-mid .slots{width:100%;justify-content:center}
.act-mid .slot{flex:0 1 36px;width:auto;min-width:0;height:auto;aspect-ratio:1}
.act-mid .slot .star-ico{width:72%;height:72%}
.slots.many{gap:3px}
.slots.many .slot{border-width:2px;border-radius:8px}
.slot.now{box-shadow:0 0 0 3px var(--sun)}
.act-body{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;overflow-y:auto;overflow-x:hidden;outline:none}
.act-main{flex:1;min-height:0;display:grid;place-items:center}
.go-row,.basket-row{flex:none;display:flex;align-items:flex-end;justify-content:center;gap:16px;min-height:92px}
.end-row{min-height:116px}

/* Nini'nin balonu: o an söylenen cümle (yetişkin için yazı; çocuk için ses + resim) */
.tell{flex:none;display:flex;align-items:flex-end;gap:10px}
.act-body > .tell{position:relative;z-index:6}   /* uçan roket ve balonlar konuşma balonunun ve üst çubuğun arkasından geçer, üstünü örtmez */
.owl-say{position:relative;width:62px;flex:none;background:none;border:0;padding:0}
.owl-say .owl{width:100%;height:auto;display:block}
.tell.talking .owl-say .owl{animation:bob .7s ease-in-out infinite}
.tell.talking .owl-say::after{content:"";position:absolute;right:-10px;top:14px;width:14px;height:22px;border:2px solid var(--edge);border-left-color:transparent;border-radius:50%;opacity:.8}
.tell-bubble{flex:1;min-width:0;display:flex;align-items:center;justify-content:flex-start;gap:10px;margin-bottom:8px;padding:6px 8px 6px 16px;height:76px}
.tell-bubble p{flex:1;min-width:0;margin:0;font-weight:800;font-size:16px;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.tell-bubble b{font-family:var(--font-display);font-size:1.5em;line-height:1.05;background:linear-gradient(transparent 62%,var(--hl) 62%);padding:0 .06em}
.want-pic{flex:none;width:60px;height:60px;border-radius:18px;border:2px solid var(--edge);background:var(--paper-2);color:var(--text);box-shadow:0 3px 0 var(--lip);display:grid;place-items:center;font-size:40px;line-height:1;padding:0}
.want-pic svg{width:30px;height:30px}
.want-pic.lvl1 > *{filter:var(--sil-hint)}
.want-pic.reveal-pic{animation:pop-in .45s}
.next-btn{display:grid;place-items:center;width:88px;height:88px;border-radius:50%;background:var(--go);color:var(--on-candy);border:2px solid var(--edge);box-shadow:0 6px 0 var(--lip);padding:0;animation:breathe 1.8s ease-in-out infinite}
.next-btn svg{width:44px;height:44px;margin-left:6px}

/* sahne */
.stage{position:relative;width:100%;min-height:min(210px,30vh);min-height:min(210px,30svh);border:2px solid var(--edge);border-radius:var(--r-lg);overflow:hidden;background:linear-gradient(var(--sky-deep) 0,var(--sky) 64%,var(--hill-1) 64%);box-shadow:0 6px 0 var(--lip);display:flex;align-items:flex-end;justify-content:center;gap:10px;padding:12px}
.scene-sun{position:absolute;top:14px;right:18px;width:50px;height:50px;border-radius:50%;background:var(--orb);border:2px solid var(--edge);box-shadow:inset -13px -5px 0 0 var(--orb-shade),0 0 0 9px var(--hl)}
.stage .cloud.c-a{top:34px;left:-20px;transform:scale(.7);animation:none;opacity:.9}
.scene-basket{position:relative;z-index:1;width:clamp(96px,30vw,140px)}
.scene-basket .basket-svg{width:100%;height:auto;display:block}
.scene-tree{position:relative;z-index:1;font-size:clamp(64px,19vw,96px);line-height:1}
.scene-flower{position:relative;z-index:1;font-size:40px;line-height:1;margin-bottom:4px}

/* öğretme kartı */
.teach{position:relative;display:grid;justify-items:center;gap:2px;background:var(--paper);border:2px solid var(--edge);border-radius:28px;box-shadow:0 6px 0 var(--lip);padding:10px 22px 14px;text-align:center}
.teach-pic{font-size:min(40vw,22vh,190px);font-size:min(40vw,22svh,190px);line-height:1.05;background:none;border:0;padding:6px;border-radius:24px;display:grid;place-items:center}
.teach-pic.bounce > *{animation:boing .55s}
.teach-word{font-family:var(--font-display);font-weight:800;font-size:clamp(34px,min(11vw,7svh),54px);line-height:1}
.teach-tr{font-weight:800;color:var(--text-soft);font-size:17px}
.teach-extra .emo{position:absolute;font-size:40px;line-height:1}
.teach-extra .emo:first-child{left:-16px;top:22%;transform:rotate(-12deg)}
.teach-extra .emo:last-child{right:-14px;top:12%;transform:rotate(10deg)}

/* yerleştirilebilir nesneler + sepet */
.field{display:flex;justify-content:center;gap:14px;flex-wrap:wrap}
.item{position:relative;width:var(--item);height:var(--item);flex:none;border-radius:24px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 5px 0 var(--lip);font-size:calc(var(--item) * .68);line-height:1;display:grid;place-items:center;padding:0;touch-action:none;-webkit-touch-callout:none;transition:transform .15s,box-shadow .15s,opacity .2s}
.item > *{pointer-events:none}
.ipic{display:contents}
.item.selected{transform:translateY(-8px) scale(1.06);box-shadow:0 0 0 4px var(--paper),0 0 0 10px var(--sun),0 0 0 13px var(--line);z-index:2}
.item.selected::after{content:"✋";position:absolute;top:-18px;right:-14px;font-size:24px;line-height:1;font-family:var(--font-emoji)}
.item.dragging{opacity:.25}
.item.gone,.item.waiting{visibility:hidden}
.item.soft{animation:boing .5s}
.item.arrive{animation:pop-in .45s}
.demo-item{width:calc(var(--item) * .8);height:calc(var(--item) * .8);font-size:calc(var(--item) * .48);align-self:center}
.item.drag-ghost{animation:none}
.drag-ghost{position:fixed!important;left:0;top:0;margin:0!important;z-index:95;pointer-events:none;opacity:.95;transition:none;box-shadow:0 14px 0 rgba(0,0,0,.18)}
.basket-drop{position:relative;display:block;flex:none;width:clamp(128px,min(44vw,30vh),210px);width:clamp(128px,min(44vw,30svh),210px);padding:26px 6px 2px;background:none;border:0;border-radius:26px;transition:transform .15s}
.basket-drop .basket-svg{width:100%;height:auto;display:block;position:relative;z-index:1}
.basket-drop.awaiting,.basket-drop.hover{outline:4px dashed var(--sun);outline-offset:2px}
.basket-drop.awaiting{animation:breathe 1.1s ease-in-out infinite}
.basket-drop.hover{transform:scale(1.08)}
.basket-in{position:absolute;left:14%;right:14%;top:2px;z-index:2;display:flex;justify-content:center;flex-wrap:wrap-reverse;font-size:30px;line-height:.9;pointer-events:none}
.basket-in > span{animation:pop-in .4s;margin:0 -3px}
.fly-item{position:fixed;left:0;top:0;z-index:96;display:grid;place-items:center;pointer-events:none;line-height:1}
.hand{position:fixed;left:0;top:0;z-index:97;font-size:50px;line-height:1;pointer-events:none;font-family:var(--font-emoji);filter:drop-shadow(0 3px 0 var(--lip));transition:transform .75s cubic-bezier(.45,0,.3,1),opacity .3s}
.hand.nomove{transition:none}
.hand.tap{animation:handtap .35s}
.hand.fade{opacity:0}
.hint-glow{box-shadow:0 5px 0 var(--lip),0 0 0 8px var(--sun);animation:glow 1s ease-in-out 3}
.item.hint-glow{transform:scale(1.06)}
.hop{animation:hop .6s}
.hop-seq > *{animation:hop .55s backwards}
.hop-seq > *:nth-child(2){animation-delay:.18s}
.hop-seq > *:nth-child(3){animation-delay:.36s}
.hop-seq > *:nth-child(4){animation-delay:.54s}
.hop-seq > *:nth-child(5){animation-delay:.72s}
.hop-seq > *:nth-child(6){animation-delay:.9s}
.ring-all > *{box-shadow:0 0 0 4px var(--paper),0 0 0 10px var(--sun)!important}
.ring-all > .bush{box-shadow:none!important}
.ring-all > .bush .leaves svg{filter:drop-shadow(0 0 5px var(--sun)) drop-shadow(0 0 3px var(--sun))}

/* örtüler: öğretilen renkler tema renkleri değil, gerçek kırmızı/mavi/sarı */
.blankets{--bk:min(var(--item),calc((100vw - 86px) / 3));display:grid;grid-template-columns:repeat(3,var(--bk));gap:10px;justify-content:center;padding:12px;border:3px solid #4E9F45;border-radius:28px;background:radial-gradient(ellipse at 50% 40%,#A6E07E,#72C25A 80%);box-shadow:0 6px 0 rgba(40,60,30,.16)}   /* örtüler çimende */
.blankets .blanket{width:var(--bk);height:var(--bk)}
.blanket{width:var(--item);height:var(--item);border:2px solid var(--edge);border-radius:20px;box-shadow:0 5px 0 var(--lip);background:repeating-conic-gradient(var(--b) 0 25%,#FFFFFF 0 50%) 50% 50%/34px 34px;padding:0;transition:transform .15s}
.blanket.soft{animation:boing .5s}
.blanket.chosen{transform:scale(1.08) rotate(-3deg);box-shadow:0 5px 0 var(--lip),0 0 0 7px var(--go)}

/* çalılar */
.scene-bushes{min-height:0;padding:30px 10px 10px;align-items:stretch}
.bushes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;width:100%;align-items:end}
.bush{position:relative;height:calc(var(--item) * 1.45);padding:0;border:0;background:none;border-radius:20px}
.bush .behind{position:absolute;left:50%;bottom:24%;z-index:1;font-size:calc(var(--item) * .64);line-height:1;transform:translate(-50%,30%) scale(.5);opacity:0;transition:transform .45s cubic-bezier(.3,1.5,.5,1),opacity .2s}
.bush .leaves{position:absolute;left:0;right:0;bottom:0;height:74%;z-index:2;transition:transform .4s}
.bush .leaves svg{width:100%;height:100%;display:block;overflow:visible}
.bush.open .behind{opacity:1;transform:translate(-50%,-38%) scale(1)}
.bush.open .leaves{transform:translateY(34%) scale(.82)}
.bush.peek .behind{opacity:1;transform:translate(-50%,-52%) scale(.8)}
.bush.peek .leaves{animation:rustle .5s 3}
.bush.hint-glow{box-shadow:none;animation:none}
.bush.hint-glow .leaves svg{filter:drop-shadow(0 0 5px var(--sun)) drop-shadow(0 0 3px var(--sun))}

/* final sahnesi */
.scene-finale{min-height:min(220px,34vh);min-height:min(220px,34svh);align-items:flex-end;padding-bottom:16px;gap:4px}
.fin-blanket{position:absolute;left:8%;right:8%;bottom:10px;height:62px;border:2px solid var(--edge);border-radius:16px;background:repeating-conic-gradient(var(--b) 0 25%,#FFFFFF 0 50%) 50% 50%/30px 30px;transform:perspective(300px) rotateX(38deg)}
.fin-basket{position:relative;z-index:1;width:clamp(86px,26vw,118px);padding-top:22px}
.fin-basket .basket-svg{width:100%;height:auto;display:block;position:relative;z-index:1}
.fin-basket .basket-in{font-size:30px;top:auto;bottom:44%;z-index:0}   /* sepetin içinde: kenarın ve sapın arkasından görünür */
.fin-bubu{position:relative;z-index:1;width:clamp(60px,17vw,80px);margin-bottom:4px}
.fin-bubu .owl{width:100%;height:auto;display:block}
.fin-rabbit{position:relative;z-index:1;font-size:clamp(54px,16vw,74px);line-height:1;margin-bottom:6px}
.r0,.r1,.r2{animation:hop .7s backwards}
.r0{animation-delay:.3s}
.r1{animation-delay:1.4s}
.r2{animation-delay:2.5s}
.fin-blanket.r1{animation:none}

/* çıkartma seçimi */
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;width:100%;max-width:420px;padding:10px 10px 6px}
.pick{position:relative;display:grid;justify-items:center;gap:6px;padding:14px 4px 12px;background:var(--paper);border:2px solid var(--edge);border-radius:22px;box-shadow:0 5px 0 var(--lip);transform:rotate(var(--r));min-width:0;transition:transform .2s,opacity .2s,box-shadow .2s}
.pick .pic{font-size:calc(var(--item) * .62);line-height:1}
.pick b{font-family:var(--font-display);font-weight:800;font-size:15px;line-height:1.05;text-align:center}
.pick.spot{transform:scale(1.07) rotate(0);box-shadow:0 5px 0 var(--lip),0 0 0 6px var(--hl)}
.pick.owned::after{content:"";position:absolute;top:-12px;right:-10px;width:32px;height:32px;border-radius:50%;background:var(--go) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7' fill='none' stroke='%231E2A4A' stroke-width='3.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/20px no-repeat;border:2px solid var(--edge)}
.pick.chosen{background:var(--good-soft);transform:scale(1.07) rotate(0);box-shadow:0 5px 0 var(--lip),0 0 0 6px var(--sun)}
.pick:disabled{opacity:.35}

/* bitiş düğmeleri */
.end-actions{display:flex;justify-content:center;gap:18px;flex-wrap:wrap}
.big-act{display:grid;justify-items:center;gap:4px;background:none;border:0;padding:0;font-weight:800;font-size:15px;color:var(--text)}
.big-round{width:80px;height:80px;border-radius:50%;background:var(--paper);color:var(--text);border:2px solid var(--edge);box-shadow:0 5px 0 var(--lip);display:grid;place-items:center;transition:transform .08s,box-shadow .08s}
.big-round.go{background:var(--go);color:var(--on-candy);animation:breathe 1.6s ease-in-out infinite}
.big-round svg{width:38px;height:38px}

/* market */
.market{position:relative}
.awning{height:26px;border:2px solid var(--edge);border-bottom:0;border-radius:18px 18px 0 0;background:repeating-linear-gradient(90deg,var(--c-red) 0 30px,#FFFFFF 30px 60px)}
.shelf{display:grid;grid-template-columns:repeat(3,var(--item));gap:10px 12px;justify-content:center;padding:10px 12px 12px;border:2px solid var(--edge);border-radius:0 0 22px 22px;box-shadow:0 6px 0 var(--lip);background:linear-gradient(transparent calc(50% - 3px),var(--wood-2) calc(50% - 3px),var(--wood-2) calc(50% + 3px),transparent calc(50% + 3px)),var(--wood)}
.cell{width:var(--item);height:var(--item);border-radius:24px}
.cell.empty{border:3px dashed var(--wood-2)}
.full-basket{display:grid;justify-items:center}
.fb-items{position:relative;z-index:1;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-bottom:-6px;max-width:360px}
.fb-basket{width:clamp(150px,50vw,230px);position:relative}
.fb-basket .basket-svg{position:relative;z-index:1}
.fb-heap{position:absolute;left:8%;right:8%;bottom:48%;z-index:0;display:flex;justify-content:center;align-items:flex-end;flex-wrap:wrap-reverse;font-size:clamp(34px,10.5vw,48px);line-height:.85}
.fb-heap > span{margin:0 -.12em;rotate:calc((var(--k) - 2) * 7deg)}
.fb-basket .basket-svg{width:100%;height:auto;display:block}
.r-item{display:grid;justify-items:center;gap:1px;width:calc(var(--item) * .95);padding:8px 2px 6px;background:var(--paper);border:2px solid var(--edge);border-radius:18px;box-shadow:0 4px 0 var(--lip);min-width:0}
.r-item .pic{font-size:calc(var(--item) * .42);line-height:1.05}
.r-item.bounce .pic{animation:boing .55s}
.r-item b{font-family:var(--font-display);font-size:15px;line-height:1.05;max-width:100%;overflow-wrap:anywhere}
.r-item b .lg{font-size:.8em;letter-spacing:-.01em}
.r-item small{font-weight:700;font-size:12px;color:var(--text-soft)}

/* kısa ekran (iPhone Safari'nin görünür alanı ~375×548 dahil): yer, öğelerden değil çerçeveden alınır */
@media (max-height:760px){
  .act{gap:6px}
  .act-body{gap:8px}
  .tell-bubble{height:62px;margin-bottom:6px}
  .tell-bubble p{font-size:15px}
  .owl-say{width:52px}
  .want-pic{width:52px;height:52px;font-size:34px}
  .awning{height:20px}
  .shelf{gap:8px;padding:8px 10px}
  .basket-drop{width:min(150px,42vw);padding-top:16px}
  .go-row,.basket-row{min-height:84px}
  .next-btn{width:80px;height:80px}
  .end-row{min-height:110px}
  .big-round{width:72px;height:72px}
}
@media (max-height:640px){
  .full-basket{width:100%}
  .fb-items{flex-wrap:nowrap;gap:6px;width:100%;max-width:360px}
  .r-item{flex:1 1 0;width:auto;max-width:calc(var(--item) * .95)}
  .r-item b{font-size:clamp(10px,3.2vw,15px);overflow-wrap:anywhere}
  .act-btn{width:56px;height:56px}
  .stage{min-height:min(170px,26svh)}
  .teach{padding:6px 18px 10px}
}
/* dar ekran: adım resimleri küçülür, ana sayfa ve tekrar düğmeleri sıkışmaz */
@media (max-width:380px){
  .act-bar{gap:10px}
  .step{width:30px;height:30px;font-size:18px}
  .step svg{width:18px;height:18px}
  .step .blob{font-size:17px}
  .steps,.slots{gap:4px}
  .slot{width:30px;height:30px;font-size:17px}
}
/* yatay telefon: balon sağ üstte, nesneler solda, sepet / düğme sağ altta */
@media (orientation:landscape) and (max-height:540px){
  .act{--item:clamp(64px,min(15vw,24vh),100px);--item:clamp(64px,min(15vw,24svh),100px);max-width:none;gap:6px}
  .act-btn{width:56px;height:56px}
  .act-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(170px,32%);grid-template-rows:auto minmax(0,1fr);align-items:center;column-gap:16px;row-gap:6px}
  .act-body > .tell{grid-column:2;grid-row:1}
  .act-body > .act-main{grid-column:1;grid-row:1 / 3}
  .act-body > .go-row,.act-body > .basket-row{grid-column:2;grid-row:2;min-height:0;align-items:center}
  .owl-say{display:none}
  .tell-bubble{height:58px;margin-bottom:0}
  .tell-bubble::before{display:none}
  .stage{min-height:0}
  .scene-bushes{padding-top:16px}
  .awning{height:16px}
  .shelf{gap:6px 8px;padding:6px 8px}
  .basket-drop{width:min(150px,22vw);padding-top:14px}
  .teach-pic{font-size:min(16vw,30vh,120px);font-size:min(16vw,30svh,120px)}
  .end-actions{flex-wrap:nowrap;gap:8px}
  .big-act{font-size:13px}
  .big-round{width:60px;height:60px}
  .big-round svg{width:30px;height:30px}
  .basket-row{padding-inline:8px}
  .basket-drop{flex:0 1 auto;min-width:0}
  .tell-bubble b{font-size:1.2em}
}

/* azaltılmış hareket: her ipucunun durağan bir biçimi kalır */
@media (prefers-reduced-motion:reduce){
  .next-btn,.big-round.go{box-shadow:0 6px 0 var(--lip),0 0 0 6px var(--sun)}
  .basket-drop.awaiting{outline-style:solid}
  .hint-glow{box-shadow:0 0 0 4px var(--paper),0 0 0 10px var(--sun)!important}
  .hand{transition:none}
  .act-btn.replay.cue{box-shadow:0 4px 0 var(--lip),0 0 0 4px var(--paper),0 0 0 10px var(--sun)}
}

/* ---------- Minik Dostum: sahneler ve hayvan ---------- */
.pet-act{--pw:min(52vw,28vh,230px);--pw:min(52vw,28svh,230px)}
.pet-scene{position:relative;align-self:stretch;justify-self:stretch;min-height:200px;border:2px solid var(--edge);border-radius:var(--r-lg);overflow:hidden;box-shadow:0 6px 0 var(--lip);display:flex;align-items:flex-end;justify-content:center;padding-bottom:6%;
  --wall:#D8EEFF;--wall2:#EEF8FF;--floor:#E6C497}
.pet-scene[data-time="noon"]{--wall:#A9DDFF;--wall2:#DDF2FF}
.pet-scene[data-time="afternoon"]{--wall:#FFE6B8;--wall2:#FFF4DE}
.pet-scene[data-time="evening"]{--wall:#FFC9A0;--wall2:#FFE6D2;--floor:#D9AE7C}
.pet-scene[data-time="night"]{--wall:#26346A;--wall2:#33447F;--floor:#6B5640}
.pet-scene.room,.pet-scene.kitchen{background:linear-gradient(var(--wall),var(--wall2) 70%,var(--floor) 70%)}
.pet-scene .window{position:absolute;top:10%;left:7%;width:22%;aspect-ratio:1;max-width:96px;border:2px solid var(--edge);border-radius:12px;background:linear-gradient(#8FD0FF,#CDEBFF);display:grid;place-items:center;font-size:clamp(22px,7vw,40px);box-shadow:inset 0 0 0 5px #FFFFFF}
.pet-scene .window.big{width:30%;max-width:130px;font-size:clamp(32px,10vw,60px)}
.pet-scene[data-time="night"] .window{background:linear-gradient(#0F1838,#26346A)}
.pet-scene[data-time="evening"] .window{background:linear-gradient(#FF9E6B,#FFD3A8)}
.pet-scene .rug{position:absolute;left:18%;right:18%;bottom:5%;height:12%;border-radius:50%;background:repeating-radial-gradient(circle,#FF9FCB 0 8px,#FFC9E2 8px 16px);border:2px solid var(--edge);opacity:.9}
.pet-tap,.pet-drop{position:relative;z-index:2;background:none;border:0;padding:0;border-radius:24px;touch-action:none}
.pet-drop.awaiting,.pet-drop.hover{outline:4px dashed var(--sun);outline-offset:4px}
.pet-box{position:relative;display:block;width:var(--pw);aspect-ratio:200/210;--grow:1;transform:scale(var(--grow));transform-origin:50% 100%;transition:transform .6s cubic-bezier(.3,1.5,.5,1)}
.pet-box.stage-baby{--grow:.78}
.pet-box.stage-kid{--grow:.92}
.pet-box.stage-big{--grow:1.05}
.pet-box > svg.pet{position:absolute;inset:0;width:100%;height:100%;overflow:visible;animation:petbob 2.6s ease-in-out infinite}
.pet .lid{transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0);animation:blink 4.4s infinite}
.pet .tail{transform-box:view-box;transform-origin:146px 162px;animation:wag 1.1s ease-in-out infinite}
.pet .eyes-closed,.pet .mouth-open,.pet .mud,.pet .foam,.pet .drips,.pet .toothfoam,.pet .moustache,.pet .sparkle,.pet .zzz{display:none}
.pet-box.milky .pet .moustache{display:inline}
.pet .brows,.pet .mouth-sad,.pet .tongue,.pet .thermo,.pet .tear,.pet .sweat,.pet .bow,.pet .tufts{display:none}
.pet-box.sad .pet .brows,.pet-box.sick .pet .brows,.pet-box.cold .pet .brows,.pet-box.scared .pet .brows,.pet-box.hurt .pet .brows,.pet-box.hot .pet .brows,.pet-box.bored .pet .brows{display:inline}
.pet-box.sad .pet .mouth-sad,.pet-box.sick .pet .mouth-sad,.pet-box.cold .pet .mouth-sad,.pet-box.scared .pet .mouth-sad,.pet-box.hurt .pet .mouth-sad,.pet-box.bored .pet .mouth-sad{display:inline}
.pet-box.sad .pet .mouth,.pet-box.sick .pet .mouth,.pet-box.cold .pet .mouth,.pet-box.scared .pet .mouth,.pet-box.hurt .pet .mouth,.pet-box.bored .pet .mouth,.pet-box.hot .pet .mouth,.pet-box.thirsty .pet .mouth{display:none}
.pet.beaked .mouth-sad{display:none!important}
.pet-box.sad .pet.beaked .mouth,.pet-box.sick .pet.beaked .mouth,.pet-box.cold .pet.beaked .mouth,.pet-box.scared .pet.beaked .mouth,.pet-box.hurt .pet.beaked .mouth,.pet-box.bored .pet.beaked .mouth{display:inline}
.pet-box.hot .pet .mouth-open,.pet-box.thirsty .pet .mouth-open{display:inline}
.pet-box.hot .pet .tongue,.pet-box.thirsty .pet .tongue{display:inline;transform-box:fill-box;transform-origin:50% 0;animation:pant .5s ease-in-out infinite alternate}
.pet-box.sad .pet .tear{display:inline;transform-box:fill-box;animation:tear 1.7s ease-in infinite}
.pet-box.hot .pet .sweat{display:inline}
.pet-box.hot .pet .sweat path{transform-box:fill-box;animation:tear 1.5s ease-in infinite}
.pet-box.hot .pet .sweat path:nth-child(2){animation-delay:.5s}.pet-box.hot .pet .sweat path:nth-child(3){animation-delay:.9s}
.pet-box.sick .pet .thermo{display:inline}
.pet-box.cold > svg.pet,.pet-box.scared > svg.pet{animation:shiver .14s linear infinite}
.pet-box.scared .pet .eyes-open{transform-box:fill-box;transform-origin:50% 50%;transform:scale(1.18)}
.pet-box.scared .pet .lid,.pet-box.cold .pet .lid{animation:none}
.pet-box.messy .pet .tufts{display:inline}
.pet-box.bowed .pet .bow{display:inline}
.pet .wing{transform-box:view-box}
.pet-box.happy .pet .wing-l,.pet-box.tapping .pet .wing-l{animation:flapl .34s ease-in-out 2}
.pet-box.happy .pet .wing-r,.pet-box.tapping .pet .wing-r{animation:flapr .34s ease-in-out 2}
.pet.k-budgie .tail{transform-origin:128px 176px;animation-duration:2.4s}
.pet.k-pony .tail{transform-origin:146px 158px;animation-duration:1.8s}
@keyframes flapl{50%{transform:rotate(36deg)}}
@keyframes flapr{50%{transform:rotate(-36deg)}}
@keyframes tear{0%{transform:translateY(0);opacity:0}15%{opacity:1}100%{transform:translateY(16px);opacity:0}}
@keyframes pant{to{transform:scaleY(1.18)}}
.pet-box.muddy .pet .mud{display:inline}
.pet-box.c0 .pet .m0,.pet-box.c1 .pet .m1,.pet-box.c2 .pet .m2,.pet-box.c3 .pet .m3{display:none}
.pet-box.shiny .pet .sparkle,.pet-box.brushing .pet .sparkle{display:inline}
.pet-box.eating .pet .mouth{display:none}
.pet-box.eating .pet .mouth-open{display:inline;transform-box:fill-box;transform-origin:50% 50%;animation:chew .3s ease-in-out infinite alternate}
.pet-box.sleeping .pet .eyes-open{display:none}
.pet-box.sleeping .pet .eyes-closed,.pet-box.sleeping .pet .zzz{display:inline}
.pet-box.sleeping .pet .zzz{animation:zzz 2s ease-in-out infinite}
.pet-box.sleeping > svg.pet{animation:breathe 3.2s ease-in-out infinite}
.pet-box.sleepy .pet .eyes-closed{display:inline;animation:dozeC 3.6s ease-in-out infinite}
.pet-box.sleepy .pet .eyes-open{animation:dozeO 3.6s ease-in-out infinite}
@keyframes dozeO{0%,35%,100%{opacity:1}45%,85%{opacity:0}}
@keyframes dozeC{0%,35%,100%{opacity:0}45%,85%{opacity:1}}
@media (prefers-reduced-motion:reduce){ .pet-box.sleepy .pet .eyes-closed{display:none} .pet-box.sleepy .pet .eyes-open{animation:none} }
.pet-box.happy{animation:petjump .7s cubic-bezier(.3,1.5,.5,1)}
.pet-box.grow{animation:petgrow 1.2s cubic-bezier(.3,1.5,.5,1)}
.pet-box.nope .pet .head{animation:headshake .6s ease-in-out}
.pet-box.brushing .pet .head{animation:headshake .5s ease-in-out 3}
.pet-box.brushing .pet .toothfoam{display:inline;animation:foam-in .4s}
.pet-box.brushing .pet .mouth{display:none}
.pet .wear-item{transform-box:fill-box;transform-origin:50% 50%;animation:wear-on .45s cubic-bezier(.3,1.5,.5,1)}
@keyframes wear-on{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}
.pet .wear-item.worn{animation:none}
@media (prefers-reduced-motion:reduce){ .pet .wear-item{animation:none} }
.pet-actions{gap:10px;align-items:center}
.pet-do{width:62px;height:62px;flex:none;border-radius:20px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 4px 0 var(--lip);display:grid;place-items:center;padding:0;font-size:30px;line-height:1;transition:transform .08s,box-shadow .08s}
.pet-do:active{transform:translateY(3px);box-shadow:0 1px 0 var(--lip)}
.pet-do.now{background:var(--go);box-shadow:0 4px 0 var(--lip),0 0 0 5px var(--sun);animation:breathe 1.6s ease-in-out infinite}
/* sahiplenme */
.adopt{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;width:100%;max-width:520px}
.adopt-card{flex:0 0 calc((100% - 30px) / 4);display:grid;justify-items:center;gap:2px;padding:8px 2px 8px;background:var(--paper);border:2px solid var(--edge);border-radius:22px;box-shadow:0 5px 0 var(--lip);min-width:0;transition:transform .2s,opacity .2s}
.adopt-pet{display:block;width:100%;aspect-ratio:200/210}
.adopt-pet svg{width:100%;height:100%;overflow:visible}
.adopt-card b{font-family:var(--font-display);font-size:clamp(12px,3.9vw,17px)}
/* Yatay telefonda yedi kart tek sırada, bütün genişlikte durur (balonun altında); böylece her kart rahat dokunulacak kadar geniş kalır. */
@media (orientation:landscape) and (max-height:540px){.adopt{flex-wrap:nowrap;max-width:760px}.adopt-card{flex:1 1 0}.act-body > .act-main.adopt-main{grid-column:1 / -1;grid-row:2}.act-body > .adopt-main ~ .go-row{display:none}}
.adopt-card.lit{transform:scale(1.08);box-shadow:0 5px 0 var(--lip),0 0 0 6px var(--hl)}
.adopt-card.lit .adopt-pet{animation:hop .8s ease-out}
@media (prefers-reduced-motion:reduce){ .adopt-card.lit .adopt-pet{animation:none} }
.adopt-card.chosen{background:var(--good-soft);transform:scale(1.06)}
.adopt-card:disabled{opacity:.35}
.adopt-card{position:relative}
.adopt-card.mine{background:var(--good-soft)}
.adopt-card.mine::after{content:"♥";position:absolute;top:-9px;right:-7px;width:26px;height:26px;border-radius:50%;background:#FF5E7E;color:#fff;border:2px solid var(--edge);display:grid;place-items:center;font-size:15px;line-height:1;font-family:system-ui,sans-serif}
.tool-round.pals-btn{position:absolute;z-index:3;right:5%;bottom:5%;background:#FFF3DC}   /* pati izi koyu renkli: gece görünümünde de açık zeminde dursun */
/* mutfak: kâse */
.bowl{position:absolute;z-index:3;right:8%;bottom:6%;width:30%;max-width:130px;aspect-ratio:2/1;border:0;padding:0;background:none;border-radius:0 0 60px 60px}
.bowl::before{content:"";position:absolute;inset:30% 0 0;border:2px solid var(--edge);border-radius:6px 6px 60px 60px;background:linear-gradient(#FF8A7A,#F26B5B)}
.bowl.awaiting::before,.bowl.hover::before{box-shadow:0 0 0 6px var(--sun)}
.bowl-in{position:absolute;inset:0 10% 30%;display:flex;justify-content:center;align-items:flex-end;font-size:clamp(20px,6vw,30px);line-height:1;z-index:1}
.bowl-in > span.eaten{animation:eatenout .4s ease-in forwards}
@keyframes eatenout{to{opacity:0;transform:translateY(-35%) scale(.45)}}
@media (prefers-reduced-motion:reduce){ .bowl-in > span.eaten{animation:none;opacity:0} }
.field.four{gap:10px}
.field.four{flex-wrap:nowrap}
.field.four .item{width:calc(var(--item) * .78);height:calc(var(--item) * .78);font-size:calc(var(--item) * .46)}
/* Yatay telefonda yan sütun dört öğeyi yan yana almaz: ikişerli iki sıra olur (dördüncü öğe kenarda kesilmesin). */
@media (orientation:landscape) and (max-height:540px){.field.four{display:grid;grid-template-columns:auto auto;justify-content:center;gap:8px 12px}.field.four .item{width:calc(var(--item) * .86);height:calc(var(--item) * .86);font-size:calc(var(--item) * .5)}}
/* park */
.pet-scene.park{background:linear-gradient(#9ED8FF,#D6F0FF 62%,#8BD873 62%)}
.park-obj{position:absolute;z-index:2;background:none;border:0;padding:4px;border-radius:18px;font-size:clamp(36px,11vw,58px);line-height:1}
.park-obj .blob{font-size:.9em}
.park-obj[data-key="nature:tree"]{font-size:clamp(58px,17vw,96px)}
.park-obj.hint-glow{box-shadow:0 0 0 4px var(--paper),0 0 0 10px var(--sun);background:rgba(255,255,255,.35)}
.park-obj.bounce > *{animation:boing .55s}
.park-obj:disabled{opacity:.6}
.park-obj.ball.thrown{animation:throwball .9s ease-out forwards}
.park-obj.ball.back{animation:none;transform:translate(-120px,0)}
.puddle{position:absolute;left:58%;bottom:7%;width:22%;height:8%;border-radius:50%;background:#5DA9E9;border:2px solid var(--edge);opacity:.85}
.walker{position:relative;z-index:1;pointer-events:none;transition:transform .8s ease-in-out}
.walker.run{transform:translateX(var(--run,60%))}
.walker.splash{animation:splash 1s ease-in-out forwards}
.park-obj.ball.flying{z-index:6}
.ball-shadow{position:absolute;z-index:1;height:9px;border-radius:50%;background:rgba(30,45,20,.32);pointer-events:none;opacity:.32}
.puddle.hit{animation:puddlehit .55s cubic-bezier(.3,1.5,.5,1)}
@keyframes puddlehit{30%{transform:scale(1.22,.78)}100%{transform:none}}
.pet-scene.park.p-park .puddle{background:radial-gradient(ellipse at 40% 35%,#A57B52 0 18%,#7B5532 45%,#5E3F24);border-color:#4A3019}
.pet-box.splat .pet .mud circle{transform-box:fill-box;transform-origin:center;animation:mudsplat .35s cubic-bezier(.3,1.7,.5,1) backwards}
.pet-box.splat .pet .mud .m1{animation-delay:.08s}.pet-box.splat .pet .mud .m2{animation-delay:.9s}.pet-box.splat .pet .mud .m3{animation-delay:1s}
@keyframes mudsplat{0%{transform:scale(0)}60%{transform:scale(1.3,.85)}100%{transform:none}}
.pet-box.shake > svg.pet{animation:petshake .5s linear}
@keyframes petshake{0%,100%{transform:none}15%{transform:rotate(-9deg)}30%{transform:rotate(8deg)}45%{transform:rotate(-7deg)}60%{transform:rotate(6deg)}75%{transform:rotate(-3deg)}}
/* banyo */
.pet-scene.bathroom{background:repeating-linear-gradient(0deg,transparent 0 38px,rgba(30,42,74,.12) 38px 40px),repeating-linear-gradient(90deg,transparent 0 38px,rgba(30,42,74,.12) 38px 40px),linear-gradient(#DFF3F7,#EAF8FB)}
.tub{position:absolute;z-index:3;left:10%;right:10%;bottom:6%;height:22%;background:linear-gradient(#FFFFFF,#E6EEF5);border:2px solid var(--edge);border-radius:14px 14px 50px 50px;pointer-events:none}
.pet-drop.in-tub{margin-bottom:8%}
.rain{position:absolute;inset:0 15% 30%;z-index:4;pointer-events:none;opacity:0;background:repeating-linear-gradient(100deg,transparent 0 14px,rgba(80,170,255,.75) 14px 17px)}
.rain.on{animation:rain 1.3s linear}
.towel{display:block;width:62%;height:48%;background:repeating-linear-gradient(90deg,#FF9FCB 0 8px,#FFFFFF 8px 16px);border:2px solid var(--edge);border-radius:8px}
.item:disabled{opacity:.4}
/* yatak odası */
.pet-scene.bedroom{background:linear-gradient(var(--wall),var(--wall2) 68%,var(--floor) 68%);justify-content:flex-start;padding-left:6%;--bedw:min(70%,clamp(218px,44vh,437px))}
.pet-scene.bedroom::after{content:"";position:absolute;inset:0;background:rgba(5,10,30,.45);pointer-events:none;z-index:1;opacity:0;transition:opacity 1.4s ease-in}
.pet-scene.bedroom.dark::after{opacity:1}
/* yatma rutini */
.bt-tools .pj-ico{width:86%;height:86%;display:block;margin:auto}
.bt-prop{position:absolute;z-index:5;pointer-events:none;display:grid;place-items:center;line-height:1;transform:translate(-50%,-50%)}
.bt-brush{transform:translate(-50%,-50%) rotate(-18deg)}
.bt-brush .emo{font-size:1em;filter:drop-shadow(0 2px 2px rgba(0,0,0,.25))}
.bt-book{aspect-ratio:2/1.3;font-size:0 !important;perspective:420px;animation:bt-bookin .45s cubic-bezier(.3,1.4,.5,1) both}
.bt-book::before{content:"";position:absolute;inset:-7% -5%;border-radius:10px;background:#D9534F;border:2px solid #7A2422;box-shadow:0 4px 0 rgba(0,0,0,.18)}
.bt-book .pg{position:absolute;top:0;bottom:0;width:50%;box-sizing:border-box;border:2px solid #8A6A43;padding:14% 10%;background:repeating-linear-gradient(transparent 0 7px,#CBBDA4 7px 9px) content-box,#FFFDF4}
.bt-book .pg.l{left:0;border-radius:6px 2px 2px 6px}
.bt-book .pg.r,.bt-book .pg.flip{right:0;border-radius:2px 6px 6px 2px}
.bt-book .pg.flip{transform-origin:0 50%;backface-visibility:hidden;animation:bt-flip .8s ease-in-out .8s both}
.bt-book .pg.flip.d2{animation-delay:1.8s}
.bt-book.shut{animation:bt-bookout .45s ease-in forwards}
@keyframes bt-flip{0%{transform:rotateY(0)}100%{transform:rotateY(-180deg)}}
@keyframes bt-bookin{0%{transform:translate(-50%,-50%) scale(.3) rotate(-12deg);opacity:0}100%{transform:translate(-50%,-50%);opacity:1}}
@keyframes bt-bookout{0%{transform:translate(-50%,-50%);opacity:1}100%{transform:translate(-50%,-50%) scaleX(.1) translateY(20%);opacity:0}}
.bt-teddy{z-index:3}
.bt-teddy > *{width:100%;height:auto}
.pet-box.yawn .pet .mouth,.pet-box.yawn .pet .eyes-open{display:none}
.pet-box.yawn .pet .mouth-open,.pet-box.yawn .pet .eyes-closed{display:inline}
.pet-box.yawn > svg.pet{animation:bt-yawn 1.3s ease-in-out}
@keyframes bt-yawn{0%,100%{transform:none}40%,70%{transform:scale(1.04,.97) translateY(1%)}}
.pet-box.kissed .pet .eyes-open{display:none}
.pet-box.kissed .pet .eyes-closed{display:inline}
.pet-box.kissed > svg.pet{animation:bt-kiss .6s cubic-bezier(.3,1.5,.5,1)}
@keyframes bt-kiss{40%{transform:rotate(-6deg) scale(1.05)}100%{transform:none}}
.pet-box.drowsy .pet .lid{animation:none;transform:scaleY(.55);transition:transform 1.2s}
.bed-wrap.tuck .bed-front{animation:bt-tuck .7s cubic-bezier(.3,1.3,.5,1)}
@keyframes bt-tuck{0%{transform:translateY(14%)}100%{transform:none}}
@media (prefers-reduced-motion:reduce){ .bt-book,.bt-book .pg.flip,.bt-book.shut,.pet-box.yawn > svg.pet,.pet-box.kissed > svg.pet,.bed-wrap.tuck .bed-front{animation:none} .pet-scene.bedroom::after{transition:none} }
.lamp{position:absolute;z-index:3;top:34%;right:5%;width:56px;height:56px;border-radius:50%;border:2px solid var(--edge);background:#FFF3B0;box-shadow:0 0 0 8px rgba(255,230,120,.5);font-size:28px;display:grid;place-items:center;padding:0}
.lamp.off{background:#7A7F99;box-shadow:none;filter:grayscale(1)}
.lamp:disabled{opacity:1}
.sky-stars{position:absolute;z-index:3;top:9%;left:33%;right:5%;display:flex;justify-content:space-between;gap:4px}
.star-btn{width:36px;height:36px;flex:none;padding:0;border:0;background:none;display:grid;place-items:center}
.star-btn svg{width:30px;height:30px}
.star-btn:disabled{opacity:.25}
.star-btn.lit svg{filter:drop-shadow(0 0 6px #FFE27A)}
/* yatak: arka katman (başlık, şilte, yastık) < dost < ön katman (yorgan, ayak tahtası); bırakma hedefi en üstte, görünmez */
.bed-wrap{position:absolute;z-index:2;right:3%;bottom:4%;width:66%;max-width:500px;width:var(--bedw);aspect-ratio:200/130}
.bed-wrap > svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.bed-back{z-index:1}.bed-front{z-index:3}
.bed-slot{position:absolute;z-index:2;left:12%;bottom:37%;width:40%}
.bed-slot .pet-drop{display:block;width:100%}
.bed-slot .pet-box{width:100%}
.bed-slot .pet-box.sleeping{transform:rotate(-7deg)}
.bed-slot .pet-drop.in-bed{animation:intobed .5s cubic-bezier(.3,1.4,.5,1)}
@keyframes intobed{0%{transform:translateY(-40%) scale(1.1)}60%{transform:translateY(4%)}100%{transform:none}}
@media (prefers-reduced-motion:reduce){ .bed-slot .pet-drop.in-bed{animation:none} }
.bed{position:absolute;z-index:4;left:0;right:0;top:4%;bottom:0;border:0;padding:0;background:none;border-radius:18px}
.bed.awaiting,.bed.hover{outline:4px dashed var(--sun);outline-offset:4px}
/* yerdeki dost yatağın başucunda durur ve yataktakiyle aynı boydadır (yatağa girince küçülmez, yatağın önüne binmez) */
.pet-scene.bedroom > .pet-drop{z-index:3;position:absolute;left:2%;bottom:5%;width:calc(var(--bedw) * .47)}
.pet-scene.bedroom > .pet-drop .pet-box{width:100%}
.bedroom.dark .bed-wrap{filter:brightness(.74) saturate(.88)}
.sun-btn{width:96px;height:96px;border-radius:50%;border:2px solid var(--edge);background:var(--sun);box-shadow:0 6px 0 var(--lip);font-size:52px;display:grid;place-items:center;padding:0;animation:breathe 1.6s ease-in-out infinite}
@media (max-width:400px){
  .pet-act .act-btn{width:56px;height:56px}
  .pet-act .steps .step{width:26px;height:26px;font-size:15px}
  .pet-act .steps{gap:4px}
  .pet-do{width:56px;height:56px;font-size:27px}
  .pet-actions{gap:7px}
}
@media (prefers-reduced-motion:reduce){
  .pet-do.now,.sun-btn{box-shadow:0 4px 0 var(--lip),0 0 0 6px var(--sun)}
}
@keyframes petbob{50%{transform:translateY(-3%)}}
@keyframes wag{50%{transform:rotate(14deg)}}
@keyframes chew{to{transform:scaleY(.4)}}
@keyframes zzz{50%{transform:translate(6px,-8px);opacity:.6}}
@keyframes petjump{40%{transform:scale(var(--grow)) translateY(-14%)}70%{transform:scale(var(--grow)) translateY(-4%)}}
@keyframes petgrow{40%{transform:scale(calc(var(--grow) * 1.25))}}
@keyframes nopehead{25%{transform:rotate(-6deg)}75%{transform:rotate(6deg)}}
@keyframes throwball{50%{transform:translate(-60px,-140px) rotate(300deg)}100%{transform:translate(-120px,0) rotate(600deg)}}
@keyframes splash{50%{transform:translate(30%,-25%)}100%{transform:translate(40%,0)}}

/* ---------- animasyonlar ---------- */
@keyframes breathe{50%{transform:scale(1.07)}}
@keyframes glow{50%{box-shadow:0 5px 0 var(--lip),0 0 0 13px var(--sun)}}
@keyframes rustle{25%{transform:rotate(-3deg)}75%{transform:rotate(3deg)}}
@keyframes handtap{50%{scale:.78}}
@keyframes bob{50%{transform:translateY(-4px)}}
@keyframes boing{0%{transform:scale(1)}30%{transform:scale(1.25,.85)}55%{transform:scale(.9,1.12)}75%{transform:scale(1.05,.96)}100%{transform:scale(1)}}
@keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-10px) rotate(-3deg)}40%{transform:translateX(9px) rotate(3deg)}60%{transform:translateX(-6px)}80%{transform:translateX(4px)}}
@keyframes pop-in{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}
@keyframes bump{50%{transform:scale(1.22)}}
@keyframes wobble{25%{rotate:-14deg}75%{rotate:14deg}}
@keyframes popped{to{scale:1.6;opacity:0}}
@keyframes hop{0%,100%{transform:translateY(0)}35%{transform:translateY(-18px) rotate(-6deg)}65%{transform:translateY(-5px) rotate(4deg)}}
@keyframes flap-l{50%{transform:rotate(28deg)}}
@keyframes flap-r{50%{transform:rotate(-28deg)}}
@keyframes blink{0%,93%,100%{transform:scaleY(0)}96%{transform:scaleY(1)}}
@keyframes modal-in{from{transform:scale(.7) translateY(30px);opacity:0}}
@keyframes fade{from{opacity:0}}
@keyframes star-in{0%{transform:scale(0) rotate(-90deg)}70%{transform:scale(1.3) rotate(10deg)}100%{transform:scale(1) rotate(0)}}
@keyframes jiggle{0%,70%,100%{transform:rotate(0)}75%{transform:rotate(-6deg)}80%{transform:rotate(6deg)}85%{transform:rotate(-4deg)}90%{transform:rotate(3deg)}}
@keyframes spin{to{transform:rotate(1turn)}}
@keyframes drift{from{left:-140px}to{left:110%}}
@keyframes prize-up{0%{transform:translateY(50px) scale(.3);opacity:0}100%{transform:none;opacity:1}}

@media (min-width:600px){
  .memory{grid-template-columns:repeat(4,minmax(0,1fr));max-width:640px}
  .words{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}
  .word-card{min-height:168px}
  .word-card .pic{font-size:70px}
}
@media (max-width:380px){
  .logo-text small{display:none}
  .pill{padding:0 9px 0 6px;font-size:16px;gap:4px}
  .pill svg{width:21px;height:21px}
}
@media (max-width:345px){ .logo-text{display:none} }
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
  .cloud{display:none}
}

/* ---------- yol haritası ve duraklar ---------- */
.road{position:relative;display:flex;align-items:center;gap:0;overflow-x:auto;padding:14px 6px 20px;margin:0 -6px 12px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.road::-webkit-scrollbar{display:none}
.road-line{flex:none;width:22px;height:8px;background:var(--paper);border-block:2px solid var(--edge)}
.stop{position:relative;flex:none;width:76px;height:76px;border-radius:50%;background:var(--paper);border:2px solid var(--edge);box-shadow:0 5px 0 var(--lip);display:grid;place-items:center;padding:0;font-size:38px;line-height:1;transition:transform .08s,box-shadow .08s}
.stop:active{transform:translateY(3px);box-shadow:0 1px 0 var(--lip)}
.stop.done{background:var(--good-soft)}
.stop.now{width:92px;height:92px;font-size:46px;background:var(--sun);box-shadow:0 5px 0 var(--lip),0 0 0 6px var(--hl);animation:breathe 1.8s ease-in-out infinite}
.stop.locked{opacity:.55}
.stop.locked .stop-ico{filter:grayscale(1)}
.stop.soft{animation:boing .5s}
.stop-n{position:absolute;bottom:-12px;left:50%;transform:translateX(-50%);min-width:24px;padding:0 6px;border-radius:99px;background:var(--paper);border:2px solid var(--edge);font-family:var(--font-display);font-weight:800;font-size:13px;line-height:1.5;color:var(--text)}
.stop-ok{position:absolute;top:-6px;right:-4px;width:26px;height:26px;border-radius:50%;background:var(--go);color:var(--on-candy);display:grid;place-items:center;border:2px solid var(--paper)}
.stop-ok svg{width:15px;height:15px}
.teach-line{margin-top:6px;font-family:var(--font-display);font-weight:700;font-size:clamp(18px,5.4vw,24px);color:var(--text-soft)}
.field.quiz{gap:14px;flex-wrap:nowrap}
.item.big{--big:min(calc(var(--item) * 1.12),calc((100vw - 64px) / 3));width:var(--big);height:var(--big);font-size:calc(var(--big) * .72);touch-action:manipulation}
.item.chosen{background:var(--good-soft);box-shadow:0 5px 0 var(--lip),0 0 0 6px var(--go);transform:scale(1.06)}
.chant{display:grid;gap:10px;width:100%;max-width:440px}
.chant-row{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:12px;text-align:left;padding:8px 14px 8px 10px;background:var(--paper);border:2px solid var(--edge);border-radius:20px;box-shadow:0 4px 0 var(--lip);transition:transform .15s,background .15s}
.chant-pic{font-size:clamp(40px,min(12vw,7svh),56px);line-height:1}
.chant-text{font-family:var(--font-display);font-weight:800;font-size:clamp(16px,4.8vw,22px);line-height:1.15}
.chant-row.on{background:var(--sun);color:var(--on-candy);transform:scale(1.04)}
.chant-row.bounce .chant-pic{animation:boing .55s}
@media (orientation:landscape) and (max-height:420px){ .chant{gap:6px} .chant-row{padding:4px 12px 4px 8px;gap:10px} .chant-pic{font-size:clamp(28px,9svh,40px)} }   /* yatay küçük telefonda dört satırlık şarkı kaymadan sığar */
@media (orientation:landscape) and (max-height:420px){ .teach:has(.teach-line) .teach-pic{font-size:min(16vw,23svh,120px)} .teach:has(.teach-line) .teach-line{margin-top:2px} }   /* örnek cümleli kelime kartı da sığar */
.stop-done{display:grid;justify-items:center;gap:10px}
.stop-done-ico{font-size:clamp(64px,20vw,96px);line-height:1;animation:hop 1.2s ease-in-out 2}
.learned-row{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
.learned-row .r-item b{overflow-wrap:normal;word-break:normal}   /* kelime ortadan bölünmez ("Monda-y"); sığmayan küçültülür */
.done-main .learned-row.many.lots{gap:5px}
.done-main .learned-row.many.lots .r-item{width:calc((min(100vw,430px) - 64px) / 5);max-width:66px;padding:4px 1px 3px;border-radius:14px}
.done-main .learned-row.many.lots .r-item .pic{font-size:calc(var(--item) * .3)}
.done-main .learned-row.many.lots .r-item b{font-size:11px}
@media (prefers-reduced-motion:reduce){ .stop.now{box-shadow:0 5px 0 var(--lip),0 0 0 8px var(--sun)} }

/* ---------- durak oyunları ve hediyeler ---------- */
/* konu grupları */
.groups{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:14px 12px;margin-bottom:26px}
.gcard{position:relative;display:grid;justify-items:center;gap:3px;padding:14px 10px 12px;border-radius:26px;border:2px solid var(--edge);background:var(--cat);color:var(--on-candy);box-shadow:0 6px 0 var(--lip);text-align:center;transition:transform .08s,box-shadow .08s}
.gcard:active{transform:translateY(3px);box-shadow:0 2px 0 var(--lip)}
.gcard .g-ico{font-size:54px;line-height:1.05}
.gcard b{font-family:var(--font-display);font-size:18px;line-height:1.15}
.gcard small{font-weight:700;font-size:13px;opacity:.85}
.g-bar{width:100%;height:10px;border-radius:6px;background:rgba(255,255,255,.5);overflow:hidden;margin-top:6px}
.g-bar i{display:block;height:100%;background:#FFFFFF;border-radius:6px}
.g-n{font-weight:800;font-size:13px;font-variant-numeric:tabular-nums}
.group-head{display:flex;align-items:center;gap:12px;margin-block:4px 10px;padding:10px 14px;border-radius:24px;border:2px solid var(--edge);background:var(--cat);color:var(--on-candy);box-shadow:0 5px 0 var(--lip)}
.group-head .g-ico{font-size:44px;line-height:1}
.group-head h2{font-size:clamp(19px,6.4vw,24px);line-height:1.1;color:inherit;overflow-wrap:anywhere}
.group-head .en{font-family:var(--font-display);font-weight:700;font-size:15px;opacity:.85}
.group-head .g-title{min-width:0;flex:1}
.group-head .learned{font-weight:800;font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap}
.back-btn{flex:none;width:52px;height:52px;border-radius:18px;border:2px solid var(--edge);background:var(--paper);color:var(--text);box-shadow:0 3px 0 var(--lip);display:grid;place-items:center;padding:0}
.back-btn svg{width:28px;height:28px}
.road.wrap{flex-wrap:wrap;overflow:visible;row-gap:22px;padding:18px 6px 26px;margin:0}
/* konu yolu: manzaranın içinden kıvrılan patika. Koyu modda da gündüz renkleri (yerel açık renk değişkenleri). */
.road.trail{display:block;position:relative;overflow:hidden;padding:0;margin:0 auto 12px;max-width:640px;border-radius:28px;border:3px solid rgba(255,255,255,.85);box-shadow:0 5px 0 rgba(30,42,74,.2);background:var(--ground);isolation:isolate;
  --paper:#FFFFFF;--paper-2:#EAF4FF;--edge:rgba(30,42,74,.13);--lip:rgba(30,42,74,.2);--line:#2B3760;--text:#1E2A4A;--text-soft:#4D5C82;--good-soft:#C9F3D9;--hl:#FFE27A;--sun:#FFC52E;--go:#3CC46E;--on-candy:#1E2A4A;color:#1E2A4A;
  --rf:#F8E4B4;--re:#DDB877;--rd:rgba(176,124,62,.55);--dash:2 17;--amp:min(28%,150px)}
.road.trail::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;background-image:radial-gradient(circle,rgba(46,120,40,.16) 0 2.5px,transparent 3.5px),radial-gradient(circle,rgba(255,255,255,.3) 0 2px,transparent 3px);background-size:44px 44px,58px 58px;background-position:8px 12px,30px 34px}
.road.trail.asphalt{--rf:#7A8496;--re:#545D70;--rd:#FFFFFF;--dash:14 16}
.trail-sky{position:absolute;left:0;right:0;top:0;height:150px;overflow:hidden;pointer-events:none}
.trail-sky::after{content:'';position:absolute;left:0;right:0;bottom:0;height:46px;background:linear-gradient(transparent,var(--g1))}
.trail-path{position:absolute;left:0;top:0;pointer-events:none;overflow:visible}
.trail-path path{fill:none;stroke-linecap:round;stroke-linejoin:round}
.tp-edge{stroke:var(--re);stroke-width:50}
.tp-fill{stroke:var(--rf);stroke-width:40}
.tp-dash{stroke:var(--rd);stroke-width:5;stroke-dasharray:var(--dash)}
.tp-meas{stroke:none}
.trail .stop{position:absolute;left:calc(50% + var(--o) * var(--amp));top:var(--y);margin:-38px 0 0 -38px;z-index:2}
.trail .stop.now{margin:-46px 0 0 -46px}
.trail .stop.locked{opacity:.75}
.tdec{position:absolute;left:calc(50% + var(--s) * (var(--amp) + 40px) + var(--j));top:var(--y);transform:translate(-50%,-50%);font-size:44px;line-height:1;pointer-events:none;z-index:1;filter:drop-shadow(0 4px 0 rgba(30,70,30,.16))}
.tdec.sm{font-size:30px}
.tdec.far{display:none;left:calc(50% + var(--s) * (var(--amp) + 40px + (50% - var(--amp) - 40px) * .58))}
.tdec.sway{animation:tsway 4.5s ease-in-out infinite;transform-origin:50% 100%}
@keyframes tsway{0%,100%{transform:translate(-50%,-50%) rotate(-4deg)}50%{transform:translate(-50%,-50%) rotate(4deg)}}
@media (min-width:640px){ .tdec.far{display:block} }
.trail-bubu{position:absolute;left:0;top:0;width:52px;z-index:3;pointer-events:none;transform:translate(var(--bx,-200px),var(--by,0)) translate(-50%,-86%)}
.trail-bubu::after{content:'';position:absolute;left:12%;right:12%;bottom:-2px;height:9px;border-radius:50%;background:rgba(40,60,30,.22);z-index:-1}
.tb-in{display:block}
.tb-in.flip{transform:scaleX(-1)}
.trail-bubu .owl{display:block;width:100%;height:auto;animation:bob 2.6s ease-in-out infinite}
.trail-bubu.walk .owl{animation:twaddle .3s ease-in-out infinite alternate}
.trail-bubu.cheer .owl{animation:hop 1.2s ease-in-out 3}
@keyframes twaddle{from{transform:rotate(-8deg) translateY(0)}to{transform:rotate(8deg) translateY(-5px)}}
@media (prefers-reduced-motion:reduce){ .tdec.sway,.trail-bubu .owl,.trail-bubu.cheer .owl{animation:none} }
/* büyük-küçük, yer bildirme resimleri; Nini says; kitap; konu hediyesi */
.prep{position:relative;display:inline-block;width:1.12em;height:1.12em;vertical-align:middle}
.prep .emo{position:absolute;transform:translate(-50%,-50%)}
.prep .pb{font-size:.6em;left:50%;top:60%;z-index:2}
.prep .pc{font-size:.46em;left:50%;top:30%;z-index:1}
.book-page .bk-in{width:1.3em;height:1.25em}.book-page .bk-in .pb{font-size:.78em;top:66%}.book-page .bk-in .pc{font-size:.58em;top:30%}   /* kısa kitap: kutunun içindeki oyuncak */
.prep.p-on .pb{top:70%}.prep.p-on .pc{top:24%;z-index:3}
.prep.p-under .pb{top:32%}.prep.p-under .pc{top:78%}
.prep.p-next .pb{left:32%;top:56%}.prep.p-next .pc{left:76%;top:62%}
.yn-btn.freeze{background:var(--sun);font-size:46px;line-height:1}
.book-page{font:inherit;color:inherit;cursor:pointer;max-width:min(92vw,460px);padding-block:6px 10px}
.book-page.qa-model .qa-show{font-size:min(22vw,10.5svh,100px)}
.book-page.qa-model .qa-show.many{font-size:min(12vw,7svh,58px)}
.book-page .teach-line{font-size:clamp(17px,4.6vw,22px);font-weight:800;line-height:1.22}
.book-page .teach-line + .teach-line{color:var(--text)}
.gift.big .gift-big{font-size:1.5em}
.g-gift{position:absolute;top:-12px;right:-8px;font-size:34px;line-height:1;filter:drop-shadow(0 2px 0 var(--lip))}
/* evcil dost: altı düğme, gezi yerleri, saklambaç, arkadaş ziyareti */
.pet-actions{gap:6px}
.pet-do{width:min(74px,calc((100vw - 32px - 30px) / 4));height:min(74px,calc((100vw - 32px - 30px) / 4));font-size:36px;border-radius:22px}
.pet-actions{gap:12px}
.pet-do.soft{animation:boing .5s}
.step:empty{filter:none}
@media (orientation:landscape) and (max-height:540px){ .pet-actions{flex-wrap:wrap;justify-content:center;align-content:center;gap:6px} .pet-do{width:56px;height:56px} }
.pet-scene.park.p-beach{background:linear-gradient(#9ED8FF,#D6F0FF 46%,#4FB4E8 46%,#7CCBF2 62%,#F6DFA4 62%)}
.pet-scene.park.p-farm{background:linear-gradient(#BFE4FF,#E6F5FF 62%,#A6D96A 62%)}
.pet-scene.park.p-forest{background:linear-gradient(#BFE6C9,#E2F5E6 62%,#5FAE5A 62%)}
.pet-scene.park.p-yard{background:linear-gradient(var(--wall),var(--wall2) 62%,#8BD873 62%)}
.pet-scene.park.p-farm .puddle{background:#8A5A33}
.pet-scene.park.p-forest .puddle{background:#C9772B}
.park-obj.big{font-size:clamp(58px,17vw,96px)}
/* saklambaç: eşyaların yeri ve boyu JS ile oda resmine göre verilir (layoutHide → placeOnRoom); yüzdeler eşyanın kendi çiziminin birimidir */
.hide-room{padding:0}
.hide-obj{position:absolute;left:30%;bottom:6%;width:30%;aspect-ratio:1;z-index:2;background:none;border:0;padding:0;border-radius:14px;transform-origin:50% 100%}
.hide-obj > svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.ho-back{z-index:1}.ho-front{z-index:3}
.ho-slot{position:absolute;inset:0;z-index:2;pointer-events:none}
.hide-obj[data-rel="on"] .ho-slot{z-index:4}
.hide-obj.soft{animation:boing .5s}
.hide-obj.hint-glow{box-shadow:0 0 0 4px var(--paper),0 0 0 10px var(--sun);background:rgba(255,255,255,.35)}
.hide-pet{position:absolute;display:block;pointer-events:none;animation:pop-in .4s;transform-origin:50% 100%}
.hide-pet .pet-box{width:100%}
/* dostun boyu her yerde aynı (56 birim); altında saklanırken biraz büzülür (45 birim) */
[data-o="bed"] .rel-under{width:30%;left:33%;bottom:0}
[data-o="bed"] .rel-on{width:37.3%;left:31%;bottom:62%}
[data-o="box"] .rel-in{width:80%;left:10%;bottom:23%}
[data-o="box"] .rel-next{width:80%;left:101%;bottom:-2%}
[data-o="chair"] .rel-on{width:93.3%;left:3.3%;bottom:43%}
[data-o="chair"] .rel-under{width:75%;left:12.5%;bottom:0}
.friend-room{justify-content:flex-start;padding-left:8%}
/* kapı duvarın içinde; yeri JS ile oda resmine göre verilir (placeOnRoom) */
.door{position:absolute;left:43%;top:18%;width:24%;height:51%;z-index:1;background:none;border:0;padding:0;border-radius:8px 8px 0 0}
.door-art{position:absolute;inset:0;width:100%;height:100%;display:block}
.door-panel{position:absolute;left:11%;top:6.9%;width:78%;height:93.1%;transform-origin:0 50%;transition:transform .7s cubic-bezier(.3,1.2,.5,1);pointer-events:none}
.door-panel svg{display:block;width:100%;height:100%}
.door.open .door-panel{transform:perspective(420px) rotateY(-74deg)}
.door.open{pointer-events:none}
.door.hint-glow{box-shadow:0 0 0 4px var(--paper),0 0 0 10px var(--sun)}
@media (prefers-reduced-motion:reduce){ .door-panel{transition:none} }
.friend{position:absolute;right:6%;bottom:6%;z-index:3;--pw:clamp(84px,26vw,150px)}
.friend[hidden]{display:none}
.friend-room .host{--pw:clamp(90px,28vw,160px)}
/* ---------- hareket: ezilme-uzama, gölge, çevre canlılığı ---------- */
@keyframes petjump{0%{transform:scale(var(--grow))}14%{transform:scale(calc(var(--grow) * 1.09),calc(var(--grow) * .88))}38%{transform:scale(calc(var(--grow) * .93),calc(var(--grow) * 1.1)) translateY(-17%)}52%{transform:scale(calc(var(--grow) * .96),calc(var(--grow) * 1.05)) translateY(-13%)}70%{transform:scale(calc(var(--grow) * 1.11),calc(var(--grow) * .86))}85%{transform:scale(calc(var(--grow) * .98),calc(var(--grow) * 1.03))}100%{transform:scale(var(--grow))}}
@keyframes shadowjump{38%,52%{transform:scaleX(.62);opacity:.5}70%{transform:scaleX(1.12);opacity:1}}
.pet-box.happy::after{animation:shadowjump .7s cubic-bezier(.3,1.5,.5,1)}
@keyframes petbob{0%,100%{transform:translateY(0) scaleY(1)}50%{transform:translateY(-2.4%) scaleY(1.012)}}
@keyframes gallop{0%,100%{transform:scale(var(--grow)) translateY(0) rotate(0)}25%{transform:scale(calc(var(--grow) * 1.04),calc(var(--grow) * .95)) translateY(0) rotate(3deg)}60%{transform:scale(calc(var(--grow) * .97),calc(var(--grow) * 1.05)) translateY(-7%) rotate(-3deg)}}
@keyframes munch{from{transform:translateY(0) rotate(0)}to{transform:translateY(1.6%) rotate(1.6deg)}}
@keyframes wagfast{50%{transform:rotate(22deg)}}
@keyframes sway{0%,100%{transform:rotate(-2.5deg)}50%{transform:rotate(2.5deg)}}
@keyframes flutter{0%,100%{transform:translate(0,0) rotate(-6deg)}25%{transform:translate(7px,-9px) rotate(5deg)}50%{transform:translate(-3px,-15px) rotate(-4deg)}75%{transform:translate(-8px,-5px) rotate(6deg)}}
@keyframes wingbeat{50%{transform:scaleX(.72)}}
@keyframes birdhop{0%,70%,100%{transform:translateY(0)}78%{transform:translateY(-9px) rotate(-5deg)}86%{transform:translateY(0)}93%{transform:translateY(-5px) rotate(4deg)}}
@keyframes waves{to{background-position:64px 0,-48px 0}}
@keyframes cloudsdrift{to{background-position:520px 0,-380px 0}}
@keyframes ripple{0%{transform:scale(.3);opacity:.9}100%{transform:scale(1.15);opacity:0}}
@keyframes rainfall{to{background-position:-14px 46px}}
@keyframes snowfall{to{background-position:8px 52px,-10px 64px}}
@keyframes sunspin{to{transform:rotate(1turn)}}
@keyframes sunglow{50%{box-shadow:0 0 0 0 rgba(255,214,90,0),inset 0 0 26px rgba(255,230,140,.95)}}
@keyframes boatrock{0%,100%{transform:rotate(-4deg) translateY(0)}50%{transform:rotate(4deg) translateY(-3px)}}
@media (prefers-reduced-motion:no-preference){
  .walker.run .pet-box,.walker.chase .pet-box{animation:gallop .34s ease-in-out infinite}
  .pet-box.eating > svg.pet{animation:munch .3s ease-in-out infinite alternate}
  .pet-box.happy .pet .tail{animation:wagfast .28s ease-in-out infinite}
  .park-obj:not(.ball){transform-origin:50% 100%;animation:sway 3.4s ease-in-out infinite}
  .park-obj[data-key="animals:butterfly"]{animation:flutter 4.2s ease-in-out infinite}
  .park-obj[data-key="animals:butterfly"] > *{display:inline-block;animation:wingbeat .32s ease-in-out infinite}
  .park-obj[data-key="animals:bird"],.park-obj[data-key="animals:frog"],.park-obj[data-key="animals:rabbit"],.park-obj[data-key="animals:duck"]{animation:birdhop 3.8s ease-in-out infinite}
  .park-obj[data-key="vehicles:boat"]{animation:boatrock 3s ease-in-out infinite}
  .park-obj[data-key="nature:sun"] > *{display:inline-block;animation:sunspin 26s linear infinite}
  .park-obj.bounce{animation:none}
  .pet-scene.park::before{animation:cloudsdrift 60s linear infinite}
  .pet-scene.park.p-beach::after{animation:waves 5s linear infinite}
  .puddle::after{animation:ripple 2.4s ease-out infinite}
  .window[data-wx="rainy"]::after{animation:rainfall .5s linear infinite}
  .pet-scene.park.wx-rainy::after{animation:rainfall .5s linear infinite}
  .window[data-wx="snowy"]::after{animation:snowfall 3.2s linear infinite}
  .window[data-wx="sunny"] .emo{animation:sunspin 30s linear infinite}
  .window[data-wx="sunny"]{animation:sunglow 3.6s ease-in-out infinite}
  .rain{display:none}   /* duş artık gerçek damlalarla çiziliyor; çizgili yağmur yalnızca azaltılmış harekette */
}
/* gökyüzünde süzülen bulutlar (dış mekân sahneleri) */
.pet-scene.park::before{content:"";position:absolute;left:0;right:0;top:4%;height:34%;pointer-events:none;opacity:.9;
  background:radial-gradient(ellipse 34px 13px at 60px 22px,#FFFFFF 98%,transparent),radial-gradient(ellipse 22px 16px at 78px 14px,#FFFFFF 98%,transparent),
             radial-gradient(ellipse 28px 11px at 300px 44px,rgba(255,255,255,.85) 98%,transparent),radial-gradient(ellipse 18px 13px at 316px 37px,rgba(255,255,255,.85) 98%,transparent);
  background-size:520px 100%,520px 100%,380px 100%,380px 100%;background-repeat:repeat-x}
.pet-scene.park.p-yard::before{display:none}
/* yağmurlu gezi: güneş yok, gök bulutlu, yağmur yağar · karlı gezi: kartopu */
.pet-scene.park.wx-rainy .sb-sun,.pet-scene.park.wx-rainy .sb-rays{display:none}
.pet-scene.park.wx-rainy .pet-bgw > i{background:linear-gradient(rgba(58,76,108,.42),rgba(58,76,108,.14) 62%)}
.pet-scene.park.wx-rainy::after{content:"";position:absolute;inset:0;z-index:3;pointer-events:none;opacity:.55;
  background:repeating-linear-gradient(107deg,transparent 0 9px,rgba(255,255,255,.6) 9px 10.5px,transparent 10.5px 14px);background-size:14px 46px}
.snowball{display:block;width:1em;height:1em;margin:auto;border-radius:50%;background:radial-gradient(circle at 34% 30%,#FFFFFF 0 38%,#E6F2FC 66%,#B7D3EC);box-shadow:inset -.06em -.1em 0 rgba(110,150,195,.35),0 .04em .1em rgba(40,70,110,.25)}
/* sahilde dalga köpüğü */
.pet-scene.park.p-beach::after{content:"";position:absolute;left:0;right:0;top:46%;height:16%;pointer-events:none;
  background:radial-gradient(ellipse 22px 5px at 32px 30%,rgba(255,255,255,.75) 96%,transparent),radial-gradient(ellipse 16px 4px at 24px 72%,rgba(255,255,255,.6) 96%,transparent);
  background-size:64px 100%,48px 100%;background-repeat:repeat-x}
.puddle{overflow:visible}
.puddle::after{content:"";position:absolute;inset:8% 14%;border-radius:50%;border:2px solid rgba(255,255,255,.75);opacity:0}
/* pencerede hava: yağmur çizgileri, kar taneleri */
.pet-scene .window{overflow:hidden}
.pet-scene .window::after{content:"";position:absolute;inset:0;pointer-events:none}
.window[data-wx="rainy"]::after{background:repeating-linear-gradient(107deg,transparent 0 9px,rgba(255,255,255,.75) 9px 10.5px,transparent 10.5px 14px);background-size:14px 46px}
.window[data-wx="snowy"]::after{background:radial-gradient(circle 2.2px at 8px 10px,#FFFFFF 98%,transparent),radial-gradient(circle 1.6px at 22px 34px,#FFFFFF 98%,transparent);background-size:30px 52px,36px 64px}
.window[data-wx="rainy"]{background:linear-gradient(#7FA9CC,#B5CEE2)}
.window[data-wx="snowy"]{background:linear-gradient(#A9C9E8,#E4F0FA)}
/* ---------- evcil dost: canlı beden hareketleri ---------- */
.pet .head,.pet .torso,.pet .ear,.pet .foam{transform-box:view-box}
.pet .head{transform-origin:100px 136px}
.pet .torso{transform-origin:100px 198px}
.pet .foam > circle{fill:#FFFFFF;stroke:#A9D8F7;stroke-width:1.6}
.pet-box.c0 .pet .f0,.pet-box.c1 .pet .f1,.pet-box.c2 .pet .f2,.pet-box.c3 .pet .f3{display:inline;animation:foam-in .45s cubic-bezier(.3,1.6,.5,1) backwards}
.pet-box.rinsing .pet .foam{animation:foam-off 1.2s ease-in forwards}
.pet-box.wet .pet .drips{display:inline}
.pet-box.wet .pet .drips path{animation:drip 1.1s ease-in infinite}
.pet-box.wet .pet .drips path:nth-child(2){animation-delay:.3s}.pet-box.wet .pet .drips path:nth-child(3){animation-delay:.55s}.pet-box.wet .pet .drips path:nth-child(4){animation-delay:.8s}
.pet-box.wet > svg.pet{filter:saturate(.9) brightness(.94)}
.pet-box.drying .pet .head{animation:headshake .32s ease-in-out infinite}
.pet-box.drying > svg.pet{animation:shiver .14s linear infinite}
.pet-box.fluffy > svg.pet{animation:fluff .6s cubic-bezier(.3,1.6,.5,1)}
@keyframes foam-in{from{transform:scale(.15);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes foam-off{0%{transform:translateY(0) scale(1);opacity:1}100%{transform:translateY(58px) scale(.55,.8);opacity:0}}
@keyframes drip{0%{transform:translateY(0);opacity:0}15%{opacity:1}100%{transform:translateY(26px);opacity:0}}
@keyframes headshake{0%,100%{transform:rotate(0)}25%{transform:rotate(-7deg)}75%{transform:rotate(7deg)}}
@keyframes shiver{0%,100%{transform:translateX(-1.2%)}50%{transform:translateX(1.2%)}}
@keyframes fluff{0%{transform:scale(.94)}60%{transform:scale(1.06)}100%{transform:scale(1)}}
@keyframes headidle{0%,62%,100%{transform:rotate(0)}70%{transform:rotate(-4deg)}80%{transform:rotate(-4deg)}90%{transform:rotate(3deg)}}
@keyframes breathing{0%,100%{transform:scaleY(1)}50%{transform:scale(1.015,1.035)}}
@keyframes headbreath{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.3px)}}
@keyframes eartwitch{0%,84%,100%{transform:rotate(0)}88%{transform:rotate(-9deg)}93%{transform:rotate(5deg)}}
@keyframes earflop{0%,100%{transform:rotate(0)}50%{transform:rotate(10deg)}}
@keyframes headnod{from{transform:rotate(0) translateY(0)}to{transform:rotate(5deg) translateY(4px)}}
@keyframes sleephead{0%,100%{transform:rotate(7deg) translateY(3px)}50%{transform:rotate(7deg) translateY(4.6px)}}
@keyframes scrubpath{0%{transform:translate(-34%,-20%) rotate(-12deg)}17%{transform:translate(28%,-34%) rotate(10deg)}34%{transform:translate(36%,18%) rotate(-8deg)}51%{transform:translate(-30%,30%) rotate(12deg)}68%{transform:translate(-36%,-12%) rotate(-10deg)}85%{transform:translate(20%,-6%) rotate(8deg)}100%{transform:translate(0,40%) rotate(0) scale(.6);opacity:0}}
@keyframes rubpath{0%{transform:translate(-40%,-34%) rotate(-8deg)}20%{transform:translate(38%,-26%) rotate(8deg)}40%{transform:translate(-36%,-6%) rotate(-8deg)}60%{transform:translate(36%,10%) rotate(8deg)}80%{transform:translate(-30%,28%) rotate(-6deg)}100%{transform:translate(0,44%) scale(.7);opacity:0}}
@keyframes showerdrip{to{background-position:0 22px}}
@media (prefers-reduced-motion:no-preference){
  .pet-box > svg.pet{animation:none}
  .pet .torso{animation:breathing 3.2s ease-in-out infinite}
  .pet .head{animation:headbreath 3.2s ease-in-out infinite,headidle 9s ease-in-out 2s infinite}
  .pet .ear-l{animation:eartwitch 6.5s ease-in-out infinite}
  .pet .ear-r{animation:eartwitch 8.3s ease-in-out 1.4s infinite}
  .pet-box.happy .pet .ear{animation:earflop .35s ease-in-out 2}
  .pet-box.eating > svg.pet{animation:none}
  .pet-box.eating .pet .head{animation:headnod .28s ease-in-out infinite alternate}
  .pet-box.sleeping > svg.pet{animation:none}
  .pet-box.sleeping .pet .head{animation:sleephead 3.6s ease-in-out infinite}
  .pet-box.sleeping .pet .torso{animation:breathing 3.6s ease-in-out infinite}
  .pet-box.sleeping .pet .ear{animation:none}
}
/* banyo: duş başlığı, gezen sabun ve havlu */
.showerhead{position:absolute;z-index:4;left:50%;top:-2%;width:26%;max-width:120px;height:9%;transform:translateX(-50%);background:linear-gradient(#DDE6EE,#AEBBC8);border:2px solid var(--edge);border-radius:6px 6px 40px 40px}
.showerhead::after{content:"";position:absolute;left:8%;right:8%;top:100%;height:260%;opacity:0;background:repeating-linear-gradient(90deg,transparent 0 7px,rgba(110,185,250,.75) 7px 9px);-webkit-mask-image:linear-gradient(#000,transparent);mask-image:linear-gradient(#000,transparent);transition:opacity .2s}
.showerhead.on::after{opacity:1}
.scrubber{position:absolute;z-index:5;left:50%;top:50%;width:0;height:0;pointer-events:none;font-size:clamp(40px,13vw,64px);line-height:1}
.scrubber > *{position:absolute;left:0;top:0;translate:-50% -50%;display:block}
.scrubber .towel{width:clamp(64px,22vw,110px);height:clamp(46px,15vw,76px)}
.scrubber[hidden]{display:none}
.scrubber.soaping{animation:scrubpath 1.9s ease-in-out forwards}
.scrubber.toweling{animation:rubpath 1.3s ease-in-out forwards}
.scrubber.soaping,.scrubber.toweling{width:clamp(120px,40vw,220px);height:clamp(130px,42vw,230px);translate:-50% -55%}
.scrubber.soaping > *,.scrubber.toweling > *{left:50%;top:50%}
.pet-scene.bathroom .rain{display:none}
/* oyuncak oyunu: sahnede oynanan oyuncaklar ve ipleri */
.play-layer{position:absolute;inset:0;z-index:1;pointer-events:none}
.play-toy{position:absolute;left:0;top:0;font-size:clamp(40px,13vw,64px);line-height:1;will-change:transform;filter:drop-shadow(0 3px 2px rgba(20,30,60,.2))}
.play-toy.kite{font-size:clamp(50px,16vw,80px)}
.play-toy.front{z-index:3}
.pet-scene .walker{z-index:2}
.play-layer:has(.front){z-index:3}
.play-toy.leaving{pointer-events:none}
.play-strings{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;overflow:visible}
.play-strings path{fill:none;stroke:rgba(60,60,80,.75);stroke-width:1.6;stroke-linecap:round}
.pet-box.lookup .pet .head{animation:none;transform:rotate(-8deg) translateY(-3px)}
.pet-box.hugging .pet .eyes-open{display:none}
.pet-box.hugging .pet .eyes-closed{display:inline}
.pet-box.hugging .pet .head{animation:hugtilt 1.3s ease-in-out}
.pet-box.hugging > svg.pet{animation:hugsqueeze 1.3s ease-in-out}
.pet-box.tapping > svg.pet{animation:taphop .22s ease-out}
@keyframes hugtilt{0%,100%{transform:rotate(0)}30%,70%{transform:rotate(9deg) translateY(3px)}}
@keyframes hugsqueeze{0%,100%{transform:scale(1)}30%,70%{transform:scale(1.05,.97)}}
@keyframes taphop{50%{transform:translateY(-4%) scale(.98,1.03)}}
@keyframes floaty{0%,100%{translate:0 0}50%{translate:3px -6px}}
@media (prefers-reduced-motion:no-preference){ .play-toy.floaty > *{display:inline-block;animation:floaty 2.6s ease-in-out infinite} }
/* ısınma kartı, evde görev, ebeveyn raporu */
/* ana sayfa: büyük "Oyna" kartı ve üç kapı (4–6) */
.play-big{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:14px;width:100%;margin:-8px 0 20px;padding:14px 16px 14px 12px;border-radius:30px;border:3px solid #FFFFFF;background:linear-gradient(135deg,#5EDB8C,#2FB863);color:#FFFFFF;box-shadow:0 7px 0 #1E8C48,0 12px 24px rgba(30,140,72,.28);text-align:left;transition:transform .08s,box-shadow .08s}
.play-big:active{transform:translateY(4px);box-shadow:0 3px 0 #1E8C48}
.pb-art{position:relative;width:86px;height:86px;border-radius:50%;background:var(--cat);border:3px solid #FFFFFF;display:grid;place-items:center;box-shadow:0 4px 0 rgba(0,0,0,.14)}
.pb-g{font-size:50px;line-height:1}
.pb-s{position:absolute;right:-8px;bottom:-6px;width:40px;height:40px;border-radius:50%;background:#FFFFFF;display:grid;place-items:center;font-size:24px;line-height:1;box-shadow:0 2px 0 rgba(0,0,0,.14)}
.pb-text{min-width:0}
.pb-text b{display:block;font-family:var(--font-display);font-size:clamp(30px,9vw,40px);line-height:1;text-shadow:0 2px 0 rgba(0,0,0,.15)}
.pb-text small{display:block;margin-top:4px;font-weight:800;font-size:15px;opacity:.95;overflow-wrap:anywhere}
.pb-go{width:70px;height:70px;border-radius:50%;background:#FFFFFF;color:#2FB863;display:grid;place-items:center;box-shadow:0 4px 0 rgba(0,0,0,.16);animation:breathe 1.6s ease-in-out infinite}
.pb-go svg{width:36px;height:36px;margin-left:4px}
.play-big::after{content:'';position:absolute;inset:-3px;border-radius:30px;border:4px solid #FFE27A;opacity:0;animation:pbring 2.4s ease-out infinite;pointer-events:none}
@keyframes pbring{0%{opacity:.9;transform:scale(1)}70%,100%{opacity:0;transform:scale(1.06)}}
@media (prefers-reduced-motion:reduce){.play-big::after,.pb-go{animation:none}}
.doors{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:26px}
.doors .gcard.scard,.doors .door-pet{padding:8px 6px 10px;border-radius:22px;gap:2px;align-content:start}
.doors .scard b,.doors .door-pet b{font-size:clamp(14px,4vw,17px)}
.doors .scard small[lang],.doors .g-n,.doors .door-pet small{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.doors .g-bar{height:7px;margin-top:4px}
.door-pet{display:grid;justify-items:center;grid-template-columns:none;min-height:0;text-align:center}
.door-pet .f-art{width:100%;height:auto;aspect-ratio:4/3;margin-bottom:4px;border-radius:16px;border:3px solid #FFFFFF;background:#FFE3EF;display:grid;place-items:center}
.door-pet .f-main{position:static;font-size:clamp(40px,12vw,58px);line-height:1}
#groups.kid .topic .g-n{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.warm-card{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;width:100%;margin:0 0 18px;padding:12px 16px;border-radius:24px;border:2px solid var(--edge);background:linear-gradient(135deg,#FFE48A,#FFC52E);color:#1E2A4A;box-shadow:0 5px 0 var(--lip);text-align:left}
.warm-card:active{transform:translateY(3px);box-shadow:0 2px 0 var(--lip)}
.warm-card > .emo{font-size:40px;line-height:1}
.warm-card b{display:block;font-family:var(--font-display);font-size:19px;line-height:1.15}
.warm-card small{font-weight:700;font-size:13px;opacity:.8}
.warm-card .w-play{width:44px;height:44px;border-radius:50%;background:var(--go);color:#fff;display:grid;place-items:center;box-shadow:0 3px 0 var(--lip)}
.warm-card .w-play svg{width:22px;height:22px}
/* okuldaki ünite */
.warm-card.unit-card{background:linear-gradient(135deg,#BFE3FF,#7CC2FF)}
.unit-page{display:grid;gap:12px}
.unit-sub{margin:0;font-weight:700;color:var(--text-soft)}
.unit-play{margin:0}
.unit-words{--item:clamp(76px,23vw,104px);display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
.unit-words .r-item{position:relative;width:calc(var(--item) * .9)}
.unit-words .r-item.known::after{content:"✓";position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;background:var(--go);color:#fff;font-weight:900;font-size:13px;display:grid;place-items:center;box-shadow:0 2px 0 var(--lip)}
.unit-tools,.group-tools{display:flex;justify-content:center;gap:10px;margin:6px 0}
.unit-themes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:8px 0}
.unit-themes button{display:flex;align-items:center;gap:6px;min-height:44px;padding:6px 10px;border-radius:14px;border:2px solid var(--edge);background:var(--paper);color:var(--text);font-weight:800;font-size:13px;text-align:left}
.unit-themes button[aria-pressed="true"]{background:var(--go);color:#fff}
.unit-themes .emo{font-size:20px}
/* karanlıkta dinle */
.dark-card{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:12px;width:100%;margin:4px 0 14px;padding:12px 16px;border-radius:22px;border:2px solid #3B4783;background:linear-gradient(135deg,#1B2452,#33438C);color:#F3F6FF;box-shadow:0 5px 0 #0E1430;text-align:left}
.dark-card:active{transform:translateY(3px);box-shadow:0 2px 0 #0E1430}
.dark-card > .emo{font-size:36px;line-height:1}
.dark-card b{display:block;font-family:var(--font-display);font-size:19px;line-height:1.15}
.dark-card small{font-weight:700;font-size:13px;opacity:.8}
.act-btn.dark-btn .emo{font-size:24px;line-height:1}
.dark-veil{position:fixed;inset:0;z-index:9000;background:#000;touch-action:none;user-select:none;-webkit-user-select:none;cursor:default}
.dv-moon{position:absolute;left:0;top:0;font-size:56px;line-height:1;opacity:.13;filter:grayscale(.3);animation:dv-drift 180s linear infinite alternate}
.dark-veil.asleep .dv-moon{opacity:.05;animation-play-state:paused}
@keyframes dv-drift{0%{transform:translate(12vw,18vh)}25%{transform:translate(62vw,30vh)}50%{transform:translate(30vw,62vh)}75%{transform:translate(70vw,74vh)}100%{transform:translate(16vw,46vh)}}
.dv-menu{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:grid;gap:14px;justify-items:center;width:min(86vw,360px)}
.dv-menu[hidden]{display:none}
.dv-info{margin:0;color:#8A93B8;font-weight:700;font-size:15px;text-align:center}
.dv-btns{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}
.dv-btn{display:inline-flex;align-items:center;gap:8px;min-height:52px;padding:8px 20px;border-radius:18px;border:2px solid #2A3157;background:#11152B;color:#B9C1E4;font-family:var(--font-display);font-weight:800;font-size:18px}
.dv-btn svg{width:22px;height:22px}
@media (prefers-reduced-motion:reduce){.dv-moon{animation:none;transform:translate(40vw,40vh)}}
/* "Neler biliyor?" */
.warm-card.special-card{background:linear-gradient(135deg,#FFD6E0,#FF9DB5)}
.warm-card.place-card{background:linear-gradient(135deg,#D9F7C8,#8FDB72)}
.g-know{position:absolute;top:-10px;right:-6px;padding:3px 8px;border-radius:12px;background:#FFFFFF;color:#2E7D32;border:2px solid var(--edge);font-size:12px;font-weight:800;line-height:1.2;box-shadow:0 2px 0 var(--lip)}
.kn-top{display:flex;align-items:center;gap:10px}
.kn-top .emo{font-size:30px;line-height:1}
.kn-dots{display:flex;gap:6px}
.kn-dots i{width:14px;height:14px;border-radius:50%;border:3px solid var(--line);background:var(--paper-2)}
.kn-dots i.full{background:var(--line)}
.kn-dots i.now{box-shadow:0 0 0 3px var(--sun)}
.kn-more{display:grid;place-items:center;min-height:120px}
.kn-more .emo{font-size:84px;animation:pop-in .5s}
.kn-sum{display:grid;gap:12px;justify-items:center;width:100%;max-width:520px}
.kn-h{margin:0;font-family:var(--font-display);font-size:22px;font-weight:800;text-align:center}
.kn-list{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
.kn-chip{display:grid;justify-items:center;gap:1px;min-width:92px;padding:8px 10px;border-radius:18px;border:2px solid var(--edge);background:var(--paper-2);color:var(--text);box-shadow:0 3px 0 var(--lip)}
.kn-chip .emo{font-size:30px;line-height:1.1}
.kn-chip b{font-size:14px;line-height:1.15}
.kn-chip small{font-size:12px;font-weight:800;opacity:.75}
.kn-chip.yes{background:#DDF5D0;color:#1E2A4A}
.kn-chip.yes small{color:#2E7D32;opacity:1}
.kn-note{margin:0;font-size:14px;font-weight:700;color:var(--text-soft);text-align:center}
.kn-have{display:flex;flex-wrap:wrap;gap:6px}
.kn-have > span{display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:12px;background:#DDF5D0;color:#1E2A4A;font-weight:800;font-size:13px}
.kn-btns{display:flex;flex-wrap:wrap;gap:8px}
/* çalışma kâğıdı: ekranda önizleme, yazdırınca yalnızca kâğıt */
#sheet-view{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:#5B6478}
.ws-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;padding:8px 12px calc(8px + env(safe-area-inset-top,0px));padding-top:max(8px,env(safe-area-inset-top,0px));background:var(--paper)}
.ws-bar .note{max-width:420px;text-align:center}
.ws-scroll{flex:1;overflow:auto;padding:14px 10px 40px;-webkit-overflow-scrolling:touch}
.ws-page{box-sizing:border-box;width:min(100%,794px);margin:0 auto;padding:28px 34px;background:#fff;color:#1E2A4A;border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.35);font-family:var(--font-body,'Nunito'),sans-serif}
.ws-head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;border-bottom:3px solid #1E2A4A;padding-bottom:8px}
.ws-head div{display:grid}
.ws-head b{font-family:var(--font-display);font-size:20px}
.ws-head span{font-size:13px;font-weight:700;color:#5B6478}
.ws-topic{text-align:right}
.ws-name{margin:10px 0 4px;font-weight:700;font-size:14px}
.ws-name i{display:inline-block;width:46%;border-bottom:1.5px solid #1E2A4A;margin:0 10px 0 4px}
.ws-name i.short{width:22%}
.ws-page section{margin-top:12px;break-inside:avoid}
.ws-page h3{display:flex;align-items:center;gap:8px;margin:0 0 6px;font-size:15px}
.ws-page h3 > span{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#1E2A4A;color:#fff;font-size:13px}
.ws-page h3 small{font-weight:700;color:#8790A6}
.ws-row{display:flex;align-items:center;gap:10px;margin:2px 0}
.ws-pic{flex:none;width:56px;text-align:center;font-size:38px;line-height:1.1}
.ws-trace{flex:1;min-width:0;height:60px}
.ws-trace line{stroke:#AEB6C8;stroke-width:1}
.ws-trace line.mid{stroke-dasharray:4 5}
.ws-trace text{font-family:'Nunito',sans-serif;font-weight:600;font-size:46px;letter-spacing:3px;fill:#EEF1F6;stroke:#7D879E;stroke-width:1.4;stroke-dasharray:2.5 3;stroke-linecap:round}
.ws-match{display:flex;justify-content:space-between;gap:20px;padding:0 6px}
.ws-match > div{display:grid;gap:6px}
.ws-dot{display:flex;align-items:center;gap:12px;min-height:44px}
.ws-dot i{width:10px;height:10px;border-radius:50%;background:#1E2A4A}
.ws-dot b{font-size:20px}
.ws-draw{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.ws-draw > div{display:grid;gap:4px;text-align:center}
.ws-draw span{display:block;height:120px;border:2px dashed #AEB6C8;border-radius:12px}
.ws-draw b{font-size:18px}
.ws-foot{margin-top:14px;padding-top:6px;border-top:1px solid #D5DAE5;font-size:11px;color:#5B6478}
@media (max-width:480px){ .ws-page{padding:16px 14px} .ws-pic{width:42px;font-size:30px} .ws-trace{height:48px} .ws-draw span{height:80px} }
@page{size:A4;margin:12mm}
@media print{
  body.sheet-open > *:not(#sheet-view){display:none !important}
  body.sheet-open{background:#fff !important}
  #sheet-view{position:static;display:block;background:#fff}
  #sheet-view .ws-bar{display:none}
  #sheet-view .ws-scroll{overflow:visible;padding:0}
  .ws-page{width:auto;margin:0;padding:0;box-shadow:none;border-radius:0}
  .ws-trace{height:58px}
  .ws-pic{width:56px;font-size:36px}
  .ws-draw span{height:130px}
}
.home-task{display:none;align-items:center;gap:6px;margin:6px auto 0;padding:6px 14px;border-radius:999px;border:2px solid var(--edge);background:var(--paper);color:var(--text);font-weight:800;font-size:13px;box-shadow:0 3px 0 var(--lip)}
.home-task .emo{font-size:18px}
@media (min-height:620px){ .home-task{display:inline-flex} }
/* bitiş ekranı: kart kendi yüksekliğini korur (altındaki düğmenin üstüne binmez); ekran kısaysa süsler küçülür */
@media (orientation:portrait){
  .act-main.done-main{flex:0 0 auto;margin-block:auto}
}
@media (orientation:portrait) and (max-height:720px){
  .done-main .stop-done{gap:6px}
  .done-main .stop-done-ico{font-size:clamp(44px,13vw,64px)}
  .done-main .rating svg{width:40px;height:40px}
}
@media (orientation:portrait){
  .done-main .learned-row.few{flex-wrap:nowrap;width:100%}
  .done-main .learned-row.few .r-item{flex:1 1 0;width:auto;max-width:calc(var(--item) * .95)}
  .done-main .learned-row.many .r-item{width:calc(var(--item) * .74);padding:5px 2px 4px}
  .done-main .learned-row.many .r-item .pic{font-size:calc(var(--item) * .36)}
  .done-main .learned-row.many .r-item b{font-size:12px}
}
/* hikâye sonu öğüdü varken kısa dik ekranda büyük resim yerine öğüt kartı görünür */
@media (orientation:portrait) and (max-height:600px){
  #act:not(.nightly) .done-main .has-moral .stop-done-ico{display:none}
  .done-main .moral{padding:5px 10px}
}
/* çok kısa dik ekran (küçük telefon + tarayıcı çubukları): büyük resim gizlenir ki düğmeler ekranda kalsın */
@media (orientation:portrait) and (max-height:520px){
  #act:not(.nightly) .done-main .stop-done-ico{display:none}
  #act:not(.nightly) .done-main .rating svg{width:34px;height:34px}
  #act:not(.nightly) .done-main .gift{padding:5px 14px;font-size:18px}
  #act:not(.nightly) .done-main .learned-row .r-item{padding:4px 1px 3px}
  #act:not(.nightly) .done-main .learned-row .r-item .pic{font-size:calc(var(--item) * .32)}
}
/* yatay ve kısa ekran: bitiş kartı iki sütun (solda resim ve yıldızlar, sağda hediye ve öğrenilen kelimeler) */
@media (orientation:landscape) and (max-height:540px){
  #act:not(.nightly) .done-main .stop-done{grid-template-columns:auto auto;grid-template-areas:"ico gift" "stars learned";align-items:center;justify-content:center;gap:6px 16px}
  #act:not(.nightly) .done-main .stop-done-ico{grid-area:ico;font-size:clamp(38px,15svh,56px)}
  #act:not(.nightly) .done-main .rating{grid-area:stars;gap:4px}
  #act:not(.nightly) .done-main .rating svg{width:32px;height:32px}
  #act:not(.nightly) .done-main .gift{grid-area:gift;padding:5px 14px;font-size:18px}
  #act:not(.nightly) .done-main .learned-row{grid-area:learned;gap:5px;max-width:calc(var(--item) * 3.4)}
  #act:not(.nightly) .done-main .learned-row .r-item{flex:0 0 auto;width:calc(var(--item) * .62);padding:4px 1px 3px;border-radius:14px}
  #act:not(.nightly) .done-main .learned-row .r-item .pic{font-size:calc(var(--item) * .3)}
  #act:not(.nightly) .done-main .learned-row .r-item b{font-size:11px}
}
@media (orientation:landscape) and (max-height:540px) and (max-width:620px){
  .end-actions{gap:4px}
  .end-actions .big-round{width:52px;height:52px}
  .end-actions .big-act{font-size:12px}
}
.task-text{font-weight:800;font-size:17px;line-height:1.4;margin:6px 0 10px;color:var(--text)}
.report-btn{width:100%;margin:10px 0 4px}
.report-modal h3{font-size:17px;margin:16px 0 8px}
.rep-sum,.rep-levels{display:flex;flex-wrap:wrap;gap:8px;font-weight:700;font-size:14px;color:var(--text-soft)}
.rep-sum span,.rep-levels .lv{background:var(--paper-2);border-radius:12px;padding:6px 10px}
.rep-sum b,.rep-levels b{color:var(--text);font-size:17px}
.rep-levels .strong{box-shadow:inset 0 -3px 0 #46C36B}.rep-levels .mid{box-shadow:inset 0 -3px 0 #FFC52E}.rep-levels .weak{box-shadow:inset 0 -3px 0 #F0625A}
.rep-groups{display:grid;gap:6px}
.rep-g{display:grid;grid-template-columns:28px minmax(0,9.5em) minmax(40px,1fr) auto;align-items:center;gap:8px;font-weight:700;font-size:14px}
.rep-g .emo{font-size:22px;line-height:1}
.rep-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rep-bar{height:12px;border-radius:6px;background:var(--paper-2);overflow:hidden}
.rep-bar i{display:block;height:100%;background:var(--cat);border-radius:6px}
.rep-n{font-variant-numeric:tabular-nums;color:var(--text-soft)}
.rep-label{font-size:14px;font-weight:700;color:var(--text-soft);margin:10px 0 6px}
.rep-chips{display:flex;flex-wrap:wrap;gap:6px}
.rep-chip{display:inline-flex;align-items:center;gap:6px;background:var(--paper-2);border-radius:12px;padding:4px 10px 4px 6px;font-size:14px}
.rep-chip .pic{font-size:22px;line-height:1;display:grid;place-items:center;width:26px;height:26px}
.rep-chip small{color:var(--text-soft);font-weight:700}
/* çocuk profilleri */
.who{flex:0 0 auto;margin:-4px 0 0 auto;display:inline-flex;align-items:center;gap:6px;padding:4px 12px 4px 6px;border-radius:999px;border:2px solid var(--edge);background:var(--paper);color:var(--text);box-shadow:0 3px 0 var(--lip);font-size:14px}
.who .emo{font-size:24px;line-height:1}
.hero:has(.who){flex-wrap:wrap}
.hero:has(.who) .bubble{flex:1 1 0;min-width:0}
.hero .who{flex-basis:auto;width:max-content}
.hero:has(.who)::after{content:"";flex-basis:100%;order:2;height:0}
.hero .who{order:3}
.who-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:12px;margin:10px 0}
.who-card{display:grid;justify-items:center;gap:4px;padding:14px 8px;border-radius:22px;border:2px solid var(--edge);background:var(--paper-2);color:var(--text);box-shadow:0 4px 0 var(--lip);font-size:16px}
.who-card .emo{font-size:56px;line-height:1.05}
.who-card[aria-pressed="true"]{background:var(--sun);color:var(--on-candy)}
.prof-box{margin:14px 0 4px;padding:12px;border-radius:16px;background:var(--paper-2);display:grid;gap:10px}
.prof-title{margin:0;font-weight:800}
.prof-title small{display:block;font-weight:700;font-size:13px;color:var(--text-soft)}
.prof-list{display:flex;flex-wrap:wrap;gap:8px}
.prof{display:inline-flex;align-items:center;gap:6px;padding:6px 12px 6px 8px;border-radius:999px;border:2px solid var(--edge);background:var(--paper);color:var(--text);font-size:15px;min-height:44px}
.prof .emo{font-size:24px;line-height:1}
.prof[aria-pressed="true"]{background:var(--sun);color:var(--on-candy)}
.prof-edit{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.prof-edit input{flex:1 1 120px;min-width:0;min-height:42px;padding:6px 12px;border-radius:12px;border:2px solid var(--edge);background:var(--paper);color:var(--text);font:inherit;font-weight:700}
/* sınıflandırma, sayarak alışveriş, boyama */
.sort{display:grid;justify-items:center;gap:min(22px,3svh)}
.sort-item{background:var(--paper);border:2px solid var(--edge);border-radius:28px;box-shadow:0 6px 0 var(--lip);padding:8px 18px;font-size:min(30vw,17svh,140px);line-height:1.05;display:grid;place-items:center}
.sort-item.gone{visibility:hidden}
.sort-item.bounce > *{animation:boing .55s}
.sort-bins{display:flex;gap:min(22px,6vw)}
.bin-word{font-family:var(--font-display);font-weight:800;font-size:.62em;line-height:1;color:var(--text)}
.sort-bin{width:min(38vw,22svh,170px);aspect-ratio:1.15;border-radius:26px;border:3px dashed var(--line);background:var(--paper-2);box-shadow:0 5px 0 var(--lip);display:grid;place-items:center;padding:0;font-size:min(20vw,12svh,92px);line-height:1}
.emo.hatch{display:inline-block;position:relative;z-index:2;transform:scale(1.6);animation:hatchpop .55s cubic-bezier(.3,1.6,.5,1)}   /* yumurtadan çıkan civciv yumurtadan küçük görünmez */
@keyframes hatchpop{from{transform:scale(.5)}}
.sort-bin .bin-svg{width:1.12em;height:1.12em;display:block}
.sort-bin.soft{animation:boing .5s}
.sort-bin.chosen{border-style:solid;box-shadow:0 5px 0 var(--lip),0 0 0 7px var(--sun)}
.sort-bin.hint-glow{box-shadow:0 5px 0 var(--lip),0 0 0 9px var(--sun)}
/* ---- Gölge eşleştirme / Kime lazım? ---- */
.shw{display:grid;justify-items:center;gap:min(16px,2.6svh);width:100%}
.shw-row{display:flex;justify-content:center;gap:min(14px,3.6vw)}
.shw .item,.shw .shd{--t:min(calc(var(--item) * 1.02),calc((100vw - 76px) / 3),19svh);width:var(--t);height:var(--t);font-size:calc(var(--t) * .66)}
.shw-shadows{padding:10px 12px 12px;border-radius:26px;background:var(--paper-2);border:3px dashed var(--line);box-shadow:0 5px 0 var(--lip)}
.shw-shadows.awaiting{border-style:solid;border-color:var(--sun)}
.shd{position:relative;flex:none;border-radius:22px;border:0;background:rgba(255,255,255,.45);display:grid;place-items:center;padding:0;line-height:1}
.shd > *{pointer-events:none}
.shd .emo,.shd .svgpic{filter:brightness(0) opacity(.28)}          /* gölge: aynı resim, siyah ve soluk */
.shd.person .emo,.shd.person .svgpic{filter:none}                          /* "Kime lazım?": hedef, renkli kişi */
.shd.person{background:var(--paper);box-shadow:0 4px 0 var(--lip)}
.shd.lit .emo,.shd.lit .svgpic{filter:none}
.shd.lit{background:var(--good-soft)}
.shd.lit > .emo,.shd.lit > .svgpic{animation:pop-in .45s}
.shd .shd-got{position:absolute;right:-6px;bottom:-6px;font-size:.5em}
.shd.soft{animation:boing .5s}
.shd.hint-glow{box-shadow:0 0 0 4px var(--paper),0 0 0 10px var(--sun)}
/* ---- Nerede saklandı? (sahne ölçüsü --sw: yerleşimler sahnenin yüzdesi, resimler sahne genişliğiyle büyür) ---- */
.hs{--sw:min(100%,calc(44svh * 1.3333),560px);position:relative;width:var(--sw);aspect-ratio:4/3;border-radius:22px;overflow:hidden;border:5px solid #FFFAF0;box-shadow:0 5px 0 var(--lip),0 12px 26px rgba(70,40,10,.16);background:#CFE9F7;isolation:isolate}
.hs .sb-bg{position:absolute;inset:0;width:100%;height:100%}
.hs-o{position:absolute;display:block;pointer-events:none}
.hs-o svg{display:block;width:100%;height:100%}
.hs-big{left:10%;top:46%;width:46%;height:40%;z-index:3}
.hs-sb{left:58%;top:60%;width:24%;height:28%;z-index:4}
.hs-sf{left:58%;top:60%;width:24%;height:28%;z-index:6}
.hs-a{position:absolute;transform:translate(-50%,-50%);font-size:calc(var(--k,560px) * .13);line-height:1;pointer-events:none;z-index:7}
.hs-a.p-in{left:70%;top:62%;z-index:5}
.hs-a.p-on{left:33%;top:39%;z-index:7}
.hs-a.p-under{left:33%;top:77%;z-index:2}
.hs-a.p-next{left:91%;top:79%;z-index:7}
.hs-a.arrive{animation:pop-in .45s}
.hs-z{position:absolute;transform:translate(-50%,-50%);width:17%;aspect-ratio:1;border-radius:50%;border:3px dashed rgba(255,255,255,.95);background:rgba(255,255,255,.28);padding:0;z-index:8;box-shadow:0 0 0 2px rgba(58,42,30,.25)}
.hs-z.p-in{left:70%;top:60%}.hs-z.p-on{left:33%;top:38%}.hs-z.p-under{left:33%;top:76%}.hs-z.p-next{left:91%;top:78%}
.hs.awaiting .hs-z{background:rgba(255,236,140,.5);border-color:#fff}
.hs-z.soft{animation:boing .5s}
.hs-z.hint-glow{box-shadow:0 0 0 4px var(--paper),0 0 0 10px var(--sun)}
.hs-picks{display:flex;flex-wrap:wrap;gap:min(12px,3vw);justify-content:center}
.hs-pick{padding:0;border:0;background:none;border-radius:20px;flex:none}
.hs-pick .hs{--sw:min(calc((100vw - 52px) / 2),calc(25svh * 1.3333),260px);border-width:4px;border-radius:18px}
.hs-pick .hs-a{font-size:calc(var(--k,260px) * .18)}      /* küçük sahnede hayvan iri: yeri bir bakışta görülür */
.hs-pick.chosen .hs{box-shadow:0 5px 0 var(--lip),0 0 0 6px var(--go)}
.hs-pick.soft{animation:boing .5s}
.hs-pick.hint-glow .hs{box-shadow:0 5px 0 var(--lip),0 0 0 9px var(--sun)}
/* ---- Havaya göre giyin ---- */
.dr{display:grid;justify-items:center;gap:min(12px,2svh);width:100%}
.dr .sb-plate{width:min(100%,calc(40svh * 1.3333),520px)}
.dr-nini{position:absolute;left:50%;bottom:4%;width:40%;aspect-ratio:1;transform:translateX(-50%);z-index:5;padding:0;border:0;background:none;border-radius:50%}
.dr-nini > .emo{font-size:calc(var(--k,520px) * .36);line-height:1;display:block;pointer-events:none}
.dr-nini.awaiting{box-shadow:0 0 0 4px rgba(255,255,255,.8),0 0 0 9px var(--sun)}
.dr-w{position:absolute;transform:translate(-50%,-50%);line-height:1;pointer-events:none;z-index:6}
.dr-w.arrive{animation:pop-in .45s}
.dr-w.at-head{left:50%;top:6%;font-size:calc(var(--k,520px) * .17)}
.dr-w.at-eyes{left:50%;top:33%;font-size:calc(var(--k,520px) * .17)}
.dr-w.at-neck{left:50%;top:60%;font-size:calc(var(--k,520px) * .15)}
.dr-w.at-body{left:50%;top:72%;font-size:calc(var(--k,520px) * .2)}
.dr-w.at-legs{left:50%;top:86%;font-size:calc(var(--k,520px) * .14)}
.dr-w.at-hand{left:92%;top:70%;font-size:calc(var(--k,520px) * .1)}
.dr-w.at-feet{left:50%;top:100%;font-size:calc(var(--k,520px) * .13)}
.dr-w.at-umb{left:92%;top:2%;font-size:calc(var(--k,520px) * .2);z-index:4}
.dr-items{display:flex;gap:min(12px,3vw);justify-content:center}
.dr-items .item{--t:min(var(--item),calc((100vw - 84px) / 4));width:var(--t);height:var(--t);font-size:calc(var(--t) * .62)}
@media (orientation:landscape) and (max-height:540px){
  .shw .item,.shw .shd{--t:min(calc(var(--item) * .92),21svh)}
  .shw{gap:8px}
  .hs{--sw:min(100%,calc(62svh * 1.3333),560px)}
  .hs-picks{flex-wrap:nowrap}
  .hs-pick .hs{--sw:min(calc((100vw - 280px) / 3),calc(46svh * 1.3333),200px)}
  .dr .sb-plate{width:min(100%,calc(58svh * 1.3333),520px)}
  .dr-items{display:grid;grid-template-columns:auto auto;gap:6px 10px}
  .dr-items .item{--t:min(calc(var(--item) * .82),20svh)}
}
.field.count .item.gone{visibility:hidden}
.field.four.count{display:grid;grid-template-columns:repeat(4,auto);justify-content:center;gap:8px;padding:8px 8px 10px;border:2px solid var(--edge);border-radius:22px;box-shadow:0 6px 0 var(--lip);background:linear-gradient(transparent calc(50% - 3px),var(--wood-2) calc(50% - 3px),var(--wood-2) calc(50% + 3px),transparent calc(50% + 3px)),var(--wood)}   /* ürünler market rafında */
.field.four.count .item{--t:min(calc(var(--item) * .78),calc((100vw - 84px) / 4));width:var(--t);height:var(--t);font-size:calc(var(--t) * .59)}   /* raf dar ekrana sığar */
@media (orientation:landscape) and (max-height:540px){.field.four.count{grid-template-columns:repeat(4,auto);gap:6px 10px}.field.four.count .item{width:calc(var(--item) * .7);height:calc(var(--item) * .7);font-size:calc(var(--item) * .42)}}
.count-box{position:relative;display:grid;place-items:center;width:clamp(120px,min(40vw,24svh),180px);aspect-ratio:1.2;font-size:clamp(84px,min(30vw,18svh),140px);line-height:1}
.count-in{position:absolute;inset:6% 12% 34%;display:flex;flex-wrap:wrap;justify-content:center;align-content:flex-end;gap:0 2px;font-size:.2em;z-index:1}
.count-num{position:absolute;right:-6%;top:-6%;min-width:44px;height:44px;padding:0 8px;border-radius:999px;background:var(--sun);color:var(--on-candy);border:2px solid var(--edge);box-shadow:0 3px 0 var(--lip);display:grid;place-items:center;font-family:var(--font-display);font-size:26px;line-height:1}
.count-num:empty{display:none}
.count-num.bump{animation:bump .3s}
.paint{display:grid;place-items:center}
.paint-pic{display:grid;place-items:center;width:min(64vw,34svh,280px);aspect-ratio:1;background:var(--paper);border:2px solid var(--edge);border-radius:28px;box-shadow:0 6px 0 var(--lip);padding:8px}
.drawing{width:100%;height:100%;overflow:visible}
.drawing .fillme{fill:#FFFFFF;transition:fill .7s ease-out}
.paint-pic.painted .fillme{fill:var(--paint)}
.paint-pic.painted{animation:boing .6s .35s}
.paint-row{gap:14px}
@media (orientation:landscape) and (max-height:540px){
  .sort{grid-template-columns:auto auto;align-items:center;gap:20px}
  .sort-item{font-size:min(16vw,30svh,110px)}
  .sort-bin{width:min(20vw,36svh,150px);font-size:min(11vw,20svh,80px)}
  .paint-pic{width:min(34vw,56svh,240px)}
  .count-box{width:min(22vw,40svh,150px);font-size:min(16vw,30svh,110px)}
}
/* ---- sayılar: sayı kartı, dokunarak say, tren, roket, pasta, balonlar, ksilofon, rakam çizme ---- */
.teach.num .teach-pic{font-size:min(30vw,15svh,140px)}
.numcard{display:grid;justify-items:center;gap:.05em}
.nc-top{display:flex;align-items:center;gap:.16em}
.nc-top .digit{font-size:1em}
.nc-hands{display:flex;gap:.03em}
.hand-n{display:block;width:.5em;height:.6em;overflow:visible}
.nc-objs{display:flex;flex-wrap:wrap;justify-content:center;gap:.04em .06em;font-size:.25em;max-width:5.6em;line-height:1.1}
.nc-objs span{display:grid;animation:pop-in .3s calc(.4s + var(--k) * 90ms) both}
.teach.num .teach-line b{display:block;color:var(--text);font-weight:800}
.num-row{gap:14px}
.num-row.wait{visibility:hidden}
.num-row .item{width:calc(var(--item) * .88);height:calc(var(--item) * .88);font-size:calc(var(--item) * .6)}
.tc{--cols:3;--rows:1;--tch:36svh;--tc:min(calc((min(100vw,560px) - 44px - (var(--cols) - 1) * 10px) / var(--cols)),calc((var(--tch) - (var(--rows) - 1) * 10px) / var(--rows)),124px);
  display:flex;flex-wrap:wrap;justify-content:center;align-content:center;gap:10px;width:calc(var(--cols) * var(--tc) + (var(--cols) - 1) * 10px + 4px);max-width:100%}
.tc.n1{--cols:1}.tc.n2{--cols:2}.tc.n4{--cols:2;--rows:2}.tc.n5,.tc.n6{--rows:2}.tc.n7,.tc.n8{--cols:4;--rows:2}.tc.n9{--rows:3}.tc.n10{--cols:5;--rows:2}
.tc-item{position:relative;width:var(--tc);height:var(--tc);flex:none;padding:0;border:0;background:none;border-radius:22px;font-size:calc(var(--tc) * .8);line-height:1;display:grid;place-items:center;rotate:var(--r);filter:drop-shadow(0 3px 2px rgba(20,30,60,.18));-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.tc-item.soft{animation:boing .5s}
/* zemin: nesneler kendi yerlerinde durur (çimen, gölet, yol, saman) */
.tc.gr{--tc:min(calc((min(100vw,560px) - 84px - (var(--cols) - 1) * 10px) / var(--cols)),calc((var(--tch) - 30px - (var(--rows) - 1) * 10px) / var(--rows)),118px);
  width:calc(var(--cols) * var(--tc) + (var(--cols) - 1) * 10px + 40px);padding:12px 15px 18px;border-radius:38px;border:3px solid;box-shadow:0 6px 0 rgba(40,60,30,.16)}
.tc.gr-grass{border-color:#4E9F45;background:radial-gradient(ellipse at 50% 30%,#A6E07E,#72C25A 75%)}
.tc.gr-pond{border-color:#3C9ED3;background:radial-gradient(ellipse at 50% 35%,#B4ECFF,#62C3EE 78%)}
.tc.gr-road{border-color:#5B636E;background:repeating-linear-gradient(90deg,#F4F1E6 0 16px,transparent 16px 32px) 0 50%/100% 4px no-repeat,#7E8793}
.tc.gr-hay{border-color:#C1923C;background:repeating-linear-gradient(-24deg,#F2D57E 0 6px,#E4BC5E 6px 9px)}
.tc-n{position:absolute;right:0;top:0;min-width:calc(var(--tc) * .38);height:calc(var(--tc) * .38);padding:0 4px;border-radius:999px;background:var(--sun);color:var(--on-candy);border:2px solid var(--edge);box-shadow:0 2px 0 var(--lip);display:grid;place-items:center;font-family:var(--font-display);font-weight:800;font-size:calc(var(--tc) * .24);line-height:1;rotate:calc(var(--r) * -1);animation:pop-in .25s both}
.tc-n:empty{display:none}
.train{position:relative;width:100%;display:grid;justify-items:center;overflow:hidden;padding:14px 0 0;border:2px solid var(--edge);border-radius:var(--r-lg);box-shadow:0 6px 0 var(--lip);background:linear-gradient(var(--sky-deep),var(--sky))}
.train::after{content:"";width:100%;height:clamp(16px,4svh,30px);background:var(--hill-1)}   /* raylar çimenin üstünde */
.tr-set{display:flex;align-items:flex-end;gap:5px;--w:clamp(44px,min(14vw,13svh),92px);animation:train-in .9s cubic-bezier(.2,.8,.3,1) both}
.tr-loco{font-size:calc(var(--w) * 1.1);line-height:1;margin-bottom:calc(var(--w) * .02)}
.wagon{position:relative;flex:none;width:var(--w);height:calc(var(--w) * .92);margin-bottom:calc(var(--w) * .2);border-radius:16px 16px 10px 10px;border:3px solid var(--line);background:linear-gradient(to top,var(--d) 0 16%,var(--paper) 16%);display:grid;place-items:center;font-size:calc(var(--w) * .62);line-height:1}
.wagon::before,.wagon::after{content:"";position:absolute;bottom:calc(var(--w) * -.25);width:calc(var(--w) * .3);aspect-ratio:1;border-radius:50%;background:#9AA6C8;border:3px solid var(--line);box-sizing:border-box}
.wagon::before{left:9%}.wagon::after{right:9%}
.wagon.gap{border-style:dashed;background:var(--paper-2)}
.wagon.gap .digit{color:var(--text-soft);-webkit-text-stroke:0}
.wagon.soft{animation:boing .5s}
.tr-rail{width:100%;height:8px;border-top:4px solid #8A7A66;background:repeating-linear-gradient(90deg,#A8947A 0 10px,transparent 10px 26px);opacity:.85}
.train.go .tr-set{animation:train-out 1.5s cubic-bezier(.5,0,.9,.5) forwards}
@keyframes train-in{from{transform:translateX(110vw)}}
@keyframes train-out{to{transform:translateX(-125vw)}}
.rk{display:grid;gap:10px;justify-items:center;width:100%}
.rk-pad{position:relative;display:grid;place-items:center;width:min(60vw,24svh,220px);aspect-ratio:1.3}
.rk-ship{position:relative;display:grid;place-items:center;font-size:min(30vw,15svh,120px);line-height:1}
.rk-ship .emo{display:block;rotate:-45deg}
.rk-fire{position:absolute;left:50%;top:88%;width:.24em;height:.46em;translate:-50% 0;border-radius:50%/30% 30% 70% 70%;background:linear-gradient(#FFD23F,#FF8C1A 55%,#F2453D);opacity:0;transform-origin:50% 0}
.rk-now{position:absolute;right:0;top:2%;font-size:min(14vw,7.5svh,60px)}
.rk-now:empty{display:none}
.rk-now.bump{animation:bump .3s}
.rk.go .rk-ship{animation:rk-shake .12s linear 4,rk-up 1.7s .5s cubic-bezier(.6,0,.9,.4) forwards}
.rk.go .rk-fire{opacity:1;animation:rk-flame .12s linear infinite alternate}
@keyframes rk-shake{25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
@keyframes rk-up{to{transform:translateY(-130svh)}}
@keyframes rk-flame{to{transform:scaleY(1.35)}}
.rk-tiles{--c:5;--t:clamp(50px,min(16.5vw,10.5svh),84px);display:grid;grid-template-columns:repeat(var(--c),var(--t));gap:8px;justify-content:center}
.rk-tiles.n3{--c:3;--t:clamp(60px,min(22vw,12svh),96px)}
.rk-tile{width:var(--t);height:var(--t);padding:0;border-radius:18px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 4px 0 var(--lip);display:grid;place-items:center;font-size:calc(var(--t) * .62);line-height:1;touch-action:manipulation}
.rk-tile.soft{animation:boing .5s}
.rk-tile.lit{background:var(--d);box-shadow:0 4px 0 var(--lip),0 0 0 4px var(--sun)}
.rk-tile.lit .digit{color:#FFFFFF}
.cake-scene{position:relative;display:flex;align-items:flex-end;justify-content:center;gap:min(4vw,18px);width:100%;padding:0 0 26px}
.cake-scene::after{content:"";position:absolute;left:0;right:0;bottom:0;height:32px;z-index:1;border:2px solid var(--edge);border-radius:14px;box-shadow:0 5px 0 var(--lip);background:linear-gradient(var(--wood) 0 58%,var(--wood-2) 58%)}   /* masa */
.cake-pal{position:relative;z-index:0;display:grid;font-size:min(26vw,13svh,116px);line-height:1;margin-bottom:-12px}   /* misafir masanın arkasında */
.cake-pal.soft{animation:boing .5s}
.cake{position:relative;z-index:2;display:block;width:min(56vw,30svh,270px);padding:0;border:0;background:none;border-radius:20px;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.cake-svg{display:block;width:100%;height:auto;overflow:visible}
.cake-top{display:flex;justify-content:center;align-items:flex-end;gap:5%;height:min(15vw,8svh,68px);padding:0 14%;margin-bottom:-1.5%}
.candle{position:relative;display:block;flex:none;width:8%;min-width:8px;height:74%;border-radius:4px 4px 2px 2px;background:repeating-linear-gradient(135deg,var(--cc) 0 5px,#FFFFFF 5px 9px);border:2px solid var(--line);box-sizing:border-box}
.candle.in{transform-origin:50% 100%;animation:pop-in .3s both}
.flame{position:absolute;left:50%;bottom:100%;width:120%;aspect-ratio:.62;translate:-50% 0;border-radius:50%/62% 62% 38% 38%;background:radial-gradient(circle at 50% 70%,#FFF3A8 0 28%,#FFB21F 60%,#F26A1B);transform-origin:50% 100%;animation:flick .5s ease-in-out infinite alternate}
@keyframes flick{to{transform:scale(.86,1.12) rotate(-4deg)}}
.cake.out .flame{animation:puff .45s forwards}
@keyframes puff{to{opacity:0;transform:translateY(-14px) scale(.3)}}
.cake.soft{animation:boing .5s}
.cake.hint-glow{box-shadow:0 0 0 8px var(--sun)}
.candle-box{position:relative;display:flex;align-items:flex-end;justify-content:center;gap:10px;width:clamp(100px,min(30vw,17svh),140px);height:clamp(74px,min(22vw,12svh),100px);padding:16px 12px 8px;border-radius:22px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 5px 0 var(--lip);touch-action:manipulation}
.candle-box .candle{width:15%;height:80%}
.candle-box .flame{animation:none}
.candle-box.done{opacity:.4}
.pop{--cols:3;--rows:3;--bw:min(calc((min(100vw,520px) - 88px) / var(--cols)),calc(50svh / (var(--rows) * 1.6)),104px);display:flex;flex-wrap:wrap;justify-content:center;gap:4px 12px;width:calc(var(--cols) * var(--bw) + (var(--cols) - 1) * 12px + 4px);max-width:100%}
.pop.n6{--rows:2}.pop.n7,.pop.n8{--cols:4;--rows:2}
.bln{position:relative;flex:none;width:var(--bw);aspect-ratio:60/92;padding:0;border:0;background:none;animation:bfloat 2.6s ease-in-out var(--bd) infinite alternate;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.bln svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 3px 2px rgba(20,30,60,.18))}
@keyframes bfloat{to{transform:translateY(-7px) rotate(2deg)}}
.bln.soft{animation:shake .5s}
.bln.gone{animation:bpop .22s forwards;pointer-events:none}
@keyframes bpop{to{transform:scale(1.5);opacity:0}}
.bln.hint-glow{box-shadow:none}
.bln.hint-glow svg{filter:drop-shadow(0 0 6px var(--sun)) drop-shadow(0 0 4px var(--sun))}
.pop.done .bln:not(.gone){animation:bup 1.3s ease-in forwards}
@keyframes bup{to{transform:translateY(-80svh);opacity:0}}
.pop-n{font-size:clamp(44px,min(14vw,8svh),72px)}
.pop-n.bump{animation:bump .3s}
.xylo{display:grid;grid-template-columns:repeat(5,1fr);grid-template-rows:1fr 1fr;gap:10px 8px;align-items:end;width:min(100%,460px);height:min(46svh,380px)}
.xy-bar{position:relative;height:var(--h);padding:8px 0 0;border-radius:14px;border:3px solid var(--line);background:var(--d);box-shadow:inset 0 -7px 0 rgba(0,0,0,.14),0 4px 0 var(--lip);display:grid;justify-items:center;align-content:start;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.xylo{container-type:size}
.xy-bar::before{content:"";position:absolute;left:-7px;right:-7px;bottom:12px;height:56px;height:calc((100cqh - 10px) / 2 * .42);z-index:-1;background:linear-gradient(var(--wood-2) 0 8px,transparent 8px calc(100% - 8px),var(--wood-2) calc(100% - 8px))}   /* çerçevenin iki rayı */
.xy-bar::after{content:"";position:absolute;left:50%;bottom:12px;width:9px;height:9px;translate:-50% 0;border-radius:50%;background:rgba(255,255,255,.75);border:2px solid var(--line)}
.xy-bar .digit{display:grid;place-items:center;width:1.5em;height:1.5em;border-radius:50%;background:#FFFFFF;border:2px solid var(--line);color:#23284A;-webkit-text-stroke:0;font-size:clamp(18px,min(6vw,3.6svh),28px);line-height:1}
.xy-bar.ding{animation:ding .32s}
@keyframes ding{30%{transform:translateY(5px) scale(.96);filter:brightness(1.25)}}
.xy-bar.now{box-shadow:inset 0 -7px 0 rgba(0,0,0,.14),0 4px 0 var(--lip),0 0 0 5px var(--sun)}
.xy-bar.lit .digit{background:var(--sun)}
.trace{display:grid;place-items:center;width:min(70vw,calc(44svh * .77),300px);aspect-ratio:200/260;padding:8px;background:var(--paper);border:2px solid var(--edge);border-radius:28px;box-shadow:0 6px 0 var(--lip);outline-offset:4px}
.trace.wide{width:min(88vw,calc(40svh * 1.27),400px);aspect-ratio:330/260}
.tr-svg{display:block;width:100%;height:100%;overflow:visible;touch-action:none}
.tr-guide{fill:none;stroke:var(--edge);stroke-opacity:.75;stroke-width:34;stroke-linecap:round;stroke-linejoin:round}
.tr-ink{fill:none;stroke-width:26;stroke-linecap:round;stroke-linejoin:round;opacity:0;transition:stroke-dashoffset .12s linear}
.tr-ink.on{opacity:1}
.tr-pt{fill:#FFFFFF;stroke:var(--line);stroke-width:1.5;pointer-events:none}
.tr-pt.ok{opacity:0}
.tr-start{fill:var(--go);fill-opacity:.25;stroke:var(--go);stroke-width:5;pointer-events:none;animation:trpulse .9s ease-in-out infinite alternate}
.tr-start.begin{fill-opacity:.6}
@keyframes trpulse{to{stroke-width:10;stroke-opacity:.5}}
.tr-ghost{fill:#FFFFFF;stroke:var(--line);stroke-width:4;opacity:0;pointer-events:none;transition:opacity .2s}
.tr-ghost.on{opacity:.95}
.trace.done .tr-pt,.trace.done .tr-start{opacity:0}
.trace.done{animation:boing .6s}
.tr-objs{display:flex;flex-wrap:wrap;justify-content:center;gap:2px 4px;font-size:clamp(24px,min(7.4vw,4.6svh),38px);max-width:min(92vw,330px);line-height:1}
.tr-objs.many{font-size:clamp(17px,min(5.6vw,3.6svh),28px)}
.tr-objs span{display:grid;animation:pop-in .3s calc(var(--k) * 70ms) both}
.tr-line{stroke:var(--edge);stroke-width:2.5;stroke-linecap:round}
.tr-line.mid{stroke-dasharray:9 9}
.tr-line.base{stroke:var(--c-pink);stroke-opacity:.7}
.tr-line.low{stroke-opacity:.55}
.nm-row{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;max-width:min(92vw,420px);padding:6px 12px 8px;background:var(--paper);border:2px solid var(--edge);border-radius:18px;box-shadow:0 4px 0 var(--lip);font-family:var(--font-display);font-weight:800;font-size:clamp(24px,min(7vw,4.4svh),36px);line-height:1}
.nm-row span{min-width:1.1em;padding:.1em .08em .04em;text-align:center;border-bottom:3px solid var(--edge);color:var(--text-soft);opacity:.55}
.nm-row span.now{border-color:var(--go);color:var(--text);opacity:1}
.nm-row span.ok{border-color:var(--c-pink);color:var(--c-pink);opacity:1}
.nm-done{display:grid;justify-items:center;gap:6px;padding:18px 26px;background:var(--paper);border:2px solid var(--edge);border-radius:28px;box-shadow:0 6px 0 var(--lip);animation:boing .6s}
.nm-done .emo{font-size:44px}
.nm-done b{font-family:var(--font-display);font-weight:800;font-size:clamp(44px,13vw,84px);line-height:1;color:var(--c-pink);overflow-wrap:anywhere}
.sb-num{position:absolute;right:-6%;top:-10%;min-width:40%;aspect-ratio:1;border-radius:999px;background:var(--sun);color:var(--on-candy);border:2px solid var(--edge);box-shadow:0 2px 0 var(--lip);display:grid;place-items:center;font-family:var(--font-display);font-weight:800;font-size:clamp(13px,3.6vw,20px);line-height:1;pointer-events:none;animation:pop-in .25s both}
@media (orientation:landscape) and (max-height:540px){
  .teach.num{grid-template-columns:auto minmax(0,auto);grid-template-areas:"pic word" "pic tr" "pic line";align-items:center;column-gap:14px;padding:8px 16px 10px}
  .teach.num .teach-pic{grid-area:pic;font-size:min(12vw,28svh,100px);padding:2px}
  .teach.num .teach-word{grid-area:word;align-self:end}
  .teach.num .teach-tr{grid-area:tr}
  .teach.num .teach-line{grid-area:line;align-self:start;margin-top:2px;font-size:clamp(16px,2.9vw,20px)}
  .num-row{gap:6px;--nr:min(calc(var(--item) * .88),calc((max(170px,32vw - 12px) - 14px) / 3))}
  .num-row .item{width:var(--nr);height:var(--nr);font-size:calc(var(--nr) * .68)}
  .tc{--tch:54svh;--tc:min(calc((56vw - (var(--cols) - 1) * 10px) / var(--cols)),calc((var(--tch) - (var(--rows) - 1) * 10px) / var(--rows)),110px)}
  .tc.n4{--cols:4;--rows:1}.tc.n5{--cols:5;--rows:1}.tc.n9{--cols:5;--rows:2}
  .tr-set{--w:clamp(44px,min(10vw,20svh),80px)}
  .rk{grid-template-columns:auto auto;align-items:center;justify-content:center;gap:18px}
  .rk-pad{width:min(22vw,50svh,170px)}
  .rk-ship{font-size:min(14vw,32svh,96px)}
  .rk-tiles{--t:clamp(40px,min(8.2vw,21svh),68px)}
  .rk-tiles.n3{--t:clamp(48px,min(10vw,24svh),80px)}
  .cake{width:min(30vw,60svh,240px)}
  .cake-top{height:min(7vw,15svh,54px)}
  .cake-pal{font-size:min(13vw,30svh,100px)}
  .pop{--bw:min(calc((56vw - 48px) / var(--cols)),calc(60svh / (var(--rows) * 1.6)),90px)}
  .pop.n6,.pop.n7,.pop.n8,.pop.n9{--rows:2}.pop.n9{--cols:5}
  .xylo{grid-template-columns:repeat(10,1fr);grid-template-rows:1fr;width:100%;height:58svh;gap:6px}
  .trace{width:min(34vw,calc(64svh * .77),240px)}
  .trace.wide{width:min(48vw,calc(60svh * 1.27),340px)}
  .tr-objs{max-width:30vw}
}
/* 11–30: basamak renkleri (onlar mavi, birler turuncu) ve onluk çerçeve (2×5 göz; dolu onluk mavi, birlikler turuncu) */
.digit.pv{display:inline-flex}
.pv-t{color:var(--c-blue)}
.pv-o{color:var(--c-orange)}
.pvpic .digit{font-size:.56em}
.tenfr{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:calc(var(--c) * .5)}
.tf{display:grid;grid-template-columns:repeat(5,var(--c));grid-auto-rows:var(--c);gap:calc(var(--c) * .18);padding:calc(var(--c) * .22);border:max(1px,calc(var(--c) * .12)) solid var(--line);border-radius:calc(var(--c) * .45);background:var(--paper-2)}
.tf i{display:grid;place-items:center;border-radius:50%;border:max(1px,calc(var(--c) * .1)) dashed var(--text-soft);font-style:normal;line-height:1}
.tf i.on{background:var(--c-blue);border-style:solid;border-color:var(--line)}
.tf.tf-o i.on{background:var(--c-orange)}
.tenfr.objs .tf i.on{background:none;border-color:transparent}
.tenfr.objs .tf i > *{font-size:calc(var(--c) * .82)}
.tenfr.mini{--c:.085em;gap:.03em;max-width:1.16em}
.tenfr.mini .tf i:not(.on){border-style:solid;border-color:transparent;background:var(--empty)}
.tf.soft{animation:boing .5s}
.tencard .tenfr{--c:.16em;gap:.06em;flex-wrap:nowrap;margin-top:.04em}
.tencard .tenfr.trio{--c:.13em}
.tencard .tf i.on{animation:pop-in .25s calc(.3s + var(--f) * .3s + var(--k) * 40ms) both}
.qa-show.tf-show{padding:8px 10px}
.tf-show .tenfr{flex-wrap:nowrap;--c:clamp(20px,min(6.4vw,4.4svh),30px)}
.qa-model .tf-show .tenfr{--c:clamp(16px,min(5.2vw,4svh),28px)}
.chant.num .chant-text{font-size:clamp(15px,4.4vw,20px)}
.chstem{display:inline-flex;align-items:center;gap:.08em}
.chstem .digit{font-size:.8em}
.chs-arr{font-size:.45em;font-weight:800;color:var(--text-soft)}
.trace.wider{width:min(90vw,calc(40svh * 1.42),420px);aspect-ratio:370/260}
.tr-objs .tenfr{--c:.4em;gap:.3em}
/* Sayı yazma dersi: üstte miktar / dizi / örnek, altta yazma alanı. Yardım düzeyi data-sup: 0–1 kalın iz ve noktalar, 2 noktalı silik iz, 3 iz yok. */
.pv-h{color:var(--c-violet)}
.wr-wrap{display:flex;flex-direction:column;align-items:center;gap:clamp(6px,1.4svh,12px);max-width:100%}
.wr-top{display:flex;align-items:center;justify-content:center;gap:.45em;max-width:min(94vw,560px);font-size:clamp(17px,min(4.8vw,3.1svh),26px);line-height:1}
.wr-row{align-items:center;min-height:clamp(60px,12svh,96px)}
.wr-top.soft{animation:boing .5s}
.wr-top.big{min-height:0;font-size:clamp(24px,min(7.6vw,5.2svh),46px);padding:.3em .5em;background:var(--paper);border:2px solid var(--edge);border-radius:28px;box-shadow:0 6px 0 var(--lip)}
.wr-top .tenfr{--c:1.05em}
.wr-top .tf i.on{animation:pop-in .3s calc(var(--k) * 60ms) both}
.wr-top .tf i.soft,.rods i.soft{animation:boing .45s}
.wr-empty .emo{font-size:2.4em;line-height:1}
.wr-empty.soft{animation:boing .5s}
.rods{display:flex;align-items:flex-end;gap:.16em}
.rod{width:.42em;height:4.2em;border:2px solid var(--line);border-radius:.1em;background:repeating-linear-gradient(to bottom,var(--c-blue) 0 calc(.42em - 2px),var(--line) calc(.42em - 2px) .42em);animation:pop-in .3s calc(var(--k) * 50ms) both}
.cubes{display:grid;grid-template-columns:repeat(2,.42em);gap:.1em;align-content:end;margin-left:.12em}
.cubes i{width:.42em;height:.42em;border:2px solid var(--line);border-radius:.08em;background:var(--c-orange);animation:pop-in .3s calc(var(--k) * 50ms) both}
.wr-strip{display:flex;align-items:center;gap:.28em}
.wr-cell{display:grid;place-items:center;min-width:1.9em;height:1.75em;padding:0 .22em;border:2px solid var(--line);border-radius:.45em;background:var(--paper);box-shadow:0 3px 0 var(--lip)}
.wr-cell .digit{font-size:1.2em}
.wr-cell.gap{border-style:dashed;background:var(--paper-2)}
.wr-cell.gap .digit{color:var(--text-soft);-webkit-text-stroke:0}
.wr-cell.got{border-color:var(--go);box-shadow:0 3px 0 var(--go)}
.wr-cell.soft{animation:boing .5s}
.wr-model{display:grid;place-items:center;padding:.12em .35em;border:2px dashed var(--edge);border-radius:.4em;background:var(--paper)}
.wr-model .digit{font-size:min(2.8em,8svh)}
.wr-ans{display:grid;place-items:center;animation:pop-in .35s both}
.wr-ans .digit{font-size:1.7em}
.wr-opts .item .digit{font-size:.78em}
.trace.wr{--h:min(46svh,calc(100svh - 300px));width:min(calc(var(--vb) * 1.5px),94vw,calc(var(--h) * var(--vb) / 260),520px);aspect-ratio:var(--vb) / 260}
.trace.wr[data-sup="2"] .tr-guide{stroke:var(--line);stroke-opacity:.42;stroke-width:8;stroke-dasharray:.1 17}
.trace.wr[data-sup="3"] .tr-guide{opacity:0}
.trace.wr[data-sup="2"] .tr-pt,.trace.wr[data-sup="3"] .tr-pt,.trace.wr[data-busy] .tr-pt{opacity:0}
.trace.wr .tr-guide{transition:opacity .3s,stroke-opacity .3s}
.tr-start.hid{opacity:0}
.wr-trail{fill:none;stroke:var(--text-soft);stroke-opacity:.5;stroke-width:9;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.tr-ghost.pen{fill:var(--c-yellow);stroke-width:5;transition:none}
.xylo.two .xy-bar .digit{width:1.7em;height:1.7em;font-size:clamp(14px,min(4.4vw,2.8svh),22px)}
/* onluk kutusu (yumurta kolisi / elma kasası): kutular solda alt alta, büyük düğme sağda */
.tenfill{display:flex;align-items:center;justify-content:center;gap:14px;--src:clamp(80px,min(26vw,17svh),120px)}
.tenfill .tenfr{flex-direction:column;flex-wrap:nowrap;--c:clamp(20px,min(7vw,5.4svh),34px)}
/* yumurtalar samanlıkta, elmalar çimende: kutular ve tavuk/ağaç havada durmaz */
.tenfill.eggs,.tenfill.apples{padding:12px 14px 16px;border-radius:30px;border:3px solid;box-shadow:0 6px 0 rgba(60,40,10,.16)}
.tenfill.eggs{border-color:#C1923C;background:repeating-linear-gradient(-24deg,#F2D57E 0 6px,#E4BC5E 6px 9px)}
.tenfill.apples{border-color:#4E9F45;background:radial-gradient(ellipse at 50% 30%,#A6E07E,#72C25A 75%)}
@media (orientation:landscape) and (max-height:540px){ .tenfill.eggs,.tenfill.apples{padding:7px 12px 9px} }
.fill-src{position:relative;flex:none;width:var(--src);height:var(--src);font-size:calc(var(--src) * .62);border-radius:28px;background:var(--paper);border:2px solid var(--edge);box-shadow:0 5px 0 var(--lip);display:grid;place-items:center;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.fill-src.soft{animation:boing .45s}
.fill-src:disabled{opacity:.55}
.tenfill.eggs .tf{background:#F3E2C4;border-color:#B98B52}
.tenfill.eggs .tf i:not(.on){border:2px solid #D9B98A;background:#FFF6E6}
.tenfill.apples .tf{background:#E9B98A;border-color:#8A5A33}
.tenfill.apples .tf i:not(.on){border:2px dashed #8A5A33;background:none}
.tenfill .tf i.on{animation:pop-in .22s both}
/* sayı yolu: 4×3 yılan biçimi taşlar; hayvan taştan taşa zıplar */
.npath{position:relative;display:grid;grid-template-columns:repeat(4,var(--p));grid-template-rows:repeat(3,var(--p));gap:8px;--p:clamp(56px,min(calc((100vw - 56px) / 4),calc((100svh - 300px) / 3)),96px)}
.np-line{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}
.np-line polyline{fill:none;stroke:var(--text-soft);opacity:.5;stroke-width:5;stroke-dasharray:2 10;stroke-linecap:round;vector-effect:non-scaling-stroke}
.np-pad,.np-end{position:relative;z-index:1;width:var(--p);height:var(--p);border-radius:50%;display:grid;place-items:center;font-size:calc(var(--p) * .4)}
.np-pad{background:var(--c-green);border:3px solid var(--line);box-shadow:0 4px 0 var(--lip);touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.npath.garden .np-pad{background:var(--empty)}
.npath.pond,.npath.garden{--p:clamp(52px,min(calc((100vw - 86px) / 4),calc((100svh - 330px) / 3)),92px);padding:12px;border:3px solid;border-radius:34px;box-shadow:0 6px 0 rgba(40,60,30,.16)}
.npath.pond{border-color:#3C9ED3;background:radial-gradient(ellipse at 50% 40%,#B4ECFF,#62C3EE 80%)}
.npath.garden{border-color:#4E9F45;background:radial-gradient(ellipse at 50% 40%,#A6E07E,#72C25A 80%)}
.npath.pond .np-line,.npath.garden .np-line{inset:12px;width:calc(100% - 24px);height:calc(100% - 24px)}
.np-end .emo{font-size:1.3em}
.np-end .hop-home{width:100%;height:auto;display:block}
.np-end b{position:absolute;right:-2%;bottom:-4%;font-size:.55em;font-family:var(--font-display);color:var(--text)}
.np-pad.here .digit{position:absolute;right:-4%;bottom:-6%;font-size:.62em}
.np-pad.past::after{content:'';position:absolute;right:6%;top:6%;width:20%;height:20%;border-radius:50%;background:var(--c-pink);border:2px solid var(--line)}
.np-pad.soft{animation:boing .5s}
.np-pet{position:absolute;left:var(--x);top:var(--y);transform:translate(-50%,-70%);transition:left .32s ease-out,top .32s ease-out;font-size:calc(var(--p) * .62);z-index:2;pointer-events:none}
.np-bob{display:block}
.np-bob.hop{animation:hop .4s ease-out}
@media (prefers-reduced-motion:reduce){.np-pet{transition:none}.np-bob.hop,.tencard .tf i.on,.tenfill .tf i.on,.wr-top .tf i.on,.rod,.cubes i{animation:none}}
@media (orientation:landscape) and (max-height:540px){
  .trace.wider{width:min(52vw,calc(60svh * 1.42),380px)}
  .trace.wr{--h:62svh;width:min(calc(var(--vb) * 1.5px),56vw,calc(var(--h) * var(--vb) / 260),520px)}
  .wr-row .wr-top{max-width:30vw;font-size:clamp(14px,min(2.6vw,5svh),20px)}
  .teach.num.tens2 .teach-pic{font-size:min(10vw,24svh,84px)}
  .tf-show .tenfr{--c:clamp(18px,min(3.6vw,6svh),26px)}
  .qa-model .tf-show .tenfr{--c:clamp(16px,min(3vw,6svh),24px)}
  .tenfill{--src:clamp(72px,min(14vw,30svh),110px)}
  .tenfill .tenfr{--c:clamp(18px,min(4.6vw,7svh),28px)}
  .npath{--p:clamp(56px,min(calc((68vw - 64px) / 4),calc((100svh - 110px) / 3)),90px)}
}
/* harf resmi */
.letterpic .letter{position:absolute;left:0;top:0;width:100%;height:100%;display:grid;grid-auto-flow:column;place-content:center;align-items:baseline;gap:.02em;font-family:var(--font-display);font-weight:800;font-size:.74em;line-height:1;color:var(--c-violet);-webkit-text-stroke:.03em var(--line);paint-order:stroke fill}
.letterpic .letter small{font-size:.62em;color:var(--c-pink)}
.letterpic > .bdg{right:-.14em;bottom:-.12em;font-size:.42em}
/* uyku masalı: loş gece ekranı */
.act.nightly{background:linear-gradient(#141B3F,#27356F 70%,#1C2A52);border-radius:0;max-width:none;padding-inline:max(16px,calc((100vw - 728px) / 2))}
.act.nightly::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.8;
  background:radial-gradient(circle 1.6px at 30px 40px,#FFFFFF 98%,transparent),radial-gradient(circle 1.2px at 110px 90px,#FFFFFF 98%,transparent),radial-gradient(circle 2px at 190px 30px,#FFF3B0 98%,transparent),radial-gradient(circle 1.3px at 70px 150px,#FFFFFF 98%,transparent);
  background-size:220px 190px;animation:twinkle 5s ease-in-out infinite alternate}
.act.nightly > *{position:relative}
.act.nightly .go-row:empty{display:none}
.night-page{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.18);box-shadow:none;color:#F3F6FF}
.night-page .teach-word,.night-page .teach-line{color:#F3F6FF}
.act.nightly .stop-done{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.18);box-shadow:none}
.act.nightly .rating{display:none}
@keyframes twinkle{from{opacity:.45}to{opacity:.9}}
/* yeme-içme: ağızda görünen yiyecek / bardak */
.munch{position:absolute;left:50%;top:61%;z-index:4;translate:-50% -50%;font-size:calc(var(--pw) * .26);line-height:1;pointer-events:none}
.munch .bite{display:block;animation:bites 1.2s steps(1,end) forwards}
.munch.k-slurp .bite{animation:slurpdown 1.2s ease-in forwards}
@keyframes bites{0%{scale:1;clip-path:inset(0)}25%{scale:1;clip-path:polygon(0 0,100% 0,100% 62%,74% 46%,58% 62%,58% 100%,0 100%)}50%{scale:.92;clip-path:polygon(0 0,62% 0,56% 30%,74% 46%,58% 62%,40% 100%,0 100%)}75%{scale:.8;clip-path:polygon(0 30%,40% 20%,48% 46%,34% 70%,30% 100%,0 100%)}100%{scale:.4;opacity:0}}
@keyframes slurpdown{0%{scale:1}80%{scale:.55;translate:0 -18%}100%{scale:.2;opacity:0;translate:0 -30%}}
.glass{position:relative;display:block;width:.62em;height:.86em;margin-left:.42em;border:.05em solid rgba(60,90,130,.75);border-top-width:.03em;border-radius:.06em .06em .14em .14em;background:rgba(255,255,255,.35);overflow:hidden;transform-origin:20% 90%;animation:tilt 1.2s ease-in-out forwards;box-shadow:inset .06em 0 0 rgba(255,255,255,.6)}
.glass i{position:absolute;left:0;right:0;bottom:0;height:78%;background:var(--liq);animation:drain 1.2s ease-in forwards}
@keyframes tilt{0%{transform:rotate(0)}20%,80%{transform:rotate(-38deg)}100%{transform:rotate(0)}}
@keyframes drain{0%,15%{height:78%}85%,100%{height:6%}}
/* resimli kitap: tam sayfa boyalı resim + okunan metin */
.act-body > .sb{grid-column:1 / -1;grid-row:1 / -1}
.sb{flex:1;min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr);gap:10px;justify-items:center;align-content:start}
.sb[data-page]{grid-template-rows:auto auto;align-content:center}
.sb.turn{animation:sbturn .55s cubic-bezier(.2,.7,.2,1)}
@keyframes sbturn{from{opacity:0;transform:translateX(26px)}to{opacity:1;transform:none}}
.sb-plate{position:relative;width:min(100%,calc(44vh * 1.3333),560px);width:min(100%,calc(44svh * 1.3333),560px);aspect-ratio:4/3;border-radius:22px;overflow:hidden;border:5px solid #FFFAF0;box-shadow:0 5px 0 var(--lip),0 12px 26px rgba(70,40,10,.16);background:#CFE9F7;isolation:isolate}
.sb-bg{position:absolute;inset:0;width:100%;height:100%;display:block}
.sb-a{position:absolute;transform:translate(-50%,-100%);padding:0;margin:0;border:0;background:none;aspect-ratio:1;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:left .9s cubic-bezier(.3,.8,.3,1),top .9s cubic-bezier(.3,.8,.3,1),width .9s,rotate .9s,opacity .4s}
span.sb-a{cursor:inherit}
.sb-a > .in{position:absolute;inset:0;display:block}
.sb-a > .in > svg{display:block;width:100%;height:100%;filter:drop-shadow(0 2px 2px rgba(60,35,10,.25))}
.sb-i{display:block;width:100%;height:100%;overflow:hidden;font-size:0;color:transparent;background:var(--sa) calc(var(--sx) * 100% / 7) calc(var(--sy) * 100% / 7) / 800% 800% no-repeat;filter:drop-shadow(0 2px 2px rgba(60,35,10,.25))}
.sb-a.flip .sb-i{transform:scaleX(-1)}
.sb-lid{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .8s ease-in-out;pointer-events:none}
.sb-a.sleep .sb-lid{opacity:1}
.sb-a > .in > .sb-i{transition:opacity .8s ease-in-out}
.sb-a > .in > .sb-zz{position:absolute;inset:0;opacity:0}
.sb-a.sleep > .in > .sb-zz{opacity:1}
.sb-a.sleep > .in > .sb-i:not(.sb-zz):not(:last-child){opacity:0}
.sb-a.flip .sb-lid{transform:scaleX(-1)}
.sb-a.sleep.m-breath > .in{animation-duration:4.8s}
/* uyuyunca yere yatar: gövde bacak boyu kadar iner, bacaklar yerin altında kalır */
.sb-a[style*="--legs"] > .in > .sb-i{transition:transform 1s ease-in-out,clip-path 1s ease-in-out}
.sb-a[style*="--legs"] > .in > .sb-lid{transition:opacity .8s ease-in-out,transform 1s ease-in-out}
.sb-a.sleep[style*="--legs"] > .in > .sb-i{clip-path:inset(0 0 var(--legs) 0);transform:translateY(var(--legs))}
.sb-a.sleep[style*="--legs"] > .in > .sb-lid{transform:translateY(var(--legs))}
.sb-a.sleep.flip[style*="--legs"] > .in > .sb-i,.sb-a.sleep.flip[style*="--legs"] > .in > .sb-lid{transform:translateY(var(--legs)) scaleX(-1)}
.sb-a > .sh{position:absolute;left:14%;right:14%;bottom:-3%;height:11%;border-radius:50%;background:rgba(50,30,10,.3);filter:blur(3px)}
.sb-a.m-bob > .in{animation:bob 2.4s ease-in-out infinite}
.sb-a.m-fly > .in{animation:floaty 3s ease-in-out infinite}
.sb-a.m-sway > .in{transform-origin:50% 96%;animation:sway 4.6s ease-in-out infinite}
.sb-a.m-hop > .in{animation:sbhop 1.1s ease-in-out infinite}
.sb-a.m-jump > .in{animation:sbjump 2.4s ease-in-out infinite}
.sb-a.m-twinkle > .in{animation:breathe 1.4s ease-in-out infinite}
.sb-a.poke > .in{animation:boing .5s}
.sb-a.hint > .in{animation:sbhint 1s ease-in-out infinite}
.sb-a.hint .sb-i,.sb-a.hint > .in > svg{filter:drop-shadow(0 0 5px #FFD84D) drop-shadow(0 0 2px #FFF)}
.sb-a.hot{aspect-ratio:auto;border-radius:22px}
.sb-a.hot.hint{box-shadow:0 0 0 4px rgba(255,216,77,.95),0 0 18px 6px rgba(255,216,77,.6);animation:sbhint 1s ease-in-out infinite}
.sb-a.gone{opacity:0;pointer-events:none}
.sb-a.nohit{pointer-events:none}
.sb-a:focus-visible{outline:3px solid var(--focus);outline-offset:2px;border-radius:14px}
@keyframes sbhop{0%,100%{transform:translateY(0)}45%{transform:translateY(-9%)}}
@keyframes sbjump{0%,100%{transform:translateY(8%) rotate(8deg)}50%{transform:translateY(-38%) rotate(-18deg)}}
@keyframes sbhint{50%{transform:scale(1.14)}}
@keyframes sbfade{from{opacity:0}to{opacity:1}}
.sb-cloud{animation:sbdrift 24s ease-in-out infinite alternate}
.sb-cloud.slow{animation-duration:38s;animation-direction:alternate-reverse}
.sb-wave{animation:sbwave 3.2s ease-in-out infinite alternate}
.sb-foam{animation:sbfoam 3.2s ease-in-out infinite alternate}
.sb-twinkle{animation:twinkle 1.6s ease-in-out infinite alternate}
@keyframes sbdrift{from{transform:translateX(-14px)}to{transform:translateX(14px)}}
@keyframes sbwave{from{transform:translateX(-5px)}to{transform:translateX(5px)}}
@keyframes sbfoam{from{transform:translateY(-1.5px)}to{transform:translateY(2px)}}
.sb-side{width:100%;max-width:900px;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto;align-items:end;gap:8px}
/* Telefonda resim, metin kutusundan artan bütün yeri alır: sahne (4:3) yüksekliğe göre büyür, kenarları gerekirse kırpılır;
   dokunulacak her şey görünür kalır (sbFit). Küçük resimlerin dokunma alanı resimden büyüktür. */
.sb-plate.zoom{aspect-ratio:auto;max-width:none}
.sb-plate.zoom .sb-cam{right:auto}
.sb-plate.live .sb-a[data-act]:not(.hot)::before{content:"";position:absolute;inset:min(-12px,-16%);border-radius:40%}
.sb-plate.live .sb-a.want::before{inset:min(-24px,-26%)}
.sb-text{display:block;min-height:0;overflow-y:auto;width:100%;margin:0;background:var(--paper);border:2px solid var(--edge);border-radius:18px;box-shadow:0 4px 0 var(--lip);padding:10px 14px;min-height:64px;font:inherit;font-size:clamp(18px,min(6vw,3.5vh),28px);font-size:clamp(18px,min(6vw,3.5svh),28px);font-weight:700;line-height:1.4;text-align:left;color:var(--text);cursor:pointer}
.sb-text .l{opacity:.4;transition:opacity .3s;border-radius:6px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.sb-text .l.seen{opacity:1}
.sb-text .l.on{opacity:1;background:linear-gradient(transparent 58%,var(--hl) 58%)}
.sb-text .l.q{display:block;width:fit-content;margin-top:6px;font-weight:800}
.sb-text .l.fin{display:block;margin-top:8px;text-align:center;font-style:italic;color:var(--text-soft)}
.sb-text .l[hidden]{display:none}
.sb-ctl{min-height:0;justify-content:flex-end;padding:0 2px 4px}
.sb-ctl .next-btn{width:68px;height:68px}
.sb-choose{grid-template-rows:auto auto;align-content:center;gap:14px}
.sb-ask{margin:0;font-size:clamp(18px,5vw,24px);font-weight:800;text-align:center;color:var(--text);line-height:1.25}
.sb-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;width:100%;max-width:min(520px,calc((100vh - 230px) * 1.25));max-width:min(520px,calc((100svh - 230px) * 1.25))}
.sb-cards[data-step="hero"]{grid-template-columns:repeat(3,minmax(0,1fr));max-width:520px}
.sb-cards[data-step="fork"]{max-width:min(520px,calc((100vh - 240px) * 2.3));max-width:min(520px,calc((100svh - 240px) * 2.3))}
.sb-card{display:grid;gap:5px;justify-items:center;padding:8px 8px 6px;border-radius:20px;background:var(--paper);border:2px solid var(--edge);box-shadow:0 5px 0 var(--lip);font:inherit;font-size:clamp(14px,3.9vw,18px);font-weight:800;color:var(--text);cursor:pointer;transition:transform .15s}
.sb-card:active{transform:translateY(3px)}
.sb-card.chosen{box-shadow:0 5px 0 var(--lip),0 0 0 6px var(--sun);transform:scale(1.03)}
.sb-card .sb-plate{width:100%;border-width:3px;border-radius:14px;box-shadow:none;pointer-events:none}
.sb-face{display:grid;place-items:center;width:100%;aspect-ratio:1;border-radius:16px;background:radial-gradient(circle at 50% 40%,#FFF6D8,#FFDCA0)}
.sb-face .sb-i{width:84%;height:84%}
@media (orientation:landscape) and (max-height:540px){
  .sb{grid-template-rows:minmax(0,1fr);grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:stretch;justify-items:stretch}
  .sb[data-page]{grid-template-rows:minmax(0,1fr);align-content:stretch}
  .sb-plate{width:min(56vw,calc((100vh - 88px) * 1.3333));width:min(56vw,calc((100svh - 88px) * 1.3333));align-self:center}
  .sb-side{max-width:none;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;align-items:stretch;gap:6px}
  .sb-text{font-size:clamp(14px,2.5vw,18px);padding:8px 12px;min-height:0}
  .sb-ctl{min-height:62px}
  .sb-ctl .next-btn{width:58px;height:58px}
  .sb-choose{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto;gap:8px;justify-items:center}
  .sb-ask{font-size:clamp(15px,2.8vw,20px)}
  .sb-cards,.sb-cards[data-step="fork"]{grid-template-columns:repeat(4,minmax(0,1fr));max-width:min(96%,calc((100vh - 150px) * 5.2));max-width:min(96%,calc((100svh - 150px) * 5.2))}
  .sb-cards[data-step="fork"]{grid-template-columns:repeat(2,minmax(0,1fr));max-width:min(70%,calc((100vh - 150px) * 2.6));max-width:min(70%,calc((100svh - 150px) * 2.6))}
  .sb-cards[data-step="hero"]{grid-template-columns:repeat(3,minmax(0,1fr));max-width:min(70%,calc((100vh - 150px) * 3.2));max-width:min(70%,calc((100svh - 150px) * 3.2))}
  .sb-card{padding:6px 6px 4px;font-size:14px}
}
@media (prefers-reduced-motion:reduce){
  .sb.turn{animation:sbfade .3s}
  .sb-a > .in,.sb-cloud,.sb-wave,.sb-foam,.sb-twinkle,.sb-a.hot.hint{animation:none!important}
  .sb-a,.sb-a.fast,.sb-a.slow{transition:opacity .3s}
}
/* kitap: okunan cümleye bağlı hareketler ve sahne içi hareket */
.sb-a.walk > .in{animation:sbwalk .36s ease-in-out 3}
.sb-a.flying > .in{animation:sbflap .17s ease-in-out 6 alternate}
.sb-a.swimming > .in{animation:sbswim .3s ease-in-out 4 alternate}
@keyframes sbflap{from{transform:translateY(0) scale(1,1) rotate(-4deg)}to{transform:translateY(-5%) scale(1.04,.9) rotate(4deg)}}
@keyframes sbswim{from{transform:skewY(-6deg) rotate(-4deg)}to{transform:skewY(6deg) rotate(4deg)}}
/* hızlı olan fırlar, yavaş olan ağır ağır yürür ("The rabbit is fast" / "The turtle is slow") */
.sb-a.fast{transition:left .45s ease-out,top .45s ease-out,width .45s,rotate .45s,opacity .4s}
.sb-a.slow{transition:left 3.6s linear,top 3.6s linear,width 3.6s,rotate .9s,opacity .4s}
.sb-a.slow > .in{animation:sbwalk .9s ease-in-out 4}
.sb-a.c-hop > .in{animation:sbchop .9s ease-out}
.sb-a.c-shake > .in{animation:sbcshake .7s ease-in-out}
.sb-a.c-spin > .in{animation:sbcspin .9s ease-in-out}
.sb-a.c-talk > .in{animation:sbctalk 1.2s ease-in-out}
.sb-a.c-grow > .in{animation:sbcgrow .9s ease-in-out}
.sb-a.c-wave > .in{transform-origin:50% 90%;animation:sbcwave 1.2s ease-in-out}
.sb-a.c-cheer > .in{animation:sbccheer 1.2s ease-in-out}
@keyframes sbwalk{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-5%) rotate(-4deg)}75%{transform:translateY(-5%) rotate(4deg)}}
@keyframes sbchop{0%,100%{transform:translateY(0) scale(1)}18%{transform:translateY(0) scale(1.08,.9)}40%{transform:translateY(-22%) scale(.96,1.06)}60%{transform:translateY(0) scale(1.06,.92)}78%{transform:translateY(-9%)}}
@keyframes sbcshake{0%,100%{transform:translateX(0) rotate(0)}20%{transform:translateX(-5%) rotate(-5deg)}40%{transform:translateX(5%) rotate(5deg)}60%{transform:translateX(-4%) rotate(-4deg)}80%{transform:translateX(4%) rotate(4deg)}}
@keyframes sbcspin{from{transform:rotate(0)}to{transform:rotate(360deg)}}
@keyframes sbctalk{0%,100%{transform:scale(1)}15%,45%,75%{transform:scale(1.07,.95)}30%,60%,90%{transform:scale(.97,1.05)}}
@keyframes sbcgrow{0%,100%{transform:scale(1)}50%{transform:scale(1.22)}}
@keyframes sbcwave{0%,100%{transform:rotate(0)}20%{transform:rotate(-12deg)}40%{transform:rotate(10deg)}60%{transform:rotate(-10deg)}80%{transform:rotate(8deg)}}
@keyframes sbccheer{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-26%) rotate(-10deg)}50%{transform:translateY(0) rotate(0)}75%{transform:translateY(-18%) rotate(10deg)}}
.sb-snow{animation:sbsnow 6s linear infinite}
.sb-bub{animation:sbbub 5s linear infinite}
.sb-weed{transform-box:fill-box;transform-origin:50% 100%;animation:sway 4s ease-in-out infinite}
.sb-shoot{animation:sbshoot 7s ease-in infinite}
@keyframes sbsnow{to{transform:translateY(320px)}}
@keyframes sbbub{to{transform:translateY(-260px)}}
@keyframes sbshoot{0%,82%{transform:translate(0,0);opacity:0}84%{opacity:.9}100%{transform:translate(-150px,60px);opacity:0}}
.sb-cover .sb-side{grid-template-rows:auto auto;align-content:center}
.sb-title{font-family:var(--font-display);font-size:clamp(24px,7.4vw,38px);font-weight:800;line-height:1.1;text-align:center;color:var(--text);padding:6px 8px}
/* kelime kartı: boyalı arka plan */
.teach-pic.scened{position:relative;overflow:hidden;isolation:isolate;align-items:end;margin-bottom:8px;padding:.2em .34em .04em;border:4px solid #FFFAF0;border-radius:24px;box-shadow:0 4px 0 var(--lip);filter:none}
.teach-pic.scened > .sb-bg{z-index:-1}
.teach-pic.scened > :not(.sb-bg){filter:drop-shadow(0 4px 3px rgba(60,35,10,.32));transform-origin:50% 100%;animation:cardbob 4.2s ease-in-out .6s infinite}
.teach-pic.scened.bounce > .sb-bg{animation:none}
.teach-pic.scened.bounce > :not(.sb-bg){animation:boing .55s}
@keyframes cardbob{50%{transform:translateY(-2.5%) scale(1.015)}}
/* kitap: nefes alan karakterler, kâğıt gibi dönen sayfa, kapak, kâğıt dokulu metin */
.sb-a.m-breath > .in{transform-origin:50% 100%;animation:sbbreath 3.4s ease-in-out var(--d,0s) infinite}
@keyframes sbbreath{50%{transform:scale(1.02,1.04)}}
.sb-leaf{transform-origin:0 50%;animation:sbleaf .74s cubic-bezier(.45,0,.55,1) forwards;backface-visibility:hidden;box-shadow:0 10px 30px rgba(40,25,10,.35)}
.sb-leaf::before{content:"";position:absolute;inset:0;z-index:500;background:linear-gradient(90deg,rgba(40,25,10,.22),rgba(40,25,10,0) 45%);opacity:0;animation:sbleafshade .74s forwards}
@keyframes sbleaf{from{transform:perspective(1300px) rotateY(0)}to{transform:perspective(1300px) rotateY(-100deg)}}
@keyframes sbleafshade{to{opacity:1}}
.sb-jacket{position:relative;width:min(100%,calc(46vh * 1.3333),560px);width:min(100%,calc(46svh * 1.3333),560px);border-radius:10px 24px 24px 10px;padding:8px 8px 8px 16px;background:linear-gradient(90deg,#B4472E 0,#D95F41 10px,#E8704F 100%);box-shadow:0 6px 0 var(--lip),0 14px 28px rgba(70,40,10,.22)}
.sb-jacket::before{content:"";position:absolute;left:9px;top:0;bottom:0;width:2px;background:rgba(0,0,0,.18)}
.sb-jacket .sb-plate{width:100%;border-width:3px;border-radius:14px;box-shadow:none}
.sb-ribbon{display:grid;gap:2px;margin-top:8px;padding:8px 12px 9px;border-radius:12px;background:#FFFAF0;text-align:center;color:#1E2A4A}
.sb-ribbon .sb-title{display:block;padding:0;font-size:clamp(22px,6.8vw,34px);color:inherit}
.sb-ribbon i{font-style:normal;font-size:clamp(13px,3.8vw,16px);font-weight:700;opacity:.7}
.sb-seal{position:absolute;right:16px;top:16px;width:44px;height:44px;border-radius:50%;background:#FFFAF0;border:3px solid #E8704F;display:grid;place-items:center;overflow:hidden}
.sb-seal > *{width:34px;height:34px;font-size:30px}
.act.nightly .sb-jacket{background:linear-gradient(90deg,#1B2452 0,#2B3A7C 10px,#33438C 100%)}
.act.nightly .sb-ribbon{background:#1B2452;color:#F3F6FF}
.act.nightly .sb-seal{display:none}
.sb-text{position:relative;background:var(--paper);background:color-mix(in srgb,var(--paper) 90%,#FFE2A8)}
.sb-text::after{content:attr(data-pg);position:absolute;right:12px;bottom:6px;font-size:12px;font-weight:800;color:var(--text-soft);opacity:.7;font-variant-numeric:tabular-nums}
.act.nightly .sb-text::after{color:#B7C3EA}
@media (orientation:landscape) and (max-height:540px){
  /* yatay ve kısa ekranda kitabın adı resmin üstünde (gökyüzünde) durur: kapak küçülmesin */
  .sb-jacket{width:min(54vw,calc((100vh - 120px) * 1.3333));width:min(54vw,calc((100svh - 120px) * 1.3333));align-self:center;padding:6px 6px 6px 13px}
  .sb-ribbon{position:absolute;left:16px;right:9px;top:9px;margin:0;padding:5px 40px 6px 10px;border-radius:11px 11px 0 0;background:rgba(255,250,240,.93);display:block;text-align:left}
  .act.nightly .sb-ribbon{background:rgba(27,36,82,.93)}
  .sb-ribbon .sb-title{font-size:clamp(13px,2.5vw,20px);text-align:left}
  .sb-ribbon i{display:none}
  .sb-seal{width:30px;height:30px;right:13px;top:12px;border-width:2px}
  .sb-seal > *{width:23px;height:23px;font-size:20px}
}
@media (prefers-reduced-motion:reduce){ .sb-a.m-breath > .in,.teach-pic.scened > :not(.sb-bg){animation:none} }
/* kitap: ağır çekim kamera, güneş ışınları, kuşlar; konuşma balonu ve duygu işaretleri */
.sb-cam{position:absolute;inset:0}
.sb-plate.live:not(.dusk) .sb-cam{animation:sbcam 18s ease-in-out infinite alternate}
@keyframes sbcam{from{transform:scale(1)}to{transform:scale(1.05) translate(-.6%,-.9%)}}
.sb-rays{animation:sbrays 90s linear infinite}
.sb-bird{animation:sbbird 26s linear infinite}
@keyframes sbrays{to{transform:rotate(360deg)}}
@keyframes sbbird{to{transform:translateX(480px)}}
.sb-a.saying > .in{animation:sbctalk 1.1s ease-in-out infinite}
.sb-a.saying::after{content:"";position:absolute;left:56%;top:-24%;width:54%;aspect-ratio:50/44;pointer-events:none;animation:sbmark .35s cubic-bezier(.3,1.5,.5,1) both;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 50 44'%3E%3Cpath d='M25 2C12 2 2 10 2 20c0 6 4 11 9 14l-3 8 10-5c2 .5 5 1 7 1 13 0 23-8 23-18S38 2 25 2z' fill='white' stroke='%231E2A4A' stroke-opacity='.3' stroke-width='2'/%3E%3Ccircle cx='15' cy='20' r='3.2' fill='%231E2A4A'/%3E%3Ccircle cx='25' cy='20' r='3.2' fill='%231E2A4A'/%3E%3Ccircle cx='35' cy='20' r='3.2' fill='%231E2A4A'/%3E%3C/svg%3E") center/contain no-repeat}
.sb-mark{position:absolute;left:50%;top:-34%;width:46%;aspect-ratio:1;translate:-50% 0;pointer-events:none;animation:sbmark .4s cubic-bezier(.3,1.5,.5,1) both}
@keyframes sbmark{from{opacity:0;transform:scale(.3) translateY(30%)}to{opacity:1;transform:none}}
/* eski hikâye durakları ve resimli kitaplar: boyalı sahne */
.tale-plate{width:min(100%,calc(46vh * 1.3333),520px);width:min(100%,calc(46svh * 1.3333),520px)}
.tale-plate .sb-plate{width:100%}
.book-page .qa-show.book-scene{position:relative;overflow:hidden;isolation:isolate;align-items:flex-end;align-content:flex-end;width:min(78vw,340px);aspect-ratio:2/1;max-width:none;padding:0 .3em .08em;border-radius:20px;border:4px solid #FFFAF0;box-shadow:0 3px 0 var(--lip)}
.book-scene > .sb-bg{z-index:-1}
.book-scene .qa-pic{filter:drop-shadow(0 3px 2px rgba(60,35,10,.3))}
@media (orientation:landscape) and (max-height:540px){
  .tale-plate{width:min(100%,calc((100vh - 100px) * 1.3333));width:min(100%,calc((100svh - 100px) * 1.3333))}
  .book-page .qa-show.book-scene{width:auto;aspect-ratio:auto;padding:.35em .9em .05em}
}
@media (prefers-reduced-motion:reduce){
  .sb-plate.live .sb-cam,.sb-rays,.sb-bird,.sb-a.saying > .in{animation:none!important}
}
/* uyku masalı: loş resim (gece örtüsü + ay ve yıldızlar), koyu sayfa */
/* yağmurlu sayfa: güneş saklanır, gök kararır, yağmur yağar (resimdekiler yağmurun önünde kalır) */
.sb-plate .sb-sun,.sb-plate .sb-rays{transition:opacity 1.4s}
.sb-plate.wx-rain .sb-sun,.sb-plate.wx-rain .sb-rays,.sb-plate.wx-cloudy .sb-sun,.sb-plate.wx-cloudy .sb-rays{opacity:0}
.sb-cam::before,.sb-cam::after{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;opacity:0;transition:opacity 1.4s}
.sb-cam::before{background:linear-gradient(rgba(58,76,108,.42),rgba(58,76,108,.12) 64%)}
.sb-cam::after{background:repeating-linear-gradient(107deg,transparent 0 9px,rgba(255,255,255,.6) 9px 10.5px,transparent 10.5px 14px);background-size:14px 46px}
.sb-plate.wx-rain .sb-cam::before,.sb-plate.wx-cloudy .sb-cam::before{opacity:1}
.sb-plate.wx-rain .sb-cam::after{opacity:.5}
@media (prefers-reduced-motion:no-preference){ .sb-plate.wx-rain .sb-cam::after{animation:rainfall .5s linear infinite} }
.sb-plate.dusk::after{content:"";position:absolute;inset:0;z-index:300;pointer-events:none;background:linear-gradient(rgba(14,22,84,.8),rgba(44,56,128,.62));mix-blend-mode:multiply}
.sb-stars{position:absolute;inset:0;width:100%;height:100%;z-index:301;pointer-events:none}
.act.nightly .sb-plate{border-color:#3B4783;box-shadow:0 0 0 1px rgba(255,255,255,.08)}
.act.nightly .sb-text{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.18);box-shadow:none;color:#F3F6FF;cursor:default}
.act.nightly .sb-text .l.on{background:linear-gradient(transparent 58%,rgba(255,226,122,.3) 58%)}
.act.nightly .sb-title{color:#F3F6FF}
.act.nightly .sb-side{grid-template-rows:minmax(0,1fr)}
/* masal görünümü: altın ince çerçeve, ortalanmış metin, "Once upon a time" süslü yazı, ateşböcekleri ve kayan yıldız */
.act.nightly .sb-text{display:flex;border:1.5px solid rgba(255,226,122,.5);background:linear-gradient(rgba(255,255,255,.08),rgba(255,255,255,.03));box-shadow:inset 0 0 0 4px rgba(20,27,63,.3),inset 0 0 0 5px rgba(255,226,122,.2);line-height:1.5;padding:22px 18px 18px}
.act.nightly .sb-text::before{content:"✦  ✧  ✦";position:absolute;left:0;right:0;top:4px;text-align:center;font-size:11px;letter-spacing:2px;color:#FFE27A;opacity:.75;pointer-events:none}
.sb-tale{display:block;margin:auto;text-align:center;max-width:100%}
.sb-text .once{display:block;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-weight:400;font-size:1.06em;color:#FFE9A6;letter-spacing:.3px}
.act.nightly .sb-text .l.on .once{color:#FFF3C4}
.act.nightly .sb-ribbon{box-shadow:inset 0 0 0 1.5px rgba(255,226,122,.45)}
.act.nightly .sb-title{color:#FFE9A6}
.act.nightly .sb{position:relative}
.act.nightly .sb::before,.act.nightly .sb::after{content:"";position:absolute;inset:0;z-index:5;pointer-events:none;
  background:radial-gradient(circle 3px at 9% 58%,rgba(255,240,150,.95) 30%,rgba(255,240,150,0) 100%),radial-gradient(circle 2.4px at 78% 66%,rgba(255,240,150,.9) 30%,rgba(255,240,150,0) 100%),radial-gradient(circle 2.6px at 44% 90%,rgba(255,240,150,.9) 30%,rgba(255,240,150,0) 100%);
  animation:firefly 6.5s ease-in-out infinite alternate}
.act.nightly .sb::after{background:radial-gradient(circle 2.6px at 90% 44%,rgba(255,240,150,.9) 30%,rgba(255,240,150,0) 100%),radial-gradient(circle 3px at 22% 80%,rgba(255,240,150,.95) 30%,rgba(255,240,150,0) 100%),radial-gradient(circle 2.2px at 62% 52%,rgba(255,240,150,.85) 30%,rgba(255,240,150,0) 100%);
  animation-duration:9s;animation-delay:-3s;animation-direction:alternate-reverse}
@keyframes firefly{0%{transform:translate(0,0);opacity:.15}35%{opacity:.95}70%{opacity:.3}100%{transform:translate(14px,-18px);opacity:.8}}
.act.nightly .act-body{position:relative}
.act.nightly .act-body::after{content:"";position:absolute;left:4%;top:50%;width:88px;height:2px;border-radius:2px;pointer-events:none;opacity:0;rotate:16deg;
  background:linear-gradient(90deg,rgba(255,246,200,0),#FFF6C8);box-shadow:0 0 6px rgba(255,246,200,.7);animation:shoot 14s ease-in 5s infinite}
@keyframes shoot{0%{opacity:0;translate:0 0}1.5%{opacity:.95}7%{opacity:0;translate:62vw 18vw}100%{opacity:0;translate:62vw 18vw}}
/* yıldızın ışığı: gece örtüsünün ortası açılır (--lx, --ly: ışığın yeri); loş oyuncu aydınlanır */
@property --lx{syntax:'<percentage>';inherits:true;initial-value:40%}
@property --ly{syntax:'<percentage>';inherits:true;initial-value:50%}
.sb-plate.lit{transition:--lx 1.4s ease-in-out,--ly 1.4s ease-in-out}
.sb-plate.dusk.lit::after{background:radial-gradient(circle at var(--lx,40%) var(--ly,50%),rgba(255,236,170,.0) 0,rgba(120,120,170,.28) 26%,rgba(44,56,128,.62) 52%,rgba(14,22,84,.8) 100%)}
.sb-plate.dusk .sb-a.dim > .in{filter:brightness(.6) saturate(.8);transition:filter 1s}
.sb-plate.dusk.lit .sb-a.dim > .in{filter:none}
/* masal bitişi: kutu yok; parlayan ay (ya da masalın simgesi) ve "The end" */
.act.nightly .stop-done{background:none;border:0;box-shadow:none}
.act.nightly .stop-done-ico{font-size:clamp(84px,26vw,128px);filter:drop-shadow(0 0 20px rgba(255,236,150,.6));animation:floaty 5s ease-in-out infinite}
.moral{display:flex;align-items:center;gap:10px;max-width:min(92%,460px);margin:2px auto;padding:8px 14px;border-radius:18px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 3px 0 var(--lip);font:inherit;color:var(--text);text-align:left;cursor:pointer;animation:pop-in .5s .6s both}
.moral-ico{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#FFE3EF;color:#E8456B}
.moral-ico svg{width:20px;height:20px}
.moral b{display:block;font-size:clamp(16px,4.6vw,20px);line-height:1.25}
.moral i{display:block;font-style:normal;font-size:13px;font-weight:700;color:var(--text-soft)}
.act.nightly .moral{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.25);box-shadow:none;color:#F3F6FF}
.act.nightly .moral i{color:#B7C3EA}
.tale-end{margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:clamp(22px,6.5vw,30px);color:#FFE9A6;letter-spacing:.5px}
.tale-end::before,.tale-end::after{content:" ✦ ";font-style:normal;font-size:.5em;vertical-align:middle;opacity:.8}
@media (orientation:landscape) and (max-height:540px){
  .act.nightly .sb-text{padding:16px 12px 10px;line-height:1.38}
  .act.nightly .stop-done-ico{font-size:clamp(48px,14vw,72px)}
  .tale-end{font-size:18px}
}
@media (prefers-reduced-motion:reduce){
  .act.nightly .sb::before,.act.nightly .sb::after{animation:none;opacity:.55}
  .act.nightly .act-body::after{display:none}
  .act.nightly .stop-done-ico{animation:none}
}
.lib.night .lib-shelf{background:#1B2452;border-bottom-color:#3B4783;box-shadow:0 4px 0 #141B3F}
.lib.night .book{background:#27356F;border-color:rgba(255,255,255,.16);color:#F3F6FF}
.lib.night .book small{color:#B7C3EA}
/* ana sayfa: hikâyeler ayrı, konular başlıklar altında */
.groups.stories{grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:22px}
.gcard.scard{padding:8px 8px 10px}
.gcard.scard .sb-plate{width:100%;border-width:3px;border-radius:16px;box-shadow:none;pointer-events:none;margin-bottom:4px}
.gcard.scard b{font-size:19px}
.sec-t{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 8px;margin:0 4px 8px;font-family:var(--font-display);font-size:17px;font-weight:800;color:var(--text)}
.sec-t small{font-family:var(--font-body);font-size:12px;font-weight:800;color:var(--text-soft)}
.groups.topic{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 8px;margin-bottom:18px}
.groups.topic .gcard{padding:10px 6px 9px;border-radius:20px;align-content:start}
.groups.topic .gcard .g-ico{font-size:40px}
.groups.topic .gcard b{font-size:clamp(13px,3.7vw,16px);line-height:1.12;overflow-wrap:anywhere}
.groups.topic .gcard small{font-size:11px;line-height:1.15}
.groups.topic .g-bar{height:8px;margin-top:4px}
.groups.topic .g-n{font-size:12px}
@media (min-width:700px){ .groups.topic{grid-template-columns:repeat(4,minmax(0,1fr))} }
/* kitaplık rafları */
.lib{display:grid;gap:6px;padding:2px 2px 28px}
.shelf-t{display:flex;align-items:baseline;gap:8px;margin:12px 6px 0;font-family:var(--font-display);font-size:19px;font-weight:800;color:var(--text)}
.shelf-t small{font-family:var(--font-body);font-size:13px;font-weight:800;color:var(--text-soft)}
.lib-shelf{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:10px 10px 12px;border-radius:18px;background:var(--paper-2);border-bottom:9px solid #C98A4C;box-shadow:0 4px 0 #9A6230}
.book{position:relative;display:grid;gap:3px;justify-items:center;align-content:start;padding:7px 7px 6px;border-radius:16px;background:var(--paper);border:2px solid var(--edge);box-shadow:0 5px 0 var(--lip);font:inherit;color:var(--text);cursor:pointer;text-align:center;min-width:0}
.book:active{transform:translateY(3px);box-shadow:0 2px 0 var(--lip)}
.book .sb-plate{width:100%;border-width:3px;border-radius:12px;box-shadow:none;pointer-events:none}
.book b{font-family:var(--font-display);font-size:clamp(14px,4vw,17px);line-height:1.12}
.book small{font-size:12px;font-weight:800;color:var(--text-soft)}
.book .stop-ok{position:absolute;top:-8px;right:-6px}
@media (min-width:600px){ .lib-shelf{grid-template-columns:repeat(4,minmax(0,1fr))} }
@media (prefers-reduced-motion:reduce){
  .sb-snow,.sb-bub,.sb-weed,.sb-shoot{animation:none!important}
  .sb-shoot{opacity:0}
}
/* iki resimli anlatımlar */
.duo{position:relative;display:inline-block;width:1.12em;height:1.12em;vertical-align:middle}
.duo > .emo:first-child{position:absolute;left:-.02em;top:-.04em;font-size:.92em}
.duo > .bdg{position:absolute;right:-.1em;bottom:-.08em;font-size:.5em;filter:drop-shadow(0 0 .05em #FFFFFF) drop-shadow(0 .03em .02em rgba(20,30,60,.25))}
.pairp{position:relative;display:inline-block;width:1.2em;height:1.12em;vertical-align:middle}
.pairp > .emo{position:absolute;bottom:0}
.pairp > .pl{left:-.04em;font-size:.76em}
.pairp > .ps{right:-.02em;font-size:.36em}
.pairp > .dim{opacity:.3;filter:grayscale(1)}
.bars{display:inline-grid;align-content:center;gap:.16em;width:1.12em;height:1.12em;vertical-align:middle}
.bars > i{display:block;height:.2em;border-radius:.1em;background:var(--paper-2);border:.03em solid var(--edge)}
.bars > .bl{width:100%}
.bars > .bs{width:42%}
.bars > .on{background:var(--c-blue);border-color:var(--line)}
/* soru-cevap durağı */
.qa-wrap{display:grid;justify-items:center;gap:min(16px,2svh)}
.qa-show{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:4px 8px;max-width:min(92vw,440px);background:var(--paper);border:2px solid var(--edge);border-radius:24px;box-shadow:0 5px 0 var(--lip);padding:8px 16px;font-size:min(22vw,13svh,110px);line-height:1.05}
.qa-show.many{font-size:min(12vw,7.5svh,62px)}
.qa-show.lots{font-size:min(10.5vw,6svh,52px);gap:2px 6px}
.qa-pic{display:grid;place-items:center}
.qa-model .qa-show{background:none;border:0;box-shadow:none;padding:4px;font-size:min(34vw,19svh,170px)}
.qa-model .qa-show.many{font-size:min(15vw,9svh,76px)}
.qa-model .qa-show.lots{font-size:min(10.5vw,6svh,52px)}
@media (orientation:landscape) and (max-height:540px){
  .qa-wrap{gap:6px}
  .qa-show{max-width:100%;flex-wrap:nowrap;padding:3px 12px;border-radius:16px;font-size:min(12vw,14svh,70px)}
  .qa-show.many{font-size:min(6vw,11svh,44px)}
  .qa-show.lots{flex-wrap:wrap;font-size:min(4.2vw,8svh,30px);gap:0 6px}
  .qa-model{grid-auto-flow:column;align-items:center;gap:14px}
  .qa-model .qa-show,.book-page.qa-model .qa-show{font-size:min(14vw,26svh,100px)}
  .qa-model .qa-show.many,.book-page.qa-model .qa-show.many{font-size:min(7vw,13svh,50px)}
  .qa-model .qa-show.lots{font-size:min(4.2vw,8svh,30px)}
}
.yn-row{gap:26px;align-items:center}
.yn-btn{width:92px;height:92px;border-radius:50%;border:2px solid rgba(0,0,0,.08);display:grid;place-items:center;padding:0;color:#FFFFFF;box-shadow:0 6px 0 var(--lip);transition:transform .08s,box-shadow .08s}
.yn-btn svg{width:46px;height:46px}
.yn-btn:active{transform:translateY(3px);box-shadow:0 1px 0 var(--lip)}
.yn-btn.soft{animation:boing .5s}
.yn-btn.chosen{box-shadow:0 6px 0 var(--lip),0 0 0 7px var(--sun)}
.dropbox{position:relative;width:clamp(120px,min(40vw,24svh),180px);aspect-ratio:1;background:none;border:0;padding:0;border-radius:26px;font-size:clamp(96px,min(32vw,20svh),150px);line-height:1;display:grid;place-items:center;transition:transform .15s}
.dropbox.awaiting,.dropbox.hover{outline:4px dashed var(--sun);outline-offset:2px}
.dropbox.awaiting{animation:breathe 1.1s ease-in-out infinite}
.dropbox.hover{transform:scale(1.08)}
.dropbox .bx{display:block;width:100%;height:100%;overflow:visible}
.dropbox .bx-tape{transition:opacity .12s}
.dropbox.open .bx-tape{opacity:0}
.dropbox.gulp .bx-all{transform-box:fill-box;transform-origin:50% 100%;animation:bx-gulp .42s cubic-bezier(.3,1.5,.5,1)}
@keyframes bx-gulp{0%{transform:scale(1)}30%{transform:scale(1.1,.86)}65%{transform:scale(.95,1.07)}100%{transform:scale(1)}}
.stop-match{grid-template-columns:repeat(3,minmax(0,1fr));max-width:min(420px,58svh);width:100%}
.gift{display:flex;align-items:center;gap:10px;padding:8px 18px;background:var(--paper);border:2px solid var(--edge);border-radius:99px;box-shadow:0 4px 0 var(--lip);font-family:var(--font-display);font-weight:800;font-size:22px;animation:pop-in .5s .6s backwards}
.gift-ico{font-size:40px}
.gift-to{font-size:30px}
.gift-to::before{content:"→";margin-right:8px;font-family:var(--font-display);color:var(--text-soft)}
.decor{position:absolute;z-index:1;transform:translate(-50%,-50%);font-size:clamp(26px,8vw,40px);line-height:1;filter:drop-shadow(0 2px 2px rgba(20,30,60,.2));animation:pop-in .5s backwards}
.treat-btn{position:absolute;z-index:3;top:8%;right:6%;display:flex;align-items:center;gap:4px;padding:6px 12px 6px 8px;background:var(--paper);border:2px solid var(--edge);border-radius:99px;box-shadow:0 4px 0 var(--lip);font-family:var(--font-display);font-weight:800;font-size:20px;color:var(--text)}
.treat-btn .emo{font-size:32px}
.treat-btn:active{transform:translateY(3px);box-shadow:0 1px 0 var(--lip)}

/* ---------- gardırop, oda düzenleme, hikâye durakları ---------- */
.room-tools{position:absolute;z-index:3;left:5%;bottom:5%;display:flex;gap:8px}
.tool-round{width:56px;height:56px;border-radius:50%;background:var(--paper);border:2px solid var(--edge);box-shadow:0 4px 0 var(--lip);display:grid;place-items:center;padding:0;font-size:28px;line-height:1}
.tool-round:active{transform:translateY(3px);box-shadow:0 1px 0 var(--lip)}
.field.closet .item{touch-action:manipulation}
.item.worn{background:var(--good-soft);box-shadow:0 5px 0 var(--lip),0 0 0 5px var(--go)}
.pet-tap.ghosted{opacity:.45;pointer-events:none}
.decor-btn{background:none;border:0;padding:6px;border-radius:16px;font-size:clamp(34px,10vw,48px);touch-action:none;z-index:2;animation:none}
.decor-btn.selected{background:rgba(255,255,255,.5);box-shadow:0 0 0 4px var(--sun)}
.decor-btn.moving{transform:translate(-50%,-50%) scale(1.2);z-index:4}
.pet-scene.decorating{outline:3px dashed var(--edge);outline-offset:-10px}
.tale-stage{align-items:center}
.tale-ico{position:relative;z-index:1;font-size:clamp(90px,30vw,150px);line-height:1;animation:hop 1.4s ease-in-out 2}
.bush.boxed .leaves{display:grid;place-items:center;height:100%}
.bush.boxed .cover{font-size:calc(var(--item) * 1.05);line-height:1}
.bush.boxed.open .leaves{transform:translateY(40%) scale(.7);opacity:.35}

/* ---------- son rötuşlar ---------- */
.cat-tile,.feature,.wod,.ph-icon,.next-btn,.say-btn,.act-btn.replay,.btn.primary,.pet-do.now,.sun-btn,.big-round.go{border-color:rgba(0,0,0,.08)}
@supports (color:color-mix(in srgb,red,blue)){
  .cat-tile,.feature,.wod{--lip:color-mix(in srgb,var(--cat) 72%,#1E2A4A)}
  .next-btn,.big-round.go,.pet-do.now{--lip:color-mix(in srgb,var(--go) 68%,#1E2A4A)}
  .say-btn,.act-btn.replay,.btn.primary,.sun-btn,#toast{--lip:color-mix(in srgb,var(--sun) 70%,#5A3A00)}
}
#app{overflow-x:clip}
#app > *{animation:view-in .28s cubic-bezier(.2,.8,.3,1)}
/* Ekran geçişleri: ileri giderken sağdan, geri dönerken soldan kayar; etkinlik ekranı büyüyerek açılır. */
#app[data-nav="fwd"] > *{animation:nav-fwd .36s cubic-bezier(.2,.85,.3,1) backwards}
#app[data-nav="back"] > *{animation:nav-back .36s cubic-bezier(.2,.85,.3,1) backwards}
#app[data-nav="open"] > *{animation:nav-open .38s cubic-bezier(.25,1.2,.4,1) backwards}
@keyframes nav-fwd{from{opacity:0;transform:translateX(min(22vw,120px))}}
@keyframes nav-back{from{opacity:0;transform:translateX(max(-22vw,-120px))}}
@keyframes nav-open{from{opacity:0;transform:scale(.9)}}
#app[data-nav="page"] > *,#app[data-nav="page"] .act-body > *{animation:none}
@media (prefers-reduced-motion:reduce){#app[data-nav] > *{animation:none}}
.act-body > *{animation:view-in .3s cubic-bezier(.2,.8,.3,1) backwards}
.act-body > *:nth-child(2){animation-delay:.05s}
.act-body > *:nth-child(3){animation-delay:.1s}
@keyframes view-in{from{opacity:0;transform:translateY(14px)}}
/* Bölüm içinde sayfa değişimi: biten sayfa, sol kenarından ciltli bir kitap sayfası gibi sola çevrilir; yeni sayfa altından görünür (bkz. pageTurn). */
.page-leaf{position:fixed;z-index:60;pointer-events:none}
.owl.emo.art{display:block;width:100%;height:auto;aspect-ratio:1;font-size:0}
.logo .owl.emo.art{width:42px}
.modal > .owl.emo.art{width:112px;margin:-82px auto -4px}
.word-card .pic,.choice,.mc-front,.sticker .pic,.item,.r-item .pic,.pick .pic,.teach-pic{filter:drop-shadow(0 3px 2px rgba(20,30,60,.16))}
.ph-title h1{font-size:clamp(18px,5.2vw,32px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-title span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dots{max-width:104px}
.pet-act{--pw:min(60vw,34vh,270px);--pw:min(60vw,34svh,270px)}
.pet-act .act-main{align-content:center}
.pet-scene{align-self:center;width:100%;height:clamp(230px,46vh,460px);height:clamp(230px,46svh,460px)}
.pet-box::after{content:"";position:absolute;left:18%;right:18%;bottom:-2%;height:8%;border-radius:50%;background:rgba(20,30,60,.18);z-index:-1}
/* boyalı arka plan + günün saatine göre renk perdesi */
.pet-bgw{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden}
.pet-bgw > svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.pet-bgw > i{position:absolute;inset:0}
.pet-scene[data-time="evening"] .pet-bgw > i{background:linear-gradient(rgba(255,140,70,.26),rgba(255,110,90,.14))}
.pet-scene[data-time="night"]:not(.bedroom) .pet-bgw > i{background:rgba(16,24,66,.42)}
.pet-scene.park::before,.pet-scene.park.p-beach::after{display:none}
.pet-scene .rug{border:0;height:13%;background:radial-gradient(ellipse at center,#FF8FB8 0 26%,#FFA9CB 26% 50%,#FFC8DF 50% 76%,#FF8FB8 76%);box-shadow:0 3px 0 rgba(60,30,20,.16);opacity:1}
.pet-scene > .pet-tap,.pet-scene > .pet-drop,.pet-scene > .pet-box,.pet-scene > .walker{z-index:2}
@media (orientation:landscape) and (max-height:540px){.pet-actions{display:grid;grid-template-columns:auto auto;justify-content:center;gap:10px}.adopt{gap:6px}.adopt-card b{font-size:12px}}
/* yeni etkinlikler */
.pet-box.smudge .pet .head .mud{display:inline}
.pet .arm{display:none}
/* veteriner: masa, dokunma noktaları, yara bandı, dinleme aleti */
.pet-scene.vet{padding-bottom:9%}
.vet-table{position:absolute;z-index:1;left:10%;right:10%;bottom:4%;height:9.5%;border-radius:12px;background:linear-gradient(#9BDCFF,#5FB4EA);box-shadow:0 4px 0 rgba(20,50,90,.28),inset 0 5px 0 rgba(255,255,255,.45)}
.vet-table::before,.vet-table::after{content:"";position:absolute;top:96%;width:5%;height:60%;background:#9FB2C4;border-radius:0 0 4px 4px}
.vet-table::before{left:8%}.vet-table::after{right:8%}
.spot{position:absolute;z-index:3;width:24%;min-width:44px;aspect-ratio:1;translate:-50% -50%;border-radius:50%;border:0;background:none;padding:0;display:grid;place-items:center;font-size:calc(var(--pw) * .15);line-height:1;touch-action:manipulation}
.spot.hint-glow{background:rgba(255,220,90,.35);box-shadow:0 0 0 4px var(--paper),0 0 0 9px var(--sun)!important}
.spot.fixed{pointer-events:none;opacity:1}
.spot.fixed .emo{animation:pop-in .4s;filter:drop-shadow(0 2px 1px rgba(20,30,60,.25))}
.steth-on{position:absolute;left:50%;top:76%;translate:-50% -50%;z-index:3;font-size:calc(var(--pw) * .3);line-height:1;animation:breathe .6s ease-in-out infinite;pointer-events:none}
.item.tool-btn .tool-svg{width:70%;height:70%}
/* numaralar ve dans: do-* büyük hayvanda bir kez, mv-* karttaki küçük hayvanda sürekli oynar */
.item.pose{overflow:hidden;touch-action:manipulation}
.pose-pet{display:block;width:62%;--pw:100%}
.pose-pet .pet-box{--grow:1;width:100%}
.pet-box.do-jump > svg.pet{animation:mvjump .7s cubic-bezier(.3,0,.4,1) 2}
.pet-box.mv-jump > svg.pet{animation:mvjump .9s cubic-bezier(.3,0,.4,1) infinite}
.pet-box.do-spin > svg.pet{animation:mvspin 1.3s ease-in-out}
.pet-box.mv-spin > svg.pet{animation:mvspin 1.7s ease-in-out infinite}
.pet-box.do-roll > svg.pet,.pet-box.mv-roll > svg.pet{transform-origin:50% 62%}
.pet-box.do-roll > svg.pet{animation:mvroll 1.4s ease-in-out}
.pet-box.mv-roll > svg.pet{animation:mvroll 1.9s ease-in-out infinite}
.pet-box.do-lie > svg.pet,.pet-box.mv-lie > svg.pet{transform-origin:50% 100%}
.pet-box.do-lie > svg.pet{animation:mvlie 1.6s ease-in-out}
.pet-box.mv-lie > svg.pet{animation:mvlie 2.2s ease-in-out infinite}
.pet-box.do-shake > svg.pet,.pet-box.mv-shake > svg.pet{transform-origin:50% 92%}
.pet-box.do-shake > svg.pet{animation:mvshake .36s ease-in-out 4}
.pet-box.mv-shake > svg.pet{animation:mvshake .46s ease-in-out infinite}
.pet-box.do-wave .pet .arm-r,.pet-box.mv-wave .pet .arm-r{display:inline;animation:mvwave .42s ease-in-out infinite alternate}
.pet-box.do-wave .pet .wing-r,.pet-box.mv-wave .pet .wing-r{animation:mvwing .42s ease-in-out infinite alternate}
.pet-box.do-clap .pet .arm,.pet-box.mv-clap .pet .arm,.pet-box.playing .pet .arm{display:inline}
.pet-box.do-clap .pet .arm-l,.pet-box.mv-clap .pet .arm-l,.pet-box.playing .pet .arm-l{animation:mvclapl .36s ease-in-out infinite}
.pet-box.do-clap .pet .arm-r,.pet-box.mv-clap .pet .arm-r,.pet-box.playing .pet .arm-r{animation:mvclapr .36s ease-in-out infinite}
.pet-box.do-clap .pet .wing-l,.pet-box.mv-clap .pet .wing-l,.pet-box.playing .pet .wing-l{animation:flapl .36s ease-in-out infinite}
.pet-box.do-clap .pet .wing-r,.pet-box.mv-clap .pet .wing-r,.pet-box.playing .pet .wing-r{animation:flapr .36s ease-in-out infinite}
@keyframes mvjump{0%,100%{transform:translateY(0) scale(1.05,.94)}45%{transform:translateY(-24%) scale(.96,1.05)}}
@keyframes mvspin{0%{transform:rotateY(0)}100%{transform:rotateY(360deg)}}
@keyframes mvroll{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}
@keyframes mvlie{0%,100%{transform:none}22%,78%{transform:scale(1.2,.58)}}
@keyframes mvshake{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(9deg)}}
@keyframes mvwave{from{transform:rotate(-152deg)}to{transform:rotate(-112deg)}}
@keyframes mvwing{from{transform:rotate(-70deg)}to{transform:rotate(-30deg)}}
@keyframes mvclapl{0%,100%{transform:rotate(-50deg)}50%{transform:rotate(-78deg)}}
@keyframes mvclapr{0%,100%{transform:rotate(50deg)}50%{transform:rotate(78deg)}}
@media (prefers-reduced-motion:reduce){
  .pet-box.mv-jump > svg.pet{transform:translateY(-20%)}.pet-box.mv-spin > svg.pet{transform:scaleX(.42)}.pet-box.mv-roll > svg.pet{transform:rotate(180deg)}.pet-box.mv-lie > svg.pet{transform:scale(1.2,.58)}.pet-box.mv-shake > svg.pet{transform:rotate(-13deg)}
  .pet-box.mv-wave .pet .arm-r{transform:rotate(-140deg)}.pet-box.mv-wave .pet .wing-r{transform:rotate(-60deg)}.pet-box.mv-clap .pet .arm-l{transform:rotate(-74deg)}.pet-box.mv-clap .pet .arm-r{transform:rotate(74deg)}
}
.band-inst{position:absolute;z-index:2;left:7%;bottom:8%;font-size:clamp(44px,14vw,80px);line-height:1;filter:drop-shadow(0 3px 2px rgba(20,30,60,.25));animation:pop-in .35s}
.band-inst:empty{display:none}
/* dost çalgıyı çalarken: davul önünde yerde, klavye kucağında, gitar gövdesinin önünde, trompet ağzının yanında */
.held-inst{position:absolute;z-index:3;left:0;right:0;bottom:0;text-align:center;line-height:1;pointer-events:none;font-size:calc(var(--pw,200px) * .42);filter:drop-shadow(0 3px 2px rgba(20,30,60,.25))}
.held-inst .hi-in,.held-inst .hi-in > *{display:inline-block}
.held-inst.soft .hi-in > *{animation:boing .24s}
.held-inst.i-drum{bottom:-4%}
.held-inst.i-piano{bottom:4%;font-size:calc(var(--pw,200px) * .46)}
.held-inst.i-piano .hi-in{transform:scale(1.2,.58);transform-origin:50% 100%}
.held-inst.i-guitar{bottom:14%;font-size:calc(var(--pw,200px) * .5)}
.held-inst.i-trumpet{left:32%;bottom:39%;font-size:calc(var(--pw,200px) * .34)}
.held-inst.i-trumpet .hi-in{transform:rotate(-14deg)}
.pet-box.playing > svg.pet{transform-origin:50% 92%;animation:playbob .5s ease-in-out infinite}
@keyframes playbob{50%{transform:translateY(-2.5%) rotate(-2deg)}}
.spk{position:absolute;z-index:1;left:4%;top:50%;width:12%;height:20%;pointer-events:none;transform-origin:50% 100%}
.spk > svg{display:block;width:100%;height:100%}
.spk.thump{animation:thump .24s ease-out}
@keyframes thump{40%{transform:scale(1.05,1.08)}}
@media (prefers-reduced-motion:reduce){ .pet-box.playing > svg.pet,.spk.thump,.band-inst{animation:none} }
/* bahçe: tarh, fideler, sepet, yağmur ve güneş */
.pet-scene.garden,.pet-scene.shop{justify-content:flex-start;padding-left:3%;--pw:min(34vw,22vh,170px);--pw:min(34vw,22svh,170px)}
.pet-scene.tidy{justify-content:flex-start;padding-left:31%;--pw:min(34vw,24vh,180px);--pw:min(34vw,24svh,180px)}
.tidy-box{position:absolute;left:2%;bottom:6%;width:31%;aspect-ratio:120/100}
.tidy-box > svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.tidy-box .tb-back{z-index:1}.tidy-box .tb-front{z-index:3;transform-origin:50% 100%}
.tidy-box.bump .tb-front{animation:boxbump .35s}
@keyframes boxbump{40%{transform:scale(1.05,.93)}}
.tidy-table{position:absolute;right:1%;bottom:6%;width:54%;aspect-ratio:200/130}
.tidy-table > svg{position:absolute;inset:0;width:100%;height:100%;z-index:1}
.tidy .tspot{position:absolute;z-index:6;border:0;padding:0;background:none;border-radius:16px}
.tidy-box .tspot.in{left:-4%;right:-4%;top:-12%;bottom:-4%}
.tidy-table .tspot.on{left:0;right:0;top:-40%;height:62%}
.tidy-table .tspot.under{left:8%;right:8%;top:40%;bottom:-4%}
.tidy[data-phase="item"] .tspot,.tidy[data-phase="busy"] .tspot,.tidy[data-phase="spot"] .tidy-item,.tidy[data-phase="busy"] .tidy-item{pointer-events:none}
.tidy[data-phase="spot"] .tspot{outline:3px dashed rgba(255,255,255,.9);outline-offset:-4px;animation:spotpulse 1.6s ease-in-out infinite}
@keyframes spotpulse{50%{background:rgba(255,255,255,.2)}}
.tidy-item{position:absolute;z-index:4;background:none;border:0;padding:2px;border-radius:16px;font-size:clamp(36px,11vw,60px);line-height:1;filter:drop-shadow(0 3px 2px rgba(0,0,0,.22))}
.tidy-item.held{z-index:5}.tidy-item.inbox{z-index:2}.tidy-item.under{z-index:2}
.tidy-item.hint-glow{box-shadow:0 0 0 4px var(--paper),0 0 0 10px var(--sun);background:rgba(255,255,255,.35)}
@media (prefers-reduced-motion:reduce){ .tidy[data-phase="spot"] .tspot,.tidy-box.bump .tb-front{animation:none} }
.pet-scene.paint{justify-content:flex-start;padding-left:2%;--pw:min(32vw,21vh,160px);--pw:min(32vw,21svh,160px)}
.easel{position:absolute;z-index:1;right:3%;bottom:4%;width:min(58%,340px);aspect-ratio:200/196;pointer-events:none}
.easel-art{display:block;width:100%;height:100%;overflow:visible}
.easel .frame{opacity:0;transition:opacity .6s}
.easel.framed .frame{opacity:1}
.easel.framed{animation:pop-in .6s}
.easel .pp.done{animation:pp-done .5s}
@keyframes pp-done{40%{opacity:.85}100%{opacity:1}}
.item.pot .ipic svg{width:88%;height:88%;display:block;margin:auto}
.item.pot.dip .ipic{animation:pot-dip .45s}
@keyframes pot-dip{30%{transform:translateY(8%) scale(1.06,.92)}100%{transform:none}}
.paint-brush{position:fixed;left:0;top:0;z-index:60;pointer-events:none;width:46px;height:46px;margin:-40px 0 0 -6px;font-size:40px;line-height:1}
.paint-brush > .emo{display:block;transform:scaleX(-1)}
.paint-brush > i{position:absolute;left:2px;bottom:2px;width:10px;height:10px;border-radius:50%}
@media (prefers-reduced-motion:reduce){ .easel.framed,.item.pot.dip .ipic{animation:none} }
.plots{position:absolute;z-index:2;left:36%;right:19%;bottom:4%;display:flex;justify-content:space-between;align-items:flex-end}
.plot{position:relative;width:31%;aspect-ratio:1/1.15;border:0;background:none;padding:0;border-radius:16px;font-size:clamp(30px,9.5vw,54px);line-height:1;display:grid;place-items:end center;touch-action:manipulation}
.plot::before{content:"";position:absolute;left:4%;right:4%;bottom:0;height:24%;border-radius:50%;background:#6B4222;box-shadow:inset 0 3px 0 #94643A,0 2px 0 rgba(40,20,5,.3)}
.plot:disabled{opacity:1}
.plot-in{position:relative;z-index:1;display:grid;place-items:center;margin-bottom:12%}
.plot.seeded .plot-in:empty::after{content:"";display:block;width:.26em;height:.2em;border-radius:50%;background:#F4E3B5;border:2px solid #B8843A;animation:pop-in .35s}
.plot.sprout .plot-in{font-size:.62em;animation:pop-in .45s}
.plot.grown .plot-in{animation:pop-in .5s cubic-bezier(.3,1.6,.5,1)}
.plot.picked .plot-in{visibility:hidden}
.plot.hint-glow{background:rgba(255,255,255,.35);box-shadow:0 0 0 4px var(--paper),0 0 0 9px var(--sun)!important}
.g-basket{position:absolute;z-index:2;right:1.5%;bottom:4%;font-size:clamp(34px,10.5vw,58px);line-height:1}
.g-in{position:absolute;left:8%;right:8%;bottom:52%;display:flex;justify-content:center;align-items:flex-end;font-size:.42em;z-index:1}
.g-in > span{margin:0 -6%}
.g-tool{position:absolute;z-index:4;left:0;top:0;pointer-events:none;filter:drop-shadow(0 4px 3px rgba(20,30,60,.22))}
.g-tool .tool-svg{display:block;width:100%;height:auto}
.g-bit{position:absolute;z-index:4;left:0;top:0;pointer-events:none;margin:-5px 0 0 -3px}
.g-bit.drop{width:7px;height:10px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#5FB4EA;box-shadow:inset -1px -2px 0 rgba(30,90,170,.35)}
.g-bit.seed{width:7px;height:5px;border-radius:50%;background:#F4E3B5;border:1.5px solid #B8843A}
.g-sun{position:absolute;z-index:1;right:9%;top:7%;width:17%;max-width:86px;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#FFF7B8 0 38%,#FFD23F 40% 62%,rgba(255,210,63,0) 64%);opacity:0;transform:scale(.4);transition:opacity .5s,transform .7s cubic-bezier(.3,1.6,.5,1)}
.g-sun.on{opacity:1;transform:scale(1);box-shadow:0 0 0 12px rgba(255,236,150,.4),0 0 60px 30px rgba(255,236,150,.55)}
/* dükkân: raf, ürünler, sepet */
.shop-shelf{position:absolute;z-index:2;left:5%;right:5%;top:8%;display:flex;justify-content:space-around;align-items:flex-end;padding:2.5% 2% 1.5%;background:linear-gradient(rgba(255,250,240,.95),rgba(255,240,214,.95));border:2px solid #C98F52;border-bottom:10px solid #B67A45;box-shadow:0 5px 0 rgba(60,30,10,.28);border-radius:16px 16px 6px 6px}
.shop-good{border:0;background:none;padding:2px 4px;border-radius:16px;font-size:clamp(40px,13vw,66px);line-height:1;touch-action:manipulation}
.shop-good.bounce > *{animation:boing .5s}
.shop-good.hint-glow{background:rgba(255,255,255,.5);box-shadow:0 0 0 4px var(--paper),0 0 0 9px var(--sun)!important}
.pet-scene .shop-basket{position:absolute;z-index:2;right:5%;bottom:3%;width:clamp(96px,30%,150px);font-size:clamp(64px,20vw,104px)}

/* ---------- 7–9 yaş: okuma ve temalar ---------- */
.svgpic{display:inline-block;width:1.12em;height:1.12em;vertical-align:middle;line-height:0}
.svgpic svg{width:100%;height:100%;display:block;filter:drop-shadow(0 .03em .02em rgba(20,30,60,.22))}
.daycard{position:relative;display:inline-grid;place-items:center;width:1.05em;height:1.05em;padding-top:.2em;box-sizing:border-box;background:#FFFFFF;border:.05em solid var(--line);border-radius:.14em;box-shadow:inset 0 -.06em 0 rgba(0,0,0,.08);vertical-align:middle;line-height:1}
.daycard > i{position:absolute;left:-.05em;right:-.05em;top:-.05em;height:.28em;background:#FF6B5E;border:.05em solid var(--line);border-radius:.14em .14em 0 0}
.daycard > b{font-family:var(--font-display);font-weight:800;font-size:.34em;color:#1E2A4A}
.r-hint{margin:6px 0 0;text-align:center;font-size:15px;font-weight:700;color:var(--text-soft)}
.ltile{position:relative;display:inline-grid;place-items:center;min-width:64px;height:72px;padding:0 10px;border-radius:18px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 5px 0 var(--lip);font-family:var(--font-display);font-weight:800;font-size:46px;line-height:1;color:var(--text);touch-action:none;-webkit-touch-callout:none;transition:transform .15s,box-shadow .15s,opacity .2s,background .2s}
.ltile > *{pointer-events:none}
.ltile.big{min-width:92px;height:100px;font-size:66px;border-radius:24px}
.ltile.heard{background:var(--paper-2)}
.ltile.on{background:var(--hl);transform:translateY(-6px) scale(1.08)}
.ltile.chosen{background:var(--good-soft);transform:scale(1.08)}
.ltile.soft,.r-card.soft,.r-ans.soft{animation:boing .5s}
.ltile.bounce,.r-card.bounce,.rw.bounce,.r-say.bounce,.r-big.bounce,.r-key.bounce,.r-show.bounce{animation:boing .5s}
.ltile.selected,.r-card.selected{transform:translateY(-6px);box-shadow:0 0 0 4px var(--paper),0 0 0 9px var(--sun)}
.ltile.dragging,.r-card.dragging{opacity:.25}
.ltile.used,.r-card.used{visibility:hidden}
.ltile.drag-ghost,.r-card.drag-ghost{animation:none}
.r-letters{display:flex;justify-content:center;gap:16px;flex-wrap:wrap}
.r-teach{display:flex;justify-content:center;align-items:center;gap:clamp(14px,4vw,34px);flex-wrap:wrap}
.r-big{display:grid;place-items:center;gap:0;width:clamp(132px,36vw,190px);aspect-ratio:1;border-radius:32px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 6px 0 var(--lip);font-family:var(--font-display);font-weight:800;color:var(--text);line-height:.9}
.r-big > span{font-size:clamp(96px,26vw,138px)}
.r-big > small{font-size:24px;color:var(--text-soft);margin-top:-10px}
.r-key{display:grid;justify-items:center;gap:6px;padding:12px 18px 10px;border-radius:26px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 6px 0 var(--lip);color:var(--text)}
.r-kpic{font-size:clamp(70px,20vw,96px);line-height:1}
.r-key b{font-family:var(--font-display);font-weight:800;font-size:clamp(28px,8vw,38px);line-height:1}
.r-key u,.rb-text u{text-decoration:none;color:#E2457A}
.r-blend,.r-read{display:grid;justify-items:center;gap:16px}
.r-word{display:flex;justify-content:center;gap:4px;transition:gap .45s cubic-bezier(.3,1.3,.5,1)}
.r-word.apart{gap:22px}
.r-word.read .ltile{border-color:transparent;box-shadow:none;background:transparent;min-width:0;padding:0 1px}
.r-word.read .ltile.on{background:var(--hl);border-radius:12px}
.r-word.read:not(.whole){padding:4px 14px;border-radius:22px;background:var(--paper);border:2px solid var(--edge);box-shadow:0 5px 0 var(--lip)}
.r-word.whole{padding:10px 22px;border-radius:22px;background:var(--paper);border:2px solid var(--edge);box-shadow:0 5px 0 var(--lip)}
.r-whole{font-family:var(--font-display);font-weight:800;font-size:clamp(40px,11vw,58px);line-height:1.1;color:var(--text)}
.r-join{display:grid;place-items:center;width:96px;height:64px;border-radius:32px;border:0;background:var(--go);color:#FFFFFF;box-shadow:0 5px 0 rgba(0,0,0,.2)}
.r-join svg{width:56px;height:28px}
.r-pics{flex-wrap:nowrap}
.r-order{display:grid;justify-items:center;gap:14px;width:100%}
.r-show{display:grid;place-items:center;width:clamp(92px,26vw,120px);aspect-ratio:1;border-radius:24px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 5px 0 var(--lip);font-size:clamp(62px,17vw,82px);line-height:1;padding:0}
.r-show.small{width:76px;font-size:54px;border-radius:18px;flex:none}
.r-slots{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;padding:8px 12px;border-radius:22px;min-height:84px;align-items:center}
.r-slots.awaiting,.r-slots.hover{outline:4px dashed var(--sun);outline-offset:2px}
.r-slot{display:grid;place-items:center;min-width:58px;height:68px;padding:0 6px;border-radius:16px;border:3px dashed var(--text-soft);background:var(--paper-2);font-family:var(--font-display);font-weight:800;font-size:44px;line-height:1;color:var(--text);opacity:.85}
.r-slot.full{border-style:solid;border-color:var(--go);background:var(--good-soft);opacity:1}
.r-order.build .r-slot{min-width:70px;height:56px;font-size:26px;padding:0 12px}
.r-pieces{display:flex;justify-content:center;gap:12px;flex-wrap:wrap;max-width:560px}
.r-card{display:inline-grid;place-items:center;min-height:56px;padding:6px 16px;border-radius:16px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 5px 0 var(--lip);font-family:var(--font-display);font-weight:800;font-size:26px;line-height:1;color:var(--text);touch-action:none;-webkit-touch-callout:none;transition:transform .15s,box-shadow .15s}
.r-card > *{pointer-events:none}
/* küçük telefon: harf kartları tek sıraya sığsın, alttaki kartlar ekranın dışına taşmasın */
@media (max-width:380px), (orientation:portrait) and (max-height:640px){
  .r-order{gap:10px}
  .r-show{width:84px;font-size:56px;border-radius:20px}
  .r-slots{min-height:66px;padding:4px 8px;gap:6px}
  .r-slot{min-width:48px;height:58px;font-size:36px;border-radius:14px}
  .r-pieces{gap:8px}
  .r-order .ltile{min-width:50px;height:58px;padding:0 6px;font-size:36px;border-radius:15px}
  .r-order.build .r-slot{min-width:44px;height:42px;padding:0 8px;font-size:19px;border-width:2px;border-radius:12px}
  .r-order.build .r-card{min-height:44px;padding:4px 10px;font-size:20px;border-radius:14px}
}
/* yatay ve kısa ekran: resim solda, yuvalar ve kartlar sağda */
@media (orientation:landscape) and (max-height:540px){
  .r-order{grid-template-columns:auto auto;grid-template-areas:"pic slots" "pic pieces";justify-content:center;align-items:center;gap:8px 16px}
  .r-show{grid-area:pic;width:84px;font-size:56px;border-radius:20px}
  .r-slots{grid-area:slots;min-height:66px;padding:4px 8px;gap:6px}
  .r-pieces{grid-area:pieces;gap:8px}
  .r-slot{min-width:48px;height:58px;font-size:36px;border-radius:14px}
  .r-order .ltile{min-width:50px;height:58px;padding:0 6px;font-size:36px;border-radius:15px}
  .r-order.build .r-slot{min-width:44px;height:42px;padding:0 8px;font-size:19px;border-width:2px;border-radius:12px}
  .r-order.build .r-card{min-height:44px;padding:4px 10px;font-size:20px;border-radius:14px}
  .r-order.build .r-slots{max-width:330px}
}
.r-dialog{display:grid;gap:10px;width:min(100%,560px)}
.r-line{display:flex;align-items:center;gap:10px;transition:opacity .2s}
.r-line.me{flex-direction:row-reverse}
.r-av{display:grid;place-items:center;flex:none;width:52px;height:52px;border-radius:50%;background:var(--paper);border:2px solid var(--edge);font-size:38px;line-height:1;overflow:hidden}
.r-av.owl-av svg,.rb-it.owl-it svg{width:88%;height:auto}
.r-say{flex:1;text-align:left;padding:10px 16px;border-radius:20px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 4px 0 var(--lip);font-family:var(--font-display);font-weight:700;font-size:clamp(19px,5vw,24px);line-height:1.2;color:var(--text)}
.r-line.me .r-say{background:var(--paper-2)}
.r-line.on .r-say{background:var(--hl);transform:scale(1.03)}
.r-say.big{font-size:clamp(22px,6vw,30px);text-align:center}
.r-talk{display:grid;justify-items:center;gap:14px;width:min(100%,600px)}
.r-chat{display:flex;align-items:center;gap:10px;width:100%}
.r-chat > .r-av{width:66px;height:66px;font-size:50px}
/* yatay telefon: dört konuşma satırı da sığsın */
@media (orientation:landscape) and (max-height:540px){
  .r-line .r-av{width:40px;height:40px;font-size:28px}
  .r-line .r-say{padding:6px 14px;font-size:19px}
}
.r-opts{display:grid;gap:10px;width:100%}
.r-opt{display:flex;align-items:stretch;gap:8px}
.r-ans{flex:1;text-align:left;min-height:56px;padding:8px 16px;border-radius:18px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 5px 0 var(--lip);font-family:var(--font-display);font-weight:700;font-size:clamp(19px,5vw,24px);line-height:1.15;color:var(--text)}
.r-ans.chosen{background:var(--good-soft);transform:scale(1.03)}
.r-ear{flex:none;display:grid;place-items:center;width:56px;border-radius:18px;border:2px solid var(--edge);background:var(--paper-2);box-shadow:0 5px 0 var(--lip);color:var(--text)}
.r-ear svg{width:26px;height:26px}
/* Saat kaç?: saat yüzü; kurma turunda rakamlar dokunulan düğmelerdir, akrep dokunulan rakama döner */
.clock .ck-h,.clock .ck-m{transform-box:view-box;transform-origin:50px 50px}
.clockpic svg{filter:drop-shadow(0 .03em .02em rgba(20,30,60,.22))}
.ck-wrap{display:grid;justify-items:center;gap:14px;width:min(100%,600px)}
.ck-face{position:relative;display:block;width:min(52vw,28svh,230px);aspect-ratio:1;padding:0;border:0;border-radius:50%;background:transparent;color:var(--text);filter:drop-shadow(0 5px 0 var(--lip))}
.ck-face > svg{display:block;width:100%;height:100%}
.ck-face.big{width:min(80vw,44svh,330px);container-type:inline-size}
.ck-face.big .ck-h{transition:transform .6s cubic-bezier(.3,1.3,.5,1)}
.ck-n{position:absolute;display:grid;place-items:center;width:17%;aspect-ratio:1;transform:translate(-50%,-50%);padding:0;border:0;border-radius:50%;background:transparent;font-family:var(--font-display);font-weight:800;font-size:22px;font-size:10.5cqw;line-height:1;color:#3A2A1E}
.ck-n.chosen{background:var(--good-soft);box-shadow:0 0 0 3px var(--go)}
.ck-n.bounce{animation:boing .5s}
.ck-ask{width:100%}
@media (orientation:landscape) and (max-height:540px){
  .ck-wrap.read{grid-template-columns:auto minmax(0,1fr);align-items:center;gap:10px 18px;width:min(100%,680px)}
  .ck-wrap.read .ck-face{width:min(28vw,46svh,180px)}
  .ck-wrap.read .r-opts{gap:8px}
  .ck-wrap.read .r-ans{min-height:44px;padding:6px 12px;font-size:17px}
  .ck-wrap.read .r-ear{width:44px}
  .ck-wrap.set{grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px 18px;width:min(100%,680px)}
  .ck-face.big{width:min(46vw,66svh,300px)}
}
@media (orientation:portrait) and (max-height:640px){
  .ck-wrap{gap:10px}
  .ck-wrap.read .ck-face{width:min(44vw,23svh)}
  .ck-wrap.read .r-opts{gap:8px}
  .ck-wrap.read .r-ans{min-height:46px;padding:6px 14px;font-size:18px}
  .ck-wrap.read .r-ear{width:48px}
  .ck-face.big{width:min(80vw,40svh)}
}
/* Kasabam haritası: sokakta beş yer, altında yol */
.tm-wrap{display:grid;justify-items:center;gap:14px;width:min(100%,640px)}
.tm-clue{width:100%}
.tm-town{width:100%}
.tm-street{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;align-items:end}
.tm-lot{display:grid;justify-items:center;align-content:end;gap:4px;min-width:0;min-height:104px;padding:8px 2px 6px;border-radius:16px 16px 6px 6px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 4px 0 var(--lip);color:var(--text)}
.tm-lot > *{pointer-events:none}
.tm-pic{font-size:clamp(34px,10.5vw,56px);line-height:1}
.tm-lot b{display:grid;place-items:center;min-height:2.3em;font-family:var(--font-display);font-weight:700;font-size:clamp(11px,3.3vw,16px);line-height:1.12;text-align:center;overflow-wrap:break-word;hyphens:manual}
.tm-lot.hid{border-style:dashed;background:repeating-linear-gradient(135deg,var(--paper-2) 0 10px,var(--paper) 10px 20px)}
.tm-q{display:grid;place-items:center;width:1.05em;height:1.05em;border-radius:50%;background:var(--sun);color:#3A2A1E;font-family:var(--font-display);font-weight:800;font-size:.78em}
.tm-lot.found{background:var(--good-soft)}
.tm-road{height:20px;margin-top:6px;border-radius:6px;background:linear-gradient(90deg,#FFFFFF 50%,transparent 0) center/26px 3px repeat-x,#7D828C}
@media (orientation:landscape) and (max-height:540px){
  .tm-wrap{gap:10px}
  .tm-lot{min-height:84px;padding-top:6px}
  .tm-pic{font-size:clamp(30px,8svh,44px)}
  .tm-road{height:14px;margin-top:4px}
}
.rb-clock svg{display:block;width:1em;height:1em}
.rb-it.chesto > .rb-in.top{top:-6%;font-size:.5em}   /* açık sandıktan çıkan */
.rbook{display:grid;justify-items:center;gap:12px;width:min(100%,640px)}
.rb-plate{position:relative;width:100%;aspect-ratio:16/9;max-height:38vh;max-height:38svh;border-radius:22px;overflow:hidden;border:5px solid #FFFAF0;box-shadow:0 5px 0 var(--lip);isolation:isolate}
.rb-items{position:absolute;inset:0;display:flex;justify-content:center;align-items:flex-end;gap:4%;padding:0 6% 7%;flex-wrap:nowrap}
.rb-plate.many .rb-items{flex-wrap:wrap;align-content:flex-end;gap:2px 4px;padding-bottom:5%}
.rb-it{position:relative;display:grid;place-items:center;font-size:clamp(54px,15vw,92px);line-height:1;filter:drop-shadow(0 4px 3px rgba(60,35,10,.3))}
.rb-plate.many .rb-it{font-size:clamp(30px,8vw,46px)}
.rb-it.owl-it{width:1.1em;height:1.1em}
.rb-in{position:absolute;left:50%;bottom:4%;transform:translateX(-50%);font-size:.5em}
.rb-in > .rb-it{font-size:1em}
.rb-in.nest{bottom:40%;font-size:.42em}   /* kuş yuvanın çanağına oturur */
.rb-in.top{bottom:auto;top:-30%;font-size:.6em}   /* şapka başın üstünde */
.rb-in.badge{left:auto;right:-18%;bottom:auto;top:-12%;transform:none;font-size:.4em}   /* küçük duygu işareti */
.tint-red > .emo{filter:url(#tint-red)}
.tint-blue > .emo{filter:hue-rotate(235deg) saturate(1.2)}   /* yalnızca kendisi boyanır; başındaki şapka kendi renginde kalır */
.rb-text{text-align:center;font-family:var(--font-display);font-weight:800;font-size:clamp(26px,7vw,36px);line-height:1.35;color:var(--text);padding:4px 8px}
.rb-sent{display:inline}
.rw{display:inline;padding:0 3px;margin:0;border:0;border-radius:10px;background:transparent;font:inherit;color:inherit;line-height:inherit;transition:background .12s}
.rw.sight{text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:5px;text-decoration-color:var(--c-violet)}
.rw.on,.rb-sent.on .rw{background:var(--hl)}
.rb-cover{display:grid;justify-items:center;gap:18px}
.rb-modes .big-round .emo{font-size:34px;line-height:1}
.tell-bubble p > .emo{font-size:2.3em;line-height:1;vertical-align:middle}
.rb-jacket{display:grid;justify-items:center;gap:6px;padding:18px 28px;border-radius:26px;border:2px solid var(--edge);background:var(--paper);box-shadow:0 6px 0 var(--lip)}
.rb-jacket .emo{font-size:84px}
.rb-jacket b{font-family:var(--font-display);font-weight:800;font-size:clamp(28px,8vw,40px);line-height:1.05;text-align:center}
/* yatay telefon: kapak ve okuma biçimi düğmeleri yan yana (alt alta sığmıyordu) */
@media (orientation:landscape) and (max-height:540px){
  .rb-cover{grid-auto-flow:column;align-items:center;gap:22px}
  .rb-jacket{padding:10px 22px}
  .rb-jacket .emo{font-size:60px}
}
.r-qopt{display:grid;place-items:center;gap:2px;align-content:center}
.r-pics.texty .item{width:calc(var(--item) * 1.12);height:auto;min-height:var(--item);padding:6px 4px}
.r-pics.texty .item b{font-family:var(--font-display);font-size:clamp(17px,4.6vw,22px);line-height:1.05;color:var(--text)}
.r-pics.texty .ipic{display:block;font-size:calc(var(--item) * .5)}
.groups.topic.mini .gcard .g-ico{font-size:32px}
.age79 .groups.topic:not(.mini){grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.age79 .groups.topic:not(.mini) .gcard{padding:14px 10px 12px}
.age79 .groups.topic:not(.mini) .gcard .g-ico{font-size:52px}
.age79 .groups.topic:not(.mini) .gcard b{font-size:clamp(15px,4.2vw,18px)}
.age79 .groups.topic:not(.mini) .gcard small{font-size:12.5px}
.review-head{margin-top:6px;padding-top:14px;border-top:3px dashed var(--edge)}
.prof small{font-size:11px;font-weight:800;color:var(--text-soft)}
.prof-age{margin-top:10px}
.prof-age-note{margin:4px 0 8px}
@media (prefers-reduced-motion:reduce){ .r-word{transition:none} }
/* ---------- ana sayfa: sade düzen ----------
   Tek baskın düğme ("Oyna"), altında kapılar (hikâyeler, uyku masalları, dostum, varsa özel gün kitabı), ince ek kartlar
   (günün ısınması, okul ünitesi), sonra konular. Kartlar beyaz; resim konunun rengindeki yumuşak bir yuvada, yazı koyu. */
:root{--shade-1:0 1px 1px rgba(30,42,74,.05),0 4px 14px rgba(30,42,74,.10);--shade-2:0 1px 2px rgba(30,42,74,.10);--well-tint:linear-gradient(160deg,rgba(255,255,255,.66),rgba(255,255,255,.30))}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--shade-1:0 1px 1px rgba(0,0,0,.25),0 6px 16px rgba(0,0,0,.30);--shade-2:0 1px 2px rgba(0,0,0,.3);--well-tint:linear-gradient(160deg,rgba(255,255,255,.18),rgba(20,28,64,.22))}}
:root[data-theme="dark"]{--shade-1:0 1px 1px rgba(0,0,0,.25),0 6px 16px rgba(0,0,0,.30);--shade-2:0 1px 2px rgba(0,0,0,.3);--well-tint:linear-gradient(160deg,rgba(255,255,255,.18),rgba(20,28,64,.22))}
body.on-home .hill,body.on-home .cloud{display:none}
#groups .section-head{margin-block:8px 12px}
#groups .section-head h2{font-size:26px}
#groups .sec-t{margin:0 2px 10px;font-family:var(--font-body);font-size:14px;font-weight:800;letter-spacing:.01em;color:var(--text-soft)}
.g-well{position:relative;display:grid;place-items:center;width:100%;aspect-ratio:1/1;border-radius:16px;background:var(--cat);overflow:hidden}
.g-well::before{content:"";position:absolute;inset:0;background:var(--well-tint)}
.g-well .g-ico{position:relative;font-size:clamp(34px,10.5vw,52px);filter:drop-shadow(0 3px 3px rgba(30,42,74,.16))}
#groups .groups.topic .gcard{background:var(--paper);color:var(--text);border:1px solid var(--edge);border-radius:20px;box-shadow:var(--shade-1);padding:6px 6px 9px;gap:6px;align-content:start;transition:transform .12s ease,box-shadow .12s ease}
#groups .groups.topic .gcard:active{transform:scale(.96);box-shadow:var(--shade-2)}
#groups .groups.topic .gcard b{font-family:var(--font-display);font-weight:700;font-size:clamp(12.5px,3.5vw,15px);line-height:1.12;min-height:2.24em;color:var(--text);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:normal}
#groups .groups.topic .gcard small{color:var(--text-soft);opacity:1}
#groups .groups.topic .g-bar{width:64%;height:4px;margin:0 auto;background:var(--empty)}
#groups .groups.topic .g-bar i,.doors .g-bar i{background:var(--go)}
#groups .groups.topic .g-know{top:-7px;right:-5px;padding:2px 7px;font-size:10.5px;border-width:1px;box-shadow:var(--shade-2)}
#groups .groups.topic .g-gift{top:-10px;right:-6px;font-size:26px;filter:drop-shadow(0 2px 2px rgba(30,42,74,.2))}
#groups.kid .groups.topic{grid-template-columns:repeat(4,minmax(0,1fr));gap:14px 9px;margin-bottom:22px}
#groups.kid .groups.topic .gcard small[lang]{display:none}
#groups.age79 .groups.topic.mini{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px 9px}
#groups.age79 .groups.topic:not(.mini) .gcard{padding:8px 8px 11px}
#groups.age79 .groups.topic:not(.mini) .gcard b{min-height:0}
#groups.age79 .groups.topic:not(.mini) .g-well{aspect-ratio:16/10}
#groups.age79 .groups.topic:not(.mini) .g-well .g-ico{font-size:clamp(46px,13vw,66px)}
#groups.age79 .groups.topic:not(.mini) .g-n{font-size:12px;color:var(--text-soft)}
#groups.age79 .groups.topic.mini .gcard small,#groups.age79 .groups.topic.mini .g-n{display:none}
#groups .groups.stories .gcard.scard{background:var(--paper);color:var(--text);border:1px solid var(--edge);border-radius:22px;box-shadow:var(--shade-1)}
#groups .groups.stories .gcard.scard .sb-plate{border:0;border-radius:16px}
#groups .groups.stories .gcard.scard small{color:var(--text-soft);opacity:1}
#groups .groups.stories .g-bar{width:64%;height:4px;margin:4px auto 0;background:var(--empty)}
#groups .groups.stories .g-bar i{background:var(--go)}
.doors{gap:10px;margin-bottom:22px}
.doors:has(.door-sp){grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.doors .gcard.scard,.doors .door-pet{background:var(--paper);color:var(--text);border:1px solid var(--edge);border-radius:22px;box-shadow:var(--shade-1);padding:6px 6px 10px;transition:transform .12s ease,box-shadow .12s ease}
.doors .gcard.scard:active,.doors .door-pet:active{transform:scale(.96);box-shadow:var(--shade-2)}
.doors .gcard.scard .sb-plate{border:0;border-radius:16px}
.doors .door-pet .f-art{position:relative;border:0;border-radius:16px;background:var(--cat);overflow:hidden}
.doors .door-pet .f-art::before{content:"";position:absolute;inset:0;background:var(--well-tint)}
.doors .door-pet .f-art .f-main{position:relative;filter:drop-shadow(0 3px 3px rgba(30,42,74,.16))}
.doors .scard b,.doors .door-pet b{font-family:var(--font-display);font-weight:700;color:var(--text);line-height:1.12}
.doors:has(.door-sp) .scard b,.doors:has(.door-sp) .door-pet b{font-size:clamp(12.5px,3.5vw,15px)}
.doors .g-bar{width:64%;height:4px;margin:4px auto 0;background:var(--empty)}
.extras{display:grid;gap:10px;margin:-6px 0 22px}
.extras .warm-card{margin:0;padding:9px 12px 9px 9px;gap:12px;border-radius:20px;background:var(--paper);color:var(--text);border:1px solid var(--edge);box-shadow:var(--shade-1)}
.extras .warm-card:active{transform:scale(.98);box-shadow:var(--shade-2)}
.extras .w-ico{position:relative;display:grid;place-items:center;width:48px;height:48px;border-radius:14px;background:var(--c-yellow);overflow:hidden}
.extras .unit-card .w-ico{background:var(--c-blue)}
.extras .w-ico::before{content:"";position:absolute;inset:0;background:var(--well-tint)}
.extras .w-ico .emo{position:relative;font-size:28px}
.extras .warm-card b{font-size:17px}
.extras .warm-card small{font-size:12.5px;color:var(--text-soft);opacity:1}
.extras .w-go{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--go);color:#FFFFFF}
.extras .w-go svg{width:15px;height:15px}
/* Konu çizimleri (TOPIC_ART) */
.btn .b-ico{width:1.2em;height:1.2em;vertical-align:-.22em;margin-right:7px}
.tdec .d-art{display:block;width:1.2em;height:1.2em}
.d-art svg{display:block;width:100%;height:100%;overflow:visible}
.stop .s-art{display:block;width:62%;height:62%;filter:drop-shadow(0 2px 1.5px rgba(30,42,74,.16))}
.s-art svg{display:block;width:100%;height:100%;overflow:visible}
.t-art{position:relative;display:block;width:78%;height:78%;filter:drop-shadow(0 3px 3px rgba(30,42,74,.14))}
.t-art svg{display:block;width:100%;height:100%;overflow:visible}
.g-well .t-art{width:76%;height:76%}
#groups.age79 .groups.topic:not(.mini) .g-well .t-art{position:absolute;left:23.75%;top:8%;width:52.5%;height:84%}
.pb-art .t-art{width:74%;height:74%}
.w-ico .t-art{width:82%;height:82%}
.group-head .g-art{display:block;width:54px;height:54px;flex:none}
.group-head .g-art .t-art{width:100%;height:100%}
.doors .door-pet .f-art .t-art{width:64.5%;height:86%}
.doors .door-pet .f-art .t-art.t-pet{width:62.9%;height:88%}
.t-pet svg.pet{animation:none}
.feature:not(.door-pet) .f-art .t-pet{position:absolute;inset:6% 10%;height:auto;width:auto}
</style>
```

---

## 4. Çekirdek ekranların ve ortak bileşenlerin tam kodları
Bütün parçalar `ingilizce-oyun/index.html` içindedir ve aşağıda kısaltılmadan verilmiştir. Kodun tamamı tek bir
`(function(){ 'use strict'; … })();` kapsamındadır; değişkenler bu kapsamda paylaşılır.

### 4.1 Ana giriş ve yönlendirme
#### HTML iskeleti (üst çubuk, uygulama alanı, pencere kökü, bildirim, konfeti tuvali)
`index.html` satır 2786–2804 · filtre tanımı satırı dahil

```html
<div class="scene" aria-hidden="true"><span class="cloud k1"></span><span class="cloud k2"></span><span class="cloud k3"></span><span class="hill h1"></span><span class="hill h2"></span></div>

<header class="topbar">
  <div class="topbar-in">
    <button class="logo" data-act="home" aria-label="Ana sayfa"><span id="logo-owl"></span><span class="logo-text">Nini<small>ile İngilizce</small></span></button>
    <div class="stats">
      <button class="gear" id="gear" aria-label="Ebeveyn ayarları (basılı tutun)"></button>
    </div>
  </div>
</header>

<svg width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden"><filter id="tint-red" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  0 .28 0 0 0  0 0 .25 0 0  0 0 0 1 0"/></filter></svg>
<main id="app" class="wrap" tabindex="-1"></main>
<div id="modal-root" hidden></div>
<div id="toast" role="status" aria-live="polite"></div>
<div id="caption" aria-hidden="true"></div>
<div id="sr-live" class="sr-only" aria-live="polite"></div>
<canvas id="confetti" aria-hidden="true"></canvas>
```
#### Kapsam başlangıcı ve yardımcılar
`index.html` satır 2806–2818

```js
(function(){
'use strict';
document.documentElement.lang = 'tr';

/* ================= yardımcılar ================= */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const rand = n => Math.floor(Math.random() * n);
const pickOne = a => a[rand(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
```
#### Kayıt (localStorage) ve yükleme
`index.html` satır 3000–3045

```js
/* ================= kayıt ================= */
const STORE_KEY = 'bubu-english-v1';
// Mağaza uygulaması (Capacitor): bütün dosyalar uygulamanın içindedir. Service worker, "Ana ekrana ekle" ve indirme yoktur;
// kayıt ayrıca uygulamanın kalıcı alanına yedeklenir (işletim sistemi WebView belleğini temizleyebilir).
const NATIVE = (() => { try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) { return false; } })();
let nativeBackup = null;
const fresh = () => ({ stars:0, chest:0, seen:{}, best:{}, specials:[],
  story:{}, market:{ visits:0, bought:{} }, pet:{}, path:{ done:0 }, know:{},
  settings:{ slow:false, accent:'us', showTr:true, sfx:true, music:true, trVoice:true, onlineVoice:false, openAll:true, stat:true } });
// Deneme için: bütün duraklar açık (ebeveyn ayarından kapatılır).
const openAll = () => S.settings.openAll !== false;
let S = load();
function load(){
  const d = fresh();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const o = raw ? JSON.parse(raw) : null;
    if (o && typeof o === 'object' && !Array.isArray(o)){
      const obj = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : null;
      const num = v => { const n = typeof v === 'string' ? Number(v) : v; return (typeof n === 'number' && isFinite(n)) ? n : 0; };
      const market = Object.assign(d.market, obj(o.market) || {});
      if (!obj(market.bought)) market.bought = {};
      market.visits = num(market.visits);
      // Eski kayıtlar korunur; yalnızca eksik/bozuk alanlar varsayılanla doldurulur.
      return Object.assign(d, o, {
        stars: num(o.stars), chest: num(o.chest),
        seen: obj(o.seen) || {}, best: obj(o.best) || {}, specials: Array.isArray(o.specials) ? o.specials : [],
        story: obj(o.story) || {}, market, pet: obj(o.pet) || {}, path: obj(o.path) || { done: 0 }, know: obj(o.know) || {},
        settings: Object.assign(d.settings, obj(o.settings) || {})
      });
    }
  } catch (e) {
    try { const raw = localStorage.getItem(STORE_KEY); if (raw) localStorage.setItem(STORE_KEY + '-bozuk', raw); } catch (_) {}
  }
  return d;
}
function save(){ try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) {} if (nativeBackup) nativeBackup(); }
/* ---------- çocuk profilleri ----------
   Ana kayıt her zaman etkin çocuğun verisini taşır (eski kayıtlarla uyumlu). Diğer çocukların verisi ayrı
   anahtarlarda bekler; çocuk değişince veriler yer değiştirir. Ayarlar ortaktır. */
const PROFILE_FIELDS = ['stars', 'chest', 'seen', 'best', 'specials', 'story', 'market', 'pet', 'path', 'know', 'warm', 'unit'];
const AVATARS = ['🦊', '🐼', '🐯', '🐨', '🐸', '🦁', '🐵', '🐧'];
// [isimsiz sayaç modülü (SAYAC) bu pakete alınmadı]
// Kimlik, cihaz numarası, ad, konum, reklam kimliği gönderilmez; yalnızca olay adı ve kısa bir değer gider ("gun: android",
// "bolum: animals"). Sunucu tek tek saklamaz, gün başına toplar. Ebeveyn köşesinden kapatılır. Yalnızca mağaza uygulamasında
// ve yayındaki sitede (github.io) gönderilir; testte, önizlemede ve yerel açılışta hiç gönderilmez.
```
#### Çocuk profilleri
`index.html` satır 3114–3145

```js
const pkey = id => STORE_KEY + ':' + id;
function profiles(){
  if (!Array.isArray(S.profiles) || !S.profiles.length || !S.profiles.every(q => q && typeof q.id === 'string')){ S.profiles = [{ id: 'p1', name: '', icon: AVATARS[0] }]; S.me = 'p1'; }
  if (!S.profiles.some(q => q.id === S.me)) S.me = S.profiles[0].id;
  return S.profiles;
}
const me = () => profiles().find(q => q.id === S.me);
const profName = q => (q.name || '').trim() || 'Çocuk ' + (profiles().indexOf(q) + 1);
function switchProfile(id){
  const ps = profiles();
  if (id === S.me || !ps.some(q => q.id === id)) return false;
  const mine = {}; PROFILE_FIELDS.forEach(k => { if (S[k] !== undefined) mine[k] = S[k]; });
  try { localStorage.setItem(pkey(S.me), JSON.stringify(mine)); } catch (e) {}
  let o = null; try { o = JSON.parse(localStorage.getItem(pkey(id)) || 'null'); } catch (e) {}
  const f = fresh();
  PROFILE_FIELDS.forEach(k => { if (o && o[k] !== undefined) S[k] = o[k]; else if (f[k] !== undefined) S[k] = f[k]; else delete S[k]; });
  S.me = id; save();
  return true;
}
function addProfile(name){
  const ps = profiles(); if (ps.length >= AVATARS.length) return null;
  const id = 'p' + (Math.max(0, ...ps.map(q => +q.id.slice(1) || 0)) + 1);
  ps.push({ id, name: String(name || '').trim().slice(0, 14), icon: AVATARS.find(a => !ps.some(q => q.icon === a)) || AVATARS[0] });
  save(); return id;
}
function removeProfile(id){
  const ps = profiles(); if (ps.length < 2) return;
  if (id === S.me) switchProfile(ps.find(q => q.id !== id).id);
  S.profiles = ps.filter(q => q.id !== id);
  try { localStorage.removeItem(pkey(id)); } catch (e) {}
  save();
}
```
#### Yönlendirme: go()
`index.html` satır 4393–4426

```js
/* ================= yönlendirme ================= */
const app = $('#app');
let current = { name:'home' };
let cleanup = null;
let viewActs = {};
let lastUnit = false;      // okul ünitesi oyunundan çıkınca ünite sayfasına dönülür
function go(name, arg){
  // Karanlıkta dinleme yalnızca uyku masallarında sürer; başka bir yere gidilince ekran aydınlanır.
  if ((DARK.on || $('#dark-veil')) && !(name === 'stop' && PATH[arg] && PATH[arg].story && PATH[arg].story.calm)) darkOff();
  // Bir duraktan çıkınca ana sayfa yerine o durağın konu sayfasına dönülür.
  if (name === 'home' && lastGroup && ['stop', 'story', 'market'].indexOf(current.name) > -1){ name = 'group'; arg = lastGroup; }
  else if (name === 'home' && lastUnit && current.name === 'stop'){ name = 'unit'; }
  if (name !== 'stop') lastUnit = false;
  if (name === 'group' && arg && current.name === 'home') SAYAC.say('bolum', arg);     // ana sayfadan açılan konu
  if (cleanup){ try { cleanup(); } catch (e) {} cleanup = null; }
  viewActs = {};
  stopSpeech();
  closeModal();
  // Geçiş yönü: ana sayfa (0) → konu (1) → etkinlik (2). Derine inerken sağdan kayar ya da açılır, dönerken soldan kayar.
  lastGo = performance.now();
  const depth = v => v === 'home' ? 0 : (v === 'group' || v === 'unit') ? 1 : 2, d0 = depth(current.name), d1 = depth(name);
  app.dataset.nav = d1 > d0 ? (d1 === 2 ? 'open' : 'fwd') : d1 < d0 ? 'back' : (current.name === name && current.arg === arg ? 'same' : d1 === 2 ? 'open' : 'fwd');
  current = { name, arg };
  clearTimeout(capT); capEl.classList.remove('show');
  $$('.hand, .fly-item, .drag-ghost, .party, .page-leaf').forEach(n => n.remove());
  const isAct = ACT_VIEWS.indexOf(name) > -1;
  preloadPacks(PACKS_FOR[name] || ['core']);
  document.body.classList.toggle('focus-mode', isAct);
  document.body.classList.toggle('on-home', name === 'home');
  if (isAct && !actHistoryState()){ try { history.pushState({ bubuAct: 1 }, ''); } catch (e) {} }
  VIEWS[name](arg);
  window.scrollTo(0, 0);
}
```
#### Etkinlikten çıkış, görünüm tablosu (VIEWS), tıklama eylemleri (ACT), olay dağıtımı ve başlatma
`index.html` satır 13381–13513

```js
/* ---------- etkinlikten çıkış: ana sayfa düğmesi, Escape ve telefonun "geri" hareketi ---------- */
const ACT_VIEWS = ['story', 'market', 'pet', 'stop', 'knows'];
const inAct = () => ACT_VIEWS.indexOf(current.name) > -1;
let pendingRoute = null;
function actHistoryState(){ try { return !!(history.state && history.state.bubuAct); } catch (e) { return false; } }
function leaveTo(name){
  if (pendingRoute){ pendingRoute = name; return; }        // bir geri gidiş zaten yolda
  if (!actHistoryState()){ go(name); return; }
  pendingRoute = name;
  try { history.back(); } catch (e) { pendingRoute = null; go(name); return; }
  setTimeout(() => { if (pendingRoute){ const r = pendingRoute; pendingRoute = null; go(r); } }, 450);
}
window.addEventListener('popstate', () => {
  if (pendingRoute){ const r = pendingRoute; pendingRoute = null; go(r); return; }
  if (inAct()) go('home');
});
document.addEventListener('visibilitychange', () => {
  if (!inAct()) return;
  const T = curTask;
  if (document.hidden){                                  // kilitli ekranda Nini konuşmasın, sürükleme yarıda kalmasın
    if (T){ T.paused = true; if (T.placer) T.placer.cancelDrag(); clearTimeout(T.idleT); }
    stopSpeech(); lullHush(true);
  } else {
    lullHush(false);
    const r = $('.act-btn.replay');
    if (r){ if (reduced){ r.classList.add('cue'); setTimeout(() => r.classList.remove('cue'), 3000); } else retrigger(r, 'hop'); }
    if (T) T.armIdle();
  }
});

const VIEWS = { home: viewHome, group: viewGroup, unit: viewUnit, story: viewStory, market: viewMarket, pet: viewPet, stop: viewStop, knows: viewKnows };

/* ================= tıklama eylemleri ================= */
const ACT = {
  home(){ go('home'); },
  exit(){ sfx.tap(); leaveTo('home'); },
  story(){ go('story'); },
  market(){ go('market'); },
  pet(){ go('pet'); },
  stop(t){
    const i = +t.dataset.i;
    if (stopLocked(i)){ sfx.hmm(); retrigger(t, 'soft'); const cur = $('#road .stop.now'); if (cur){ retrigger(cur, 'hop'); pointHand(cur); } return; }
    markLast(i); go('stop', i);
  },
  nextstop(t){ sfx.tap(); markLast(+t.dataset.i); go('stop', +t.dataset.i); },
  play(t){ sfx.tap(); clearTimeout(homeHintT); const i = +t.dataset.i; markLast(i); go('stop', i); },
  warmup(){ sfx.tap(); go('stop', 'warmup'); },
  unit(){ sfx.tap(); SAYAC.say('ozellik', 'unite'); go('unit'); },
  unitplay(){ sfx.tap(); go('stop', 'unit'); },
  knows(){ sfx.tap(); SAYAC.say('ozellik', 'biliyor'); go('knows'); },
  darkmenu(){ sfx.tap(); darkMenu(); },
  darkset(t){ S.settings[t.dataset.k] = +t.dataset.v; save(); sfx.tap(); darkMenu(); },
  darkgo(){ closeModal(); SAYAC.say('ozellik', 'karanlik'); darkStart(darkN(), darkFirst()); },
  darkhere(){ sfx.tap(); SAYAC.say('ozellik', 'karanlik'); darkStart(1); },
  darklight(){ darkOff(); },
  darkend(){ darkOff(); leaveTo('home'); },
  knowsreset(){ pathRec().known = {}; save(); sfx.tap(); renderSettings(); if (current.name === 'home'){ go('home'); renderSettings(); } },
  unitclass(t){ const c = +t.dataset.v; if (MEB_UNITS[c]){ const u = unitRec(); S.unit = { c, t: u ? u.t : unitByMonth() }; } else delete S.unit; save(); sfx.tap(); renderSettings(); if (current.name === 'home' || current.name === 'unit'){ go(unitRec() ? current.name : 'home'); renderSettings(); } },
  unittheme(t){ const u = unitRec(), k = +t.dataset.t; if (!u || !MEB_THEMES[k]) return; u.t = k; save(); sfx.tap(); renderSettings(); if (current.name === 'home' || current.name === 'unit'){ go(current.name); renderSettings(); } },
  sheet(t){ sfx.tap(); openSheet(t.dataset.from || 'group', t.dataset.g); },
  sheetnew(){ sfx.tap(); if (sheetSrc) openSheet(sheetSrc[0], sheetSrc[1]); },
  sheetclose(){ closeSheet(); },
  sheetprint(){ printSheet(); },
  who(){ sfx.tap(); openWho(); },
  prof(t){
    const inSettings = !!t.closest('.settings-modal');
    if (switchProfile(t.dataset.id)){ sfx.good(); profDelArmed = false; afterClose = null; closeModal(); go('home'); toast(`${me().icon} ${profName(me())}`); if (inSettings) renderSettings(); }
    else if (!inSettings) closeModal();
  },
  profage(t){ const v = t.dataset.v === '79' ? '79' : null; if (v) me().age = v; else delete me().age; save(); sfx.tap(); renderSettings(); if (current.name === 'home'){ go('home'); renderSettings(); } },
  profname(){ const i = $('#prof-name'); const v = i ? i.value.trim().slice(0, 14) : ''; if (!v){ if (i) i.focus(); return; } me().name = v; save(); renderSettings(); if (current.name === 'home') go('home'), renderSettings(); },
  profadd(){ const i = $('#prof-name'); const v = i ? i.value.trim() : ''; const id = addProfile(v); if (!id) return; switchProfile(id); sfx.good(); closeModal(); go('home'); renderSettings(); toast('Yeni çocuk eklendi'); },
  profdel(){
    if (!profDelArmed){ profDelArmed = true; renderSettings(); setTimeout(() => { if (profDelArmed){ profDelArmed = false; if ($('.settings-modal')) renderSettings(); } }, 4000); return; }
    profDelArmed = false; removeProfile(S.me); closeModal(); go('home'); renderSettings(); toast('Profil silindi');
  },
  hometask(t){ const G = GROUPS.find(x => x.id === t.dataset.g); if (G) openHomeTask(G, +t.dataset.n || 0); },
  report(){ renderReport(); },
  install(){ const p = APP.prompt; if (!p) return; APP.prompt = null; try { p.prompt(); Promise.resolve(p.userChoice).then(refreshOffline, refreshOffline); } catch (e) {} },
  pullall(){
    const c = APP.on && navigator.serviceWorker.controller; if (!c) return;
    try { const q = navigator.storage && navigator.storage.persist && navigator.storage.persist(); if (q && q.catch) q.catch(() => {}); } catch (e) {}   // tarayıcı saklananı kendiliğinden silmesin
    c.postMessage({ type: 'pull' });
    APP.info = Object.assign({}, APP.info, { pulling: true }); const b = $('#offline-box'); if (b) b.innerHTML = offlineInner();
    clearTimeout(offlineT); offlineT = setTimeout(refreshOffline, 1500);
  },
  settings(){ renderSettings(); },
  group(t){ sfx.tap(); go('group', t.dataset.g); },
  close(){ closeModal(); },
  again(){ go(current.name, current.arg); },
  owl(t){ const o = t.querySelector('.owl'); retrigger(o, 'cheer'); sfx.flip(); speak(pickOne(HELLOS)); const g = $('#greet'); if (g) g.textContent = greet(); },
  set(t){
    const k = t.dataset.k; let v = t.dataset.v;
    if (v === 'true') v = true; else if (v === 'false') v = false;
    S.settings[k] = v; save(); renderSettings();
    if (k === 'openAll' && current.name === 'group' && $('#road.road')){ const r = $('#road'); if (r){ r.outerHTML = roadHTML(GROUPS.find(x => x.id === current.arg).k); initTrail(); } }
    if (k === 'sfx' && v) sfx.tap();
    if (k === 'music' && !v) lullStop(.6);
    if (k === 'stat'){ if (v) SAYAC.basla(); else SAYAC.kapat(); }
    if (k === 'accent') loadManifest();
    if (k === 'accent') speak(v === 'uk' ? 'Hello! This is British English.' : 'Hello! This is American English.');
    if (k === 'slow') speak("Hello! Let's learn English.");
  },
  testvoice(){ speak(['Hello! I am Nini.', 'Cat!', 'Dog!', 'Apple!']); },
  reset(){
    if (!resetArmed){
      resetArmed = true; renderSettings();
      setTimeout(() => { if (resetArmed){ resetArmed = false; if ($('.settings-modal')) renderSettings(); } }, 4000);
      return;
    }
    resetArmed = false;
    const keep = S.settings, ps = S.profiles, who = S.me; S = fresh(); S.settings = keep; if (ps){ S.profiles = ps; S.me = who; } save();
    updateStats(); afterClose = null; closeModal(); go('home'); toast('İlerleme sıfırlandı');
  }
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const a = t.dataset.act, fn = viewActs[a] || ACT[a];
  if (fn) fn(t, e);
});

/* ================= başlat ================= */
document.body.insertAdjacentHTML('afterbegin', NINI_DEFS);
$('#logo-owl').innerHTML = owlSVG();
updateStats();
loadManifest();
loadFx();
startArt();
startOffline();
go('home');
SAYAC.basla();
})();
```

### 4.2 Ana ekran (Home)
#### Ana sayfa görünümü, selamlama, büyük "Oyna" kartı, ipucu eli
`index.html` satır 4427–4485

```js
/* ---------- ana sayfa: yol + evcil dost ---------- */
function greet(){
  const ok = pathRec().ok, P = agePath(), d = P.filter(st => ok[st.id]).length;
  const nm = (me().name || '').trim(), hi = nm ? `Merhaba ${nm}!` : 'Merhaba!';
  if (AGE79()){
    if (d === 0) return `${hi} Ben Nini. Bugün İngilizce okumaya başlıyoruz!`;
    if (d >= P.length) return 'Bütün okuma ve tema duraklarını bitirdin! Aşağıdaki “Tekrar” bölümü de seni bekliyor.';
    return `Harika gidiyorsun! ${d} durak bitti. Bugün ne okuyoruz?`;
  }
  if (d === 0) return `${hi} Ben Nini. Yeşil düğmeye bas, birlikte oynayalım!`;
  if (d >= P.length) return 'Bütün durakları bitirdin! İstediğin konuyu yeniden oynayabilirsin.';
  return `Harika gidiyorsun! Devam etmek için yeşil düğmeye bas.`;
}
function viewHome(){
  const P = petRec();
  lastGroup = null;
  app.innerHTML = `
    <section class="hero">
      <button class="owl-btn" data-act="owl" aria-label="Nini'ye dokun">${owlSVG()}</button>
      <div class="bubble"><p class="bubble-text" id="greet">${greet()}</p></div>
      ${profiles().length > 1 ? `<button class="who" data-act="who" aria-label="Oynayan: ${profName(me())}. Değiştirmek için dokun"><span class="emo" aria-hidden="true">${me().icon}</span><b>${profName(me())}</b></button>` : ''}
    </section>
    ${playHTML()}
    ${groupsHTML((warmupReady() ? `<button class="warm-card" data-act="warmup" aria-label="Günün ısınması: kısa tekrar"><span class="w-ico" aria-hidden="true">${artOr('sun', '☀️', '')}</span><span class="w-text"><b>Günün ısınması</b><small>Kısa tekrar</small></span><span class="w-go" aria-hidden="true">${ICON.play}</span></button>` : '') + unitCardHTML())}
    ${AGE79() ? `<div class="section-head"><h2>Dostum</h2><span class="en" lang="en">My pet</span></div>
    <div class="features">
      <button class="feature" data-act="pet" style="--cat:var(--c-pink)" aria-label="Minik Dostum: evcil hayvanına bak">
        <span class="f-art" aria-hidden="true"><span class="t-art t-pet">${petSVG(P.kind || 'puppy')}</span></span>
        <span class="f-text"><span class="f-tag">Evcil dostum</span><b>${P.kind ? P.name : 'Minik Dostum'}</b><small>${petLine(P)}</small></span>
        <span class="f-play" aria-hidden="true">${ICON.play}</span>
      </button>
    </div>` : ''}`;
  armHomeHint();
}
const petLine = P => P.kind ? `${P.days + 1}. gün · ${P.treats} mama · ${P.items.length} eşya` : 'Bir dost seç; duraklardan ona hediye kazan';
// Büyük "Oyna" kartı: ana sayfada çocuğun ilk göreceği ve basacağı tek şey.
function playHTML(){
  const i = playTarget(); if (i < 0) return '';
  const st = PATH[i], G = GROUPS[st.g];
  return `<button class="play-big" data-act="play" data-i="${i}" style="--cat:var(${G.color})" aria-label="Oyna: ${G.tr}, ${st.gn + 1}. durak">
    <span class="pb-art" aria-hidden="true">${TOPIC_ART[G.id] ? topicArt(G.id) : `<span class="emo pb-g">${G.icon}</span><span class="emo pb-s">${st.icon}</span>`}</span>
    <span class="pb-text"><b>Oyna</b><small>${G.tr}</small></span>
    <span class="pb-go" aria-hidden="true">${ICON.play}</span></button>`;
}
// Çocuk ana sayfada bir süre hiçbir şeye dokunmazsa bir el "Oyna"yı gösterir (iki kez; sonra kendi keşfetsin).
let homeHintT = 0, homeHints = 0;
function armHomeHint(){
  clearTimeout(homeHintT); homeHints = 0;
  const tick = () => {
    const b = $('.play-big .pb-go');
    if (current.name !== 'home' || !b || !modalRoot.hidden || document.hidden || homeHints >= 2) return;
    const r = b.getBoundingClientRect();
    if (r.top > 0 && r.bottom < innerHeight){ homeHints++; pointHand(b); retrigger($('.play-big'), 'hop'); }
    homeHintT = setTimeout(tick, 9000);
  };
  homeHintT = setTimeout(tick, 7000);
}
document.addEventListener('pointerdown', () => { if (current.name === 'home' && homeHintT){ clearTimeout(homeHintT); homeHintT = setTimeout(() => armHomeHint(), 20000); } }, true);
```
#### Çizim yardımcıları (TOPIC_ART erişimi)
`index.html` satır 11475–11478 · TOPIC_ART verisinin kendisi SVG varlığıdır, 3.2'de anlatıldı

```js
const stopArt = st => { const v = TOPIC_ART[st.id] || TOPIC_ART['st_' + st.type]; return v ? `<span class="stop-ico s-art" aria-hidden="true">${v}</span>` : ''; };
const topicArt = id => TOPIC_ART[id] ? `<span class="t-art" aria-hidden="true">${TOPIC_ART[id]}</span>` : '';
// Resim varsa çizim, yoksa eski simge.
const artOr = (id, emo, cls) => TOPIC_ART[id] ? topicArt(id) : `<span class="${cls} emo">${emo}</span>`;
```
#### Ana sayfa bölümleri, konu kartı, kapılar, yazma dersi, konu sayfası
`index.html` satır 11479–11534

```js
// Ana sayfa: hikâyeler (maceralar ve uyku masalları) ayrı ve öndedir; konular benzerleriyle başlıklar altında toplanır.
const HOME_SECTIONS = [
  { tr: 'Ben ve evim', en: 'Me and my home', ids: ['greetings', 'body', 'play', 'home', 'routine', 'food', 'vehicles', 'jobs'] },
  { tr: 'Doğa ve canlılar', en: 'Nature and animals', ids: ['animals', 'sea', 'bugs', 'nature', 'seasons', 'space', 'special'] },
  { tr: 'Renkler, sayılar, harfler', en: 'Colours, numbers, letters', ids: ['colors', 'numbers', 'numbers20', 'numbers30', 'opposites', 'letters'] }
];
function gcardHTML(G, story){
  const n = G.stops.length, d = G.stops.filter(id => pathRec().ok[id]).length;
  return `<button class="gcard${story ? ' scard' : ''}${d >= n ? ' complete' : ''}" data-act="group" data-g="${G.id}" style="--cat:var(${G.color})" aria-label="${G.tr}: ${d} / ${n} ${story ? 'kitap' : 'durak'}">
    ${story ? sbPlate(PATH.find(st => st.id === G.stops[0]).story.cover, true) : `<span class="g-well" aria-hidden="true">${artOr(G.id, G.icon, 'g-ico')}</span>`}<b>${G.tr}</b><small lang="en">${G.en}</small>
    ${d >= n ? `<span class="g-gift emo" aria-hidden="true">${G.gift}</span>` : pathRec().known[G.id] ? '<span class="g-know">✓ Biliyor</span>' : ''}<span class="g-bar" aria-hidden="true"><i style="width:${Math.round(d / n * 100)}%"></i></span><span class="g-n">${d} / ${n}</span></button>`;
}
function groupsHTML(extra){
  const by = id => GROUPS.find(G => G.id === id);
  extra = extra || '';
  if (AGE79()){
    // 7–9: okuma ve temalar öndedir; 4–6 içeriği (hikâyeler, uyku masalları, konular) altta "Tekrar" bölümündedir.
    const ok = pathRec().ok, P = agePath(), d = P.filter(st => ok[st.id]).length;
    return `<div id="groups" class="age79">${extra ? `<div class="extras">${extra}</div>` : ''}
      <div class="section-head"><h2>Okuma</h2><span class="en" lang="en">Reading</span></div>
      <div class="groups topic">${gcardHTML(by('read1'))}${gcardHTML(by('read2'))}${gcardHTML(by('read3'))}${gcardHTML(by('read4'))}</div>
      <div class="section-head"><h2>Temalar</h2><span class="en" lang="en">Themes</span></div>
      <div class="groups topic">${gcardHTML(by('school'))}${gcardHTML(by('classroom'))}${gcardHTML(by('clock'))}${gcardHTML(by('town'))}${gcardHTML(by('family'))}</div>
      ${writeHTML()}
      <div class="section-head review-head"><h2>Tekrar</h2><span class="en" lang="en">Review</span></div>
      <div class="groups stories">${gcardHTML(by('adventure'), true)}${gcardHTML(by('bedtime'), true)}</div>
      <div class="groups topic mini">${HOME_SECTIONS.reduce((a, sec) => a.concat(sec.ids), []).map(id => gcardHTML(by(id))).join('')}</div></div>`;
  }
  const P = petRec();
  return `<div id="groups" class="kid">
    <div class="doors">${gcardHTML(by('adventure'), true)}${gcardHTML(by('bedtime'), true)}
      <button class="feature door-pet" data-act="pet" style="--cat:var(--c-pink)" aria-label="Minik Dostum: evcil hayvanına bak">
        <span class="f-art" aria-hidden="true"><span class="t-art t-pet">${petSVG(P.kind || 'puppy')}</span></span>
        <b>${P.kind ? P.name : 'Dostum'}</b><small>${petLine(P)}</small></button>${specialDoorHTML()}</div>
    ${extra ? `<div class="extras">${extra}</div>` : ''}
    <div class="section-head"><h2>Konular</h2></div>
    ${HOME_SECTIONS.map((sec, k) => `<h3 class="sec-t">${sec.tr}</h3><div class="groups topic">${sec.ids.concat(k === HOME_SECTIONS.length - 1 ? WRITE_GROUPS : []).map(id => gcardHTML(by(id))).join('')}</div>`).join('')}</div>`;
}
// Yazma dersi: ayrı bölüm (sayılar 0–100; harfler sonra eklenecek).
function writeHTML(){
  return `<div class="section-head write-head"><h2>Yazma dersi</h2></div>
    <div class="groups topic">${WRITE_GROUPS.map(id => gcardHTML(GROUPS.find(G => G.id === id))).join('')}</div>`;
}
// Grup sayfası: o konunun durakları sırayla.
let lastGroup = null;
function viewGroup(gid){
  const G = GROUPS.find(x => x.id === gid);
  if (!G){ go('home'); return; }
  lastGroup = gid;
  const d = G.stops.filter(id => pathRec().ok[id]).length;
  app.innerHTML = `<div class="group-head" style="--cat:var(${G.color})"><button class="back-btn" data-act="home" aria-label="Konulara dön">${ICON.back}</button>
    ${TOPIC_ART[G.id] ? `<span class="g-ico g-art">${topicArt(G.id)}</span>` : `<span class="g-ico emo" aria-hidden="true">${G.icon}</span>`}<div class="g-title"><h2>${G.tr}</h2><span class="en" lang="en">${G.en}</span></div><span class="learned">${d} / ${G.stops.length}</span></div>
    ${gid === 'adventure' || gid === 'bedtime' ? libraryHTML(gid) : roadHTML(G.k)}
    ${gid !== 'adventure' && gid !== 'bedtime' && sheetWords('group', gid) ? `<div class="group-tools"><button class="btn small" data-act="sheet" data-from="group" data-g="${gid}">${ICON.print}Çalışma kâğıdı</button></div>` : ''}`;
  initTrail();
}
```
#### Okul ünitesi kartı
`index.html` satır 11697–11700

```js
function unitCardHTML(){
  const U = unitOf(); if (!U) return '';
  return `<button class="warm-card unit-card" data-act="unit" aria-label="Okulda: ${U.tr}, ${U.c}. sınıf"><span class="w-ico" aria-hidden="true">${artOr('school', U.icon, '')}</span><span class="w-text"><b>Okulda: ${U.tr}</b><small>${U.c}. sınıf · <span lang="en">${U.en}</span></small></span><span class="w-go" aria-hidden="true">${ICON.play}</span></button>`;
}
```
#### Özel gün / bayram kapısı
`index.html` satır 11803–11827

```js
const SPECIAL_DATES = [
  { id: 'sp_newyear', tr: 'Yeni yıl geliyor!', kisa: 'Yeni yıl', from: [12, 1], to: [1, 7] },
  { id: 'sp_winter', tr: 'Kış geldi!', kisa: 'Kış', from: [1, 8], to: [2, 28] },
  { id: 'sp_kids', tr: '23 Nisan Çocuk Bayramı', kisa: '23 Nisan', from: [4, 16], to: [4, 30] },
  { id: 'sp_summer', tr: 'Yaz tatili!', kisa: 'Yaz tatili', from: [6, 15], to: [8, 31] },
  { id: 'sp_republic', tr: '29 Ekim Cumhuriyet Bayramı', kisa: '29 Ekim', from: [10, 22], to: [10, 31] }
];
const SPECIAL_BAYRAM = [
  { id: 'sp_eid1', tr: 'Ramazan Bayramı', kisa: 'Bayram', days: 3, first: ['2026-03-20', '2027-03-09', '2028-02-26', '2029-02-14', '2030-02-04', '2031-01-24'] },
  { id: 'sp_eid2', tr: 'Kurban Bayramı', kisa: 'Bayram', days: 4, first: ['2026-05-27', '2027-05-16', '2028-05-05', '2029-04-24', '2030-04-13', '2031-04-02'] }
];
function specialNow(d){
  d = d || new Date();
  const day = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;
  for (const B of SPECIAL_BAYRAM) for (const f of B.first){ const s = Date.parse(f + 'T00:00:00Z') / 864e5; if (day >= s - 5 && day < s + B.days) return B; }
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  return SPECIAL_DATES.find(X => { const a = X.from[0] * 100 + X.from[1], b = X.to[0] * 100 + X.to[1]; return a <= b ? md >= a && md <= b : md >= a || md <= b; }) || null;
}
function specialDoorHTML(){
  const X = specialNow(); if (!X) return '';
  const i = PATH.findIndex(st => st.id === X.id); if (i < 0) return '';
  const st = PATH[i];
  return `<button class="feature door-pet door-sp" data-act="stop" data-i="${i}" style="--cat:var(--c-red)" aria-label="${X.tr}: özel gün kitabı">
    <span class="f-art" aria-hidden="true">${artOr(st.id, st.icon, 'f-main')}</span><b>${X.kisa || X.tr}</b></button>`;
}
```
#### Konu patikası: süsler, duraklar, Nini'nin yürüyüşü
`index.html` satır 11090–11201

```js
const TRAIL = {
  greetings: { sc: 'park', big: ['🏡', '🌳', '🎈', '🌳'], small: ['🌷', '🐦', '🌼', '🌸'] },
  animals: { sc: 'farm', big: ['🌳', '🐄', '🌻', '🐑'], small: ['🌾', '🐔', '🌼', '🐤'] },
  colors: { sc: 'meadow', big: ['🌈', '🌳', '🎨', '🌳'], small: ['🌷', '🦋', '🌼', '🌸'] },
  food: { sc: 'garden', big: ['🍎', '🌳', '🧺', '🌻'], small: ['🥕', '🍓', '🌼', '🌷'] },
  numbers: { sc: 'park', big: ['🎈', '🌳', '🧸', '🪁'], small: ['🎲', '⚽', '🌼', '🌷'] },
  body: { sc: 'yard', big: ['🏡', '🌳', '🎈', '🌳'], small: ['🌷', '🐶', '🌼', '🌸'] },
  vehicles: { sc: 'road', road: 'asphalt', big: ['🌳', '🏠', '🚦', '🏪'], small: ['🌼', '🚧', '🌷', '⛽'] },
  home: { sc: 'yard', big: ['🏡', '🌳', '🧺', '🌳'], small: ['🌷', '🐈', '🌼', '🌸'] },
  nature: { sc: 'forest', big: ['🌲', '🌳', '🌲', '🌳'], small: ['🍄', '🦋', '🌼', '🐿️'] },
  play: { sc: 'park', big: ['🎈', '🌳', '🪁', '🎠'], small: ['⚽', '🧸', '🌼', '🌷'] },
  opposites: { sc: 'meadow', big: ['🌳', '🏠', '🌳', '🎈'], small: ['🐢', '🐇', '🌷', '🌼'] },
  routine: { sc: 'yard', big: ['🏡', '🌳', '🌻', '🌳'], small: ['🐓', '🌷', '☀️', '🌼'] },
  seasons: { sc: 'meadow', seq: true, g: ['#C9EFA6', '#A9E07E 30%', '#E9C978 64%', '#E6F2FF'], big: ['🌸', '🌳', '🌻', '🍂', '⛄'], small: ['🌷', '🦋', '☀️', '🍁', '❄️'] },
  letters: { sc: 'park', big: ['🏫', '🌳', '📚', '🌳'], small: ['✏️', '🎒', '🌷', '🌼'] },
  numbers20: { sc: 'pond', big: ['🌳', '🦆', '🌾', '🐸'], small: ['🌿', '🌼', '🐌', '🌸'] },
  numbers30: { sc: 'meadow', big: ['🍎', '🌳', '🥕', '🌳'], small: ['🐇', '🌼', '🍓', '🌷'] },
  write100: { sc: 'park', big: ['🏫', '🌳', '📚', '🌳'], small: ['✏️', '📏', '🌼', '🖍️'] },
  read1: { sc: 'meadow', big: ['⛺', '🌳', '🪁', '🌳'], small: ['🐜', '🌼', '🪺', '🌷'] },
  read2: { sc: 'farm', big: ['🐷', '🌳', '🐔', '🌻'], small: ['🔔', '🌾', '🌼', '🐤'] },
  school: { sc: 'park', big: ['🏫', '🌳', '🚌', '🛝'], small: ['🎒', '✏️', '🌷', '📚'] },
  classroom: { sc: 'yard', big: ['🏫', '🌳', '📚', '🌳'], small: ['✏️', '📏', '🖍️', '🌼'] },
  read3: { sc: 'beach', big: ['🚢', '🌴', '⛱️', '🌴'], small: ['🐚', '🐟', '🦀', '🌼'] },
  clock: { sc: 'park', big: ['🕰️', '🌳', '🏫', '🌳'], small: ['⏰', '🌷', '☀️', '🌼'] },
  town: { sc: 'road', road: 'asphalt', big: ['🏦', '🌳', '🏥', '🏪'], small: ['🚏', '🌷', '🚌', '🌼'] },
  jobs: { sc: 'road', road: 'asphalt', big: ['🚒', '🌳', '🏥', '🏫'], small: ['🚧', '🌷', '🧰', '🌼'] },
  sea: { sc: 'beach', big: ['🌴', '⛵', '🌴', '🏖️'], small: ['🐚', '🦀', '🪸', '🌼'] },
  bugs: { sc: 'garden', big: ['🌻', '🌳', '🌻', '🌳'], small: ['🐞', '🌷', '🐌', '🌼'] },
  space: { sc: 'moon', g: ['#E4E1F2', '#C9C3E4'], big: ['🚀', '🪐', '🛸', '🌍'], small: ['⭐', '🌙', '☄️', '✨'] },
  read4: { sc: 'forest', big: ['🦊', '🌲', '📦', '🌲'], small: ['🍄', '🥜', '🌼', '🪵'] },
  family: { sc: 'yard', big: ['🏡', '🌳', '🛝', '🌳'], small: ['🌷', '🐈', '🌼', '🧸'] },
  special: { sc: 'park', big: ['🎈', '🌳', '🎁', '🌳'], small: ['🎉', '🌷', '⭐', '🌼'] }
};
const DEC_ART = {"🏡": "home", "🌳": "d_tree", "🎈": "d_balloon", "🌷": "d_tulip", "🐦": "d_chick", "🌼": "d_flowerY", "🌸": "d_flowerK", "🐄": "sp_eid2", "🐑": "sp_eid2", "🌻": "d_sunflower", "🌾": "d_wheat", "🐔": "d_chick", "🐤": "d_chick", "🌈": "d_rainbow", "🎨": "st_paint", "🦋": "d_butterfly", "🍎": "food", "🧺": "d_bush", "🥕": "d_carrot", "🍓": "d_flowerR", "🧸": "play", "🪁": "sp_kids", "🎲": "d_ball", "⚽": "d_ball", "🐶": "animals", "🏠": "home", "🚦": "d_lamp", "🏪": "town", "🚧": "d_cone", "⛽": "d_cone", "🐈": "animals", "🌲": "d_pine", "🍄": "d_mush", "🐿️": "d_bunny", "🎠": "d_balloon", "🐢": "d_snail", "🐇": "d_bunny", "🐓": "d_chick", "☀️": "sun", "🍂": "d_autumn", "⛄": "sp_winter", "🍁": "seasons", "❄️": "d_snow", "🏫": "school", "📚": "st_book", "✏️": "write100", "🎒": "st_book", "🦆": "d_chick", "🐸": "st_hop", "🌿": "d_grass", "🐌": "d_snail", "📏": "write100", "🖍️": "write100", "⛺": "home", "🐜": "bugs", "🪺": "d_bush", "🐷": "sp_eid2", "🔔": "d_flowerY", "🚌": "vehicles", "🛝": "d_balloon", "🚢": "d_boat", "🌴": "d_palm", "⛱️": "sp_summer", "🐚": "d_shell", "🐟": "sea", "🦀": "d_crab", "🕰️": "clock", "⏰": "routine", "🏦": "town", "🏥": "home", "🚏": "d_lamp", "🚒": "vehicles", "🧰": "d_cone", "⛵": "d_boat", "🏖️": "sp_summer", "🪸": "d_shell", "🐞": "bugs", "🚀": "st_rocket", "🪐": "space", "🛸": "st_rocket", "🌍": "d_earth", "⭐": "d_star", "🌙": "d_moon", "☄️": "d_star", "✨": "d_spark", "🦊": "animals", "🥜": "d_rock", "🪵": "d_rock", "📦": "opposites", "🎁": "d_gift", "🎉": "d_spark"};
// Yol kenarı süsü: çizimi varsa çizim, yoksa eski simge.
const decArt = e => { const v = TOPIC_ART[DEC_ART[e]]; return v ? `<span class="d-art">${v}</span>` : e; };
const TRAIL_SKY = 150, TRAIL_TOP = TRAIL_SKY + 56, TRAIL_DY = 100, TRAIL_BACK = 62;      // durak aralığı; Nini durağın 62 px önünde durur
const trailO = k => [0, 1, 0, -1][k % 4];                     // patika: orta → sağ → orta → sol
const trailAt = {};                                           // her konuda Nini'nin son durduğu yer (yürüyüş buradan başlar)
function roadHTML(g){
  const now = groupNow(g), G = GROUPS[g], th = TRAIL[G.id] || TRAIL.greetings, ids = PATH.map((st, i) => st.g === g ? i : -1).filter(i => i > -1), n = ids.length;
  const y = k => TRAIL_TOP + k * TRAIL_DY, H = y(n - 1) + 120, pick = (list, k) => th.seq ? list[Math.min(list.length - 1, Math.floor(k / Math.max(1, n - 1) * list.length))] : list[(k >> 1) % list.length];
  const asphalt = th.road === 'asphalt';
  const stops = ids.map((i, k) => {
    const st = PATH[i], c = isDone(i) ? 'done' : i === now ? 'now' : openAll() ? 'open' : 'locked';
    return `<button class="stop ${c} t-${st.type}" style="--o:${trailO(k)};--y:${y(k)}px" data-act="stop" data-i="${i}" data-id="${st.id}" aria-label="${st.gn + 1}. durak: ${st.tr}${c === 'locked' ? ' (kilitli)' : ''}">
      ${stopArt(st) || `<span class="stop-ico emo" aria-hidden="true">${st.icon}</span>`}${c === 'done' ? `<span class="stop-ok">${ICON.check}</span>` : ''}<span class="stop-n">${st.gn + 1}</span></button>`;
  }).join('');
  // süsler: her iki durak arasında patikanın boş tarafına bir tane (biri büyük, biri küçük); geniş ekranda uzak kenarlara da
  const decor = ids.slice(0, -1).map((_, k) => {
    const s = trailO(k) + trailO(k + 1) > 0 ? -1 : 1, sm = k % 2 === 1, yy = y(k) + TRAIL_DY / 2;
    return `<span class="tdec${sm ? ' sm' : ''}${k % 3 === 1 ? ' sway' : ''}" style="--s:${s};--y:${yy}px;--j:${(k * 37) % 21 - 10}px">${decArt(pick(sm ? th.small : th.big, k))}</span>`
      + `<span class="tdec far${sm ? '' : ' sm'}" style="--s:${-s};--y:${yy + 18}px;--j:0px">${decArt(pick(sm ? th.big : th.small, k + 1))}</span>`;
  }).join('');
  const g2 = th.g ? th.g.join(',') : '#C2EDA0,#97D873';
  return `<div class="road trail th-${G.id}${asphalt ? ' asphalt' : ''}" id="road" data-g="${g}" data-n="${n}" style="height:${H}px;--ground:linear-gradient(${g2});--g1:${(th.g || ['#C2EDA0'])[0].split(' ')[0]}">
    <div class="trail-sky" aria-hidden="true">${SCENES[th.sc] ? SCENES[th.sc]() : ''}</div>
    <svg class="trail-path" height="${H}" aria-hidden="true"><path class="tp-edge"/><path class="tp-fill"/><path class="tp-dash"/><path class="tp-meas"/></svg>
    ${decor}${stops}<span class="trail-bubu" id="trail-bubu" aria-hidden="true"><span class="tb-in">${owlSVG()}</span></span></div>`;
}
// Patikayı çizer, Nini'yi yerleştirir; Nini son görüldüğü yerden ilerideyse yeni durağa yürür. Genişlik değişince yeniden çizer.
function initTrail(){
  const road = $('#road.trail'); if (!road) return;
  const g = +road.dataset.g, n = +road.dataset.n, svg = road.querySelector('.trail-path'), bub = $('#trail-bubu'), [edge, fill, dash, meas] = svg.querySelectorAll('path');
  const ids = PATH.map((st, i) => st.g === g ? i : -1).filter(i => i > -1), now = groupNow(g), kNow = now < 0 ? n : ids.indexOf(now);
  let L = [];
  const draw = () => {
    if (!road.isConnected) return;
    const W = road.clientWidth, H = +svg.getAttribute('height'), A = Math.min(.28 * W, 150);
    const pt = k => [W / 2 + trailO(k) * A, TRAIL_TOP + k * TRAIL_DY];
    const seg = (a, b) => { const m = (b[1] - a[1]) / 2; return ` C${a[0].toFixed(1)},${(a[1] + m).toFixed(1)} ${b[0].toFixed(1)},${(b[1] - m).toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}`; };
    const parts = [`M${(W / 2).toFixed(1)},${TRAIL_SKY - 30}`]; let prev = [W / 2, TRAIL_SKY - 30];
    for (let k = 0; k < n; k++){ const p = pt(k); parts.push(seg(prev, p)); prev = p; }
    parts.push(seg(prev, [prev[0], prev[1] + 90]));
    svg.setAttribute('width', W); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const d = parts.join('');
    [edge, fill, dash].forEach(p => p.setAttribute('d', d));
    L = [];
    for (let k = 0; k <= n; k++){ meas.setAttribute('d', parts.slice(0, k + 2).join('')); L.push(meas.getTotalLength()); }      // L[k]: durak k'ye kadar; L[n]: yolun sonu
    meas.setAttribute('d', d);
  };
  const restAt = k => k >= n ? L[n - 1] + (L[n] - L[n - 1]) * .7 : Math.max(8, L[k] - TRAIL_BACK);
  const place = (l, dx) => { const p = meas.getPointAtLength(l); bub.style.setProperty('--bx', p.x.toFixed(1) + 'px'); bub.style.setProperty('--by', p.y.toFixed(1) + 'px'); if (dx) bub.firstElementChild.classList.toggle('flip', dx < 0); };
  draw();
  const from = trailAt[g]; trailAt[g] = kNow;
  bub.classList.toggle('cheer', kNow >= n);
  const target = restAt(kNow);
  // Nini (ve yürüyorsa gideceği yer) ekranda değilse sayfa oraya kayar; sayfa açılışındaki en üste kaydırmadan sonra çalışır.
  const absY = l => road.getBoundingClientRect().top + window.scrollY + meas.getPointAtLength(l).y;
  const frameTo = (a, b) => setTimeout(() => {
    if (!road.isConnected) return;
    const y0 = Math.min(absY(a), absY(b)) - 90, y1 = Math.max(absY(a), absY(b)) + 40;
    if (y0 >= window.scrollY + 70 && y1 <= window.scrollY + innerHeight - 20) return;
    window.scrollTo(0, Math.max(0, (y0 + y1) / 2 - innerHeight / 2));
  }, 30);
  if (from == null || from >= kNow || reduced){ place(target); frameTo(target, target); }
  else {
    // Nini bir önceki durağın önünden yeni durağın önüne patika boyunca yürür (yavaşça başlar, yavaşça durur).
    const l0 = restAt(from), dur = Math.min(2600, Math.max(1000, 750 * (kNow - from))), t0 = performance.now();
    place(l0); bub.classList.add('walk'); frameTo(l0, target);
    let last = l0;
    const step = t => {
      if (!road.isConnected) return;
      const u = Math.min(1, (t - t0) / dur), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, l = l0 + (target - l0) * e;
      const a = meas.getPointAtLength(last), b = meas.getPointAtLength(l); place(l, Math.abs(b.x - a.x) > .3 ? b.x - a.x : 0); last = l;
      if (u < 1) requestAnimationFrame(step);
      else { bub.classList.remove('walk'); bub.firstElementChild.classList.remove('flip'); const st = road.querySelector('.stop.now'); if (st) retrigger(st, 'soft'); sfx.pop(); }
    };
    requestAnimationFrame(step);
  }
  if (window.ResizeObserver){ let w0 = road.clientWidth; const ro = new ResizeObserver(() => { if (!road.isConnected){ ro.disconnect(); return; } if (road.clientWidth === w0) return; w0 = road.clientWidth; draw(); if (!bub.classList.contains('walk')) place(restAt(kNow)); }); ro.observe(road); }
}
```
#### İlerleme, kilit, "Oyna" hedefi, ödül ve durak bitirme mantığı
`index.html` satır 11018–11089

```js
function rewardOf(i){
  const n = Math.floor(i / 3);
  if (i % 3 === 1 && n < DECOR.length) return { item: DECOR[n], icon: DECOR[n] };
  if (i % 3 === 2 && n < WEARS.length) return { wear: WEARS[n], icon: WORD[WEARS[n]].e };
  return { treat: 2, icon: '🦴' };
}
function pathRec(){
  let r = S.path;
  if (!r || typeof r !== 'object' || Array.isArray(r)) r = S.path = {};
  if (!r.ok || typeof r.ok !== 'object' || Array.isArray(r.ok)){
    // Eski kayıt: yalnızca "kaç durak bitti" sayısı vardı.
    const n = Math.floor(Number(r.done)) || 0;
    r.ok = {};
    if (n >= LEGACY_PATH.length) PATH.forEach(st => { if (!is79(st) && !NEW46(st) && !isWrite(st)) r.ok[st.id] = 1; });     // 7–9 durakları ve sonradan eklenen konular o zaman yoktu
    else LEGACY_PATH.slice(0, Math.max(0, n)).forEach(id => { r.ok[id] = 1; });
  }
  if (!r.known || typeof r.known !== 'object' || Array.isArray(r.known)) r.known = {};      // "Neler biliyor?" oyununda bildiği konular
  r.done = PATH.reduce((a, st) => a + (r.ok[st.id] ? 1 : 0), 0);
  return r;
}
const isDone = i => !!pathRec().ok[PATH[i].id];
const groupNow = g => PATH.findIndex(st => st.g === g && !pathRec().ok[st.id]);      // gruptaki sıradaki durak; -1: grup bitti
const stopLocked = i => ['adventure', 'bedtime', 'special'].indexOf(GROUPS[PATH[i].g].id) < 0 && !openAll() && !isDone(i) && !knownG(PATH[i].g) && groupNow(PATH[i].g) !== i;      // kitaplar ve bildiği konular her zaman açıktır
const nextIdx = i => (PATH[i + 1] && PATH[i + 1].g === PATH[i].g) ? i + 1 : -1;      // aynı gruptaki sonraki durak
// "Oyna" düğmesi: çocuk tek düğmeyle kaldığı yerden devam eder. Son oynanan konu bitmediyse oradan,
// bittiyse ana sayfadaki sırayla ilk yarım ya da başlanmamış konudan. Kitaplar ve yazma dersi bu sıraya girmez.
const PLAY_ORDER79 = ['read1', 'read2', 'read3', 'read4', 'school', 'classroom', 'clock', 'town', 'family'];
function playTarget(){
  const ids = AGE79() ? PLAY_ORDER79 : HOME_SECTIONS.reduce((a, sec) => a.concat(sec.ids), []).filter(id => id !== 'special');      // özel gün kitapları tarihe göre kartla önerilir
  const order = ids.map(id => GROUPS.findIndex(G => G.id === id)).filter(g => g > -1);
  const last = GROUPS.findIndex(G => G.id === pathRec().last);
  if (order.indexOf(last) > -1 && groupNow(last) > -1) return groupNow(last);
  for (const g of order){ if (knownG(g)) continue; const i = groupNow(g); if (i > -1) return i; }      // "Neler biliyor?"da bildiği konular atlanır
  for (const g of order){ const i = groupNow(g); if (i > -1) return i; }
  return order.length ? PATH.findIndex(st => st.g === order[0]) : -1;      // hepsi bitti: baştan
}
function markLast(i){
  const st = PATH[i]; if (!st || st.g == null) return;
  const id = GROUPS[st.g].id;
  if (id !== 'adventure' && id !== 'bedtime' && id !== 'special' && !isWrite(st)){ pathRec().last = id; save(); }
}
// Durağı tamamlar; ilk kez tamamlandıysa ödülü evcil hayvana ekler ve ödülü döndürür. Ödül sırası biten durak sayısına göredir.
function pathFinish(id){
  const r = pathRec(), i = PATH.findIndex(st => st.id === id);
  if (i < 0 || r.ok[id]) return null;
  const rw = rewardOf(r.done), P = petRec();
  r.ok[id] = 1; r.done++;
  SAYAC.say('bitti', GROUPS[PATH[i].g].id);
  if (rw.treat) P.treats += rw.treat;
  else if (rw.item){ if (P.items.indexOf(rw.item) < 0) P.items.push(rw.item); }
  else if (P.closet.indexOf(rw.wear) < 0) P.closet.push(rw.wear);
  // Konunun son durağı da bittiyse: konuya özel büyük hediye.
  if (groupNow(PATH[i].g) === -1){ const g = GROUPS[PATH[i].g].gift; if (P.items.indexOf(g) < 0){ P.items.push(g); rw.big = g; } }      // sonradan eklenen durakla grup yeniden biterse büyük hediye ikinci kez verilmez
  save();
  return rw;
}
// Akıllı tekrar: her kelime için güç (0–5). İlk denemede doğru: +1; yanlış: −1. Düşük güçlüler daha sık sorulur.
function knowRec(){ if (!S.know || typeof S.know !== 'object' || Array.isArray(S.know)) S.know = {}; return S.know; }
function know(key, ok){
  const K = knowRec(), e = (K[key] && typeof K[key] === 'object') ? K[key] : (K[key] = { s: 0, n: 0 });
  e.s = Math.max(0, Math.min(5, (Number(e.s) || 0) + (ok ? 1 : -1))); e.n = (Number(e.n) || 0) + 1; e.t = Date.now();
  save();
}
function reviewWords(n, exclude){
  const K = knowRec(), now = Date.now();
  return Object.keys(K).filter(k => WORD[k] && exclude.indexOf(k) < 0)
    .map(k => ({ k, score: (Number(K[k].s) || 0) - Math.min(3, (now - (K[k].t || 0)) / 864e5) + Math.random() * .5 }))
    .sort((a, b) => a.score - b.score).slice(0, n).map(x => WORD[x.k]);
}
// Konu yolu: duraklar manzaranın içinden kıvrılarak geçen bir patikanın üstündedir; Nini sıradaki durağın önünde bekler.
// Manzara her konuya özeldir ve koyu modda da gündüzdür (çocuk için hep neşeli). sc: üstteki boyalı sahne, g: çimen renkleri,
// big / small: patikanın boş yanına sırayla konan süsler (seq: sırayla ilerler; mevsimlerde ilkbahardan kışa), road: yol türü.
```

### 4.3 Temel ders / alıştırma / quiz ekranı
Bütün durak türleri tek bir görünümde çalışır: `viewStop(i)`. Her tür kendi adım fonksiyonlarıyla `#sb` (sahne gövdesi) içine çizilir; ortak görev yöneticisi `makeTask()` zamanlayıcıları ve temizliği yönetir.

#### Etkinlik ortak parçaları: üst çubuk (actBar), anlatım, Nini tepkileri, kutlama, gösterici el, görev yöneticisi (makeTask)
`index.html` satır 4486–4935

```js
/* ---------- oyun ortak ---------- */
function phrase(c, w, kind){
  if (kind === 'pop') return c.pop || 'Pop the {w}!';
  if (w.ask) return w.ask;
  if (uk() && c.askUK) return c.askUK;
  if (c.ask) return c.ask;
  return w.pl ? 'Where are the {w}?' : 'Where is the {w}?';
}
const askText = (c, w, kind) => phrase(c, w, kind).replace('{w}', say(w));
const praise = () => pickOne(PRAISE);


/* ================= sürükle-bırak veya dokun-seç / dokun-bırak ================= */
// Aynı ekranda iki yol: (1) nesneyi sürükleyip sepete bırak, (2) nesneye dokun (seçilir), sonra sepete dokun.
// Klavye / ekran okuyucu: nesneler ve sepet birer düğme; Enter/Boşluk ile dokunma yolu çalışır.
function makePlacer(root, o){
  let selected = null, drag = null, suppress = 0, suppressEl = null, selT = 0, dropDownAt = 0;
  const target = o.target;
  const locked = () => !!(o.locked && o.locked());
  const LIFT = 28;                                   // hayalet parmağın 28 px üstünde: el nesneyi kapatmasın
  function setSel(el){
    clearTimeout(selT);
    if (selected){ selected.classList.remove('selected'); selected.setAttribute('aria-pressed', 'false'); }
    selected = el || null;
    if (selected){
      selected.classList.add('selected'); selected.setAttribute('aria-pressed', 'true');
      // Seçip bekleyen çocuğa bir kez "şimdi sepete dokun" gösterilir.
      if (o.onSelectIdle) selT = setTimeout(() => { if (selected === el && !locked()) o.onSelectIdle(el); }, 4000);
    }
    target.classList.toggle('awaiting', !!selected);
    target.setAttribute('aria-label', selected ? `Sepete koy: ${selected.dataset.name || ''}` : 'Sepet');
  }
  function near(x, y){
    const r = target.getBoundingClientRect(), pad = 48;
    return x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad;
  }
  const over = (x, y) => near(x, y) || near(x, y - LIFT);
  function sendBack(d){
    const g = d.ghost, el = d.el;
    if (!g){ el.classList.remove('dragging'); return; }
    const r = el.getBoundingClientRect();
    g.style.transition = reduced ? 'none' : 'transform .3s cubic-bezier(.3,1.3,.5,1)';
    g.style.transform = `translate(${r.left}px,${r.top}px)`;
    setTimeout(() => { g.remove(); el.classList.remove('dragging'); }, reduced ? 0 : 310);
  }
  // Ekran kilitlenir, boyut değişir ya da tarayıcı parmağı elinden alırsa: sessizce geri, seçili kalır.
  function cancelDrag(){
    if (!drag) return;
    const d = drag; drag = null; target.classList.remove('hover');
    if (d.onLost) d.el.removeEventListener('lostpointercapture', d.onLost);
    if (d.moved){ suppress = Date.now(); suppressEl = d.el; if (over(d.x, d.y)) drop(d, d.x, d.y); else { sendBack(d); if (!locked()) setSel(d.el); } }
  }
  function down(e){
    if (e.target.closest('[data-drop]') === target) dropDownAt = performance.now();
    if (e.button > 0 || drag || !e.isPrimary) return;
    const el = e.target.closest('[data-item]');
    if (!el || !root.contains(el) || el.disabled || locked()) return;
    drag = { el, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, ghost: null };
  }
  function move(e){
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved){
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < (e.pointerType === 'mouse' ? 4 : 6)) return;
      if (locked()){ drag = null; return; }
      drag.moved = true;
      const r = drag.el.getBoundingClientRect(), g = drag.el.cloneNode(true);
      g.removeAttribute('data-item'); g.removeAttribute('id'); g.setAttribute('aria-hidden', 'true');
      g.classList.remove('selected', 'hint-glow', 'soft', 'arrive'); g.classList.add('drag-ghost');
      g.style.animation = 'none';
      g.style.width = r.width + 'px'; g.style.height = r.height + 'px';
      drag.gx = r.width / 2; drag.gy = r.height / 2 + LIFT;
      document.body.appendChild(g); drag.ghost = g;
      drag.el.classList.add('dragging');
      setSel(null);
      try { drag.el.setPointerCapture(e.pointerId); } catch (_) {}
      // Yalnızca düğmenin kendisi yakalamayı kaybederse iptal (dokunmada iç resim yakalamayı bırakınca değil).
      drag.onLost = ev => { if (drag && ev.target === drag.el) cancelDrag(); };
      drag.el.addEventListener('lostpointercapture', drag.onLost);
      if (o.onDragStart) o.onDragStart(drag.el);
    }
    if (e.cancelable) e.preventDefault();
    drag.x = e.clientX; drag.y = e.clientY;
    drag.ghost.style.transform = `translate(${e.clientX - drag.gx}px,${e.clientY - drag.gy}px) scale(1.1)`;
    target.classList.toggle('hover', over(e.clientX, e.clientY));
  }
  function up(e){
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (d.onLost) d.el.removeEventListener('lostpointercapture', d.onLost);
    if (!d.moved) return;                 // kısa dokunuş: click olayı seçimi yapar
    suppress = Date.now(); suppressEl = d.el;
    target.classList.remove('hover');
    drop(d, e.clientX, e.clientY);
  }
  function drop(d, x, y){
    if (!locked() && over(x, y)){
      const from = d.ghost.getBoundingClientRect();
      // onPlace false dönerse (yanlış nesne) nesne yerine geri süzülür; doğruysa sepete girer.
      if (o.onPlace(d.el, from) === false) sendBack(d);
      else { d.ghost.remove(); d.el.classList.remove('dragging'); }
    } else {
      sendBack(d);                        // sepetin dışına bırakıldı: sessizce geri döner, seçili kalır
      if (!locked()) setSel(d.el);
    }
  }
  function cancel(e){ if (drag && e.pointerId === drag.id) cancelDrag(); }
  function touchBlock(e){ if (drag && e.cancelable) e.preventDefault(); }
  function click(e){
    // Sürüklemeden hemen sonra gelen hayalet tıklama yalnızca sürüklenen nesnede ya da hedefte yutulur;
    // çocuk hemen başka bir düğmeye (ör. duş) dokunursa o dokunuş kaybolmaz.
    if (Date.now() - suppress < 450 && suppressEl && (suppressEl.contains(e.target) || target.contains(e.target))){ e.stopPropagation(); return; }
    const el = e.target.closest('[data-item]');
    if (el && root.contains(el)){
      e.stopPropagation();
      if (locked() || el.disabled) return;
      suppress = 0;                       // başka bir nesneye gerçek dokunuş: sıradaki hedef dokunuşu hayalet sayılmaz
      const again = selected === el;
      if (!again) setSel(el);
      if (o.onSelect) o.onSelect(el, again);
      return;
    }
    const t = e.target.closest('[data-drop]');
    if (t === target){
      e.stopPropagation();
      // Sepete uzun süre dayanan el (1,5 sn+) dokunuş sayılmaz. Klavye (detail 0) her zaman geçer.
      if (e.detail && dropDownAt && performance.now() - dropDownAt > 1500) return;
      if (locked()) return;
      if (selected){ const el2 = selected, from = el2.getBoundingClientRect(); setSel(null); o.onPlace(el2, from); }
      else if (o.onEmptyTarget) o.onEmptyTarget();
    }
  }
  root.addEventListener('pointerdown', down);
  root.addEventListener('touchmove', touchBlock, { passive: false });
  window.addEventListener('pointermove', move, { passive: false });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('resize', cancelDrag);
  root.addEventListener('click', click);
  return {
    clear(){ setSel(null); },
    preselect(el){ if (el) setSel(el); },
    get selected(){ return selected; },
    cancelDrag,
    destroy(){
      clearTimeout(selT);
      if (drag && drag.ghost) drag.ghost.remove();
      drag = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('resize', cancelDrag);
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('touchmove', touchBlock);
      root.removeEventListener('click', click);
      $$('.drag-ghost').forEach(g => g.remove());
    }
  };
}
// Karton kutu: nesne gelirken kapakları açılır, nesne içine düşer, kapaklar kapanır ve kutu hafifçe yaylanır.
const BOX_SVG = '<svg class="bx" viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="108" rx="44" ry="7" fill="#1E2A4A" opacity=".18"/><g class="bx-all" stroke="#8A5A2B" stroke-width="2.6" stroke-linejoin="round"><polygon points="16,40 60,58 60,110 16,90" fill="#D9A066"/><polygon points="60,58 104,40 104,90 60,110" fill="#C0864A"/><polygon points="16,40 60,22 104,40 60,58" fill="#6E4826"/><polygon class="bx-f" points="16,40 60,22 82,31 38,49" fill="#EDBE86"><animate class="bx-o" attributeName="points" to="16,40 60,22 62,0 18,18" dur=".2s" begin="indefinite" fill="freeze"/><animate class="bx-c" attributeName="points" to="16,40 60,22 82,31 38,49" dur=".2s" begin="indefinite" fill="freeze"/></polygon><polygon class="bx-f" points="60,58 104,40 82,31 38,49" fill="#E3B077"><animate class="bx-o" attributeName="points" to="60,58 104,40 112,58 68,76" dur=".2s" begin="indefinite" fill="freeze"/><animate class="bx-c" attributeName="points" to="60,58 104,40 82,31 38,49" dur=".2s" begin="indefinite" fill="freeze"/></polygon><path d="M38 49L82 31" stroke="#F7E6C4" stroke-width="5" stroke-linecap="round" class="bx-tape"/></g></svg>';
function boxLid(box, open){ box.classList.toggle('open', open); box.querySelectorAll(open ? '.bx-o' : '.bx-c').forEach(a => { try { a.beginElement(); } catch (e) {} }); }
// Bir nesnenin kopyasını bir noktadan hedefe uçurur (sepete girme animasyonu). Animasyonu döndürür.
function flyInto(fromRect, toEl, html, done){
  const to = toEl.getBoundingClientRect();
  if (reduced || !document.body.animate){ if (done) done(); return null; }
  const f = document.createElement('div');
  f.className = 'fly-item'; f.innerHTML = html; f.setAttribute('aria-hidden', 'true');
  const size = Math.min(fromRect.width, 96);
  f.style.width = size + 'px'; f.style.height = size + 'px'; f.style.fontSize = Math.round(size * .62) + 'px';
  document.body.appendChild(f);
  const x0 = fromRect.left + fromRect.width / 2 - size / 2, y0 = fromRect.top + fromRect.height / 2 - size / 2;
  const x1 = to.left + to.width / 2 - size / 2, y1 = to.top + to.height * .35 - size / 2;
  const box = toEl.classList && toEl.classList.contains('dropbox') && toEl.querySelector('.bx') ? toEl : null;
  if (box){
    // Kutu: önce kapaklar açılır; nesne kutunun üstüne yükselir, sonra ağzından içeri düşüp kaybolur; kapaklar kapanır.
    boxLid(box, true);
    const a = f.animate([
      { transform: `translate(${x0}px,${y0}px) scale(1)`, opacity: 1 },
      { transform: `translate(${x1}px,${Math.min(y0, to.top - size * .9)}px) scale(.9)`, opacity: 1, offset: .55, easing: 'cubic-bezier(.5,0,.9,.5)' },
      { transform: `translate(${x1}px,${y1 - size * .1}px) scale(.5)`, opacity: 1, offset: .88 },
      { transform: `translate(${x1}px,${y1 + size * .12}px) scale(.3)`, opacity: 0 }
    ], { duration: 720, easing: 'cubic-bezier(.3,.6,.4,1)' });
    a.onfinish = () => { f.remove(); boxLid(box, false); retrigger(box, 'gulp'); if (done) done(); };
    a.oncancel = () => { f.remove(); boxLid(box, false); };
    return a;
  }
  const a = f.animate([
    { transform: `translate(${x0}px,${y0}px) scale(1)` },
    { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 70}px) scale(1.15)`, offset: .5 },
    { transform: `translate(${x1}px,${y1}px) scale(.55)`, opacity: .9 }
  ], { duration: 560, easing: 'cubic-bezier(.4,0,.4,1)' });
  a.onfinish = () => { f.remove(); fx.puff(x1 + size / 2, y1 + size * .7, size * .9); if (done) done(); };
  a.oncancel = () => f.remove();
  return a;
}

/* ================= hikâye ve market için ortak parçalar ================= */
const A = s => s.charAt(0).toUpperCase() + s.slice(1) + '!';
// "That's a banana." / "That's an egg." / "Those are grapes." (renkler ve sayılar artikelsiz)
function thatIs(w){
  const n = say(w);
  if (w.cat && w.cat.verbs) return A(n);
  if (w.pl) return `Those are ${n}.`;
  if (w.color || w.num || /^(rice|milk|water|honey|soup|bread|cheese|juice|chocolate|corn|broccoli|lettuce|garlic)$/.test(n)) return `That's ${n}.`;
  return `That's ${/^[aeiou]/i.test(n) ? 'an' : 'a'} ${n}.`;
}
// "That's a ..." cümlesi yalnızca bu kelimelerde kayıtlı (ses listesi de buradan üretilir).
// Öteki kelimelerde yanlış seçimde kelimenin kendisi söylenir ("Cow!"); böylece cihaz sesine düşülmez, "That's a happy." gibi bozuk cümle de çıkmaz.
const THAT_CATS = { fruits: 1, vegetables: 1, food: 1, clothes: 1, colors: 1, numbers: 1 };
const THAT_AN = ['animals:bird', 'animals:frog', 'animals:butterfly', 'nature:flower', 'nature:tree'];
const thatRec = w => !!w.cat && !w.cat.r79 && !!(THAT_CATS[w.cat.id] || THAT_AN.indexOf(w.key) > -1);
const thatName = w => thatRec(w) ? thatIs(w) : A(say(w));
function basketSVG(){
  const ln = 'stroke:var(--line)';
  return `<svg class="basket-svg" viewBox="0 0 160 112" aria-hidden="true">
<path d="M34 48Q80 -14 126 48" fill="none" style="${ln}" stroke-width="13" stroke-linecap="round"/>
<path d="M34 48Q80 -14 126 48" fill="none" style="stroke:#B87436" stroke-width="7" stroke-linecap="round"/>
<path d="M12 50H148L134 104Q133 108 128 108H32Q27 108 26 104Z" style="fill:#E0A863;${ln}" stroke-width="4" stroke-linejoin="round"/>
<path d="M18 68H142M22 84H138M26 99H134M48 54V106M80 54V106M112 54V106" fill="none" style="stroke:#B87436" stroke-width="3"/>
<rect x="6" y="42" width="148" height="15" rx="7.5" style="fill:#C98645;${ln}" stroke-width="4"/>
</svg>`;
}
function bushSVG(){
  const shapes = '<circle cx="30" cy="58" r="27"/><circle cx="62" cy="42" r="33"/><circle cx="92" cy="58" r="25"/><rect x="8" y="58" width="104" height="30" rx="12"/>';
  return `<svg viewBox="0 0 120 90" aria-hidden="true"><g style="fill:var(--line);stroke:var(--line)" stroke-width="7">${shapes}</g><g style="fill:#4FAE4A">${shapes}</g>
<circle cx="52" cy="30" r="9" style="fill:#7ACB62"/><circle cx="26" cy="50" r="7" style="fill:#7ACB62"/><circle cx="90" cy="50" r="6" style="fill:#7ACB62"/></svg>`;
}
const ORB = '<span class="scene-sun" aria-hidden="true"></span><span class="cloud c-a" aria-hidden="true"></span>';
const tellHTML = () => `<div class="tell"><button class="owl-say" data-act="replay" aria-label="Nini’yi tekrar dinle">${owlSVG()}</button>
  <div class="prompt-bubble tell-bubble"><p id="tell-text" aria-hidden="true"></p><button class="want-pic" id="want-pic" data-act="replay" aria-label="Tekrar dinle" hidden></button></div></div>`;
const actBar = middle => `<div class="act-bar">
  <button class="act-btn" data-act="exit" aria-label="Ana sayfaya dön">${ICON.home}</button>
  <div class="act-mid" aria-hidden="true">${middle}</div>
  <button class="act-btn replay${synth ? '' : ' muted'}" data-act="replay" aria-label="Tekrar dinle">${ICON.speaker}</button>
</div>`;
const endActions = withAlbum => `<div class="end-actions">
  <button class="big-act" data-act="exit"><span class="big-round">${ICON.home}</span><span>Ana sayfa</span></button>
  <button class="big-act" data-act="again"><span class="big-round go">${ICON.again}</span><span>Tekrar</span></button>
  ${withAlbum ? `<button class="big-act" data-act="album"><span class="big-round">${ICON.sticker}</span><span>Albüm</span></button>` : ''}
</div>`;
// Erişilebilir ad İngilizce okunsun diye görünmez bir lang="en" yazıyla verilir.
const itemBtn = (w, cls) => `<button class="item ${cls || ''}" data-item data-key="${w.key}" data-name="${say(w)}" aria-pressed="false"><span class="ipic" aria-hidden="true">${pic(w)}</span><span class="sr-only" lang="en">${say(w)}</span></button>`;
const basketBtn = () => `<button class="basket-drop" data-drop id="basket" aria-label="Sepet">${basketSVG()}<span class="basket-in" id="basket-in"></span></button>`;
const goRow = (label, hidden) => `<div class="go-row"><button class="next-btn" data-act="next" aria-label="${label}"${hidden ? ' hidden' : ''}>${ICON.play}</button></div>`;
const emptyRow = '<div class="go-row" aria-hidden="true"></div>';     // ▶'nin yeri boş kalır: sonraki sahnede oraya cevap gelmez
function glow(el){ if (el) el.classList.add('hint-glow'); }
function niniDo(o, cls){ if (!o) return; ['cheer', 'think', 'yawn'].forEach(c => { if (c !== cls) o.classList.remove(c); }); retrigger(o, cls); }
function cheerNini(){ niniDo($('.tell .owl') || $('.owl-btn .owl'), 'cheer'); }
function thinkNini(){ niniDo($('.tell .owl') || $('.owl-btn .owl'), 'think'); }
// Ödül anı: Nini ekranın altından zıplayıp dans eder, yıldızlar saçılır (dokunmayı engellemez, kendiliğinden kaybolur).
function partyNini(){
  if (reduced || $('.party')) return;
  const p = document.createElement('div'); p.className = 'party'; p.setAttribute('aria-hidden', 'true');
  p.innerHTML = owlSVG() + [[-150, -20], [-90, -95], [0, -125], [90, -95], [150, -20]].map(([x, y], k) => `<span class="party-star" style="--dx:${x}%;--dy:${y}%;animation-delay:${.3 + k * .09}s">⭐</span>`).join('');
  // Bölüm sonu ekranı: Nini, yıldızların üstündeki resmin hemen üstünde belirir ve orada mutlu durur (gitmez, düğmeleri kapatmaz).
  const box = el => { const r = el && el.getBoundingClientRect(); return r && r.width > 4 && r.height > 4 ? r : null; };
  const sd = $('.done-main .stop-done'), ico = box($('.done-main .stop-done-ico')), tell = box($('.tell')), ab = sd && box(sd.closest('.act-body'));
  if (sd && ico && ab){
    // Ekranda boş kalan yükseklik kadar yer açılır (sayfa kaymaz); Nini o yerde, elin hemen üstünde durur.
    const body = sd.closest('.act-body'), kids = Array.from(body.children).filter(k => k.getBoundingClientRect().height > 0);
    const used = kids.reduce((h, k) => h + k.getBoundingClientRect().height, 0) + Math.max(0, kids.length - 1) * (parseFloat(getComputedStyle(body).rowGap) || 0);
    // Nini'nin yüksekliği genişliğinin 1,1 katıdır; araya bir satır boşluğu da girer. Izgara alanlarıyla dizilen (yatay) bitiş ekranına araya öğe eklenmez.
    const sdCs = getComputedStyle(sd), gap = parseFloat(sdCs.rowGap) || 0, free = body.clientHeight - used - gap - 12;
    let size = Math.min(140, innerWidth * .4, (free + 6) / 1.1);
    p.classList.add('stay');
    // Yer çok darsa (ya da sonradan içerik büyüyüp sayfa taşarsa): Nini elin üstünde, üstteki boşluğa taşarak durur; yer kaplamaz, dokunmayı engellemez.
    const toFloat = () => {
      const ic = sd.querySelector('.stop-done-ico'), ir = ic && ic.getBoundingClientRect(), sr = sd.getBoundingClientRect();
      if (!ir || !ir.height){ p.remove(); return; }
      p.classList.add('float'); p.style.width = '84px';
      p.style.left = (ir.left + ir.width / 2 - sr.left) + 'px'; p.style.bottom = (sr.bottom - ir.top - 4) + 'px';
      if (p.parentNode !== sd || p.nextSibling) sd.appendChild(p);
    };
    // Sayfa taşıyorsa Nini küçülür; çok küçülecekse yer kaplamayan biçime geçer. İçerik sonradan değişebildiği için birkaç kez bakılır.
    const place = () => {
      if (!p.isConnected || !body.isConnected) return;
      if (p.classList.contains('float')){ toFloat(); return; }
      const over = body.scrollHeight - body.clientHeight;
      if (over > 0){ size -= (over + 2) / 1.1; if (size < 64) toFloat(); else p.style.width = size + 'px'; }
    };
    if (size >= 64 && sdCs.gridTemplateAreas === 'none'){ p.style.width = size + 'px'; sd.insertBefore(p, sd.querySelector('.stop-done-ico')); place(); }
    else toFloat();
    [60, 250, 600, 1200, 2500].forEach(t => setTimeout(place, t));
    return;
  }
  // Yer yoksa (ya da başka bir ekranda): kısa bir kutlama, ekranın üst ortasında; kendiliğinden gider.
  const stars = box($('.done-main .rating'));
  let cx = innerWidth / 2, cy = innerHeight * .24, size = Math.min(150, innerWidth * .36, innerHeight * .26);
  if (stars){ cx = stars.left + stars.width / 2; size = Math.max(70, Math.min(120, stars.top - (tell ? tell.bottom : 0))); cy = stars.top - size * .55; }
  cy = Math.max(size * .62, cy);
  p.style.left = cx + 'px'; p.style.top = cy + 'px'; p.style.width = size + 'px';
  document.body.appendChild(p);
  setTimeout(() => p.remove(), 2400);
}
// Sırayla zıplama; azaltılmış harekette 1,5 sn durağan halka.
function hopSeq(el){
  if (!el) return;
  if (!reduced){ retrigger(el, 'hop-seq'); return; }
  el.classList.add('ring-all');
  setTimeout(() => el.classList.remove('ring-all'), 1500);
}
// Gösterici el: bir nesneye gider, dokunur. Azaltılmış harekette kayma olmadan iki durağan kare gibi görünür.
function makeHand(at){
  const h = document.createElement('div');
  h.className = 'hand nomove emo'; h.textContent = '👆'; h.setAttribute('aria-hidden', 'true');
  document.body.appendChild(h);
  if (at) handAt(h, at); else h.style.transform = `translate(${innerWidth / 2 - 24}px,${innerHeight + 30}px)`;
  void h.offsetWidth; h.classList.remove('nomove');
  return h;
}
function handAt(h, el){
  if (!h || !el || !el.isConnected) return;
  const r = el.getBoundingClientRect();
  h.style.transform = `translate(${r.left + r.width / 2 - 18}px,${r.top + r.height / 2 - 4}px)`;
}
const handTap = h => { if (h) retrigger(h, 'tap'); };
function demoMove(fromEl, toEl){
  if (!fromEl || !toEl) return;
  const h = makeHand(fromEl);
  setTimeout(() => handTap(h), 350);
  setTimeout(() => handAt(h, toEl), 700);
  setTimeout(() => handTap(h), 1500);
  setTimeout(() => h.classList.add('fade'), 2000);
  setTimeout(() => h.remove(), 2400);
}
// Genel "önce resme, sonra sepete" gösterimi: resimler sırayla zıplar, el sıranın ALTINDAN sepete gider
// (hiçbir resme dokunmaz; cevabı göstermez).
function demoRow(rowEl, toEl){
  if (!rowEl || !toEl) return;
  hopSeq(rowEl);
  const r = rowEl.getBoundingClientRect(), h = makeHand();
  h.classList.add('nomove');
  h.style.transform = `translate(${r.left + r.width / 2 - 18}px,${r.bottom + 6}px)`;
  void h.offsetWidth; h.classList.remove('nomove');
  setTimeout(() => handAt(h, toEl), 900);
  setTimeout(() => handTap(h), 1700);
  setTimeout(() => h.classList.add('fade'), 2200);
  setTimeout(() => h.remove(), 2600);
}
function pointHand(el){
  if (!el) return;
  const h = makeHand(el);
  setTimeout(() => handTap(h), 200);
  setTimeout(() => h.classList.add('fade'), 2400);
  setTimeout(() => h.remove(), 2800);
}
let curTask = null;
// İpucu (el gösterimi, parlama, soruyu yineleme) sorudan bu kadar sonra gelir: önce çocuk kendisi keşfetsin.
const HELP_WAIT = 6500;
// Bir etkinliğin ortak durumu: zamanlayıcılar, tekrar dinlenecek cümle, bekleme ipuçları, sahne koruması.
function makeTask(){
  const t = { alive: true, timers: [], anims: [], line: null, speaking: false, talkId: 0, step: 0, demo: null, pic: false,
    idle: [], idleStage: 0, idleT: 0, readyAt: 0, placer: null, lastReplay: 0, paused: false, resumeQ: [], pendingHint: null };
  curTask = t;
  t.later = (fn, ms) => { const id = setTimeout(() => { if (t.alive) fn(); }, ms); t.timers.push(id); return id; };
  t.guard = ms => { t.readyAt = performance.now() + ms; };          // sahne değişince çift dokunuş taşmasın
  t.ready = () => performance.now() >= t.readyAt;
  // Resimli mod: hiç ses yoksa (kayıtlı sesler yüklenemedi ve cihazda İngilizce ses de yok) yönergeler el gösterimi ve resimle verilir.
  // Android uygulamasında cihaz sesi (speechSynthesis) yoktur ama kayıtlı sesler çalar: orada resimli moda geçilmez.
  t.checkPic = () => { t.pic = !CLIP.man && enState() !== 'ok' && enState() !== 'unknown'; return t.pic; };
  // Resimli modda gösterim de hemen değil, çocuk bir süre kendisi denedikten sonra gelir (gösterim değiştiyse ya da sahne geçtiyse gelmez).
  t.picDemo = () => { const d = t.demo; if (!t.pic || !d) return; t.later(() => { if (t.demo === d && !document.hidden) d(); }, HELP_WAIT); };
  // Balon her sahnede sabit, kısa içerik gösterir (İngilizce kelime); ipuçları balonu değiştirmez.
  // Balon çoğu yerde ekran çizilmeden hemen önce ayarlanır; çizimden sonra bir kez daha yazılır.
  t.bubble = html => { const set = () => { const el = $('#tell-text'); if (el && t.alive !== false) el.innerHTML = html; }; set(); setTimeout(set, 0); };
  t.fly = (from, toEl, w, into) => {
    const bi = into || $('#basket-in');
    const a = flyInto(from, toEl, pic(w), () => { if (t.alive && bi && bi.isConnected) bi.insertAdjacentHTML('beforeend', `<span>${pic(w, true)}</span>`); });
    if (a) t.anims.push(a);
  };
  t.talk = (segs, replay) => {
    t.line = replay || segs;
    const my = ++t.talkId; t.speaking = true; clearTimeout(t.idleT);
    const tell = $('.tell'); if (tell) tell.classList.add('talking');
    return speakLine(segs).then(ok => {
      if (my === t.talkId){
        t.speaking = false;
        const tl = $('.tell'); if (tl) tl.classList.remove('talking');
        if (t.alive) t.armIdle();
      }
      return ok;
    });
  };
  // Çocuğun istediği söz (resme dokununca adı): tekrar dinlenecek cümleyi değiştirmez.
  t.say = segs => t.talk(segs, t.line || segs);
  // Yanlış cevapta ipucu, çalan sözü kelimenin ortasında kesmez: parça sonunu (en çok 1,2 sn) bekler.
  // Beklerken yeni bir yanlış gelirse en son ipucu söylenir (ikincisi kaybolmaz).
  t.talkSoon = (segs, replay) => {
    if (!t.speaking) return t.talk(segs, replay);
    const had = !!t.pendingHint;
    t.pendingHint = { segs, replay, step: t.step, talkId: t.talkId };
    if (had) return Promise.resolve(false);
    return Promise.race([new Promise(r => segWaiters.push(r)), wait(1200)]).then(() => {
      const h = t.pendingHint; t.pendingHint = null;
      if (!h || !t.alive || h.step !== t.step || h.talkId !== t.talkId) return false;
      return t.talk(h.segs, h.replay);
    });
  };
  // Biri (çocuk) sözü devraldıysa o söz bitene kadar bekle (en çok 8 sn).
  t.quiet = () => new Promise(r => { const t0 = performance.now(); (function tick(){ if (!t.speaking || !t.alive || performance.now() - t0 > 8000) r(); else setTimeout(tick, 120); })(); });
  // Arka plandan dönünce kendiliğinden konuşulmaz: akış çocuğun ilk dokunuşuyla sürer.
  t.whenActive = () => (!t.paused && !document.hidden) ? Promise.resolve() : new Promise(r => t.resumeQ.push(r));
  t.resume = () => { if (!t.paused || document.hidden) return; t.paused = false; const q = t.resumeQ; t.resumeQ = []; q.forEach(f => f()); };
  // Senaryo cümlesi: duraklamaya uyar, en az ms sürer, çocuk araya girdiyse onun sözünü kesmez.
  t.beat = async (segs, ms, replay) => {
    await t.whenActive();
    const step = t.step;
    const r = await Promise.all([t.talk(segs, replay), wait(ms || 0)]);
    if (!r[0] && t.alive && step === t.step) await t.quiet();
    return r[0];
  };
  // Bekleme merdiveni: söz bittikten 6,5 sn sonra 1. ipucu, 12 sn sonra 2. ipucu, sonra susar. Dokunuş sayacı sıfırlar.
  // Önce çocuk kendisi keşfetsin, sonra yardım gelsin.
  t.setIdle = fns => { t.idle = fns || []; t.idleStage = 0; t.armIdle(); };
  t.armIdle = () => {
    clearTimeout(t.idleT);
    if (!t.alive || t.speaking || t.idleStage >= t.idle.length) return;
    t.idleT = setTimeout(() => {
      if (!t.alive) return;
      if (document.hidden || t.speaking || !modalRoot.hidden){ t.armIdle(); return; }
      const fn = t.idle[t.idleStage++];
      fn();
      t.armIdle();
    }, t.idleStage === 0 ? HELP_WAIT : 12000);
  };
  t.poke = () => { if (t.paused) t.resume(); if (!t.speaking) t.armIdle(); };
  t.clearStep = () => {
    t.timers.forEach(clearTimeout); t.timers = [];
    t.anims.forEach(a => { try { a.cancel(); } catch (e) {} }); t.anims = [];
    clearTimeout(t.idleT); t.idle = []; t.talkId++; t.speaking = false; t.step++; t.demo = null; t.pendingHint = null;
    if (t.placer){ t.placer.destroy(); t.placer = null; }
    $$('.hand, .fly-item').forEach(h => h.remove());
  };
  t.end = () => {
    t.alive = false; t.clearStep();
    if (curTask === t) curTask = null;
    app.removeEventListener('pointerdown', t.poke);
    app.removeEventListener('keydown', t.poke);
  };
  app.addEventListener('pointerdown', t.poke);
  app.addEventListener('keydown', t.poke);
  viewActs.replay = () => {
    const now = performance.now();
    if (!t.line || now - t.lastReplay < 700) return;      // çekiç gibi basılan tekrar düğmesi sesi kilitlemesin
    t.lastReplay = now; sfx.tap(); t.resume(); t.talk(t.line, t.line);
    if (t.pic && t.demo) t.demo();                         // resimli modda gösterim de yinelenir
  };
  return t;
}
```
#### Durak görünümü: ısınma, 36 etkinlik türünün tamamı (viewStop)
`index.html` satır 11940–13289

```js
const WARMUP = { id: 'warmup', type: 'review', warm: true, tr: 'Isınma', icon: '☀️', lines: [] };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const warmupReady = () => Object.keys(knowRec()).filter(k => WORD[k]).length >= 6 && S.warm !== today();
function viewStop(i){
  const warm = i === 'warmup', unit = i === 'unit';
  const stop = warm ? WARMUP : unit ? UNITSTOP : PATH[i];
  if (!stop || (!warm && !unit && stopLocked(i)) || (unit && !unitOf())){ go('home'); return; }
  if (warm && !warmupReady() && Object.keys(knowRec()).length < 3){ go('home'); return; }
  lastGroup = (warm || unit) ? null : GROUPS[stop.g].id;
  lastUnit = unit;
  if (stop.type === 'story'){ go('story'); return; }
  if (stop.type === 'market'){ go('market'); return; }
  const T = makeTask();
  cleanup = T.end;
  let words = stop.lines.map(l => WORD[l[0]]).filter((w, k, a) => a.indexOf(w) === k);
  if (warm) words = reviewWords(5, []);                     // en zayıf ve en uzun süredir sorulmamış 5 kelime (bütün konulardan)
  else if (unit) words = unitWords(6);                      // okuldaki temanın 6 kelimesi
  else if (stop.type === 'review'){
    // En zayıf 6 kelime; hiç kayıt yoksa önceki durakların kelimeleri.
    const K = knowRec(), keys = PATH.filter(st => st.g === stop.g && st.type === 'learn').reduce((a, st) => a.concat((st.lines || []).map(l => l[0])), []).filter((k, n, a) => a.indexOf(k) === n);
    words = keys.map(k => ({ k, s: K[k] ? (Number(K[k].s) || 0) : 2.5, r: Math.random() })).sort((x, y) => x.s - y.s || x.r - y.r).slice(0, 6).map(x => WORD[x.k]);
  }
  const lineOf = w => stop.lines.find(l => l[0] === w.key)[1];
  preloadPacks(words.concat((stop.qa || []).reduce((a, r) => a.concat(r.show || [], r.opts || []), []).map(k => WORD[k])).map(w => w.cat && w.cat.id).filter(Boolean));
  if (NUM_TYPES.test(stop.type) || NEWNUM(stop)) preloadPacks(['numbers']);
  if (is79(stop) || words.some(w => w && w.cat && w.cat.r79)) preloadPacks(['r79', 'r79b', 'r79c']);
  if (NEW46(stop)) preloadPacks([NEW3(stop) ? 'more3' : 'more']);
  let phase = 0;
  const slotsHTML = (cur, total) => `<div class="slots${total > 5 ? ' many' : ''}">${Array.from({ length: total }, (_, k) => `<span class="slot${k < cur ? ' full' : ''}${k === cur ? ' now' : ''}">${k < cur ? star() : ''}</span>`).join('')}</div>`;
  const bar = (cur, total) => actBar(slotsHTML(cur, total));
  function frame(barHTML){
    T.clearStep();
    app.innerHTML = `<div class="act" id="act">${barHTML}<div class="act-body" id="sb" tabindex="-1"></div></div>`;
    T.guard(500); T.checkPic();
    try { $('#sb').focus({ preventScroll: true }); } catch (e) {}
    return $('#sb');
  }
  const word = w => `<b lang="en">${A(say(w)).slice(0, -1)}</b>`;
  const after = (p, fn, ms) => p.then(ok => ok ? null : T.quiet()).then(() => T.whenActive()).then(() => { if (T.alive) T.later(fn, ms || 350); });
  function teach(){
    const w = words[phase], b = frame(bar(phase, words.length));
    const bg = cardBg(w);
    // Sayı kartı: rakam + o kadar parmak + o kadar nesne ("It's number three. Three apples!").
    // 10'dan büyük sayı: rakam (onlar mavi, birler turuncu) + onluk çerçeveler; kalıp cümle "Ten and three make thirteen!"
    const big = w.num > 10, nObj = w.num ? (big ? tensLine(w.num) : numObjLine(w.num)) : '';
    const numCard = () => big ? `<span class="numcard tencard"><span class="nc-top">${digitPV(w.num)}</span>${tensHTML(w.num, { cls: 'tc-frames' })}</span>` : `<span class="numcard"><span class="nc-top"><span class="digit" style="--d:${DIGIT_COLORS[(w.num - 1) % DIGIT_COLORS.length]}">${w.num}</span>${handsHTML(w.num)}</span><span class="nc-objs n${w.num}">${Array.from({ length: w.num }, (_, k) => `<span style="--k:${k}">${pic(WORD[NUM_OBJ[w.num]], true)}</span>`).join('')}</span></span>`;
    b.innerHTML = tellHTML() + `<div class="act-main"><div class="teach${w.num ? ' num' : ''}${big ? ' tens2' : ''}"><button class="teach-pic${bg ? ' scened' : ''}" data-act="teachhear" aria-label="${say(w)}: tekrar dinle">${bg ? SCENES[bg]() : ''}${w.num ? numCard() : pic(w)}</button>
      <span class="teach-word" lang="en">${say(w)}</span>${S.settings.showTr ? `<span class="teach-tr">${w.tr}</span>` : ''}<span class="teach-line" lang="en">${lineOf(w)}${nObj ? ` <b>${nObj}</b>` : ''}</span></div></div>` + goRow('Devam', true);
    T.bubble(word(w));
    const segs = [['en', phase === 0 ? vary('first', V_FIRST) : vary('next', V_NEXT)], ['en', A(say(w))], ['en', vary('sayit', V_SAYIT)], ['pause', 1500], ['en', A(say(w))], ['en', lineOf(w)]].concat(nObj ? [['en', nObj]] : []);
    let shown = false;
    const showNext = () => { const n = $('.next-btn', b); if (!n || shown) return; shown = true; n.hidden = false; T.demo = () => pointHand(n); T.picDemo(); };
    T.talk(segs).then(showNext); T.later(showNext, 9000);
    T.later(() => sfx.of(w.key), 250);
    viewActs.teachhear = el => { retrigger(el, 'bounce'); if (!sfx.of(w.key)) sfx.tap(); if (!T.speaking) T.later(() => T.say([['en', A(say(w))], ['en', lineOf(w)]].concat(nObj ? [['en', nObj]] : [])), SOUND_OF[w.key] ? 450 : 0); };
    viewActs.next = () => { if (!T.ready()) return; sfx.tap(); phase++; if (phase < words.length) teach(); else quiz(); };
    T.setIdle([() => { T.talk([['en', 'Tap the green button!']], segs); const n = $('.next-btn', b); if (n) retrigger(n, 'hop'); }]);
  }
  function quiz(){
    // 4 dinle-dokun + akıllı tekrardan 2 eski kelime + durağın ek oyunu (evet/hayır, kutuya koy ya da eşleştirme)
    const isRev = stop.type === 'review';
    const rev = isRev ? [] : reviewWords(2, words.map(w => w.key));
    // Tekrar durağında kelimenin kendi durağındaki kalıp cümle de kullanılır.
    const ownLine = w => { for (const st of PATH){ const l = (st.lines || []).find(x => x[0] === w.key); if (l && st.type === 'learn') return l[1]; } return null; };
    const rounds = shuffle(words.map((w, k) => ({ kind: 'tap', w, line: k % 2 === 1 }))).concat(rev.map(w => ({ kind: 'tap', w, line: false })));
    if (stop.extra === 'drag') shuffle(words).slice(0, 3).forEach((w, k) => rounds.push({ kind: stop.extra, w, line: true, truth: k !== 1 }));
    const total = rounds.length + (stop.extra === 'match' ? 1 : 0);
    let r = 0, kinds = {};
    function round(){
      if (r >= rounds.length){ if (stop.extra === 'match') match(total); else finish(); return; }
      const q = rounds[r], target = q.w, firstOfKind = !kinds[q.kind]; kinds[q.kind] = 1;
      const own = stop.lines.find(l => l[0] === target.key) || (isRev && ownLine(target) ? [target.key, ownLine(target)] : null);
      const b = frame(bar(r, total));
      let miss = 0, done = false;
      const tried = {};
      const ok = (el, praiseSegs) => {
        done = true; sfx.good(); confettiAt(el, 26); cheerNini();
        know(target.key, miss === 0); r++;
        after(T.talk(praiseSegs), round);
      };
      const pool = shuffle(words.concat(rev).filter(w => w !== target)).slice(0, 2);
      const opts = shuffle([target].concat(pool));
      const prompt = [['en', (q.line && own) ? own[1] : askText(target.cat, target)]];
      const tEl = () => $(`#field [data-key="${CSS.escape(target.key)}"]`);
      const wrong = (el, w) => {
        sfx.hmm(); retrigger(el, 'soft');
        if (tried[w.key]){ if (!T.speaking) T.say([['en', A(say(w))]]); return; }
        tried[w.key] = 1; miss++;
        if (miss === 1 && !T.pic) T.talkSoon([['en', thatName(w)]].concat(prompt), prompt);
        else { glow(tEl()); T.talkSoon([['en', vary('hint', V_HINT)], ['en', A(say(target))]], prompt); }
      };
      T.bubble(word(target));
      if (q.kind === 'drag'){
        // İstenen resmi kutuya koy: sürükle ya da önce resme, sonra kutuya dokun.
        b.innerHTML = tellHTML() + `<div class="act-main"><div class="field" id="field" data-kind="drag" data-want="${target.key}">${opts.map(w => itemBtn(w)).join('')}</div></div>
          <div class="basket-row"><button class="dropbox" data-drop id="dropbox" aria-label="Kutu">${BOX_SVG}</button></div>`;
        T.talk((firstOfKind ? [['en', 'Put it in the box!']] : []).concat(prompt), prompt);
        T.demo = () => demoRow($('#field'), $('#dropbox'));
        T.picDemo();
        T.placer = makePlacer(b, {
          target: $('#dropbox'), locked: () => done || !T.ready(),
          onSelect: el => { sfx.tap(); if (!T.speaking) T.say([['en', A(say(WORD[el.dataset.key]))]]); },
          onSelectIdle: el => { demoMove(el, $('#dropbox')); T.talk([['en', 'Now tap the box!']], prompt); },
          onEmptyTarget: () => { hopSeq($('#field')); T.talk([['en', 'Tap a picture first!']].concat(prompt), prompt); },
          onPlace: (el, from) => {
            const w = WORD[el.dataset.key];
            if (w !== target){ wrong(el, w); return false; }
            el.classList.add('gone'); T.fly(from, $('#dropbox'), w, null);
            ok($('#dropbox'), [['en', A(say(w))], ['en', praise()]]);
            return true;
          }
        });
        T.setIdle([() => { T.talk(prompt); demoRow($('#field'), $('#dropbox')); }, () => glow(tEl())]);
        return;
      }
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="field quiz" id="field" data-kind="tap" data-want="${target.key}">${opts.map(w => `<button class="item big" data-act="pickw" data-key="${w.key}"><span class="ipic" aria-hidden="true">${pic(w)}</span><span class="sr-only" lang="en">${say(w)}</span></button>`).join('')}</div></div>` + emptyRow;
      T.talk((r === 0 ? [['en', isRev ? "Let's remember!" : "Let's play!"], ['en', 'Listen and tap!']] : []).concat(prompt), prompt);
      T.demo = () => hopSeq($('#field'));
      viewActs.pickw = el => {
        if (done || !T.ready()) return;
        const w = WORD[el.dataset.key];
        if (w === target){ el.classList.add('chosen'); ok(el, [['en', A(say(w))], ['en', praise()]]); } else wrong(el, w);
      };
      T.setIdle([() => { T.talk(prompt); hopSeq($('#field')); }, () => glow(tEl())]);
    }
    round();
  }
  // Eşleştirme: 3 çift kart; her açılan kartın adı söylenir. Hamle sayısı ve ceza yok.
  function match(total){
    const picks = shuffle(words).slice(0, 3), deck = shuffle(picks.concat(picks));
    const b = frame(bar(total - 1, total));
    b.innerHTML = tellHTML() + `<div class="act-main"><div class="memory stop-match" id="field" data-kind="match" style="--cat:var(--c-violet)">${deck.map((w, k) => `<button class="mcard" data-act="mflip" data-i="${k}" data-key="${w.key}" aria-label="Kart ${k + 1}"><span class="mc-inner"><span class="mc-back"></span><span class="mc-front">${pic(w, true)}<small lang="en">${say(w)}</small></span></span></button>`).join('')}</div></div>` + emptyRow;
    T.bubble('<b lang="en">Find the pairs!</b>');
    const prompt = [['en', 'Find the pairs!']];
    T.talk(prompt);
    T.demo = () => hopSeq($('#field'));
    let open = [], matched = 0, lock = false;
    viewActs.mflip = el => {
      if (lock || !T.ready() || el.classList.contains('open') || el.classList.contains('done')) return;
      const w = deck[+el.dataset.i];
      el.classList.add('open'); sfx.flip(); T.say([['en', A(say(w))]]);
      open.push(el);
      if (open.length < 2) return;
      const [a, c] = open; open = [];
      if (deck[+a.dataset.i] === deck[+c.dataset.i]){
        lock = true;
        T.later(() => {
          a.classList.add('done'); c.classList.add('done'); sfx.good(); confettiAt(c, 20); matched++; lock = false;
          if (matched === picks.length) T.later(finish, 900);
        }, 500);
      } else { lock = true; T.later(() => { a.classList.remove('open'); c.classList.remove('open'); lock = false; }, 1200); }
    };
    T.setIdle([() => { T.talk(prompt); hopSeq($('#field')); }]);
  }
  function chant(){
    const b = frame(bar(0, 2));
    // 10'dan büyük sayı tekerlemesi: resim yalnızca rakam; satırın üçüncü öğesi "kök" rakamsa 4 → 14 diye gösterilir.
    const numChant = words.every(w => w.num > 10);
    const cpic = (w, k) => { const st = stop.lines[k][2]; return st ? `<span class="chstem">${digitPV(st)}<span class="chs-arr" aria-hidden="true">→</span>${digitPV(w.num)}</span>` : pic(w, w.num > 10); };
    b.innerHTML = tellHTML() + `<div class="act-main"><div class="chant${numChant ? ' num' : ''}" id="chant">${words.map((w, k) => `<button class="chant-row" data-act="chanttap" data-k="${k}"><span class="chant-pic">${cpic(w, k)}</span><span class="chant-text" lang="en">${stop.lines[k][1]}</span></button>`).join('')}</div></div>` + emptyRow;
    T.bubble(`<b lang="en">${stop.title}</b>`);
    let pass = 0, playing = false, beatT = 0;
    const rows = () => $$('#chant .chant-row');
    // Ritim + melodi: her satırın kendi dört notalık ezgisi vardır (do majör); sözler ritmin üstüne söylenir.
    const TUNE = [[523.25, 659.25, 783.99, 659.25], [587.33, 698.46, 880, 698.46], [659.25, 783.99, 1046.5, 783.99], [783.99, 659.25, 587.33, 523.25]];
    let tuneRow = 0;
    const beat = on => { clearInterval(beatT); if (on){ let n = 0; beatT = setInterval(() => { if (!T.alive){ clearInterval(beatT); return; } sfx.beat(n % 2 === 0); sfx.note(TUNE[tuneRow % TUNE.length][n % 4], n % 4 === 0); n++; }, 430); T.timers.push(beatT); } };
    async function play(){
      const tok = T.step, live = () => T.alive && tok === T.step;
      playing = true;
      if (pass === 0) sfx.jingle();
      await T.beat([['en', pass === 0 ? "Let's chant!" : 'Now you! Tap the pictures!']], 300);
      if (!live()) return;
      beat(true);
      for (let k = 0; k < rows().length; k++){
        if (!live()) return;
        const row = rows()[k]; row.classList.add('on'); retrigger(row, 'bounce'); tuneRow = k; fx.notes(row, 2);
        await T.beat([['en', stop.lines[k][1]]], 500);
        row.classList.remove('on');
      }
      beat(false); playing = false;
      if (!live()) return;
      pass++;
      const mid = $('.act-mid'); if (mid) mid.innerHTML = slotsHTML(pass, 2);
      if (pass < 2){ T.later(play, 500); return; }
      words.forEach(w => know(w.key, true));
      finish();
    }
    viewActs.chanttap = el => {
      sfx.pop(); retrigger(el, 'bounce'); confettiAt(el, 6);
      if (!playing && !T.speaking) T.say([['en', stop.lines[+el.dataset.k][1]]]);
    };
    T.line = [['en', "Let's chant!"]];
    play();
  }
  // Soru-cevap durağı: önce Nini soruyu sorup kendisi cevaplar (model), sonra çocuk cevaplar.
  function qa(){
    const R = stop.qa, total = R.length, kinds = {};
    // Harf sorularında seçenekler yalnızca harfi gösterir (yanındaki resim cevabı ele vermesin).
    const optPic = w => w.letter && /^q_letter/.test(stop.id) ? pic(Object.assign({}, w, { b: '' })) : pic(w);
    // 10'dan fazla nesne: tek tek değil, onluk çerçevelerin içinde gösterilir (bir dolu onluk + birkaç birlik).
    const showHTML = (key, n) => key && (n || 1) > 10 ? `<div class="qa-show tf-show" data-n="${n}">${tensHTML(n, { obj: key })}</div>` : key ? `<div class="qa-show${(n || 1) > 1 ? ' many' : ''}${(n || 1) > 6 ? ' lots' : ''}" data-n="${n || 1}">${Array.from({ length: n || 1 }, () => `<span class="qa-pic">${pic(WORD[key])}</span>`).join('')}</div>` : '';
    let r = 0;
    function model(){
      const m = stop.model, b = frame(bar(0, total));
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="teach qa-model">${showHTML(m.show, m.n)}<span class="teach-line" lang="en">${m.q}</span><span class="teach-word" lang="en">${m.ans}</span></div></div>` + goRow('Devam', true);
      T.bubble(`<b lang="en">${m.q}</b>`);
      const segs = [['en', 'Listen!'], ['en', m.q], ['pause', 900], ['en', m.ans], ['pause', 500], ['en', m.q], ['pause', 900], ['en', m.ans], ['en', 'Now you!']];
      let shown = false;
      const showNext = () => { const n = $('.next-btn', b); if (!n || shown) return; shown = true; n.hidden = false; T.demo = () => pointHand(n); T.picDemo(); };
      T.talk(segs).then(showNext); T.later(showNext, 12000);
      viewActs.next = () => { if (!T.ready()) return; sfx.tap(); round(); };
      T.setIdle([() => { T.talk([['en', 'Tap the green button!']], segs); const n = $('.next-btn', b); if (n) retrigger(n, 'hop'); }]);
    }
    function round(){
      if (r >= total){ finish(); return; }
      const q = R[r], target = WORD[q.a], kind = 'tap', firstOfKind = !kinds[kind]; kinds[kind] = 1;
      const b = frame(bar(r, total)), prompt = [['en', q.q]];
      let miss = 0, done = false;
      const tried = {};
      const ok = (el, segs) => { done = true; sfx.good(); confettiAt(el, 26); cheerNini(); know(target.key, miss === 0); r++; after(T.talk(segs), round); };
      T.bubble(`<b lang="en">${q.q}</b>`);
      const opts = shuffle(q.opts.map(k => WORD[k]));
      const tEl = () => $(`#field [data-key="${CSS.escape(target.key)}"]`);
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="qa-wrap">${showHTML(q.show, q.n)}<div class="field quiz" id="field" data-kind="tap" data-want="${target.key}">${opts.map(w => `<button class="item big" data-act="pickw" data-key="${w.key}"><span class="ipic" aria-hidden="true">${q.show && w.num > 10 ? pic(w, true) : optPic(w)}</span><span class="sr-only" lang="en">${say(w)}</span></button>`).join('')}</div></div></div>` + emptyRow;
      T.bubble(`<b lang="en">${q.q}</b>`);
      T.talk((firstOfKind ? [['en', 'Listen and tap!']] : []).concat(prompt), prompt);
      T.demo = () => hopSeq($('#field'));
      viewActs.pickw = el => {
        if (done || !T.ready()) return;
        const w = WORD[el.dataset.key];
        if (w === target){ el.classList.add('chosen'); ok(el, [['en', q.ans]]); return; }
        sfx.hmm(); retrigger(el, 'soft');
        if (tried[w.key]){ if (!T.speaking) T.say([['en', A(say(w))]]); return; }
        tried[w.key] = 1; miss++;
        if (miss === 1 && !T.pic) T.talkSoon([['en', A(say(w))]].concat(prompt), prompt);
        else { glow(tEl()); T.talkSoon([['en', q.ans]], prompt); }
      };
      T.setIdle([() => { T.talk(prompt); hopSeq($('#field')); }, () => glow(tEl())]);
    }
    model();
  }
  // "Nini says" durağı
  function says(){
    const items = stop.items.map(it => ({ w: WORD[it[0]], cmd: it[1], plain: A(it[1].slice(0, -1)) })), total = items.length;
    let r = 0;
    function intro(){
      const b = frame(bar(0, total));
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="stage tale-stage">${ORB}<span class="tale-ico emo">${stop.icon}</span></div></div>` + goRow('Başla');
      T.bubble('<b lang="en">Nini says</b>');
      const go = [['en', 'Tap the green button!']];
      T.talk([['en', "Let's play Nini says!"], ['en', 'Nini says: jump! Then you jump!']].concat(stop.tricks.length ? [['en', 'No Nini says? Tap the hand!']] : [], go));
      T.demo = () => pointHand($('.next-btn'));
      viewActs.next = () => { if (!T.ready()) return; sfx.tap(); round(); };
      T.setIdle([() => { T.talk(go); const n = $('.next-btn'); if (n) retrigger(n, 'hop'); }]);
    }
    function round(){
      if (r >= total){ finish(); return; }
      const q = items[r], target = q.w, trick = stop.tricks.indexOf(r) > -1;
      const said = trick ? q.plain : 'Nini says: ' + q.cmd, prompt = [['en', said]];
      const opts = shuffle([q].concat(shuffle(items.filter(x => x !== q)).slice(0, 2)));
      const b = frame(bar(r, total));
      let miss = 0, done = false;
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="field quiz" id="field" data-kind="says" data-want="${target.key}" data-answer="${trick ? 'freeze' : 'act'}">${opts.map(o => `<button class="item big" data-act="pickw" data-key="${o.w.key}"><span class="ipic" aria-hidden="true">${pic(o.w)}</span><span class="sr-only" lang="en">${say(o.w)}</span></button>`).join('')}</div></div>
        ${stop.tricks.length ? `<div class="go-row yn-row"><button class="yn-btn freeze" data-act="freeze" aria-label="Nini demedi: kıpırdama"><span class="emo">✋</span></button></div>` : emptyRow}`;
      T.bubble(`<b lang="en">${said}</b>`);
      T.talk(prompt, prompt);
      const tEl = () => trick ? $('.yn-btn.freeze') : $(`#field [data-key="${CSS.escape(target.key)}"]`);
      const ok = (el, segs) => { done = true; sfx.good(); confettiAt(el, 26); cheerNini(); know(target.key, miss === 0); r++; after(T.talk(segs), round); };
      const hint = segs => { miss++; if (miss >= 2) glow(tEl()); T.talkSoon(segs, prompt); };
      viewActs.pickw = el => {
        if (done || !T.ready()) return;
        const o = items.find(x => x.w.key === el.dataset.key);
        if (trick){ sfx.hmm(); retrigger(el, 'soft'); hint([['en', "Nini didn't say!"], ['en', 'Tap the hand!']]); if (miss === 1) pointHand($('.yn-btn.freeze')); return; }
        if (o === q){ el.classList.add('chosen'); ok(el, [['en', q.plain], ['en', 'Now you!'], ['pause', 1500], ['en', praise()]]); return; }
        sfx.hmm(); retrigger(el, 'soft'); hint([['en', o.plain]].concat(prompt));
      };
      viewActs.freeze = el => {
        if (done || !T.ready()) return;
        if (trick){ el.classList.add('chosen'); ok(el, [['en', "Nini didn't say!"], ['en', praise()]]); return; }
        sfx.hmm(); retrigger(el, 'soft'); hint(prompt);
      };
      T.demo = () => hopSeq($('#field'));
      T.setIdle([() => { T.talk(prompt); hopSeq($('#field')); }, () => glow(tEl())]);
    }
    intro();
  }
  // Tekrarlı resimli kitap
  function book(){
    const P = stop.pages, N = P.length;
    const picsHTML = pg => { const n = pg.n || 1, cnt = (pg.e || []).length + (pg.w || []).length * n;
      const bg = pg.bg != null ? pg.bg : SB_BOOKBG[stop.id];
      return `<span class="qa-show${cnt > 1 ? ' many' : ''}${bg ? ' book-scene' : ''}">${bg ? SCENES[bg]() : ''}${(pg.e || []).map(e => { const m = e.split('>'); return `<span class="qa-pic">${m[1] ? `<span class="prep p-in bk-in"><span class="emo pc">${m[1]}</span><span class="emo pb">${m[0]}</span></span>` : `<span class="emo">${e}</span>`}</span>`; }).join('')}${(pg.w || []).map(k => Array.from({ length: n }, () => `<span class="qa-pic">${pic(WORD[k])}</span>`).join('')).join('')}</span>`; };
    function cover(){
      const b = frame(bar(0, N));
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="teach qa-model book-cover"><span class="teach-pic"><span class="emo">${stop.icon}</span></span><span class="teach-word" lang="en">${stop.title}</span></div></div>` + goRow('Başla');
      T.bubble(`<b lang="en">${stop.title}</b>`);
      const go = [['en', 'Tap the green button!']];
      T.talk([['en', "Let's read!"], ['en', stop.title]].concat(go));
      T.demo = () => pointHand($('.next-btn'));
      viewActs.next = () => { if (!T.ready()) return; sfx.tap(); page(0); };
      T.setIdle([() => { T.talk(go); const n = $('.next-btn'); if (n) retrigger(n, 'hop'); }]);
    }
    function page(n){
      const pg = P[n], b = frame(bar(n, N)), segs = pg.lines.map(l => ['en', l]);
      b.innerHTML = tellHTML() + `<div class="act-main"><button class="teach qa-model book-page" data-act="teachhear" data-p="${n}" aria-label="Sayfayı tekrar dinle">${picsHTML(pg)}${pg.lines.map(l => `<span class="teach-line" lang="en">${l}</span>`).join('')}</button></div>` + goRow('Devam', true);
      T.bubble(`<b lang="en">${pg.lines[pg.lines.length - 1]}</b>`);
      let shown = false;
      const showNext = () => { const x = $('.next-btn', b); if (!x || shown) return; shown = true; x.hidden = false; T.demo = () => pointHand(x); T.picDemo(); };
      T.talk(segs.concat([['pause', 700]]), segs).then(showNext); T.later(showNext, 9000);
      viewActs.teachhear = el => { retrigger(el, 'bounce'); sfx.tap(); if (!T.speaking) T.say(segs); };
      viewActs.next = () => { if (!T.ready()) return; sfx.flip(); if (n + 1 < N) page(n + 1); else end(); };
      T.setIdle([() => { T.talk([['en', 'Tap the green button!']], segs); const x = $('.next-btn', b); if (x) retrigger(x, 'hop'); }]);
    }
    function end(){
      stop.lines.forEach(l => know(l[0], true));
      const b = frame(bar(N, N));
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="teach qa-model book-cover"><span class="teach-pic"><span class="emo">${stop.icon}</span></span><span class="teach-word" lang="en">The end!</span></div></div>` + emptyRow;
      T.bubble('<b lang="en">The end!</b>');
      sfx.win();
      after(T.talk([['en', 'The end!']]), finish, 500);
      T.later(finish, 8000);
    }
    cover();
  }
  // Sınıflandırma: tek tek gelen resim iki kutudan doğru olana konur.
  function sortGame(){
    const R = stop.items, total = R.length;
    let r = 0;
    function round(){
      if (r >= total){ finish(); return; }
      const [key, bin, line] = R[r], w = WORD[key], b = frame(bar(r, total));
      let miss = 0, done = false;
      const prompt = [['en', A(say(w))], ['en', stop.ask]];
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="sort" id="field" data-kind="sort" data-want="${bin}" data-key="${w.key}">
        <button class="sort-item" id="sortitem" data-act="teachhear" aria-label="${say(w)}">${pic(w)}</button>
        <div class="sort-bins">${stop.bins.map((e, k) => `<button class="sort-bin" data-act="bin" data-b="${k}" aria-label="${k + 1}. kutu">${e.charAt(0) === '<' ? e : e.charAt(0) === '@' ? pic(WORD[e.slice(1)]) : `<span class="emo">${e}</span>`}</button>`).join('')}</div></div></div>` + emptyRow;
      T.bubble(`<b lang="en">${stop.ask}</b>`);
      T.talk((r === 0 ? [['en', "Let's sort!"]] : []).concat(prompt), prompt);
      const right = () => $(`.sort-bin[data-b="${bin}"]`);
      T.demo = () => hopSeq($('.sort-bins'));
      viewActs.teachhear = el => { retrigger(el, 'bounce'); sfx.tap(); if (!T.speaking) T.say(prompt); };
      viewActs.bin = el => {
        if (done || !T.ready()) return;
        if (+el.dataset.b !== bin){ sfx.hmm(); retrigger(el, 'soft'); miss++; if (miss >= 2) glow(right()); T.talkSoon([['en', 'Not here!']].concat(prompt), prompt); return; }
        done = true; sfx.good(); el.classList.add('chosen');
        const it = $('#sortitem'); T.fly(it.getBoundingClientRect(), el, w, null); it.classList.add('gone');
        confettiAt(el, 22); cheerNini(); know(w.key, miss === 0); r++;
        after(T.talk([['en', line]]), round);
      };
      T.setIdle([() => { T.talk(prompt); hopSeq($('.sort-bins')); }, () => glow(right())]);
    }
    round();
  }
  // Sayarak alışveriş: istenen sayıda ürün sepete konur; her üründe Nini sayar.
  function countGame(){
    const R = stop.items, total = R.length, NUMW = ['One!', 'Two!', 'Three!', 'Four!', 'Five!', 'Six!'];
    const pool = PATH.filter(st => st.type === 'count').reduce((a, st) => a.concat(st.items.map(it => it[0])), []).filter((k, i, a) => a.indexOf(k) === i);
    let r = 0;
    function round(){
      if (r >= total){ finish(); return; }
      const [key, n, ask, res] = R[r], w = WORD[key], b = frame(bar(r, total));
      const others = shuffle(pool.filter(k => k !== key)).slice(0, 2).map(k => WORD[k]);
      const items = shuffle(Array.from({ length: 6 }, () => w).concat(others));
      let have = 0, miss = 0, done = false;
      const prompt = [['en', ask]];
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="field four count" id="field" data-kind="count" data-want="${w.key}" data-n="${n}" data-have="0">${items.map(x => `<button class="item" data-act="cnt" data-key="${x.key}"><span class="ipic" aria-hidden="true">${pic(x)}</span><span class="sr-only" lang="en">${say(x)}</span></button>`).join('')}</div></div>
        <div class="basket-row"><span class="count-box" id="dropbox"><span class="emo" aria-hidden="true">🧺</span><span class="count-in" id="count-in"></span><b class="count-num" id="count-num" aria-live="polite"></b></span></div>`;
      T.bubble(`<b lang="en">${ask}</b>`);
      T.talk((r === 0 ? [['en', "Let's count!"]] : []).concat(prompt), prompt);
      T.demo = () => hopSeq($('#field'));
      const tEl = () => $(`#field .item[data-key="${CSS.escape(w.key)}"]:not(.gone)`);
      viewActs.cnt = el => {
        if (done || el.classList.contains('gone')) return;
        const x = WORD[el.dataset.key];
        if (x !== w){ sfx.hmm(); retrigger(el, 'soft'); miss++; if (miss >= 2) glow(tEl()); T.talkSoon([['en', A(say(x))]].concat(prompt), prompt); return; }
        have++; el.classList.add('gone'); sfx.pop();
        T.fly(el.getBoundingClientRect(), $('#dropbox'), w, $('#count-in'));
        $('#field').dataset.have = have; $('#count-num').textContent = have; retrigger($('#count-num'), 'bump');
        if (have < n){ T.say([['en', NUMW[have - 1]]]); return; }
        done = true; sfx.good(); confettiAt($('#dropbox'), 24); cheerNini(); know(w.key, miss === 0); r++;
        after(T.talk([['en', NUMW[have - 1]], ['en', res], ['en', 'Thank you!']]), round, 500);
      };
      T.setIdle([() => { T.talk(prompt); hopSeq($('#field')); }, () => glow(tEl())]);
    }
    round();
  }
  // ================= Sonradan eklenen oyunlar =================
  // Birden çok bırakma yeri olan sahne: makePlacer tek hedef bilir; hedef bütün alan olur, bırakılan yer şuradan bulunur:
  // dokunuşta dokunulan yer (yakalama aşamasında kaydedilir), sürüklemede hayaletin ortasına en yakın yer.
  function zonePlacer(root, area, zoneSel, o){
    let tapped = null;
    area.addEventListener('click', e => { tapped = e.target.closest(zoneSel); setTimeout(() => { tapped = null; }, 0); }, true);
    const zoneAt = r => {
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let best = null, bd = 1e9;
      $$(zoneSel, area).forEach(z => { const q = z.getBoundingClientRect(), d = Math.hypot(q.left + q.width / 2 - cx, q.top + q.height / 2 - cy);
        if (d < bd && d < Math.max(q.width, q.height) * 1.1) { bd = d; best = z; } });
      return best;
    };
    const P = makePlacer(root, { target: area, locked: o.locked, onSelect: o.onSelect, onEmptyTarget: o.onEmptyTarget,
      onPlace: (el, from) => { const z = tapped || zoneAt(from); if (!z){ if (o.onMiss) o.onMiss(el); return false; } return o.onPlace(el, z, from); } });
    return P;
  }
  // Gölge eşleştirme / Kime lazım?
  function shadowGame(){
    const R = stop.rounds, pair = stop.pair, total = R.reduce((n, r) => n + r.length, 0);
    let r = 0, got = 0;
    function round(){
      if (r >= R.length){ finish(); return; }
      const set = R[r], b = frame(bar(got, total));
      const items = shuffle(set.map((it, k) => k)), spots = shuffle(set.map((it, k) => k));
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="shw" id="field" data-kind="${pair ? 'pair' : 'shadow'}">
        <div class="shw-row" id="shw-items">${items.map(k => { const w = WORD[set[k][0]]; return `<button class="item" data-item data-k="${k}" data-key="${w.key}" data-name="${say(w)}" aria-pressed="false"><span class="ipic" aria-hidden="true">${pic(w)}</span><span class="sr-only" lang="en">${say(w)}</span></button>`; }).join('')}</div>
        <div class="shw-row shw-shadows" id="shw-spots" data-drop aria-label="${pair ? 'Kişiler' : 'Gölgeler'}">${spots.map(k => { const t = WORD[pair ? set[k][1] : set[k][0]];
          return `<button class="shd${pair ? ' person' : ''}" data-spot="${k}" aria-label="${pair ? say(t) : 'gölge'}">${pic(t)}</button>`; }).join('')}</div></div></div>` + emptyRow;
      const intro = pair ? 'Who needs it?' : 'Find the shadow!';
      T.bubble(`<b lang="en">${intro}</b>`);
      T.talk([['en', intro]], [['en', intro]]);
      let left = set.length, miss = {};
      const spotOf = k => $(`#shw-spots [data-spot="${k}"]`);
      const selK = () => { const s = T.placer && T.placer.selected; return s ? +s.dataset.k : -1; };
      T.demo = () => demoRow($('#shw-items'), $('#shw-spots'));
      T.picDemo();
      T.placer = zonePlacer(b, $('#shw-spots'), '.shd', {
        locked: () => !T.ready() || left === 0,
        onSelect: el => { sfx.tap(); const w = WORD[el.dataset.key]; if (!T.speaking) T.say([['en', A(say(w))]].concat(pair ? [['en', 'Who needs it?']] : [])); },
        onEmptyTarget: () => { if (!T.speaking) T.say([['en', 'Tap a picture first!']]); hopSeq($('#shw-items')); },
        onPlace: (el, z) => {
          const k = +el.dataset.k, at = +z.dataset.spot;
          if (z.classList.contains('lit')) return false;
          if (at !== k){
            sfx.hmm(); retrigger(z, 'soft'); miss[k] = (miss[k] || 0) + 1;
            const said = pair ? [['en', A(say(WORD[set[at][1]]))], ['en', 'Try again!']] : [['en', 'Not here!']];
            T.talkSoon(said.concat([['en', A(say(WORD[set[k][0]]))]]), [['en', intro]]);
            if (miss[k] >= 2) glow(spotOf(k));
            T.later(() => { if (T.placer && !el.disabled) T.placer.preselect(el); }, 50);
            return false;
          }
          const w = WORD[set[k][0]], from = el.getBoundingClientRect();
          el.disabled = true; el.classList.add('gone'); z.classList.remove('hint-glow');
          const a = flyInto(from, z, pic(w), () => { if (!T.alive) return; z.classList.add('lit'); if (pair) z.insertAdjacentHTML('beforeend', `<span class="shd-got">${pic(w)}</span>`); });
          if (a) T.anims.push(a);
          sfx.good(); confettiAt(z, 18); cheerNini();
          know(pair ? set[k][1] : set[k][0], !miss[k]); left--; got++;
          const sl = $$('.slots .slot')[got - 1]; if (sl){ sl.classList.add('full'); sl.innerHTML = star(); }
          const line = [['en', set[k][pair ? 2 : 1]]];
          if (left === 0){ r++; $('#field').dataset.busy = '1'; after(T.talk(line.concat([['en', praise()]])), round, 500); }
          else T.talk(line, [['en', intro]]);
          return true;
        }
      });
      T.setIdle([() => { T.talk([['en', intro]]); hopSeq($('#shw-items')); }, () => { const k = selK(); glow(k > -1 ? spotOf(k) : $('#shw-items .item:not(.gone)')); }]);
    }
    round();
  }
  // Nerede saklandı?
  function hideGame(){
    const R = stop.rounds, total = R.length, skin = stop.skin;
    let r = 0;
    function round(){
      if (r >= total){ finish(); return; }
      const q = R[r], w = WORD[q.k], b = frame(bar(r, total));
      let miss = 0, done = false;
      const ok = el => { done = true; $('#field').dataset.busy = '1'; sfx.good(); confettiAt(el, 24); cheerNini(); know(PREP_KEY[q.p], miss === 0); r++; after(T.talk([['en', q.line], ['en', praise()]]), round, 400); };
      if (!q.find){
        // Koy: hayvan aşağıda; sahnedeki yere dokunulur ya da hayvan sürüklenir.
        const prompt = [['en', q.cmd]];
        b.innerHTML = tellHTML() + `<div class="act-main" id="hs-main">${hideScene(skin, null, true)}</div>
          <div class="basket-row"><button class="item" id="hs-item" data-item data-key="${w.key}" data-name="${say(w)}" aria-pressed="false"><span class="ipic" aria-hidden="true">${pic(w)}</span><span class="sr-only" lang="en">${say(w)}</span></button></div>`;
        const scene = $('#hs-main .hs'); scene.id = 'field'; scene.dataset.kind = 'hide'; scene.dataset.want = q.p; scene.setAttribute('data-drop', '');
        scene.style.setProperty('--k', scene.getBoundingClientRect().width + 'px');
        T.bubble(`<b lang="en">${q.cmd}</b>`);
        T.talk((r === 0 ? [['en', "Let's play hide and seek!"]] : []).concat(prompt), prompt);
        const item = $('#hs-item'), zone = () => $(`.hs-z[data-zone="${q.p}"]`, scene);
        T.demo = () => demoRow($('.basket-row'), zone());
        T.picDemo();
        T.placer = zonePlacer(b, scene, '.hs-z', {
          locked: () => done || !T.ready(),
          onSelect: () => { sfx.tap(); if (!T.speaking) T.say(prompt); },
          onEmptyTarget: () => { T.placer.preselect(item); },
          onMiss: () => { T.later(() => { if (T.placer && !done) T.placer.preselect(item); }, 50); },
          onPlace: (el, z) => {
            if (z.dataset.zone !== q.p){
              sfx.hmm(); retrigger(z, 'soft'); miss++;
              T.talkSoon([['en', 'Not here!']].concat(prompt), prompt);
              if (miss >= 2) glow(zone());
              T.later(() => { if (T.placer && !done) T.placer.preselect(item); }, 50);
              return false;
            }
            item.classList.add('gone'); item.disabled = true;
            $$('.hs-z', scene).forEach(x => x.remove());
            scene.insertAdjacentHTML('beforeend', `<span class="hs-a p-${q.p} arrive"><span class="emo">${w.e}</span></span>`);
            ok(scene); return true;
          }
        });
        T.later(() => { if (T.placer && !done) T.placer.preselect(item); }, 60);
        T.setIdle([() => { T.talk(prompt); retrigger(item, 'hop'); }, () => glow(zone())]);
        return;
      }
      // Bul: aynı hayvan üç farklı yerde; söylenen resim seçilir.
      const others = shuffle(['in', 'on', 'under', 'next'].filter(x => x !== q.p)).slice(0, 2);
      const opts = shuffle([q.p].concat(others));
      const prompt = [['en', q.line], ['en', 'Find it!']];
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="hs-picks" id="field" data-kind="hidefind" data-want="${q.p}">${opts.map(p => `<button class="hs-pick" data-act="hspick" data-p="${p}" aria-label="${p}">${hideScene(skin, { e: w.e, p }, false)}</button>`).join('')}</div></div>` + emptyRow;
      $$('.hs-pick .hs', b).forEach(x => x.style.setProperty('--k', x.getBoundingClientRect().width + 'px'));
      T.bubble(`<b lang="en">${q.line}</b>`);
      T.talk((r === 0 ? [['en', "Let's play hide and seek!"]] : []).concat(prompt), prompt);
      const tried = {}, tEl = () => $(`.hs-pick[data-p="${q.p}"]`, b);
      viewActs.hspick = el => {
        if (done || !T.ready()) return;
        const p = el.dataset.p;
        if (p === q.p){ el.classList.add('chosen'); ok(el); return; }
        sfx.hmm(); retrigger(el, 'soft');
        if (tried[p]) return;
        tried[p] = 1; miss++;
        T.talkSoon([['en', 'Not here!']].concat(prompt), prompt);
        if (miss >= 2) glow(tEl());
      };
      T.demo = () => hopSeq($('#field'));
      T.setIdle([() => { T.talk(prompt); hopSeq($('#field')); }, () => glow(tEl())]);
    }
    round();
  }
  // Havaya göre giyin
  function dressGame(){
    const R = stop.rounds, total = R.reduce((n, x) => n + x.need.length, 0);
    let r = 0, got = 0;
    function round(){
      if (r >= R.length){ finish(); return; }
      const x = R[r], b = frame(bar(got, total));
      const keys = shuffle(x.need.map(n => n[0]).concat(x.opts));
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="dr" id="field" data-kind="dress" data-want="${x.need[0][0]}">
        <div class="sb-plate${x.rain ? ' wx-rain' : ''}" data-bg="${x.bg}"><div class="sb-cam">${SCENES[x.bg]()}</div>
          <button class="dr-nini" id="dr-nini" data-drop aria-label="Nini"><span class="emo">🦉</span></button></div></div></div>
        <div class="basket-row"><div class="dr-items" id="dr-items">${keys.map(k => itemBtn(WORD[k])).join('')}</div></div>`;
      const plate = $('.dr .sb-plate', b); plate.style.setProperty('--k', plate.getBoundingClientRect().width + 'px');
      const wx = [['en', `It's ${x.w}!`]];
      let step = 0, miss = 0, busy = false;
      const want = () => x.need[step][0];
      const prompt = () => step === 0 ? [['en', x.need[0][1]]] : [['en', 'What else does Nini need?']];
      T.bubble(`<b lang="en">It's ${x.w}!</b>`);
      T.talk((r === 0 ? [['en', "Let's dress up!"]] : []).concat(wx, prompt()), wx.concat(prompt()));
      const tEl = () => $(`#dr-items [data-key="${CSS.escape(want())}"]`);
      T.demo = () => demoRow($('#dr-items'), $('#dr-nini'));
      T.picDemo();
      const place = el => {
        if (busy || !T.ready()) return false;
        const w = WORD[el.dataset.key];
        if (w.key !== want()){
          sfx.hmm(); retrigger(el, 'soft');
          // ilk adımda öbür uygun giysi seçildiyse: henüz değil (istenen söylenir); ikinci adımda havaya uymayan: bugün değil
          const fits = x.need.some(n => n[0] === w.key);
          if (!fits) miss++;
          T.talkSoon(fits ? [['en', A(say(w))]].concat(prompt()) : [['en', 'Hmm! Not today!']].concat(wx, prompt()), wx.concat(prompt()));
          if (miss >= 2) glow(tEl());
          return false;
        }
        busy = true; el.disabled = true; el.classList.add('gone'); el.classList.remove('hint-glow');
        const nini = $('#dr-nini'), fld = $('#field'); fld.dataset.busy = '1';
        nini.insertAdjacentHTML('beforeend', `<span class="dr-w at-${DRESS_AT[w.key] || 'body'} arrive"><span class="emo">${w.e}</span></span>`);
        sfx.good(); confettiAt(nini, 20); cheerNini(); know(w.key, miss === 0); got++; miss = 0;
        const sl = $$('.slots .slot')[got - 1]; if (sl){ sl.classList.add('full'); sl.innerHTML = star(); }
        const line = [['en', x.need[step][1]]];
        step++;
        if (step >= x.need.length){ r++; after(T.talk(line.concat([['en', 'Nini is ready!']])), round, 500); }
        else after(T.talk(line.concat(prompt())), () => { busy = false; T.line = wx.concat(prompt()); fld.dataset.want = want(); delete fld.dataset.busy; }, 0);
        return true;
      };
      T.placer = makePlacer(b, { target: $('#dr-nini'), locked: () => busy || !T.ready(),
        onSelect: el => { sfx.tap(); if (!T.speaking) T.say([['en', A(say(WORD[el.dataset.key]))]]); },
        onPlace: el => place(el),
        onEmptyTarget: () => { if (!T.speaking) T.say(wx.concat(prompt())); hopSeq($('#dr-items')); } });
      T.setIdle([() => { T.talk(wx.concat(prompt())); hopSeq($('#dr-items')); }, () => glow(tEl())]);
    }
    round();
  }
  // ================= Sayılar konusunun oyunları =================
  const numPic = n => pic(WORD[NUMK(n)], n > 10);
  // Doğru sayı + ona en yakın iki başka sayı (taken: ekranda zaten görünen sayılar).
  const numOpts = (n, taken) => {
    const lo = n <= 10 ? 1 : Math.floor((n - 1) / 10) * 10 + 1;      // aynı onluk: 1–10, 11–20 ya da 21–30
    const near = Array.from({ length: 10 }, (_, k) => lo + k).filter(x => x !== n && (taken || []).indexOf(x) < 0).sort((x, y) => Math.abs(x - n) - Math.abs(y - n) || x - y).slice(0, 3);
    return shuffle([n].concat(shuffle(near).slice(0, 2)));
  };
  const numRow = (list, wait) => `<div class="go-row num-row${wait ? ' wait' : ''}" id="num-row">${list.map(x => `<button class="item" data-act="npick" data-key="${NUMK(x)}"><span class="ipic" aria-hidden="true">${numPic(x)}</span><span class="sr-only" lang="en">${NUM_EN[x]}</span></button>`).join('')}</div>`;
  // Dokunarak say: her resme bir kez dokunulur, Nini sayar ("One! Two! Three!"); sonra kaç tane olduğu rakamla gösterilir.
  function touchGame(){
    const R = stop.items, total = R.length;
    let r = 0;
    function round(){
      if (r >= total){ finish(); return; }
      const [key, n, ask, res] = R[r], w = WORD[key], target = WORD[NUMK(n)], b = frame(bar(r, total));
      const prompt = [['en', ask]], tried = {};
      let have = 0, miss = 0, phase = 'count', done = false;
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="tc n${n}${TC_GROUND[key] ? ' gr gr-' + TC_GROUND[key] : ''}" id="field" data-kind="touch" data-phase="count" data-n="${n}" data-have="0" data-want="${target.key}">${Array.from({ length: n }, (_, k) => `<button class="tc-item" data-act="tcount" style="--r:${(k * 37 % 13) - 6}deg"><span class="ipic" aria-hidden="true">${pic(w)}</span><b class="tc-n" aria-hidden="true"></b><span class="sr-only" lang="en">${say(w)}</span></button>`).join('')}</div></div>` + numRow(numOpts(n), true);
      T.bubble(`<b lang="en">${ask}</b>`);
      T.talk((r === 0 ? [['en', "Let's count!"], ['en', 'Tap and count!']] : []).concat(prompt), prompt);
      const f = $('#field'), row = $('#num-row');
      const tEl = () => $(`#num-row [data-key="${CSS.escape(target.key)}"]`);
      T.demo = () => hopSeq(phase === 'count' ? f : row);
      viewActs.tcount = el => {
        if (done) return;
        if (el.classList.contains('on')){ retrigger(el, 'soft'); if (!T.speaking) T.say([['en', NUMSAY(+el.dataset.c)]]); return; }
        if (phase !== 'count') return;
        have++; el.classList.add('on'); el.classList.remove('hint-glow'); el.dataset.c = have; $('.tc-n', el).textContent = have; retrigger(el, 'soft'); sfx.pop(); sfx.bar(numNote(have));
        f.dataset.have = have;
        if (have < n){ T.say([['en', NUMSAY(have)]]); return; }
        phase = 'pick'; f.dataset.phase = 'pick'; row.classList.remove('wait');
        T.talk([['en', NUMSAY(n)]].concat(prompt), prompt);
        T.setIdle([() => { T.talk(prompt); hopSeq(row); }, () => glow(tEl())]);
      };
      viewActs.npick = el => {
        if (done || phase !== 'pick' || !T.ready()) return;
        const x = WORD[el.dataset.key];
        if (x !== target){
          sfx.hmm(); retrigger(el, 'soft');
          if (tried[x.key]){ if (!T.speaking) T.say([['en', A(say(x))]]); return; }
          tried[x.key] = 1; miss++; if (miss >= 2) glow(tEl());
          T.talkSoon([['en', A(say(x))]].concat(prompt), prompt); return;
        }
        done = true; el.classList.add('chosen'); sfx.good(); confettiAt(el, 24); cheerNini(); know(target.key, miss === 0); r++;
        after(T.talk([['en', res]]), round, 450);
      };
      T.setIdle([() => { T.talk(prompt); hopSeq(f); }, () => glow($('#field .tc-item:not(.on)'))]);
    }
    round();
  }
  // Sayı treni: vagonlar sırayla sayılır, boş vagona gelen sayı seçilir; tren düdük çalıp gider.
  function trainGame(){
    const R = stop.items, total = R.length;
    let r = 0;
    function round(){
      if (r >= total){ finish(); return; }
      const [seq, gap] = R[r], ans = seq[gap], target = WORD[NUMK(ans)], b = frame(bar(r, total));
      const ask = gap === seq.length - 1 ? 'What comes next?' : 'What is missing?', prompt = [['en', ask]], full = stop.lines[r][1], tried = {};
      let miss = 0, done = false;
      const wagon = (n, k) => k === gap ? `<span class="wagon gap" id="gapw" data-k="${k}"><b class="digit">?</b></span>` : `<span class="wagon" data-k="${k}" style="--d:${DIGIT_COLORS[(n - 1) % 10]}"><b class="digit${n > 10 ? ' pv' : ''}">${numDigits(n)}</b></span>`;
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="train" id="field" data-kind="train" data-want="${target.key}"><div class="tr-set"><span class="tr-loco emo" aria-hidden="true">🚂</span>${seq.map(wagon).join('')}</div><span class="tr-rail" aria-hidden="true"></span></div></div>` + numRow(numOpts(ans, seq));
      T.bubble(`<b lang="en">${ask}</b>`);
      const row = $('#num-row'), tEl = () => $(`#num-row [data-key="${CSS.escape(target.key)}"]`);
      T.demo = () => hopSeq(row);
      T.line = prompt;
      (async () => {
        const tok = T.step, live = () => T.alive && tok === T.step && !done;
        if (r === 0){ await T.beat([['en', 'Look! A number train!']], 300, prompt); if (!live()) return; }
        for (let k = 0; k < seq.length; k++){
          const wg = $(`#field .wagon[data-k="${k}"]`); if (!wg) return;
          retrigger(wg, 'soft');
          if (k === gap){ sfx.hmm(); await wait(700); }
          else { sfx.bar(numNote(seq[k])); await T.beat([['en', NUMSAY(seq[k])]], 420, prompt); }
          if (!live()) return;
        }
        T.talk(prompt, prompt);
      })();
      viewActs.npick = el => {
        if (done || !T.ready()) return;
        const x = WORD[el.dataset.key];
        if (x !== target){
          sfx.hmm(); retrigger(el, 'soft');
          if (tried[x.key]){ if (!T.speaking) T.say([['en', A(say(x))]]); return; }
          tried[x.key] = 1; miss++; if (miss >= 2) glow(tEl());
          T.talkSoon([['en', A(say(x))]].concat(prompt), prompt); return;
        }
        done = true; el.classList.add('chosen'); sfx.good();
        const g = $('#gapw'); g.classList.remove('gap'); g.style.setProperty('--d', DIGIT_COLORS[(ans - 1) % 10]); g.innerHTML = `<b class="digit${ans > 10 ? ' pv' : ''}">${numDigits(ans)}</b>`; retrigger(g, 'soft');
        confettiAt(g, 22); cheerNini(); know(target.key, miss === 0); r++;
        after(T.talk([['en', A(say(target))], ['en', full]]), () => {
          const f = $('#field'); if (f) f.classList.add('go');
          if (!sfx.of('vehicles:train')) sfx.tap();
          T.talk([['en', 'Bye-bye, train!']], prompt); T.later(round, reduced ? 900 : 1600);
        }, 250);
      };
      T.setIdle([() => { T.talk(prompt); hopSeq(row); }, () => glow(tEl())]);
    }
    round();
  }
  // Geri sayım: Nini sayıyı söyler, çocuk o rakama dokunur ("Five! Four! Three! Two! One!"); sonra roket kalkar.
  function rocketGame(){
    const R = stop.items, total = R.length;
    let r = 0;
    function round(){
      if (r >= total){ finish(); return; }
      const from = R[r], b = frame(bar(r, total));
      let cur = from, miss = 0, done = false;
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="rk" id="field" data-kind="rocket" data-from="${from}" data-want="${NUMK(from)}">
        <div class="rk-pad"><span class="rk-ship" id="ship"><span class="emo" aria-hidden="true">🚀</span><i class="rk-fire" aria-hidden="true"></i></span><b class="rk-now digit" id="rk-now" aria-hidden="true"></b></div>
        <div class="rk-tiles n${from}">${shuffle(Array.from({ length: from }, (_, k) => k + 1)).map(x => `<button class="rk-tile" data-act="rk" data-key="${NUMK(x)}" style="--d:${DIGIT_COLORS[(x - 1) % 10]}"><span class="digit" aria-hidden="true">${x}</span><span class="sr-only" lang="en">${NUM_EN[x]}</span></button>`).join('')}</div></div></div>` + emptyRow;
      const now = () => [['en', NUMSAY(cur)]], tEl = () => $(`.rk-tile[data-key="${NUMK(cur)}"]`), f = $('#field');
      const idle = () => [() => { T.talk(now()); hopSeq($('.rk-tiles')); }, () => glow(tEl())];
      const word = () => T.bubble(`<b lang="en">${capital(NUM_EN[cur])}</b>`);
      word();
      T.talk((r === 0 ? [['en', "Let's count down!"], ['en', 'Three, two, one!'], ['en', 'Blast off!'], ['en', 'Now you!']] : []).concat(now()), now());
      T.demo = () => hopSeq($('.rk-tiles'));
      viewActs.rk = el => {
        if (done || el.classList.contains('lit')) return;
        const x = WORD[el.dataset.key];
        if (x.num !== cur){ sfx.hmm(); retrigger(el, 'soft'); miss++; if (miss >= 2) glow(tEl()); T.talkSoon([['en', askText(x.cat, WORD[NUMK(cur)])]], now()); return; }
        el.classList.add('lit'); el.classList.remove('hint-glow'); sfx.bar(numNote(cur)); miss = 0;
        const d = $('#rk-now'); d.textContent = cur; d.style.setProperty('--d', DIGIT_COLORS[(cur - 1) % 10]); retrigger(d, 'bump');
        cur--;
        f.dataset.want = cur ? NUMK(cur) : '';
        if (cur > 0){ word(); T.talk(now(), now()); T.setIdle(idle()); return; }
        done = true; know(NUMK(from), true); r++;
        T.bubble('<b lang="en">Blast off!</b>');
        f.classList.add('go'); if (!sfx.of('vehicles:rocket')) sfx.tap(); cheerNini();
        T.later(() => { const p = $('.rk-pad'); if (p) confettiAt(p, 30); }, 600);
        after(Promise.all([T.talk([['en', 'Blast off!']]), wait(reduced ? 1000 : 2200)]).then(v => v[0]), round, 300);
      };
      T.setIdle(idle());
    }
    round();
  }
  // Doğum günü pastası: "I am three!" → pastaya üç mum konur (Nini sayar), sonra pastaya dokunup mumlar üflenir.
  // Onluk kutusu: dolu kutular onar onar sayılır ("Ten!", "Twenty!"), sonra büyük düğmeye her dokunuşta bir yumurta / elma gelir ve Nini sayar.
  // Sayı tamamlanınca düğme kapanır (fazla doldurulamaz), Nini kalıp cümleyi söyler ve çocuk rakamı seçer. Öğrenme kaydı yalnızca bu seçimde tutulur.
  function fillGame(){
    const R = stop.items, total = R.length, K = FILL_SKINS[stop.skin];
    let r = 0;
    function round(){
      if (r >= total){ finish(); return; }
      const n = R[r], target = WORD[NUMK(n)], b = frame(bar(r, total)), tried = {};
      let have = K.base, miss = 0, phase = 'fill', done = false, asked = false;
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="tenfill ${stop.skin}" id="field" data-kind="fill" data-phase="fill" data-n="${n}" data-have="${K.base}" data-want="${target.key}">${tensHTML(K.base, { frames: K.boxes, obj: K.obj, cls: 'fl' })}<button class="fill-src" id="fl-src" data-act="fsrc" aria-label="${say(WORD[K.src])}"><span class="ipic" aria-hidden="true">${pic(WORD[K.src])}</span><b class="count-num" id="fl-cnt">${K.base}</b></button></div></div>` + numRow(numOpts(n), true);
      const f = $('#field'), src = $('#fl-src'), cnt = $('#fl-cnt'), row = $('#num-row'), cells = $$('#field .tf i'), frames = $$('#field .tf');
      const ask = [['en', fillNoun(K, n) + ', please!']], pick = [['en', `Find number ${NUM_EN[n]}!`]];
      const tEl = () => $(`#num-row [data-key="${CSS.escape(target.key)}"]`);
      T.bubble(`<b lang="en">${fillNoun(K, n)}, please!</b>`); T.line = ask;
      T.demo = () => pointHand(src);
      (async () => {
        const tok = T.step, live = () => T.alive && tok === T.step && have === K.base && !done;
        if (r === 0){ await T.beat([['en', "Let's count!"]], 300, ask); if (!live()) return; }
        for (let k = 0; k < K.base / 10; k++){ retrigger(frames[k], 'soft'); sfx.bar(numNote(10 * (k + 1))); await T.beat([['en', NUMSAY(10 * (k + 1))]], 380, ask); if (!live()) return; }
        await T.beat(ask, 300, ask); asked = true; if (!live()) return;
        // El, söz bittikten HELP_WAIT sonra gelir (çocuk o arada dokunmaya başladıysa gelmez).
        if (r === 0) T.talk([['en', K.tap]], ask).then(() => T.later(() => { if (live()) pointHand(src); }, HELP_WAIT));
      })();
      viewActs.fsrc = () => {
        if (done || phase !== 'fill') return;
        have++; const c = cells[have - 1]; c.classList.add('on');
        const put = () => { if (c.isConnected) c.innerHTML = pic(WORD[K.obj], true); };      // uçan resim yerine inince kutuda görünür
        if (K.fly){ const a = flyInto(src.getBoundingClientRect(), c, pic(WORD[K.obj], true), put); if (a){ T.anims.push(a); a.addEventListener('cancel', put); } }
        else put();
        retrigger(src, 'soft'); cnt.textContent = have; retrigger(cnt, 'bump'); f.dataset.have = have;
        sfx.pop(); sfx.bar(numNote(have)); if (have === K.base + 1) sfx.of(K.src);
        // İstek duyulmadan dokunulduysa (Nini onlukları sayarken) istenen sayı ilk sayıdan hemen sonra söylenir.
        if (have < n){ T.say([['en', NUMSAY(have)]].concat(asked ? [] : ask)); asked = true; return; }
        phase = 'pick'; f.dataset.phase = 'pick'; src.disabled = true; row.classList.remove('wait');
        if (n % 10 === 0) frames.forEach((fr, k) => T.later(() => retrigger(fr, 'soft'), 900 + k * 420));      // "Two tens make twenty!": kutular sırayla zıplar
        T.talk([['en', NUMSAY(n)], ['en', tensLine(n)]].concat(pick), pick); T.demo = () => hopSeq(row);
        T.setIdle([() => { T.talk(pick); hopSeq(row); }, () => glow(tEl())]);
      };
      viewActs.npick = el => {
        if (done || phase !== 'pick' || !T.ready()) return;
        const x = WORD[el.dataset.key];
        if (x !== target){
          sfx.hmm(); retrigger(el, 'soft');
          if (tried[x.key]){ if (!T.speaking) T.say([['en', A(say(x))]]); return; }
          tried[x.key] = 1; miss++; if (miss >= 2) glow(tEl());
          T.talkSoon([['en', A(say(x))]].concat(pick), pick); return;
        }
        done = true; el.classList.add('chosen'); sfx.good(); confettiAt(el, 24); cheerNini(); know(target.key, miss === 0); r++;
        const end = [['en', fillNoun(K, n) + '!']];
        // 20. yumurtadan her zaman bir civciv çıkar (rastgele değil, hikâyenin bir parçası).
        if (K.last && n === K.base + 10) after(T.talk(end), () => { const c = cells[n - 1]; c.innerHTML = `<span class="emo hatch">${K.lastE}</span>`; retrigger(c, 'soft'); sfx.of(K.src); after(T.talk([['en', K.last]]), round, 600); }, 300);
        else after(T.talk(end), round, 450);
      };
      T.setIdle([() => { T.talk(ask); pointHand(src); }, () => glow(src)]);
    }
    round();
  }
  // Sayı yolu: hayvan başlangıç taşında (10 ya da 20) bekler; "Hop to twelve!" denince çocuk 12'ye dokunur, hayvan taş taş zıplar ve Nini her zıplamayı sayar.
  // Yalnızca söylenen taş hayvanı yürütür; başka bir taşa dokunmak ipucu verir (o sayı söylenir), geçilen taşlara dokunmak yalnızca adını söyletir.
  function hopGame(){
    const K = HOP_SKINS[stop.skin], F = stop.from, R = stop.items, total = R.length;
    let r = 0, at = F;
    const cellCss = i => `grid-row:${HOP_CELL[i][0] + 1};grid-column:${HOP_CELL[i][1] + 1}`;
    const posI = i => [`${(HOP_CELL[i][1] + .5) * 25}%`, `${((HOP_CELL[i][0] + .5) * 100 / 3).toFixed(2)}%`];
    const pad = v => $(`#field .np-pad[data-n="${v}"]`);
    function round(){
      if (r >= total){ finish(); return; }
      const t = R[r], target = WORD[NUMK(t)], b = frame(bar(r, total)), prompt = [['en', `Hop to ${NUM_EN[t]}!`]], tried = {};
      let miss = 0, busy = false;
      const p0 = posI(at - F);
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="npath ${stop.skin}" id="field" data-kind="hop" data-at="${at}" data-t="${t}" data-want="${target.key}"><svg class="np-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="12.5,16.7 87.5,16.7 87.5,50 12.5,50 12.5,83.3 87.5,83.3"/></svg>`
        + `<span class="np-end${at === F ? ' here' : ''}" style="${cellCss(0)}" aria-hidden="true"><span class="emo">${K.start}</span><b>${F}</b></span>`
        + Array.from({ length: 10 }, (_, k) => { const v = F + 1 + k; return `<button class="np-pad${v < at ? ' past' : ''}${v === at ? ' here past' : ''}" style="${cellCss(k + 1)}" data-act="nphop" data-n="${v}" data-key="${NUMK(v)}">${digitPV(v)}<span class="sr-only" lang="en">${NUM_EN[v]}</span></button>`; }).join('')
        + `<span class="np-end home" style="${cellCss(11)}" aria-hidden="true">${K.home}</span><span class="np-pet" id="np-pet" style="--x:${p0[0]};--y:${p0[1]}" aria-hidden="true"><span class="np-bob">${pic(WORD[K.pet], true)}</span></span></div></div>` + emptyRow;
      const f = $('#field'), tEl = () => pad(t);
      const bob = () => { const e = $('#np-pet .np-bob'); if (e) retrigger(e, 'hop'); };
      const move = i => { const p = $('#np-pet'), xy = posI(i); if (!p) return; p.style.setProperty('--x', xy[0]); p.style.setProperty('--y', xy[1]); bob();
        $$('#field .here').forEach(e => e.classList.remove('here')); const e = i === 0 ? $('#field .np-end') : i === 11 ? null : pad(F + i); if (e) e.classList.add('here'); };
      T.bubble(`<b lang="en">Hop to ${NUM_EN[t]}!</b>`); T.line = prompt; T.demo = () => pointHand(tEl());
      (async () => {
        const tok = T.step, live = () => T.alive && tok === T.step && !busy;
        if (r === 0){ await T.beat([['en', "Let's hop!"]], 300, prompt); if (!live()) return; bob(); await T.beat([['en', NUMSAY(F)]], 300, prompt); if (!live()) return; }
        T.talk(prompt, prompt);
      })();
      viewActs.nphop = el => {
        if (busy || !T.ready()) return;
        const v = +el.dataset.n;
        if (v <= at){ retrigger(el, 'soft'); if (!T.speaking) T.say([['en', NUMSAY(v)]]); return; }          // hayvanın taşı ya da geçilen taş: yalnızca adı
        if (v !== t){
          sfx.hmm(); retrigger(el, 'soft');
          if (tried[v]){ if (!T.speaking) T.say([['en', NUMSAY(v)]]); return; }
          tried[v] = 1; miss++; if (miss >= 2) glow(tEl());
          T.talkSoon([['en', NUMSAY(v)]].concat(prompt), prompt); return;
        }
        busy = true; el.classList.remove('hint-glow'); f.classList.add('busy');
        (async () => {
          const tok = T.step, live = () => T.alive && tok === T.step;
          for (let k = at + 1; k <= t; k++){
            move(k - F); sfx.bar(numNote(k));
            await T.beat([['en', NUMSAY(k)]], reduced ? 250 : 420);
            if (!live()) return;
            at = k; f.dataset.at = k; const pk = pad(k); if (pk) pk.classList.add('past');
          }
          if (!sfx.of(K.pet)) sfx.pop();
          confettiAt(pad(t), 24); cheerNini(); know(target.key, miss === 0); r++;
          if (r < total){ T.later(round, 700); return; }
          await wait(450); if (!live()) return;
          move(11); sfx.good(); after(T.talk([['en', K.end]]), finish, 500);
        })();
      };
      T.setIdle([() => { T.talk(prompt); bob(); }, () => glow(tEl())]);
    }
    round();
  }
  function cakeGame(){
    const R = stop.items, total = R.length, CC = ['#FF6B5E', '#4C9BFF', '#FFD23F', '#3DC46A', '#9B6BFF', '#FF9A1F'];
    let r = 0;
    function round(){
      if (r >= total){ finish(); return; }
      const [key, n] = R[r], w = WORD[key], target = WORD[NUMK(n)], b = frame(bar(r, total));
      const iam = stop.lines[r][1], ask = `${capital(NUM_EN[n])} candles, please!`, prompt = [['en', ask]], blowQ = [['en', 'Blow out the candles!']];
      let have = 0, phase = 'candles', done = false;
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="cake-scene" id="field" data-kind="cake" data-phase="candles" data-n="${n}" data-have="0" data-want="${target.key}">
          <span class="cake-pal" id="pal" aria-hidden="true">${pic(w)}</span>
          <button class="cake" id="cake" data-act="blow" aria-label="Pasta: mumları üfle"><span class="cake-top" id="cake-top"></span>${CAKE_SVG}</button></div></div>
        <div class="basket-row"><button class="candle-box" id="candles" data-act="candle" aria-label="Pastaya bir mum koy">${[0, 1, 2].map(k => `<i class="candle" style="--cc:${CC[k]}"><b class="flame"></b></i>`).join('')}<b class="count-num" id="count-num" aria-live="polite"></b></button></div>`;
      T.bubble(`<b lang="en">${ask}</b>`);
      T.line = prompt;
      const f = $('#field');
      (async () => {
        const tok = T.step, live = () => T.alive && tok === T.step && phase === 'candles' && have === 0;
        if (r === 0){ await T.beat([['en', "It's a birthday party!"]], 300, prompt); if (!live()) return; }
        await T.beat([['en', 'How old are you?']], 500, prompt); if (!live()) return;
        const pal = $('#pal'); if (pal) retrigger(pal, 'soft');
        await T.beat([['en', iam]], 500, prompt); if (!live()) return;
        T.talk(prompt, prompt);
      })();
      T.demo = () => pointHand($('#candles'));
      viewActs.candle = el => {
        if (done || phase !== 'candles') return;
        have++; sfx.pop(); sfx.bar(numNote(have)); el.classList.remove('hint-glow');
        $('#cake-top').insertAdjacentHTML('beforeend', `<i class="candle in" style="--cc:${CC[(have - 1) % CC.length]}"><b class="flame"></b></i>`);
        f.dataset.have = have; const cn = $('#count-num'); cn.textContent = have; retrigger(cn, 'bump');
        if (have < n){ T.say([['en', NUMSAY(have)]]); return; }
        phase = 'blow'; f.dataset.phase = 'blow'; el.classList.add('done'); el.disabled = true;
        T.bubble('<b lang="en">Blow out the candles!</b>');
        T.talk([['en', NUMSAY(n)], ['en', 'Make a wish!']].concat(blowQ), blowQ);
        T.demo = () => pointHand($('#cake'));
        T.setIdle([() => { T.talk(blowQ); pointHand($('#cake')); }, () => glow($('#cake'))]);
      };
      viewActs.blow = el => {
        if (done) return;
        if (phase !== 'blow'){ retrigger(el, 'soft'); sfx.tap(); if (!T.speaking) T.say(prompt); return; }
        done = true; el.classList.add('out'); el.classList.remove('hint-glow'); sfx.blow(); know(target.key, true); r++;
        T.later(() => { sfx.good(); confettiAt(el, 30); cheerNini(); const pal = $('#pal'); if (pal) retrigger(pal, 'soft'); sfx.of(key); }, 500);
        after(Promise.all([T.talk([['en', 'Happy birthday!']]), wait(1800)]).then(v => v[0]), round, 300);
      };
      T.setIdle([() => { T.talk(prompt); pointHand($('#candles')); }, () => glow($('#candles'))]);
    }
    round();
  }
  // Renk + sayı: "Pop three red balloons!" → doğru renkteki balonlar patlatılır, Nini sayar.
  function popGame(){
    const R = stop.items, total = R.length, COLS = R.map(it => it[0]).concat(['colors:orange', 'colors:purple']);
    let r = 0;
    function round(){
      if (r >= total){ finish(); return; }
      const [ckey, n] = R[r], c = WORD[ckey], b = frame(bar(r, total));
      const ask = popText(R[r], true), res = stop.lines[r][1], prompt = [['en', ask]];
      const others = shuffle(COLS.filter(k => k !== ckey)).slice(0, 2).map(k => WORD[k]);
      const list = shuffle(Array.from({ length: n }, () => c).concat(Array.from({ length: Math.max(3, Math.min(4, 9 - n)) }, (_, k) => others[k % 2])));
      let have = 0, miss = 0, done = false;
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="pop n${list.length}" id="field" data-kind="pop" data-want="${c.key}" data-n="${n}" data-have="0">${list.map((x, k) => `<button class="bln" data-act="bpop" data-key="${x.key}" style="--bc:${x.color};--bd:${(k * .37 % 1.4).toFixed(2)}s">${BALLOON_SVG}<span class="sr-only" lang="en">${x.en} balloon</span></button>`).join('')}</div></div>
        <div class="go-row"><b class="pop-n digit" id="count-num" aria-live="polite"></b></div>`;
      T.bubble(`<b lang="en">${ask}</b>`);
      T.talk((r === 0 ? [['en', "Let's pop balloons!"]] : []).concat(prompt), prompt);
      const f = $('#field'), tEl = () => $(`#field .bln[data-key="${CSS.escape(c.key)}"]:not(.gone)`);
      T.demo = () => hopSeq(f);
      viewActs.bpop = el => {
        if (done || el.classList.contains('gone')) return;
        const x = WORD[el.dataset.key];
        if (x !== c){ sfx.hmm(); retrigger(el, 'soft'); miss++; if (miss >= 2) glow(tEl()); T.talkSoon([['en', thatIs(x)]].concat(prompt), prompt); return; }
        have++; el.classList.add('gone'); el.classList.remove('hint-glow'); sfx.pop(); confettiAt(el, 8);
        f.dataset.have = have; const cn = $('#count-num'); cn.textContent = have; cn.style.setProperty('--d', c.color); retrigger(cn, 'bump');
        if (have < n){ T.say([['en', NUMSAY(have)]]); return; }
        done = true; f.classList.add('done'); sfx.good(); cheerNini(); know(c.key, miss === 0); r++;
        after(T.talk([['en', NUMSAY(n)], ['en', res]]), round, 450);
      };
      T.setIdle([() => { T.talk(prompt); hopSeq(f); }, () => glow(tEl())]);
    }
    round();
  }
  // Sayı şarkısı (ksilofon): Nini söylerken çubuklar sırayla çalar; sonra çocuk birden ona sırayla dokunur. Her çubuğun kendi notası vardır.
  function songGame(){
    const b = frame(bar(0, 2));
    // F: ilk çubuğun sayısı (1, 11, 21); G: Nini söylerken çubuklar arası süre; Lb: bir satırın en kısa süresi (uzun sayı adları daha uzun sürer).
    const F = stop.from || 1, G = stop.gap || 430, Lb = F > 1 ? Math.max(2300, 5 * G + 300) : 2300;      // 1–10 şarkısının zamanlaması aynı kalır
    b.innerHTML = tellHTML() + `<div class="act-main"><div class="xylo${F > 1 ? ' two' : ''}" id="field" data-kind="song" data-phase="listen" data-want="">${Array.from({ length: 10 }, (_, k) => `<button class="xy-bar" data-act="xy" data-key="${NUMK(F + k)}" style="--d:${DIGIT_COLORS[k]};--h:${100 - k * 5}%"><span class="digit" aria-hidden="true">${F + k}</span><span class="sr-only" lang="en">${NUM_EN[F + k]}</span></button>`).join('')}</div></div>` + emptyRow;
    T.bubble(`<b lang="en">${stop.title}</b>`);
    const f = $('#field'), bars = () => $$('#field .xy-bar'), invite = [['en', 'Now you! Tap the numbers!']];
    const hit = k => { const el = bars()[k]; if (!el) return; retrigger(el, 'ding'); sfx.bar(numNote(F + k)); };
    const run = (from, to, gapMs) => { for (let k = from; k <= to; k++) T.later(() => hit(k - 1), (k - from) * gapMs); };
    let phase = 'listen', next = 1, miss = 0;
    const want = () => bars()[next - 1];
    const mark = () => { bars().forEach(x => x.classList.remove('now')); const x = want(); if (x && phase === 'play') x.classList.add('now'); };
    const idle = () => [() => { T.talk(invite); const x = want(); if (x) retrigger(x, 'ding'); }, () => glow(want())];
    T.line = [['en', stop.lines[0][1]], ['en', stop.lines[1][1]]];
    (async () => {
      const tok = T.step, live = () => T.alive && tok === T.step;
      sfx.jingle();
      await T.beat([['en', "Let's sing!"]], 800, T.line); if (!live()) return;
      run(1, 5, G); await T.beat([['en', stop.lines[0][1]]], Lb, T.line); if (!live()) return;
      run(6, 10, G); await T.beat([['en', stop.lines[1][1]]], Lb, T.line); if (!live()) return;
      run(1, 10, 170); await T.beat([['en', stop.lines[2][1]]], 1900, T.line); if (!live()) return;
      const mid = $('.act-mid'); if (mid) mid.innerHTML = slotsHTML(1, 2);
      phase = 'play'; f.dataset.phase = 'play'; f.dataset.want = NUMK(F); mark();
      T.talk(invite, invite); T.demo = () => pointHand(want());
      T.picDemo();
      T.setIdle(idle());
    })();
    viewActs.xy = el => {
      const n = WORD[el.dataset.key].num, k = n - F + 1;      // k: çubuğun sırası (1–10)
      hit(k - 1);
      if (phase !== 'play') return;
      if (k !== next){ miss++; if (miss >= 2) glow(want()); if (!T.speaking) T.say([['en', NUMSAY(n)]]); return; }
      miss = 0; el.classList.add('lit'); el.classList.remove('hint-glow'); next++;
      f.dataset.want = next <= 10 ? NUMK(F + next - 1) : '';
      if (next <= 10){ mark(); T.say([['en', NUMSAY(n)]]); T.setIdle(idle()); return; }
      phase = 'done'; f.dataset.phase = 'done'; mark(); cheerNini();
      for (let j = 0; j < 10; j++) know(NUMK(F + j), true);      // yalnızca bu şarkının on sayısı
      T.later(() => { sfx.good(); confettiAt(f, 30); run(1, 10, 90); }, 700);
      after(Promise.all([T.talk([['en', NUMSAY(F + 9)], ['en', stop.lines[2][1]]]), wait(1900)]).then(v => v[0]), finish, 400);
    };
  }
  // Rakam çizme: rakamın üstündeki noktalar parmakla sırayla izlenir; geçilen yer boyanır. Sürüklemeden, noktalara sırayla dokunarak da çizilir.
  function traceGame(){
    // Adını yaz: harfler profildeki addan gelir; bilinen kelimeler adın İngilizce harfleridir.
    const NM = stop.name ? nameLetters() : null, R = NM ? NM.letters : stop.items, total = R.length;
    if (NM) words = R.filter(l => /^[a-z]$/i.test(l)).map(l => WORD['letters:' + l.toUpperCase()]).filter((w, k, a) => a.indexOf(w) === k);
    let r = 0;
    // Ad bitti: adın tamamı büyükçe görünür, "That's your name!" (ad söylenmez).
    function nameEnd(){
      const b = frame(bar(total, total));
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="nm-done" id="field" data-kind="name-done" data-word="${NM.word}"><span class="emo" aria-hidden="true">✍️</span><b>${NM.word}</b></div></div>`;
      sfx.win(); confettiBig(); cheerNini();
      const line = [['en', NM.own ? "That's your name!" : "That's my name!"]];
      T.bubble(`<b>${NM.word}</b>`);
      after(T.talk(line, line), finish, 1200);
    }
    function round(){
      if (r >= total){ if (NM) nameEnd(); else finish(); return; }
      // EN: İngilizce harf (ya da rakam); Türkçe harf (ç, ğ, ı, İ, ö, ş, ü) sessiz çizilir. SM: küçük harf (çizgili defter).
      const LT = stop.type === 'ltrace', n = R[r], EN = !LT || /^[A-Za-z]$/.test(n), SM = LT && n !== n.toLocaleUpperCase('tr'), N = LT && EN ? n.toUpperCase() : n;
      const target = !EN ? null : LT ? WORD['letters:' + N] : WORD[NUMK(n)], b = frame(bar(r, total));
      const ask = !EN ? '' : SM ? `Write the small letter ${N}!` : LT ? `Write the letter ${n}!` : `Draw number ${NUM_EN[n]}!`, prompt = EN ? [['en', ask]] : [];
      const col = LT ? DIGIT_COLORS[(EN ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(N) : r) % 10] : DIGIT_COLORS[(n - 1) % 10];
      // İki basamaklı sayı: birler basamağı sağa kayar (10–19: 130 birim; 20–30: 170 birim, "2" ve "3" geniş olduğu için). 10'dan büyükte onlar mavi, birler turuncu çizilir.
      const D = LT ? [n] : String(n).split('').map(Number), two = D.length > 1, pv = !LT && n > 10, dx = D[0] >= 2 ? 170 : 130, vbW = two ? dx + 200 : 200;
      const PS = !LT ? DIGIT_PATHS : !EN ? TR_PATHS : SM ? LOWER_PATHS : LETTER_PATHS;
      const strokes = D.reduce((a, g, i) => a.concat(PS[g].map(d => ({ d, dx: i ? dx : 0, i }))), []);
      // Küçük harf: defter çizgileri (üst, kesikli orta, kırmızı taban, alt).
      const ruled = SM ? [[30, ''], [110, ' mid'], [194, ' base'], [240, ' low']].map(([y, c]) => `<line class="tr-line${c}" x1="6" x2="194" y1="${y}" y2="${y}"/>`).join('') : '';
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="trace${two ? (D[0] >= 2 ? ' wide wider' : ' wide') : ''}" id="field" data-kind="trace" data-want="${target ? target.key : 'tr:' + n}" data-at="0" data-pts="0" tabindex="0" role="button" aria-label="${LT ? (SM ? 'küçük ' : '') + n + ' harfini' : n + ' rakamını'} çiz (Enter: sıradaki nokta)">
        <svg class="tr-svg" id="tr-svg" viewBox="0 0 ${vbW} 260" aria-hidden="true">${ruled}${strokes.map(s => `<path class="tr-guide" transform="translate(${s.dx} 0)" d="${s.d}"/>`).join('')}${strokes.map(s => `<path class="tr-ink" transform="translate(${s.dx} 0)" d="${s.d}" style="stroke:${pv ? (s.i ? 'var(--c-orange)' : 'var(--c-blue)') : col}"/>`).join('')}<g id="tr-pts"></g><circle class="tr-start" id="tr-start" r="15"/><circle class="tr-ghost" id="tr-ghost" r="13"/></svg></div></div>
        <div class="go-row">${NM ? `<span class="nm-row" id="nm-row" aria-hidden="true">${R.map((l, k) => `<span class="${k < r ? 'ok' : k === r ? 'now' : ''}">${l}</span>`).join('')}</span>` : `<span class="tr-objs${!LT && n > 6 && n <= 10 ? ' many' : ''}" id="tr-objs" aria-hidden="true"></span>`}</div>`;
      const f = $('#field'), svg = $('#tr-svg'), inks = $$('.tr-ink', svg), startDot = $('#tr-start'), pts = [];
      inks.forEach((p, s) => {
        const len = p.getTotalLength(), cnt = Math.max(2, Math.round(len / 34));
        p.dataset.len = len; p.style.strokeDasharray = len + ' ' + (len + 40); p.style.strokeDashoffset = len;
        for (let k = 0; k <= cnt; k++){ const q = p.getPointAtLength(len * k / cnt); pts.push({ x: q.x + strokes[s].dx, y: q.y, s, at: len * k / cnt, first: k === 0 }); }
      });
      $('#tr-pts').innerHTML = pts.map((q, k) => `<circle class="tr-pt" data-k="${k}" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="6"/>`).join('');
      f.dataset.pts = pts.length;
      let at = 0, done = false, down = false, lastTick = 0;
      const show = () => {
        f.dataset.at = at;
        $$('.tr-pt', svg).forEach((c, k) => { c.classList.toggle('ok', k < at); });
        inks.forEach((p, s) => { const got = pts.slice(0, at).filter(q => q.s === s), L = +p.dataset.len; p.classList.toggle('on', got.length > 0); p.style.strokeDashoffset = got.length ? L - got[got.length - 1].at : L; });
        const nx = pts[at];
        if (nx){ startDot.setAttribute('cx', nx.x.toFixed(1)); startDot.setAttribute('cy', nx.y.toFixed(1)); startDot.classList.toggle('begin', nx.first); } else startDot.style.display = 'none';
      };
      const win = () => {
        done = true; f.classList.add('done'); sfx.good(); confettiAt(svg, 26); cheerNini(); if (target) know(target.key, true); r++;
        if (NM){                                             // ad: harf kutusu dolar, Nini harfin adını söyler (Türkçe harfte yalnızca ses efekti)
          const c = $$('#nm-row span')[r - 1]; if (c){ c.classList.remove('now'); c.classList.add('ok'); retrigger(c, 'bounce'); }
          after(target ? T.talk([['en', A(say(target))]]) : wait(450).then(() => true), round, 600);
          return;
        }
        // harf: harfin resmi belirir (A → elma); rakam: o kadar nesne
        $('#tr-objs').innerHTML = LT ? `<span style="--k:0">${pic(Object.values(WORD).find(w => w.e === target.b && !w.letter) || { e: target.b }, true)}</span>`
          : n > 10 ? tensHTML(n, { cls: 'trmini' }) : Array.from({ length: n }, (_, k) => `<span style="--k:${k}">${pic(WORD[NUM_OBJ[n]], true)}</span>`).join('');
        after(T.talk([['en', A(say(target))], ['en', stop.lines[r - 1][1]]]), round, 700);
      };
      const step = k => {                                    // k nokta ilerle
        if (done) return;
        at = Math.min(pts.length, at + k);
        const now = performance.now(); if (now - lastTick > 70){ lastTick = now; sfx.bar(NUM_NOTE[at % 8] * 2, true); }
        show(); if (at >= pts.length) win();
      };
      const toSvg = e => { const m = svg.getScreenCTM(); if (!m) return null; const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(m.inverse()); };
      const reach = e => {
        if (done) return;
        const p = toSvg(e); if (!p) return;
        let k = 0; while (at + k < pts.length && Math.hypot(pts[at + k].x - p.x, pts[at + k].y - p.y) <= 30) k++;
        if (k) step(k);
      };
      svg.addEventListener('pointerdown', e => { down = true; try { svg.setPointerCapture(e.pointerId); } catch (x) {} reach(e); });
      svg.addEventListener('pointermove', e => { if (down) reach(e); });
      ['pointerup', 'pointercancel'].forEach(t => svg.addEventListener(t, () => { down = false; }));
      f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); step(1); } });
      // Gösterim: bir nokta, çizginin üstünde yazılış yönünde yürür.
      const ghost = () => {
        const g = $('#tr-ghost'); if (!g || done) return;
        let k = at; const tok = T.step;
        const tick = () => {
          if (!T.alive || tok !== T.step || done || down || k >= pts.length || (k > at && pts[k].first)){ g.classList.remove('on'); return; }
          const q = pts[k++]; g.setAttribute('cx', q.x.toFixed(1)); g.setAttribute('cy', q.y.toFixed(1)); g.classList.add('on');
          T.later(tick, reduced ? 260 : 150);
        };
        tick();
      };
      show();
      T.bubble(EN ? `<b lang="en">${SM ? `Write the small letter ${n}!` : ask}</b>` : `<b>✍️ ${n}</b>`);
      const intro = NM ? (NM.own ? "Let's write your name!" : "Let's write my name!") : SM ? "Let's write small letters!" : LT ? "Let's write!" : "Let's draw!";
      T.talk((r === 0 ? [['en', intro]] : []).concat(prompt), prompt);
      T.demo = ghost; T.later(ghost, r === 0 ? 1500 : 700);
      T.setIdle([() => { if (prompt.length) T.talk(prompt); ghost(); }, ghost]);
    }
    round();
  }
  // Boyama: doğru renk seçilince resim boyanır.
  function paintGame(){
    const R = stop.items, total = R.length, palette = stop.items.map(it => it[1]).concat(['colors:blue', 'colors:green', 'colors:red', 'colors:yellow']).filter((k, i, a) => a.indexOf(k) === i);
    let r = 0;
    function round(){
      if (r >= total){ finish(); return; }
      const [obj, ckey, ask, res] = R[r], c = WORD[ckey], b = frame(bar(r, total));
      const opts = shuffle([c].concat(shuffle(palette.filter(k => k !== ckey)).slice(0, 2).map(k => WORD[k])));
      let miss = 0, done = false;
      const tried = {}, prompt = [['en', ask]];
      b.innerHTML = tellHTML() + `<div class="act-main"><div class="paint" id="field" data-kind="paint" data-want="${c.key}"><span class="paint-pic" id="paintpic">${DRAW[obj]}</span></div></div>
        <div class="go-row paint-row">${opts.map(x => `<button class="item" data-act="paint" data-key="${x.key}"><span class="ipic" aria-hidden="true">${pic(x)}</span><span class="sr-only" lang="en">${say(x)}</span></button>`).join('')}</div>`;
      T.bubble(`<b lang="en">${ask}</b>`);
      T.talk((r === 0 ? [['en', "Let's colour!"]] : []).concat(prompt), prompt);
      T.demo = () => hopSeq($('.paint-row'));
      const tEl = () => $(`.paint-row [data-key="${CSS.escape(c.key)}"]`);
      viewActs.paint = el => {
        if (done || !T.ready()) return;
        const x = WORD[el.dataset.key];
        if (x !== c){
          sfx.hmm(); retrigger(el, 'soft');
          if (tried[x.key]){ if (!T.speaking) T.say([['en', A(say(x))]]); return; }
          tried[x.key] = 1; miss++; if (miss >= 2) glow(tEl());
          T.talkSoon([['en', A(say(x))]].concat(prompt), prompt); return;
        }
        done = true; sfx.good(); el.classList.add('chosen');
        const pp = $('#paintpic'); pp.style.setProperty('--paint', c.color); pp.classList.add('painted');
        fx.sparkles(pp, 10); T.later(() => confettiAt(pp, 18), 450); cheerNini(); know(c.key, miss === 0); r++;
        after(Promise.all([T.talk([['en', res]]), wait(1100)]).then(x2 => x2[0]), round);
      };
      T.setIdle([() => { T.talk(prompt); hopSeq($('.paint-row')); }, () => glow(tEl())]);
    }
    round();
  }
  // Resimli kitap. Her sayfa tam bir resim ve okunan metindir: okunan cümle işaretlenir, o cümleyle birlikte resimdekiler hareket eder
  // (zıplar, yürür, uçar), resimdeki her şeye dokunulabilir. Büyük Macera'da çocuk kahramanı, yeri ve yolu seçer; öteki kitaplar düz okunur.
  function adventure(){
    const ST = stop.story, branch = !!ST.places, calm = !!ST.calm;
    // Uyku masalı: yumuşak ses, loş ekran; çocuk yalnızca dinler (dokunma görevi ve düğme yok, sayfalar kendiliğinden çevrilir).
    if (calm){ calmVoice = true; lullStart(); cleanup = () => { calmVoice = false; lullStop(); T.end(); }; }
    const nightly = () => { if (!calm) return; const a = $('#act'); if (!a) return; a.classList.add('nightly');
      const r = $('.act-btn.replay', a); if (r && !DARK.on && !$('.dark-btn', a)) r.insertAdjacentHTML('beforebegin', '<button class="act-btn dark-btn" data-act="darkhere" aria-label="Ekranı karart: masal sürer"><span class="emo" aria-hidden="true">🌙</span></button>'); };
    const TOTAL = branch ? ST.open.length + ST.places[0].pages.length + ST.places[0].fork.a.pages.length + ST.close.length : ST.pages.length;
    let H = SB_HEROES[0], pageNo = 0;
    const got = [];
    preloadPacks(calm ? ['night', stop.id] : ['story', 'animals', 'food', 'fruits', 'toys', 'clothes', 'nature', 'vehicles', 'vegetables', 'numbers']);
    const tx = s => s.replace(/\{N\}/g, H.n);
    const plate = (pg, dead) => sbPlate(pg, dead, H);
    // Sayfa çevrilirken eski resim bir kâğıt yaprağı gibi sola doğru döner; altından yeni sayfa görünür.
    function leaf(){
      if (reduced || calm) return;
      const old = $('.sb .sb-plate'); if (!old) return;
      const r = old.getBoundingClientRect(); if (r.width < 40) return;
      const c = old.cloneNode(true);
      // Kopya yalnızca görüntüdür: düğme özellikleri silinir. SVG içindeki kimlikler kalır (renk geçişleri onlara bağlı).
      [c].concat(Array.from(c.querySelectorAll('*'))).forEach(el => { if (el.namespaceURI !== 'http://www.w3.org/1999/xhtml') return; Array.from(el.attributes).forEach(at => { if (/^data-|^id$|^aria-label$/.test(at.name)) el.removeAttribute(at.name); }); });
      c.classList.remove('live'); c.classList.add('sb-leaf'); c.setAttribute('aria-hidden', 'true');
      c.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;z-index:60;pointer-events:none`;
      document.body.appendChild(c); setTimeout(() => c.remove(), 760);
    }
    const withEnd = pages => pages.map((pg, k) => k === pages.length - 1 && pg.t[pg.t.length - 1] !== SB_END ? Object.assign({}, pg, { t: pg.t.concat([SB_END]) }) : pg);
    // Kapak: kitabın adı okunur; yeşil düğmeyle açılır.
    function cover(next){
      const b = frame(bar(0, TOTAL)), title = [['en', ST.title]];
      nightly();
      b.innerHTML = `<div class="sb sb-cover turn"><div class="sb-jacket">${plate(ST.cover, true)}<div class="sb-ribbon"><b class="sb-title" lang="en">${ST.title}</b>${S.settings.showTr && stop.tr ? `<i lang="tr">${stop.tr}</i>` : ''}</div><span class="sb-seal" aria-hidden="true">${owlSVG()}</span></div><div class="sb-side">
        ${calm ? '' : `<div class="go-row sb-ctl"><button class="next-btn" data-act="next" aria-label="Kitabı aç">${ICON.play}</button></div>`}</div></div>`;
      if (calm){
        if (!LULL.on) sfx.lull();
        const intro = [['en', "It's story time."], ['en', ST.title], ['en', 'Listen.']];
        after(Promise.all([T.talk(intro, intro), wait(1200)]).then(x => x[0]), next, 500);
        return;
      }
      T.talk(title, title);
      const nb = $('.next-btn', b);
      T.demo = () => pointHand(nb);
      T.picDemo();
      T.setIdle([() => { T.talk(title, title); retrigger(nb, 'hop'); }, () => pointHand(nb)]);
      viewActs.next = () => { if (!T.ready()) return; sfx.tap(); next(); };
    }
    function page(pg, next){
      leaf();
      const b = frame(bar(pageNo, TOTAL)), lines = pg.t.map(tx), F = calm ? null : pg.find, C = calm ? null : pg.cnt;
      const CN = C ? pg.a.filter(a => (a[4] || {}).id === C.id).length : 0; let counted = 0;
      nightly();
      b.innerHTML = `<div class="sb turn" data-page="${pageNo}">${plate(pg)}<div class="sb-side"><button class="sb-text" data-act="sbread" lang="en" data-pg="${pageNo + 1} / ${TOTAL}" aria-label="Sayfayı tekrar dinle">${calm ? '<span class="sb-tale">' : ''}${lines.map((l, k) => `<span class="l${l === SB_END ? ' fin' : ''}" data-l="${k}">${calm ? l.replace(/^Once upon a time,/, '<i class="once">Once upon a time,</i>') : l} </span>`).join('')}${F ? `<span class="l q" data-l="q" hidden>${tx(F.ask)}</span><span class="l" data-l="y" hidden>${tx(F.yes)}</span>` : ''}${C ? `<span class="l q" data-l="q" hidden>${SB_COUNT}</span><span class="l" data-l="y" hidden>${C.say}</span>` : ''}${calm ? '</span>' : ''}</button>
        ${calm ? '' : `<div class="go-row sb-ctl"><button class="next-btn" data-act="next" aria-label="Sonraki sayfa" hidden>${ICON.play}</button></div>`}</div></div>`;
      if (!calm) sfx.flip();
      const box = $('.sb-text', b), nextBtn = $('.next-btn', b), all = lines.map((l, k) => [String(k), l]);
      { const sbEl = $('.sb', b); sbEl.__fit = () => sbFit(sbEl, pg); sbEl.__fit(); }
      // Aranan şeyin yakınına (resmin boş yerine) dokunmak da sayılır: küçük parmaklar tam isabet etmek zorunda değil.
      $('.sb-plate', b).addEventListener('click', e => {
        if (e.target.closest('.sb-a') || !(mode === 'find' || mode === 'count')) return;
        const list = mode === 'find' ? targets() : cnts().filter(x => !x.dataset.c);
        let best = null, bd = 1e9;
        list.forEach(t => { const r = t.getBoundingClientRect(), dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right), dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom), d = Math.hypot(dx, dy); if (d < bd){ bd = d; best = t; } });
        if (best && bd < Math.max(36, $('.sb-plate', b).clientWidth * .09)) viewActs.sbtap(best);
      });
      // Sayfaya girenler kenardan yürüyerek gelir.
      // Kanatlılar havadaysa ya da cümle "uçar" diyorsa kanat çırparak, bir yay çizerek uçar; balıklar yüzer; ötekiler yürür.
      let curLine = '';
      const emoOf = el => { const a = pg.a[+el.dataset.n]; return !a ? '' : a[0] === 'H' ? H.e : a[0]; };
      function sbMove(el, x, y, w){
        const e = emoOf(el), y0 = parseFloat(el.style.top), says = /\bfl(y|ies|ew)\b/i.test(curLine), air = SB_WINGS.indexOf(e) > -1 && (y < 80 || y0 < 80 || says) || SB_WINGS_SAY.indexOf(e) > -1 && says, fin = SB_FINS.indexOf(e) > -1;
        el.style.left = x + '%'; el.style.top = y + '%'; if (w) el.style.width = w + '%';
        const cls = air ? 'flying' : fin ? 'swimming' : 'walk';
        el.classList.add(cls); T.later(() => el.classList.remove(cls), 1100);
        if (air && !reduced && el.animate){ const pl = el.closest('.sb-plate'), h = pl ? pl.clientHeight : 300; el.animate([{ translate: '0 0' }, { translate: `0 ${-Math.round(h * .12)}px`, offset: .45 }, { translate: '0 0' }], { duration: 950, easing: 'ease-in-out' }); if (S.settings.sfx && SB_WINGS.indexOf(e) < 3) SOUND.flap(); }
      }
      T.later(() => $$('.sb-a[data-x]', b).forEach(el => sbMove(el, el.dataset.x, el.dataset.y)), 140);
      // Bir hareket ipucunu oynatır: [id, hareket, …].
      function act(id, kind, a1, a2, a3){
        if (id === 'sfx'){ if (SOUND[kind]){ if (S.settings.sfx) SOUND[kind](); } else if (sfx[kind]) sfx[kind](); return; }
        if (id === 'snd'){ sfx.of(kind); return; }
        if (id === 'lit'){ const pl = $('.sb-plate', b); pl.style.setProperty('--lx', a1 + '%'); pl.style.setProperty('--ly', a2 + '%'); return; }   // yıldızın ışığı yıldızla birlikte gider
        if (id === 'sky'){ const pl = $('.sb-plate', b); pl.classList.toggle('wx-rain', kind === 'rain'); pl.classList.toggle('wx-cloudy', kind === 'cloudy'); return; }   // yağmur diner, güneş açar
        $$(`.sb-a[data-id="${id}"]`, b).forEach(el => {
          if (kind === 'to') sbMove(el, a1, a2, a3);
          else if (kind === 'dash' || kind === 'creep'){ const c = kind === 'dash' ? 'fast' : 'slow'; el.classList.add(c); el.style.left = a1 + '%'; if (a2 != null) el.style.top = a2 + '%'; if (c === 'fast') el.classList.add('walk'); T.later(() => el.classList.remove(c, 'walk'), c === 'fast' ? 700 : 3800); }   // fırla / ağır ağır yürü
          else if (kind === 'hide'){ if (a1) T.later(() => el.classList.add('gone'), a1); else el.classList.add('gone'); }   // a1: gecikme (ms) — önce yürüsün, sonra binsin
          else if (kind === 'go') T.later(() => sbMove(el, a1, a2), a3 || 0);   // a3 ms sonra yola çık
          else if (kind === 'show'){ if (a1) T.later(() => el.classList.remove('gone'), a1); else el.classList.remove('gone'); }   // a1: gecikme (ms) — "one by one"
          else if (kind === 'nap'){ if (a1) T.later(() => el.classList.add('sleep'), a1); else el.classList.add('sleep'); }   // gözlerini kapatır (a1: gecikme)
          else if (kind === 'turn') el.classList.toggle('flip');
          else if (kind === 'fx'){ if (fx[a1]) fx[a1](el, 6); }
          else if (kind === 'talk') el.classList.add('saying');                    // konuşanın üstünde balon; cümle bitene kadar durur
          else if (kind === 'feel'){ $$('.sb-mark', el).forEach(x => x.remove()); el.insertAdjacentHTML('beforeend', `<span class="sb-mark">${sbSprite(a1)}</span>`); }
          else { retrigger(el, 'c-' + kind); el.addEventListener('animationend', () => el.classList.remove('c-' + kind), { once: true }); }
        });
      }
      // "…" says the duck. → ördeğin üstünde konuşma balonu çıkar (ipucu yazılmamışsa bile).
      const speakerOf = line => { const m = /\bsays? (?:the )?(\{N\}|[A-Za-z]+)/.exec(line || ''); if (!m) return ''; const id = m[1] === '{N}' ? 'hero' : m[1].toLowerCase(); return id === 'bees' ? 'b1' : id; };
      const mark = k => {
        $$('.sb-a.saying', b).forEach(el => el.classList.remove('saying'));
        $$('.sb-mark', b).forEach(el => el.remove());
        $$('.l', box).forEach(el => {
          const on = el.dataset.l === String(k);
          el.classList.toggle('on', on);
          if (on){ el.hidden = false; el.classList.add('seen'); try { box.scrollTop = Math.max(0, el.offsetTop - box.offsetTop - 8); } catch (e) {} }
        });
        curLine = k === 'y' ? (F ? F.yes : C ? C.say : '') : k === 'q' ? '' : (pg.t[k] || '');
        (pg.c || []).forEach(c => { if (String(c[0]) === String(k)) act(c[1], c[2], c[3], c[4], c[5]); });
        const who = speakerOf(k === 'y' ? (F && F.yes) : pg.t[k]);
        if (who) act(who, 'talk');
      };
      let rd = 0, mode = 'read', miss = 0, pendName = '';
      // Cümleler sırayla, aralarında kısa bir nefesle okunur; okunan cümle işaretlenir.
      // Okuma sürerken dokunulan resmin adı cümle bitince söylenir (anlatım yarıda kesilmez, çocuğun dokunuşu da karşılıksız kalmaz).
      async function read(list){
        const my = ++rd, step = T.step;
        for (const it of list){
          mark(it[0]);
          await T.beat([['en', it[1]]], calm ? 0 : 900);
          if (!T.alive || step !== T.step || my !== rd) return false;
          if (pendName){ const n = pendName; pendName = ''; await T.talk([['en', A(n)]], T.line); if (!T.alive || step !== T.step || my !== rd) return false; }
          await wait(calm ? 560 : 620);                         // cümleler arasında nefes: küçük çocuk duyduğunu resimle eşleştirsin (uyku sesi zaten yavaştır)
          if (!T.alive || step !== T.step || my !== rd) return false;
        }
        return true;
      }
      const targets = () => F ? $$(`.sb-a[data-id="${F.id}"]`, b) : [];
      const hint = () => targets().forEach(el => el.classList.add('hint'));
      function showNext(){
        if (calm){ mode = 'done'; mark(-1); const tok = T.step; T.whenActive().then(() => { if (T.alive && tok === T.step) T.later(() => { pageNo++; next(); }, 380); }); return; }
        mode = 'done'; mark(-1); nextBtn.hidden = false;
        T.demo = () => pointHand(nextBtn);
        T.picDemo();
        T.setIdle([() => retrigger(nextBtn, 'hop'), () => pointHand(nextBtn)]);
      }
      function askFind(){
        mode = 'find'; mark('q'); $('.sb', b).dataset.want = F.id;          // testler ve yardımcı teknolojiler için: aranan şey
        targets().forEach(t => { t.style.zIndex = 400; t.classList.add('want'); });                  // aranan şey öbür resimlerin arkasında kalmaz: görünür ve dokunulur
        const q = [['en', tx(F.ask)]];
        T.talk(q, q);
        T.demo = () => pointHand(targets()[0]);
        T.picDemo();
        // Önce çocuk kendisi arasın; beklerse soru yinelenir ve el gösterir, sonra aranan şey parlar.
        T.setIdle([() => { T.talk(q, q); T.demo(); }, hint]);
      }
      // Sayma sayfası: düğme hemen gelir (sayma isteğe bağlıdır); dokunulan her resim sırayla sayılır.
      const cnts = () => C ? $$(`.sb-a[data-id="${C.id}"]`, b) : [];
      function askCount(){
        mode = 'count'; mark('q'); nextBtn.hidden = false; $('.sb', b).dataset.count = C.id; $('.sb', b).dataset.n = CN;
        const q = [['en', SB_COUNT]];
        T.talk(q, q);
        T.demo = () => pointHand(cnts()[0]);
        T.picDemo();
        T.setIdle([() => { T.talk(q, q); cnts().forEach((el, k) => T.later(() => retrigger(el, 'poke'), k * 140)); }, () => retrigger(nextBtn, 'hop')]);
      }
      T.later(() => read(all).then(ok => { if (!ok || !T.alive) return; if (F) askFind(); else if (C) askCount(); else showNext(); }), calm ? 420 : 500);
      viewActs.replay = viewActs.sbread = () => {             // metne ya da hoparlöre dokununca sayfa baştan okunur
        if (calm || mode === 'read' || mode === 'won' || !T.ready()) return;
        sfx.tap(); T.resume();
        if (mode === 'find') read(all.concat([['q', tx(F.ask)]]));
        else if (mode === 'count') read(all.concat([['q', SB_COUNT]]));
        else if (mode === 'counted') read(all.concat([['y', C.say]])).then(ok => { if (ok) mark(-1); });
        else read(all.concat(F ? [['y', tx(F.yes)]] : [])).then(ok => { if (ok) mark(-1); });
      };
      viewActs.sbtap = el => {
        const ac = pg.a[+el.dataset.n], o = ac[4] || {}, w = o.k && WORD[o.k], nm = sbName(ac, H), ws = w || sbWord(ac, H);
        if (C && el.dataset.id === C.id && (mode === 'count' || mode === 'counted')){
          retrigger(el, 'poke');
          if (el.dataset.c){ sfx.bar(numNote(+el.dataset.c)); if (!T.speaking) T.say([['en', NUMSAY(+el.dataset.c)]]); return; }
          const k = ++counted; el.dataset.c = k; el.insertAdjacentHTML('beforeend', `<b class="sb-num">${k}</b>`); sfx.pop(); sfx.bar(numNote(k)); rd++;
          $('.sb', b).dataset.counted = k;
          if (k < CN){ T.say([['en', NUMSAY(k)]]); return; }
          mode = 'counted'; mark('y'); sfx.good(); confettiAt(el, 18); cnts().forEach(x => fx.sparkles(x, 3));
          const nw = WORD[NUMK(CN)]; know(nw.key, true); if (got.indexOf(nw) < 0) got.push(nw);
          const y = [['en', NUMSAY(k)], ['en', C.say]];
          T.talk(y, y).then(ok => { if (ok && T.alive && mode === 'counted') mark(-1); });
          T.demo = () => pointHand(nextBtn);
          T.setIdle([() => retrigger(nextBtn, 'hop'), () => pointHand(nextBtn)]);
          return;
        }
        if (mode === 'find' && el.dataset.id === F.id){
          if (!T.ready()) return;
          mode = 'won'; rd++; delete $('.sb', b).dataset.want; sfx.good(); targets().forEach(t => t.classList.remove('hint', 'want'));
          fx.sparkles(el, 10); confettiAt(el, 18);
          if (w){ know(w.key, miss === 0); if (got.indexOf(w) < 0) got.push(w); }
          const mv = F.move;
          if (mv) targets().forEach(t => {
            t.style.left = mv.to[0] + '%'; t.style.top = mv.to[1] + '%';
            if (mv.w) t.style.width = mv.w + '%';
            if (mv.r != null){ t.style.rotate = mv.r + 'deg'; if (Math.abs(mv.r) <= 45) t.style.transformOrigin = '0 -50%'; }
            if (mv.z) t.style.zIndex = mv.z;
            if (mv.hide) T.later(() => t.classList.add('gone'), 1100);
          });
          (F.cue || []).forEach(c => act(c[0], c[1], c[2], c[3], c[4]));
          if (F.sfx) T.later(() => act('sfx', F.sfx), mv ? 950 : 250);
          else if (F.snd || w) T.later(() => sfx.of(F.snd || w.key), 300);
          mark('y');
          after(Promise.all([T.talk([['en', tx(F.yes)]]), wait(mv || F.cue ? 1700 : 1000)]).then(x => x[0]), showNext, 300);
          return;
        }
        retrigger(el, 'poke');
        if (calm) return;                                      // uyku masalında ses çıkmaz: yalnızca hafif bir kıpırtı
        if (!ws || !sfx.of(ws.key)) sfx.tap();
        if (mode === 'read'){ if (nm) pendName = nm; return; }   // anlatım sürerken söz kesilmez: ad, cümle bitince söylenir
        if (mode === 'won') return;
        if (mode === 'find'){
          miss++; if (miss >= 2) hint();
          const q = [['en', tx(F.ask)]];
          T.talkSoon((nm ? [['en', A(nm)]] : []).concat(q), q);
          return;
        }
        if (nm) T.say([['en', A(nm)]]);
      };
      viewActs.next = () => { if ((mode !== 'done' && mode !== 'count' && mode !== 'counted') || !T.ready()) return; sfx.tap(); pageNo++; next(); };
    }
    // Seçim sayfası: resimli kartlar; hangisine dokunulursa hikâye oradan sürer (yanlış seçenek yoktur).
    function choose(kind, ask, opts, card, then){
      leaf();
      const b = frame(bar(pageNo, TOTAL)), prompt = [['en', ask]];
      b.innerHTML = `<div class="sb sb-choose turn"><p class="sb-ask" lang="en">${ask}</p><div class="sb-cards" id="field" data-kind="adv" data-step="${kind}">${opts.map((o, k) => `<button class="sb-card adv-opt" data-act="advpick" data-k="${k}" aria-label="${o.label || o.n}">${card(o)}<b lang="en">${o.label || o.n}</b></button>`).join('')}</div></div>`;
      T.talk(prompt, prompt);
      T.demo = () => hopSeq($('#field'));
      T.picDemo();
      let done = false;
      viewActs.advpick = el => {
        if (done || !T.ready()) return;
        done = true; const o = opts[+el.dataset.k];
        el.classList.add('chosen'); sfx.good(); confettiAt(el, 16);
        after(T.talk([['en', o.say]]), () => then(o), 450);
      };
      T.setIdle([() => { T.talk(prompt); hopSeq($('#field')); }]);
    }
    const seq = (pages, done) => { let k = 0; const go = () => { if (k < pages.length) page(pages[k++], go); else done(); }; go(); };
    const end = () => { words = got; finish(); };
    const thumb = o => plate(o.card, true);
    if (!branch){ cover(() => seq(calm ? ST.pages : withEnd(ST.pages), end)); return; }
    cover(() => choose('hero', ST.heroAsk, SB_HEROES, o => `<span class="sb-face">${sbSprite(o.e)}</span>`, h => {
      H = h;
      seq(ST.open, () => choose('place', tx(ST.placeAsk), ST.places, thumb, P => {
        seq(P.pages, () => choose('fork', tx(P.fork.ask), [P.fork.a, P.fork.b], thumb, br => seq(br.pages.concat(ST.close), end)));
      }));
    }));
  }
  let finished = false;
  function finish(){
    if (finished) return; finished = true;
    let rw = pathFinish(stop.id);
    if (warm && S.warm !== today()){ S.warm = today(); const P = petRec(); P.treats += 1; save(); rw = { treat: 1, icon: '🦴' }; }   // ısınma: günde bir kez, 1 mama
    const b = frame(bar(99, 0));
    b.innerHTML = tellHTML() + stopDoneHTML((warm || unit) ? stop : i, words, rw); fitLearned(b);
    const calm = !!(stop.story && stop.story.calm);
    if (calm){ const a = $('#act'); if (a) a.classList.add('nightly'); const ic = $('.stop-done-ico', b); if (ic) ic.insertAdjacentHTML('afterend', '<p class="tale-end" lang="en">The end</p>'); }
    const moral = stop.type === 'adventure' && SB_MORAL[stop.id];
    if (moral){ const at = $('.tale-end', b) || $('.stop-done-ico', b); if (at) at.parentElement.classList.add('has-moral'); if (at) at.insertAdjacentHTML('afterend', `<button class="moral" data-act="moral"><span class="moral-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21C5 16 2 12.5 2 8.6 2 5.5 4.4 3.2 7.3 3.2c2 0 3.7 1.1 4.7 2.9 1-1.8 2.7-2.9 4.7-2.9 2.9 0 5.3 2.3 5.3 5.4 0 3.9-3 7.4-10 12.4z" fill="currentColor"/></svg></span><span><b lang="en">${moral[0]}</b>${S.settings.showTr ? `<i lang="tr">${moral[1]}</i>` : ''}</span></button>`);
      viewActs.moral = el => { retrigger(el, 'bounce'); if (!T.speaking) T.say([['en', moral[0]]]); }; }
    T.bubble(calm ? '<b lang="en">Good night!</b>' : '<b lang="en">You did it!</b>');
    if (calm){ if (LULL.on) lullLinger(); else sfx.lull(); } else { sfx.win(); confettiBig(); cheerNini(); }
    viewActs.rhear = el => { const w = WORD[el.dataset.key]; sfx.tap(); retrigger(el, 'bounce'); T.say([['en', A(say(w))]]); };
    const line = calm ? [['en', SB_END]].concat(moral ? [['pause', 500], ['en', moral[0]], ['pause', 400]] : [], [['en', 'Good night!'], ['en', 'Sweet dreams!']])
      : (rw && rw.big ? [['en', 'You finished it all!'], ['en', 'A big gift for your pet!']] : [['en', 'You did it!']].concat(rw ? [['en', rw.treat ? 'A treat for your pet!' : 'A gift for your pet!']] : [])).concat(moral ? [['pause', 400], ['en', moral[0]]] : []);
    if (rw && rw.big && !calm) T.later(confettiBig, 900);
    const said = T.talk(line, line);
    if (calm && DARK.on) darkStoryEnd(stop.id, said);
    T.demo = () => pointHand($('.big-round.go'));
  }
  if (stop.type === 'chant') chant(); else if (stop.type === 'review') quiz(); else if (stop.type === 'qa') qa(); else if (stop.type === 'says') says(); else if (stop.type === 'book') book(); else if (stop.type === 'sort') sortGame(); else if (stop.type === 'count') countGame(); else if (stop.type === 'paint') paintGame(); else if (stop.type === 'adventure') adventure();
  else if (stop.type === 'touch') touchGame(); else if (stop.type === 'train') trainGame(); else if (stop.type === 'rocket') rocketGame(); else if (stop.type === 'cake') cakeGame(); else if (stop.type === 'pop') popGame(); else if (stop.type === 'song') songGame(); else if (stop.type === 'trace' || stop.type === 'ltrace') traceGame(); else if (stop.type === 'fill') fillGame(); else if (stop.type === 'hop') hopGame();
  else if (stop.type === 'shadow') shadowGame(); else if (stop.type === 'hide') hideGame(); else if (stop.type === 'dress') dressGame();
  else if (G79[stop.type]) G79[stop.type]({ T, stop, frame, bar, finish, after, setWords: ws => { words = ws; } });
  else teach();
}
```

### 4.4 Ders sonu / başarı / ödül ekranı
#### Bitiş ekranı (stopDoneHTML)
`index.html` satır 11604–11622

```js
function fitLearned(root){
  const run = () => $$('.learned-row .r-item b', root).forEach(b => { b.style.fontSize = ''; let f = parseFloat(getComputedStyle(b).fontSize); while (b.scrollWidth > b.clientWidth + .5 && f > 8){ f -= .5; b.style.fontSize = f + 'px'; } });
  run(); try { document.fonts.ready.then(run); } catch (e) {}
}
// Durak bitiş ekranı (öğren, tekerleme, hikâye ve market durakları ortak kullanır).
function stopDoneHTML(i, words, rw){
  const stop = typeof i === 'number' ? PATH[i] : i, task = homeTask(stop);
  // Aynı konuda sıradaki durak; konu bittiyse (kitap ve yazma dersi dışında) "Oyna"nın göstereceği sıradaki konu.
  let nx = typeof i === 'number' ? nextIdx(i) : -1;
  if (typeof i === 'number' && nx < 0 && stop.g != null && ['adventure', 'bedtime'].indexOf(GROUPS[stop.g].id) < 0 && !isWrite(stop)){ const t = playTarget(); if (t > -1 && !isDone(t)) nx = t; }
  const nextStop = nx > -1;
  return `<div class="act-main done-main"><div class="stop-done"><span class="stop-done-ico emo">${stop.icon}</span><div class="rating">${[0, 1, 2].map(k => `<span class="on" style="animation-delay:${.2 + k * .2}s">${star()}</span>`).join('')}</div>
    ${rw ? `<div class="gift${rw.big ? ' big' : ''}" id="gift">${rw.big ? `<span class="gift-ico gift-big emo">${rw.big}</span>` : ''}<span class="gift-ico emo">${rw.icon}</span>${rw.treat ? `<b>×${rw.treat}</b>` : ''}<span class="gift-to emo">${petRec().kind ? PET_KINDS[petRec().kind].icon : '🐾'}</span></div>` : ''}
    <div class="learned-row ${(words || []).length > 4 ? 'many' : 'few'}${(words || []).length > 6 ? ' lots' : ''}">${(words || []).map(w => `<button class="r-item" data-act="rhear" data-key="${w.key}"><span class="pic" aria-hidden="true">${pic(w, w.num > 10)}</span><b lang="en">${/^[a-z]{8,}$/i.test(say(w)) ? `<span class="lg">${say(w)}</span>` : say(w)}</b></button>`).join('')}</div></div></div>
    ${task ? `<button class="home-task" data-act="hometask" data-g="${GROUPS[stop.g].id}" data-n="${stop.gn}" lang="tr"><span class="emo" aria-hidden="true">🏠</span><span>Evde deneyin</span></button>` : ''}
    <div class="go-row end-row"><div class="end-actions"><button class="big-act" data-act="exit"><span class="big-round">${ICON.home}</span><span>Ana sayfa</span></button>
    ${rw ? `<button class="big-act" data-act="pet"><span class="big-round"><span class="emo">${petRec().kind ? PET_KINDS[petRec().kind].icon : '🐾'}</span></span><span>Dostum</span></button>` : ''}
    ${nextStop ? `<button class="big-act" data-act="nextstop" data-i="${nx}"><span class="big-round go">${ICON.play}</span><span>Sıradaki</span></button>` : `<button class="big-act" data-act="again"><span class="big-round go">${ICON.again}</span><span>Tekrar</span></button>`}</div></div>`;
}
```
Ödül ve ilerleme kaydı (`rewardOf`, `pathFinish`) 4.2'deki "İlerleme…" bölümündedir.


### 4.5 Ortak UI bileşenleri
#### Arayüz simgeleri (ICON), Nini maskotu (owlSVG), sandık ve şekil çizimleri
`index.html` satır 3171–3255

```js
/* ================= çizimler ================= */
const STAR_PTS = '50,6 61.2,36.6 93.7,37.8 68.1,57.9 77,89.2 50,71 23,89.2 31.9,57.9 6.3,37.8 38.8,36.6';
const star = cls => `<svg class="star-ico ${cls || ''}" viewBox="0 0 100 100" aria-hidden="true"><polygon class="st" points="${STAR_PTS}"/></svg>`;
const ICON = {
  shuffle:'<svg class="b-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3.5c3 0 4.4 1.6 5.5 5s2.5 5 5.5 5H21M3 17h3.5c1.6 0 2.8-.5 3.6-1.4M14.4 8.4C15.2 7.5 16.4 7 18 7H21M18 4l3 3-3 3M18 14l3 3-3 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  print:'<svg class="b-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3.8h10V9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><rect x="2.8" y="8.6" width="18.4" height="9" rx="2.4" fill="currentColor"/><rect x="7" y="14" width="10" height="6.6" rx="1" fill="#fff" stroke="currentColor" stroke-width="2"/><circle cx="17.6" cy="11.6" r="1.1" fill="#fff"/></svg>',
  back:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4.5 7.5 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  speaker:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.2h3.8L12.5 5v14l-5.2-4.2H3.5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M16 8.6a4.8 4.8 0 0 1 0 6.8M18.7 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></svg>',
  play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.8v14.4L19 12z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  stop:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/></svg>',
  again:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 4v4.5H9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  home:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11.4 12 4.2l8.5 7.2M6 9.8V20h4.4v-5.4h3.2V20H18V9.8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cross:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg>',
  check:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sticker:'<svg viewBox="0 0 24 24" aria-hidden="true"><path class="stk" d="M5 3.5h10.5l5 5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z"/><path class="stk-fold" d="M15.5 3.5V7a1.5 1.5 0 0 0 1.5 1.5h3.5z"/></svg>',
  gear:'<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><rect x="10.2" y="1.6" width="3.6" height="20.8" rx="1.3"/><rect x="10.2" y="1.6" width="3.6" height="20.8" rx="1.3" transform="rotate(45 12 12)"/><rect x="10.2" y="1.6" width="3.6" height="20.8" rx="1.3" transform="rotate(90 12 12)"/><rect x="10.2" y="1.6" width="3.6" height="20.8" rx="1.3" transform="rotate(135 12 12)"/><circle cx="12" cy="12" r="7.2"/></g><circle class="gear-hole" cx="12" cy="12" r="2.9"/></svg>'
};
// Nini: katmanlı, boyalı baykuş. Parçalar (baş, göz, göz kapağı, gaga, kanat, gövde) ayrı ayrı canlandırılır.
// Renk geçişleri sayfada bir kez tanımlanır (NINI_DEFS); bütün Nini çizimleri onları kullanır.
const NINI_DEFS = `<svg id="nini-defs" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<radialGradient id="ng-body" cx=".36" cy=".24" r=".95"><stop offset="0" stop-color="#C98F58"/><stop offset=".5" stop-color="#9C6538"/><stop offset="1" stop-color="#5F3A20"/></radialGradient>
<radialGradient id="ng-head" cx=".36" cy=".2" r=".95"><stop offset="0" stop-color="#D49A62"/><stop offset=".5" stop-color="#A66C3C"/><stop offset="1" stop-color="#68401F"/></radialGradient>
<radialGradient id="ng-belly" cx=".42" cy=".22" r=".9"><stop offset="0" stop-color="#FFF6DE"/><stop offset=".6" stop-color="#FBE0AE"/><stop offset="1" stop-color="#E3B678"/></radialGradient>
<radialGradient id="ng-face" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#FFF3D6"/><stop offset=".7" stop-color="#F6D9A6"/><stop offset="1" stop-color="#DDB077"/></radialGradient>
<linearGradient id="ng-wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8E5A31"/><stop offset="1" stop-color="#4F2F19"/></linearGradient>
<radialGradient id="ng-eye" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".75" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D9E2F2"/></radialGradient>
<radialGradient id="ng-iris" cx=".5" cy=".62" r=".62"><stop offset="0" stop-color="#FFD84A"/><stop offset=".55" stop-color="#FFB21E"/><stop offset="1" stop-color="#D9780A"/></radialGradient>
<radialGradient id="ng-pupil" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#3A3050"/><stop offset="1" stop-color="#14101F"/></radialGradient>
<linearGradient id="ng-beak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC94A"/><stop offset="1" stop-color="#F28A14"/></linearGradient>
<linearGradient id="ng-beak2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8780F"/><stop offset="1" stop-color="#C85A08"/></linearGradient>
<linearGradient id="ng-foot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB93A"/><stop offset="1" stop-color="#E8780F"/></linearGradient>
<linearGradient id="ng-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C08A52"/><stop offset="1" stop-color="#9A6236"/></linearGradient>
</defs></svg>`;
function owlSVG(cls){
  const eye = cx => `<g class="n-eye">
<circle cx="${cx}" cy="96" r="34" fill="#7A4A26"/><circle cx="${cx}" cy="96" r="30.5" fill="url(#ng-eye)"/>
<g class="n-look"><circle cx="${cx}" cy="98" r="22.5" fill="url(#ng-iris)"/><circle cx="${cx}" cy="98" r="22.5" fill="none" stroke="#B8610A" stroke-width="1.6" opacity=".55"/>
<circle cx="${cx}" cy="99" r="15.5" fill="url(#ng-pupil)"/><circle cx="${cx + 7}" cy="90" r="6.2" fill="#fff"/><circle cx="${cx - 6.5}" cy="105" r="2.8" fill="#fff" opacity=".85"/></g>
<circle class="n-lid" cx="${cx}" cy="96" r="34.5" fill="url(#ng-lid)"/>
<path class="n-happy" d="M${cx - 22} 104q22 -26 44 0" fill="none" stroke="#3A2212" stroke-width="6.5" stroke-linecap="round"/></g>`;
  return `<svg class="owl nini ${cls || ''}" viewBox="0 0 240 ${cls === 'sb-nini' ? 252 : 264}" aria-hidden="true">
<ellipse class="n-shadow" cx="120" cy="250" rx="66" ry="9" fill="#1E2A4A" opacity=".16"/>
<g class="n-all">
<path class="n-foot" d="M78 236q-14 2 -16 13q8 4 15 -2q4 7 12 2q8 5 12 -3q-3 -12 -23 -10Z" fill="url(#ng-foot)" stroke="#B85C08" stroke-width="2"/>
<path class="n-foot" d="M162 236q14 2 16 13q-8 4 -15 -2q-4 7 -12 2q-8 5 -12 -3q3 -12 23 -10Z" fill="url(#ng-foot)" stroke="#B85C08" stroke-width="2"/>
<g class="n-wing n-wing-l"><path d="M44 138C12 150 6 200 34 226C40 214 43 204 50 214C54 196 58 160 44 138Z" fill="url(#ng-wing)"/><path d="M30 178q6 14 4 30M40 166q6 18 5 36" fill="none" stroke="#3E2413" stroke-width="2.4" stroke-linecap="round" opacity=".55"/></g>
<g class="n-wing n-wing-r"><path d="M196 138C228 150 234 200 206 226C200 214 197 204 190 214C186 196 182 160 196 138Z" fill="url(#ng-wing)"/><path d="M210 178q-6 14 -4 30M200 166q-6 18 -5 36" fill="none" stroke="#3E2413" stroke-width="2.4" stroke-linecap="round" opacity=".55"/></g>
<g class="n-body"><ellipse cx="120" cy="170" rx="82" ry="76" fill="url(#ng-body)"/><ellipse cx="120" cy="184" rx="54" ry="56" fill="url(#ng-belly)"/>
<path d="M92 168q9 9 18 0q10 9 20 0q9 9 18 0M84 190q9 9 18 0q9 9 18 0q9 9 18 0q9 9 18 0M96 212q8 8 16 0q8 8 16 0q8 8 16 0" fill="none" stroke="#D9A866" stroke-width="3.4" stroke-linecap="round" opacity=".8"/></g>
<g class="n-head">
<path d="M42 70C36 40 40 18 50 8C62 24 78 34 96 40ZM198 70C204 40 200 18 190 8C178 24 162 34 144 40Z" fill="url(#ng-wing)"/>
<path d="M50 26q8 14 22 22M190 26q-8 14 -22 22" fill="none" stroke="#C98F58" stroke-width="3" stroke-linecap="round" opacity=".7"/>
<ellipse cx="120" cy="94" rx="92" ry="74" fill="url(#ng-head)"/>
<path d="M120 46C150 30 196 50 200 96C204 134 170 152 120 146C70 152 36 134 40 96C44 50 90 30 120 46Z" fill="url(#ng-face)"/>
<ellipse cx="72" cy="42" rx="26" ry="9" fill="#fff" opacity=".16" transform="rotate(-24 72 42)"/>
<circle cx="46" cy="126" r="11" fill="#FF8FA3" opacity=".6"/><circle cx="194" cy="126" r="11" fill="#FF8FA3" opacity=".6"/>
${eye(80)}${eye(160)}
<path class="n-beak-lo" d="M108 124q12 12 24 0q-4 16 -12 17q-8 -1 -12 -17Z" fill="url(#ng-beak2)"/>
<path d="M104 118q16 -12 32 0q-6 12 -16 18q-10 -6 -16 -18Z" fill="url(#ng-beak)" stroke="#C0640A" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="115" cy="119" rx="5" ry="2.4" fill="#fff" opacity=".55"/>
</g></g></svg>`;
}
function chestSVG(cls){
  const ln = 'stroke:var(--line)';
  return `<svg class="chest ${cls || ''}" viewBox="0 0 140 124" aria-hidden="true">
<rect x="12" y="58" width="116" height="58" rx="8" style="fill:#C27B3E;${ln}" stroke-width="4"/>
<path d="M40 60V114M100 60V114" style="stroke:#9A5C2B" stroke-width="4"/>
<rect x="12" y="74" width="116" height="10" style="fill:#FFC52E;${ln}" stroke-width="3"/>
<rect x="58" y="66" width="24" height="27" rx="5" style="fill:#FFC52E;${ln}" stroke-width="3.5"/><circle cx="70" cy="78" r="3.6" style="fill:#1E2A4A"/><path d="M70 80v6" style="stroke:#1E2A4A" stroke-width="3" stroke-linecap="round"/>
<g class="lid"><path d="M12 60V44Q12 16 70 16Q128 16 128 44V60Z" style="fill:#D58A48"/><path d="M52 18V60M88 18V60" style="stroke:#FFC52E" stroke-width="7"/><path d="M12 60V44Q12 16 70 16Q128 16 128 44V60Z" style="fill:none;${ln}" stroke-width="4" stroke-linejoin="round"/></g>
</svg>`;
}
function shapeSVG(s, fill){
  const st = `style="fill:${fill};stroke:var(--line)" stroke-width="5.5" stroke-linejoin="round"`;
  const body = {
    circle:`<circle cx="50" cy="50" r="40" ${st}/>`,
    square:`<rect x="13" y="13" width="74" height="74" rx="6" ${st}/>`,
    triangle:`<polygon points="50,9 93,87 7,87" ${st}/>`,
    rectangle:`<rect x="5" y="25" width="90" height="50" rx="6" ${st}/>`,
    star:`<polygon points="${STAR_PTS}" ${st}/>`,
    heart:`<path d="M50 88C20 67 6 50 6 32C6 18 17 8 30 8C40 8 47 14 50 22C53 14 60 8 70 8C83 8 94 18 94 32C94 50 80 67 50 88Z" ${st}/>`,
    oval:`<ellipse cx="50" cy="50" rx="44" ry="29" ${st}/>`,
    diamond:`<polygon points="50,5 88,50 50,95 12,50" ${st}/>`
  }[s];
  return `<svg class="shape" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
}
```
#### Emoji → Fluent 3B atlas eşlemesi (artify)
`index.html` satır 3256–3284 · `ART` veri satırı kısaltıldı (yalnız veri)

```js
/* ---------- resimler: her cihazda aynı görünen 3B çizimler ----------
   Emojiler art/ klasöründeki atlaslardan (Microsoft Fluent Emoji 3D, MIT) çizilir. Atlas yüklenemezse
   (ör. sayfa tek dosya olarak açıldıysa) cihazın kendi emojisi görünür. Harita: tools/make-art.py */
const ART = {…emoji → [atlas, sütun, satır] haritası, 5147 karakter; tools/make-art.py üretir…};
function artify(el){
  if (el.classList.contains('art')) return;
  const m = ART[el.textContent.trim().replace(/\uFE0F/g, '')];
  if (!m) return;
  if (el.matches('.ph-icon,.f-badge')){ el.innerHTML = `<span class="emo">${el.textContent}</span>`; el.classList.remove('emo'); return; }
  if (el.textContent.trim().replace(/\uFE0F/g, '') === '🦉'){ el.innerHTML = owlSVG(); el.classList.add('art', 'nini-emo'); return; }   // baykuş her yerde Nini'dir
  el.style.setProperty('--a', `url(art/a${m[0]}.webp)`);
  el.style.setProperty('--ax', m[1]); el.style.setProperty('--ay', m[2]);
  el.classList.add('art');
}
function startArt(){
  if (!Object.keys(ART).length || !window.MutationObserver) return;
  const probe = new Image();
  probe.onload = () => {
    document.body.classList.add('has-art');
    const scan = root => {
      if (root.nodeType !== 1) return;
      if (root.classList.contains('emo')) artify(root);
      root.querySelectorAll('.emo').forEach(artify);
    };
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true });
    scan(document.body);
  };
  probe.src = 'art/a0.webp';
}
```
#### Görsel geri bildirim: bildirim, altyazı, yeniden tetikleme, dokunma halkası, sayfa çevirme, konfeti/parçacık motoru, pencere (modal)
`index.html` satır 3895–4186

```js
/* ================= görsel geri bildirim ================= */
const toastEl = $('#toast');
let toastT = 0;
function toast(msg, big){
  toastEl.textContent = msg;
  toastEl.className = big ? 'big' : '';
  void toastEl.offsetWidth;
  toastEl.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove('show'), big ? 1400 : 2200);
}
const capEl = $('#caption');
const srLive = $('#sr-live');
// Ekran okuyucular için: odak modunda söylenen cümle sessiz bir canlı bölgeye yazılır.
function announce(text){ if (srLive && document.body.classList.contains('focus-mode')) srLive.textContent = text; }
let capT = 0;
function caption(text, lang){
  capEl.innerHTML = ICON.speaker + `<span lang="${lang === 'tr' ? 'tr' : 'en'}"></span>`;
  capEl.querySelector('span').textContent = text;
  capEl.classList.add('show');
  clearTimeout(capT);
  capT = setTimeout(() => capEl.classList.remove('show'), 1600 + text.length * 45);
}
function retrigger(el, cls){ el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
// Yanlış/ipucu sesi çalınca Nini düşünür (başını eğer). Oyunların hepsi bu sesi kullandığı için tek yerden bağlanır.
{ const hmm = sfx.hmm; sfx.hmm = function(){ try { thinkNini(); } catch (e) {} return hmm.apply(this, arguments); }; }
// Dokunma tepkisi: basılan düğme esneyip yerine oturur, parmağın değdiği yerde halka açılır.
// "scale" özelliği kullanılır: öğenin kendi transform'unu ve CSS canlandırmalarını bozmaz.
let lastTouchAt = Date.now();
document.addEventListener('pointerdown', () => { lastTouchAt = Date.now(); }, true);
document.addEventListener('pointerup', e => {
  if (reduced || !e.target || !e.target.closest) return;
  const el = e.target.closest('button,[data-act],.gcard,.stop');
  if (!el || el.disabled) return;
  if (el.animate) el.animate([{ scale: '1' }, { scale: '.93', offset: .25 }, { scale: '1.06', offset: .6 }, { scale: '1' }], { duration: 300, easing: 'ease-out' });
  const r = document.createElement('span'); r.className = 'tap-ring'; r.setAttribute('aria-hidden', 'true');
  r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
  document.body.appendChild(r); setTimeout(() => r.remove(), 460);
}, true);
// Sayfa çevirme: bir etkinliğin içinde sayfa değişince (oyun #app içindeki etkinlik ekranını baştan kurar) eski sayfanın
// kendisi kapalı bir gölge köke taşınır ve sol kenarından ciltli kitap sayfası gibi sola çevrilir; yeni sayfa altında hazır durur.
// Başka ekrana geçişte (go) çevrilmez; orada kendi kayma geçişi vardır. Eski öğeler sayfadan çıktığı için oyun kodu onları görmez.
let leafSheets = null, lastGo = 0;
function pageTurn(oldAct, newBody){
  $$('.page-leaf').forEach(n => n.remove());
  const oldBody = oldAct.querySelector('.act-body'), r = newBody.getBoundingClientRect();
  if (!oldBody || r.width < 40 || r.height < 40) return;
  const host = document.createElement('div'); host.className = 'page-leaf'; host.setAttribute('aria-hidden', 'true');
  host.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  const root = host.attachShadow({ mode: 'closed' });
  const extra = '*,*::before,*::after{animation:none!important;transition:none!important}.gone,.hidden{visibility:hidden}'
    + '.leaf{position:absolute;inset:0;transform-origin:0 50%;border-radius:4px 18px 18px 4px;overflow:hidden;backface-visibility:hidden;box-shadow:0 0 0 rgba(20,30,60,0)}'
    + '.leaf::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,rgba(20,30,60,.18),rgba(20,30,60,0) 18%,rgba(255,255,255,0) 72%,rgba(255,255,255,.28))}'
    + '.lf-c{display:contents!important}.lf-body{width:100%!important;height:100%!important;flex:none!important;overflow:hidden!important;box-sizing:border-box}';
  try {
    if (!leafSheets && root.adoptedStyleSheets && window.CSSStyleSheet && CSSStyleSheet.prototype.replaceSync){
      const a = new CSSStyleSheet(); a.replaceSync($$('style').map(st => st.textContent).join('\n'));
      const b = new CSSStyleSheet(); b.replaceSync(extra); leafSheets = [a, b];
    }
  } catch (e){ leafSheets = null; }
  if (leafSheets) root.adoptedStyleSheets = leafSheets;
  else { $$('style').forEach(st => root.appendChild(st.cloneNode(true))); const st = document.createElement('style'); st.textContent = extra; root.appendChild(st); }
  root.innerHTML += NINI_DEFS;                                   // Nini'nin renk geçişleri gölge kökün içinde de bulunsun
  const bg = [newBody.closest('.act'), document.body].map(e => e && getComputedStyle(e).backgroundColor).find(c => c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) || '#AEE2FF';
  const leaf = document.createElement('div'); leaf.className = 'leaf'; leaf.style.background = bg;
  const wrap = document.createElement('div'); wrap.className = document.body.className + ' lf-c';
  const actC = document.createElement('div'); actC.id = 'act'; actC.className = oldAct.className + ' lf-c';
  oldBody.classList.add('lf-body');
  actC.appendChild(oldBody); wrap.appendChild(actC); leaf.appendChild(wrap); root.appendChild(leaf);
  document.body.appendChild(host);
  // Tek, sakin hareket: sayfa sol kenarı üstünde döner, yarıda gölgelenir, sonunda kaybolur.
  const a = leaf.animate([
    { transform: 'perspective(1600px) rotateY(0deg)', boxShadow: '0 0 0 rgba(20,30,60,0)' },
    { transform: 'perspective(1600px) rotateY(-55deg)', boxShadow: '10px 0 26px rgba(20,30,60,.25)', offset: .6 },
    { transform: 'perspective(1600px) rotateY(-90deg)', boxShadow: '10px 0 26px rgba(20,30,60,.25)' }
  ], { duration: 560, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' });
  const end = () => host.remove();
  a.onfinish = end; a.oncancel = end; setTimeout(end, 900);
}
if (!reduced && window.MutationObserver && document.body.attachShadow && document.body.animate){
  const app0 = document.getElementById('app');
  new MutationObserver(recs => {
    if (performance.now() - lastGo < 40 || document.hidden) return;
    let oldAct = null, newAct = null;
    recs.forEach(m => {
      m.removedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('act') && !n.isConnected) oldAct = oldAct || n; });
      m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('act') && n.isConnected) newAct = n; });
    });
    const nb = newAct && newAct.querySelector('.act-body');
    if (!oldAct || !nb) return;
    app0.dataset.nav = 'page';                                  // yeni sayfa ayrıca kaymasın/büyümesin: altında hazır beklesin
    try { pageTurn(oldAct, nb); } catch (e){ $$('.page-leaf').forEach(n => n.remove()); }
  }).observe(app0, { childList: true });
}
// Uzun süre dokunulmazsa Nini esner (yalnızca görüntü; ses yok).
if (!reduced) setInterval(() => {
  if (Date.now() - lastTouchAt < 28000 || document.hidden || $('.tell.talking')) return;
  lastTouchAt = Date.now();
  $$('svg.nini').forEach(o => { if (!o.closest('.party')) niniDo(o, 'yawn'); });
}, 4000);
function nope(el){ retrigger(el, 'nope'); sfx.bad(); }

const cv = $('#confetti'), cx = cv.getContext('2d');
let parts = [], craf = 0, dpr = 1;
function sizeCv(){ dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
addEventListener('resize', sizeCv); sizeCv();
function palette(){
  const cs = getComputedStyle(document.documentElement);
  return ['--c-red','--c-yellow','--c-blue','--c-green','--c-pink','--c-violet','--c-orange','--sun'].map(v => cs.getPropertyValue(v).trim() || '#FFC52E');
}
// Parçacık motoru: her parçacık yerçekimi, hava direnci ve dönmeyle hareket eder (kare hızından bağımsız, dt ile).
//   conf: kâğıt konfeti (havada takla atar, süzülür) · spark: ışıltı · heart: kalp · bubble: sabun köpüğü (yükselir, patlar)
//   drop: su damlası (yere çarpınca sıçrar) · blob: çamur / kum · crumb: kırıntı · leaf: yaprak · puff: toz bulutu · ring: halka
let fxLast = 0;
const FX_MAX = 380;
function fxAdd(o){
  if (parts.length >= FX_MAX) return;
  o.age = 0; parts.push(o);
  if (!craf){ fxLast = performance.now(); craf = requestAnimationFrame(stepC); }
}
const R01 = () => Math.random(), RR = (a, b) => a + Math.random() * (b - a);
function burst(x, y, n, spread, up){
  if (reduced) n = Math.min(n, 6);
  const cols = palette(); spread = spread || 1;
  for (let i = 0; i < n; i++){
    const a = up ? -Math.PI / 2 + RR(-.75, .75) : R01() * Math.PI * 2, sp = (up ? RR(9, 19) : RR(3, 10)) * spread;
    fxAdd({ t: 'conf', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (up ? 0 : 4), w: RR(7, 13), h: RR(9, 16), rot: R01() * 6.28, vr: RR(-.18, .18),
      spin: R01() * 6.28, vs: RR(.16, .38), sway: R01() * 6.28, c: pickOne(cols), life: RR(110, 190), round: R01() < .18 });
  }
}
const fxRect = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, r }; };
const fx = {
  ring(x, y, size, c){ if (!reduced) fxAdd({ t: 'ring', x, y, r0: size * .3, r1: size * 1.25, c: c || '#FFC52E', life: 26 }); },
  sparkles(el, n, c){
    if (!el || reduced) return; const q = fxRect(el);
    for (let i = 0; i < (n || 8); i++) fxAdd({ t: 'spark', x: q.x + RR(-.5, .5) * q.w, y: q.y + RR(-.5, .5) * q.h, vx: RR(-.4, .4), vy: RR(-1.1, -.2), s: RR(7, 15), rot: R01() * 1.5, c: c || '#FFD84D', life: RR(26, 46), wait: i * 2.2 });
  },
  hearts(el, n){
    if (!el || reduced) return; const q = fxRect(el);
    for (let i = 0; i < (n || 5); i++) fxAdd({ t: 'heart', x: q.x + RR(-.3, .3) * q.w, y: q.y - q.h * .15, vx: RR(-.5, .5), vy: RR(-2.6, -1.6), s: RR(11, 18), sway: R01() * 6.28, c: pickOne(['#FF5C8A', '#FF86A8', '#FF4D6D']), life: RR(55, 80), wait: i * 5 });
  },
  bubbles(el, n){
    if (!el || reduced) return; const q = fxRect(el);
    for (let i = 0; i < (n || 8); i++) fxAdd({ t: 'bubble', x: q.x + RR(-.4, .4) * q.w, y: q.y + RR(-.1, .35) * q.h, vx: RR(-.5, .5), vy: RR(-1.5, -.6), s: RR(6, 15), sway: R01() * 6.28, life: RR(60, 120), wait: i * 3 });
  },
  rain(el){ fx.shower(el, 2600); },                                          // hikâyede yağmur: damlalar resmin üstünden düşer
  // Duş: damlalar hayvanın üstünden düşer, küvet hizasında sıçrar.
  shower(el, ms){
    if (!el || reduced) return; const q = fxRect(el), gy = q.r.bottom - q.h * .12, t0 = performance.now();
    (function rain(){
      if (performance.now() - t0 > (ms || 1300) || !el.isConnected) return;
      for (let i = 0; i < 5; i++) fxAdd({ t: 'drop', x: q.x + RR(-.42, .42) * q.w, y: q.r.top - RR(10, 60), vx: RR(-.3, .3), vy: RR(7, 10), s: RR(2.4, 3.8), gy, life: 90 });
      setTimeout(rain, 45);
    })();
  },
  splash(el, kind, cnt){
    if (!el || reduced) return; const q = fxRect(el), gy = q.r.bottom, n = cnt || 22;
    for (let i = 0; i < n; i++){
      const a = -Math.PI / 2 + RR(-1.05, 1.05), sp = RR(4, 11);
      if (kind === 'leaf') fxAdd({ t: 'leaf', x: q.x + RR(-.4, .4) * q.w, y: gy - RR(0, 20), vx: Math.cos(a) * sp * .7, vy: Math.sin(a) * sp, s: RR(9, 15), rot: R01() * 6.28, vr: RR(-.2, .2), spin: R01() * 6.28, vs: RR(.1, .22), sway: R01() * 6.28, c: pickOne(['#E0762A', '#C9571C', '#E9A23B', '#8DB83A']), life: RR(90, 150) });
      else if (kind === 'water') fxAdd({ t: 'drop', x: q.x + RR(-.25, .25) * q.w, y: gy - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: RR(2.6, 5), gy: gy + 4, life: 80 });
      else fxAdd({ t: 'blob', x: q.x + RR(-.25, .25) * q.w, y: gy - 6, vx: Math.cos(a) * sp * .8, vy: Math.sin(a) * sp * .9, s: RR(3, 7), gy: gy + 2, c: kind === 'sand' ? pickOne(['#E8C97A', '#D9B45E']) : kind === 'snow' ? pickOne(['#FFFFFF', '#E3F0FB']) : pickOne(['#7A5230', '#5E3F24', '#8B6238']), life: 90 });
    }
    fxAdd({ t: 'puff', x: q.x, y: gy - 4, s: q.w * (kind === 'mud' || kind == null ? .16 : .3), c: kind === 'water' ? 'rgba(190,225,255,' : kind === 'sand' ? 'rgba(240,215,150,' : kind === 'leaf' ? 'rgba(230,170,90,' : kind === 'snow' ? 'rgba(255,255,255,' : 'rgba(140,100,70,', life: 26 });
  },
  crumbs(el, n, cols){
    if (!el || reduced) return; const q = fxRect(el);
    for (let i = 0; i < (n || 7); i++) fxAdd({ t: 'crumb', x: q.x + RR(-.08, .08) * q.w, y: q.r.top + q.h * .56, vx: RR(-1.6, 1.6), vy: RR(-2.2, -.4), s: RR(2, 4), rot: R01() * 6, vr: RR(-.3, .3), c: pickOne(cols || ['#C98B4B', '#E3B06B', '#A86B32']), life: RR(34, 54), wait: i * 4 });
  },
  notes(el, n){
    if (!el || reduced) return; const q = fxRect(el);
    for (let i = 0; i < (n || 2); i++) fxAdd({ t: 'note', x: q.x + RR(-.3, .3) * q.w, y: q.r.top, vx: RR(-.8, .8), vy: RR(-2.4, -1.5), s: RR(18, 26), sway: R01() * 6.28, c: pickOne(['#7B5CF0', '#F0596B', '#2F9BE8', '#F2A21B']), g: pickOne(['♪', '♫']), life: RR(46, 64), wait: i * 6 });
  },
  puff(x, y, size, c){ if (!reduced) for (let i = 0; i < 4; i++) fxAdd({ t: 'puff', x: x + RR(-.25, .25) * size, y: y + RR(-.1, .1) * size, vx: RR(-.8, .8), vy: RR(-.6, 0), s: size * RR(.2, .34), c: c || 'rgba(255,255,255,', life: RR(18, 28) }); }
};
function heartPath(c, s){ c.beginPath(); c.moveTo(0, s * .32); c.bezierCurveTo(-s * 1.1, -s * .35, -s * .5, -s * 1.05, 0, -s * .42); c.bezierCurveTo(s * .5, -s * 1.05, s * 1.1, -s * .35, 0, s * .32); c.closePath(); }
function stepC(now){
  const dt = Math.min(2.2, Math.max(.4, (now - fxLast) / 16.67)); fxLast = now;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.clearRect(0, 0, innerWidth, innerHeight);
  const born = [];
  for (const p of parts){
    if (p.wait > 0){ p.wait -= dt; continue; }
    p.age += dt; p.life -= dt;
    const k = p.t, fade = Math.max(0, Math.min(1, p.life / 16));
    cx.save();
    if (k === 'conf' || k === 'leaf'){
      // Kâğıt gibi: hızlanınca hava direnci artar, takla atarken yüzeyi daralır ve yana süzülür.
      p.vy += .34 * dt; p.vx *= Math.pow(.972, dt); p.vy *= Math.pow(.978, dt);
      p.sway += .11 * dt; p.spin += p.vs * dt; p.rot += p.vr * dt;
      p.x += (p.vx + Math.sin(p.sway) * (k === 'leaf' ? 1.5 : .9)) * dt; p.y += p.vy * dt;
      const face = Math.cos(p.spin);
      cx.globalAlpha = fade; cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(1, Math.max(.12, Math.abs(face)));
      cx.fillStyle = p.c;
      if (k === 'leaf'){ const z = p.s; cx.beginPath(); cx.moveTo(-z, 0); cx.quadraticCurveTo(0, -z * .8, z, 0); cx.quadraticCurveTo(0, z * .8, -z, 0); cx.fill(); cx.strokeStyle = 'rgba(90,50,10,.45)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(-z, 0); cx.lineTo(z, 0); cx.stroke(); }
      else if (p.round){ cx.beginPath(); cx.arc(0, 0, p.w / 2, 0, 7); cx.fill(); }
      else cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      if (face < 0){ cx.fillStyle = 'rgba(0,0,0,.2)'; if (k === 'conf' && !p.round) cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }   // arka yüz biraz koyu
    } else if (k === 'spark'){
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += .05 * dt;
      const life0 = p.life0 || (p.life0 = p.life + p.age), u = p.age / life0, z = p.s * Math.sin(Math.PI * Math.min(1, u));
      cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c; cx.globalAlpha = .95;
      cx.beginPath(); for (let i = 0; i < 8; i++){ const r = i % 2 ? z * .26 : z, a2 = i * Math.PI / 4; cx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r); } cx.closePath(); cx.fill();
      cx.fillStyle = '#FFFFFF'; cx.beginPath(); cx.arc(0, 0, z * .22, 0, 7); cx.fill();
    } else if (k === 'heart'){
      p.vy *= Math.pow(.985, dt); p.sway += .12 * dt; p.x += (p.vx + Math.sin(p.sway) * .7) * dt; p.y += p.vy * dt;
      const z = p.s * Math.min(1, p.age / 7);
      cx.globalAlpha = fade; cx.translate(p.x, p.y); cx.rotate(Math.sin(p.sway) * .22);
      cx.fillStyle = p.c; heartPath(cx, z); cx.fill();
      cx.fillStyle = 'rgba(255,255,255,.55)'; cx.beginPath(); cx.ellipse(-z * .36, -z * .52, z * .16, z * .1, -.6, 0, 7); cx.fill();
    } else if (k === 'note'){
      p.vy *= Math.pow(.985, dt); p.sway += .13 * dt; p.x += (p.vx + Math.sin(p.sway) * .8) * dt; p.y += p.vy * dt;
      cx.globalAlpha = fade; cx.translate(p.x, p.y); cx.rotate(Math.sin(p.sway) * .25); cx.fillStyle = p.c;
      cx.font = `800 ${Math.round(p.s * Math.min(1, p.age / 6))}px system-ui,sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(p.g, 0, 0);
    } else if (k === 'bubble'){
      p.sway += .09 * dt; p.x += (p.vx + Math.sin(p.sway) * .5) * dt; p.y += p.vy * dt; p.vy *= Math.pow(.995, dt);
      const z = p.s * Math.min(1, p.age / 8);
      if (p.life <= 0){ for (let i = 0; i < 5; i++){ const a2 = i * 1.26 + R01(); born.push({ t: 'drop', x: p.x, y: p.y, vx: Math.cos(a2) * 1.8, vy: Math.sin(a2) * 1.8 - 1, s: 1.3, gy: 1e9, life: 14, child: 1 }); } }
      else {
        cx.translate(p.x, p.y);
        const g = cx.createRadialGradient(-z * .3, -z * .3, z * .1, 0, 0, z);
        g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(.45, 'rgba(200,235,255,.22)'); g.addColorStop(1, 'rgba(140,200,255,.5)');
        cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, z, 0, 7); cx.fill();
        cx.strokeStyle = 'rgba(120,185,245,.85)'; cx.lineWidth = 1.2; cx.stroke();
        cx.strokeStyle = 'rgba(255,255,255,.95)'; cx.lineWidth = Math.max(1, z * .14); cx.lineCap = 'round'; cx.beginPath(); cx.arc(0, 0, z * .64, 3.5, 4.5); cx.stroke();
      }
    } else if (k === 'drop' || k === 'blob'){
      p.vy += (k === 'blob' ? .5 : .46) * dt; p.vx *= Math.pow(.99, dt); p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y >= p.gy){
        if (!p.child && k === 'drop' && p.vy > 3){ for (let i = 0; i < 2; i++) born.push({ t: 'drop', x: p.x, y: p.gy - 1, vx: RR(-2.2, 2.2), vy: -RR(1.5, 3.6), s: p.s * .55, gy: p.gy, life: 30, child: 1 }); born.push({ t: 'ring', x: p.x, y: p.gy, r0: 1, r1: p.s * 3.2, c: 'rgba(120,185,245,.9)', life: 12, flat: 1 }); }
        p.life = Math.min(p.life, k === 'blob' ? 10 : 0); p.y = p.gy; p.vy = 0; p.vx = 0;
      }
      if (p.life > 0){
        const ang = Math.atan2(p.vy, p.vx), sp = Math.min(2.4, 1 + Math.hypot(p.vx, p.vy) * .09);
        cx.globalAlpha = k === 'blob' ? fade : Math.min(1, p.life / 6); cx.translate(p.x, p.y); cx.rotate(ang);
        cx.fillStyle = k === 'blob' ? p.c : 'rgba(86,168,245,.9)'; cx.beginPath(); cx.ellipse(0, 0, p.s * sp, p.s, 0, 0, 7); cx.fill();
        if (k === 'drop'){ cx.fillStyle = 'rgba(255,255,255,.8)'; cx.beginPath(); cx.arc(-p.s * .25, -p.s * .3, p.s * .28, 0, 7); cx.fill(); }
      }
    } else if (k === 'crumb'){
      p.vy += .4 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      cx.globalAlpha = Math.min(1, p.life / 8); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c; cx.fillRect(-p.s, -p.s * .7, p.s * 2, p.s * 1.4);
    } else if (k === 'puff'){
      const life0 = p.life0 || (p.life0 = p.life + p.age), u = Math.min(1, p.age / life0);
      p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
      cx.fillStyle = p.c + ((1 - u) * .55).toFixed(3) + ')'; cx.beginPath(); cx.arc(p.x, p.y, p.s * (.5 + u * 1.2), 0, 7); cx.fill();
    } else if (k === 'ring'){
      const life0 = p.life0 || (p.life0 = p.life + p.age), u = Math.min(1, p.age / life0), e = 1 - Math.pow(1 - u, 3);
      cx.globalAlpha = 1 - u; cx.strokeStyle = p.c; cx.lineWidth = p.flat ? 1.4 : 5 * (1 - u) + 1;
      cx.beginPath(); cx.ellipse(p.x, p.y, p.r0 + (p.r1 - p.r0) * e, (p.r0 + (p.r1 - p.r0) * e) * (p.flat ? .35 : 1), 0, 0, 7); cx.stroke();
    }
    cx.restore();
  }
  parts = parts.filter(p => p.life > 0 && p.y < innerHeight + 60);
  born.forEach(o => { if (parts.length < FX_MAX){ o.age = 0; parts.push(o); } });
  craf = parts.length ? requestAnimationFrame(stepC) : 0;
  if (!craf) cx.clearRect(0, 0, innerWidth, innerHeight);
}
// Doğru cevap kutlaması: konfeti + genişleyen halka + birkaç ışıltı.
function confettiAt(el, n){
  if (!el) return;
  const q = fxRect(el); burst(q.x, q.y, n);
  if (n >= 16){ fx.ring(q.x, q.y, Math.max(q.w, q.h) * .6); fx.sparkles(el, 5); }
}
// Büyük kutlama: iki alt köşeden yukarı fırlatılan konfeti topları; kâğıtlar süzülerek iner.
function confettiBig(){ partyNini();
  const shoot = () => { burst(innerWidth * .08, innerHeight * .96, 46, 1.15, true); burst(innerWidth * .92, innerHeight * .96, 46, 1.15, true); };
  shoot(); if (!reduced) setTimeout(shoot, 380);
}

function updateStats(){}

/* ================= pencereler ================= */
const modalRoot = $('#modal-root');
let afterClose = null;
function openModal(html, cls){
  modalRoot.innerHTML = `<div class="modal-back"><div class="modal ${cls || ''}" role="dialog" aria-modal="true">${html}</div></div>`;
  modalRoot.hidden = false;
  const f = modalRoot.querySelector('.btn.primary, .chest-btn, button');
  if (f) try { f.focus({ preventScroll:true }); } catch (e) {}
}
function closeModal(){
  if (modalRoot.hidden) return;
  modalRoot.hidden = true; modalRoot.innerHTML = '';
  const f = afterClose; afterClose = null;
  if (f) f();
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!modalRoot.hidden) closeModal();
  else if (inAct()) leaveTo('home');
});
```
#### Ebeveyn köşesi penceresi (ayarlar)
`index.html` satır 4334–4392

```js
function renderSettings(){
  const mb0 = $('.settings-modal') && $('.modal-back');
  const keepScroll = mb0 ? mb0.scrollTop : 0;
  const st = S.settings;
  const seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-act="set" data-k="${k}" data-v="${v}" aria-pressed="${String(st[k]) === v}">${l}</button>`).join('')}</div>`;
  const v = pickVoice();
  openModal(`<h2>Ebeveyn köşesi<span>Ayarlar</span></h2>
    <div class="set-list">
      <div class="set-row"><span>Cümleler arası duraklama</span>${seg('slow', [['false','Kısa'], ['true','Uzun']])}</div>
      ${UK_ENABLED ? `<div class="set-row"><span>Aksan</span>${seg('accent', [['us','Amerikan'], ['uk','İngiliz']])}</div>` : ''}
      <div class="set-row"><span>Türkçe anlamı</span>${seg('showTr', [['true','Göster'], ['false','Gizle']])}</div>
      <div class="set-row"><span>Oyun sesleri</span>${seg('sfx', [['true','Açık'], ['false','Kapalı']])}</div>
      <div class="set-row"><span>Uyku masalında ninni</span>${seg('music', [['true','Açık'], ['false','Kapalı']])}</div>
      <div class="set-row"><span>Çevrim içi ses</span>${seg('onlineVoice', [['false','Kapalı'], ['true','Açık']])}</div>
      <div class="set-row"><span>İsimsiz kullanım sayıları</span>${seg('stat', [['true','Açık'], ['false','Kapalı']])}</div>
      <div class="set-row"><span>Bütün duraklar açık</span>${seg('openAll', [['false','Sırayla'], ['true','Hepsi açık']])}</div>
    </div>
    <div class="voice-box"><p>İngilizce ses: <b>${v ? v.name + ' (' + v.lang + (v.localService === false ? ', çevrim içi' : '') + ')' + (uk() && vlang(v) !== 'en-gb' ? ' — bu cihazda İngiliz aksanlı ses yok' : '') : (!synth ? 'bu tarayıcı sesli okumayı desteklemiyor' : voices.length ? 'cihazda yerel İngilizce ses yok' : 'cihazın varsayılan sesi')}</b></p><button class="btn small" data-act="testvoice">${ICON.speaker} İngilizce dene</button></div>
    <p class="note">${v && v.localService === false ? 'İngilizce ses çevrim içi bir hizmetten geliyor (söylenen kelimeler o hizmete gider); istemezseniz “Çevrim içi ses”i kapatın.' : 'Sesleri cihazın kendisi üretir; çevrim içi (bulut) sesler yalnızca “Çevrim içi ses” açıksa kullanılır.'} Uygulama yalnızca İngilizce konuşur. Daha doğal bir ses için cihaza yüksek kaliteli İngilizce ses indirin: iPhone’da Ayarlar › Erişilebilirlik › Seslendirilen İçerik › Sesler › İngilizce (ör. “Ava (Premium)”, “Zoe (Premium)”); Android’de Ayarlar › Metin okuma çıkışı › Google › Dil verilerini yükle › İngilizce (ABD) ve yüksek kaliteli sesi seçin.</p>
    ${offlineBox()}
    <div class="tally"><span><b>${agePath().filter(st => pathRec().ok[st.id]).length}</b>/${agePath().length} durak</span><span><b>${Object.keys(knowRec()).length}</b> kelime çalışıldı</span><span><b>${petRec().items.length}</b> eşya</span></div>
    <div class="prof-box"><p class="prof-title">Çocuklar <small>her çocuğun ilerlemesi ve evcil hayvanı ayrıdır</small></p>
      <div class="prof-list">${profiles().map(q => `<button class="prof" data-act="prof" data-id="${q.id}" aria-pressed="${q.id === S.me}"><span class="emo" aria-hidden="true">${q.icon}</span><b>${profName(q)}</b>${q.age === '79' ? '<small>7–9</small>' : ''}</button>`).join('')}</div>
      <div class="set-row prof-age"><span>${profName(me())}: yaş grubu</span><div class="seg" role="group"><button data-act="profage" data-v="46" aria-pressed="${!AGE79()}">4–6 yaş</button><button data-act="profage" data-v="79" aria-pressed="${AGE79()}">7–9 yaş</button></div></div>
      <p class="note prof-age-note">${AGE79() ? '7–9 yaş: İngilizce okuma ve yazma başlar (MEB 2.–3. sınıf temalarına paralel). 4–6 içeriği ana sayfanın altında “Tekrar” bölümündedir.' : '4–6 yaş: dinleyerek ve dokunarak öğrenir; okuma bilmesi gerekmez. Okumaya başlayan çocuklar için 7–9 yaşı seçin.'}</p>
      <div class="prof-edit"><input id="prof-name" type="text" maxlength="14" autocomplete="off" placeholder="Ad yazın" aria-label="Çocuğun adı" value="">
        <button class="btn small" data-act="profname">Adı kaydet</button>${profiles().length < AVATARS.length ? '<button class="btn small" data-act="profadd">+ Çocuk ekle</button>' : ''}</div>
      ${profiles().length > 1 ? `<button class="btn small danger ${profDelArmed ? 'armed' : ''}" data-act="profdel">${profDelArmed ? `Emin misiniz? “${profName(me())}” silinsin` : `“${profName(me())}” profilini sil`}</button>` : ''}
    </div>
    ${unitBoxHTML()}${knowsBoxHTML()}
    ${fxCredits()}
    ${artCredits()}
    <button class="btn report-btn" data-act="report">📊 İlerleme raporu</button>
    <div class="modal-actions"><button class="btn small danger ${resetArmed ? 'armed' : ''}" data-act="reset">${resetArmed ? 'Emin misiniz? Evet, sıfırla' : 'İlerlemeyi sıfırla'}</button><button class="btn primary" data-act="close">Kapat</button></div>`, 'settings-modal');
  const mb = $('.modal-back'); if (mb && keepScroll) mb.scrollTop = keepScroll;
}
function openSettings(){
  resetArmed = false;
  renderSettings();
  afterClose = () => { if (['home','cat','album'].indexOf(current.name) > -1) go(current.name, current.arg); };
}
(function setupGear(){
  const g = $('#gear');
  g.innerHTML = ICON.gear;
  let timer = 0, opened = false;
  g.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    opened = false; g.classList.add('holding');
    timer = setTimeout(() => { opened = true; g.classList.remove('holding'); openSettings(); }, 1100);
  });
  const stop = () => { clearTimeout(timer); g.classList.remove('holding'); };
  ['pointerup','pointerleave','pointercancel'].forEach(ev => g.addEventListener(ev, stop));
  g.addEventListener('contextmenu', e => e.preventDefault());
  g.addEventListener('click', e => {
    if (e.detail === 0){ openSettings(); return; }
    if (!opened) toast('Ebeveyn ayarları için basılı tutun');
  });
})();
```
#### Ses: konuşma, kayıtlı klipler, cihaz sesi yedeği
`index.html` satır 3386–3603

```js
/* ================= ses: konuşma ================= */
const synth = ('speechSynthesis' in window) ? window.speechSynthesis : null;
let voices = [];
let speakId = 0;
function loadVoices(){ try { voices = synth ? (synth.getVoices() || []) : []; } catch (e) { voices = []; } }
if (synth){ loadVoices(); try { synth.onvoiceschanged = loadVoices; } catch (e) {} }
const vlang = v => (v.lang || '').replace('_', '-').toLowerCase();
// iOS'taki eğlence sesleri (Bubbles, Zarvox...) çocuk yönergeleri için uygun değil.
const NOVELTY = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley|Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox)\b/;
// İngilizce: 'ok' | 'unknown' (liste henüz boş) | 'none' (izin verilen ses yok) | 'nosynth'
function enState(){
  if (!synth) return 'nosynth';
  if (!voices.length) loadVoices();
  if (!voices.length) return 'unknown';
  return pickVoice() ? 'ok' : 'none';
}
function pickVoice(){
  if (!voices.length) loadVoices();
  const want = uk() ? 'en-gb' : 'en-us';
  const en = voices.filter(v => vlang(v).startsWith('en') && !NOVELTY.test(v.name));
  const isLocal = v => v.localService !== false;
  const online = !!S.settings.onlineVoice;
  const exact = en.filter(v => vlang(v) === want);
  // Önce aksanı tutan CİHAZ ÜSTÜ ses, sonra herhangi bir cihaz üstü İngilizce ses.
  // Çevrim içi (bulut) sesler metni dışarı gönderir: yalnızca ebeveyn "Çevrim içi ses"i açtıysa kullanılır.
  let pool = exact.filter(isLocal);
  if (!pool.length && online) pool = exact;
  if (!pool.length) pool = en.filter(isLocal);
  if (!pool.length && online) pool = en;
  if (!pool.length) return null;
  // Önce cihazın yüksek kaliteli (Premium / Enhanced / Neural / Natural) sesleri, sonra bilinen doğal sesler.
  const hq = pool.find(v => /premium|enhanced|neural|natural/i.test(v.name));
  if (hq) return hq;
  const prefer = uk()
    ? ['Serena','Kate','Daniel','Martha','Arthur','Google UK English Female','Microsoft Sonia','Microsoft Libby']
    : ['Ava','Samantha','Zoe','Allison','Susan','Nicky','Google US English','Microsoft Aria','Microsoft Jenny','Microsoft Zira'];
  for (const p of prefer){ const v = pool.find(x => x.name.indexOf(p) > -1); if (v) return v; }
  return pool.find(v => v.localService) || pool[0] || null;
}
// Cihaz sesi "lives" sözünü "life" çoğulu gibi /laɪvz/ okuyabiliyor; uygulamada hep fiil (/lɪv/) olduğundan okunuşa göre yazılır.
const TTS_SAY = [[/\blives\b/gi, 'livs'], [/\blived\b/gi, 'livd'], [/\blive\b/gi, 'liv']];
function utter(text){
  const u = new SpeechSynthesisUtterance(TTS_SAY.reduce((t, [re, to]) => t.replace(re, to), text));
  u.said = text;   // asıl cümle (altyazı ve denetim için)
  const v = pickVoice();
  if (v){ u.voice = v; u.lang = v.lang; } else u.lang = uk() ? 'en-GB' : 'en-US';
  u.rate = S.settings.slow ? 0.72 : 0.92;
  u.pitch = 1;
  return u;
}
// Bir söz parçası bittiğinde bekleyenlere haber verir (ipucu sözü kelimenin ortasında kesmesin diye).
let segWaiters = [];
function segBoundary(){ const w = segWaiters; segWaiters = []; w.forEach(f => f()); }
const lineText = segs => segs.filter(s => s && s[1] && s[0] !== 'pause').map(s => s[1]).join(' ');

/* ---------- kayıtlı doğal ses klipleri ----------
   Bütün İngilizce cümleler önceden doğal bir sesle kaydedilip audio/ klasörüne paketlenir (tools/make-voice.py).
   Klip varsa o çalınır; yoksa (ör. sayfa tek dosya olarak açıldıysa) cihazın metin okuma sesi kullanılır. */
const CLIP = { acc: null, man: null, packs: {}, loading: {}, bufs: new Map(), cur: null, miss: [], said: [] };
// Aynı söz hep tekrarlanmasın: listeden sırayla bir sonraki seçilir (kaydı olmayanlar atlanır; kayıtlar yüklenmediyse hepsi kullanılır).
const VARY = { n: {} };
function vary(name, list){
  const ok = list.filter(t => !CLIP.man || CLIP.man.clips[t]), L = ok.length ? ok : [list[0]];
  const k = VARY.n[name] = ((VARY.n[name] == null ? -1 : VARY.n[name]) + 1) % L.length;
  return L[k];
}
const V_FIRST = ['New words!', "Let's play!"];
const V_NEXT = ['Look!', 'Wow!', "What's this?", 'What is it?', 'What do you see?'];
const V_SAYIT = ['Say it!', 'Your turn!', 'Now you!'];
const V_HINT = ['Look!', 'Find it!'];
function audioCtx(){
  try {
    if (!AC){ try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {} }
    if (!AC){ const K = window.AudioContext || window.webkitAudioContext; if (!K) return null; AC = new K(); }
    if (AC.state === 'suspended') AC.resume();
  } catch (e) { return null; }
  return AC;
}
function loadManifest(){
  const acc = uk() ? 'uk' : 'us';
  if (CLIP.acc === acc) return;
  CLIP.acc = acc; CLIP.man = null; CLIP.bufs.clear();
  if (!window.fetch || location.protocol === 'file:') return;
  // Dizin her açılışta sunucuyla karşılaştırılır: eski dizin + yeni paket (ya da tersi) cümleleri yanlış yerden keser.
  fetch(`audio/${acc}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(m => {
    if (m && m.clips && CLIP.acc === acc){ CLIP.man = m; preloadPacks(['core', 'extra']); }
  }).catch(() => {});
}
function loadPack(name){
  const key = CLIP.acc + '-' + name;
  if (CLIP.packs[key]) return Promise.resolve(CLIP.packs[key]);
  // Paketin boyutu dizindekiyle tutmuyorsa tarayıcı eski bir kopyayı saklamıştır: sunucudan yeniden istenir; yine tutmazsa hiç çalınmaz.
  const man = CLIP.man, size = man && man.sizes ? man.sizes[man.packs.indexOf(name)] : 0;
  const good = b => b && (!size || b.byteLength === size) ? b : null;
  const get = opt => fetch(`audio/${key}.mp3`, opt).then(r => r.ok ? r.arrayBuffer() : null).then(good);
  if (!CLIP.loading[key]) CLIP.loading[key] = get().then(b => b || get({ cache: 'reload' }))
    .then(b => { if (b && CLIP.man === man) CLIP.packs[key] = b; delete CLIP.loading[key]; return b; }).catch(() => { delete CLIP.loading[key]; return null; });
  return CLIP.loading[key];
}
function preloadPacks(names){ if (CLIP.man) names.forEach(n => { if (CLIP.man.packs.indexOf(n) > -1) loadPack(n); }); }
// Konuşmalar arasında ses çıkışı uykuya dalmasın diye duyulmayan sürekli bir kaynak (yoksa her klibin başı kesilebilir).
let awakeNode = null;
function keepAudioAwake(ctx){
  if (awakeNode) return;
  try {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 30; g.gain.value = 0.00002;
    o.connect(g); g.connect(ctx.destination); o.start();
    awakeNode = o;
  } catch (e) {}
}
// Klibi çalar. true: çalındı, false: araya başka söz girdi, null: çalınamadı (cihaz sesine düşülür).
async function playClip(text, e, id){
  const ctx = audioCtx(); if (!ctx) return null;
  try {
    let buf = CLIP.bufs.get(text);
    if (!buf){
      const pack = await Promise.race([loadPack(CLIP.man.packs[e[0]]), wait(4000)]);
      if (!pack) return null;
      buf = await new Promise((res, rej) => ctx.decodeAudioData(pack.slice(e[1], e[1] + e[2]), res, rej));
      CLIP.bufs.set(text, buf);
    }
    if (id !== speakId) return false;
    if (ctx.state !== 'running'){ try { await Promise.race([ctx.resume(), wait(600)]); } catch (err) {} }
    if (id !== speakId) return false;
    keepAudioAwake(ctx);
    return await new Promise(res => {
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; g.gain.value = (e[3] || 1) * (calmVoice ? .8 : 1);  // e[3]: kayıtlar arası ses düzeyi eşitlemesi; hız değiştirilmez: yavaşlatmak sesi kalınlaştırıp titretiyordu
      src.connect(g); g.connect(ctx.destination);
      let done = false;
      const fin = v => { if (!done){ done = true; if (CLIP.cur === src) CLIP.cur = null; res(v); } };
      src.onended = () => fin(id === speakId);
      CLIP.cur = src; src.start(ctx.currentTime + 0.04);   // küçük bir pay: ses donanımı uyanırken klibin başı yutulmasın
      // Klibin sonundaki sessizlik payı beklenmez: söz bitince sıradaki söz ve dokunuşlar hemen açılır.
      const tail = (CLIP.man && CLIP.man.fmt >= 2) ? 0.2 : 0;
      if (CLIP.onPlay){ try { CLIP.onPlay(text, buf.duration - tail); } catch (err) {} }       // okuma kitabı: kelimeler okundukça yansın
      setTimeout(() => fin(id === speakId), Math.max(60, (buf.duration - tail) * 1000 + 40));
    });
  } catch (err) { return null; }
}
function ttsOne(text, id){
  if (CLIP.onPlay){ try { CLIP.onPlay(text, 0); } catch (err) {} }
  if (!synth || enState() === 'none') return wait(350 + text.length * 45);
  return new Promise(res => {
    let done = false;
    const fin = () => { if (!done){ done = true; res(); } };
    try {
      const u = utter(text);
      u.addEventListener('end', fin); u.addEventListener('error', fin);
      synth.speak(u);
      setTimeout(fin, 3000 + text.length * (S.settings.slow ? 160 : 110));
    } catch (e) { fin(); }
  });
}
// Uyku masallarında aynı cümlenin yumuşak ve yavaş okunmuş kaydı ("~" ile başlayan anahtar) çalınır.
let calmVoice = false;
async function sayOne(text, id){
  const key = calmVoice && CLIP.man && CLIP.man.clips['~' + text] ? '~' + text : text;
  const e = CLIP.man && CLIP.man.clips[key];
  if (e){ const r = await playClip(key, e, id); if (r !== null) return; }
  else if (CLIP.man && CLIP.miss.indexOf(text) < 0) CLIP.miss.push(text);
  const ph = /^\/(.+)\/$/.exec(text);          // harf sesi kaydı yoksa yaklaşık okunuş ("/m/" -> "mmm")
  if (id === speakId) await ttsOne(ph ? (SND_TTS[ph[1]] || ph[1]) : text, id);
}
function stopAudio(){
  if (CLIP.cur){ try { CLIP.cur.onended = null; CLIP.cur.stop(); } catch (e) {} CLIP.cur = null; }
  try { if (synth && (synth.speaking || synth.pending)) synth.cancel(); if (synth && synth.paused) synth.resume(); } catch (e) {}
}
// Parçaları sırayla söyler: ['en', metin] ya da ['pause', ms]. Söz bitince true, araya başka söz girerse false.
async function runParts(segs, id){
  if (document.hidden){ await wait(50); return false; }
  stopAudio();
  let first = true;
  for (const s of segs){
    if (!s || !s[1]) continue;
    if (id !== speakId) return false;
    if (s[0] === 'pause'){ await wait(s[1]); continue; }
    if (!first && S.settings.slow) await wait(420);   // klipler kendi içinde kısa bir sessizlik payı taşır; ek bekleme yalnızca "yavaş" ayarında
    first = false;
    if (id !== speakId) return false;
    CLIP.said.push(s[1]); if (CLIP.said.length > 60) CLIP.said.shift();
    await sayOne(s[1], id);
    segBoundary();
  }
  return id === speakId;
}
// speak('cat') ya da speak(['Cat!', 'Great job!']). Bitince kendi kimliğini döndürür (sıra denetimi için).
function speak(x){
  const id = ++speakId, parts = [].concat(x);
  caption(parts.join(' '));
  return runParts(parts.map(t => ['en', t]), id).then(() => id);
}
function speakLine(segs){
  const id = ++speakId, text = lineText(segs);
  caption(text);
  announce(text);
  return runParts(segs, id);
}
async function speakSeq(list, gap){
  for (const t of list){
    const id = await speak(t);
    if (id !== speakId) return;
    await wait(gap || 220);
    if (id !== speakId) return;
  }
}
function stopSpeech(){ speakId++; stopAudio(); }
let speechPrimed = false;
// iOS: ilk konuşma bir dokunuşun içinde başlamalı; ilk dokunuşta sessiz bir söz söylenir.
['pointerdown', 'pointerup', 'click'].forEach(ev => document.addEventListener(ev, () => {
  if (speechPrimed || !synth) return;
  speechPrimed = true;
  audioCtx();
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}   // iPhone sessiz düğmesinde de konuşsun
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } catch (e) {}
}, { capture: true }));
```
#### Ses efektleri: kayıtlı efektler ve oynatıcı
`index.html` satır 3604–3647

```js
/* ================= ses: efektler ================= */
let AC = null;
function ac(){ return S.settings.sfx ? audioCtx() : null; }
/* Gerçek hayvan sesleri: audio/fx.mp3 içinde art arda duran kısa kayıtlar, audio/fx.json dizini (tools/make-fx.py üretir).
   Her sesin birkaç çeşidi vardır; aynı çeşit art arda çalınmaz. Kayıtların sahipleri Ebeveyn Köşesi'nde listelenir. */
const FX = { man: null, pack: null, bufs: {}, last: {}, asked: false, played: [] };
function loadFx(){
  if (FX.asked || !window.fetch || location.protocol === 'file:') return;
  FX.asked = true;
  fetch('audio/fx.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(m => {
    if (!m || !m.clips) return;
    // Paketin boyutu dizindekiyle tutmuyorsa eski bir kopyadır: yeniden istenir; yine tutmazsa kayıt hiç kullanılmaz (yanlış yerden kesmemek için).
    const get = opt => fetch('audio/fx.mp3', opt).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && b.byteLength === m.size ? b : null);
    return get().then(b => b || get({ cache: 'reload' })).then(b => { if (b){ FX.pack = b; FX.man = m; } });
  }).catch(() => {});
}
// Kaydı çalar; kayıt yoksa false döner (çağıran sentez sese düşer). o: { rate: perde/hız, vol, at: gecikme sn }
function playFx(name, o){
  const m = FX.man, vs = m && m.clips[name];
  if (!vs || !vs.length) return false;
  const a = ac(); if (!a) return true;                       // ses kapalı: kayıt var sayılır, hiçbir şey çalınmaz
  o = o || {};
  let i = Math.floor(Math.random() * vs.length);
  if (vs.length > 1 && i === FX.last[name]) i = (i + 1) % vs.length;
  FX.last[name] = i;
  const key = name + '#' + i, e = vs[i];
  FX.lastMs = Math.round(e[2] * 1000 / (o.rate || 1));         // çalınan kesitin süresi (tanıtımda ses bitmeden söz başlamasın)
  FX.played.push(key); if (FX.played.length > 40) FX.played.shift();
  const start = buf => {
    try {
      const src = a.createBufferSource(), g = a.createGain();
      src.buffer = buf; src.playbackRate.value = o.rate || 1; g.gain.value = (o.vol || 1) * .85;
      src.connect(g); g.connect(a.destination); src.start(a.currentTime + (o.at || 0));
    } catch (err) {}
  };
  if (FX.bufs[key]) start(FX.bufs[key]);
  else {
    try {
      const pr = a.decodeAudioData(FX.pack.slice(e[0], e[0] + e[1]), buf => { FX.bufs[key] = buf; start(buf); }, () => {});
      if (pr && pr.catch) pr.catch(() => {});
    } catch (err) {}
  }
  return true;
}
```
#### Ses efektleri: sentez arayüzü (sfx)
`index.html` satır 3852–3894

```js
const sfx = {
  of(key){ const n = SOUND_OF[key]; if (n && S.settings.sfx) SOUND[n](); return !!n; },
  // Hayvanın sesini çalar ve sesin yaklaşık süresini (ms) döndürür; ses kapalıysa 0. Sentez seslerin süresi ≈ 0,8 sn.
  pet(kind){ const n = PET_SOUND[kind]; if (!n || !S.settings.sfx) return 0; FX.lastMs = 0; SOUND[n](); return Math.min(FX.lastMs || 800, 2200); },
  purr(){ if (S.settings.sfx) SOUND.purr(); },
  clop(){ if (S.settings.sfx) SOUND.clop(); },
  crow(){ if (S.settings.sfx) SOUND.crow(); },
  crunch(n, synth){ if (!synth && playFx('crunch')) return; for (let k = 0; k < (n || 3); k++){ hiss(k * .3, .09, { type: 'highpass', f: 2100, vol: .2, attack: .004 }); hiss(k * .3 + .05, .05, { type: 'highpass', f: 5200, vol: .1, attack: .004 }); } },
  munch(n){ if (playFx('chew')) return; for (let k = 0; k < (n || 3); k++){ hiss(k * .32, .13, { type: 'lowpass', f: 650, vol: .2, attack: .02 }); voice(k * .32, .1, { f: [170, 115], vol: .07 }); } },
  slurp(){ if (playFx('slurp')) return; hiss(0, .55, { f: 850, f2: 3300, q: 3.5, vol: .15, attack: .25 }); hiss(.65, .45, { f: 900, f2: 3000, q: 3.5, vol: .12, attack: .2 }); },
  gulp(n){ if (playFx('gulp')) return; for (let k = 0; k < (n || 3); k++){ voice(k * .3, .15, { f: [230, 135], vol: .17 }); voice(k * .3 + .08, .08, { f: [420, 250], vol: .06 }); } hiss((n || 3) * .3 + .1, .45, { f: 1500, q: .8, vol: .045, attack: .12 }); },
  shower(dur){ hiss(0, dur, { f: 4600, q: .6, vol: .11, attack: .18 }); hiss(0, dur, { type: 'lowpass', f: 900, vol: .05, attack: .25 }); for (let i = 0; i < 8; i++) voice(Math.random() * dur, .07, { f: [800 + Math.random() * 500, 1500 + Math.random() * 600], vol: .04 }); },
  bubble(){ voice(0, .06, { f: [520, 1250], vol: .06 }); voice(.09, .05, { f: [700, 1500], vol: .045 }); },
  tap(){ tone(880, 0, .07, { type:'triangle', vol:.12 }); },
  flip(){ tone(520, 0, .09, { type:'triangle', vol:.12, to:880 }); },
  good(){ tone(784, 0, .13, { vol:.16 }); tone(1175, .1, .24, { vol:.16 }); },
  bad(){ tone(330, 0, .3, { type:'triangle', vol:.13, to:170 }); },
  chew(){ [0, .18, .36].forEach(t => tone(180, t, .1, { type:'triangle', vol:.12, to:120 })); },
  scrub(){ noise(0, .18, .12); noise(.2, .18, .1); },
  // Gerçek kayıt varsa o çalar (audio/fx), yoksa sentez.
  kiss(){ if (playFx('kiss')) return; hiss(0, .05, { type: 'bandpass', f: 2600, q: 2, vol: .14, attack: .004 }); voice(.03, .12, { f: [700, 1500], vol: .05 }); tone(1300, .07, .05, { vol: .05, to: 2000 }); },
  yawn(){ if (playFx('yawn')) return; voice(0, 1.1, { type: 'sawtooth', f: [330, 520, 380, 240], vol: .05, formant: 900, q: 1.5 }); hiss(.1, .9, { type: 'lowpass', f: 900, vol: .04, attack: .3 }); },
  squelch(){ if (playFx('squelch')) return; hiss(0, .32, { type: 'lowpass', f: 700, f2: 220, q: 4, vol: .3, attack: .01 }); voice(.02, .18, { type: 'sawtooth', f: [260, 90], vol: .1, formant: 400, q: 3 }); [.22, .33, .41].forEach(d => voice(d, .06, { f: [500, 180], vol: .05 })); },
  thud(v){ if (playFx('bounce', { vol: v || 1 })) return; tone(120, 0, .12, { vol: .22 * (v || 1), to: 60 }); hiss(0, .05, { type: 'lowpass', f: 1200, vol: .08 * (v || 1), attack: .003 }); },
  kick(){ if (playFx('kick')) return; hiss(0, .06, { type: 'bandpass', f: 1500, vol: .18, attack: .002 }); tone(160, 0, .1, { vol: .2, to: 70 }); },
  lick(){ [0, .38, .76].forEach(t => { hiss(t, .16, { type: 'lowpass', f: 1100, f2: 500, q: 2, vol: .12, attack: .03 }); voice(t + .02, .1, { f: [380, 240], vol: .04 }); }); },
  brush(){ hiss(0, .2, { type: 'bandpass', f: 1300, q: .9, vol: .07, attack: .05 }); },
  swish(){ hiss(0, .35, { type: 'bandpass', f: 1800, f2: 3600, q: 1.2, vol: .08, attack: .12 }); },
  splash(){ hiss(0, .55, { type: 'lowpass', f: 3200, f2: 450, vol: .26, attack: .01 }); hiss(.05, .3, { type: 'highpass', f: 4000, vol: .08 }); [.25, .4, .52].forEach(d => voice(d, .07, { f: [900, 1700], vol: .05 })); },
  note(f, strong){ tone(f, 0, .3, { type: 'triangle', vol: .055 }); tone(f * 2, 0, .12, { vol: .02 }); if (strong) tone(f / 2, 0, .38, { vol: .05 }); },
  jingle(){ [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * .12, .22, { type: 'triangle', vol: .08 })); },
  lull(){ [659.25, 523.25, 392].forEach((f, i) => tone(f, i * .5, .9, { vol: .045 })); },
  beat(strong){ tone(strong ? 150 : 220, 0, .09, { type:'triangle', vol: strong ? .16 : .09, to: strong ? 70 : 160 }); },
  hmm(){ tone(440, 0, .1, { type:'triangle', vol:.07 }); tone(554, .1, .14, { type:'triangle', vol:.07 }); },
  pop(){ noise(0, .12, .3); tone(900, 0, .1, { type:'square', vol:.05, to:200 }); },
  bar(f, soft){ tone(f, 0, soft ? .22 : .55, { vol: soft ? .05 : .13 }); tone(f * 3, 0, .09, { vol: soft ? .012 : .03 }); },          // ksilofon çubuğu
  blow(){ hiss(0, .5, { type: 'bandpass', f: 1400, f2: 500, q: .7, vol: .16, attack: .06 }); },
  star(){ tone(1568, 0, .09, { vol:.09 }); tone(2093, .07, .15, { vol:.09 }); },
  unlock(){ [523, 659, 784, 1046].forEach((f, i) => tone(f, i * .08, .18, { type:'triangle', vol:.14 })); },
  win(){ [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, i * .11, .24, { type:'triangle', vol:.14 })); },
  chest(){ tone(180, 0, .25, { type:'sawtooth', vol:.05, to:320 }); [1046, 1318, 1568, 2093, 2637].forEach((f, i) => tone(f, .22 + i * .07, .2, { vol:.1 })); }
};
```
Sürükle-bırak / dokun-seç bileşeni (`makePlacer`) 4.3'teki "Etkinlik ortak parçaları" bölümünün içindedir.


---

## 5. Teknik değerlendirme ve bilinen eksikler

### 5.1 Durum yönetimi ve veri saklama
- **Tek global durum nesnesi `S`** (kapsam içinde `let S = load()`): yıldız, görülen kelimeler, en iyi skorlar, hikâye ve market durumu,
  evcil dost (`S.pet`), yol ilerlemesi (`S.path.ok`, `known`, `last`), kelime gücü (`S.know`), ısınma, okul ünitesi ve ayarlar.
- **Kalıcılık:** `localStorage` anahtarı `bubu-english-v1` (etkin çocuk) ve `bubu-english-v1:<profil id>` (diğer çocuklar). Her değişiklikte
  `save()` bütün nesneyi JSON olarak yazar. Mağaza uygulamasında ayrıca Capacitor Preferences'a yedek (`bubu-yedek`, 800 ms gecikmeli);
  WebView belleği silinirse geri yüklenir. Bozuk kayıt `-bozuk` ekiyle saklanır, yükleyici eksik alanları varsayılanla doldurur
  (eski kayıtlar korunur; durak ve kelime anahtarları hiç yeniden adlandırılmaz).
- **İçerik:** Bütün içerik (kelimeler, duraklar, hikâyeler, cümleler) `index.html` içinde JS sabitleridir (`CATS`, `PATH`, `GROUPS`, `SB_*`, `R79_STOPS`…).
  Veritabanı, API ya da sunucu yoktur. Ses dizini `audio/us.json` çalışma anında yüklenir.
- **Görünüm durumu:** `current` (görünüm adı + argüman), `viewActs` (görünüme özel eylemler), `cleanup` (çıkışta çağrılır), `lastGroup`.
  Olaylar tek bir belge düzeyi tıklama dinleyicisiyle `data-act` özniteliğinden `ACT` / `viewActs` tablosuna dağıtılır.
- **Dış ağ:** yalnız isimsiz sayaçlar (ebeveyn kapatabilir) ve PWA güncellemesi. Hesap, giriş, bulut eşitleme yok.

### 5.2 Mimari zayıflıklar
- **Tek dosya monolit:** 1375 KB / 13518 satır HTML; ~231 KB CSS + ~1 MB JS + gömülü yazı tipi aynı dosyada. Modül, tip denetimi, birim testi yok;
  değişiklik etkisi yalnız uçtan uca testle görülüyor (tam koşu ~1 saat).
- **Şablon dizgisi + `innerHTML`:** Her `go()` görünümü baştan çizer; durum değişince parça parça güncelleme yerine genelde yeniden çizim.
  Dizgiler içinde koşullu HTML (iç içe `${a ? … : …}`) okunabilirliği düşürüyor.
- **`viewStop` tek fonksiyonda ~1350 satır:** 36 etkinlik türü aynı kapanış (closure) içinde; türler arası ortak kalıplar (tanıt → sor → geri bildirim → bitir) tekrar ediyor.
- **CSS katmanları:** Bölümler zamanla dosyanın sonuna eklenerek ezildi ("son rötuşlar", "ana sayfa: sade düzen", "Konu çizimleri").
  Aynı seçici için birden fazla kural ve özgüllük yarışı var; iki tasarım dili (kalın kenarlı oyuncak blok + yeni beyaz kart) bir arada.
  Tekrarlı keyframe: petbob, petjump; kullanılmayan: nopehead, showerdrip.
- **Görsel dil karışık:** Ana sayfa, patika ve kapılar yeni düz vektör setle; oyun içi kelime resimleri Fluent 3D atlasla; maskot ve evcil dost ayrı SVG stiliyle;
  hikâye sahneleri hem SVG hem resimli kitap webp. Tek bir illüstrasyon rehberi yok.

### 5.3 Performans notları
- İlk açılışta 1.4 MB HTML ayrıştırılır; çok sayıda satır içi SVG dizgisi her çizimde yeniden üretilir (ör. ana sayfada 24+ konu çizimi, patikada 16 durak + 30 süs).
- `artify()` bütün belgeyi MutationObserver ile izler; büyük DOM değişimlerinde her `.emo` öğesi taranır.
- Sürekli çalışan sonsuz animasyonlar (`breathe`, `bob`, `sway`, `twinkle`, sahne bulutları, evcil dost nefesi) düşük donanımlı Android'de GPU/pil yükü oluşturabilir;
  `prefers-reduced-motion` bir kısmını kapatıyor, hepsini değil.
- Ses paketleri bayt aralığıyla çözülür (`decodeAudioData`); paket gelmezse 4 sn sonra cihaz sesine düşülür (yavaş ağda ses tutarsızlığı).
- Konfeti ve parçacıklar tek tuvalde; aynı anda çok efekt üst üste binebilir.

### 5.4 Yarım kalan / bekleyen işler
- Harf sesleri: 20 harf sesi için kayıt seçimi kullanıcı onayı bekliyor.
- Harf yazma dersi yok (yalnız sayı yazma 0–100 var).
- Reklam (Android, çocuk güvenli) entegre edilmedi.
- Mağaza görsellerinde eski baykuş çizimi duruyor.
- App Store gizlilik beyanı, isimsiz sayaçlı sürüm yüklenmeden önce güncellenmeli.
- iOS uygulamasında yazdırma yok (Android'de yerel köprü var).
- İngiliz aksanı kapalı (`UK_ENABLED = false`).
- "A bow!" cümlesinin telaffuz kaydı yeniden üretilecek; günlük ücretsiz Gemini kotasıyla kalan ses satırları sırayla üretiliyor.
- Kelime resimlerinin (Fluent 3D) yeni düz vektör stile taşınması yapılmadı.
- Gerçek cihazda bekleyen denemeler: Android'de yazdır, "Karanlıkta dinle"de parlaklığın düşmesi, iPhone'da yavaş ağda cihaz sesi.

### 5.5 İnceleme için öneri başlıkları
1. Görsel dil: tek illüstrasyon rehberi (düz vektör mü, 3B mi) ve kelime resimlerinin buna taşınması.
2. Bileşen sınırları: kart, kapı, düğme, durak düğmesi, bitiş ekranı için tek CSS katmanı; eski "oyuncak blok" kurallarının temizlenmesi.
3. Animasyon bütçesi: ekran başına sürekli animasyon sayısı, `reduced-motion` kapsamı, geçiş sürelerinin birliği.
4. `viewStop`'un etkinlik türlerine bölünmesi (ortak "tanıt → sor → geri bildirim → bitir" iskeleti).
5. İlk açılış: CSS/JS'in ayrılması, SVG'lerin `<symbol>`/`<use>` ile tekrar kullanımı, yazı tipinin ayrı dosya olması.

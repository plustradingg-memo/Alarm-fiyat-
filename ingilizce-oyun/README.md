# Nini ile İngilizce

4–6 yaş, henüz okuma bilmeyen çocuklar için resimli İngilizce oyunu. Aynı uygulamada **7–9 yaş** (okumaya başlayan çocuklar) bölümü de vardır: ebeveyn, çocuğun profilinde yaş grubunu seçer (ayrıntılar: `MUFREDAT-7-9.md`).

- `index.html`: uygulamanın tamamı.
- `audio/`: önceden kaydedilmiş doğal ses klipleri (Amerikan aksanı, ~4100 klip, ~56 MB; konu konu, gerektikçe yüklenir; 7–9 yaş bölümü ayrı paketlerdedir: `us-r79.mp3`, ikinci sürümün cümleleri `us-r79b.mp3`, üçüncü sürümünkiler `us-r79c.mp3`; yeni konular da kendi paketlerindedir: `us-jobs`, `us-sea`, `us-bugs`, `us-more`, `us-story2`, `us-night6`, `us-space`, `us-more3`; eski paketler yeni içerik eklenince değişmez).
- `art/`: 3B resim atlasları (Microsoft Fluent Emoji 3D, MIT).
- `art/wc-*.webp`: suluboya görünümün parçaları (Nini’nin gövde, kanat, gaga, göz kırpma katmanları; çayır, oda ve kutlama arka planları; kupa, kelebek). Uygulama sahibinin verdiği suluboya tasarımından alındı; kod tarafı `index.html` içinde `<sulu>` bloğudur.

Ses ve resim dosyaları ve telefona kurulum için sayfanın bir **web adresinden** açılması gerekir (ör. GitHub Pages ya da aşağıdaki yerel sunucu). `index.html` dosyaya çift tıklanarak açılırsa uygulama yine çalışır ama cihazın kendi sesine ve emojilerine düşer. İnternete yalnızca Google Fonts yazı tipi için gidilir.

## İçindekiler

- **15 dünya, 192 kelime**: resme dokun, İngilizcesini duy (Keşfet), Bul Bakalım, Hafıza, Balon Patlat.
- **Nini’nin Pikniği** (hikâye): elma → sepete koy, kırmızı → örtüyü seç, tavşan → çalıların arkasında bul. Sonunda çocuk 3 çıkartmadan birini kendisi seçer (rastgele ödül yok).
- **Minik Market**: ürünler tezgâha tek tek gelir ve adları söylenir; Nini 4 şey ister (“Banana, please!”), çocuk sepete koyar.
- **Minik Dostum** (evcil hayvan): çocuk yedi hayvandan birini seçer: köpek yavrusu (Max), kedi yavrusu (Luna), tavşan (Coco), muhabbet kuşu (Kiwi), ördek yavrusu (Sunny), midilli (Star) ya da hamster (Nibbles). Gün üç kısa bölümdür (9 adım); hayvan isteğini söyler (“I’m hungry!”, “I feel sick!”, “Let’s dance!”), çocuk dört düğmeden doğru olanı seçer. Öğünler ve uyku her gün vardır; aradaki etkinlikler dört günlük bir döngüyle değişir: giyinme (günün havasına göre), gezi (havaya uygun yer: güneşte park, sahil, çiftlik ya da orman; yağmurda yağmurlu çiftlik, orman ya da park; karda karlı tepe ve kartopu), banyo, oyuncaklar, saklambaç (yatağın altında, kutunun içinde, sandalyenin üstünde…), arkadaş ziyareti (arkadaş duvardaki kapıdan girip çıkar), **veteriner** (“My ear hurts!” → kulağa dokun), **numara öğretme** (“Roll over!”), **duygular ve ihtiyaçlar** (“I’m cold!” → atkı), **bahçe** (tohumu paketten serp, sulama kabıyla sula, güneşi aç; ürünü sayarak topla), **bakım** (tara, yüzünü sil, fiyonk tak; banyodan hemen sonra yüz zaten temiz olduğundan yalnızca tara ve fiyonk), **müzik ve dans** (dost seçilen çalgıyı kendisi çalar; sonra çalgıyı bırakıp hoparlörden gelen müzikle dans eder: “Turn around!”), **alışveriş** (“Two apples, please!”). Odada hayvan isteğine uygun görünür: “I’m dirty!” derken çamurlu, “I’m messy!” derken tüyleri dağınık, uyku vaktinde oda kararır, pencerede ay doğar ve gözleri kapanır. Yemek önce kâseye konur, sonra kâseden yenir. Her tamamlanan gün hayvan büyür. Gerçek zamana bağlı acıkma, üzülme ya da ceza yok; rutin yalnızca çocuk oynadıkça ilerler. Çocuk odadaki pati düğmesinden istediği zaman başka bir dost seçebilir: yalnızca hayvan değişir; gün, mamalar, oda eşyaları ve kıyafetler olduğu gibi kalır.
- **Gerçek hayvan sesleri**: kedi, köpek, kuş, inek, at, koyun, ördek, tavuk, horoz, kurbağa, aslan, ayı, fil, maymun ve evcil dostların sesleri gerçek kayıtlardır (`audio/fx.mp3`, 20 ses, 48 kesit; Freesound topluluğu, FSD50K ve LAION-Freesound derlemeleri; CC0 ve CC BY). Kayıt sahipleri Ebeveyn Köşesi → “Ses kayıtları” bölümünde ve `audio/fx-kaynaklar.md` dosyasında listelenir. Fil borazanı ve maymun için kullanılan gibon çağrısı eski bir film ses arşivinden gelir (USC Optical Sound Effects Library; Freesound’da craigsmith, CC0); ses sınıflandırıcısında fil ve gibon sınıfı olmadığı için bu ikisi otomatik denetimle doğrulanamaz, kayıt sahibinin açıklamasına dayanır. Sesleri yeniden üretmek için: `python tools/make-fx.py <wav-klasörü>` (kaynak listesi: `tools/fx-sources.json`).
- **Uyku masallarında ninni.** Altı uyku masalının arkasında çok hafif bir ninni çalar. Bu bir kayıt değildir: tarayıcının kendi ürettiği özgün bir ezgidir (`index.html` içinde `LULL`; yumuşak akor yatağı + seyrek müzik kutusu notaları, her seferinde yeniden kurulur). Bu yüzden indirilecek dosya, telif ya da lisans yoktur. Düzeyi ölçülerek ayarlandı: anlatıcının sesinin yaklaşık 15 dB altında. Masal bitince bir buçuk dakika daha çalıp kendiliğinden söner; Ebeveyn köşesinde “Uyku masalında ninni” ile kapatılır.
- **Sayılar konusu (18 durak).** Sayı kartında rakamın yanında parmaklar ve o kadar nesne durur (“It’s number three. Three apples!”). Yedi oyun: **Dokun ve say** (her resme dokun, Nini saysın, sonra rakamı seç), **Sayı treni** (boş vagona gelen sayı), **Roket geri sayımı** (3, 5 ve 10’dan geriye; “Blast off!”), **Doğum günü pastası** (“I am three!” → üç mum koy, üfle), **Renkli balonlar** (“Pop three red balloons!”), **Rakam çiz** (rakam parmakla noktaların üstünden izlenir; noktalara sırayla dokunarak ya da klavyede Enter ile de çizilir) ve **ksilofon şarkısı** (her sayının kendi notası vardır). Aynı çizme oyunu **Harfler** konusunda da vardır: **Harf yaz** (A–Z büyük harfler, 5 durak; çizgiler okuldaki yazılış sırasında, bitince harfin resmi çıkar: “A! A is for apple.”). Ayrıca on sayfalık **sayı kitabı** “Nini Counts to Ten”: her sayfada resimdekilere dokunarak sayılır.
- **Sayılar 11–20 ve 21–30 (12 + 12 durak).** Büyük sayılar onluk mantığıyla öğretilir: onlar her yerde mavi, birler turuncu; sayı kartında rakamın altında 2×5’lik **onluk kutuları** durur ve Nini kalıbı söyler (“Ten and three make thirteen!”, “Two tens make twenty!”, “Twenty and three make twenty-three!”). İki yeni oyun: **Onluk kutusu** (yumurta kolisi ve elma kasası: on hazır gelir, çocuk tavuğa / ağaca dokunarak istenen sayıya kadar tek tek ekler, Nini sayar, sonra rakam seçilir; 20. yumurtadan bir civciv çıkar) ve **Sayı yolu** (“Hop to fifteen!”: kurbağa ya da tavşan taş taş zıplar, Nini her zıplayışı sayar; yalnızca söylenen taş yürütür, başka taşa dokununca o sayı söylenir). Ayrıca iki basamaklı sayı treni, rakam çizme, ksilofon şarkısı (“Count to Twenty”, “Count to Thirty”), tekerleme ve “On üç mü, otuz mu?” dinleme turu (thirteen / thirty gibi karışan çiftler).
- **Yeni konular (2. sürüm).** 4–6 yaşa üç konu eklendi (21 konu, 221 durak): **Meslekler**, **Deniz canlıları**, **Böcekler ve bahçe**. Üç yeni oyun: **Gölge eşleştirme** (resmi kendi gölgesine sürükle ya da dokun-dokun; eşleştirme hâli **Kime lazım?**: araç, onu kullanan meslekle buluşur), **Nerede saklandı?** (in, on, under, next to: “Put the cat in the box!” → yerleştir, ya da saklananı bul) ve **Havaya göre giyin** (güneşli, yağmurlu, karlı günde Nini'ye uygun iki eşyayı giydir). Kitaplığa iki macera kitabı (*İtfaiye Geliyor*, *Küçük Arı*; 12 kitap) ve bir uyku masalı (*İyi geceler bahçe*; 6 masal) eklendi; itfaiyeci, arı, uğur böceği ve salyangozun kendi karakter sesleri vardır. Ayrıntılar: `MUFREDAT.md`.
- **Yeni konular ve yazma (3. sürüm).** 4–6 yaşa bir konu eklendi (22 konu, 236 durak): **Uzay** (gezegen, Dünya, kuyruklu yıldız, uzaylı, uydu, teleskop; dokunarak sayma, *Let's fly to the moon!* kitabı). Harfler konusuna **küçük harf yazma** (a–z, beş durak; dört çizgili defter satırı, g j p q y alta iner) ve **Adını yaz** (profildeki ad harf harf; ilk harf büyük; Türkçe harfler çizilir ama seslendirilmez, ad sesli söylenmez; ad yoksa “Nini”) eklendi. Gölge eşleştirmede çizilmiş resimler de gölge olur. Meslekler, Deniz canlıları ve Böcekler konularının yollarına da kendi manzaraları geldi (asfalt yol, kumsal, bahçe).
- **Yazma dersi: sayı yazma 0–100 (14 durak).** Ana sayfada ayrı bölüm; 4–6 ve 7–9 profillerinde görünür. MEB okul öncesi ve 1.–2. sınıf kazanımlarına göre sıralanır: yazmaya hazırlık çizgileri → 1–9 → 0 (“hiç”) ve 10 → 11–20 (onluk çubuğu + birlik küpleri) → onar onar 10–100 → 21–100. Yardım adım adım azalır (Nini yazar → noktalı iz → silik iz → bakarak yaz); takılınca bir basamak geri gelir. Say ve yaz, eksik sayıyı bul (birer, ikişer, beşer, onar; geriye) turları vardır. Cümleler `write` ses paketinde (`MUFREDAT.md`).
- **Konu yolu.** Konu sayfasında duraklar kıvrılan bir patikanın üstündedir; her konunun kendi gündüz manzarası ve yol kenarı süsleri vardır (gece düzeninde de gündüz kalır). Nini sıradaki durağın önünde bekler, durak bitince bir sonrakine yürür (`index.html` içinde `TRAIL`, `roadHTML`, `initTrail`).
- **7–9 yaş: okuma ve yazma (70 durak).** Ebeveyn köşesinde çocuğun profilinde “yaş grubu: 7–9” seçilince ana sayfa **Okuma**, **Temalar** ve **Tekrar** (4–6 konuları, hikâyeler, uyku masalları) bölümlerine ayrılır. Dört okuma bölümü (önce Türkçedeki gibi okunan sesler m s t p n e i, sonra b d k l f g h r ve a, sonra iki harfli sesler sh ch th; iki harf tek kart olarak durur; sonra Türkçede başka okunan ya da hiç olmayan harfler c j w y x o u, kartta kısa bir Türkçe notla), MEB 2.–3. sınıfa paralel beş tema (School Life, Classroom Life, **Saat kaç?**, **Kasabam**, **Ailem**: he / she, “How old is she?”) ve dokuz okuma kitabı. Yedi yeni oyun: **Sesleri tanı** (harf + anahtar resim + sesi), **Sesi duy, harfi bul**, **Birleştir** (harflere dokun, harfler kayarak birleşir, resmi bul), **Oku, resmi bul** (yazılı kelime; yanlışta harf harf seslendirilir), **Kelimeyi yaz** ve **Cümle kur** (dokunarak ya da sürükleyerek sıraya dizme), **Konuşalım** (örnek diyalog, sonra karakterin sorusuna Nini için cevap seçme), **Saat kaç?** (akrep kırmızı ve kısa, yelkovan mavi ve uzun; yanlışta hangi kola bakılacağı söylenir), **Saati kur** (rakama dokununca akrep döner ve saat söylenir) ve **Kasaba haritası** (“The bank is between the hospital and the park.” → kapalı yeri bul). Okuma kitaplarında “Nini okusun” (kelimeler okundukça yanar) ya da “Ben okuyayım” (takılınan kelimeye dokununca okunur) seçilir; sonunda bir anlama sorusu. Ekranda kısa Türkçe ipuçları “Türkçe anlamı” ayarıyla kapanır; konuşma yine yalnızca İngilizcedir. Sesler ayrı paketlerdedir (`audio/us-r79.mp3`, `audio/us-r79b.mp3`, `audio/us-r79c.mp3`); harf sesleri (/m/, /e/ …) kısa kelimelerin içinden kesilerek üretilir (`tools/make-voice.py`, `PHONICS`).
- Sürüklenen her şey **dokun-seç, sonra sepete dokun** yoluyla da yapılabilir (klavyede Enter/Boşluk).
- Yanlış cevapta ceza yok: nesne yerine süzülür, Nini ne seçildiğini ve ipucunu söyler; yardım adım adım artar.
- Uygulama **yalnızca İngilizce konuşur**. Yönlendirmeler kısa İngilizce cümleler, el işareti ve resimlerle verilir; büyük düğmeler, sağ üstte **tekrar dinle**, sol üstte **ana sayfa**; telefonun “geri” hareketi ve Escape de çıkış yapar.

## Telefona kurma ve internetsiz kullanım

Sayfa bir **web adresinden** (https; ör. GitHub Pages) açılınca telefona uygulama gibi kurulabilir:
- **Android (Chrome):** tarayıcı menüsünden **“Ana ekrana ekle”** ya da **“Uygulamayı yükle”**.
- **iPhone/iPad (Safari):** Paylaş düğmesi → **“Ana Ekrana Ekle”**.

Kurulan uygulama tam ekran açılır, simgesi ve açılış ekranında Nini vardır. İlk açılışta oyun, resimler, temel konuşmalar ve hayvan sesleri cihaza kaydedilir (≈ 23 MB); internet olmadan da açılır. Ana ekrandan açılan uygulamada geri kalan ses paketleri (hikâyeler, uyku masalları, konular, okuma; ≈ 43 MB) kendiliğinden iner; tarayıcıda her paket ilk gerektiğinde iner ve saklanır. Güncellemede yalnızca değişen dosyalar iner. Dışarıya yalnızca isimsiz kullanım sayıları (ebeveyn köşesinden kapatılabilir), ebeveyn izin verdiyse yarış bilgileri ve ebeveyn premium kod yazdıysa o kod gider; ayrıntılar `gizlilik.html` sayfasında.

Dosyalar: `manifest.webmanifest`, `sw.js` (çevrimdışı çalışma; elle düzenlenmez), `icons/` (simgeler, iPhone/iPad açılış ekranları; Nini, oyundaki çizimin aynısıdır: `index.html` → `owlSVG`, sahne `tools/nini-stage.mjs`), yazı tipleri sayfanın içinde (Baloo 2 ve Nunito, SIL OFL; kaynak dosyalar ve lisanslar `fonts/`). Bir dosya değişince:
```bash
node ingilizce-oyun/tools/make-sw.mjs
```
Simgeler ve açılış ekranları `node ingilizce-oyun/tools/make-icons.mjs`, yazı tipleri `python3 ingilizce-oyun/tools/make-fonts.py` ile yeniden üretilir.

## Kayıt

Tarayıcının `localStorage` alanında `bubu-english-v1` anahtarı. Yeni alanlar eskilerin yanına eklenir:
`story.picnic { plays, stickers[], last }`, `market { visits, bought{} }`, `pet { kind, day, step, days, outfit[], muddy }`, `settings.onlineVoice`, `profiles[].age` (`'79'`: 7–9 yaş; alan yoksa 4–6).
Eski kayıtlar (yıldız, kelimeler, hazineler, ayarlar) olduğu gibi korunur. Kayıt yalnızca o cihazdadır; adrese göre ayrı tutulur.

## Gerçek telefonda ses testi

Uygulama, bütün İngilizce cümleleri **önceden kaydedilmiş doğal ses klipleriyle** söyler (Kokoro-82M sinir ağı sesi, Apache-2.0; anlatıcı: `af_heart`). Hikâye kitaplarında tırnak içindeki sözleri karakterler kendi sesleriyle söyler (kedi, köpek, ördek, ejderha… her birine ayrı ses ve perde; `tools/make-voice.py` içindeki `CAST`), anlatım oyundakinden biraz daha yavaştır; uyku masalları yumuşak ve daha da yavaş bir sesle okunur (cümleler arasındaki bekleme kısadır: yaklaşık yarım saniye). İngiliz aksanı şimdilik kapalıdır (kayıtları yeterince net çıkmadı; `index.html` içinde `UK_ENABLED`). Klipler bu depoda durur; oyun oynanırken hiçbir metin dışarı gönderilmez. Klibi olmayan bir cümle çıkarsa cihazın kendi sesi kullanılır (bulut sesleri yalnızca Ebeveyn köşesinde “Çevrim içi ses” açıksa).

Yeni kelime ya da cümle eklenince klipler yeniden üretilir:
```bash
node ingilizce-oyun/tools/dump-lines.mjs > lines.json
```
```bash
python3 ingilizce-oyun/tools/make-voice.py lines.json <kokoro-model-klasörü> ingilizce-oyun/audio
```
Baykuşun adı (Nini) geçen cümlelerde adın “Nii-ni” okunduğu ayrıca yalnızca sesleri yazan bir tanıyıcıyla denetlenir: komutun başına `BUBU_PHONES="<python> ingilizce-oyun/tools/phones.py <wav2vec2-model-klasörü>"` eklenir (ayrıntılar `tools/make-voice.py` başında).

Resim atlasları: `python3 ingilizce-oyun/tools/make-art.py <fluent-emoji-3d/assets>` (ayrıntılar araçların başında).

1. Bilgisayarda depo kökünden yerel sunucu açın:
   ```bash
   python3 -m http.server 8000
   ```
   Telefonla aynı Wi‑Fi’de `http://<bilgisayarın-IP-adresi>:8000/ingilizce-oyun/` adresini açın.
2. Sağ üstteki dişliye **1 saniye basılı tutun** → Ebeveyn köşesi. “İngilizce dene” düğmesine basın; kayıtlı doğal sesi duymalısınız (yedek cihaz sesinin adı da orada yazar).
3. Kontrol listesi:
   - [ ] Ana sayfadaki **Nini’nin Pikniği**, **Minik Market** ve **Minik Dostum** kartlarına ilk dokunuşta konuşma hemen başlıyor ve hiç Türkçe konuşulmuyor.
   - [ ] iPhone’da sessiz düğmesi açık ve kapalıyken deneyin (oyun efektleri sessizde kısılabilir, konuşma devam etmeli).
   - [ ] Düşük ses ve Bluetooth kulaklıkla deneyin.
   - [ ] Konuşma sırasında ekranı kilitleyin: konuşma durmalı; geri dönünce tekrar dinle düğmesi zıplamalı, ilk dokunuşla devam etmeli.
   - [ ] Tekrar dinle düğmesine hızlıca 10 kez basın; ses kilitlenmemeli.
   - [ ] Sürükleyerek ve dokun-seç / dokun-bırak ile oynayın; iki parmakla ve ekran kenarından başlayan sürükleme denenmeli.
   - [ ] Minik Dostum’da bütün bir gün oynayın (kahvaltı → uyku → güneşe dokun); sabah hayvan büyümeli.
   - [ ] Hayvan seslerini dinleyin (Minik Dostum’da hayvana dokunun; çiftlik gezisinde ineğe, ata, koyuna dokunun): gerçek kayıt duyulmalı.
   - [ ] Ayarlardan “Yavaş” konuşmayı deneyin; bir hikâye kitabında karakter seslerini dinleyin.

## Otomatik test

Playwright ile uçtan uca test (konuşma motoru sahtelenir, hangi cümlenin hangi dilde istendiği kaydedilir):

```bash
npm install --no-save playwright@1.48.2
```
```bash
npx playwright install chromium
```
```bash
node ingilizce-oyun/test/e2e.mjs
```

Ekran görüntüleri `ingilizce-oyun/test/shots/` klasörüne yazılır (depoya eklenmez).

# Trafik Ustası (Traffic Maestro) — Gizlilik Politikası

*Son güncelleme: 14 Aralık 2026*

Trafik Ustası, parmakla yol çizilen bir trafik bulmacası oyunudur. Oyun **hiçbir kişisel veri toplamaz** ve kimseyle bilgi paylaşmaz. Oyunu geliştirebilmek için yalnızca kimin oynadığını belirtmeyen **isimsiz kullanım sayıları** gönderir.

## Kısaca

- **Kişisel veri yok:** Hesap, ad, e-posta, konum, cihaz kimliği ya da reklam kimliği yoktur.
- **İsimsiz sayılar:** Uygulama, internet varsa, "bugün açıldı", "bölüm bitti" gibi kısa olay adları gönderir. Bunlar bir kişiye ya da cihaza bağlanmaz; yalnızca günlük toplamlar tutulur.
- **Cihazda:** İlerlemen ve ayarların yalnızca kendi cihazında tutulur.
- **İnternetsiz de oynanır:** İnternet yoksa sayılar telefonda bekler, oyun aynen çalışır.

## Toplanan veriler

Kişisel veri toplanmaz. Trafik Ustası hesap, giriş, ad, e-posta, konum, kişiler, fotoğraf, kamera, mikrofon, cihaz tanımlayıcısı ya da reklam kimliği istemez ve kullanmaz. Oyunda reklam, satın alma ya da başka bir şirketin analiz veya hata raporlama aracı yoktur.

## İsimsiz kullanım sayıları

Oyunu geliştirebilmek için iPhone ve Android uygulaması (1.0.3 ve sonraki sürümler), internet varsa, kimin oynadığını belirtmeyen kısa olay adları gönderir:

- "bugün açıldı" (iPhone ya da Android, oyunun dili ve uygulama sürümü), "ilk kez açıldı" ve ilk açılıştan bu yana geçen gün sayısı (ör. "3. gün", "8–30 gün"),
- açılan oyun türü (karayolu, demiryolu, havalimanı ya da serbest atölye),
- kazanılan ya da kaybedilen bölümün türü, kazanılan bölümün numarası ve yıldız sayısı (1–3), ipucu kullanımı,
- oyunda geçen sürenin kaba aralığı (ör. "3–5 dakika").

Ad, e-posta, telefon numarası, konum, cihaz kimliği, reklam kimliği ya da serbest metin gönderilmez; olaylar bir kişiye ya da cihaza bağlanmaz. İlk açılış günü yalnızca telefonda tutulur, dışarıya yalnızca "kaç gün geçti" gider.

Olaylar tek tek saklanmaz: Supabase'deki veritabanında yalnızca gün başına toplam sayılar tutulur (ör. "14 Aralık: 120 bölüm bitti"). Bu sayılar yalnızca oyunun nasıl oynandığını görmek ve geliştirmek için kullanılır; reklam, profil ya da izleme için kullanılmaz, kimseyle paylaşılmaz ve satılmaz.

Bağlantı sırasında telefonun IP adresi Supabase'in sunucularına ulaşır ve kısa süreli teknik kayıtlarda tutulabilir; sayılarla birlikte saklanmaz. Oyunun web sürümü bu sayıları göndermez.

## Cihazda saklanan bilgiler

Bölüm ilerlemen (kazandığın yıldızlar), ses ayarın, serbest atölyede kurduğun düzenler ve sayaçların kullandığı ilk açılış günü yalnızca senin cihazında, oyunun kendi yerel deposunda tutulur. Uygulamayı silince bunlar da silinir.

## İnternet bağlantısı

Oyun internetsiz oynanır. İnternet yalnızca yukarıdaki isimsiz sayıları göndermek için kullanılır. Uygulamayı indirmek ve güncellemek App Store ya da Google Play üzerinden olur; bu mağazaların kendi gizlilik politikaları geçerlidir.

## Üçüncü taraflar

İsimsiz kullanım sayıları toplanmak için Supabase'den (veri işleyicimiz) geçer. Bunun dışında hiçbir üçüncü tarafa bilgi aktarılmaz.

## Çocuklar

Biz hiçbir kullanıcıdan, dolayısıyla çocuklardan da kişisel veri toplamayız; yalnızca yukarıdaki isimsiz toplam sayılar tutulur.

## Değişiklikler

Bu politika değişirse güncel hâli bu sayfada, yeni tarihiyle yayımlanır.

## İletişim

Sorularını [Trafik Ustası destek sayfasındaki](destek.md) yollardan ya da App Store veya Google Play'deki Trafik Ustası sayfasında yazan geliştirici iletişim adresinden iletebilirsin.

---

## Privacy Policy (English summary)

*Last updated: 14 December 2026*

Traffic Maestro (Trafik Ustası) does not collect personal data and shares nothing with anyone. It needs no account and does not access location, contacts, photos, camera, microphone, device identifiers or advertising IDs. It contains no ads, purchases or third-party analytics or crash reporting tools.

To improve the game, the iPhone and Android app (version 1.0.3 and later) sends **anonymous usage counts** when online: short event names such as "opened today" (iPhone or Android, game language and app version), "first launch", days since first launch, the type of game opened (road, rail, airport or free workshop), the type of level won or lost, the number of the level won and its stars, hint use, and a rough range of play time. No name, email, phone number, location, device ID, advertising ID or free text is sent, and events are not linked to a person or device. Events are not stored one by one: our Supabase database keeps only daily totals. They are used only to see how the game is played and improve it, never for ads, profiling or tracking, and are not shared or sold. The phone's IP address reaches Supabase's servers during the connection and may be kept briefly in technical logs; it is not stored with the counts. The web version sends no counts.

Your level progress, sound setting, workshop layouts and the first-launch day used by the counters are kept only in the app's local storage on your device and are deleted when you remove the app. The game plays fully offline; if there is no internet, counts wait on the phone. App downloads and updates are handled by the App Store or Google Play under their own privacy policies.

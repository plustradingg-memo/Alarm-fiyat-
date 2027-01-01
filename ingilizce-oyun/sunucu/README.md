# Yarış sunucusu

Haftalık puan tablosu için küçük bir Supabase (PostgreSQL) arka ucu. Ana uygulama (1.3.0’dan beri) bu sunucuya yalnızca ebeveyn yarışa izin verdiyse ya da premium kod yazıldıysa bağlanır. Sunucu kapalıyken oyunlar çalışır, yalnızca yarış tablosu gelmez.
Ücretsiz plan bir hafta az kullanılan projeyi uyutur; günlük ses işindeki `sunucu` adımı (bubu-gemini-ucretsiz.yml) her gün birkaç boş istekle açık tutar.

- `yaris.sql`: tablolar ve işlevler (yalnızca yeni kurulum). Supabase SQL Editor'a yapıştırılıp çalıştırılır; ardından `yaris-guncelle-1`, `-2` ve `-3` sırayla çalıştırılır. Çalıştırmadan önce en alttaki yönetici şifresi değiştirilir. **Kurulu sunucuda tek başına yeniden çalıştırılmaz:** işlevlerin ilk sürümünü geri yükler.
- `yaris-guncelle-1.sql`: ilk kurulumdan sonraki güncelleme (sayılar 101'den başlar, 30 gün girmeyenler yeni biri katılırken silinir).
- `yaris-guncelle-2.sql`: ikinci güncelleme (oynama zamanı, oyun ve konu sayıları, oyuncu ayrıntısı). Yeniden çalıştırılması zararsızdır; panelin içindeki "Kodu kopyala" düğmesi bu dosyayı verir.
- `yaris-guncelle-3.sql`: 30 gün girmeyen oyuncuları her gün silen zamanlanmış iş (pg_cron). Gizlilik sayfasındaki 30 gün sözü buna dayanır; 28.12.2026'da uygulandı.
- `yaris-guncelle-4.sql`: yeni oyuncu sayısına günlük üst sınır. **Henüz uygulanmadı** (sunucu erişimi gelince çalıştırılacak).
- `premium.sql`: tek kullanımlık premium kodlar (tablo, kodu kullanma ve panel işlevleri). `yaris.sql`'den sonra kurulur; yeniden çalıştırmak güvenlidir, panel "Kodu kopyala" düğmesiyle verir. Kodlar panelin "Premium kodlar" sekmesinden oluşturulur, depoda ve panel dosyasında yazmaz.
- `yonetici.html`: yönetici panelinin kaynağı. Elle doldurulmaz; tek dosyalık panel `panel-yap.py` ile üretilir: örnek veriyle `python3 panel-yap.py cikti.html`, gerçek sunucuyla `python3 panel-yap.py cikti.html https://PROJE.supabase.co ACIK_ANAHTAR`.
  Parktaki oyunların ve konuların görünen adları dosyadaki `PARK` ve `KONU` listelerindedir; uygulamaya yeni oyun eklenince buraya da eklenir.
- `yaris-istemci-taslak.py`: deneme sayfasına yarış ekranlarını ekleyen yama (uygulama tarafı).

Kurallar: çocuktan serbest yazı alınmaz (ad hazır listeden kurulur), oyuncular birbirine hiçbir şey gönderemez, tablolara doğrudan erişim yoktur,
ad/yaş/konum/cihaz kimliği/IP tutulmaz, 30 gün girmeyen oyuncu silinir. `service_role` anahtarı hiçbir yere yazılmaz.

Yerelde denendi (PostgreSQL 16): doğrudan tablo erişimi reddedilir, geçersiz ad ve serbest yazı kabul edilmez, puan çağrı başına 30 ve günde 600 ile sınırlıdır,
yanlış anahtar ve yanlış yönetici şifresi reddedilir, engellenen oyuncu tablodan düşer.

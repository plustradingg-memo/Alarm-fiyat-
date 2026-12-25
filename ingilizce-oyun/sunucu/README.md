# Yarış sunucusu (deneme aşaması)

Haftalık puan tablosu için küçük bir Supabase (PostgreSQL) arka ucu. Ana uygulamada henüz kullanılmıyor.

- `yaris.sql`: tablolar ve işlevler. Supabase SQL Editor'a yapıştırılıp çalıştırılır. Çalıştırmadan önce en alttaki yönetici şifresi değiştirilir.
- `yaris-guncelle-1.sql`: ilk kurulumdan sonraki güncelleme (sayılar 101'den başlar, 30 gün girmeyenler yeni biri katılırken silinir). Yeni kurulumda gerekmez.
- `yaris-guncelle-2.sql`: ikinci güncelleme (oynama zamanı, oyun ve konu sayıları, oyuncu ayrıntısı). Yeniden çalıştırılması zararsızdır; panelin içindeki "Kodu kopyala" düğmesi bu dosyayı verir.
- `premium.sql`: tek kullanımlık premium kodlar (tablo, kodu kullanma ve panel işlevleri). `yaris.sql`'den sonra kurulur. Kodların listesi depoda durmaz; `panel-yap.py` dördüncü girdi olarak verilen `kodlar.json`'dan doldurur ve panelde "Kodu kopyala" düğmesiyle verir. Bu listeyle üretilen panel kodları içerir: herkese açık bir adrese konmaz.
- `yonetici.html`: yönetici panelinin kaynağı. Elle doldurulmaz; tek dosyalık panel `panel-yap.py` ile üretilir: örnek veriyle `python3 panel-yap.py cikti.html`, gerçek sunucuyla `python3 panel-yap.py cikti.html https://PROJE.supabase.co ACIK_ANAHTAR kodlar.json`.
  Parktaki oyunların ve konuların görünen adları dosyadaki `PARK` ve `KONU` listelerindedir; uygulamaya yeni oyun eklenince buraya da eklenir.
- `yaris-istemci-taslak.py`: deneme sayfasına yarış ekranlarını ekleyen yama (uygulama tarafı).

Kurallar: çocuktan serbest yazı alınmaz (ad hazır listeden kurulur), oyuncular birbirine hiçbir şey gönderemez, tablolara doğrudan erişim yoktur,
ad/yaş/konum/cihaz kimliği/IP tutulmaz, 30 gün girmeyen oyuncu silinir. `service_role` anahtarı hiçbir yere yazılmaz.

Yerelde denendi (PostgreSQL 16): doğrudan tablo erişimi reddedilir, geçersiz ad ve serbest yazı kabul edilmez, puan çağrı başına 30 ve günde 600 ile sınırlıdır,
yanlış anahtar ve yanlış yönetici şifresi reddedilir, engellenen oyuncu tablodan düşer.

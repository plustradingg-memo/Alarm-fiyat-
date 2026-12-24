# Yarış sunucusu (deneme aşaması)

Haftalık puan tablosu için küçük bir Supabase (PostgreSQL) arka ucu. Ana uygulamada henüz kullanılmıyor.

- `yaris.sql`: tablolar ve işlevler. Supabase SQL Editor'a yapıştırılıp çalıştırılır. Çalıştırmadan önce en alttaki yönetici şifresi değiştirilir.
- `yaris-guncelle-1.sql`: ilk kurulumdan sonraki güncelleme (sayılar 101'den başlar, 30 gün girmeyenler yeni biri katılırken silinir). Yeni kurulumda gerekmez.
- `yonetici.html`: yönetici paneli. `__RACE_URL__` ve `__RACE_KEY__` yerine proje adresi ve herkese açık (anon) anahtar yazılır; boş bırakılırsa örnek veriyle açılır.
- `yaris-istemci-taslak.py`: deneme sayfasına yarış ekranlarını ekleyen yama (uygulama tarafı).

Kurallar: çocuktan serbest yazı alınmaz (ad hazır listeden kurulur), oyuncular birbirine hiçbir şey gönderemez, tablolara doğrudan erişim yoktur,
ad/yaş/konum/cihaz kimliği/IP tutulmaz, 30 gün girmeyen oyuncu silinir. `service_role` anahtarı hiçbir yere yazılmaz.

Yerelde denendi (PostgreSQL 16): doğrudan tablo erişimi reddedilir, geçersiz ad ve serbest yazı kabul edilmez, puan çağrı başına 30 ve günde 600 ile sınırlıdır,
yanlış anahtar ve yanlış yönetici şifresi reddedilir, engellenen oyuncu tablodan düşer.

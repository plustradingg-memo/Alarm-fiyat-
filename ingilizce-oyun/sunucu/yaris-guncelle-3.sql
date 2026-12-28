-- Nini · Güncelleme 3 (28.12.2026, uygulandı): 30 gündür girmeyen oyuncular her gün silinir.
-- Önceden temizlik yalnızca yeni biri katılınca çalışıyordu; gizlilik sayfasındaki 30 gün sözü böylece her durumda tutulur.
create extension if not exists pg_cron;
select cron.schedule('nini-temizlik', '17 1 * * *', 'select public.nini_temizle()');

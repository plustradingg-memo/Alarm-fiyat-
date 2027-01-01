-- Nini ile İngilizce · Yarış sunucusu (Supabase / PostgreSQL)
-- Kurulum: Supabase'de SQL Editor'a bu dosyanın tamamını yapıştırıp "Run" denir. Yalnızca YENİ kurulum içindir.
-- Kurulu sunucuda yeniden çalıştırılırsa işlevlerin ilk sürümlerini geri yükler: ardından yaris-guncelle-1, -2, -3 (ve uygulandıysa -4) sırayla
-- yeniden çalıştırılmalıdır. Yeni kurulumda da bu dosyadan sonra güncellemeler sırayla çalıştırılır.
-- ÖNCE en alttaki satırdaki YONETICI-SIFRESINI-BURAYA-YAZ yazısını kendi şifrenizle değiştirin (en az 10 karakter).
--
-- Güvenlik ve çocuk gizliliği:
--  * Tablolara dışarıdan doğrudan erişim yoktur (RLS açık, kural yok). Her şey aşağıdaki işlevlerden geçer.
--  * Çocuktan serbest yazı alınmaz: takma ad sunucudaki hazır listelerden (renk + hayvan + sayı) kurulur.
--  * Ad, yaş, e-posta, konum, cihaz kimliği, IP tutulmaz. Tutulanlar: takma ad, puan, ilerleme sayısı, son giriş zamanı
--    (2. güncellemeden sonra ayrıca: oynama süresi, oynanan oyun ve konuların günlük sayıları).
--  * Oyuncular birbirine hiçbir şey gönderemez; yalnızca haftalık puan tablosunu görürler.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.nini_oyuncu (
  id         uuid primary key default gen_random_uuid(),
  anahtar    uuid not null default gen_random_uuid(),        -- cihazda saklanan gizli anahtar; kimse okuyamaz
  renk       smallint not null,
  hayvan     smallint not null,
  sayi       smallint not null,
  ad         text not null unique,
  olusturma  timestamptz not null default now(),
  son_giris  timestamptz not null default now(),
  gun        integer not null default 1,                     -- kaç ayrı gün girdi
  durak      integer not null default 0,                     -- bitirdiği durak sayısı
  son_yer    text not null default '',                       -- son oynadığı yerin kodu (ör. "park:pop")
  engelli    boolean not null default false,
  bugun      date not null default (now() at time zone 'Europe/Istanbul')::date,
  bugun_puan integer not null default 0                      -- günlük puan sınırı için
);
create table if not exists public.nini_puan (
  oyuncu uuid not null references public.nini_oyuncu(id) on delete cascade,
  hafta  date not null,                                      -- haftanın pazartesi günü (Türkiye saati)
  puan   integer not null default 0,
  primary key (oyuncu, hafta)
);
create index if not exists nini_puan_hafta on public.nini_puan (hafta, puan desc);
create table if not exists public.nini_ayar (
  k text primary key,
  v text not null
);
alter table public.nini_oyuncu enable row level security;
alter table public.nini_puan enable row level security;
alter table public.nini_ayar enable row level security;
revoke all on public.nini_oyuncu, public.nini_puan, public.nini_ayar from anon, authenticated;

-- Hazır ad listeleri (uygulamadaki sırayla aynı olmalı)
create or replace function public.nini_renkler() returns text[] language sql immutable as
$$ select array['Mavi','Kırmızı','Yeşil','Sarı','Mor','Turuncu','Pembe','Turkuaz'] $$;
create or replace function public.nini_hayvanlar() returns text[] language sql immutable as
$$ select array['Kaplan','Tavşan','Panda','Kedi','Tilki','Aslan','Penguen','Kaplumbağa','Yunus','Baykuş','Koala','Zürafa'] $$;
create or replace function public.nini_hafta() returns date language sql stable as
$$ select date_trunc('week', now() at time zone 'Europe/Istanbul')::date $$;

-- Haftalık tablo: ilk 20 ve çağıran oyuncunun kendi sırası
create or replace function public.nini_tablo(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare h date := nini_hafta(); r jsonb; ben jsonb;
begin
  with sira as (
    select o.id, o.ad, o.renk, o.hayvan, p.puan, row_number() over (order by p.puan desc, o.olusturma) as n
    from nini_puan p join nini_oyuncu o on o.id = p.oyuncu
    where p.hafta = h and not o.engelli and p.puan > 0)
  select coalesce(jsonb_agg(jsonb_build_object('ad', ad, 'renk', renk, 'hayvan', hayvan, 'puan', puan, 'sira', n, 'ben', id = p_id) order by n) filter (where n <= 20), '[]'::jsonb),
         (jsonb_agg(jsonb_build_object('ad', ad, 'renk', renk, 'hayvan', hayvan, 'puan', puan, 'sira', n, 'ben', true)) filter (where id = p_id)) -> 0
  into r, ben from sira;
  return jsonb_build_object('hafta', h, 'liste', r, 'ben', ben);
end $$;

-- Eski kayıtları siler; nini_katil içinden çağrılır, dışarıdan çağrılamaz.
create or replace function public.nini_temizle() returns void language sql security definer set search_path = public as
$$ delete from nini_oyuncu where son_giris < now() - interval '30 days'; delete from nini_puan where hafta < nini_hafta() - 28; $$;
revoke all on function public.nini_temizle() from public, anon, authenticated;

-- Yeni oyuncu: ad sunucudaki listelerden kurulur. Aynı ad alınmışsa sayı değiştirilir.
create or replace function public.nini_katil(p_renk int, p_hayvan int, p_sayi int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare R text[] := nini_renkler(); H text[] := nini_hayvanlar(); s int; i int := 0; o nini_oyuncu;
begin
  if p_renk is null or p_hayvan is null or p_renk < 0 or p_renk >= array_length(R, 1) or p_hayvan < 0 or p_hayvan >= array_length(H, 1) then
    raise exception 'gecersiz ad';
  end if;
  if (select count(*) from nini_oyuncu where olusturma > now() - interval '1 minute') > 120 then raise exception 'cok fazla istek'; end if;
  -- 30 gündür girmeyen oyuncular ve eski haftaların puanları yeni biri katılırken silinir (veri gereğinden uzun tutulmaz).
  perform nini_temizle();
  s := greatest(101, least(999, coalesce(p_sayi, 101)));
  loop
    begin
      insert into nini_oyuncu (renk, hayvan, sayi, ad) values (p_renk, p_hayvan, s, R[p_renk + 1] || ' ' || H[p_hayvan + 1] || ' ' || s) returning * into o;
      exit;
    exception when unique_violation then
      i := i + 1;
      if i > 60 then raise exception 'ad bulunamadi'; end if;
      s := case when i <= 30 then 101 + floor(random() * 899)::int else 1000 + floor(random() * 9000)::int end;
    end;
  end loop;
  return jsonb_build_object('id', o.id, 'anahtar', o.anahtar, 'ad', o.ad, 'renk', o.renk, 'hayvan', o.hayvan);
end $$;

-- Giriş ve puan bildirimi. Puan her çağrıda en çok 30, günde en çok 600 artar (hileye karşı).
-- p_yer yalnızca küçük harf, rakam, ":" ve "_" içerebilir; serbest yazı kabul edilmez.
create or replace function public.nini_bildir(p_id uuid, p_anahtar uuid, p_puan int, p_durak int, p_yer text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare o nini_oyuncu; d date := (now() at time zone 'Europe/Istanbul')::date; ek int;
begin
  select * into o from nini_oyuncu where id = p_id and anahtar = p_anahtar for update;
  if not found then return jsonb_build_object('yok', true); end if;
  if o.engelli then return jsonb_build_object('engelli', true); end if;
  if o.bugun <> d then o.gun := o.gun + 1; o.bugun := d; o.bugun_puan := 0; end if;
  ek := least(greatest(coalesce(p_puan, 0), 0), 30, 600 - o.bugun_puan);
  update nini_oyuncu set son_giris = now(), gun = o.gun, bugun = o.bugun, bugun_puan = o.bugun_puan + ek,
    durak = least(greatest(coalesce(p_durak, durak), 0), 2000),
    son_yer = case when p_yer ~ '^[a-z0-9_:]{1,40}$' then p_yer else son_yer end
  where id = o.id;
  if ek > 0 then
    insert into nini_puan (oyuncu, hafta, puan) values (o.id, nini_hafta(), ek)
    on conflict (oyuncu, hafta) do update set puan = nini_puan.puan + excluded.puan;
  end if;
  return nini_tablo(o.id);
end $$;

-- Oyuncunun kendi kaydını silmesi (uygulamadaki "Yarıştan çık")
create or replace function public.nini_cik(p_id uuid, p_anahtar uuid) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from nini_oyuncu where id = p_id and anahtar = p_anahtar;
  return found;
end $$;

-- Yönetici: şifre sunucuda özetlenmiş durur. Yanlış şifrede kısa bekleme vardır.
create or replace function public.nini_yonetici_mi(p_sifre text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  select v into h from nini_ayar where k = 'yonetici';
  -- Şifre değiştirilmeden bırakıldıysa yönetici girişi kapalıdır.
  if h is null or p_sifre is null or length(p_sifre) < 10 or p_sifre = 'YONETICI-SIFRESINI-' || 'BURAYA-YAZ' or crypt(p_sifre, h) <> h then perform pg_sleep(1); return false; end if;
  return true;
end $$;
create or replace function public.nini_yonetici_liste(p_sifre text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare h date := nini_hafta();
begin
  if not nini_yonetici_mi(p_sifre) then raise exception 'yetki yok'; end if;
  return jsonb_build_object('simdi', now(), 'hafta', h, 'oyuncular', coalesce((
    select jsonb_agg(jsonb_build_object('id', o.id, 'ad', o.ad, 'renk', o.renk, 'hayvan', o.hayvan, 'olusturma', o.olusturma, 'son_giris', o.son_giris,
      'gun', o.gun, 'durak', o.durak, 'son_yer', o.son_yer, 'engelli', o.engelli, 'puan', coalesce(p.puan, 0)) order by o.son_giris desc)
    from nini_oyuncu o left join nini_puan p on p.oyuncu = o.id and p.hafta = h), '[]'::jsonb));
end $$;
create or replace function public.nini_yonetici_engelle(p_sifre text, p_id uuid, p_engelli boolean) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not nini_yonetici_mi(p_sifre) then raise exception 'yetki yok'; end if;
  update nini_oyuncu set engelli = coalesce(p_engelli, true) where id = p_id;
  return found;
end $$;

revoke all on function public.nini_tablo(uuid), public.nini_katil(int, int, int), public.nini_bildir(uuid, uuid, int, int, text), public.nini_cik(uuid, uuid),
  public.nini_yonetici_mi(text), public.nini_yonetici_liste(text), public.nini_yonetici_engelle(text, uuid, boolean) from public;
grant execute on function public.nini_katil(int, int, int), public.nini_bildir(uuid, uuid, int, int, text), public.nini_cik(uuid, uuid),
  public.nini_yonetici_liste(text), public.nini_yonetici_engelle(text, uuid, boolean) to anon, authenticated;

-- YÖNETİCİ ŞİFRESİ: aşağıdaki tırnak içindeki yazıyı kendi şifrenizle değiştirin, sonra çalıştırın.
insert into public.nini_ayar (k, v) values ('yonetici', extensions.crypt('YONETICI-SIFRESINI-BURAYA-YAZ', extensions.gen_salt('bf', 10)))
on conflict (k) do nothing;  -- dosya yeniden çalıştırılırsa belirlediğiniz şifre korunur

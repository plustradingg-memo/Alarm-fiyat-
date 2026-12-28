-- Nini · Güncelleme 2: yönetici paneline yeni bilgiler.
-- Yönetici şifreniz ve oyuncular aynen kalır. Yeniden çalıştırmak güvenlidir.
-- Eklenenler yalnızca sayıdır: oynama süresi, biten oyun, toplam puan, gün/saat toplamları ve oynanan yerlerin kodu.
-- Ad, yaş, konum, cihaz bilgisi ve IP yine tutulmaz.

alter table public.nini_oyuncu
  add column if not exists toplam integer not null default 0,   -- katıldığından beri puan
  add column if not exists oyun   integer not null default 0,   -- biten oyun ve durak
  add column if not exists sure   integer not null default 0;   -- yaklaşık oynama süresi (saniye)

create table if not exists public.nini_gunluk (
  oyuncu uuid not null references public.nini_oyuncu(id) on delete cascade,
  gun    date not null,
  puan   integer not null default 0,
  oyun   integer not null default 0,
  sure   integer not null default 0,
  primary key (oyuncu, gun)
);
create index if not exists nini_gunluk_gun on public.nini_gunluk (gun);
create table if not exists public.nini_yer (
  oyuncu uuid not null references public.nini_oyuncu(id) on delete cascade,
  yer    text not null,
  sayi   integer not null default 0,
  son    timestamptz not null default now(),
  primary key (oyuncu, yer)
);
create table if not exists public.nini_saat (                    -- kimin oynadığı yazılmaz, yalnızca saatlik toplam
  gun  date not null,
  saat smallint not null,
  oyun integer not null default 0,
  primary key (gun, saat)
);
alter table public.nini_gunluk enable row level security;
alter table public.nini_yer enable row level security;
alter table public.nini_saat enable row level security;
revoke all on public.nini_gunluk, public.nini_yer, public.nini_saat from anon, authenticated;

-- Güncellemeden önceki puanlar toplama ve bugüne işlenir.
update public.nini_oyuncu o set toplam = p.t
  from (select oyuncu, sum(puan)::int as t from public.nini_puan group by oyuncu) p where p.oyuncu = o.id and o.toplam < p.t;
insert into public.nini_gunluk (oyuncu, gun, puan) select id, bugun, bugun_puan from public.nini_oyuncu on conflict do nothing;

create or replace function public.nini_temizle() returns void language sql security definer set search_path = public as $$
  delete from nini_oyuncu where son_giris < now() - interval '30 days';
  delete from nini_puan where hafta < nini_hafta() - 28;
  delete from nini_gunluk where gun < current_date - 30;
  delete from nini_saat where gun < current_date - 30;
$$;
revoke all on function public.nini_temizle() from public, anon, authenticated;

-- Giriş, puan ve biten oyun bildirimi. p_yer doluysa bir oyun ya da durak bitmiştir; boşsa yalnızca "buradayım" demektir.
-- Süre: art arda iki bildirim arası 200 saniyeden kısaysa eklenir (uygulama açıkken iki dakikada bir bildirim gelir).
create or replace function public.nini_bildir(p_id uuid, p_anahtar uuid, p_puan int, p_durak int, p_yer text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare o nini_oyuncu; z timestamp := now() at time zone 'Europe/Istanbul'; d date := z::date; ek int; sn int; bitti int;
begin
  select * into o from nini_oyuncu where id = p_id and anahtar = p_anahtar for update;
  if not found then return jsonb_build_object('yok', true); end if;
  if o.engelli then return jsonb_build_object('engelli', true); end if;
  if o.bugun <> d then o.gun := o.gun + 1; o.bugun := d; o.bugun_puan := 0; end if;
  ek := least(greatest(coalesce(p_puan, 0), 0), 30, 600 - o.bugun_puan);
  bitti := case when p_yer ~ '^[a-z0-9_:]{1,40}$' then 1 else 0 end;
  if bitti = 1 and (select g.oyun from nini_gunluk g where g.oyuncu = o.id and g.gun = d) >= 500 then bitti := 0; end if;
  sn := case when now() - o.son_giris < interval '200 seconds' then extract(epoch from now() - o.son_giris)::int else 0 end;
  update nini_oyuncu set son_giris = now(), gun = o.gun, bugun = o.bugun, bugun_puan = o.bugun_puan + ek,
    toplam = toplam + ek, oyun = oyun + bitti, sure = sure + sn,
    durak = least(greatest(coalesce(p_durak, durak), 0), 2000),
    son_yer = case when bitti = 1 then p_yer else son_yer end
  where id = o.id;
  insert into nini_gunluk (oyuncu, gun, puan, oyun, sure) values (o.id, d, ek, bitti, sn)
    on conflict (oyuncu, gun) do update set puan = nini_gunluk.puan + excluded.puan, oyun = nini_gunluk.oyun + excluded.oyun, sure = nini_gunluk.sure + excluded.sure;
  if bitti = 1 then
    insert into nini_saat (gun, saat, oyun) values (d, extract(hour from z)::smallint, 1) on conflict (gun, saat) do update set oyun = nini_saat.oyun + 1;
    update nini_yer set sayi = sayi + 1, son = now() where oyuncu = o.id and yer = p_yer;
    if not found and (select count(*) from nini_yer where oyuncu = o.id) < 80 then
      insert into nini_yer (oyuncu, yer, sayi) values (o.id, p_yer, 1);
    end if;
  end if;
  if ek > 0 then
    insert into nini_puan (oyuncu, hafta, puan) values (o.id, nini_hafta(), ek)
    on conflict (oyuncu, hafta) do update set puan = nini_puan.puan + excluded.puan;
  end if;
  return nini_tablo(o.id);
end $$;

create or replace function public.nini_yonetici_liste(p_sifre text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare h date := nini_hafta(); d date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if not nini_yonetici_mi(p_sifre) then raise exception 'yetki yok'; end if;
  return jsonb_build_object('surum', 2, 'simdi', now(), 'hafta', h, 'bugun', d,
    'oyuncular', coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'ad', o.ad, 'renk', o.renk, 'hayvan', o.hayvan, 'olusturma', o.olusturma, 'son_giris', o.son_giris,
        'gun', o.gun, 'durak', o.durak, 'son_yer', o.son_yer, 'engelli', o.engelli, 'puan', coalesce(p.puan, 0), 'gecen', coalesce(g.puan, 0),
        'toplam', o.toplam, 'oyun', o.oyun, 'sure', o.sure) order by o.son_giris desc)
      from nini_oyuncu o left join nini_puan p on p.oyuncu = o.id and p.hafta = h left join nini_puan g on g.oyuncu = o.id and g.hafta = h - 7), '[]'::jsonb),
    'gunler', (
      select jsonb_agg(jsonb_build_object('gun', t.gun, 'kisi', coalesce(a.kisi, 0), 'oyun', coalesce(a.oyun, 0), 'sure', coalesce(a.sure, 0),
        'yeni', (select count(*) from nini_oyuncu y where (y.olusturma at time zone 'Europe/Istanbul')::date = t.gun)) order by t.gun)
      from (select d - i as gun from generate_series(0, 13) i) t
      left join (select gun, count(*) as kisi, sum(oyun) as oyun, sum(sure) as sure from nini_gunluk where gun > d - 14 group by gun) a on a.gun = t.gun),
    'saatler', (
      select jsonb_agg(coalesce(s.n, 0) order by t.saat) from generate_series(0, 23) t(saat)
      left join (select saat, sum(oyun) as n from nini_saat where gun > d - 14 group by saat) s on s.saat = t.saat),
    'yerler', coalesce((
      select jsonb_agg(jsonb_build_object('yer', x.yer, 'sayi', x.sayi, 'kisi', x.kisi) order by x.sayi desc, x.yer)
      from (select yer, sum(sayi) as sayi, count(*) as kisi from nini_yer group by yer order by sum(sayi) desc, yer limit 10) x), '[]'::jsonb));
end $$;

-- Tek oyuncunun ayrıntısı: son 14 gün ve en çok oynadıkları
create or replace function public.nini_yonetici_oyuncu(p_sifre text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare d date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if not nini_yonetici_mi(p_sifre) then raise exception 'yetki yok'; end if;
  return jsonb_build_object(
    'gunler', (
      select jsonb_agg(jsonb_build_object('gun', t.gun, 'puan', coalesce(g.puan, 0), 'oyun', coalesce(g.oyun, 0), 'sure', coalesce(g.sure, 0)) order by t.gun)
      from (select d - i as gun from generate_series(0, 13) i) t left join nini_gunluk g on g.oyuncu = p_id and g.gun = t.gun),
    'yerler', coalesce((
      select jsonb_agg(jsonb_build_object('yer', x.yer, 'sayi', x.sayi) order by x.sayi desc, x.yer)
      from (select yer, sayi from nini_yer where oyuncu = p_id order by sayi desc, yer limit 8) x), '[]'::jsonb));
end $$;
revoke all on function public.nini_yonetici_oyuncu(text, uuid) from public;
grant execute on function public.nini_yonetici_oyuncu(text, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
select 'Nini güncelleme 2 tamam' as sonuc;

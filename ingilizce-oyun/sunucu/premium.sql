-- Nini · Premium kodlar. Her kod yalnızca bir kez kullanılır.
-- Önce yaris.sql kurulmuş olmalıdır (yönetici şifresi oradan gelir). Yeniden çalıştırmak güvenlidir: kullanılmış kodlar kullanılmış kalır.
-- Kodların kendisi bu depoda DURMAZ (depo herkese açık): __KODLAR__ yerini panel-yap.py, sahibin elindeki listeden doldurur.
-- Tutulan bilgi: kod, kullanıldığı zaman ve uygulamanın ürettiği rastgele makbuz numarası. Ad, cihaz bilgisi ve IP tutulmaz.

create table if not exists public.nini_kod (
  no         smallint primary key,
  kod        text not null unique check (kod ~ '^[2-9A-Z]{10}$'),
  kullanildi timestamptz,
  makbuz     uuid
);
alter table public.nini_kod enable row level security;
revoke all on public.nini_kod from anon, authenticated;

insert into public.nini_kod (no, kod)
  select n, k from unnest(string_to_array('__KODLAR__', ' ')) with ordinality as t(k, n)
  on conflict do nothing;

-- Kodu kullanır. Aynı makbuzla yeniden sorulursa yine "tamam" der: yanıt yolda kaybolursa kod boşa gitmez.
create or replace function public.nini_kod_kullan(p_kod text, p_makbuz uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare k text := upper(regexp_replace(left(coalesce(p_kod, ''), 40), '[^0-9A-Za-z]', '', 'g')); m uuid;
begin
  if length(k) <> 10 or p_makbuz is null then return jsonb_build_object('durum', 'yok'); end if;
  update nini_kod set kullanildi = now(), makbuz = p_makbuz where kod = k and kullanildi is null;
  if found then return jsonb_build_object('durum', 'tamam'); end if;
  select makbuz into m from nini_kod where kod = k;
  if not found then return jsonb_build_object('durum', 'yok'); end if;
  return jsonb_build_object('durum', case when m = p_makbuz then 'tamam' else 'kullanildi' end);
end $$;
revoke all on function public.nini_kod_kullan(text, uuid) from public;
grant execute on function public.nini_kod_kullan(text, uuid) to anon, authenticated;

-- Yönetici paneli: bütün kodlar ve hangisinin ne zaman kullanıldığı
create or replace function public.nini_yonetici_kodlar(p_sifre text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not nini_yonetici_mi(p_sifre) then raise exception 'yetki yok'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('no', no, 'kod', kod, 'kullanildi', kullanildi) order by no) from nini_kod), '[]'::jsonb);
end $$;
revoke all on function public.nini_yonetici_kodlar(text) from public;
grant execute on function public.nini_yonetici_kodlar(text) to anon, authenticated;

notify pgrst, 'reload schema';
select count(*) || ' premium kod hazır' as sonuc from public.nini_kod;

-- Nini · Premium kodlar. Her kod yalnızca bir kez kullanılır.
-- Önce yaris.sql kurulmuş olmalıdır (yönetici şifresi oradan gelir). Yeniden çalıştırmak güvenlidir: var olan ve kullanılmış kodlar aynen kalır.
-- Kodların kendisi burada DURMAZ (depo herkese açık); kodlar yönetici panelindeki "Yeni kod oluştur" bölümünden eklenir.
-- Tutulan bilgi: kod, eklendiği ve kullanıldığı zaman, o kod için üretilen rastgele makbuz numarası. Ad, cihaz bilgisi ve IP tutulmaz.

create table if not exists public.nini_kod (
  no         smallint primary key,
  kod        text not null unique,
  kullanildi timestamptz,
  makbuz     uuid
);
alter table public.nini_kod add column if not exists eklendi timestamptz not null default now();
alter table public.nini_kod drop constraint if exists nini_kod_kod_check;
alter table public.nini_kod add constraint nini_kod_kod_check check (kod ~ '^[0-9A-Z]{10}$');
alter table public.nini_kod enable row level security;
revoke all on public.nini_kod from anon, authenticated;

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
  return coalesce((select jsonb_agg(jsonb_build_object('no', no, 'kod', kod, 'eklendi', eklendi, 'kullanildi', kullanildi) order by no) from nini_kod), '[]'::jsonb);
end $$;
revoke all on function public.nini_yonetici_kodlar(text) from public;
grant execute on function public.nini_yonetici_kodlar(text) to anon, authenticated;

-- Yönetici paneli: yeni kod ekler (elle yazılan ya da panelin ürettiği). Boş listeyle çağrılınca yalnızca kurulu olduğunu bildirir.
create or replace function public.nini_yonetici_kod_ekle(p_sifre text, p_kodlar text[]) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare k text; n int; yeni jsonb := '[]'; vardi jsonb := '[]'; hatali jsonb := '[]';
begin
  if not nini_yonetici_mi(p_sifre) then raise exception 'yetki yok'; end if;
  if coalesce(array_length(p_kodlar, 1), 0) > 100 then raise exception 'cok fazla kod'; end if;
  lock table nini_kod in share row exclusive mode;
  select coalesce(max(no), 0) into n from nini_kod;
  foreach k in array coalesce(p_kodlar, '{}') loop
    k := upper(regexp_replace(left(coalesce(k, ''), 40), '[^0-9A-Za-z]', '', 'g'));
    -- 10 hane; hem harf hem rakam içermeli (yalnızca rakamlı kod kolay tahmin edilir)
    if k !~ '^[0-9A-Z]{10}$' or k !~ '[0-9]' or k !~ '[A-Z]' then hatali := hatali || to_jsonb(k);
    elsif exists (select 1 from nini_kod where kod = k) then vardi := vardi || to_jsonb(k);
    elsif n >= 30000 then raise exception 'kod siniri doldu';
    else n := n + 1; insert into nini_kod (no, kod) values (n, k); yeni := yeni || to_jsonb(k); end if;
  end loop;
  return jsonb_build_object('yeni', yeni, 'vardi', vardi, 'hatali', hatali);
end $$;
revoke all on function public.nini_yonetici_kod_ekle(text, text[]) from public;
grant execute on function public.nini_yonetici_kod_ekle(text, text[]) to anon, authenticated;

notify pgrst, 'reload schema';
select count(*) || ' premium kod kayıtlı, yeni kod oluşturma hazır' as sonuc from public.nini_kod;

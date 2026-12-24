-- Güncelleme 1: adlardaki sayı 101'den başlar; 30 gün girmeyen oyuncular kendiliğinden silinir.
-- SQL Editor'a yapıştırıp Run deyin. Yönetici şifresi ve puanlar değişmez.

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

-- İki haneli sayıyla açılmış deneme oyuncularını siler (gerçek oyuncu henüz yok).
delete from public.nini_oyuncu where sayi < 100;

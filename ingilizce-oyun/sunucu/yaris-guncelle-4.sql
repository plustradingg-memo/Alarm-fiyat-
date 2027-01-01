-- Nini · Güncelleme 4 (1.1.2027, HENÜZ UYGULANMADI): yeni oyuncu sayısına günlük üst sınır.
-- Eskiden yalnızca dakikada 120 sınırı vardı (günde 170 binden çok satır açılabilirdi). Temizlik artık her katılışta değil,
-- yalnızca 3. güncellemedeki günlük işle yapılır. SQL Editor'a yapıştırıp Run deyin; şifre, puanlar ve oyuncular değişmez.
create index if not exists nini_oyuncu_olusturma on public.nini_oyuncu (olusturma);

-- Yeni oyuncu: ad sunucudaki listelerden kurulur. Aynı ad alınmışsa sayı değiştirilir.
create or replace function public.nini_katil(p_renk int, p_hayvan int, p_sayi int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare R text[] := nini_renkler(); H text[] := nini_hayvanlar(); s int; i int := 0; o nini_oyuncu;
begin
  if p_renk is null or p_hayvan is null or p_renk < 0 or p_renk >= array_length(R, 1) or p_hayvan < 0 or p_hayvan >= array_length(H, 1) then
    raise exception 'gecersiz ad';
  end if;
  if (select count(*) from nini_oyuncu where olusturma > now() - interval '1 minute') > 120 then raise exception 'cok fazla istek'; end if;
  -- Günlük üst sınır: uygulamadaki açık anahtarla sürekli istek gönderen biri veritabanını dolduramasın.
  if (select count(*) from nini_oyuncu where olusturma > now() - interval '1 day') > 20000 then raise exception 'cok fazla istek'; end if;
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

-- İzinler değişmez ("create or replace" var olan izinleri korur).

-- Correcao ao salvar o carrossel (2026-12-22): a sessao da API do
-- Supabase carrega safeupdate, que recusa DELETE sem WHERE
-- ("DELETE requires a WHERE clause"). A funcao apagava a lista inteira
-- de destaques sem WHERE; agora apaga com WHERE true, mesmo efeito.
begin;

create or replace function public.staff_save_home_carousel(p_slides jsonb, p_product_ids jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_old_ids text[];
  v_id text;
  v_pos integer;
begin
  if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if jsonb_typeof(p_slides) is distinct from 'array' or jsonb_array_length(p_slides)>20
     or jsonb_typeof(p_product_ids) is distinct from 'array' or jsonb_array_length(p_product_ids)>20
     or octet_length(p_slides::text)>32000 then
    raise exception 'Carrossel invalido' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_array_elements(p_slides) e
    where jsonb_typeof(e) is distinct from 'object'
       or exists(select 1 from jsonb_object_keys(e) k where k not in
         ('id','kind','active','after_products','eyebrow','title','text',
          'button_label','button_url','button2_label','button2_url',
          'image_url','seconds','show_anniv'))
       or coalesce(e->>'id','') !~ '^[A-Za-z0-9_-]{1,60}$'
       or coalesce(e->>'kind','') not in ('principal','redes','exclusivo')
       or jsonb_typeof(e->'active') is distinct from 'boolean'
       or jsonb_typeof(e->'show_anniv') is distinct from 'boolean'
       or coalesce(e->>'after_products','') !~ '^[0-9]{1,2}$'
       or (e->>'after_products')::integer>20
       or coalesce(e->>'seconds','') !~ '^[0-9]{1,2}$'
       or (e->>'seconds')::integer not between 3 and 20
       or char_length(btrim(coalesce(e->>'title',''))) not between 1 and 120
       or char_length(coalesce(e->>'eyebrow',''))>60
       or char_length(coalesce(e->>'text',''))>300
       or char_length(coalesce(e->>'button_label',''))>40
       or char_length(coalesce(e->>'button2_label',''))>40
       or coalesce(e->>'button_url','') !~ '^(#/[A-Za-z0-9_/?=&%.-]*|https://[^[:space:]]+)?$'
       or coalesce(e->>'button2_url','') !~ '^(#/[A-Za-z0-9_/?=&%.-]*|https://[^[:space:]]+)?$'
       or coalesce(e->>'image_url','') !~ '^(/[^[:space:]]*|https://[^[:space:]]+)?$'
       or char_length(coalesce(e->>'button_url',''))>300
       or char_length(coalesce(e->>'button2_url',''))>300
       or char_length(coalesce(e->>'image_url',''))>500
  ) then
    raise exception 'Slide do carrossel invalido' using errcode='22023';
  end if;
  if (select count(*) from jsonb_array_elements(p_slides) e where e->>'kind'='principal')>1
     or (select count(*) from jsonb_array_elements(p_slides) e where e->>'kind'='redes')>1
     or (select count(distinct e->>'id') from jsonb_array_elements(p_slides) e)
        <> jsonb_array_length(p_slides) then
    raise exception 'Slides padrao duplicados' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_array_elements(p_product_ids) e
            where jsonb_typeof(e) is distinct from 'string'
               or e#>>'{}' !~ '^[A-Za-z0-9_-]{1,100}$')
     or (select count(distinct e#>>'{}') from jsonb_array_elements(p_product_ids) e)
        <> jsonb_array_length(p_product_ids) then
    raise exception 'Anuncios do carrossel invalidos' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_array_elements_text(p_product_ids) pid
            where not exists(select 1 from public.products p
              where p.id=pid and p.listing_state='announced' and p.deleted_at is null)) then
    raise exception 'So anuncios publicados entram no carrossel' using errcode='22023';
  end if;

  perform 1 from public.carousel_highlights for update;
  perform 1 from public.store_settings where id for update;
  select coalesce(array_agg(product_id),'{}') into v_old_ids from public.carousel_highlights;

  update public.store_settings
     set home_carousel_slides=p_slides, updated_by=auth.uid(), updated_at=now()
   where id;

  delete from public.carousel_highlights where true;
  v_pos:=0;
  for v_id in select value from jsonb_array_elements_text(p_product_ids) loop
    v_pos:=v_pos+1;
    insert into public.carousel_highlights(position,product_id) values (v_pos,v_id);
    update public.products set draft_carousel_position=v_pos where id=v_id;
  end loop;
  -- Quem saiu do carrossel nao volta sozinho ao salvar o anuncio depois.
  update public.products set draft_carousel_position=null
   where id=any(v_old_ids)
     and id not in (select value from jsonb_array_elements_text(p_product_ids));

  return jsonb_build_object('slides',p_slides,'product_ids',p_product_ids);
end $$;
revoke all on function public.staff_save_home_carousel(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.staff_save_home_carousel(jsonb,jsonb) to authenticated;

insert into supabase_migrations.schema_migrations(version,name)
values ('20261222000300','carrossel_salvar_delete_where')
on conflict (version) do nothing;

commit;

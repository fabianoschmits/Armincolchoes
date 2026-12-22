-- Carrossel da pagina inicial editavel no painel dos vendedores (2026-12-22).
-- Slides fixos (principal e redes sociais) e exclusivos ficam em
-- store_settings.home_carousel_slides; os anuncios continuam em
-- carousel_highlights (posicao 1..n). Cada slide nao-produto guarda
-- after_products: depois de quantos anuncios ele entra. Assim o editor de
-- anuncio (draft_carousel_position) e a nova secao nao se sobrescrevem.
begin;

alter table public.store_settings
  add column if not exists home_carousel_slides jsonb not null default '[
    {"id":"principal","kind":"principal","active":true,"after_products":0,
     "eyebrow":"O conforto que você merece",
     "title":"Sono de qualidade transforma o seu dia.",
     "text":"Colchões que combinam tecnologia, conforto e durabilidade.",
     "button_label":"Conhecer colchões","button_url":"#/catalogo",
     "button2_label":"","button2_url":"","image_url":"","seconds":8,"show_anniv":true},
    {"id":"redes","kind":"redes","active":true,"after_products":2,
     "eyebrow":"Siga a Eletro Armin",
     "title":"Novidades e ofertas toda semana.",
     "text":"Acompanhe promoções, lançamentos e dicas da loja no Instagram e no Facebook.",
     "button_label":"@eletroarmin","button_url":"https://www.instagram.com/eletroarmin/",
     "button2_label":"Facebook","button2_url":"https://www.facebook.com/eletroarmin/",
     "image_url":"","seconds":7,"show_anniv":true}
  ]'::jsonb;

create or replace view public.store_settings_public as
  select phone,address,hours,commercial_terms,max_installments,surcharge_notice,
    pickup_info,delivery_info,theme,theme_background,theme_christmas,theme_celebration,
    tv_mode,tv_product_ids,tv_seconds,tv_theme,tv_celebration,tv_messages,
    tv_message_seconds,tv_message_every,home_carousel_slides
  from public.store_settings where id;

-- Salva o carrossel inteiro numa transacao: slides fixos/exclusivos e a
-- ordem dos anuncios publicados. Qualquer vendedor ativo pode (como os
-- anuncios e catalogos); conta inativa nao e is_staff().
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

  delete from public.carousel_highlights;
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
values ('20261222000100','carrossel_painel')
on conflict (version) do nothing;

commit;

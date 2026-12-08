-- Carousel highlights with persistent ordering, draft/published isolation,
-- audit logging, and removal of meta_title / meta_description.
begin;

create table if not exists public.carousel_highlights (
  position integer primary key check (position >= 1),
  product_id text not null unique references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.carousel_highlights enable row level security;

revoke all on public.carousel_highlights from public, anon, authenticated;
grant select on public.carousel_highlights to authenticated;

drop policy if exists carousel_highlights_staff_read on public.carousel_highlights;
create policy carousel_highlights_staff_read on public.carousel_highlights
  for select using (public.is_staff());

alter table public.products
  add column if not exists draft_carousel_position integer
  check (draft_carousel_position is null or draft_carousel_position >= 1);

-- Recreate views without meta_title and meta_description, adding carousel_position.
drop view if exists public.catalog_demo;
drop view if exists public.catalog_public;
drop view if exists public.catalog_showcase;

alter table public.products
  drop column if exists meta_title,
  drop column if exists meta_description;

-- Clean SEO keys from active published_snapshot without touching audit history.
update public.products
set published_snapshot = jsonb_set(
  published_snapshot,
  '{product}',
  (published_snapshot->'product') - 'meta_title' - 'meta_description'
)
where published_snapshot ? 'product'
  and ((published_snapshot->'product') ? 'meta_title' or (published_snapshot->'product') ? 'meta_description');

create view public.catalog_showcase with (security_invoker=false, security_barrier=true) as
  select
    p.id, s.name, b.name as brand, s.category as cat, s.technology as type, s.size, s.comfort,
    s.description, s.features, s.materials, s.density,
    s.width_cm, s.length_cm, s.height_cm, s.weight_per_person_kg, s.color, s.warranty,
    (p.stock > 0 and s.price is not null) as available,
    case when p.stock > 0 then s.price end as price,
    case when p.stock > 0 and s.old_price > s.price
      and (s.offer_start is null or s.offer_start <= now())
      and (s.offer_end is null or s.offer_end > now())
      then s.old_price end as old,
    s.installments, s.interest_free, s.featured,
    ch.position as carousel_position,
    coalesce(img.images, '[]'::jsonb) as images, img.images->>0 as img,
    p.is_demo, p.published_at
  from public.products p
  cross join lateral jsonb_to_record(p.published_snapshot->'product') as s(
    name text, brand_id bigint, category text, technology text, size text, comfort text,
    description text, features text, materials text, density text,
    width_cm numeric, length_cm numeric, height_cm numeric, weight_per_person_kg numeric,
    color text, warranty text, price numeric(12,2), old_price numeric(12,2),
    offer_start timestamptz, offer_end timestamptz, installments integer, interest_free boolean,
    featured boolean
  )
  join public.brands b on b.id = s.brand_id and b.active
  left join public.carousel_highlights ch on ch.product_id = p.id
  left join lateral (
    select jsonb_agg(
      case when x.url like 'storage://armin-drafts/' || p.id || '/%'
        then '/api/product-image?product=' || p.id || '&v=' || (p.published_snapshot->>'version') || '&image=' || (x.pos - 1)::text
        else x.url end
      order by x.pos
    ) as images
    from jsonb_array_elements_text(p.published_snapshot->'images') with ordinality x(url, pos)
  ) img on true
  where p.listing_state = 'announced'
    and p.catalog_removed_at is null
    and p.deleted_at is null
    and p.published_snapshot is not null
    and (p.status = 'published' or (p.is_demo and p.status = 'draft'));

revoke all on public.catalog_showcase from public, anon, authenticated;
grant select on public.catalog_showcase to anon, authenticated;

create view public.catalog_demo with (security_invoker=false, security_barrier=true) as
  select c.id, c.name, c.brand, c.cat, c.type, c.size, c.comfort, c.description, c.features,
    c.materials, c.density, c.height_cm, c.weight_per_person_kg, c.color, c.warranty,
    c.available, c.price, c.old, c.carousel_position, c.images, c.img
  from public.catalog_showcase c where c.is_demo;

revoke all on public.catalog_demo from public, anon, authenticated;
grant select on public.catalog_demo to anon, authenticated;

create view public.catalog_public with (security_invoker=false, security_barrier=true) as
  select c.id, c.name, c.brand, c.cat, c.type, c.size, c.comfort, c.description, c.features,
    c.materials, c.density, c.width_cm, c.length_cm, c.height_cm, c.weight_per_person_kg,
    c.color, c.warranty, c.available, c.price, c.old, c.installments, c.interest_free,
    c.featured, c.carousel_position, c.images, c.img
  from public.catalog_showcase c where not c.is_demo;

revoke all on public.catalog_public from public, anon, authenticated;
grant select on public.catalog_public to anon, authenticated;

-- Update staff_save_product_base: remove meta_title/meta_description, support draft_carousel_position.
create or replace function public.staff_save_product_base(
  p_product jsonb,
  p_images jsonb default '[]'::jsonb,
  p_expected_updated_at timestamptz default null
) returns public.products language plpgsql security definer set search_path='' as $$
declare
  v_id text;
  v_current public.products%rowtype;
  v_next public.products%rowtype;
  v_saved public.products%rowtype;
  v_allowed text[] := array[
    'id','brand_id','name','category','technology','size','comfort','sku','ean',
    'description','features','materials','density','width_cm','length_cm','height_cm',
    'weight_per_person_kg','color','warranty','price','old_price','minimum_stock',
    'installments','interest_free','featured','offer_start','offer_end','source_url',
    'draft_carousel_position'
  ];
begin
  if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_product is null or jsonb_typeof(p_product) <> 'object' then
    raise exception 'Dados de produto invalidos' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_object_keys(p_product) as k(key) where not (k.key = any(v_allowed))) then
    raise exception 'Campo nao permitido' using errcode='42501';
  end if;
  v_id := p_product->>'id';
  if v_id is null or v_id !~ '^[A-Za-z0-9_-]{1,100}$' then
    raise exception 'Identificador invalido' using errcode='22023';
  end if;
  if p_images is null or jsonb_typeof(p_images) <> 'array' or jsonb_array_length(p_images) > 6 then
    raise exception 'Lista de imagens invalida' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_array_elements_text(p_images) as img(url) where img.url ~* '/storage/v1/object/sign/') then
    raise exception 'Referencia de imagem invalida' using errcode='22023';
  end if;

  select * into v_current from public.products where id = v_id for update;
  if not found then
    begin
      v_next := jsonb_populate_record(null::public.products, p_product);
    exception when others then
      raise exception 'Campos comerciais invalidos' using errcode='22023';
    end;
    if v_next.name is null or length(btrim(v_next.name)) = 0 or length(v_next.name) > 300 then
      raise exception 'Informe nome do produto com ate 300 caracteres' using errcode='22023';
    end if;
    insert into public.products(
      id,brand_id,name,category,technology,size,comfort,sku,ean,description,features,
      materials,density,width_cm,length_cm,height_cm,weight_per_person_kg,color,warranty,
      price,old_price,minimum_stock,installments,interest_free,featured,offer_start,
      offer_end,source_url,draft_carousel_position,status
    ) values (
      v_id,v_next.brand_id,v_next.name,coalesce(v_next.category,'Colchões'),v_next.technology,
      v_next.size,v_next.comfort,v_next.sku,v_next.ean,v_next.description,v_next.features,
      v_next.materials,v_next.density,v_next.width_cm,v_next.length_cm,v_next.height_cm,
      v_next.weight_per_person_kg,v_next.color,v_next.warranty,v_next.price,v_next.old_price,
      coalesce(v_next.minimum_stock,1),coalesce(v_next.installments,10),
      coalesce(v_next.interest_free,true),coalesce(v_next.featured,false),
      v_next.offer_start,v_next.offer_end,v_next.source_url,v_next.draft_carousel_position,'draft'
    ) returning * into v_saved;
  else
    if p_expected_updated_at is null or p_expected_updated_at <> v_current.updated_at then
      raise exception 'Conflito de versao' using errcode='40001';
    end if;
    begin
      v_next := jsonb_populate_record(v_current, p_product);
    exception when others then
      raise exception 'Campos comerciais invalidos' using errcode='22023';
    end;
    if v_next.name is null or length(btrim(v_next.name)) = 0 or length(v_next.name) > 300 then
      raise exception 'Informe nome do produto com ate 300 caracteres' using errcode='22023';
    end if;
    update public.products p set
      brand_id=v_next.brand_id,name=v_next.name,category=v_next.category,
      technology=v_next.technology,size=v_next.size,comfort=v_next.comfort,
      sku=v_next.sku,ean=v_next.ean,description=v_next.description,features=v_next.features,
      materials=v_next.materials,density=v_next.density,width_cm=v_next.width_cm,
      length_cm=v_next.length_cm,height_cm=v_next.height_cm,
      weight_per_person_kg=v_next.weight_per_person_kg,color=v_next.color,warranty=v_next.warranty,
      price=v_next.price,old_price=v_next.old_price,minimum_stock=v_next.minimum_stock,
      installments=v_next.installments,interest_free=v_next.interest_free,featured=v_next.featured,
      offer_start=v_next.offer_start,offer_end=v_next.offer_end,source_url=v_next.source_url,
      draft_carousel_position=v_next.draft_carousel_position
    where p.id=v_id returning p.* into v_saved;
  end if;

  delete from public.product_images i where i.product_id=v_id;
  insert into public.product_images(product_id,position,url,alt_text)
    select v_id,(i.ordinality-1)::integer,i.value,v_saved.name
    from jsonb_array_elements_text(p_images) with ordinality as i(value,ordinality);
  return v_saved;
end $$;
revoke all on function public.staff_save_product_base(jsonb,jsonb,timestamptz) from public,anon,authenticated;

-- Transactional carousel highlight sync on publish, with audit trail.
create or replace function public.staff_sync_carousel_highlight(p_product_id text, p_position integer)
returns void language plpgsql security definer set search_path='' as $$
declare
  v_old_pos integer;
  v_displaced_id text;
  v_displaced_name text;
  v_product_name text;
begin
  if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_position is not null and p_position < 1 then
    raise exception 'Posicao do carrossel invalida' using errcode='22023';
  end if;

  -- Lock carousel_highlights to serialize concurrent position changes.
  perform 1 from public.carousel_highlights for update;
  select name into v_product_name from public.products where id = p_product_id;
  select position into v_old_pos from public.carousel_highlights where product_id = p_product_id;

  if p_position is null then
    if v_old_pos is not null then
      delete from public.carousel_highlights where product_id = p_product_id;
      perform public.staff_log_product(
        'carousel_remove', p_product_id,
        jsonb_build_object('product', jsonb_build_object('name', v_product_name, 'carousel_position', v_old_pos)),
        jsonb_build_object('product', jsonb_build_object('name', v_product_name, 'carousel_position', null)),
        jsonb_build_object('reason', 'Removido do carrossel na publicação')
      );
    end if;
    return;
  end if;

  if v_old_pos = p_position then
    return;
  end if;

  select product_id into v_displaced_id from public.carousel_highlights where position = p_position;
  if v_displaced_id is not null and v_displaced_id <> p_product_id then
    select name into v_displaced_name from public.products where id = v_displaced_id;
    delete from public.carousel_highlights where position = p_position;
    update public.products set draft_carousel_position = null where id = v_displaced_id;
    perform public.staff_log_product(
      'carousel_remove', v_displaced_id,
      jsonb_build_object('product', jsonb_build_object('name', v_displaced_name, 'carousel_position', p_position)),
      jsonb_build_object('product', jsonb_build_object('name', v_displaced_name, 'carousel_position', null)),
      jsonb_build_object('reason', 'Substituído na posição ' || p_position || ' por ' || coalesce(v_product_name, p_product_id))
    );
  end if;

  if v_old_pos is not null then
    delete from public.carousel_highlights where product_id = p_product_id;
  end if;

  insert into public.carousel_highlights(position, product_id) values (p_position, p_product_id);
  perform public.staff_log_product(
    case when v_old_pos is null then 'carousel_add' else 'carousel_move' end,
    p_product_id,
    jsonb_build_object('product', jsonb_build_object('name', v_product_name, 'carousel_position', v_old_pos)),
    jsonb_build_object('product', jsonb_build_object('name', v_product_name, 'carousel_position', p_position)),
    jsonb_build_object('reason', case when v_displaced_id is not null then 'Substituiu destaque existente na posição ' || p_position else 'Posição no carrossel atualizada' end)
  );
end $$;
revoke all on function public.staff_sync_carousel_highlight(text,integer) from public,anon,authenticated;

-- Wrap staff_save_listing to sync carousel_highlights only when p_publish = true.
create or replace function public.staff_save_listing(
  p_product jsonb, p_images jsonb, p_expected_updated_at timestamptz,
  p_stock integer, p_publish boolean default false
) returns public.products language plpgsql security definer set search_path='' as $$
declare v_saved public.products%rowtype;
begin
  v_saved := public.staff_save_listing_reviewed_base(p_product, p_images, p_expected_updated_at, p_stock, p_publish);
  if p_publish then
    update public.products set listing_state = 'announced' where id = v_saved.id returning * into v_saved;
    perform public.staff_sync_carousel_highlight(v_saved.id, v_saved.draft_carousel_position);
  end if;
  return v_saved;
end $$;
revoke all on function public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean) from public,anon,authenticated;
grant execute on function public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean) to authenticated;

commit;

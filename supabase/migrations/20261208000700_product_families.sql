-- Independent listings can belong to an explicitly selected model family.
begin;
create table public.product_groups(
 id uuid primary key default gen_random_uuid(),name text not null,
 brand_id bigint not null references public.brands(id) on delete restrict,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default clock_timestamp(),updated_at timestamptz not null default clock_timestamp(),
 check(length(btrim(name)) between 1 and 200)
);
create unique index product_groups_name_idx on public.product_groups(brand_id,lower(btrim(name)));
alter table public.product_groups enable row level security;
revoke all on public.product_groups from public,anon,authenticated;
grant select on public.product_groups to authenticated;
create policy groups_staff_read on public.product_groups for select to authenticated using(public.is_staff());
create trigger product_groups_updated before update on public.product_groups for each row execute function public.set_updated_at();
alter table public.products add column product_group_id uuid references public.product_groups(id) on delete restrict;
create index products_group_idx on public.products(product_group_id) where product_group_id is not null;

create function public.protect_referenced_product_group() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
  if exists(select 1 from public.products p where p.product_group_id=old.id or p.published_snapshot->'product'->>'product_group_id'=old.id::text) then
   raise exception 'Familia utilizada por anuncio salvo ou publicado' using errcode='23503';end if;
  return old;
 end if;
 if new.brand_id<>old.brand_id and exists(select 1 from public.products p where
  (p.product_group_id=old.id and p.brand_id is distinct from new.brand_id)
  or(p.published_snapshot->'product'->>'product_group_id'=old.id::text and p.published_snapshot->'product'->>'brand_id' is distinct from new.brand_id::text)) then
  raise exception 'Familia deve manter a marca dos anuncios vinculados' using errcode='23503';end if;
 return new;
end $$;
revoke all on function public.protect_referenced_product_group() from public,anon,authenticated;
create trigger product_groups_protect before delete or update of brand_id on public.product_groups for each row execute function public.protect_referenced_product_group();

create function public.validate_product_group() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.product_group_id is not null then
  perform 1 from public.product_groups g where g.id=new.product_group_id and g.brand_id=new.brand_id for share;
  if not found then raise exception 'Familia inexistente ou de outra marca' using errcode='22023';end if;
 end if;
 return new;
end $$;
revoke all on function public.validate_product_group() from public,anon,authenticated;
create trigger products_group_validate before insert or update of brand_id,product_group_id on public.products for each row execute function public.validate_product_group();

create function public.staff_save_product_group(p_group jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_row public.product_groups%rowtype;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 if jsonb_typeof(p_group) is distinct from 'object' or octet_length(p_group::text)>4000
  or exists(select 1 from jsonb_object_keys(p_group) k where k not in('id','name','brand_id')) then raise exception 'Familia invalida' using errcode='22023';end if;
 if p_group->>'name' is null or length(btrim(p_group->>'name')) not between 1 and 200
  or p_group->>'name'~'[[:cntrl:]]' or not exists(select 1 from public.brands where id=(p_group->>'brand_id')::bigint and active) then
  raise exception 'Informe nome e marca ativa para a familia' using errcode='22023';end if;
 v_id:=nullif(p_group->>'id','')::uuid;
 if v_id is null then
  insert into public.product_groups(name,brand_id,created_by) values(btrim(p_group->>'name'),(p_group->>'brand_id')::bigint,auth.uid()) returning id into v_id;
 else
  update public.product_groups set name=btrim(p_group->>'name'),brand_id=(p_group->>'brand_id')::bigint where id=v_id;
  if not found then raise exception 'Familia inexistente' using errcode='22023';end if;
 end if;
 return v_id;
end $$;
revoke all on function public.staff_save_product_group(jsonb) from public,anon,authenticated;
grant execute on function public.staff_save_product_group(jsonb) to authenticated;

-- The save implementation below retains strict field/image validation and optimistic versions.
create or replace function public.staff_save_product_base(
  p_product jsonb,
  p_images jsonb default '[]'::jsonb,
  p_expected_updated_at timestamptz default null
) returns public.products
language plpgsql security definer set search_path='' as $$
declare
  v_allowed constant text[]:=array[
    'id','brand_id','name','category','technology','size','comfort','sku','ean',
    'description','features','materials','density','width_cm','length_cm','height_cm',
    'weight_per_person_kg','color','warranty','price','old_price','minimum_stock',
    'installments','interest_free','featured','offer_start','offer_end','source_url','product_group_id','draft_carousel_position'];
  v_numbers constant text[]:=array['brand_id','width_cm','length_cm','height_cm',
    'weight_per_person_kg','price','old_price','minimum_stock','installments','draft_carousel_position'];
  v_bools constant text[]:=array['interest_free','featured'];
  v_id text;
  v_key text;
  v_value jsonb;
  v_image text;
  v_prefix text;
  v_current public.products%rowtype;
  v_next public.products%rowtype;
  v_saved public.products%rowtype;
begin
  if not public.is_staff() then
    raise exception 'Acesso negado' using errcode='42501';
  end if;
  if jsonb_typeof(p_product) is distinct from 'object'
    or octet_length(p_product::text)>65536 then
    raise exception 'Produto invalido' using errcode='22023';
  end if;
  for v_key,v_value in select key,value from jsonb_each(p_product) loop
    if not(v_key=any(v_allowed)) then
      raise exception 'Campo nao permitido: %',v_key using errcode='22023';
    end if;
    if v_value<>'null'::jsonb then
      if v_key=any(v_numbers) then
        if jsonb_typeof(v_value)<>'number' then
          raise exception 'Campo numerico invalido: %',v_key using errcode='22023';
        end if;
      elsif v_key=any(v_bools) then
        if jsonb_typeof(v_value)<>'boolean' then
          raise exception 'Campo booleano invalido: %',v_key using errcode='22023';
        end if;
      elsif jsonb_typeof(v_value)<>'string' then
        raise exception 'Campo textual invalido: %',v_key using errcode='22023';
      end if;
    end if;
  end loop;
  v_id:=coalesce(nullif(p_product->>'id',''),'draft-'||gen_random_uuid()::text);
  if v_id!~'^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$' then
    raise exception 'ID invalido' using errcode='22023';
  end if;
  if jsonb_typeof(p_images) is distinct from 'array' then
    raise exception 'Fotos invalidas' using errcode='22023';
  end if;
  if jsonb_array_length(p_images)>6 then
    raise exception 'Limite de seis fotos' using errcode='22023';
  end if;
  v_prefix:='storage://armin-drafts/'||v_id||'/';
  for v_value in select value from jsonb_array_elements(p_images) loop
    if jsonb_typeof(v_value)<>'string' then
      raise exception 'Referencia de foto invalida' using errcode='22023';
    end if;
    v_image:=v_value#>>'{}';
    if length(v_image)>2048 or v_image~'[[:space:]]'
      or v_image~*'/storage/v1/object/sign/' then
      raise exception 'Referencia de foto invalida ou temporaria' using errcode='22023';
    end if;
    if not(
      v_image~'^https://[^/?#[:space:]]+[^[:space:]]*$'
      or v_image~'^/catalogo/[A-Za-z0-9_-]+[.]svg$'
      or v_image='/fallback.svg'
      or (left(v_image,length(v_prefix))=v_prefix
        and substring(v_image from length(v_prefix)+1)~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$')
    ) then
      raise exception 'Referencia de foto nao permitida' using errcode='22023';
    end if;
  end loop;

  select * into v_current from public.products p where p.id=v_id for update;
  if found then
    if v_current.deleted_at is not null or v_current.catalog_removed_at is not null then
      raise exception 'Produto excluido' using errcode='22023';
    end if;
    if p_expected_updated_at is null or v_current.updated_at<>p_expected_updated_at then
      raise exception 'Conflito: o produto foi alterado. Recarregue antes de salvar.' using errcode='40001';
    end if;
  else
    if p_expected_updated_at is not null then
      raise exception 'Conflito: produto nao encontrado para esta versao.' using errcode='40001';
    end if;
    begin
      insert into public.products(id) values(v_id) returning * into v_current;
    exception when unique_violation then
      raise exception 'Conflito: este produto ja foi criado.' using errcode='40001';
    end;
  end if;
  begin
    v_next:=jsonb_populate_record(v_current,p_product-'id');
  exception when invalid_text_representation or numeric_value_out_of_range or datetime_field_overflow then
    raise exception 'Campos comerciais invalidos' using errcode='22023';
  end;
  if v_next.name is null or length(btrim(v_next.name))=0 or length(v_next.name)>300 then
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
    product_group_id=v_next.product_group_id,draft_carousel_position=v_next.draft_carousel_position
  where p.id=v_id returning p.* into v_saved;
  delete from public.product_images i where i.product_id=v_id;
  insert into public.product_images(product_id,position,url,alt_text)
    select v_id,(i.ordinality-1)::integer,i.value,v_saved.name
    from jsonb_array_elements_text(p_images) with ordinality as i(value,ordinality);
  return v_saved;
end;
$$;


create or replace view public.catalog_showcase with (security_invoker=false, security_barrier=true) as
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
    case when p.stock>0 and(s.offer_start is null or s.offer_start<=now()) and(s.offer_end is null or s.offer_end>now()) then ch.position end as carousel_position,
    coalesce(img.images, '[]'::jsonb) as images, img.images->>0 as img,
    p.is_demo, p.published_at, s.product_group_id, g.name as group_name
  from public.products p
  cross join lateral jsonb_to_record(p.published_snapshot->'product') as s(
    name text, brand_id bigint, category text, technology text, size text, comfort text,
    description text, features text, materials text, density text,
    width_cm numeric, length_cm numeric, height_cm numeric, weight_per_person_kg numeric,
    color text, warranty text, price numeric(12,2), old_price numeric(12,2),
    offer_start timestamptz, offer_end timestamptz, installments integer, interest_free boolean,
    featured boolean, product_group_id uuid
  )
  join public.brands b on b.id = s.brand_id and b.active
  join public.categories ct on ct.name=s.category and ct.active
  left join public.product_groups g on g.id=s.product_group_id and g.brand_id=s.brand_id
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

create or replace view public.catalog_demo with (security_invoker=false, security_barrier=true) as
  select c.id, c.name, c.brand, c.cat, c.type, c.size, c.comfort, c.description, c.features,
    c.materials, c.density, c.height_cm, c.weight_per_person_kg, c.color, c.warranty,
    c.available, c.price, c.old, c.carousel_position, c.images, c.img, c.product_group_id, c.group_name
  from public.catalog_showcase c where c.is_demo;

revoke all on public.catalog_demo from public, anon, authenticated;
grant select on public.catalog_demo to anon, authenticated;

create or replace view public.catalog_public with (security_invoker=false, security_barrier=true) as
  select c.id, c.name, c.brand, c.cat, c.type, c.size, c.comfort, c.description, c.features,
    c.materials, c.density, c.width_cm, c.length_cm, c.height_cm, c.weight_per_person_kg,
    c.color, c.warranty, c.available, c.price, c.old, c.installments, c.interest_free,
    c.featured, c.carousel_position, c.images, c.img, c.product_group_id, c.group_name
  from public.catalog_showcase c where not c.is_demo;

revoke all on public.catalog_public from public, anon, authenticated;
grant select on public.catalog_public to anon, authenticated;

create or replace function public.staff_save_listing(
 p_product jsonb,p_images jsonb,p_expected_updated_at timestamptz,p_stock integer,p_publish boolean default false
) returns public.products language plpgsql security definer set search_path='' as $$
declare v_saved public.products%rowtype;v_category text;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 -- Preserve the established carousel-before-product lock order, including an empty carousel.
 if p_publish then
  perform pg_catalog.pg_advisory_xact_lock(831093,2);
  select coalesce(p_product->>'category',p.category,'Colchões') into v_category
   from (select 1) x left join public.products p on p.id=p_product->>'id';
  perform 1 from public.categories where name=v_category and active for share;
  if not found then raise exception 'Categoria inativa ou inexistente' using errcode='22023';end if;
 end if;
 v_saved:=public.staff_save_listing_reviewed_base(p_product,p_images,p_expected_updated_at,p_stock,p_publish);
 if p_publish then
  update public.products set listing_state='announced' where id=v_saved.id returning * into v_saved;
  perform public.staff_sync_carousel_highlight(v_saved.id,v_saved.draft_carousel_position);
 end if;
 return v_saved;
end $$;
revoke all on function public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean),public.staff_save_product_base(jsonb,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean) to authenticated;
commit;


-- Administracao autenticada. Preserva o snapshot e as migrations originais.
begin;

alter table public.products
  add column deleted_at timestamptz,
  add column deleted_by uuid references auth.users(id) on delete set null,
  add column deletion_reason text,
  add constraint products_deletion_metadata_check check (
    (deleted_at is null and deleted_by is null and deletion_reason is null)
    or (deleted_at is not null and deletion_reason is not null
        and length(btrim(deletion_reason)) between 1 and 300)
  );
create index products_active_management_idx on public.products(created_at desc)
  where deleted_at is null;

create function public.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.staff s
    where s.user_id=auth.uid() and s.active and s.role='admin');
$$;
revoke all on function public.is_admin() from public,anon,authenticated;
grant execute on function public.is_admin() to authenticated;

-- now() e fixo por transacao. A versao precisa avancar a cada escrita,
-- inclusive em duas chamadas RPC na mesma transacao e em updates muito proximos.
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path='' as $$
begin
  new.updated_at:=greatest(clock_timestamp(),old.updated_at+interval '1 microsecond');
  return new;
end;
$$;
revoke all on function public.set_updated_at() from public,anon,authenticated;

alter policy products_staff_read on public.products
  using(public.is_staff() and deleted_at is null);
alter policy products_staff_insert on public.products
  with check(public.is_admin() and status='draft' and stock=0 and not is_demo and deleted_at is null);
alter policy products_staff_update on public.products
  using(public.is_admin() and deleted_at is null)
  with check(public.is_admin() and deleted_at is null);
alter policy brands_staff_insert on public.brands with check(public.is_admin());
alter policy brands_staff_update on public.brands
  using(public.is_admin()) with check(public.is_admin());
alter policy images_staff on public.product_images
  using(public.is_admin() and exists(select 1 from public.products p
    where p.id=product_images.product_id and p.deleted_at is null))
  with check(public.is_admin() and exists(select 1 from public.products p
    where p.id=product_images.product_id and p.deleted_at is null));
create policy images_staff_read on public.product_images for select to authenticated
  using(public.is_staff() and exists(select 1 from public.products p
    where p.id=product_images.product_id and p.deleted_at is null));

-- REVOKE de tabela nao remove concessoes por coluna da migration anterior.
revoke all on public.products,public.product_images from public,anon,authenticated;
revoke all(id,brand_id,name,category,technology,size,comfort,sku,ean,description,
  features,materials,density,width_cm,length_cm,height_cm,weight_per_person_kg,
  color,warranty,price,old_price,stock,minimum_stock,installments,interest_free,
  featured,offer_start,offer_end,meta_title,meta_description,source_url,status,
  is_demo,created_at,updated_at,deleted_at,deleted_by,deletion_reason)
  on public.products from public,anon,authenticated;
grant select on public.products,public.product_images to authenticated;
revoke all on sequence public.product_images_id_seq,public.stock_movements_id_seq,
  public.order_items_id_seq from public,anon,authenticated;

create function public.admin_save_product(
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
    'installments','interest_free','featured','offer_start','offer_end','meta_title',
    'meta_description','source_url'];
  v_numbers constant text[]:=array['brand_id','width_cm','length_cm','height_cm',
    'weight_per_person_kg','price','old_price','minimum_stock','installments'];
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
  if not public.is_admin() then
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
    if v_current.deleted_at is not null then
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
    offer_start=v_next.offer_start,offer_end=v_next.offer_end,meta_title=v_next.meta_title,
    meta_description=v_next.meta_description,source_url=v_next.source_url
  where p.id=v_id returning p.* into v_saved;
  delete from public.product_images i where i.product_id=v_id;
  insert into public.product_images(product_id,position,url,alt_text)
    select v_id,(i.ordinality-1)::integer,i.value,v_saved.name
    from jsonb_array_elements_text(p_images) with ordinality as i(value,ordinality);
  return v_saved;
end;
$$;
revoke all on function public.admin_save_product(jsonb,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.admin_save_product(jsonb,jsonb,timestamptz) to authenticated;

create function public.admin_soft_delete_products(
  p_product_ids text[],p_reason text default 'Exclusao administrativa pelo painel'
) returns table(product_id text,deleted_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare
  v_ids text[];
  v_locked integer;
  v_at timestamptz:=clock_timestamp();
  v_reason text:=nullif(btrim(p_reason),'');
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_product_ids is null or coalesce(array_ndims(p_product_ids),0)<>1
    or cardinality(p_product_ids) not between 1 and 200
    or exists(select 1 from unnest(p_product_ids) as u(id) where u.id is null or length(btrim(u.id))=0)
  then raise exception 'Selecao invalida' using errcode='22023'; end if;
  if v_reason is null or length(v_reason)>300 then raise exception 'Motivo invalido' using errcode='22023'; end if;
  select array_agg(distinct u.id order by u.id) into v_ids from unnest(p_product_ids) as u(id);
  perform p.id from public.products p where p.id=any(v_ids) and p.deleted_at is null order by p.id for update;
  get diagnostics v_locked=row_count;
  if v_locked<>cardinality(v_ids) then
    raise exception 'Produto inexistente ou ja excluido' using errcode='22023';
  end if;
  update public.products p set deleted_at=v_at,deleted_by=auth.uid(),deletion_reason=v_reason
    where p.id=any(v_ids) and p.deleted_at is null;
  return query select p.id,p.deleted_at from public.products p where p.id=any(v_ids) order by p.id;
end;
$$;
revoke all on function public.admin_soft_delete_products(text[],text) from public,anon,authenticated;
grant execute on function public.admin_soft_delete_products(text[],text) to authenticated;

create function public.admin_restore_products(p_product_ids text[])
returns table(product_id text,deleted_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare v_ids text[]; v_locked integer;
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_product_ids is null or coalesce(array_ndims(p_product_ids),0)<>1
    or cardinality(p_product_ids) not between 1 and 200
    or exists(select 1 from unnest(p_product_ids) as u(id) where u.id is null or length(btrim(u.id))=0)
  then raise exception 'Selecao invalida' using errcode='22023'; end if;
  select array_agg(distinct u.id order by u.id) into v_ids from unnest(p_product_ids) as u(id);
  perform p.id from public.products p where p.id=any(v_ids) and p.deleted_at is not null order by p.id for update;
  get diagnostics v_locked=row_count;
  if v_locked<>cardinality(v_ids) then
    raise exception 'Produto inexistente ou nao excluido' using errcode='22023';
  end if;
  update public.products p set deleted_at=null,deleted_by=null,deletion_reason=null
    where p.id=any(v_ids) and p.deleted_at is not null;
  return query select p.id,p.deleted_at from public.products p where p.id=any(v_ids) order by p.id;
end;
$$;
revoke all on function public.admin_restore_products(text[]) from public,anon,authenticated;
grant execute on function public.admin_restore_products(text[]) to authenticated;

create or replace function public.adjust_stock(
  p_product_id text,p_delta integer,p_reason text,p_new_price numeric default null
) returns table(new_stock integer,new_price numeric)
language plpgsql security definer set search_path='' as $$
declare
  item public.products%rowtype;
  next_stock integer;
  wide_stock bigint;
  next_price numeric(12,2);
begin
  if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_delta is null or p_delta=0 then raise exception 'Quantidade invalida' using errcode='22023'; end if;
  if p_reason is null or length(btrim(p_reason))=0 or length(p_reason)>300 then
    raise exception 'Motivo invalido' using errcode='22023';
  end if;
  if p_new_price is not null and (p_new_price<=0 or p_new_price>9999999999.99 or round(p_new_price,2)<=0) then
    raise exception 'Preco invalido' using errcode='22023';
  end if;
  select * into item from public.products p where p.id=p_product_id for update;
  if not found or item.deleted_at is not null then raise exception 'Produto indisponivel' using errcode='22023'; end if;
  wide_stock:=item.stock::bigint+p_delta::bigint;
  if wide_stock<0 or wide_stock>2147483647 then raise exception 'Quantidade invalida para o estoque' using errcode='22023'; end if;
  next_stock:=wide_stock::integer;
  if item.stock=0 and next_stock>0 and p_new_price is null then
    raise exception 'Informe novo preco para repor estoque zerado' using errcode='22023';
  end if;
  next_price:=coalesce(p_new_price,item.price);
  if next_stock>0 and next_price is null then raise exception 'Preco obrigatorio' using errcode='22023'; end if;
  update public.products p set stock=next_stock,price=next_price,
    old_price=case when p.old_price>next_price then p.old_price else null end where p.id=p_product_id;
  insert into public.stock_movements(product_id,actor_id,delta,previous_stock,new_stock,previous_price,new_price,reason)
    values(p_product_id,auth.uid(),p_delta,item.stock,next_stock,item.price,next_price,btrim(p_reason));
  return query select next_stock,next_price::numeric;
end;
$$;
revoke all on function public.adjust_stock(text,integer,text,numeric) from public,anon,authenticated;
grant execute on function public.adjust_stock(text,integer,text,numeric) to authenticated;

create or replace function public.is_catalog_product(p_id text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.products p join public.brands b on b.id=p.brand_id
    where p.id=p_id and p.status='published' and not p.is_demo and p.deleted_at is null and b.active);
$$;
revoke all on function public.is_catalog_product(text) from public,anon,authenticated;
grant execute on function public.is_catalog_product(text) to authenticated;
create or replace view public.catalog_public with(security_invoker=false,security_barrier=true) as
select p.id,p.name,b.name as brand,p.category as cat,p.technology as type,p.size,p.comfort,p.description,p.features,p.materials,p.density,
  p.width_cm,p.length_cm,p.height_cm,p.weight_per_person_kg,p.color,p.warranty,
  (p.stock>0 and p.price is not null) as available,
  case when p.stock>0 then p.price end as price,
  case when p.stock>0 and p.old_price>p.price and (p.offer_start is null or p.offer_start<=now()) and (p.offer_end is null or p.offer_end>now()) then p.old_price end as old,
  p.installments,p.interest_free,p.featured,p.meta_title,p.meta_description,
  coalesce((select jsonb_agg(i.url order by i.position) from public.product_images i where i.product_id=p.id),'[]'::jsonb) as images,
  (select i.url from public.product_images i where i.product_id=p.id order by i.position limit 1) as img
from public.products p join public.brands b on b.id=p.brand_id
where p.status='published' and not p.is_demo and p.deleted_at is null and b.active;
revoke all on public.catalog_public from public,anon,authenticated;
grant select on public.catalog_public to anon,authenticated;

-- Leitura/listagem privada somente para staff de produto ativo.
-- Public GET de armin-products continua publico; nao ha escrita de navegador nele.
alter policy armin_storage_staff_select on storage.objects
  using(bucket_id in('armin-drafts','armin-products') and public.is_staff()
    and exists(select 1 from public.products p
      where p.id=(storage.foldername(storage.objects.name))[1] and p.deleted_at is null));
alter policy armin_storage_staff_insert on storage.objects
  with check(bucket_id='armin-drafts' and public.is_admin()
    and storage.objects.name~*'^[A-Za-z0-9][A-Za-z0-9_-]{0,99}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
    and exists(select 1 from public.products p
      where p.id=(storage.foldername(storage.objects.name))[1] and p.deleted_at is null));
alter policy armin_storage_staff_update on storage.objects
  using(bucket_id='armin-drafts' and public.is_admin()
    and exists(select 1 from public.products p
      where p.id=(storage.foldername(storage.objects.name))[1] and p.deleted_at is null))
  with check(bucket_id='armin-drafts' and public.is_admin()
    and storage.objects.name~*'^[A-Za-z0-9][A-Za-z0-9_-]{0,99}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
    and exists(select 1 from public.products p
      where p.id=(storage.foldername(storage.objects.name))[1] and p.deleted_at is null));
alter policy armin_storage_staff_delete on storage.objects
  using(bucket_id='armin-drafts' and public.is_admin()
    and exists(select 1 from public.products p
      where p.id=(storage.foldername(storage.objects.name))[1] and p.deleted_at is null));

commit;

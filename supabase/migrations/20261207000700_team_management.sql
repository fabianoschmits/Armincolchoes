-- Seller has the same product-management powers; access management remains admin-only.
begin;
create or replace function public.admin_save_product(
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

create or replace function public.admin_soft_delete_products(
  p_product_ids text[],p_reason text default 'Exclusao administrativa pelo painel'
) returns table(product_id text,deleted_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare
  v_ids text[];
  v_locked integer;
  v_at timestamptz:=clock_timestamp();
  v_reason text:=nullif(btrim(p_reason),'');
begin
  if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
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

create or replace function public.admin_restore_products(p_product_ids text[])
returns table(product_id text,deleted_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare v_ids text[]; v_locked integer;
begin
  if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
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
alter policy armin_storage_staff_insert on storage.objects
  with check(bucket_id='armin-drafts' and public.is_staff()
    and storage.objects.name~*'^[A-Za-z0-9][A-Za-z0-9_-]{0,99}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
    and exists(select 1 from public.products p
      where p.id=(storage.foldername(storage.objects.name))[1] and p.deleted_at is null));
alter policy armin_storage_staff_update on storage.objects
  using(bucket_id='armin-drafts' and public.is_staff()
    and exists(select 1 from public.products p
      where p.id=(storage.foldername(storage.objects.name))[1] and p.deleted_at is null))
  with check(bucket_id='armin-drafts' and public.is_staff()
    and storage.objects.name~*'^[A-Za-z0-9][A-Za-z0-9_-]{0,99}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
    and exists(select 1 from public.products p
      where p.id=(storage.foldername(storage.objects.name))[1] and p.deleted_at is null));
alter policy armin_storage_staff_delete on storage.objects
  using(bucket_id='armin-drafts' and public.is_staff()
    and exists(select 1 from public.products p
      where p.id=(storage.foldername(storage.objects.name))[1] and p.deleted_at is null));


alter policy brands_staff_insert on public.brands with check(public.is_staff());
alter policy brands_staff_update on public.brands using(public.is_staff()) with check(public.is_staff());

create table public.staff_audit (
 id bigint generated always as identity primary key,
 actor_id uuid references auth.users(id) on delete set null,
 subject_id uuid references auth.users(id) on delete set null,
 previous_role text,new_role text not null,previous_active boolean,new_active boolean not null,
 created_at timestamptz not null default clock_timestamp()
);
alter table public.staff_audit enable row level security;
revoke all on public.staff_audit from public,anon,authenticated;

create function public.admin_list_staff()
returns table(user_id uuid,role text,active boolean,email text,full_name text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
 return query select s.user_id,s.role,s.active,u.email::text,coalesce(u.raw_user_meta_data->>'full_name','')
 from public.staff s join auth.users u on u.id=s.user_id order by s.created_at;
end; $$;
revoke all on function public.admin_list_staff() from public,anon,authenticated;
grant execute on function public.admin_list_staff() to authenticated;

create function public.admin_manage_staff(p_user_id uuid,p_role text,p_active boolean)
returns setof public.staff
language plpgsql security definer set search_path='' as $$
declare v_before public.staff;
begin
 perform pg_catalog.pg_advisory_xact_lock(831093,1);
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
 if p_user_id is null or p_role is null or p_role not in('admin','seller') or p_active is null
   or not exists(select 1 from auth.users u where u.id=p_user_id)
 then raise exception 'Dados invalidos' using errcode='22023'; end if;
 if p_user_id=auth.uid() and(p_role<>'admin' or not p_active)
 then raise exception 'Nao remova seu proprio acesso administrativo' using errcode='22023'; end if;
 select * into v_before from public.staff s where s.user_id=p_user_id for update;
 insert into public.staff(user_id,role,active) values(p_user_id,p_role,p_active)
 on conflict(user_id) do update set role=excluded.role,active=excluded.active;
 insert into public.staff_audit(actor_id,subject_id,previous_role,new_role,previous_active,new_active)
 values(auth.uid(),p_user_id,v_before.role,p_role,v_before.active,p_active);
 return query select * from public.staff s where s.user_id=p_user_id;
end; $$;
revoke all on function public.admin_manage_staff(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.admin_manage_staff(uuid,text,boolean) to authenticated;

commit;

-- Shareable, expiring selections; a random token reveals only currently public products.
begin;
create table public.catalog_collections(
 id uuid primary key default gen_random_uuid(),public_token uuid not null unique default gen_random_uuid(),
 title text not null check(length(btrim(title)) between 1 and 160),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default clock_timestamp()+interval '30 days',active boolean not null default true,
 check(expires_at>created_at)
);
create table public.catalog_collection_items(
 collection_id uuid not null references public.catalog_collections(id) on delete cascade,
 product_id text not null references public.products(id) on delete restrict,
 position integer not null check(position between 0 and 29),
 primary key(collection_id,product_id),unique(collection_id,position)
);
create index catalog_collections_owner_idx on public.catalog_collections(created_by,created_at desc);
alter table public.catalog_collections enable row level security;
alter table public.catalog_collection_items enable row level security;
revoke all on public.catalog_collections,public.catalog_collection_items from public,anon,authenticated;
grant select,delete on public.catalog_collections to authenticated;
grant select on public.catalog_collection_items to authenticated;
create policy collections_staff_read on public.catalog_collections for select to authenticated
 using(public.is_staff() and(created_by=auth.uid() or public.is_admin()));
create policy collections_staff_delete on public.catalog_collections for delete to authenticated
 using(public.is_staff() and(created_by=auth.uid() or public.is_admin()));
create policy collection_items_staff_read on public.catalog_collection_items for select to authenticated
 using(exists(select 1 from public.catalog_collections c where c.id=collection_id and public.is_staff() and(c.created_by=auth.uid() or public.is_admin())));

create function public.staff_save_collection(p_collection jsonb,p_product_ids text[]) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_row public.catalog_collections%rowtype;v_title text;v_expiry timestamptz;v_active boolean;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 if jsonb_typeof(p_collection) is distinct from 'object' or octet_length(p_collection::text)>4000
  or exists(select 1 from jsonb_object_keys(p_collection) k where k not in('id','title','expires_at','active'))
  or p_product_ids is null or coalesce(array_ndims(p_product_ids),0)<>1 or cardinality(p_product_ids) not between 1 and 30
  or exists(select 1 from unnest(p_product_ids) x where x is null or x!~'^[A-Za-z0-9_-]{1,100}$')
  or cardinality(p_product_ids)<>(select count(distinct x) from unnest(p_product_ids) x) then
  raise exception 'Catalogo deve conter de 1 a 30 produtos distintos' using errcode='22023';end if;
 v_id:=nullif(p_collection->>'id','')::uuid;
 if v_id is not null then
  select * into v_row from public.catalog_collections where id=v_id for update;
  if not found or(v_row.created_by is distinct from auth.uid() and not public.is_admin()) then raise exception 'Acesso negado' using errcode='42501';end if;
 end if;
 v_title:=btrim(coalesce(p_collection->>'title',v_row.title));
 v_expiry:=coalesce((p_collection->>'expires_at')::timestamptz,v_row.expires_at,clock_timestamp()+interval '30 days');
 v_active:=coalesce((p_collection->>'active')::boolean,v_row.active,true);
 if v_title is null or length(v_title) not between 1 and 160 or v_title~'[[:cntrl:]]'
  or(v_active and v_expiry<=clock_timestamp()) or v_expiry>clock_timestamp()+interval '366 days' then
  raise exception 'Titulo ou validade invalida (maximo de 366 dias)' using errcode='22023';end if;
 -- Lock listings while validating the selection; publication remains independently controlled.
 perform id from public.products where id=any(p_product_ids) order by id for share;
 if(select count(*) from public.catalog_showcase where id=any(p_product_ids))<>cardinality(p_product_ids) then
  raise exception 'Somente anuncios publicados podem entrar no catalogo' using errcode='22023';end if;
 if v_id is null then
  insert into public.catalog_collections(title,created_by,expires_at,active) values(v_title,auth.uid(),v_expiry,v_active) returning id into v_id;
 else
  update public.catalog_collections set title=v_title,expires_at=v_expiry,active=v_active where id=v_id;
  delete from public.catalog_collection_items where collection_id=v_id;
 end if;
 insert into public.catalog_collection_items(collection_id,product_id,position)
  select v_id,x.id,(x.pos-1)::integer from unnest(p_product_ids) with ordinality x(id,pos);
 return v_id;
end $$;
revoke all on function public.staff_save_collection(jsonb,text[]) from public,anon,authenticated;
grant execute on function public.staff_save_collection(jsonb,text[]) to authenticated;

create function public.public_catalog_collection(p_token text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_row public.catalog_collections%rowtype;v_products jsonb;
begin
 if p_token is null or p_token!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return null;end if;
 select * into v_row from public.catalog_collections where public_token=p_token::uuid and active and expires_at>now();
 if not found then return null;end if;
 select coalesce(jsonb_agg(to_jsonb(c) order by i.position),'[]'::jsonb) into v_products
  from public.catalog_collection_items i join public.catalog_showcase c on c.id=i.product_id where i.collection_id=v_row.id;
 return jsonb_build_object('id',v_row.id,'public_token',v_row.public_token,'title',v_row.title,'expires_at',v_row.expires_at,'products',v_products);
end $$;
revoke all on function public.public_catalog_collection(text) from public,anon,authenticated;
grant execute on function public.public_catalog_collection(text) to anon,authenticated;
commit;

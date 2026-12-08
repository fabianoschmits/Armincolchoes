-- Commercial lifecycle, recoverable trash and audit-preserving removal.
begin;
-- Detach the view from the products composite type before adding columns.
create or replace view public.catalog_showcase with(security_invoker=false,security_barrier=true) as
 select p.id,s.name,b.name as brand,s.category as cat,s.technology as type,s.size,s.comfort,s.description,s.features,s.materials,s.density,
 s.width_cm,s.length_cm,s.height_cm,s.weight_per_person_kg,s.color,s.warranty,
 (p.stock>0 and s.price is not null) as available,case when p.stock>0 then s.price end as price,
 case when p.stock>0 and s.old_price>s.price and(s.offer_start is null or s.offer_start<=now())and(s.offer_end is null or s.offer_end>now()) then s.old_price end as old,
 s.installments,s.interest_free,s.featured,s.meta_title,s.meta_description,
 coalesce(img.images,'[]'::jsonb) as images,img.images->>0 as img,p.is_demo,p.published_at
 from public.products p cross join lateral jsonb_to_record(p.published_snapshot->'product') as s(name text,brand_id bigint,category text,technology text,size text,comfort text,description text,features text,materials text,density text,width_cm numeric,length_cm numeric,height_cm numeric,weight_per_person_kg numeric,color text,warranty text,price numeric(12,2),old_price numeric(12,2),offer_start timestamptz,offer_end timestamptz,installments integer,interest_free boolean,featured boolean,meta_title text,meta_description text)
 join public.brands b on b.id=s.brand_id and b.active
 left join lateral(select jsonb_agg(case when x.url like 'storage://armin-drafts/'||p.id||'/%'
  then '/api/product-image?product='||p.id||'&v='||(p.published_snapshot->>'version')||'&image='||(x.pos-1)::text else x.url end order by x.pos) as images
  from jsonb_array_elements_text(p.published_snapshot->'images') with ordinality x(url,pos)) img on true
 where p.deleted_at is null and p.published_snapshot is not null and(p.status='published' or(p.is_demo and p.status='draft'));

alter table public.products add column listing_state text not null default 'draft' check(listing_state in('draft','announced','paused')),
 add column catalog_removed_at timestamptz,
 add constraint removed_only_from_trash check(catalog_removed_at is null or deleted_at is not null);
-- Preserve every currently authorized public listing; do not publish any new drafts.
update public.products set listing_state='announced' where deleted_at is null and published_snapshot is not null
 and(status='published' or(is_demo and status='draft'));
alter policy products_staff_read on public.products using(public.is_staff() and catalog_removed_at is null);
alter policy images_staff_read on public.product_images using(public.is_staff() and exists(
 select 1 from public.products p where p.id=product_images.product_id and p.catalog_removed_at is null));
alter policy armin_storage_staff_select on storage.objects using(bucket_id='armin-drafts' and public.is_staff() and exists(
 select 1 from public.products p where p.id=(storage.foldername(name))[1] and p.catalog_removed_at is null));

alter function public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean) rename to staff_save_listing_reviewed_base;
revoke all on function public.staff_save_listing_reviewed_base(jsonb,jsonb,timestamptz,integer,boolean) from public,anon,authenticated;
create function public.staff_save_listing(p_product jsonb,p_images jsonb,p_expected_updated_at timestamptz,p_stock integer,p_publish boolean default false)
 returns public.products language plpgsql security definer set search_path='' as $$
declare v_saved public.products%rowtype;
begin
 v_saved:=public.staff_save_listing_reviewed_base(p_product,p_images,p_expected_updated_at,p_stock,p_publish);
 if p_publish then update public.products set listing_state='announced' where id=v_saved.id returning * into v_saved;end if;
 return v_saved;
end $$;
revoke all on function public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean) from public,anon,authenticated;
grant execute on function public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean) to authenticated;
-- The old restore entry point cannot bypass the private-draft restoration flow.
revoke execute on function public.admin_restore_products(text[]) from authenticated;

create function public.staff_transition_listings(p_targets jsonb,p_action text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_row public.products%rowtype;v_target jsonb;v_before jsonb;v_ids text[];v_result jsonb:='[]';
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 if p_action is null or p_action not in('pause','draft','delete','restore','remove') or jsonb_typeof(p_targets)<>'array'
  or jsonb_array_length(p_targets) not between 1 and 100 then raise exception 'Selecao invalida' using errcode='22023';end if;
 select array_agg(x->>'id') into v_ids from jsonb_array_elements(p_targets) x;
 if exists(select 1 from unnest(v_ids) x where x is null or x!~'^[A-Za-z0-9_-]{1,100}$')
  or cardinality(v_ids)<>(select count(distinct x) from unnest(v_ids) x) then raise exception 'Selecao invalida' using errcode='22023';end if;
 -- Deterministic row locks plus expected versions make the entire batch atomic.
 perform id from public.products where id=any(v_ids) order by id for update;
 for v_target in select x from jsonb_array_elements(p_targets) x order by x->>'id' loop
  select * into v_row from public.products where id=v_target->>'id';
  if not found or v_row.catalog_removed_at is not null then raise exception 'Anuncio indisponivel' using errcode='22023';end if;
  if v_target->>'updatedAt' is null or (v_target->>'updatedAt')::timestamptz<>v_row.updated_at then raise exception 'Conflito de versao' using errcode='40001';end if;
  if(p_action in('restore','remove'))<>(v_row.deleted_at is not null)
   or(p_action='pause' and v_row.listing_state<>'announced')
   or(p_action='draft' and v_row.listing_state not in('announced','paused')) then raise exception 'Transicao invalida' using errcode='22023';end if;
  v_before:=jsonb_build_object('product',jsonb_build_object('name',v_row.name,'listing_state',v_row.listing_state,'catalog_removed_at',v_row.catalog_removed_at));
  if p_action='delete' then
   update public.products set deleted_at=clock_timestamp(),deleted_by=auth.uid(),deletion_reason='Movido para excluídos pelo painel' where id=v_row.id;
  elsif p_action='restore' then
   update public.products set deleted_at=null,deleted_by=null,deletion_reason=null,listing_state='draft' where id=v_row.id;
  elsif p_action='remove' then
   update public.products set catalog_removed_at=clock_timestamp() where id=v_row.id;
  else
   update public.products set listing_state=case when p_action='pause' then 'paused' else 'draft' end where id=v_row.id;
  end if;
  if p_action in('pause','draft','remove') then
   perform public.staff_log_product(case p_action when 'draft' then 'move_draft' else p_action end,v_row.id,v_before,
    (select jsonb_build_object('product',jsonb_build_object('name',name,'listing_state',listing_state,'catalog_removed_at',catalog_removed_at)) from public.products where id=v_row.id));
  end if;
  v_result:=v_result||jsonb_build_array(v_row.id);
 end loop;
 return v_result;
end $$;
revoke all on function public.staff_transition_listings(jsonb,text) from public,anon,authenticated;
grant execute on function public.staff_transition_listings(jsonb,text) to authenticated;

create or replace view public.catalog_showcase with(security_invoker=false,security_barrier=true) as
 select p.id,s.name,b.name as brand,s.category as cat,s.technology as type,s.size,s.comfort,s.description,s.features,s.materials,s.density,
 s.width_cm,s.length_cm,s.height_cm,s.weight_per_person_kg,s.color,s.warranty,
 (p.stock>0 and s.price is not null) as available,case when p.stock>0 then s.price end as price,
 case when p.stock>0 and s.old_price>s.price and(s.offer_start is null or s.offer_start<=now())and(s.offer_end is null or s.offer_end>now()) then s.old_price end as old,
 s.installments,s.interest_free,s.featured,s.meta_title,s.meta_description,
 coalesce(img.images,'[]'::jsonb) as images,img.images->>0 as img,p.is_demo,p.published_at
 from public.products p cross join lateral jsonb_to_record(p.published_snapshot->'product') as s(name text,brand_id bigint,category text,technology text,size text,comfort text,description text,features text,materials text,density text,width_cm numeric,length_cm numeric,height_cm numeric,weight_per_person_kg numeric,color text,warranty text,price numeric(12,2),old_price numeric(12,2),offer_start timestamptz,offer_end timestamptz,installments integer,interest_free boolean,featured boolean,meta_title text,meta_description text)
 join public.brands b on b.id=s.brand_id and b.active
 left join lateral(select jsonb_agg(case when x.url like 'storage://armin-drafts/'||p.id||'/%'
  then '/api/product-image?product='||p.id||'&v='||(p.published_snapshot->>'version')||'&image='||(x.pos-1)::text else x.url end order by x.pos) as images
  from jsonb_array_elements_text(p.published_snapshot->'images') with ordinality x(url,pos)) img on true
 where p.listing_state='announced' and p.catalog_removed_at is null and p.deleted_at is null and p.published_snapshot is not null and(p.status='published' or(p.is_demo and p.status='draft'));


create or replace function public.catalog_image_reference(p_product_id text,p_version uuid,p_index integer) returns text
language sql stable security definer set search_path='' as $$
 select p.published_snapshot->'images'->>p_index from public.products p
 where p.id=p_product_id and p.deleted_at is null and p.catalog_removed_at is null and p.listing_state='announced'
 and p.published_snapshot->>'version'=p_version::text and p_index between 0 and 5
 and(p.status='published' or(p.is_demo and p.status='draft'));
$$;
commit;

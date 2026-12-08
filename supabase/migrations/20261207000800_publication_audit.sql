-- Reviewed publication snapshots, atomic editor stock and append-only staff audit.
begin;
alter table public.products add column published_snapshot jsonb, add column published_at timestamptz;
do $$ declare c text; begin
 for c in select conname from pg_constraint where conrelid='public.products'::regclass and contype='c'
  and pg_get_constraintdef(oid) like '%status%published%is_demo%'
 loop execute format('alter table public.products drop constraint %I',c); end loop;
end $$;
alter table public.products add constraint products_publication_check check
 (status<>'published' or (length(btrim(name))>0 and brand_id is not null));

create function public.staff_product_state(p_id text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('product',to_jsonb(p)-array['updated_at','created_at','published_snapshot','published_at','deleted_at','deleted_by','deletion_reason'],
  'images',coalesce((select jsonb_agg(i.url order by i.position) from public.product_images i where i.product_id=p.id),'[]'::jsonb))
 from public.products p where p.id=p_id;
$$;
revoke all on function public.staff_product_state(text) from public,anon,authenticated;
-- Freeze the currently authorized demo showcase. Saving later edits is private until review.
update public.products p set published_snapshot=public.staff_product_state(p.id)||jsonb_build_object('version',gen_random_uuid()),published_at=clock_timestamp()
 where p.is_demo and p.deleted_at is null;

create table public.product_audit (
 id bigint generated always as identity primary key,
 occurred_at timestamptz not null default clock_timestamp(),
 actor_id uuid references auth.users(id) on delete set null,
 actor_name text not null, actor_email text not null, actor_role text not null,
 action text not null, product_id text not null, product_name text not null,
 changes jsonb not null default '{}'::jsonb, details jsonb not null default '{}'::jsonb
);
create index product_audit_time_idx on public.product_audit(occurred_at desc,id desc);
create index product_audit_actor_idx on public.product_audit(actor_id,occurred_at desc);
alter table public.product_audit enable row level security;
revoke all on public.product_audit,public.product_audit_id_seq from public,anon,authenticated;

create function public.staff_log_product(p_action text,p_id text,p_before jsonb,p_after jsonb,p_details jsonb default '{}') returns void
language plpgsql security definer set search_path='' as $$
declare v_changes jsonb; v_name text; v_email text; v_role text;
begin
 select coalesce(u.raw_user_meta_data->>'full_name',u.email),u.email,s.role into v_name,v_email,v_role
 from auth.users u left join public.staff s on s.user_id=u.id where u.id=auth.uid();
 select coalesce(jsonb_object_agg(k,jsonb_build_object('before',a->k,'after',b->k)),'{}'::jsonb) into v_changes
 from (select coalesce(p_before->'product','{}') as a,coalesce(p_after->'product','{}') as b) x,
 lateral (select jsonb_object_keys(a||b) as k) keys where a->k is distinct from b->k;
 if p_before->'images' is distinct from p_after->'images' then
  v_changes:=v_changes||jsonb_build_object('images',jsonb_build_object('before',p_before->'images','after',p_after->'images'));
 end if;
 insert into public.product_audit(actor_id,actor_name,actor_email,actor_role,action,product_id,product_name,changes,details)
 values(auth.uid(),coalesce(v_name,'Manutenção do sistema'),coalesce(v_email,''),coalesce(v_role,'system'),p_action,p_id,
 coalesce(p_after->'product'->>'name',p_before->'product'->>'name',p_id),v_changes,p_details);
end $$;
revoke all on function public.staff_log_product(text,text,jsonb,jsonb,jsonb) from public,anon,authenticated;

-- Keep the old adapter compatible, but audit every save, including no-op saves.
alter function public.admin_save_product(jsonb,jsonb,timestamptz) rename to staff_save_product_base;
revoke all on function public.staff_save_product_base(jsonb,jsonb,timestamptz) from public,anon,authenticated;
create function public.admin_save_product(p_product jsonb,p_images jsonb default '[]',p_expected_updated_at timestamptz default null)
 returns public.products language plpgsql security definer set search_path='' as $$
declare v_before jsonb; v_saved public.products%rowtype;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
 -- Serialize both the save and its before/after audit snapshot.
 perform 1 from public.products where id=p_product->>'id' for update;
 v_before:=public.staff_product_state(p_product->>'id');
 v_saved:=public.staff_save_product_base(p_product,p_images,p_expected_updated_at);
 perform public.staff_log_product(case when v_before is null then 'create' else 'save_draft' end,v_saved.id,v_before,public.staff_product_state(v_saved.id));
 return v_saved;
end $$;
revoke all on function public.admin_save_product(jsonb,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.admin_save_product(jsonb,jsonb,timestamptz) to authenticated;

create function public.staff_stock_audit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform public.staff_log_product('stock',new.product_id,
 jsonb_build_object('product',jsonb_build_object('stock',new.previous_stock,'price',new.previous_price)),
 jsonb_build_object('product',jsonb_build_object('name',(select name from public.products where id=new.product_id),'stock',new.new_stock,'price',new.new_price)),
 jsonb_build_object('reason',new.reason,'delta',new.delta));
 return new;
end $$;
revoke all on function public.staff_stock_audit() from public,anon,authenticated;
create trigger stock_activity after insert on public.stock_movements for each row execute function public.staff_stock_audit();
create function public.staff_deletion_audit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.deleted_at is distinct from new.deleted_at then
  perform public.staff_log_product(case when new.deleted_at is null then 'restore' else 'delete' end,new.id,
   jsonb_build_object('product',jsonb_build_object('name',old.name,'deleted_at',old.deleted_at)),
   jsonb_build_object('product',jsonb_build_object('name',new.name,'deleted_at',new.deleted_at)),jsonb_build_object('reason',coalesce(new.deletion_reason,'Restauração')));
 end if;
 return new;
end $$;
revoke all on function public.staff_deletion_audit() from public,anon,authenticated;
create trigger product_deletion_activity after update on public.products for each row execute function public.staff_deletion_audit();

create function public.staff_save_listing(p_product jsonb,p_images jsonb,p_expected_updated_at timestamptz,p_stock integer,p_publish boolean default false)
 returns public.products language plpgsql security definer set search_path='' as $$
declare v_saved public.products%rowtype; v_before jsonb;v_expected timestamptz:=p_expected_updated_at;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
 if p_stock is null or p_stock<0 or p_stock>1000000 or p_publish is null then raise exception 'Estoque invalido' using errcode='22023';end if;
 select * into v_saved from public.products where id=p_product->>'id' for update;
 if found and p_stock=0 and v_saved.stock>0 and(p_product->'price' is null or p_product->'price'='null'::jsonb) then
  if v_expected is null or v_expected<>v_saved.updated_at then raise exception 'Conflito de versao' using errcode='40001';end if;
  perform public.adjust_stock(v_saved.id,-v_saved.stock,'Zerado pelo editor',null);
  select updated_at into v_expected from public.products where id=v_saved.id;
 end if;
 v_saved:=public.admin_save_product(p_product,p_images,v_expected);
 if p_stock<>v_saved.stock then
  perform public.adjust_stock(v_saved.id,p_stock-v_saved.stock,'Ajuste de estoque no editor',v_saved.price);
 end if;
 if p_publish then
  select * into v_saved from public.products where id=v_saved.id;
  if v_saved.price is null or v_saved.brand_id is null or length(btrim(v_saved.name))=0 or jsonb_array_length(p_images)=0
   then raise exception 'Informe nome, marca, preco e ao menos uma foto' using errcode='22023';end if;
  if not exists(select 1 from public.brands where id=v_saved.brand_id and active) then raise exception 'Marca inativa' using errcode='22023';end if;
  v_before:=public.staff_product_state(v_saved.id);
  update public.products set status='published' where id=v_saved.id;
  update public.products set published_snapshot=public.staff_product_state(v_saved.id)||jsonb_build_object('version',gen_random_uuid()),published_at=clock_timestamp()
   where id=v_saved.id returning * into v_saved;
  perform public.staff_log_product('publish',v_saved.id,v_before,public.staff_product_state(v_saved.id),jsonb_build_object('publication_version',v_saved.published_snapshot->>'version'));
 end if;
 select * into v_saved from public.products where id=v_saved.id;
 return v_saved;
end $$;
revoke all on function public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean) from public,anon,authenticated;
grant execute on function public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean) to authenticated;

create view public.catalog_showcase with(security_invoker=false,security_barrier=true) as
 select p.id,s.name,b.name as brand,s.category as cat,s.technology as type,s.size,s.comfort,s.description,s.features,s.materials,s.density,
 s.width_cm,s.length_cm,s.height_cm,s.weight_per_person_kg,s.color,s.warranty,
 (p.stock>0 and s.price is not null) as available,case when p.stock>0 then s.price end as price,
 case when p.stock>0 and s.old_price>s.price and(s.offer_start is null or s.offer_start<=now())and(s.offer_end is null or s.offer_end>now()) then s.old_price end as old,
 s.installments,s.interest_free,s.featured,s.meta_title,s.meta_description,
 coalesce(img.images,'[]'::jsonb) as images,img.images->>0 as img,p.is_demo,p.published_at
 from public.products p cross join lateral jsonb_populate_record(null::public.products,p.published_snapshot->'product') s
 join public.brands b on b.id=s.brand_id and b.active
 left join lateral(select jsonb_agg(case when x.url like 'storage://armin-drafts/'||p.id||'/%'
  then '/api/product-image?product='||p.id||'&v='||(p.published_snapshot->>'version')||'&image='||(x.pos-1)::text else x.url end order by x.pos) as images
  from jsonb_array_elements_text(p.published_snapshot->'images') with ordinality x(url,pos)) img on true
 where p.deleted_at is null and p.published_snapshot is not null and(p.status='published' or(p.is_demo and p.status='draft'));
revoke all on public.catalog_showcase from public,anon,authenticated;
grant select on public.catalog_showcase to anon,authenticated;
-- A reviewed revision must not change through Storage overwrite/delete APIs.
create function public.staff_image_mutable(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
 select public.is_staff() and not exists(select 1 from public.products p where
  p.published_snapshot->'images' @> jsonb_build_array('storage://armin-drafts/'||p_name));
$$;
revoke all on function public.staff_image_mutable(text) from public,anon,authenticated;
grant execute on function public.staff_image_mutable(text) to authenticated;
alter policy armin_storage_staff_update on storage.objects
 using(bucket_id='armin-drafts' and public.staff_image_mutable(name) and exists(select 1 from public.products p where p.id=(storage.foldername(name))[1] and p.deleted_at is null))
 with check(bucket_id='armin-drafts' and public.staff_image_mutable(name)
  and name~*'^[A-Za-z0-9][A-Za-z0-9_-]{0,99}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
  and exists(select 1 from public.products p where p.id=(storage.foldername(name))[1] and p.deleted_at is null));
alter policy armin_storage_staff_delete on storage.objects
 using(bucket_id='armin-drafts' and public.staff_image_mutable(name) and exists(select 1 from public.products p where p.id=(storage.foldername(name))[1] and p.deleted_at is null));
create or replace view public.catalog_demo with(security_invoker=false,security_barrier=true) as
 select c.id,c.name,c.brand,c.cat,c.type,c.size,c.comfort,c.description,c.features,c.materials,c.density,c.height_cm,c.weight_per_person_kg,c.color,c.warranty,c.available,c.price,c.old,c.images,c.img
 from public.catalog_showcase c where c.is_demo;
-- The public real catalog also reads only reviewed snapshots, never a saved draft revision.
create or replace view public.catalog_public with(security_invoker=false,security_barrier=true) as
 select c.id,c.name,c.brand,c.cat,c.type,c.size,c.comfort,c.description,c.features,c.materials,c.density,c.width_cm,c.length_cm,c.height_cm,c.weight_per_person_kg,c.color,c.warranty,c.available,c.price,c.old,c.installments,c.interest_free,c.featured,c.meta_title,c.meta_description,c.images,c.img
 from public.catalog_showcase c where not c.is_demo;

create table public.staff_sessions (
 id uuid primary key,actor_id uuid references auth.users(id) on delete set null,
 actor_name text not null,actor_email text not null,actor_role text not null,
 started_at timestamptz not null,last_seen_at timestamptz not null default clock_timestamp(),ended_at timestamptz,
 check(ended_at is null or ended_at>=started_at)
);
alter table public.staff_sessions enable row level security;
revoke all on public.staff_sessions from public,anon,authenticated;
create index staff_sessions_actor_idx on public.staff_sessions(actor_id,started_at desc);
create function public.staff_session_touch(p_end boolean default false) returns void
language plpgsql security definer set search_path='' as $$
declare v_session uuid;v_started timestamptz;v_name text;v_email text;v_role text;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 v_session:=(auth.jwt()->>'session_id')::uuid;
 select created_at into v_started from auth.sessions where id=v_session and user_id=auth.uid();
 if v_started is null then raise exception 'Sessao invalida' using errcode='42501';end if;
 select coalesce(u.raw_user_meta_data->>'full_name',u.email),u.email,s.role into v_name,v_email,v_role
 from auth.users u join public.staff s on s.user_id=u.id where u.id=auth.uid();
 insert into public.staff_sessions(id,actor_id,actor_name,actor_email,actor_role,started_at,last_seen_at,ended_at)
 values(v_session,auth.uid(),v_name,v_email,v_role,v_started,clock_timestamp(),case when p_end then clock_timestamp() end)
 on conflict(id) do update set last_seen_at=clock_timestamp(),ended_at=case when p_end then clock_timestamp() end
 where staff_sessions.actor_id=auth.uid() and staff_sessions.ended_at is null;
end $$;
revoke all on function public.staff_session_touch(boolean) from public,anon,authenticated;
grant execute on function public.staff_session_touch(boolean) to authenticated;

create function public.admin_audit_page(p_kind text default 'products',p_actor uuid default null,p_action text default null,p_from timestamptz default null,p_until timestamptz default null,p_offset integer default 0,p_limit integer default 50)
 returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_rows jsonb;v_count bigint;v_actors jsonb;
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 if p_kind not in('products','sessions') or p_offset<0 or p_limit not between 1 and 100 or(p_from is not null and p_until is not null and p_from>p_until)
 then raise exception 'Filtro invalido' using errcode='22023';end if;
 select coalesce(jsonb_agg(x order by x.name),'[]') into v_actors from(
  select distinct actor_id as id,actor_name as name,actor_email as email from public.product_audit where actor_id is not null
  union select distinct actor_id,actor_name,actor_email from public.staff_sessions where actor_id is not null) x;
 if p_kind='products' then
  select count(*) into v_count from public.product_audit where(p_actor is null or actor_id=p_actor)and(p_action is null or action=p_action)and(p_from is null or occurred_at>=p_from)and(p_until is null or occurred_at<p_until);
  select coalesce(jsonb_agg(x order by x.occurred_at desc,x.id desc),'[]') into v_rows from(
   select * from public.product_audit where(p_actor is null or actor_id=p_actor)and(p_action is null or action=p_action)and(p_from is null or occurred_at>=p_from)and(p_until is null or occurred_at<p_until)
   order by occurred_at desc,id desc limit p_limit offset p_offset) x;
 else
  select count(*) into v_count from public.staff_sessions where(p_actor is null or actor_id=p_actor)and(p_from is null or started_at>=p_from)and(p_until is null or started_at<p_until);
  select coalesce(jsonb_agg(x order by x.started_at desc),'[]') into v_rows from(
   select *,coalesce(ended_at,last_seen_at) as observed_until,(ended_at is null and last_seen_at>now()-interval '3 minutes') as connected,
   greatest(0,extract(epoch from coalesce(ended_at,last_seen_at)-started_at))::integer as duration_seconds
   from public.staff_sessions where(p_actor is null or actor_id=p_actor)and(p_from is null or started_at>=p_from)and(p_until is null or started_at<p_until)
   order by started_at desc,id limit p_limit offset p_offset) x;
 end if;
 return jsonb_build_object('rows',v_rows,'total',v_count,'actors',v_actors);
end $$;
revoke all on function public.admin_audit_page(text,uuid,text,timestamptz,timestamptz,integer,integer) from public,anon,authenticated;
grant execute on function public.admin_audit_page(text,uuid,text,timestamptz,timestamptz,integer,integer) to authenticated;
commit;

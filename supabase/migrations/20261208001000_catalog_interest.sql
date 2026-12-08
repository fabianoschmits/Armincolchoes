-- Optional anonymous interest metrics. No consumer identity, IP or message contents are stored.
begin;
create table public.catalog_rate_limits(
 bucket text primary key,attempts integer not null check(attempts>=0),expires_at timestamptz not null
);
alter table public.catalog_rate_limits enable row level security;
revoke all on public.catalog_rate_limits from public,anon,authenticated;

create function public.consume_catalog_rate_limit(p_bucket text,p_limit integer,p_window_seconds integer) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_count integer;v_now timestamptz:=clock_timestamp();
begin
 if p_bucket is null or p_bucket!~'^[A-Za-z0-9:_-]{1,160}$' or p_limit is null or p_limit not between 1 and 10000
  or p_window_seconds is null or p_window_seconds not between 1 and 86400 then raise exception 'Limite invalido' using errcode='22023';end if;
 insert into public.catalog_rate_limits(bucket,attempts,expires_at) values(p_bucket,1,v_now+make_interval(secs=>p_window_seconds))
 on conflict(bucket) do update set
  attempts=case when catalog_rate_limits.expires_at<=v_now then 1 else least(catalog_rate_limits.attempts+1,p_limit+1) end,
  expires_at=case when catalog_rate_limits.expires_at<=v_now then v_now+make_interval(secs=>p_window_seconds) else catalog_rate_limits.expires_at end
 returning attempts into v_count;
 return v_count<=p_limit;
end $$;
revoke all on function public.consume_catalog_rate_limit(text,integer,integer) from public,anon,authenticated;
grant execute on function public.consume_catalog_rate_limit(text,integer,integer) to service_role;

create table public.catalog_events(
 event_id uuid primary key,event_type text not null check(event_type in('product_view','favorite_add','selection_add','whatsapp_contact','product_share','collection_view')),
 occurred_at timestamptz not null default clock_timestamp(),product_id text,product_name text,brand text,size text,
 collection_id uuid references public.catalog_collections(id) on delete set null,
 seller_id uuid references auth.users(id) on delete set null,seller_name text
);
create index catalog_events_time_idx on public.catalog_events(occurred_at);
create index catalog_events_product_idx on public.catalog_events(product_id,occurred_at);
alter table public.catalog_events enable row level security;
revoke all on public.catalog_events from public,anon,authenticated;

create function public.record_catalog_event(p_event jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_type text;v_id uuid;v_product public.catalog_showcase%rowtype;v_collection uuid;v_seller uuid;v_seller_name text;v_count integer;
begin
 if jsonb_typeof(p_event) is distinct from 'object' or octet_length(p_event::text)>2000
  or exists(select 1 from jsonb_object_keys(p_event) k where k not in('type','event_id','product_id','collection_token','seller_id')) then raise exception 'Evento invalido' using errcode='22023';end if;
 v_type:=p_event->>'type';
 if v_type is null or v_type not in('product_view','favorite_add','selection_add','whatsapp_contact','product_share','collection_view') then raise exception 'Evento invalido' using errcode='22023';end if;
 begin v_id:=(p_event->>'event_id')::uuid;exception when invalid_text_representation then raise exception 'Evento invalido' using errcode='22023';end;
 if v_id is null then raise exception 'Evento invalido' using errcode='22023';end if;
 if p_event->>'product_id' is not null then
  select * into v_product from public.catalog_showcase where id=p_event->>'product_id';
  if not found then return false;end if;
 elsif v_type in('product_view','favorite_add','selection_add','product_share') then raise exception 'Produto obrigatorio' using errcode='22023';end if;
 if p_event->>'collection_token' is not null then
  if p_event->>'collection_token'!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false;end if;
  select id into v_collection from public.catalog_collections where public_token=(p_event->>'collection_token')::uuid and active and expires_at>clock_timestamp();
  if v_collection is null then return false;end if;
 elsif v_type='collection_view' then raise exception 'Catalogo obrigatorio' using errcode='22023';end if;
 if p_event->>'seller_id' is not null then
  if p_event->>'seller_id'!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false;end if;
  select id,name into v_seller,v_seller_name from public.seller_directory() where id=(p_event->>'seller_id')::uuid;
  if v_seller is null then return false;end if;
 elsif v_type='whatsapp_contact' then raise exception 'Vendedor obrigatorio' using errcode='22023';end if;
 insert into public.catalog_events(event_id,event_type,product_id,product_name,brand,size,collection_id,seller_id,seller_name)
  values(v_id,v_type,v_product.id,v_product.name,v_product.brand,v_product.size,v_collection,v_seller,v_seller_name)
  on conflict(event_id) do nothing;
 get diagnostics v_count=row_count;
 return v_count=1;
end $$;
revoke all on function public.record_catalog_event(jsonb) from public,anon,authenticated;
grant execute on function public.record_catalog_event(jsonb) to service_role;

create function public.admin_catalog_statistics(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_since timestamptz;v_totals jsonb;v_products jsonb;v_brands jsonb;v_sizes jsonb;v_sellers jsonb;v_collections jsonb;v_daily jsonb;
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 if p_days is null or p_days not in(7,30,90) then raise exception 'Periodo invalido' using errcode='22023';end if;
 v_since:=now()-make_interval(days=>p_days);
 select jsonb_build_object('product_view',count(*) filter(where event_type='product_view'),'favorite_add',count(*) filter(where event_type='favorite_add'),
  'selection_add',count(*) filter(where event_type='selection_add'),'whatsapp_contact',count(*) filter(where event_type='whatsapp_contact'),
  'product_share',count(*) filter(where event_type='product_share'),'collection_view',count(*) filter(where event_type='collection_view')) into v_totals from public.catalog_events where occurred_at>=v_since;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.views desc,x.name),'[]') into v_products from(
  select product_id as id,max(product_name) as name,max(brand) as brand,max(size) as size,
   count(*) filter(where event_type='product_view') as views,count(*) filter(where event_type='favorite_add') as favorites,
   count(*) filter(where event_type='selection_add') as selections,count(*) filter(where event_type='product_share') as shares
  from public.catalog_events where occurred_at>=v_since and product_id is not null group by product_id
  order by views desc,name limit 100) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.count desc,x.name),'[]') into v_brands from(
  select brand as name,count(*) as count from public.catalog_events where occurred_at>=v_since and brand is not null group by brand order by count desc limit 50) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.count desc,x.name),'[]') into v_sizes from(
  select size as name,count(*) as count from public.catalog_events where occurred_at>=v_since and nullif(size,'') is not null group by size order by count desc limit 50) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.contacts desc,x.name),'[]') into v_sellers from(
  select seller_id as id,max(seller_name) as name,count(*) as contacts from public.catalog_events where occurred_at>=v_since and event_type='whatsapp_contact' group by seller_id order by contacts desc limit 100) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.views desc,x.title),'[]') into v_collections from(
  select e.collection_id as id,coalesce(c.title,'Catalogo removido') as title,count(*) as views from public.catalog_events e left join public.catalog_collections c on c.id=e.collection_id
   where e.occurred_at>=v_since and e.event_type='collection_view' group by e.collection_id,c.title order by views desc limit 100) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.date),'[]') into v_daily from(
  select(to_char(occurred_at at time zone 'America/Sao_Paulo','YYYY-MM-DD')) as date,
   count(*) filter(where event_type='product_view') as views,count(*) filter(where event_type='whatsapp_contact') as contacts,
   count(*) filter(where event_type='product_share') as shares from public.catalog_events where occurred_at>=v_since group by 1) x;
 return jsonb_build_object('days',p_days,'totals',v_totals,'products',v_products,'brands',v_brands,'sizes',v_sizes,'sellers',v_sellers,'collections',v_collections,'daily',v_daily);
end $$;
revoke all on function public.admin_catalog_statistics(integer) from public,anon,authenticated;
grant execute on function public.admin_catalog_statistics(integer) to authenticated;

create function public.cleanup_catalog_events() returns void language plpgsql security definer set search_path='' as $$
begin
 delete from public.catalog_events where occurred_at<clock_timestamp()-interval '90 days';
 delete from public.catalog_rate_limits where expires_at<clock_timestamp();
end $$;
revoke all on function public.cleanup_catalog_events() from public,anon,authenticated;
grant execute on function public.cleanup_catalog_events() to service_role;

-- This installation fails explicitly if scheduling cannot be provisioned; no silent retention gap.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('armin-catalog-retention','17 3 * * *','select public.cleanup_catalog_events();');
commit;

-- Estatisticas reais: visitas por pagina e buscas (sem termo), so com consentimento.
-- Consentimento LGPD fica registrado no navegador (versao/data/escolhas); nenhum dado pessoal novo.
begin;
alter table public.catalog_events add column if not exists page text;
alter table public.catalog_events drop constraint if exists catalog_events_event_type_check;
alter table public.catalog_events add constraint catalog_events_event_type_check
 check(event_type in('page_view','search','product_view','favorite_add','selection_add','whatsapp_contact','product_share','collection_view'));
alter table public.catalog_events drop constraint if exists catalog_events_page_check;
alter table public.catalog_events add constraint catalog_events_page_check
 check(page is null or page in('inicio','catalogo','produto','colecao','marcas','guia','cuidados','favoritos','comparar','carrinho','checkout','ajuda','pedidos','sobre','busca'));
create or replace function public.record_catalog_event(p_event jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_type text;v_id uuid;v_product public.catalog_showcase%rowtype;v_collection uuid;v_seller uuid;v_seller_name text;v_count integer;
begin
 if jsonb_typeof(p_event) is distinct from 'object' or octet_length(p_event::text)>2000
  or exists(select 1 from jsonb_object_keys(p_event) k where k not in('type','event_id','product_id','collection_token','seller_id','page')) then raise exception 'Evento invalido' using errcode='22023';end if;
 v_type:=p_event->>'type';
 if v_type is null or v_type not in('page_view','search','product_view','favorite_add','selection_add','whatsapp_contact','product_share','collection_view') then raise exception 'Evento invalido' using errcode='22023';end if;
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
 if v_type in('page_view','search') and coalesce(p_event->>'page','') not in('inicio','catalogo','produto','colecao','marcas','guia','cuidados','favoritos','comparar','carrinho','checkout','ajuda','pedidos','sobre','busca') then raise exception 'Pagina invalida' using errcode='22023';end if;
 insert into public.catalog_events(event_id,event_type,product_id,product_name,brand,size,collection_id,seller_id,seller_name,page)
  values(v_id,v_type,v_product.id,v_product.name,v_product.brand,v_product.size,v_collection,v_seller,v_seller_name,case when v_type in('page_view','search') then p_event->>'page' end)
  on conflict(event_id) do nothing;
 get diagnostics v_count=row_count;
 return v_count=1;
end $$;
revoke all on function public.record_catalog_event(jsonb) from public,anon,authenticated;
grant execute on function public.record_catalog_event(jsonb) to service_role;

create or replace function public.admin_catalog_statistics(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_since timestamptz;v_totals jsonb;v_products jsonb;v_brands jsonb;v_sizes jsonb;v_sellers jsonb;v_collections jsonb;v_daily jsonb;v_pages jsonb;
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 if p_days is null or p_days not in(7,30,90) then raise exception 'Periodo invalido' using errcode='22023';end if;
 v_since:=now()-make_interval(days=>p_days);
 select jsonb_build_object('page_view',count(*) filter(where event_type='page_view'),'search',count(*) filter(where event_type='search'),'product_view',count(*) filter(where event_type='product_view'),'favorite_add',count(*) filter(where event_type='favorite_add'),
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
 select coalesce(jsonb_agg(to_jsonb(x) order by x.count desc,x.name),'[]') into v_pages from(
  select page as name,count(*) as count from public.catalog_events where occurred_at>=v_since and event_type='page_view' and page is not null group by page order by count desc limit 30) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.date),'[]') into v_daily from(
  select(to_char(occurred_at at time zone 'America/Sao_Paulo','YYYY-MM-DD')) as date,
   count(*) filter(where event_type='page_view') as visits,
   count(*) filter(where event_type='product_view') as views,count(*) filter(where event_type='whatsapp_contact') as contacts,
   count(*) filter(where event_type='product_share') as shares from public.catalog_events where occurred_at>=v_since group by 1) x;
 return jsonb_build_object('days',p_days,'totals',v_totals,'products',v_products,'brands',v_brands,'sizes',v_sizes,'sellers',v_sellers,'collections',v_collections,'daily',v_daily,'pages',v_pages);
end $$;
revoke all on function public.admin_catalog_statistics(integer) from public,anon,authenticated;
grant execute on function public.admin_catalog_statistics(integer) to authenticated;

commit;

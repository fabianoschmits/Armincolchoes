-- EXECUTADA em producao em 2026-12-17 (Management API, projeto ArminColchoes);
-- verificado uses_server=true e evento de produto inexistente sem insercao.
-- Auditoria 2026-12-17 (Frente C): estatisticas anti-forja.
-- record_catalog_event passa a resolver o vendedor por
-- seller_directory_server() (somente service_role), compativel com a
-- revogacao de seller_directory() para anon/authenticated. A protecao
-- principal contra forja fica na API (Origin obrigatorio + rate-limit por
-- endereco e por alvo em api/catalog-events.mjs); aqui nao muda o que e
-- gravado nem quem pode executar.
begin;
create or replace function public.seller_directory_server()
 returns table(id uuid, name text, phone text)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select s.user_id,
    coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), 'Equipe Eletro Armin'),
    c.phone
  from public.staff s
  join public.staff_contacts c on c.user_id = s.user_id
  join auth.users u on u.id = s.user_id
  where s.active and s.role = 'seller'
  order by s.created_at, s.user_id;
$function$;
revoke all on function public.seller_directory_server() from public, anon, authenticated;
grant execute on function public.seller_directory_server() to service_role;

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
  select id,name into v_seller,v_seller_name from public.seller_directory_server() where id=(p_event->>'seller_id')::uuid;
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
commit;

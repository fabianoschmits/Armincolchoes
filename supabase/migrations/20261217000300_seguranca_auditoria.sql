-- Auditoria 2026-12-17 (itens altos/medios de banco):
-- 1. Exclusao permanente ('remove') somente para administradores.
-- 2. Preco simbolico (<= R$ 1,00) nao exposto na view publica (vira NULL -> "Consultar preco").
-- 3. Regioes de entrega nao confirmadas fora da view publica.
-- 4. service_role sem TRUNCATE/TRIGGER/REFERENCES/MAINTAIN (mantem SELECT em staff p/ login).
-- 5. seller_directory_server() somente service_role (base p/ API server-side do checkout;
--    a revogacao do anon em seller_directory() entra apos o deploy do codigo novo).

-- 1. Exclusao permanente somente admin ---------------------------------------
create or replace function public.staff_transition_listings(p_targets jsonb, p_action text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_row public.products%rowtype;v_target jsonb;v_before jsonb;v_ids text[];v_result jsonb:='[]';v_paths jsonb:='[]';
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 if p_action='remove' and not public.is_admin() then
  raise exception 'Somente administradores podem excluir anuncios permanentemente. Peca a um administrador da loja.' using errcode='42501';
 end if;
 if p_action is null or p_action not in('pause','draft','delete','restore','remove') or jsonb_typeof(p_targets)<>'array'
  or jsonb_array_length(p_targets) not between 1 and 100 then raise exception 'Selecao invalida' using errcode='22023';end if;
 select array_agg(x->>'id') into v_ids from jsonb_array_elements(p_targets) x;
 if exists(select 1 from unnest(v_ids) x where x is null or x!~'^[A-Za-z0-9_-]{1,100}$')
  or cardinality(v_ids)<>(select count(distinct x) from unnest(v_ids) x) then raise exception 'Selecao invalida' using errcode='22023';end if;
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
   select v_paths||coalesce(jsonb_agg(distinct substring(url from 24)),'[]'::jsonb) into v_paths
    from (select url from public.product_images where product_id=v_row.id
          union select jsonb_array_elements_text(coalesce(v_row.published_snapshot->'images','[]'::jsonb))) refs
    where url like 'storage://armin-drafts/'||v_row.id||'/%';
   perform public.staff_log_product('remove',v_row.id,v_before,
    jsonb_build_object('product',jsonb_build_object('name',v_row.name,'permanently_deleted',true)),
    jsonb_build_object('reason','Exclusão permanente pelo painel'));
   delete from public.catalog_collection_items where product_id=v_row.id;
   delete from public.stock_movements where product_id=v_row.id;
   delete from public.product_images where product_id=v_row.id;
   delete from public.products where id=v_row.id;
  else
   update public.products set listing_state=case when p_action='pause' then 'paused' else 'draft' end where id=v_row.id;
  end if;
  if p_action in('pause','draft') then
   perform public.staff_log_product(case p_action when 'draft' then 'move_draft' else p_action end,v_row.id,v_before,
    (select jsonb_build_object('product',jsonb_build_object('name',name,'listing_state',listing_state,'catalog_removed_at',catalog_removed_at)) from public.products where id=v_row.id));
  end if;
  v_result:=v_result||jsonb_build_array(v_row.id);
 end loop;
 if p_action='remove' then return jsonb_build_object('ids',v_result,'storagePaths',v_paths);end if;
 return v_result;
end $function$;

-- 2. Preco simbolico fora da view publica ------------------------------------
create or replace view public.catalog_showcase as
 select p.id,
    s.name,
    b.name as brand,
    s.category as cat,
    s.technology as type,
    s.size,
    s.comfort,
    s.description,
    s.features,
    s.materials,
    s.density,
    s.width_cm,
    s.length_cm,
    s.height_cm,
    s.weight_per_person_kg,
    s.color,
    s.warranty,
    p.stock > 0 and s.price is not null as available,
        case
            when p.stock > 0 and s.price > 1 then s.price
            else null::numeric
        end as price,
        case
            when p.stock > 0 and s.price > 1 and s.old_price > s.price and (s.offer_start is null or s.offer_start <= now()) and (s.offer_end is null or s.offer_end > now()) then s.old_price
            else null::numeric
        end as old,
    s.installments,
    s.interest_free,
    s.featured,
        case
            when p.stock > 0 and (s.offer_start is null or s.offer_start <= now()) and (s.offer_end is null or s.offer_end > now()) then ch."position"
            else null::integer
        end as carousel_position,
    coalesce(img.images, '[]'::jsonb) as images,
    img.images ->> 0 as img,
    p.is_demo,
    p.published_at,
    s.product_group_id,
    g.name as group_name,
    s.payment_terms,
    s.sku
   from public.products p
     cross join lateral jsonb_to_record(p.published_snapshot -> 'product'::text) s(name text, brand_id bigint, category text, technology text, size text, comfort text, description text, features text, materials text, density text, width_cm numeric, length_cm numeric, height_cm numeric, weight_per_person_kg numeric, color text, warranty text, price numeric(12,2), old_price numeric(12,2), offer_start timestamp with time zone, offer_end timestamp with time zone, installments integer, interest_free boolean, featured boolean, product_group_id uuid, payment_terms text, sku text)
     join public.brands b on b.id = s.brand_id and b.active
     join public.categories ct on ct.name = s.category and ct.active
     left join public.product_groups g on g.id = s.product_group_id and g.brand_id = s.brand_id
     left join public.carousel_highlights ch on ch.product_id = p.id
     left join lateral ( select jsonb_agg(
                case
                    when x.url ~~ (('storage://armin-drafts/'::text || p.id) || '/%'::text) then (((('/api/product-image?product='::text || p.id) || '&v='::text) || (p.published_snapshot ->> 'version'::text)) || '&image='::text) || ((x.pos - 1)::text)
                    else x.url
                end order by x.pos) as images
           from jsonb_array_elements_text(p.published_snapshot -> 'images'::text) with ordinality x(url, pos)) img on true
  where p.listing_state = 'announced'::text and p.catalog_removed_at is null and p.deleted_at is null and p.published_snapshot is not null and (p.status = 'published'::text or p.is_demo and p.status = 'draft'::text);

-- 3. Regioes nao confirmadas fora da view publica ----------------------------
create or replace view public.delivery_regions_public as
 select id, municipality, ibge_code, urban_price, rural_price, active, confirmed, notes, "position", updated_at
   from public.delivery_regions
  where active and confirmed;

-- 4. service_role sem privilegios destrutivos --------------------------------
do $$
declare r record;
begin
 for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r','v','m','p','f')
 loop
  execute format('revoke truncate, trigger, references, maintain on table public.%I from service_role', r.relname);
 end loop;
end $$;
alter default privileges for role postgres in schema public
  revoke truncate, trigger, references, maintain on tables from service_role;
-- login da equipe continua precisando ler public.staff com service_role
grant select on table public.staff to service_role;

-- 5. Diretorio de vendedores somente para o servidor -------------------------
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

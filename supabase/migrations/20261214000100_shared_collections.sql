-- Coleções do catálogo compartilhadas com toda a equipe ativa (2026-12-14).
-- Antes: visíveis/editáveis apenas pelo criador ou admin.
-- Agora: qualquer membro ativo (admin ou vendedor) vê e edita, como os anúncios.
-- Inativos continuam sem acesso (is_staff() exige active=true).
drop policy collections_staff_read on public.catalog_collections;
create policy collections_staff_read on public.catalog_collections
  for select to authenticated using (public.is_staff());
drop policy collections_staff_delete on public.catalog_collections;
create policy collections_staff_delete on public.catalog_collections
  for delete to authenticated using (public.is_staff());
drop policy collection_items_staff_read on public.catalog_collection_items;
create policy collection_items_staff_read on public.catalog_collection_items
  for select to authenticated using (public.is_staff());
-- Configurações da loja legíveis pela equipe ativa (alterar segue admin-only).
create policy store_settings_staff_read on public.store_settings
  for select to authenticated using (public.is_staff());
-- staff_save_collection e staff_deactivate_collection: removida a exigência
-- de ser o criador (mantido is_staff()). Definições completas conforme
-- aplicadas e testadas no Supabase em 2026-12-14:

CREATE OR REPLACE FUNCTION public.staff_deactivate_collection(p_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_row public.catalog_collections%rowtype;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 select * into v_row from public.catalog_collections where id=p_id for update;
 if not found then raise exception 'Acesso negado' using errcode='42501'; end if;
 update public.catalog_collections set active=false where id=p_id;
 return p_id;
end $function$;

CREATE OR REPLACE FUNCTION public.staff_save_collection(p_collection jsonb, p_product_ids text[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if not found then raise exception 'Acesso negado' using errcode='42501';end if;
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
end $function$;

-- Exclusao permanente a partir de Excluidos: apaga o anuncio, os vinculos e as
-- fotos do banco (product_images). Fotos no Storage sao removidas pelo painel
-- com os caminhos devolvidos; a policy abaixo permite limpar a pasta orfa.
begin;
alter policy armin_storage_staff_delete on storage.objects
 using(bucket_id='armin-drafts' and public.is_staff() and (
  not exists(select 1 from public.products p where p.id=(storage.foldername(name))[1])
  or (public.staff_image_mutable(name) and exists(
   select 1 from public.products p where p.id=(storage.foldername(name))[1] and p.deleted_at is null))));

create or replace function public.staff_transition_listings(p_targets jsonb,p_action text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_row public.products%rowtype;v_target jsonb;v_before jsonb;v_ids text[];v_result jsonb:='[]';v_paths jsonb:='[]';
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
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
end $$;
revoke all on function public.staff_transition_listings(jsonb,text) from public,anon,authenticated;
grant execute on function public.staff_transition_listings(jsonb,text) to authenticated;
commit;

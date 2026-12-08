-- Preserve original names in before/after diffs when renaming catalog entities.
begin;
create or replace function public.audit_catalog_entity() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_before jsonb:='{}';v_after jsonb:='{}';v_row jsonb;v_entity text;v_id text;v_name text;v_action text;
begin
 if tg_op<>'INSERT' then v_before:=to_jsonb(old);end if;
 if tg_op<>'DELETE' then v_after:=to_jsonb(new);end if;
 v_row:=case when tg_op='DELETE' then v_before else v_after end;
 v_entity:=case tg_table_name when 'brands' then 'brand' when 'categories' then 'category'
  when 'product_groups' then 'group' when 'delivery_regions' then 'region' when 'store_settings' then 'settings' else 'collection' end;
 v_id:=case when tg_table_name='catalog_collection_items' then v_row->>'collection_id' when tg_table_name='store_settings' then 'store' else v_row->>'id' end;
 if tg_table_name='catalog_collection_items' then
  select title into v_name from public.catalog_collections where id=v_id::uuid;
 else
  v_name:=coalesce(v_row->>'name',v_row->>'municipality',v_row->>'title',case when tg_table_name='store_settings' then 'Configuracoes da loja' end);
 end if;
 -- Tokens and identity plumbing are deliberately excluded from commercial audit payloads.
 v_before:=v_before-array['id','public_token','created_at','updated_at','created_by','updated_by'];
 v_after:=v_after-array['id','public_token','created_at','updated_at','created_by','updated_by'];
 if tg_op='UPDATE' and v_before=v_after then return new;end if;
 v_action:=case when tg_table_name='catalog_collection_items' then 'collection_items_update'
  else v_entity||case tg_op when 'INSERT' then '_create' when 'DELETE' then '_delete' else '_update' end end;
 perform public.staff_log_product(v_action,v_entity||':'||v_id,
  jsonb_build_object('product',v_before||jsonb_build_object('name',coalesce(v_before->>'name',v_name,v_id))),
  jsonb_build_object('product',v_after||jsonb_build_object('name',coalesce(v_after->>'name',v_name,v_id))),
  jsonb_build_object('entity_type',v_entity,'entity_name',coalesce(v_name,v_id),'operation',lower(tg_op)));
 if tg_op='DELETE' then return old;end if;return new;
end $$;
revoke all on function public.audit_catalog_entity() from public,anon,authenticated;
commit;

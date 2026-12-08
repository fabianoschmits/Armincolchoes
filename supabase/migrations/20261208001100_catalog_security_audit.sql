-- Historical staff identity, last-admin protection, and append-only commercial audit.
begin;
alter table public.staff_audit add column actor_name text not null default '',add column actor_email text not null default '',
 add column subject_name text not null default '',add column subject_email text not null default '';
update public.staff_audit a set actor_name=coalesce(u.raw_user_meta_data->>'full_name',u.email,''),actor_email=coalesce(u.email,'') from auth.users u where u.id=a.actor_id;
update public.staff_audit a set subject_name=coalesce(u.raw_user_meta_data->>'full_name',u.email,''),subject_email=coalesce(u.email,'') from auth.users u where u.id=a.subject_id;
create function public.staff_audit_identity() returns trigger language plpgsql security definer set search_path='' as $$
begin
 select coalesce(u.raw_user_meta_data->>'full_name',u.email,''),coalesce(u.email,'') into new.actor_name,new.actor_email from auth.users u where u.id=new.actor_id;
 select coalesce(u.raw_user_meta_data->>'full_name',u.email,''),coalesce(u.email,'') into new.subject_name,new.subject_email from auth.users u where u.id=new.subject_id;
 new.actor_name:=coalesce(new.actor_name,'Sistema');new.actor_email:=coalesce(new.actor_email,'');
 new.subject_name:=coalesce(new.subject_name,'Conta indisponivel');new.subject_email:=coalesce(new.subject_email,'');
 return new;
end $$;
revoke all on function public.staff_audit_identity() from public,anon,authenticated;
create trigger staff_audit_identity before insert on public.staff_audit for each row execute function public.staff_audit_identity();

create function public.protect_staff_history() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(831093,1);
 if tg_op='DELETE' then raise exception 'Desative a conta para preservar o historico' using errcode='22023';end if;
 if old.active and old.role='admin' and(not new.active or new.role<>'admin') then
  if old.user_id=auth.uid() then raise exception 'Nao remova seu proprio acesso administrativo' using errcode='22023';end if;
  if not exists(select 1 from public.staff where active and role='admin' and user_id<>old.user_id) then
   raise exception 'Mantenha pelo menos um administrador ativo' using errcode='22023';end if;
 end if;
 return new;
end $$;
revoke all on function public.protect_staff_history() from public,anon,authenticated;
create trigger staff_history_guard before delete or update of role,active on public.staff for each row execute function public.protect_staff_history();

create or replace function public.admin_manage_staff(p_user_id uuid,p_role text,p_active boolean)
returns setof public.staff language plpgsql security definer set search_path='' as $$
declare v_before public.staff%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(831093,1);
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 if p_user_id is null or p_role is null or p_role not in('admin','seller') or p_active is null or not exists(select 1 from auth.users where id=p_user_id) then
  raise exception 'Dados invalidos' using errcode='22023';end if;
 if p_user_id=auth.uid() and(p_role<>'admin' or not p_active) then raise exception 'Nao remova seu proprio acesso administrativo' using errcode='22023';end if;
 select * into v_before from public.staff where user_id=p_user_id for update;
 if v_before.active and v_before.role='admin' and(not p_active or p_role<>'admin')
  and not exists(select 1 from public.staff where active and role='admin' and user_id<>p_user_id) then
  raise exception 'Mantenha pelo menos um administrador ativo' using errcode='22023';end if;
 insert into public.staff(user_id,role,active) values(p_user_id,p_role,p_active)
  on conflict(user_id) do update set role=excluded.role,active=excluded.active;
 insert into public.staff_audit(actor_id,subject_id,previous_role,new_role,previous_active,new_active)
  values(auth.uid(),p_user_id,v_before.role,p_role,v_before.active,p_active);
 return query select * from public.staff where user_id=p_user_id;
end $$;
revoke all on function public.admin_manage_staff(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.admin_manage_staff(uuid,text,boolean) to authenticated;

create function public.audit_catalog_entity() returns trigger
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
  jsonb_build_object('product',v_before||jsonb_build_object('name',coalesce(v_name,v_id))),
  jsonb_build_object('product',v_after||jsonb_build_object('name',coalesce(v_name,v_id))),
  jsonb_build_object('entity_type',v_entity,'entity_name',coalesce(v_name,v_id),'operation',lower(tg_op)));
 if tg_op='DELETE' then return old;end if;return new;
end $$;
revoke all on function public.audit_catalog_entity() from public,anon,authenticated;
create trigger brands_commercial_audit after insert or update or delete on public.brands for each row execute function public.audit_catalog_entity();
create trigger categories_commercial_audit after insert or update or delete on public.categories for each row execute function public.audit_catalog_entity();
create trigger groups_commercial_audit after insert or update or delete on public.product_groups for each row execute function public.audit_catalog_entity();
create trigger regions_commercial_audit after insert or update or delete on public.delivery_regions for each row execute function public.audit_catalog_entity();
create trigger settings_commercial_audit after insert or update or delete on public.store_settings for each row execute function public.audit_catalog_entity();
create trigger collections_commercial_audit after insert or update or delete on public.catalog_collections for each row execute function public.audit_catalog_entity();
create trigger collection_items_commercial_audit after insert or update or delete on public.catalog_collection_items for each row execute function public.audit_catalog_entity();
commit;

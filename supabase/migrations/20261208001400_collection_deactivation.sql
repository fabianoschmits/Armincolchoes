-- Withdraw a collection even if all of its listings have left the public showcase.
begin;
create function public.staff_deactivate_collection(p_id uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_row public.catalog_collections%rowtype;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 select * into v_row from public.catalog_collections where id=p_id for update;
 if not found or(v_row.created_by is distinct from auth.uid() and not public.is_admin()) then
  raise exception 'Acesso negado' using errcode='42501';
 end if;
 update public.catalog_collections set active=false where id=p_id;
 return p_id;
end $$;
revoke all on function public.staff_deactivate_collection(uuid) from public,anon,authenticated;
grant execute on function public.staff_deactivate_collection(uuid) to authenticated;
commit;

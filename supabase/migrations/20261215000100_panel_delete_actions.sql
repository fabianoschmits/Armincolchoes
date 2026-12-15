begin;
create function public.staff_delete_product_group(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
 delete from public.product_groups where id=p_id;
 if not found then raise exception 'Familia inexistente' using errcode='22023'; end if;
end $$;
create function public.staff_delete_collection(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
 delete from public.catalog_collections where id=p_id;
 if not found then raise exception 'Catalogo inexistente' using errcode='22023'; end if;
end $$;
create function public.admin_delete_delivery_region(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
 delete from public.delivery_regions where id=p_id;
 if not found then raise exception 'Cidade inexistente' using errcode='22023'; end if;
end $$;
revoke all on function public.staff_delete_product_group(uuid),public.staff_delete_collection(uuid),public.admin_delete_delivery_region(uuid) from public,anon,authenticated;
grant execute on function public.staff_delete_product_group(uuid),public.staff_delete_collection(uuid),public.admin_delete_delivery_region(uuid) to authenticated;
commit;

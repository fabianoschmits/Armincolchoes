-- The server may resolve one reviewed photo without SELECT on private products.
begin;
create function public.catalog_image_reference(p_product_id text,p_version uuid,p_index integer) returns text
language sql stable security definer set search_path='' as $$
 select p.published_snapshot->'images'->>p_index from public.products p
 where p.id=p_product_id and p.deleted_at is null and p.published_snapshot->>'version'=p_version::text
 and p_index between 0 and 5 and(p.status='published' or(p.is_demo and p.status='draft'));
$$;
revoke all on function public.catalog_image_reference(text,uuid,integer) from public,anon,authenticated;
grant execute on function public.catalog_image_reference(text,uuid,integer) to service_role;
commit;

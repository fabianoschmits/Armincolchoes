-- Qualify the object name: the inner products table also has a name column.
begin;
alter policy armin_storage_staff_select on storage.objects using(bucket_id='armin-drafts' and public.is_staff() and exists(
 select 1 from public.products p where p.id=(storage.foldername(storage.objects.name))[1] and p.catalog_removed_at is null));
commit;

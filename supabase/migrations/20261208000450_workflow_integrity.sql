-- Guard public revisions and serialize carousel publication before any product row lock.
begin;
create function public.protect_referenced_brand()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.products p where p.brand_id=old.id
   or p.published_snapshot->'product'->>'brand_id'=old.id::text) then
  raise exception 'Brand referenced by a saved or published listing' using errcode='23503';
 end if;
 return old;
end $$;
revoke all on function public.protect_referenced_brand() from public,anon,authenticated;
create trigger protect_referenced_brand before delete on public.brands
 for each row execute function public.protect_referenced_brand();

create or replace function public.staff_save_listing(
 p_product jsonb,p_images jsonb,p_expected_updated_at timestamptz,
 p_stock integer,p_publish boolean default false
) returns public.products language plpgsql security definer set search_path='' as $$
declare v_saved public.products%rowtype;
begin
 if not public.is_staff() then raise exception 'Access denied' using errcode='42501';end if;
 if p_publish then perform pg_catalog.pg_advisory_xact_lock(831093,2);end if;
 v_saved:=public.staff_save_listing_reviewed_base(p_product,p_images,p_expected_updated_at,p_stock,p_publish);
 if p_publish then
  update public.products set listing_state='announced' where id=v_saved.id returning * into v_saved;
  perform public.staff_sync_carousel_highlight(v_saved.id,v_saved.draft_carousel_position);
 end if;
 return v_saved;
end $$;
revoke all on function public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean) from public,anon,authenticated;
grant execute on function public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean) to authenticated;

-- This table was manually provisioned before its recorded migration on the existing project.
-- Correct only known mojibake from that provisioning; a fresh database is seeded by 000500.
do $$ begin
 if to_regclass('public.categories') is not null then
  update public.categories set name=U&'Colch\00F5es'
   where name=U&'Colch\00C3\00B5es' and not exists(select 1 from public.categories where name=U&'Colch\00F5es');
  update public.categories set name=U&'Acess\00F3rios'
   where name=U&'Acess\00C3\00B3rios' and not exists(select 1 from public.categories where name=U&'Acess\00F3rios');
  update public.categories set description=U&'Colch\00F5es de molas ensacadas, espuma e h\00EDbridos.'
   where description=U&'Colch\00C3\00B5es de molas ensacadas, espuma e h\00C3\00ADbridos.';
  update public.categories set description=U&'Bases box tradicionais, ba\00FA e sommiers.'
   where description=U&'Bases box tradicionais, ba\00C3\00BA e sommiers.';
 end if;
end $$;
commit;

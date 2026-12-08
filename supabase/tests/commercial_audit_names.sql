-- Regression for explicit entity names in audit diffs; fixture-only, no real listing writes.
begin;
do $$declare uid uuid:=gen_random_uuid();begin
 insert into auth.users(id,email,raw_user_meta_data) values(uid,'audit-names-'||uid||'@example.invalid','{"full_name":"Audit name fixture"}');
 insert into public.staff(user_id,role) values(uid,'seller');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true);
 perform set_config('request.jwt.claim.sub',uid::text,true);
end $$;
set local role authenticated;
do $$declare b public.brands;old_name text:='Audit name before '||gen_random_uuid();new_name text;begin
 b:=public.staff_save_brand(jsonb_build_object('name',old_name));
 new_name:=old_name||' renamed';
 perform public.staff_save_brand(jsonb_build_object('id',b.id,'name',new_name));
 perform set_config('armin.audit_brand_id',b.id::text,true);
 perform set_config('armin.audit_name_before',old_name,true);
 perform set_config('armin.audit_name_after',new_name,true);
end $$;
reset role;
do $$declare a public.product_audit%rowtype;begin
 select * into a from public.product_audit
  where product_id='brand:'||current_setting('armin.audit_brand_id') and action='brand_update' order by id desc limit 1;
 if not found or a.changes->'name'->>'before' is distinct from current_setting('armin.audit_name_before')
  or a.changes->'name'->>'after' is distinct from current_setting('armin.audit_name_after') then
  raise exception 'Entity rename audit must preserve both original and new names';
 end if;
 if a.product_name is distinct from current_setting('armin.audit_name_after') then
  raise exception 'Audit row title must still identify the current entity';
 end if;
end $$;
rollback;
select 'commercial_audit_names_assertions_passed' as result;

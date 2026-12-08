-- Run as postgres against the dedicated project. All fixtures roll back.
begin;
create function pg_temp.check_ok(ok boolean,label text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'ASSERT: %',label;end if;end$$;
create function pg_temp.expect_error(sql text,code text) returns void language plpgsql as $$declare actual text;begin begin execute sql;exception when others then get stacked diagnostics actual=returned_sqlstate;end;if actual is distinct from code then raise exception 'Expected %, received %',code,coalesce(actual,'success');end if;end$$;
create function pg_temp.claim(id uuid,sid uuid default null) returns void language plpgsql as $$begin perform set_config('request.jwt.claims',jsonb_build_object('sub',id,'role','authenticated','session_id',sid)::text,true);perform set_config('request.jwt.claim.sub',id::text,true);end$$;
do $$declare n text;begin select nspname into n from pg_namespace where oid=pg_my_temp_schema();execute format('grant usage on schema %I to authenticated,anon',n);end$$;
grant execute on function pg_temp.check_ok(boolean,text),pg_temp.expect_error(text,text),pg_temp.claim(uuid,uuid) to authenticated,anon;
do $$declare seller uuid:=gen_random_uuid();admin uuid:=gen_random_uuid();sid uuid:=gen_random_uuid();pid text:='audit-test-'||gen_random_uuid();begin
 insert into auth.users(id,email,raw_user_meta_data) values(seller,'seller-'||seller||'@example.invalid','{"full_name":"Vendedor de teste"}'),(admin,'admin-'||admin||'@example.invalid','{"full_name":"Admin de teste"}');
 insert into public.staff(user_id,role) values(seller,'seller'),(admin,'admin');
 insert into auth.sessions(id,user_id,created_at,updated_at) values(sid,seller,now()-interval '10 minutes',now());
 perform set_config('test.seller',seller::text,true);perform set_config('test.admin',admin::text,true);perform set_config('test.sid',sid::text,true);perform set_config('test.pid',pid,true);
end$$;
set local role authenticated;
select pg_temp.claim(current_setting('test.seller')::uuid,current_setting('test.sid')::uuid);
do $$declare saved public.products;begin
 saved:=public.staff_save_listing(jsonb_build_object('id',current_setting('test.pid'),'name','Produto revisado','brand_id',(select id from public.brands where active limit 1),'price',1599.90),'["/fallback.svg"]',null,3,true);
 perform set_config('test.version',saved.updated_at::text,true);
 perform pg_temp.check_ok(saved.status='published' and saved.stock=3 and saved.price=1599.90,'seller publishes with atomic stock and decimal price');
 perform pg_temp.check_ok((select price=1599.90 from public.catalog_public where id=saved.id),'published public price');
 saved:=public.staff_save_listing(jsonb_build_object('id',saved.id,'name','Alteração privada','price',1999.90),'["/fallback.svg"]',saved.updated_at,2,false);
 perform pg_temp.check_ok((select name='Produto revisado' and price=1599.90 from public.catalog_public where id=saved.id),'saved changes never leak into reviewed public revision');
 perform set_config('test.current',saved.updated_at::text,true);
 perform pg_temp.expect_error(format('select public.staff_save_listing(%L::jsonb,%L::jsonb,%L::timestamptz,7,true)',jsonb_build_object('id',saved.id,'name','Não deve persistir','price',2000)::text,'[]',saved.updated_at::text),'22023');
 perform pg_temp.check_ok((select stock=2 and name='Alteração privada' from public.products where id=saved.id),'failed publication rolls back stock and product');
 saved:=public.staff_save_listing(jsonb_build_object('id',saved.id,'name','Alteração aprovada','price',1999.90),'["/fallback.svg"]',saved.updated_at,2,true);
 perform pg_temp.check_ok((select name='Alteração aprovada' and price=1999.90 from public.catalog_public where id=saved.id),'explicit publish replaces public revision');
 perform public.staff_session_touch(false);
 perform public.staff_session_touch(true);
end$$;
select pg_temp.expect_error('select public.admin_audit_page()','42501');
select pg_temp.expect_error('select * from public.product_audit','42501');
select pg_temp.expect_error('select * from public.staff_sessions','42501');
select pg_temp.expect_error('update public.products set published_snapshot=''{}''','42501');
select pg_temp.expect_error('select public.staff_save_product_base(''{}'',''[]'',null)','42501');
select pg_temp.expect_error('select public.staff_save_listing(jsonb_build_object(''id'',current_setting(''test.pid''),''name'',''stale''),''[]'',current_setting(''test.version'')::timestamptz,2,true)','40001');
select pg_temp.claim(current_setting('test.admin')::uuid);
select pg_temp.check_ok((public.admin_audit_page('products',current_setting('test.seller')::uuid)->>'total')::int>=5,'admin can audit seller saves, stock and publications');
select pg_temp.check_ok(not exists(select 1 from jsonb_array_elements(public.admin_audit_page('products',current_setting('test.seller')::uuid)->'rows') e
 where e->>'action'='stock' and e->'changes'?'name'),'stock context is not reported as a name edit');
select pg_temp.check_ok(exists(select 1 from jsonb_array_elements(public.admin_audit_page('products',current_setting('test.seller')::uuid)->'rows') e
 where e->>'action'='publish' and(e->'changes'->'price'->>'before')::numeric=1599.90 and(e->'changes'->'price'->>'after')::numeric=1999.90),'publication compares the old public price with its approved replacement');
select pg_temp.check_ok((public.admin_audit_page('sessions',current_setting('test.seller')::uuid)->'rows'->0->>'duration_seconds')::int>=600,'session uses actual server login time');
select pg_temp.check_ok(public.admin_audit_page('sessions',current_setting('test.seller')::uuid)->'rows'->0->>'ended_at' is not null,'explicit logout recorded');
select pg_temp.claim(current_setting('test.seller')::uuid,gen_random_uuid());
select pg_temp.expect_error('select public.staff_session_touch(false)','42501');
reset role;
select pg_temp.check_ok(not has_table_privilege('authenticated','public.product_audit','INSERT'),'audit cannot be forged');
select pg_temp.check_ok(not has_function_privilege('anon','public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean)','EXECUTE'),'anon cannot publish');
select pg_temp.check_ok((select relrowsecurity from pg_class where oid='public.staff_sessions'::regclass),'sessions RLS enabled');
select pg_temp.check_ok(not has_function_privilege('anon','public.catalog_image_reference(text,uuid,integer)','EXECUTE') and not has_function_privilege('authenticated','public.catalog_image_reference(text,uuid,integer)','EXECUTE'),'photo resolver is server-only');
select pg_temp.check_ok(has_function_privilege('service_role','public.catalog_image_reference(text,uuid,integer)','EXECUTE'),'server photo resolver granted explicitly');
select 'PASS: publication snapshots, CAS, atomic stock, RLS, audit and server session times' as result;
rollback;

-- Directed integration assertions. All fixtures and writes roll back, including public revisions.
begin;
create function pg_temp.catalog_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'ASSERT: %',label;end if;end $$;
create function pg_temp.catalog_expect(sql text,code text) returns void language plpgsql as $$
declare actual text;begin begin execute sql;exception when others then get stacked diagnostics actual=returned_sqlstate;end;
 if actual is distinct from code then raise exception 'Expected %, got % for %',code,coalesce(actual,'success'),sql;end if;end $$;
create function pg_temp.catalog_claim(who text) returns void language plpgsql as $$
declare uid text:=current_setting('armin.fixture_'||who,true);begin
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true);
 perform set_config('request.jwt.claim.sub',uid,true);
end $$;
do $$declare s text;begin select nspname into s from pg_namespace where oid=pg_my_temp_schema();execute format('grant usage on schema %I to authenticated,anon',s);end $$;
grant execute on function pg_temp.catalog_assert(boolean,text),pg_temp.catalog_expect(text,text),pg_temp.catalog_claim(text) to authenticated,anon;

select pg_temp.catalog_assert(not has_function_privilege('anon','public.staff_deactivate_collection(uuid)','execute'),'anonymous visitors cannot deactivate collections');
select pg_temp.catalog_assert(not has_table_privilege('anon','public.catalog_events','select'),'events never publicly readable');
select pg_temp.catalog_assert(not has_table_privilege('anon','public.catalog_collections','select'),'collections not enumerable');
select pg_temp.catalog_assert(not has_function_privilege('authenticated','public.record_catalog_event(jsonb)','execute'),'event ingestion is server-only');
select pg_temp.catalog_assert(not has_function_privilege('anon','public.consume_catalog_rate_limit(text,integer,integer)','execute'),'login limiter is server-only');
select pg_temp.catalog_assert(not has_table_privilege('anon','public.store_settings','select'),'private settings row hidden');
select pg_temp.catalog_assert(not has_table_privilege('anon','public.delivery_regions','select'),'region updater identities hidden');
select pg_temp.catalog_assert((select count(*)=13 and count(*) filter(where confirmed)=1 from public.delivery_regions),'13 imported regions, only one confirmed');
select pg_temp.catalog_assert((select confirmed and urban_price=60 and rural_price=85 from public.delivery_regions where municipality='Venâncio Aires'),'confirmed urban/rural values');
select pg_temp.catalog_assert(exists(select 1 from cron.job where jobname='armin-catalog-retention' and active),'daily retention scheduled');

do $$declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();ad uuid:=gen_random_uuid();begin
 insert into auth.users(id,email,raw_user_meta_data) values(a,'catalog-a-'||a||'@example.invalid','{"full_name":"Fixture Seller A"}'),
  (b,'catalog-b-'||b||'@example.invalid','{"full_name":"Fixture Seller B"}'),(ad,'catalog-admin-'||ad||'@example.invalid','{"full_name":"Fixture Admin"}');
 insert into public.staff(user_id,role) values(a,'seller'),(b,'seller'),(ad,'admin');
 perform set_config('armin.fixture_a',a::text,true);perform set_config('armin.fixture_b',b::text,true);perform set_config('armin.fixture_admin',ad::text,true);
end $$;
select pg_temp.catalog_claim('a');
set local role authenticated;
do $$declare brand public.brands;cat public.categories;g uuid;p public.products;pid text:='catalog-fixture-'||gen_random_uuid();cid uuid;tok uuid;before_version text;
begin
 brand:=public.staff_save_brand(jsonb_build_object('name','Fixture brand '||gen_random_uuid(),'description','Fixture','website','https://example.com','active',true));
 cat:=public.staff_save_category(jsonb_build_object('name','Fixture category '||gen_random_uuid()));
 g:=public.staff_save_product_group(jsonb_build_object('name','Fixture family','brand_id',brand.id));
 p:=public.staff_save_listing(jsonb_build_object('id',pid,'name','Fixture mattress','category',cat.name,'brand_id',brand.id,'product_group_id',g,'price',100,'size','Queen'),jsonb_build_array('/fallback.svg'),null,2,true);
 perform set_config('armin.fixture_product',pid,true);perform set_config('armin.fixture_brand',brand.id::text,true);perform set_config('armin.fixture_category',cat.id::text,true);perform set_config('armin.fixture_group',g::text,true);
 perform pg_temp.catalog_assert((select product_group_id=g and group_name='Fixture family' and price=100 from public.catalog_showcase where id=pid),'family publicly follows reviewed snapshot');
 perform pg_temp.catalog_expect(format('select public.staff_delete_category(%s)',cat.id),'23503');
 perform pg_temp.catalog_expect(format('select public.staff_delete_brand(%s)',brand.id),'23503');
 before_version:=p.published_snapshot->>'version';
 p:=public.staff_save_listing(jsonb_build_object('id',pid,'category','Colchões','product_group_id',null),jsonb_build_array('/fallback.svg'),p.updated_at,2,false);
 perform pg_temp.catalog_expect(format('select public.staff_delete_category(%s)',cat.id),'23503');
 perform public.staff_save_category(jsonb_build_object('id',cat.id,'name',cat.name||' renamed'));
 perform pg_temp.catalog_assert((select category='Colchões' and published_snapshot->'product'->>'category'=cat.name||' renamed' and published_snapshot->>'version'=before_version from public.products where id=pid),'category rename atomically preserves draft and image version');
 perform pg_temp.catalog_assert((select product_group_id=g from public.catalog_showcase where id=pid),'private family removal does not leak to published revision');
 perform pg_temp.catalog_expect(format('select public.staff_save_listing(%L::jsonb,%L::jsonb,null,0,false)',jsonb_build_object('id',pid||'-copy','name','Copy','brand_id',brand.id,'category','Colchões'),jsonb_build_array('storage://armin-drafts/'||pid||'/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa.webp')),'22023');
 perform pg_temp.catalog_expect('select public.admin_save_store_settings(''{"max_installments":10}'')','42501');
 perform pg_temp.catalog_expect('select public.admin_save_delivery_region(''{"municipality":"Forbidden"}'')','42501');
 perform pg_temp.catalog_expect('select public.admin_catalog_statistics(30)','42501');
 cid:=public.staff_save_collection(jsonb_build_object('title','Fixture custom catalog'),array[pid]);
 select public_token into tok from public.catalog_collections where id=cid;
 perform set_config('armin.fixture_collection',cid::text,true);perform set_config('armin.fixture_token',tok::text,true);
 perform pg_temp.catalog_assert((public.public_catalog_collection(tok::text)->'products'->0->>'id')=pid,'valid token contains public product');
 perform public.staff_save_contact('5551999990001');
 perform pg_temp.catalog_expect(format('select public.staff_save_collection(%L::jsonb,%L::text[])',jsonb_build_object('title','Too many'),array_fill(pid,array[31])),'22023');
end $$;
reset role;
select pg_temp.catalog_claim('b');
set local role authenticated;
select pg_temp.catalog_assert(not exists(select 1 from public.catalog_collections where id=current_setting('armin.fixture_collection')::uuid),'seller cannot enumerate another collection');
select pg_temp.catalog_expect(format('select public.staff_save_collection(%L::jsonb,%L::text[])',jsonb_build_object('id',current_setting('armin.fixture_collection'),'title','Unauthorized'),array[current_setting('armin.fixture_product')]),'42501');
reset role;
set local role anon;
select pg_temp.catalog_assert(jsonb_array_length(public.public_catalog_collection(current_setting('armin.fixture_token'))->'products')=1,'anonymous token works without identity');
select pg_temp.catalog_assert(public.public_catalog_collection('invalid') is null,'invalid token fails closed');
select pg_temp.catalog_expect('select * from public.catalog_events','42501');
select pg_temp.catalog_assert((select max_installments=12 from public.store_settings_public),'explicit public settings available');
reset role;

-- Server-only ingestion: public references, deduplication, bounded persistent limiter.
do $$declare ev uuid:=gen_random_uuid();v_bucket text:='fixture:'||gen_random_uuid();v_ok boolean;begin
 perform pg_temp.catalog_assert(public.consume_catalog_rate_limit(v_bucket,1,60),'first login attempt allowed');
 perform pg_temp.catalog_assert(not public.consume_catalog_rate_limit(v_bucket,1,60),'subsequent attempt blocked persistently');
 update public.catalog_rate_limits set expires_at=clock_timestamp()-interval '1 second' where catalog_rate_limits.bucket=v_bucket;
 perform pg_temp.catalog_assert(public.consume_catalog_rate_limit(v_bucket,1,60),'expired block resets');
 v_ok:=public.record_catalog_event(jsonb_build_object('type','product_view','event_id',ev,'product_id',current_setting('armin.fixture_product')));
 perform pg_temp.catalog_assert(v_ok,'public product event accepted');
 perform pg_temp.catalog_assert(not public.record_catalog_event(jsonb_build_object('type','product_view','event_id',ev,'product_id',current_setting('armin.fixture_product'))),'event UUID deduplicated');
 perform pg_temp.catalog_assert(not public.record_catalog_event(jsonb_build_object('type','product_view','event_id',gen_random_uuid(),'product_id','private-missing-fixture')),'private event references rejected');
 perform pg_temp.catalog_assert(public.record_catalog_event(jsonb_build_object('type','collection_view','event_id',gen_random_uuid(),'collection_token',current_setting('armin.fixture_token'))),'valid collection event');
 perform pg_temp.catalog_assert(public.record_catalog_event(jsonb_build_object('type','whatsapp_contact','event_id',gen_random_uuid(),'seller_id',current_setting('armin.fixture_a'))),'active seller contact event');
 perform pg_temp.catalog_expect('select public.record_catalog_event(''{"type":"product_view","event_id":"not-uuid"}'')','22023');
end $$;
select pg_temp.catalog_claim('admin');
set local role authenticated;
select pg_temp.catalog_assert((public.admin_catalog_statistics(7)->'totals'->>'product_view')::integer>=1,'admin receives aggregate interest');
select pg_temp.catalog_assert(exists(select 1 from public.catalog_collections where id=current_setting('armin.fixture_collection')::uuid),'admin manages all collections');
select pg_temp.catalog_expect(format('select public.admin_manage_staff(%L::uuid,''seller'',false)',current_setting('armin.fixture_admin')),'22023');
select pg_temp.catalog_expect(format('delete from public.staff where user_id=%L::uuid',current_setting('armin.fixture_a')),'42501');
select pg_temp.catalog_assert((public.admin_audit_page('products',null,'brand_create')->>'total')::integer>=1,'commercial label changes appear in audit');
reset role;

-- Remove listing visibility and expire a collection without touching a real listing.
do $$declare pid text:=current_setting('armin.fixture_product');v uuid;begin
 select (published_snapshot->>'version')::uuid into v from public.products where id=pid;
 perform pg_temp.catalog_assert(public.catalog_image_reference(pid,v,0) is not null,'public revision photo remains accessible');
 update public.brands set active=false where id=current_setting('armin.fixture_brand')::bigint;
 perform pg_temp.catalog_assert(public.catalog_image_reference(pid,v,0) is null,'disabled brand also hides its private photo');
 update public.brands set active=true where id=current_setting('armin.fixture_brand')::bigint;
 update public.categories set active=false where name=(select published_snapshot->'product'->>'category' from public.products where id=pid);
 perform pg_temp.catalog_assert(public.catalog_image_reference(pid,v,0) is null,'disabled category also hides its private photo');
 update public.categories set active=true where name=(select published_snapshot->'product'->>'category' from public.products where id=pid);
end $$;
update public.products set listing_state='paused' where id=current_setting('armin.fixture_product');
select pg_temp.catalog_assert(jsonb_array_length(public.public_catalog_collection(current_setting('armin.fixture_token'))->'products')=0,'paused listings disappear from public collections');
select pg_temp.catalog_claim('b');
set local role authenticated;
select pg_temp.catalog_expect(format('select public.staff_deactivate_collection(%L::uuid)',current_setting('armin.fixture_collection')),'42501');
reset role;
select pg_temp.catalog_claim('a');
set local role authenticated;
select pg_temp.catalog_assert(public.staff_deactivate_collection(current_setting('armin.fixture_collection')::uuid)=current_setting('armin.fixture_collection')::uuid,'owner can deactivate a collection with no public products');
select pg_temp.catalog_assert((select count(*)=1 from public.catalog_collection_items where collection_id=current_setting('armin.fixture_collection')::uuid),'deactivation preserves collection history and order');
reset role;
select pg_temp.catalog_claim('admin');
set local role authenticated;
select pg_temp.catalog_assert(public.staff_deactivate_collection(current_setting('armin.fixture_collection')::uuid)=current_setting('armin.fixture_collection')::uuid,'admin can deactivate another owner collection');
reset role;
select pg_temp.catalog_assert(public.public_catalog_collection(current_setting('armin.fixture_token')) is null,'inactive collection hidden');
do $$declare ev uuid:=gen_random_uuid();begin
 insert into public.catalog_events(event_id,event_type,occurred_at) values(ev,'product_view',now()-interval '91 days');
 perform public.cleanup_catalog_events();
 perform pg_temp.catalog_assert(not exists(select 1 from public.catalog_events where event_id=ev),'raw metrics expire after 90 days');
end $$;
rollback;
select 'commercial_catalog_assertions_passed' as result;

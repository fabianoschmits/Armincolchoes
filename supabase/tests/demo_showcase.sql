-- Transactional assertions: all fixtures and changes are rolled back.
begin;
insert into public.products(id,brand_id,name,is_demo,price,stock)
values('validation-public-demo',(select id from public.brands where active order by id limit 1),'Example',true,100,0),
 ('validation-private-draft',(select id from public.brands where active order by id limit 1),'Private draft',false,100,1);
insert into public.product_images(product_id,position,url)
values('validation-public-demo',0,'storage://armin-drafts/validation-public-demo/private.png');
-- Only the explicitly reviewed image is projected, never an unreviewed upload.
update public.products set listing_state='announced',published_snapshot=public.staff_product_state(id)||jsonb_build_object('version',gen_random_uuid(),'images',jsonb_build_array('/fallback.svg'))
 where id='validation-public-demo';
update public.products set name='Unreviewed edit',price=999 where id='validation-public-demo';
set local role anon;
do $$ begin
 if not exists(select 1 from public.catalog_demo where id='validation-public-demo' and name='Example' and price is null and not available and images='["/fallback.svg"]'::jsonb and img='/fallback.svg') then
   raise exception 'Demo projection must hide unreviewed edits, private uploads and out-of-stock prices'; end if;
 if exists(select 1 from public.catalog_demo where id='validation-private-draft') then
   raise exception 'Real drafts must not be public'; end if;
 begin perform stock from public.products limit 1; raise exception 'Private table exposed';
 exception when insufficient_privilege then null; end;
 begin perform stock from public.catalog_demo limit 1; raise exception 'Exact stock exposed';
 exception when undefined_column then null; end;
 if has_table_privilege(current_user,'public.catalog_demo','INSERT') then raise exception 'Insert grant exposed'; end if;
 begin insert into public.catalog_demo(id,name) values('bad','bad'); raise exception 'View writable';
 exception when insufficient_privilege or sqlstate '55000' then null; end;
end $$;
reset role;
update public.products set deleted_at=clock_timestamp(),deletion_reason='Validation rollback' where id='validation-public-demo';
set local role anon;
do $$ begin
 if exists(select 1 from public.catalog_demo where id='validation-public-demo') then raise exception 'Deleted demo visible'; end if;
end $$;
reset role;
rollback;
select 'demo_showcase_assertions_passed' as result;

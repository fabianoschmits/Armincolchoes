begin;
do $$
declare v_brand bigint;v_product text:='workflow-check-'||gen_random_uuid()::text;
begin
 insert into public.brands(name) values('workflow-check-'||gen_random_uuid()::text) returning id into v_brand;
 insert into public.products(id,name,published_snapshot)
 values(v_product,'Workflow fixture',jsonb_build_object('product',jsonb_build_object('brand_id',v_brand)));
 begin
  delete from public.brands where id=v_brand;
  raise exception 'Published-only brand reference was lost';
 exception when foreign_key_violation then null;
 end;
 update public.products set published_snapshot=null,brand_id=v_brand where id=v_product;
 begin
  delete from public.brands where id=v_brand;
  raise exception 'Private product brand reference was lost';
 exception when foreign_key_violation then null;
 end;
 update public.products set brand_id=null where id=v_product;
 delete from public.brands where id=v_brand;
 if exists(select 1 from public.brands where id=v_brand) then raise exception 'Unused brand cannot be deleted';end if;
 if has_function_privilege('anon','public.staff_save_listing(jsonb,jsonb,timestamptz,integer,boolean)','EXECUTE') then raise exception 'Anonymous publication allowed';end if;
 if has_function_privilege('authenticated','public.staff_sync_carousel_highlight(text,integer)','EXECUTE') then raise exception 'Direct carousel sync allowed';end if;
end $$;
rollback;

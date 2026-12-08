-- Product name identifies a stock event; it must not appear as a changed field.
begin;
create or replace function public.staff_stock_audit() returns trigger language plpgsql security definer set search_path='' as $$
declare v_name text;
begin
 select name into v_name from public.products where id=new.product_id;
 perform public.staff_log_product('stock',new.product_id,
 jsonb_build_object('product',jsonb_build_object('name',v_name,'stock',new.previous_stock,'price',new.previous_price)),
 jsonb_build_object('product',jsonb_build_object('name',v_name,'stock',new.new_stock,'price',new.new_price)),
 jsonb_build_object('reason',new.reason,'delta',new.delta));
 return new;
end $$;
commit;

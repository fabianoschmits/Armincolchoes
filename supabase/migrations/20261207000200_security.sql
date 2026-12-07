-- RLS e privilégios mínimos; nenhuma tabela de estoque é pública.
begin;
create function public.is_staff() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.staff s where s.user_id=auth.uid() and s.active);
$$;
revoke all on function public.is_staff() from public,anon,authenticated;
grant execute on function public.is_staff() to authenticated;
alter table public.staff enable row level security;
alter table public.brands enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.stock_movements enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.customer_favorites enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
revoke all on public.staff,public.brands,public.products,public.product_images,public.stock_movements,public.customer_profiles,public.customer_favorites,public.orders,public.order_items from public,anon,authenticated;
grant select on public.staff to authenticated;
create policy staff_self on public.staff for select to authenticated using (user_id=auth.uid());
grant select on public.brands to anon,authenticated;
grant insert,update on public.brands to authenticated;
create policy brands_public_read on public.brands for select to anon,authenticated using (active);
create policy brands_staff_read on public.brands for select to authenticated using (public.is_staff());
create policy brands_staff_insert on public.brands for insert to authenticated with check(public.is_staff());
create policy brands_staff_update on public.brands for update to authenticated using(public.is_staff()) with check(public.is_staff());
grant select on public.products,public.product_images,public.stock_movements to authenticated;
-- A quantidade só muda pela função adjust_stock; não permitir atualização direta de stock.
-- A publicação futura deve ser implementada como operação separada, portanto status também não é editável pelo cliente.
grant insert(id,brand_id,name,category,technology,size,comfort,sku,ean,description,features,materials,density,width_cm,length_cm,height_cm,weight_per_person_kg,color,warranty,price,old_price,minimum_stock,installments,interest_free,featured,offer_start,offer_end,meta_title,meta_description,source_url) on public.products to authenticated;
grant update(brand_id,name,category,technology,size,comfort,sku,ean,description,features,materials,density,width_cm,length_cm,height_cm,weight_per_person_kg,color,warranty,price,old_price,minimum_stock,installments,interest_free,featured,offer_start,offer_end,meta_title,meta_description,source_url) on public.products to authenticated;
create policy products_staff_read on public.products for select to authenticated using(public.is_staff());
create policy products_staff_insert on public.products for insert to authenticated with check(public.is_staff() and status='draft' and stock=0);
create policy products_staff_update on public.products for update to authenticated using(public.is_staff()) with check(public.is_staff());
grant insert,update,delete on public.product_images to authenticated;
grant usage,select on sequence public.brands_id_seq,public.product_images_id_seq to authenticated;
create policy images_staff on public.product_images for all to authenticated using(public.is_staff()) with check(public.is_staff());
create policy movements_staff_read on public.stock_movements for select to authenticated using(public.is_staff());
grant select,insert,update on public.customer_profiles to authenticated;
create policy profiles_self_read on public.customer_profiles for select to authenticated using(user_id=auth.uid());
create policy profiles_self_insert on public.customer_profiles for insert to authenticated with check(user_id=auth.uid());
create policy profiles_self_update on public.customer_profiles for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert,delete on public.customer_favorites to authenticated;
create policy favorites_self_read on public.customer_favorites for select to authenticated using(user_id=auth.uid());
create policy favorites_self_delete on public.customer_favorites for delete to authenticated using(user_id=auth.uid());
-- A checagem da publicação usa uma função restrita porque o consumidor não lê a tabela products.
create function public.is_catalog_product(p_id text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.products p where p.id=p_id and p.status='published' and not p.is_demo);
$$;
revoke all on function public.is_catalog_product(text) from public,anon,authenticated;
grant execute on function public.is_catalog_product(text) to authenticated;
create policy favorites_self_insert on public.customer_favorites for insert to authenticated with check(user_id=auth.uid() and public.is_catalog_product(product_id));
grant select on public.orders,public.order_items to authenticated;
create policy orders_customer_read on public.orders for select to authenticated using(customer_id=auth.uid() or public.is_staff());
create policy order_items_customer_read on public.order_items for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id and (o.customer_id=auth.uid() or public.is_staff())));
-- Checkout não está liberado; somente backend confiável poderá criar pedidos e confirmar pagamentos.
-- View explicitamente projetada, executada como proprietário; não expõe stock, SKU interno ou dados de rascunhos.
create view public.catalog_public with (security_invoker=false, security_barrier=true) as
select p.id,p.name,b.name as brand,p.category as cat,p.technology as type,p.size,p.comfort,p.description,p.features,p.materials,p.density,
 p.width_cm,p.length_cm,p.height_cm,p.weight_per_person_kg,p.color,p.warranty,
 (p.stock>0 and p.price is not null) as available,
 case when p.stock>0 then p.price end as price,
 case when p.stock>0 and p.old_price>p.price and (p.offer_start is null or p.offer_start<=now()) and (p.offer_end is null or p.offer_end>now()) then p.old_price end as old,
 p.installments,p.interest_free,p.featured,p.meta_title,p.meta_description,
 coalesce((select jsonb_agg(i.url order by i.position) from public.product_images i where i.product_id=p.id),'[]'::jsonb) as images,
 (select i.url from public.product_images i where i.product_id=p.id order by i.position limit 1) as img
from public.products p join public.brands b on b.id=p.brand_id
where p.status='published' and not p.is_demo and b.active;
revoke all on public.catalog_public from public,anon,authenticated;
grant select on public.catalog_public to anon,authenticated;
commit;

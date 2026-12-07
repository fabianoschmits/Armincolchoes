-- Consultas de leitura para validar após aplicar as migrations em banco dedicado.
select count(*) as demo_products from public.products where is_demo and status='draft';
select count(*) as demo_out_of_stock from public.products where is_demo and stock=0;
select count(*) as brands from public.brands;
select count(*) as catalog_published from public.catalog_public;
select table_name, privilege_type, grantee from information_schema.table_privileges
where table_schema='public' and table_name in ('products','stock_movements','catalog_public') and grantee in ('anon','authenticated')
order by table_name,grantee,privilege_type;
select schemaname,tablename,rowsecurity from pg_tables where schemaname='public' and tablename in ('staff','products','brands','product_images','stock_movements','orders','order_items','customer_profiles','customer_favorites');
-- Esperado em banco vazio: 64 rascunhos, 6 sem estoque, 7 marcas, 0 publicados.
-- Testes com JWT real de anon, cliente e vendedor devem ser executados em ambiente de testes antes de integração.

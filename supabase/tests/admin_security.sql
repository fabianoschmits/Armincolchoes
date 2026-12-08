-- Executar como postgres: psql ... -v admin_uuid=UUID_DO_ADMIN -f este_arquivo
-- admin_uuid e opcional: sem ele, o admin tambem e fixture com rollback.
-- Testa grants/RLS reais com claims simuladas; login/JWT HTTP e teste separado.
\set ON_ERROR_STOP on
begin;
\if :{?admin_uuid}
select set_config('armin.test_admin_uuid', :'admin_uuid', true) as test_admin_setting \gset
\endif

create temporary table armin_demo_before as
select id,status,is_demo,stock,price,updated_at from public.products where is_demo;

create function pg_temp.assert_true(p_condition boolean,p_label text)
returns void language plpgsql as $$
begin
  if p_condition is distinct from true then
    raise exception 'ASSERT: %',p_label;
  end if;
end;
$$;

create function pg_temp.expect_state(p_sql text,p_expected text)
returns void language plpgsql as $$
declare v_state text;
begin
  begin execute p_sql;
  exception when others then get stacked diagnostics v_state=returned_sqlstate;
  end;
  if v_state is distinct from p_expected then
    raise exception 'Esperado SQLSTATE %, recebido %',p_expected,coalesce(v_state,'sucesso');
  end if;
end;
$$;

create function pg_temp.claim_user(p_id uuid)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',coalesce(p_id::text,''),true);
  perform set_config('request.jwt.claim.role',case when p_id is null then 'anon' else 'authenticated' end,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',p_id,'role',case when p_id is null then 'anon' else 'authenticated' end)::text,true);
end;
$$;

do $$ declare v_schema text; begin
  select nspname into v_schema from pg_namespace where oid=pg_my_temp_schema();
  execute format('grant usage on schema %I to anon,authenticated',v_schema);
end; $$;
grant execute on function pg_temp.assert_true(boolean,text),pg_temp.expect_state(text,text),pg_temp.claim_user(uuid) to anon,authenticated;

-- RED no baseline: as antigas concessoes por coluna ainda permitem writes.
select pg_temp.assert_true(not has_column_privilege('authenticated','public.products','name','UPDATE'),'anuncio nao aceita UPDATE direto');
select pg_temp.assert_true(not has_column_privilege('authenticated','public.products','id','INSERT'),'anuncio nao aceita INSERT direto');
select pg_temp.assert_true(not has_table_privilege('authenticated','public.product_images','DELETE'),'fotos somente pela RPC atomica');
select pg_temp.assert_true(not has_table_privilege('authenticated','public.products','DELETE'),'sem exclusao fisica');
select pg_temp.assert_true(not has_function_privilege('anon','public.admin_save_product(jsonb,jsonb,timestamp with time zone)','EXECUTE'),'anon sem RPC save');

do $$
declare
  v_admin uuid := nullif(current_setting('armin.test_admin_uuid',true),'')::uuid;
  v_seller uuid := gen_random_uuid();
  v_customer uuid := gen_random_uuid();
  v_inactive uuid := gen_random_uuid();
  v_p1 text := 'draft-'||gen_random_uuid()::text;
  v_p2 text := 'draft-'||gen_random_uuid()::text;
begin
  if v_admin is null then
    v_admin:=gen_random_uuid();
    insert into auth.users(id,email) values(v_admin,'admin-'||v_admin::text||'@armin-test.invalid');
    insert into public.staff(user_id,role) values(v_admin,'admin');
  elsif not exists(select 1 from public.staff where user_id=v_admin and active and role='admin') then
    raise exception 'admin_uuid precisa apontar para admin ativo existente';
  end if;
  insert into auth.users(id,email) values
    (v_seller,'seller-'||v_seller::text||'@armin-test.invalid'),
    (v_customer,'customer-'||v_customer::text||'@armin-test.invalid'),
    (v_inactive,'inactive-'||v_inactive::text||'@armin-test.invalid');
  insert into public.staff(user_id,role,active) values(v_seller,'seller',true),(v_inactive,'admin',false);
  insert into public.products(id,name,price,stock) values(v_p1,'Produto de teste',100,2),(v_p2,'Segundo teste',120,0);
  perform set_config('armin.test_admin',v_admin::text,true);
  perform set_config('armin.test_seller',v_seller::text,true);
  perform set_config('armin.test_customer',v_customer::text,true);
  perform set_config('armin.test_inactive',v_inactive::text,true);
  perform set_config('armin.test_p1',v_p1,true);
  perform set_config('armin.test_p2',v_p2,true);
  perform set_config('armin.test_new','draft-'||gen_random_uuid()::text,true);
  perform set_config('armin.test_original_at',(select updated_at::text from public.products where id=v_p1),true);
end;
$$;

set local role anon;
select pg_temp.claim_user(null);
select pg_temp.expect_state('select * from public.products','42501');
select pg_temp.expect_state('select * from public.staff','42501');
select pg_temp.expect_state('select * from public.stock_movements','42501');
select pg_temp.expect_state('select public.admin_soft_delete_products(array[''x''])','42501');
select pg_temp.assert_true((select count(*) from public.catalog_public)=0,'demos nao sao catalogo publico');
reset role;

set local role authenticated;
select pg_temp.claim_user(current_setting('armin.test_customer')::uuid);
select pg_temp.assert_true((select count(*) from public.products)=0,'cliente nao le anuncios internos');
select pg_temp.assert_true((select count(*) from public.product_images)=0,'cliente nao le fotos internas');
select pg_temp.expect_state('insert into public.staff(user_id,role) values(auth.uid(),''admin'')','42501');
select pg_temp.expect_state('select public.admin_save_product(''{}'',''[]'',null)','42501');
select pg_temp.expect_state('select public.admin_soft_delete_products(array[current_setting(''armin.test_p1'')])','42501');
select pg_temp.expect_state('select public.admin_restore_products(array[current_setting(''armin.test_p1'')])','42501');
select pg_temp.expect_state('select public.adjust_stock(current_setting(''armin.test_p1''),1,''teste'',100)','42501');
select pg_temp.expect_state('update public.products set name=''invasao''','42501');
select pg_temp.expect_state('insert into public.customer_favorites(user_id,product_id) values(auth.uid(),current_setting(''armin.test_p1''))','42501');
select pg_temp.expect_state('insert into storage.objects(bucket_id,name) values(''armin-drafts'',current_setting(''armin.test_p1'')||''/11111111-1111-4111-8111-111111111111.jpg'')','42501');
reset role;

set local role authenticated;
select pg_temp.claim_user(current_setting('armin.test_seller')::uuid);
select pg_temp.assert_true((select count(*) from public.products where id=current_setting('armin.test_p1'))=1,'seller le produto ativo');
select set_config('armin.test_seller_product',current_setting('armin.test_p1')||'-seller',true);
select public.admin_save_product(jsonb_build_object('id',current_setting('armin.test_seller_product'),'name','Seller product','price',100),'[]',null);
select public.admin_save_product(jsonb_build_object('id',current_setting('armin.test_seller_product'),'name','Seller edited','price',110),'[]',(select updated_at from public.products where id=current_setting('armin.test_seller_product')));
select pg_temp.assert_true((select name from public.products where id=current_setting('armin.test_seller_product'))='Seller edited','seller edita anuncio');
select public.admin_soft_delete_products(array[current_setting('armin.test_seller_product')]);
select public.staff_transition_listings((select jsonb_build_array(jsonb_build_object('id',id,'updatedAt',updated_at)) from public.products where id=current_setting('armin.test_seller_product')),'restore');
select pg_temp.expect_state('select public.admin_manage_staff(auth.uid(),''admin'',true)','42501');
select pg_temp.expect_state('select public.admin_list_staff()','42501');
select pg_temp.expect_state('update public.products set name=''invasao''','42501');
insert into public.brands(name) values('Marca seller de teste');
insert into storage.objects(bucket_id,name) values('armin-drafts',current_setting('armin.test_seller_product')||'/11111111-1111-4111-8111-111111111111.jpg');
select pg_temp.assert_true((select new_stock from public.adjust_stock(current_setting('armin.test_p1'),-1,'Retirada teste'))=1,'seller movimenta pela RPC');
select pg_temp.expect_state('select public.adjust_stock(current_setting(''armin.test_p1''),-2,''negativo'')','22023');
select pg_temp.expect_state('select public.adjust_stock(current_setting(''armin.test_p2''),1,''reposicao sem preco'')','22023');
select pg_temp.assert_true((select new_stock from public.adjust_stock(current_setting('armin.test_p2'),1,'Reposicao teste',125))=1,'reposicao exige preco');
reset role;

set local role authenticated;
select pg_temp.claim_user(current_setting('armin.test_inactive')::uuid);
select pg_temp.assert_true((select count(*) from public.products)=0,'staff inativo nao le gestao');
select pg_temp.expect_state('select public.admin_save_product(''{}'',''[]'',null)','42501');
select pg_temp.expect_state('select public.adjust_stock(current_setting(''armin.test_p1''),1,''inativo'',100)','42501');
reset role;

set local role authenticated;
select pg_temp.claim_user(current_setting('armin.test_admin')::uuid);
select pg_temp.assert_true(exists(select 1 from public.admin_list_staff() where user_id=auth.uid()),'admin lista equipe');
select public.admin_manage_staff(current_setting('armin.test_customer')::uuid,'seller',true);
select public.admin_manage_staff(current_setting('armin.test_customer')::uuid,'admin',true);
select pg_temp.claim_user(current_setting('armin.test_customer')::uuid);
select pg_temp.assert_true(public.is_admin(),'promocao concede papel real');
select pg_temp.expect_state('select public.admin_manage_staff(auth.uid(),''seller'',true)','22023');
select pg_temp.expect_state('select public.admin_manage_staff(auth.uid(),''admin'',false)','22023');
select pg_temp.claim_user(current_setting('armin.test_admin')::uuid);
select public.admin_manage_staff(current_setting('armin.test_customer')::uuid,'seller',false);
select pg_temp.claim_user(current_setting('armin.test_customer')::uuid);
select pg_temp.expect_state('select public.admin_list_staff()','42501');
select pg_temp.claim_user(current_setting('armin.test_admin')::uuid);
select pg_temp.assert_true(public.is_admin(),'admin reconhecido pelo banco');
select pg_temp.expect_state('update public.products set name=''direto''','42501');
select pg_temp.expect_state('insert into public.product_images(product_id,position,url) values(current_setting(''armin.test_p1''),0,''/fallback.svg'')','42501');
select pg_temp.expect_state('select public.admin_save_product(jsonb_build_object(''id'',current_setting(''armin.test_p1''),''stock'',7),''[]'',now())','22023');
select pg_temp.expect_state('select public.admin_save_product(jsonb_build_object(''id'',current_setting(''armin.test_p1''),''status'',''published''),''[]'',now())','22023');
select pg_temp.expect_state('select public.admin_save_product(jsonb_build_object(''id'',current_setting(''armin.test_p1''),''is_demo'',false),''[]'',now())','22023');
select pg_temp.expect_state('select public.admin_save_product(''{"unknown":1}'',''[]'',null)','22023');
select pg_temp.expect_state('select public.admin_save_product(jsonb_build_object(''id'',current_setting(''armin.test_p1''),''name'',''sem versao''),''[]'',null)','40001');

do $$ declare v_row public.products; begin
  select * into v_row from public.admin_save_product(
    jsonb_build_object('id',current_setting('armin.test_p1'),'name','Edicao persistida','price',110),
    '["/fallback.svg"]',
    (select updated_at from public.products where id=current_setting('armin.test_p1'))
  );
  perform pg_temp.assert_true(v_row.name='Edicao persistida' and v_row.stock=1,'save conserva estoque e edita metadados');
  perform set_config('armin.test_saved_at',v_row.updated_at::text,true);
end; $$;
select pg_temp.assert_true((select count(*) from public.product_images where product_id=current_setting('armin.test_p1'))=1,'fotos gravadas com produto');
select pg_temp.expect_state('select public.admin_save_product(jsonb_build_object(''id'',current_setting(''armin.test_p1''),''name'',''stale''),''[]'',current_setting(''armin.test_original_at'')::timestamptz)','40001');
select pg_temp.expect_state('select public.admin_save_product(jsonb_build_object(''id'',current_setting(''armin.test_p1''),''name'',''nao persistir''),''["https://example.com/storage/v1/object/sign/armin-drafts/x?token=x"]'',current_setting(''armin.test_saved_at'')::timestamptz)','22023');
select pg_temp.assert_true((select name from public.products where id=current_setting('armin.test_p1'))='Edicao persistida','foto invalida nao altera produto');
select pg_temp.assert_true((select count(*) from public.product_images where product_id=current_setting('armin.test_p1'))=1,'foto invalida nao apaga fotos');
select pg_temp.expect_state('select public.admin_save_product(''{"name":"excesso"}'',''["/fallback.svg","/fallback.svg","/fallback.svg","/fallback.svg","/fallback.svg","/fallback.svg","/fallback.svg"]'',null)','22023');

do $$ declare v_row public.products; begin
  select * into v_row from public.admin_save_product(
    jsonb_build_object('id',current_setting('armin.test_new'),'name','Novo rascunho','price',150),
    jsonb_build_array('storage://armin-drafts/'||current_setting('armin.test_new')||'/22222222-2222-4222-8222-222222222222.webp'),null
  );
  perform pg_temp.assert_true(v_row.status='draft' and not v_row.is_demo and v_row.stock=0,'novos produtos seguros por default');
end; $$;
insert into storage.objects(bucket_id,name)
values('armin-drafts',current_setting('armin.test_new')||'/22222222-2222-4222-8222-222222222222.webp');
select pg_temp.expect_state('insert into storage.objects(bucket_id,name) values(''armin-products'',current_setting(''armin.test_new'')||''/33333333-3333-4333-8333-333333333333.jpg'')','42501');
select pg_temp.expect_state('insert into storage.objects(bucket_id,name) values(''armin-drafts'',''inexistente/33333333-3333-4333-8333-333333333333.jpg'')','42501');

select pg_temp.expect_state('select public.admin_soft_delete_products(array[]::text[])','22023');
select pg_temp.expect_state('select public.admin_soft_delete_products(array_fill(current_setting(''armin.test_p1''),array[201]))','22023');
select pg_temp.expect_state('select public.admin_soft_delete_products(array[current_setting(''armin.test_p1''),''inexistente''])','22023');
select pg_temp.assert_true((select count(*) from public.products where id=current_setting('armin.test_p1'))=1,'lote invalido nao exclui parcialmente');
select pg_temp.assert_true((select count(*) from public.admin_soft_delete_products(array[current_setting('armin.test_p1'),current_setting('armin.test_p1')],'Teste reversivel'))=1,'lote deduplicado retorna uma exclusao');
select pg_temp.assert_true((select count(*) from public.products where id=current_setting('armin.test_p1') and deleted_at is not null)=1,'excluido visivel somente na lixeira da equipe');
select pg_temp.assert_true((select count(*) from public.product_images where product_id=current_setting('armin.test_p1'))=1,'fotos preservadas para consulta na lixeira');
select pg_temp.expect_state('select public.adjust_stock(current_setting(''armin.test_p1''),1,''excluido'',100)','22023');
select pg_temp.expect_state('select public.admin_restore_products(array[current_setting(''armin.test_p1'')])','42501');
select public.staff_transition_listings((select jsonb_build_array(jsonb_build_object('id',id,'updatedAt',updated_at)) from public.products where id=current_setting('armin.test_p1')),'restore');
select pg_temp.assert_true((select count(*) from public.products where id=current_setting('armin.test_p1'))=1,'restaurado visivel');
select pg_temp.assert_true((select count(*) from public.product_images where product_id=current_setting('armin.test_p1'))=1,'restauracao preserva fotos');
reset role;

select pg_temp.assert_true((select count(*) from public.stock_movements where product_id in(current_setting('armin.test_p1'),current_setting('armin.test_p2')))=2,'apenas movimentos validos registrados');
select pg_temp.assert_true(not exists(
  (select id,status,is_demo,stock,price,updated_at from public.products where is_demo)
  except
  (select id,status,is_demo,stock,price,updated_at from armin_demo_before)
),'demos originais intactos');
select pg_temp.assert_true(not exists(select 1 from public.products where is_demo and status='published'),'nenhum demo publicado');
select 'PASS: grants, papeis, save, CAS, fotos, estoque, lote atomico e restauracao' as resultado;
rollback;

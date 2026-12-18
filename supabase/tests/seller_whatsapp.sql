-- Run in a transaction and roll back all fixtures.
begin;
do $$
begin
 if has_table_privilege('anon','public.staff_contacts','SELECT') then raise exception 'anonymous private contact access';end if;
 if has_table_privilege('authenticated','public.staff_contacts','INSERT') then raise exception 'direct contact writes';end if;
 if has_table_privilege('anon','public.staff_contact_audit','SELECT') then raise exception 'anonymous audit access';end if;
 if has_function_privilege('anon','public.staff_save_contact(text,uuid)','EXECUTE') then raise exception 'anonymous writes';end if;
 if has_function_privilege('anon','public.seller_directory()','EXECUTE') then raise exception 'anonymous directory access';end if;
 if has_function_privilege('anon','public.seller_directory_server()','EXECUTE') then raise exception 'anonymous server directory access';end if;
 if not has_function_privilege('service_role','public.seller_directory_server()','EXECUTE') then raise exception 'server directory unavailable';end if;
end $$;
insert into auth.users(id,email,raw_user_meta_data) values
 ('b8972dc7-2e86-447c-b71d-a94e7ded3031','whatsapp-fixture-a@example.invalid','{"full_name":"Contato A"}'),
 ('b8972dc7-2e86-447c-b71d-a94e7ded3032','whatsapp-fixture-b@example.invalid','{"full_name":"Contato B"}');
insert into public.staff(user_id,role,active,sales_contact) values
 ('b8972dc7-2e86-447c-b71d-a94e7ded3031','seller',true,true),
 ('b8972dc7-2e86-447c-b71d-a94e7ded3032','seller',false,true);
select set_config('request.jwt.claims','{"sub":"b8972dc7-2e86-447c-b71d-a94e7ded3031","role":"authenticated"}',true);
set local role authenticated;
select public.staff_save_contact('5551999991234');
do $$ begin
 if(select count(*) from public.staff_contacts)<>1 then raise exception 'own contact unreadable';end if;
 begin perform public.staff_save_contact('5551999991234','b8972dc7-2e86-447c-b71d-a94e7ded3032');raise exception 'seller edited another contact';
 exception when insufficient_privilege then null;end;
 begin perform public.staff_save_contact('123');raise exception 'invalid phone accepted';
 exception when invalid_parameter_value then null;end;
 if(select count(*) from public.staff_contact_audit)<>0 then raise exception 'seller read audit';end if;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"3801ea12-b199-4879-bd99-db9b5a371210","role":"authenticated"}',true);
set local role authenticated;
select public.staff_save_contact('5551999991234','b8972dc7-2e86-447c-b71d-a94e7ded3032');
do $$ begin
 if not exists(select 1 from public.staff_contact_audit where subject_id='b8972dc7-2e86-447c-b71d-a94e7ded3031') then raise exception 'contact audit missing';end if;
end $$;
reset role;
-- Promocao a admin nao tira o contato de venda marcado.
update public.staff set role='admin' where user_id='b8972dc7-2e86-447c-b71d-a94e7ded3031';
select count(*) from public.seller_directory_server();
do $$ begin
 if not exists(select 1 from public.seller_directory_server() where id='b8972dc7-2e86-447c-b71d-a94e7ded3031') then raise exception 'admin sales contact missing';end if;
 if exists(select 1 from public.seller_directory_server() where id='b8972dc7-2e86-447c-b71d-a94e7ded3032') then raise exception 'inactive contact exposed';end if;
end $$;
reset role;
select set_config('request.jwt.claims','{}',true);
-- Every write must authenticate, including calls made as the function owner.
do $$ begin
 begin perform public.staff_save_contact('5551999991234',null);raise exception 'unauthenticated write accepted';
 exception when insufficient_privilege then null;end;
end $$;
rollback;

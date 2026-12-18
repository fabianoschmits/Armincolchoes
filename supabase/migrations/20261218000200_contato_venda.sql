-- Contato de venda independente do papel da conta.
-- Claudia Fischer virou administradora, mas continua vendedora da loja e
-- precisa aparecer para os clientes no checkout. Fabiano e administrador
-- e nao aparece. Antes o diretorio so listava role='seller', entao nenhum
-- dos dois aparecia e a lista de contatos ficava vazia.
begin;

alter table public.staff
  add column if not exists sales_contact boolean not null default false;

-- Vendedores ativos ja eram contatos de venda; Claudia tambem.
update public.staff set sales_contact = true
 where active and role = 'seller';
update public.staff s set sales_contact = true
  from auth.users u
 where u.id = s.user_id
   and btrim(u.raw_user_meta_data->>'full_name') = 'Claudia Fischer';

-- Diretorio de contatos do checkout: quem esta marcado, ativo e com WhatsApp.
create or replace function public.seller_directory()
returns table(id uuid, name text, phone text)
language sql stable security definer set search_path='' as $$
  select s.user_id,
    coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), 'Equipe Eletro Armin'),
    c.phone
  from public.staff s
  join public.staff_contacts c on c.user_id = s.user_id
  join auth.users u on u.id = s.user_id
  where s.active and s.sales_contact
  order by s.created_at, s.user_id;
$$;
revoke all on function public.seller_directory() from public, anon, authenticated;

create or replace function public.seller_directory_server()
returns table(id uuid, name text, phone text)
language sql stable security definer set search_path='' as $$
  select s.user_id,
    coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), 'Equipe Eletro Armin'),
    c.phone
  from public.staff s
  join public.staff_contacts c on c.user_id = s.user_id
  join auth.users u on u.id = s.user_id
  where s.active and s.sales_contact
  order by s.created_at, s.user_id;
$$;
revoke all on function public.seller_directory_server() from public, anon, authenticated;
grant execute on function public.seller_directory_server() to service_role;

-- Lista da equipe passa a mostrar a marcacao.
drop function if exists public.admin_list_staff();
create function public.admin_list_staff()
returns table(user_id uuid, role text, active boolean, email text, full_name text, sales_contact boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
 return query select s.user_id,s.role,s.active,u.email::text,
   coalesce(u.raw_user_meta_data->>'full_name',''),s.sales_contact
 from public.staff s join auth.users u on u.id=s.user_id order by s.created_at;
end; $$;
revoke all on function public.admin_list_staff() from public, anon;
grant execute on function public.admin_list_staff() to authenticated;

-- Salvar papel/ativo aceita a marcacao; sem o parametro, preserva a atual
-- (conta nova de vendedor nasce marcada, de administrador nao).
drop function if exists public.admin_manage_staff_contact(uuid, text, boolean, text);
drop function if exists public.admin_manage_staff(uuid, text, boolean);
create function public.admin_manage_staff(p_user_id uuid, p_role text, p_active boolean, p_sales_contact boolean default null)
returns setof public.staff
language plpgsql security definer set search_path='' as $$
declare v_before public.staff%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(831093,1);
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 if p_user_id is null or p_role is null or p_role not in('admin','seller') or p_active is null or not exists(select 1 from auth.users where id=p_user_id) then
  raise exception 'Dados invalidos' using errcode='22023';end if;
 if p_user_id=auth.uid() and(p_role<>'admin' or not p_active) then raise exception 'Nao remova seu proprio acesso administrativo' using errcode='22023';end if;
 select * into v_before from public.staff where user_id=p_user_id for update;
 if v_before.active and v_before.role='admin' and(not p_active or p_role<>'admin')
  and not exists(select 1 from public.staff where active and role='admin' and user_id<>p_user_id) then
  raise exception 'Mantenha pelo menos um administrador ativo' using errcode='22023';end if;
 insert into public.staff(user_id,role,active,sales_contact)
  values(p_user_id,p_role,p_active,coalesce(p_sales_contact,p_role='seller'))
  on conflict(user_id) do update set role=excluded.role,active=excluded.active,
    sales_contact=coalesce(p_sales_contact,public.staff.sales_contact);
 insert into public.staff_audit(actor_id,subject_id,previous_role,new_role,previous_active,new_active)
  values(auth.uid(),p_user_id,v_before.role,p_role,v_before.active,p_active);
 return query select * from public.staff where user_id=p_user_id;
end $$;
revoke all on function public.admin_manage_staff(uuid, text, boolean, boolean) from public, anon;
grant execute on function public.admin_manage_staff(uuid, text, boolean, boolean) to authenticated;

create function public.admin_manage_staff_contact(p_user_id uuid, p_role text, p_active boolean, p_phone text, p_sales_contact boolean default null)
returns setof public.staff
language plpgsql security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 perform public.admin_manage_staff(p_user_id,p_role,p_active,p_sales_contact);
 perform public.staff_save_contact(p_phone,p_user_id);
 return query select * from public.staff where user_id=p_user_id;
end $$;
revoke all on function public.admin_manage_staff_contact(uuid, text, boolean, text, boolean) from public, anon;
grant execute on function public.admin_manage_staff_contact(uuid, text, boolean, text, boolean) to authenticated;

commit;

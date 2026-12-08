-- Commercial contact only; staff credentials and private identity never enter the public directory.
begin;
create table public.staff_contacts(
 user_id uuid primary key references public.staff(user_id) on delete cascade,
 phone text not null check(phone ~ '^55[1-9][1-9]([2-5][0-9]{7}|9[0-9]{8})$'),
 updated_at timestamptz not null default clock_timestamp()
);
alter table public.staff_contacts enable row level security;
revoke all on public.staff_contacts from public,anon,authenticated;
grant select on public.staff_contacts to authenticated;
create policy staff_contacts_read on public.staff_contacts for select to authenticated
 using(public.is_staff() and(user_id=auth.uid() or public.is_admin()));

create table public.staff_contact_audit(
 id bigint generated always as identity primary key,
 actor_id uuid references auth.users(id) on delete set null,
 subject_id uuid references auth.users(id) on delete set null,
 previous_phone text,new_phone text not null,occurred_at timestamptz not null default clock_timestamp()
);
alter table public.staff_contact_audit enable row level security;
revoke all on public.staff_contact_audit from public,anon,authenticated;
grant select on public.staff_contact_audit to authenticated;
create policy staff_contact_audit_admin on public.staff_contact_audit for select to authenticated using(public.is_admin());

create function public.staff_save_contact(p_phone text,p_user_id uuid default null)
returns text language plpgsql security definer set search_path='' as $$
declare v_id uuid:=coalesce(p_user_id,auth.uid());v_before text;
begin
 if not public.is_staff() or(v_id<>auth.uid() and not public.is_admin()) then raise exception 'Acesso negado' using errcode='42501';end if;
 if p_phone is null or p_phone !~ '^55[1-9][1-9]([2-5][0-9]{7}|9[0-9]{8})$'
 or not exists(select 1 from public.staff where user_id=v_id)
 then raise exception 'WhatsApp invalido' using errcode='22023';end if;
 perform 1 from public.staff where user_id=v_id for update;
 select phone into v_before from public.staff_contacts where user_id=v_id;
 insert into public.staff_contacts(user_id,phone) values(v_id,p_phone)
 on conflict(user_id) do update set phone=excluded.phone,updated_at=clock_timestamp();
 if v_before is distinct from p_phone then
 insert into public.staff_contact_audit(actor_id,subject_id,previous_phone,new_phone) values(auth.uid(),v_id,v_before,p_phone);
 end if;
 return p_phone;
end $$;
revoke all on function public.staff_save_contact(text,uuid) from public,anon,authenticated;
grant execute on function public.staff_save_contact(text,uuid) to authenticated;

create function public.admin_manage_staff_contact(p_user_id uuid,p_role text,p_active boolean,p_phone text)
returns setof public.staff language plpgsql security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 perform public.admin_manage_staff(p_user_id,p_role,p_active);
 perform public.staff_save_contact(p_phone,p_user_id);
 return query select * from public.staff where user_id=p_user_id;
end $$;
revoke all on function public.admin_manage_staff_contact(uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function public.admin_manage_staff_contact(uuid,text,boolean,text) to authenticated;

create function public.seller_directory()
returns table(id uuid,name text,phone text) language sql stable security definer set search_path='' as $$
 select s.user_id,coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'),''),'Equipe Eletro Armin'),c.phone
 from public.staff s join public.staff_contacts c on c.user_id=s.user_id join auth.users u on u.id=s.user_id
 where s.active order by s.created_at,s.user_id;
$$;
revoke all on function public.seller_directory() from public,anon,authenticated;
grant execute on function public.seller_directory() to anon,authenticated;
commit;

-- Exclude admin accounts from the public seller_directory used in customer checkout.
begin;
create or replace function public.seller_directory()
returns table(id uuid, name text, phone text)
language sql stable security definer set search_path='' as $$
  select s.user_id,
    coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), 'Equipe Eletro Armin'),
    c.phone
  from public.staff s
  join public.staff_contacts c on c.user_id = s.user_id
  join auth.users u on u.id = s.user_id
  where s.active and s.role = 'seller'
  order by s.created_at, s.user_id;
$$;
revoke all on function public.seller_directory() from public, anon, authenticated;
grant execute on function public.seller_directory() to anon, authenticated;
commit;

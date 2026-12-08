begin;

-- Allow authenticated staff to delete brands
grant delete on public.brands to authenticated;

drop policy if exists brands_staff_delete on public.brands;
create policy brands_staff_delete
on public.brands
for delete
to authenticated
using (public.is_staff());

-- Categories table for product classification
create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.categories enable row level security;

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

drop policy if exists categories_public_read on public.categories;
create policy categories_public_read
on public.categories
for select
to anon, authenticated
using (active);

drop policy if exists categories_staff_read on public.categories;
create policy categories_staff_read
on public.categories
for select
to authenticated
using (public.is_staff());

drop policy if exists categories_staff_insert on public.categories;
create policy categories_staff_insert
on public.categories
for insert
to authenticated
with check (public.is_staff());

drop policy if exists categories_staff_update on public.categories;
create policy categories_staff_update
on public.categories
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists categories_staff_delete on public.categories;
create policy categories_staff_delete
on public.categories
for delete
to authenticated
using (public.is_staff());

insert into public.categories (name, description)
values
  ('Colchões', 'Colchões de molas ensacadas, espuma e híbridos.'),
  ('Camas box', 'Conjuntos box completos e camas box conjugadas.'),
  ('Bases', 'Bases box tradicionais, baú e sommiers.'),
  ('Acessórios', 'Travesseiros, protetores e complementos.')
on conflict (name) do nothing;

commit;

-- Eletro Armin: estrutura inicial. Execute em projeto Supabase dedicado.
-- Não ativa o checkout real. Valores e quantidades do seed são demonstrativos.
begin;
create table public.staff (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null check (role in ('admin','seller')),
 active boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.brands (
 id bigint generated always as identity primary key,
 name text not null unique,
 website text, logo_url text,
 active boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.products (
 id text primary key default gen_random_uuid()::text,
 brand_id bigint references public.brands(id),
 name text not null default '',
 category text not null default 'Colchões',
 technology text, size text, comfort text,
 sku text unique, ean text,
 description text, features text, materials text, density text,
 width_cm numeric check (width_cm > 0), length_cm numeric check (length_cm > 0),
 height_cm numeric check (height_cm > 0), weight_per_person_kg numeric check (weight_per_person_kg > 0),
 color text, warranty text,
 price numeric(12,2) check (price > 0),
 old_price numeric(12,2) check (old_price is null or (price is not null and old_price > price)),
 stock integer not null default 0 check (stock >= 0),
 minimum_stock integer not null default 1 check (minimum_stock >= 0),
 installments integer not null default 10 check (installments between 1 and 24),
 interest_free boolean not null default true,
 featured boolean not null default false,
 offer_start timestamptz, offer_end timestamptz,
 meta_title text, meta_description text, source_url text,
 status text not null default 'draft' check (status in ('draft','published','archived')),
 is_demo boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check (stock = 0 or price is not null),
 check (offer_end is null or offer_start is null or offer_end > offer_start),
 check (status <> 'published' or (length(btrim(name)) > 0 and brand_id is not null and not is_demo))
);
create table public.product_images (
 id bigint generated always as identity primary key,
 product_id text not null references public.products(id) on delete cascade,
 position integer not null check (position between 0 and 99),
 url text not null,
 alt_text text,
 created_at timestamptz not null default now(),
 unique(product_id, position)
);
create table public.stock_movements (
 id bigint generated always as identity primary key,
 product_id text not null references public.products(id) on delete restrict,
 actor_id uuid references auth.users(id) on delete set null,
 delta integer not null check (delta <> 0),
 previous_stock integer not null check (previous_stock >= 0),
 new_stock integer not null check (new_stock >= 0),
 previous_price numeric(12,2), new_price numeric(12,2),
 reason text not null,
 created_at timestamptz not null default now(),
 check (new_stock = previous_stock + delta)
);
create table public.customer_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 full_name text, phone text, created_at timestamptz not null default now()
);
create table public.customer_favorites (
 user_id uuid not null references auth.users(id) on delete cascade,
 product_id text not null references public.products(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id, product_id)
);
create table public.orders (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid references auth.users(id) on delete set null,
 status text not null default 'draft' check (status in ('draft','pending','paid','fulfilled','cancelled')),
 payment_status text not null default 'unpaid' check(payment_status in ('unpaid','pending','paid','refunded','failed')),
 subtotal numeric(12,2) not null default 0 check(subtotal >= 0),
 shipping_amount numeric(12,2) not null default 0 check(shipping_amount >= 0),
 total numeric(12,2) generated always as (subtotal + shipping_amount) stored,
 delivery_method text, payment_provider text, payment_reference text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.order_items (
 id bigint generated always as identity primary key,
 order_id uuid not null references public.orders(id) on delete restrict,
 product_id text references public.products(id) on delete set null,
 product_name text not null, unit_price numeric(12,2) not null check(unit_price > 0),
 quantity integer not null check(quantity > 0),
 line_total numeric(12,2) generated always as (unit_price * quantity) stored
);
create index products_brand_idx on public.products(brand_id);
create index products_catalog_idx on public.products(status, category, size, technology, comfort);
create index products_stock_idx on public.products(stock);
create index stock_movements_product_idx on public.stock_movements(product_id, created_at desc);
create index orders_customer_idx on public.orders(customer_id, created_at desc);
create index order_items_order_idx on public.order_items(order_id);
create function public.set_updated_at() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now(); return new; end; $$;
create trigger products_updated before update on public.products for each row execute function public.set_updated_at();
create trigger orders_updated before update on public.orders for each row execute function public.set_updated_at();
commit;

-- Inventur Supabase schema
-- Run this file in Supabase Dashboard > SQL Editor after creating the project.

create extension if not exists "pgcrypto";

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  full_name text,
  avatar_url text,
  role text not null default 'owner' check (role in ('owner', 'admin', 'cashier')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists is_active boolean not null default true;

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_members (
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'cashier')),
  created_at timestamptz not null default now(),
  primary key (store_id, user_id)
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  slug text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, slug)
);

create table if not exists public.sub_categories (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  slug text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, category_id, slug)
);

create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  slug text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, slug)
);

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  abbreviation text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, abbreviation)
);

create table if not exists public.warehouses (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, name)
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  address text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  sub_category_id uuid references public.sub_categories(id) on delete set null,
  brand_id uuid references public.brands(id) on delete set null,
  unit_id uuid references public.units(id) on delete set null,
  warehouse_id uuid references public.warehouses(id) on delete set null,
  sku text not null,
  item_code text,
  name text not null,
  slug text not null,
  description text,
  image_url text,
  selling_type text not null default 'retail' check (selling_type in ('retail', 'wholesale')),
  price numeric(12, 2) not null default 0 check (price >= 0),
  cost numeric(12, 2) not null default 0 check (cost >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  min_stock integer not null default 0 check (min_stock >= 0),
  tax_type text default 'exclusive' check (tax_type in ('exclusive', 'inclusive')),
  discount_type text default 'percentage' check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(12, 2) not null default 0 check (discount_value >= 0),
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, sku),
  unique (store_id, slug)
);

alter table public.products
  add column if not exists sub_category_id uuid references public.sub_categories(id) on delete set null;

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  movement_type text not null check (movement_type in ('purchase', 'sale', 'adjustment', 'return')),
  quantity integer not null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  invoice_number text not null,
  subtotal numeric(12, 2) not null default 0,
  tax numeric(12, 2) not null default 0,
  discount numeric(12, 2) not null default 0,
  shipping numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  payment_method text not null default 'cash' check (payment_method in ('cash', 'debit_card', 'scan', 'other')),
  status text not null default 'paid' check (status in ('paid', 'unpaid', 'held', 'void')),
  paid_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, invoice_number)
);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  total numeric(12, 2) not null check (total >= 0),
  created_at timestamptz not null default now()
);

create index if not exists profiles_email_idx on public.profiles(email);
create index if not exists store_members_user_id_idx on public.store_members(user_id);
create index if not exists categories_store_id_idx on public.categories(store_id);
create index if not exists sub_categories_store_id_idx on public.sub_categories(store_id);
create index if not exists sub_categories_category_id_idx on public.sub_categories(category_id);
create index if not exists brands_store_id_idx on public.brands(store_id);
create index if not exists products_store_id_idx on public.products(store_id);
create index if not exists products_category_id_idx on public.products(category_id);
create index if not exists products_sub_category_id_idx on public.products(sub_category_id);
create index if not exists stock_movements_product_id_idx on public.stock_movements(product_id);
create index if not exists sales_store_id_created_at_idx on public.sales(store_id, created_at desc);
create index if not exists sale_items_sale_id_idx on public.sale_items(sale_id);

create or replace function public.is_store_member(target_store_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.store_members
    where store_id = target_store_id
      and user_id = auth.uid()
  );
$$;

create or replace function public.is_store_admin(target_store_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.store_members
    where store_id = target_store_id
      and user_id = auth.uid()
      and role in ('owner', 'admin')
  );
$$;

create or replace function public.can_read_sale(target_store_id uuid, sale_creator uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select public.is_store_admin(target_store_id)
    or exists (
      select 1
      from public.store_members
      where store_id = target_store_id
        and user_id = auth.uid()
        and sale_creator = auth.uid()
    );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_store_id uuid;
  display_name text;
begin
  display_name := coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1));

  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (new.id, new.email, display_name, new.raw_user_meta_data->>'avatar_url', 'owner')
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name),
    avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
    updated_at = now();

  insert into public.stores (owner_id, name)
  values (new.id, display_name || '''s Store')
  returning id into new_store_id;

  insert into public.store_members (store_id, user_id, role)
  values (new_store_id, new.id, 'owner')
  on conflict do nothing;

  insert into public.units (store_id, name, abbreviation)
  values
    (new_store_id, 'Piece', 'Pc'),
    (new_store_id, 'Box', 'Box'),
    (new_store_id, 'Pack', 'Pack')
  on conflict do nothing;

  insert into public.warehouses (store_id, name, location)
  values (new_store_id, 'Main Warehouse', 'Default')
  on conflict do nothing;

  insert into public.categories (store_id, name, slug, created_by)
  values
    (new_store_id, 'Computers', 'computers', new.id),
    (new_store_id, 'Electronics', 'electronics', new.id),
    (new_store_id, 'Shoes', 'shoes', new.id),
    (new_store_id, 'Furniture', 'furniture', new.id),
    (new_store_id, 'Bags', 'bags', new.id),
    (new_store_id, 'Phones', 'phones', new.id)
  on conflict do nothing;

  insert into public.sub_categories (store_id, category_id, name, slug, created_by)
  select new_store_id, c.id, 'General', 'general', new.id
  from public.categories c
  where c.store_id = new_store_id
  on conflict do nothing;

  insert into public.brands (store_id, name, slug, created_by)
  values
    (new_store_id, 'Lenovo', 'lenovo', new.id),
    (new_store_id, 'Apple', 'apple', new.id),
    (new_store_id, 'Nike', 'nike', new.id),
    (new_store_id, 'Beats', 'beats', new.id),
    (new_store_id, 'Amazon', 'amazon', new.id),
    (new_store_id, 'Dior', 'dior', new.id)
  on conflict do nothing;

  insert into public.customers (store_id, name, created_by)
  values (new_store_id, 'Walk In Customer', new.id);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.ensure_current_user_store()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid;
  active_store_id uuid;
  display_name text;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select sm.store_id
    into active_store_id
  from public.store_members sm
  where sm.user_id = current_user_id
  order by sm.created_at
  limit 1;

  if active_store_id is not null then
    return active_store_id;
  end if;

  display_name := coalesce(
    nullif((select p.full_name from public.profiles p where p.id = current_user_id), ''),
    split_part(coalesce(auth.email(), 'user'), '@', 1)
  );

  insert into public.profiles (id, email, full_name, role)
  values (current_user_id, auth.email(), display_name, 'owner')
  on conflict (id) do update set
    email = coalesce(excluded.email, public.profiles.email),
    full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name),
    updated_at = now();

  select s.id
    into active_store_id
  from public.stores s
  where s.owner_id = current_user_id
  order by s.created_at
  limit 1;

  if active_store_id is null then
    insert into public.stores (owner_id, name)
    values (current_user_id, display_name || '''s Store')
    returning id into active_store_id;
  end if;

  insert into public.store_members (store_id, user_id, role)
  values (active_store_id, current_user_id, 'owner')
  on conflict do nothing;

  insert into public.units (store_id, name, abbreviation)
  values
    (active_store_id, 'Piece', 'Pc'),
    (active_store_id, 'Box', 'Box'),
    (active_store_id, 'Pack', 'Pack')
  on conflict do nothing;

  insert into public.warehouses (store_id, name, location)
  values (active_store_id, 'Main Warehouse', 'Default')
  on conflict do nothing;

  insert into public.categories (store_id, name, slug, created_by)
  values
    (active_store_id, 'Computers', 'computers', current_user_id),
    (active_store_id, 'Electronics', 'electronics', current_user_id),
    (active_store_id, 'Shoes', 'shoes', current_user_id),
    (active_store_id, 'Furniture', 'furniture', current_user_id),
    (active_store_id, 'Bags', 'bags', current_user_id),
    (active_store_id, 'Phones', 'phones', current_user_id)
  on conflict do nothing;

  insert into public.sub_categories (store_id, category_id, name, slug, created_by)
  select active_store_id, c.id, 'General', 'general', current_user_id
  from public.categories c
  where c.store_id = active_store_id
  on conflict do nothing;

  insert into public.brands (store_id, name, slug, created_by)
  values
    (active_store_id, 'Lenovo', 'lenovo', current_user_id),
    (active_store_id, 'Apple', 'apple', current_user_id),
    (active_store_id, 'Nike', 'nike', current_user_id),
    (active_store_id, 'Beats', 'beats', current_user_id),
    (active_store_id, 'Amazon', 'amazon', current_user_id),
    (active_store_id, 'Dior', 'dior', current_user_id)
  on conflict do nothing;

  insert into public.customers (store_id, name, created_by)
  select active_store_id, 'Walk In Customer', current_user_id
  where not exists (
    select 1
    from public.customers
    where store_id = active_store_id
      and lower(name) = 'walk in customer'
  );

  return active_store_id;
end;
$$;

create or replace function public.decrease_stock_after_sale_item()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.product_id is not null then
    update public.products
    set stock_quantity = greatest(stock_quantity - new.quantity, 0),
        updated_at = now()
    where id = new.product_id
      and store_id = new.store_id;

    insert into public.stock_movements (store_id, product_id, movement_type, quantity, notes, created_by)
    values (new.store_id, new.product_id, 'sale', -new.quantity, 'Sale item ' || new.id, auth.uid());
  end if;

  return new;
end;
$$;

create or replace function public.report_damaged_stock(
  target_product_id uuid,
  damaged_quantity integer,
  damage_reason text default 'damaged',
  damage_notes text default null
)
returns public.stock_movements
language plpgsql
security definer
set search_path = public
as $$
declare
  target_product public.products%rowtype;
  movement public.stock_movements%rowtype;
  clean_reason text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if damaged_quantity is null or damaged_quantity <= 0 then
    raise exception 'Quantity must be greater than zero';
  end if;

  clean_reason := lower(coalesce(nullif(damage_reason, ''), 'damaged'));
  if clean_reason not in ('damaged', 'expired') then
    clean_reason := 'damaged';
  end if;

  select *
    into target_product
  from public.products
  where id = target_product_id
    and is_active = true
  for update;

  if not found then
    raise exception 'Product not found';
  end if;

  if not public.is_store_member(target_product.store_id) then
    raise exception 'You do not have access to this product';
  end if;

  if target_product.stock_quantity < damaged_quantity then
    raise exception 'Quantity exceeds available stock';
  end if;

  update public.products
  set stock_quantity = stock_quantity - damaged_quantity,
      updated_at = now()
  where id = target_product.id;

  insert into public.stock_movements (store_id, product_id, movement_type, quantity, notes, created_by)
  values (
    target_product.store_id,
    target_product.id,
    'adjustment',
    -damaged_quantity,
    initcap(clean_reason) || coalesce(': ' || nullif(damage_notes, ''), ''),
    auth.uid()
  )
  returning * into movement;

  return movement;
end;
$$;

drop trigger if exists on_sale_item_created on public.sale_items;
create trigger on_sale_item_created
  after insert on public.sale_items
  for each row execute function public.decrease_stock_after_sale_item();

drop trigger if exists profiles_set_updated_at on public.profiles;
drop trigger if exists stores_set_updated_at on public.stores;
drop trigger if exists categories_set_updated_at on public.categories;
drop trigger if exists sub_categories_set_updated_at on public.sub_categories;
drop trigger if exists brands_set_updated_at on public.brands;
drop trigger if exists units_set_updated_at on public.units;
drop trigger if exists warehouses_set_updated_at on public.warehouses;
drop trigger if exists customers_set_updated_at on public.customers;
drop trigger if exists products_set_updated_at on public.products;
drop trigger if exists sales_set_updated_at on public.sales;

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger stores_set_updated_at before update on public.stores
  for each row execute function public.set_updated_at();
create trigger categories_set_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create trigger sub_categories_set_updated_at before update on public.sub_categories
  for each row execute function public.set_updated_at();
create trigger brands_set_updated_at before update on public.brands
  for each row execute function public.set_updated_at();
create trigger units_set_updated_at before update on public.units
  for each row execute function public.set_updated_at();
create trigger warehouses_set_updated_at before update on public.warehouses
  for each row execute function public.set_updated_at();
create trigger customers_set_updated_at before update on public.customers
  for each row execute function public.set_updated_at();
create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger sales_set_updated_at before update on public.sales
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.categories enable row level security;
alter table public.sub_categories enable row level security;
alter table public.brands enable row level security;
alter table public.units enable row level security;
alter table public.warehouses enable row level security;
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Admins can read store member profiles" on public.profiles;
drop policy if exists "Users can create own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Admins can update store member profiles" on public.profiles;
drop policy if exists "Members can read stores" on public.stores;
drop policy if exists "Owners can update stores" on public.stores;
drop policy if exists "Authenticated users can create stores" on public.stores;
drop policy if exists "Members can read store members" on public.store_members;
drop policy if exists "Admins can manage store members" on public.store_members;
drop policy if exists "Members can read categories" on public.categories;
drop policy if exists "Admins can manage categories" on public.categories;
drop policy if exists "Members can read sub categories" on public.sub_categories;
drop policy if exists "Admins can manage sub categories" on public.sub_categories;
drop policy if exists "Members can read brands" on public.brands;
drop policy if exists "Admins can manage brands" on public.brands;
drop policy if exists "Members can read units" on public.units;
drop policy if exists "Admins can manage units" on public.units;
drop policy if exists "Members can read warehouses" on public.warehouses;
drop policy if exists "Admins can manage warehouses" on public.warehouses;
drop policy if exists "Members can read customers" on public.customers;
drop policy if exists "Members can manage customers" on public.customers;
drop policy if exists "Members can read products" on public.products;
drop policy if exists "Admins can manage products" on public.products;
drop policy if exists "Members can read stock movements" on public.stock_movements;
drop policy if exists "Members can create stock movements" on public.stock_movements;
drop policy if exists "Admins can create stock movements" on public.stock_movements;
drop policy if exists "Members can read sales" on public.sales;
drop policy if exists "Admins can read all sales and cashiers can read own sales" on public.sales;
drop policy if exists "Members can create sales" on public.sales;
drop policy if exists "Admins can update sales" on public.sales;
drop policy if exists "Members can read sale items" on public.sale_items;
drop policy if exists "Admins can read all sale items and cashiers can read own sale items" on public.sale_items;
drop policy if exists "Members can create sale items" on public.sale_items;

create policy "Users can read own profile" on public.profiles
  for select using (id = auth.uid());
create policy "Admins can read store member profiles" on public.profiles
  for select using (
    exists (
      select 1
      from public.store_members sm
      where sm.user_id = public.profiles.id
        and public.is_store_admin(sm.store_id)
    )
  );
create policy "Users can create own profile" on public.profiles
  for insert with check (id = auth.uid());
create policy "Users can update own profile" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "Admins can update store member profiles" on public.profiles
  for update using (
    exists (
      select 1
      from public.store_members sm
      where sm.user_id = public.profiles.id
        and public.is_store_admin(sm.store_id)
    )
  ) with check (
    exists (
      select 1
      from public.store_members sm
      where sm.user_id = public.profiles.id
        and public.is_store_admin(sm.store_id)
    )
  );

create policy "Members can read stores" on public.stores
  for select using (public.is_store_member(id));
create policy "Owners can update stores" on public.stores
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Authenticated users can create stores" on public.stores
  for insert with check (owner_id = auth.uid());

create policy "Members can read store members" on public.store_members
  for select using (public.is_store_member(store_id));
create policy "Admins can manage store members" on public.store_members
  for all using (public.is_store_admin(store_id)) with check (public.is_store_admin(store_id));

create policy "Members can read categories" on public.categories
  for select using (public.is_store_member(store_id));
create policy "Admins can manage categories" on public.categories
  for all using (public.is_store_admin(store_id)) with check (public.is_store_admin(store_id));

create policy "Members can read sub categories" on public.sub_categories
  for select using (public.is_store_member(store_id));
create policy "Admins can manage sub categories" on public.sub_categories
  for all using (public.is_store_admin(store_id)) with check (public.is_store_admin(store_id));

create policy "Members can read brands" on public.brands
  for select using (public.is_store_member(store_id));
create policy "Admins can manage brands" on public.brands
  for all using (public.is_store_admin(store_id)) with check (public.is_store_admin(store_id));

create policy "Members can read units" on public.units
  for select using (public.is_store_member(store_id));
create policy "Admins can manage units" on public.units
  for all using (public.is_store_admin(store_id)) with check (public.is_store_admin(store_id));

create policy "Members can read warehouses" on public.warehouses
  for select using (public.is_store_member(store_id));
create policy "Admins can manage warehouses" on public.warehouses
  for all using (public.is_store_admin(store_id)) with check (public.is_store_admin(store_id));

create policy "Members can read customers" on public.customers
  for select using (public.is_store_member(store_id));
create policy "Members can manage customers" on public.customers
  for all using (public.is_store_member(store_id)) with check (public.is_store_member(store_id));

create policy "Members can read products" on public.products
  for select using (public.is_store_member(store_id));
create policy "Admins can manage products" on public.products
  for all using (public.is_store_admin(store_id)) with check (public.is_store_admin(store_id));

create policy "Members can read stock movements" on public.stock_movements
  for select using (public.is_store_member(store_id));
create policy "Admins can create stock movements" on public.stock_movements
  for insert with check (public.is_store_admin(store_id));

create policy "Admins can read all sales and cashiers can read own sales" on public.sales
  for select using (public.can_read_sale(store_id, created_by));
create policy "Members can create sales" on public.sales
  for insert with check (public.is_store_member(store_id));
create policy "Admins can update sales" on public.sales
  for update using (public.is_store_admin(store_id)) with check (public.is_store_admin(store_id));

create policy "Admins can read all sale items and cashiers can read own sale items" on public.sale_items
  for select using (
    exists (
      select 1
      from public.sales s
      where s.id = public.sale_items.sale_id
        and public.can_read_sale(s.store_id, s.created_by)
    )
  );
create policy "Members can create sale items" on public.sale_items
  for insert with check (public.is_store_member(store_id));

create or replace view public.dashboard_metrics
with (security_invoker = true) as
select
  s.id as store_id,
  count(distinct p.id) as total_products,
  coalesce(sum(p.stock_quantity), 0) as total_stock,
  count(distinct case when p.stock_quantity <= p.min_stock then p.id end) as low_stock_products,
  count(distinct sa.id) as total_sales,
  coalesce(sum(case when sa.status = 'paid' then sa.total else 0 end), 0) as paid_sales_total,
  coalesce(sum(case when sa.status = 'unpaid' then sa.total else 0 end), 0) as unpaid_sales_total
from public.stores s
left join public.products p on p.store_id = s.id
left join public.sales sa on sa.store_id = s.id
group by s.id;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke select on public.products from authenticated;
grant select (
  id,
  store_id,
  category_id,
  sub_category_id,
  brand_id,
  unit_id,
  warehouse_id,
  sku,
  item_code,
  name,
  slug,
  description,
  image_url,
  selling_type,
  price,
  stock_quantity,
  min_stock,
  tax_type,
  discount_type,
  discount_value,
  is_active,
  created_by,
  created_at,
  updated_at
) on public.products to authenticated;
grant select on public.dashboard_metrics to authenticated;
grant execute on function public.ensure_current_user_store() to authenticated;
grant execute on function public.report_damaged_stock(uuid, integer, text, text) to authenticated;

-- Step 03: enable RLS and create policies.
-- Run 01_tables.sql and 02_functions_triggers.sql before this file.

do $$
begin
  if to_regclass('public.sale_items') is null then
    raise exception 'public.sale_items is missing. Run supabase/01_tables.sql first.';
  end if;
end;
$$;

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

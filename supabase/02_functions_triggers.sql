-- Step 02: create functions and triggers.
-- Run 01_tables.sql before this file.

do $$
begin
  if to_regclass('public.sale_items') is null then
    raise exception 'public.sale_items is missing. Run supabase/01_tables.sql first.';
  end if;
end;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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

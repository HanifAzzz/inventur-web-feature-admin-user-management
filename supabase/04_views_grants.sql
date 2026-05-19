-- Step 04: create views and grants.
-- Run after 01_tables.sql, 02_functions_triggers.sql, and 03_rls_policies.sql.

do $$
begin
  if to_regclass('public.sale_items') is null then
    raise exception 'public.sale_items is missing. Run supabase/01_tables.sql first.';
  end if;
end;
$$;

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

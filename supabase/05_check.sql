-- Optional check after running setup.

select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in (
    'profiles',
    'stores',
    'store_members',
    'categories',
    'sub_categories',
    'brands',
    'units',
    'warehouses',
    'customers',
    'products',
    'stock_movements',
    'sales',
    'sale_items'
  )
order by table_name;

select to_regclass('public.sale_items') as sale_items_table;

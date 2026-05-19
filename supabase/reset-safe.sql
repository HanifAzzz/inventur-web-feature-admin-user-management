-- Safe reset for Inventur database tables only.
-- This file does not touch Supabase Storage tables.
-- Run this only while setting up or when test data can be deleted.

drop view if exists public.dashboard_metrics cascade;

drop trigger if exists on_auth_user_created on auth.users;

drop table if exists public.sale_items cascade;
drop table if exists public.sales cascade;
drop table if exists public.stock_movements cascade;
drop table if exists public.products cascade;
drop table if exists public.customers cascade;
drop table if exists public.warehouses cascade;
drop table if exists public.units cascade;
drop table if exists public.brands cascade;
drop table if exists public.sub_categories cascade;
drop table if exists public.categories cascade;
drop table if exists public.store_members cascade;
drop table if exists public.stores cascade;
drop table if exists public.profiles cascade;

drop function if exists public.decrease_stock_after_sale_item() cascade;
drop function if exists public.report_damaged_stock(uuid, integer, text, text) cascade;
drop function if exists public.ensure_current_user_store() cascade;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.can_read_sale(uuid, uuid) cascade;
drop function if exists public.is_store_admin(uuid) cascade;
drop function if exists public.is_store_member(uuid) cascade;
drop function if exists public.set_updated_at() cascade;

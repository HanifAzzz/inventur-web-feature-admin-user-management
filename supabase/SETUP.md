# Supabase Setup for Inventur

This guide turns Supabase into the backend for Inventur: auth, database, access rules, and file storage.

## 1. Create the Supabase project

1. Open `https://supabase.com/dashboard`.
2. Click `New project`.
3. Use a project name like `inventur`.
4. Choose a strong database password.
5. Pick the closest region.
6. Wait until the project is ready.

## 2. Run the database schema

1. Open your Supabase project.
2. Go to `SQL Editor`.
3. Create a new query.
4. Paste everything from `supabase/reset-safe.sql`.
5. Click `Run`.

After reset succeeds, run these files one by one. Use a new SQL query tab for each file:

1. `supabase/01_tables.sql`
2. `supabase/02_functions_triggers.sql`
3. `supabase/03_rls_policies.sql`
4. `supabase/04_views_grants.sql`
5. Optional check: `supabase/05_check.sql`

Do not run `schema.sql` while debugging setup. The numbered files make it obvious which step failed.

If you already ran part of the SQL and got an error, reset first:

1. Create a new SQL query.
2. Paste everything from `supabase/reset-safe.sql`.
3. Click `Run`.
4. Then run `01_tables.sql` through `04_views_grants.sql` in order.

This creates:

- Auth profile table
- Store and store member tables
- Categories, sub categories, brands, units, warehouses
- Customers
- Products and stock movements
- Sales and sale items
- Dashboard metrics view
- Row Level Security policies
- A signup trigger that creates a default store for every new user

## 3. Get the public API config

1. Open `Project Settings`.
2. Open `API Keys` or `Connect`.
3. Copy the project URL.
4. Copy the publishable key. If your project only shows legacy keys, copy the `anon public` key.

Edit `assets/js/supabase-config.js`:

```js
window.InventurSupabaseConfig = {
  url: "https://YOUR_PROJECT_REF.supabase.co",
  anonKey: "YOUR_PUBLISHABLE_OR_ANON_KEY",
};
```

Never put the `service_role` key in frontend code.

## 4. Configure Email Auth

1. Go to `Authentication`.
2. Open `Sign In / Providers`.
3. Enable `Email`.
4. For quick testing, disable email confirmation first.
5. For production, enable confirmation again after the flow works.

## 5. Configure redirect URLs

Go to `Authentication` > `URL Configuration`.

Set `Site URL` to your production Vercel URL:

```txt
https://pos-inventur.vercel.app
```

Add these redirect URLs:

```txt
https://pos-inventur.vercel.app/pages/dashboard.html
https://pos-inventur.vercel.app/pages/sign-in.html
http://localhost:8124/pages/dashboard.html
http://127.0.0.1:8124/pages/dashboard.html
```

For Vercel preview URLs, you can also add:

```txt
https://*.vercel.app/pages/dashboard.html
```

## 6. Configure Google login

1. Open Google Cloud Console.
2. Open `APIs & Services` > `OAuth consent screen`.
3. Configure app name, support email, and test users if needed.
4. Open `Credentials`.
5. Click `Create Credentials` > `OAuth client ID`.
6. Choose `Web application`.
7. Add this Authorized redirect URI:

```txt
https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback
```

8. Copy the Google Client ID and Client Secret.
9. In Supabase, open `Authentication` > `Sign In / Providers` > `Google`.
10. Enable Google and paste the Client ID and Client Secret.
11. Save.

## 7. Product image storage

Run the main database schema first. After it succeeds, product image storage can be added separately:

1. Open `SQL Editor`.
2. Create a new query.
3. Paste everything from `supabase/storage.sql`.
4. Click `Run`.
5. Go to `Storage` and confirm that the `product-images` bucket exists.

For the current static frontend, a public bucket is simpler because product images can be rendered directly from their public URL. If you later need private product images, change the bucket to private and request signed URLs from the frontend.

## 8. Test the backend

1. Deploy or run the site.
2. Register a new account.
3. Supabase should automatically create:
   - one profile
   - one store
   - one store member row
   - default units
   - default warehouse
   - default categories, sub categories, and brands
   - Walk In Customer
4. Open Supabase `Table Editor` and confirm the rows exist.
5. Try sign out and sign in again.
6. Try Google login after the Google provider is configured.

## 9. Connect the rest of the frontend

The schema and `assets/js/db.js` are ready for the app modules:

- Products page reads from `products`
- Create Product inserts into `products`
- POS reads products and inserts into `sales` plus `sale_items`
- Stock reduces automatically after each inserted `sale_items` row
- Invoice report reads from `sales` and `sale_items`
- Dashboard reads from `dashboard_metrics`

Useful frontend calls:

```js
await Inventur.db.currentStore();
await Inventur.db.listReferenceData();
await Inventur.db.listProducts();
await Inventur.db.createProduct(productPayload);
await Inventur.db.createSale(salePayload, saleItems);
await Inventur.db.listSales();
await Inventur.db.dashboardMetrics();
```

The current page UI still needs each page script to render Supabase data into the existing HTML tables/cards.

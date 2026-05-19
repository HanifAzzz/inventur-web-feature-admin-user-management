(function () {
  "use strict";

  const I = window.Inventur;
  const DEMO_KEY = "inventur.demoData.v1";
  const PRODUCT_SELECT = [
    "id",
    "store_id",
    "category_id",
    "sub_category_id",
    "brand_id",
    "unit_id",
    "warehouse_id",
    "sku",
    "item_code",
    "name",
    "slug",
    "description",
    "image_url",
    "selling_type",
    "price",
    "stock_quantity",
    "min_stock",
    "tax_type",
    "discount_type",
    "discount_value",
    "is_active",
    "created_by",
    "created_at",
    "updated_at",
    "categories(name)",
    "sub_categories(name)",
    "brands(name)",
    "units(abbreviation)",
    "warehouses(name)",
  ].join(", ");

  function isDemoMode() {
    return Boolean(I.auth && I.auth.isDemoMode && I.auth.isDemoMode());
  }

  function demoRole() {
    return localStorage.getItem("inventur.demoRole") || "owner";
  }

  function demoUserId() {
    return "demo-" + demoRole();
  }

  function defaultDemoData() {
    const categories = [
      { id: "cat-electronics", store_id: "demo-store", name: "Electronics", slug: "electronics" },
      { id: "cat-shoes", store_id: "demo-store", name: "Shoes", slug: "shoes" },
      { id: "cat-bags", store_id: "demo-store", name: "Bags", slug: "bags" },
    ];
    const brands = [
      { id: "brand-apple", store_id: "demo-store", name: "Apple", slug: "apple" },
      { id: "brand-nike", store_id: "demo-store", name: "Nike", slug: "nike" },
      { id: "brand-dior", store_id: "demo-store", name: "Dior", slug: "dior" },
    ];
    const units = [{ id: "unit-pc", store_id: "demo-store", name: "Piece", abbreviation: "Pc" }];
    const warehouses = [{ id: "warehouse-main", store_id: "demo-store", name: "Main Warehouse", location: "Default" }];
    return {
      customers: [{ id: "customer-walk-in", store_id: "demo-store", name: "Walk In Customer" }],
      categories: categories,
      subCategories: [],
      brands: brands,
      units: units,
      warehouses: warehouses,
      users: [
        { id: "demo-owner", name: "Demo Owner", email: "owner@inventur.demo", role: "owner", is_active: true, created_at: new Date().toISOString() },
        { id: "demo-admin", name: "Demo Admin", email: "admin@inventur.demo", role: "admin", is_active: true, created_at: new Date().toISOString() },
        { id: "demo-cashier", name: "Demo Cashier", email: "cashier@inventur.demo", role: "cashier", is_active: true, created_at: new Date().toISOString() },
      ],
      products: [
        {
          id: "product-iphone",
          store_id: "demo-store",
          category_id: "cat-electronics",
          brand_id: "brand-apple",
          unit_id: "unit-pc",
          warehouse_id: "warehouse-main",
          sku: "SKU-IP14",
          item_code: "ITM-000001",
          name: "iPhone 14 Pro",
          slug: "iphone-14-pro",
          image_url: "../../assets/img/products/iphone 14 pro.png",
          selling_type: "retail",
          price: 899,
          stock_quantity: 12,
          min_stock: 2,
          is_active: true,
          created_by: "demo-owner",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          categories: categories[0],
          brands: brands[0],
          units: units[0],
          warehouses: warehouses[0],
        },
        {
          id: "product-nike",
          store_id: "demo-store",
          category_id: "cat-shoes",
          brand_id: "brand-nike",
          unit_id: "unit-pc",
          warehouse_id: "warehouse-main",
          sku: "SKU-NIKE",
          item_code: "ITM-000002",
          name: "Red Nike Angelo",
          slug: "red-nike-angelo",
          image_url: "../../assets/img/products/red nike angelo.png",
          selling_type: "retail",
          price: 120,
          stock_quantity: 18,
          min_stock: 3,
          is_active: true,
          created_by: "demo-owner",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          categories: categories[1],
          brands: brands[1],
          units: units[0],
          warehouses: warehouses[0],
        },
        {
          id: "product-bag",
          store_id: "demo-store",
          category_id: "cat-bags",
          brand_id: "brand-dior",
          unit_id: "unit-pc",
          warehouse_id: "warehouse-main",
          sku: "SKU-BAG",
          item_code: "ITM-000003",
          name: "Red Premium Satchel",
          slug: "red-premium-satchel",
          image_url: "../../assets/img/products/red premium satchel.png",
          selling_type: "retail",
          price: 75,
          stock_quantity: 9,
          min_stock: 2,
          is_active: true,
          created_by: "demo-owner",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          categories: categories[2],
          brands: brands[2],
          units: units[0],
          warehouses: warehouses[0],
        },
      ],
      sales: [],
      stockMovements: [],
    };
  }

  function demoData() {
    try {
      const saved = JSON.parse(localStorage.getItem(DEMO_KEY) || "null");
      if (saved && saved.products && saved.sales) return saved;
    } catch (error) {
      return defaultDemoData();
    }
    const data = defaultDemoData();
    localStorage.setItem(DEMO_KEY, JSON.stringify(data));
    return data;
  }

  function saveDemoData(data) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(data));
  }

  function demoStore() {
    const role = demoRole();
    return {
      id: "demo-store",
      name: "Demo Inventur Store",
      currency: "USD",
      role: role,
    };
  }

  async function currentUser() {
    if (isDemoMode()) {
      const role = demoRole();
      return {
        id: demoUserId(),
        email: role + "@inventur.demo",
        user_metadata: {
          full_name: role === "cashier" ? "Demo Cashier" : role === "admin" ? "Demo Admin" : "Demo Owner",
        },
      };
    }

    const result = await I.auth.getClient().auth.getUser();
    if (result.error) throw result.error;
    return result.data.user;
  }

  function storeFromMembership(membership) {
    if (!membership || !membership.stores) return null;
    const store = Array.isArray(membership.stores) ? membership.stores[0] : membership.stores;
    if (!store) return null;
    return {
      id: store.id,
      name: store.name,
      currency: store.currency,
      role: membership.role,
    };
  }

  async function ensureCurrentUserStore() {
    const result = await I.auth.getClient().rpc("ensure_current_user_store");
    if (result.error) throw result.error;
    return result.data;
  }

  async function currentStore() {
    if (isDemoMode()) return demoStore();

    const user = await currentUser();
    if (!user) return null;

    const client = I.auth.getClient();
    const existingStore = await currentMembership();
    if (existingStore) return existingStore;

    await ensureCurrentUserStore();

    const result = await client
      .from("store_members")
      .select("role, stores(id, name, currency)")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (result.error) throw result.error;
    const createdStore = storeFromMembership(result.data);
    if (!createdStore) throw new Error("No active store found for this account");
    return createdStore;
  }

  async function currentMembership() {
    if (isDemoMode()) return demoStore();

    const user = await currentUser();
    if (!user) return null;

    const result = await I.auth.getClient()
      .from("store_members")
      .select("role, stores(id, name, currency)")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (result.error) throw result.error;
    return storeFromMembership(result.data);
  }

  function isMissingColumn(error, columnName) {
    const text = [error && error.code, error && error.message, error && error.details].join(" ");
    return text.toLowerCase().includes(String(columnName).toLowerCase());
  }

  function mapUserRows(memberships, profiles) {
    const profilesById = {};
    (profiles || []).forEach(function (profile) {
      profilesById[profile.id] = profile;
    });

    return (memberships || []).map(function (membership) {
      const profile = profilesById[membership.user_id] || {};
      return {
        id: membership.user_id,
        name: profile.full_name || "Unassigned user",
        email: profile.email || "Profile not readable yet",
        role: membership.role || profile.role || "cashier",
        is_active: profile.is_active !== false,
        created_at: membership.created_at || profile.created_at || null,
        profile: profile,
        membership: membership,
      };
    });
  }

  async function listStoreUsers() {
    if (isDemoMode()) {
      return demoData().users.map(function (user) {
        return Object.assign({}, user);
      });
    }

    const store = await currentStore();
    if (!store) return [];

    const client = I.auth.getClient();
    const membersResult = await client
      .from("store_members")
      .select("user_id, role, created_at")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false });

    if (membersResult.error) throw membersResult.error;
    const memberships = membersResult.data || [];
    const userIds = memberships.map(function (member) { return member.user_id; }).filter(Boolean);
    if (!userIds.length) return [];

    let profilesResult = await client
      .from("profiles")
      .select("id, email, full_name, role, is_active, created_at")
      .in("id", userIds);

    if (profilesResult.error && isMissingColumn(profilesResult.error, "is_active")) {
      profilesResult = await client
        .from("profiles")
        .select("id, email, full_name, role, created_at")
        .in("id", userIds);
    }

    if (profilesResult.error) throw profilesResult.error;
    return mapUserRows(memberships, profilesResult.data || []);
  }

  async function updateStoreUserRole(userId, role) {
    if (!["admin", "cashier"].includes(role)) {
      throw new Error("Role must be admin or cashier");
    }

    if (isDemoMode()) {
      const data = demoData();
      const user = data.users.find(function (item) { return item.id === userId; });
      if (!user || user.role === "owner") throw new Error("Owner role cannot be changed");
      user.role = role;
      saveDemoData(data);
      return { user_id: userId, role: role, created_at: user.created_at };
    }

    const store = await currentStore();
    if (!store) throw new Error("No active store found");

    const result = await I.auth.getClient()
      .from("store_members")
      .update({ role: role })
      .eq("store_id", store.id)
      .eq("user_id", userId)
      .select("user_id, role, created_at")
      .single();

    if (result.error) throw result.error;
    return result.data;
  }

  async function setStoreUserActive(userId, isActive) {
    if (isDemoMode()) {
      const data = demoData();
      const user = data.users.find(function (item) { return item.id === userId; });
      if (!user || user.role === "owner") throw new Error("Owner status cannot be changed");
      user.is_active = Boolean(isActive);
      saveDemoData(data);
      return { id: userId, is_active: user.is_active };
    }

    const result = await I.auth.getClient()
      .from("profiles")
      .update({ is_active: Boolean(isActive), updated_at: new Date().toISOString() })
      .eq("id", userId)
      .select("id, is_active")
      .single();

    if (result.error && isMissingColumn(result.error, "is_active")) {
      throw new Error("Field profiles.is_active belum tersedia. Backend perlu menambahkan boolean is_active default true.");
    }

    if (result.error) throw result.error;
    return result.data;
  }

  async function createStoreUser() {
    if (isDemoMode()) {
      throw new Error("Demo user list is read-only. Use Supabase Auth for real users.");
    }
    throw new Error("Create user Supabase Auth harus dilakukan via Edge Function/API server-side, atau buat akun manual dari Supabase Dashboard dulu.");
  }

  async function listProducts() {
    if (isDemoMode()) {
      return demoData().products
        .filter(function (product) { return product.is_active !== false; })
        .map(function (product) { return Object.assign({}, product); });
    }

    const store = await currentStore();
    if (!store) return [];

    const client = I.auth.getClient();
    let result = await client
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("store_id", store.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (result.error && (result.error.code === "PGRST200" || result.error.code === "PGRST205" || result.error.code === "42P01")) {
      result = await client
        .from("products")
        .select(PRODUCT_SELECT.replace(", sub_categories(name)", ""))
        .eq("store_id", store.id)
        .eq("is_active", true)
        .order("created_at", { ascending: false });
    }

    if (result.error) throw result.error;
    return result.data || [];
  }

  async function createProduct(product) {
    if (isDemoMode()) {
      if (demoRole() === "cashier") throw new Error("Kasir tidak bisa membuat produk.");
      const data = demoData();
      const refs = {
        categories: data.categories.find(function (item) { return item.id === product.category_id; }) || null,
        brands: data.brands.find(function (item) { return item.id === product.brand_id; }) || null,
        units: data.units.find(function (item) { return item.id === product.unit_id; }) || null,
        warehouses: data.warehouses.find(function (item) { return item.id === product.warehouse_id; }) || null,
      };
      const now = new Date().toISOString();
      const next = Object.assign({}, product, refs, {
        id: "product-" + Date.now(),
        store_id: "demo-store",
        is_active: true,
        created_by: demoUserId(),
        created_at: now,
        updated_at: now,
      });
      data.products.unshift(next);
      saveDemoData(data);
      return next;
    }

    const store = await currentStore();
    if (!store) throw new Error("No active store found");

    const user = await currentUser();
    const payload = Object.assign({}, product, {
      store_id: store.id,
      created_by: user ? user.id : null,
    });

    const result = await I.auth.getClient()
      .from("products")
      .insert(payload)
      .select(PRODUCT_SELECT)
      .single();

    if (result.error) throw result.error;
    return result.data;
  }

  async function updateProduct(id, patch) {
    if (isDemoMode()) {
      if (demoRole() === "cashier") throw new Error("Kasir tidak bisa mengubah produk.");
      const data = demoData();
      const product = data.products.find(function (item) { return item.id === id; });
      if (!product) throw new Error("Product not found");
      Object.assign(product, patch, { updated_at: new Date().toISOString() });
      saveDemoData(data);
      return product;
    }

    const store = await currentStore();
    if (!store) throw new Error("No active store found");

    const result = await I.auth.getClient()
      .from("products")
      .update(patch)
      .eq("id", id)
      .eq("store_id", store.id)
      .select(PRODUCT_SELECT)
      .single();

    if (result.error) throw result.error;
    return result.data;
  }

  async function deleteProduct(id) {
    return updateProduct(id, { is_active: false });
  }

  async function listReferenceData() {
    if (isDemoMode()) {
      const data = demoData();
      return {
        categories: data.categories,
        subCategories: data.subCategories,
        brands: data.brands,
        units: data.units,
        warehouses: data.warehouses,
        customers: data.customers,
      };
    }

    const store = await currentStore();
    if (!store) return { categories: [], subCategories: [], brands: [], units: [], warehouses: [], customers: [] };

    const client = I.auth.getClient();
    const queries = await Promise.all([
      client.from("categories").select("*").eq("store_id", store.id).order("name"),
      client.from("sub_categories").select("*").eq("store_id", store.id).order("name"),
      client.from("brands").select("*").eq("store_id", store.id).order("name"),
      client.from("units").select("*").eq("store_id", store.id).order("name"),
      client.from("warehouses").select("*").eq("store_id", store.id).order("name"),
      client.from("customers").select("*").eq("store_id", store.id).order("name"),
    ]);

    queries.forEach(function (result, index) {
      if (index === 1 && result.error && (result.error.code === "PGRST205" || result.error.code === "42P01")) return;
      if (result.error) throw result.error;
    });

    return {
      categories: queries[0].data || [],
      subCategories: queries[1].data || [],
      brands: queries[2].data || [],
      units: queries[3].data || [],
      warehouses: queries[4].data || [],
      customers: queries[5].data || [],
    };
  }

  async function createSale(sale, items) {
    if (isDemoMode()) {
      const data = demoData();
      const now = new Date().toISOString();
      const saleId = "sale-" + Date.now();
      const savedSale = Object.assign({}, sale, {
        id: saleId,
        store_id: "demo-store",
        created_by: demoUserId(),
        created_at: now,
        updated_at: now,
      });
      const savedItems = items.map(function (item, index) {
        const product = data.products.find(function (productItem) { return productItem.id === item.product_id; });
        if (product) {
          product.stock_quantity = Math.max(0, (Number(product.stock_quantity) || 0) - (Number(item.quantity) || 0));
          product.updated_at = now;
          data.stockMovements.unshift({
            id: "movement-sale-" + Date.now() + "-" + index,
            store_id: "demo-store",
            product_id: product.id,
            movement_type: "sale",
            quantity: -Number(item.quantity),
            notes: "Demo sale item",
            created_by: demoUserId(),
            created_at: now,
          });
        }
        return Object.assign({}, item, {
          id: "sale-item-" + Date.now() + "-" + index,
          sale_id: saleId,
          store_id: "demo-store",
          created_at: now,
        });
      });
      savedSale.items = savedItems;
      savedSale.sale_items = savedItems;
      data.sales.unshift(savedSale);
      saveDemoData(data);
      return savedSale;
    }

    const store = await currentStore();
    if (!store) throw new Error("No active store found");

    const user = await currentUser();
    const saleResult = await I.auth.getClient()
      .from("sales")
      .insert(Object.assign({}, sale, {
        store_id: store.id,
        created_by: user ? user.id : null,
      }))
      .select()
      .single();

    if (saleResult.error) throw saleResult.error;

    const itemPayload = items.map(function (item) {
      return Object.assign({}, item, {
        sale_id: saleResult.data.id,
        store_id: store.id,
      });
    });

    const itemResult = await I.auth.getClient()
      .from("sale_items")
      .insert(itemPayload)
      .select();

    if (itemResult.error) throw itemResult.error;
    return Object.assign({}, saleResult.data, { items: itemResult.data || [] });
  }

  async function reportDamagedStock(productId, quantity, reason, notes) {
    if (isDemoMode()) {
      const data = demoData();
      const product = data.products.find(function (item) { return item.id === productId && item.is_active !== false; });
      const amount = Number(quantity) || 0;
      if (!product) throw new Error("Product not found");
      if (amount <= 0) throw new Error("Quantity must be greater than zero");
      if ((Number(product.stock_quantity) || 0) < amount) throw new Error("Quantity exceeds available stock");
      product.stock_quantity -= amount;
      product.updated_at = new Date().toISOString();
      const movement = {
        id: "movement-damage-" + Date.now(),
        store_id: "demo-store",
        product_id: productId,
        movement_type: "adjustment",
        quantity: -amount,
        notes: (reason === "expired" ? "Expired" : "Damaged") + (notes ? ": " + notes : ""),
        created_by: demoUserId(),
        created_at: new Date().toISOString(),
      };
      data.stockMovements.unshift(movement);
      saveDemoData(data);
      return movement;
    }

    const result = await I.auth.getClient().rpc("report_damaged_stock", {
      target_product_id: productId,
      damaged_quantity: Number(quantity) || 0,
      damage_reason: reason || "damaged",
      damage_notes: notes || null,
    });

    if (result.error) throw result.error;
    return result.data;
  }

  async function dashboardMetrics() {
    if (isDemoMode()) {
      const data = demoData();
      return {
        store_id: "demo-store",
        total_products: data.products.filter(function (product) { return product.is_active !== false; }).length,
        total_stock: data.products.reduce(function (sum, product) { return sum + (Number(product.stock_quantity) || 0); }, 0),
        low_stock_products: data.products.filter(function (product) {
          return (Number(product.stock_quantity) || 0) <= (Number(product.min_stock) || 0);
        }).length,
        total_sales: data.sales.length,
        paid_sales_total: data.sales.reduce(function (sum, sale) {
          return sum + (sale.status === "paid" ? Number(sale.total) || 0 : 0);
        }, 0),
        unpaid_sales_total: data.sales.reduce(function (sum, sale) {
          return sum + (sale.status === "unpaid" ? Number(sale.total) || 0 : 0);
        }, 0),
      };
    }

    const store = await currentStore();
    if (!store) return null;

    const result = await I.auth.getClient()
      .from("dashboard_metrics")
      .select("*")
      .eq("store_id", store.id)
      .single();

    if (result.error) throw result.error;
    return result.data;
  }

  async function listSales() {
    if (isDemoMode()) {
      const data = demoData();
      return data.sales.filter(function (sale) {
        return demoRole() !== "cashier" || sale.created_by === demoUserId();
      }).map(function (sale) {
        const customer = data.customers.find(function (item) { return item.id === sale.customer_id; });
        return Object.assign({}, sale, {
          customers: customer ? { name: customer.name } : null,
          sale_items: sale.sale_items || sale.items || [],
        });
      });
    }

    const store = await currentStore();
    if (!store) return [];
    const user = await currentUser();

    let query = I.auth.getClient()
      .from("sales")
      .select("*, customers(name), sale_items(*)")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false });

    if (store.role === "cashier" && user) {
      query = query.eq("created_by", user.id);
    }

    const result = await query;
    if (result.error) throw result.error;
    return result.data || [];
  }

  I.db = {
    currentUser: currentUser,
    currentStore: currentStore,
    currentMembership: currentMembership,
    listProducts: listProducts,
    listStoreUsers: listStoreUsers,
    updateStoreUserRole: updateStoreUserRole,
    setStoreUserActive: setStoreUserActive,
    createStoreUser: createStoreUser,
    createProduct: createProduct,
    updateProduct: updateProduct,
    deleteProduct: deleteProduct,
    listReferenceData: listReferenceData,
    createSale: createSale,
    reportDamagedStock: reportDamagedStock,
    dashboardMetrics: dashboardMetrics,
    listSales: listSales,
  };
})();

(function () {
  "use strict";

  const I = window.Inventur;
  const ADMIN_ROLES = ["owner", "admin"];
  const ADMIN_ONLY_PAGES = ["users.html", "create-product.html"];

  function currentPageFile() {
    return location.pathname.split("/").pop() || "dashboard.html";
  }

  function isAdminRole(role) {
    return ADMIN_ROLES.includes(role);
  }

  function isCashierRole(role) {
    return role === "cashier";
  }

  function dashboardUrl() {
    return new URL("../owner/dashboard.html", location.href).href;
  }

  function posUrl() {
    return new URL("../owner/pos.html", location.href).href;
  }

  function isAdminPage(pageFile) {
    return location.pathname.includes("/pages/admin/") || ADMIN_ONLY_PAGES.includes(pageFile);
  }

  function applyRoleAccess(store, root) {
    const scope = root || document;
    const role = store && store.role ? store.role : "";
    document.body.dataset.inventurRole = role;

    I.$$("[data-admin-only]", scope).forEach(function (item) {
      item.hidden = !isAdminRole(role);
    });

    I.$$("[data-cashier-label]", scope).forEach(function (item) {
      item.hidden = !isCashierRole(role);
    });
  }

  async function checkAccess() {
    await I.auth.requireSession();
    if (!I.auth.hasConfig() || !I.db) return null;

    const store = isAdminPage(currentPageFile()) && I.db.currentMembership
      ? await I.db.currentMembership()
      : await I.db.currentStore();

    if (isAdminPage(currentPageFile()) && !isAdminRole(store && store.role)) {
      I.toast("Halaman ini hanya untuk admin atau owner.", "error");
      location.href = isCashierRole(store && store.role) ? posUrl() : dashboardUrl();
      return null;
    }

    if (currentPageFile() === "dashboard.html" && isCashierRole(store && store.role)) {
      location.href = posUrl();
      return null;
    }

    applyRoleAccess(store);
    return store;
  }

  I.ready(function () {
    checkAccess().catch(function (error) {
      I.toast(error.message || "Unable to verify access", "error");
    });
  });

  document.addEventListener("inventur:page:loaded", function () {
    checkAccess().catch(function (error) {
      I.toast(error.message || "Unable to verify access", "error");
    });
  });

  I.authGuard = {
    checkAccess: checkAccess,
    isAdminRole: isAdminRole,
    isCashierRole: isCashierRole,
    applyRoleAccess: applyRoleAccess,
  };
})();

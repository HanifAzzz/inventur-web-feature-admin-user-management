(function () {
  "use strict";

  const I = window.Inventur;

  function initDashboard(root) {
    const page = I.$(".dashboard-page", root || document);
    if (!page) return;

    const dateButton = I.$(".dashboard-greeting .page-actions .btn", page);
    const earning = I.$(".earning-card strong", page);
    const sales = I.$(".sales-card strong", page);
    const purchases = I.$(".purchase-card strong", page);
    const greeting = I.$(".dashboard-greeting h1", page);
    const earningNote = I.$(".earning-card span", page);
    const adminShortcut = I.$(".admin-shortcut", page);
    const adminTopbarLink = I.$(".admin-topbar-link");
    const ranges = ["week", "lastWeek", "month"];
    let rangeIndex = 0;
    let disposed = false;
    let loadId = 0;

    function formatDate(date) {
      return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    }

    function currentRange(mode) {
      const now = new Date();
      const start = new Date(now);
      const end = new Date(now);

      if (mode === "month") {
        start.setDate(1);
        end.setMonth(end.getMonth() + 1, 0);
      } else {
        const day = now.getDay() || 7;
        start.setDate(now.getDate() - day + 1);
        end.setDate(start.getDate() + 6);
        if (mode === "lastWeek") {
          start.setDate(start.getDate() - 7);
          end.setDate(end.getDate() - 7);
        }
      }

      return formatDate(start) + " - " + formatDate(end);
    }

    function setDateRange() {
      if (!dateButton) return;
      const icon = I.$("img", dateButton);
      dateButton.textContent = currentRange(ranges[rangeIndex]);
      if (icon) dateButton.prepend(icon);
    }

    async function refreshAdminAccess() {
      try {
        const store = I.db.currentMembership ? await I.db.currentMembership() : await I.db.currentStore();
        const canManageUsers = Boolean(I.authGuard && I.authGuard.isAdminRole(store && store.role));
        if (adminShortcut) adminShortcut.hidden = !canManageUsers;
        if (adminTopbarLink) adminTopbarLink.hidden = !canManageUsers;
      } catch (error) {
        if (adminShortcut) adminShortcut.hidden = true;
        if (adminTopbarLink) adminTopbarLink.hidden = true;
      }
    }

    async function refreshGreeting() {
      if (!greeting) return;
      try {
        const user = await I.db.currentUser();
        if (!user) return;
        const name = user.user_metadata.full_name || user.email || "User";
        greeting.innerHTML = "";
        greeting.appendChild(document.createTextNode("Hi " + name + ", "));
        const span = document.createElement("span");
        span.textContent = "here's what's happening with your store today.";
        greeting.appendChild(span);
      } catch (error) {
        return;
      }
    }

    async function refreshMetrics(showToast) {
      const requestId = ++loadId;
      try {
        const metrics = await I.db.dashboardMetrics();
        if (disposed || requestId !== loadId) return;
        if (earning) earning.textContent = I.formatMoney(metrics ? metrics.paid_sales_total : 0);
        if (sales) sales.textContent = String(metrics ? metrics.total_sales : 0);
        if (purchases) purchases.textContent = String(metrics ? metrics.total_stock : 0);
        if (earningNote) earningNote.textContent = "Live paid sales total from Supabase";
        if (showToast) I.toast("Dashboard loaded from Supabase");
      } catch (error) {
        if (disposed || requestId !== loadId) return;
        if (earning) earning.textContent = I.formatMoney(0);
        if (sales) sales.textContent = "0";
        if (purchases) purchases.textContent = "0";
        if (earningNote) earningNote.textContent = error.message || "Unable to load dashboard";
        I.toast(error.message || "Unable to load dashboard", "error");
      }
    }

    if (dateButton) {
      dateButton.addEventListener("click", function () {
        rangeIndex = (rangeIndex + 1) % ranges.length;
        setDateRange();
        refreshMetrics(false);
      });
    }

    function refreshHandler() {
      refreshAdminAccess();
      refreshGreeting();
      refreshMetrics(true);
    }

    document.addEventListener("inventur:refresh", refreshHandler);
    page.addEventListener("inventur:dispose", function () {
      disposed = true;
      loadId += 1;
      document.removeEventListener("inventur:refresh", refreshHandler);
    }, { once: true });

    setDateRange();
    if (earning) earning.textContent = I.formatMoney(0);
    if (sales) sales.textContent = "0";
    if (purchases) purchases.textContent = "0";
    refreshAdminAccess();
    refreshGreeting();
    refreshMetrics(false);
  }

  I.registerPage("dashboard", initDashboard);
  I.ready(initDashboard);
})();

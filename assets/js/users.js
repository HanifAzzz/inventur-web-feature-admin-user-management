(function () {
  "use strict";

  const I = window.Inventur;

  function initUsers(root) {
    const scope = root && root.querySelector ? root : document;
    const page = I.$(".users-page", scope);
    const table = I.$(".users-table", scope);
    if (!page || !table) return;

    const tbody = I.$("tbody", table);
    const search = I.$(".table-search input", page);
    const filterButtons = I.$$(".table-filters .btn", page);
    const rowSizeButton = I.$(".row-size .btn", page);
    const modal = I.$(".users-modal", page);
    const form = I.$(".user-form", page);
    let users = [];
    let query = "";
    let roleFilter = "All";
    let statusFilter = "All";
    let rowsPerPage = 10;
    let currentPage = 1;
    let currentUserId = "";
    let disposed = false;
    let loadId = 0;

    function initials(name, email) {
      const source = name && name !== "Unassigned user" ? name : email;
      return String(source || "User")
        .split(/[\s@._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(function (part) { return part.charAt(0).toUpperCase(); })
        .join("") || "U";
    }

    function niceRole(role) {
      return String(role || "cashier").charAt(0).toUpperCase() + String(role || "cashier").slice(1);
    }

    function formatDate(value) {
      if (!value) return "-";
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return "-";
      return new Intl.DateTimeFormat("en-US", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(date);
    }

    function userMatches(user) {
      const haystack = I.normalize([user.name, user.email, user.role].join(" "));
      const roleOk = roleFilter === "All" || user.role === roleFilter.toLowerCase();
      const statusOk = statusFilter === "All" || (statusFilter === "Active" ? user.is_active : !user.is_active);
      return haystack.includes(I.normalize(query)) && roleOk && statusOk;
    }

    function addCell(row, content, className) {
      const cell = document.createElement("td");
      if (className) cell.className = className;
      if (content instanceof Node) {
        cell.appendChild(content);
      } else {
        cell.textContent = content == null ? "" : String(content);
      }
      row.appendChild(cell);
      return cell;
    }

    function makeBadge(label, className) {
      const badge = document.createElement("span");
      badge.className = "badge " + className;
      badge.textContent = label;
      return badge;
    }

    function setRowSize(total) {
      const rowSize = I.$(".row-size", page);
      if (rowSizeButton) {
        const icon = I.$("img", rowSizeButton);
        rowSizeButton.textContent = rowsPerPage >= 999 ? "All " : rowsPerPage + " ";
        if (icon) rowSizeButton.appendChild(icon);
      }
      if (rowSize) rowSize.lastChild.textContent = " Entries (" + total + " shown)";
    }

    function renderMessage(message) {
      tbody.innerHTML = "";
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 6;
      cell.textContent = message;
      cell.style.textAlign = "center";
      cell.style.padding = "24px";
      row.appendChild(cell);
      tbody.appendChild(row);
      setRowSize(0);
    }

    function roleSelect(user) {
      const select = document.createElement("select");
      select.className = "role-select";
      select.dataset.userId = user.id;
      ["admin", "cashier"].forEach(function (role) {
        const option = document.createElement("option");
        option.value = role;
        option.textContent = niceRole(role);
        option.selected = user.role === role;
        select.appendChild(option);
      });
      select.disabled = user.role === "owner" || user.id === currentUserId;
      if (user.role === "owner") {
        const option = document.createElement("option");
        option.value = "owner";
        option.textContent = "Owner";
        option.selected = true;
        select.appendChild(option);
      }
      return select;
    }

    function statusButton(user) {
      const button = document.createElement("button");
      button.className = "status-action " + (user.is_active ? "active" : "inactive");
      button.type = "button";
      button.dataset.userId = user.id;
      button.textContent = user.is_active ? "Deactivate" : "Activate";
      button.disabled = user.id === currentUserId || user.role === "owner";
      return button;
    }

    function renderRows() {
      const matched = users.filter(userMatches);
      const visible = matched.slice((currentPage - 1) * rowsPerPage, (currentPage - 1) * rowsPerPage + rowsPerPage);
      tbody.innerHTML = "";

      if (!visible.length) {
        renderMessage("No users found");
        return;
      }

      visible.forEach(function (user) {
        const row = document.createElement("tr");
        row.dataset.id = user.id;

        const nameWrap = document.createElement("div");
        nameWrap.className = "name-cell";
        const avatar = document.createElement("span");
        avatar.className = "avatar";
        avatar.textContent = initials(user.name, user.email);
        const name = document.createElement("strong");
        name.textContent = user.name;
        nameWrap.appendChild(avatar);
        nameWrap.appendChild(name);
        addCell(row, nameWrap);

        addCell(row, user.email);
        addCell(row, makeBadge(niceRole(user.role), "badge-" + user.role));
        addCell(row, makeBadge(user.is_active ? "Active" : "Inactive", user.is_active ? "badge-active" : "badge-inactive"));
        addCell(row, formatDate(user.created_at));

        const actions = document.createElement("div");
        actions.className = "action-cell";
        actions.appendChild(roleSelect(user));
        actions.appendChild(statusButton(user));
        addCell(row, actions);
        tbody.appendChild(row);
      });

      setRowSize(matched.length);
    }

    function updateFilterButton(button, label, value) {
      const icon = I.$("img", button);
      button.textContent = label + ": " + value + " ";
      if (icon) button.appendChild(icon);
    }

    function openModal() {
      if (!modal) return;
      modal.hidden = false;
      const firstField = I.$("input", modal);
      if (firstField) firstField.focus();
    }

    function closeModal() {
      if (!modal) return;
      modal.hidden = true;
      if (form) form.reset();
    }

    async function loadUsers(showToast) {
      const requestId = ++loadId;
      renderMessage("Loading users from Supabase...");
      try {
        if (I.authGuard) await I.authGuard.checkAccess();
        const current = await I.db.currentUser();
        currentUserId = current ? current.id : "";
        users = await I.db.listStoreUsers();
        if (disposed || requestId !== loadId) return;
        currentPage = 1;
        renderRows();
        if (showToast) I.toast("Users loaded from Supabase");
      } catch (error) {
        if (disposed || requestId !== loadId) return;
        users = [];
        renderMessage(error.message || "Unable to load users");
        I.toast(error.message || "Unable to load users", "error");
      }
    }

    if (search) {
      search.addEventListener("input", I.debounce(function () {
        query = search.value;
        currentPage = 1;
        renderRows();
      }, 120));
    }

    if (filterButtons[0]) {
      I.makeDropdown(filterButtons[0], ["All", "Owner", "Admin", "Cashier"], function (value) {
        roleFilter = value;
        currentPage = 1;
        updateFilterButton(filterButtons[0], "Role", value);
        renderRows();
      });
    }

    if (filterButtons[1]) {
      I.makeDropdown(filterButtons[1], ["All", "Active", "Inactive"], function (value) {
        statusFilter = value;
        currentPage = 1;
        updateFilterButton(filterButtons[1], "Status", value);
        renderRows();
      });
    }

    if (rowSizeButton) {
      I.makeDropdown(rowSizeButton, ["5", "10", "All"], function (value) {
        rowsPerPage = value === "All" ? 999 : Number(value);
        currentPage = 1;
        renderRows();
      });
    }

    page.addEventListener("click", function (event) {
      if (event.target.closest(".js-open-user-modal")) openModal();
      if (event.target.closest(".js-close-user-modal")) closeModal();
    });

    page.addEventListener("change", async function (event) {
      const select = event.target.closest(".role-select");
      if (!select) return;
      const user = users.find(function (item) { return item.id === select.dataset.userId; });
      if (!user) return;
      const previousRole = user.role;

      try {
        await I.db.updateStoreUserRole(user.id, select.value);
        user.role = select.value;
        renderRows();
        I.toast("Role updated");
      } catch (error) {
        select.value = previousRole;
        I.toast(error.message || "Unable to update role", "error");
      }
    });

    table.addEventListener("click", async function (event) {
      const button = event.target.closest(".status-action");
      if (!button) return;
      const user = users.find(function (item) { return item.id === button.dataset.userId; });
      if (!user) return;

      try {
        await I.db.setStoreUserActive(user.id, !user.is_active);
        user.is_active = !user.is_active;
        renderRows();
        I.toast(user.is_active ? "User activated" : "User deactivated");
      } catch (error) {
        I.toast(error.message || "Unable to update status", "error");
      }
    });

    if (form) {
      form.addEventListener("submit", async function (event) {
        event.preventDefault();
        const payload = {
          name: form.elements.name.value.trim(),
          email: form.elements.email.value.trim(),
          role: form.elements.role.value,
        };

        try {
          await I.db.createStoreUser(payload);
          closeModal();
          loadUsers(true);
        } catch (error) {
          I.toast(error.message || "Backend API belum tersedia untuk create user", "warn");
        }
      });
    }

    function refreshHandler() {
      if (search) search.value = "";
      query = "";
      roleFilter = "All";
      statusFilter = "All";
      currentPage = 1;
      if (filterButtons[0]) updateFilterButton(filterButtons[0], "Role", "All");
      if (filterButtons[1]) updateFilterButton(filterButtons[1], "Status", "All");
      loadUsers(true);
    }

    document.addEventListener("inventur:refresh", refreshHandler);
    page.addEventListener("inventur:dispose", function () {
      disposed = true;
      loadId += 1;
      document.removeEventListener("inventur:refresh", refreshHandler);
    }, { once: true });

    loadUsers(false);
  }

  I.registerPage("users", initUsers);
  I.ready(initUsers);
})();

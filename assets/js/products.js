(function () {
  "use strict";

  const I = window.Inventur;

  function initProducts(root) {
    const scope = root || document;
    const page = I.$(".products-page", scope);
    const table = I.$(".products-table", scope);
    if (!page || !table) return;

    const tbody = I.$("tbody", table);
    const search = I.$(".table-search input", page);
    const filterButtons = I.$$(".table-filters .btn", page);
    const rowSizeButton = I.$(".row-size .btn", page);
    let products = [];
    let query = "";
    let category = "All";
    let brand = "All";
    let referenceCategories = [];
    let referenceBrands = [];
    let rowsPerPage = 10;
    let currentPage = 1;
    let canManageProducts = false;
    let disposed = false;
    let loadId = 0;

    function categoryName(product) {
      return product.categories ? product.categories.name : "";
    }

    function brandName(product) {
      return product.brands ? product.brands.name : "";
    }

    function unitName(product) {
      return product.units ? product.units.abbreviation : "Pc";
    }

    function productMatches(product) {
      const haystack = I.normalize([product.sku, product.name, categoryName(product), brandName(product)].join(" "));
      const categoryOk = category === "All" || categoryName(product) === category;
      const brandOk = brand === "All" || brandName(product) === brand;
      return haystack.includes(I.normalize(query)) && categoryOk && brandOk;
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

    function initials(name) {
      return String(name || "User")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(function (part) { return part.charAt(0).toUpperCase(); })
        .join("") || "U";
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

    function iconButton(src) {
      const button = document.createElement("button");
      button.className = "action-btn";
      button.type = "button";
      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      button.appendChild(img);
      return button;
    }

    function renderRows() {
      const matched = products.filter(productMatches);
      const visible = matched.slice((currentPage - 1) * rowsPerPage, (currentPage - 1) * rowsPerPage + rowsPerPage);
      tbody.innerHTML = "";

      if (!visible.length) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 10;
        cell.textContent = "No products found";
        cell.style.textAlign = "center";
        cell.style.padding = "24px";
        row.appendChild(cell);
        tbody.appendChild(row);
        setRowSize(0);
        return;
      }

      visible.forEach(function (product) {
        const row = document.createElement("tr");
        row.dataset.id = product.id;

        const check = document.createElement("span");
        check.className = "check-box";
        addCell(row, check);
        addCell(row, product.sku);

        const nameWrap = document.createElement("div");
        nameWrap.className = "name-cell";
        const thumb = document.createElement("span");
        thumb.className = "item-thumb";
        if (product.image_url) {
          const img = document.createElement("img");
          img.src = product.image_url;
          img.alt = "";
          thumb.appendChild(img);
        }
        const strong = document.createElement("strong");
        strong.textContent = product.name;
        nameWrap.appendChild(thumb);
        nameWrap.appendChild(strong);
        addCell(row, nameWrap);

        addCell(row, categoryName(product) || "-");
        addCell(row, brandName(product) || "-");
        addCell(row, I.formatMoney(product.price));
        addCell(row, unitName(product));
        addCell(row, product.stock_quantity);

        const creator = document.createElement("div");
        creator.className = "creator-cell";
        const avatar = document.createElement("span");
        avatar.className = "avatar";
        avatar.textContent = initials(product.created_by);
        creator.appendChild(avatar);
        creator.appendChild(document.createTextNode("Supabase"));
        addCell(row, creator);

        const actions = document.createElement("td");
        actions.className = "action-cell";
        actions.appendChild(iconButton("../../assets/img/icons/eye.svg"));
        if (canManageProducts) {
          actions.appendChild(iconButton("../../assets/img/icons/edit.svg"));
          actions.appendChild(iconButton("../../assets/img/icons/trashcan.svg"));
        }
        row.appendChild(actions);
        tbody.appendChild(row);
      });

      I.initCheckBoxes(tbody);
      setRowSize(matched.length);
    }

    function renderMessage(message) {
      tbody.innerHTML = "";
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 10;
      cell.textContent = message;
      cell.style.textAlign = "center";
      cell.style.padding = "24px";
      row.appendChild(cell);
      tbody.appendChild(row);
      setRowSize(0);
    }

    function referenceValues(items, field) {
      const values = items.map(function (item) {
        return item[field || "name"];
      }).filter(Boolean);
      return ["All"].concat(Array.from(new Set(values)).sort());
    }

    function updateFilterButton(button, label, value) {
      const icon = I.$("img", button);
      button.textContent = label + ": " + value + " ";
      if (icon) button.appendChild(icon);
    }

    async function loadProducts(showToast) {
      const requestId = ++loadId;
      renderMessage("Loading products from Supabase...");
      try {
        const store = I.db.currentMembership ? await I.db.currentMembership() : await I.db.currentStore();
        canManageProducts = Boolean(I.authGuard && I.authGuard.isAdminRole(store && store.role));
        I.$$(".products-actions .btn-primary", page).forEach(function (link) {
          link.hidden = !canManageProducts;
        });

        const results = await Promise.all([
          I.db.listProducts(),
          I.db.listReferenceData(),
        ]);
        if (disposed || requestId !== loadId) return;
        products = results[0];
        referenceCategories = results[1].categories || [];
        referenceBrands = results[1].brands || [];
        currentPage = 1;
        renderRows();
        if (showToast) I.toast("Products loaded from Supabase");
      } catch (error) {
        if (disposed || requestId !== loadId) return;
        products = [];
        renderMessage(error.message || "Unable to load products");
        I.toast(error.message || "Unable to load products", "error");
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
      I.makeDropdown(filterButtons[0], function () { return referenceValues(referenceCategories); }, function (value) {
        category = value;
        currentPage = 1;
        updateFilterButton(filterButtons[0], "Category", value);
        renderRows();
      });
    }

    if (filterButtons[1]) {
      I.makeDropdown(filterButtons[1], function () { return referenceValues(referenceBrands); }, function (value) {
        brand = value;
        currentPage = 1;
        updateFilterButton(filterButtons[1], "Brand", value);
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

    table.addEventListener("click", async function (event) {
      const button = event.target.closest(".action-btn");
      if (!button) return;
      const row = event.target.closest("tr");
      const product = products.find(function (item) { return item.id === row.dataset.id; });
      if (!product) return;
      const icon = I.$("img", button);
      const src = icon ? icon.getAttribute("src") || "" : "";

      if (src.includes("trashcan")) {
        if (!canManageProducts) {
          I.toast("Kasir tidak bisa menghapus produk.", "error");
          return;
        }
        try {
          await I.db.deleteProduct(product.id);
          products = products.filter(function (item) { return item.id !== product.id; });
          renderRows();
          I.toast(product.name + " deleted from Supabase");
        } catch (error) {
          I.toast(error.message || "Unable to delete product", "error");
        }
      } else if (src.includes("edit")) {
        if (!canManageProducts) {
          I.toast("Kasir tidak bisa mengubah harga atau data produk.", "error");
          return;
        }
        I.loadAppPage("./create-product.html?sku=" + encodeURIComponent(product.sku));
      } else {
        I.toast(product.name + " stock: " + product.stock_quantity + " pcs");
      }
    });

    function refreshHandler() {
      if (search) search.value = "";
      query = "";
      category = "All";
      brand = "All";
      currentPage = 1;
      if (filterButtons[0]) updateFilterButton(filterButtons[0], "Category", "All");
      if (filterButtons[1]) updateFilterButton(filterButtons[1], "Brand", "All");
      loadProducts(true);
    }

    document.addEventListener("inventur:refresh", refreshHandler);
    page.addEventListener("inventur:dispose", function () {
      disposed = true;
      loadId += 1;
      document.removeEventListener("inventur:refresh", refreshHandler);
    }, { once: true });

    loadProducts(false);
  }

  I.registerPage("products", initProducts);
  I.ready(initProducts);
})();

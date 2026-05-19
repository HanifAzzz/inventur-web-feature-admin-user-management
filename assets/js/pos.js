(function () {
  "use strict";

  const I = window.Inventur;

  I.ready(function () {
    const screen = I.$(".pos-screen");
    if (!screen) return;

    const productsWrap = I.$(".pos-products", screen);
    const categoriesWrap = I.$(".pos-categories", screen);
    const search = I.$(".pos-products-head input", screen);
    const added = I.$(".pos-added", screen);
    const addedHeader = I.$(".pos-added h3 span", screen);
    const clearAll = I.$(".pos-added button", screen);
    const emptyState = I.$(".pos-empty", screen);
    const totalButton = I.$(".pos-total", screen);
    const discountInput = I.$(".pos-billing-fields input", screen);
    const shippingSelect = I.$$(".pos-billing-fields select", screen)[1];
    const taxSelect = I.$$(".pos-billing-fields select", screen)[0];
    const customerSelect = I.$(".pos-customer select:first-child", screen);
    const productSelect = I.$(".pos-customer select:last-child", screen);
    const orderId = I.$(".pos-order-head p", screen);
    const damageModal = I.$(".pos-damage-modal", screen);
    const damageForm = I.$(".pos-damage-form", screen);
    const damageProductSelect = damageForm ? damageForm.elements.product_id : null;
    const printButton = I.$(".js-print-receipt", screen);
    const order = new Map();
    let products = [];
    let categories = [];
    let customers = [];
    let category = "All Categories";
    let invoiceNumber = "INV-" + Date.now();
    let lastReceipt = null;

    function categoryName(product) {
      return product.categories ? product.categories.name : "Uncategorized";
    }

    function productImage(product) {
      return product.image_url || "../../assets/img/icons/photo.svg";
    }

    function currentPaymentMethod() {
      const active = I.$(".pos-payment-methods button.active", screen);
      const label = I.normalize(active ? I.text(active) : "cash");
      if (label.includes("debit")) return "debit_card";
      if (label.includes("scan")) return "scan";
      return "cash";
    }

    function moneyValue(selectOrInput) {
      return Number(selectOrInput && selectOrInput.value) || 0;
    }

    function totals() {
      const subtotal = Array.from(order.values()).reduce(function (sum, item) {
        return sum + item.price * item.qty;
      }, 0);
      const discount = subtotal * (moneyValue(discountInput) / 100);
      const shipping = moneyValue(shippingSelect);
      const tax = taxSelect && taxSelect.value === "10%" ? subtotal * 0.1 : 0;
      return {
        subtotal: subtotal,
        discount: discount,
        shipping: shipping,
        tax: tax,
        total: Math.max(0, subtotal - discount + shipping + tax),
      };
    }

    function updateTotal() {
      const total = totals();
      if (totalButton) totalButton.textContent = "Grand Total : " + I.formatMoney(total.total);
    }

    function ensureList() {
      let list = I.$(".js-pos-order-list", added);
      if (!list) {
        list = document.createElement("div");
        list.className = "js-pos-order-list";
        list.style.cssText = "display:grid;gap:10px;margin-top:12px;";
        added.appendChild(list);
      }
      return list;
    }

    function renderOrder() {
      const list = ensureList();
      list.innerHTML = "";
      const items = Array.from(order.values());
      if (addedHeader) addedHeader.textContent = String(items.reduce(function (sum, item) { return sum + item.qty; }, 0));
      if (emptyState) emptyState.hidden = items.length > 0;

      items.forEach(function (item) {
        const row = document.createElement("article");
        row.style.cssText =
          "display:grid;grid-template-columns:44px 1fr auto;align-items:center;gap:10px;padding:10px;border:1px solid #e5e7eb;border-radius:8px;background:#fff;";
        row.innerHTML =
          '<img src="' +
          item.image +
          '" alt="" style="width:44px;height:44px;object-fit:contain;border-radius:7px;background:#f8fafc">' +
          '<div style="min-width:0"><strong style="display:block;font-size:13px;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></strong><span style="font-size:12px;color:#64748b"></span></div>' +
          '<div style="display:flex;align-items:center;gap:6px"><button type="button" data-action="minus">-</button><b></b><button type="button" data-action="plus">+</button><button type="button" data-action="remove">x</button></div>';
        I.$("strong", row).textContent = item.name;
        I.$("span", row).textContent = I.formatMoney(item.price);
        I.$("b", row).textContent = item.qty;
        I.$$("button", row).forEach(function (button) {
          button.style.cssText = "width:26px;height:26px;border:1px solid #e5e7eb;border-radius:6px;background:#fff;cursor:pointer;";
          button.addEventListener("click", function () {
            if (button.dataset.action === "plus") item.qty += 1;
            if (button.dataset.action === "minus") item.qty -= 1;
            if (button.dataset.action === "remove" || item.qty <= 0) order.delete(item.id);
            renderOrder();
          });
        });
        list.appendChild(row);
      });

      updateTotal();
    }

    function addProduct(product) {
      const stock = Number(product.stock_quantity) || 0;
      const current = order.get(product.id) || {
        id: product.id,
        name: product.name,
        price: Number(product.price) || 0,
        image: productImage(product),
        stock: stock,
        qty: 0,
      };
      if (current.qty >= stock) {
        I.toast("Stock " + product.name + " tidak cukup.", "warn");
        return;
      }
      current.qty += 1;
      order.set(product.id, current);
      renderOrder();
    }

    function productMatches(product) {
      const q = I.normalize(search ? search.value : "");
      const categoryOk = category === "All Categories" || I.normalize(categoryName(product)) === I.normalize(category);
      return categoryOk && I.normalize([product.sku, product.item_code, product.name, categoryName(product)].join(" ")).includes(q);
    }

    function renderProducts() {
      productsWrap.innerHTML = "";
      const visible = products.filter(productMatches);

      if (!visible.length) {
        const empty = document.createElement("p");
        empty.textContent = "No products available";
        empty.style.cssText = "grid-column:1/-1;margin:0;padding:20px;color:#64748b;font-weight:700;";
        productsWrap.appendChild(empty);
      }

      visible.forEach(function (product) {
        const card = document.createElement("article");
        card.className = "pos-product";
        card.style.cursor = "pointer";
        card.innerHTML =
          '<img alt=""><span></span><strong></strong><div><em></em><b></b></div>';
        I.$("img", card).src = productImage(product);
        I.$("span", card).textContent = categoryName(product);
        I.$("strong", card).textContent = product.name;
        I.$("em", card).textContent = (product.stock_quantity || 0) + " Pcs";
        I.$("b", card).textContent = I.formatMoney(product.price);
        if ((Number(product.stock_quantity) || 0) <= 0) {
          card.classList.add("is-empty");
          card.style.cursor = "not-allowed";
        }
        card.addEventListener("click", function () {
          addProduct(product);
        });
        productsWrap.appendChild(card);
      });

      if (productSelect) {
        productSelect.innerHTML = "<option value=''>Search Products</option>";
        products.forEach(function (product) {
          const option = document.createElement("option");
          option.textContent = product.name;
          option.value = product.id;
          option.disabled = (Number(product.stock_quantity) || 0) <= 0;
          productSelect.appendChild(option);
        });
      }

      renderDamageOptions();
    }

    function renderDamageOptions() {
      if (!damageProductSelect) return;
      damageProductSelect.innerHTML = "<option value=''>Choose Product</option>";
      products.forEach(function (product) {
        const option = document.createElement("option");
        option.value = product.id;
        option.textContent = product.name + " - Stock " + (product.stock_quantity || 0);
        option.disabled = (Number(product.stock_quantity) || 0) <= 0;
        damageProductSelect.appendChild(option);
      });
    }

    function renderListMessage(container, message) {
      if (!container) return;
      container.innerHTML = "";
      const empty = document.createElement("p");
      empty.textContent = message;
      empty.style.cssText = "grid-column:1/-1;margin:0;padding:20px;color:#64748b;font-weight:700;";
      container.appendChild(empty);
    }

    function renderCategories() {
      const counts = products.reduce(function (map, product) {
        const name = categoryName(product);
        map[name] = (map[name] || 0) + 1;
        return map;
      }, {});
      const names = ["All Categories"].concat(categories.map(function (item) {
        return item.name;
      }).filter(Boolean).sort());
      if (counts.Uncategorized && !names.includes("Uncategorized")) names.push("Uncategorized");
      categoriesWrap.innerHTML = "";

      names.forEach(function (name, index) {
        const button = document.createElement("button");
        button.className = "pos-category" + (index === 0 ? " active" : "");
        button.type = "button";
        button.innerHTML = '<img src="../../assets/img/categories/Icon categories.svg" alt="" /><strong></strong><span></span>';
        I.$("strong", button).textContent = name;
        I.$("span", button).textContent = (name === "All Categories" ? products.length : (counts[name] || 0)) + " Items";
        button.addEventListener("click", function () {
          I.$$(".pos-category", categoriesWrap).forEach(function (item) { item.classList.remove("active"); });
          button.classList.add("active");
          category = name;
          renderProducts();
        });
        categoriesWrap.appendChild(button);
      });
    }

    function renderCustomers() {
      if (!customerSelect) return;
      customerSelect.innerHTML = "";
      if (!customers.length) {
        const option = document.createElement("option");
        option.textContent = "No customers found";
        option.value = "";
        customerSelect.appendChild(option);
        return;
      }
      customers.forEach(function (customer) {
        const option = document.createElement("option");
        option.textContent = customer.name;
        option.value = customer.id;
        customerSelect.appendChild(option);
      });
    }

    function openDamageModal() {
      if (!damageModal) return;
      renderDamageOptions();
      damageModal.hidden = false;
      if (damageProductSelect) damageProductSelect.focus();
    }

    function closeDamageModal() {
      if (!damageModal) return;
      damageModal.hidden = true;
      if (damageForm) damageForm.reset();
    }

    function receiptMarkup(receipt) {
      const items = (receipt.items || []).map(function (item) {
        return "<tr><td>" + item.product_name + "</td><td>" + item.quantity + "</td><td>" + I.formatMoney(item.unit_price) + "</td><td>" + I.formatMoney(item.total) + "</td></tr>";
      }).join("");
      return "<!doctype html><html><head><title>Receipt</title><style>body{font-family:Arial,sans-serif;margin:24px;color:#111827}h1{font-size:20px;margin:0 0 4px}p{margin:2px 0;color:#4b5563}table{width:100%;border-collapse:collapse;margin:18px 0}th,td{padding:8px;border-bottom:1px solid #e5e7eb;text-align:left;font-size:13px}th:last-child,td:last-child{text-align:right}.total{font-size:18px;font-weight:700;text-align:right}@media print{button{display:none}}</style></head><body><h1>Inventur Receipt</h1><p>" + receipt.invoice_number + "</p><p>" + new Date(receipt.created_at || Date.now()).toLocaleString("id-ID") + "</p><table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>" + items + "</tbody></table><p>Subtotal: " + I.formatMoney(receipt.subtotal) + "</p><p>Tax: " + I.formatMoney(receipt.tax) + "</p><p>Discount: " + I.formatMoney(receipt.discount) + "</p><p>Shipping: " + I.formatMoney(receipt.shipping) + "</p><p class='total'>Grand Total: " + I.formatMoney(receipt.total) + "</p><button onclick='window.print()'>Print</button><script>window.onload=function(){window.print()}</script></body></html>";
    }

    function printReceipt() {
      if (!lastReceipt) {
        I.toast("Belum ada struk transaksi untuk dicetak.", "warn");
        return;
      }
      const receiptWindow = window.open("", "_blank", "width=420,height=640");
      if (!receiptWindow) {
        I.toast("Popup print diblokir browser.", "error");
        return;
      }
      receiptWindow.document.open();
      receiptWindow.document.write(receiptMarkup(lastReceipt));
      receiptWindow.document.close();
    }

    async function loadData(showToast) {
      renderListMessage(categoriesWrap, "Loading categories from Supabase...");
      renderListMessage(productsWrap, "Loading products from Supabase...");
      try {
        const refs = await I.db.listReferenceData();
        categories = refs.categories || [];
        customers = refs.customers || [];
        products = await I.db.listProducts();
        renderCustomers();
        renderCategories();
        renderProducts();
        if (showToast) I.toast("POS data loaded from Supabase");
      } catch (error) {
        products = [];
        categories = [];
        customers = [];
        renderCustomers();
        renderListMessage(categoriesWrap, error.message || "Unable to load POS categories");
        renderListMessage(productsWrap, error.message || "Unable to load POS products");
        I.toast(error.message || "Unable to load POS data", "error");
      }
    }

    async function completeSale(status) {
      if (!order.size) {
        I.toast("Add products before continuing", "warn");
        return;
      }

      const total = totals();
      const items = Array.from(order.values()).map(function (item) {
        return {
          product_id: item.id,
          product_name: item.name,
          quantity: item.qty,
          unit_price: item.price,
          total: item.price * item.qty,
        };
      });

      try {
        const savedSale = await I.db.createSale({
          customer_id: customerSelect && customerSelect.value ? customerSelect.value : null,
          invoice_number: invoiceNumber,
          subtotal: total.subtotal,
          tax: total.tax,
          discount: total.discount,
          shipping: total.shipping,
          total: total.total,
          payment_method: currentPaymentMethod(),
          status: status,
          paid_at: status === "paid" ? new Date().toISOString() : null,
        }, items);
        lastReceipt = Object.assign({}, savedSale, {
          subtotal: total.subtotal,
          tax: total.tax,
          discount: total.discount,
          shipping: total.shipping,
          total: total.total,
          items: items,
        });
        if (printButton) printButton.disabled = false;
        I.toast(status === "paid" ? "Payment saved to Supabase" : "Order held in Supabase");
        order.clear();
        invoiceNumber = "INV-" + Date.now();
        if (orderId) orderId.textContent = "Id : #" + invoiceNumber.replace("INV-", "");
        renderOrder();
        await loadData(false);
      } catch (error) {
        I.toast(error.message || "Unable to save sale", "error");
      }
    }

    if (search) {
      search.addEventListener("input", I.debounce(renderProducts, 120));
      search.addEventListener("keydown", function (event) {
        if (event.key !== "Enter") return;
        event.preventDefault();
        const q = I.normalize(search.value);
        const product = products.find(function (item) {
          return I.normalize(item.sku) === q ||
            I.normalize(item.item_code) === q ||
            I.normalize(item.name) === q;
        });
        if (!product) {
          I.toast("Product not found for this scan/input.", "warn");
          return;
        }
        addProduct(product);
        search.value = "";
        renderProducts();
      });
    }
    if (discountInput) discountInput.addEventListener("input", updateTotal);
    if (shippingSelect) shippingSelect.addEventListener("change", updateTotal);
    if (taxSelect) {
      taxSelect.innerHTML = "<option>Choose</option><option>10%</option>";
      taxSelect.addEventListener("change", updateTotal);
    }
    if (shippingSelect) shippingSelect.innerHTML = "<option>0</option><option>5</option><option>10</option><option>25</option>";

    if (productSelect) {
      productSelect.addEventListener("change", function () {
        const product = products.find(function (item) { return item.id === productSelect.value; });
        if (product) addProduct(product);
        productSelect.selectedIndex = 0;
      });
    }

    I.$$(".pos-payment-methods button", screen).forEach(function (button) {
      button.addEventListener("click", function () {
        I.$$(".pos-payment-methods button", screen).forEach(function (item) { item.classList.remove("active"); });
        button.classList.add("active");
      });
    });

    if (clearAll) clearAll.addEventListener("click", function () {
      order.clear();
      renderOrder();
    });

    screen.addEventListener("click", function (event) {
      if (event.target.closest(".js-open-damage-modal")) openDamageModal();
      if (event.target.closest(".js-close-damage-modal")) closeDamageModal();
    });

    if (damageForm) {
      damageForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const productId = damageForm.elements.product_id.value;
        const quantity = Number(damageForm.elements.quantity.value) || 0;
        const reason = damageForm.elements.reason.value;
        const notes = damageForm.elements.notes.value.trim();
        if (!productId || quantity <= 0) {
          I.toast("Pilih produk dan jumlah yang valid.", "error");
          return;
        }

        try {
          await I.db.reportDamagedStock(productId, quantity, reason, notes);
          closeDamageModal();
          I.toast("Stock damaged/expired saved");
          await loadData(false);
        } catch (error) {
          I.toast(error.message || "Unable to save damaged stock", "error");
        }
      });
    }

    const trash = I.$(".pos-order-head button", screen);
    if (trash) trash.addEventListener("click", function () {
      order.clear();
      renderOrder();
      I.toast("Order cleared");
    });

    I.$$(".pos-actions .pos-action", screen).forEach(function (button) {
      button.addEventListener("click", function () {
        const label = I.text(button);
        if (label.includes("Reset")) {
          order.clear();
          if (search) search.value = "";
          category = "All Categories";
          renderOrder();
          renderCategories();
          renderProducts();
          I.toast("POS reset");
        } else if (label.includes("Transaction")) {
          invoiceNumber = "INV-" + Date.now();
          if (orderId) orderId.textContent = "Id : #" + invoiceNumber.replace("INV-", "");
          I.toast("Transaction " + invoiceNumber + " started");
        } else {
          I.toast(order.size + " product type(s) in current order");
        }
      });
    });

    I.$$(".pos-final-actions button", screen).forEach(function (button) {
      button.addEventListener("click", function () {
        const action = I.text(button);
        if (action.includes("Payment")) {
          completeSale("paid");
        } else if (action.includes("Void")) {
          order.clear();
          renderOrder();
          I.toast("Order voided");
        } else if (action.includes("Print")) {
          printReceipt();
        } else {
          completeSale("held");
        }
      });
    });

    if (orderId) orderId.textContent = "Id : #" + invoiceNumber.replace("INV-", "");
    if (printButton) printButton.disabled = true;
    renderOrder();
    loadData(false);
  });
})();

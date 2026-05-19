(function () {
  "use strict";

  const I = window.Inventur;

  function initCreateProduct(root) {
    const form = I.$(".create-form", root || document);
    if (!form) return;

    const fields = I.$$(".field, .select-field, textarea", form);
    const productName = labeledInput("Product Name");
    const slug = labeledInput("Slug");
    const sku = labeledInput("SKU");
    const itemCode = labeledInput("Item Code");
    const addButton = Array.from(I.$$(".form-actions .btn", form)).find(function (button) {
      return I.text(button) === "Add Product";
    });
    const cancelButton = Array.from(I.$$(".form-actions .btn", form)).find(function (button) {
      return I.text(button) === "Cancel";
    });
    const uploadButton = I.$(".upload-box", form);
    const description = I.$(".editor textarea", form);
    const descriptionHint = I.$(".description-label small", form);
    let selectedImageUrl = "";
    let referenceData = { categories: [], subCategories: [], brands: [], units: [], warehouses: [] };

    function labeledInput(labelText) {
      const label = I.$$(".field-label", form).find(function (label) {
        return I.text(label).replace("*", "").trim() === labelText;
      });
      return label ? label.closest("label").querySelector("input, select, textarea") : null;
    }

    function populateSelect(labelText, options) {
      const select = labeledInput(labelText);
      if (!select || select.tagName !== "SELECT") return;
      select.innerHTML = "";
      options.forEach(function (option) {
        const value = typeof option === "object" ? option.value : option;
        const label = typeof option === "object" ? option.label : option;
        const node = document.createElement("option");
        node.value = label === "Select" ? "" : value;
        node.textContent = label;
        select.appendChild(node);
      });
    }

    function referenceOptions(items, labelField, emptyLabel) {
      return [{ label: emptyLabel || "Select", value: "" }].concat(items.map(function (item) {
        return { label: item[labelField || "name"], value: item.id };
      }));
    }

    function updateSubCategoryOptions(categoryId) {
      const select = labeledInput("Sub Category");
      if (!select) return;
      const subCategories = (referenceData.subCategories || []).filter(function (item) {
        return !categoryId || item.category_id === categoryId;
      });
      populateSelect("Sub Category", referenceOptions(
        subCategories,
        "name",
        subCategories.length ? "Select" : "No sub categories"
      ));
      select.disabled = subCategories.length === 0;
    }

    async function loadReferences() {
      populateSelect("Selling Type", ["Select", "Retail", "Wholesale"]);
      populateSelect("Barcode Symbology", ["Select", "Code 128", "Code 39", "EAN-13"]);
      populateSelect("Tax Type", ["Select", "Exclusive", "Inclusive"]);
      populateSelect("Discount Type", ["Select", "Percentage", "Fixed"]);
      populateSelect("Warranty", ["Select", "No Warranty", "6 Months", "1 Year", "2 Years"]);

      try {
        const store = await I.db.currentStore();
        const refs = await I.db.listReferenceData();
        referenceData = refs;
        populateSelect("Store", store ? [{ label: store.name, value: store.id }] : [{ label: "Select", value: "" }]);
        populateSelect("Warehouse", referenceOptions(refs.warehouses));
        populateSelect("Category", referenceOptions(refs.categories));
        populateSelect("Brand", referenceOptions(refs.brands));
        populateSelect("Unit", referenceOptions(refs.units, "abbreviation"));
        updateSubCategoryOptions("");
      } catch (error) {
        I.toast(error.message || "Unable to load Supabase references", "error");
      }
    }

    function markInvalid(input, invalid) {
      input.style.borderColor = invalid ? "#ef4444" : "";
      input.style.boxShadow = invalid ? "0 0 0 3px rgba(239,68,68,.10)" : "";
    }

    function validate() {
      let valid = true;
      I.$$(".required", form).forEach(function (required) {
        const input = required.closest("label") ? required.closest("label").querySelector("input, select, textarea") : null;
        if (!input) return;
        const invalid = !String(input.value || "").trim();
        markInvalid(input, invalid);
        if (invalid) valid = false;
      });
      return valid;
    }

    function updateDescriptionCount() {
      if (!description || !descriptionHint) return;
      const words = I.normalize(description.value).split(" ").filter(Boolean);
      if (words.length > 60) {
        description.value = words.slice(0, 60).join(" ");
      }
      descriptionHint.textContent = Math.min(words.length, 60) + "/60 Words";
    }

    if (productName && slug) {
      productName.addEventListener("input", function () {
        if (!slug.dataset.touched) slug.value = I.slugify(productName.value);
      });
      slug.addEventListener("input", function () {
        slug.dataset.touched = "true";
        slug.value = I.slugify(slug.value);
      });
    }

    const categorySelect = labeledInput("Category");
    if (categorySelect) {
      categorySelect.addEventListener("change", function () {
        updateSubCategoryOptions(categorySelect.value);
      });
    }

    I.$$(".input-action button", form).forEach(function (button) {
      button.addEventListener("click", function () {
        const input = button.closest(".input-action").querySelector("input");
        input.value = input === sku ? I.randomCode("SKU-", 5) : I.randomCode("ITM-", 6);
        markInvalid(input, false);
      });
    });

    I.$$(".form-card > header", form).forEach(function (header) {
      header.style.cursor = "pointer";
      header.addEventListener("click", function () {
        const card = header.closest(".form-card");
        Array.from(card.children).forEach(function (child, index) {
          if (index > 0) child.hidden = !child.hidden;
        });
      });
    });

    I.$$(".custom-checks input", form).forEach(function (checkbox) {
      checkbox.addEventListener("change", function () {
        const label = I.text(checkbox.closest("label"));
        const target = labeledInput(label.replace(/ies$/, "y"));
        if (target) {
          target.disabled = !checkbox.checked;
          target.closest("label").style.opacity = checkbox.checked ? "1" : ".48";
        }
      });
    });

    if (description) {
      description.addEventListener("input", updateDescriptionCount);
      updateDescriptionCount();
    }

    I.$$(".editor-toolbar > *", form).forEach(function (tool) {
      tool.addEventListener("click", function () {
        if (!description) return;
        const selected = description.value.slice(description.selectionStart, description.selectionEnd) || "text";
        const token = I.text(tool).toLowerCase();
        const wrapped = token === "b" ? "**" + selected + "**" : token === "i" ? "_" + selected + "_" : token === "u" ? "<u>" + selected + "</u>" : selected;
        description.setRangeText(wrapped, description.selectionStart, description.selectionEnd, "end");
        description.focus();
        updateDescriptionCount();
      });
    });

    if (uploadButton) {
      uploadButton.addEventListener("click", function () {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/*";
        input.addEventListener("change", function () {
          const file = input.files && input.files[0];
          if (!file) return;
          uploadButton.innerHTML = "";
          const label = document.createElement("span");
          label.textContent = file.name;
          uploadButton.appendChild(label);
          selectedImageUrl = "";
          I.toast("Image selected locally. Storage upload is not enabled yet.");
        });
        input.click();
      });
    }

    if (cancelButton) {
      cancelButton.addEventListener("click", function () {
        I.loadAppPage("./products.html");
      });
    }

    if (addButton) {
      addButton.addEventListener("click", async function () {
        if (!validate()) {
          I.toast("Please complete all required product fields", "error");
          return;
        }

        function value(labelText) {
          const input = labeledInput(labelText);
          return input ? String(input.value || "").trim() : "";
        }

        addButton.disabled = true;
        try {
          const payload = {
            category_id: value("Category") || null,
            brand_id: value("Brand") || null,
            unit_id: value("Unit") || null,
            warehouse_id: value("Warehouse") || null,
            sku: value("SKU"),
            item_code: value("Item Code"),
            name: value("Product Name"),
            slug: value("Slug") || I.slugify(value("Product Name")),
            description: description ? description.value : "",
            image_url: selectedImageUrl,
            selling_type: I.normalize(value("Selling Type")) || "retail",
            price: Number(value("Price")) || 0,
            cost: 0,
            stock_quantity: Number(value("Quantity")) || 0,
            min_stock: Number(value("Quantity Alert")) || 0,
            tax_type: I.normalize(value("Tax Type")) || "exclusive",
            discount_type: I.normalize(value("Discount Type")) || "percentage",
            discount_value: Number(value("Discount Value")) || 0,
          };
          const subCategoryId = value("Sub Category");
          if (subCategoryId) payload.sub_category_id = subCategoryId;
          await I.db.createProduct(payload);
          I.toast("Product saved to Supabase");
          I.loadAppPage("./products.html");
        } catch (error) {
          I.toast(error.message || "Unable to save product", "error");
          addButton.disabled = false;
        }
      });
    }

    loadReferences();

    if (!sku || !sku.value) {
      if (sku) sku.value = I.randomCode("SKU-", 5);
      if (itemCode) itemCode.value = I.randomCode("ITM-", 6);
    }
  }

  I.registerPage("create-product", initCreateProduct);
  I.ready(initCreateProduct);
})();

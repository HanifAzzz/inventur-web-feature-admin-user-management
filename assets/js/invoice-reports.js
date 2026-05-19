(function () {
  "use strict";

  const I = window.Inventur;

  function initInvoiceReports(root) {
    const scope = root || document;
    const page = I.$(".report-page", scope);
    const table = I.$(".report-table", scope);
    if (!page || !table) return;

    const tbody = I.$("tbody", table);
    const customerSelect = I.$(".report-filter label:nth-child(2) select", page);
    const statusSelect = I.$(".report-filter label:nth-child(3) select", page);
    const generateButton = I.$(".report-filter .btn-primary", page);
    const exportButtons = I.$$(".table-toolbar .action-btn", page);
    const stats = I.$$(".report-stat strong", page);
    const title = I.$(".page-title h1", page);
    const tableTitle = I.$(".table-toolbar h2", page);
    let sales = [];
    let customer = "All";
    let status = "All";
    let ownHistoryOnly = false;
    let disposed = false;
    let loadId = 0;

    function statusLabel(sale) {
      if (sale.status === "unpaid") return "Unpaid";
      if (sale.status === "held") return "Held";
      if (sale.status === "void") return "Void";
      return "Paid";
    }

    function customerName(sale) {
      return sale.customers ? sale.customers.name : "Walk In Customer";
    }

    function amountDue(sale) {
      return sale.status === "paid" ? 0 : Number(sale.total) || 0;
    }

    function populate(select, values) {
      if (!select) return;
      select.innerHTML = "";
      ["All"].concat(values).forEach(function (value) {
        const option = document.createElement("option");
        option.textContent = value;
        option.value = value;
        select.appendChild(option);
      });
    }

    function filteredSales() {
      return sales.filter(function (sale) {
        return (customer === "All" || customerName(sale) === customer) &&
          (status === "All" || statusLabel(sale) === status);
      });
    }

    function renderRows() {
      const rows = filteredSales();
      tbody.innerHTML = "";

      if (!rows.length) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 7;
        cell.textContent = "No invoices found";
        cell.style.textAlign = "center";
        cell.style.padding = "24px";
        row.appendChild(cell);
        tbody.appendChild(row);
        updateStats(rows);
        return rows;
      }

      rows.forEach(function (sale) {
        const row = document.createElement("tr");
        const values = [
          sale.invoice_number,
          customerName(sale),
          new Date(sale.created_at).toLocaleDateString("en-GB"),
          I.formatMoney(sale.total),
          I.formatMoney(sale.status === "paid" ? sale.total : 0),
          I.formatMoney(amountDue(sale)),
        ];

        values.forEach(function (value, index) {
          const cell = document.createElement("td");
          if (index === 0) {
            const link = document.createElement("a");
            link.textContent = value;
            cell.appendChild(link);
          } else {
            cell.textContent = value;
          }
          row.appendChild(cell);
        });

        const statusCell = document.createElement("td");
        const badge = document.createElement("span");
        const label = statusLabel(sale);
        badge.className = "badge " + (label === "Paid" ? "badge-paid" : "badge-unpaid");
        badge.textContent = "- " + label;
        statusCell.appendChild(badge);
        row.appendChild(statusCell);
        tbody.appendChild(row);
      });

      updateStats(rows);
      return rows;
    }

    function renderMessage(message) {
      tbody.innerHTML = "";
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 7;
      cell.textContent = message;
      cell.style.textAlign = "center";
      cell.style.padding = "24px";
      row.appendChild(cell);
      tbody.appendChild(row);
      updateStats([]);
    }

    function updateStats(rows) {
      const totals = rows.reduce(function (sum, sale) {
        const total = Number(sale.total) || 0;
        const paid = sale.status === "paid" ? total : 0;
        const due = amountDue(sale);
        sum.amount += total;
        sum.paid += paid;
        sum.due += due;
        sum.overdue += sale.status === "unpaid" ? due : 0;
        return sum;
      }, { amount: 0, paid: 0, due: 0, overdue: 0 });

      [totals.amount, totals.paid, totals.due, totals.overdue].forEach(function (value, index) {
        if (stats[index]) stats[index].textContent = I.formatMoney(value);
      });
    }

    function exportCsv() {
      const rows = filteredSales();
      const headers = ["Invoice Number", "Customer", "Date", "Amount", "Paid", "Amount Due", "Status"];
      const body = rows.map(function (sale) {
        return [
          sale.invoice_number,
          customerName(sale),
          new Date(sale.created_at).toLocaleDateString("en-GB"),
          sale.total,
          sale.status === "paid" ? sale.total : 0,
          amountDue(sale),
          statusLabel(sale),
        ].map(function (value) {
          return '"' + String(value).replace(/"/g, '""') + '"';
        }).join(",");
      });
      const csv = [headers.join(","), body.join("\n")].join("\n");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      link.download = "invoice-report.csv";
      link.click();
      URL.revokeObjectURL(link.href);
    }

    async function loadSales(showToast) {
      const requestId = ++loadId;
      renderMessage("Loading invoices from Supabase...");
      try {
        const store = I.db.currentMembership ? await I.db.currentMembership() : await I.db.currentStore();
        ownHistoryOnly = Boolean(I.authGuard && I.authGuard.isCashierRole(store && store.role));
        if (title) title.textContent = ownHistoryOnly ? "My Transaction History" : "Invoice Report";
        if (tableTitle) tableTitle.textContent = ownHistoryOnly ? "My Transactions" : "Inventory Report";
        const nextSales = await I.db.listSales();
        if (disposed || requestId !== loadId) return;
        sales = nextSales;
        populate(customerSelect, Array.from(new Set(sales.map(customerName))).sort());
        populate(statusSelect, ["Paid", "Unpaid", "Held", "Void"]);
        renderRows();
        if (showToast) I.toast("Invoice report loaded from Supabase");
      } catch (error) {
        if (disposed || requestId !== loadId) return;
        sales = [];
        renderMessage(error.message || "Unable to load invoice report");
        I.toast(error.message || "Unable to load invoice report", "error");
      }
    }

    if (customerSelect) customerSelect.addEventListener("change", function () {
      customer = customerSelect.value;
    });
    if (statusSelect) statusSelect.addEventListener("change", function () {
      status = statusSelect.value;
    });
    if (generateButton) generateButton.addEventListener("click", function () {
      const count = renderRows().length;
      I.toast(count + " invoice row(s) matched");
    });

    exportButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        const icon = I.$("img", button);
        const src = icon ? icon.getAttribute("src") || "" : "";
        if (src.includes("printer")) {
          window.print();
        } else {
          exportCsv();
          I.toast(src.includes("PDF") ? "Report prepared for PDF workflow" : "Excel CSV exported");
        }
      });
    });

    function refreshHandler() {
      customer = "All";
      status = "All";
      if (customerSelect) customerSelect.value = "All";
      if (statusSelect) statusSelect.value = "All";
      loadSales(true);
    }

    document.addEventListener("inventur:refresh", refreshHandler);
    page.addEventListener("inventur:dispose", function () {
      disposed = true;
      loadId += 1;
      document.removeEventListener("inventur:refresh", refreshHandler);
    }, { once: true });

    loadSales(false);
  }

  I.registerPage("invoice-reports", initInvoiceReports);
  I.ready(initInvoiceReports);
})();

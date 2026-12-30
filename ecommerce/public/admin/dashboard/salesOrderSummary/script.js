document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  // Redirect non-admins away
  if (!token || parseInt(role) !== 1) {
    window.location.href = "/auth/login";
    return;
  }

  const username = localStorage.getItem("username") || "Admin";
  document.getElementById("navUsername").textContent = username;

  // Set default date range: last 6 months to today
  const today = new Date();
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(today.getMonth() - 6);

  document.getElementById("endDate").value = formatDate(today);
  document.getElementById("startDate").value = formatDate(sixMonthsAgo);
});

function formatDate(date) {
  return date.toISOString().split("T")[0];
}

// Map the dropdown values in index.html to the p_sort_by values expected by PostgreSQL
function mapSortValue(uiSort) {
  switch (uiSort) {
    case "order_date":
      return "latest";
    case "total_amount":
      return "highest_total";
    case "customer_name":
      return "customer_name";
    case "status":
      return "status";
    default:
      return "latest";
  }
}

async function loadSummary() {
  const token = localStorage.getItem("token");
  const messageEl = document.getElementById("message");
  messageEl.className = "message hidden";

  const startDate = document.getElementById("startDate").value;
  const endDate = document.getElementById("endDate").value;
  const productType = document.getElementById("productCategory").value;
  const sortBy = mapSortValue(document.getElementById("sortBy").value);
  const gender = document.getElementById("genderFilter").value;
  const status = document.getElementById("statusFilter").value;

  const params = new URLSearchParams();
  if (startDate) params.set("startDate", startDate);
  if (endDate) params.set("endDate", endDate);
  if (productType) params.set("productType", productType);
  if (sortBy) params.set("sortBy", sortBy);
  if (gender) params.set("gender", gender);
  if (status) params.set("status", status);

  try {
    const res = await fetch(
      `/api/admin/dashboard/salesOrderSummary?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      showMessage(
        messageEl,
        data.error || data.message || "Failed to load sales order summary.",
        "error"
      );
      clearTable();
      return;
    }

    const rows = data.rows || [];
    renderTable(rows);
    updateStatCards(rows, data.summary);
  } catch (err) {
    console.error("Error loading summary:", err);
    showMessage(messageEl, "Network error while loading summary.", "error");
    clearTable();
  }
}

function renderTable(rows) {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");

  countEl.textContent = `${rows.length} record${rows.length !== 1 ? "s" : ""} found`;

  if (!rows || rows.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" class="table-placeholder">
          <div class="placeholder-content">
            <div class="placeholder-icon">📊</div>
            <p>No matching orders found for the selected filters.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map((r) => {
      const orderId = r.order_id ?? r.orderId;
      const orderDate = r.order_date ?? r.orderDate ?? "";
      const customerName = r.customer_name ?? r.customerName ?? "";
      const rawGender = r.gender ?? "";
      const genderLabel =
        rawGender === "M" ? "Male" : rawGender === "F" ? "Female" : rawGender;
      const productName = r.product_name ?? r.productName ?? "";
      const category = r.category ?? "";
      const qty = Number(r.qty ?? 0);
      const unitPrice = Number(r.unit_price ?? r.unitPrice ?? 0).toFixed(2);
      const totalAmount = Number(r.total_amount ?? r.totalAmount ?? 0).toFixed(2);
      const status = String(r.status ?? "").toUpperCase();

      const statusClass =
        status === "COMPLETED"
          ? "status-completed"
          : status === "PACKING"
          ? "status-packing"
          : "status-cancelled";

      return `
        <tr>
          <td>#${orderId}</td>
          <td>${escapeHtml(orderDate)}</td>
          <td>${escapeHtml(customerName)}</td>
          <td>${escapeHtml(genderLabel)}</td>
          <td>${escapeHtml(productName)}</td>
          <td>${escapeHtml(category)}</td>
          <td>${qty}</td>
          <td>S$${unitPrice}</td>
          <td><strong>S$${totalAmount}</strong></td>
          <td><span class="status-badge ${statusClass}">${escapeHtml(status)}</span></td>
        </tr>`;
    })
    .join("");
}

function updateStatCards(rows, summary) {
  if (summary) {
    document.getElementById("statTotalOrders").textContent =
      summary.totalOrders ?? 0;
    document.getElementById("statTotalRevenue").textContent =
      `S$${Number(summary.totalRevenue ?? 0).toFixed(2)}`;
    document.getElementById("statTotalCustomers").textContent =
      summary.totalCustomers ?? 0;
    document.getElementById("statAvgOrder").textContent =
      `S$${Number(summary.avgOrderValue ?? 0).toFixed(2)}`;
    return;
  }

  // Fallback if backend returns only rows
  const orderIds = new Set();
  const customers = new Set();
  let totalRevenue = 0;

  rows.forEach((r) => {
    orderIds.add(r.order_id ?? r.orderId);
    customers.add(r.customer_name ?? r.customerName);
    totalRevenue += Number(r.total_amount ?? r.totalAmount ?? 0);
  });

  const totalOrders = orderIds.size;
  const avgOrder = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  document.getElementById("statTotalOrders").textContent = totalOrders;
  document.getElementById("statTotalRevenue").textContent =
    `S$${totalRevenue.toFixed(2)}`;
  document.getElementById("statTotalCustomers").textContent = customers.size;
  document.getElementById("statAvgOrder").textContent =
    `S$${avgOrder.toFixed(2)}`;
}

function clearTable() {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");
  countEl.textContent = "No data loaded";
  tbody.innerHTML = `
    <tr>
      <td colspan="10" class="table-placeholder">
        <div class="placeholder-content">
          <div class="placeholder-icon">📊</div>
          <p>Use the filters above and click <strong>Search</strong> to load data.</p>
        </div>
      </td>
    </tr>`;

  ["statTotalOrders", "statTotalRevenue", "statTotalCustomers", "statAvgOrder"].forEach(
    (id) => {
      document.getElementById(id).textContent = "–";
    }
  );
}

function resetFilters() {
  const today = new Date();
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(today.getMonth() - 6);

  document.getElementById("startDate").value = formatDate(sixMonthsAgo);
  document.getElementById("endDate").value = formatDate(today);
  document.getElementById("productCategory").value = "";
  document.getElementById("sortBy").value = "order_date";
  document.getElementById("genderFilter").value = "";
  document.getElementById("statusFilter").value = "";

  clearTable();
  document.getElementById("message").className = "message hidden";
}

function exportCSV() {
  const table = document.getElementById("summaryTable");
  const rows = Array.from(table.querySelectorAll("tr"));

  // Skip if only the placeholder row is present
  if (rows.length <= 1 || table.querySelector(".table-placeholder")) {
    const messageEl = document.getElementById("message");
    showMessage(messageEl, "No data to export. Click Search first.", "error");
    return;
  }

  const csvLines = rows.map((row) => {
    const cells = Array.from(row.querySelectorAll("th, td"));
    return cells
      .map((cell) => `"${cell.textContent.trim().replace(/"/g, '""')}"`)
      .join(",");
  });

  const blob = new Blob([csvLines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "sales_order_summary.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = String(text);
  return div.innerHTML;
}

function showMessage(el, msg, type) {
  el.textContent = msg;
  el.className = `message ${type}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
function clearTable() {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");
  countEl.textContent = "No data loaded";
  tbody.innerHTML = `
    <tr>
      <td colspan="10" class="table-placeholder">
        <div class="placeholder-content">
          <div class="placeholder-icon">📊</div>
          <p>Use the filters above and click <strong>Search</strong> to load data.</p>
        </div>
      </td>
    </tr>`;

  // Reset stat cards
  ["statTotalOrders", "statTotalRevenue", "statTotalCustomers", "statAvgOrder"]
    .forEach((id) => {
      document.getElementById(id).textContent = "–";
    });
}

function resetFilters() {
  const today = new Date();
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(today.getMonth() - 6);

  document.getElementById("startDate").value = formatDate(sixMonthsAgo);
  document.getElementById("endDate").value = formatDate(today);
  document.getElementById("productCategory").value = "";
  document.getElementById("sortBy").value = "order_date";
  document.getElementById("genderFilter").value = "";
  document.getElementById("statusFilter").value = "";

  clearTable();
  document.getElementById("message").className = "message hidden";
}

// =============================================================
// TODO: Implement this function to export the table as CSV
// This function should:
// 1. Read the table rows from the HTML table
// 2. Convert the rows to CSV format
// 3. Trigger a file download
// =============================================================
function exportCSV() {
// Optional: Students to implement this function 
}

function showMessage(el, msg, type) {
  el.textContent = msg;
  el.className = `message ${type}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
let allProducts = [];

document.addEventListener("DOMContentLoaded", () => {
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;

  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  loadProducts();
});

// =============================================================
// Create a comment (supports both top-level comments & replies)
// 1. Read the review ID, comment text, and optional parent comment ID
// 2. Send a POST request to /api/comment/create
// 3. Display a success or error message
// =============================================================
async function createComment(reviewId, parentCommentId = null) {
  const token = localStorage.getItem("token");

  const inputEl = parentCommentId
    ? document.getElementById(`replyText-${parentCommentId}`)
    : document.getElementById(`commentText-${reviewId}`);

  const commentText = inputEl ? inputEl.value.trim() : "";

  if (!commentText) {
    showError("Please enter a comment before submitting.");
    return;
  }

  try {
    const res = await fetch("/api/comment/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        reviewId: parseInt(reviewId, 10),
        commentText,
        parentCommentId: parentCommentId ? parseInt(parentCommentId, 10) : null,
      }),
    });

    const data = await res.json();

    if (res.ok && data.success) {
      if (inputEl) inputEl.value = "";
      showSuccess(data.message || "Comment posted successfully!");
      if (typeof loadProductDetails === "function") {
        loadProductDetails();
      } else {
        loadProducts();
      }
    } else {
      showError(data.message || data.error || "Failed to post comment.");
    }
  } catch (err) {
    showError("Failed to post comment. Please try again.");
  }
}

// =============================================================
// Delete a comment
// 1. Read the comment ID
// 2. Send a DELETE request to /api/comment/delete
// 3. Display a success or error message
// =============================================================
async function deleteComment(commentId) {
  const token = localStorage.getItem("token");

  const idToDelete =
    commentId || document.getElementById("deleteCommentId")?.value;

  if (!idToDelete) {
    showError("Comment ID is required.");
    return;
  }

  try {
    const res = await fetch(`/api/comment/delete/${idToDelete}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ commentId: parseInt(idToDelete, 10) }),
    });

    const data = await res.json();

    if (res.ok && data.success) {
      showSuccess(data.message || "Comment deleted successfully!");
      if (typeof loadProductDetails === "function") {
        loadProductDetails();
      } else {
        loadProducts();
      }
    } else {
      showError(data.message || data.error || "Failed to delete comment.");
    }
  } catch (err) {
    showError("Failed to delete comment. Please try again.");
  }
}

async function loadProducts() {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch("/api/product/retrieve/all", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (data.success) {
      allProducts = data.products;
      renderProducts(allProducts);
    } else {
      showError(data.message);
    }
  } catch (err) {
    showError("Failed to load products. Please try again.");
  }
}

function renderProducts(products) {
  const grid = document.getElementById("productGrid");
  const countEl = document.getElementById("productCount");

  countEl.textContent = `Showing ${products.length} product${products.length !== 1 ? "s" : ""}`;

  if (products.length === 0) {
    grid.innerHTML = `
      <div class="no-results">
        <div class="no-results-icon">🔍</div>
        <h3>No products found</h3>
        <p>Try adjusting your search or filter.</p>
      </div>`;
    return;
  }

  grid.innerHTML = products.map((p) => {
    const stockClass = p.stockQuantity === 0 ? "out" : p.stockQuantity < 20 ? "low" : "";
    const stockLabel = p.stockQuantity === 0 ? "Out of Stock" : `${p.stockQuantity} in stock`;
    return `
      <div class="product-card">
        <div class="product-image-wrapper">
          <div class="product-image-placeholder">🍶</div>
          <span class="product-type-badge">${p.productType || "Bottle"}</span>
        </div>
        <div class="product-body">
          <div class="product-name">${p.name}</div>
          <div class="product-description">${p.description || "No description available."}</div>
          <div class="product-country">🌏 Made in ${p.country || "N/A"}</div>
          <div class="product-meta">
            <span class="product-price">S$${parseFloat(p.unitPrice).toFixed(2)}</span>
            <span class="product-stock ${stockClass}">${stockLabel}</span>
          </div>
          <button class="btn-review" onclick="goToReview(${p.id}, '${encodeURIComponent(p.name)}')">
            ✍️ Reviews
          </button>
        </div>
      </div>`;
  }).join("");
}

function filterProducts() {
  const search = document.getElementById("searchInput").value.toLowerCase();
  const category = document.getElementById("categoryFilter").value;
  const sort = document.getElementById("sortFilter").value;

  let filtered = allProducts.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(search) ||
      (p.description && p.description.toLowerCase().includes(search));
    const matchCategory = !category || p.productType === category;
    return matchSearch && matchCategory;
  });

  if (sort === "price-asc") filtered.sort((a, b) => a.unitPrice - b.unitPrice);
  else if (sort === "price-desc") filtered.sort((a, b) => b.unitPrice - a.unitPrice);
  else if (sort === "name-asc") filtered.sort((a, b) => a.name.localeCompare(b.name));

  renderProducts(filtered);
}

function goToReview(productId, productName) {
  const params = new URLSearchParams({
    productId: productId,
    productName: decodeURIComponent(productName),
  });
  window.location.href = `/review/create/?${params.toString()}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}

function showError(msg) {
  const el = document.getElementById("message");
  if (!el) return;
  el.textContent = msg;
  el.className = "message error";
}

function showSuccess(msg) {
  const el = document.getElementById("message");
  if (!el) return;
  el.textContent = msg;
  el.className = "message success";
}
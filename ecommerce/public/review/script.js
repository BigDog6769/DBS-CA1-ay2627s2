let allProducts = [];
let currentProductId = null;
let currentProductName = '';
let existingReviewId = null;

document.addEventListener('DOMContentLoaded', async () => {
  const token = localStorage.getItem('token');
  if (!token) {
    window.location.href = '/auth/login';
    return;
  }

  const username = localStorage.getItem('username') || 'User';
  const navUsername = document.getElementById('navUsername');
  if (navUsername) {
    navUsername.textContent = username;
  }

  // Load all products for the dropdown
  await loadProductsDropdown(token);

  const params = new URLSearchParams(window.location.search);
  const productIdParam = params.get('productId') || params.get('product_id');

  const productSelect = document.getElementById('productSelect');

  if (productIdParam) {
    // Came from a product card -> pre-select and show everything
    if (productSelect) productSelect.value = String(productIdParam);
    handleProductSelection(productIdParam, token);
  } else {
    // Came from "Write a Review" button -> keep everything empty & hidden
    clearProductSelection();
  }

  // Update page when user picks a product from the dropdown
  if (productSelect) {
    productSelect.addEventListener('change', (e) => {
      const selectedId = e.target.value;
      if (selectedId) {
        handleProductSelection(selectedId, token);
      } else {
        clearProductSelection();
      }
    });
  }

  // Create or Update review on submit
  const form = document.getElementById('createReviewForm');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const productId = Number(currentProductId || document.getElementById('productId').value);
      const rating = Number(document.getElementById('rating').value);
      const reviewText = document.getElementById('reviewText').value.trim();

      if (!productId || !rating || !reviewText) {
        showMessage('Please fill in all fields.', 'error');
        return;
      }

      try {
        const isEditing = existingReviewId !== null;
        const url = isEditing
          ? `/api/reviews/${encodeURIComponent(existingReviewId)}`
          : '/api/reviews';
        const method = isEditing ? 'PUT' : 'POST';
        const payload = isEditing
          ? { rating, reviewText }
          : { productId, rating, reviewText };

        const res = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          const backendError = data.error || data.message || '';
          if (backendError.toLowerCase().includes('completed orders')) {
            showMessage(
              'You can only review this product after you have a COMPLETED order containing it.',
              'error'
            );
          } else {
            showMessage(backendError || 'Failed to save review.', 'error');
          }
          return;
        }

        showMessage(
          isEditing ? 'Review updated successfully!' : 'Review created successfully!',
          'success'
        );

        loadProductReviews(productId, token);
      } catch (err) {
        showMessage('Network error while saving review. Please try again.', 'error');
      }
    });
  }

  // Delete review button
  const deleteBtn = document.getElementById('deleteReviewBtn');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      if (existingReviewId === null || !currentProductId) return;
      if (!confirm('Are you sure you want to delete your review?')) return;

      try {
        const res = await fetch(`/api/reviews/${encodeURIComponent(existingReviewId)}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          showMessage(data.error || data.message || 'Failed to delete review.', 'error');
          return;
        }

        showMessage('Review deleted successfully!', 'success');
        setCreateMode(currentProductId);
        loadProductReviews(currentProductId, token);
      } catch (err) {
        showMessage('Network error while deleting review. Please try again.', 'error');
      }
    });
  }
});

async function loadProductsDropdown(token) {
  const selectEl = document.getElementById('productSelect');
  if (!selectEl) return;

  try {
    const res = await fetch('/api/product/retrieve/all', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.success || !Array.isArray(data.products)) return;

    allProducts = data.products;
    selectEl.innerHTML =
      `<option value="">Select a product</option>` +
      allProducts
        .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
        .join('');
  } catch (err) {
    console.error('Failed to load products for dropdown:', err);
  }
}

function clearProductSelection() {
  currentProductId = null;
  currentProductName = '';
  existingReviewId = null;

  const productIdInput = document.getElementById('productId');
  const productSelect = document.getElementById('productSelect');
  const card = document.getElementById('selectedProductCard');
  const reviewsSection = document.getElementById('reviewsSection');
  const listEl = document.getElementById('productReviewsList');
  const formHeading = document.getElementById('formHeading');
  const productLabel = document.getElementById('productLabel');
  const submitBtn = document.getElementById('submitReviewBtn');
  const deleteBtn = document.getElementById('deleteReviewBtn');
  const form = document.getElementById('createReviewForm');

  if (form) form.reset();
  if (productSelect) productSelect.value = '';
  if (productIdInput) productIdInput.value = '';
  if (card) {
    card.innerHTML = '';
    card.classList.add('hidden');
  }
  if (reviewsSection) reviewsSection.classList.add('hidden');
  if (listEl) listEl.innerHTML = '';
  if (formHeading) formHeading.textContent = 'Create Review';
  if (productLabel) productLabel.textContent = 'Selected Product';
  if (submitBtn) submitBtn.textContent = 'Create';
  if (deleteBtn) deleteBtn.classList.add('hidden');
}

function handleProductSelection(productId, token) {
  currentProductId = productId;

  const productIdInput = document.getElementById('productId');
  if (productIdInput) productIdInput.value = productId;

  const product = allProducts.find((p) => String(p.id) === String(productId));
  currentProductName = product ? product.name : `Product #${productId}`;

  setCreateMode(productId);
  renderSelectedProductCard(product);

  const reviewsSection = document.getElementById('reviewsSection');
  if (reviewsSection) reviewsSection.classList.remove('hidden');

  loadProductReviews(productId, token);
}

function renderSelectedProductCard(product) {
  const card = document.getElementById('selectedProductCard');
  if (!card) return;

  if (!product) {
    card.classList.add('hidden');
    card.innerHTML = '';
    return;
  }

  const stockLabel =
    product.stockQuantity === 0 ? 'Out of Stock' : `${product.stockQuantity} in stock`;

  card.innerHTML = `
    <div class="product-summary-image">🍶</div>
    <div class="product-summary-body">
      <span class="product-summary-badge">${escapeHtml(product.productType || 'Bottle')}</span>
      <div class="product-summary-name">${escapeHtml(product.name)}</div>
      <div class="product-summary-desc">${escapeHtml(product.description || 'No description available.')}</div>
      <div class="product-summary-meta">
        <span class="product-summary-price">S$${parseFloat(product.unitPrice).toFixed(2)}</span>
        <span class="product-summary-stock">${stockLabel}</span>
        <span class="product-summary-country">🌏 Made in ${escapeHtml(product.country || 'N/A')}</span>
      </div>
    </div>
  `;
  card.classList.remove('hidden');
}

function setCreateMode(productId) {
  existingReviewId = null;

  const formHeading = document.getElementById('formHeading');
  const productLabel = document.getElementById('productLabel');
  const submitBtn = document.getElementById('submitReviewBtn');
  const deleteBtn = document.getElementById('deleteReviewBtn');
  const ratingEl = document.getElementById('rating');
  const textEl = document.getElementById('reviewText');
  const productIdInput = document.getElementById('productId');

  if (ratingEl) ratingEl.value = '';
  if (textEl) textEl.value = '';
  if (productIdInput) productIdInput.value = productId;

  if (formHeading) formHeading.textContent = `Create Review for ${currentProductName}`;
  if (productLabel) productLabel.textContent = `${currentProductName} (ID #${productId})`;
  if (submitBtn) submitBtn.textContent = 'Create';
  if (deleteBtn) deleteBtn.classList.add('hidden');
}

function setEditMode(review, productId) {
  existingReviewId = review.review_id ?? review.reviewId ?? review.id;

  const formHeading = document.getElementById('formHeading');
  const productLabel = document.getElementById('productLabel');
  const ratingEl = document.getElementById('rating');
  const textEl = document.getElementById('reviewText');
  const submitBtn = document.getElementById('submitReviewBtn');
  const deleteBtn = document.getElementById('deleteReviewBtn');

  if (formHeading) formHeading.textContent = `Your Review for ${currentProductName}`;
  if (productLabel) productLabel.textContent = `${currentProductName} (ID #${productId})`;
  if (ratingEl) ratingEl.value = String(review.rating ?? '');
  if (textEl) textEl.value = review.review_text ?? review.reviewText ?? '';
  if (submitBtn) submitBtn.textContent = 'Update';
  if (deleteBtn) deleteBtn.classList.remove('hidden');
}

async function loadProductReviews(productId, token) {
  const listEl = document.getElementById('productReviewsList');
  const countEl = document.getElementById('reviewCount');
  if (!listEl || !countEl) return;

  try {
    const res = await fetch(`/api/reviews/${encodeURIComponent(productId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      countEl.textContent = '0 reviews';
      listEl.innerHTML = `<div class="no-reviews">Unable to load reviews.</div>`;
      return;
    }

    const reviews = data.reviews || [];
    countEl.textContent = `${reviews.length} review${reviews.length !== 1 ? 's' : ''}`;

    const currentMemberId = localStorage.getItem('memberId');
    const currentUsername = localStorage.getItem('username');

    const myReview = reviews.find((r) => {
      const rMemberId = r.member_id ?? r.memberId;
      if (currentMemberId && rMemberId !== undefined) {
        return String(rMemberId) === String(currentMemberId);
      }
      return currentUsername && r.username === currentUsername;
    });

    if (myReview) {
      setEditMode(myReview, productId);
    } else if (existingReviewId !== null) {
      setCreateMode(productId);
    }

    if (reviews.length === 0) {
      listEl.innerHTML = `<div class="no-reviews">No reviews yet for this product.</div>`;
      return;
    }

    listEl.innerHTML = reviews.map((r) => {
      const reviewId = r.review_id ?? r.reviewId ?? r.id;
      const author = r.username || 'Anonymous';
      const rating = Number(r.rating) || 0;
      const stars = '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));
      const text = r.review_text ?? r.reviewText ?? '';

      const rawDate = r.last_updated ?? r.lastUpdated ?? r.updated_at ?? r.created_at;
      let formattedDate = 'N/A';
      if (rawDate) {
        const isoString = String(rawDate).trim().replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1');
        const parsedDate = new Date(isoString);
        if (!isNaN(parsedDate.getTime())) {
          formattedDate = parsedDate.toLocaleDateString();
        }
      }

      return `
        <div class="review-item">
          <div class="review-item-header">
            <span class="review-author">${escapeHtml(author)}</span>
            <span class="review-date">${formattedDate}</span>
          </div>
          <div class="review-stars">${stars}</div>
          <p class="review-text">${escapeHtml(text)}</p>

          <div class="comments-container">
            <div id="commentsList-${reviewId}" class="comments-list"></div>
            <form class="comment-form" onsubmit="submitComment(event, ${reviewId}, null)">
              <input
                type="text"
                id="commentInput-${reviewId}"
                class="comment-input"
                placeholder="Write a comment..."
                required
              />
              <button type="submit" class="btn-comment-submit">Post</button>
            </form>
          </div>
        </div>
      `;
    }).join('');

    reviews.forEach((r) => {
      const reviewId = r.review_id ?? r.reviewId ?? r.id;
      if (typeof loadCommentsForReview === 'function') {
        loadCommentsForReview(reviewId, token);
      }
    });
  } catch (err) {
    console.error('Failed to load product reviews:', err);
    countEl.textContent = '0 reviews';
    listEl.innerHTML = `<div class="no-reviews">Network error while loading reviews.</div>`;
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

function showMessage(text, type) {
  const messageEl = document.getElementById('message');
  if (!messageEl) return;

  messageEl.textContent = text;
  messageEl.className = `message ${type}`;
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('username');
  localStorage.removeItem('memberId');
  window.location.href = '/auth/login';
}
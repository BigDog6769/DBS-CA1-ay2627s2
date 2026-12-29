let currentProductName = '';
let existingReviewId = null;

document.addEventListener('DOMContentLoaded', () => {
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

  const params = new URLSearchParams(window.location.search);
  const productIdParam = params.get('productId') || params.get('product_id');
  const productNameParam = params.get('productName');

  if (!productIdParam) {
    window.location.href = '/product/retrieve';
    return;
  }

  currentProductName = productNameParam || `Product #${productIdParam}`;

  const productIdInput = document.getElementById('productId');
  if (productIdInput) {
    productIdInput.value = productIdParam;
  }

  setCreateMode(productIdParam);

  loadSelectedProduct(productIdParam, token);
  loadProductReviews(productIdParam, token);

  // Create or Update review on submit
  const form = document.getElementById('createReviewForm');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const productId = Number(productIdParam);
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

        loadProductReviews(productIdParam, token);
      } catch (err) {
        showMessage('Network error while saving review. Please try again.', 'error');
      }
    });
  }

  // Delete review button
  const deleteBtn = document.getElementById('deleteReviewBtn');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      if (existingReviewId === null) return;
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
        setCreateMode(productIdParam);
        loadProductReviews(productIdParam, token);
      } catch (err) {
        showMessage('Network error while deleting review. Please try again.', 'error');
      }
    });
  }
});

function setCreateMode(productId) {
  existingReviewId = null;

  const formHeading = document.getElementById('formHeading');
  const productLabel = document.getElementById('productLabel');
  const submitBtn = document.getElementById('submitReviewBtn');
  const deleteBtn = document.getElementById('deleteReviewBtn');
  const form = document.getElementById('createReviewForm');
  const productIdInput = document.getElementById('productId');

  if (form) form.reset();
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

async function loadSelectedProduct(productId, token) {
  const card = document.getElementById('selectedProductCard');
  if (!card) return;

  try {
    const res = await fetch('/api/product/retrieve/all', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.success || !Array.isArray(data.products)) return;

    const product = data.products.find((p) => String(p.id) === String(productId));
    if (!product) return;

    currentProductName = product.name;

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

    const formHeading = document.getElementById('formHeading');
    const productLabel = document.getElementById('productLabel');
    if (formHeading) {
      formHeading.textContent =
        existingReviewId !== null
          ? `Your Review for ${product.name}`
          : `Create Review for ${product.name}`;
    }
    if (productLabel) productLabel.textContent = `${product.name} (ID #${product.id})`;
  } catch (err) {
    console.error('Failed to load selected product:', err);
  }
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

    // Check if the logged-in user already reviewed this product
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
      const author = r.username || 'Anonymous';
      const rating = Number(r.rating) || 0;
      const stars = '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));
      const text = r.review_text ?? r.reviewText ?? '';
      const rawDate = r.last_updated ?? r.lastUpdated ?? r.updated_at ?? r.created_at;
      const formattedDate = rawDate ? new Date(rawDate).toLocaleString() : 'N/A';

      return `
        <div class="review-item">
          <div class="review-item-header">
            <span class="review-author">${escapeHtml(author)}</span>
            <span class="review-date">${formattedDate}</span>
          </div>
          <div class="review-stars">${stars}</div>
          <p class="review-text">${escapeHtml(text)}</p>
        </div>
      `;
    }).join('');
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
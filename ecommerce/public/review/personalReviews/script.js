document.addEventListener('DOMContentLoaded', () => {
  const token = localStorage.getItem('token');
  if (!token) {
    window.location.href = '/auth/login';
    return;
  }

  const username = localStorage.getItem('username') || 'User';
  const navUsername = document.getElementById('navUsername');
  if (navUsername) navUsername.textContent = username;

  loadMyReviews(token);
});

async function loadMyReviews(token) {
  const listEl = document.getElementById('myReviewsList');
  const countEl = document.getElementById('reviewCount');

  try {
    const res = await fetch('/api/reviews', {
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      countEl.textContent = '0 reviews';
      showMessage(data.error || data.message || 'Failed to load your reviews.', 'error');
      listEl.innerHTML = `<div class="no-reviews">Unable to load reviews.</div>`;
      return;
    }

    const reviews = data.reviews || data.rows || (Array.isArray(data) ? data : []);
    countEl.textContent = `${reviews.length} review${reviews.length !== 1 ? 's' : ''}`;

    if (reviews.length === 0) {
      listEl.innerHTML = `<div class="no-reviews">You haven't written any reviews yet.</div>`;
      return;
    }

    listEl.innerHTML = reviews
      .map((r) => {
        const reviewId = r.review_id ?? r.reviewId ?? r.id;
        const productId = r.product_id ?? r.productId;
        const productName = r.product_name ?? r.productName ?? `Product #${productId}`;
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
              <span class="review-author">Review ID: ${reviewId} — ${escapeHtml(productName)}</span>
              <span class="review-date">${formattedDate}</span>
            </div>
            <div class="review-stars">${stars}</div>
            <p class="review-text">${escapeHtml(text)}</p>
            <div class="form-actions" style="margin-top: 12px; justify-content: flex-start;">
              <a href="/review/?productId=${encodeURIComponent(productId)}" class="btn-review" style="text-decoration:none;">Update</a>
              <button type="button" class="btn-delete" onclick="deleteMyReview(${reviewId})">Delete</button>
            </div>
          </div>
        `;
      })
      .join('');
  } catch (err) {
    console.error('Error loading my reviews:', err);
    countEl.textContent = '0 reviews';
    showMessage('Network error while loading your reviews.', 'error');
  }
}

async function deleteMyReview(reviewId) {
  const token = localStorage.getItem('token');
  if (!confirm('Are you sure you want to delete this review?')) return;

  try {
    const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showMessage(data.error || data.message || 'Failed to delete review.', 'error');
      return;
    }

    showMessage('Review deleted successfully!', 'success');
    loadMyReviews(token);
  } catch (err) {
    showMessage('Network error while deleting review.', 'error');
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
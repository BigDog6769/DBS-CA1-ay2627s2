async function loadCommentsForReview(reviewId, token) {
  const container = document.getElementById(`commentsList-${reviewId}`);
  if (!container) return;

  try {
    const res = await fetch(`/api/comment/${encodeURIComponent(reviewId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return;

    const comments = data.comments || [];
    console.log(`Comments for review ${reviewId}:`, comments);

    const currentMemberId = localStorage.getItem('memberId');
    const currentUsername = localStorage.getItem('username');

    if (comments.length === 0) {
      container.innerHTML = `<div class="no-comments" style="font-size:0.82rem;color:#777;">No comments yet.</div>`;
      return;
    }

    container.innerHTML = comments
      .map((c) => {
        const commentId = c.comment_id ?? c.commentId ?? c.id;
        const memberId = c.member_id ?? c.memberId;
        const author = c.username ?? c.member_username ?? 'User';
        const text = c.comment_text ?? c.commentText ?? c.content ?? '';
        const rawDate = c.created_at ?? c.createdAt ?? c.last_updated;
        const parsedDate = rawDate ? new Date(rawDate) : null;
        const dateStr =
          parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate.toLocaleString() : '';

        const isMine =
          (currentMemberId && memberId !== undefined && String(memberId) === String(currentMemberId)) ||
          (currentUsername && author === currentUsername);

        const depth = Number(c.depth) || 0;
        const indentPx = Math.min(depth, 5) * 24;

        return `
          <div class="comment-item ${depth > 0 ? 'comment-reply' : ''}" style="margin-left: ${indentPx}px;">
            <div class="comment-header">
              <span class="comment-author">${escapeHtml(author)}</span>
              <span class="comment-meta">
                ${dateStr}
                ${
                  isMine
                    ? `<button type="button" class="btn-delete-comment" onclick="deleteComment(${commentId}, ${reviewId})">Delete</button>`
                    : ''
                }
              </span>
            </div>
            <div class="comment-text">${escapeHtml(text)}</div>
            <div class="comment-actions">
              <button type="button" class="btn-reply-link" onclick="toggleReplyForm(${commentId})">Reply</button>
              <form id="replyForm-${commentId}" class="comment-form hidden" onsubmit="submitComment(event, ${reviewId}, ${commentId})">
                <input type="text" id="replyInput-${commentId}" class="comment-input" placeholder="Write a reply..." required />
                <button type="submit" class="btn-comment-submit">Reply</button>
              </form>
            </div>
          </div>
        `;
      })
      .join('');
  } catch (err) {
    console.error(`Failed to load comments for review ${reviewId}:`, err);
  }
}

function toggleReplyForm(commentId) {
  const form = document.getElementById(`replyForm-${commentId}`);
  if (form) form.classList.toggle('hidden');
}

async function submitComment(e, reviewId, parentCommentId) {
  e.preventDefault();
  const token = localStorage.getItem('token');
  const input = parentCommentId
    ? document.getElementById(`replyInput-${parentCommentId}`)
    : document.getElementById(`commentInput-${reviewId}`);
  if (!input) return;

  const commentText = input.value.trim();
  if (!commentText) return;

  try {
    const res = await fetch('/api/comment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        reviewId,
        commentText,
        parentCommentId,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showMessage(data.error || 'Failed to post comment.', 'error');
      return;
    }

    input.value = '';
    loadCommentsForReview(reviewId, token);
  } catch (err) {
    showMessage('Network error while posting comment.', 'error');
  }
}

async function deleteComment(commentId, reviewId) {
  if (!confirm('Delete this comment?')) return;
  const token = localStorage.getItem('token');

  try {
    const res = await fetch(`/api/comment/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showMessage(data.error || 'Failed to delete comment.', 'error');
      return;
    }

    loadCommentsForReview(reviewId, token);
  } catch (err) {
    showMessage('Network error while deleting comment.', 'error');
  }
}
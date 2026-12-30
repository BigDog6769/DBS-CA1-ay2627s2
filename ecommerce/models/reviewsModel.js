const { query } = require('../config/database');

module.exports.createReview = function createReview(memberId, productId, rating, reviewText) {
    const sql = 'CALL create_review($1, $2, $3, $4)';
    return query(sql, [memberId, productId, rating, reviewText]);
};

module.exports.getReviews = function getReviews(memberId) {
    const sql = 'SELECT * FROM get_reviews($1)';
    return query(sql, [memberId]).then((result) => result.rows);
};

module.exports.updateReview = function updateReview(reviewId, memberId, rating, reviewText) {
    const sql = 'CALL update_review($1, $2, $3, $4)';
    return query(sql, [reviewId, memberId, rating, reviewText]);
};

module.exports.deleteReview = function deleteReview(reviewId, memberId) {
    const sql = 'CALL delete_review($1, $2)';
    return query(sql, [reviewId, memberId]);
};

module.exports.getReviewsByProduct = function getReviewsByProduct(productId) {
  const sql = `
    SELECT
      r.id AS review_id,
      r.product_id,
      r.member_id,
      m.username,
      r.rating,
      r.review_text,
      TO_CHAR(r.last_updated, 'YYYY-MM-DD') AS last_updated
    FROM public.review r
    JOIN public.member m ON m.id = r.member_id
    WHERE r.product_id = $1
    ORDER BY r.last_updated DESC;
  `;
  return query(sql, [productId]).then((result) => result.rows);
};
const { query } = require('../database');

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
const { query } = require('../config/database');

module.exports.createComment = function createComment(reviewId, memberId, commentText, parentCommentId = null) {
    const sql = 'CALL create_comment($1, $2, $3, $4)';
    return query(sql, [reviewId, memberId, commentText, parentCommentId]);
};

module.exports.getComments = function getComments(reviewId) {
    const sql = 'SELECT * FROM get_comments($1)';
    return query(sql, [reviewId]).then((result) => result.rows);
};

module.exports.deleteComment = function deleteComment(commentId, memberId) {
    const sql = 'CALL delete_comment($1, $2)';
    return query(sql, [commentId, memberId]);
};
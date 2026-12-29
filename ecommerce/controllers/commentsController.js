const commentsModel = require('../models/commentsModel');

function handleDbError(res, error) {
    console.error(error);
    if (error.code === 'P0001') {
        return res.status(400).json({ error: error.message });
    }
    return res.status(500).json({ error: 'An unexpected database error occurred.' });
}

// POST /comments
module.exports.createComment = function (req, res) {
    const memberId = res.locals.member_id; // or req.user.member_id
    const { reviewId, commentText, parentCommentId } = req.body;

    const parsedParentId =
        parentCommentId !== undefined && parentCommentId !== null && parentCommentId !== ''
            ? parseInt(parentCommentId, 10)
            : null;

    return commentsModel
        .createComment(parseInt(reviewId, 10), memberId, commentText, parsedParentId)
        .then(() => {
            return res.status(201).json({ message: 'Comment posted successfully.' });
        })
        .catch((error) => handleDbError(res, error));
};

// GET /comments/:reviewId
module.exports.getComments = function (req, res) {
    const reviewId = parseInt(req.params.reviewId, 10);

    return commentsModel
        .getComments(reviewId)
        .then((comments) => {
            return res.status(200).json({ comments });
        })
        .catch((error) => handleDbError(res, error));
};

// DELETE /comments/:commentId
module.exports.deleteComment = function (req, res) {
    const memberId = res.locals.member_id; // or req.user.member_id
    const commentId = parseInt(req.params.commentId, 10);

    return commentsModel
        .deleteComment(commentId, memberId)
        .then(() => {
            return res.status(200).json({ message: 'Comment deleted successfully.' });
        })
        .catch((error) => handleDbError(res, error));
};
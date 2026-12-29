const reviewsModel = require('../models/reviewsModel');

// Helper to surface PostgreSQL RAISE EXCEPTION messages cleanly
function handleDbError(res, error) {
  console.error(error);
  // P0001 is PostgreSQL's default error code for RAISE EXCEPTION
  if (error.code === 'P0001') {
    return res.status(400).json({ error: error.message });
  }
  return res.status(500).json({ error: 'An unexpected database error occurred.' });
}

// POST /api/reviews
module.exports.createReview = function (req, res) {
  const memberId = req.user.id;
  const { productId, rating, reviewText } = req.body;

  return reviewsModel
    .createReview(memberId, parseInt(productId, 10), parseInt(rating, 10), reviewText)
    .then(() => {
      return res.status(201).json({ message: 'Review created successfully.' });
    })
    .catch((error) => handleDbError(res, error));
};

// GET /api/reviews
module.exports.getReviews = function (req, res) {
  const memberId = req.user.id;

  return reviewsModel
    .getReviews(memberId)
    .then((reviews) => {
      return res.status(200).json({ reviews });
    })
    .catch((error) => handleDbError(res, error));
};

// GET /api/reviews/:productId
module.exports.getReviewsByProduct = function (req, res) {
  const productId = parseInt(req.params.productId, 10);

  return reviewsModel
    .getReviewsByProduct(productId)
    .then((reviews) => {
      return res.status(200).json({ reviews });
    })
    .catch((error) => handleDbError(res, error));
};

// PUT /api/reviews/:reviewId
module.exports.updateReview = function (req, res) {
  const memberId = req.user.id;
  const reviewId = parseInt(req.params.reviewId, 10);
  const { rating, reviewText } = req.body;

  return reviewsModel
    .updateReview(reviewId, memberId, parseInt(rating, 10), reviewText)
    .then(() => {
      return res.status(200).json({ message: 'Review updated successfully.' });
    })
    .catch((error) => handleDbError(res, error));
};

// DELETE /api/reviews/:reviewId
module.exports.deleteReview = function (req, res) {
  const memberId = req.user.id;
  const reviewId = parseInt(req.params.reviewId, 10);

  return reviewsModel
    .deleteReview(reviewId, memberId)
    .then(() => {
      return res.status(200).json({ message: 'Review deleted successfully.' });
    })
    .catch((error) => handleDbError(res, error));
};
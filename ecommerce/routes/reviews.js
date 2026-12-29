const express = require('express');
const router = express.Router();
const reviewsController = require('../controllers/reviewsController');
const jwtMiddleware = require('../middleware/auth'); 

// All review management endpoints require a logged-in member
router.post('/', jwtMiddleware.verifyToken, reviewsController.createReview);
router.get('/', jwtMiddleware.verifyToken, reviewsController.getReviews);
router.get('/:productId', jwtMiddleware.verifyToken, reviewsController.getReviewsByProduct);
router.put('/:reviewId', jwtMiddleware.verifyToken, reviewsController.updateReview);
router.delete('/:reviewId', jwtMiddleware.verifyToken, reviewsController.deleteReview);

module.exports = router;
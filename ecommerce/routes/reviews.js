const express = require('express');
const router = express.Router();
const commentsController = require('../controllers/commentsController');
const jwtMiddleware = require('../middleware/jwtMiddleware'); // verify filename in your middleware/ folder

// Viewing comments on a review is public (shown on /product/retrieve/)
router.get('/:reviewId', commentsController.getComments);

// Creating and deleting comments require authentication
router.post('/', jwtMiddleware.verifyToken, commentsController.createComment);
router.delete('/:commentId', jwtMiddleware.verifyToken, commentsController.deleteComment);

module.exports = router;
import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { createReview, getMovieReviews, deleteReview } from '../controllers/reviewController.js';

const router = express.Router();

// Reitti elokuvan arvostelun julkaisulle
router.post('/:id', requireAuth, createReview);

// Reitti elokuvan julkisten arvostelujen hakemiselle
router.get('/:id', getMovieReviews);

// Reitti oman arvostelun poistamiselle
router.delete('/:reviewId', requireAuth, deleteReview);

export default router;
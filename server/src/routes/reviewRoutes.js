import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { createReview, getMovieReviews, deleteReview, updateReview } from '../controllers/reviewController.js';

const router = express.Router();

// Reitti elokuvan arvostelun julkaisulle
router.post('/:id', requireAuth, createReview);

// Reitti elokuvan julkisten arvostelujen hakemiselle
router.get('/:id', getMovieReviews);

// Reitti oman arvostelun poistamiselle
router.delete('/:reviewId', requireAuth, deleteReview);

// Reitti oman arvostelun muokkaamiselle
router.put('/:id', requireAuth, updateReview);

export default router;
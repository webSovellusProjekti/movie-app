import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { createReview } from '../controllers/reviewController.js';
import { createReview, getMovieReviews } from '../controllers/reviewController.js';

const router = express.Router();

// Reitti elokuvan arvostelun julkaisulle
router.post('/:id', requireAuth, createReview);

// Reitti elokuvan julkisten arvostelujen hakemiselle
router.get('/:id', getMovieReviews);

export default router;
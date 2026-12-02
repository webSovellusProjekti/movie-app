import express from 'express';
import { popularMovies, search, genres, movieDetails } from '../controllers/movieController.js';

const router = express.Router();

// Reitti suosituimpien elokuvien hakemiseen
router.get('/popular', popularMovies);

// Reitti elokuvien hakemiseen hakusanalla
router.get('/search', search);

// Reitti elokuvien lajien hakemiseen
router.get('/genres', genres);

// Reitti yhden elokuvan tietojen hakemiseen, tämän pitää olla viimeisenä
router.get('/:id', movieDetails);

export default router;

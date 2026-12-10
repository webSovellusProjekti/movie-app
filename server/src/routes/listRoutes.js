import express from 'express'
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  list,
  create,
  addition,
  movies,
  remove,
  update,
  sharedList,
  getGroupListsController,
  removeMovie
} from '../controllers/listController.js';

const router = express.Router();
// Listan luonti, vaatii kirjautumisen
router.post('/', requireAuth, create);

//Listojen tiedot, vaatii kirjautumisen
router.get('/', requireAuth, list)

// Listaan lisäämisen
router.post('/:id/movies', requireAuth, addition);

// Listan elokuvien haku
router.get('/:id/movies', requireAuth, movies)

//Listan elokuvien poistaminen
router.delete('/:id/movies/:movieId', removeMovie)

//Listan poistaminen
router.delete('/:id', requireAuth, remove)

// Listan kuvaksen muokkaus
router.patch('/:id', requireAuth, update);

// Haetaan lista jakolinkillä
router.get('/jaettu/:id', sharedList);

router.get('/groups/lists', requireAuth, getGroupListsController);

export default router

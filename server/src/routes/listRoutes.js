import express from 'express'
import { list, create, addition, movies } from '../controllers/listController.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = express.Router()

// Ryhmän luonti, vaatii kirjautumisen
router.post('/', requireAuth, create);

//Listojen tiedot, vaatii kirjautumisen
router.get('/', requireAuth, list)

// Listaan lisäämisen
router.post('/:id/movies', requireAuth, addition);

// Listan elokuvien haku
router.get('/:id/movies', requireAuth, movies)

export default router
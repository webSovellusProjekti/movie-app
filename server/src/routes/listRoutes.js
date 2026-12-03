import express from 'express'
import { list, create } from '../controllers/listController.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = express.Router()

// Ryhmän luonti, vaatii kirjautumisen
router.post('/', requireAuth, create);

//Listojen tiedot, vaatii kirjautumisen
router.get('/', requireAuth, list)

export default router
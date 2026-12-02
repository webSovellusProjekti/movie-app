import express from 'express'
import Lists from '../controllers/listController.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = express.Router()

router.get('/', requireAuth, Lists)

export default router
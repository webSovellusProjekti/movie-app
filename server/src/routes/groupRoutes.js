import express from 'express';
import { create, list, show, leave, join } from '../controllers/groupController.js';
import { createGroupList, getGroupListsController } from '../controllers/listController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// Ryhmän luonti, vaatii kirjautumisen
router.post('/', requireAuth, create);

// Ryhmien listaus vaatii kirjautumisen
router.get('/', requireAuth, list);

// Yhden ryhmän tiedot, vaatii kirjautumisen
router.get('/:id', requireAuth, show);

// Listan luominen ryhmään, vaatii kirjautumisen
router.post('/:id/lists', requireAuth, createGroupList);

// Haetaan ryhmän listat, vaatii kirjautumisen
router.get('/:id/lists', requireAuth, getGroupListsController);

// Poistuminen ryhmästä, vaatii kirjautumisen
router.delete('/:id/leave', requireAuth, leave);

// Liittyminen julkiseen ryhmään, vaatii kirjautumisen
router.post('/:id/join', requireAuth, join);

export default router;

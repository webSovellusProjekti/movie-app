import express from 'express';
import { create, list, show, leave, join, invite, openInvite, requestJoin, requests, approveRequest, rejectRequest } from '../controllers/groupController.js';
import { createGroupList, getGroupListsController } from '../controllers/listController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// Ryhmän luonti, vaatii kirjautumisen
router.post('/', requireAuth, create);

// Ryhmien listaus vaatii kirjautumisen
router.get('/', requireAuth, list);

// Ryhmän tietojen haku kutsulinkin auvlla, vaatii kirjautumisen
router.get('/invite/:token', requireAuth, openInvite);

// Liittymispyyntö kutsulinkin kautta, vaatii kirjautumisen
router.post('/invite/:token/request', requireAuth, requestJoin);

// Ryhmän odottavat liittymispyynöt, vain ylläpitäjä
router.get('/:id/requests', requireAuth, requests);

// Liittymispyynnön hyväksyntä, vain ylläpitäjä
router.post('/:id/requests/:userId/approve', requireAuth, approveRequest);

// Liittymispyynnön hylkäys, vain ylläpitäjä
router.post('/:id/requests/:userId/reject', requireAuth, rejectRequest);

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

// Kutsulinkin luonti tai nollaus, vain ylläpitäjä
router.post('/:id/invite', requireAuth, invite);

export default router;

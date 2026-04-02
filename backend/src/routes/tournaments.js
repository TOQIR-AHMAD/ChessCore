import { Router } from 'express';
import { getTournaments, getTournament, joinTournament } from '../controllers/tournamentController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/', getTournaments);
router.get('/:id', getTournament);
router.post('/:id/join', authenticate, joinTournament);

export default router;

import { Router } from 'express';
import { getLeaderboard, getCountryLeaderboard } from '../controllers/leaderboardController.js';

const router = Router();

router.get('/', getLeaderboard);
router.get('/country/:code', getCountryLeaderboard);

export default router;

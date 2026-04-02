import { Router } from 'express';
import { getDailyPuzzle, getRandomPuzzle, submitPuzzleAttempt } from '../controllers/puzzleController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/daily', getDailyPuzzle);
router.get('/random', getRandomPuzzle);
router.post('/:id/attempt', authenticate, submitPuzzleAttempt);

export default router;

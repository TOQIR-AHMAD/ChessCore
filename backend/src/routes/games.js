import { Router } from 'express';
import { body } from 'express-validator';
import { getGame, analyzeGame, saveBotGame, challengeUser } from '../controllers/gameController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.get('/:id', getGame);
router.get('/:id/analysis', analyzeGame);
router.post('/bot',
  authenticate,
  [
    body('pgn').notEmpty(),
    body('result').notEmpty(),
  ],
  validate,
  saveBotGame
);
router.post('/challenge',
  authenticate,
  [
    body('userId').notEmpty(),
    body('timeControl').notEmpty(),
  ],
  validate,
  challengeUser
);

export default router;

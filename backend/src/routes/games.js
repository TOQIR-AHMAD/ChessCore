import { Router } from 'express';
import { body } from 'express-validator';
import { getGame, analyzeGame, challengeUser, saveBotGame } from '../controllers/gameController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.get('/:id', getGame);
router.get('/:id/analysis', analyzeGame);

router.post('/bot',
  authenticate,
  [
    body('moves').isArray({ min: 1 }).withMessage('moves array required'),
    body('playerColor').optional().isIn(['white', 'black']),
    body('level').optional().isInt({ min: 1, max: 6 }),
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

import { Router } from 'express';
import { body } from 'express-validator';
import { getGame, analyzeGame, challengeUser } from '../controllers/gameController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.get('/:id', getGame);
router.get('/:id/analysis', analyzeGame);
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

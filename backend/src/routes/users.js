import { Router } from 'express';
import { body } from 'express-validator';
import { getMe, updateMe, getUserByUsername, getUserGames, getUserStats, searchUsers } from '../controllers/userController.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.get('/search', searchUsers);
router.get('/me', authenticate, getMe);
router.put('/me',
  authenticate,
  [
    body('bio').optional().isLength({ max: 500 }),
    body('country').optional().isLength({ min: 2, max: 2 }),
    body('username').optional().trim().isLength({ min: 3, max: 20 }).matches(/^[a-zA-Z0-9_]+$/),
  ],
  validate,
  updateMe
);
router.get('/:username', getUserByUsername);
router.get('/:username/games', getUserGames);
router.get('/:username/stats', getUserStats);

export default router;

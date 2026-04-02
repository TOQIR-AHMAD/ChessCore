import { Router } from 'express';
import { body } from 'express-validator';
import { getConversation, sendMessage, markAsRead, getConversationList } from '../controllers/messageController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.use(authenticate);

router.get('/', getConversationList);
router.get('/:userId', getConversation);
router.post('/:userId',
  [body('content').trim().notEmpty().isLength({ max: 1000 })],
  validate,
  sendMessage
);
router.put('/read/:userId', markAsRead);

export default router;

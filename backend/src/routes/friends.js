import { Router } from 'express';
import { getFriends, sendRequest, acceptRequest, rejectRequest, removeFriend, getPendingRequests } from '../controllers/friendController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', getFriends);
router.get('/pending', getPendingRequests);
router.post('/request/:userId', sendRequest);
router.put('/request/:id/accept', acceptRequest);
router.delete('/request/:id', rejectRequest);
router.delete('/:userId', removeFriend);

export default router;

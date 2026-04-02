import { Router } from 'express';
import { getCategories, getCategoryLessons, getLesson, completeLesson } from '../controllers/lessonController.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';

const router = Router();

router.get('/categories', getCategories);
router.get('/category/:id', optionalAuth, getCategoryLessons);
router.get('/:id', getLesson);
router.post('/:id/complete', authenticate, completeLesson);

export default router;

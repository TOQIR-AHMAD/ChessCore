import prisma from '../utils/prisma.js';

export const getCategories = async (_req, res, next) => {
  try {
    const categories = await prisma.lessonCategory.findMany({
      orderBy: { order: 'asc' },
      include: { _count: { select: { lessons: true } } },
    });
    res.json(categories);
  } catch (err) { next(err); }
};

export const getCategoryLessons = async (req, res, next) => {
  try {
    const { id } = req.params;
    const category = await prisma.lessonCategory.findUnique({ where: { id } });
    if (!category) return res.status(404).json({ error: 'Category not found' });

    const lessons = await prisma.lesson.findMany({
      where: { categoryId: id },
      orderBy: { order: 'asc' },
      select: { id: true, title: true, difficulty: true, order: true },
    });

    // If user is authenticated, attach progress
    if (req.userId) {
      const progress = await prisma.userLessonProgress.findMany({
        where: { userId: req.userId, lessonId: { in: lessons.map(l => l.id) } },
      });
      const progressMap = Object.fromEntries(progress.map(p => [p.lessonId, p]));
      return res.json(lessons.map(l => ({ ...l, progress: progressMap[l.id] || null })));
    }

    res.json(lessons);
  } catch (err) { next(err); }
};

export const getLesson = async (req, res, next) => {
  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.id },
      include: { category: true },
    });
    if (!lesson) return res.status(404).json({ error: 'Lesson not found' });
    res.json(lesson);
  } catch (err) { next(err); }
};

export const completeLesson = async (req, res, next) => {
  try {
    const { id } = req.params;
    const progress = await prisma.userLessonProgress.upsert({
      where: { userId_lessonId: { userId: req.userId, lessonId: id } },
      update: { completed: true, completedAt: new Date() },
      create: { userId: req.userId, lessonId: id, completed: true, completedAt: new Date() },
    });
    res.json(progress);
  } catch (err) { next(err); }
};

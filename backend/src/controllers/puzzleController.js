import prisma from '../utils/prisma.js';

export const getDailyPuzzle = async (req, res, next) => {
  try {
    // Deterministic daily puzzle based on date
    const today = new Date();
    const dayOfYear = Math.floor((today - new Date(today.getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));

    const count = await prisma.puzzle.count();
    if (count === 0) return res.status(404).json({ error: 'No puzzles available' });

    const skip = dayOfYear % count;
    const puzzle = await prisma.puzzle.findFirst({ skip, take: 1 });
    res.json(puzzle);
  } catch (err) { next(err); }
};

export const getRandomPuzzle = async (req, res, next) => {
  try {
    const { theme, minRating = 800, maxRating = 2800 } = req.query;

    const where = {
      rating: { gte: parseInt(minRating), lte: parseInt(maxRating) },
      ...(theme && { theme }),
    };

    const count = await prisma.puzzle.count({ where });
    if (count === 0) return res.status(404).json({ error: 'No puzzles found' });

    const skip = Math.floor(Math.random() * count);
    const puzzle = await prisma.puzzle.findFirst({ where, skip, take: 1 });
    res.json(puzzle);
  } catch (err) { next(err); }
};

export const submitPuzzleAttempt = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { solved, timeTaken, moves } = req.body;

    const puzzle = await prisma.puzzle.findUnique({ where: { id } });
    if (!puzzle) return res.status(404).json({ error: 'Puzzle not found' });

    const attempt = await prisma.userPuzzleAttempt.create({
      data: {
        userId: req.userId,
        puzzleId: id,
        solved,
        timeTaken,
      },
    });

    res.json({ attempt, correctSolution: puzzle.solution });
  } catch (err) { next(err); }
};

import prisma from '../utils/prisma.js';

const PUBLIC_USER_SELECT = {
  id: true, username: true, avatar: true, rating: true,
  gamesPlayed: true, wins: true, losses: true, draws: true,
  bio: true, country: true, createdAt: true,
};

export const getMe = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { ...PUBLIC_USER_SELECT, email: true, updatedAt: true },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) { next(err); }
};

export const updateMe = async (req, res, next) => {
  try {
    const { bio, avatar, country, username } = req.body;
    const data = {};
    if (bio !== undefined) data.bio = bio;
    if (avatar !== undefined) data.avatar = avatar;
    if (country !== undefined) data.country = country;
    if (username) {
      const existing = await prisma.user.findFirst({
        where: { username, NOT: { id: req.userId } },
      });
      if (existing) return res.status(409).json({ error: 'Username taken' });
      data.username = username;
    }
    const user = await prisma.user.update({
      where: { id: req.userId },
      data,
      select: { ...PUBLIC_USER_SELECT, email: true },
    });
    res.json(user);
  } catch (err) { next(err); }
};

export const getUserByUsername = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { username: req.params.username },
      select: PUBLIC_USER_SELECT,
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) { next(err); }
};

export const getUserGames = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { username: req.params.username } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    const result = req.query.result;
    const mode = req.query.mode;

    const where = {
      OR: [{ whitePlayerId: user.id }, { blackPlayerId: user.id }],
      ...(result ? { result } : {}),
      ...(mode ? { gameType: mode } : {}),
    };

    const [games, total] = await Promise.all([
      prisma.game.findMany({
        where,
        include: {
          whitePlayer: { select: { id: true, username: true, rating: true, avatar: true } },
          blackPlayer: { select: { id: true, username: true, rating: true, avatar: true } },
          _count: { select: { moves: true } },
        },
        orderBy: { startedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.game.count({
        where,
      }),
    ]);

    res.json({
      games: games.map((game) => ({
        ...game,
        hasAnalysis: Boolean(game.analysisCache),
        analysisUpdatedAt: game.analysisUpdatedAt,
      })),
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (err) { next(err); }
};

export const getUserStats = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { username: req.params.username },
      select: PUBLIC_USER_SELECT,
    });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const ratingHistory = await prisma.ratingHistory.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
      take: 100,
      select: { rating: true, createdAt: true },
    });

    const puzzleStats = await prisma.userPuzzleAttempt.aggregate({
      where: { userId: user.id },
      _count: { _all: true },
      _avg: { timeTaken: true },
    });

    const puzzlesSolved = await prisma.userPuzzleAttempt.count({
      where: { userId: user.id, solved: true },
    });

    const lessonsCompleted = await prisma.userLessonProgress.count({
      where: { userId: user.id, completed: true },
    });

    const winRate = user.gamesPlayed > 0
      ? Math.round((user.wins / user.gamesPlayed) * 100)
      : 0;

    res.json({
      ...user,
      winRate,
      ratingHistory,
      puzzleStats: {
        total: puzzleStats._count._all,
        solved: puzzlesSolved,
        avgTime: puzzleStats._avg.timeTaken,
      },
      lessonsCompleted,
    });
  } catch (err) { next(err); }
};

export const searchUsers = async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) return res.json([]);

    const users = await prisma.user.findMany({
      where: { username: { contains: q, mode: 'insensitive' } },
      select: { id: true, username: true, avatar: true, rating: true, country: true },
      take: 10,
    });
    res.json(users);
  } catch (err) { next(err); }
};

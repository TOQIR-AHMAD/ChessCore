import prisma from '../utils/prisma.js';

export const getLeaderboard = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 50, 100);
    const skip = (page - 1) * limit;

    const [players, total] = await Promise.all([
      prisma.user.findMany({
        where: { gamesPlayed: { gte: 1 } },
        select: {
          id: true, username: true, avatar: true, rating: true,
          gamesPlayed: true, wins: true, losses: true, draws: true, country: true,
        },
        orderBy: { rating: 'desc' },
        skip,
        take: limit,
      }),
      prisma.user.count({ where: { gamesPlayed: { gte: 1 } } }),
    ]);

    const ranked = players.map((p, i) => ({
      ...p,
      rank: skip + i + 1,
      winRate: p.gamesPlayed > 0 ? Math.round((p.wins / p.gamesPlayed) * 100) : 0,
    }));

    res.json({ players: ranked, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
};

export const getCountryLeaderboard = async (req, res, next) => {
  try {
    const { code } = req.params;
    const players = await prisma.user.findMany({
      where: { country: code.toUpperCase(), gamesPlayed: { gte: 1 } },
      select: {
        id: true, username: true, avatar: true, rating: true,
        gamesPlayed: true, wins: true, country: true,
      },
      orderBy: { rating: 'desc' },
      take: 50,
    });

    const ranked = players.map((p, i) => ({
      ...p,
      rank: i + 1,
      winRate: p.gamesPlayed > 0 ? Math.round((p.wins / p.gamesPlayed) * 100) : 0,
    }));

    res.json(ranked);
  } catch (err) { next(err); }
};

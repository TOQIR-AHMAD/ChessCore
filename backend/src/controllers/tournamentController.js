import prisma from '../utils/prisma.js';

export const getTournaments = async (_req, res, next) => {
  try {
    const tournaments = await prisma.tournament.findMany({
      where: { status: { in: ['UPCOMING', 'ONGOING'] } },
      include: {
        _count: { select: { participants: true } },
      },
      orderBy: { startTime: 'asc' },
    });
    res.json(tournaments);
  } catch (err) { next(err); }
};

export const getTournament = async (req, res, next) => {
  try {
    const tournament = await prisma.tournament.findUnique({
      where: { id: req.params.id },
      include: {
        participants: {
          include: {
            user: { select: { id: true, username: true, avatar: true, rating: true, country: true } },
          },
          orderBy: { score: 'desc' },
        },
      },
    });
    if (!tournament) return res.status(404).json({ error: 'Tournament not found' });
    res.json(tournament);
  } catch (err) { next(err); }
};

export const joinTournament = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tournament = await prisma.tournament.findUnique({
      where: { id },
      include: { _count: { select: { participants: true } } },
    });

    if (!tournament) return res.status(404).json({ error: 'Tournament not found' });
    if (tournament.status !== 'UPCOMING') return res.status(400).json({ error: 'Tournament is not accepting registrations' });
    if (tournament._count.participants >= tournament.maxPlayers) {
      return res.status(400).json({ error: 'Tournament is full' });
    }

    const participant = await prisma.tournamentParticipant.create({
      data: { tournamentId: id, userId: req.userId },
    });

    res.status(201).json(participant);
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ error: 'Already registered' });
    next(err);
  }
};

import prisma from '../utils/prisma.js';
import stockfishService, { analyzeGameFallback } from '../services/stockfishService.js';
import { detectOpening } from '../utils/ecoData.js';

export const getGame = async (req, res, next) => {
  try {
    const game = await prisma.game.findUnique({
      where: { id: req.params.id },
      include: {
        whitePlayer: { select: { id: true, username: true, rating: true, avatar: true, country: true } },
        blackPlayer: { select: { id: true, username: true, rating: true, avatar: true, country: true } },
        moves: { orderBy: { moveNumber: 'asc' } },
      },
    });
    if (!game) return res.status(404).json({ error: 'Game not found' });

    // Detect opening
    const sanMoves = game.moves.map(m => m.san);
    const opening = detectOpening(sanMoves);

    res.json({ ...game, opening });
  } catch (err) { next(err); }
};

export const analyzeGame = async (req, res, next) => {
  try {
    const game = await prisma.game.findUnique({
      where: { id: req.params.id },
      include: { moves: { orderBy: { moveNumber: 'asc' } } },
    });
    if (!game) return res.status(404).json({ error: 'Game not found' });

    let analysis;
    try {
      analysis = await stockfishService.analyzeGame(game.moves);
    } catch {
      analysis = analyzeGameFallback(game.moves);
    }

    // Calculate accuracy per player
    const whiteMoves = analysis.filter((_, i) => i % 2 === 0);
    const blackMoves = analysis.filter((_, i) => i % 2 === 1);

    const calcAccuracy = (moves) => {
      if (!moves.length) return 100;
      const totalCpLoss = moves.reduce((sum, m) => sum + (m.cpLoss || 0), 0);
      const avgCpLoss = totalCpLoss / moves.length;
      return Math.max(0, Math.round(100 - (avgCpLoss / 10)));
    };

    const sanMoves = game.moves.map(m => m.san);
    const opening = detectOpening(sanMoves);

    res.json({
      gameId: game.id,
      analysis,
      accuracy: {
        white: calcAccuracy(whiteMoves),
        black: calcAccuracy(blackMoves),
      },
      opening,
    });
  } catch (err) { next(err); }
};

export const challengeUser = async (req, res, next) => {
  try {
    const { userId, timeControl, rated = false } = req.body;
    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    // Emit challenge via socket
    req.io.to(`user:${userId}`).emit('game_challenge', {
      from: req.userId,
      timeControl,
      rated,
    });

    await prisma.notification.create({
      data: {
        userId,
        type: 'GAME_INVITE',
        content: `You received a game challenge`,
        relatedId: req.userId,
      },
    });

    res.json({ message: 'Challenge sent' });
  } catch (err) { next(err); }
};

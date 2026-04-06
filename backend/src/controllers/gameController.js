import prisma from '../utils/prisma.js';
import stockfishService, { analyzeGameFallback } from '../services/stockfishService.js';
import { detectOpening } from '../utils/ecoData.js';

function parseCachedAnalysis(game) {
  if (!game.analysisCache) return null;
  try {
    return JSON.parse(game.analysisCache);
  } catch {
    return null;
  }
}

async function persistAnalysis(game, analysis, opening) {
  const whiteMoves = analysis.filter((_, i) => i % 2 === 0);
  const blackMoves = analysis.filter((_, i) => i % 2 === 1);

  const calcAccuracy = (moves) => {
    if (!moves.length) return 100;
    const totalCpLoss = moves.reduce((sum, move) => sum + (move.cpLoss || 0), 0);
    const avgCpLoss = totalCpLoss / moves.length;
    return Math.max(0, Math.round(100 - avgCpLoss / 12));
  };

  const payload = {
    analysis,
    accuracy: {
      white: calcAccuracy(whiteMoves),
      black: calcAccuracy(blackMoves),
    },
    opening,
  };

  await prisma.$transaction([
    prisma.game.update({
      where: { id: game.id },
      data: {
        analysisCache: JSON.stringify(payload),
        analysisEngine: stockfishService.isReady ? `stockfish-depth-${process.env.ANALYSIS_DEPTH || 16}` : 'fallback',
        analysisUpdatedAt: new Date(),
      },
    }),
    ...analysis
      .filter((item) => Number.isFinite(item.evaluation))
      .map((item) =>
        prisma.move.updateMany({
          where: { gameId: game.id, moveNumber: item.moveNumber },
          data: { evaluation: item.evaluation },
        })
      ),
  ]);

  return payload;
}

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

    const sanMoves = game.moves.map((m) => m.san);
    const opening = detectOpening(sanMoves);
    const cached = parseCachedAnalysis(game);

    res.json({
      ...game,
      opening,
      hasAnalysis: Boolean(cached),
      analysisUpdatedAt: game.analysisUpdatedAt,
      analysisEngine: game.analysisEngine,
    });
  } catch (err) {
    next(err);
  }
};

export const analyzeGame = async (req, res, next) => {
  try {
    const game = await prisma.game.findUnique({
      where: { id: req.params.id },
      include: { moves: { orderBy: { moveNumber: 'asc' } } },
    });
    if (!game) return res.status(404).json({ error: 'Game not found' });

    const force = req.query.force === '1';
    const cached = !force ? parseCachedAnalysis(game) : null;
    if (cached) {
      return res.json({
        gameId: game.id,
        ...cached,
        cached: true,
        analysisUpdatedAt: game.analysisUpdatedAt,
        analysisEngine: game.analysisEngine,
      });
    }

    let analysis;
    try {
      analysis = await stockfishService.analyzeGame(game.moves);
    } catch {
      analysis = analyzeGameFallback(game.moves);
    }

    const opening = detectOpening(game.moves.map((move) => move.san));
    const payload = await persistAnalysis(game, analysis, opening);

    res.json({
      gameId: game.id,
      ...payload,
      cached: false,
      analysisUpdatedAt: new Date().toISOString(),
      analysisEngine: stockfishService.isReady ? `stockfish-depth-${process.env.ANALYSIS_DEPTH || 16}` : 'fallback',
    });
  } catch (err) {
    next(err);
  }
};

export const challengeUser = async (req, res, next) => {
  try {
    const { userId, timeControl, rated = false } = req.body;
    const requester = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { id: true, username: true },
    });
    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true },
    });

    if (!requester || !targetUser) return res.status(404).json({ error: 'User not found' });

    req.io.to(`user:${userId}`).emit('game_challenge', {
      from: requester,
      fromUserId: req.userId,
      timeControl,
      rated,
    });

    await prisma.notification.create({
      data: {
        userId,
        type: 'GAME_INVITE',
        content: 'You received a game challenge',
        relatedId: req.userId,
      },
    });

    res.json({ message: 'Challenge sent' });
  } catch (err) {
    next(err);
  }
};

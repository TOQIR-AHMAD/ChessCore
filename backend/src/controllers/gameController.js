import prisma from '../utils/prisma.js';
import stockfishService, { analyzeGameFallback } from '../services/stockfishService.js';
import { detectOpening } from '../utils/ecoData.js';
import bcrypt from 'bcryptjs';

// Ensure a system BOT user exists for each bot level and return its id
async function getOrCreateBotUser(level) {
  const botEmail = `bot_level_${level}@system.chess`;
  const existing = await prisma.user.findUnique({ where: { email: botEmail } });
  if (existing) return existing.id;
  const bot = await prisma.user.create({
    data: {
      username: `Bot_${['Beginner','Easy','Intermediate','Advanced','Expert','Master'][level - 1] || level}`,
      email: botEmail,
      passwordHash: await bcrypt.hash(Math.random().toString(36), 4),
      rating: [400, 700, 1000, 1400, 1800, 2200][level - 1] || 1000,
    },
  });
  return bot.id;
}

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

// POST /games/bot  — save a completed bot game so it can be analyzed
export const saveBotGame = async (req, res, next) => {
  try {
    const { pgn, moves, result, resultReason, timeControl, playerColor, level } = req.body;
    if (!pgn || !moves || !result) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const userId = req.userId;
    const botId  = await getOrCreateBotUser(level || 1);

    const whitePlayerId = playerColor === 'black' ? botId : userId;
    const blackPlayerId = playerColor === 'black' ? userId : botId;

    const game = await prisma.game.create({
      data: {
        whitePlayerId,
        blackPlayerId,
        pgn,
        result,
        resultReason: resultReason || null,
        timeControl: timeControl || '10+0',
        gameType: 'bot',
        rated: false,
        endedAt: new Date(),
        moves: {
          create: moves.map((m, i) => ({
            moveNumber: i + 1,
            san: m.san,
            uci: m.uci || null,
            fen: m.fen,
            timeTaken: m.timeTaken || null,
          })),
        },
      },
    });

    res.json({ gameId: game.id });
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

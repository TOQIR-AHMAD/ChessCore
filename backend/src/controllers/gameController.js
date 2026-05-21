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
    const force = req.query.force === '1' || req.query.force === 'true';
    const game = await prisma.game.findUnique({
      where: { id: req.params.id },
      include: { moves: { orderBy: { moveNumber: 'asc' } } },
    });
    if (!game) return res.status(404).json({ error: 'Game not found' });

    // Serve cached analysis if we have it and the caller hasn't asked for a fresh run.
    // We refuse to serve a cache that looks like it came from a broken engine run
    // (all moves classified as 'normal' / 'good', no real evals). This typically
    // happens when the cache was written before Stockfish was set up properly.
    if (!force && game.analysisCache) {
      try {
        const cached = JSON.parse(game.analysisCache);
        const list = cached.analysis || [];
        const meaningfulClasses = ['brilliant','great','best','excellent','book','inaccuracy','mistake','blunder'];
        const hasMeaningful = list.some((m) =>
          meaningfulClasses.includes(m.classification) ||
          (Number.isFinite(m.evaluation) && m.evaluation !== 0) ||
          (Number.isFinite(m.cpLoss) && m.cpLoss > 0)
        );
        if (hasMeaningful) {
          return res.json({ ...cached, cached: true });
        }
        console.log(`[analysis] cached analysis for game ${game.id} looks empty — re-running`);
      } catch { /* fall through to re-analyze */ }
    }

    let result;
    try {
      result = await stockfishService.analyzeGame(game.moves);
    } catch (err) {
      console.warn('Stockfish analyze threw:', err.message);
      result = analyzeGameFallback(game.moves);
    }
    const { analysis, hasEngine } = result;

    // Per-side accuracy is the average of per-move accuracy values that the
    // engine produced (chess.com win-% formula, see stockfishService.js).
    const whiteMoves = analysis.filter((_, i) => i % 2 === 0);
    const blackMoves = analysis.filter((_, i) => i % 2 === 1);

    const avgAccuracy = (moves) => {
      if (!moves.length) return 100;
      const sum = moves.reduce((s, m) => s + (typeof m.accuracy === 'number' ? m.accuracy : 100), 0);
      return Math.round(sum / moves.length);
    };

    // Classification counts per side (so the UI can show "3 blunders, 5 mistakes" etc.)
    const countClasses = (moves) => moves.reduce((acc, m) => {
      const k = m.classification || 'good';
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});

    const sanMoves = game.moves.map((m) => m.san);
    const opening = detectOpening(sanMoves);

    const payload = {
      gameId: game.id,
      analysis,
      accuracy: {
        white: avgAccuracy(whiteMoves),
        black: avgAccuracy(blackMoves),
      },
      classifications: {
        white: countClasses(whiteMoves),
        black: countClasses(blackMoves),
      },
      opening,
      hasEngine,
      analysisEngine: hasEngine ? 'Stockfish' : 'fallback',
      analysisUpdatedAt: new Date(),
    };

    // Cache real engine results only — and only if the result is genuinely
    // meaningful (has at least one non-zero eval or non-'normal' classification).
    // Otherwise the engine may have started but failed to actually evaluate,
    // and we don't want to lock in 100%/100% fake data.
    const meaningfulClasses = ['brilliant','great','best','excellent','book','inaccuracy','mistake','blunder'];
    const isMeaningful = analysis.some((m) =>
      meaningfulClasses.includes(m.classification) ||
      (Number.isFinite(m.evaluation) && m.evaluation !== 0) ||
      (Number.isFinite(m.cpLoss) && m.cpLoss > 0)
    );
    if (hasEngine && isMeaningful) {
      try {
        await prisma.game.update({
          where: { id: game.id },
          data: {
            analysisCache: JSON.stringify(payload),
            analysisEngine: 'Stockfish',
            analysisUpdatedAt: new Date(),
          },
        });
      } catch (err) {
        console.warn('Failed to cache analysis:', err.message);
      }
    } else {
      console.log(`[analysis] not caching for game ${game.id} (hasEngine=${hasEngine}, meaningful=${isMeaningful})`);
    }

    res.json(payload);
  } catch (err) { next(err); }
};

// Find or create a synthetic user account used as the opponent for bot games.
// Each difficulty level gets its own account so games show the right opponent
// name (e.g. "Stockfish_Beginner", "Stockfish_Master").
const BOT_LEVEL_NAMES = {
  1: 'Beginner', 2: 'Easy', 3: 'Intermediate',
  4: 'Advanced', 5: 'Expert', 6: 'Master',
};
const BOT_LEVEL_RATING = { 1: 400, 2: 700, 3: 1000, 4: 1400, 5: 1800, 6: 2200 };

async function ensureBotUser(level) {
  const name = `Stockfish_${BOT_LEVEL_NAMES[level] || 'Bot'}`;
  const username = name;
  const email = `${name.toLowerCase()}@bots.chesscore.local`;
  let bot = await prisma.user.findUnique({ where: { username } });
  if (!bot) {
    bot = await prisma.user.create({
      data: {
        username,
        email,
        passwordHash: 'BOT_NO_LOGIN',
        rating: BOT_LEVEL_RATING[level] || 1200,
        bio: `Chess engine bot at the ${BOT_LEVEL_NAMES[level] || 'Bot'} level.`,
        country: 'AI',
      },
    });
  }
  return bot;
}

// Persist a finished bot game. The frontend plays bot games entirely client-side
// (no socket round-trips), so we receive the whole game state here at the end.
export const saveBotGame = async (req, res, next) => {
  try {
    const { pgn, moves = [], result, resultReason, timeControl = '10+0', playerColor = 'white', level = 3 } = req.body;
    if (!Array.isArray(moves) || moves.length === 0) {
      return res.status(400).json({ error: 'moves array is required' });
    }

    const bot = await ensureBotUser(level);
    const userId = req.userId;
    const isUserWhite = playerColor === 'white';

    const game = await prisma.$transaction(async (tx) => {
      const created = await tx.game.create({
        data: {
          whitePlayerId: isUserWhite ? userId : bot.id,
          blackPlayerId: isUserWhite ? bot.id : userId,
          timeControl,
          rated: false,
          gameType: 'bot',
          pgn: pgn || null,
          fen: moves[moves.length - 1]?.fen || null,
          result: result || null,
          resultReason: resultReason || null,
          endedAt: result ? new Date() : null,
        },
      });

      await tx.move.createMany({
        data: moves.map((m, i) => ({
          gameId: created.id,
          moveNumber: i + 1,
          san: m.san,
          uci: m.uci || null,
          fen: m.fen || '',
          timeTaken: typeof m.timeTaken === 'number' ? m.timeTaken : null,
        })),
      });

      return created;
    });

    // Update games-played stat (no rating change because bot games aren't rated).
    await prisma.user.update({
      where: { id: userId },
      data: { gamesPlayed: { increment: 1 } },
    }).catch(() => {});

    res.json({ gameId: game.id });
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

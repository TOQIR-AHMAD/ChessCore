import { Chess } from 'chess.js';
import prisma from '../utils/prisma.js';
import { calculateElo } from './eloService.js';

export async function createGame({ whitePlayerId, blackPlayerId, timeControl, rated = false }) {
  const chess = new Chess();
  return prisma.game.create({
    data: {
      whitePlayerId,
      blackPlayerId,
      timeControl,
      rated,
      fen: chess.fen(),
      gameType: rated ? 'rated' : 'casual',
    },
    include: {
      whitePlayer: { select: { id: true, username: true, rating: true, avatar: true } },
      blackPlayer: { select: { id: true, username: true, rating: true, avatar: true } },
    },
  });
}

function restorePosition(moves) {
  const chess = new Chess();
  for (const m of moves) {
    if (!m?.san) {
      throw new Error('Corrupted move history');
    }
    const applied = chess.move(m.san);
    if (!applied) {
      throw new Error(`Cannot replay move ${m.moveNumber}: ${m.san}`);
    }
  }
  return chess;
}

export async function processMove(gameId, userId, san, timeTaken) {
  // Serialize the read-validate-write under a single transaction so two
  // concurrent moves on the same game can't both pass the turn check on
  // stale state. We always replay from the moves array (not PGN) so a
  // partially written PGN can never corrupt the next move's base state.
  const txResult = await prisma.$transaction(async (tx) => {
    const game = await tx.game.findUnique({
      where: { id: gameId },
      include: { moves: { orderBy: { moveNumber: 'asc' } } },
    });

    if (!game) throw new Error('Game not found');
    if (game.result) throw new Error('Game is already over');

    const chess = restorePosition(game.moves);

    const isWhiteTurn = chess.turn() === 'w';
    const correctPlayer = isWhiteTurn ? game.whitePlayerId : game.blackPlayerId;
    if (userId !== correctPlayer) throw new Error('Not your turn');

    const result = chess.move(san);
    if (!result) throw new Error('Invalid move');

    const moveNumber = game.moves.length + 1;
    const fen = chess.fen();
    const uci = result.from + result.to + (result.promotion || '');

    await tx.move.create({
      data: { gameId, moveNumber, san: result.san, uci, fen, timeTaken },
    });

    await tx.game.update({
      where: { id: gameId },
      data: {
        fen,
        pgn: chess.pgn(),
        analysisCache: null,
        analysisEngine: null,
        analysisUpdatedAt: null,
      },
    });

    let finalResult = null;
    let finalReason = null;
    if (chess.isGameOver()) {
      if (chess.isCheckmate()) {
        finalResult = isWhiteTurn ? 'black' : 'white';
        finalReason = 'checkmate';
      } else if (chess.isStalemate()) {
        finalResult = 'draw';
        finalReason = 'stalemate';
      } else if (chess.isInsufficientMaterial()) {
        finalResult = 'draw';
        finalReason = 'insufficient';
      } else if (chess.isThreefoldRepetition()) {
        finalResult = 'draw';
        finalReason = 'threefold';
      } else if (chess.isDraw()) {
        finalResult = 'draw';
        finalReason = 'draw';
      }
    }

    return {
      move: { san: result.san, uci },
      fen,
      pgn: chess.pgn(),
      isCheck: chess.inCheck(),
      isGameOver: chess.isGameOver(),
      finalResult,
      finalReason,
    };
  });

  let gameOver = null;
  if (txResult.isGameOver && txResult.finalResult) {
    gameOver = await endGame(gameId, txResult.finalResult, txResult.finalReason);
  }

  return {
    move: txResult.move,
    fen: txResult.fen,
    pgn: txResult.pgn,
    isCheck: txResult.isCheck,
    isGameOver: txResult.isGameOver,
    gameOver,
  };
}

export async function endGame(gameId, result, resultReason) {
  // Idempotent claim: only one caller can transition a game from result=null
  // to a final result. Subsequent callers (timeout race, double resign) see
  // count===0 and return null without double-incrementing stats.
  const claim = await prisma.game.updateMany({
    where: { id: gameId, result: null },
    data: { result, resultReason, endedAt: new Date() },
  });
  if (claim.count === 0) return null;

  const game = await prisma.game.findUnique({
    where: { id: gameId },
    include: { whitePlayer: true, blackPlayer: true },
  });
  if (!game) return null;

  let whiteRatingAfter = game.whitePlayer.rating;
  let blackRatingAfter = game.blackPlayer.rating;
  let eloChanges = null;

  if (game.rated && result) {
    // Use live gamesPlayed so K-factor reflects current state, not a stale
    // snapshot from when this game started.
    const [whiteNow, blackNow] = await Promise.all([
      prisma.user.findUnique({
        where: { id: game.whitePlayerId },
        select: { rating: true, gamesPlayed: true },
      }),
      prisma.user.findUnique({
        where: { id: game.blackPlayerId },
        select: { rating: true, gamesPlayed: true },
      }),
    ]);

    const elo = calculateElo(
      whiteNow.rating,
      blackNow.rating,
      result,
      whiteNow.gamesPlayed,
      blackNow.gamesPlayed
    );
    whiteRatingAfter = elo.newWhiteRating;
    blackRatingAfter = elo.newBlackRating;
    eloChanges = elo;

    await Promise.all([
      prisma.user.update({
        where: { id: game.whitePlayerId },
        data: {
          rating: whiteRatingAfter,
          gamesPlayed: { increment: 1 },
          wins: result === 'white' ? { increment: 1 } : undefined,
          losses: result === 'black' ? { increment: 1 } : undefined,
          draws: result === 'draw' ? { increment: 1 } : undefined,
        },
      }),
      prisma.user.update({
        where: { id: game.blackPlayerId },
        data: {
          rating: blackRatingAfter,
          gamesPlayed: { increment: 1 },
          wins: result === 'black' ? { increment: 1 } : undefined,
          losses: result === 'white' ? { increment: 1 } : undefined,
          draws: result === 'draw' ? { increment: 1 } : undefined,
        },
      }),
      prisma.ratingHistory.createMany({
        data: [
          { userId: game.whitePlayerId, rating: whiteRatingAfter, gameId },
          { userId: game.blackPlayerId, rating: blackRatingAfter, gameId },
        ],
      }),
    ]);
  } else {
    await Promise.all([
      prisma.user.update({
        where: { id: game.whitePlayerId },
        data: { gamesPlayed: { increment: 1 } },
      }),
      prisma.user.update({
        where: { id: game.blackPlayerId },
        data: { gamesPlayed: { increment: 1 } },
      }),
    ]);
  }

  const updatedGame = await prisma.game.update({
    where: { id: gameId },
    data: {
      whiteRatingBefore: game.whitePlayer.rating,
      blackRatingBefore: game.blackPlayer.rating,
      whiteRatingAfter,
      blackRatingAfter,
    },
  });

  return { game: updatedGame, eloChanges };
}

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

export async function processMove(gameId, userId, san, timeTaken) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    include: { moves: { orderBy: { moveNumber: 'asc' } } },
  });

  if (!game) throw new Error('Game not found');
  if (game.result) throw new Error('Game is already over');

  const chess = new Chess();
  // Restore position from moves
  if (game.pgn) {
    chess.loadPgn(game.pgn);
  } else {
    for (const m of game.moves) {
      chess.move(m.san);
    }
  }

  // Validate it's the correct player's turn
  const isWhiteTurn = chess.turn() === 'w';
  const correctPlayer = isWhiteTurn ? game.whitePlayerId : game.blackPlayerId;
  if (userId !== correctPlayer) throw new Error('Not your turn');

  // Make the move
  const result = chess.move(san);
  if (!result) throw new Error('Invalid move');

  const moveNumber = game.moves.length + 1;
  const fen = chess.fen();

  // Save move
  await prisma.move.create({
    data: {
      gameId,
      moveNumber,
      san: result.san,
      uci: result.from + result.to + (result.promotion || ''),
      fen,
      timeTaken,
    },
  });

  // Update game fen and pgn
  await prisma.game.update({
    where: { id: gameId },
    data: {
      fen,
      pgn: chess.pgn(),
      analysisCache: null,
      analysisEngine: null,
      analysisUpdatedAt: null,
    },
  });

  let gameOver = null;

  if (chess.isGameOver()) {
    let gameResult = null;
    let reason = null;

    if (chess.isCheckmate()) {
      gameResult = isWhiteTurn ? 'black' : 'white'; // The player who just moved wins
      reason = 'checkmate';
    } else if (chess.isStalemate()) {
      gameResult = 'draw';
      reason = 'stalemate';
    } else if (chess.isInsufficientMaterial()) {
      gameResult = 'draw';
      reason = 'insufficient';
    } else if (chess.isThreefoldRepetition()) {
      gameResult = 'draw';
      reason = 'threefold';
    } else if (chess.isDraw()) {
      gameResult = 'draw';
      reason = 'draw';
    }

    gameOver = await endGame(gameId, gameResult, reason);
  }

  return {
    move: { san: result.san, uci: result.from + result.to + (result.promotion || '') },
    fen,
    pgn: chess.pgn(),
    isCheck: chess.inCheck(),
    isGameOver: chess.isGameOver(),
    gameOver,
  };
}

export async function endGame(gameId, result, resultReason) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    include: {
      whitePlayer: true,
      blackPlayer: true,
    },
  });

  if (!game || game.result) return null;

  let whiteRatingAfter = game.whitePlayer.rating;
  let blackRatingAfter = game.blackPlayer.rating;
  let eloChanges = null;

  if (game.rated && result) {
    const elo = calculateElo(
      game.whitePlayer.rating,
      game.blackPlayer.rating,
      result,
      game.whitePlayer.gamesPlayed,
      game.blackPlayer.gamesPlayed
    );
    whiteRatingAfter = elo.newWhiteRating;
    blackRatingAfter = elo.newBlackRating;
    eloChanges = elo;

    // Update player ratings and stats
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
    // Keep full historical stats for unrated games as well.
    await Promise.all([
      prisma.user.update({
        where: { id: game.whitePlayerId },
        data: {
          gamesPlayed: { increment: 1 },
          wins: result === 'white' ? { increment: 1 } : undefined,
          losses: result === 'black' ? { increment: 1 } : undefined,
          draws: result === 'draw' ? { increment: 1 } : undefined,
        },
      }),
      prisma.user.update({
        where: { id: game.blackPlayerId },
        data: {
          gamesPlayed: { increment: 1 },
          wins: result === 'black' ? { increment: 1 } : undefined,
          losses: result === 'white' ? { increment: 1 } : undefined,
          draws: result === 'draw' ? { increment: 1 } : undefined,
        },
      }),
    ]);
  }

  const updatedGame = await prisma.game.update({
    where: { id: gameId },
    data: {
      result,
      resultReason,
      endedAt: new Date(),
      whiteRatingBefore: game.whitePlayer.rating,
      blackRatingBefore: game.blackPlayer.rating,
      whiteRatingAfter,
      blackRatingAfter,
    },
  });

  return { game: updatedGame, eloChanges };
}

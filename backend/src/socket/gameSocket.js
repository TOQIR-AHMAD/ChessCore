import { processMove, endGame } from '../services/gameService.js';
import prisma from '../utils/prisma.js';

// In-memory game clocks + their broadcast intervals
const gameClocks = new Map(); // gameId -> { white, black, increment, turn, lastTick, running, seq }
const gameIntervals = new Map(); // gameId -> setInterval handle

function parseTimeControl(tc) {
  const [base, increment] = tc.split('+').map(Number);
  return { base: base * 60 * 1000, increment: (increment || 0) * 1000 };
}

function startClock(gameId, timeControl) {
  const { base, increment } = parseTimeControl(timeControl);
  gameClocks.set(gameId, {
    white: base,
    black: base,
    increment,
    turn: 'w',
    lastTick: Date.now(),
    running: true,
    seq: 0,
  });
}

function tickClock(gameId) {
  const clock = gameClocks.get(gameId);
  if (!clock || !clock.running) return null;

  const now = Date.now();
  const elapsed = now - clock.lastTick;
  clock.lastTick = now;

  if (clock.turn === 'w') {
    clock.white = Math.max(0, clock.white - elapsed);
  } else {
    clock.black = Math.max(0, clock.black - elapsed);
  }

  return clock;
}

function switchTurn(gameId, increment = 0) {
  const clock = gameClocks.get(gameId);
  if (!clock) return null;

  if (clock.turn === 'w') {
    clock.white += increment;
    clock.turn = 'b';
  } else {
    clock.black += increment;
    clock.turn = 'w';
  }
  clock.lastTick = Date.now();
  clock.seq += 1;
  return clock;
}

function clockSnapshot(clock) {
  if (!clock) return null;
  return { white: clock.white, black: clock.black, turn: clock.turn, seq: clock.seq };
}

function stopGameInterval(gameId) {
  const handle = gameIntervals.get(gameId);
  if (handle) {
    clearInterval(handle);
    gameIntervals.delete(gameId);
  }
}

function cleanupGame(gameId) {
  stopGameInterval(gameId);
  gameClocks.delete(gameId);
}

export function setupGameSocket(io, socket) {
  socket.on('join_game', async ({ gameId }) => {
    socket.join(`game:${gameId}`);
    const clock = gameClocks.get(gameId);
    if (clock) {
      // Tick before emitting so a freshly-joining client sees current time.
      const ticked = tickClock(gameId);
      socket.emit('clock_sync', clockSnapshot(ticked));
    }
    const room = io.sockets.adapter.rooms.get(`game:${gameId}`);
    io.to(`game:${gameId}`).emit('spectator_count', { count: room ? room.size : 0 });
  });

  socket.on('leave_game', ({ gameId }) => {
    socket.leave(`game:${gameId}`);
    // Don't clean up the clock here — other sockets may still be in the room
    // and the game is still ongoing. Cleanup happens on game_over/timeout.
  });

  socket.on('make_move', async ({ gameId, san, timeTaken }) => {
    // Capture elapsed-since-last-tick at entry, but only debit it after the
    // move is accepted. This way rejected moves don't burn time, but the
    // mover is still charged for the thinking interval (not the DB write).
    const entryClock = gameClocks.get(gameId);
    const entryElapsed = entryClock?.running ? Date.now() - entryClock.lastTick : 0;

    try {
      const result = await processMove(gameId, socket.userId, san, timeTaken);

      // Move succeeded — apply the captured elapsed, then switch turns.
      if (entryClock) {
        if (entryClock.turn === 'w') {
          entryClock.white = Math.max(0, entryClock.white - entryElapsed);
        } else {
          entryClock.black = Math.max(0, entryClock.black - entryElapsed);
        }
        entryClock.lastTick = Date.now();
      }
      const clockData = gameClocks.get(gameId);
      const newClock = switchTurn(gameId, clockData?.increment || 0);

      io.to(`game:${gameId}`).emit('move_made', {
        ...result,
        clock: clockSnapshot(newClock),
      });

      // Timeout check post-move. endGame is idempotent so even if the periodic
      // interval also detects this, only one path will broadcast game_over.
      if (newClock && (newClock.white <= 0 || newClock.black <= 0)) {
        const loser = newClock.white <= 0 ? 'white' : 'black';
        const winner = loser === 'white' ? 'black' : 'white';
        const gameOverData = await endGame(gameId, winner, 'timeout');
        if (gameOverData) {
          io.to(`game:${gameId}`).emit('game_over', {
            result: winner,
            reason: 'timeout',
            ...gameOverData,
          });
        }
        cleanupGame(gameId);
        return;
      }

      if (result.isGameOver && result.gameOver) {
        cleanupGame(gameId);
        io.to(`game:${gameId}`).emit('game_over', {
          result: result.gameOver.game.result,
          reason: result.gameOver.game.resultReason,
          eloChanges: result.gameOver.eloChanges,
        });
      }
    } catch (err) {
      socket.emit('move_error', { error: err.message });
    }
  });

  socket.on('game_started', ({ gameId, timeControl }) => {
    if (!gameClocks.has(gameId)) {
      startClock(gameId, timeControl);
    }

    // Dedupe the broadcast interval per game so repeated 'game_started' (one
    // from each client) doesn't spawn N intervals all firing simultaneously.
    if (gameIntervals.has(gameId)) return;

    const syncInterval = setInterval(async () => {
      const clock = gameClocks.get(gameId);
      if (!clock) {
        stopGameInterval(gameId);
        return;
      }
      const ticked = tickClock(gameId);
      if (!ticked) return;

      io.to(`game:${gameId}`).emit('clock_sync', clockSnapshot(ticked));

      if (ticked.white <= 0 || ticked.black <= 0) {
        // Stop the interval immediately so we don't race with ourselves while
        // the awaited endGame() completes.
        stopGameInterval(gameId);
        const loser = ticked.white <= 0 ? 'white' : 'black';
        const winner = loser === 'white' ? 'black' : 'white';
        try {
          const gameOverData = await endGame(gameId, winner, 'timeout');
          if (gameOverData) {
            io.to(`game:${gameId}`).emit('game_over', {
              result: winner,
              reason: 'timeout',
              ...gameOverData,
            });
          }
        } finally {
          gameClocks.delete(gameId);
        }
      }
    }, 1000);

    gameIntervals.set(gameId, syncInterval);
  });

  socket.on('resign', async ({ gameId }) => {
    try {
      const game = await prisma.game.findUnique({ where: { id: gameId } });
      if (!game || game.result) return;
      if (game.whitePlayerId !== socket.userId && game.blackPlayerId !== socket.userId) return;

      const winner = game.whitePlayerId === socket.userId ? 'black' : 'white';
      const gameOverData = await endGame(gameId, winner, 'resignation');
      if (!gameOverData) return;

      cleanupGame(gameId);
      io.to(`game:${gameId}`).emit('game_over', {
        result: winner,
        reason: 'resignation',
        resignedBy: socket.userId,
        ...gameOverData,
      });
    } catch (err) {
      socket.emit('error', { message: err.message });
    }
  });

  socket.on('offer_draw', ({ gameId }) => {
    socket.to(`game:${gameId}`).emit('draw_offered', { byUserId: socket.userId });
  });

  socket.on('accept_draw', async ({ gameId }) => {
    try {
      const gameOverData = await endGame(gameId, 'draw', 'agreement');
      if (!gameOverData) return;
      cleanupGame(gameId);
      io.to(`game:${gameId}`).emit('game_over', {
        result: 'draw',
        reason: 'agreement',
        ...gameOverData,
      });
    } catch (err) {
      socket.emit('error', { message: err.message });
    }
  });

  socket.on('decline_draw', ({ gameId }) => {
    socket.to(`game:${gameId}`).emit('draw_declined', { byUserId: socket.userId });
  });

  socket.on('spectate_game', ({ gameId }) => {
    socket.join(`game:${gameId}`);
    socket.emit('joined_as_spectator', { gameId });
  });
}

import { processMove, endGame } from '../services/gameService.js';
import prisma from '../utils/prisma.js';

// In-memory game clocks
const gameClocks = new Map(); // gameId -> { white: ms, black: ms, turn: 'w'|'b', lastTick: Date }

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

  // Add increment to the player who just moved
  if (clock.turn === 'w') {
    clock.white += increment;
    clock.turn = 'b';
  } else {
    clock.black += increment;
    clock.turn = 'w';
  }
  clock.lastTick = Date.now();
  return clock;
}

export function setupGameSocket(io, socket) {
  socket.on('join_game', async ({ gameId }) => {
    socket.join(`game:${gameId}`);
    const clock = gameClocks.get(gameId);
    if (clock) {
      const ticked = tickClock(gameId);
      socket.emit('clock_sync', { white: ticked.white, black: ticked.black, turn: ticked.turn });
    }
    // Emit spectator count
    const room = io.sockets.adapter.rooms.get(`game:${gameId}`);
    io.to(`game:${gameId}`).emit('spectator_count', { count: room ? room.size : 0 });
  });

  socket.on('leave_game', ({ gameId }) => {
    socket.leave(`game:${gameId}`);
  });

  socket.on('make_move', async ({ gameId, san, timeTaken }) => {
    try {
      const clock = tickClock(gameId);
      const result = await processMove(gameId, socket.userId, san, timeTaken);

      // Switch clock turn
      const clockData = gameClocks.get(gameId);
      const newClock = switchTurn(gameId, clockData?.increment || 0);

      // Broadcast move to all in game room
      io.to(`game:${gameId}`).emit('move_made', {
        ...result,
        clock: newClock ? { white: newClock.white, black: newClock.black, turn: newClock.turn } : null,
      });

      // Check for timeout
      if (newClock && (newClock.white <= 0 || newClock.black <= 0)) {
        const loser = newClock.white <= 0 ? 'white' : 'black';
        const winner = loser === 'white' ? 'black' : 'white';
        const gameOverData = await endGame(gameId, winner, 'timeout');
        gameClocks.delete(gameId);
        io.to(`game:${gameId}`).emit('game_over', {
          result: winner,
          reason: 'timeout',
          ...gameOverData,
        });
        return;
      }

      if (result.isGameOver && result.gameOver) {
        gameClocks.delete(gameId);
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
    // Start periodic clock sync
    const syncInterval = setInterval(() => {
      const clock = gameClocks.get(gameId);
      if (!clock) { clearInterval(syncInterval); return; }
      const ticked = tickClock(gameId);
      if (ticked) {
        io.to(`game:${gameId}`).emit('clock_sync', {
          white: ticked.white,
          black: ticked.black,
          turn: ticked.turn,
        });
        // Check timeout
        if (ticked.white <= 0 || ticked.black <= 0) {
          clearInterval(syncInterval);
          const loser = ticked.white <= 0 ? 'white' : 'black';
          const winner = loser === 'white' ? 'black' : 'white';
          endGame(gameId, winner, 'timeout').then((gameOverData) => {
            gameClocks.delete(gameId);
            io.to(`game:${gameId}`).emit('game_over', {
              result: winner,
              reason: 'timeout',
              ...gameOverData,
            });
          });
        }
      }
    }, 1000);
  });

  socket.on('resign', async ({ gameId }) => {
    try {
      const game = await prisma.game.findUnique({ where: { id: gameId } });
      if (!game || game.result) return;

      const winner = game.whitePlayerId === socket.userId ? 'black' : 'white';
      const gameOverData = await endGame(gameId, winner, 'resignation');
      gameClocks.delete(gameId);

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
      gameClocks.delete(gameId);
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

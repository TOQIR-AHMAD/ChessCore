import { createGame } from '../services/gameService.js';

// seekQueue: Map<timeControl, Array<{userId, socketId, rated}>>
const seekQueue = new Map();

function findMatch(timeControl, rated, userId) {
  const queue = seekQueue.get(timeControl) || [];
  const idx = queue.findIndex(s => s.userId !== userId && s.rated === rated);
  if (idx === -1) return null;
  const match = queue.splice(idx, 1)[0];
  seekQueue.set(timeControl, queue);
  return match;
}

function addToQueue(timeControl, entry) {
  if (!seekQueue.has(timeControl)) seekQueue.set(timeControl, []);
  seekQueue.get(timeControl).push(entry);
}

function removeFromQueue(socketId) {
  for (const [tc, queue] of seekQueue.entries()) {
    const filtered = queue.filter(s => s.socketId !== socketId);
    seekQueue.set(tc, filtered);
  }
}

export function setupLobbySocket(io, socket) {
  socket.on('seek_game', async ({ timeControl, rated = false }) => {
    const existing = findMatch(timeControl, rated, socket.userId);

    if (existing) {
      // Match found — create game
      try {
        const isWhite = Math.random() < 0.5;
        const game = await createGame({
          whitePlayerId: isWhite ? socket.userId : existing.userId,
          blackPlayerId: isWhite ? existing.userId : socket.userId,
          timeControl,
          rated,
        });

        const matchData = {
          gameId: game.id,
          whitePlayer: game.whitePlayer,
          blackPlayer: game.blackPlayer,
          timeControl,
          rated,
        };

        socket.emit('match_found', matchData);
        io.to(`user:${existing.userId}`).emit('match_found', matchData);
      } catch (err) {
        socket.emit('seek_error', { error: err.message });
      }
    } else {
      addToQueue(timeControl, {
        userId: socket.userId,
        socketId: socket.id,
        rated,
        user: socket.user,
      });
      socket.emit('seek_started', { timeControl, rated });
    }
  });

  socket.on('cancel_seek', () => {
    removeFromQueue(socket.id);
    socket.emit('seek_cancelled');
  });

  socket.on('challenge_user', async ({ userId, timeControl, rated = false }) => {
    if (!userId || userId === socket.userId) {
      socket.emit('challenge_error', { error: 'Choose another player' });
      return;
    }

    if (!io.isUserOnline?.(userId)) {
      socket.emit('challenge_error', { error: 'That friend is not online right now' });
      return;
    }

    const challengeData = {
      challengeId: `${socket.userId}-${userId}-${Date.now()}`,
      from: socket.user,
      fromUserId: socket.userId,
      toUserId: userId,
      timeControl,
      rated,
    };
    io.to(`user:${userId}`).emit('game_challenge', challengeData);
    socket.emit('challenge_sent', challengeData);
  });

  socket.on('accept_challenge', async ({ challengerId, timeControl, rated }) => {
    try {
      const isWhite = Math.random() < 0.5;
      const game = await createGame({
        whitePlayerId: isWhite ? socket.userId : challengerId,
        blackPlayerId: isWhite ? challengerId : socket.userId,
        timeControl,
        rated,
      });

      const matchData = {
        gameId: game.id,
        whitePlayer: game.whitePlayer,
        blackPlayer: game.blackPlayer,
        timeControl,
        rated,
      };

      socket.emit('match_found', matchData);
      io.to(`user:${challengerId}`).emit('match_found', matchData);
    } catch (err) {
      socket.emit('challenge_error', { error: err.message });
    }
  });

  socket.on('decline_challenge', ({ challengerId }) => {
    io.to(`user:${challengerId}`).emit('challenge_declined', { byUserId: socket.userId });
  });

  socket.on('disconnect', () => {
    removeFromQueue(socket.id);
  });
}

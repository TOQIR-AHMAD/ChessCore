import { verifyAccessToken } from '../utils/jwt.js';
import prisma from '../utils/prisma.js';
import { setupGameSocket } from './gameSocket.js';
import { setupLobbySocket } from './lobbySocket.js';
import { setupChatSocket } from './chatSocket.js';

// Map userId -> Set of socketIds for presence tracking
const onlineUsers = new Map();

export function setupSocketHandlers(io) {
  // JWT authentication middleware for all sockets
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) return next(new Error('Authentication required'));

      const decoded = verifyAccessToken(token);
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, username: true, avatar: true, rating: true },
      });
      if (!user) return next(new Error('User not found'));

      socket.userId = user.id;
      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    console.log(`Socket connected: ${socket.id} (user: ${socket.user.username})`);

    // Track online status
    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
    onlineUsers.get(userId).add(socket.id);

    // Join personal room for targeted events
    socket.join(`user:${userId}`);

    // Broadcast online status
    io.emit('user_online', { userId });

    socket.on('disconnect', () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          io.emit('user_offline', { userId });
        }
      }
      console.log(`Socket disconnected: ${socket.id}`);
    });

    // Setup feature-specific handlers
    setupGameSocket(io, socket);
    setupLobbySocket(io, socket);
    setupChatSocket(io, socket);
  });

  // Expose online check utility
  io.isUserOnline = (userId) => onlineUsers.has(userId);
}

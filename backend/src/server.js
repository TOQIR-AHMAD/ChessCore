import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { Server } from 'socket.io';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import gameRoutes from './routes/games.js';
import puzzleRoutes from './routes/puzzles.js';
import lessonRoutes from './routes/lessons.js';
import friendRoutes from './routes/friends.js';
import messageRoutes from './routes/messages.js';
import leaderboardRoutes from './routes/leaderboard.js';
import tournamentRoutes from './routes/tournaments.js';
import { errorHandler } from './middleware/errorHandler.js';
import { setupSocketHandlers } from './socket/index.js';
import stockfishService from './services/stockfishService.js';

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Attach io to requests
app.use((req, _res, next) => {
  req.io = io;
  next();
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/puzzles', puzzleRoutes);
app.use('/api/lessons', lessonRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/tournaments', tournamentRoutes);

// Health check
app.get('/health', (_req, res) => res.json({
  status: 'ok',
  timestamp: new Date().toISOString(),
  engine: { available: stockfishService.isEngineAvailable() },
}));

// Engine-specific health endpoint — useful for debugging when analysis looks wrong
app.get('/api/health/engine', async (_req, res) => {
  const available = stockfishService.isEngineAvailable();
  if (!available) return res.json({ available: false });
  try {
    // Run a tiny probe (depth 5) on the starting position
    const probe = await Promise.race([
      stockfishService.analyzePosition('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 5),
      new Promise((_, rej) => setTimeout(() => rej(new Error('probe timeout')), 5000)),
    ]);
    res.json({
      available: true,
      probeBestMove: probe.bestMoveUci,
      probeCpWhite:  probe.cpWhite,
    });
  } catch (err) {
    res.json({ available, error: err.message });
  }
});

// Error handler
app.use(errorHandler);

// Setup Socket.io handlers
setupSocketHandlers(io);

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Chess Platform server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
});

export { io };

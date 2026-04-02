# ChessMaster — Full-Stack Chess Platform

A fully-featured chess platform built with React, Node.js, PostgreSQL, and Socket.io.

## Features

- **Live gameplay** — Real-time chess with WebSocket-powered moves, timers, and chat
- **Game Analysis** — Stockfish-powered post-game analysis with accuracy ratings and move classification
- **Puzzles** — Interactive tactical puzzles with rating system and streaks
- **Lessons** — Structured learning by category (openings, tactics, endgames, strategy)
- **Elo rating** — Full Elo rating system with K-factor adjustment
- **Friends & Messaging** — Real-time direct messaging and friend management
- **Leaderboard** — Global and country-specific rankings
- **Tournaments** — Scheduled tournament system with standings
- **Opening Detection** — ECO code lookup for opening name display

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite, TailwindCSS, Zustand, Framer Motion |
| Chess | chess.js (validation), react-chessboard (UI) |
| Backend | Node.js + Express, Socket.io |
| Database | PostgreSQL + Prisma ORM |
| Cache | Redis |
| Analysis | Stockfish subprocess |
| Auth | JWT (access + refresh tokens) |

## Quick Start

### 1. Prerequisites

- Node.js 18+
- Docker + Docker Compose
- (Optional) Stockfish binary for analysis

### 2. Start Database Services

```bash
docker compose up -d
```

This starts PostgreSQL on port 5432 and Redis on port 6379.

### 3. Backend Setup

```bash
cd backend
cp .env.example .env
# Edit .env with your settings (defaults work with Docker)

npm install
npx prisma migrate dev --name init
npx prisma generate
node prisma/seed.js   # Seeds demo users, lessons, puzzles, tournaments

npm run dev
```

Backend runs on http://localhost:3001

### 4. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on http://localhost:5173

## Demo Accounts

After seeding, you can log in with:

| Email | Password | Rating |
|-------|----------|--------|
| demo@chess.com | password123 | 1450 |
| magnus@chess.com | password123 | 2847 |
| hikaru@chess.com | password123 | 2736 |

## Environment Variables

### Backend (.env)

```env
DATABASE_URL="postgresql://chessuser:chesspassword@localhost:5432/chessdb"
REDIS_URL="redis://localhost:6379"
JWT_ACCESS_SECRET="your-secret-here"
JWT_REFRESH_SECRET="your-refresh-secret-here"
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"
PORT=3001
NODE_ENV=development
CLIENT_URL="http://localhost:5173"
SMTP_HOST="smtp.gmail.com"      # Optional: for password reset emails
SMTP_PORT=587
SMTP_USER="your@email.com"
SMTP_PASS="your-app-password"
```

## Project Structure

```
chess-platform/
├── docker-compose.yml
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # Database schema
│   │   └── seed.js             # Demo data seeder
│   └── src/
│       ├── server.js           # Express + Socket.io setup
│       ├── controllers/        # Route handlers
│       ├── routes/             # API route definitions
│       ├── middleware/         # Auth, validation, rate limiting
│       ├── services/           # Business logic (elo, stockfish, email)
│       ├── socket/             # Socket.io event handlers
│       └── utils/              # JWT, Prisma client, ECO data
└── frontend/
    └── src/
        ├── pages/              # Route-level components
        ├── components/
        │   ├── chess/          # ChessBoard, Clock, MoveList, EvalBar
        │   ├── ui/             # Reusable UI components
        │   └── layout/         # Navbar, ProtectedRoute
        ├── store/              # Zustand state (auth, game, notifications)
        ├── hooks/              # useGame, useSound custom hooks
        ├── services/           # Axios API client, Socket.io service
        └── utils/              # ECO openings, helpers
```

## API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | /api/auth/register | — | Create account |
| POST | /api/auth/login | — | Get tokens |
| POST | /api/auth/refresh | — | Refresh access token |
| GET | /api/users/me | ✓ | Get own profile |
| GET | /api/users/:username | — | Public profile |
| GET | /api/users/:username/stats | — | Stats + rating history |
| GET | /api/games/:id | — | Game with moves |
| GET | /api/games/:id/analysis | — | Stockfish analysis |
| GET | /api/puzzles/daily | — | Today's puzzle |
| GET | /api/puzzles/random | — | Filter by theme/rating |
| GET | /api/lessons/categories | — | All lesson categories |
| GET | /api/friends | ✓ | Friend list |
| GET | /api/leaderboard | — | Top players |
| GET | /api/tournaments | — | Upcoming tournaments |

## Socket Events

| Event | Direction | Description |
|-------|-----------|-------------|
| seek_game | Client → Server | Join matchmaking |
| match_found | Server → Client | Game created, redirect |
| join_game | Client → Server | Join game room |
| make_move | Client → Server | Submit a move |
| move_made | Server → Client | Broadcast move + clock |
| clock_sync | Server → Client | Periodic clock update |
| game_over | Server → Client | Game ended with result |
| offer_draw | Client → Server | Send draw offer |
| resign | Client → Server | Resign the game |

## Keyboard Shortcuts (Game/Analysis)

| Key | Action |
|-----|--------|
| ← | Previous move |
| → | Next move |
| f | Flip board |

## Development Notes

- **Stockfish analysis** requires the `stockfish` binary to be in PATH. Without it, analysis returns placeholder data.
- **Email** (password reset) requires SMTP configuration. Skipping it doesn't break anything else.
- **Redis** is used for session management. The app functions without it but token rotation won't persist across restarts.
- Rating history is stored in the `rating_history` table and seeded with 8 months of history for demo users.

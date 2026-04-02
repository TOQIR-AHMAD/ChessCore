import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
// Using SQLite local database

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create demo users
  const passwordHash = await bcrypt.hash('password123', 12);

  const users = await Promise.all([
    prisma.user.upsert({
      where: { email: 'magnus@chess.com' },
      update: {},
      create: {
        username: 'MagnusCarlsen',
        email: 'magnus@chess.com',
        passwordHash,
        rating: 2847,
        gamesPlayed: 1240,
        wins: 820,
        losses: 180,
        draws: 240,
        country: 'NO',
        bio: 'World Chess Champion',
      },
    }),
    prisma.user.upsert({
      where: { email: 'hikaru@chess.com' },
      update: {},
      create: {
        username: 'HikaruNakamura',
        email: 'hikaru@chess.com',
        passwordHash,
        rating: 2736,
        gamesPlayed: 980,
        wins: 620,
        losses: 200,
        draws: 160,
        country: 'US',
        bio: 'Speed chess legend',
      },
    }),
    prisma.user.upsert({
      where: { email: 'demo@chess.com' },
      update: {},
      create: {
        username: 'DemoPlayer',
        email: 'demo@chess.com',
        passwordHash,
        rating: 1450,
        gamesPlayed: 45,
        wins: 22,
        losses: 18,
        draws: 5,
        country: 'US',
        bio: 'Learning the game!',
      },
    }),
  ]);

  // Create lesson categories
  const categories = await Promise.all([
    prisma.lessonCategory.upsert({
      where: { id: 'cat-openings' },
      update: {},
      create: {
        id: 'cat-openings',
        title: 'Opening Theory',
        description: 'Master the fundamental principles of chess openings',
        icon: 'BookOpen',
        order: 1,
      },
    }),
    prisma.lessonCategory.upsert({
      where: { id: 'cat-tactics' },
      update: {},
      create: {
        id: 'cat-tactics',
        title: 'Tactics',
        description: 'Sharpen your tactical vision with forks, pins, and combinations',
        icon: 'Zap',
        order: 2,
      },
    }),
    prisma.lessonCategory.upsert({
      where: { id: 'cat-endgames' },
      update: {},
      create: {
        id: 'cat-endgames',
        title: 'Endgames',
        description: 'Learn to convert advantages in the endgame',
        icon: 'Flag',
        order: 3,
      },
    }),
    prisma.lessonCategory.upsert({
      where: { id: 'cat-strategy' },
      update: {},
      create: {
        id: 'cat-strategy',
        title: 'Strategy',
        description: 'Understand positional play and long-term planning',
        icon: 'Brain',
        order: 4,
      },
    }),
  ]);

  // Create lessons
  await prisma.lesson.upsert({
    where: { id: 'lesson-1' },
    update: {},
    create: {
      id: 'lesson-1',
      categoryId: 'cat-openings',
      title: 'The Italian Game',
      content: JSON.stringify({
        steps: [
          { text: 'The Italian Game begins with 1.e4 e5 2.Nf3 Nc6 3.Bc4', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3' },
          { text: 'White develops the bishop to an active square, targeting the f7 pawn', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3' },
          { text: 'The key ideas are rapid development, control of the center, and kingside castling', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4' },
        ]
      }),
      difficulty: 'beginner',
      puzzleFen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
      order: 1,
    },
  });

  await prisma.lesson.upsert({
    where: { id: 'lesson-2' },
    update: {},
    create: {
      id: 'lesson-2',
      categoryId: 'cat-tactics',
      title: 'The Fork: Attack Two Pieces at Once',
      content: JSON.stringify({
        steps: [
          { text: 'A fork is when one piece attacks two or more enemy pieces simultaneously', fen: '8/8/8/3k4/8/3N4/8/3K4 w - - 0 1' },
          { text: 'Knights are excellent fork pieces due to their unique movement pattern', fen: '8/8/8/3k4/8/3N4/8/3K4 w - - 0 1' },
          { text: 'Find the move that forks the king and rook!', fen: 'r3k3/8/8/8/8/3N4/8/4K3 w - - 0 1' },
        ]
      }),
      difficulty: 'beginner',
      puzzleFen: 'r3k3/8/8/8/8/3N4/8/4K3 w - - 0 1',
      solution: JSON.stringify(['Nc5']),
      order: 1,
    },
  });

  await prisma.lesson.upsert({
    where: { id: 'lesson-3' },
    update: {},
    create: {
      id: 'lesson-3',
      categoryId: 'cat-endgames',
      title: 'King and Pawn Endgames',
      content: JSON.stringify({
        steps: [
          { text: 'In king and pawn endgames, the king becomes an active piece', fen: '8/8/8/8/8/8/4P3/4K3 w - - 0 1' },
          { text: 'The key concept is the "opposition" - when kings face each other with one square between them', fen: '8/8/8/8/8/4k3/4P3/4K3 w - - 0 1' },
          { text: 'Use the opposition to outmaneuver your opponent and promote your pawn', fen: '8/4P3/4K3/8/8/4k3/8/8 w - - 0 1' },
        ]
      }),
      difficulty: 'intermediate',
      puzzleFen: '8/8/8/8/8/4k3/4P3/4K3 w - - 0 1',
      order: 1,
    },
  });

  // Create puzzles
  const puzzles = [
    {
      id: 'puzzle-1',
      fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
      solution: JSON.stringify(['Qxf7#']),
      rating: 1200,
      theme: 'checkmate',
      source: 'classical',
    },
    {
      id: 'puzzle-2',
      fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
      solution: JSON.stringify(['Ra8#']),
      rating: 800,
      theme: 'checkmate',
      source: 'classical',
    },
    {
      id: 'puzzle-3',
      fen: 'r2q1rk1/ppp2ppp/2n1bn2/2b1p3/3pP3/3P1NP1/PPP1NPBP/R1BQ1RK1 b - - 0 1',
      solution: JSON.stringify(['Nd4', 'Nxd4', 'Bxd4']),
      rating: 1500,
      theme: 'fork',
      source: 'lichess',
    },
    {
      id: 'puzzle-4',
      fen: '2rr3k/pp3pp1/1nnqb1p1/3pN2p/2pP4/2P3B1/PPQ2PPP/R3R1K1 w - - 0 1',
      solution: JSON.stringify(['Nxf7+']),
      rating: 1800,
      theme: 'sacrifice',
      source: 'lichess',
    },
    {
      id: 'puzzle-5',
      fen: 'r1bqr1k1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQR1K1 b - - 0 7',
      solution: JSON.stringify(['Bxf2+', 'Rxf2', 'Ng4']),
      rating: 2000,
      theme: 'combination',
      source: 'classical',
    },
  ];

  for (const puzzle of puzzles) {
    await prisma.puzzle.upsert({ where: { id: puzzle.id }, update: {}, create: puzzle });
  }

  // Create an upcoming tournament
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(18, 0, 0, 0);

  await prisma.tournament.upsert({
    where: { id: 'tournament-1' },
    update: {},
    create: {
      id: 'tournament-1',
      name: 'Weekly Blitz Arena',
      timeControl: '3+2',
      startTime: tomorrow,
      status: 'UPCOMING',
      maxPlayers: 32,
    },
  });

  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);
  nextWeek.setHours(15, 0, 0, 0);

  await prisma.tournament.upsert({
    where: { id: 'tournament-2' },
    update: {},
    create: {
      id: 'tournament-2',
      name: 'Monthly Rapid Championship',
      timeControl: '10+5',
      startTime: nextWeek,
      status: 'UPCOMING',
      maxPlayers: 64,
    },
  });

  // Add rating history for demo users
  const ratingHistories = [
    { userId: users[0].id, ratings: [2700, 2720, 2750, 2780, 2800, 2820, 2840, 2847] },
    { userId: users[1].id, ratings: [2650, 2670, 2690, 2700, 2715, 2720, 2730, 2736] },
    { userId: users[2].id, ratings: [1200, 1250, 1300, 1350, 1380, 1400, 1430, 1450] },
  ];

  for (const { userId, ratings } of ratingHistories) {
    for (let i = 0; i < ratings.length; i++) {
      const date = new Date();
      date.setMonth(date.getMonth() - (ratings.length - 1 - i));
      await prisma.ratingHistory.create({ data: { userId, rating: ratings[i], createdAt: date } }).catch(() => {});
    }
  }

  console.log('Seeding complete!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

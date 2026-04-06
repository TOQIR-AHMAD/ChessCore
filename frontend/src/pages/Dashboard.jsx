import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Chessboard } from 'react-chessboard';
import { useAuthStore } from '../store/authStore.js';
import { getSocket } from '../services/socketService.js';
import api from '../services/api.js';

const QUICK_GAMES = [
  { label: '1 min', tc: '1+0', caption: 'Bullet' },
  { label: '3 min', tc: '3+0', caption: 'Blitz' },
  { label: '10 min', tc: '10+0', caption: 'Rapid' },
  { label: '15 | 10', tc: '15+10', caption: 'Classical' },
];

const BOT_LEVELS = [
  { level: 1, name: 'Beginner', desc: 'Relaxed practice' },
  { level: 3, name: 'Intermediate', desc: 'Good sparring' },
  { level: 5, name: 'Expert', desc: 'Tough defense' },
];

export default function Dashboard() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [dailyPuzzle, setDailyPuzzle] = useState(null);
  const [recentGames, setRecentGames] = useState([]);
  const [seeking, setSeeking] = useState(false);
  const [seekingTC, setSeekingTC] = useState('');

  useEffect(() => {
    api.get('/puzzles/daily').then((r) => setDailyPuzzle(r.data)).catch(() => {});
    api.get(`/users/${user.username}/games?limit=5`).then((r) => setRecentGames(r.data.games || [])).catch(() => {});
  }, [user.username]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onMatch = (payload) => {
      setSeeking(false);
      setSeekingTC('');
      navigate(`/game/${payload.gameId}`);
    };

    socket.on('match_found', onMatch);
    return () => socket.off('match_found', onMatch);
  }, [navigate]);

  const handleQuickPlay = (tc) => {
    const socket = getSocket();
    if (!socket?.connected) {
      navigate('/play');
      return;
    }

    setSeeking(true);
    setSeekingTC(tc);
    socket.emit('seek_game', { timeControl: tc, rated: true });
  };

  const cancelSeek = () => {
    getSocket()?.emit('cancel_seek');
    setSeeking(false);
    setSeekingTC('');
  };

  const winRate = user.gamesPlayed > 0 ? Math.round((user.wins / user.gamesPlayed) * 100) : 0;
  const scoreRow = [
    { label: 'Wins', value: user.wins, tone: 'text-forest-light bg-forest/15' },
    { label: 'Losses', value: user.losses, tone: 'text-red-300 bg-red-500/10' },
    { label: 'Draws', value: user.draws, tone: 'text-gold bg-gold/15' },
  ];

  return (
    <div className="px-4 py-5 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="card overflow-hidden">
            <div className="border-b border-charcoal-700 bg-[linear-gradient(135deg,rgba(129,182,76,0.18),rgba(255,255,255,0.02))] px-6 py-6">
              <p className="panel-label">Home</p>
              <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
                Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, {user.username}
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-cream/68">
                This dashboard now follows the same feature-led pattern as Chess.com: play fast, solve a puzzle, and jump into review without digging through menus.
              </p>
            </div>

            <div className="grid gap-6 px-6 py-6 lg:grid-cols-[1fr_0.9fr]">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="panel-label">Quick Pairing</p>
                    <h2 className="mt-2 text-2xl font-bold">Start a new game</h2>
                  </div>
                  <Link to="/play" className="text-sm font-semibold text-forest-light hover:text-forest">
                    More options
                  </Link>
                </div>

                {seeking ? (
                  <div className="mt-5 rounded-2xl border border-forest/30 bg-forest/10 p-5">
                    <div className="flex items-center gap-3">
                      <div className="h-3 w-3 rounded-full bg-forest animate-pulse" />
                      <div>
                        <p className="font-semibold text-forest-light">Looking for an opponent</p>
                        <p className="text-sm text-cream/60">{seekingTC} rated queue</p>
                      </div>
                    </div>
                    <button onClick={cancelSeek} className="btn-secondary mt-4 px-4 py-2 text-sm">
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {QUICK_GAMES.map((game) => (
                      <motion.button
                        key={game.tc}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => handleQuickPlay(game.tc)}
                        className="rounded-2xl border border-charcoal-600 bg-charcoal-700/90 p-5 text-left transition-colors hover:border-forest/40 hover:bg-charcoal-700"
                      >
                        <p className="panel-label">{game.caption}</p>
                        <p className="mt-3 text-3xl font-bold">{game.label}</p>
                        <p className="mt-2 text-sm text-cream/60">Rated live game</p>
                      </motion.button>
                    ))}
                  </div>
                )}

                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                  <Link to="/play" className="btn-primary flex-1 py-3 text-center text-sm">
                    Play Online
                  </Link>
                  <Link
                    to="/play"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/play', { state: { tab: 'friend' } });
                    }}
                    className="btn-secondary flex-1 py-3 text-center text-sm"
                  >
                    Play a Friend
                  </Link>
                </div>
              </div>

              <div className="rounded-3xl border border-charcoal-700 bg-charcoal-900/70 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="panel-label">Account Snapshot</p>
                    <p className="mt-2 text-4xl font-bold text-forest-light">{user.rating}</p>
                  </div>
                  <div className="rounded-2xl bg-charcoal-800 px-4 py-3 text-right">
                    <p className="text-sm font-semibold">{winRate}%</p>
                    <p className="text-xs text-cream/45">Win rate</p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3">
                  {scoreRow.map((item) => (
                    <div key={item.label} className={`rounded-2xl px-3 py-4 text-center ${item.tone}`}>
                      <p className="text-2xl font-bold">{item.value}</p>
                      <p className="mt-1 text-xs uppercase tracking-[0.18em] text-cream/65">{item.label}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between text-xs text-cream/55">
                    <span>Progress this season</span>
                    <span>{user.gamesPlayed} games</span>
                  </div>
                  <div className="h-2 rounded-full bg-charcoal-700">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(Math.max(winRate, 8), 100)}%` }}
                      transition={{ duration: 0.8, ease: 'easeOut' }}
                      className="h-2 rounded-full bg-gradient-to-r from-forest to-forest-light"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="panel-label">Daily Puzzle</p>
                  <h2 className="mt-2 text-2xl font-bold">Tactics for today</h2>
                </div>
                {dailyPuzzle?.rating && (
                  <span className="rounded-full bg-gold/15 px-3 py-1 text-sm font-semibold text-gold">
                    {dailyPuzzle.rating}
                  </span>
                )}
              </div>

              <div className="mt-4 overflow-hidden rounded-2xl border border-charcoal-600">
                {dailyPuzzle ? (
                  <Chessboard
                    id="dashboard-puzzle"
                    position={dailyPuzzle.fen}
                    arePiecesDraggable={false}
                    customLightSquareStyle={{ backgroundColor: '#eeeed2' }}
                    customDarkSquareStyle={{ backgroundColor: '#769656' }}
                  />
                ) : (
                  <div className="flex h-72 items-center justify-center bg-charcoal-700 text-sm text-cream/55">
                    Loading puzzle...
                  </div>
                )}
              </div>

              <Link to="/puzzles" className="btn-primary mt-4 block w-full py-3 text-center text-sm">
                Solve Puzzle
              </Link>
            </div>

            <div className="card p-5">
              <p className="panel-label">Play Bots</p>
              <div className="mt-4 grid gap-3">
                {BOT_LEVELS.map((bot) => (
                  <button
                    key={bot.level}
                    onClick={() => navigate('/game/bot', { state: { level: bot.level, timeControl: '10+0', playerColor: 'white' } })}
                    className="flex items-center justify-between rounded-2xl border border-charcoal-600 bg-charcoal-700/70 px-4 py-4 text-left transition-colors hover:border-forest/40"
                  >
                    <div>
                      <p className="font-semibold">{bot.name}</p>
                      <p className="text-sm text-cream/55">{bot.desc}</p>
                    </div>
                    <span className="rounded-full bg-charcoal-800 px-3 py-1 text-xs font-semibold text-forest-light">
                      Level {bot.level}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="card p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="panel-label">Recent Games</p>
                <h2 className="mt-2 text-2xl font-bold">Review your last results</h2>
              </div>
              <Link to={`/profile/${user.username}`} className="text-sm font-semibold text-forest-light hover:text-forest">
                View all
              </Link>
            </div>

            {recentGames.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-charcoal-600 bg-charcoal-700/40 p-8 text-center text-cream/55">
                No games yet. Your first match will show up here for review.
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {recentGames.map((game) => {
                  const isWhite = game.whitePlayerId === user.id;
                  const opponent = isWhite ? game.blackPlayer : game.whitePlayer;
                  const myColor = isWhite ? 'white' : 'black';
                  const result = game.result === 'draw' ? 'D' : game.result === myColor ? 'W' : 'L';
                  const ratingChange = isWhite
                    ? (game.whiteRatingAfter && game.whiteRatingBefore ? game.whiteRatingAfter - game.whiteRatingBefore : null)
                    : (game.blackRatingAfter && game.blackRatingBefore ? game.blackRatingAfter - game.blackRatingBefore : null);

                  return (
                    <Link
                      key={game.id}
                      to={`/analysis/${game.id}`}
                      className="flex items-center gap-4 rounded-2xl border border-charcoal-700 bg-charcoal-800/70 px-4 py-4 transition-colors hover:border-charcoal-500"
                    >
                      <div className={`flex h-12 w-12 items-center justify-center rounded-2xl font-bold ${
                        result === 'W'
                          ? 'bg-forest/15 text-forest-light'
                          : result === 'L'
                            ? 'bg-red-500/10 text-red-300'
                            : 'bg-gold/15 text-gold'
                      }`}>
                        {result}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-semibold">{opponent?.username ?? 'Opponent'}</p>
                        <p className="mt-1 text-sm text-cream/55">{game.timeControl} • {game._count?.moves || 0} moves</p>
                      </div>
                      {ratingChange !== null && (
                        <span className={`text-sm font-bold ${ratingChange >= 0 ? 'text-forest-light' : 'text-red-300'}`}>
                          {ratingChange >= 0 ? '+' : ''}{ratingChange}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card p-6">
            <p className="panel-label">Explore</p>
            <h2 className="mt-2 text-2xl font-bold">Keep the session moving</h2>
            <div className="mt-5 space-y-3">
              {[
                { to: '/learn', title: 'Continue lessons', desc: 'Pick up openings, middlegames, and endgames.' },
                { to: '/analysis', title: 'Analyze a game', desc: 'Use engine review to find missed ideas.' },
                { to: '/leaderboard', title: 'Check leaderboard', desc: 'See where you stand this week.' },
                { to: '/tournaments', title: 'Join a tournament', desc: 'Queue for structured competition.' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="block rounded-2xl border border-charcoal-700 bg-charcoal-800/70 px-4 py-4 transition-colors hover:border-charcoal-500"
                >
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-1 text-sm text-cream/55">{item.desc}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

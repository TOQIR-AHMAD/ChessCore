import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Chessboard } from 'react-chessboard';
import { useAuthStore } from '../store/authStore.js';
import { getSocket } from '../services/socketService.js';
import api from '../services/api.js';

const QUICK_GAMES = [
  { label: '1 min',  tc: '1+0',  icon: '⚡', color: 'from-red-600 to-red-800'     },
  { label: '3 min',  tc: '3+0',  icon: '🔥', color: 'from-orange-500 to-orange-700'},
  { label: '5 min',  tc: '5+0',  icon: '⏱️', color: 'from-yellow-500 to-yellow-700'},
  { label: '10 min', tc: '10+0', icon: '⏰', color: 'from-green-600 to-green-800'  },
  { label: '30 min', tc: '30+0', icon: '📚', color: 'from-blue-600 to-blue-800'   },
];

const BOT_LEVELS = [
  { level: 1, name: 'Beginner', icon: '🟢' },
  { level: 3, name: 'Intermediate', icon: '🟡' },
  { level: 5, name: 'Expert', icon: '🔴' },
];

export default function Dashboard() {
  const { user } = useAuthStore();
  const navigate  = useNavigate();
  const [dailyPuzzle,  setDailyPuzzle]  = useState(null);
  const [recentGames,  setRecentGames]  = useState([]);
  const [seeking,      setSeeking]      = useState(false);
  const [seekingTC,    setSeekingTC]    = useState('');
  const [onlineFriends,setOnlineFriends]= useState([]);

  useEffect(() => {
    api.get('/puzzles/daily').then(r => setDailyPuzzle(r.data)).catch(() => {});
    api.get(`/users/${user.username}/games?limit=6`).then(r => setRecentGames(r.data.games || [])).catch(() => {});
  }, [user.username]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onMatch = (d) => { setSeeking(false); setSeekingTC(''); navigate(`/game/${d.gameId}`); };
    const onOnline  = ({ userId }) => setOnlineFriends(p => [...new Set([...p, userId])]);
    const onOffline = ({ userId }) => setOnlineFriends(p => p.filter(id => id !== userId));
    socket.on('match_found',  onMatch);
    socket.on('user_online',  onOnline);
    socket.on('user_offline', onOffline);
    return () => { socket.off('match_found', onMatch); socket.off('user_online', onOnline); socket.off('user_offline', onOffline); };
  }, [navigate]);

  const handleQuickPlay = (tc) => {
    const socket = getSocket();
    if (!socket?.connected) { navigate('/play'); return; }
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

  return (
    <div className="h-full overflow-auto bg-charcoal">
      <div className="max-w-6xl mx-auto px-6 py-6">

        {/* ── Header ── */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="font-display text-2xl font-bold">
              Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'},{' '}
              <span className="text-gold">{user.username}</span>
            </h1>
            <p className="text-muted text-sm mt-0.5">Ready to play?</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-gold font-bold font-display text-xl">{user.rating}</p>
              <p className="text-xs text-muted">Rating</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

          {/* ── Left column ── */}
          <div className="lg:col-span-2 space-y-5">

            {/* Quick play buttons */}
            <div className="card p-5">
              <h2 className="font-semibold text-sm text-muted uppercase tracking-wide mb-4">Quick Game</h2>

              {seeking ? (
                <div className="flex items-center gap-4 p-4 bg-gold/10 rounded-xl border border-gold/30">
                  <div className="w-3 h-3 bg-gold rounded-full animate-pulse" />
                  <div className="flex-1">
                    <p className="font-semibold text-gold">Seeking opponent…</p>
                    <p className="text-sm text-muted">{seekingTC} • Rated</p>
                  </div>
                  <button onClick={cancelSeek} className="btn-secondary text-sm py-1.5 px-4">Cancel</button>
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-2">
                  {QUICK_GAMES.map(g => (
                    <motion.button
                      key={g.tc}
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleQuickPlay(g.tc)}
                      className={`flex flex-col items-center gap-1.5 p-4 rounded-xl bg-gradient-to-b ${g.color} border border-white/10 hover:border-white/30 transition-all shadow-lg`}
                    >
                      <span className="text-2xl">{g.icon}</span>
                      <span className="font-bold text-sm text-white">{g.label}</span>
                    </motion.button>
                  ))}
                </div>
              )}

              <div className="flex gap-3 mt-4">
                <Link to="/play" className="btn-secondary flex-1 text-center text-sm py-2.5">More Options</Link>
                <Link to="/play" onClick={e => { e.preventDefault(); navigate('/play', { state: { tab: 'friend' } }); }} className="btn-secondary flex-1 text-center text-sm py-2.5">
                  Play a Friend
                </Link>
              </div>
            </div>

            {/* Play vs Computer */}
            <div className="card p-5">
              <h2 className="font-semibold text-sm text-muted uppercase tracking-wide mb-4">Play vs Computer</h2>
              <div className="grid grid-cols-3 gap-3">
                {BOT_LEVELS.map(b => (
                  <motion.button
                    key={b.level}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => navigate('/game/bot', { state: { level: b.level, timeControl: '10+0', playerColor: 'white' } })}
                    className="flex flex-col items-center gap-2 p-4 card border-charcoal-600 hover:border-gold/50 transition-all"
                  >
                    <span className="text-2xl">{b.icon}</span>
                    <span className="text-sm font-medium">{b.name}</span>
                    <span className="text-xs text-muted">vs Bot</span>
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Recent Games */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-sm text-muted uppercase tracking-wide">Recent Games</h2>
                <Link to={`/profile/${user.username}`} className="text-xs text-gold hover:text-gold-400 transition-colors">View all</Link>
              </div>

              {recentGames.length === 0 ? (
                <div className="text-center py-8 text-muted">
                  <p className="text-3xl mb-2">♟</p>
                  <p className="text-sm">No games yet. Play your first game!</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {recentGames.map(game => {
                    const isWhite   = game.whitePlayerId === user.id;
                    const opponent  = isWhite ? game.blackPlayer : game.whitePlayer;
                    const myColor   = isWhite ? 'white' : 'black';
                    const resultFor = game.result === 'draw' ? 'draw' : game.result === myColor ? 'win' : 'loss';
                    const ratingChg = isWhite
                      ? (game.whiteRatingAfter && game.whiteRatingBefore ? game.whiteRatingAfter - game.whiteRatingBefore : null)
                      : (game.blackRatingAfter && game.blackRatingBefore ? game.blackRatingAfter - game.blackRatingBefore : null);

                    return (
                      <Link
                        key={game.id}
                        to={`/analysis/${game.id}`}
                        className="flex items-center gap-3 p-3 rounded-lg hover:bg-charcoal-700 transition-colors group"
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${
                          resultFor === 'win'  ? 'bg-green-500/20 text-green-400' :
                          resultFor === 'loss' ? 'bg-red-500/20   text-red-400'  :
                                                 'bg-yellow-500/20 text-yellow-400'
                        }`}>
                          {resultFor === 'win' ? 'W' : resultFor === 'loss' ? 'L' : 'D'}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{opponent?.username}</p>
                          <p className="text-xs text-muted">{game.timeControl} · {game._count?.moves || 0} moves</p>
                        </div>

                        {ratingChg !== null && (
                          <span className={`text-sm font-bold shrink-0 ${ratingChg >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {ratingChg >= 0 ? '+' : ''}{ratingChg}
                          </span>
                        )}

                        <svg className="w-4 h-4 text-muted opacity-0 group-hover:opacity-100 transition-opacity shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ── Right column ── */}
          <div className="space-y-5">

            {/* Stats card */}
            <div className="card p-5">
              <h2 className="font-semibold text-sm text-muted uppercase tracking-wide mb-4">Your Stats</h2>
              <div className="grid grid-cols-3 gap-3 mb-4">
                {[
                  { label: 'Wins',   val: user.wins,   color: 'text-green-400'  },
                  { label: 'Losses', val: user.losses, color: 'text-red-400'    },
                  { label: 'Draws',  val: user.draws,  color: 'text-yellow-400' },
                ].map(s => (
                  <div key={s.label} className="text-center bg-charcoal-700/50 rounded-lg py-3">
                    <div className={`font-display text-xl font-bold ${s.color}`}>{s.val}</div>
                    <div className="text-xs text-muted mt-0.5">{s.label}</div>
                  </div>
                ))}
              </div>

              {/* Win rate bar */}
              <div>
                <div className="flex justify-between text-xs text-muted mb-1">
                  <span>Win rate</span>
                  <span className="text-green-400 font-medium">{winRate}%</span>
                </div>
                <div className="w-full bg-charcoal-700 rounded-full h-2">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${winRate}%` }}
                    transition={{ duration: 1, ease: 'easeOut' }}
                    className="h-2 rounded-full bg-gradient-to-r from-green-600 to-green-400"
                  />
                </div>
                <p className="text-xs text-muted mt-2">{user.gamesPlayed} games played</p>
              </div>
            </div>

            {/* Daily Puzzle */}
            <div className="card p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-sm text-muted uppercase tracking-wide">Daily Puzzle</h2>
                {dailyPuzzle && <span className="badge bg-gold/20 text-gold text-xs">{dailyPuzzle.rating} ★</span>}
              </div>
              {dailyPuzzle ? (
                <>
                  <div className="rounded-lg overflow-hidden mb-3">
                    <Chessboard
                      position={dailyPuzzle.fen}
                      arePiecesDraggable={false}
                      customLightSquareStyle={{ backgroundColor: '#f0d9b5' }}
                      customDarkSquareStyle={{ backgroundColor: '#b58863' }}
                    />
                  </div>
                  <Link to="/puzzles" className="btn-primary w-full text-center text-sm py-2.5 block">
                    Solve Puzzle
                  </Link>
                </>
              ) : (
                <div className="h-32 flex items-center justify-center text-muted text-sm">Loading…</div>
              )}
            </div>

            {/* Quick links */}
            <div className="card p-4">
              <h2 className="font-semibold text-sm text-muted uppercase tracking-wide mb-3">Explore</h2>
              <div className="space-y-1">
                {[
                  { to: '/learn',       label: 'Chess Lessons',  icon: '📚' },
                  { to: '/tournaments', label: 'Tournaments',    icon: '🏆' },
                  { to: '/leaderboard', label: 'Leaderboard',    icon: '👑' },
                  { to: '/friends',     label: 'Friends',        icon: '👥' },
                ].map(l => (
                  <Link key={l.to} to={l.to} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-charcoal-700 transition-colors text-sm group">
                    <span className="text-base">{l.icon}</span>
                    <span className="group-hover:text-gold transition-colors">{l.label}</span>
                    <svg className="w-3.5 h-3.5 text-muted ml-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

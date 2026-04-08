import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../store/authStore.js';
import api from '../services/api.js';

const RESULT_STYLES = {
  W: { bg: 'bg-forest/15 text-forest-light border-forest/20', label: 'Win' },
  L: { bg: 'bg-red-500/10 text-red-300 border-red-500/20',   label: 'Loss' },
  D: { bg: 'bg-gold/15 text-gold border-gold/20',             label: 'Draw' },
};

const FILTERS = ['All', 'Wins', 'Losses', 'Draws'];
const TC_TYPES  = ['All', 'Bullet', 'Blitz', 'Rapid', 'Classical', 'Bot'];

function getTimeCategory(tc) {
  const [base] = tc.split('+').map(Number);
  if (base <= 2)  return 'Bullet';
  if (base <= 5)  return 'Blitz';
  if (base <= 15) return 'Rapid';
  return 'Classical';
}

export default function Games() {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [games, setGames]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [page, setPage]         = useState(1);
  const [total, setTotal]       = useState(0);
  const [resultFilter, setResultFilter] = useState('All');
  const [tcFilter, setTcFilter] = useState('All');
  const [stats, setStats]       = useState(null);

  const PER_PAGE = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: PER_PAGE,
        page,
      });
      const { data } = await api.get(`/users/${user.username}/games?${params}`);
      setGames(data.games || []);
      setTotal(data.total  || 0);
    } catch {
      setGames([]);
    } finally {
      setLoading(false);
    }
  }, [user.username, page]);

  const loadStats = useCallback(async () => {
    try {
      const { data } = await api.get(`/users/${user.username}/stats`);
      setStats(data);
    } catch {}
  }, [user.username]);

  useEffect(() => { load(); },      [load]);
  useEffect(() => { loadStats(); }, [loadStats]);

  const enrichedGames = games.map((game) => {
    const isWhite   = game.whitePlayerId === user.id;
    const opponent  = isWhite ? game.blackPlayer : game.whitePlayer;
    const myColor   = isWhite ? 'white' : 'black';
    const resultKey = game.result === 'draw' ? 'D' : game.result === myColor ? 'W' : 'L';
    const ratingChange = isWhite
      ? (game.whiteRatingAfter != null && game.whiteRatingBefore != null
          ? game.whiteRatingAfter - game.whiteRatingBefore : null)
      : (game.blackRatingAfter != null && game.blackRatingBefore != null
          ? game.blackRatingAfter - game.blackRatingBefore : null);
    const isBot = game.gameType === 'bot';
    return { ...game, opponent, myColor, resultKey, ratingChange, isBot };
  });

  const filtered = enrichedGames.filter((g) => {
    if (resultFilter === 'Wins'   && g.resultKey !== 'W') return false;
    if (resultFilter === 'Losses' && g.resultKey !== 'L') return false;
    if (resultFilter === 'Draws'  && g.resultKey !== 'D') return false;
    if (tcFilter === 'Bot' && !g.isBot)  return false;
    if (tcFilter !== 'All' && tcFilter !== 'Bot' && getTimeCategory(g.timeControl) !== tcFilter) return false;
    return true;
  });

  const totalPages = Math.ceil(total / PER_PAGE);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Game History</h1>
          <p className="text-muted text-sm mt-1">
            {total} games played
          </p>
        </div>
        <Link to={`/profile/${user.username}`} className="btn-secondary text-sm">
          View Profile
        </Link>
      </div>

      {/* Stats bar */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { label: 'Wins',     value: stats.wins,    color: 'text-green-400', bg: 'bg-forest/10' },
            { label: 'Losses',   value: stats.losses,  color: 'text-red-400',   bg: 'bg-red-500/10' },
            { label: 'Draws',    value: stats.draws,   color: 'text-yellow-400',bg: 'bg-gold/10' },
            { label: 'Win Rate', value: `${stats.winRate}%`, color: 'text-forest-light', bg: 'bg-charcoal-700' },
          ].map((s) => (
            <div key={s.label} className={`card p-4 text-center ${s.bg}`}>
              <p className={`font-display text-2xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-xs text-muted mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="card p-4 mb-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div>
            <p className="text-xs text-muted mb-2 uppercase tracking-wider">Result</p>
            <div className="flex gap-1">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setResultFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                    resultFilter === f
                      ? 'bg-forest text-white'
                      : 'bg-charcoal-700 text-cream/70 hover:bg-charcoal-600'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs text-muted mb-2 uppercase tracking-wider">Time Control</p>
            <div className="flex flex-wrap gap-1">
              {TC_TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => setTcFilter(t)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                    tcFilter === t
                      ? 'bg-forest text-white'
                      : 'bg-charcoal-700 text-cream/70 hover:bg-charcoal-600'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Games table */}
      <div className="card overflow-hidden">
        {/* Table header */}
        <div className="hidden sm:grid grid-cols-[56px_1fr_100px_80px_80px_80px_100px] gap-2 px-4 py-3 border-b border-charcoal-700 text-xs text-muted uppercase tracking-wider">
          <span>Result</span>
          <span>Opponent</span>
          <span>Opening</span>
          <span>Moves</span>
          <span>Rating Δ</span>
          <span>Time</span>
          <span>Date</span>
        </div>

        {loading ? (
          <div className="space-y-0">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-[60px] animate-pulse bg-charcoal-800/60 border-b border-charcoal-700/50" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-muted">
            <p className="text-4xl mb-3">♟</p>
            <p>No games match the current filter.</p>
          </div>
        ) : (
          <div>
            {filtered.map((game, idx) => {
              const rs = RESULT_STYLES[game.resultKey];
              return (
                <motion.div
                  key={game.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: idx * 0.015 }}
                >
                  <Link
                    to={`/analysis/${game.id}`}
                    className="grid sm:grid-cols-[56px_1fr_100px_80px_80px_80px_100px] grid-cols-[56px_1fr_auto] gap-2 items-center px-4 py-3 border-b border-charcoal-700/50 hover:bg-charcoal-800/50 transition-colors"
                  >
                    {/* Result badge */}
                    <div className={`w-10 h-10 flex items-center justify-center rounded-xl border font-bold text-sm ${rs.bg}`}>
                      {game.resultKey}
                    </div>

                    {/* Opponent */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold truncate">
                          {game.isBot ? `🤖 ${game.opponent?.username || 'Bot'}` : (game.opponent?.username || 'Unknown')}
                        </span>
                        {game.rated && (
                          <span className="hidden sm:inline badge bg-gold/15 text-gold text-xs">Rated</span>
                        )}
                      </div>
                      <p className="text-xs text-muted">
                        {game.myColor === 'white' ? '⬜' : '⬛'} {game.myColor}
                        {game.resultReason && ` • ${game.resultReason}`}
                      </p>
                    </div>

                    {/* Opening (hidden on mobile) */}
                    <div className="hidden sm:block text-xs text-muted truncate">
                      {game.opening?.name ? (
                        <span title={game.opening.name}>{game.opening.eco}</span>
                      ) : '—'}
                    </div>

                    {/* Moves */}
                    <div className="hidden sm:block text-sm text-center">
                      {game._count?.moves ?? '—'}
                    </div>

                    {/* Rating change */}
                    <div className="hidden sm:block text-sm font-bold text-center">
                      {game.ratingChange != null ? (
                        <span className={game.ratingChange >= 0 ? 'text-forest-light' : 'text-red-300'}>
                          {game.ratingChange >= 0 ? '+' : ''}{game.ratingChange}
                        </span>
                      ) : <span className="text-muted">—</span>}
                    </div>

                    {/* Time control */}
                    <div className="hidden sm:block text-sm text-center text-muted">
                      {game.timeControl}
                    </div>

                    {/* Date */}
                    <div className="text-xs text-muted text-right sm:text-center whitespace-nowrap">
                      {new Date(game.startedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="btn-secondary px-4 py-2 text-sm disabled:opacity-40"
          >
            ← Prev
          </button>
          <span className="text-sm text-muted">Page {page} of {totalPages}</span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="btn-secondary px-4 py-2 text-sm disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chessboard } from 'react-chessboard';
import { useAuthStore } from '../store/authStore.js';
import api from '../services/api.js';

const RESULTS = [
  { id: 'all',  label: 'All'   },
  { id: 'win',  label: 'Wins'  },
  { id: 'loss', label: 'Losses'},
  { id: 'draw', label: 'Draws' },
];

const TIME_CATS = [
  { id: 'all',     label: 'All time controls' },
  { id: 'bullet',  label: 'Bullet'   },
  { id: 'blitz',   label: 'Blitz'    },
  { id: 'rapid',   label: 'Rapid'    },
  { id: 'daily',   label: 'Daily'    },
];

function categorize(tc) {
  const base = parseInt((tc || '').split('+')[0], 10) || 0;
  if (base < 3)  return 'bullet';
  if (base < 10) return 'blitz';
  if (base < 30) return 'rapid';
  return 'daily';
}

function timeAgo(date) {
  if (!date) return '';
  const d = new Date(date);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return d.toLocaleDateString();
}

export default function Games() {
  const { user } = useAuthStore();
  const [games, setGames]     = useState([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [pages, setPages]     = useState(1);
  const [loading, setLoading] = useState(true);
  const [result, setResult]   = useState('all');
  const [tcCat, setTcCat]     = useState('all');

  useEffect(() => {
    if (!user?.username) return;
    setLoading(true);
    api.get(`/users/${user.username}/games?page=${page}&limit=30`)
      .then((r) => {
        setGames(r.data.games || []);
        setTotal(r.data.total || 0);
        setPages(r.data.pages || 1);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user?.username, page]);

  const filtered = games.filter((g) => {
    if (tcCat !== 'all' && categorize(g.timeControl) !== tcCat) return false;
    if (result === 'all') return true;
    const isWhite = g.whitePlayerId === user.id;
    const myColor = isWhite ? 'white' : 'black';
    const myRes   = g.result === 'draw' ? 'draw' : g.result === myColor ? 'win' : 'loss';
    return myRes === result;
  });

  return (
    <div className="min-h-screen px-5 py-5" style={{ backgroundColor: 'var(--cc-bg)', color: 'var(--cc-ink)' }}>
      <div className="mx-auto" style={{ maxWidth: 1200 }}>

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Game History</h1>
            <p className="text-sm" style={{ color: 'var(--cc-mute)' }}>{total} games played</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Result filter */}
            <div className="flex rounded-md overflow-hidden" style={{ border: '1px solid var(--cc-border)' }}>
              {RESULTS.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setResult(r.id)}
                  className="px-3 py-1.5 text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor: result === r.id ? 'var(--cc-accent)' : '#3a3633',
                    color: result === r.id ? 'white' : 'var(--cc-ink)',
                  }}
                >
                  {r.label}
                </button>
              ))}
            </div>
            {/* Time-control filter */}
            <select
              value={tcCat}
              onChange={(e) => setTcCat(e.target.value)}
              className="rounded-md text-xs font-semibold px-3 py-1.5"
              style={{ backgroundColor: '#3a3633', border: '1px solid var(--cc-border)', color: 'var(--cc-ink)' }}
            >
              {TIME_CATS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12" style={{ color: 'var(--cc-mute)' }}>Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="rounded-md p-10 text-center" style={{ backgroundColor: 'var(--cc-surface)', border: '1px dashed var(--cc-border)' }}>
            <p className="text-lg font-semibold mb-1">No games match your filters</p>
            <p className="text-sm" style={{ color: 'var(--cc-mute)' }}>Try changing the result or time-control filter.</p>
            <Link to="/play" className="btn-primary mt-4 inline-block">Find a Game</Link>
          </div>
        ) : (
          <div className="rounded-md overflow-hidden" style={{ backgroundColor: 'var(--cc-surface)', border: '1px solid var(--cc-border)' }}>
            <div className="grid grid-cols-[60px_1fr_120px_80px_70px_120px_120px] gap-3 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider border-b"
              style={{ color: 'var(--cc-mute)', borderColor: 'var(--cc-border)' }}>
              <span>Players</span>
              <span></span>
              <span>Result</span>
              <span>Moves</span>
              <span className="text-right">Δ</span>
              <span className="text-right">Time</span>
              <span className="text-right">Actions</span>
            </div>

            {filtered.map((g) => {
              const isWhite = g.whitePlayerId === user.id;
              const opp     = isWhite ? g.blackPlayer : g.whitePlayer;
              const myColor = isWhite ? 'white' : 'black';
              const myRes   = g.result ? (g.result === 'draw' ? 'draw' : g.result === myColor ? 'win' : 'loss') : 'ongoing';
              const ratingChg = isWhite
                ? (typeof g.whiteRatingAfter === 'number' && typeof g.whiteRatingBefore === 'number' ? g.whiteRatingAfter - g.whiteRatingBefore : null)
                : (typeof g.blackRatingAfter === 'number' && typeof g.blackRatingBefore === 'number' ? g.blackRatingAfter - g.blackRatingBefore : null);

              const resultColor =
                myRes === 'win'  ? '#81b64c' :
                myRes === 'loss' ? '#fa412d' :
                myRes === 'draw' ? '#f7c245' : 'var(--cc-ink)';
              const resultLabel =
                myRes === 'win'     ? '1-0 Win' :
                myRes === 'loss'    ? '0-1 Loss' :
                myRes === 'draw'    ? '½-½ Draw' :
                'Ongoing';

              return (
                <Link
                  key={g.id}
                  to={g.result ? `/analysis/${g.id}` : `/game/${g.id}`}
                  className="grid grid-cols-[60px_1fr_120px_80px_70px_120px_120px] gap-3 px-4 py-3 items-center hover:bg-[#34312e] border-b transition-colors"
                  style={{ borderColor: 'var(--cc-border)' }}
                >
                  {/* Mini board */}
                  <div className="w-12 h-12 rounded overflow-hidden ring-1 ring-black/40 shrink-0">
                    <Chessboard
                      position={g.fen || 'start'}
                      arePiecesDraggable={false}
                      boardOrientation={myColor}
                      customLightSquareStyle={{ backgroundColor: '#eeeed2' }}
                      customDarkSquareStyle={{ backgroundColor: '#779952' }}
                    />
                  </div>

                  {/* Players */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: isWhite ? '#fff' : '#1f1d1b', border: '1px solid var(--cc-border)' }} />
                      <span className="text-sm font-semibold truncate">{user.username}</span>
                      <span className="text-xs tabnum" style={{ color: 'var(--cc-mute)' }}>({isWhite ? g.whiteRatingBefore : g.blackRatingBefore})</span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: !isWhite ? '#fff' : '#1f1d1b', border: '1px solid var(--cc-border)' }} />
                      <span className="text-sm truncate">{opp?.username || 'Bot'}</span>
                      <span className="text-xs tabnum" style={{ color: 'var(--cc-mute)' }}>({opp?.rating ?? '—'})</span>
                    </div>
                  </div>

                  {/* Result */}
                  <div>
                    <span className="text-sm font-bold" style={{ color: resultColor }}>{resultLabel}</span>
                    <p className="text-xs capitalize" style={{ color: 'var(--cc-mute)' }}>{g.resultReason || ''}</p>
                  </div>

                  {/* Moves */}
                  <span className="text-sm tabnum" style={{ color: 'var(--cc-mute)' }}>{g._count?.moves ?? 0}</span>

                  {/* Rating delta */}
                  <span className="text-sm font-bold tabnum text-right" style={{ color: ratingChg == null ? 'var(--cc-mute)' : ratingChg >= 0 ? '#81b64c' : '#fa412d' }}>
                    {ratingChg == null ? '—' : `${ratingChg >= 0 ? '+' : ''}${ratingChg}`}
                  </span>

                  {/* Time control + when */}
                  <div className="text-right">
                    <p className="text-sm tabnum">{g.timeControl}</p>
                    <p className="text-xs" style={{ color: 'var(--cc-mute)' }}>{timeAgo(g.endedAt || g.startedAt)}</p>
                  </div>

                  {/* Actions */}
                  <div className="flex justify-end gap-1.5">
                    {g.result && (
                      <span className="px-2 py-1 rounded text-xs font-semibold" style={{ backgroundColor: '#3a3633', color: 'var(--cc-accent)' }}>Review</span>
                    )}
                    {!g.result && (
                      <span className="px-2 py-1 rounded text-xs font-semibold" style={{ backgroundColor: 'var(--cc-accent)', color: 'white' }}>Continue</span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {pages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-5">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="btn-secondary px-3 py-1.5 text-sm"
            >
              ← Prev
            </button>
            <span className="text-sm tabnum" style={{ color: 'var(--cc-mute)' }}>Page {page} / {pages}</span>
            <button
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              disabled={page >= pages}
              className="btn-secondary px-3 py-1.5 text-sm"
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Chessboard } from 'react-chessboard';
import { useAuthStore } from '../store/authStore.js';
import { getSocket } from '../services/socketService.js';
import api from '../services/api.js';

// ──────────────────────────────────────────────────────────────
//  Small inline icons used inside the page (not the sidebar)
// ──────────────────────────────────────────────────────────────
const FlameIcon = () => (
  <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true">
    <path fill="#f7c245" d="M12 2s4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 1-3s-1 0-3 2-3 5-3 7a8 8 0 0 0 16 0c0-6-7-14-7-14z"/>
    <path fill="#fa412d" d="M12 9s2 2 2 5a3 3 0 0 1-6 0c0-2 1-3 1-3l3-2z"/>
  </svg>
);
const PuzzleBadge = () => (
  <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#f7c245"/>
    <text x="12" y="16" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#1f1d1b">18</text>
  </svg>
);
const CapIcon = () => (
  <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true">
    <path fill="#5fa3d9" d="M12 3 1 8l11 5 9-4.1V15h2V8L12 3zM5 13.2V17c0 1.7 3.1 3 7 3s7-1.3 7-3v-3.8l-7 3.2-7-3.2z"/>
  </svg>
);
const SearchEye = () => (
  <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true">
    <circle cx="10" cy="10" r="6" fill="none" stroke="#a3c869" strokeWidth="2.5"/>
    <path stroke="#a3c869" strokeWidth="2.5" strokeLinecap="round" d="M15 15l5 5"/>
  </svg>
);
const ClockIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="none" stroke="#e9e9e7" strokeWidth="2"/>
    <path stroke="#e9e9e7" strokeWidth="2" strokeLinecap="round" d="M12 7v5l3 2"/>
  </svg>
);
const PieceIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path fill="#e9e9e7" d="M11 3a1 1 0 0 0-1 1l-.3 1H8l.5 2H7l3 4-1 3h6l-1-3 3-4h-1.5L16 5h-1.7l-.3-1a1 1 0 0 0-3 0z"/>
    <path fill="#e9e9e7" d="M8 15h8l1 4H7z"/>
  </svg>
);
const BotIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <rect x="5" y="8" width="14" height="12" rx="2" fill="#5fa3d9"/>
    <circle cx="9" cy="13" r="1.5" fill="#1f1d1b"/>
    <circle cx="15" cy="13" r="1.5" fill="#1f1d1b"/>
    <rect x="10" y="16" width="4" height="1.5" rx="0.5" fill="#1f1d1b"/>
    <path fill="#5fa3d9" d="M11 3h2v4h-2z"/>
    <circle cx="12" cy="3" r="1.2" fill="#fa412d"/>
  </svg>
);
const HandshakeIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#e9e9e7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M11 17l-4-4 4-4M13 7l4 4-4 4M3 12h18"/>
  </svg>
);
const Chevron = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
);

// Stats list — chess.com puts each game-type as its own row with a coloured pill icon
const STATS_KEY_COLORS = {
  Rapid:   '#e8b82a',
  Blitz:   '#f7c245',
  Bullet:  '#fa412d',
  Daily:   '#e8b82a',
  Puzzles: '#fa6ea5',
  Other:   '#a78bfa',
};
const StatRow = ({ icon, label, value, accent = '#e8b82a' }) => (
  <Link to="/profile" className="flex items-center justify-between px-3 py-2 hover:bg-[#34312e] transition-colors">
    <div className="flex items-center gap-2.5">
      <span className="w-5 h-5 rounded flex items-center justify-center text-xs" style={{ color: accent }}>{icon}</span>
      <span className="text-sm font-semibold" style={{ color: 'var(--cc-ink)' }}>{label}</span>
    </div>
    <div className="flex items-center gap-2">
      <span className="text-sm font-bold tabnum" style={{ color: 'var(--cc-ink)' }}>{value}</span>
      <span style={{ color: 'var(--cc-mute)' }}><Chevron /></span>
    </div>
  </Link>
);

export default function Dashboard() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [dailyPuzzle, setDailyPuzzle] = useState(null);
  const [recentGames, setRecentGames] = useState([]);
  const [seeking, setSeeking] = useState(false);
  const [seekingTC, setSeekingTC] = useState('');

  useEffect(() => {
    api.get('/puzzles/daily').then((r) => setDailyPuzzle(r.data)).catch(() => {});
    api.get(`/users/${user.username}/games?limit=6`).then((r) => setRecentGames(r.data.games || [])).catch(() => {});
  }, [user.username]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onMatch = (d) => { setSeeking(false); setSeekingTC(''); navigate(`/game/${d.gameId}`); };
    socket.on('match_found', onMatch);
    return () => { socket.off('match_found', onMatch); };
  }, [navigate]);

  const handleQuickPlay = (tc) => {
    const socket = getSocket();
    if (!socket?.connected) { navigate('/play'); return; }
    setSeeking(true); setSeekingTC(tc);
    socket.emit('seek_game', { timeControl: tc, rated: true });
  };
  const cancelSeek = () => { getSocket()?.emit('cancel_seek'); setSeeking(false); setSeekingTC(''); };

  const streak = user.gamesPlayed || 0; // best fallback we have
  const totalPuzzles = user.puzzlesSolved || 0;

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--cc-bg)', color: 'var(--cc-ink)' }}>
      <div className="grid gap-5 px-5 py-5" style={{ gridTemplateColumns: 'minmax(0,1fr) 320px', maxWidth: 1280, margin: '0 auto' }}>

        {/* ─────────────── Main column ─────────────── */}
        <div className="space-y-5">

          {/* User header */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-sm overflow-hidden flex items-center justify-center text-base font-bold" style={{ backgroundColor: '#3a3633' }}>
              {user?.avatar
                ? <img src={user.avatar} alt="" className="w-full h-full object-cover" />
                : user?.username?.[0]?.toUpperCase()}
            </div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight uppercase">{user.username}</h1>
              <span className="text-lg">🇵🇰</span>
              <span className="px-2 py-0.5 rounded text-xs font-semibold" style={{ backgroundColor: '#3a3633', color: 'var(--cc-mute)' }}>📛</span>
            </div>
          </div>

          {/* 4 stat tiles row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Link to="/puzzles" className="flex items-center gap-3 px-3 py-3 rounded-md hover:bg-[#34312e]" style={{ backgroundColor: 'var(--cc-surface)' }}>
              <FlameIcon />
              <div>
                <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--cc-mute)' }}>Streak</p>
                <p className="text-lg font-bold leading-none mt-0.5">{streak} Days</p>
              </div>
            </Link>
            <Link to="/puzzles" className="flex items-center gap-3 px-3 py-3 rounded-md hover:bg-[#34312e]" style={{ backgroundColor: 'var(--cc-surface)' }}>
              <PuzzleBadge />
              <div>
                <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--cc-mute)' }}>Puzzles</p>
                <p className="text-lg font-bold leading-none mt-0.5">{totalPuzzles.toLocaleString() || '0'} <span style={{ color: '#fa412d', fontSize: 12 }}>🔥 2</span></p>
              </div>
            </Link>
            <Link to="/learn" className="flex items-center gap-3 px-3 py-3 rounded-md hover:bg-[#34312e]" style={{ backgroundColor: 'var(--cc-surface)' }}>
              <CapIcon />
              <div>
                <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--cc-mute)' }}>Next Lesson</p>
                <p className="text-sm font-bold leading-tight mt-0.5">Openings: Control The Center</p>
              </div>
            </Link>
            <Link to="/analysis" className="flex items-center gap-3 px-3 py-3 rounded-md hover:bg-[#34312e]" style={{ backgroundColor: 'var(--cc-surface)' }}>
              <SearchEye />
              <div>
                <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--cc-mute)' }}>Game Review</p>
                <p className="text-sm font-bold leading-tight mt-0.5">Learn from your mistakes</p>
              </div>
            </Link>
          </div>

          {/* Actions column + preview cards row */}
          <div className="grid grid-cols-1 md:grid-cols-[260px_1fr_1fr_1fr] gap-3">
            {/* Action column */}
            <div className="space-y-2">
              {seeking ? (
                <div className="flex flex-col gap-2 p-3 rounded-md" style={{ backgroundColor: '#3a3633' }}>
                  <p className="text-sm font-bold">Seeking opponent…</p>
                  <p className="text-xs" style={{ color: 'var(--cc-mute)' }}>{seekingTC} · Rated</p>
                  <button onClick={cancelSeek} className="btn-secondary py-1.5 text-sm">Cancel</button>
                </div>
              ) : (
                <button onClick={() => handleQuickPlay('10+5')} className="w-full flex items-center gap-3 px-4 py-3 rounded-md font-bold text-base text-white" style={{ backgroundColor: 'var(--cc-accent)', boxShadow: '0 2px 0 var(--cc-accent-dk)' }}>
                  <ClockIcon />
                  Play 10 | 5
                </button>
              )}

              <Link to="/play" className="w-full flex items-center gap-3 px-4 py-3 rounded-md font-bold text-base hover:bg-[#34312e]" style={{ backgroundColor: 'var(--cc-surface)', color: 'var(--cc-ink)' }}>
                <PieceIcon />
                New Game
              </Link>
              <button onClick={() => navigate('/game/bot', { state: { level: 3, timeControl: '10+0', playerColor: 'white' } })} className="w-full flex items-center gap-3 px-4 py-3 rounded-md font-bold text-base hover:bg-[#34312e]" style={{ backgroundColor: 'var(--cc-surface)', color: 'var(--cc-ink)' }}>
                <BotIcon />
                Play Bots
              </button>
              <Link to="/play" state={{ tab: 'friend' }} className="w-full flex items-center gap-3 px-4 py-3 rounded-md font-bold text-base hover:bg-[#34312e]" style={{ backgroundColor: 'var(--cc-surface)', color: 'var(--cc-ink)' }}>
                <HandshakeIcon />
                Play a Friend
              </Link>
            </div>

            {/* Preview cards: puzzle, lesson, review */}
            <Link to="/puzzles" className="rounded-md overflow-hidden flex flex-col hover:opacity-95" style={{ backgroundColor: 'var(--cc-surface)' }}>
              <div className="aspect-square">
                {dailyPuzzle ? (
                  <Chessboard
                    position={dailyPuzzle.fen}
                    arePiecesDraggable={false}
                    customLightSquareStyle={{ backgroundColor: '#eeeed2' }}
                    customDarkSquareStyle={{ backgroundColor: '#779952' }}
                  />
                ) : (
                  <div className="w-full h-full grid grid-cols-8 grid-rows-8">
                    {Array.from({ length: 64 }).map((_, i) => {
                      const r = Math.floor(i / 8), c = i % 8;
                      const dark = (r + c) % 2 === 1;
                      return <div key={i} style={{ backgroundColor: dark ? '#779952' : '#eeeed2' }} />;
                    })}
                  </div>
                )}
              </div>
              <p className="text-center text-sm font-semibold py-2.5">Solve Puzzle</p>
            </Link>

            <Link to="/learn" className="rounded-md overflow-hidden flex flex-col hover:opacity-95" style={{ backgroundColor: 'var(--cc-surface)' }}>
              <div className="aspect-square">
                <Chessboard
                  position="start"
                  arePiecesDraggable={false}
                  customLightSquareStyle={{ backgroundColor: '#eeeed2' }}
                  customDarkSquareStyle={{ backgroundColor: '#779952' }}
                />
              </div>
              <p className="text-center text-sm font-semibold py-2.5">Start Lesson</p>
            </Link>

            <Link to={recentGames[0] ? `/analysis/${recentGames[0].id}` : '/analysis'} className="rounded-md overflow-hidden flex flex-col hover:opacity-95" style={{ backgroundColor: 'var(--cc-surface)' }}>
              <div className="aspect-square">
                <Chessboard
                  position={recentGames[0]?.fen || 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR'}
                  arePiecesDraggable={false}
                  customLightSquareStyle={{ backgroundColor: '#eeeed2' }}
                  customDarkSquareStyle={{ backgroundColor: '#779952' }}
                />
              </div>
              <p className="text-center text-sm font-semibold py-2.5 truncate px-2">
                {recentGames[0]
                  ? `Review vs ${(recentGames[0].whitePlayerId === user.id ? recentGames[0].blackPlayer : recentGames[0].whitePlayer)?.username}`
                  : 'Review a Game'}
              </p>
            </Link>
          </div>

          {/* Recent Games */}
          <div className="rounded-md" style={{ backgroundColor: 'var(--cc-surface)' }}>
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: 'var(--cc-border)' }}>
              <h2 className="font-bold">
                Recent Games <span style={{ color: 'var(--cc-mute)' }}>({recentGames.length})</span>
              </h2>
              <Link to="/games" className="text-xs font-semibold hover:underline" style={{ color: 'var(--cc-accent)' }}>
                View all →
              </Link>
            </div>
            <div className="p-3">
              {recentGames.length === 0 ? (
                <div className="text-center py-6" style={{ color: 'var(--cc-mute)' }}>
                  <p className="text-sm">No games yet. Play your first game!</p>
                  <Link to="/play" className="btn-primary mt-3 inline-block text-sm">Find a match</Link>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {recentGames.slice(0, 4).map((g) => {
                    const isWhite = g.whitePlayerId === user.id;
                    const opp     = isWhite ? g.blackPlayer : g.whitePlayer;
                    const myColor = isWhite ? 'white' : 'black';
                    const isFinished = !!g.result;
                    const myRes = !isFinished ? 'ongoing'
                      : g.result === 'draw' ? 'draw'
                      : g.result === myColor ? 'win' : 'loss';
                    const ratingChg = isWhite
                      ? (typeof g.whiteRatingAfter === 'number' && typeof g.whiteRatingBefore === 'number' ? g.whiteRatingAfter - g.whiteRatingBefore : null)
                      : (typeof g.blackRatingAfter === 'number' && typeof g.blackRatingBefore === 'number' ? g.blackRatingAfter - g.blackRatingBefore : null);
                    const resultColor =
                      myRes === 'win'  ? '#81b64c' :
                      myRes === 'loss' ? '#fa412d' :
                      myRes === 'draw' ? '#f7c245' : 'var(--cc-mute)';
                    const resultBadge =
                      myRes === 'win'  ? 'W' :
                      myRes === 'loss' ? 'L' :
                      myRes === 'draw' ? '½' : '·';

                    return (
                      <Link
                        key={g.id}
                        to={isFinished ? `/analysis/${g.id}` : `/game/${g.id}`}
                        className="flex items-center gap-3 p-2 rounded-md hover:bg-[#34312e] transition-colors group"
                      >
                        <div
                          className="w-7 h-7 rounded-md flex items-center justify-center text-sm font-bold shrink-0"
                          style={{ backgroundColor: resultColor + '22', color: resultColor }}
                        >
                          {resultBadge}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: !isWhite ? '#fff' : '#1f1d1b', border: '1px solid var(--cc-border)' }} />
                            <p className="text-sm font-semibold truncate">{opp?.username || 'Bot'}</p>
                            <span className="text-xs tabnum" style={{ color: 'var(--cc-mute)' }}>{opp?.rating ?? ''}</span>
                          </div>
                          <p className="text-xs" style={{ color: 'var(--cc-mute)' }}>
                            {g.gameType === 'bot' ? 'vs Bot' : (g.rated ? 'Rated' : 'Casual')} · {g.timeControl} · {g._count?.moves ?? 0} moves
                          </p>
                        </div>
                        {ratingChg != null && (
                          <span className="text-xs font-bold tabnum" style={{ color: ratingChg >= 0 ? '#81b64c' : '#fa412d' }}>
                            {ratingChg >= 0 ? '+' : ''}{ratingChg}
                          </span>
                        )}
                        <span
                          className="text-xs font-semibold px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                          style={{ backgroundColor: 'var(--cc-surface2)', color: 'var(--cc-accent)' }}
                        >
                          {isFinished ? 'Review →' : 'Continue →'}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          <div className="rounded-md" style={{ backgroundColor: 'var(--cc-surface)' }}>
            <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--cc-border)' }}>
              <h2 className="font-bold">Notes</h2>
            </div>
            <div className="p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-sm overflow-hidden flex items-center justify-center text-xs font-bold shrink-0" style={{ backgroundColor: '#3a3633' }}>
                {user?.avatar
                  ? <img src={user.avatar} alt="" className="w-full h-full object-cover" />
                  : user?.username?.[0]?.toUpperCase()}
              </div>
              <input
                placeholder="Write a note..."
                className="flex-1 bg-transparent outline-none border-b py-1.5 text-sm"
                style={{ borderColor: 'var(--cc-border)', color: 'var(--cc-ink)' }}
              />
              <button className="btn-secondary text-sm py-1.5 px-4">Post</button>
            </div>
            <p className="px-4 pb-4 text-sm" style={{ color: 'var(--cc-mute)' }}>No notes</p>
          </div>
        </div>

        {/* ─────────────── Right rail ─────────────── */}
        <aside className="space-y-4">
          {/* League card */}
          <Link to="/leaderboard" className="flex items-center justify-between p-4 rounded-md hover:bg-[#34312e]" style={{ backgroundColor: 'var(--cc-surface)' }}>
            <div className="flex items-center gap-3">
              <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true">
                <path fill="#5fa3d9" d="M12 2 4 6v6c0 5 3.4 9.5 8 10 4.6-.5 8-5 8-10V6l-8-4z"/>
                <path fill="#a3c4e8" d="M12 5 8 7v5c0 3.3 2 6 4 6.5 2-.5 4-3.2 4-6.5V7z"/>
              </svg>
              <div>
                <p className="font-bold">Crystal League</p>
                <p className="text-xs" style={{ color: 'var(--cc-mute)' }}>34th <span style={{ color: 'var(--cc-warn)' }}>🏆 0</span></p>
              </div>
            </div>
            <span style={{ color: 'var(--cc-mute)' }}><Chevron /></span>
          </Link>

          {/* Watch placeholder */}
          <div className="rounded-md overflow-hidden" style={{ backgroundColor: 'var(--cc-surface)' }}>
            <div className="px-3 py-2 flex items-center justify-between border-b" style={{ borderColor: 'var(--cc-border)' }}>
              <span className="text-sm font-semibold">Watch live</span>
              <button style={{ color: 'var(--cc-mute)' }}>✕</button>
            </div>
            <div className="aspect-video flex items-center justify-center text-sm" style={{ background: 'linear-gradient(135deg,#6441a5,#9147ff)', color: 'white' }}>
              No live stream
            </div>
          </div>

          {/* Stats card */}
          <div className="rounded-md overflow-hidden" style={{ backgroundColor: 'var(--cc-surface)' }}>
            <Link to={`/profile/${user.username}`} className="flex items-center justify-between px-4 py-3 border-b hover:bg-[#34312e]" style={{ borderColor: 'var(--cc-border)' }}>
              <h2 className="font-bold">Stats</h2>
              <span style={{ color: 'var(--cc-mute)' }}><Chevron /></span>
            </Link>
            <div className="divide-y" style={{ borderColor: 'var(--cc-border)' }}>
              <StatRow icon="♟" label="Games"   value={user.gamesPlayed || 0} accent="#e9e9e7" />
              <StatRow icon="🧩" label="Puzzles" value={totalPuzzles}        accent="#f7c245" />
              <StatRow icon="🎓" label="Lessons" value={user.lessonsCompleted || 0} accent="#5fa3d9" />
              <StatRow icon="⏱" label="Rapid"   value={user.rating || 1200} accent={STATS_KEY_COLORS.Rapid} />
              <StatRow icon="⚡" label="Blitz"   value={user.blitzRating || user.rating || 1200} accent={STATS_KEY_COLORS.Blitz} />
              <StatRow icon="🌟" label="Puzzles" value={user.puzzleRating || 1200} accent={STATS_KEY_COLORS.Puzzles} />
              <StatRow icon="☀" label="Daily"   value={user.dailyRating || 1200} accent={STATS_KEY_COLORS.Daily} />
              <StatRow icon="💡" label="Insights" value="" accent="#f7c245" />
            </div>
          </div>
        </aside>
      </div>

      {/* Footer */}
      <footer className="mt-8 border-t" style={{ borderColor: 'var(--cc-border)' }}>
        <div className="mx-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-5 py-4 text-xs" style={{ maxWidth: 1280, color: 'var(--cc-mute)' }}>
          {['Support','Language','About','Jobs','Developers','User Agreement','Privacy Policy','Privacy Settings','Cheating & Fair Play','Partners','Compliance'].map((t) => (
            <a key={t} href="#" className="hover:text-[#e9e9e7]">{t}</a>
          ))}
          <span>ChessCore, © 2026</span>
        </div>
      </footer>
    </div>
  );
}

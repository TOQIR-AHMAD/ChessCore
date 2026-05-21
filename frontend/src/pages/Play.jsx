import { useEffect, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Chessboard } from 'react-chessboard';
import { getSocket } from '../services/socketService.js';
import { useAuthStore } from '../store/authStore.js';
import { useConnectionStore } from '../store/connectionStore.js';
import api from '../services/api.js';

// ── chess.com-style icons ────────────────────────────────────────
const IconKnightHeader = () => (
  <svg viewBox="0 0 32 32" width="36" height="36" aria-hidden="true">
    <path fill="#e9e9e7" d="M11 4c0-1 .8-2 2-2s2 1 2 2v1l2-1 2 2-2 1c2 1 4 4 4 7l1 5-2 1H8l-2-1 1-5c0-3 2-6 4-7L9 6l2-2 2 1V4z"/>
    <path fill="#e9e9e7" d="M9 22h14l1 4H8z"/>
  </svg>
);
const IconLightning = () => (
  <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
    <path fill="#f7c245" d="M18 2 6 18h7l-3 12 12-16h-7l3-12z"/>
  </svg>
);
const IconBot = () => (
  <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
    <rect x="6" y="10" width="20" height="16" rx="3" fill="#5fa3d9"/>
    <circle cx="12" cy="17" r="2" fill="#1f1d1b"/>
    <circle cx="20" cy="17" r="2" fill="#1f1d1b"/>
    <rect x="13" y="21" width="6" height="2" rx="1" fill="#1f1d1b"/>
    <rect x="15" y="4" width="2" height="5" fill="#5fa3d9"/>
    <circle cx="16" cy="4" r="1.5" fill="#fa412d"/>
  </svg>
);
const IconCoach = () => (
  <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
    <circle cx="16" cy="12" r="6" fill="#c08457"/>
    <path fill="#6b3f1f" d="M10 9c1-3 4-5 7-4 2 0 4 2 5 4-1 0-2-1-4-1-2 0-3 1-5 1z"/>
    <circle cx="13.5" cy="13" r="0.9" fill="#1f1d1b"/>
    <circle cx="18.5" cy="13" r="0.9" fill="#1f1d1b"/>
    <path stroke="#1f1d1b" strokeWidth="1.2" strokeLinecap="round" d="M14 17c1 1 3 1 4 0" fill="none"/>
    <path fill="#5fa3d9" d="M6 30c2-6 6-8 10-8s8 2 10 8z"/>
  </svg>
);
const IconHandshake = () => (
  <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
    <path fill="#c08457" d="M4 14l4-6 6 2 4-2 6 2 4 6-4 8-4-2-6 4-6-4-4 2z"/>
    <path stroke="#6b3f1f" strokeWidth="1.5" fill="none" d="M9 16l4 3M13 13l5 4M17 13l5 4"/>
  </svg>
);
const IconMedal = () => (
  <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
    <path fill="#5fa3d9" d="M9 2h4l3 8h-4z"/>
    <path fill="#5fa3d9" d="M23 2h-4l-3 8h4z"/>
    <circle cx="16" cy="20" r="9" fill="#f7c245"/>
    <circle cx="16" cy="20" r="6" fill="#e8b82a"/>
    <text x="16" y="24" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#1f1d1b">1</text>
  </svg>
);
const IconDice = () => (
  <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
    <path fill="#81b64c" d="M5 9l11-6 11 6v14l-11 6L5 23z"/>
    <path fill="#a3c869" d="M16 3l11 6-11 6L5 9z"/>
    <path fill="#5d8a32" d="M5 9v14l11 6V15z"/>
    <circle cx="10" cy="14" r="1.5" fill="white"/>
    <circle cx="14" cy="20" r="1.5" fill="white"/>
    <circle cx="10" cy="22" r="1.5" fill="white"/>
    <circle cx="20" cy="11" r="1.5" fill="white" opacity="0.9"/>
  </svg>
);
const IconBack = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
);
const IconChevron = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
);
const IconHistory = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#f7c245" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2"/></svg>
);
const IconBoard = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="1" fill="#779952"/><rect x="3" y="3" width="6" height="6" fill="#eeeed2"/><rect x="15" y="3" width="6" height="6" fill="#eeeed2"/><rect x="9" y="9" width="6" height="6" fill="#eeeed2"/><rect x="3" y="15" width="6" height="6" fill="#eeeed2"/><rect x="15" y="15" width="6" height="6" fill="#eeeed2"/></svg>
);

// Menu entry — each row in the right panel
function MenuRow({ icon, title, subtitle, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-4 px-4 py-3 rounded-md text-left transition-colors"
      style={{ backgroundColor: '#3a3633', border: '1px solid var(--cc-border)' }}
      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#454340'}
      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#3a3633'}
    >
      <span className="shrink-0">{icon}</span>
      <span className="flex-1">
        <span className="block text-base font-bold" style={{ color: 'var(--cc-ink)' }}>{title}</span>
        <span className="block text-xs mt-0.5" style={{ color: 'var(--cc-mute)' }}>{subtitle}</span>
      </span>
    </button>
  );
}

const TIME_BUCKETS = [
  { label: 'Bullet',    items: ['1+0', '2+1']                  },
  { label: 'Blitz',     items: ['3+0', '3+2', '5+0', '5+3']    },
  { label: 'Rapid',     items: ['10+0', '10+5', '15+10']       },
  { label: 'Classical', items: ['30+0', '30+20']               },
];

const BOT_LEVELS = [
  { level: 1, name: 'Beginner',     elo: 400  },
  { level: 2, name: 'Easy',         elo: 700  },
  { level: 3, name: 'Intermediate', elo: 1000 },
  { level: 4, name: 'Advanced',     elo: 1400 },
  { level: 5, name: 'Expert',       elo: 1800 },
  { level: 6, name: 'Master',       elo: 2200 },
];

export default function Play() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const connection = useConnectionStore((s) => s.status);
  const lastError  = useConnectionStore((s) => s.lastError);

  // 'menu' | 'online' | 'bots' | 'friend'
  const [view, setView] = useState(location.state?.tab === 'friend' ? 'friend' : 'menu');
  const [tc, setTc] = useState('10+0');
  const [rated, setRated] = useState(false);
  const [playerColor, setPlayerColor] = useState('white');
  const [botLevel, setBotLevel] = useState(3);
  const [seeking, setSeeking] = useState(false);
  const [searchUser, setSearchUser] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [pendingChallenge, setPendingChallenge] = useState(null);

  // Socket listeners
  useEffect(() => {
    const s = getSocket();
    if (!s) return;
    const onMatch  = (d) => { setSeeking(false); navigate(`/game/${d.gameId}`); };
    const onCancel = () => setSeeking(false);
    const onChal   = (d) => { setPendingChallenge(d); toast(`${d.from?.username} challenged you!`); };
    const onDecl   = () => { setPendingChallenge(null); toast.error('Challenge declined'); };
    s.on('match_found',        onMatch);
    s.on('seek_cancelled',     onCancel);
    s.on('game_challenge',     onChal);
    s.on('challenge_declined', onDecl);
    return () => {
      s.off('match_found', onMatch); s.off('seek_cancelled', onCancel);
      s.off('game_challenge', onChal); s.off('challenge_declined', onDecl);
    };
  }, [navigate]);

  // User search debounce
  useEffect(() => {
    if (searchUser.length < 2) { setSearchResults([]); return; }
    const t = setTimeout(() => {
      api.get(`/users/search?q=${encodeURIComponent(searchUser)}`)
        .then((r) => setSearchResults(r.data || []))
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [searchUser]);

  // Actions
  const seek = () => {
    const s = getSocket();
    if (!s?.connected) {
      toast.error(
        connection === 'failed'
          ? 'Backend server unreachable. Start it with `npm run dev` in the backend folder.'
          : 'Reconnecting to server — please wait a moment.'
      );
      return;
    }
    setSeeking(true);
    s.emit('seek_game', { timeControl: tc, rated });
  };
  const cancelSeek = () => { getSocket()?.emit('cancel_seek'); setSeeking(false); };
  const playBot = () => navigate('/game/bot', { state: { level: botLevel, timeControl: tc, playerColor } });
  const challenge = (target) => {
    const s = getSocket();
    if (!s?.connected) { toast.error('Not connected'); return; }
    s.emit('challenge_user', { userId: target.id, timeControl: tc, rated });
    toast.success(`Challenge sent to ${target.username}`);
    setSearchUser(''); setSearchResults([]);
  };
  const acceptChal = () => {
    if (!pendingChallenge) return;
    getSocket()?.emit('accept_challenge', {
      challengerId: pendingChallenge.from?.id || pendingChallenge.fromUserId,
      timeControl:  pendingChallenge.timeControl,
      rated:        pendingChallenge.rated,
    });
    setPendingChallenge(null);
  };
  const declineChal = () => {
    if (pendingChallenge) {
      getSocket()?.emit('decline_challenge', { challengerId: pendingChallenge.from?.id || pendingChallenge.fromUserId });
    }
    setPendingChallenge(null);
  };

  // ── Right panel: menu vs detail view ─────────────────────────
  function MenuView() {
    return (
      <>
        <div className="flex items-center gap-3 px-4 py-4 border-b" style={{ borderColor: 'var(--cc-border)' }}>
          <IconKnightHeader />
          <h1 className="text-2xl font-bold tracking-tight">Play Chess</h1>
        </div>
        <div className="space-y-2 p-4">
          <MenuRow icon={<IconLightning />} title="Play Online"   subtitle="Play vs a person of similar skill"      onClick={() => setView('online')} />
          <MenuRow icon={<IconBot />}       title="Play Bots"     subtitle="Challenge a bot from Easy to Master"    onClick={() => setView('bots')} />
          <MenuRow icon={<IconCoach />}     title="Play Coach"    subtitle="Learn as you play a game with Coach"    onClick={() => toast('Coach mode coming soon')} />
          <MenuRow icon={<IconHandshake />} title="Play a Friend" subtitle="Invite a friend to a game of chess"     onClick={() => setView('friend')} />
          <MenuRow icon={<IconMedal />}     title="Tournaments"   subtitle="Join an Arena where anyone can win"     onClick={() => navigate('/tournaments')} />
          <MenuRow icon={<IconDice />}      title="Chess Variants" subtitle="Find fun new ways to play chess"        onClick={() => toast('Variants coming soon')} />
        </div>
        <div className="flex items-center justify-end gap-5 px-5 py-3 border-t" style={{ borderColor: 'var(--cc-border)', color: 'var(--cc-mute)' }}>
          <Link to={`/profile/${user.username}`} className="flex items-center gap-1.5 text-sm hover:text-[#e9e9e7]">
            <IconHistory /> Game History
          </Link>
          <Link to="/leaderboard" className="flex items-center gap-1.5 text-sm hover:text-[#e9e9e7]">
            <IconBoard /> Leaderboard
          </Link>
        </div>
      </>
    );
  }

  function DetailHeader({ icon, title }) {
    return (
      <div className="flex items-center gap-3 px-4 py-4 border-b" style={{ borderColor: 'var(--cc-border)' }}>
        <button onClick={() => setView('menu')} className="btn-ghost p-1.5" title="Back">
          <IconBack />
        </button>
        {icon}
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      </div>
    );
  }

  function TimeControlGrid() {
    return (
      <div className="space-y-3">
        {TIME_BUCKETS.map(({ label, items }) => (
          <div key={label}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--cc-mute)' }}>{label}</p>
            <div className="grid grid-cols-4 gap-1.5">
              {items.map((slot) => (
                <button
                  key={slot}
                  onClick={() => setTc(slot)}
                  className="py-2 rounded-md text-sm font-bold transition-colors"
                  style={{
                    backgroundColor: tc === slot ? 'var(--cc-accent)' : '#3a3633',
                    color: tc === slot ? 'white' : 'var(--cc-ink)',
                    border: '1px solid var(--cc-border)',
                  }}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  function ColorPicker() {
    return (
      <div className="grid grid-cols-3 gap-2">
        {['white', 'random', 'black'].map((c) => (
          <button
            key={c}
            onClick={() => setPlayerColor(c)}
            className="py-2.5 rounded-md text-sm font-semibold capitalize transition-colors"
            style={{
              backgroundColor: playerColor === c ? '#454340' : '#3a3633',
              border: `1px solid ${playerColor === c ? 'var(--cc-accent)' : 'var(--cc-border)'}`,
              color: 'var(--cc-ink)',
            }}
          >
            {c === 'white' ? '♔ White' : c === 'black' ? '♚ Black' : '🎲 Random'}
          </button>
        ))}
      </div>
    );
  }

  function Toggle({ label, sub, on, onChange }) {
    return (
      <label className="flex items-center justify-between cursor-pointer py-2">
        <div>
          <p className="text-sm font-semibold">{label}</p>
          {sub && <p className="text-xs" style={{ color: 'var(--cc-mute)' }}>{sub}</p>}
        </div>
        <div
          onClick={() => onChange(!on)}
          className="relative w-10 h-5 rounded-full transition-colors cursor-pointer"
          style={{ backgroundColor: on ? 'var(--cc-accent)' : '#454340' }}
        >
          <div
            className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform"
            style={{ transform: on ? 'translateX(22px)' : 'translateX(2px)' }}
          />
        </div>
      </label>
    );
  }

  function OnlineView() {
    return (
      <>
        <DetailHeader icon={<IconLightning />} title="Play Online" />
        <div className="p-4 space-y-4">
          <TimeControlGrid />
          <Toggle label="Rated game" sub="Affects your rating" on={rated} onChange={setRated} />
          {seeking ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 p-3 rounded-md" style={{ backgroundColor: '#3a3633' }}>
                <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: 'var(--cc-accent)' }} />
                <p className="text-sm font-semibold">Searching for opponent… <span style={{ color: 'var(--cc-mute)' }}>({tc} · {rated ? 'Rated' : 'Casual'})</span></p>
              </div>
              <button onClick={cancelSeek} className="btn-secondary w-full">Cancel</button>
            </div>
          ) : (
            <button
              onClick={seek}
              disabled={connection !== 'connected'}
              className="btn-primary w-full text-base py-3"
            >
              {connection === 'connected' ? `Find a game · ${tc}` : connection === 'connecting' ? 'Connecting…' : 'Offline'}
            </button>
          )}
        </div>
      </>
    );
  }

  function BotsView() {
    return (
      <>
        <DetailHeader icon={<IconBot />} title="Play Bots" />
        <div className="p-4 space-y-4">
          <TimeControlGrid />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--cc-mute)' }}>Difficulty</p>
            <div className="grid grid-cols-2 gap-1.5">
              {BOT_LEVELS.map((l) => (
                <button
                  key={l.level}
                  onClick={() => setBotLevel(l.level)}
                  className="flex items-center justify-between px-3 py-2 rounded-md text-sm font-semibold transition-colors"
                  style={{
                    backgroundColor: botLevel === l.level ? '#454340' : '#3a3633',
                    border: `1px solid ${botLevel === l.level ? 'var(--cc-accent)' : 'var(--cc-border)'}`,
                    color: 'var(--cc-ink)',
                  }}
                >
                  <span>{l.name}</span>
                  <span style={{ color: 'var(--cc-mute)' }}>~{l.elo}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--cc-mute)' }}>Play as</p>
            <ColorPicker />
          </div>
          <button onClick={playBot} className="btn-primary w-full text-base py-3">Start Game</button>
        </div>
      </>
    );
  }

  function FriendView() {
    return (
      <>
        <DetailHeader icon={<IconHandshake />} title="Play a Friend" />
        <div className="p-4 space-y-4">
          <TimeControlGrid />
          <Toggle label="Rated game" on={rated} onChange={setRated} />
          <div className="relative">
            <input
              className="input"
              placeholder="Search username…"
              value={searchUser}
              onChange={(e) => setSearchUser(e.target.value)}
            />
            <AnimatePresence>
              {searchResults.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="absolute top-full left-0 right-0 mt-1 rounded-md overflow-hidden z-20"
                  style={{ backgroundColor: '#3a3633', border: '1px solid var(--cc-border)' }}
                >
                  {searchResults.filter((u) => u.id !== user?.id).map((u) => (
                    <button
                      key={u.id}
                      onClick={() => challenge(u)}
                      className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[#454340]"
                    >
                      <div className="w-7 h-7 rounded-sm flex items-center justify-center text-xs font-bold" style={{ backgroundColor: 'var(--cc-bg)' }}>
                        {u.username[0]?.toUpperCase()}
                      </div>
                      <span className="flex-1 text-sm font-semibold">{u.username}</span>
                      <span className="text-xs" style={{ color: 'var(--cc-mute)' }}>{u.rating}</span>
                      <span style={{ color: 'var(--cc-accent)' }}><IconChevron /></span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--cc-mute)' }}>
            Your friend must be logged in. Search their username and click Challenge — they'll see a notification and can accept.
          </p>
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen px-5 py-5" style={{ backgroundColor: 'var(--cc-bg)', color: 'var(--cc-ink)' }}>
      <div className="mx-auto grid gap-5" style={{ maxWidth: 1280, gridTemplateColumns: 'minmax(0,1fr) 400px' }}>
        {/* ── Board (left) ── */}
        <div className="flex flex-col items-center">
          {/* Top placeholder name */}
          <div className="w-full max-w-[680px] flex items-center gap-2 mb-2 px-1">
            <div className="w-8 h-8 rounded-sm flex items-center justify-center" style={{ backgroundColor: '#3a3633' }}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="#7c7977" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4 0-7 2-7 5v1h14v-1c0-3-3-5-7-5z"/></svg>
            </div>
            <span className="text-base font-semibold" style={{ color: 'var(--cc-ink)' }}>Opponent</span>
          </div>

          <div className="w-full max-w-[680px] rounded-md overflow-hidden ring-1 ring-black/40 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
            <Chessboard
              position="start"
              arePiecesDraggable={false}
              boardOrientation="white"
              customLightSquareStyle={{ backgroundColor: '#eeeed2' }}
              customDarkSquareStyle={{ backgroundColor: '#779952' }}
              showBoardNotation
            />
          </div>

          {/* Bottom: you */}
          <div className="w-full max-w-[680px] flex items-center gap-2 mt-2 px-1">
            <div className="w-8 h-8 rounded-sm overflow-hidden flex items-center justify-center text-xs font-bold" style={{ backgroundColor: '#3a3633' }}>
              {user?.avatar
                ? <img src={user.avatar} alt="" className="w-full h-full object-cover" />
                : user?.username?.[0]?.toUpperCase()}
            </div>
            <span className="text-base font-semibold uppercase" style={{ color: 'var(--cc-ink)' }}>{user?.username}</span>
            <span className="text-lg">🇵🇰</span>
          </div>
        </div>

        {/* ── Side panel (right) ── */}
        <aside className="rounded-md overflow-hidden flex flex-col" style={{ backgroundColor: 'var(--cc-surface)', border: '1px solid var(--cc-border)' }}>
          {/* Connection banner */}
          {connection !== 'connected' && (
            <div
              className="px-4 py-2.5 flex items-center gap-2.5 border-b"
              style={{
                borderColor: 'var(--cc-border)',
                backgroundColor: connection === 'failed' ? 'rgba(250,65,45,0.12)' : 'rgba(247,194,69,0.10)',
              }}
            >
              <span
                className="inline-block w-2 h-2 rounded-full"
                style={{ backgroundColor: connection === 'failed' ? 'var(--cc-danger)' : 'var(--cc-warn)' }}
              />
              <p className="text-xs leading-tight">
                {connection === 'failed' && (<><b>Server unreachable.</b> Start the backend (<code>npm run dev</code> in <code>backend/</code>).</>)}
                {connection === 'connecting' && 'Connecting to server…'}
                {connection === 'disconnected' && (<><b>Disconnected.</b> Trying to reconnect… {lastError ? `(${lastError})` : ''}</>)}
                {connection === 'idle' && 'Not authenticated.'}
              </p>
            </div>
          )}

          {/* Pending challenge banner */}
          <AnimatePresence>
            {pendingChallenge && (
              <motion.div
                initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="px-4 py-3 border-b flex items-center gap-3"
                style={{ backgroundColor: 'rgba(247,194,69,0.08)', borderColor: 'var(--cc-border)' }}
              >
                <div className="flex-1">
                  <p className="text-sm font-bold">{pendingChallenge.from?.username} challenged you!</p>
                  <p className="text-xs" style={{ color: 'var(--cc-mute)' }}>{pendingChallenge.timeControl} · {pendingChallenge.rated ? 'Rated' : 'Casual'}</p>
                </div>
                <button onClick={acceptChal}  className="btn-primary py-1.5 px-3 text-xs">Accept</button>
                <button onClick={declineChal} className="btn-secondary py-1.5 px-3 text-xs">Decline</button>
              </motion.div>
            )}
          </AnimatePresence>

          {view === 'menu'   && <MenuView />}
          {view === 'online' && <OnlineView />}
          {view === 'bots'   && <BotsView />}
          {view === 'friend' && <FriendView />}
        </aside>
      </div>
    </div>
  );
}

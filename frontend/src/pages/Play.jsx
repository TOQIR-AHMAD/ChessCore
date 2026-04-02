import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { getSocket } from '../services/socketService.js';
import { useAuthStore } from '../store/authStore.js';
import api from '../services/api.js';

const TIME_CONTROLS = [
  { category: 'Bullet',    controls: [{ label: '1+0', icon: '⚡' }, { label: '2+1', icon: '⚡' }] },
  { category: 'Blitz',     controls: [{ label: '3+0', icon: '🔥' }, { label: '3+2', icon: '🔥' }, { label: '5+0', icon: '🔥' }, { label: '5+3', icon: '🔥' }] },
  { category: 'Rapid',     controls: [{ label: '10+0', icon: '⏱️' }, { label: '10+5', icon: '⏱️' }, { label: '15+10', icon: '⏱️' }] },
  { category: 'Classical', controls: [{ label: '30+0', icon: '📚' }, { label: '30+20', icon: '📚' }] },
];

const COMPUTER_LEVELS = [
  { level: 1, name: 'Beginner',     desc: '~400',  color: 'text-green-400'  },
  { level: 2, name: 'Easy',         desc: '~700',  color: 'text-green-400'  },
  { level: 3, name: 'Intermediate', desc: '~1000', color: 'text-yellow-400' },
  { level: 4, name: 'Advanced',     desc: '~1400', color: 'text-orange-400' },
  { level: 5, name: 'Expert',       desc: '~1800', color: 'text-red-400'    },
  { level: 6, name: 'Master',       desc: '~2200', color: 'text-purple-400' },
];

export default function Play() {
  const location = useLocation();
  const [tab, setTab] = useState(location.state?.tab || 'computer');
  const [selectedTC, setSelectedTC] = useState('10+0');
  const [rated, setRated] = useState(false);
  const [seeking, setSeeking] = useState(false);
  const [searchUser, setSearchUser] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [computerLevel, setComputerLevel] = useState(3);
  const [playerColor, setPlayerColor] = useState('white');
  const [pendingChallenge, setPendingChallenge] = useState(null);
  const { user } = useAuthStore();
  const navigate = useNavigate();

  // Socket listeners
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onMatchFound = (data) => {
      setSeeking(false);
      toast.success('Match found! Starting game...');
      navigate(`/game/${data.gameId}`);
    };

    const onSeekCancelled  = () => setSeeking(false);

    const onChallenge = (data) => {
      setPendingChallenge(data);
      toast(`${data.from?.username} challenged you! ${data.timeControl}`, { duration: 15000, icon: '⚔️' });
    };

    const onChallengeDeclined = () => {
      toast.error('Challenge declined');
      setPendingChallenge(null);
    };

    socket.on('match_found',        onMatchFound);
    socket.on('seek_cancelled',     onSeekCancelled);
    socket.on('game_challenge',     onChallenge);
    socket.on('challenge_declined', onChallengeDeclined);

    return () => {
      socket.off('match_found',        onMatchFound);
      socket.off('seek_cancelled',     onSeekCancelled);
      socket.off('game_challenge',     onChallenge);
      socket.off('challenge_declined', onChallengeDeclined);
    };
  }, [navigate]);

  // User search debounce
  useEffect(() => {
    if (searchUser.length < 2) { setSearchResults([]); return; }
    const t = setTimeout(() => {
      api.get(`/users/search?q=${searchUser}`).then(r => setSearchResults(r.data)).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [searchUser]);

  // ── Computer game (fully local, no server needed) ──
  const handlePlayComputer = () => {
    navigate('/game/bot', {
      state: { level: computerLevel, timeControl: selectedTC, playerColor },
    });
  };

  // ── Online seek ──
  const handleSeek = () => {
    const socket = getSocket();
    if (!socket?.connected) { toast.error('Not connected to server — is the backend running?'); return; }
    setSeeking(true);
    socket.emit('seek_game', { timeControl: selectedTC, rated });
  };

  const handleCancelSeek = () => {
    getSocket()?.emit('cancel_seek');
    setSeeking(false);
  };

  // ── Challenge friend ──
  const handleChallenge = (targetUser) => {
    const socket = getSocket();
    if (!socket?.connected) { toast.error('Not connected'); return; }
    socket.emit('challenge_user', { userId: targetUser.id, timeControl: selectedTC, rated });
    toast.success(`Challenge sent to ${targetUser.username}!`);
    setSearchUser('');
    setSearchResults([]);
  };

  const acceptChallenge = () => {
    const socket = getSocket();
    if (!socket || !pendingChallenge) return;
    socket.emit('accept_challenge', {
      challengerId: pendingChallenge.from?.id || pendingChallenge.fromUserId,
      timeControl:  pendingChallenge.timeControl,
      rated:        pendingChallenge.rated,
    });
    setPendingChallenge(null);
  };

  const declineChallenge = () => {
    const socket = getSocket();
    if (socket && pendingChallenge) {
      socket.emit('decline_challenge', {
        challengerId: pendingChallenge.from?.id || pendingChallenge.fromUserId,
      });
    }
    setPendingChallenge(null);
  };

  // ── Time-control selector (shared) ──
  const TimeControlPicker = () => (
    <div className="card p-5">
      <h2 className="font-semibold mb-4 text-sm uppercase tracking-wide text-muted">Time Control</h2>
      <div className="space-y-3">
        {TIME_CONTROLS.map(({ category, controls }) => (
          <div key={category}>
            <p className="text-xs text-muted mb-1">{category}</p>
            <div className="grid grid-cols-4 gap-1.5">
              {controls.map(tc => (
                <button
                  key={tc.label}
                  onClick={() => setSelectedTC(tc.label)}
                  className={`py-2 rounded-lg text-xs font-bold transition-all border ${
                    selectedTC === tc.label
                      ? 'bg-gold/20 border-gold text-gold'
                      : 'border-charcoal-600 hover:border-charcoal-400'
                  }`}
                >
                  {tc.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold">Play Chess</h1>
        <p className="text-muted mt-1">Choose how you want to play</p>
      </div>

      {/* Pending challenge banner */}
      <AnimatePresence>
        {pendingChallenge && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="card p-4 mb-6 border-gold/50 bg-gold/5 flex items-center gap-4 flex-wrap"
          >
            <span className="text-2xl">⚔️</span>
            <div className="flex-1">
              <p className="font-semibold">{pendingChallenge.from?.username} challenged you!</p>
              <p className="text-sm text-muted">{pendingChallenge.timeControl} • {pendingChallenge.rated ? 'Rated' : 'Casual'}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={acceptChallenge}  className="btn-primary px-5 py-2">Accept</button>
              <button onClick={declineChallenge} className="btn-secondary px-5 py-2">Decline</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tab selector */}
      <div className="flex gap-1 mb-6 bg-charcoal-800 p-1 rounded-xl w-fit">
        {[
          { id: 'computer', label: '🤖 vs Computer' },
          { id: 'online',   label: '🌍 Play Online'  },
          { id: 'friend',   label: '👥 vs Friend'    },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === t.id ? 'bg-gold text-charcoal' : 'hover:bg-charcoal-700 text-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── VS COMPUTER ── */}
      {tab === 'computer' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <TimeControlPicker />

          <div className="space-y-4">
            <div className="card p-5">
              <h2 className="font-semibold mb-4 text-sm uppercase tracking-wide text-muted">Difficulty</h2>
              <div className="space-y-2">
                {COMPUTER_LEVELS.map(l => (
                  <button
                    key={l.level}
                    onClick={() => setComputerLevel(l.level)}
                    className={`w-full flex items-center justify-between p-3 rounded-lg border transition-all ${
                      computerLevel === l.level
                        ? 'border-gold bg-gold/10'
                        : 'border-charcoal-600 hover:border-charcoal-500'
                    }`}
                  >
                    <span className={`font-semibold text-sm ${l.color}`}>{l.name}</span>
                    <span className="text-xs text-muted">~{l.desc}</span>
                    {computerLevel === l.level && <span className="text-gold">✓</span>}
                  </button>
                ))}
              </div>
            </div>

            <div className="card p-5">
              <h2 className="font-semibold mb-3 text-sm uppercase tracking-wide text-muted">Play as</h2>
              <div className="grid grid-cols-3 gap-2">
                {['white', 'random', 'black'].map(c => (
                  <button
                    key={c}
                    onClick={() => setPlayerColor(c)}
                    className={`py-3 rounded-lg text-sm font-medium border transition-all capitalize ${
                      playerColor === c ? 'border-gold bg-gold/10 text-gold' : 'border-charcoal-600 hover:border-charcoal-500'
                    }`}
                  >
                    {c === 'white' ? '♔ White' : c === 'black' ? '♚ Black' : '🎲 Random'}
                  </button>
                ))}
              </div>
            </div>

            <button onClick={handlePlayComputer} className="btn-primary w-full py-4 text-base">
              Play vs Computer
            </button>
          </div>
        </div>
      )}

      {/* ── ONLINE ── */}
      {tab === 'online' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <TimeControlPicker />

          <div className="card p-5 space-y-5">
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted">Quick Match</h2>

            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <p className="text-sm font-medium">Rated game</p>
                <p className="text-xs text-muted">Affects your rating</p>
              </div>
              <div
                onClick={() => setRated(!rated)}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${rated ? 'bg-gold' : 'bg-charcoal-600'}`}
              >
                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${rated ? 'translate-x-6' : 'translate-x-1'}`} />
              </div>
            </label>

            {seeking ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 bg-gold/10 rounded-lg">
                  <div className="w-2 h-2 bg-gold rounded-full animate-pulse" />
                  <div>
                    <p className="text-sm text-gold font-medium">Searching for opponent…</p>
                    <p className="text-xs text-muted">{selectedTC} • {rated ? 'Rated' : 'Casual'}</p>
                  </div>
                </div>
                <button onClick={handleCancelSeek} className="btn-secondary w-full">Cancel</button>
              </div>
            ) : (
              <button onClick={handleSeek} className="btn-primary w-full py-3 text-base">
                Find Game ({selectedTC})
              </button>
            )}

            <div className="p-3 bg-charcoal-700 rounded-lg text-xs text-muted">
              💡 <strong className="text-cream">Tip:</strong> Open a second browser tab, log in as a different account, and click "Find Game" with the same time control to get matched instantly.
            </div>
          </div>
        </div>
      )}

      {/* ── VS FRIEND ── */}
      {tab === 'friend' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <TimeControlPicker />

          <div className="card p-5 space-y-5">
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted">Challenge a Friend</h2>

            <div className="relative">
              <input
                type="text"
                className="input"
                placeholder="Search username…"
                value={searchUser}
                onChange={e => setSearchUser(e.target.value)}
              />
              <AnimatePresence>
                {searchResults.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="absolute top-full left-0 right-0 mt-1 card shadow-2xl z-20 overflow-hidden"
                  >
                    {searchResults.filter(u => u.id !== user?.id).map(u => (
                      <button
                        key={u.id}
                        onClick={() => handleChallenge(u)}
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-charcoal-700 transition-colors text-left"
                      >
                        <div className="w-8 h-8 rounded-full bg-gold/20 border border-gold/30 flex items-center justify-center text-sm font-bold text-gold">
                          {u.username[0].toUpperCase()}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium">{u.username}</p>
                          <p className="text-xs text-muted">{u.rating}</p>
                        </div>
                        <span className="text-xs text-gold">Challenge →</span>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="p-3 bg-charcoal-700 rounded-lg text-xs text-muted space-y-1">
              <p className="font-medium text-cream/70">How it works:</p>
              <p>1. Your friend must be logged in on their device</p>
              <p>2. Search their username and click Challenge</p>
              <p>3. They will see a notification and can accept</p>
            </div>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-sm font-medium">Rated game</span>
              <div
                onClick={() => setRated(!rated)}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${rated ? 'bg-gold' : 'bg-charcoal-600'}`}
              >
                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${rated ? 'translate-x-6' : 'translate-x-1'}`} />
              </div>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

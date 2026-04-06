import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { ensureSocketConnected, getSocket } from '../services/socketService.js';
import { useAuthStore } from '../store/authStore.js';
import api from '../services/api.js';

const TIME_CONTROLS = [
  { category: 'Bullet', controls: [{ label: '1+0' }, { label: '2+1' }] },
  { category: 'Blitz', controls: [{ label: '3+0' }, { label: '3+2' }, { label: '5+0' }, { label: '5+3' }] },
  { category: 'Rapid', controls: [{ label: '10+0' }, { label: '10+5' }, { label: '15+10' }] },
  { category: 'Daily', controls: [{ label: '30+0' }, { label: '30+20' }] },
];

const COMPUTER_LEVELS = [
  { level: 1, name: 'Beginner', desc: '400' },
  { level: 2, name: 'Easy', desc: '700' },
  { level: 3, name: 'Intermediate', desc: '1000' },
  { level: 4, name: 'Advanced', desc: '1400' },
  { level: 5, name: 'Expert', desc: '1800' },
  { level: 6, name: 'Master', desc: '2200' },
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
  const [outgoingChallenge, setOutgoingChallenge] = useState(null);
  const { user, accessToken } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onMatchFound = (data) => {
      setSeeking(false);
      setOutgoingChallenge(null);
      setPendingChallenge(null);
      toast.success('Match found. Starting game...');
      navigate(`/game/${data.gameId}`);
    };

    const onChallenge = (data) => {
      setPendingChallenge(data);
      toast(`${data.from?.username} challenged you`, { duration: 15000, icon: '!' });
    };

    const onChallengeSent = (data) => {
      setOutgoingChallenge(data);
      toast.success(`Challenge sent to ${data.toUserId ? 'your friend' : 'player'}`);
    };

    const onChallengeError = (data) => {
      setOutgoingChallenge(null);
      toast.error(data?.error || 'Could not send challenge');
    };

    socket.on('match_found', onMatchFound);
    socket.on('seek_cancelled', () => setSeeking(false));
    socket.on('game_challenge', onChallenge);
    socket.on('challenge_sent', onChallengeSent);
    socket.on('challenge_error', onChallengeError);
    socket.on('challenge_declined', () => {
      toast.error('Challenge declined');
      setOutgoingChallenge(null);
      setPendingChallenge(null);
    });

    return () => {
      socket.off('match_found', onMatchFound);
      socket.off('seek_cancelled');
      socket.off('game_challenge', onChallenge);
      socket.off('challenge_sent', onChallengeSent);
      socket.off('challenge_error', onChallengeError);
      socket.off('challenge_declined');
    };
  }, [navigate]);

  useEffect(() => {
    if (searchUser.length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(() => {
      api.get(`/users/search?q=${searchUser}`).then((r) => setSearchResults(r.data)).catch(() => {});
    }, 300);

    return () => clearTimeout(timer);
  }, [searchUser]);

  const handlePlayComputer = () => {
    navigate('/game/bot', {
      state: { level: computerLevel, timeControl: selectedTC, playerColor },
    });
  };

  const handleSeek = () => {
    const socket = ensureSocketConnected(accessToken) || getSocket();
    if (!socket?.connected) {
      toast.error('Real-time connection is still starting. Try again in a moment.');
      return;
    }

    setSeeking(true);
    socket.emit('seek_game', { timeControl: selectedTC, rated });
  };

  const handleCancelSeek = () => {
    getSocket()?.emit('cancel_seek');
    setSeeking(false);
  };

  const handleChallenge = (targetUser) => {
    const socket = ensureSocketConnected(accessToken) || getSocket();
    if (!socket?.connected) {
      toast.error('Real-time connection is still starting. Try again in a moment.');
      return;
    }

    socket.emit('challenge_user', { userId: targetUser.id, timeControl: selectedTC, rated });
    setOutgoingChallenge({
      toUserId: targetUser.id,
      toUsername: targetUser.username,
      timeControl: selectedTC,
      rated,
    });
    setSearchUser('');
    setSearchResults([]);
  };

  const acceptChallenge = () => {
    const socket = getSocket();
    if (!socket || !pendingChallenge) return;

    socket.emit('accept_challenge', {
      challengerId: pendingChallenge.from?.id || pendingChallenge.fromUserId,
      timeControl: pendingChallenge.timeControl,
      rated: pendingChallenge.rated,
    });
    setPendingChallenge(null);
    setOutgoingChallenge(null);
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

  return (
    <div className="w-full px-3 py-4 sm:px-4 lg:px-6">
      <div className="grid w-full gap-6 2xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="space-y-6">
          <div className="chesscom-panel overflow-hidden">
            <div className="border-b border-charcoal-700 px-5 py-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-cream/45">Play</p>
              <div className="mt-2 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                <div>
                  <h1 className="text-3xl font-bold">Choose your next game</h1>
                  <p className="mt-1 text-sm text-cream/55">Fast pairings, cleaner controls, and a layout closer to the classic online chess experience.</p>
                </div>
                <div className="chesscom-subtle px-4 py-3 text-sm">
                  <p className="font-semibold">{user?.username}</p>
                  <p className="text-cream/50">{user?.rating ?? '--'} rating</p>
                </div>
              </div>
            </div>

            <div className="border-b border-charcoal-700 p-2">
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { id: 'computer', label: 'Play Computer', sub: 'Train and warm up' },
                  { id: 'online', label: 'Play Online', sub: 'Find a live opponent' },
                  { id: 'friend', label: 'Play Friend', sub: 'Send a direct challenge' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`text-left ${tab === item.id ? 'chesscom-tab chesscom-tab-active' : 'chesscom-tab hover:bg-charcoal-800 hover:text-cream'}`}
                  >
                    <div className="font-semibold">{item.label}</div>
                    <div className="mt-1 text-xs text-cream/45">{item.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-6 p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_320px]">
              <div className="space-y-5">
                <div className="chesscom-subtle p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-cream/45">Time control</p>
                  <div className="space-y-4">
                    {TIME_CONTROLS.map(({ category, controls }) => (
                      <div key={category}>
                        <p className="mb-2 text-sm font-semibold text-cream/70">{category}</p>
                          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                          {controls.map((tc) => (
                            <button
                              key={tc.label}
                              onClick={() => setSelectedTC(tc.label)}
                              className={`rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${
                                selectedTC === tc.label
                                  ? 'border-forest bg-forest text-white'
                                  : 'border-charcoal-600 bg-charcoal-800 text-cream/70 hover:border-charcoal-500 hover:text-cream'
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

                {tab === 'computer' && (
                  <div className="grid gap-5 lg:grid-cols-2">
                    <div className="chesscom-subtle p-4">
                      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-cream/45">Bots</p>
                      <div className="space-y-2">
                        {COMPUTER_LEVELS.map((level) => (
                          <button
                            key={level.level}
                            onClick={() => setComputerLevel(level.level)}
                            className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-all ${
                              computerLevel === level.level
                                ? 'border-forest bg-forest/10'
                                : 'border-charcoal-600 bg-charcoal-800 hover:border-charcoal-500'
                            }`}
                          >
                            <div>
                              <p className="font-semibold">{level.name}</p>
                              <p className="text-xs text-cream/45">Approx. {level.desc}</p>
                            </div>
                            <span className="text-sm text-forest-light">{computerLevel === level.level ? 'Selected' : 'Pick'}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="chesscom-subtle p-4">
                      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-cream/45">Color</p>
                      <div className="grid grid-cols-3 gap-2">
                        {['white', 'random', 'black'].map((color) => (
                          <button
                            key={color}
                            onClick={() => setPlayerColor(color)}
                            className={`rounded-xl border px-3 py-4 text-sm font-semibold capitalize transition-all ${
                              playerColor === color
                                ? 'border-forest bg-forest text-white'
                                : 'border-charcoal-600 bg-charcoal-800 text-cream/70 hover:border-charcoal-500 hover:text-cream'
                            }`}
                          >
                            {color}
                          </button>
                        ))}
                      </div>
                      <button onClick={handlePlayComputer} className="btn-primary mt-5 w-full py-4 text-base">
                        Play Computer
                      </button>
                    </div>
                  </div>
                )}

                {tab === 'online' && (
                  <div className="chesscom-subtle p-4">
                    <div className="flex items-center justify-between gap-4 border-b border-charcoal-700 pb-4">
                      <div>
                        <p className="font-semibold">Quick Pairing</p>
                        <p className="text-sm text-cream/45">Get matched with another player using the same time control.</p>
                      </div>
                      <button
                        onClick={() => setRated((value) => !value)}
                        className={`rounded-full px-4 py-2 text-sm font-semibold ${rated ? 'bg-forest text-white' : 'bg-charcoal-700 text-cream/70'}`}
                      >
                        {rated ? 'Rated' : 'Casual'}
                      </button>
                    </div>

                    <div className="mt-4">
                      {seeking ? (
                        <div className="space-y-3">
                          <div className="rounded-xl border border-forest/30 bg-forest/10 px-4 py-4">
                            <p className="font-semibold text-forest-light">Searching for opponent</p>
                            <p className="mt-1 text-sm text-cream/55">{selectedTC} • {rated ? 'Rated' : 'Casual'}</p>
                          </div>
                          <button onClick={handleCancelSeek} className="btn-secondary w-full py-3">Cancel Search</button>
                        </div>
                      ) : (
                        <button onClick={handleSeek} className="btn-primary w-full py-4 text-base">
                          Play {selectedTC}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {tab === 'friend' && (
                  <div className="chesscom-subtle p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold">Challenge a Friend</p>
                        <p className="text-sm text-cream/45">Search by username and send a direct invite.</p>
                      </div>
                      <button
                        onClick={() => setRated((value) => !value)}
                        className={`rounded-full px-4 py-2 text-sm font-semibold ${rated ? 'bg-forest text-white' : 'bg-charcoal-700 text-cream/70'}`}
                      >
                        {rated ? 'Rated' : 'Casual'}
                      </button>
                    </div>

                    <div className="relative mt-4">
                      <input
                        type="text"
                        className="input"
                        placeholder="Search username"
                        value={searchUser}
                        onChange={(e) => setSearchUser(e.target.value)}
                      />
                      <AnimatePresence>
                        {searchResults.length > 0 && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="absolute left-0 right-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-charcoal-700 bg-charcoal-800 shadow-2xl"
                          >
                            {searchResults.filter((entry) => entry.id !== user?.id).map((entry) => (
                              <button
                                key={entry.id}
                                onClick={() => handleChallenge(entry)}
                                className="flex w-full items-center gap-3 border-b border-charcoal-700 px-4 py-3 text-left last:border-b-0 hover:bg-charcoal-700"
                              >
                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-forest/15 font-bold text-forest-light">
                                  {entry.username[0].toUpperCase()}
                                </div>
                                <div className="flex-1">
                                  <p className="font-semibold">{entry.username}</p>
                                  <p className="text-xs text-cream/45">{entry.rating}</p>
                                </div>
                                <span className="text-sm text-forest-light">Invite</span>
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {outgoingChallenge && (
                      <div className="mt-4 rounded-xl border border-forest/30 bg-forest/10 px-4 py-4">
                        <p className="font-semibold text-forest-light">Challenge sent</p>
                        <p className="mt-1 text-sm text-cream/55">
                          Waiting for {outgoingChallenge.toUsername || 'your friend'} to accept {outgoingChallenge.timeControl}.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <aside className="space-y-4">
                <div className="chesscom-panel overflow-hidden">
                  <div className="border-b border-charcoal-700 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cream/45">Preview</p>
                  </div>
                  <div className="bg-gradient-to-b from-slate to-slate-dark p-5">
                    <div className="mx-auto aspect-square max-w-[260px] rounded-2xl border border-black/20 bg-[conic-gradient(from_45deg,_#769656_25%,_#eeeed2_0_50%,_#769656_0_75%,_#eeeed2_0)] bg-[length:25%_25%] shadow-[0_18px_36px_rgba(0,0,0,0.25)]" />
                  </div>
                  <div className="space-y-3 p-4 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-cream/55">Mode</span>
                      <span className="font-semibold capitalize">{tab === 'friend' ? 'Friend challenge' : tab}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-cream/55">Time</span>
                      <span className="font-semibold">{selectedTC}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-cream/55">Rated</span>
                      <span className="font-semibold">{rated ? 'Yes' : 'No'}</span>
                    </div>
                    {tab === 'computer' && (
                      <div className="flex items-center justify-between">
                        <span className="text-cream/55">Bot</span>
                        <span className="font-semibold">{COMPUTER_LEVELS.find((entry) => entry.level === computerLevel)?.name}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="chesscom-panel p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cream/45">Tips</p>
                  <div className="mt-3 space-y-2 text-sm text-cream/60">
                    <p>Use `10+0` or `15+10` if you want the closest experience to standard rapid play.</p>
                    <p>For online matches, open a second account in another browser if you want to test matchmaking quickly.</p>
                    <p>The current UI is now much closer to Chess.com, but it is still an inspired recreation rather than a literal 1:1 copy.</p>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </section>

        <AnimatePresence>
          {pendingChallenge && (
            <motion.aside
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              className="chesscom-panel h-fit p-5"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cream/45">Incoming challenge</p>
              <h2 className="mt-3 text-xl font-bold">{pendingChallenge.from?.username}</h2>
              <p className="mt-1 text-sm text-cream/55">{pendingChallenge.timeControl} • {pendingChallenge.rated ? 'Rated' : 'Casual'}</p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button onClick={acceptChallenge} className="btn-primary py-3 text-sm">Accept</button>
                <button onClick={declineChallenge} className="btn-secondary py-3 text-sm">Decline</button>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

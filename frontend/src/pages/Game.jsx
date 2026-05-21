import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import ChessBoard from '../components/chess/ChessBoard.jsx';
import Clock from '../components/chess/Clock.jsx';
import MoveList from '../components/chess/MoveList.jsx';
import CapturedPieces from '../components/chess/CapturedPieces.jsx';
import PlayerCard from '../components/PlayerCard.jsx';
import { useGameStore } from '../store/gameStore.js';
import { useAuthStore } from '../store/authStore.js';
import { useGame } from '../hooks/useGame.js';
import { getSocket, initSocket } from '../services/socketService.js';
import api from '../services/api.js';

// ── Small inline icons ───────────────────────────────────────────────
const Icon = {
  Flag: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M4 21V4M4 4h12l-2 4 2 4H4"/></svg>),
  Handshake: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M11 17l-4-4 4-4M13 7l4 4-4 4M3 12h18"/></svg>),
  Flip: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3 12a9 9 0 019-9 9 9 0 016 2.3L21 8M21 12a9 9 0 01-9 9 9 9 0 01-6-2.3L3 16M21 3v5h-5M3 21v-5h5"/></svg>),
  Back: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M19 12H5M12 19l-7-7 7-7"/></svg>),
  Chevron: { L: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M15 18l-6-6 6-6"/></svg>),
             R: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M9 18l6-6-6-6"/></svg>),
             LL: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M18 18l-6-6 6-6M11 18l-6-6 6-6"/></svg>),
             RR: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M6 18l6-6-6-6M13 18l6-6-6-6"/></svg>) },
  Send: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>),
};

export default function Game() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, accessToken } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [boardFlipped, setBoardFlipped] = useState(false);
  const [showResignModal, setShowResignModal] = useState(false);
  const chatEndRef = useRef(null);
  const moveStartTime = useRef(Date.now());

  const {
    game, chess, fen, moves, currentMoveIndex, clock, playerColor,
    isSpectator, gameOver, isGameActive, initGame, goToMove,
  } = useGameStore();

  const { makeMove, resign, offerDraw, acceptDraw, declineDraw, drawOffer } = useGame(id);

  useEffect(() => {
    if (!accessToken) return;
    const socket = initSocket(accessToken);

    const loadGame = async () => {
      try {
        const { data } = await api.get(`/games/${id}`);
        const myColor = data.whitePlayerId === user.id ? 'white' : data.blackPlayerId === user.id ? 'black' : null;
        const isSpec = !myColor;
        initGame(data, myColor, isSpec);

        socket.emit('join_game', { gameId: id });
        if (!data.result && myColor) socket.emit('game_started', { gameId: id, timeControl: data.timeControl });
        if (isSpec) socket.emit('spectate_game', { gameId: id });
        socket.emit('join_room', { roomId: `game-${id}` });
        moveStartTime.current = Date.now();
      } catch {
        toast.error('Game not found');
        navigate('/dashboard');
      } finally {
        setLoading(false);
      }
    };

    loadGame();
    const handleChatMessage = (msg) => setChatMessages((prev) => [...prev, msg]);
    socket.on('receive_message', handleChatMessage);

    return () => {
      socket.off('receive_message', handleChatMessage);
      socket.emit('leave_game', { gameId: id });
      socket.emit('leave_room', { roomId: `game-${id}` });
    };
  }, [id, user, accessToken, initGame, navigate]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleMove = useCallback((san) => {
    if (!isGameActive || isSpectator) return;
    const timeTaken = (Date.now() - moveStartTime.current) / 1000;
    moveStartTime.current = Date.now();
    makeMove(san, timeTaken);
  }, [makeMove, isGameActive, isSpectator]);

  const sendChat = () => {
    if (!chatInput.trim()) return;
    getSocket()?.emit('send_message', { roomId: `game-${id}`, content: chatInput });
    setChatInput('');
  };

  const handleKeyDown = useCallback((e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft')      goToMove(Math.max(-1, currentMoveIndex - 1));
    else if (e.key === 'ArrowRight') goToMove(Math.min(moves.length - 1, currentMoveIndex + 1));
    else if (e.key === 'Home')       goToMove(-1);
    else if (e.key === 'End')        goToMove(moves.length - 1);
    else if (e.key.toLowerCase() === 'f') setBoardFlipped((v) => !v);
  }, [goToMove, currentMoveIndex, moves.length]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  if (loading || !game) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cc-bg">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 rounded-cc bg-cc-accent/20 animate-pulse" />
          <p className="mt-3 text-sm text-cc-mute">Loading game…</p>
        </div>
      </div>
    );
  }

  const myColor      = playerColor || 'white';
  const orientation  = boardFlipped ? (myColor === 'white' ? 'black' : 'white') : myColor;
  const topPlayer    = orientation === 'white' ? game.blackPlayer : game.whitePlayer;
  const bottomPlayer = orientation === 'white' ? game.whitePlayer : game.blackPlayer;
  const topColor     = orientation === 'white' ? 'black' : 'white';
  const bottomColor  = orientation === 'white' ? 'white' : 'black';
  const isWhiteTurn  = chess?.turn() === 'w';
  const isMyTurn     = (isWhiteTurn && playerColor === 'white') || (!isWhiteTurn && playerColor === 'black');
  const lastMove     = moves.length > 0 ? moves[moves.length - 1] : null;

  const myRatingChange = !gameOver?.eloChanges ? null
    : (playerColor === 'white' ? gameOver.eloChanges.whiteChange : gameOver.eloChanges.blackChange);

  return (
    <div className="min-h-screen bg-cc-bg text-cc-ink">
      {/* ── Top bar ─────────────────────────────────────────────────── */}
      <header className="border-b border-cc-border bg-cc-surface">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-2.5">
          <button onClick={() => navigate(-1)} className="btn-ghost text-sm">
            <Icon.Back className="w-4 h-4" /> Back
          </button>
          <div className="flex items-center gap-2 text-xs">
            <span className={`badge ${game.rated ? 'bg-cc-accent/15 text-cc-accent' : 'bg-cc-surface2 text-cc-mute'}`}>
              {game.rated ? 'Rated' : 'Casual'}
            </span>
            <span className="font-semibold text-cc-ink">{game.timeControl}</span>
            {isSpectator && <span className="badge bg-cc-surface2 text-cc-mute">Spectating</span>}
          </div>
          <button onClick={() => setBoardFlipped((v) => !v)} className="btn-ghost text-sm" title="Flip board (F)">
            <Icon.Flip className="w-4 h-4" /> Flip
          </button>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1400px] gap-4 px-3 py-4 lg:grid-cols-[1fr_360px]">
        {/* ── Board column ──────────────────────────────────────────── */}
        <section className="flex flex-col items-center">
          {/* Top player row */}
          <div className="mb-1.5 flex w-full max-w-[640px] items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-3 min-w-0">
              <PlayerCard user={topPlayer} color={topColor} compact />
              {fen && <CapturedPieces fen={fen} color={topColor} />}
            </div>
            <Clock
              timeMs={topColor === 'white' ? clock.white : clock.black}
              isActive={!gameOver && (topColor === 'white' ? isWhiteTurn : !isWhiteTurn)}
              color={topColor}
            />
          </div>

          {/* Board */}
          <div className="w-full max-w-[640px] overflow-hidden rounded-cc shadow-[0_10px_30px_rgba(0,0,0,0.35)] ring-1 ring-black/40">
            {fen && (
              <ChessBoard
                fen={currentMoveIndex === moves.length - 1 ? fen : undefined}
                orientation={orientation}
                interactive={isMyTurn && isGameActive && !isSpectator}
                onMove={handleMove}
                lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
                theme="classic"
              />
            )}
          </div>

          {/* Bottom player row */}
          <div className="mt-1.5 flex w-full max-w-[640px] items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-3 min-w-0">
              <PlayerCard user={bottomPlayer} color={bottomColor} compact />
              {fen && <CapturedPieces fen={fen} color={bottomColor} />}
            </div>
            <Clock
              timeMs={bottomColor === 'white' ? clock.white : clock.black}
              isActive={!gameOver && (bottomColor === 'white' ? isWhiteTurn : !isWhiteTurn)}
              color={bottomColor}
            />
          </div>
        </section>

        {/* ── Side panel ────────────────────────────────────────────── */}
        <aside className="flex flex-col gap-3">
          {/* Game over card */}
          <AnimatePresence>
            {gameOver && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-cc bg-cc-surface border border-cc-border overflow-hidden"
              >
                <div className="bg-gradient-to-b from-cc-accent/15 to-transparent px-5 pt-5 pb-4 text-center">
                  <p className="text-xs font-semibold uppercase tracking-wider text-cc-mute">Game Over</p>
                  <h2 className="mt-1 text-2xl font-bold">
                    {gameOver.result === 'draw'
                      ? 'Draw'
                      : gameOver.result === playerColor ? 'You Won!' : 'You Lost'}
                  </h2>
                  <p className="text-sm capitalize text-cc-mute">by {gameOver.reason}</p>
                  {myRatingChange != null && (
                    <p className={`mt-2 text-base font-bold tabnum ${myRatingChange >= 0 ? 'text-cc-accent' : 'text-cc-danger'}`}>
                      {myRatingChange >= 0 ? '+' : ''}{myRatingChange} rating
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 p-3">
                  <Link to={`/analysis/${id}`} className="btn-secondary py-2 text-xs">Review</Link>
                  <Link to="/play" className="btn-secondary py-2 text-xs">New Game</Link>
                  <Link to="/play" className="btn-primary py-2 text-xs">Rematch</Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Draw offer banner */}
          <AnimatePresence>
            {drawOffer && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-cc border border-cc-warn/40 bg-cc-warn/10 p-3"
              >
                <p className="text-sm font-semibold mb-2">Opponent offers a draw</p>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={acceptDraw}  className="btn-primary py-2 text-xs">Accept</button>
                  <button onClick={declineDraw} className="btn-secondary py-2 text-xs">Decline</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Move list + opening header + nav */}
          <div className="card flex flex-col flex-1 min-h-[260px]">
            {game.opening && (
              <div className="px-3 py-2 border-b border-cc-border">
                <p className="text-xs text-cc-mute">Opening</p>
                <p className="text-sm font-semibold truncate">
                  {game.opening.name} <span className="text-cc-mute">({game.opening.eco})</span>
                </p>
              </div>
            )}
            <div className="flex items-center justify-between border-b border-cc-border px-2 py-1.5">
              <p className="px-1 text-xs font-semibold uppercase tracking-wider text-cc-mute">Moves</p>
              <div className="flex gap-0.5">
                <button onClick={() => goToMove(-1)} className="btn-ghost p-1.5" title="Start (Home)"><Icon.Chevron.LL className="w-4 h-4"/></button>
                <button onClick={() => goToMove(Math.max(-1, currentMoveIndex - 1))} className="btn-ghost p-1.5" title="Prev (←)"><Icon.Chevron.L className="w-4 h-4"/></button>
                <button onClick={() => goToMove(Math.min(moves.length - 1, currentMoveIndex + 1))} className="btn-ghost p-1.5" title="Next (→)"><Icon.Chevron.R className="w-4 h-4"/></button>
                <button onClick={() => goToMove(moves.length - 1)} className="btn-ghost p-1.5" title="End (End)"><Icon.Chevron.RR className="w-4 h-4"/></button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden p-1.5">
              <MoveList moves={moves} currentIndex={currentMoveIndex} onMoveClick={goToMove} className="h-full" />
            </div>
          </div>

          {/* Action row */}
          {isGameActive && !isSpectator && (
            <div className="grid grid-cols-2 gap-2">
              <button onClick={offerDraw} className="btn-secondary py-2.5 text-sm">
                <Icon.Handshake className="w-4 h-4" /> Draw
              </button>
              <button onClick={() => setShowResignModal(true)} className="btn-danger py-2.5 text-sm">
                <Icon.Flag className="w-4 h-4" /> Resign
              </button>
            </div>
          )}

          {/* Chat */}
          <div className="card flex flex-col h-48">
            <div className="border-b border-cc-border px-3 py-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-cc-mute">Chat</p>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
              {chatMessages.length === 0 && (
                <p className="text-xs text-cc-mute">Say hi — be respectful.</p>
              )}
              {chatMessages.map((msg) => (
                <div key={msg.id} className="text-xs leading-snug">
                  <span className={`font-semibold ${msg.sender?.id === user?.id ? 'text-cc-accent' : 'text-cc-ink'}`}>
                    {msg.sender?.username}
                  </span>
                  <span className="ml-1.5 text-cc-ink/80">{msg.content}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div className="border-t border-cc-border p-2">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  className="input text-xs py-1.5 flex-1"
                  placeholder="Type a message…"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendChat()}
                  maxLength={200}
                />
                <button onClick={sendChat} className="btn-primary px-3 py-1.5 text-xs">
                  <Icon.Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Resign modal */}
      <AnimatePresence>
        {showResignModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
            onClick={() => setShowResignModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="card w-full max-w-sm p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-bold">Resign this game?</h3>
              <p className="mt-1 text-sm text-cc-mute">Your opponent will win and your rating will drop.</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button onClick={() => setShowResignModal(false)} className="btn-secondary py-2 text-sm">Keep playing</button>
                <button onClick={() => { resign(); setShowResignModal(false); }} className="btn-danger py-2 text-sm">Resign</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

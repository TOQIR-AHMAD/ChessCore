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

export default function Game() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, accessToken } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [boardFlipped, setBoardFlipped] = useState(false);
  const [showResignModal, setShowResignModal] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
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

        if (!data.result && myColor) {
          socket.emit('game_started', { gameId: id, timeControl: data.timeControl });
        }

        if (isSpec) {
          socket.emit('spectate_game', { gameId: id });
        }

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
    if (e.key === 'ArrowLeft') goToMove(Math.max(-1, currentMoveIndex - 1));
    else if (e.key === 'ArrowRight') goToMove(Math.min(moves.length - 1, currentMoveIndex + 1));
    else if (e.key.toLowerCase() === 'f') setBoardFlipped((value) => !value);
  }, [goToMove, currentMoveIndex, moves.length]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  useEffect(() => {
    if (!isGameActive || isSpectator) return;

    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };

    const handlePopState = () => {
      window.history.pushState(null, '', window.location.href);
      setShowLeaveModal(true);
    };

    window.history.pushState(null, '', window.location.href);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isGameActive, isSpectator]);

  if (loading || !game) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-charcoal-900">
        <div className="text-center">
          <div className="mx-auto h-14 w-14 animate-pulse rounded-2xl bg-forest/20" />
          <p className="mt-4 text-sm text-cream/50">Loading game...</p>
        </div>
      </div>
    );
  }

  const myColor = playerColor || 'white';
  const orientation = boardFlipped ? (myColor === 'white' ? 'black' : 'white') : myColor;
  const topPlayer = orientation === 'white' ? game.blackPlayer : game.whitePlayer;
  const bottomPlayer = orientation === 'white' ? game.whitePlayer : game.blackPlayer;
  const topColor = orientation === 'white' ? 'black' : 'white';
  const bottomColor = orientation === 'white' ? 'white' : 'black';
  const isWhiteTurn = chess?.turn() === 'w';
  const isMyTurn = (isWhiteTurn && playerColor === 'white') || (!isWhiteTurn && playerColor === 'black');
  const lastMove = moves.length > 0 ? moves[moves.length - 1] : null;

  const requestLeave = () => {
    if (isGameActive && !isSpectator) {
      setShowLeaveModal(true);
      return;
    }
    navigate('/play');
  };

  const handleConfirmLeave = () => {
    if (isGameActive && !isSpectator) {
      resign();
    }
    setShowLeaveModal(false);
    navigate('/play');
  };

  return (
    <div className="min-h-screen bg-charcoal-900">
      <div className="border-b border-charcoal-700 bg-charcoal-950/95 backdrop-blur">
        <div className="flex w-full items-center justify-between gap-3 px-3 py-3 sm:px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={requestLeave}
              className="rounded-xl border border-charcoal-700 bg-charcoal-800 px-3 py-2 text-sm font-semibold text-cream/70 hover:text-cream"
            >
              Back
            </button>
            <div>
              <p className="text-sm font-semibold">Live Game</p>
              <p className="text-xs text-cream/45">{game.timeControl} • {game.rated ? 'Rated' : 'Casual'} {isSpectator ? '• Spectating' : ''}</p>
            </div>
          </div>

          <button onClick={() => setBoardFlipped((value) => !value)} className="btn-secondary px-4 py-2 text-sm">
            Flip Board
          </button>
        </div>
      </div>

      <div className="grid w-full gap-5 px-3 py-4 xl:grid-cols-[minmax(0,1fr)_360px] sm:px-4 lg:px-6">
        <section className="chesscom-panel p-4 sm:p-5">
          <div className="flex w-full flex-col items-center">
            <div className="mb-3 flex w-full max-w-[760px] items-center justify-between gap-3">
              <PlayerCard user={topPlayer} color={topColor} compact />
              {fen && <CapturedPieces fen={fen} color={topColor} />}
              <Clock
                timeMs={topColor === 'white' ? clock.white : clock.black}
                isActive={!gameOver && (topColor === 'white' ? isWhiteTurn : !isWhiteTurn)}
                color={topColor}
              />
            </div>

            <div className="w-full max-w-[760px] overflow-hidden rounded-2xl border border-black/20 shadow-[0_22px_44px_rgba(0,0,0,0.28)]">
              {fen && (
                <ChessBoard
                  fen={currentMoveIndex === moves.length - 1 ? fen : undefined}
                  orientation={orientation}
                  interactive={isMyTurn && isGameActive && !isSpectator}
                  onMove={handleMove}
                  lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
                  theme="tournament"
                />
              )}
            </div>

            <div className="mt-3 flex w-full max-w-[760px] items-center justify-between gap-3">
              <PlayerCard user={bottomPlayer} color={bottomColor} compact />
              {fen && <CapturedPieces fen={fen} color={bottomColor} />}
              <Clock
                timeMs={bottomColor === 'white' ? clock.white : clock.black}
                isActive={!gameOver && (bottomColor === 'white' ? isWhiteTurn : !isWhiteTurn)}
                color={bottomColor}
              />
            </div>
          </div>
        </section>

        <aside className="space-y-4">
          <AnimatePresence>
            {gameOver && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="chesscom-panel p-5 text-center"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cream/45">Game Over</p>
                <h2 className="mt-3 text-2xl font-bold">
                  {gameOver.result === 'draw' ? 'Draw' : gameOver.result === playerColor ? 'You Won' : 'You Lost'}
                </h2>
                <p className="mt-1 text-sm capitalize text-cream/55">{gameOver.reason}</p>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <Link to={`/analysis/${id}`} className="btn-primary py-3 text-sm">Analysis</Link>
                  <Link to="/play" className="btn-secondary py-3 text-sm">New Game</Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {drawOffer && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="chesscom-panel border-yellow-500/30 bg-yellow-500/5 p-4"
              >
                <p className="font-semibold">Opponent offered a draw</p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button onClick={acceptDraw} className="btn-primary py-3 text-sm">Accept</button>
                  <button onClick={declineDraw} className="btn-secondary py-3 text-sm">Decline</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="chesscom-panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-charcoal-700 px-4 py-3">
              <div>
                <p className="text-sm font-semibold">Moves</p>
                <p className="text-xs text-cream/45">Use arrow keys to review</p>
              </div>
              <div className="flex gap-1">
                {[
                  { icon: '<<', action: () => goToMove(-1) },
                  { icon: '<', action: () => goToMove(Math.max(-1, currentMoveIndex - 1)) },
                  { icon: '>', action: () => goToMove(Math.min(moves.length - 1, currentMoveIndex + 1)) },
                  { icon: '>>', action: () => goToMove(moves.length - 1) },
                ].map(({ icon, action }) => (
                  <button key={icon} onClick={action} className="rounded-lg bg-charcoal-700 px-2.5 py-1.5 text-xs font-semibold text-cream/70 hover:text-cream">
                    {icon}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-72 p-3">
              <MoveList moves={moves} currentIndex={currentMoveIndex} onMoveClick={goToMove} className="h-full" />
            </div>
          </div>

          {isGameActive && !isSpectator && (
            <div className="grid grid-cols-2 gap-3">
              <button onClick={offerDraw} className="btn-secondary py-3 text-sm">Offer Draw</button>
              <button onClick={() => setShowResignModal(true)} className="rounded-lg border border-red-500/25 bg-red-500/10 px-6 py-3 text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/15">
                Resign
              </button>
            </div>
          )}

          <div className="chesscom-panel overflow-hidden">
            <div className="border-b border-charcoal-700 px-4 py-3">
              <p className="text-sm font-semibold">Chat</p>
            </div>
            <div className="h-48 space-y-2 overflow-y-auto px-4 py-3 text-sm">
              {chatMessages.map((msg) => (
                <div key={msg.id} className="rounded-xl bg-charcoal-700/70 px-3 py-2">
                  <span className={`font-semibold ${msg.sender?.id === user?.id ? 'text-forest-light' : 'text-cream'}`}>
                    {msg.sender?.username}
                  </span>
                  <span className="ml-2 text-cream/75">{msg.content}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div className="border-t border-charcoal-700 p-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  className="input flex-1 py-2 text-sm"
                  placeholder="Type a message"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendChat()}
                  maxLength={200}
                />
                <button onClick={sendChat} className="btn-primary px-4 py-2 text-sm">Send</button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {showLeaveModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setShowLeaveModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="chesscom-panel w-full max-w-sm p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-xl font-bold">Leave this game?</h3>
              <p className="mt-2 text-sm text-cream/55">
                If you leave now, the game should count as a resignation. Do you want to continue playing or resign and leave?
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button onClick={() => setShowLeaveModal(false)} className="btn-secondary py-3 text-sm">Continue</button>
                <button
                  onClick={handleConfirmLeave}
                  className="rounded-lg border border-red-500/25 bg-red-500/10 px-6 py-3 text-sm font-semibold text-red-300 hover:bg-red-500/15"
                >
                  Resign and Leave
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
        {showResignModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setShowResignModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="chesscom-panel w-full max-w-sm p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-xl font-bold">Resign this game?</h3>
              <p className="mt-2 text-sm text-cream/55">This will immediately end the game in your opponent&apos;s favor.</p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    resign();
                    setShowResignModal(false);
                  }}
                  className="rounded-lg border border-red-500/25 bg-red-500/10 px-6 py-3 text-sm font-semibold text-red-300 hover:bg-red-500/15"
                >
                  Resign
                </button>
                <button onClick={() => setShowResignModal(false)} className="btn-secondary py-3 text-sm">Cancel</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

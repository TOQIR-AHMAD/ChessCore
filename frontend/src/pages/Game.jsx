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
  const chatEndRef = useRef(null);
  const moveStartTime = useRef(Date.now());

  const {
    game, chess, fen, moves, currentMoveIndex, clock, playerColor,
    isSpectator, gameOver, isGameActive, initGame, applyMove, goToMove,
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

        // Join chat room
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

    const handleChatMessage = (msg) => {
      setChatMessages(prev => [...prev, msg]);
    };

    socket.on('receive_message', handleChatMessage);
    return () => {
      socket.off('receive_message', handleChatMessage);
      socket.emit('leave_game', { gameId: id });
      socket.emit('leave_room', { roomId: `game-${id}` });
    };
  }, [id, user, accessToken]);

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
    const socket = getSocket();
    socket?.emit('send_message', { roomId: `game-${id}`, content: chatInput });
    setChatInput('');
  };

  const handleKeyDown = useCallback((e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft') goToMove(Math.max(-1, currentMoveIndex - 1));
    else if (e.key === 'ArrowRight') goToMove(Math.min(moves.length - 1, currentMoveIndex + 1));
    else if (e.key === 'f') setBoardFlipped(f => !f);
  }, [goToMove, currentMoveIndex, moves.length]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  if (loading || !game) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="text-5xl animate-pulse">♔</div>
          <p className="text-muted">Loading game...</p>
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

  return (
    <div className="min-h-screen bg-charcoal flex flex-col">
      {/* Top bar */}
      <div className="bg-charcoal-900 border-b border-charcoal-700 px-4 py-2 flex items-center justify-between">
        <Link to="/dashboard" className="flex items-center gap-2 text-sm text-muted hover:text-cream transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back
        </Link>
        <div className="flex items-center gap-3 text-xs text-muted">
          <span className={`badge ${game.rated ? 'bg-gold/20 text-gold' : 'bg-charcoal-700 text-muted'}`}>
            {game.rated ? 'Rated' : 'Casual'}
          </span>
          <span>{game.timeControl}</span>
          {isSpectator && <span className="badge bg-charcoal-700">Spectating</span>}
        </div>
        <button onClick={() => setBoardFlipped(f => !f)} className="btn-ghost text-xs px-2 py-1">
          Flip Board (f)
        </button>
      </div>

      <div className="flex-1 flex flex-col xl:flex-row gap-4 p-4 max-w-[1400px] mx-auto w-full">
        {/* Board area */}
        <div className="flex-1 flex flex-col items-center">
          {/* Top player */}
          <div className="w-full max-w-[560px] flex items-center justify-between mb-2 px-1">
            <PlayerCard user={topPlayer} color={topColor} compact />
            {fen && <CapturedPieces fen={fen} color={topColor} />}
            <Clock
              timeMs={topColor === 'white' ? clock.white : clock.black}
              isActive={!gameOver && (topColor === 'white' ? isWhiteTurn : !isWhiteTurn)}
              color={topColor}
            />
          </div>

          {/* Chess board */}
          <div className="w-full max-w-[560px]">
            {fen && (
              <ChessBoard
                fen={currentMoveIndex === moves.length - 1 ? fen : undefined}
                orientation={orientation}
                interactive={isMyTurn && isGameActive && !isSpectator}
                onMove={handleMove}
                lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
                theme={localStorage.getItem('chess-theme') || 'classic'}
              />
            )}
          </div>

          {/* Bottom player */}
          <div className="w-full max-w-[560px] flex items-center justify-between mt-2 px-1">
            <PlayerCard user={bottomPlayer} color={bottomColor} compact />
            {fen && <CapturedPieces fen={fen} color={bottomColor} />}
            <Clock
              timeMs={bottomColor === 'white' ? clock.white : clock.black}
              isActive={!gameOver && (bottomColor === 'white' ? isWhiteTurn : !isWhiteTurn)}
              color={bottomColor}
            />
          </div>
        </div>

        {/* Side panel */}
        <div className="xl:w-80 flex flex-col gap-4">
          {/* Game over overlay */}
          <AnimatePresence>
            {gameOver && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="card p-6 text-center border-gold/40"
              >
                <div className="text-4xl mb-2">
                  {gameOver.result === playerColor ? '🏆' : gameOver.result === 'draw' ? '🤝' : '💀'}
                </div>
                <h3 className="font-display text-xl font-bold">
                  {gameOver.result === 'draw' ? 'Draw!' : gameOver.result === playerColor ? 'You Win!' : 'You Lose!'}
                </h3>
                <p className="text-muted text-sm capitalize mt-1">{gameOver.reason}</p>
                {gameOver.eloChanges && (
                  <p className={`font-semibold mt-2 ${
                    (playerColor === 'white' ? gameOver.eloChanges.whiteChange : gameOver.eloChanges.blackChange) >= 0
                      ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {(playerColor === 'white' ? gameOver.eloChanges.whiteChange : gameOver.eloChanges.blackChange) >= 0 ? '+' : ''}
                    {playerColor === 'white' ? gameOver.eloChanges.whiteChange : gameOver.eloChanges.blackChange} rating
                  </p>
                )}
                <div className="flex gap-2 mt-4">
                  <Link to={`/analysis/${id}`} className="btn-primary flex-1 text-sm py-2">Analysis</Link>
                  <Link to="/play" className="btn-secondary flex-1 text-sm py-2">New Game</Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Draw offer */}
          <AnimatePresence>
            {drawOffer && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="card p-4 border-yellow-500/40 bg-yellow-500/5"
              >
                <p className="text-sm font-medium mb-3">🤝 Opponent offers a draw</p>
                <div className="flex gap-2">
                  <button onClick={acceptDraw} className="btn-primary flex-1 py-2 text-sm">Accept</button>
                  <button onClick={declineDraw} className="btn-secondary flex-1 py-2 text-sm">Decline</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Move list */}
          <div className="card flex-1 flex flex-col min-h-48">
            <div className="px-4 py-3 border-b border-charcoal-700 flex items-center justify-between">
              <h3 className="font-semibold text-sm">Moves</h3>
              <div className="flex gap-1">
                {[
                  { icon: '⏮', action: () => goToMove(-1) },
                  { icon: '◀', action: () => goToMove(Math.max(-1, currentMoveIndex - 1)) },
                  { icon: '▶', action: () => goToMove(Math.min(moves.length - 1, currentMoveIndex + 1)) },
                  { icon: '⏭', action: () => goToMove(moves.length - 1) },
                ].map(({ icon, action }) => (
                  <button key={icon} onClick={action} className="btn-ghost px-2 py-1 text-xs">{icon}</button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-hidden p-3">
              <MoveList
                moves={moves}
                currentIndex={currentMoveIndex}
                onMoveClick={goToMove}
                className="h-full"
              />
            </div>
          </div>

          {/* Game controls */}
          {isGameActive && !isSpectator && (
            <div className="flex gap-2">
              <button onClick={offerDraw} className="btn-secondary flex-1 text-sm py-2">½ Draw</button>
              <button onClick={() => setShowResignModal(true)} className="btn-secondary flex-1 text-sm py-2 text-red-400 hover:bg-red-500/10">Resign</button>
            </div>
          )}

          {/* Chat */}
          <div className="card flex flex-col h-48">
            <div className="px-3 py-2 border-b border-charcoal-700">
              <h3 className="font-semibold text-xs text-muted uppercase tracking-wide">Game Chat</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {chatMessages.map(msg => (
                <div key={msg.id} className="text-xs">
                  <span className={`font-medium ${msg.sender?.id === user?.id ? 'text-gold' : 'text-cream'}`}>
                    {msg.sender?.username}:
                  </span>{' '}
                  <span className="text-cream/80">{msg.content}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div className="p-2 border-t border-charcoal-700">
              <div className="flex gap-2">
                <input
                  type="text"
                  className="input text-xs py-1.5 flex-1"
                  placeholder="Type a message..."
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && sendChat()}
                  maxLength={200}
                />
                <button onClick={sendChat} className="btn-primary px-3 py-1.5 text-xs">Send</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Resign confirmation modal */}
      <AnimatePresence>
        {showResignModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
            onClick={() => setShowResignModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="card p-6 max-w-sm w-full"
              onClick={e => e.stopPropagation()}
            >
              <h3 className="font-display text-xl font-bold mb-2">Resign?</h3>
              <p className="text-muted text-sm mb-4">Are you sure you want to resign this game?</p>
              <div className="flex gap-3">
                <button
                  onClick={() => { resign(); setShowResignModal(false); }}
                  className="btn-secondary flex-1 text-red-400 hover:bg-red-500/10"
                >
                  Resign
                </button>
                <button onClick={() => setShowResignModal(false)} className="btn-primary flex-1">Cancel</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

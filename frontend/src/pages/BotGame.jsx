import { useState, useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Chess } from 'chess.js';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import ChessBoard from '../components/chess/ChessBoard.jsx';
import MoveList from '../components/chess/MoveList.jsx';
import Clock from '../components/chess/Clock.jsx';
import CapturedPieces from '../components/chess/CapturedPieces.jsx';
import { getBestMove } from '../utils/chessAI.js';
import { useSound } from '../hooks/useSound.js';
import { useAuthStore } from '../store/authStore.js';

const LEVEL_NAMES = {
  1: 'Beginner', 2: 'Easy', 3: 'Intermediate',
  4: 'Advanced', 5: 'Expert', 6: 'Master',
};

function parseTimeControl(tc) {
  const [base, inc] = (tc || '10+0').split('+').map(Number);
  return { base: base * 60 * 1000, increment: (inc || 0) * 1000 };
}

export default function BotGame() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { play } = useSound();

  const rawColor = location.state?.playerColor || 'white';
  const level = location.state?.level || 3;
  const timeControl = location.state?.timeControl || '10+0';
  const playerColor = rawColor === 'random'
    ? (Math.random() < 0.5 ? 'white' : 'black')
    : rawColor;

  const [chess] = useState(() => new Chess());
  const [fen, setFen] = useState(chess.fen());
  const [moves, setMoves] = useState([]);
  const [currentMoveIndex, setCurrentMoveIndex] = useState(-1);
  const [gameOver, setGameOver] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [boardFlipped, setBoardFlipped] = useState(playerColor === 'black');
  const [showResignModal, setShowResignModal] = useState(false);
  const [drawOffer, setDrawOffer] = useState(false);

  const { base, increment } = parseTimeControl(timeControl);
  const [whiteClock, setWhiteClock] = useState(base);
  const [blackClock, setBlackClock] = useState(base);
  const clockRef = useRef({ white: base, black: base, lastTick: Date.now() });
  const clockInterval = useRef(null);
  const moveStartTime = useRef(Date.now());

  // Clock tick
  useEffect(() => {
    if (gameOver) { clearInterval(clockInterval.current); return; }

    clockInterval.current = setInterval(() => {
      const now = Date.now();
      const elapsed = now - clockRef.current.lastTick;
      clockRef.current.lastTick = now;

      const turn = chess.turn();
      if (turn === 'w') {
        clockRef.current.white = Math.max(0, clockRef.current.white - elapsed);
        setWhiteClock(clockRef.current.white);
        if (clockRef.current.white === 0) handleTimeout('white');
      } else {
        clockRef.current.black = Math.max(0, clockRef.current.black - elapsed);
        setBlackClock(clockRef.current.black);
        if (clockRef.current.black === 0) handleTimeout('black');
      }
    }, 100);

    return () => clearInterval(clockInterval.current);
  }, [fen, gameOver]);

  const handleTimeout = (color) => {
    clearInterval(clockInterval.current);
    const winner = color === 'white' ? 'black' : 'white';
    setGameOver({ result: winner, reason: 'timeout' });
    play('gameEnd');
  };

  const endGame = useCallback((result, reason) => {
    clearInterval(clockInterval.current);
    setGameOver({ result, reason });
    play('gameEnd');
  }, [play]);

  const makeBotMove = useCallback(() => {
    if (chess.isGameOver()) return;
    setThinking(true);

    // Use setTimeout so UI updates before heavy computation
    setTimeout(() => {
      const positionFen = chess.fen();
      const bestMove = getBestMove(positionFen, level);
      if (!bestMove) {
        console.warn('Bot: getBestMove returned no move for', positionFen);
        toast.error('Bot could not find a move');
        setThinking(false);
        return;
      }

      const result = chess.move(bestMove);
      if (!result) {
        console.warn('Bot: getBestMove returned illegal move', bestMove, 'for', positionFen);
        toast.error('Bot returned an illegal move');
        setThinking(false);
        return;
      }

      // Add increment
      if (chess.turn() === 'w') {
        clockRef.current.black += increment;
        setBlackClock(clockRef.current.black);
      } else {
        clockRef.current.white += increment;
        setWhiteClock(clockRef.current.white);
      }

      const newFen = chess.fen();
      const allMoves = chess.history({ verbose: true });
      setFen(newFen);
      setMoves(allMoves);
      setCurrentMoveIndex(allMoves.length - 1);

      if (result.captured) play('capture');
      else play('move');
      if (chess.inCheck()) play('check');

      if (chess.isGameOver()) {
        if (chess.isCheckmate()) {
          endGame(chess.turn() === 'w' ? 'black' : 'white', 'checkmate');
        } else {
          endGame('draw', chess.isStalemate() ? 'stalemate' : 'draw');
        }
      }

      setThinking(false);
      moveStartTime.current = Date.now();
    }, level >= 4 ? 600 : 300);
  }, [chess, level, increment, play, endGame]);

  // Bot moves when it's the bot's turn
  useEffect(() => {
    if (gameOver || thinking) return;
    const botColor = playerColor === 'white' ? 'b' : 'w';
    if (chess.turn() === botColor) {
      const delay = setTimeout(makeBotMove, 300);
      return () => clearTimeout(delay);
    }
  }, [fen, gameOver]);

  const handlePlayerMove = useCallback((san) => {
    if (gameOver || thinking) return;
    const playerTurn = playerColor === 'white' ? 'w' : 'b';
    if (chess.turn() !== playerTurn) return;

    const result = chess.move(san);
    if (!result) return;

    // Add increment for player
    if (playerColor === 'white') {
      clockRef.current.white += increment;
      setWhiteClock(clockRef.current.white);
    } else {
      clockRef.current.black += increment;
      setBlackClock(clockRef.current.black);
    }

    const newFen = chess.fen();
    const allMoves = chess.history({ verbose: true });
    setFen(newFen);
    setMoves(allMoves);
    setCurrentMoveIndex(allMoves.length - 1);

    if (result.captured) play('capture');
    else if (result.flags.includes('k') || result.flags.includes('q')) play('castle');
    else play('move');

    if (chess.inCheck()) play('check');

    if (chess.isGameOver()) {
      if (chess.isCheckmate()) {
        endGame(chess.turn() === 'w' ? 'black' : 'white', 'checkmate');
      } else {
        endGame('draw', chess.isStalemate() ? 'stalemate' : 'draw');
      }
    }
  }, [chess, playerColor, gameOver, thinking, increment, play, endGame]);

  const handleResign = () => {
    endGame(playerColor === 'white' ? 'black' : 'white', 'resignation');
    setShowResignModal(false);
  };

  const handleNewGame = () => navigate('/play');

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'f') setBoardFlipped(f => !f);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const isPlayerTurn = !gameOver && !thinking && chess.turn() === (playerColor === 'white' ? 'w' : 'b');

  const lastMove = moves.length > 0 ? moves[moves.length - 1] : null;
  const orientation = boardFlipped ? (playerColor === 'white' ? 'black' : 'white') : playerColor;

  const topColor = orientation === 'white' ? 'black' : 'white';
  const bottomColor = orientation === 'white' ? 'white' : 'black';
  const topClock = topColor === 'white' ? whiteClock : blackClock;
  const bottomClock = bottomColor === 'white' ? whiteClock : blackClock;
  const isTopTurn = !gameOver && chess.turn() === (topColor === 'white' ? 'w' : 'b');
  const isBottomTurn = !gameOver && chess.turn() === (bottomColor === 'white' ? 'w' : 'b');

  return (
    <div className="min-h-screen bg-charcoal flex flex-col">
      {/* Top bar */}
      <div className="bg-charcoal-900 border-b border-charcoal-700 px-4 py-2 flex items-center justify-between">
        <Link to="/play" className="flex items-center gap-2 text-sm text-muted hover:text-cream transition-colors">
          ← Back
        </Link>
        <div className="flex items-center gap-3 text-xs">
          <span className="badge bg-charcoal-700">🤖 vs Computer</span>
          <span className="badge bg-gold/20 text-gold">{LEVEL_NAMES[level]}</span>
          <span className="text-muted">{timeControl}</span>
        </div>
        <button onClick={() => setBoardFlipped(f => !f)} className="btn-ghost text-xs px-2 py-1">Flip (f)</button>
      </div>

      <div className="flex-1 flex flex-col xl:flex-row gap-4 p-4 max-w-[1400px] mx-auto w-full">
        {/* Board area */}
        <div className="flex-1 flex flex-col items-center">
          {/* Top player (Bot) */}
          <div className="w-full max-w-[560px] flex items-center justify-between mb-2 px-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-charcoal-700 border border-charcoal-500 flex items-center justify-center text-lg">
                🤖
              </div>
              <div>
                <p className="text-sm font-medium">Stockfish {LEVEL_NAMES[level]}</p>
                {thinking && topColor !== playerColor && (
                  <p className="text-xs text-gold animate-pulse">Thinking...</p>
                )}
              </div>
            </div>
            {fen && <CapturedPieces fen={fen} color={topColor} />}
            <Clock timeMs={topClock} isActive={isTopTurn} color={topColor} />
          </div>

          {/* Board */}
          <div className="w-full max-w-[560px]">
            <ChessBoard
              fen={fen}
              orientation={orientation}
              interactive={isPlayerTurn}
              onMove={handlePlayerMove}
              lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
              theme={localStorage.getItem('chess-theme') || 'classic'}
            />
          </div>

          {/* Bottom player (You) */}
          <div className="w-full max-w-[560px] flex items-center justify-between mt-2 px-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gold/20 border border-gold/40 flex items-center justify-center text-sm font-bold text-gold">
                {user?.username?.[0]?.toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-medium">{user?.username} <span className="text-xs text-muted">(You)</span></p>
                {isPlayerTurn && <p className="text-xs text-green-400">Your turn</p>}
              </div>
            </div>
            {fen && <CapturedPieces fen={fen} color={bottomColor} />}
            <Clock timeMs={bottomClock} isActive={isBottomTurn} color={bottomColor} />
          </div>
        </div>

        {/* Side panel */}
        <div className="xl:w-72 flex flex-col gap-4">
          {/* Game over */}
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
                  {gameOver.result === 'draw' ? 'Draw!'
                    : gameOver.result === playerColor ? 'You Win!'
                    : 'Computer Wins!'}
                </h3>
                <p className="text-muted text-sm capitalize mt-1">{gameOver.reason}</p>
                <div className="flex gap-2 mt-4">
                  <button onClick={handleNewGame} className="btn-primary flex-1 text-sm py-2">New Game</button>
                  <button onClick={() => {
                    chess.reset();
                    setFen(chess.fen());
                    setMoves([]);
                    setCurrentMoveIndex(-1);
                    setGameOver(null);
                    clockRef.current = { white: base, black: base, lastTick: Date.now() };
                    setWhiteClock(base);
                    setBlackClock(base);
                  }} className="btn-secondary flex-1 text-sm py-2">Rematch</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Move list */}
          <div className="card flex-1 flex flex-col min-h-48">
            <div className="px-4 py-3 border-b border-charcoal-700">
              <h3 className="font-semibold text-sm">Moves</h3>
            </div>
            <div className="flex-1 overflow-hidden p-3">
              <MoveList
                moves={moves}
                currentIndex={currentMoveIndex}
                onMoveClick={() => {}}
                className="h-full"
              />
            </div>
          </div>

          {/* Controls */}
          {!gameOver && (
            <div className="flex gap-2">
              <button
                onClick={() => setDrawOffer(true)}
                className="btn-secondary flex-1 text-sm py-2"
              >
                ½ Offer Draw
              </button>
              <button
                onClick={() => setShowResignModal(true)}
                className="btn-secondary flex-1 text-sm py-2 text-red-400 hover:bg-red-500/10"
              >
                Resign
              </button>
            </div>
          )}

          {drawOffer && !gameOver && (
            <div className="card p-4 bg-yellow-500/5 border-yellow-500/30">
              <p className="text-sm mb-3">🤝 Bot accepts the draw!</p>
              <button onClick={() => endGame('draw', 'agreement')} className="btn-primary w-full text-sm">Accept Draw</button>
            </div>
          )}

          {/* Tips */}
          {!gameOver && (
            <div className="card p-4 text-xs text-muted space-y-1">
              <p className="font-medium text-cream/60">Tips</p>
              <p>• Press <kbd className="bg-charcoal-700 px-1 rounded">f</kbd> to flip the board</p>
              <p>• Drag pieces or click to move</p>
              <p>• Level: <span className="text-gold">{LEVEL_NAMES[level]}</span></p>
            </div>
          )}
        </div>
      </div>

      {/* Resign modal */}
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
              className="card p-6 max-w-sm w-full"
              onClick={e => e.stopPropagation()}
            >
              <h3 className="font-display text-xl font-bold mb-2">Resign?</h3>
              <p className="text-muted text-sm mb-4">Give up this game against the computer?</p>
              <div className="flex gap-3">
                <button onClick={handleResign} className="btn-secondary flex-1 text-red-400">Resign</button>
                <button onClick={() => setShowResignModal(false)} className="btn-primary flex-1">Continue</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

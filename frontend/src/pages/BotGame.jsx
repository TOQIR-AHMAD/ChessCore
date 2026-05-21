import { useState, useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Chess } from 'chess.js';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import ChessBoard from '../components/chess/ChessBoard.jsx';
import MoveList from '../components/chess/MoveList.jsx';
import Clock from '../components/chess/Clock.jsx';
import CapturedPieces from '../components/chess/CapturedPieces.jsx';
import { getBestMove } from '../utils/chessAI.js';
import { useSound } from '../hooks/useSound.js';
import { useAuthStore } from '../store/authStore.js';
import api from '../services/api.js';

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

  const rawColor   = location.state?.playerColor || 'white';
  const level      = location.state?.level || 3;
  const timeControl = location.state?.timeControl || '10+0';
  const playerColor = rawColor === 'random'
    ? (Math.random() < 0.5 ? 'white' : 'black')
    : rawColor;

  const [chess]                    = useState(() => new Chess());
  const [fen, setFen]              = useState(chess.fen());
  const [moves, setMoves]          = useState([]);          // verbose move history
  const [currentMoveIndex, setCurrentMoveIndex] = useState(-1);
  const [gameOver, setGameOver]    = useState(null);
  const [thinking, setThinking]    = useState(false);
  const [boardFlipped, setBoardFlipped] = useState(playerColor === 'black');
  const [showResignModal, setShowResignModal] = useState(false);
  const [drawOffer, setDrawOffer]  = useState(false);
  const [savedGameId, setSavedGameId] = useState(null);
  const [savingGame, setSavingGame]   = useState(false);

  const { base, increment } = parseTimeControl(timeControl);
  const [whiteClock, setWhiteClock] = useState(base);
  const [blackClock, setBlackClock] = useState(base);
  const clockRef      = useRef({ white: base, black: base, lastTick: Date.now() });
  const clockInterval = useRef(null);
  const moveStartTime = useRef(Date.now());
  const fenHistory    = useRef([chess.fen()]);
  const moveTimes     = useRef([]);

  // ── Clock ──────────────────────────────────────────────────────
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

  // ── Save bot game to backend so it shows up in history + analysis ──
  const saveGame = useCallback(async (result, reason) => {
    if (savingGame || savedGameId) return;
    setSavingGame(true);
    try {
      const movesPayload = moves.map((m, i) => ({
        san: m.san,
        uci: (m.from || '') + (m.to || '') + (m.promotion || ''),
        fen: fenHistory.current[i + 1] || '',
        timeTaken: moveTimes.current[i] ?? null,
      }));
      const { data } = await api.post('/games/bot', {
        pgn: chess.pgn(),
        moves: movesPayload,
        result,
        resultReason: reason,
        timeControl,
        playerColor,
        level,
      });
      setSavedGameId(data.gameId);
    } catch (err) {
      console.warn('Failed to save bot game:', err?.response?.data || err.message);
      // Don't show a toast — non-critical, just means the analyze button won't appear.
    } finally {
      setSavingGame(false);
    }
  }, [chess, moves, savingGame, savedGameId, timeControl, playerColor, level]);

  const triggerGameOver = useCallback((result, reason) => {
    clearInterval(clockInterval.current);
    setGameOver({ result, reason });
    play('gameEnd');
    saveGame(result, reason);
  }, [play, saveGame]);

  const handleTimeout = (color) => {
    triggerGameOver(color === 'white' ? 'black' : 'white', 'timeout');
  };

  // ── Bot move ───────────────────────────────────────────────────
  const makeBotMove = useCallback(() => {
    if (chess.isGameOver()) return;
    setThinking(true);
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
        console.warn('Bot: illegal move', bestMove, 'for', positionFen);
        toast.error('Bot returned an illegal move');
        setThinking(false);
        return;
      }

      if (chess.turn() === 'w') {
        clockRef.current.black += increment;
        setBlackClock(clockRef.current.black);
      } else {
        clockRef.current.white += increment;
        setWhiteClock(clockRef.current.white);
      }

      const allMoves = chess.history({ verbose: true });
      fenHistory.current.push(chess.fen());
      moveTimes.current.push((Date.now() - moveStartTime.current) / 1000);
      moveStartTime.current = Date.now();

      setFen(chess.fen());
      setMoves(allMoves);
      setCurrentMoveIndex(allMoves.length - 1);

      if (result.captured) play('capture'); else play('move');
      if (chess.inCheck()) play('check');

      if (chess.isGameOver()) {
        if (chess.isCheckmate()) triggerGameOver(chess.turn() === 'w' ? 'black' : 'white', 'checkmate');
        else triggerGameOver('draw', chess.isStalemate() ? 'stalemate' : 'draw');
      }
      setThinking(false);
    }, level >= 4 ? 600 : 300);
  }, [chess, level, increment, play, triggerGameOver]);

  useEffect(() => {
    if (gameOver || thinking) return;
    const botColor = playerColor === 'white' ? 'b' : 'w';
    if (chess.turn() === botColor) {
      const delay = setTimeout(makeBotMove, 250);
      return () => clearTimeout(delay);
    }
  }, [fen, gameOver, thinking, chess, playerColor, makeBotMove]);

  // ── Player move ────────────────────────────────────────────────
  const handlePlayerMove = useCallback((san) => {
    if (gameOver || thinking) return;
    const playerTurn = playerColor === 'white' ? 'w' : 'b';
    if (chess.turn() !== playerTurn) return;

    const result = chess.move(san);
    if (!result) return;

    if (playerColor === 'white') {
      clockRef.current.white += increment;
      setWhiteClock(clockRef.current.white);
    } else {
      clockRef.current.black += increment;
      setBlackClock(clockRef.current.black);
    }

    const allMoves = chess.history({ verbose: true });
    fenHistory.current.push(chess.fen());
    moveTimes.current.push((Date.now() - moveStartTime.current) / 1000);
    moveStartTime.current = Date.now();

    setFen(chess.fen());
    setMoves(allMoves);
    setCurrentMoveIndex(allMoves.length - 1);

    if (result.captured) play('capture');
    else if (result.flags.includes('k') || result.flags.includes('q')) play('castle');
    else play('move');
    if (chess.inCheck()) play('check');

    if (chess.isGameOver()) {
      if (chess.isCheckmate()) triggerGameOver(chess.turn() === 'w' ? 'black' : 'white', 'checkmate');
      else triggerGameOver('draw', chess.isStalemate() ? 'stalemate' : 'draw');
    }
  }, [chess, playerColor, gameOver, thinking, increment, play, triggerGameOver]);

  const handleResign = () => {
    triggerGameOver(playerColor === 'white' ? 'black' : 'white', 'resignation');
    setShowResignModal(false);
  };

  const handleRematch = () => {
    chess.reset();
    fenHistory.current = [chess.fen()];
    moveTimes.current = [];
    setFen(chess.fen());
    setMoves([]);
    setCurrentMoveIndex(-1);
    setGameOver(null);
    setSavedGameId(null);
    clockRef.current = { white: base, black: base, lastTick: Date.now() };
    setWhiteClock(base);
    setBlackClock(base);
  };

  // Keyboard
  useEffect(() => {
    const h = (e) => { if (e.key === 'f') setBoardFlipped((v) => !v); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const isPlayerTurn = !gameOver && !thinking && chess.turn() === (playerColor === 'white' ? 'w' : 'b');
  const lastMove = moves.length > 0 ? moves[moves.length - 1] : null;
  const orientation = boardFlipped ? (playerColor === 'white' ? 'black' : 'white') : playerColor;
  const topColor    = orientation === 'white' ? 'black' : 'white';
  const bottomColor = orientation === 'white' ? 'white' : 'black';
  const topClock    = topColor === 'white' ? whiteClock : blackClock;
  const bottomClock = bottomColor === 'white' ? whiteClock : blackClock;
  const isTopTurn    = !gameOver && chess.turn() === (topColor === 'white' ? 'w' : 'b');
  const isBottomTurn = !gameOver && chess.turn() === (bottomColor === 'white' ? 'w' : 'b');

  return (
    // h-screen (not min-h-screen) so children can size relative to the viewport
    // and the side panel can constrain the move list inside a scrolling region.
    <div className="h-screen flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--cc-bg)', color: 'var(--cc-ink)' }}>
      {/* Top bar */}
      <header className="shrink-0 border-b flex items-center justify-between px-4 py-2.5" style={{ borderColor: 'var(--cc-border)', backgroundColor: 'var(--cc-surface)' }}>
        <Link to="/play" className="btn-ghost text-sm">← Back</Link>
        <div className="flex items-center gap-2 text-xs">
          <span className="badge" style={{ backgroundColor: '#3a3633', color: 'var(--cc-ink)' }}>vs Computer</span>
          <span className="badge" style={{ backgroundColor: 'rgba(129,182,76,0.15)', color: 'var(--cc-accent)' }}>{LEVEL_NAMES[level]}</span>
          <span style={{ color: 'var(--cc-mute)' }}>{timeControl}</span>
        </div>
        <button onClick={() => setBoardFlipped((v) => !v)} className="btn-ghost text-xs">Flip (F)</button>
      </header>

      <div className="flex-1 min-h-0 mx-auto w-full px-4 py-4" style={{ maxWidth: 1280 }}>
        <div className="grid h-full gap-4" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px' }}>

          {/* ── Board column ── */}
          <section className="flex flex-col items-center min-h-0">
            {/* Top player */}
            <div className="w-full max-w-[640px] flex items-center justify-between mb-1.5 px-1">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-sm flex items-center justify-center text-lg" style={{ backgroundColor: '#3a3633' }}>🤖</div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">Stockfish {LEVEL_NAMES[level]}</p>
                  {thinking && topColor !== playerColor && (
                    <p className="text-xs animate-pulse" style={{ color: 'var(--cc-accent)' }}>Thinking…</p>
                  )}
                </div>
                {fen && <CapturedPieces fen={fen} color={topColor} />}
              </div>
              <Clock timeMs={topClock} isActive={isTopTurn} color={topColor} />
            </div>

            {/* Board */}
            <div className="w-full max-w-[640px] rounded-md overflow-hidden ring-1 ring-black/40 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
              <ChessBoard
                fen={fen}
                orientation={orientation}
                interactive={isPlayerTurn}
                onMove={handlePlayerMove}
                lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
                theme="classic"
              />
            </div>

            {/* Bottom player */}
            <div className="w-full max-w-[640px] flex items-center justify-between mt-1.5 px-1">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-sm overflow-hidden flex items-center justify-center text-xs font-bold" style={{ backgroundColor: '#3a3633' }}>
                  {user?.avatar
                    ? <img src={user.avatar} alt="" className="w-full h-full object-cover" />
                    : user?.username?.[0]?.toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{user?.username} <span className="text-xs" style={{ color: 'var(--cc-mute)' }}>(You)</span></p>
                  {isPlayerTurn && <p className="text-xs" style={{ color: 'var(--cc-accent)' }}>Your turn</p>}
                </div>
                {fen && <CapturedPieces fen={fen} color={bottomColor} />}
              </div>
              <Clock timeMs={bottomClock} isActive={isBottomTurn} color={bottomColor} />
            </div>
          </section>

          {/* ── Side panel ── */}
          <aside className="flex flex-col gap-3 min-h-0 overflow-hidden">
            {/* Game over card */}
            <AnimatePresence>
              {gameOver && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
                  className="rounded-md overflow-hidden shrink-0"
                  style={{ backgroundColor: 'var(--cc-surface)', border: '1px solid var(--cc-border)' }}
                >
                  <div className="px-4 pt-4 pb-3 text-center" style={{ background: 'linear-gradient(180deg, rgba(129,182,76,0.15), transparent)' }}>
                    <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cc-mute)' }}>Game Over</p>
                    <h2 className="mt-1 text-xl font-bold">
                      {gameOver.result === 'draw' ? 'Draw' : gameOver.result === playerColor ? 'You Won' : 'Computer Won'}
                    </h2>
                    <p className="text-xs capitalize" style={{ color: 'var(--cc-mute)' }}>by {gameOver.reason}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 p-3">
                    <button onClick={handleRematch} className="btn-secondary py-1.5 text-xs">Rematch</button>
                    <Link to="/play" className="btn-secondary py-1.5 text-xs text-center">New Game</Link>
                    {savedGameId ? (
                      <Link to={`/analysis/${savedGameId}`} className="btn-primary py-1.5 text-xs text-center">Analyze</Link>
                    ) : (
                      <button disabled className="btn-secondary py-1.5 text-xs opacity-60">
                        {savingGame ? 'Saving…' : 'Analyze'}
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Move list — flex-1 + min-h-0 + overflow so it scrolls inside the panel */}
            <div
              className="rounded-md flex flex-col flex-1 min-h-0 overflow-hidden"
              style={{ backgroundColor: 'var(--cc-surface)', border: '1px solid var(--cc-border)' }}
            >
              <div className="shrink-0 px-3 py-2 border-b flex items-center justify-between" style={{ borderColor: 'var(--cc-border)' }}>
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cc-mute)' }}>Moves</span>
                <span className="text-xs tabnum" style={{ color: 'var(--cc-mute)' }}>{Math.ceil(moves.length / 2)}</span>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden p-1.5">
                <MoveList moves={moves} currentIndex={currentMoveIndex} onMoveClick={() => {}} className="h-full" />
              </div>
            </div>

            {/* Action row */}
            {!gameOver && (
              <div className="grid grid-cols-2 gap-2 shrink-0">
                <button onClick={() => setDrawOffer(true)} className="btn-secondary py-2 text-xs">½ Offer Draw</button>
                <button onClick={() => setShowResignModal(true)} className="btn-danger py-2 text-xs">Resign</button>
              </div>
            )}

            {drawOffer && !gameOver && (
              <div className="rounded-md p-3 shrink-0" style={{ backgroundColor: 'rgba(247,194,69,0.12)', border: '1px solid rgba(247,194,69,0.3)' }}>
                <p className="text-xs mb-2">The bot accepts your draw offer.</p>
                <button onClick={() => triggerGameOver('draw', 'agreement')} className="btn-primary w-full text-xs">Accept Draw</button>
              </div>
            )}
          </aside>
        </div>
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
              initial={{ scale: 0.95 }} animate={{ scale: 1 }}
              className="card w-full max-w-sm p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-bold">Resign this game?</h3>
              <p className="mt-1 text-sm" style={{ color: 'var(--cc-mute)' }}>The computer will be declared the winner.</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button onClick={() => setShowResignModal(false)} className="btn-secondary py-2 text-sm">Keep playing</button>
                <button onClick={handleResign} className="btn-danger py-2 text-sm">Resign</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

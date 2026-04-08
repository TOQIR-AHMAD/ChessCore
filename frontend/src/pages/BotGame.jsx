import { useState, useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Chess } from 'chess.js';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import ChessBoard from '../components/chess/ChessBoard.jsx';
import MoveList from '../components/chess/MoveList.jsx';
import Clock from '../components/chess/Clock.jsx';
import CapturedPieces from '../components/chess/CapturedPieces.jsx';
import { useSound } from '../hooks/useSound.js';
import { useAuthStore } from '../store/authStore.js';
import api from '../services/api.js';

const LEVEL_NAMES = {
  1: 'Beginner', 2: 'Easy', 3: 'Intermediate',
  4: 'Advanced', 5: 'Expert', 6: 'Master',
};
const LEVEL_RATINGS = { 1: '400', 2: '700', 3: '1000', 4: '1400', 5: '1800', 6: '2200+' };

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

  // Web Worker for bot AI — no main-thread blocking
  const workerRef = useRef(null);
  useEffect(() => {
    workerRef.current = new Worker(
      new URL('../utils/chessAI.worker.js', import.meta.url),
      { type: 'module' }
    );
    return () => workerRef.current?.terminate();
  }, []);

  const [chess]            = useState(() => new Chess());
  const [fen, setFen]      = useState(chess.fen());
  const [moves, setMoves]  = useState([]);
  const [currentMoveIndex, setCurrentMoveIndex] = useState(-1);
  const [gameOver, setGameOver]   = useState(null);
  const [thinking, setThinking]   = useState(false);
  const [boardFlipped, setBoardFlipped] = useState(playerColor === 'black');
  const [showResignModal, setShowResignModal]   = useState(false);
  const [showLeaveModal, setShowLeaveModal]     = useState(false);
  const [drawOffer, setDrawOffer]  = useState(false);
  const [savedGameId, setSavedGameId] = useState(null);
  const [savingGame, setSavingGame]   = useState(false);

  const { base, increment } = parseTimeControl(timeControl);
  const [whiteClock, setWhiteClock] = useState(base);
  const [blackClock, setBlackClock] = useState(base);
  const clockRef      = useRef({ white: base, black: base, lastTick: Date.now() });
  const clockInterval = useRef(null);

  // ----- clock -----
  useEffect(() => {
    if (gameOver) { clearInterval(clockInterval.current); return; }

    clockInterval.current = setInterval(() => {
      const now     = Date.now();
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
    triggerGameOver(winner, 'timeout');
  };

  const triggerGameOver = useCallback((result, reason) => {
    clearInterval(clockInterval.current);
    setGameOver({ result, reason });
    play('gameEnd');
    if (result === 'draw') toast('Game drawn');
    else if (result === playerColor) toast.success(`You won by ${reason}`);
    else toast.error(`You lost by ${reason}`);
  }, [play, playerColor]);

  // ----- Save game to backend for analysis -----
  const saveGame = useCallback(async (chessInstance, result, reason) => {
    if (savingGame || savedGameId) return;
    setSavingGame(true);
    try {
      const history = chessInstance.history({ verbose: true });
      const fenHistory = [];
      const tempChess = new Chess();
      for (const m of history) {
        tempChess.move(m.san);
        fenHistory.push(tempChess.fen());
      }

      const movesPayload = history.map((m, i) => ({
        san: m.san,
        uci: m.from + m.to + (m.promotion || ''),
        fen: fenHistory[i],
      }));

      const { data } = await api.post('/games/bot', {
        pgn: chessInstance.pgn(),
        moves: movesPayload,
        result,
        resultReason: reason,
        timeControl,
        playerColor,
        level,
      });
      setSavedGameId(data.gameId);
    } catch {
      // non-critical — analysis button just won't appear
    } finally {
      setSavingGame(false);
    }
  }, [savingGame, savedGameId, timeControl, playerColor, level]);

  // ----- Bot move via Web Worker -----
  const makeBotMove = useCallback(() => {
    if (chess.isGameOver()) return;
    setThinking(true);

    const worker = workerRef.current;
    const currentFen = chess.fen();

    // Add a small delay on higher levels to feel more natural
    const thinkDelay = level >= 5 ? 400 : level >= 4 ? 250 : 150;

    const handler = (e) => {
      worker.removeEventListener('message', handler);
      const bestMove = e.data.move;
      if (!bestMove) { setThinking(false); return; }

      const result = chess.move(bestMove);
      if (!result) { setThinking(false); return; }

      if (chess.turn() === 'w') {
        clockRef.current.black += increment;
        setBlackClock(clockRef.current.black);
      } else {
        clockRef.current.white += increment;
        setWhiteClock(clockRef.current.white);
      }

      const allMoves = chess.history({ verbose: true });
      setFen(chess.fen());
      setMoves(allMoves);
      setCurrentMoveIndex(allMoves.length - 1);

      if (result.captured) play('capture');
      else play('move');
      if (chess.inCheck()) play('check');

      if (chess.isGameOver()) {
        const r = chess.isCheckmate()
          ? (chess.turn() === 'w' ? 'black' : 'white')
          : 'draw';
        const reason = chess.isCheckmate() ? 'checkmate'
          : chess.isStalemate() ? 'stalemate' : 'draw';
        triggerGameOver(r, reason);
        saveGame(chess, r, reason);
      }

      setThinking(false);
    };

    worker.addEventListener('message', handler);
    setTimeout(() => worker.postMessage({ fen: currentFen, level }), thinkDelay);
  }, [chess, level, increment, play, triggerGameOver, saveGame]);

  // Trigger bot move when it's the bot's turn
  useEffect(() => {
    if (gameOver || thinking) return;
    const botColor = playerColor === 'white' ? 'b' : 'w';
    if (chess.turn() === botColor) {
      const t = setTimeout(makeBotMove, 200);
      return () => clearTimeout(t);
    }
  }, [fen, gameOver, thinking, chess, playerColor, makeBotMove]);

  // ----- Player move -----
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
    setFen(chess.fen());
    setMoves(allMoves);
    setCurrentMoveIndex(allMoves.length - 1);

    if (result.captured) play('capture');
    else if (result.flags.includes('k') || result.flags.includes('q')) play('castle');
    else play('move');
    if (chess.inCheck()) play('check');

    if (chess.isGameOver()) {
      const r = chess.isCheckmate()
        ? (chess.turn() === 'w' ? 'black' : 'white')
        : 'draw';
      const reason = chess.isCheckmate() ? 'checkmate'
        : chess.isStalemate() ? 'stalemate' : 'draw';
      triggerGameOver(r, reason);
      saveGame(chess, r, reason);
    }
  }, [chess, playerColor, gameOver, thinking, increment, play, triggerGameOver, saveGame]);

  const handleResign = () => {
    const loser = playerColor;
    const winner = playerColor === 'white' ? 'black' : 'white';
    triggerGameOver(winner, 'resignation');
    saveGame(chess, winner, 'resignation');
    setShowResignModal(false);
  };

  const handleNewGame = () => navigate('/play');

  const handleRematch = () => {
    chess.reset();
    setFen(chess.fen());
    setMoves([]);
    setCurrentMoveIndex(-1);
    setGameOver(null);
    setSavedGameId(null);
    setSavingGame(false);
    clockRef.current = { white: base, black: base, lastTick: Date.now() };
    setWhiteClock(base);
    setBlackClock(base);
  };

  const handleAnalyze = () => {
    if (savedGameId) {
      navigate(`/analysis/${savedGameId}`);
    }
  };

  // Keyboard shortcut (f = flip)
  useEffect(() => {
    const handler = (e) => { if (e.key === 'f') setBoardFlipped((v) => !v); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Prevent accidental navigation during game
  useEffect(() => {
    if (gameOver) return;
    const onBeforeUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
    const onPopState = () => { window.history.pushState(null, '', window.location.href); setShowLeaveModal(true); };
    window.history.pushState(null, '', window.location.href);
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('popstate', onPopState);
    };
  }, [gameOver]);

  const isPlayerTurn = !gameOver && !thinking && chess.turn() === (playerColor === 'white' ? 'w' : 'b');
  const lastMove     = moves.length > 0 ? moves[moves.length - 1] : null;
  const orientation  = boardFlipped ? (playerColor === 'white' ? 'black' : 'white') : playerColor;
  const topColor     = orientation === 'white' ? 'black' : 'white';
  const bottomColor  = orientation === 'white' ? 'white' : 'black';
  const topClock     = topColor === 'white' ? whiteClock : blackClock;
  const bottomClock  = bottomColor === 'white' ? whiteClock : blackClock;
  const isTopTurn    = !gameOver && chess.turn() === (topColor === 'white' ? 'w' : 'b');
  const isBottomTurn = !gameOver && chess.turn() === (bottomColor === 'white' ? 'w' : 'b');
  const isBotTop     = topColor !== playerColor;

  const handleLeaveAndResign = () => {
    if (!gameOver) {
      const winner = playerColor === 'white' ? 'black' : 'white';
      triggerGameOver(winner, 'resignation');
      saveGame(chess, winner, 'resignation');
    }
    setShowLeaveModal(false);
    navigate('/play');
  };

  const resultLabel = gameOver
    ? (gameOver.result === 'draw' ? 'Draw' : gameOver.result === playerColor ? 'You Win!' : 'Computer Wins!')
    : '';

  return (
    <div className="min-h-screen bg-charcoal flex flex-col">
      {/* Header */}
      <div className="bg-charcoal-900 border-b border-charcoal-700 px-3 py-3 sm:px-4 lg:px-6 flex items-center justify-between">
        <button type="button" onClick={() => { if (!gameOver) setShowLeaveModal(true); else navigate('/play'); }}
          className="flex items-center gap-2 text-sm text-muted hover:text-cream transition-colors">
          ← Back
        </button>
        <div className="flex items-center gap-3 text-xs">
          <span className="badge bg-charcoal-700">Bot Game</span>
          <span className="badge bg-gold/20 text-gold">{LEVEL_NAMES[level]}</span>
          <span className="text-muted">{timeControl}</span>
        </div>
        <button onClick={() => setBoardFlipped((v) => !v)} className="btn-ghost text-xs px-2 py-1">Flip (f)</button>
      </div>

      <div className="flex-1 flex w-full flex-col gap-4 px-3 py-4 xl:flex-row sm:px-4 lg:px-6">
        {/* Board area */}
        <div className="flex-1 flex flex-col items-center">
          {/* Top player */}
          <div className="mb-2 flex w-full max-w-[760px] items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${isBotTop ? 'bg-charcoal-700 border border-charcoal-500 text-cream' : 'bg-gold/20 border border-gold/40 text-gold'}`}>
                {isBotTop ? '🤖' : user?.username?.[0]?.toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-medium">
                  {isBotTop ? `${LEVEL_NAMES[level]} Bot` : user?.username}
                  {!isBotTop && <span className="text-xs text-muted ml-1">(You)</span>}
                  {isBotTop && <span className="text-xs text-muted ml-1">~{LEVEL_RATINGS[level]}</span>}
                </p>
                {thinking && isBotTop && (
                  <p className="text-xs text-gold animate-pulse">Thinking...</p>
                )}
                {isTopTurn && !isBotTop && <p className="text-xs text-green-400">Your turn</p>}
              </div>
            </div>
            {fen && <CapturedPieces fen={fen} color={topColor} />}
            <Clock timeMs={topClock} isActive={isTopTurn} color={topColor} />
          </div>

          {/* Board */}
          <div className="w-full max-w-[760px]">
            <ChessBoard
              fen={fen}
              orientation={orientation}
              interactive={isPlayerTurn}
              onMove={handlePlayerMove}
              lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
              theme="tournament"
            />
          </div>

          {/* Bottom player */}
          <div className="mt-2 flex w-full max-w-[760px] items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${!isBotTop ? 'bg-gold/20 border border-gold/40 text-gold' : 'bg-charcoal-700 border border-charcoal-500 text-cream'}`}>
                {!isBotTop ? user?.username?.[0]?.toUpperCase() : '🤖'}
              </div>
              <div>
                <p className="text-sm font-medium">
                  {!isBotTop ? user?.username : `${LEVEL_NAMES[level]} Bot`}
                  {!isBotTop && <span className="text-xs text-muted ml-1">(You)</span>}
                  {isBotTop && bottomColor !== playerColor && <span className="text-xs text-muted ml-1">~{LEVEL_RATINGS[level]}</span>}
                </p>
                {thinking && !isBotTop && (
                  <p className="text-xs text-gold animate-pulse">Thinking...</p>
                )}
                {isBottomTurn && bottomColor === playerColor && <p className="text-xs text-green-400">Your turn</p>}
              </div>
            </div>
            {fen && <CapturedPieces fen={fen} color={bottomColor} />}
            <Clock timeMs={bottomClock} isActive={isBottomTurn} color={bottomColor} />
          </div>
        </div>

        {/* Side panel */}
        <div className="xl:w-[360px] flex flex-col gap-4">
          <AnimatePresence>
            {gameOver && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="card p-6 text-center border-gold/40"
              >
                <div className="text-4xl mb-2">
                  {gameOver.result === playerColor ? '🏆' : gameOver.result === 'draw' ? '🤝' : '😞'}
                </div>
                <h3 className="font-display text-xl font-bold">{resultLabel}</h3>
                <p className="text-muted text-sm capitalize mt-1">{gameOver.reason}</p>

                <div className="flex gap-2 mt-4">
                  <button onClick={handleNewGame}   className="btn-primary flex-1 text-sm py-2">New Game</button>
                  <button onClick={handleRematch}   className="btn-secondary flex-1 text-sm py-2">Rematch</button>
                </div>

                {/* Analyze button — appears once game is saved */}
                <button
                  onClick={handleAnalyze}
                  disabled={!savedGameId || savingGame}
                  className={`mt-2 w-full text-sm py-2 rounded-lg font-semibold transition-colors ${
                    savedGameId
                      ? 'bg-forest/20 text-forest-light border border-forest/40 hover:bg-forest/30'
                      : 'bg-charcoal-700 text-muted cursor-not-allowed'
                  }`}
                >
                  {savingGame ? '⏳ Saving…' : savedGameId ? '🔍 Analyze Game' : '⏳ Preparing analysis…'}
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Move list */}
          <div className="card flex-1 flex flex-col min-h-48">
            <div className="px-4 py-3 border-b border-charcoal-700 flex items-center justify-between">
              <h3 className="font-semibold text-sm">Moves</h3>
              <span className="text-xs text-muted">{Math.ceil(moves.length / 2)} moves</span>
            </div>
            <div className="flex-1 overflow-hidden p-3">
              <MoveList moves={moves} currentIndex={currentMoveIndex} onMoveClick={() => {}} className="h-full" />
            </div>
          </div>

          {/* Controls */}
          {!gameOver && (
            <div className="flex gap-2">
              <button onClick={() => setDrawOffer(true)}    className="btn-secondary flex-1 text-sm py-2">Offer Draw</button>
              <button onClick={() => setShowResignModal(true)} className="btn-secondary flex-1 text-sm py-2 text-red-400 hover:bg-red-500/10">Resign</button>
            </div>
          )}

          {drawOffer && !gameOver && (
            <div className="card p-4 bg-yellow-500/5 border-yellow-500/30">
              <p className="text-sm mb-3">The bot graciously accepts your draw offer!</p>
              <button onClick={() => {
                triggerGameOver('draw', 'agreement');
                saveGame(chess, 'draw', 'agreement');
              }} className="btn-primary w-full text-sm">Accept Draw</button>
            </div>
          )}

          {!gameOver && (
            <div className="card p-4 text-xs text-muted space-y-1">
              <p className="font-medium text-cream/60">Controls</p>
              <p><kbd className="bg-charcoal-700 px-1 rounded">f</kbd> Flip board</p>
              <p>Drag or click pieces to move</p>
              <p>Level: <span className="text-gold">{LEVEL_NAMES[level]} (~{LEVEL_RATINGS[level]})</span></p>
              {thinking && <p className="text-gold animate-pulse">Bot is thinking…</p>}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {showLeaveModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
            onClick={() => setShowLeaveModal(false)}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }}
              className="card p-6 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-display text-xl font-bold mb-2">Leave this game?</h3>
              <p className="text-muted text-sm mb-4">Leaving will count as a resignation.</p>
              <div className="flex gap-3">
                <button onClick={() => setShowLeaveModal(false)} className="btn-primary flex-1">Continue</button>
                <button onClick={handleLeaveAndResign} className="btn-secondary flex-1 text-red-400">Resign & Leave</button>
              </div>
            </motion.div>
          </motion.div>
        )}
        {showResignModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
            onClick={() => setShowResignModal(false)}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }}
              className="card p-6 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-display text-xl font-bold mb-2">Resign?</h3>
              <p className="text-muted text-sm mb-4">Give up this game against the computer?</p>
              <div className="flex gap-3">
                <button onClick={handleResign}              className="btn-secondary flex-1 text-red-400">Resign</button>
                <button onClick={() => setShowResignModal(false)} className="btn-primary flex-1">Continue</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

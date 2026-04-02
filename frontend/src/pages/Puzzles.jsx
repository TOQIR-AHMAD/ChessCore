import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { Chess } from 'chess.js';
import ChessBoard from '../components/chess/ChessBoard.jsx';
import api from '../services/api.js';
import { useAuthStore } from '../store/authStore.js';

export default function Puzzles() {
  const { user } = useAuthStore();
  const [puzzle, setPuzzle] = useState(null);
  const [fen, setFen] = useState(null);
  const [solved, setSolved] = useState(false);
  const [failed, setFailed] = useState(false);
  const [solutionIndex, setSolutionIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [streak, setStreak] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [startTime] = useState(Date.now());
  const [filter, setFilter] = useState({ theme: '', minRating: 800, maxRating: 2000 });
  const [chess, setChess] = useState(null);
  const [playerColor, setPlayerColor] = useState('white');

  const loadPuzzle = useCallback(async (params = {}) => {
    setLoading(true);
    setSolved(false);
    setFailed(false);
    setSolutionIndex(0);
    setShowHint(false);

    try {
      const query = new URLSearchParams({
        ...(params.theme || filter.theme ? { theme: params.theme || filter.theme } : {}),
        minRating: params.minRating || filter.minRating,
        maxRating: params.maxRating || filter.maxRating,
      }).toString();

      const { data } = await api.get(`/puzzles/random?${query}`);
      setPuzzle(data);

      const c = new Chess();
      c.load(data.fen);
      setChess(c);
      setFen(data.fen);

      // Determine player color (opposite of who just moved)
      setPlayerColor(c.turn() === 'w' ? 'white' : 'black');
    } catch {
      toast.error('Failed to load puzzle');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { loadPuzzle(); }, []);

  const handleMove = useCallback((san) => {
    if (!puzzle || !chess || solved || failed) return;

    const solution = JSON.parse(puzzle.solution);
    const expectedMove = solution[solutionIndex];

    const gameCopy = new Chess(chess.fen());
    const move = gameCopy.move(san);
    if (!move) return;

    // Check if the move matches the solution
    const matchesSolution = move.san === expectedMove ||
      move.uci === expectedMove ||
      (move.from + move.to + (move.promotion || '')) === expectedMove;

    if (!matchesSolution) {
      setFailed(true);
      setStreak(0);
      toast.error('Incorrect! Try again.');
      return;
    }

    setChess(gameCopy);
    setFen(gameCopy.fen());
    const nextIndex = solutionIndex + 1;
    setSolutionIndex(nextIndex);

    // Make opponent's response if there is one
    if (nextIndex < solution.length) {
      setTimeout(() => {
        const opponentMove = solution[nextIndex];
        const opponentGame = new Chess(gameCopy.fen());
        opponentGame.move(opponentMove);
        setChess(opponentGame);
        setFen(opponentGame.fen());
        setSolutionIndex(nextIndex + 1);
      }, 400);
    } else {
      // Puzzle solved!
      setSolved(true);
      setStreak(s => s + 1);
      toast.success('Excellent! Puzzle solved! 🎉');
      const timeTaken = (Date.now() - startTime) / 1000;
      api.post(`/puzzles/${puzzle.id}/attempt`, { solved: true, timeTaken }).catch(() => {});
    }
  }, [puzzle, chess, solved, failed, solutionIndex, startTime]);

  const themes = ['', 'checkmate', 'fork', 'pin', 'skewer', 'sacrifice', 'combination', 'endgame'];

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-center h-64">
          <div className="text-5xl animate-pulse">♟</div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Puzzles</h1>
          <p className="text-muted mt-1">Sharpen your tactical vision</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-center">
            <div className="font-display text-2xl font-bold text-gold">{streak}</div>
            <div className="text-xs text-muted">Streak 🔥</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 mb-6">
        <div className="flex flex-wrap gap-3 items-center">
          <div>
            <label className="text-xs text-muted block mb-1">Theme</label>
            <select
              className="input py-1.5 text-sm w-36"
              value={filter.theme}
              onChange={e => setFilter(f => ({ ...f, theme: e.target.value }))}
            >
              {themes.map(t => (
                <option key={t} value={t}>{t || 'Any theme'}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Min Rating</label>
            <input
              type="number"
              className="input py-1.5 text-sm w-24"
              value={filter.minRating}
              onChange={e => setFilter(f => ({ ...f, minRating: parseInt(e.target.value) }))}
              min={400} max={3000} step={100}
            />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Max Rating</label>
            <input
              type="number"
              className="input py-1.5 text-sm w-24"
              value={filter.maxRating}
              onChange={e => setFilter(f => ({ ...f, maxRating: parseInt(e.target.value) }))}
              min={400} max={3000} step={100}
            />
          </div>
          <button onClick={() => loadPuzzle()} className="btn-primary text-sm py-2 mt-4">Apply & Load</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        {/* Board */}
        <div className="md:col-span-3">
          <AnimatePresence mode="wait">
            <motion.div
              key={puzzle?.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {fen && (
                <div className={`rounded-xl overflow-hidden ${solved ? 'ring-2 ring-green-400' : failed ? 'ring-2 ring-red-400' : ''}`}>
                  <ChessBoard
                    fen={fen}
                    orientation={playerColor}
                    interactive={!solved && !failed}
                    onMove={handleMove}
                  />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Info panel */}
        <div className="md:col-span-2 space-y-4">
          {puzzle && (
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-xl font-bold">
                  {solved ? '✅ Solved!' : failed ? '❌ Try Again' : '♟ Find the best move'}
                </h2>
                <span className="badge bg-gold/20 text-gold">{puzzle.rating}</span>
              </div>

              {puzzle.theme && (
                <p className="text-sm text-muted mb-4">
                  Theme: <span className="text-cream capitalize">{puzzle.theme}</span>
                </p>
              )}

              <p className="text-sm text-muted mb-6">
                You are playing as <span className="text-cream font-medium capitalize">{playerColor}</span>.
                Find the best continuation.
              </p>

              <div className="space-y-3">
                {!solved && !failed && (
                  <button
                    onClick={() => setShowHint(!showHint)}
                    className="btn-secondary w-full"
                  >
                    {showHint ? 'Hide Hint' : '💡 Show Hint'}
                  </button>
                )}

                <AnimatePresence>
                  {showHint && !solved && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="bg-charcoal-700 rounded-lg p-3 text-sm"
                    >
                      Hint: {JSON.parse(puzzle.solution)[0]}
                    </motion.div>
                  )}
                </AnimatePresence>

                {(solved || failed) && (
                  <div className="space-y-2">
                    {failed && (
                      <div className="bg-charcoal-700 rounded-lg p-3 text-sm">
                        <p className="text-muted mb-1">Solution:</p>
                        <p className="font-mono">{JSON.parse(puzzle.solution).join(' → ')}</p>
                      </div>
                    )}
                    <button onClick={() => loadPuzzle()} className="btn-primary w-full">
                      Next Puzzle →
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Progress indicator */}
          <div className="card p-4">
            <div className="flex justify-between items-center text-sm mb-2">
              <span className="text-muted">Solution progress</span>
              {puzzle && (
                <span className="text-cream">
                  {solutionIndex}/{JSON.parse(puzzle.solution || '[]').length} moves
                </span>
              )}
            </div>
            {puzzle && (
              <div className="w-full bg-charcoal-700 rounded-full h-2">
                <div
                  className="bg-gold h-2 rounded-full transition-all duration-300"
                  style={{
                    width: `${(solutionIndex / JSON.parse(puzzle.solution || '[]').length) * 100}%`
                  }}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

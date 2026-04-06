import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import ChessBoard from '../components/chess/ChessBoard.jsx';
import EvalBar from '../components/chess/EvalBar.jsx';
import MoveList from '../components/chess/MoveList.jsx';
import PlayerCard from '../components/PlayerCard.jsx';
import { useGameStore } from '../store/gameStore.js';
import api from '../services/api.js';
import { Chess } from 'chess.js';

const CLASSIFICATION_BADGE = {
  blunder: { label: 'Blunder ??', cls: 'bg-red-500/20 text-red-400' },
  mistake: { label: 'Mistake ?', cls: 'bg-orange-500/20 text-orange-400' },
  inaccuracy: { label: 'Inaccuracy ?!', cls: 'bg-yellow-500/20 text-yellow-400' },
  normal: { label: 'Good', cls: 'bg-charcoal-700 text-muted' },
};

export default function Analysis() {
  const { id } = useParams();
  const [game, setGame] = useState(null);
  const [analysis, setAnalysis] = useState([]);
  const [accuracy, setAccuracy] = useState({ white: 0, black: 0 });
  const [opening, setOpening] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [boardFlipped, setBoardFlipped] = useState(false);

  const { fen, moves, currentMoveIndex, initGame, goToMove, goToPrev, goToNext, goToStart, goToEnd } = useGameStore();

  useEffect(() => {
    if (!id) { setLoading(false); return; }
    const loadGame = async () => {
      try {
        const { data } = await api.get(`/games/${id}`);
        setGame(data);
        setOpening(data.opening);
        initGame(data, 'white', true);
      } catch {
        toast.error('Game not found');
      } finally {
        setLoading(false);
      }
    };
    loadGame();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    loadAnalysis();
  }, [id]);

  const loadAnalysis = async (force = false) => {
    setAnalysisLoading(true);
    try {
      const { data } = await api.get(`/games/${id}/analysis${force ? '?force=1' : ''}`);
      setAnalysis(data.analysis);
      setAccuracy(data.accuracy);
      if (data.opening) setOpening(data.opening);
      setGame(prev => prev ? {
        ...prev,
        analysisEngine: data.analysisEngine,
        analysisUpdatedAt: data.analysisUpdatedAt,
        hasAnalysis: true,
      } : prev);
    } catch {
      toast.error('Analysis failed');
    } finally {
      setAnalysisLoading(false);
    }
  };

  const currentAnalysis = analysis[currentMoveIndex] || null;

  const handleKeyDown = useCallback((e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowLeft') goToPrev();
    else if (e.key === 'ArrowRight') goToNext();
    else if (e.key === 'f') setBoardFlipped(f => !f);
  }, [goToPrev, goToNext]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const exportPGN = () => {
    if (!game?.pgn) return;
    const blob = new Blob([game.pgn], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `game-${id}.pgn`;
    a.click();
  };

  if (!id) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <div className="text-6xl mb-4">♟</div>
        <h2 className="font-display text-2xl font-bold mb-2">Game Analysis</h2>
        <p className="text-muted">Select a game from your profile or recent games to analyze it.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-5xl animate-pulse">♔</div>
      </div>
    );
  }

  const orientation = boardFlipped ? 'black' : 'white';

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-6">
      <div className="flex items-center gap-4 mb-6">
        <Link to="/dashboard" className="btn-ghost p-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </Link>
        <div>
          <h1 className="font-display text-2xl font-bold">Game Analysis</h1>
          {opening && <p className="text-muted text-sm">{opening.name} ({opening.eco})</p>}
        </div>
        <div className="ml-auto flex gap-2">
          <button onClick={exportPGN} className="btn-secondary text-sm py-2">Export PGN</button>
          <button onClick={() => setBoardFlipped(f => !f)} className="btn-ghost text-sm py-2">Flip (f)</button>
          <button onClick={() => loadAnalysis(analysis.length > 0)} disabled={analysisLoading} className="btn-primary text-sm py-2">
            {analysisLoading ? 'Analyzing...' : analysis.length > 0 ? 'Refresh Analysis' : 'Analyze with Stockfish'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_auto_340px] gap-6">
        {/* Board */}
        <div className="flex flex-col items-center">
          {/* Players */}
          <div className="w-full max-w-[560px] flex justify-between items-center mb-2">
            <PlayerCard user={orientation === 'white' ? game.blackPlayer : game.whitePlayer} color={orientation === 'white' ? 'black' : 'white'} compact />
            {accuracy.black > 0 && (
              <span className="text-xs text-muted">{orientation === 'white' ? accuracy.black : accuracy.white}% accuracy</span>
            )}
          </div>
          <div className="w-full max-w-[560px]">
            {fen && <ChessBoard fen={fen} orientation={orientation} interactive={false} />}
          </div>
          <div className="w-full max-w-[560px] flex justify-between items-center mt-2">
            <PlayerCard user={orientation === 'white' ? game.whitePlayer : game.blackPlayer} color={orientation === 'white' ? 'white' : 'black'} compact />
            {accuracy.white > 0 && (
              <span className="text-xs text-muted">{orientation === 'white' ? accuracy.white : accuracy.black}% accuracy</span>
            )}
          </div>

          {/* Navigation */}
          <div className="flex items-center gap-2 mt-4">
            {[
              { icon: '⏮', action: goToStart },
              { icon: '◀', action: goToPrev },
              { icon: '▶', action: goToNext },
              { icon: '⏭', action: goToEnd },
            ].map(({ icon, action }) => (
              <button key={icon} onClick={action} className="btn-secondary px-4 py-2">{icon}</button>
            ))}
          </div>
        </div>

        {/* Eval bar */}
        {analysis.length > 0 && (
          <EvalBar
            evaluation={currentAnalysis?.evaluation || 0}
            orientation={orientation}
            className="hidden xl:flex"
          />
        )}

        {/* Side panel */}
        <div className="space-y-4">
          {/* Accuracy cards */}
          {analysis.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              <div className="card p-4 text-center">
                <p className="text-xs text-muted mb-1">White Accuracy</p>
                <p className="font-display text-2xl font-bold text-cream">{accuracy.white}%</p>
                <div className="flex justify-center gap-1 mt-2 flex-wrap">
                  {['blunder', 'mistake', 'inaccuracy'].map(cls => {
                    const count = analysis.filter((_, i) => i % 2 === 0 && analysis[i].classification === cls).length;
                    if (!count) return null;
                    return <span key={cls} className={`badge text-xs ${CLASSIFICATION_BADGE[cls].cls}`}>{count} {cls}</span>;
                  })}
                </div>
              </div>
              <div className="card p-4 text-center">
                <p className="text-xs text-muted mb-1">Black Accuracy</p>
                <p className="font-display text-2xl font-bold text-cream">{accuracy.black}%</p>
                <div className="flex justify-center gap-1 mt-2 flex-wrap">
                  {['blunder', 'mistake', 'inaccuracy'].map(cls => {
                    const count = analysis.filter((_, i) => i % 2 === 1 && analysis[i].classification === cls).length;
                    if (!count) return null;
                    return <span key={cls} className={`badge text-xs ${CLASSIFICATION_BADGE[cls].cls}`}>{count} {cls}</span>;
                  })}
                </div>
              </div>
            </div>
          )}

          {analysis.length > 0 && (
            <div className="card p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted">Engine</span>
                <span className="font-medium">{game?.analysisEngine || 'Stockfish / cached review'}</span>
              </div>
              {game?.analysisUpdatedAt && (
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-muted">Updated</span>
                  <span className="font-medium">{new Date(game.analysisUpdatedAt).toLocaleString()}</span>
                </div>
              )}
            </div>
          )}

          {/* Current move analysis */}
          {currentAnalysis && (
            <div className="card p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-sm font-bold">{currentAnalysis.san}</span>
                <span className={`badge text-xs ${CLASSIFICATION_BADGE[currentAnalysis.classification]?.cls}`}>
                  {CLASSIFICATION_BADGE[currentAnalysis.classification]?.label}
                </span>
              </div>
              {currentAnalysis.evaluation !== undefined && (
                <p className="text-xs text-muted">Evaluation: <span className="text-cream font-mono">
                  {currentAnalysis.evaluation > 0 ? '+' : ''}{(currentAnalysis.evaluation / 100).toFixed(2)}
                </span></p>
              )}
              {currentAnalysis.bestMove && currentAnalysis.bestMove !== currentAnalysis.san && (
                <p className="text-xs text-muted mt-1">Best: <span className="text-green-400 font-mono">{currentAnalysis.bestMove}</span></p>
              )}
              {currentAnalysis.cpLoss > 0 && (
                <p className="text-xs text-muted mt-1">Loss: <span className="text-orange-400">{(currentAnalysis.cpLoss / 100).toFixed(2)}</span></p>
              )}
            </div>
          )}

          {/* Move list */}
          <div className="card flex flex-col" style={{ minHeight: '300px' }}>
            <div className="px-4 py-3 border-b border-charcoal-700">
              <h3 className="font-semibold text-sm">Moves</h3>
            </div>
            <div className="flex-1 overflow-hidden p-3">
              <MoveList
                moves={analysis.length > 0
                  ? moves.map((m, i) => ({ ...m, classification: analysis[i]?.classification }))
                  : moves}
                currentIndex={currentMoveIndex}
                onMoveClick={goToMove}
                className="h-full"
              />
            </div>
          </div>

          {/* Game info */}
          <div className="card p-4 text-sm space-y-2">
            <h3 className="font-semibold mb-2">Game Info</h3>
            <div className="flex justify-between text-sm">
              <span className="text-muted">Result</span>
              <span className="font-medium capitalize">{game.result || 'Ongoing'}</span>
            </div>
            {game.resultReason && (
              <div className="flex justify-between text-sm">
                <span className="text-muted">Reason</span>
                <span className="font-medium capitalize">{game.resultReason}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-muted">Time Control</span>
              <span className="font-medium">{game.timeControl}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted">Moves</span>
              <span className="font-medium">{moves.length}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted">Type</span>
              <span className={`badge ${game.rated ? 'bg-gold/20 text-gold' : 'bg-charcoal-700 text-muted'}`}>
                {game.rated ? 'Rated' : 'Casual'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

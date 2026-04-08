import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import ChessBoard from '../components/chess/ChessBoard.jsx';
import EvalBar from '../components/chess/EvalBar.jsx';
import MoveList from '../components/chess/MoveList.jsx';
import PlayerCard from '../components/PlayerCard.jsx';
import { useGameStore } from '../store/gameStore.js';
import api from '../services/api.js';
import { Chess } from 'chess.js';

// ── Classification config (chess.com style) ──────────────────────────────────
const CLASSIFICATIONS = {
  brilliant: { label: 'Brilliant!!', icon: '!!', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
  great:     { label: 'Great!',      icon: '!',  cls: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  best:      { label: 'Best',        icon: '★',  cls: 'bg-forest/20 text-forest-light border-forest/30' },
  good:      { label: 'Good',        icon: '✓',  cls: 'bg-charcoal-700 text-muted border-charcoal-600' },
  inaccuracy:{ label: 'Inaccuracy',  icon: '?!', cls: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30' },
  mistake:   { label: 'Mistake',     icon: '?',  cls: 'bg-orange-500/20 text-orange-300 border-orange-500/30' },
  blunder:   { label: 'Blunder',     icon: '??', cls: 'bg-red-500/20 text-red-400 border-red-500/30' },
};

// Map backend classification names → our set
function mapClass(cls) {
  if (!cls) return 'good';
  if (cls === 'normal')   return 'good';
  if (cls === 'best')     return 'best';
  return cls; // blunder / mistake / inaccuracy already match
}

// Normalise eval to ±10 for the graph (caps extreme values)
function clampEval(cp) {
  if (!Number.isFinite(cp)) return 0;
  return Math.max(-1000, Math.min(1000, cp));
}

function evalLabel(cp) {
  if (!Number.isFinite(cp)) return '0.00';
  const abs = Math.abs(cp);
  const prefix = cp >= 0 ? '+' : '−';
  return `${prefix}${(abs / 100).toFixed(2)}`;
}

// ── Custom tooltip for the eval chart ────────────────────────────────────────
function EvalTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const cp = payload[0]?.value ?? 0;
  return (
    <div className="bg-charcoal-800 border border-charcoal-600 rounded-lg px-3 py-2 text-xs shadow-xl">
      <p className="text-muted mb-0.5">Move {label}</p>
      <p className={`font-bold ${cp >= 0 ? 'text-cream' : 'text-muted'}`}>{evalLabel(cp)}</p>
    </div>
  );
}

// ── Per-player accuracy breakdown ────────────────────────────────────────────
function AccuracyCard({ label, accuracy, moves }) {
  const counts = { brilliant: 0, great: 0, best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
  moves.forEach((m) => { const k = mapClass(m.classification); if (counts[k] !== undefined) counts[k]++; });

  const pct = accuracy || 0;
  const ring = pct >= 90 ? 'text-forest-light' : pct >= 70 ? 'text-yellow-300' : 'text-red-400';

  return (
    <div className="card p-4">
      <p className="text-xs text-muted uppercase tracking-wider mb-3">{label}</p>
      <p className={`font-display text-3xl font-bold ${ring}`}>{pct}%</p>
      <p className="text-xs text-muted mt-0.5">accuracy</p>

      <div className="mt-3 space-y-1.5">
        {Object.entries(counts).filter(([, v]) => v > 0).map(([k, v]) => {
          const cfg = CLASSIFICATIONS[k];
          return (
            <div key={k} className="flex items-center justify-between text-xs">
              <span className={`px-2 py-0.5 rounded border font-semibold ${cfg.cls}`}>
                {cfg.icon} {cfg.label}
              </span>
              <span className="font-bold">{v}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function Analysis() {
  const { id } = useParams();
  const [game, setGame]           = useState(null);
  const [analysis, setAnalysis]   = useState([]);
  const [accuracy, setAccuracy]   = useState({ white: 0, black: 0 });
  const [opening, setOpening]     = useState(null);
  const [loading, setLoading]     = useState(true);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [boardFlipped, setBoardFlipped] = useState(false);
  const [activeTab, setActiveTab] = useState('moves'); // 'moves' | 'summary'

  const { fen, moves, currentMoveIndex, initGame, goToMove, goToPrev, goToNext, goToStart, goToEnd } = useGameStore();

  useEffect(() => {
    if (!id) { setLoading(false); return; }
    const load = async () => {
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
    load();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    runAnalysis();
  }, [id]);

  const runAnalysis = async (force = false) => {
    setAnalysisLoading(true);
    try {
      const { data } = await api.get(`/games/${id}/analysis${force ? '?force=1' : ''}`);
      setAnalysis(data.analysis || []);
      setAccuracy(data.accuracy || { white: 0, black: 0 });
      if (data.opening) setOpening(data.opening);
      setGame((prev) => prev ? { ...prev, analysisEngine: data.analysisEngine, analysisUpdatedAt: data.analysisUpdatedAt, hasAnalysis: true } : prev);
    } catch {
      toast.error('Analysis failed. Make sure Stockfish is installed on the server.');
    } finally {
      setAnalysisLoading(false);
    }
  };

  // Build evaluation graph data
  const evalData = analysis.map((a, i) => ({
    move: i + 1,
    eval: clampEval(a.evaluation),
    san:  a.san,
  }));

  const currentAnalysis = analysis[currentMoveIndex] ?? null;
  const currentClass    = currentAnalysis ? mapClass(currentAnalysis.classification) : null;

  // Arrow keys + f to flip
  const handleKeyDown = useCallback((e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowLeft')  goToPrev();
    else if (e.key === 'ArrowRight') goToNext();
    else if (e.key === 'ArrowUp')    goToStart();
    else if (e.key === 'ArrowDown')  goToEnd();
    else if (e.key === 'f')          setBoardFlipped((v) => !v);
  }, [goToPrev, goToNext, goToStart, goToEnd]);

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

  // ── Render: no id ──
  if (!id) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <div className="text-6xl mb-4">♟</div>
        <h2 className="font-display text-2xl font-bold mb-2">Game Analysis</h2>
        <p className="text-muted">Select a game from your history to analyze it, or play a bot game and click "Analyze Game".</p>
        <Link to="/games" className="btn-primary mt-6 inline-block px-6 py-3">View My Games</Link>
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
  const hasAnalysis = analysis.length > 0;
  const whiteMoves  = analysis.filter((_, i) => i % 2 === 0);
  const blackMoves  = analysis.filter((_, i) => i % 2 === 1);

  return (
    <div className="max-w-[1440px] mx-auto px-3 py-5 sm:px-4 lg:px-6">
      {/* Top bar */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <Link to="/games" className="btn-ghost p-2" title="Back to games">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="font-display text-xl font-bold leading-tight">Game Analysis</h1>
          {opening && (
            <p className="text-muted text-xs mt-0.5">
              {opening.name} <span className="text-charcoal-500">({opening.eco})</span>
            </p>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={exportPGN}                    className="btn-secondary text-xs py-1.5 px-3">Export PGN</button>
          <button onClick={() => setBoardFlipped((v) => !v)} className="btn-ghost text-xs py-1.5 px-3">Flip (f)</button>
          <button
            onClick={() => runAnalysis(hasAnalysis)}
            disabled={analysisLoading}
            className="btn-primary text-xs py-1.5 px-3"
          >
            {analysisLoading ? 'Analyzing…' : hasAnalysis ? 'Re-analyze' : '⚙ Analyze'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_auto_360px] gap-5">
        {/* ── Left: board ── */}
        <div className="flex flex-col items-center">
          {/* Top player */}
          <div className="w-full max-w-[580px] flex justify-between items-center mb-2 px-1">
            <PlayerCard user={orientation === 'white' ? game?.blackPlayer : game?.whitePlayer}
              color={orientation === 'white' ? 'black' : 'white'} compact />
            {hasAnalysis && (
              <span className="text-xs text-muted bg-charcoal-800 px-2 py-1 rounded-lg">
                {orientation === 'white' ? accuracy.black : accuracy.white}% acc.
              </span>
            )}
          </div>

          {/* Board */}
          <div className="w-full max-w-[580px] relative">
            {fen && (
              <ChessBoard
                fen={fen}
                orientation={orientation}
                interactive={false}
                lastMove={moves[currentMoveIndex] ? { from: moves[currentMoveIndex].from, to: moves[currentMoveIndex].to } : null}
              />
            )}
            {/* Move classification overlay */}
            {currentClass && currentClass !== 'good' && (
              <div className="absolute top-2 right-2 z-10">
                <span className={`px-3 py-1.5 rounded-xl border text-sm font-bold shadow-xl ${CLASSIFICATIONS[currentClass].cls}`}>
                  {CLASSIFICATIONS[currentClass].icon} {CLASSIFICATIONS[currentClass].label}
                </span>
              </div>
            )}
          </div>

          {/* Bottom player */}
          <div className="w-full max-w-[580px] flex justify-between items-center mt-2 px-1">
            <PlayerCard user={orientation === 'white' ? game?.whitePlayer : game?.blackPlayer}
              color={orientation === 'white' ? 'white' : 'black'} compact />
            {hasAnalysis && (
              <span className="text-xs text-muted bg-charcoal-800 px-2 py-1 rounded-lg">
                {orientation === 'white' ? accuracy.white : accuracy.black}% acc.
              </span>
            )}
          </div>

          {/* Navigation controls */}
          <div className="flex items-center gap-2 mt-4">
            {[
              { icon: '⏮', action: goToStart, title: 'Start' },
              { icon: '◀',  action: goToPrev,  title: 'Prev (←)' },
              { icon: '▶',  action: goToNext,  title: 'Next (→)' },
              { icon: '⏭', action: goToEnd,   title: 'End' },
            ].map(({ icon, action, title }) => (
              <button key={icon} onClick={action} title={title}
                className="btn-secondary w-10 h-10 flex items-center justify-center text-sm">
                {icon}
              </button>
            ))}
            <span className="text-xs text-muted ml-2">
              Move {currentMoveIndex + 1}/{moves.length}
            </span>
          </div>

          {/* Eval graph */}
          {hasAnalysis && evalData.length > 1 && (
            <div className="w-full max-w-[580px] mt-5">
              <div className="card p-4">
                <p className="text-xs text-muted uppercase tracking-wider mb-3">Evaluation over game</p>
                <ResponsiveContainer width="100%" height={100}>
                  <AreaChart data={evalData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
                    onClick={(d) => { if (d?.activePayload?.[0]) goToMove(d.activePayload[0].payload.move - 1); }}>
                    <defs>
                      <linearGradient id="evalGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#81b64c" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#81b64c" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="evalGradientNeg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#6b7280" stopOpacity={0.02} />
                        <stop offset="95%" stopColor="#6b7280" stopOpacity={0.30} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="move" hide />
                    <YAxis domain={[-1000, 1000]} hide />
                    <Tooltip content={<EvalTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.15)', strokeWidth: 1 }} />
                    <ReferenceLine y={0} stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
                    {/* Highlight current move */}
                    {currentMoveIndex >= 0 && (
                      <ReferenceLine x={currentMoveIndex + 1} stroke="rgba(255,255,255,0.25)" strokeWidth={1} strokeDasharray="4 2" />
                    )}
                    <Area
                      type="monotone"
                      dataKey="eval"
                      stroke="#81b64c"
                      strokeWidth={1.5}
                      fill="url(#evalGradient)"
                      dot={false}
                      activeDot={{ r: 3, fill: '#81b64c' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
                <p className="text-[10px] text-muted mt-1 text-center">Click graph to jump to a move</p>
              </div>
            </div>
          )}
        </div>

        {/* ── Middle: eval bar ── */}
        {hasAnalysis && (
          <EvalBar
            evaluation={currentAnalysis?.evaluation ?? 0}
            orientation={orientation}
            className="hidden xl:flex"
          />
        )}

        {/* ── Right: side panel ── */}
        <div className="space-y-4">
          {/* Accuracy + classification summary */}
          {hasAnalysis && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <AccuracyCard label="White" accuracy={accuracy.white} moves={whiteMoves} />
                <AccuracyCard label="Black" accuracy={accuracy.black} moves={blackMoves} />
              </div>

              {/* Engine info */}
              <div className="card p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted">Engine</span>
                  <span className="font-medium">{game?.analysisEngine || 'Stockfish'}</span>
                </div>
                {game?.analysisUpdatedAt && (
                  <div className="flex justify-between">
                    <span className="text-muted">Analyzed</span>
                    <span className="font-medium">{new Date(game.analysisUpdatedAt).toLocaleString()}</span>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Current move detail */}
          {currentAnalysis && (
            <div className="card p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono font-bold text-base">{currentAnalysis.san}</span>
                {currentClass && (
                  <span className={`px-2 py-0.5 rounded-lg border text-xs font-bold ${CLASSIFICATIONS[currentClass].cls}`}>
                    {CLASSIFICATIONS[currentClass].icon} {CLASSIFICATIONS[currentClass].label}
                  </span>
                )}
              </div>
              <div className="space-y-1.5 text-xs">
                {currentAnalysis.evaluation !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-muted">Evaluation</span>
                    <span className="font-mono font-bold">{evalLabel(currentAnalysis.evaluation)}</span>
                  </div>
                )}
                {currentAnalysis.bestMove && currentAnalysis.bestMove !== currentAnalysis.san && (
                  <div className="flex justify-between">
                    <span className="text-muted">Best move</span>
                    <span className="font-mono text-forest-light font-bold">{currentAnalysis.bestMove}</span>
                  </div>
                )}
                {currentAnalysis.cpLoss > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted">CP loss</span>
                    <span className={`font-bold ${currentAnalysis.cpLoss >= 100 ? 'text-red-400' : 'text-orange-300'}`}>
                      {(currentAnalysis.cpLoss / 100).toFixed(2)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tabs: Moves / Game Info */}
          <div className="card flex flex-col" style={{ minHeight: '300px' }}>
            <div className="flex border-b border-charcoal-700">
              {['moves', 'info'].map((t) => (
                <button
                  key={t}
                  onClick={() => setActiveTab(t)}
                  className={`flex-1 py-2.5 text-sm font-semibold capitalize transition-colors ${
                    activeTab === t ? 'text-cream border-b-2 border-forest' : 'text-muted hover:text-cream'
                  }`}
                >
                  {t === 'moves' ? 'Moves' : 'Game Info'}
                </button>
              ))}
            </div>

            {activeTab === 'moves' && (
              <div className="flex-1 overflow-hidden p-3">
                <MoveList
                  moves={hasAnalysis
                    ? moves.map((m, i) => ({ ...m, classification: mapClass(analysis[i]?.classification) }))
                    : moves}
                  currentIndex={currentMoveIndex}
                  onMoveClick={goToMove}
                  className="h-full"
                />
              </div>
            )}

            {activeTab === 'info' && game && (
              <div className="p-4 space-y-2 text-sm">
                {[
                  { label: 'Result',       value: game.result ? (game.result === 'draw' ? '½–½' : game.result === 'white' ? '1–0' : '0–1') : 'Ongoing' },
                  { label: 'Reason',       value: game.resultReason },
                  { label: 'Opening',      value: opening ? `${opening.name} (${opening.eco})` : null },
                  { label: 'Time Control', value: game.timeControl },
                  { label: 'Moves',        value: moves.length },
                  { label: 'Type',         value: game.rated ? 'Rated' : game.gameType === 'bot' ? 'vs Bot' : 'Casual' },
                  { label: 'Date',         value: game.startedAt ? new Date(game.startedAt).toLocaleString() : null },
                ].filter((r) => r.value).map((row) => (
                  <div key={row.label} className="flex justify-between">
                    <span className="text-muted">{row.label}</span>
                    <span className="font-medium">{row.value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Hint when analysis not yet run */}
          {!hasAnalysis && !analysisLoading && (
            <div className="card p-4 text-center text-sm border-dashed border-charcoal-600">
              <p className="text-muted mb-3">No analysis yet.</p>
              <button onClick={() => runAnalysis(false)} className="btn-primary text-sm px-4 py-2">
                ⚙ Run Stockfish Analysis
              </button>
              <p className="text-xs text-muted mt-2">Requires Stockfish on the server</p>
            </div>
          )}

          {analysisLoading && (
            <div className="card p-6 text-center">
              <div className="text-4xl animate-pulse mb-2">♔</div>
              <p className="text-sm text-muted">Analyzing with Stockfish…</p>
              <p className="text-xs text-muted mt-1">This may take a moment for longer games</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

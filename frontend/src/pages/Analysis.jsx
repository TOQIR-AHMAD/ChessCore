import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import ChessBoard from '../components/chess/ChessBoard.jsx';
import MoveList from '../components/chess/MoveList.jsx';
import PlayerCard from '../components/PlayerCard.jsx';
import { useGameStore } from '../store/gameStore.js';
import api from '../services/api.js';

// ─── Chess.com-style classification metadata ─────────────────────
// Colors are picked to mirror chess.com's Game Review palette.
const CLASS_META = {
  brilliant:  { label: 'Brilliant',  glyph: '!!', short: '!!', color: '#1baaa6', bg: 'rgba(27,170,166,0.18)', textOnColor: '#ffffff' },
  great:      { label: 'Great',      glyph: '!',  short: '!',  color: '#5c8bb0', bg: 'rgba(92,139,176,0.18)', textOnColor: '#ffffff' },
  best:       { label: 'Best',       glyph: '★',  short: '★',  color: '#95cd6e', bg: 'rgba(149,205,110,0.20)', textOnColor: '#1f1d1b' },
  excellent:  { label: 'Excellent',  glyph: '✓',  short: '✓',  color: '#95bd6c', bg: 'rgba(149,189,108,0.18)', textOnColor: '#1f1d1b' },
  good:       { label: 'Good',       glyph: '',   short: '',   color: '#94baca', bg: 'rgba(148,186,202,0.14)', textOnColor: '#1f1d1b' },
  book:       { label: 'Book',       glyph: '⤺',  short: '⤺',  color: '#d5a47d', bg: 'rgba(213,164,125,0.18)', textOnColor: '#1f1d1b' },
  inaccuracy: { label: 'Inaccuracy', glyph: '?!', short: '?!', color: '#f5d24c', bg: 'rgba(245,210,76,0.18)',  textOnColor: '#1f1d1b' },
  mistake:    { label: 'Mistake',    glyph: '?',  short: '?',  color: '#ed9b54', bg: 'rgba(237,155,84,0.20)',  textOnColor: '#1f1d1b' },
  blunder:    { label: 'Blunder',    glyph: '??', short: '??', color: '#fa412d', bg: 'rgba(250,65,45,0.22)',   textOnColor: '#ffffff' },
  normal:     { label: 'Good',       glyph: '',   short: '',   color: '#94baca', bg: 'rgba(148,186,202,0.14)', textOnColor: '#1f1d1b' },
};

// Order in the Game Report panel — exactly like chess.com
const BREAKDOWN_ORDER = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'blunder'];

function clampEval(cp) { if (!Number.isFinite(cp)) return 0; return Math.max(-1000, Math.min(1000, cp)); }
function fmtEval(cp) {
  if (!Number.isFinite(cp)) return '0.0';
  if (Math.abs(cp) >= 9900) return cp > 0 ? '#' : '-#';
  const sign = cp >= 0 ? '+' : '−';
  return `${sign}${(Math.abs(cp) / 100).toFixed(2)}`;
}

// ─── Eval bar — vertical, white-on-black, chess.com style ──────
function EvalBar({ cp = 0 }) {
  const c = clampEval(cp);
  // Logistic mapping (slightly steeper than win%) so the bar reflects
  // intuitive winning chances rather than raw cp.
  const whitePct = 50 + (50 * (2 / (1 + Math.exp(-0.0042 * c)) - 1));
  const isMate = Math.abs(cp) >= 9900;
  const labelTop = whitePct < 50;  // White advantage → show eval label at TOP (over the black side)
  return (
    <div className="relative h-full min-h-[520px] rounded-md overflow-hidden flex flex-col-reverse" style={{ width: 24, backgroundColor: '#1f1d1b' }} title={fmtEval(cp)}>
      <div style={{ height: `${whitePct}%`, backgroundColor: '#eeeed2', transition: 'height 250ms ease' }} />
      <div
        className="absolute left-0 right-0 text-center text-[10px] font-bold leading-none tabnum"
        style={{
          [labelTop ? 'top' : 'bottom']: 4,
          color: labelTop ? '#eeeed2' : '#1f1d1b',
        }}
      >
        {isMate ? (cp > 0 ? 'M' : '-M') : fmtEval(cp).replace('+', '').replace('−', '-')}
      </div>
    </div>
  );
}

// ─── Game Report — chess.com's signature panel ────────────────
function GameReport({ accuracy, classifications, white, black, hasEngine }) {
  const whiteAccCol = accuracy.white >= 90 ? '#95cd6e' : accuracy.white >= 75 ? '#f5d24c' : accuracy.white >= 50 ? '#ed9b54' : '#fa412d';
  const blackAccCol = accuracy.black >= 90 ? '#95cd6e' : accuracy.black >= 75 ? '#f5d24c' : accuracy.black >= 50 ? '#ed9b54' : '#fa412d';

  return (
    <div className="rounded-md overflow-hidden" style={{ backgroundColor: 'var(--cc-surface)', border: '1px solid var(--cc-border)' }}>
      {/* Header */}
      <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--cc-border)' }}>
        <div className="flex items-center gap-2">
          <span className="text-lg">🧠</span>
          <div className="leading-tight">
            <p className="text-sm font-bold">Game Report</p>
            <p className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--cc-mute)' }}>
              {hasEngine ? 'Stockfish 16 · depth 14' : 'Engine unavailable'}
            </p>
          </div>
        </div>
      </div>

      {/* Accuracy meters — big side-by-side */}
      <div className="grid grid-cols-2 px-4 py-4 gap-3 border-b" style={{ borderColor: 'var(--cc-border)' }}>
        {[
          { side: 'White', acc: accuracy.white, col: whiteAccCol, p: white, sw: '#fff' },
          { side: 'Black', acc: accuracy.black, col: blackAccCol, p: black, sw: '#1f1d1b' },
        ].map(({ side, acc, col, p, sw }) => (
          <div key={side} className="text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: sw, border: '1px solid var(--cc-border)' }} />
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cc-mute)' }}>{side}</span>
            </div>
            <div className="text-3xl font-bold tabnum leading-none" style={{ color: col }}>{acc}</div>
            <div className="text-xs mt-1" style={{ color: 'var(--cc-mute)' }}>accuracy</div>
            {p && (
              <p className="mt-2 text-xs truncate" style={{ color: 'var(--cc-mute)' }}>
                {p.username} <span>({p.rating})</span>
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Breakdown — vertical list, chess.com identical */}
      <div className="px-2 py-1.5">
        <div className="grid grid-cols-[1fr_36px_36px] gap-x-2 px-2 pb-1 text-[10px] uppercase tracking-wider" style={{ color: 'var(--cc-mute)' }}>
          <span></span>
          <span className="text-center">W</span>
          <span className="text-center">B</span>
        </div>
        {BREAKDOWN_ORDER.map((k) => {
          const meta = CLASS_META[k];
          const w = classifications.white?.[k] || 0;
          const b = classifications.black?.[k] || 0;
          const anyHits = (w + b) > 0;
          return (
            <div key={k} className="grid grid-cols-[1fr_36px_36px] gap-x-2 items-center px-2 py-1 rounded transition-colors" style={{ opacity: anyHits ? 1 : 0.5 }}>
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="inline-flex items-center justify-center text-[10px] font-bold rounded-full shrink-0"
                  style={{ width: 20, height: 20, backgroundColor: meta.color, color: meta.textOnColor }}
                >
                  {meta.short || '·'}
                </span>
                <span className="text-sm truncate" style={{ color: anyHits ? meta.color : 'var(--cc-ink)' }}>{meta.label}</span>
              </div>
              <span className="text-center text-sm font-bold tabnum">{w}</span>
              <span className="text-center text-sm font-bold tabnum">{b}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Per-move detail card ─────────────────────────────────────
function MoveDetail({ analysis }) {
  if (!analysis) return null;
  const meta = CLASS_META[analysis.classification] || CLASS_META.good;
  return (
    <div className="rounded-md p-3" style={{ backgroundColor: 'var(--cc-surface)', border: '1px solid var(--cc-border)' }}>
      <div className="flex items-center justify-between mb-3 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="inline-flex items-center justify-center text-xs font-bold rounded-full shrink-0"
            style={{ width: 26, height: 26, backgroundColor: meta.color, color: meta.textOnColor }}
          >
            {meta.short || '·'}
          </span>
          <span className="font-mono font-bold text-lg truncate">{analysis.san}</span>
        </div>
        <span className="text-xs font-bold uppercase tracking-wider shrink-0" style={{ color: meta.color }}>
          {meta.label}
        </span>
      </div>
      <div className="space-y-1 text-xs">
        <Row label="Evaluation" value={fmtEval(analysis.evaluation)} bold />
        {analysis.bestMove && analysis.bestMove !== analysis.san && (
          <Row label="Engine's best" value={analysis.bestMove} valueColor="#95cd6e" bold mono />
        )}
        {analysis.cpLoss > 0 && (
          <Row label="Centipawn loss" value={`-${(analysis.cpLoss / 100).toFixed(2)}`} valueColor={analysis.cpLoss >= 100 ? '#fa412d' : '#ed9b54'} bold />
        )}
        {typeof analysis.accuracy === 'number' && (
          <Row label="Move accuracy" value={`${analysis.accuracy}%`} />
        )}
      </div>
    </div>
  );
}

function Row({ label, value, valueColor, bold, mono }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="flex justify-between">
      <span style={{ color: 'var(--cc-mute)' }}>{label}</span>
      <span className={`${bold ? 'font-bold' : ''} ${mono ? 'font-mono' : ''} tabnum`} style={valueColor ? { color: valueColor } : undefined}>{value}</span>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────
export default function Analysis() {
  const { id } = useParams();
  const [game, setGame] = useState(null);
  const [analysis, setAnalysis] = useState([]);
  const [accuracy, setAccuracy] = useState({ white: 0, black: 0 });
  const [classifications, setClassifications] = useState({ white: {}, black: {} });
  const [opening, setOpening] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [boardFlipped, setBoardFlipped] = useState(false);
  const [hasEngine, setHasEngine] = useState(true);

  const { fen, moves, currentMoveIndex, initGame, goToMove, goToPrev, goToNext, goToStart, goToEnd } = useGameStore();

  useEffect(() => {
    if (!id) { setLoading(false); return; }
    (async () => {
      try {
        const { data } = await api.get(`/games/${id}`);
        setGame(data);
        setOpening(data.opening);
        initGame(data, 'white', true);
      } catch { toast.error('Game not found'); }
      finally { setLoading(false); }
    })();
  }, [id]);

  useEffect(() => { if (id) runAnalysis(); }, [id]);

  const runAnalysis = async (force = false) => {
    setAnalysisLoading(true);
    try {
      const { data } = await api.get(`/games/${id}/analysis${force ? '?force=1' : ''}`);
      const list = data.analysis || [];
      setAnalysis(list);
      setAccuracy(data.accuracy || { white: 0, black: 0 });
      setClassifications(data.classifications || { white: {}, black: {} });
      setHasEngine(data.hasEngine !== false);
      if (data.opening) setOpening(data.opening);
      if (list.length > 0 && currentMoveIndex < 0) goToMove(0);
    } catch {
      toast.error('Analysis failed. Make sure Stockfish is running on the server.');
    } finally {
      setAnalysisLoading(false);
    }
  };

  const handleKeyDown = useCallback((e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft')       goToPrev();
    else if (e.key === 'ArrowRight') goToNext();
    else if (e.key === 'ArrowUp')    goToStart();
    else if (e.key === 'ArrowDown')  goToEnd();
    else if (e.key.toLowerCase() === 'f') setBoardFlipped((v) => !v);
  }, [goToPrev, goToNext, goToStart, goToEnd]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const exportPGN = () => {
    if (!game?.pgn) return;
    const blob = new Blob([game.pgn], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `game-${id}.pgn`; a.click();
  };

  // Derived values
  const evalData = analysis.map((a, i) => ({ move: i + 1, eval: clampEval(a.evaluation), san: a.san }));
  const currentAnalysis = currentMoveIndex >= 0 ? analysis[currentMoveIndex] : null;
  const currentMeta = currentAnalysis ? (CLASS_META[currentAnalysis.classification] || CLASS_META.good) : null;
  const currentMove = currentMoveIndex >= 0 ? moves[currentMoveIndex] : null;

  // Engine arrow color matches classification severity
  const arrowColor = !currentAnalysis ? 'rgba(149,205,110,0.85)'
    : currentAnalysis.classification === 'blunder'    ? 'rgba(250,65,45,0.90)'
    : currentAnalysis.classification === 'mistake'    ? 'rgba(237,155,84,0.90)'
    : currentAnalysis.classification === 'inaccuracy' ? 'rgba(245,210,76,0.90)'
    : 'rgba(149,205,110,0.85)';
  const showArrow = !!currentAnalysis?.bestMoveUci
    && !['best', 'brilliant', 'great', 'excellent', 'book'].includes(currentAnalysis.classification);
  const bestArrow = showArrow
    ? [[currentAnalysis.bestMoveUci.slice(0, 2), currentAnalysis.bestMoveUci.slice(2, 4), arrowColor]]
    : [];

  // Circular badge on destination square (chess.com style)
  const destBadge = (currentMeta && currentMeta.short && currentMove?.to)
    ? { square: currentMove.to, glyph: currentMeta.short, bg: currentMeta.color, color: currentMeta.textOnColor }
    : null;

  if (!id) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <h2 className="text-2xl font-bold mb-2">Game Review</h2>
        <p style={{ color: 'var(--cc-mute)' }}>Pick a game from your history to analyze it.</p>
        <Link to="/games" className="btn-primary mt-5 inline-block">View My Games</Link>
      </div>
    );
  }
  if (loading) return <div className="min-h-screen flex items-center justify-center" style={{ color: 'var(--cc-mute)' }}>Loading…</div>;

  const orientation = boardFlipped ? 'black' : 'white';
  const hasAnalysis = analysis.length > 0;
  const movesWithClass = moves.map((m, i) => ({ ...m, classification: analysis[i]?.classification }));

  return (
    <div className="min-h-screen px-4 py-4" style={{ backgroundColor: 'var(--cc-bg)', color: 'var(--cc-ink)' }}>
      <div className="mx-auto" style={{ maxWidth: 1480 }}>

        {/* ── Top bar ── */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <Link to="/games" className="btn-ghost text-sm">← Games</Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold leading-tight">Game Review</h1>
            {opening && (
              <p className="text-xs mt-0.5" style={{ color: 'var(--cc-mute)' }}>
                <span style={{ color: '#94baca' }}>{opening.name}</span> <span style={{ color: '#67676a' }}>({opening.eco})</span>
              </p>
            )}
          </div>
          <button onClick={exportPGN} className="btn-secondary text-xs py-1.5 px-3">Export PGN</button>
          <button onClick={() => setBoardFlipped((v) => !v)} className="btn-ghost text-xs">Flip (F)</button>
          <button onClick={() => runAnalysis(true)} disabled={analysisLoading} className="btn-primary text-xs py-1.5 px-3">
            {analysisLoading ? 'Analyzing…' : hasAnalysis ? 'Re-analyze' : 'Run Analysis'}
          </button>
        </div>

        {/* Engine-missing warning */}
        {hasAnalysis && !hasEngine && (
          <div className="mb-4 px-3 py-2 rounded-md flex items-center gap-2 text-xs"
            style={{ backgroundColor: 'rgba(247,194,69,0.10)', border: '1px solid rgba(247,194,69,0.3)' }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#f5d24c' }} />
            <span>
              <b>Stockfish engine not available</b> — showing placeholder data. Restart the backend
              to load the bundled WASM engine, or install Stockfish system-wide.
            </span>
          </div>
        )}

        <div className="grid gap-4" style={{ gridTemplateColumns: 'minmax(0,1fr) 400px' }}>

          {/* ── Board column ── */}
          <div className="flex flex-col items-center">
            {/* Top player + accuracy chip */}
            <div className="w-full max-w-[700px] flex items-center justify-between mb-2 px-1">
              <PlayerCard user={orientation === 'white' ? game?.blackPlayer : game?.whitePlayer} color={orientation === 'white' ? 'black' : 'white'} compact />
              {hasAnalysis && (
                <span className="text-xs px-2 py-0.5 rounded font-bold tabnum" style={{ backgroundColor: '#3a3633' }}>
                  {orientation === 'white' ? accuracy.black : accuracy.white}% acc
                </span>
              )}
            </div>

            {/* Eval bar + Board */}
            <div className="flex gap-2 w-full max-w-[730px]">
              {hasAnalysis && (
                <div className="hidden md:flex">
                  <EvalBar cp={currentAnalysis?.evaluation ?? 0} />
                </div>
              )}
              <div className="flex-1 relative rounded-md overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.35)] ring-1 ring-black/40">
                {fen && (
                  <ChessBoard
                    fen={fen}
                    orientation={orientation}
                    interactive={false}
                    lastMove={currentMove ? { from: currentMove.from, to: currentMove.to } : null}
                    arrows={bestArrow}
                    destBadge={destBadge}
                  />
                )}
              </div>
            </div>

            {/* Bottom player */}
            <div className="w-full max-w-[700px] flex items-center justify-between mt-2 px-1">
              <PlayerCard user={orientation === 'white' ? game?.whitePlayer : game?.blackPlayer} color={orientation === 'white' ? 'white' : 'black'} compact />
              {hasAnalysis && (
                <span className="text-xs px-2 py-0.5 rounded font-bold tabnum" style={{ backgroundColor: '#3a3633' }}>
                  {orientation === 'white' ? accuracy.white : accuracy.black}% acc
                </span>
              )}
            </div>

            {/* Nav controls */}
            <div className="flex items-center gap-1.5 mt-3 px-2 py-1.5 rounded-md" style={{ backgroundColor: 'var(--cc-surface)', border: '1px solid var(--cc-border)' }}>
              <NavBtn onClick={goToStart}  title="Start">⏮</NavBtn>
              <NavBtn onClick={goToPrev}   title="Prev (←)">◀</NavBtn>
              <span className="px-3 text-xs tabnum" style={{ color: 'var(--cc-mute)' }}>
                {currentMoveIndex + 1}<span style={{ color: '#67676a' }}> / {moves.length}</span>
              </span>
              <NavBtn onClick={goToNext}  title="Next (→)">▶</NavBtn>
              <NavBtn onClick={goToEnd}   title="End">⏭</NavBtn>
            </div>

            {/* Eval graph */}
            {hasAnalysis && evalData.length > 1 && (
              <div className="w-full max-w-[700px] mt-4 rounded-md p-3" style={{ backgroundColor: 'var(--cc-surface)', border: '1px solid var(--cc-border)' }}>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: 'var(--cc-mute)' }}>Evaluation</p>
                  <p className="text-xs tabnum" style={{ color: 'var(--cc-mute)' }}>{fmtEval(currentAnalysis?.evaluation ?? 0)}</p>
                </div>
                <ResponsiveContainer width="100%" height={110}>
                  <AreaChart
                    data={evalData}
                    margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
                    onClick={(d) => { if (d?.activePayload?.[0]) goToMove(d.activePayload[0].payload.move - 1); }}
                  >
                    <defs>
                      <linearGradient id="evGradTop" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#eeeed2" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#eeeed2" stopOpacity={0.30} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="move" hide />
                    <YAxis domain={[-1000, 1000]} hide />
                    <Tooltip
                      content={({ active, payload, label }) =>
                        active && payload?.length ? (
                          <div className="rounded px-2 py-1 text-xs" style={{ backgroundColor: '#3a3633', border: '1px solid var(--cc-border)' }}>
                            <div style={{ color: 'var(--cc-mute)' }}>Move {label} — {payload[0].payload.san}</div>
                            <div className="font-bold tabnum">{fmtEval(payload[0].value)}</div>
                          </div>
                        ) : null
                      }
                    />
                    <ReferenceLine y={0} stroke="rgba(255,255,255,0.20)" />
                    {currentMoveIndex >= 0 && (
                      <ReferenceLine x={currentMoveIndex + 1} stroke="rgba(255,255,255,0.40)" strokeDasharray="3 2" />
                    )}
                    <Area type="monotone" dataKey="eval" stroke="#eeeed2" strokeWidth={1.5} fill="url(#evGradTop)" dot={false} activeDot={{ r: 3, fill: '#eeeed2' }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* ── Right column ── */}
          <aside className="flex flex-col gap-3">
            {hasAnalysis ? (
              <GameReport
                accuracy={accuracy}
                classifications={classifications}
                white={game?.whitePlayer}
                black={game?.blackPlayer}
                hasEngine={hasEngine}
              />
            ) : !analysisLoading && (
              <div className="rounded-md p-4 text-center text-sm" style={{ backgroundColor: 'var(--cc-surface)', border: '1px dashed var(--cc-border)' }}>
                <p className="mb-3" style={{ color: 'var(--cc-mute)' }}>Analyze this game to see classifications.</p>
                <button onClick={() => runAnalysis(false)} className="btn-primary text-sm">Run Stockfish Analysis</button>
              </div>
            )}

            {analysisLoading && (
              <div className="rounded-md p-4 text-center" style={{ backgroundColor: 'var(--cc-surface)' }}>
                <div className="text-2xl animate-pulse mb-1">♔</div>
                <p className="text-sm" style={{ color: 'var(--cc-mute)' }}>Analyzing with Stockfish…</p>
              </div>
            )}

            <MoveDetail analysis={currentAnalysis} />

            {/* Move list */}
            <div className="rounded-md flex flex-col" style={{ backgroundColor: 'var(--cc-surface)', border: '1px solid var(--cc-border)', minHeight: 280 }}>
              <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--cc-border)' }}>
                <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--cc-mute)' }}>Moves</p>
              </div>
              <div className="flex-1 overflow-hidden p-1.5">
                <MoveList moves={movesWithClass} currentIndex={currentMoveIndex} onMoveClick={goToMove} className="h-full" />
              </div>
            </div>

            {/* Game info */}
            {game && (
              <div className="rounded-md p-3 space-y-1 text-xs" style={{ backgroundColor: 'var(--cc-surface)', border: '1px solid var(--cc-border)' }}>
                <Row label="Result"       value={game.result ? (game.result === 'draw' ? '½-½' : game.result === 'white' ? '1-0' : '0-1') : 'Ongoing'} bold />
                <Row label="Reason"       value={game.resultReason} />
                <Row label="Time control" value={game.timeControl} />
                <Row label="Moves"        value={moves.length} />
                <Row label="Type"         value={game.rated ? 'Rated' : game.gameType === 'bot' ? 'vs Bot' : 'Casual'} />
                <Row label="Date"         value={game.startedAt ? new Date(game.startedAt).toLocaleString() : null} />
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

function NavBtn({ children, ...props }) {
  return (
    <button {...props} className="w-9 h-9 flex items-center justify-center text-base rounded transition-colors hover:bg-[#454340]" style={{ color: 'var(--cc-ink)' }}>
      {children}
    </button>
  );
}

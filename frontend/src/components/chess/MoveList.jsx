import { useEffect, useRef } from 'react';

// Chess.com classification palette — keep in sync with Analysis.jsx CLASS_META
const CLASS = {
  brilliant:  { ch: '!!', color: '#1baaa6', textOnColor: '#fff', rowTint: 'rgba(27,170,166,0.10)' },
  great:      { ch: '!',  color: '#5c8bb0', textOnColor: '#fff', rowTint: 'rgba(92,139,176,0.10)' },
  best:       { ch: '★',  color: '#95cd6e', textOnColor: '#1f1d1b', rowTint: 'rgba(149,205,110,0.10)' },
  excellent:  { ch: '✓',  color: '#95bd6c', textOnColor: '#1f1d1b', rowTint: 'rgba(149,189,108,0.08)' },
  good:       { ch: '',   color: '#94baca', textOnColor: '#1f1d1b', rowTint: 'transparent' },
  book:       { ch: '⤺',  color: '#d5a47d', textOnColor: '#1f1d1b', rowTint: 'rgba(213,164,125,0.10)' },
  inaccuracy: { ch: '?!', color: '#f5d24c', textOnColor: '#1f1d1b', rowTint: 'rgba(245,210,76,0.12)' },
  mistake:    { ch: '?',  color: '#ed9b54', textOnColor: '#1f1d1b', rowTint: 'rgba(237,155,84,0.14)' },
  blunder:    { ch: '??', color: '#fa412d', textOnColor: '#fff', rowTint: 'rgba(250,65,45,0.16)' },
  normal:     { ch: '',   color: '#94baca', textOnColor: '#1f1d1b', rowTint: 'transparent' },
};

function MoveCell({ ply, isActive, onClick, refForActive }) {
  if (!ply) return <div className="flex-1" />;
  const k = ply.classification;
  const meta = k ? CLASS[k] : null;

  return (
    <button
      ref={isActive ? refForActive : null}
      onClick={() => onClick?.(ply.index)}
      className="group flex flex-1 items-center justify-between gap-1 px-2 py-1 rounded transition-colors text-left"
      style={{
        backgroundColor: isActive
          ? 'rgba(149,205,110,0.25)'                                  // chess.com selected-move green tint
          : (meta?.rowTint && meta.rowTint !== 'transparent' ? meta.rowTint : 'transparent'),
        boxShadow: isActive ? 'inset 0 0 0 1px #95cd6e' : 'none',
      }}
    >
      <span className="font-mono text-sm">{ply.san}</span>
      {meta?.ch && (
        <span
          className="inline-flex items-center justify-center text-[9px] font-bold rounded-full shrink-0"
          style={{ width: 16, height: 16, backgroundColor: meta.color, color: meta.textOnColor }}
        >
          {meta.ch}
        </span>
      )}
    </button>
  );
}

export default function MoveList({ moves, currentIndex, onMoveClick, className = '' }) {
  const containerRef = useRef(null);
  const activeRef = useRef(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [currentIndex]);

  const pairs = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({
      number: Math.floor(i / 2) + 1,
      white: moves[i]     ? { ...moves[i],     index: i     } : null,
      black: moves[i + 1] ? { ...moves[i + 1], index: i + 1 } : null,
    });
  }

  if (pairs.length === 0) {
    return (
      <div className={`flex items-center justify-center text-xs ${className}`} style={{ color: 'var(--cc-mute)' }}>
        No moves yet
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`overflow-y-auto ${className}`}>
      <div className="divide-y divide-cc-border/40">
        {pairs.map(({ number, white, black }) => (
          <div key={number} className="flex items-center gap-1 px-1 py-0.5 odd:bg-cc-surface2/40">
            <span className="w-7 shrink-0 text-right text-xs tabnum" style={{ color: 'var(--cc-mute)' }}>{number}.</span>
            <MoveCell ply={white} isActive={white?.index === currentIndex} onClick={onMoveClick} refForActive={activeRef} />
            <MoveCell ply={black} isActive={black?.index === currentIndex} onClick={onMoveClick} refForActive={activeRef} />
          </div>
        ))}
      </div>
    </div>
  );
}

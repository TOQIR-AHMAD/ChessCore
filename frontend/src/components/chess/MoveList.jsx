import { useEffect, useRef } from 'react';

export default function MoveList({ moves, currentIndex, onMoveClick, className = '' }) {
  const containerRef = useRef(null);
  const activeRef = useRef(null);

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [currentIndex]);

  // Group moves into pairs (white + black)
  const movePairs = [];
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({
      number: Math.floor(i / 2) + 1,
      white: { san: moves[i]?.san, index: i },
      black: moves[i + 1] ? { san: moves[i + 1].san, index: i + 1 } : null,
    });
  }

  return (
    <div ref={containerRef} className={`overflow-y-auto font-mono text-sm ${className}`}>
      <div className="space-y-0.5">
        {movePairs.map(({ number, white, black }) => (
          <div key={number} className="flex items-center gap-1">
            <span className="w-8 text-muted shrink-0 text-right">{number}.</span>
            <button
              ref={white.index === currentIndex ? activeRef : null}
              onClick={() => onMoveClick?.(white.index)}
              className={`flex-1 text-left px-2 py-0.5 rounded transition-colors ${
                white.index === currentIndex
                  ? 'bg-gold text-charcoal font-semibold'
                  : 'hover:bg-charcoal-700'
              }`}
            >
              {white.san}
            </button>
            {black ? (
              <button
                ref={black.index === currentIndex ? activeRef : null}
                onClick={() => onMoveClick?.(black.index)}
                className={`flex-1 text-left px-2 py-0.5 rounded transition-colors ${
                  black.index === currentIndex
                    ? 'bg-gold text-charcoal font-semibold'
                    : 'hover:bg-charcoal-700'
                }`}
              >
                {black.san}
              </button>
            ) : (
              <div className="flex-1" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

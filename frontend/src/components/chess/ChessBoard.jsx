import { useState, useCallback, useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';

const BOARD_THEMES = {
  // chess.com "Green" board — eeeed2 / 779952
  classic: {
    lightSquareStyle: { backgroundColor: '#eeeed2' },
    darkSquareStyle:  { backgroundColor: '#779952' },
  },
  tournament: {
    lightSquareStyle: { backgroundColor: '#eeeed2' },
    darkSquareStyle:  { backgroundColor: '#779952' },
  },
  dark: {
    lightSquareStyle: { backgroundColor: '#8ca2ad' },
    darkSquareStyle: { backgroundColor: '#4f6f7e' },
  },
  marble: {
    lightSquareStyle: { backgroundColor: '#e8e0d0' },
    darkSquareStyle: { backgroundColor: '#5a7a6a' },
  },
  blue: {
    lightSquareStyle: { backgroundColor: '#cdd6e0' },
    darkSquareStyle: { backgroundColor: '#4a6fa5' },
  },
};

const PROMOTION_PIECES = [
  { piece: 'q', label: 'Queen',  glyphWhite: '♕', glyphBlack: '♛' },
  { piece: 'r', label: 'Rook',   glyphWhite: '♖', glyphBlack: '♜' },
  { piece: 'b', label: 'Bishop', glyphWhite: '♗', glyphBlack: '♝' },
  { piece: 'n', label: 'Knight', glyphWhite: '♘', glyphBlack: '♞' },
];

// Chess.com-style classification badge on the destination square.
// Circular colored disc with a white ring, anchored to the top-right corner
// of the target square but clamped so it never overflows the board.
function DestBadge({ square, glyph, bg, color, orientation }) {
  if (!square || square.length < 2) return null;
  const file = square.charCodeAt(0) - 'a'.charCodeAt(0); // 0..7
  const rank = parseInt(square[1], 10) - 1;              // 0..7
  const col = orientation === 'white' ? file : 7 - file;
  const row = orientation === 'white' ? 7 - rank : rank;

  const BADGE = 9; // % of board width — the badge's diameter
  // Desired anchor: top-right corner of the destination square, with a slight
  // outward overlap.  When the square is on an outer file/rank that overlap
  // would push the badge outside the board (and the board has overflow-hidden
  // for the rounded corners), so we clamp into [0, 100-BADGE].
  const rawLeft = (col + 1) * 12.5 - BADGE * 0.55;
  const rawTop  = row * 12.5 - BADGE * 0.45;
  const left = Math.max(0, Math.min(100 - BADGE, rawLeft));
  const top  = Math.max(0, Math.min(100 - BADGE, rawTop));

  return (
    <div
      className="absolute z-20 pointer-events-none rounded-full flex items-center justify-center font-bold"
      style={{
        left: `${left}%`,
        top:  `${top}%`,
        width:  `${BADGE}%`,
        aspectRatio: '1 / 1',
        backgroundColor: bg || '#95cd6e',
        color: color || '#1f1d1b',
        border: '2.5px solid #ffffff',
        boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
        fontSize: 'clamp(10px, 1.4vw, 18px)',
        lineHeight: 1,
      }}
    >
      {glyph}
    </div>
  );
}

function isPromotionAttempt(chess, from, to) {
  const piece = chess.get(from);
  if (!piece || piece.type !== 'p') return false;
  const targetRank = to[1];
  return (piece.color === 'w' && targetRank === '8') || (piece.color === 'b' && targetRank === '1');
}

export default function ChessBoard({
  fen,
  orientation = 'white',
  onMove,
  interactive = true,
  lastMove = null,
  theme = 'classic',
  showCoordinates = true,
  highlightMoves = true,
  arrows = null,            // [[from, to, color]] — engine best move etc.
  destBadge = null,         // { square, glyph, bg, color } — classification badge on destination square
}) {
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [optionSquares, setOptionSquares] = useState({});
  const [pendingPromotion, setPendingPromotion] = useState(null); // { from, to, color }

  const chess = useMemo(() => {
    const c = new Chess();
    try { c.load(fen); } catch {}
    return c;
  }, [fen]);

  const themeStyles = BOARD_THEMES[theme] || BOARD_THEMES.classic;

  const lastMoveHighlight = useMemo(() => {
    if (!lastMove) return {};
    // chess.com last-move yellow #f6f669 ~50% over the square
    return {
      [lastMove.from]: { background: 'rgba(246,246,105,0.45)' },
      [lastMove.to]:   { background: 'rgba(246,246,105,0.55)' },
    };
  }, [lastMove]);

  const getMoveOptions = useCallback((square) => {
    if (!interactive) return false;
    const moves = chess.moves({ square, verbose: true });
    if (!moves.length) return false;

    const squares = {};
    moves.forEach(({ to }) => {
      const isCapture = chess.get(to);
      // chess.com legal-move dots: thick ring on captures, small filled dot on empties
      squares[to] = {
        background: isCapture
          ? 'radial-gradient(circle, rgba(0,0,0,0) 70%, rgba(0,0,0,0.18) 70%, rgba(0,0,0,0.18) 76%, rgba(0,0,0,0) 76%)'
          : 'radial-gradient(circle, rgba(0,0,0,0.22) 22%, rgba(0,0,0,0) 22%)',
      };
    });
    // Selected-from square — chess.com green tint
    squares[square] = { background: 'rgba(129,182,76,0.55)' };
    return squares;
  }, [chess, interactive]);

  const tryMove = useCallback((from, to, promotion) => {
    const gameCopy = new Chess(chess.fen());
    const move = gameCopy.move({ from, to, promotion });
    if (!move) return false;
    onMove(move.san, move);
    setSelectedSquare(null);
    setOptionSquares({});
    return true;
  }, [chess, onMove]);

  const initiateMove = useCallback((from, to) => {
    if (isPromotionAttempt(chess, from, to)) {
      // Verify at least one promotion variant is legal before opening picker.
      const probe = new Chess(chess.fen());
      const probed = probe.move({ from, to, promotion: 'q' });
      if (!probed) return false;
      setPendingPromotion({ from, to, color: chess.turn() });
      return true;
    }
    return tryMove(from, to);
  }, [chess, tryMove]);

  const onSquareClick = useCallback((square) => {
    if (!interactive || !onMove || pendingPromotion) return;

    if (selectedSquare) {
      if (initiateMove(selectedSquare, square)) return;
      setSelectedSquare(null);
      setOptionSquares({});
    }

    const piece = chess.get(square);
    if (piece && (chess.turn() === piece.color)) {
      setSelectedSquare(square);
      if (highlightMoves) {
        setOptionSquares(getMoveOptions(square) || {});
      }
    }
  }, [chess, selectedSquare, interactive, onMove, highlightMoves, getMoveOptions, initiateMove, pendingPromotion]);

  const onDrop = useCallback((sourceSquare, targetSquare, piece) => {
    if (!interactive || !onMove || pendingPromotion) return false;
    if (piece[1]?.toLowerCase() === 'p' && isPromotionAttempt(chess, sourceSquare, targetSquare)) {
      const probe = new Chess(chess.fen());
      if (!probe.move({ from: sourceSquare, to: targetSquare, promotion: 'q' })) return false;
      setPendingPromotion({ from: sourceSquare, to: targetSquare, color: chess.turn() });
      return true;
    }
    return tryMove(sourceSquare, targetSquare);
  }, [chess, interactive, onMove, tryMove, pendingPromotion]);

  const finalisePromotion = useCallback((pieceCode) => {
    if (!pendingPromotion) return;
    tryMove(pendingPromotion.from, pendingPromotion.to, pieceCode);
    setPendingPromotion(null);
  }, [pendingPromotion, tryMove]);

  const cancelPromotion = useCallback(() => setPendingPromotion(null), []);

  const checkHighlight = useMemo(() => {
    if (!chess.inCheck()) return {};
    const board = chess.board();
    let kingSquare = null;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === 'k' && p.color === chess.turn()) {
          const files = 'abcdefgh';
          kingSquare = files[c] + (8 - r);
        }
      }
    }
    if (!kingSquare) return {};
    return { [kingSquare]: { background: 'rgba(239, 68, 68, 0.6)' } };
  }, [chess]);

  const customSquareStyles = {
    ...lastMoveHighlight,
    ...optionSquares,
    ...checkHighlight,
  };

  return (
    <div className="w-full aspect-square relative">
      <Chessboard
        position={fen}
        onSquareClick={onSquareClick}
        onPieceDrop={onDrop}
        boardOrientation={orientation}
        customLightSquareStyle={themeStyles.lightSquareStyle}
        customDarkSquareStyle={themeStyles.darkSquareStyle}
        customSquareStyles={customSquareStyles}
        showBoardNotation={showCoordinates}
        arePiecesDraggable={interactive && !pendingPromotion}
        customArrows={Array.isArray(arrows) ? arrows : []}
        animationDuration={150}
      />

      {/* Classification badge floating on the destination square */}
      {destBadge && destBadge.square && (
        <DestBadge
          square={destBadge.square}
          glyph={destBadge.glyph}
          bg={destBadge.bg}
          color={destBadge.color}
          orientation={orientation}
        />
      )}

      {pendingPromotion && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-black/60"
          onClick={cancelPromotion}
        >
          <div
            className="rounded-2xl border border-charcoal-600 bg-charcoal-800 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-cream/60">
              Promote to
            </p>
            <div className="flex gap-2">
              {PROMOTION_PIECES.map(({ piece, label, glyphWhite, glyphBlack }) => (
                <button
                  key={piece}
                  type="button"
                  onClick={() => finalisePromotion(piece)}
                  title={label}
                  className="flex h-16 w-16 items-center justify-center rounded-xl bg-charcoal-700 text-4xl text-cream transition-colors hover:bg-forest/40"
                >
                  {pendingPromotion.color === 'w' ? glyphWhite : glyphBlack}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={cancelPromotion}
              className="mt-3 w-full text-center text-xs text-cream/50 hover:text-cream"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

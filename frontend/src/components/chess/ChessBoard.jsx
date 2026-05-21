import { useState, useCallback, useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';

const BOARD_THEMES = {
  classic: {
    lightSquareStyle: { backgroundColor: '#f0d9b5' },
    darkSquareStyle: { backgroundColor: '#b58863' },
  },
  tournament: {
    lightSquareStyle: { backgroundColor: '#eeeed2' },
    darkSquareStyle: { backgroundColor: '#769656' },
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
    return {
      [lastMove.from]: { background: 'rgba(255, 255, 0, 0.3)' },
      [lastMove.to]: { background: 'rgba(255, 255, 0, 0.45)' },
    };
  }, [lastMove]);

  const getMoveOptions = useCallback((square) => {
    if (!interactive) return false;
    const moves = chess.moves({ square, verbose: true });
    if (!moves.length) return false;

    const squares = {};
    moves.forEach(({ to }) => {
      const isCapture = chess.get(to);
      squares[to] = {
        background: isCapture
          ? 'radial-gradient(circle, rgba(201,162,39,0.5) 85%, transparent 85%)'
          : 'radial-gradient(circle, rgba(201,162,39,0.35) 30%, transparent 30%)',
        borderRadius: '50%',
      };
    });
    squares[square] = { background: 'rgba(201, 162, 39, 0.4)' };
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
        animationDuration={150}
      />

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

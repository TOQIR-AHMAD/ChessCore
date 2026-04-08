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

  const chess = useMemo(() => {
    const c = new Chess();
    try { c.load(fen); } catch {}
    return c;
  }, [fen]);

  const themeStyles = BOARD_THEMES[theme] || BOARD_THEMES.classic;

  // Highlight last move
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

  const onSquareClick = useCallback((square) => {
    if (!interactive || !onMove) return;

    if (selectedSquare) {
      // Clicked the same square — deselect
      if (square === selectedSquare) {
        setSelectedSquare(null);
        setOptionSquares({});
        return;
      }

      // Try to make a move from selected → clicked
      const gameCopy = new Chess(chess.fen());
      const move = gameCopy.move({ from: selectedSquare, to: square, promotion: 'q' });
      if (move) {
        onMove(move.san, move);
        setSelectedSquare(null);
        setOptionSquares({});
        return;
      }

      // Move failed — check if clicked square has another friendly piece; if so, re-select it
      const piece = chess.get(square);
      if (piece && chess.turn() === piece.color) {
        setSelectedSquare(square);
        setOptionSquares(highlightMoves ? getMoveOptions(square) || {} : {});
        return;
      }

      // Clicked empty square or enemy piece with no valid move — deselect
      setSelectedSquare(null);
      setOptionSquares({});
      return;
    }

    // Nothing selected yet — select if it's a friendly piece
    const piece = chess.get(square);
    if (piece && chess.turn() === piece.color) {
      setSelectedSquare(square);
      if (highlightMoves) {
        setOptionSquares(getMoveOptions(square) || {});
      }
    }
  }, [chess, selectedSquare, interactive, onMove, highlightMoves, getMoveOptions]);

  const onDrop = useCallback((sourceSquare, targetSquare, piece) => {
    if (!interactive || !onMove) return false;

    const gameCopy = new Chess(chess.fen());
    const promotion = piece[1]?.toLowerCase() === 'p' &&
      ((targetSquare[1] === '8' && chess.turn() === 'w') || (targetSquare[1] === '1' && chess.turn() === 'b'))
      ? 'q' : undefined;

    const move = gameCopy.move({ from: sourceSquare, to: targetSquare, promotion });
    if (!move) return false;

    onMove(move.san, move);
    setSelectedSquare(null);
    setOptionSquares({});
    return true;
  }, [chess, interactive, onMove]);

  const checkHighlight = useMemo(() => {
    if (!chess.inCheck()) return {};
    // Find king position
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
    <div className="w-full aspect-square">
      <Chessboard
        position={fen}
        onSquareClick={onSquareClick}
        onPieceDrop={onDrop}
        boardOrientation={orientation}
        customLightSquareStyle={themeStyles.lightSquareStyle}
        customDarkSquareStyle={themeStyles.darkSquareStyle}
        customSquareStyles={customSquareStyles}
        showBoardNotation={showCoordinates}
        arePiecesDraggable={interactive}
        animationDuration={150}
      />
    </div>
  );
}

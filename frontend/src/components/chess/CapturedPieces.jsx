import { useMemo } from 'react';
import { Chess } from 'chess.js';

const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9 };

const PIECE_SYMBOLS = {
  white: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕' },
  black: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' },
};

function countCaptures(fen) {
  const chess = new Chess(fen);
  const board = chess.board();

  const onBoard = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  const initial = { p: 8, n: 2, b: 2, r: 2, q: 1 };

  board.forEach(row => row.forEach(sq => {
    if (sq && sq.type !== 'k') onBoard[sq.color][sq.type]++;
  }));

  const captured = {
    w: Object.fromEntries(Object.keys(initial).map(k => [k, initial[k] - onBoard.b[k]])),
    b: Object.fromEntries(Object.keys(initial).map(k => [k, initial[k] - onBoard.w[k]])),
  };

  return captured;
}

export default function CapturedPieces({ fen, color }) {
  const captures = useMemo(() => countCaptures(fen), [fen]);
  const pieces = captures[color === 'white' ? 'w' : 'b'];

  const material = Object.entries(pieces).reduce((sum, [type, count]) => sum + PIECE_VALUES[type] * count, 0);
  const oppMaterial = Object.entries(captures[color === 'white' ? 'b' : 'w']).reduce((sum, [type, count]) => sum + PIECE_VALUES[type] * count, 0);
  const advantage = material - oppMaterial;

  const symbols = PIECE_SYMBOLS[color === 'white' ? 'black' : 'white'];

  const pieceList = Object.entries(pieces)
    .filter(([, count]) => count > 0)
    .sort(([a], [b]) => PIECE_VALUES[a] - PIECE_VALUES[b])
    .flatMap(([type, count]) => Array(count).fill(symbols[type]));

  return (
    <div className="flex items-center gap-1 min-h-6">
      <span className="text-sm leading-none tracking-tight">{pieceList.join('')}</span>
      {advantage > 0 && (
        <span className="text-xs text-gold font-medium">+{advantage}</span>
      )}
    </div>
  );
}

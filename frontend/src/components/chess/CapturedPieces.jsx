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
  board.forEach((row) => row.forEach((sq) => {
    if (sq && sq.type !== 'k') onBoard[sq.color][sq.type]++;
  }));
  return {
    w: Object.fromEntries(Object.keys(initial).map((k) => [k, initial[k] - onBoard.b[k]])),
    b: Object.fromEntries(Object.keys(initial).map((k) => [k, initial[k] - onBoard.w[k]])),
  };
}

export default function CapturedPieces({ fen, color }) {
  const captures = useMemo(() => countCaptures(fen), [fen]);
  const mine = captures[color === 'white' ? 'w' : 'b'];
  const opp  = captures[color === 'white' ? 'b' : 'w'];

  const mineMaterial = Object.entries(mine).reduce((s, [t, c]) => s + PIECE_VALUES[t] * c, 0);
  const oppMaterial  = Object.entries(opp ).reduce((s, [t, c]) => s + PIECE_VALUES[t] * c, 0);
  const advantage = mineMaterial - oppMaterial;

  // Show pieces I captured (= my opponent's color set)
  const symbols = PIECE_SYMBOLS[color === 'white' ? 'black' : 'white'];

  const pieceList = Object.entries(mine)
    .filter(([, c]) => c > 0)
    .sort(([a], [b]) => PIECE_VALUES[a] - PIECE_VALUES[b])
    .flatMap(([type, count]) => Array(count).fill(symbols[type]));

  return (
    <div className="flex items-center gap-1 text-cc-mute min-h-[20px]">
      <span className="text-base leading-none tracking-tighter">{pieceList.join('')}</span>
      {advantage > 0 && (
        <span className="text-xs font-semibold text-cc-ink">+{advantage}</span>
      )}
    </div>
  );
}

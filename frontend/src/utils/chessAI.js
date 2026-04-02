import { Chess } from 'chess.js';

// Piece values
const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// Piece-square tables for positional bonuses (from white's perspective)
const PST = {
  p: [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 25, 25, 10,  5,  5,
     0,  0,  0, 20, 20,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-20,-20, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  n: [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  b: [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  r: [
     0,  0,  0,  0,  0,  0,  0,  0,
     5, 10, 10, 10, 10, 10, 10,  5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
     0,  0,  0,  5,  5,  0,  0,  0,
  ],
  q: [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  k: [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20,
  ],
};

function getPSTValue(piece, square) {
  const files = 'abcdefgh';
  const file = files.indexOf(square[0]);
  const rank = parseInt(square[1]) - 1;
  const table = PST[piece.type];
  if (!table) return 0;
  // For black pieces, mirror the table
  const idx = piece.color === 'w' ? (7 - rank) * 8 + file : rank * 8 + file;
  return piece.color === 'w' ? table[idx] : -table[idx];
}

function evaluateBoard(chess) {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? -99999 : 99999;
  if (chess.isDraw()) return 0;

  let score = 0;
  const board = chess.board();

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const files = 'abcdefgh';
      const square = files[c] + (r + 1);
      const value = PIECE_VALUES[piece.type] || 0;
      const pst = getPSTValue(piece, square);
      score += piece.color === 'w' ? value + pst : -(value + pst);
    }
  }
  return score;
}

function minimax(chess, depth, alpha, beta, maximizing) {
  if (depth === 0 || chess.isGameOver()) return evaluateBoard(chess);

  const moves = chess.moves();

  if (maximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = minimax(chess, depth - 1, alpha, beta, false);
      chess.undo();
      maxEval = Math.max(maxEval, val);
      alpha = Math.max(alpha, val);
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = minimax(chess, depth - 1, alpha, beta, true);
      chess.undo();
      minEval = Math.min(minEval, val);
      beta = Math.min(beta, val);
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

// Level 1: random move
// Level 2: greedy (1-ply)
// Level 3: minimax depth 2
// Level 4: minimax depth 3
// Level 5: minimax depth 3 + better eval
// Level 6: minimax depth 4

export function getBestMove(fen, level = 3) {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (!moves.length) return null;

  // Level 1: pure random
  if (level === 1) {
    const randomMoves = moves.filter(m => m.flags.includes('c') || m.flags.includes('e'));
    if (randomMoves.length && Math.random() < 0.7) {
      return randomMoves[Math.floor(Math.random() * randomMoves.length)].san;
    }
    return moves[Math.floor(Math.random() * moves.length)].san;
  }

  // Level 2: captures only (greedy), occasionally random
  if (level === 2) {
    const captures = moves.filter(m => m.captured);
    if (captures.length && Math.random() < 0.8) {
      captures.sort((a, b) =>
        (PIECE_VALUES[b.captured] || 0) - (PIECE_VALUES[a.captured] || 0)
      );
      return captures[0].san;
    }
    return moves[Math.floor(Math.random() * moves.length)].san;
  }

  const depth = level === 3 ? 2 : level === 4 ? 3 : level === 5 ? 3 : 4;
  const isMaximizing = chess.turn() === 'w';

  let bestMove = null;
  let bestVal = isMaximizing ? -Infinity : Infinity;

  // Shuffle moves for variety at equal evaluations
  const shuffled = [...moves].sort(() => Math.random() - 0.5);

  for (const move of shuffled) {
    chess.move(move.san);
    const val = minimax(chess, depth - 1, -Infinity, Infinity, !isMaximizing);
    chess.undo();

    if (isMaximizing ? val > bestVal : val < bestVal) {
      bestVal = val;
      bestMove = move.san;
    }
  }

  return bestMove || moves[0].san;
}

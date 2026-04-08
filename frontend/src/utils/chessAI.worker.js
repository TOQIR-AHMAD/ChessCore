// Web Worker — runs minimax off the main thread so the UI never freezes
import { getBestMove } from './chessAI.js';

self.onmessage = (e) => {
  const { fen, level } = e.data;
  try {
    const move = getBestMove(fen, level);
    self.postMessage({ move, error: null });
  } catch (err) {
    self.postMessage({ move: null, error: err.message });
  }
};

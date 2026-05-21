import { create } from 'zustand';
import { Chess } from 'chess.js';

export const useGameStore = create((set, get) => ({
  game: null,        // Game data from DB
  chess: null,       // chess.js instance
  fen: null,
  pgn: null,
  moves: [],
  currentMoveIndex: -1,
  clock: { white: 0, black: 0, turn: 'w', seq: 0 },
  playerColor: null, // 'white' | 'black'
  isSpectator: false,
  drawOffer: null,
  gameOver: null,
  isGameActive: false,

  initGame: (gameData, playerColor, isSpectator = false) => {
    const chess = new Chess();
    if (gameData.pgn) {
      try { chess.loadPgn(gameData.pgn); } catch {}
    }
    const moves = chess.history({ verbose: true });
    set({
      game: gameData,
      chess,
      fen: chess.fen(),
      pgn: chess.pgn(),
      moves,
      currentMoveIndex: moves.length - 1,
      playerColor,
      isSpectator,
      isGameActive: !gameData.result,
      gameOver: gameData.result ? { result: gameData.result, reason: gameData.resultReason } : null,
    });
  },

  applyMove: (moveData) => {
    const { chess } = get();
    if (!chess) return;
    try {
      chess.move(moveData.san);
      const moves = chess.history({ verbose: true });
      set({
        fen: chess.fen(),
        pgn: chess.pgn(),
        moves,
        currentMoveIndex: moves.length - 1,
      });
    } catch (err) {
      console.error('Failed to apply move:', err);
    }
  },

  updateClock: (incoming) => {
    if (!incoming) return;
    const current = get().clock;
    // Reject stale snapshots. A clock_sync emitted before a move-induced
    // switchTurn would otherwise rewind the clock visibly.
    if (typeof incoming.seq === 'number' && typeof current.seq === 'number' && incoming.seq < current.seq) {
      return;
    }
    set({ clock: { ...current, ...incoming } });
  },

  setGameOver: (gameOver) => set({ gameOver, isGameActive: false }),

  setDrawOffer: (offer) => set({ drawOffer: offer }),

  // Analysis navigation
  goToMove: (index) => {
    const { moves } = get();
    // Clamp into [-1, moves.length-1] so a stale index from a navigation
    // event that fires while moves[] grows doesn't read past the end.
    const target = Math.max(-1, Math.min(index, moves.length - 1));
    const chess = new Chess();
    for (let i = 0; i <= target; i++) {
      const m = moves[i];
      if (!m?.san) break;
      const applied = chess.move(m.san);
      if (!applied) break;
    }
    set({ currentMoveIndex: target, fen: chess.fen() });
  },

  goToPrev: () => {
    const { currentMoveIndex } = get();
    if (currentMoveIndex > 0) get().goToMove(currentMoveIndex - 1);
  },

  goToNext: () => {
    const { currentMoveIndex, moves } = get();
    if (currentMoveIndex < moves.length - 1) get().goToMove(currentMoveIndex + 1);
  },

  goToStart: () => {
    set({ currentMoveIndex: -1, fen: new Chess().fen() });
  },

  goToEnd: () => {
    const { moves } = get();
    if (moves.length > 0) get().goToMove(moves.length - 1);
  },

  reset: () => set({
    game: null, chess: null, fen: null, pgn: null,
    moves: [], currentMoveIndex: -1,
    clock: { white: 0, black: 0, turn: 'w', seq: 0 },
    playerColor: null, isSpectator: false,
    drawOffer: null, gameOver: null, isGameActive: false,
  }),
}));

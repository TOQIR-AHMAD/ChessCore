import { Chess } from 'chess.js';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

class StockfishService {
  constructor() {
    this.engine = null;
    this.isReady = false;
    this.queue = [];
    this.currentResolve = null;
    this.buffer = '';
  }

  start() {
    try {
      this.engine = spawn('stockfish', [], { stdio: ['pipe', 'pipe', 'pipe'] });
      this.engine.on('error', (err) => {
        console.warn('Stockfish not available:', err.message, '— analysis will use fallback');
        this.engine = null;
        this.isReady = false;
      });
      this._setup();
    } catch (err) {
      console.warn('Stockfish binary not found, analysis will be limited');
      this.engine = null;
    }
  }

  _setup() {
    if (!this.engine) return;

    this.engine.stdout.on('data', (data) => {
      this.buffer += data.toString();
      const lines = this.buffer.split('\n');
      this.buffer = lines.pop();
      for (const line of lines) {
        this._handleLine(line.trim());
      }
    });

    this.engine.stderr.on('data', (data) => {
      console.error('Stockfish error:', data.toString());
    });

    this.engine.on('close', () => {
      this.isReady = false;
      console.log('Stockfish process closed');
    });

    this.engine.stdin.write('uci\n');
  }

  _handleLine(line) {
    if (line === 'uciok') {
      this.engine.stdin.write('isready\n');
    } else if (line === 'readyok') {
      this.isReady = true;
      this._processQueue();
    } else if (line.startsWith('bestmove') && this.currentResolve) {
      const parts = line.split(' ');
      const bestMove = parts[1];
      this.currentResolve({ bestMove, evaluation: this._lastEval });
      this.currentResolve = null;
      this._lastEval = null;
      this._processQueue();
    } else if (line.includes('score cp')) {
      const match = line.match(/score cp (-?\d+)/);
      if (match) this._lastEval = parseInt(match[1]);
    } else if (line.includes('score mate')) {
      const match = line.match(/score mate (-?\d+)/);
      if (match) this._lastEval = match[1] > 0 ? 10000 : -10000;
    }
  }

  _processQueue() {
    if (this.queue.length > 0 && !this.currentResolve) {
      const { command, resolve } = this.queue.shift();
      this.currentResolve = resolve;
      this.engine.stdin.write(command);
    }
  }

  analyzePosition(fen, depth = 15) {
    if (!this.engine || !this.isReady) {
      return Promise.resolve({ bestMove: null, evaluation: 0 });
    }

    return new Promise((resolve) => {
      const command = `position fen ${fen}\ngo depth ${depth}\n`;
      this.queue.push({ command, resolve });
      if (!this.currentResolve) this._processQueue();
    });
  }

  async analyzeGame(moves) {
    const chess = new Chess();
    const analysis = [];

    for (let i = 0; i < moves.length; i++) {
      const move = moves[i];
      try {
        chess.move(move.san);
        const fen = chess.fen();
        const result = await this.analyzePosition(fen, 12);

        const prevEval = i > 0 ? analysis[i - 1].evaluation : 0;
        const cpLoss = Math.abs((result.evaluation || 0) - prevEval);

        let classification = 'normal';
        if (cpLoss >= 300) classification = 'blunder';
        else if (cpLoss >= 150) classification = 'mistake';
        else if (cpLoss >= 50) classification = 'inaccuracy';

        analysis.push({
          moveNumber: move.moveNumber,
          san: move.san,
          fen,
          evaluation: result.evaluation || 0,
          bestMove: result.bestMove,
          cpLoss,
          classification,
        });
      } catch {
        analysis.push({
          moveNumber: move.moveNumber,
          san: move.san,
          fen: chess.fen(),
          evaluation: 0,
          bestMove: null,
          cpLoss: 0,
          classification: 'normal',
        });
      }
    }

    return analysis;
  }

  stop() {
    if (this.engine) {
      this.engine.stdin.write('quit\n');
      this.engine = null;
    }
  }
}

// Fallback analysis without stockfish
export function analyzeGameFallback(moves) {
  const chess = new Chess();
  return moves.map((move, i) => {
    try {
      chess.move(move.san);
    } catch {}
    return {
      moveNumber: move.moveNumber,
      san: move.san,
      fen: chess.fen(),
      evaluation: 0,
      bestMove: null,
      cpLoss: 0,
      classification: 'normal',
    };
  });
}

const stockfishService = new StockfishService();
stockfishService.start();

export default stockfishService;

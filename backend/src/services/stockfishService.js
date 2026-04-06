import { Chess } from 'chess.js';
import { spawn } from 'child_process';

const DEFAULT_DEPTH = Number(process.env.ANALYSIS_DEPTH || 16);
const DEFAULT_THREADS = Number(process.env.STOCKFISH_THREADS || 2);
const DEFAULT_HASH = Number(process.env.STOCKFISH_HASH_MB || 128);

function classifyMove(cpLoss) {
  if (cpLoss >= 300) return 'blunder';
  if (cpLoss >= 150) return 'mistake';
  if (cpLoss >= 60) return 'inaccuracy';
  if (cpLoss <= 15) return 'best';
  return 'normal';
}

function normalizeEvalForSide(evaluation, sideToMove) {
  const cp = Number.isFinite(evaluation) ? evaluation : 0;
  return sideToMove === 'w' ? cp : -cp;
}

class StockfishService {
  constructor() {
    this.engine = null;
    this.isReady = false;
    this.queue = [];
    this.currentJob = null;
    this.buffer = '';
    this.currentInfo = { bestMove: null, evaluation: 0 };
  }

  start() {
    try {
      this.engine = spawn('stockfish', [], { stdio: ['pipe', 'pipe', 'pipe'] });
      this.engine.on('error', (err) => {
        console.warn('Stockfish not available:', err.message, '- analysis will use fallback');
        this.engine = null;
        this.isReady = false;
      });
      this._setup();
    } catch (err) {
      console.warn('Stockfish binary not found, analysis will use fallback');
      this.engine = null;
      this.isReady = false;
    }
  }

  _setup() {
    if (!this.engine) return;

    this.engine.stdout.on('data', (data) => {
      this.buffer += data.toString();
      const lines = this.buffer.split('\n');
      this.buffer = lines.pop();
      for (const line of lines) this._handleLine(line.trim());
    });

    this.engine.stderr.on('data', (data) => {
      console.error('Stockfish error:', data.toString());
    });

    this.engine.on('close', () => {
      this.isReady = false;
      this.engine = null;
    });

    this.engine.stdin.write('uci\n');
  }

  _handleLine(line) {
    if (line === 'uciok') {
      this.engine.stdin.write(`setoption name Threads value ${DEFAULT_THREADS}\n`);
      this.engine.stdin.write(`setoption name Hash value ${DEFAULT_HASH}\n`);
      this.engine.stdin.write('isready\n');
      return;
    }

    if (line === 'readyok') {
      this.isReady = true;
      this._processQueue();
      return;
    }

    if (line.startsWith('info ')) {
      const pvMatch = line.match(/\spv\s+([a-h][1-8][a-h][1-8][qrbn]?)/);
      if (pvMatch) this.currentInfo.bestMove = pvMatch[1];

      const cpMatch = line.match(/score cp (-?\d+)/);
      if (cpMatch) this.currentInfo.evaluation = parseInt(cpMatch[1], 10);

      const mateMatch = line.match(/score mate (-?\d+)/);
      if (mateMatch) {
        const mateValue = parseInt(mateMatch[1], 10);
        this.currentInfo.evaluation = mateValue > 0 ? 10000 - mateValue : -10000 - mateValue;
      }
      return;
    }

    if (line.startsWith('bestmove') && this.currentJob) {
      const parts = line.split(/\s+/);
      const bestMove = parts[1] && parts[1] !== '(none)' ? parts[1] : this.currentInfo.bestMove;
      const resolve = this.currentJob.resolve;
      const payload = {
        bestMove: bestMove || null,
        evaluation: this.currentInfo.evaluation ?? 0,
      };
      this.currentJob = null;
      this.currentInfo = { bestMove: null, evaluation: 0 };
      resolve(payload);
      this._processQueue();
    }
  }

  _processQueue() {
    if (!this.engine || !this.isReady || this.currentJob || this.queue.length === 0) return;
    this.currentJob = this.queue.shift();
    this.currentInfo = { bestMove: null, evaluation: 0 };
    this.engine.stdin.write(this.currentJob.command);
  }

  analyzePosition(fen, depth = DEFAULT_DEPTH) {
    if (!this.engine || !this.isReady) {
      return Promise.resolve({ bestMove: null, evaluation: 0 });
    }

    return new Promise((resolve) => {
      this.queue.push({
        resolve,
        command: `position fen ${fen}\ngo depth ${depth}\n`,
      });
      this._processQueue();
    });
  }

  async analyzeGame(moves, depth = DEFAULT_DEPTH) {
    const game = new Chess();
    const analysis = [];

    let previousPlayerAdvantage = 0;

    for (const move of moves) {
      const beforeTurn = game.turn();
      const beforeFen = game.fen();
      const preMove = await this.analyzePosition(beforeFen, depth);
      const bestMoveBefore = preMove.bestMove;

      game.move(move.san);

      const afterFen = game.fen();
      const postMove = await this.analyzePosition(afterFen, depth);
      const advantageAfter = normalizeEvalForSide(postMove.evaluation, beforeTurn);
      const cpLoss = Math.max(0, Math.round(previousPlayerAdvantage - advantageAfter));

      analysis.push({
        moveNumber: move.moveNumber,
        san: move.san,
        fen: afterFen,
        evaluation: postMove.evaluation || 0,
        bestMove: bestMoveBefore,
        cpLoss,
        classification: classifyMove(cpLoss),
      });

      previousPlayerAdvantage = normalizeEvalForSide(postMove.evaluation, game.turn());
    }

    return analysis;
  }

  stop() {
    if (!this.engine) return;
    this.engine.stdin.write('quit\n');
    this.engine = null;
    this.isReady = false;
  }
}

export function analyzeGameFallback(moves) {
  const chess = new Chess();
  return moves.map((move) => {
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

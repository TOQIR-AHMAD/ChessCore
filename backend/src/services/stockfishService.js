import { Chess } from 'chess.js';
import { spawn } from 'child_process';
import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';

const PIECE_VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// ─── Win-% (chess.com formula) ───────────────────────────────────
function winPercent(cpWhite) {
  const cp = Math.max(-1500, Math.min(1500, cpWhite));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}
function accuracyFromDrop(deltaWinPct) {
  const drop = Math.max(0, deltaWinPct);
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
}

// ─── Classification ──────────────────────────────────────────────
function classify({ cpLoss, isBest, isOnlyMove, isSacrificeKept, hasEngine }) {
  // If the engine never returned a candidate move, we can't make a real
  // judgement — mark as "normal" so the UI shows no glyph and no false
  // signals (instead of letting cpLoss==0 fall through to 'excellent'/'best').
  if (!hasEngine) return 'normal';

  if (isSacrificeKept)            return 'brilliant';
  if (isOnlyMove && cpLoss < 30)  return 'great';
  if (isBest)                     return 'best';
  if (cpLoss <= 10)               return 'excellent';
  if (cpLoss <= 30)               return 'good';
  if (cpLoss <= 80)               return 'inaccuracy';
  if (cpLoss <= 180)              return 'mistake';
  return 'blunder';
}

function isSacrifice(chessBefore, moveResult, whiteCpAfter, sideToMove) {
  if (!moveResult) return false;
  const movedPiece = PIECE_VALUE[moveResult.piece] || 0;
  const capturedPiece = moveResult.captured ? (PIECE_VALUE[moveResult.captured] || 0) : 0;
  if (movedPiece <= 1) return false;

  // Will the opponent be able to capture on the destination next?
  const probe = new Chess(chessBefore.fen());
  try {
    probe.move({ from: moveResult.from, to: moveResult.to, promotion: moveResult.promotion });
    const opponentMoves = probe.moves({ verbose: true });
    const hasAttacker = opponentMoves.some((m) => m.to === moveResult.to && m.captured);
    if (!hasAttacker) return false;
  } catch { return false; }

  const netGiveup = movedPiece - capturedPiece;
  if (netGiveup < 2) return false;

  const cpFromMoverPerspective = sideToMove === 'w' ? whiteCpAfter : -whiteCpAfter;
  return cpFromMoverPerspective >= 50;
}

function uciToSan(uci, fen) {
  if (!uci) return null;
  try {
    const c = new Chess(fen);
    const move = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined });
    return move ? move.san : null;
  } catch { return null; }
}

function validateUciAgainstFen(uci, fen) {
  if (!uci || uci === '(none)' || !fen) return null;
  try {
    const board = new Chess(fen);
    const r = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined });
    return r ? uci : null;
  } catch { return null; }
}

// ─── Resolve Stockfish engine ─────────────────────────────────────
//  Candidate 1: system `stockfish` binary (fastest if available)
//  Candidate 2: bundled WASM build at node_modules/stockfish/src/stockfish-nnue-16-single.js
//
//  The npm `stockfish` package's package.json says main='src/stockfish.js' but
//  that file isn't actually shipped — only stockfish-nnue-16-single.js exists.
//  So we resolve to it directly via createRequire + relative path.
function resolveEngineSpawn() {
  const candidates = [{ cmd: 'stockfish', args: [], label: 'system stockfish' }];

  try {
    const require_ = createRequire(import.meta.url);
    const pkgJsonPath = require_.resolve('stockfish/package.json');
    const pkgDir = path.dirname(pkgJsonPath);
    // Try the multi-threaded build first (verified working in Node on Windows),
    // then the single-threaded build as a backup. The single-threaded variant
    // appears to have a stdin/readline issue on some Node versions.
    const wasmVariants = ['stockfish-nnue-16.js', 'stockfish-nnue-16-single.js'];
    for (const variant of wasmVariants) {
      const candidate = path.join(pkgDir, 'src', variant);
      if (fs.existsSync(candidate)) {
        candidates.push({
          cmd: process.execPath,
          args: [candidate],
          label: `bundled WASM (${variant})`,
        });
      }
    }
    if (candidates.length === 1) {
      console.warn(`[stockfish] no bundled WASM files found under ${pkgDir}/src`);
    }
  } catch (err) {
    console.warn('[stockfish] could not resolve npm stockfish package:', err.message);
  }

  return candidates;
}

// ─── Engine service ──────────────────────────────────────────────
class StockfishService {
  constructor() {
    this.engine = null;
    this.isReady = false;
    this.queue = [];
    this.currentJob = null;
    this.buffer = '';
    this.lines = {}; // multipv index -> { cpWhite, pv: [uci, ...] }
    this.sideToMove = 'w';
    this.candidates = resolveEngineSpawn();
    this.candidateIndex = 0;
  }

  start() {
    this._tryNextCandidate();
  }

  _tryNextCandidate() {
    if (this.candidateIndex >= this.candidates.length) {
      console.warn('[stockfish] ✗ No engine available — analysis will return placeholder data only.');
      console.warn('[stockfish]   Install Stockfish system-wide for real analysis:');
      console.warn('[stockfish]   - Windows: https://stockfishchess.org/download/  (put stockfish.exe in PATH)');
      console.warn('[stockfish]   - macOS:   brew install stockfish');
      console.warn('[stockfish]   - Linux:   apt install stockfish');
      this.engine = null;
      this.isReady = false;
      return;
    }
    const { cmd, args, label } = this.candidates[this.candidateIndex];
    console.log(`[stockfish] Trying candidate: ${label} (${cmd} ${args.join(' ')})`);
    let engine;
    try {
      engine = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (err) {
      console.warn(`[stockfish] ✗ spawn threw for ${label}: ${err.message}`);
      this.candidateIndex += 1;
      this._tryNextCandidate();
      return;
    }

    // Bind handlers to THIS specific engine instance so that 'close'/'error'
    // events from a dead/orphaned candidate don't trash a successfully started
    // engine that replaced it.
    let settled = false;
    const giveUp = (reason) => {
      if (settled) return;
      settled = true;
      console.warn(`[stockfish] ✗ ${label} ${reason}`);
      if (this.engine === engine) {
        this.engine = null;
        this.isReady = false;
      }
      this.candidateIndex += 1;
      this._tryNextCandidate();
    };

    engine.on('error', (err) => giveUp(`failed: ${err.code || err.message}`));
    engine.on('close', (code) => {
      // Only treat close as a giveup signal if we never reached readiness.
      // Once an engine is ready, close just means it died unexpectedly later
      // and we mark unavailable (don't restart automatically — keeps things simple).
      if (this.engine !== engine) return; // it's an orphaned candidate, ignore
      if (this.isReady) {
        console.warn(`[stockfish] engine closed unexpectedly (code ${code}). Analysis disabled.`);
        this.engine = null;
        this.isReady = false;
      } else {
        giveUp(`closed before ready (code ${code})`);
      }
    });

    this.engine = engine;
    this._setup(engine);

    // Readiness probe — if 'uciok' + 'readyok' don't arrive within 20s, give up
    // and try the next candidate.
    const startupTimer = setTimeout(() => {
      if (!this.isReady && this.engine === engine) {
        try { engine.kill(); } catch {}
        giveUp('did not respond within 20s');
      }
    }, 20000);
    engine._sfStartupTimer = startupTimer;
  }

  _setup(engine) {
    if (!engine) return;
    engine.stdout.on('data', (data) => {
      this.buffer += data.toString();
      const lines = this.buffer.split('\n');
      this.buffer = lines.pop();
      for (const l of lines) this._handleLine(l.trim(), engine);
    });
    engine.stderr.on('data', (d) => process.stderr.write(`[sf stderr] ${d}`));
    engine.stdin.write('uci\n');
  }

  _handleLine(line, engine) {
    // If a stale candidate is still spewing output after we moved on, ignore.
    if (engine && this.engine !== engine) return;

    // Echo handshake lines so the user can see whether the engine is alive.
    if (!this.isReady && line && !line.startsWith('info ')) {
      console.log(`[stockfish] < ${line}`);
    }
    if (line === 'uciok') {
      engine.stdin.write('setoption name MultiPV value 3\n');
      engine.stdin.write('isready\n');
      return;
    }
    if (line === 'readyok') {
      if (!this.isReady) console.log('[stockfish] ✓ engine ready');
      this.isReady = true;
      if (engine?._sfStartupTimer) { clearTimeout(engine._sfStartupTimer); engine._sfStartupTimer = null; }
      this._processQueue();
      return;
    }

    if (line.startsWith('info ') && this.currentJob) {
      const mpvMatch  = line.match(/\bmultipv (\d+)\b/);
      const cpMatch   = line.match(/score cp (-?\d+)/);
      const mateMatch = line.match(/score mate (-?\d+)/);
      const pvMatch   = line.match(/\bpv (.+)$/);
      if (!mpvMatch || !pvMatch) return;
      const mpv = parseInt(mpvMatch[1], 10);

      let cpSide;
      if (cpMatch)  cpSide = parseInt(cpMatch[1], 10);
      else if (mateMatch) {
        const m = parseInt(mateMatch[1], 10);
        cpSide = m > 0 ? 10000 - m : -10000 - m;
      } else return;

      const cpWhite = this.sideToMove === 'w' ? cpSide : -cpSide;
      const pv = pvMatch[1].split(/\s+/);
      this.lines[mpv] = { cpWhite, pv };
      return;
    }

    if (line.startsWith('bestmove') && this.currentJob) {
      const job = this.currentJob;
      this.currentJob = null;
      const collected = this.lines;
      this.lines = {};

      const pvList = Object.entries(collected)
        .sort(([a], [b]) => Number(a) - Number(b))
        .map(([, v]) => v);

      const top = pvList[0];
      const bestUci = top && validateUciAgainstFen(top.pv[0], job.fen) ? top.pv[0] : null;

      job.resolve({
        bestMoveUci: bestUci,
        cpWhite: top ? top.cpWhite : null,
        pvList,
      });
      this._processQueue();
    }
  }

  _processQueue() {
    if (!this.engine || !this.isReady || this.currentJob || this.queue.length === 0) return;
    this.currentJob = this.queue.shift();
    this.lines = {};
    this.sideToMove = new Chess(this.currentJob.fen).turn();
    this.engine.stdin.write(this.currentJob.command);
  }

  // Wait up to `ms` for the engine to become ready. Resolves true if ready,
  // false if still not ready (no engine candidate worked).
  async _waitForReady(ms = 30000) {
    if (this.isEngineAvailable()) return true;
    if (this.candidateIndex >= this.candidates.length && !this.engine) return false;
    const start = Date.now();
    while (Date.now() - start < ms) {
      if (this.isEngineAvailable()) return true;
      if (this.candidateIndex >= this.candidates.length && !this.engine) return false;
      await new Promise((r) => setTimeout(r, 200));
    }
    return false;
  }

  async analyzePosition(fen, depth = 14) {
    // If the engine is still starting up, wait for it (up to 30s). Only return
    // empty data if all candidates have actually failed.
    const ready = await this._waitForReady();
    if (!ready) {
      return { bestMoveUci: null, cpWhite: null, pvList: [] };
    }
    return new Promise((resolve) => {
      this.queue.push({ command: `position fen ${fen}\ngo depth ${depth}\n`, resolve, fen });
      this._processQueue();
    });
  }

  isEngineAvailable() {
    return !!(this.engine && this.isReady);
  }

  async analyzeGame(moves, depth = 14) {
    const analysis = [];
    const chess = new Chess();
    const hasEngine = this.isEngineAvailable();

    // Evaluate the start position (white-relative cp) for the very first move's "before" eval.
    let beforeEval = await this.analyzePosition(chess.fen(), depth);

    for (let i = 0; i < moves.length; i++) {
      const move = moves[i];
      const sideToMove = chess.turn();
      const fenBefore  = chess.fen();
      const moveResult = chess.move(move.san);

      if (!moveResult) {
        analysis.push({
          moveNumber: move.moveNumber, san: move.san, fen: chess.fen(),
          evaluation: 0, bestMove: null, bestMoveUci: null,
          cpLoss: 0, classification: 'normal', accuracy: 100,
          isCheck: false, isCapture: false,
        });
        continue;
      }

      const fenAfter  = chess.fen();
      const afterEval = await this.analyzePosition(fenAfter, depth);

      // If engine has no data for either position, we can't compute cpLoss.
      const cpBeforeW = beforeEval.cpWhite;
      const cpAfterW  = afterEval.cpWhite;
      const haveBoth  = cpBeforeW !== null && cpAfterW !== null;

      const cpLoss = !haveBoth ? 0
        : sideToMove === 'w'
          ? Math.max(0, cpBeforeW - cpAfterW)
          : Math.max(0, cpAfterW - cpBeforeW);

      // Did the move match the engine's #1 from the position before the move?
      const bestUci   = beforeEval.bestMoveUci;
      const playerUci = moveResult.from + moveResult.to + (moveResult.promotion || '');
      const isBest    = !!(bestUci && bestUci === playerUci);

      // Only move? Top-PV → 2nd-PV gap ≥ 200cp from mover's side.
      let isOnlyMove = false;
      if (beforeEval.pvList && beforeEval.pvList.length >= 2) {
        const cp1 = beforeEval.pvList[0].cpWhite;
        const cp2 = beforeEval.pvList[1].cpWhite;
        const gap = sideToMove === 'w' ? (cp1 - cp2) : (cp2 - cp1);
        isOnlyMove = gap >= 200;
      }

      const chessBefore = new Chess(fenBefore);
      const isSacrificeKept = haveBoth
        && isSacrifice(chessBefore, moveResult, cpAfterW, sideToMove)
        && cpLoss <= 30;

      // Per-move accuracy via win-% (only when engine gave us numbers).
      let moveAccuracy = 100;
      if (haveBoth) {
        const wpBefore = sideToMove === 'w' ? winPercent(cpBeforeW) : 100 - winPercent(cpBeforeW);
        const wpAfter  = sideToMove === 'w' ? winPercent(cpAfterW)  : 100 - winPercent(cpAfterW);
        moveAccuracy = accuracyFromDrop(wpBefore - wpAfter);
      }

      const classification = classify({
        cpLoss,
        isBest,
        isOnlyMove,
        isSacrificeKept,
        hasEngine: haveBoth,
      });

      analysis.push({
        moveNumber: move.moveNumber,
        san: move.san,
        fen: fenAfter,
        evaluation: cpAfterW ?? 0,
        bestMove:    bestUci ? uciToSan(bestUci, fenBefore) : null,
        bestMoveUci: bestUci || null,
        bestMoveFromFen: fenBefore,    // so the UI can draw arrows on the position BEFORE the move
        cpLoss,
        classification,
        accuracy: Math.round(moveAccuracy),
        isCheck:   moveResult.san?.includes('+'),
        isCapture: !!moveResult.captured,
      });

      beforeEval = afterEval;
    }

    return { analysis, hasEngine };
  }

  stop() {
    if (this.engine) {
      try { this.engine.stdin.write('quit\n'); } catch {}
      this.engine = null;
      this.isReady = false;
    }
  }
}

// ─── Fallback ─────────────────────────────────────────────────────
export function analyzeGameFallback(moves) {
  const chess = new Chess();
  const analysis = moves.map((move) => {
    let san = move.san, isCheck = false, isCapture = false, fen = chess.fen();
    try {
      const r = chess.move(move.san);
      if (r) { san = r.san; isCapture = !!r.captured; isCheck = r.san?.includes('+'); }
      fen = chess.fen();
    } catch {}
    return {
      moveNumber: move.moveNumber, san, fen,
      evaluation: 0, bestMove: null, bestMoveUci: null,
      cpLoss: 0, classification: 'normal', accuracy: 100,
      isCheck, isCapture,
    };
  });
  return { analysis, hasEngine: false };
}

const stockfishService = new StockfishService();
stockfishService.start();
export default stockfishService;

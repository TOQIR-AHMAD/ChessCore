import { motion } from 'framer-motion';

function evalToPercent(cp) {
  // Convert centipawns to board percentage (white's advantage)
  if (cp >= 10000) return 95;
  if (cp <= -10000) return 5;
  // Sigmoid-like mapping
  const pct = 50 + (50 * cp) / (Math.abs(cp) + 200);
  return Math.max(5, Math.min(95, pct));
}

function formatEval(cp) {
  if (cp >= 10000) return 'M';
  if (cp <= -10000) return 'M';
  return (cp / 100).toFixed(1);
}

export default function EvalBar({ evaluation = 0, orientation = 'white', className = '' }) {
  const whitePct = evalToPercent(evaluation);
  const blackPct = 100 - whitePct;

  const topPct = orientation === 'white' ? blackPct : whitePct;
  const bottomPct = orientation === 'white' ? whitePct : blackPct;

  const evalText = evaluation >= 0 ? `+${formatEval(evaluation)}` : formatEval(evaluation);

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="w-6 h-full bg-charcoal-700 rounded-full overflow-hidden relative min-h-40">
        {/* Black's portion (top) */}
        <motion.div
          className="absolute top-0 left-0 right-0 bg-charcoal-900"
          animate={{ height: `${topPct}%` }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        />
        {/* White's portion (bottom) */}
        <motion.div
          className="absolute bottom-0 left-0 right-0 bg-cream"
          animate={{ height: `${bottomPct}%` }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        />
      </div>
      <span className={`text-xs font-mono mt-1 font-bold ${evaluation >= 0 ? 'text-cream' : 'text-muted'}`}>
        {evalText}
      </span>
    </div>
  );
}

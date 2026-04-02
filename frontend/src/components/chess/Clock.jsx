import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';

function formatTime(ms) {
  if (ms <= 0) return '0:00';
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}:${mins.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export default function Clock({ timeMs, isActive, color, lowTimeThreshold = 30000 }) {
  const [displayTime, setDisplayTime] = useState(timeMs);
  const intervalRef = useRef(null);
  const lastTickRef = useRef(Date.now());

  useEffect(() => {
    setDisplayTime(timeMs);
    lastTickRef.current = Date.now();
  }, [timeMs]);

  useEffect(() => {
    if (isActive) {
      intervalRef.current = setInterval(() => {
        const now = Date.now();
        const elapsed = now - lastTickRef.current;
        lastTickRef.current = now;
        setDisplayTime(prev => Math.max(0, prev - elapsed));
      }, 100);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [isActive]);

  const isLow = displayTime <= lowTimeThreshold && displayTime > 0;
  const isEmpty = displayTime <= 0;

  return (
    <motion.div
      className={`
        flex items-center justify-center rounded-lg px-4 py-2 font-mono font-bold text-2xl tabular-nums min-w-28 transition-all duration-300
        ${isActive ? 'bg-gold text-charcoal shadow-lg shadow-gold/30' : 'bg-charcoal-700 text-cream/70'}
        ${isLow && isActive ? 'animate-pulse bg-red-600 text-white shadow-red-600/30' : ''}
        ${isEmpty ? 'bg-red-800 text-white' : ''}
      `}
      animate={isLow && isActive ? { scale: [1, 1.02, 1] } : {}}
      transition={{ duration: 0.5, repeat: Infinity }}
    >
      {formatTime(displayTime)}
    </motion.div>
  );
}

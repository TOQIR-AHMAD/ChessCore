import { useEffect, useState, useRef } from 'react';

function formatTime(ms) {
  if (ms <= 0) return '0:00';
  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  // Show tenths under 10 seconds — feels like chess.com low-time mode.
  if (totalSeconds < 10 && ms > 0) {
    const tenths = Math.floor((ms % 1000) / 100);
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${tenths}`;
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
        setDisplayTime((prev) => Math.max(0, prev - elapsed));
      }, 100);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [isActive]);

  const isLow = displayTime <= lowTimeThreshold && displayTime > 0;
  const isCritical = displayTime <= 10000 && displayTime > 0;
  const isEmpty = displayTime <= 0;

  // chess.com clock: active = bright bg, inactive = dim. Low = red flash.
  let bg = 'bg-cc-surface2 text-cc-mute';
  if (isEmpty) bg = 'bg-cc-danger text-white';
  else if (isActive && isCritical) bg = 'bg-cc-danger text-white animate-pulse';
  else if (isActive && isLow) bg = 'bg-cc-warn text-cc-bg';
  else if (isActive && color === 'white') bg = 'bg-white text-cc-bg';
  else if (isActive && color === 'black') bg = 'bg-cc-ink text-cc-bg';

  return (
    <div className={`flex items-center rounded-cc px-3 py-1.5 font-mono font-bold text-xl tabnum min-w-[88px] justify-center transition-colors ${bg}`}>
      {formatTime(displayTime)}
    </div>
  );
}

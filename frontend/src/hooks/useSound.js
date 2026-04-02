import { useCallback, useRef } from 'react';

// Simple sound synthesis using Web Audio API as fallback
function createAudioContext() {
  return new (window.AudioContext || window.webkitAudioContext)();
}

function playTone(frequency, duration, type = 'sine', volume = 0.3) {
  try {
    const ctx = createAudioContext();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    gainNode.gain.setValueAtTime(volume, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + duration);
  } catch {}
}

const SOUNDS = {
  move: () => playTone(440, 0.1, 'square', 0.2),
  capture: () => playTone(280, 0.2, 'sawtooth', 0.25),
  check: () => { playTone(600, 0.15); setTimeout(() => playTone(500, 0.15), 150); },
  castle: () => { playTone(330, 0.1); setTimeout(() => playTone(440, 0.15), 100); },
  gameEnd: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => playTone(f, 0.3), i * 200)); },
  illegal: () => playTone(220, 0.3, 'sawtooth', 0.15),
  promote: () => { [523, 659, 784].forEach((f, i) => setTimeout(() => playTone(f, 0.2), i * 100)); },
  notify: () => { playTone(880, 0.1); setTimeout(() => playTone(1047, 0.1), 150); },
  lowTime: () => playTone(880, 0.05, 'square', 0.15),
};

export function useSound() {
  const enabledRef = useRef(
    typeof window !== 'undefined'
      ? localStorage.getItem('chess-sounds') !== 'false'
      : true
  );

  const play = useCallback((soundName) => {
    if (!enabledRef.current) return;
    const fn = SOUNDS[soundName];
    if (fn) fn();
  }, []);

  const toggle = useCallback(() => {
    enabledRef.current = !enabledRef.current;
    localStorage.setItem('chess-sounds', enabledRef.current.toString());
    return enabledRef.current;
  }, []);

  return { play, toggle, enabled: enabledRef.current };
}

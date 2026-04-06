import { useEffect, useState } from 'react';
import { applyTheme, getPreferredTheme, subscribeToThemeChange } from '../utils/theme.js';

export default function ThemeToggle({ className = '' }) {
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme || getPreferredTheme());
    return subscribeToThemeChange((nextTheme) => setTheme(nextTheme));
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme);
    setTheme(nextTheme);
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`inline-flex items-center gap-2 rounded-full border border-charcoal-700 bg-charcoal-800 px-3 py-2 text-sm font-semibold text-cream/80 hover:bg-charcoal-700 ${className}`}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
    >
      <span className="text-xs uppercase tracking-[0.18em]">{theme === 'dark' ? 'Light' : 'Dark'}</span>
      <span>Mode</span>
    </button>
  );
}

const STORAGE_KEY = 'chess-app-theme';
const THEME_EVENT = 'chess-theme-change';

export function getPreferredTheme() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function applyTheme(theme) {
  const resolved = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = resolved;
  localStorage.setItem(STORAGE_KEY, resolved);
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: resolved }));
  return resolved;
}

export function initializeTheme() {
  return applyTheme(getPreferredTheme());
}

export function getStoredTheme() {
  return localStorage.getItem(STORAGE_KEY) || '';
}

export function subscribeToThemeChange(callback) {
  const handler = (event) => callback(event.detail);
  window.addEventListener(THEME_EVENT, handler);
  return () => window.removeEventListener(THEME_EVENT, handler);
}

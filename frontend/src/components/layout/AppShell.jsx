import { useState } from 'react';
import { NavLink, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../../store/authStore.js';
import { useNotificationStore } from '../../store/notificationStore.js';
import ThemeToggle from '../ThemeToggle.jsx';

const NAV = [
  { to: '/dashboard',  icon: HomeIcon,        label: 'Home' },
  { to: '/play',       icon: PlayIcon,        label: 'Play' },
  { to: '/games',      icon: GamesIcon,       label: 'Games' },
  { to: '/puzzles',    icon: PuzzleIcon,      label: 'Puzzles' },
  { to: '/learn',      icon: LearnIcon,       label: 'Learn' },
  { to: '/analysis',   icon: AnalysisIcon,    label: 'Analysis' },
  { to: '/tournaments',icon: TrophyIcon,      label: 'Tournaments' },
  { to: '/leaderboard',icon: LeaderboardIcon, label: 'Leaderboard' },
  { to: '/friends',    icon: FriendsIcon,     label: 'Friends' },
  { to: '/messages',   icon: MessageIcon,     label: 'Messages' },
];

export default function AppShell({ children }) {
  const { user, logout } = useAuthStore();
  const { unreadCount } = useNotificationStore();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-charcoal-900 text-cream">
      <aside className="hidden w-[236px] shrink-0 border-r border-charcoal-700 bg-charcoal-950 xl:flex xl:flex-col">
        <div className="px-5 py-5">
          <Link to="/dashboard" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest font-bold text-white shadow-[inset_0_-3px_0_rgba(0,0,0,0.22)]">
              C
            </div>
            <div>
              <p className="text-lg font-bold leading-none">ChessMaster</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-cream/40">Play chess</p>
            </div>
          </Link>
        </div>

        <div className="px-3">
          <Link to="/play" className="btn-primary flex w-full items-center justify-center py-3 text-sm">
            New Game
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5">
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
                  isActive ? 'bg-charcoal-700 text-cream' : 'text-cream/65 hover:bg-charcoal-800 hover:text-cream'
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="flex-1">{label}</span>
              {label === 'Messages' && unreadCount > 0 && (
                <span className="rounded-full bg-forest px-2 py-0.5 text-[11px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-charcoal-700 p-3">
          <div className="chesscom-panel p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-forest/15 text-base font-bold text-forest-light">
                {user?.avatar
                  ? <img src={user.avatar} alt="" className="h-full w-full object-cover" />
                  : user?.username?.[0]?.toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{user?.username}</p>
                <p className="truncate text-xs text-cream/45">{user?.rating ?? '--'} rapid</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link to={`/profile/${user?.username}`} className="btn-secondary px-3 py-2 text-center text-sm">
                Profile
              </Link>
              <button onClick={handleLogout} className="btn-ghost px-3 py-2 text-sm">
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-charcoal-700 bg-charcoal-900/95 backdrop-blur">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen((open) => !open)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-charcoal-700 bg-charcoal-800 xl:hidden"
              >
                <MenuIcon className="h-5 w-5" />
              </button>
              <div>
                <p className="text-lg font-semibold">Play, learn, and compete</p>
                <p className="text-xs text-cream/45">A cleaner chess lobby inspired by modern chess platforms</p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <ThemeToggle className="hidden lg:inline-flex" />
              <Link to="/play" className="btn-primary hidden sm:inline-flex">
                Play
              </Link>
              <div className="inline-flex items-center gap-2 rounded-xl border border-charcoal-700 bg-charcoal-800 px-3 py-2 text-sm text-cream/80">
                <BellIcon className="h-4 w-4" />
                <span>{unreadCount}</span>
              </div>
            </div>
          </div>
        </header>

        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="border-b border-charcoal-700 bg-charcoal-950 px-4 py-4 xl:hidden"
          >
            <div className="mb-3 grid grid-cols-2 gap-2">
              <Link to="/play" onClick={() => setMobileOpen(false)} className="btn-primary text-center text-sm">
                New Game
              </Link>
              <Link to={`/profile/${user?.username}`} onClick={() => setMobileOpen(false)} className="btn-secondary text-center text-sm">
                Profile
              </Link>
            </div>
            <nav className="grid gap-2 sm:grid-cols-2">
              {NAV.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                      isActive ? 'bg-charcoal-700 text-cream' : 'bg-charcoal-800 text-cream/70'
                    }`
                  }
                >
                  <Icon className="h-5 w-5" />
                  {label}
                </NavLink>
              ))}
            </nav>
          </motion.div>
        )}

        <main className="min-w-0 flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}

function GamesIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" /></svg>;
}
function HomeIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 11.5 12 4l9 7.5M5.5 10.5V20h13V10.5" /></svg>;
}
function PlayIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="m10 8 6 4-6 4V8Z" /><circle cx="12" cy="12" r="9" strokeWidth="1.8" /></svg>;
}
function PuzzleIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M11 4a2 2 0 1 1 4 0v1a1 1 0 0 0 1 1h2a2 2 0 0 1 2 2v2h-1a2 2 0 1 0 0 4h1v2a2 2 0 0 1-2 2h-3a1 1 0 0 1-1-1v-1a2 2 0 1 0-4 0v1a1 1 0 0 1-1 1H8a2 2 0 0 1-2-2v-3a1 1 0 0 0-1-1H4a2 2 0 1 1 0-4h1a1 1 0 0 0 1-1V8a2 2 0 0 1 2-2h3a1 1 0 0 0 1-1V4Z" /></svg>;
}
function LearnIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 6.5C5.8 5.5 8 5 10 5c1.4 0 2.7.3 4 1v13c-1.3-.7-2.6-1-4-1-2 0-4.2.5-6 1.5V6.5Zm16 0c-1.8-1-4-1.5-6-1.5v13c2 .1 4.2.6 6 1.5V6.5Z" /></svg>;
}
function AnalysisIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M5 19V9m7 10V5m7 14v-7" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 19h18" /></svg>;
}
function TrophyIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 4h8v3a4 4 0 0 1-8 0V4Zm1 10h6v2a3 3 0 0 1-6 0v-2Zm-3-8H4a3 3 0 0 0 3 3M18 6h2a3 3 0 0 1-3 3" /></svg>;
}
function LeaderboardIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="2" strokeWidth="1.8" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 15v-4m4 4V9m4 6v-2" /></svg>;
}
function FriendsIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3" strokeWidth="1.8" /><circle cx="17" cy="10" r="2.5" strokeWidth="1.8" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 19a5 5 0 0 1 10 0m1.5-.5a4 4 0 0 1 4.5 0" /></svg>;
}
function MessageIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M7 17.5 3 20V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9.5a2 2 0 0 1-2 2H7Z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 10h8M8 14h5" /></svg>;
}
function BellIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 17H5.5l1.4-1.4a2 2 0 0 0 .6-1.4v-2.2a4.5 4.5 0 1 1 9 0v2.2c0 .5.2 1 .6 1.4L18.5 17H15Zm0 0a3 3 0 0 1-6 0" /></svg>;
}
function MenuIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 7h16M4 12h16M4 17h16" /></svg>;
}

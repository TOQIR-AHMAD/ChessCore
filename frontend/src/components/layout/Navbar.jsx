import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '../../store/authStore.js';
import NotificationBell from '../NotificationBell.jsx';

const NAV_LINKS = [
  { to: '/play', label: 'Play' },
  { to: '/puzzles', label: 'Puzzles' },
  { to: '/learn', label: 'Learn' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/tournaments', label: 'Tournaments' },
];

export default function Navbar() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <nav className="sticky top-0 z-40 bg-charcoal-900/95 backdrop-blur-sm border-b border-charcoal-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-2 shrink-0">
            <span className="text-2xl">♔</span>
            <span className="font-display text-xl font-bold text-gold">ChessMaster</span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map(link => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) => `nav-link text-sm font-medium ${isActive ? 'active' : ''}`}
              >
                {link.label}
              </NavLink>
            ))}
          </div>

          {/* Right side */}
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <NotificationBell />
                <Link to="/messages" className="btn-ghost p-2 rounded-lg hidden sm:flex">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </Link>

                {/* Profile dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setProfileOpen(!profileOpen)}
                    className="flex items-center gap-2 hover:bg-charcoal-700 rounded-lg px-2 py-1.5 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-full bg-gold/20 border border-gold/40 flex items-center justify-center text-sm font-bold text-gold overflow-hidden">
                      {user.avatar
                        ? <img src={user.avatar} alt="" className="w-full h-full object-cover" />
                        : user.username[0].toUpperCase()
                      }
                    </div>
                    <span className="hidden sm:block text-sm font-medium max-w-24 truncate">{user.username}</span>
                    <svg className="w-4 h-4 text-cream/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  <AnimatePresence>
                    {profileOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -10, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 mt-2 w-48 card shadow-xl py-1"
                        onMouseLeave={() => setProfileOpen(false)}
                      >
                        <div className="px-4 py-2 border-b border-charcoal-700">
                          <p className="text-sm font-semibold">{user.username}</p>
                          <p className="text-xs text-muted">Rating: {user.rating}</p>
                        </div>
                        <Link to={`/profile/${user.username}`} onClick={() => setProfileOpen(false)} className="block px-4 py-2 text-sm hover:bg-charcoal-700 transition-colors">Profile</Link>
                        <Link to="/friends" onClick={() => setProfileOpen(false)} className="block px-4 py-2 text-sm hover:bg-charcoal-700 transition-colors">Friends</Link>
                        <Link to="/settings" onClick={() => setProfileOpen(false)} className="block px-4 py-2 text-sm hover:bg-charcoal-700 transition-colors">Settings</Link>
                        <hr className="border-charcoal-700 my-1" />
                        <button onClick={handleLogout} className="block w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-charcoal-700 transition-colors">
                          Sign Out
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="btn-ghost text-sm">Log In</Link>
                <Link to="/register" className="btn-primary text-sm">Sign Up</Link>
              </div>
            )}

            {/* Mobile menu button */}
            <button
              className="md:hidden btn-ghost p-2"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={menuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-charcoal-700 bg-charcoal-900"
          >
            <div className="px-4 py-3 space-y-1">
              {NAV_LINKS.map(link => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) => `block nav-link ${isActive ? 'active' : ''}`}
                >
                  {link.label}
                </NavLink>
              ))}
              {user && (
                <>
                  <NavLink to="/messages" onClick={() => setMenuOpen(false)} className="block nav-link">Messages</NavLink>
                  <NavLink to="/settings" onClick={() => setMenuOpen(false)} className="block nav-link">Settings</NavLink>
                  <button onClick={handleLogout} className="block w-full text-left nav-link text-red-400">Sign Out</button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

import { NavLink, useNavigate, Link } from 'react-router-dom';
import { useState } from 'react';
import { useAuthStore } from '../../store/authStore.js';
import { useNotificationStore } from '../../store/notificationStore.js';
import { useConnectionStore } from '../../store/connectionStore.js';

// ──────────────────────────────────────────────────────────────
//  Inline coloured icons — modelled after chess.com's sidebar
// ──────────────────────────────────────────────────────────────
function I({ d, c = 'currentColor', filled = false, stroke = 1.7, ...p }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill={filled ? c : 'none'} stroke={filled ? 'none' : c} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" {...p}>
      {d}
    </svg>
  );
}

const Icons = {
  // chess.com "Play" — a knight silhouette in white
  Play: ({ active }) => (
    <svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
      <path fill={active ? '#a3c869' : '#e9e9e7'} d="M10.5 6c0-1.5 1-2.2 2-2.5l.5 2.5 2-1 1 2 2-1.5 1.5 2.5c2 2 3.5 5 3.5 8l1 5-1 1H8l-1-2 1-4c0-2 1-4 2.5-5z M11 22h11l.5 3H10.5z"/>
    </svg>
  ),
  // Puzzle piece in yellow
  Puzzles: ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill={active ? '#e8b82a' : '#f7c245'} d="M11 3a2 2 0 0 1 4 0c0 .5-.1 1-.3 1.4h2.6c.7 0 1.2.6 1.2 1.2v2.6c.4-.2.9-.3 1.4-.3a2 2 0 0 1 0 4c-.5 0-1-.1-1.4-.3v2.6c0 .7-.6 1.2-1.2 1.2H14.7c.2.4.3.9.3 1.4a2 2 0 0 1-4 0c0-.5.1-1 .3-1.4H8.2c-.7 0-1.2-.6-1.2-1.2v-2.6c-.4.2-.9.3-1.4.3a2 2 0 0 1 0-4c.5 0 1 .1 1.4.3V5.6c0-.7.6-1.2 1.2-1.2h2.6c-.2-.4-.3-.9-.3-1.4z"/>
    </svg>
  ),
  // Graduation cap in blue
  Learn: ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill={active ? '#5fa3d9' : '#7bb5e5'} d="M12 3 1 8l11 5 9-4.1V15h2V8L12 3zM5 13.2V17c0 1.7 3.1 3 7 3s7-1.3 7-3v-3.8l-7 3.2-7-3.2z"/>
    </svg>
  ),
  // Dumbbell in red — Train
  Train: ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill={active ? '#fa412d' : '#ff6b54'} d="M20.6 12 22 10.6 20.6 9.2 19.2 10.6 13.4 4.8 14.8 3.4 13.4 2 12 3.4l-1.4-1.4L9.2 3.4l1.4 1.4-5.8 5.8L3.4 9.2 2 10.6 3.4 12 2 13.4l1.4 1.4 1.4-1.4 5.8 5.8L9.2 20.6 10.6 22 12 20.6l1.4 1.4 1.4-1.4-1.4-1.4 5.8-5.8 1.4 1.4L22 13.4 20.6 12z"/>
    </svg>
  ),
  // Binoculars in green — Watch
  Watch: ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill={active ? '#81b64c' : '#a3c869'} d="M5 4h4l1 3v2H6L4 18a3 3 0 0 0 6 .5L11 9h2l1 9.5A3 3 0 0 0 20 18l-2-9h-4V7l1-3h4v2h-3l-.7 2H17v2h-2v8a1 1 0 1 1-2 0v-8h-2v8a1 1 0 1 1-2 0V9H7V7h2.7L9 5H5V4z"/>
    </svg>
  ),
  // People in purple — Community
  Community: ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill={active ? '#a78bfa' : '#c4b5fd'} d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 1a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm14 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM5 21h14v-2c0-2.7-2.7-5-7-5s-7 2.3-7 5v2zm-5 0h4v-2c0-1.4.8-2.6 2-3.5-3.4.2-6 1.9-6 3.5v2zm19 0h5v-2c0-1.6-2.6-3.3-6-3.5 1.2.9 2 2.1 2 3.5v2z"/>
    </svg>
  ),
  // Trophy — Tournaments
  Tournaments: ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill={active ? '#e8b82a' : '#f7c245'} d="M7 4h10v3h3v3a4 4 0 0 1-4 4 5 5 0 0 1-5 4 5 5 0 0 1-5-4 4 4 0 0 1-3-4V7h3V4zm10 5h2V9h-2v0zm-12 0h2V9H5v0zm5 9v2H7v2h10v-2h-3v-2h-4z"/>
    </svg>
  ),
  // Bar chart — Leaderboard
  Leaderboard: ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill={active ? '#5fa3d9' : '#7bb5e5'} d="M3 21h4V10H3v11zm7 0h4V3h-4v18zm7 0h4v-7h-4v7z"/>
    </svg>
  ),
  // Three dots — Other
  Other: ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <g fill={active ? '#e9e9e7' : '#9b9997'}>
        <circle cx="5"  cy="12" r="2"/>
        <circle cx="12" cy="12" r="2"/>
        <circle cx="19" cy="12" r="2"/>
      </g>
    </svg>
  ),
  Search: () => (<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#7c7977" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>),
  Friends: () => (<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zM3 20a7 7 0 0 1 14 0M21 8v6M18 11h6"/></svg>),
  Mail: () => (<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>),
  Bell: () => (<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 0 0-4-5.7V5a2 2 0 0 0-4 0v.3A6 6 0 0 0 6 11v3.2c0 .5-.2 1.1-.6 1.4L4 17h5m6 0v1a3 3 0 0 1-6 0v-1m6 0H9"/></svg>),
  Settings: () => (<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>),
};

const NAV = [
  { to: '/play',         icon: Icons.Play,         label: 'Play'        },
  { to: '/puzzles',      icon: Icons.Puzzles,      label: 'Puzzles'     },
  { to: '/learn',        icon: Icons.Learn,        label: 'Learn'       },
  { to: '/analysis',     icon: Icons.Train,        label: 'Train'       },
  { to: '/tournaments',  icon: Icons.Watch,        label: 'Watch'       },
  { to: '/friends',      icon: Icons.Community,    label: 'Community'   },
  { to: '/leaderboard',  icon: Icons.Leaderboard,  label: 'Leaderboard' },
  { to: '/messages',     icon: Icons.Other,        label: 'Other'       },
];

export default function AppShell({ children }) {
  const { user, logout } = useAuthStore();
  const { unreadCount } = useNotificationStore();
  const connection = useConnectionStore((s) => s.status);
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);

  const connectionColor = connection === 'connected' ? '#81b64c'
    : connection === 'connecting' ? '#f7c245'
    : connection === 'failed' ? '#fa412d'
    : '#7c7977';
  const connectionLabel = connection === 'connected' ? 'Online'
    : connection === 'connecting' ? 'Connecting…'
    : connection === 'disconnected' ? 'Reconnecting…'
    : connection === 'failed' ? 'Server offline'
    : 'Idle';

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: 'var(--cc-bg)' }}>
      {/* ── Sidebar ── */}
      <aside
        className="flex flex-col shrink-0 z-30"
        style={{
          width: 196,
          backgroundColor: 'var(--cc-surface)',
          borderRight: '1px solid var(--cc-border)',
        }}
      >
        {/* Logo */}
        <Link to="/dashboard" className="flex items-center gap-2 px-4 py-3.5 border-b" style={{ borderColor: 'var(--cc-border)' }}>
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path fill="#81b64c" d="M11 4c0-1 .8-2 2-2s2 1 2 2v1l2-1 2 2-2 1c2 1 4 4 4 7l1 5-2 1H8l-2-1 1-5c0-3 2-6 4-7L9 6l2-2 2 1V4zM9 22h14l1 4H8z"/>
          </svg>
          <div className="flex flex-col leading-none">
            <span style={{ color: 'var(--cc-ink)', fontWeight: 700, fontSize: 16 }}>ChessCore</span>
            <span style={{ color: 'var(--cc-mute)', fontSize: 10 }}>.com</span>
          </div>
        </Link>

        {/* Nav */}
        <nav className="flex-1 py-2 overflow-y-auto">
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 transition-colors ${
                  isActive ? 'bg-[#3e3a36]' : 'hover:bg-[#34312e]'
                }`
              }
              style={({ isActive }) => ({
                color: isActive ? 'var(--cc-ink)' : 'rgba(233,233,231,0.85)',
                fontWeight: 600,
                fontSize: 14,
              })}
            >
              {({ isActive }) => (
                <>
                  <Icon active={isActive} />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}

          {/* Diamond promo (chess.com has "Get 50% Off") */}
          <Link to="/settings" className="mt-2 mx-3 flex items-center gap-2.5 px-3 py-2 rounded-md hover:bg-[#34312e] transition-colors">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path fill="#5fa3d9" d="M6 3h12l4 5-10 13L2 8l4-5zm0 2.2L4.2 8H10L8 5.2H6zm10 0L14 8h5.8L18 5.2h-2zM11 8h2l-1 9-1-9z"/>
            </svg>
            <span style={{ color: '#5fa3d9', fontWeight: 700, fontSize: 13 }}>Go Premium</span>
          </Link>
        </nav>

        {/* Bottom — search, user, icon row */}
        <div className="border-t" style={{ borderColor: 'var(--cc-border)', padding: '8px 12px' }}>
          <div className="flex items-center gap-2 mb-2 px-2 py-1.5 rounded-md" style={{ backgroundColor: '#3a3633' }}>
            <Icons.Search />
            <input
              placeholder="Search"
              className="bg-transparent text-sm outline-none flex-1"
              style={{ color: 'var(--cc-ink)' }}
            />
          </div>

          <button
            onClick={() => setProfileOpen((v) => !v)}
            className="w-full flex items-center gap-2 py-1.5 px-1 rounded-md hover:bg-[#34312e]"
          >
            <div className="relative shrink-0">
              <div
                className="w-7 h-7 rounded-sm overflow-hidden flex items-center justify-center text-xs font-bold"
                style={{ backgroundColor: '#3a3633', color: 'var(--cc-ink)' }}
              >
                {user?.avatar
                  ? <img src={user.avatar} alt="" className="w-full h-full object-cover" />
                  : user?.username?.[0]?.toUpperCase() || '?'}
              </div>
              <span
                title={connectionLabel}
                className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2"
                style={{ backgroundColor: connectionColor, boxShadow: '0 0 0 2px var(--cc-surface)' }}
              />
            </div>
            <span className="text-sm font-semibold truncate" style={{ color: 'var(--cc-ink)' }}>
              {user?.username}
            </span>
          </button>

          {profileOpen && (
            <div className="mt-1 mb-1 rounded-md overflow-hidden" style={{ backgroundColor: '#3a3633', border: '1px solid var(--cc-border)' }}>
              <Link
                to={`/profile/${user?.username}`}
                className="block px-3 py-2 text-sm hover:bg-[#454340]"
                style={{ color: 'var(--cc-ink)' }}
                onClick={() => setProfileOpen(false)}
              >
                View Profile
              </Link>
              <button
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 text-sm hover:bg-[#454340]"
                style={{ color: 'var(--cc-danger)' }}
              >
                Sign Out
              </button>
            </div>
          )}

          <div className="flex items-center justify-between mt-2 px-1" style={{ color: 'var(--cc-mute)' }}>
            <Link to="/friends" className="p-1.5 hover:text-[#e9e9e7]" title="Friends"><Icons.Friends /></Link>
            <Link to="/messages" className="relative p-1.5 hover:text-[#e9e9e7]" title="Messages">
              <Icons.Mail />
              {unreadCount > 0 && (
                <span className="absolute top-0 right-0 w-3.5 h-3.5 rounded-full text-[9px] font-bold flex items-center justify-center" style={{ backgroundColor: 'var(--cc-danger)', color: 'white' }}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
            <Link to="/messages" className="relative p-1.5 hover:text-[#e9e9e7]" title="Notifications">
              <Icons.Bell />
              {unreadCount > 0 && (
                <span className="absolute top-0 right-0 w-3.5 h-3.5 rounded-full text-[9px] font-bold flex items-center justify-center" style={{ backgroundColor: 'var(--cc-danger)', color: 'white' }}>
                  1
                </span>
              )}
            </Link>
            <Link to="/settings" className="p-1.5 hover:text-[#e9e9e7]" title="Settings"><Icons.Settings /></Link>
          </div>
        </div>
      </aside>

      {/* ── Main content ── */}
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}

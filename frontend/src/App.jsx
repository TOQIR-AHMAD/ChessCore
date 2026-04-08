import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useEffect } from 'react';

import AppShell from './components/layout/AppShell.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';

import Landing     from './pages/Landing.jsx';
import Login       from './pages/Login.jsx';
import Register    from './pages/Register.jsx';
import Dashboard   from './pages/Dashboard.jsx';
import Play        from './pages/Play.jsx';
import Game        from './pages/Game.jsx';
import BotGame     from './pages/BotGame.jsx';
import Analysis    from './pages/Analysis.jsx';
import Games       from './pages/Games.jsx';
import Puzzles     from './pages/Puzzles.jsx';
import Learn       from './pages/Learn.jsx';
import Profile     from './pages/Profile.jsx';
import Leaderboard from './pages/Leaderboard.jsx';
import Friends     from './pages/Friends.jsx';
import Messages    from './pages/Messages.jsx';
import Tournaments from './pages/Tournaments.jsx';
import Settings    from './pages/Settings.jsx';

import { useAuthStore } from './store/authStore.js';
import { initSocket  }  from './services/socketService.js';

// Wrap all protected pages in the sidebar shell
function ShellLayout() {
  return (
    <ProtectedRoute>
      <AppShell>
        <Outlet />
      </AppShell>
    </ProtectedRoute>
  );
}

// Public pages that need the shell (profile, leaderboard) — no auth required
function PublicShellLayout() {
  const { user } = useAuthStore();
  // If logged in → show with shell; if not → show plain
  if (user) {
    return <AppShell><Outlet /></AppShell>;
  }
  return <Outlet />;
}

export default function App() {
  const { user, accessToken } = useAuthStore();

  useEffect(() => {
    if (user && accessToken) initSocket(accessToken);
  }, [user, accessToken]);

  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'rgb(var(--charcoal-800))',
            color: 'rgb(var(--cream))',
            border: '1px solid rgb(var(--forest) / 0.28)',
          },
          success: { iconTheme: { primary: '#81b64c', secondary: '#24281f' } },
        }}
      />

      <Routes>
        {/* ── Fully public (no shell) ── */}
        <Route path="/"         element={<Landing  />} />
        <Route path="/login"    element={<Login    />} />
        <Route path="/register" element={<Register />} />

        {/* ── Game pages (full-screen, own layout) ── */}
        <Route path="/game/bot" element={<ProtectedRoute><BotGame /></ProtectedRoute>} />
        <Route path="/game/:id" element={<ProtectedRoute><Game   /></ProtectedRoute>} />

        {/* ── Public pages that show shell when logged in ── */}
        <Route element={<PublicShellLayout />}>
          <Route path="/profile/:username" element={<Profile     />} />
          <Route path="/leaderboard"       element={<Leaderboard />} />
        </Route>

        {/* ── Protected pages inside shell ── */}
        <Route element={<ShellLayout />}>
          <Route path="/dashboard"    element={<Dashboard   />} />
          <Route path="/play"         element={<Play        />} />
          <Route path="/analysis/:id" element={<Analysis    />} />
          <Route path="/analysis"     element={<Analysis    />} />
          <Route path="/games"        element={<Games       />} />
          <Route path="/puzzles"      element={<Puzzles     />} />
          <Route path="/learn"        element={<Learn       />} />
          <Route path="/friends"      element={<Friends     />} />
          <Route path="/messages"     element={<Messages    />} />
          <Route path="/messages/:userId" element={<Messages />} />
          <Route path="/tournaments"  element={<Tournaments />} />
          <Route path="/settings"     element={<Settings    />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

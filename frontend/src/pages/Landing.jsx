import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../store/authStore.js';

const FEATURES = [
  { icon: '⚡', title: 'Lightning Fast Play', desc: 'Bullet, blitz, rapid, and classical — play at your pace against opponents worldwide.' },
  { icon: '🧩', title: 'Daily Puzzles', desc: 'Sharpen your tactical vision with thousands of puzzles rated by difficulty and theme.' },
  { icon: '📚', title: 'Interactive Lessons', desc: 'Learn openings, tactics, endgames, and strategy from beginner to advanced.' },
  { icon: '📊', title: 'Deep Analysis', desc: 'Post-game Stockfish analysis reveals your blunders, mistakes, and missed opportunities.' },
  { icon: '🏆', title: 'Tournaments', desc: 'Compete in blitz arenas and rapid championships. Climb the global leaderboard.' },
  { icon: '👥', title: 'Community', desc: 'Connect with friends, challenge players, and chat in real-time.' },
];

const STATS = [
  { value: '10M+', label: 'Games Played' },
  { value: '500K+', label: 'Active Players' },
  { value: '50K+', label: 'Puzzles' },
  { value: '200+', label: 'Lessons' },
];

export default function Landing() {
  const { user } = useAuthStore();

  return (
    <div className="min-h-screen">
      {/* Navbar */}
      <nav className="absolute top-0 left-0 right-0 z-10 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">♔</span>
            <span className="font-display text-xl font-bold text-gold">ChessMaster</span>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/dashboard" className="btn-primary">Go to Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost">Log In</Link>
                <Link to="/register" className="btn-primary">Play Free</Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
        {/* Background */}
        <div className="absolute inset-0 bg-gradient-radial from-charcoal-700/30 via-charcoal to-charcoal" />
        <div className="absolute inset-0 opacity-5">
          <div className="grid grid-cols-8 h-full">
            {Array.from({ length: 64 }).map((_, i) => (
              <div key={i} className={`${(Math.floor(i / 8) + i) % 2 === 0 ? 'bg-white' : ''}`} />
            ))}
          </div>
        </div>

        <div className="relative z-10 text-center px-4 max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div className="text-8xl mb-6 animate-pulse-slow">♔</div>
            <h1 className="font-display text-5xl sm:text-7xl font-bold mb-6 leading-tight">
              Play Chess.<br />
              <span className="text-gold">Master the Game.</span>
            </h1>
            <p className="text-xl text-cream/70 mb-10 max-w-2xl mx-auto">
              The premier online chess platform. Play live games, solve puzzles, study openings,
              and compete in tournaments — all in one beautiful place.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="flex flex-col sm:flex-row gap-4 justify-center"
          >
            <Link to="/register" className="btn-primary text-lg px-10 py-4 text-center">
              Play for Free
            </Link>
            <Link to="/login" className="btn-secondary text-lg px-10 py-4 text-center">
              Sign In
            </Link>
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.6 }}
            className="grid grid-cols-2 sm:grid-cols-4 gap-6 mt-20"
          >
            {STATS.map(({ value, label }) => (
              <div key={label} className="text-center">
                <div className="font-display text-3xl font-bold text-gold">{value}</div>
                <div className="text-sm text-cream/60 mt-1">{label}</div>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
          <svg className="w-6 h-6 text-cream/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 px-4">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="font-display text-4xl font-bold mb-4">Everything You Need to Improve</h2>
            <p className="text-cream/60 text-lg max-w-2xl mx-auto">
              From beginner lessons to grandmaster-level analysis, ChessMaster has the tools to take your game to the next level.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(({ icon, title, desc }, i) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                viewport={{ once: true }}
                className="card p-6 hover:border-gold/40 transition-colors group"
              >
                <div className="text-4xl mb-4">{icon}</div>
                <h3 className="font-display text-xl font-bold mb-2 group-hover:text-gold transition-colors">{title}</h3>
                <p className="text-cream/60">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
          >
            <h2 className="font-display text-4xl font-bold mb-6">Ready to Play?</h2>
            <p className="text-cream/60 text-lg mb-8">
              Join thousands of players improving their chess every day. Free forever.
            </p>
            <Link to="/register" className="btn-primary text-lg px-12 py-4">
              Create Free Account
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-charcoal-700 py-8 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted">
          <div className="flex items-center gap-2">
            <span>♔</span>
            <span className="font-display font-bold text-gold">ChessMaster</span>
          </div>
          <p>© {new Date().getFullYear()} ChessMaster. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

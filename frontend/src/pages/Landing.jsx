import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Chessboard } from 'react-chessboard';
import { useAuthStore } from '../store/authStore.js';
import ThemeToggle from '../components/ThemeToggle.jsx';

const HERO_FEN = 'r2q1rk1/pp1bbppp/2n1pn2/2pp4/3P4/2PBPN2/PPQ2PPP/R1B2RK1 w - - 0 9';

const FEATURES = [
  {
    id: 'play',
    overline: 'Play Online',
    title: 'Play with someone at your level.',
    body: 'Start a game in seconds, choose your favorite time control, or challenge a friend directly from the same home screen.',
    button: 'Play Online',
    to: '/register',
    preview: 'play',
  },
  {
    id: 'puzzles',
    overline: 'Solve Puzzles',
    title: 'Train your tactics every day.',
    body: 'Practice forks, pins, mating nets, and endgame ideas with a training flow that stays visible on the homepage.',
    button: 'Solve Puzzles',
    to: '/puzzles',
    preview: 'puzzles',
    reverse: true,
  },
  {
    id: 'learn',
    overline: 'Take Lessons',
    title: 'Improve with guided chess lessons.',
    body: 'Openings, strategy, endgames, and game review all sit in the same visual system as play and puzzles.',
    button: 'Start Learning',
    to: '/learn',
    preview: 'learn',
  },
  {
    id: 'watch',
    overline: 'Watch And Follow',
    title: 'Keep up with events and the chess community.',
    body: 'Surface streams, news, and tournaments the same way Chess.com does: simple, content-first, and close to the core game actions.',
    button: 'Explore Events',
    to: '/tournaments',
    preview: 'watch',
    reverse: true,
  },
];

export default function Landing() {
  const { user } = useAuthStore();

  return (
    <div className="min-h-screen bg-charcoal text-cream">
      <header className="sticky top-0 z-40 border-b border-charcoal-700 bg-charcoal-900">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-forest text-lg font-bold text-cream">
              N
            </div>
            <div className="leading-none">
              <p className="text-[22px] font-bold tracking-tight">ChessMaster</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 lg:flex">
            {['Play', 'Puzzles', 'Learn', 'Watch', 'News', 'Social', 'More'].map((item) => (
              <a key={item} href={`#${item.toLowerCase()}`} className="text-sm font-semibold text-cream/65 hover:text-cream">
                {item}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle className="hidden md:inline-flex" />
            {user ? (
              <Link to="/dashboard" className="btn-primary px-5 py-2.5">
                Play
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost hidden sm:inline-flex">
                  Log In
                </Link>
                <Link to="/register" className="btn-primary px-5 py-2.5">
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="px-4 pb-14 pt-10 sm:px-6 lg:pt-14">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.9fr_1.1fr_300px] lg:items-center">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="inline-flex items-center rounded-full bg-charcoal-800 px-4 py-1.5 text-sm font-semibold text-cream/75">
                #1 Chess Site
              </div>
              <h1 className="mt-5 max-w-md text-5xl font-bold leading-[0.95] sm:text-[64px]">
                Play chess online with over 10 million players.
              </h1>
              <p className="mt-5 max-w-md text-lg leading-8 text-cream/68">
                A much closer Chess.com-style homepage: direct headline, centered board, strong sign-up panel, and feature bands below.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to={user ? '/play' : '/register'} className="btn-primary px-8 py-4 text-center text-lg">
                  Play Online
                </Link>
                <Link to={user ? '/learn' : '/register'} className="btn-secondary px-8 py-4 text-center text-lg">
                  Learn More
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="mx-auto w-full max-w-[560px]"
            >
              <div className="overflow-hidden rounded-xl border border-charcoal-600 bg-charcoal-950 shadow-[0_24px_50px_rgba(0,0,0,0.25)]">
                <Chessboard
                  id="landing-hero-board"
                  position={HERO_FEN}
                  arePiecesDraggable={false}
                  customDarkSquareStyle={{ backgroundColor: '#769656' }}
                  customLightSquareStyle={{ backgroundColor: '#eeeed2' }}
                  boardWidth={560}
                />
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.12 }}
              className="rounded-xl border border-charcoal-700 bg-charcoal-800 p-5"
            >
              <h2 className="text-2xl font-bold">New to Chess?</h2>
              <p className="mt-2 text-sm text-cream/55">Create a free account to start playing, solving, and learning.</p>
              <div className="mt-5 space-y-3">
                <button className="flex w-full items-center justify-center rounded-lg bg-slate px-4 py-3 text-sm font-semibold text-cream hover:bg-slate-light">
                  Continue with Google
                </button>
                <button className="flex w-full items-center justify-center rounded-lg bg-slate px-4 py-3 text-sm font-semibold text-cream hover:bg-slate-light">
                  Continue with Apple
                </button>
                <button className="flex w-full items-center justify-center rounded-lg bg-slate px-4 py-3 text-sm font-semibold text-cream hover:bg-slate-light">
                  Continue with Facebook
                </button>
              </div>
              <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-[0.2em] text-cream/35">
                <span className="h-px flex-1 bg-charcoal-700" />
                Or
                <span className="h-px flex-1 bg-charcoal-700" />
              </div>
              <Link to="/register" className="btn-primary block w-full py-3 text-center text-base">
                Sign Up
              </Link>
              <p className="mt-4 text-center text-sm text-cream/55">
                Already a member?{' '}
                <Link to="/login" className="font-semibold text-forest-light hover:text-forest">
                  Log In
                </Link>
              </p>
            </motion.div>
          </div>
        </section>

        <section className="border-y border-charcoal-700 bg-charcoal-900 px-4 py-4 sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-8 gap-y-2 text-sm font-semibold text-cream/55">
            <span>Play</span>
            <span>Puzzles</span>
            <span>Lessons</span>
            <span>Watch</span>
            <span>News</span>
            <span>Social</span>
            <span>More</span>
          </div>
        </section>

        <section className="px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-7xl space-y-20">
            {FEATURES.map((feature, index) => (
              <div
                key={feature.id}
                id={feature.id}
                className={`grid gap-8 lg:grid-cols-2 lg:items-center ${feature.reverse ? 'lg:[&>*:first-child]:order-2 lg:[&>*:last-child]:order-1' : ''}`}
              >
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.4 }}
                >
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cream/45">{feature.overline}</p>
                  <h2 className="mt-3 max-w-xl text-4xl font-bold leading-tight sm:text-5xl">{feature.title}</h2>
                  <p className="mt-5 max-w-xl text-lg leading-8 text-cream/66">{feature.body}</p>
                  <Link to={feature.to} className="btn-primary mt-8 inline-flex px-6 py-3">
                    {feature.button}
                  </Link>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.4, delay: 0.05 }}
                >
                  <FeatureCard type={feature.preview} index={index} />
                </motion.div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-charcoal-900 px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-7xl">
            <div className="grid gap-8 lg:grid-cols-[1fr_360px] lg:items-center">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cream/45">Play Anywhere</p>
                <h2 className="mt-3 text-4xl font-bold sm:text-5xl">Use the app on desktop and mobile.</h2>
                <p className="mt-5 max-w-2xl text-lg leading-8 text-cream/66">
                  Chess.com keeps the app story simple and visible. This section mirrors that structure with a strong closing CTA and device-style previews.
                </p>
              </div>
              <div className="rounded-xl border border-charcoal-700 bg-charcoal-800 p-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-3xl border border-charcoal-600 bg-charcoal-900 p-3">
                    <div className="aspect-[9/18] rounded-[20px] bg-charcoal-800 p-3">
                      <div className="h-3 w-16 rounded-full bg-charcoal-600" />
                      <div className="mt-4 space-y-2">
                        <div className="rounded-xl bg-forest/20 px-3 py-3 text-sm font-semibold text-forest-light">Play</div>
                        <div className="rounded-xl bg-gold/15 px-3 py-3 text-sm font-semibold text-gold">Puzzles</div>
                        <div className="rounded-xl bg-charcoal-700 px-3 py-3 text-sm font-semibold">Learn</div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center">
                    <div className="w-full rounded-2xl border border-charcoal-600 bg-charcoal-900 p-4">
                      <div className="rounded-xl bg-charcoal-800 p-4">
                        <p className="text-sm font-semibold text-cream/55">Start Playing</p>
                        <p className="mt-2 text-3xl font-bold text-forest-light">Free</p>
                        <Link to={user ? '/dashboard' : '/register'} className="btn-primary mt-4 block w-full py-3 text-center">
                          Get Started
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function FeatureCard({ type, index }) {
  if (type === 'play' || type === 'puzzles') {
    return (
      <div className="rounded-xl border border-charcoal-700 bg-charcoal-800 p-5 shadow-[0_18px_40px_rgba(0,0,0,0.18)]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cream/45">
              {type === 'play' ? 'Featured Game' : 'Daily Puzzle'}
            </p>
            <p className="mt-1 text-xl font-bold">
              {type === 'play' ? 'Rapid Queue' : 'Mate In One'}
            </p>
          </div>
          <div className={`rounded-lg px-3 py-2 text-sm font-semibold ${type === 'play' ? 'bg-forest text-cream' : 'bg-gold/20 text-gold'}`}>
            {type === 'play' ? '10 min' : '1200'}
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border border-charcoal-600">
          <Chessboard
            id={`feature-${type}-${index}`}
            position={type === 'play' ? HERO_FEN : '6k1/5ppp/8/8/8/5Q2/5PPP/6K1 w - - 0 1'}
            arePiecesDraggable={false}
            customDarkSquareStyle={{ backgroundColor: '#769656' }}
            customLightSquareStyle={{ backgroundColor: '#eeeed2' }}
          />
        </div>
      </div>
    );
  }

  if (type === 'learn') {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {['Opening Principles', 'Checkmate Patterns', 'Game Review', 'Rook Endgames'].map((title, idx) => (
          <div key={title} className={`rounded-xl border border-charcoal-700 p-5 ${idx < 2 ? 'bg-charcoal-800' : 'bg-charcoal-900'}`}>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cream/45">Lesson</p>
            <p className="mt-3 text-xl font-bold">{title}</p>
            <p className="mt-2 text-sm text-cream/60">Structured study path</p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-charcoal-700 bg-charcoal-800 p-5">
      <div className="space-y-4">
        {[
          { tag: 'Live', title: 'Championship Finals', meta: 'Streaming now' },
          { tag: 'Video', title: 'Top 10 Brilliant Attacks', meta: '12 min watch' },
          { tag: 'Arena', title: 'Weekend Blitz Tournament', meta: 'Open registration' },
        ].map((item) => (
          <div key={item.title} className="rounded-xl border border-charcoal-600 bg-charcoal-900/80 p-4">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cream/45">{item.tag}</p>
            <p className="mt-2 text-xl font-bold">{item.title}</p>
            <p className="mt-2 text-sm text-cream/60">{item.meta}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

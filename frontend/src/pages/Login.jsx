import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuthStore } from '../store/authStore.js';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { login } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';
  const handleUnavailableProvider = (provider) => {
    toast.error(`${provider} login is not configured yet. Use email and password.`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(form.email, form.password);
      toast.success('Welcome back!');
      navigate(from, { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-charcoal px-4 py-12 text-cream">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-[440px]"
      >
        <div className="mb-6 text-center">
          <Link to="/" className="inline-flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-forest text-lg font-bold text-cream">
              N
            </div>
            <span className="text-2xl font-bold tracking-tight">ChessMaster</span>
          </Link>
        </div>

        <div className="rounded-xl border border-charcoal-700 bg-charcoal-800 p-8">
          <h1 className="text-center text-3xl font-bold">Log In</h1>
          <p className="mt-2 text-center text-sm text-cream/55">Play chess, train tactics, and continue your progress.</p>

          <div className="mt-6 space-y-3">
            <button type="button" onClick={() => handleUnavailableProvider('Google')} className="flex w-full items-center justify-center rounded-lg bg-slate px-4 py-3 text-sm font-semibold text-cream hover:bg-slate-light">
              Continue with Google
            </button>
            <button type="button" onClick={() => handleUnavailableProvider('Apple')} className="flex w-full items-center justify-center rounded-lg bg-slate px-4 py-3 text-sm font-semibold text-cream hover:bg-slate-light">
              Continue with Apple
            </button>
            <button type="button" onClick={() => handleUnavailableProvider('Facebook')} className="flex w-full items-center justify-center rounded-lg bg-slate px-4 py-3 text-sm font-semibold text-cream hover:bg-slate-light">
              Continue with Facebook
            </button>
          </div>

          <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-[0.2em] text-cream/35">
            <span className="h-px flex-1 bg-charcoal-700" />
            Or
            <span className="h-px flex-1 bg-charcoal-700" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium">Email</label>
              <input
                type="email"
                className="input"
                placeholder="you@example.com"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="block text-sm font-medium">Password</label>
                <Link to="/forgot-password" className="text-xs font-semibold text-forest-light hover:text-forest">
                  Forgot?
                </Link>
              </div>
              <input
                type="password"
                className="input"
                placeholder="Enter password"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                required
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
              {loading ? 'Signing in...' : 'Log In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-cream/55">
            New to ChessMaster?{' '}
            <Link to="/register" className="font-semibold text-forest-light hover:text-forest">
              Sign Up
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}

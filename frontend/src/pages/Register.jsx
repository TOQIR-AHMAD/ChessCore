import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuthStore } from '../store/authStore.js';

export default function Register() {
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const { register } = useAuthStore();
  const navigate = useNavigate();
  const handleUnavailableProvider = (provider) => {
    toast.error(`${provider} signup is not configured yet. Use the form below.`);
  };

  const validate = () => {
    const next = {};
    if (form.username.length < 3) next.username = 'At least 3 characters';
    if (!/^[a-zA-Z0-9_]+$/.test(form.username)) next.username = 'Letters, numbers, underscores only';
    if (!form.email.includes('@')) next.email = 'Valid email required';
    if (form.password.length < 6) next.password = 'At least 6 characters';
    if (form.password !== form.confirm) next.confirm = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await register(form.username, form.email, form.password);
      toast.success('Account created!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const renderField = (key, label, type = 'text', placeholder = '') => (
    <div>
      <label className="mb-2 block text-sm font-medium">{label}</label>
      <input
        type={type}
        className={`input ${errors[key] ? 'border-red-500 focus:ring-red-500/40' : ''}`}
        placeholder={placeholder}
        value={form[key]}
        onChange={(e) => {
          setForm((prev) => ({ ...prev, [key]: e.target.value }));
          if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
        }}
        required
      />
      {errors[key] && <p className="mt-1 text-xs text-red-400">{errors[key]}</p>}
    </div>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-charcoal px-4 py-12 text-cream">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-[460px]"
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
          <h1 className="text-center text-3xl font-bold">Create Your Account</h1>
          <p className="mt-2 text-center text-sm text-cream/55">Join free to play games, solve puzzles, and improve.</p>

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
            {renderField('username', 'Username', 'text', 'chessplayer')}
            {renderField('email', 'Email', 'email', 'you@example.com')}
            {renderField('password', 'Password', 'password', 'Create password')}
            {renderField('confirm', 'Confirm Password', 'password', 'Confirm password')}
            <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
              {loading ? 'Creating account...' : 'Sign Up'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-cream/55">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-forest-light hover:text-forest">
              Log In
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}

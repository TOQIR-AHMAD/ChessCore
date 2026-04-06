import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../services/api.js';
import { useAuthStore } from '../store/authStore.js';
import { applyTheme, getPreferredTheme, subscribeToThemeChange } from '../utils/theme.js';

const BOARD_THEMES = [
  { id: 'classic', name: 'Classic', light: '#f0d9b5', dark: '#b58863' },
  { id: 'tournament', name: 'Tournament', light: '#eeeed2', dark: '#769656' },
  { id: 'dark', name: 'Dark', light: '#8ca2ad', dark: '#4f6f7e' },
  { id: 'marble', name: 'Marble', light: '#e8e0d0', dark: '#5a7a6a' },
  { id: 'blue', name: 'Blue', light: '#cdd6e0', dark: '#4a6fa5' },
];

const COUNTRIES = [
  { code: 'US', name: 'United States' }, { code: 'GB', name: 'United Kingdom' },
  { code: 'DE', name: 'Germany' }, { code: 'FR', name: 'France' },
  { code: 'RU', name: 'Russia' }, { code: 'NO', name: 'Norway' },
  { code: 'IN', name: 'India' }, { code: 'CN', name: 'China' },
  { code: 'BR', name: 'Brazil' }, { code: 'AR', name: 'Argentina' },
  { code: 'ES', name: 'Spain' }, { code: 'IT', name: 'Italy' },
  { code: 'NL', name: 'Netherlands' }, { code: 'PL', name: 'Poland' },
  { code: 'UA', name: 'Ukraine' },
];

export default function Settings() {
  const { user, updateUser } = useAuthStore();
  const [profile, setProfile] = useState({
    username: user?.username || '',
    bio: user?.bio || '',
    country: user?.country || '',
    avatar: user?.avatar || '',
  });
  const [password, setPassword] = useState({ current: '', new: '', confirm: '' });
  const [boardTheme, setBoardTheme] = useState(localStorage.getItem('chess-theme') || 'classic');
  const [appTheme, setAppTheme] = useState(document.documentElement.dataset.theme || getPreferredTheme());
  const [soundEnabled, setSoundEnabled] = useState(localStorage.getItem('chess-sounds') !== 'false');
  const [saving, setSaving] = useState(false);

  useEffect(() => subscribeToThemeChange((nextTheme) => setAppTheme(nextTheme)), []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/users/me', profile);
      updateUser(data);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (password.new !== password.confirm) { toast.error('Passwords do not match'); return; }
    if (password.new.length < 6) { toast.error('Password too short'); return; }
    try {
      await api.post('/auth/change-password', { currentPassword: password.current, newPassword: password.new });
      toast.success('Password updated successfully!');
      setPassword({ current: '', new: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update password');
    }
  };

  const saveBoardTheme = (themeId) => {
    setBoardTheme(themeId);
    localStorage.setItem('chess-theme', themeId);
    toast.success('Board theme saved');
  };

  const saveAppTheme = (themeId) => {
    const resolved = applyTheme(themeId);
    setAppTheme(resolved);
    toast.success(`${resolved === 'dark' ? 'Dark' : 'Light'} theme enabled`);
  };

  const toggleSound = () => {
    const enabled = !soundEnabled;
    setSoundEnabled(enabled);
    localStorage.setItem('chess-sounds', enabled.toString());
    toast(enabled ? 'Sound enabled' : 'Sound disabled');
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="font-display text-3xl font-bold mb-8">Settings</h1>

      <div className="space-y-6">
        {/* Profile settings */}
        <div className="card p-6">
          <h2 className="font-semibold text-lg mb-5">Profile</h2>
          <form onSubmit={saveProfile} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Username</label>
              <input
                type="text"
                className="input"
                value={profile.username}
                onChange={e => setProfile(p => ({ ...p, username: e.target.value }))}
                minLength={3} maxLength={20}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Bio</label>
              <textarea
                className="input resize-none h-20"
                placeholder="Tell others about yourself..."
                value={profile.bio}
                onChange={e => setProfile(p => ({ ...p, bio: e.target.value }))}
                maxLength={500}
              />
              <p className="text-xs text-muted mt-1">{profile.bio.length}/500</p>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Country</label>
              <select
                className="input"
                value={profile.country}
                onChange={e => setProfile(p => ({ ...p, country: e.target.value }))}
              >
                <option value="">Select country...</option>
                {COUNTRIES.map(c => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Avatar URL</label>
              <input
                type="url"
                className="input"
                placeholder="https://example.com/avatar.jpg"
                value={profile.avatar}
                onChange={e => setProfile(p => ({ ...p, avatar: e.target.value }))}
              />
            </div>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        {/* Board theme */}
        <div className="card p-6">
          <h2 className="font-semibold text-lg mb-5">App Theme</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'dark', name: 'Dark', preview: 'from-[#2b2926] to-[#1f1d1a]' },
              { id: 'light', name: 'Light', preview: 'from-[#f6f3eb] to-[#ece6da]' },
            ].map(theme => (
              <button
                key={theme.id}
                onClick={() => saveAppTheme(theme.id)}
                className={`rounded-xl border-2 p-3 text-left transition-all ${
                  appTheme === theme.id ? 'border-forest' : 'border-charcoal-600 hover:border-charcoal-500'
                }`}
              >
                <div className={`h-20 rounded-lg bg-gradient-to-br ${theme.preview}`} />
                <p className="mt-3 font-medium">{theme.name}</p>
                <p className="text-xs text-muted">{theme.id === 'dark' ? 'Chess.com-style dark shell' : 'Soft light board-and-paper feel'}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Board theme */}
        <div className="card p-6">
          <h2 className="font-semibold text-lg mb-5">Board Theme</h2>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {BOARD_THEMES.map(theme => (
              <button
                key={theme.id}
                onClick={() => saveBoardTheme(theme.id)}
                className={`p-2 rounded-lg border-2 transition-all ${
                  boardTheme === theme.id ? 'border-gold' : 'border-charcoal-600 hover:border-charcoal-500'
                }`}
              >
                <div className="grid grid-cols-2 gap-0.5 mb-2 rounded overflow-hidden">
                  <div className="h-6" style={{ backgroundColor: theme.light }} />
                  <div className="h-6" style={{ backgroundColor: theme.dark }} />
                  <div className="h-6" style={{ backgroundColor: theme.dark }} />
                  <div className="h-6" style={{ backgroundColor: theme.light }} />
                </div>
                <p className="text-xs text-center">{theme.name}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Sound settings */}
        <div className="card p-6">
          <h2 className="font-semibold text-lg mb-4">Sound</h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">Sound Effects</p>
              <p className="text-xs text-muted">Move sounds, captures, notifications</p>
            </div>
            <div
              onClick={toggleSound}
              className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${soundEnabled ? 'bg-gold' : 'bg-charcoal-600'}`}
            >
              <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${soundEnabled ? 'translate-x-7' : 'translate-x-1'}`} />
            </div>
          </div>
        </div>

        {/* Password */}
        <div className="card p-6">
          <h2 className="font-semibold text-lg mb-5">Change Password</h2>
          <form onSubmit={savePassword} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Current Password</label>
              <input type="password" className="input" value={password.current} onChange={e => setPassword(p => ({ ...p, current: e.target.value }))} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">New Password</label>
              <input type="password" className="input" value={password.new} onChange={e => setPassword(p => ({ ...p, new: e.target.value }))} minLength={6} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Confirm New Password</label>
              <input type="password" className="input" value={password.confirm} onChange={e => setPassword(p => ({ ...p, confirm: e.target.value }))} />
            </div>
            <button type="submit" className="btn-secondary">Update Password</button>
          </form>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../services/api.js';
import { useAuthStore } from '../store/authStore.js';

function formatDateTime(dt) {
  return new Date(dt).toLocaleString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function TimeUntil({ startTime }) {
  const now = Date.now();
  const diff = new Date(startTime) - now;
  if (diff < 0) return <span className="text-green-400">Ongoing</span>;
  const hours = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (hours > 24) return <span>{Math.floor(hours / 24)} days</span>;
  return <span>{hours}h {mins}m</span>;
}

export default function Tournaments() {
  const { user } = useAuthStore();
  const [tournaments, setTournaments] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/tournaments').then(r => setTournaments(r.data)).finally(() => setLoading(false));
  }, []);

  const viewTournament = async (t) => {
    try {
      const { data } = await api.get(`/tournaments/${t.id}`);
      setSelected(data);
    } catch {}
  };

  const joinTournament = async (id) => {
    try {
      await api.post(`/tournaments/${id}/join`);
      toast.success('Joined tournament!');
      // Refresh
      const { data } = await api.get(`/tournaments/${id}`);
      setSelected(data);
      setTournaments(prev => prev.map(t => t.id === id ? { ...t, _count: { participants: data.participants.length } } : t));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to join tournament');
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="animate-pulse space-y-4">
          {[1, 2, 3].map(i => <div key={i} className="h-24 bg-charcoal-800 rounded-xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold">Tournaments</h1>
        <p className="text-muted mt-1">Compete in scheduled chess tournaments</p>
      </div>

      {selected ? (
        <div>
          <button onClick={() => setSelected(null)} className="btn-ghost mb-6 flex items-center gap-2">
            ← Back to tournaments
          </button>

          <div className="card p-6 mb-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold">{selected.name}</h2>
                <div className="flex items-center gap-4 mt-2 text-sm text-muted flex-wrap">
                  <span>⏱️ {selected.timeControl}</span>
                  <span>👥 {selected.participants.length}/{selected.maxPlayers} players</span>
                  <span>📅 {formatDateTime(selected.startTime)}</span>
                  <span className={`badge ${
                    selected.status === 'UPCOMING' ? 'bg-gold/20 text-gold'
                    : selected.status === 'ONGOING' ? 'bg-green-500/20 text-green-400'
                    : 'bg-charcoal-700 text-muted'
                  }`}>{selected.status}</span>
                </div>
              </div>
              {selected.status === 'UPCOMING' && !selected.participants.find(p => p.userId === user?.id) && (
                <button onClick={() => joinTournament(selected.id)} className="btn-primary">
                  Join Tournament
                </button>
              )}
              {selected.participants.find(p => p.userId === user?.id) && (
                <span className="badge bg-green-500/20 text-green-400 px-4 py-2">✓ Registered</span>
              )}
            </div>
          </div>

          {/* Standings */}
          <div className="card overflow-hidden">
            <div className="px-6 py-4 border-b border-charcoal-700">
              <h3 className="font-semibold">Standings</h3>
            </div>
            {selected.participants.length === 0 ? (
              <div className="py-8 text-center text-muted">No participants yet</div>
            ) : (
              <div className="divide-y divide-charcoal-700/50">
                {selected.participants.map((p, i) => (
                  <div key={p.id} className="flex items-center gap-4 px-6 py-3">
                    <span className="w-8 text-center font-bold text-gold">{i + 1}</span>
                    <div className="flex-1">
                      <Link to={`/profile/${p.user.username}`} className="font-medium hover:text-gold transition-colors">
                        {p.user.username}
                      </Link>
                      <p className="text-xs text-muted">{p.user.rating} rating</p>
                    </div>
                    <span className="font-bold">{p.score} pts</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {tournaments.length === 0 ? (
            <div className="text-center py-12 card">
              <p className="text-4xl mb-3">🏆</p>
              <p className="text-muted">No upcoming tournaments. Check back soon!</p>
            </div>
          ) : (
            tournaments.map((t, i) => (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="card p-6 hover:border-gold/40 transition-colors cursor-pointer"
                onClick={() => viewTournament(t)}
              >
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <h2 className="font-display text-xl font-bold">{t.name}</h2>
                      <span className={`badge text-xs ${
                        t.status === 'UPCOMING' ? 'bg-gold/20 text-gold'
                        : t.status === 'ONGOING' ? 'bg-green-500/20 text-green-400'
                        : 'bg-charcoal-700 text-muted'
                      }`}>{t.status}</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted">
                      <span>⏱️ {t.timeControl}</span>
                      <span>👥 {t._count?.participants || 0}/{t.maxPlayers}</span>
                      <span>📅 {formatDateTime(t.startTime)}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-muted mb-1">Starts in</div>
                    <div className="font-bold text-gold"><TimeUntil startTime={t.startTime} /></div>
                  </div>
                </div>

                {/* Capacity bar */}
                <div className="mt-4">
                  <div className="w-full bg-charcoal-700 rounded-full h-1.5">
                    <div
                      className="bg-gold h-1.5 rounded-full transition-all"
                      style={{ width: `${Math.min(100, ((t._count?.participants || 0) / t.maxPlayers) * 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted mt-1">{t.maxPlayers - (t._count?.participants || 0)} spots remaining</p>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

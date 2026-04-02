import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import api from '../services/api.js';
import RatingChart from '../components/RatingChart.jsx';
import { useAuthStore } from '../store/authStore.js';

const COUNTRY_FLAGS = {
  US: '🇺🇸', GB: '🇬🇧', DE: '🇩🇪', FR: '🇫🇷', RU: '🇷🇺',
  NO: '🇳🇴', IN: '🇮🇳', CN: '🇨🇳', BR: '🇧🇷', AR: '🇦🇷',
  ES: '🇪🇸', IT: '🇮🇹', NL: '🇳🇱', PL: '🇵🇱', UA: '🇺🇦',
};

export default function Profile() {
  const { username } = useParams();
  const { user: currentUser } = useAuthStore();
  const [profile, setProfile] = useState(null);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [profileRes, gamesRes] = await Promise.all([
          api.get(`/users/${username}/stats`),
          api.get(`/users/${username}/games?limit=10`),
        ]);
        setProfile(profileRes.data);
        setGames(gamesRes.data.games);
      } catch {}
      finally { setLoading(false); }
    };
    load();
  }, [username]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-40 bg-charcoal-800 rounded-xl" />
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3].map(i => <div key={i} className="h-24 bg-charcoal-800 rounded-xl" />)}
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 text-center">
        <p className="text-2xl mb-2">👤</p>
        <p className="text-muted">User not found</p>
      </div>
    );
  }

  const flag = COUNTRY_FLAGS[profile.country] || '';
  const isOwnProfile = currentUser?.username === username;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card p-6 mb-6"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="w-20 h-20 rounded-full bg-gold/20 border-2 border-gold/40 flex items-center justify-center text-3xl font-bold text-gold overflow-hidden shrink-0">
            {profile.avatar
              ? <img src={profile.avatar} alt="" className="w-full h-full object-cover" />
              : profile.username[0].toUpperCase()}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="font-display text-2xl font-bold">{profile.username}</h1>
              {flag && <span className="text-2xl" title={profile.country}>{flag}</span>}
            </div>
            <div className="flex items-center gap-3 mt-1 text-sm text-muted flex-wrap">
              <span>Rating: <span className="text-gold font-bold text-base">{profile.rating}</span></span>
              <span>•</span>
              <span>{profile.gamesPlayed} games</span>
              <span>•</span>
              <span>Joined {new Date(profile.createdAt).getFullYear()}</span>
            </div>
            {profile.bio && <p className="mt-2 text-sm text-cream/80">{profile.bio}</p>}
          </div>
          {isOwnProfile && (
            <Link to="/settings" className="btn-secondary text-sm">Edit Profile</Link>
          )}
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-4 mb-6">
        {[
          { label: 'Win Rate', value: `${profile.winRate}%`, color: 'text-green-400' },
          { label: 'Wins', value: profile.wins, color: 'text-green-400' },
          { label: 'Losses', value: profile.losses, color: 'text-red-400' },
          { label: 'Draws', value: profile.draws, color: 'text-yellow-400' },
          { label: 'Puzzles', value: profile.puzzleStats?.solved || 0, color: 'text-cream' },
        ].map(stat => (
          <div key={stat.label} className="card p-4 text-center">
            <div className={`font-display text-2xl font-bold ${stat.color}`}>{stat.value}</div>
            <div className="text-xs text-muted mt-1">{stat.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Rating chart */}
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Rating History</h2>
          <RatingChart data={profile.ratingHistory} />
        </div>

        {/* Recent games */}
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Recent Games</h2>
          {games.length === 0 ? (
            <p className="text-muted text-sm">No games yet</p>
          ) : (
            <div className="space-y-2">
              {games.map(game => {
                const isWhite = game.whitePlayerId === profile.id;
                const opponent = isWhite ? game.blackPlayer : game.whitePlayer;
                const myColor = isWhite ? 'white' : 'black';
                const resultFor = game.result === 'draw' ? 'draw' : game.result === myColor ? 'win' : 'loss';
                const resultColor = resultFor === 'win' ? 'text-green-400' : resultFor === 'loss' ? 'text-red-400' : 'text-yellow-400';

                return (
                  <Link
                    key={game.id}
                    to={`/analysis/${game.id}`}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-charcoal-700 transition-colors"
                  >
                    <span className={`w-6 text-center font-bold text-sm ${resultColor}`}>
                      {resultFor === 'win' ? 'W' : resultFor === 'loss' ? 'L' : 'D'}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{opponent?.username}</p>
                      <p className="text-xs text-muted">{game.timeControl} • {game._count?.moves || 0} moves</p>
                    </div>
                    <span className="text-xs text-muted">{new Date(game.startedAt).toLocaleDateString()}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import api from '../services/api.js';

const COUNTRY_FLAGS = {
  US: '🇺🇸', GB: '🇬🇧', DE: '🇩🇪', FR: '🇫🇷', RU: '🇷🇺',
  NO: '🇳🇴', IN: '🇮🇳', CN: '🇨🇳', BR: '🇧🇷', AR: '🇦🇷',
  ES: '🇪🇸', IT: '🇮🇹', NL: '🇳🇱', PL: '🇵🇱', UA: '🇺🇦',
};

function RankBadge({ rank }) {
  if (rank === 1) return <span className="text-2xl">🥇</span>;
  if (rank === 2) return <span className="text-2xl">🥈</span>;
  if (rank === 3) return <span className="text-2xl">🥉</span>;
  return <span className="text-sm font-bold text-muted w-8 text-center">{rank}</span>;
}

export default function Leaderboard() {
  const [players, setPlayers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [countryFilter, setCountryFilter] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const url = countryFilter
          ? `/leaderboard/country/${countryFilter}`
          : `/leaderboard?page=${page}&limit=50`;
        const { data } = await api.get(url);
        if (countryFilter) {
          setPlayers(data);
          setTotal(data.length);
        } else {
          setPlayers(data.players);
          setTotal(data.total);
        }
      } catch {}
      finally { setLoading(false); }
    };
    load();
  }, [page, countryFilter]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Leaderboard</h1>
          <p className="text-muted mt-1">Top players by rating</p>
        </div>
        <div className="flex gap-3 items-center">
          <select
            className="input py-2 text-sm w-36"
            value={countryFilter}
            onChange={e => { setCountryFilter(e.target.value); setPage(1); }}
          >
            <option value="">All Countries</option>
            {Object.entries(COUNTRY_FLAGS).map(([code, flag]) => (
              <option key={code} value={code}>{flag} {code}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-charcoal-700 text-xs text-muted uppercase tracking-wide">
          <div className="col-span-1">Rank</div>
          <div className="col-span-4">Player</div>
          <div className="col-span-2 text-right">Rating</div>
          <div className="col-span-2 text-right">Games</div>
          <div className="col-span-2 text-right">Win Rate</div>
          <div className="col-span-1 text-right">Country</div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-muted">
            <div className="text-3xl mb-3 animate-pulse">♔</div>
            <p>Loading...</p>
          </div>
        ) : (
          <div className="divide-y divide-charcoal-700/50">
            {players.map((player, i) => (
              <motion.div
                key={player.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.02 }}
                className={`grid grid-cols-12 gap-4 px-4 py-3 hover:bg-charcoal-700/50 transition-colors items-center ${
                  player.rank <= 3 ? 'bg-gold/5' : ''
                }`}
              >
                <div className="col-span-1 flex justify-center">
                  <RankBadge rank={player.rank} />
                </div>
                <div className="col-span-4">
                  <Link to={`/profile/${player.username}`} className="flex items-center gap-2 hover:text-gold transition-colors">
                    <div className="w-8 h-8 rounded-full bg-gold/20 border border-gold/30 flex items-center justify-center text-xs font-bold text-gold overflow-hidden">
                      {player.avatar
                        ? <img src={player.avatar} alt="" className="w-full h-full object-cover" />
                        : player.username[0].toUpperCase()}
                    </div>
                    <span className="font-medium text-sm">{player.username}</span>
                  </Link>
                </div>
                <div className="col-span-2 text-right">
                  <span className="font-bold text-gold">{player.rating}</span>
                </div>
                <div className="col-span-2 text-right text-sm text-muted">{player.gamesPlayed}</div>
                <div className="col-span-2 text-right">
                  <span className={`text-sm font-medium ${player.winRate >= 60 ? 'text-green-400' : player.winRate >= 40 ? 'text-yellow-400' : 'text-red-400'}`}>
                    {player.winRate}%
                  </span>
                </div>
                <div className="col-span-1 text-right">
                  {COUNTRY_FLAGS[player.country] && (
                    <span title={player.country}>{COUNTRY_FLAGS[player.country]}</span>
                  )}
                </div>
              </motion.div>
            ))}

            {players.length === 0 && (
              <div className="py-12 text-center text-muted">No players found</div>
            )}
          </div>
        )}

        {/* Pagination */}
        {!countryFilter && total > 50 && (
          <div className="flex justify-center gap-3 p-4 border-t border-charcoal-700">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="btn-secondary text-sm py-2 px-4 disabled:opacity-50"
            >
              ← Prev
            </button>
            <span className="flex items-center text-sm text-muted">
              Page {page} of {Math.ceil(total / 50)}
            </span>
            <button
              onClick={() => setPage(p => p + 1)}
              disabled={page >= Math.ceil(total / 50)}
              className="btn-secondary text-sm py-2 px-4 disabled:opacity-50"
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

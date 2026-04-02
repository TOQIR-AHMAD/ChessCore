import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../services/api.js';

export default function Friends() {
  const [friends, setFriends] = useState([]);
  const [pending, setPending] = useState([]);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [tab, setTab] = useState('friends');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/friends').then(r => setFriends(r.data)),
      api.get('/friends/pending').then(r => setPending(r.data)),
    ]).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (search.length < 2) { setSearchResults([]); return; }
    const t = setTimeout(() => {
      api.get(`/users/search?q=${search}`).then(r => setSearchResults(r.data)).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const sendRequest = async (userId) => {
    try {
      await api.post(`/friends/request/${userId}`);
      toast.success('Friend request sent!');
      setSearch('');
      setSearchResults([]);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send request');
    }
  };

  const acceptRequest = async (id, requesterId) => {
    try {
      await api.put(`/friends/request/${id}/accept`);
      toast.success('Friend request accepted!');
      setPending(prev => prev.filter(r => r.id !== id));
      api.get('/friends').then(r => setFriends(r.data));
    } catch {
      toast.error('Failed to accept request');
    }
  };

  const rejectRequest = async (id) => {
    try {
      await api.delete(`/friends/request/${id}`);
      setPending(prev => prev.filter(r => r.id !== id));
    } catch {}
  };

  const removeFriend = async (userId) => {
    try {
      await api.delete(`/friends/${userId}`);
      setFriends(prev => prev.filter(f => f.friend.id !== userId));
      toast('Friend removed');
    } catch {}
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Friends</h1>
          <p className="text-muted mt-1">{friends.length} friends</p>
        </div>
      </div>

      {/* Add friend search */}
      <div className="card p-4 mb-6">
        <h2 className="font-semibold text-sm mb-3">Add a Friend</h2>
        <div className="relative">
          <input
            type="text"
            className="input"
            placeholder="Search by username..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 card shadow-xl z-10">
              {searchResults.map(u => (
                <div key={u.id} className="flex items-center gap-3 px-4 py-3 hover:bg-charcoal-700 transition-colors">
                  <div className="w-9 h-9 rounded-full bg-gold/20 border border-gold/30 flex items-center justify-center font-bold text-gold">
                    {u.username[0].toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <Link to={`/profile/${u.username}`} className="font-medium text-sm hover:text-gold transition-colors">
                      {u.username}
                    </Link>
                    <p className="text-xs text-muted">{u.rating}</p>
                  </div>
                  <button onClick={() => sendRequest(u.id)} className="btn-primary text-xs py-1.5 px-3">Add</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setTab('friends')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === 'friends' ? 'bg-gold text-charcoal' : 'btn-ghost'}`}
        >
          Friends ({friends.length})
        </button>
        <button
          onClick={() => setTab('pending')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all relative ${tab === 'pending' ? 'bg-gold text-charcoal' : 'btn-ghost'}`}
        >
          Pending
          {pending.length > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
              {pending.length}
            </span>
          )}
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="text-3xl animate-pulse">👥</div></div>
      ) : tab === 'friends' ? (
        <div className="space-y-3">
          {friends.length === 0 ? (
            <div className="text-center py-12 text-muted">
              <p className="text-4xl mb-3">👥</p>
              <p>No friends yet. Search for players to add!</p>
            </div>
          ) : (
            friends.map(({ friend, friendshipId }) => (
              <motion.div
                key={friend.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className="card p-4 flex items-center gap-4"
              >
                <div className="w-10 h-10 rounded-full bg-gold/20 border border-gold/30 flex items-center justify-center font-bold text-gold overflow-hidden shrink-0">
                  {friend.avatar ? <img src={friend.avatar} alt="" className="w-full h-full object-cover" /> : friend.username[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <Link to={`/profile/${friend.username}`} className="font-medium hover:text-gold transition-colors">
                    {friend.username}
                  </Link>
                  <p className="text-xs text-muted">{friend.rating} rating</p>
                </div>
                <div className="flex gap-2">
                  <Link to={`/messages/${friend.id}`} className="btn-ghost text-xs px-3 py-1.5">Message</Link>
                  <button
                    onClick={() => removeFriend(friend.id)}
                    className="btn-ghost text-xs px-3 py-1.5 text-red-400 hover:bg-red-500/10"
                  >
                    Remove
                  </button>
                </div>
              </motion.div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {pending.length === 0 ? (
            <div className="text-center py-12 text-muted">
              <p>No pending requests</p>
            </div>
          ) : (
            pending.map(req => (
              <motion.div
                key={req.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="card p-4 flex items-center gap-4"
              >
                <div className="w-10 h-10 rounded-full bg-gold/20 border border-gold/30 flex items-center justify-center font-bold text-gold">
                  {req.requester.username[0].toUpperCase()}
                </div>
                <div className="flex-1">
                  <Link to={`/profile/${req.requester.username}`} className="font-medium hover:text-gold transition-colors">
                    {req.requester.username}
                  </Link>
                  <p className="text-xs text-muted">{req.requester.rating} rating</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => acceptRequest(req.id, req.requester.id)} className="btn-primary text-xs py-1.5 px-3">Accept</button>
                  <button onClick={() => rejectRequest(req.id)} className="btn-secondary text-xs py-1.5 px-3">Decline</button>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

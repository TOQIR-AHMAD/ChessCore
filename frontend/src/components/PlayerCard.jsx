import { Link } from 'react-router-dom';

const COUNTRY_FLAGS = {
  US: '🇺🇸', GB: '🇬🇧', DE: '🇩🇪', FR: '🇫🇷', RU: '🇷🇺',
  NO: '🇳🇴', IN: '🇮🇳', CN: '🇨🇳', BR: '🇧🇷', AR: '🇦🇷',
  ES: '🇪🇸', IT: '🇮🇹', NL: '🇳🇱', PL: '🇵🇱', UA: '🇺🇦',
};

export default function PlayerCard({ user, color, isActive = false, compact = false }) {
  if (!user) return null;

  const flag = COUNTRY_FLAGS[user.country] || '';

  if (compact) {
    return (
      <div className={`flex items-center gap-2 py-1 ${isActive ? 'text-cream' : 'text-cream/70'}`}>
        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold overflow-hidden
          ${color === 'white' ? 'bg-cream text-charcoal' : 'bg-charcoal-900 text-cream border border-charcoal-600'}`}>
          {user.avatar
            ? <img src={user.avatar} alt="" className="w-full h-full object-cover" />
            : user.username[0].toUpperCase()}
        </div>
        <Link to={`/profile/${user.username}`} className="font-medium text-sm hover:text-gold transition-colors truncate max-w-24">
          {user.username}
        </Link>
        <span className="text-xs text-muted">{user.rating}</span>
        {flag && <span className="text-sm">{flag}</span>}
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${isActive ? 'bg-gold/10' : ''}`}>
      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-base font-bold overflow-hidden border-2
        ${color === 'white' ? 'bg-cream text-charcoal border-cream/30' : 'bg-charcoal-900 text-cream border-charcoal-600'}`}>
        {user.avatar
          ? <img src={user.avatar} alt="" className="w-full h-full object-cover" />
          : user.username[0].toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <Link to={`/profile/${user.username}`} className="font-semibold text-sm hover:text-gold transition-colors truncate">
            {user.username}
          </Link>
          {flag && <span>{flag}</span>}
        </div>
        <p className="text-xs text-muted">{user.rating} rating</p>
      </div>
    </div>
  );
}

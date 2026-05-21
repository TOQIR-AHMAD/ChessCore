import { Link } from 'react-router-dom';

const COUNTRY_FLAGS = {
  US: '🇺🇸', GB: '🇬🇧', DE: '🇩🇪', FR: '🇫🇷', RU: '🇷🇺',
  NO: '🇳🇴', IN: '🇮🇳', CN: '🇨🇳', BR: '🇧🇷', AR: '🇦🇷',
  ES: '🇪🇸', IT: '🇮🇹', NL: '🇳🇱', PL: '🇵🇱', UA: '🇺🇦',
};

export default function PlayerCard({ user, color, isActive = false, compact = false }) {
  if (!user) return null;
  const flag = COUNTRY_FLAGS[user.country] || '';
  const initial = user.username?.[0]?.toUpperCase() || '?';

  if (compact) {
    return (
      <div className={`flex items-center gap-2 py-0.5 ${isActive ? 'text-cc-ink' : 'text-cc-ink/85'}`}>
        <div className={`w-7 h-7 rounded-sm overflow-hidden flex items-center justify-center text-xs font-bold
          ${color === 'white' ? 'bg-white text-cc-bg' : 'bg-cc-bg text-cc-ink border border-cc-border'}`}>
          {user.avatar
            ? <img src={user.avatar} alt="" className="w-full h-full object-cover" />
            : initial}
        </div>
        <Link to={`/profile/${user.username}`} className="font-semibold text-sm hover:underline truncate max-w-[140px]">
          {user.username}
        </Link>
        <span className="text-xs text-cc-mute tabnum">({user.rating})</span>
        {flag && <span className="text-sm leading-none">{flag}</span>}
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 px-2 py-1.5 rounded-cc ${isActive ? 'bg-cc-accent/10' : ''}`}>
      <div className={`w-10 h-10 rounded-sm overflow-hidden flex items-center justify-center text-base font-bold
        ${color === 'white' ? 'bg-white text-cc-bg' : 'bg-cc-bg text-cc-ink border border-cc-border'}`}>
        {user.avatar
          ? <img src={user.avatar} alt="" className="w-full h-full object-cover" />
          : initial}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <Link to={`/profile/${user.username}`} className="font-semibold text-sm hover:underline truncate">
            {user.username}
          </Link>
          {flag && <span>{flag}</span>}
        </div>
        <p className="text-xs text-cc-mute tabnum">{user.rating}</p>
      </div>
    </div>
  );
}

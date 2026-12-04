import { Settings } from 'lucide-react';
import DiscordUserAvatar from './DiscordUserAvatar.jsx';

export default function UserProfileBadge({ user, className = '', ariaLabel, onNavigate }) {
  const displayName = user?.globalName?.trim() || user?.username?.trim() || 'Account';

  return (
    <a
      className={`live-user-profile${className ? ` ${className}` : ''}`}
      href="/profile"
      aria-label={ariaLabel || displayName}
      onClick={(event) => {
        if (!onNavigate || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onNavigate('/profile');
      }}
    >
      <DiscordUserAvatar user={user} className="live-user-avatar" />
      <span className="live-user-name">{displayName}</span>
      <span className="live-user-settings" aria-hidden="true"><Settings size={14} /></span>
    </a>
  );
}

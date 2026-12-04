import { useState } from 'react';
import { Settings } from 'lucide-react';

export default function UserProfileBadge({ user, className = '' }) {
  const displayName = user?.globalName?.trim() || user?.username?.trim() || 'Account';
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U';
  const userId = typeof user?.id === 'string' && /^\d{1,24}$/.test(user.id) ? user.id : null;
  const avatarHash = typeof user?.avatar === 'string' && /^[a-zA-Z0-9_]+$/.test(user.avatar) ? user.avatar : null;
  const avatarFormat = avatarHash?.startsWith('a_') ? 'gif' : 'png';
  const avatarUrl = userId && avatarHash
    ? `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${avatarFormat}?size=64`
    : null;
  const [failedAvatarUrl, setFailedAvatarUrl] = useState('');

  return (
    <div className={`live-user-profile${className ? ` ${className}` : ''}`}>
      <span className="live-user-avatar">
        {avatarUrl && failedAvatarUrl !== avatarUrl
          ? <img src={avatarUrl} alt="" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedAvatarUrl(avatarUrl)} />
          : <span aria-hidden="true">{initials}</span>}
      </span>
      <span className="live-user-name">{displayName}</span>
      <span className="live-user-settings" aria-hidden="true"><Settings size={14} /></span>
    </div>
  );
}

import { useState } from 'react';

export default function DiscordUserAvatar({ user, className }) {
  const displayName = user?.globalName?.trim() || user?.username?.trim() || 'Account';
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U';
  const userId = typeof user?.id === 'string' && /^\d{1,24}$/.test(user.id) ? user.id : null;
  const avatarHash = typeof user?.avatar === 'string' && /^[a-zA-Z0-9_]+$/.test(user.avatar) ? user.avatar : null;
  const avatarFormat = avatarHash?.startsWith('a_') ? 'gif' : 'png';
  const avatarUrl = userId && avatarHash
    ? `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${avatarFormat}?size=64`
    : null;
  const [failedAvatarUrl, setFailedAvatarUrl] = useState('');

  return (
    <span className={className} aria-hidden="true">
      {avatarUrl && failedAvatarUrl !== avatarUrl
        ? <img className="discord-user-avatar-image" src={avatarUrl} alt="" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedAvatarUrl(avatarUrl)} />
        : <span>{initials}</span>}
    </span>
  );
}

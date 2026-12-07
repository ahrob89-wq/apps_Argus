import { randomUUID } from 'node:crypto';

const PROFILE_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 2_000;
const MAX_BATCH_IDS = 50;
const RESOLVE_TIMEOUT_MS = 3_500;
const MENTION_REGEX = /<@!?(\d{17,20})>/g;

export function extractMentionIds(text) {
  if (typeof text !== 'string' || !text.includes('<@')) return [];
  const ids = [];
  MENTION_REGEX.lastIndex = 0;
  let match;
  while ((match = MENTION_REGEX.exec(text)) !== null) {
    ids.push(match[1]);
  }
  return ids;
}

export function replaceMentionsWithNames(text, profiles = {}) {
  if (typeof text !== 'string' || !text.includes('<@')) return text;
  return text.replace(MENTION_REGEX, (fullMatch, userId) => {
    const profile = profiles[userId];
    if (!profile) return fullMatch;
    const label = profile.displayName || profile.globalName || profile.username;
    return label ? `@${label}` : fullMatch;
  });
}

export function createMemberResolver({
  getBridgeUrl,
  bridgeSecret,
  enabled = false,
  fetchImpl = fetch,
  now = Date.now
}) {
  const cache = new Map();

  function getCached(guildId, userId) {
    const key = `${guildId}:${userId}`;
    const entry = cache.get(key);
    if (!entry) return null;
    if (now() - entry.ts > PROFILE_CACHE_TTL_MS) {
      cache.delete(key);
      return null;
    }
    return entry.profile;
  }

  function setCached(guildId, userId, profile) {
    const key = `${guildId}:${userId}`;
    if (cache.size >= MAX_CACHE_ENTRIES && !cache.has(key)) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) cache.delete(oldestKey);
    }
    cache.set(key, { profile, ts: now() });
  }

  async function resolveGuildUsers(guildId, actorId, rawUserIds = []) {
    if (!guildId || !actorId || !Array.isArray(rawUserIds) || rawUserIds.length === 0) {
      return {};
    }

    const uniqueIds = [...new Set(
      rawUserIds.filter((id) => typeof id === 'string' && /^\d{17,20}$/.test(id))
    )];
    if (uniqueIds.length === 0) return {};

    const resolved = {};
    const missing = [];
    for (const userId of uniqueIds) {
      const cached = getCached(guildId, userId);
      if (cached) {
        resolved[userId] = cached;
      } else {
        missing.push(userId);
      }
    }

    const bridgeUrl = typeof getBridgeUrl === 'function' ? getBridgeUrl() : getBridgeUrl;
    if (missing.length === 0 || !enabled || !bridgeUrl || !bridgeSecret) {
      return resolved;
    }

    const batchIds = missing.slice(0, MAX_BATCH_IDS);
    try {
      const response = await fetchImpl(bridgeUrl, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${bridgeSecret}`,
          'content-type': 'application/json',
          accept: 'application/json'
        },
        body: JSON.stringify({
          guildId,
          actorId,
          action: 'members-resolve',
          userIds: batchIds,
          idempotencyKey: randomUUID()
        }),
        signal: AbortSignal.timeout(RESOLVE_TIMEOUT_MS)
      });
      if (!response.ok) return resolved;
      const body = await response.json().catch(() => null);
      const profiles = body?.profiles;
      if (!profiles || typeof profiles !== 'object') return resolved;

      for (const userId of batchIds) {
        const profile = profiles[userId];
        if (profile && typeof profile === 'object' && typeof profile.id === 'string') {
          const clean = {
            id: profile.id,
            displayName: typeof profile.displayName === 'string' ? profile.displayName : null,
            username: typeof profile.username === 'string' ? profile.username : null,
            globalName: typeof profile.globalName === 'string' ? profile.globalName : null,
            avatarUrl: typeof profile.avatarUrl === 'string' ? profile.avatarUrl : null
          };
          resolved[userId] = clean;
          setCached(guildId, userId, clean);
        }
      }
    } catch {
      // Non-fatal: dashboard reads continue with raw IDs if bot bridge is unreachable.
    }

    return resolved;
  }

  return Object.freeze({ resolveGuildUsers });
}

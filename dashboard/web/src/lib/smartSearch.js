import { useCallback, useEffect, useRef, useState } from 'react';
import { getGuildMembers } from './api.js';

const SEARCH_CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 120;
const searchCache = new Map();

function pruneCache() {
  const now = Date.now();
  for (const [key, entry] of searchCache.entries()) {
    if (now - entry.ts > SEARCH_CACHE_TTL_MS) searchCache.delete(key);
  }
  while (searchCache.size > MAX_CACHE_ENTRIES) {
    const oldest = searchCache.keys().next().value;
    if (oldest !== undefined) searchCache.delete(oldest);
    else break;
  }
}

export function matchesMemberQuery(member, rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return true;
  const id = String(member?.id || '').toLowerCase();
  const username = String(member?.username || '').toLowerCase();
  const displayName = String(member?.displayName || '').toLowerCase();
  const globalName = String(member?.globalName || '').toLowerCase();
  return id === q || id.startsWith(q) || username.includes(q) || displayName.includes(q) || globalName.includes(q);
}

/**
 * Find a cached complete result set for a shorter prefix (e.g. "a" -> "ahm")
 * so narrowing down on the client avoids extra network requests.
 */
function findPrefixCacheHit(guildId, type, roleId, query) {
  const clean = query.trim().toLowerCase();
  if (!clean) return null;
  const now = Date.now();
  for (let len = clean.length; len >= 1; len -= 1) {
    const prefix = clean.slice(0, len);
    const key = `${guildId}:${type}:${roleId || ''}:${prefix}`;
    const entry = searchCache.get(key);
    if (!entry || now - entry.ts > SEARCH_CACHE_TTL_MS) continue;
    if (prefix === clean) return entry.data;
    if (!entry.data.hasMore && !entry.data.searchLimited && Array.isArray(entry.data.members)) {
      return {
        ...entry.data,
        members: entry.data.members.filter((member) => matchesMemberQuery(member, clean))
      };
    }
  }
  return null;
}

export function setMemberSearchCache(guildId, type, roleId, query, data) {
  const clean = String(query || '').trim().toLowerCase();
  if (!guildId || !data) return;
  pruneCache();
  const key = `${guildId}:${type}:${roleId || ''}:${clean}`;
  searchCache.set(key, { data, ts: Date.now() });
}

export function useSmartMemberSearch({
  guildId,
  query,
  type = 'all',
  roleId = null,
  limit = 25,
  debounceMs = 340,
  enabled = true
}) {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  const clear = useCallback(() => {
    abortRef.current?.abort();
    setResults([]);
    setLoading(false);
    setError('');
  }, []);

  useEffect(() => {
    const trimmed = String(query || '').trim();
    if (!enabled || !guildId || !trimmed) {
      abortRef.current?.abort();
      setResults([]);
      setLoading(false);
      setError('');
      return undefined;
    }

    const prefixHit = findPrefixCacheHit(guildId, type, roleId, trimmed);
    if (prefixHit) {
      abortRef.current?.abort();
      setResults(Array.isArray(prefixHit.members) ? prefixHit.members : []);
      setLoading(false);
      setError('');
      return undefined;
    }

    setLoading(true);
    setError('');
    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      getGuildMembers(guildId, { type, search: trimmed, roleId, limit }, controller.signal)
        .then((data) => {
          if (controller.signal.aborted) return;
          setMemberSearchCache(guildId, type, roleId, trimmed, data);
          setResults(Array.isArray(data?.members) ? data.members : []);
          setLoading(false);
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setError(err?.message || 'MEMBER_LIST_UNAVAILABLE');
          setResults([]);
          setLoading(false);
        });
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [debounceMs, enabled, guildId, limit, query, roleId, type]);

  useEffect(() => () => abortRef.current?.abort(), []);

  return { results, loading, error, clear };
}

export function useDebouncedValue(value, delayMs = 340) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

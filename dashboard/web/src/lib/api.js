const CACHE_TTL_MS = 45_000;
const responseCache = new Map();
const inflightRequests = new Map();

export function invalidateApiCache(prefix = '') {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) responseCache.delete(key);
  }
}

export function getCachedApiData(path, maxAgeMs = CACHE_TTL_MS) {
  const entry = responseCache.get(path);
  if (!entry) return null;
  if (Date.now() - entry.ts > maxAgeMs) return null;
  return entry.data;
}

export function getCachedGuildOverview(guildId) {
  if (!guildId) return null;
  return getCachedApiData(`/api/v1/guilds/${encodeURIComponent(guildId)}/overview`);
}

export async function getAuthSession() {
  return requestJson('/api/v1/auth/session');
}

export function getSiteHealth(signal) {
  return getAuthorizedJson('/api/v1/admin/health', signal);
}

export function getAdminControl(signal, page = 1, search = '') {
  const query = new URLSearchParams({ page: String(page), search });
  return getAuthorizedJson(`/api/v1/admin/control?${query}`, signal);
}

export function saveAdminControl(change) {
  invalidateApiCache('/api/v1/admin/');
  return requestJson('/api/v1/admin/control', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change)
  });
}

export async function logoutFromDashboard() {
  invalidateApiCache();
  return requestJson('/api/v1/auth/logout', {
    method: 'POST',
    credentials: 'include'
  });
}

async function getAuthorizedJson(path, signal) {
  return requestJson(path, { signal });
}

function raceWithAbort(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      }
    );
  });
}

async function fetchJsonWithRetry(path, { method = 'GET', credentials = 'include', signal, headers = {}, body } = {}) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    let response;
    try {
      response = await fetch(path, {
        method,
        headers: { Accept: 'application/json', ...headers },
        credentials,
        cache: 'no-store',
        signal,
        ...(body === undefined ? {} : { body })
      });
    } catch (error) {
      if (method !== 'GET' || signal?.aborted || attempt === 2) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, 300 * (attempt + 1)));
      continue;
    }

    const payload = await response.json().catch(() => ({}));
    if (response.ok) return payload;
    if (method === 'GET' && [502, 503, 504].includes(response.status) && attempt < 2) {
      await new Promise((resolve) => window.setTimeout(resolve, 300 * (attempt + 1)));
      continue;
    }
    throw new Error(payload?.error?.code || 'request-failed');
  }
  throw new Error('request-failed');
}

async function requestJson(path, options = {}) {
  const method = options.method || 'GET';
  if (method !== 'GET') {
    return fetchJsonWithRetry(path, options);
  }

  const cacheMaxAgeMs = typeof options.cacheMaxAgeMs === 'number' ? options.cacheMaxAgeMs : 12_000;
  if (cacheMaxAgeMs > 0) {
    const cached = getCachedApiData(path, cacheMaxAgeMs);
    if (cached !== null) {
      return cached;
    }
  }

  let pending = inflightRequests.get(path);
  if (!pending) {
    pending = fetchJsonWithRetry(path, { ...options, signal: undefined })
      .then((payload) => {
        responseCache.set(path, { data: payload, ts: Date.now() });
        return payload;
      })
      .finally(() => {
        inflightRequests.delete(path);
      });
    inflightRequests.set(path, pending);
  }

  return raceWithAbort(pending, options.signal);
}

export function getGuilds(signal) {
  return getAuthorizedJson('/api/v1/guilds', signal);
}

export function checkGuildAccess(guildId, signal) {
  return getAuthorizedJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/access`, signal);
}

export function getGuildOverview(guildId, signal) {
  return getAuthorizedJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/overview`, signal);
}

export function runGuildSecurityAudit(guildId) {
  invalidateApiCache(`/api/v1/guilds/${encodeURIComponent(guildId)}/`);
  return requestJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/audit`, {
    method: 'POST',
    credentials: 'include'
  });
}

export function getGuildSettings(guildId, signal) {
  return getAuthorizedJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/settings`, signal);
}

export function getGuildBackups(guildId, { page = 1, limit = 25 } = {}, signal) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  return getAuthorizedJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/backups?${query}`, signal);
}

export function getGuildTracking(guildId, { page = 1, limit = 25, minScore, userId } = {}, signal) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (minScore !== undefined && minScore !== '') query.set('minScore', String(minScore));
  if (userId) query.set('userId', userId);
  return getAuthorizedJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/tracking?${query}`, signal);
}

export function getGuildMembers(guildId, { type = 'all', search = '', cursor = null, roleId = null, limit = 25 } = {}, signal) {
  const query = new URLSearchParams({ type, limit: String(limit) });
  if (search) query.set('search', search);
  if (cursor) query.set('cursor', cursor);
  if (roleId) query.set('roleId', roleId);
  return getAuthorizedJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/members?${query}`, signal);
}

export function resolveGuildMembers(guildId, ids = [], signal) {
  const cleanIds = [...new Set((ids || []).filter((id) => /^\d{17,20}$/.test(String(id || ''))))].slice(0, 50);
  if (!guildId || cleanIds.length === 0) return Promise.resolve({ profiles: {} });
  const query = new URLSearchParams({ ids: cleanIds.join(',') });
  return getAuthorizedJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/members/resolve?${query}`, signal);
}

export function inspectGuildMember(guildId, userId, signal) {
  return getAuthorizedJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}/inspect`, signal);
}

export function getGuildAccessPolicy(guildId, signal) {
  return getAuthorizedJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/access-policy`, signal);
}

export function postGuildAction(guildId, action) {
  invalidateApiCache(`/api/v1/guilds/${encodeURIComponent(guildId)}/`);
  return requestJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/actions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': crypto.randomUUID()
    },
    body: JSON.stringify(action)
  });
}

export function getGuildEvents(guildId, { page = 1, limit = 25, severity, type, from, to } = {}, signal) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (severity) query.set('severity', severity);
  if (type) query.set('type', type);
  if (from) query.set('from', from);
  if (to) query.set('to', to);
  return getAuthorizedJson(`/api/v1/guilds/${encodeURIComponent(guildId)}/events?${query}`, signal);
}

export function prefetchGuildPageData(guildId, pageKey) {
  if (!guildId) return;
  const encoded = encodeURIComponent(guildId);
  const pathMap = {
    overview: `/api/v1/guilds/${encoded}/overview`,
    analytics: `/api/v1/guilds/${encoded}/overview`,
    tracking: `/api/v1/guilds/${encoded}/tracking?page=1&limit=25`,
    members: `/api/v1/guilds/${encoded}/members?type=all&limit=25`,
    events: `/api/v1/guilds/${encoded}/events?page=1&limit=25`,
    settings: `/api/v1/guilds/${encoded}/settings`,
    backups: `/api/v1/guilds/${encoded}/backups?page=1&limit=25`,
    permissions: `/api/v1/guilds/${encoded}/access-policy`
  };
  const target = pathMap[pageKey];
  if (!target || getCachedApiData(target, 20_000) || inflightRequests.has(target)) return;
  void requestJson(target).catch(() => {});
}

export function sendAssistantChat({ message, language = 'ar', guildId = null, history = [] }) {
  return requestJson('/api/v1/assistant/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      language,
      ...(guildId ? { guildId } : {}),
      history
    })
  });
}

export function getAdminCodes(signal) {
  return getAuthorizedJson('/api/v1/admin/codes', signal);
}

export function createAdminCode(payload) {
  return requestJson('/api/v1/admin/codes', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export function updateAdminCode(id, payload) {
  return requestJson(`/api/v1/admin/codes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export function deleteAdminCode(id) {
  return requestJson(`/api/v1/admin/codes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include'
  });
}

export function saveAdminPlanLimits(plan, limits) {
  return requestJson('/api/v1/admin/plan-limits', {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan, limits })
  });
}

export function setAdminGuildPlanTier(guildId, planTier, durationDays = null) {
  return requestJson(`/api/v1/admin/guilds/${encodeURIComponent(guildId)}/plan`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ planTier, durationDays })
  });
}

export function getMySubscriptions(signal) {
  return getAuthorizedJson('/api/v1/subscriptions/me', signal);
}

export function redeemSubscriptionCode({ code, guildId = null, preferredPlan = 'pro' }) {
  if (guildId) invalidateApiCache(`/api/v1/guilds/${encodeURIComponent(guildId)}/`);
  return requestJson('/api/v1/subscriptions/redeem', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, guildId, preferredPlan })
  });
}

export function assignSubscriptionGuild({ subscriptionId, guildId }) {
  if (guildId) invalidateApiCache(`/api/v1/guilds/${encodeURIComponent(guildId)}/`);
  return requestJson('/api/v1/subscriptions/guilds', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscriptionId, guildId })
  });
}

export function removeSubscriptionGuild({ subscriptionId, seatId }) {
  return requestJson('/api/v1/subscriptions/guilds', {
    method: 'DELETE',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscriptionId, seatId })
  });
}

export function createSeatGift({ subscriptionId, recipientUserId = null }) {
  return requestJson('/api/v1/subscriptions/seat-gifts', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscriptionId, recipientUserId })
  });
}

export function claimSeatGift({ giftToken, guildId }) {
  if (guildId) invalidateApiCache(`/api/v1/guilds/${encodeURIComponent(guildId)}/`);
  return requestJson('/api/v1/subscriptions/seat-gifts/claim', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ giftToken, guildId })
  });
}

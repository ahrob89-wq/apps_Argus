import { supabase } from './supabase.js';
import { projectProtectionStatus } from './protectionStatus.js';
import { extractMentionIds, replaceMentionsWithNames } from './discordMemberResolver.js';

const DISCORD_SNOWFLAKE = /^\d{1,24}$/;
const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE = 50;
const MAX_PAGE_SIZE = 100;

// High-performance In-Memory Micro-Cache for hot reads (TTL 15 seconds; invalidated on writes)
const overviewCache = new Map();
const inFlightOverview = new Map();
const overviewGeneration = new Map();
const OVERVIEW_CACHE_TTL_MS = 15_000;
const MAX_OVERVIEW_CACHE_ENTRIES = 500;

export function invalidateDashboardReadCache(guildId) {
  if (guildId) {
    overviewCache.delete(guildId);
    inFlightOverview.delete(guildId);
    overviewGeneration.set(guildId, (overviewGeneration.get(guildId) || 0) + 1);
  } else {
    overviewCache.clear();
    inFlightOverview.clear();
    for (const [id, gen] of overviewGeneration) {
      overviewGeneration.set(id, gen + 1);
    }
  }
}

function setOverviewCache(guildId, data, ts, expectedGen) {
  if ((overviewGeneration.get(guildId) || 0) !== expectedGen) return;
  if (overviewCache.size >= MAX_OVERVIEW_CACHE_ENTRIES && !overviewCache.has(guildId)) {
    const oldestKey = overviewCache.keys().next().value;
    if (oldestKey !== undefined) overviewCache.delete(oldestKey);
  }
  overviewCache.set(guildId, { data, ts });
}

const PUBLIC_ERRORS = Object.freeze({
  AUTHENTICATION_REQUIRED: { statusCode: 401, message: 'Sign in with Discord to continue.' },
  INVALID_GUILD_ID: { statusCode: 400, message: 'A valid server ID is required.' },
  INVALID_PAGINATION: { statusCode: 400, message: 'Pagination is outside the allowed range.' },
  INVALID_FILTERS: { statusCode: 400, message: 'One or more filters are invalid.' },
  INVALID_QUERY: { statusCode: 400, message: 'The query parameter is invalid.' },
  ADMIN_REQUIRED: { statusCode: 403, message: 'Administrator access is required for this resource.' },
  GUILD_NOT_AVAILABLE: { statusCode: 404, message: 'The requested server is not available.' },
  READ_UNAVAILABLE: { statusCode: 503, message: 'Data could not be loaded right now.' }
});

export class DashboardReadError extends Error {
  constructor(code) {
    const publicError = PUBLIC_ERRORS[code] || PUBLIC_ERRORS.READ_UNAVAILABLE;
    super(publicError.message);
    this.name = 'DashboardReadError';
    this.code = PUBLIC_ERRORS[code] ? code : 'READ_UNAVAILABLE';
    this.statusCode = publicError.statusCode;
  }
}

function parsePositiveInteger(value, fallback, maximum) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d{1,4}$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= maximum ? parsed : null;
}

function parsePagination(query = {}) {
  const page = parsePositiveInteger(query.page, DEFAULT_PAGE, MAX_PAGE);
  const pageSize = parsePositiveInteger(query.limit, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
  if (page === null || pageSize === null) throw new DashboardReadError('INVALID_PAGINATION');
  const from = (page - 1) * pageSize;
  return { page, pageSize, from, to: from + pageSize };
}

function validateQueryKeys(query, allowedKeys) {
  if (!query || typeof query !== 'object' || Array.isArray(query) ||
      Object.keys(query).some((key) => !allowedKeys.has(key))) {
    throw new DashboardReadError('INVALID_FILTERS');
  }
}

function parseEventFilters(query = {}) {
  validateQueryKeys(query, new Set(['page', 'limit', 'severity', 'type', 'from', 'to']));
  const filters = {};

  if (query.severity !== undefined) {
    if (!['info', 'warning', 'critical'].includes(query.severity)) throw new DashboardReadError('INVALID_FILTERS');
    filters.severity = query.severity;
  }
  if (query.type !== undefined) {
    if (typeof query.type !== 'string' || !/^[a-z][a-z0-9_.-]{0,99}$/.test(query.type)) {
      throw new DashboardReadError('INVALID_FILTERS');
    }
    filters.type = query.type;
  }

  for (const key of ['from', 'to']) {
    if (query[key] === undefined) continue;
    if (typeof query[key] !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(query[key])) {
      throw new DashboardReadError('INVALID_FILTERS');
    }
    const timestamp = Date.parse(query[key]);
    if (!Number.isFinite(timestamp)) throw new DashboardReadError('INVALID_FILTERS');
    filters[key] = new Date(timestamp).toISOString();
  }

  if (filters.from && filters.to && Date.parse(filters.from) > Date.parse(filters.to)) {
    throw new DashboardReadError('INVALID_FILTERS');
  }
  if (filters.from && filters.to && Date.parse(filters.to) - Date.parse(filters.from) > 90 * 24 * 60 * 60 * 1000) {
    throw new DashboardReadError('INVALID_FILTERS');
  }
  return filters;
}

function parseTrackingFilters(query = {}) {
  validateQueryKeys(query, new Set(['page', 'limit', 'minScore', 'userId']));
  const filters = {};
  if (query.minScore !== undefined) {
    if (typeof query.minScore !== 'string' || !/^\d{1,9}$/.test(query.minScore)) {
      throw new DashboardReadError('INVALID_FILTERS');
    }
    filters.minScore = Number(query.minScore);
  }
  if (query.userId !== undefined) {
    if (typeof query.userId !== 'string' || !DISCORD_SNOWFLAKE.test(query.userId)) {
      throw new DashboardReadError('INVALID_FILTERS');
    }
    filters.userId = query.userId;
  }
  return filters;
}

function projectSecurityEvent(row, guildId) {
  if (row.guild_id !== guildId) throw new DashboardReadError('READ_UNAVAILABLE');
  return {
    id: String(row.id),
    type: row.type,
    severity: row.severity,
    summary: row.summary,
    createdAt: row.created_at
  };
}

function projectTrackingRecord(row, guildId) {
  if (row.guild_id !== guildId) throw new DashboardReadError('READ_UNAVAILABLE');
  const reasons = Array.isArray(row.reasons)
    ? row.reasons
      .slice(0, 50)
      .flatMap((reason) => {
        if (typeof reason === 'string') return [{ code: reason.slice(0, 100) }];
        if (!reason || typeof reason !== 'object' || Array.isArray(reason)) return [];
        return [{
          ...(typeof reason.source === 'string' ? { source: reason.source.slice(0, 50) } : {}),
          ...(typeof reason.code === 'string' ? { code: reason.code.slice(0, 100) } : {}),
          ...(typeof reason.weight === 'number' && Number.isFinite(reason.weight) ? { weight: reason.weight } : {})
        }];
      })
    : [];

  return {
    id: row.id,
    userId: row.user_id,
    startedAt: row.started_at,
    expiresAt: row.expires_at,
    score: row.score,
    reasons,
    status: row.status
  };
}

function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function copyAllowedValues(source, keys, expectedType = 'number') {
  if (!isRecord(source)) return undefined;
  const result = {};
  for (const key of keys) {
    const value = source[key];
    if (expectedType === 'number' && typeof value === 'number' && Number.isFinite(value)) result[key] = value;
    if (expectedType === 'boolean' && typeof value === 'boolean') result[key] = value;
    if (expectedType === 'string' && typeof value === 'string') result[key] = value.slice(0, 100);
  }
  return Object.keys(result).length ? result : undefined;
}

function projectGuildSettings(row, guild) {
  if (!row) {
    return {
      guild: { id: guild.id, name: guild.name },
      configured: false,
      updatedAt: null,
      settings: null
    };
  }
  if (row.guild_id !== guild.id || !isRecord(row.settings)) throw new DashboardReadError('READ_UNAVAILABLE');

  const stored = row.settings;
  const modules = {};
  if (isRecord(stored.antinuke)) {
    const antiNuke = {
      ...copyAllowedValues(stored.antinuke, ['enabled'], 'boolean'),
      ...copyAllowedValues(stored.antinuke, ['mode', 'unauthorizedBotAction', 'botScreeningMode'], 'string'),
      quarantineRoleId: typeof stored.antinuke.quarantineRoleId === 'string' ? stored.antinuke.quarantineRoleId : null,
      ...copyAllowedValues(stored.antinuke, ['quarantineTimeoutHours']),
    };
    const thresholds = {};
    for (const key of ['channelDelete', 'channelCreate', 'roleDelete', 'roleCreate', 'memberRemoval', 'webhookCreate']) {
      const threshold = copyAllowedValues(stored.antinuke.thresholds?.[key], ['limit', 'windowSeconds']);
      if (threshold) thresholds[key] = threshold;
    }
    if (Object.keys(thresholds).length) antiNuke.thresholds = thresholds;
    const escalation = copyAllowedValues(stored.antinuke.escalation, ['banAfterBreaches', 'windowMinutes']);
    if (escalation) antiNuke.escalation = escalation;
    modules.antiNuke = antiNuke;
  }
  if (isRecord(stored.raid)) {
    modules.raid = {
      ...copyAllowedValues(stored.raid, ['enabled'], 'boolean'),
      ...copyAllowedValues(stored.raid, ['watch_joins', 'watch_window_seconds', 'mode_joins', 'mode_window_seconds', 'suspicious_ratio'])
    };
  }
  if (isRecord(stored.tracking)) {
    modules.tracking = {
      ...copyAllowedValues(stored.tracking, ['tier_suspicious_score', 'tier_high_risk_score', 'tier_critical_score', 'tracking_duration_hours', 'username_entropy_threshold']),
      channelId: typeof stored.tracking.channelId === 'string' ? stored.tracking.channelId : null
    };
  }
  if (isRecord(stored.alerts)) {
    modules.alerts = { channelId: typeof stored.alerts.channelId === 'string' ? stored.alerts.channelId : null };
  }
  if (isRecord(stored.appeals)) {
    modules.appeals = { reviewChannelId: typeof stored.appeals.reviewChannelId === 'string' ? stored.appeals.reviewChannelId : null };
  }
  const spamGuardStored = isRecord(stored.spam_guard) ? stored.spam_guard : stored.spamGuard;
  if (isRecord(spamGuardStored)) {
    modules.spamGuard = {
      ...copyAllowedValues(spamGuardStored, ['enabled', 'blockDangerousAttachments'], 'boolean'),
      ...copyAllowedValues(spamGuardStored, ['crossChannelThreshold', 'windowSeconds']),
      ...copyAllowedValues(spamGuardStored, ['action'], 'string')
    };
  }
  const newcomerSandboxStored = isRecord(stored.newcomer_sandbox) ? stored.newcomer_sandbox : stored.newcomerSandbox;
  if (isRecord(newcomerSandboxStored)) {
    modules.newcomerSandbox = {
      ...copyAllowedValues(newcomerSandboxStored, ['enabled', 'blockLinks', 'blockMedia'], 'boolean'),
      ...copyAllowedValues(newcomerSandboxStored, ['durationHours'])
    };
  }

  const wordGuardStored = isRecord(stored.word_guard) ? stored.word_guard : stored.wordGuard;
  if (isRecord(wordGuardStored)) {
    modules.wordGuard = {
      ...copyAllowedValues(wordGuardStored, ['enabled', 'aiEnabled'], 'boolean'),
      ...copyAllowedValues(wordGuardStored, ['timeoutHours']),
      words: Array.isArray(wordGuardStored.words)
        ? wordGuardStored.words.filter((w) => typeof w === 'string' && w.trim()).slice(0, 300)
        : []
    };
  }
function sanitizeLinkRuleList(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry) => typeof entry === 'string' && entry.trim().length > 0 && entry.trim().length <= 200)
    .map((entry) => entry.trim())
    .slice(0, 100);
}

  const linkPolicyStored = isRecord(stored.link_policy) ? stored.link_policy : stored.linkPolicy;
  if (isRecord(linkPolicyStored)) {
    modules.linkPolicy = {
      ...copyAllowedValues(linkPolicyStored, ['enabled'], 'boolean'),
      allowedRoleIds: Array.isArray(linkPolicyStored.allowedRoleIds)
        ? linkPolicyStored.allowedRoleIds.filter((id) => typeof id === 'string' && /^\d{17,20}$/.test(id)).slice(0, 100)
        : [],
      allowedUserIds: Array.isArray(linkPolicyStored.allowedUserIds)
        ? linkPolicyStored.allowedUserIds.filter((id) => typeof id === 'string' && /^\d{17,20}$/.test(id)).slice(0, 100)
        : [],
      allowedChannelIds: Array.isArray(linkPolicyStored.allowedChannelIds)
        ? linkPolicyStored.allowedChannelIds.filter((id) => typeof id === 'string' && /^\d{17,20}$/.test(id)).slice(0, 100)
        : [],
      allowedInviteGuildIds: Array.isArray(linkPolicyStored.allowedInviteGuildIds)
        ? linkPolicyStored.allowedInviteGuildIds.filter((id) => typeof id === 'string' && /^\d{17,20}$/.test(id)).slice(0, 100)
        : [],
      channelRules: isRecord(linkPolicyStored.channelRules)
        ? Object.fromEntries(
            Object.entries(linkPolicyStored.channelRules)
              .filter(([id, rule]) => /^\d{17,20}$/.test(id) && isRecord(rule))
              .slice(0, 100)
              .map(([id, rule]) => [id, {
                mode: ['allow_all', 'whitelist_only', 'blacklist_only'].includes(rule.mode) ? rule.mode : 'allow_all',
                allowedLinks: sanitizeLinkRuleList(rule.allowedLinks),
                blockedLinks: sanitizeLinkRuleList(rule.blockedLinks)
              }])
          )
        : {},
      allowedLinks: sanitizeLinkRuleList(linkPolicyStored.allowedLinks),
      blockedLinks: sanitizeLinkRuleList(linkPolicyStored.blockedLinks)
    };
  }

  const backupsStored = isRecord(stored.backups) ? stored.backups : null;
  if (backupsStored) {
    modules.backups = {
      autoSchedule: ['off', 'daily', 'weekly', 'monthly', 'yearly'].includes(backupsStored.autoSchedule)
        ? backupsStored.autoSchedule
        : 'off',
      lastAutoBackupAt: typeof backupsStored.lastAutoBackupAt === 'string' ? backupsStored.lastAutoBackupAt : null
    };
  }

  return {
    guild: { id: guild.id, name: guild.name },
    configured: true,
    updatedAt: row.updated_at,
    settings: {
      language: row.language === 'ar' || row.language === 'en' ? row.language : null,
      securityLogChannelId: typeof row.security_log_channel_id === 'string' ? row.security_log_channel_id : null,
      ownerAlertsEnabled: typeof row.owner_alerts_enabled === 'boolean' ? row.owner_alerts_enabled : null,
      modules
    }
  };
}

function projectSecurityAudit(rawAudit) {
  if (!isRecord(rawAudit) || typeof rawAudit.score !== 'number' || !Array.isArray(rawAudit.checks)) {
    return null;
  }
  return {
    score: Math.max(0, Math.min(100, Math.round(rawAudit.score))),
    grade: typeof rawAudit.grade === 'string' ? rawAudit.grade : 'C',
    status: ['secure', 'warning', 'critical'].includes(rawAudit.status) ? rawAudit.status : 'warning',
    auditedAt: typeof rawAudit.auditedAt === 'string' ? rawAudit.auditedAt : null,
    auditedBy: typeof rawAudit.auditedBy === 'string' ? rawAudit.auditedBy : null,
    summary: isRecord(rawAudit.summary)
      ? {
          passed: Number(rawAudit.summary.passed) || 0,
          warnings: Number(rawAudit.summary.warnings) || 0,
          critical: Number(rawAudit.summary.critical) || 0
        }
      : { passed: 0, warnings: 0, critical: 0 },
    checks: rawAudit.checks
      .filter((item) => isRecord(item) && typeof item.id === 'string')
      .map((item) => ({
        id: item.id,
        category: typeof item.category === 'string' ? item.category : 'general',
        severity: ['pass', 'warn', 'critical'].includes(item.severity) ? item.severity : 'warn',
        points: Number(item.points) || 0,
        maxPoints: Number(item.maxPoints) || 0,
        titleEn: typeof item.titleEn === 'string' ? item.titleEn : '',
        titleAr: typeof item.titleAr === 'string' ? item.titleAr : '',
        detailEn: typeof item.detailEn === 'string' ? item.detailEn : '',
        detailAr: typeof item.detailAr === 'string' ? item.detailAr : '',
        remediationEn: typeof item.remediationEn === 'string' ? item.remediationEn : '',
        remediationAr: typeof item.remediationAr === 'string' ? item.remediationAr : ''
      })),
    aiSummary: isRecord(rawAudit.aiSummary)
      ? {
          summaryAr: typeof rawAudit.aiSummary.summaryAr === 'string' ? rawAudit.aiSummary.summaryAr.slice(0, 600) : '',
          summaryEn: typeof rawAudit.aiSummary.summaryEn === 'string' ? rawAudit.aiSummary.summaryEn.slice(0, 600) : ''
        }
      : null
  };
}

function projectBackup(row, guildId) {
  if (row.guild_id !== guildId) throw new DashboardReadError('READ_UNAVAILABLE');
  const metadata = isRecord(row.metadata) ? row.metadata : {};
  const safeCount = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;
  return {
    id: row.id,
    name: typeof row.backup_name === 'string' ? row.backup_name.slice(0, 100) : null,
    triggerType: row.trigger_type,
    createdBy: row.created_by,
    schemaVersion: row.schema_version,
    createdAt: row.created_at,
    sizeBytes: safeCount(metadata.payload_bytes),
    counts: {
      roles: safeCount(metadata.role_count),
      categories: safeCount(metadata.category_count),
      channels: safeCount(metadata.channel_count)
    }
  };
}

export function createDashboardReadService({
  supabaseClient = supabase,
  getSession,
  resolveAuthorizedGuild,
  resolveUsers = null,
  now = Date.now
}) {
  if (typeof getSession !== 'function' || typeof resolveAuthorizedGuild !== 'function') {
    throw new TypeError('Dashboard reads require server-side session and guild authorization functions.');
  }

  async function resolveProfiles(sessionId, guildId, ids) {
    if (typeof resolveUsers !== 'function' || !Array.isArray(ids) || ids.length === 0) return {};
    const actorId = getSession(sessionId)?.user?.id;
    if (!actorId) return {};
    return resolveUsers(guildId, actorId, ids).catch(() => ({}));
  }

  async function resolveEventSummaries(sessionId, guildId, events) {
    if (!Array.isArray(events) || events.length === 0) return events;
    const mentionIds = events.flatMap((event) => extractMentionIds(event?.summary));
    if (mentionIds.length === 0) return events;
    const profiles = await resolveProfiles(sessionId, guildId, mentionIds);
    return events.map((event) => ({
      ...event,
      summary: replaceMentionsWithNames(event.summary, profiles)
    }));
  }

  async function getAuthorizedGuild(sessionId, requestedGuildId, permission = 'overview-view') {
    if (typeof requestedGuildId !== 'string' || !DISCORD_SNOWFLAKE.test(requestedGuildId)) {
      throw new DashboardReadError('INVALID_GUILD_ID');
    }
    if (!getSession(sessionId)) throw new DashboardReadError('AUTHENTICATION_REQUIRED');

    let guild;
    try {
      guild = await resolveAuthorizedGuild(sessionId, requestedGuildId, permission);
    } catch {
      throw new DashboardReadError('READ_UNAVAILABLE');
    }
    if (!guild || guild.id !== requestedGuildId) throw new DashboardReadError('GUILD_NOT_AVAILABLE');
    return guild;
  }

  async function readPage(query, pagination, project, guildId) {
    let result;
    try {
      result = await query.range(pagination.from, pagination.to);
    } catch {
      throw new DashboardReadError('READ_UNAVAILABLE');
    }
    if (result?.error || !Array.isArray(result?.data)) throw new DashboardReadError('READ_UNAVAILABLE');

    const hasMore = result.data.length > pagination.pageSize;
    const items = result.data.slice(0, pagination.pageSize).map((row) => project(row, guildId));
    return { items, page: pagination.page, limit: pagination.pageSize, hasMore };
  }

  async function listSecurityEvents({ sessionId, guildId, query = {} }) {
    const pagination = parsePagination(query);
    const filters = parseEventFilters(query);
    const guild = await getAuthorizedGuild(sessionId, guildId, 'events-view');
    let readQuery = supabaseClient
      .from('security_events')
      .select('guild_id,id,type,severity,summary,created_at')
      .eq('guild_id', guild.id)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });
    if (filters.severity) readQuery = readQuery.eq('severity', filters.severity);
    if (filters.type) readQuery = readQuery.eq('type', filters.type);
    if (filters.from) readQuery = readQuery.gte('created_at', filters.from);
    if (filters.to) readQuery = readQuery.lte('created_at', filters.to);
    const pageResult = await readPage(readQuery, pagination, projectSecurityEvent, guild.id);
    return {
      ...pageResult,
      items: await resolveEventSummaries(sessionId, guild.id, pageResult.items)
    };
  }

  async function listActiveTracking({ sessionId, guildId, query = {} }) {
    const pagination = parsePagination(query);
    const filters = parseTrackingFilters(query);
    const guild = await getAuthorizedGuild(sessionId, guildId, 'tracking-view');
    const currentTime = new Date(now()).toISOString();
    let readQuery = supabaseClient
      .from('silent_tracking')
      .select('guild_id,id,user_id,started_at,expires_at,score,reasons,status')
      .eq('guild_id', guild.id)
      .eq('status', 'active')
      .gt('expires_at', currentTime)
      .order('started_at', { ascending: false })
      .order('id', { ascending: false });
    if (filters.minScore !== undefined) readQuery = readQuery.gte('score', filters.minScore);
    if (filters.userId) readQuery = readQuery.eq('user_id', filters.userId);
    const pageResult = await readPage(readQuery, pagination, projectTrackingRecord, guild.id);
    const userIds = pageResult.items.map((item) => item.userId).filter(Boolean);
    const profiles = await resolveProfiles(sessionId, guild.id, userIds);
    return {
      ...pageResult,
      items: pageResult.items.map((item) => ({
        ...item,
        member: profiles[item.userId] || null
      }))
    };
  }

  async function getOverview({ sessionId, guildId }) {
    const guild = await getAuthorizedGuild(sessionId, guildId, 'overview-view');
    const cached = overviewCache.get(guild.id);
    const currentTime = now();
    if (cached && currentTime - cached.ts < OVERVIEW_CACHE_TTL_MS) {
      return cached.data;
    }

    const pending = inFlightOverview.get(guild.id);
    if (pending) {
      return pending;
    }

    const expectedGen = overviewGeneration.get(guild.id) || 0;
    const loadPromise = (async () => {
      const generatedAt = now();
      const today = new Date(generatedAt);
      today.setUTCHours(0, 0, 0, 0);
      const todayStart = today.toISOString();
      const activityStart = new Date(today);
      activityStart.setUTCDate(activityStart.getUTCDate() - 6);
      const activityStartIso = activityStart.toISOString();

      const activeTrackingQuery = supabaseClient
        .from('silent_tracking')
        .select('id', { count: 'exact', head: true })
        .eq('guild_id', guild.id)
        .eq('status', 'active')
        .gt('expires_at', new Date(generatedAt).toISOString());
      const alertsTodayQuery = supabaseClient
        .from('security_events')
        .select('id', { count: 'exact', head: true })
        .eq('guild_id', guild.id)
        .gte('created_at', todayStart)
        .lte('created_at', new Date(generatedAt).toISOString())
        .in('severity', ['warning', 'critical']);
      const criticalTodayQuery = supabaseClient
        .from('security_events')
        .select('id', { count: 'exact', head: true })
        .eq('guild_id', guild.id)
        .gte('created_at', todayStart)
        .lte('created_at', new Date(generatedAt).toISOString())
        .eq('severity', 'critical');
      const recentEventsQuery = supabaseClient
        .from('security_events')
        .select('guild_id,id,type,severity,summary,created_at')
        .eq('guild_id', guild.id)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(5);
      const settingsQuery = supabaseClient
        .from('guild_settings')
        .select('guild_id,settings')
        .eq('guild_id', guild.id)
        .maybeSingle();
      const controlSnapshotQuery = Promise.resolve()
        .then(() => supabaseClient.rpc('get_argus_control_snapshot'))
        .then((result) => result?.error ? null : result?.data)
        .catch(() => null);

      // Optimized Single-Query for 7-day activity telemetry instead of 28 sequential count queries
      const activityEventsQuery = supabaseClient
        .from('security_events')
        .select('severity,created_at')
        .eq('guild_id', guild.id)
        .gte('created_at', activityStartIso)
        .lte('created_at', new Date(generatedAt).toISOString())
        .order('created_at', { ascending: true });

      let results;
      let activityEventsResult;
      try {
        [results, activityEventsResult] = await Promise.all([
          Promise.all([
            activeTrackingQuery,
            alertsTodayQuery,
            criticalTodayQuery,
            recentEventsQuery,
            settingsQuery,
            controlSnapshotQuery
          ]),
          activityEventsQuery
        ]);
      } catch {
        throw new DashboardReadError('READ_UNAVAILABLE');
      }

      const [trackingResult, alertsResult, criticalResult, eventsResult, settingsResult, controlSnapshot] = results;
      if (results.some((result) => result?.error) ||
          !Number.isInteger(trackingResult?.count) ||
          !Number.isInteger(alertsResult?.count) ||
          !Number.isInteger(criticalResult?.count) ||
          !Array.isArray(eventsResult?.data) ||
          !settingsResult || (settingsResult.data !== null && typeof settingsResult.data !== 'object')) {
        throw new DashboardReadError('READ_UNAVAILABLE');
      }

      // Build the 7 days breakdown in O(N) memory from the single batch of activity events
      const dayBuckets = new Map();
      for (let index = 0; index < 7; index += 1) {
        const dayStart = new Date(activityStart);
        dayStart.setUTCDate(dayStart.getUTCDate() + index);
        const dateKey = dayStart.toISOString().slice(0, 10);
        dayBuckets.set(dateKey, { date: dateKey, total: 0, critical: 0, warning: 0, info: 0 });
      }

      if (Array.isArray(activityEventsResult?.data)) {
        for (const event of activityEventsResult.data) {
          const dateKey = typeof event.created_at === 'string' ? event.created_at.slice(0, 10) : null;
          const bucket = dayBuckets.get(dateKey);
          if (bucket) {
            bucket.total += 1;
            if (event.severity === 'critical') bucket.critical += 1;
            else if (event.severity === 'warning') bucket.warning += 1;
            else if (event.severity === 'info') bucket.info += 1;
          }
        }
      }

      const activityResults = Array.from(dayBuckets.values());
      const rawEvents = eventsResult.data.map((row) => projectSecurityEvent(row, guild.id));
      const events = await resolveEventSummaries(sessionId, guild.id, rawEvents);
      const settings = settingsResult.data?.settings && typeof settingsResult.data.settings === 'object'
        ? settingsResult.data.settings
        : {};
      const protection = projectProtectionStatus(settings, controlSnapshot, guild.id);

      const payload = {
        guild: { id: guild.id, name: guild.name, icon: guild.icon || null },
        generatedAt: new Date(generatedAt).toISOString(),
        dataWindow: { timezone: 'UTC', dayStartsAt: todayStart },
        summary: {
          protection,
          activeTrackedMembers: trackingResult.count,
          securityAlertsToday: {
            total: alertsResult.count,
            critical: criticalResult.count
          },
          database: { status: 'connected' }
        },
        activity: {
          available: !activityEventsResult?.error,
          timezone: 'UTC',
          days: activityResults
        },
        recentEvents: events,
        securityAudit: projectSecurityAudit(settings.security_audit || settings.securityAudit)
      };

      setOverviewCache(guild.id, payload, generatedAt, expectedGen);
      return payload;
    })();

    inFlightOverview.set(guild.id, loadPromise);
    try {
      return await loadPromise;
    } finally {
      if (inFlightOverview.get(guild.id) === loadPromise) {
        inFlightOverview.delete(guild.id);
      }
    }
  }

  async function getGuildSettings({ sessionId, guildId }) {
    const guild = await getAuthorizedGuild(sessionId, guildId, 'settings-view');
    let result;
    try {
      result = await supabaseClient
        .from('guild_settings')
        .select('guild_id,language,security_log_channel_id,owner_alerts_enabled,settings,updated_at')
        .eq('guild_id', guild.id)
        .maybeSingle();
    } catch {
      throw new DashboardReadError('READ_UNAVAILABLE');
    }
    if (result?.error || (result?.data !== null && !isRecord(result?.data))) {
      throw new DashboardReadError('READ_UNAVAILABLE');
    }
    return projectGuildSettings(result.data, guild);
  }

  async function listBackups({ sessionId, guildId, query = {} }) {
    const pagination = parsePagination(query);
    validateQueryKeys(query, new Set(['page', 'limit']));
    const guild = await getAuthorizedGuild(sessionId, guildId, 'backups-view');

    const readQuery = supabaseClient
      .from('server_backups')
      .select('guild_id,id,backup_name,trigger_type,created_by,schema_version,metadata,created_at')
      .eq('guild_id', guild.id)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });
    const pageResult = await readPage(readQuery, pagination, projectBackup, guild.id);
    const creatorIds = pageResult.items
      .map((item) => item.createdBy)
      .filter((id) => typeof id === 'string' && /^\d{17,20}$/.test(id));
    const profiles = await resolveProfiles(sessionId, guild.id, creatorIds);
    return {
      ...pageResult,
      items: pageResult.items.map((item) => {
        const profile = profiles[item.createdBy];
        const createdByName = profile ? (profile.displayName || profile.globalName || profile.username) : null;
        return createdByName ? { ...item, createdByName } : item;
      })
    };
  }

  async function inspectGuildMember({ sessionId, guildId, userId }) {
    if (!/^\d{17,20}$/.test(userId || '')) {
      throw new DashboardReadError('INVALID_QUERY', 'Invalid user id.');
    }
    const guild = await getAuthorizedGuild(sessionId, guildId, 'members-list');
    const createdAtMs = Number((BigInt(userId) >> 22n) + 1420070400000n);
    const accountAgeDays = Math.max(0, Math.floor((now() - createdAtMs) / 86_400_000));

    let trackingRes;
    let trustRes;
    let eventsRes;
    try {
      [trackingRes, trustRes, eventsRes] = await Promise.all([
        supabaseClient
          .from('silent_tracking')
          .select('score,risk_tier,expires_at,status')
          .eq('guild_id', guild.id)
          .eq('user_id', userId)
          .eq('status', 'active')
          .gt('expires_at', new Date(now()).toISOString())
          .maybeSingle(),
        supabaseClient
          .from('staff_trust')
          .select('user_id,note,created_at')
          .eq('guild_id', guild.id)
          .eq('user_id', userId)
          .maybeSingle(),
        supabaseClient
          .from('security_events')
          .select('id,type,severity,summary,created_at')
          .eq('guild_id', guild.id)
          .or(`target_id.eq.${userId},actor_id.eq.${userId}`)
          .order('created_at', { ascending: false })
          .limit(20)
      ]);
    } catch {
      throw new DashboardReadError('READ_UNAVAILABLE');
    }
    if (eventsRes?.error) {
      throw new DashboardReadError('READ_UNAVAILABLE');
    }

    const trusted = Boolean(trustRes?.data);
    const tracking = trackingRes?.data || null;
    const events = Array.isArray(eventsRes?.data) ? eventsRes.data : [];
    const warningOrCritical = events.filter((e) => e.severity === 'warning' || e.severity === 'critical').length;

    let riskScore = 0;
    if (!trusted) {
      if (accountAgeDays < 7) riskScore += 35;
      else if (accountAgeDays < 30) riskScore += 20;
      if (tracking) riskScore += Math.min(35, (Number(tracking.score) || 1) * 10);
      riskScore += Math.min(30, warningOrCritical * 10);
    }
    riskScore = Math.max(0, Math.min(100, riskScore));
    const riskLevel = riskScore >= 70 ? 'critical' : riskScore >= 40 ? 'high' : riskScore >= 20 ? 'medium' : 'low';

    return {
      userId,
      createdAt: new Date(createdAtMs).toISOString(),
      accountAgeDays,
      trusted,
      tracking: tracking
        ? { active: true, score: tracking.score, tier: tracking.risk_tier || 'suspicious', expiresAt: tracking.expires_at }
        : { active: false },
      eventsCount: events.length,
      warningOrCriticalCount: warningOrCritical,
      recentEvents: await resolveEventSummaries(sessionId, guild.id, events.slice(0, 5).map((row) => ({
        id: row.id,
        type: row.type,
        severity: row.severity,
        summary: row.summary,
        createdAt: row.created_at
      }))),
      riskScore,
      riskLevel
    };
  }

  return Object.freeze({
    getOverview,
    listSecurityEvents,
    listActiveTracking,
    getGuildSettings,
    listBackups,
    inspectGuildMember
  });
}

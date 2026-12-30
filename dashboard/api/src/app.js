import { randomUUID, timingSafeEqual } from 'node:crypto';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import compress from '@fastify/compress';
import etag from '@fastify/etag';
import config from './config.js';
import { checkDatabaseConnection } from './services/supabase.js';
import { createDiscordOAuth } from './services/auth/discordOAuth.js';
import { createBotHeartbeatTracker } from './services/botHeartbeat.js';
import { createBotControlDeliveryTracker } from './services/botControlDelivery.js';
import { createDashboardReadService, DashboardReadError } from './services/dashboardRead.js';
import { invalidateDashboardReadCache } from './services/dashboardRead.js';
import { supabase } from './services/supabase.js';
import { askGeminiAssistant } from './services/geminiAssistant.js';
import { createMemberResolver } from './services/discordMemberResolver.js';
import {
  assignSubscriptionGuild,
  claimSeatGift,
  createPromoCode,
  createSeatGift,
  deletePromoCode,
  enforceGuildPlanGate,
  getGuildEffectivePlanAndLimits,
  getUserSubscriptions,
  listPromoCodes,
  readPlanLimits,
  redeemPromoCode,
  removeSubscriptionGuild,
  setGuildPlanTier,
  sweepExpiredPlansIfDue,
  updatePlanLimits,
  updatePromoCode
} from './services/subscriptions.js';

const CONTROL_FEATURES = ['antiNuke', 'raidDefense', 'tracking', 'linkScanning', 'verification', 'backups', 'alerts'];
const DASHBOARD_PERMISSION_KEYS = [
  'overview.view', 'tracking.view', 'tracking.manage', 'members.view',
  'members.kick', 'members.moderate', 'events.view',
  'settings.view', 'settings.manage', 'backups.view', 'backups.create',
  'protection.manage'
];

function validDashboardAccessEntries(entries, guildId) {
  if (!Array.isArray(entries) || entries.length > 100) return false;
  const subjects = new Set();
  return entries.every((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
        Object.keys(entry).length !== 3 ||
        !['role', 'user'].includes(entry.subjectType) ||
        typeof entry.subjectId !== 'string' || !/^\d{17,20}$/.test(entry.subjectId) ||
        (entry.subjectType === 'role' && entry.subjectId === guildId) ||
        !Array.isArray(entry.permissions) || entry.permissions.length > DASHBOARD_PERMISSION_KEYS.length ||
        entry.permissions.some((permission) => !DASHBOARD_PERMISSION_KEYS.includes(permission)) ||
        new Set(entry.permissions).size !== entry.permissions.length) return false;
    const key = `${entry.subjectType}:${entry.subjectId}`;
    if (subjects.has(key)) return false;
    subjects.add(key);
    return true;
  });
}

export function buildApp({ databaseCheck = checkDatabaseConnection, authService = createDiscordOAuth(config) } = {}) {
  const app = Fastify({
    logger: {
      level: config.nodeEnv === 'production' ? 'info' : 'debug',
      redact: ['req.headers.authorization', 'req.headers.cookie']
    },
    bodyLimit: 64 * 1024,
    requestTimeout: 10_000,
    trustProxy: true,
    // OAuth callbacks contain one-time codes in their query string. Avoid
    // automatic request logs that could record those values.
    disableRequestLogging: true
  });

  const memberResolver = createMemberResolver({
    getBridgeUrl: () => app.dashboardActionBridgeUrl,
    bridgeSecret: config.dashboardActionBridge.secret,
    enabled: config.dashboardActionBridge.enabled
  });
  app.decorate('dashboardRead', createDashboardReadService({
    getSession: authService.getSession,
    resolveAuthorizedGuild: authService.resolveAuthorizedGuild,
    resolveUsers: memberResolver.resolveGuildUsers
  }));
  app.decorate('botHeartbeat', createBotHeartbeatTracker(config.dashboardBotHeartbeat));
  app.decorate('botControlDelivery', createBotControlDeliveryTracker(config.dashboardBotHeartbeat));
  app.decorate('dashboardActionBridgeUrl', config.dashboardActionBridge.url);

  app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'same-site' }
  });
  // Automatic ETag generation must run before compression so ETags are computed
  // on uncompressed payloads and 304 responses skip compression work.
  app.register(etag);
  // Compress responses >= 512 bytes (gzip preferred, deflate fallback)
  app.register(compress, { global: true, threshold: 512, encodings: ['gzip', 'deflate'] });
  app.register(cors, {
    origin: (origin, callback) => callback(null, origin === config.webOrigin ? origin : false),
    methods: ['GET', 'POST', 'OPTIONS'],
    credentials: true,
    maxAge: 600
  });
  app.register(rateLimit, { max: 60, timeWindow: '1 minute' });

  // Register routes after plugins finish booting so onRoute hooks (e.g. @fastify/compress) attach to every route
  app.after(() => {
    authService.registerRoutes(app);

  app.post('/api/v1/bot/heartbeat', {
    config: { rateLimit: { max: 12, timeWindow: '1 minute' } }
  }, async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (!app.botHeartbeat.enabled) {
      return reply.code(503).send({ error: { code: 'BOT_HEARTBEAT_NOT_CONFIGURED', message: 'Bot heartbeat reporting is not configured.' } });
    }
    const expected = Buffer.from(`Bearer ${config.dashboardBotHeartbeat.token}`);
    const actual = Buffer.from(request.headers.authorization || '');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      return reply.code(401).send({ error: { code: 'BOT_HEARTBEAT_UNAUTHORIZED', message: 'The bot heartbeat could not be authenticated.' } });
    }
    if (request.body !== undefined) {
      if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
        return reply.code(400).send({ error: { code: 'BOT_HEARTBEAT_INVALID_REQUEST', message: 'The bot heartbeat request body is invalid.' } });
      }
      const publicBridgeUrl = request.body.actionBridgeUrl;
      if (typeof publicBridgeUrl === 'string') {
        try {
          const parsed = new URL(publicBridgeUrl);
          const configuredHost = new URL(config.dashboardActionBridge.url).hostname.toLowerCase();
          const allowedHosts = (process.env.DASHBOARD_ACTION_BRIDGE_ALLOWED_HOSTS || configuredHost)
            .split(',')
            .map((host) => host.trim().toLowerCase())
            .filter(Boolean);
          if (parsed.protocol !== 'https:' || parsed.username || parsed.password ||
              parsed.search || parsed.hash || parsed.pathname !== '/v1/tracking/actions' ||
              !allowedHosts.includes(parsed.hostname.toLowerCase())) {
            throw new Error('Invalid public action bridge URL');
          }
          app.dashboardActionBridgeUrl = parsed.toString();
        } catch {
          return reply.code(400).send({ error: { code: 'BOT_HEARTBEAT_INVALID_BRIDGE_URL', message: 'The public action bridge URL is invalid.' } });
        }
      }
    }

    const receivedAt = app.botHeartbeat.record();
    return { status: 'accepted', receivedAt: new Date(receivedAt).toISOString() };
  });

  // Bot control polling is authenticated with the existing heartbeat secret.
  // The API returns only operational flags; missing rows retain safe defaults.
  app.get('/api/v1/bot/control', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    const expected = Buffer.from(`Bearer ${config.dashboardBotHeartbeat.token}`);
    const actual = Buffer.from(request.headers.authorization || '');
    if (!app.botHeartbeat.enabled || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      return reply.code(401).send({ error: { code: 'BOT_CONTROL_UNAUTHORIZED', message: 'Bot control authentication failed.' } });
    }
    await sweepExpiredPlansIfDue();
    const [controlResult, planLimits] = await Promise.all([
      supabase.rpc('get_argus_control_snapshot'),
      readPlanLimits()
    ]);
    if (controlResult.error || !controlResult.data || typeof controlResult.data !== 'object') {
      request.log.warn({ event: 'bot_control_read_failed' }, 'Bot control settings could not be read');
      return reply.code(503).send({ error: { code: 'BOT_CONTROL_UNAVAILABLE', message: 'Bot control settings are temporarily unavailable.' } });
    }
    return { ...controlResult.data, planLimits, fetchedAt: new Date().toISOString() };
  });

  app.post('/api/v1/bot/control/ack', {
    config: { rateLimit: { max: 12, timeWindow: '1 minute' } }
  }, async (request, reply) => {
    reply.header('cache-control', 'no-store');
    const expected = Buffer.from(`Bearer ${config.dashboardBotHeartbeat.token}`);
    const actual = Buffer.from(request.headers.authorization || '');
    if (!app.botHeartbeat.enabled || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      return reply.code(401).send({ error: { code: 'BOT_CONTROL_ACK_UNAUTHORIZED', message: 'Bot control acknowledgement authentication failed.' } });
    }
    const body = request.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || !/^(0|[1-9]\d{0,19})$/.test(String(body.revision ?? ''))) {
      return reply.code(400).send({ error: { code: 'BOT_CONTROL_ACK_INVALID', message: 'A control revision is required.' } });
    }
    const recorded = app.botControlDelivery.record(body.revision);
    return { acknowledged: true, revision: recorded.revision };
  });

  app.get('/api/v1/admin/control', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    if (!authService.isSiteAdmin?.(sessionId)) return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Site administrator access is required.' } });
    await sweepExpiredPlansIfDue();
    const page = Math.max(1, Math.min(10_000, Number.parseInt(request.query?.page, 10) || 1));
    const pageSize = 100;
    const search = typeof request.query?.search === 'string'
      ? request.query.search.trim().replace(/[^\p{L}\p{N} -]/gu, '').slice(0, 80) : '';
    let guildQuery = supabase.from('guilds').select('guild_id,name,is_active,argus_guild_control(enabled,plan,plan_tier,plan_expires_at,feature_overrides,feature_plans)', { count: 'exact' }).order('name');
    if (search) guildQuery = /^\d{17,20}$/.test(search) ? guildQuery.eq('guild_id', search) : guildQuery.ilike('name', `%${search}%`);
    guildQuery = guildQuery.range((page - 1) * pageSize, page * pageSize - 1);
    const [globalResult, guildResult, planResult, planLimits, auditResult, auditVersionResult] = await Promise.all([
      supabase.from('argus_global_control').select('maintenance_mode,updated_at').eq('control_id', true).maybeSingle(),
      guildQuery,
      supabase.from('argus_plan_features').select('plan,features,updated_at'),
      readPlanLimits(),
      supabase.from('argus_control_audit').select('id,actor_id,scope,target_id,action,before_state,after_state,created_at').order('created_at', { ascending: false }).limit(30),
      supabase.from('argus_control_audit').select('id').order('id', { ascending: false }).limit(1).maybeSingle()
    ]);
    if (globalResult.error || guildResult.error || planResult.error || auditResult.error || auditVersionResult.error) {
      request.log.warn({ event: 'admin_control_read_failed' }, 'Admin control data could not be loaded');
      return reply.code(503).send({ error: { code: 'CONTROL_DATA_UNAVAILABLE', message: 'Control data is unavailable. Apply the control-plane migration first.' } });
    }
    return {
      global: globalResult.data || { maintenance_mode: false },
      guilds: (guildResult.data || []).map((row) => ({
        guildId: row.guild_id, name: row.name || row.guild_id, active: row.is_active,
        control: (Array.isArray(row.argus_guild_control) ? row.argus_guild_control[0] : row.argus_guild_control) || { enabled: true, plan: 'free', plan_tier: 'basic', plan_expires_at: null, feature_overrides: {}, feature_plans: {} }
      })),
      serverPage: { page, pageSize, total: guildResult.count || 0, search },
      plans: planResult.data || [], planLimits, audit: auditResult.data || [], botControlConfigured: app.botHeartbeat.enabled,
      botHeartbeat: app.botHeartbeat.snapshot(),
      botControlDelivery: app.botControlDelivery.snapshot(auditVersionResult.data?.id ?? '0')
    };
  });

  app.post('/api/v1/admin/control', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) return reply.code(415).send({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'A JSON request body is required.' } });
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    if (!authService.isSiteAdmin?.(sessionId)) return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Site administrator access is required.' } });
    const { scope, targetId, changes } = request.body || {};
    if (!['global', 'guild', 'plan'].includes(scope) || !changes || typeof changes !== 'object' || Array.isArray(changes)) return reply.code(400).send({ error: { code: 'INVALID_CONTROL_CHANGE', message: 'A valid control change is required.' } });
    const actorId = session.user?.id || session.userId;
    const validGlobalChange = scope === 'global' && targetId === 'global' && Object.keys(changes).length === 1 && typeof changes.maintenanceMode === 'boolean';
    const validGuildChange = scope === 'guild' && /^\d{17,20}$/.test(targetId || '') && Object.keys(changes).length > 0 && Object.keys(changes).every((keyName) => ['enabled', 'plan', 'feature', 'featurePlan'].includes(keyName));
    const validPlanChange = scope === 'plan' && ['free', 'paid'].includes(targetId) && Object.keys(changes).length === 2 && CONTROL_FEATURES.includes(changes.exclusiveFeature) && typeof changes.enabled === 'boolean';
    if (validGuildChange) {
      if (changes.enabled !== undefined && typeof changes.enabled !== 'boolean') return reply.code(400).send({ error: { code: 'INVALID_CONTROL_CHANGE', message: 'Guild enabled must be boolean.' } });
      if (changes.plan !== undefined && !['free', 'paid'].includes(changes.plan)) return reply.code(400).send({ error: { code: 'INVALID_CONTROL_CHANGE', message: 'Plan must be free or paid.' } });
      if (changes.feature && (!CONTROL_FEATURES.includes(changes.feature.key) || ![true, false, null].includes(changes.feature.value))) return reply.code(400).send({ error: { code: 'INVALID_CONTROL_CHANGE', message: 'Invalid feature override.' } });
      if (changes.featurePlan !== undefined && (!changes.featurePlan || Object.keys(changes).length !== 1 || Object.keys(changes.featurePlan).length !== 2 || !CONTROL_FEATURES.includes(changes.featurePlan.key) || !['free', 'paid'].includes(changes.featurePlan.plan))) return reply.code(400).send({ error: { code: 'INVALID_CONTROL_CHANGE', message: 'Invalid per-server feature plan.' } });
    }
    if (!validGlobalChange && !validGuildChange && !validPlanChange) return reply.code(400).send({ error: { code: 'INVALID_CONTROL_CHANGE', message: 'The control change is not supported.' } });

    const write = scope === 'plan'
      ? await supabase.rpc('set_argus_exclusive_plan_feature', {
        p_plan: targetId, p_feature: changes.exclusiveFeature, p_enabled: changes.enabled, p_actor_id: actorId
      })
      : scope === 'guild' && changes.featurePlan
        ? await supabase.rpc('set_argus_guild_feature_plan', {
          p_guild_id: targetId, p_feature: changes.featurePlan.key, p_plan: changes.featurePlan.plan, p_actor_id: actorId
        })
      : await supabase.rpc('apply_argus_control_change', {
        p_scope: scope, p_target_id: targetId, p_actor_id: actorId, p_changes: changes
      });
    if (write.error) {
      request.log.warn({ event: 'admin_control_write_failed', scope }, 'Control change and audit transaction failed');
      return reply.code(503).send({ error: { code: 'CONTROL_WRITE_FAILED', message: 'The control change and its audit record could not be saved.' } });
    }
    invalidateDashboardReadCache(scope === 'guild' ? targetId : undefined);
    return { saved: true, state: write.data };
  });

  app.patch('/api/v1/admin/plan-limits', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    if (!authService.isSiteAdmin?.(sessionId)) return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Site administrator access is required.' } });
    const { plan, limits } = request.body || {};
    try {
      const updated = await updatePlanLimits(plan, limits || {}, session.user?.id || session.userId);
      return { saved: true, limit: updated };
    } catch (e) {
      return reply.code(400).send({ error: { code: 'INVALID_PLAN_LIMITS', message: e.message } });
    }
  });

  app.post('/api/v1/admin/guilds/:guildId/plan', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    if (!authService.isSiteAdmin?.(sessionId)) return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Site administrator access is required.' } });
    const { planTier, durationDays } = request.body || {};
    try {
      const updated = await setGuildPlanTier(request.params?.guildId, planTier, durationDays ?? null, session.user?.id || session.userId);
      invalidateDashboardReadCache(request.params?.guildId);
      return { saved: true, control: updated };
    } catch (e) {
      return reply.code(400).send({ error: { code: 'INVALID_GUILD_PLAN', message: e.message } });
    }
  });

  app.get('/api/v1/admin/codes', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    if (!authService.isSiteAdmin?.(sessionId)) return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Site administrator access is required.' } });
    const codes = await listPromoCodes();
    return { codes };
  });

  app.post('/api/v1/admin/codes', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    if (!authService.isSiteAdmin?.(sessionId)) return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Site administrator access is required.' } });
    try {
      const code = await createPromoCode(request.body || {}, session.user?.id || session.userId);
      return reply.code(201).send({ code });
    } catch (e) {
      return reply.code(400).send({ error: { code: 'CODE_CREATE_FAILED', message: e.message } });
    }
  });

  app.patch('/api/v1/admin/codes/:id', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    if (!authService.isSiteAdmin?.(sessionId)) return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Site administrator access is required.' } });
    const codeId = Number.parseInt(request.params?.id, 10);
    if (!Number.isInteger(codeId) || codeId <= 0) return reply.code(400).send({ error: { code: 'INVALID_CODE_ID', message: 'Invalid code ID.' } });
    const code = await updatePromoCode(codeId, request.body || {});
    return { code };
  });

  app.delete('/api/v1/admin/codes/:id', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    if (!authService.isSiteAdmin?.(sessionId)) return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Site administrator access is required.' } });
    const codeId = Number.parseInt(request.params?.id, 10);
    if (!Number.isInteger(codeId) || codeId <= 0) return reply.code(400).send({ error: { code: 'INVALID_CODE_ID', message: 'Invalid code ID.' } });
    return deletePromoCode(codeId);
  });

  app.get('/api/v1/subscriptions/me', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    const userId = session.user?.id || session.userId;
    const [subscriptions, planLimits] = await Promise.all([getUserSubscriptions(userId), readPlanLimits()]);
    return { subscriptions, planLimits };
  });

  app.post('/api/v1/subscriptions/redeem', {
    config: { rateLimit: { max: 15, timeWindow: '1 minute' } }
  }, async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    const { code, guildId, preferredPlan } = request.body || {};
    const result = await redeemPromoCode({
      code,
      userId: session.user?.id || session.userId,
      guildId,
      preferredPlan
    });
    if (result?.type === 'activated' && guildId) invalidateDashboardReadCache(guildId);
    return result;
  });

  app.post('/api/v1/subscriptions/guilds', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    const { subscriptionId, guildId } = request.body || {};
    const result = await assignSubscriptionGuild({
      subscriptionId,
      userId: session.user?.id || session.userId,
      guildId
    });
    if (result?.ok && guildId) invalidateDashboardReadCache(guildId);
    return result;
  });

  app.delete('/api/v1/subscriptions/guilds', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    const { subscriptionId, seatId } = request.body || {};
    const result = await removeSubscriptionGuild({
      subscriptionId,
      userId: session.user?.id || session.userId,
      seatId
    });
    invalidateDashboardReadCache();
    return result;
  });

  app.post('/api/v1/subscriptions/seat-gifts', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    const { subscriptionId, recipientUserId } = request.body || {};
    return createSeatGift({
      subscriptionId,
      userId: session.user?.id || session.userId,
      recipientUserId
    });
  });

  app.post('/api/v1/subscriptions/seat-gifts/claim', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    const { giftToken, guildId } = request.body || {};
    const result = await claimSeatGift({
      giftToken,
      userId: session.user?.id || session.userId,
      guildId
    });
    if (result?.ok && guildId) invalidateDashboardReadCache(guildId);
    return result;
  });

  app.get('/api/v1/guilds/:guildId/overview', async (request, reply) => {
    // Allow browser/CDN to serve stale for up to 10s while revalidating
    reply.header('cache-control', 'private, max-age=5, stale-while-revalidate=10');
    reply.header('vary', 'cookie');
    const [overview, planState] = await Promise.all([
      app.dashboardRead.getOverview({
        sessionId: authService.getSessionIdFromRequest(request),
        guildId: request.params?.guildId
      }),
      getGuildEffectivePlanAndLimits(request.params?.guildId)
    ]);
    return {
      ...overview,
      planTier: planState.planTier,
      planExpiresAt: planState.planExpiresAt,
      planLimits: planState.limits,
      summary: {
        ...overview.summary,
        bot: app.botHeartbeat.snapshot()
      }
    };
  });

  app.post('/api/v1/guilds/:guildId/audit', {
    config: { rateLimit: { max: 6, timeWindow: '1 minute' } }
  }, async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) {
      return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) {
      return reply.code(415).send({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'A JSON request body is required.' } });
    }
    const sessionId = authService.getSessionIdFromRequest(request);
    if (!authService.getSession(sessionId)) {
      return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    }
    if (!config.dashboardActionBridge.enabled) {
      return reply.code(503).send({ error: { code: 'AUDIT_BRIDGE_UNAVAILABLE', message: 'Run /argus audit in Discord to refresh the security score.' } });
    }
    const guildId = request.params?.guildId;
    if (!/^\d{17,20}$/.test(guildId || '')) {
      return reply.code(400).send({ error: { code: 'INVALID_GUILD', message: 'Invalid guild id.' } });
    }
    try {
      const authorized = await authService.authorizeGuildAction(sessionId, guildId, 'security-audit');
      if (!authorized) {
        return reply.code(403).send({ error: { code: 'ACTION_PERMISSION_REQUIRED', message: 'You cannot run a security audit for this server.' } });
      }
      const bridgeResponse = await fetch(app.dashboardActionBridgeUrl, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${config.dashboardActionBridge.secret}`,
          'content-type': 'application/json',
          accept: 'application/json'
        },
        body: JSON.stringify({
          guildId,
          actorId: authorized.actorId,
          action: 'security-audit',
          idempotencyKey: randomUUID()
        }),
        signal: AbortSignal.timeout(10_000)
      });
      const result = await bridgeResponse.json().catch(() => null);
      if (!bridgeResponse.ok || !result?.report) {
        return reply.code(bridgeResponse.status || 502).send(result || { error: { code: 'SECURITY_AUDIT_FAILED', message: 'Security audit could not be completed.' } });
      }
      invalidateDashboardReadCache(guildId);
      return { report: result.report };
    } catch (error) {
      if (error?.name === 'DiscordSessionExpiredError') {
        return reply.code(401).send({ error: { code: 'SESSION_EXPIRED', message: 'Sign in with Discord again.' } });
      }
      request.log.warn({ event: 'dashboard_security_audit_unavailable' }, 'Security audit bridge unavailable');
      return reply.code(503).send({ error: { code: 'AUDIT_BRIDGE_UNAVAILABLE', message: 'Run /argus audit in Discord to refresh the security score.' } });
    }
  });

  app.get('/api/v1/guilds/:guildId/members/:userId/inspect', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    return app.dashboardRead.inspectGuildMember({
      sessionId: authService.getSessionIdFromRequest(request),
      guildId: request.params?.guildId,
      userId: request.params?.userId
    });
  });

  app.get('/api/v1/guilds/:guildId/tracking', async (request, reply) => {
    reply.header('cache-control', 'private, no-cache');
    reply.header('vary', 'cookie');
    return app.dashboardRead.listActiveTracking({
      sessionId: authService.getSessionIdFromRequest(request),
      guildId: request.params?.guildId,
      query: request.query
    });
  });

  app.get('/api/v1/guilds/:guildId/access-policy', async (request, reply) => {
    reply.header('cache-control', 'private, no-cache');
    reply.header('vary', 'cookie');
    const sessionId = authService.getSessionIdFromRequest(request);
    const guildId = request.params?.guildId;
    if (!authService.getSession(sessionId)) {
      return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    }
    if (!/^\d{17,20}$/.test(guildId || '')) {
      return reply.code(400).send({ error: { code: 'INVALID_GUILD_ID', message: 'A valid server ID is required.' } });
    }
    try {
      const authorized = await authService.authorizeGuildAction(sessionId, guildId, 'access-policy-read');
      if (!authorized) {
        return reply.code(403).send({ error: { code: 'GUILD_OWNER_REQUIRED', message: 'Only the server owner can manage dashboard access.' } });
      }
      const { data, error } = await supabase
        .from('argus_guild_dashboard_access')
        .select('enabled,entries,updated_at')
        .eq('guild_id', guildId)
        .maybeSingle();
      if (error) {
        request.log.warn({ event: 'dashboard_access_policy_read_failed', guildId }, 'Dashboard access policy could not be read');
        return reply.code(503).send({ error: { code: 'ACCESS_POLICY_UNAVAILABLE', message: 'Dashboard access settings could not be loaded. Apply the required database migration.' } });
      }
      return {
        policy: {
          enabled: data?.enabled === true,
          entries: Array.isArray(data?.entries) ? data.entries : [],
          updatedAt: typeof data?.updated_at === 'string' ? data.updated_at : null
        }
      };
    } catch (error) {
      if (error?.name === 'DiscordSessionExpiredError') {
        return reply.code(401).send({ error: { code: 'SESSION_EXPIRED', message: 'Sign in with Discord again.' } });
      }
      request.log.warn({ event: 'dashboard_access_policy_authorization_failed', guildId }, 'Dashboard access could not be verified');
      return reply.code(503).send({ error: { code: 'ACCESS_POLICY_UNAVAILABLE', message: 'Dashboard access settings could not be loaded right now.' } });
    }
  });

  app.post('/api/v1/guilds/:guildId/tracking/:targetId/actions', {
    config: { rateLimit: { max: 8, timeWindow: '1 minute' } }
  }, async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) {
      return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) {
      return reply.code(415).send({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'A JSON request body is required.' } });
    }
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    if (!config.dashboardActionBridge.enabled) {
      return reply.code(503).send({ error: { code: 'ACTION_BRIDGE_UNAVAILABLE', message: 'Discord actions are not configured.' } });
    }

    const { guildId, targetId } = request.params || {};
    const { action, reason } = request.body || {};
    const idempotencyKey = request.headers['idempotency-key'];
    if (!/^\d{17,20}$/.test(guildId || '') || !/^\d{17,20}$/.test(targetId || '') ||
        !['trust', 'timeout', 'ban'].includes(action) || typeof reason !== 'string' ||
        reason.trim().length < 3 || reason.trim().length > 300 || typeof idempotencyKey !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
      return reply.code(400).send({ error: { code: 'INVALID_ACTION', message: 'Provide a supported action, an idempotency key, and a reason between 3 and 300 characters.' } });
    }

    try {
      const authorized = await authService.authorizeGuildAction(sessionId, guildId, action);
      if (!authorized) return reply.code(403).send({ error: { code: 'ACTION_PERMISSION_REQUIRED', message: 'You cannot perform this action in this server.' } });

      const planGate = await enforceGuildPlanGate({ guildId, action, body });
      if (!planGate.allowed) {
        return reply.code(403).send({
          error: {
            code: planGate.code,
            message: `This capability requires the ${planGate.requiredPlan.toUpperCase()} plan.`,
            requiredPlan: planGate.requiredPlan,
            currentPlan: planGate.currentPlan,
            featureKey: planGate.featureKey,
            limitInfo: planGate.limitInfo
          }
        });
      }

      const bridgeResponse = await fetch(app.dashboardActionBridgeUrl, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${config.dashboardActionBridge.secret}`,
          'content-type': 'application/json',
          accept: 'application/json'
        },
        body: JSON.stringify({ guildId, targetId, actorId: authorized.actorId, action, reason: reason.trim(), idempotencyKey }),
        signal: AbortSignal.timeout(10_000)
      });
      const result = await bridgeResponse.json().catch(() => null);
      if (!result || typeof result !== 'object') {
        return reply.code(502).send({ error: { code: 'ACTION_BRIDGE_INVALID_RESPONSE', message: 'Argus could not confirm the action result. Refresh before retrying.' } });
      }
      if (bridgeResponse.ok) {
        invalidateDashboardReadCache(guildId);
      }
      return reply.code(bridgeResponse.status).send(result);
    } catch (error) {
      if (error?.name === 'DiscordSessionExpiredError') {
        return reply.code(401).send({ error: { code: 'SESSION_EXPIRED', message: 'Sign in with Discord again.' } });
      }
      request.log.warn({ event: 'dashboard_tracking_action_unavailable', action }, 'The Discord action could not be dispatched');
      return reply.code(503).send({ error: { code: 'ACTION_UNAVAILABLE', message: 'The action could not be confirmed. Refresh the tracking list before retrying.' } });
    }
  });

  app.post('/api/v1/guilds/:guildId/actions', {
    config: { rateLimit: { max: 8, timeWindow: '1 minute' } }
  }, async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) {
      return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) {
      return reply.code(415).send({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'A JSON request body is required.' } });
    }

    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    if (!config.dashboardActionBridge.enabled) {
      return reply.code(503).send({ error: { code: 'ACTION_BRIDGE_UNAVAILABLE', message: 'Discord actions are not configured.' } });
    }

    const guildId = request.params?.guildId;
    const body = request.body || {};
    const { action, targetId, reason, durationHours, configChange } = body;
    const idempotencyKey = request.headers['idempotency-key'];
    const backupAction = action === 'backup-create';
    const configAction = action === 'antinuke-config';
    const lockdownAction = ['lockdown-start', 'lockdown-end'].includes(action);
    const settingsAction = ['settings-options', 'settings-save'].includes(action);
    const setupAction = action === 'server-setup';
    const accessPolicyAction = action === 'access-policy-save';
    const backupMutation = ['backup-delete', 'backup-rename', 'backup-restore-preview', 'backup-restore'].includes(action);
    const backupWorkflow = backupAction || backupMutation;
    const durationAction = ['tracking-extend', 'tracking-reduce', 'jail', 'member-timeout'].includes(action);
    if (!/^\d{17,20}$/.test(guildId || '') ||
        !['trust', 'timeout', 'ban', 'kick', 'member-timeout', 'member-release', 'whitelist-add', 'whitelist-remove', 'tracking-clear', 'tracking-extend', 'tracking-reduce', 'jail', 'unjail', 'backup-create', 'antinuke-config', 'lockdown-start', 'lockdown-end', 'backup-delete', 'backup-rename', 'backup-restore-preview', 'backup-restore', 'settings-options', 'settings-save', 'server-setup', 'access-policy-save'].includes(action) ||
        (!backupWorkflow && !configAction && !lockdownAction && !settingsAction && !setupAction && !accessPolicyAction && !/^\d{17,20}$/.test(targetId || '')) ||
        (!backupWorkflow && !settingsAction && !setupAction && !accessPolicyAction && (typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > (lockdownAction ? 200 : 300))) ||
        (accessPolicyAction && (typeof body.accessPolicyEnabled !== 'boolean' ||
          !validDashboardAccessEntries(body.accessPolicyEntries, guildId))) ||
        (action === 'settings-save' && (!body.settings || typeof body.settings !== 'object' || Array.isArray(body.settings) || !Object.keys(body.settings).length)) ||
        (durationAction && (!Number.isInteger(durationHours) || durationHours < 1 || durationHours > 672)) ||
        (configAction && (!configChange || typeof configChange !== 'object' ||
          !['enabled', 'mode', 'threshold'].includes(configChange.setting))) ||
        (backupMutation && (typeof body.snapshotId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.snapshotId))) ||
        (action === 'backup-rename' && (typeof body.backupName !== 'string' || !body.backupName.trim() || body.backupName.trim().length > 100)) ||
        (action === 'backup-restore' && (typeof body.challengeCode !== 'string' || !/^[A-Z0-9]{6}$/i.test(body.challengeCode) ||
          typeof body.nonce !== 'string' || !/^[a-f0-9]{64}$/i.test(body.nonce) ||
          body.allowAdministratorGrant === true || body.destructivePurge === true)) ||
        typeof idempotencyKey !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
      return reply.code(400).send({ error: { code: 'INVALID_ACTION', message: 'Provide a supported action and valid action details.' } });
    }

    try {
      const authorized = await authService.authorizeGuildAction(sessionId, guildId, action);
      if (!authorized) return reply.code(403).send({ error: { code: 'ACTION_PERMISSION_REQUIRED', message: 'You cannot perform this action in this server.' } });

      const planGate = await enforceGuildPlanGate({ guildId, action, body });
      if (!planGate.allowed) {
        return reply.code(403).send({
          error: {
            code: planGate.code,
            message: `This capability requires the ${planGate.requiredPlan.toUpperCase()} plan.`,
            requiredPlan: planGate.requiredPlan,
            currentPlan: planGate.currentPlan,
            featureKey: planGate.featureKey,
            limitInfo: planGate.limitInfo
          }
        });
      }

      const bridgeResponse = await fetch(app.dashboardActionBridgeUrl, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${config.dashboardActionBridge.secret}`,
          'content-type': 'application/json',
          accept: 'application/json'
        },
        body: JSON.stringify({
          guildId,
          targetId: backupWorkflow || configAction || lockdownAction || settingsAction || setupAction || accessPolicyAction ? null : targetId,
          actorId: authorized.actorId,
          action,
          ...(backupWorkflow || settingsAction || setupAction || accessPolicyAction ? {} : { reason: reason.trim() }),
          ...(configAction ? { configChange } : {}),
          ...(action === 'settings-save' ? { settings: body.settings } : {}),
          ...(accessPolicyAction ? {
            accessPolicyEnabled: body.accessPolicyEnabled,
            accessPolicyEntries: body.accessPolicyEntries
          } : {}),
          ...(action === 'backup-create' && typeof body.backupName === 'string' && body.backupName.trim()
            ? { backupName: body.backupName.trim().slice(0, 100) }
            : {}),
          ...(backupMutation ? {
            snapshotId: body.snapshotId,
            ...(action === 'backup-rename' ? { backupName: body.backupName.trim() } : {}),
            ...(action === 'backup-restore-preview' && ['all', 'roles', 'channels', 'overwrites'].includes(body.restoreScope)
              ? { restoreScope: body.restoreScope }
              : {}),
            ...(action === 'backup-restore' ? {
              challengeCode: body.challengeCode,
              nonce: body.nonce,
              ...(['all', 'roles', 'channels', 'overwrites'].includes(body.restoreScope) ? { restoreScope: body.restoreScope } : {})
            } : {})
          } : {}),
          ...(action === 'lockdown-start' && ['soft', 'medium', 'hard'].includes(body.lockdownLevel)
            ? { lockdownLevel: body.lockdownLevel }
            : {}),
          ...(durationAction ? { durationHours } : {}),
          idempotencyKey
        }),
        signal: AbortSignal.timeout(backupAction || lockdownAction || action === 'backup-restore' ? 120_000 : setupAction ? 60_000 : settingsAction || accessPolicyAction ? 30_000 : 10_000)
      });
      const result = await bridgeResponse.json().catch(() => null);
      if (!result || typeof result !== 'object') {
        return reply.code(502).send({ error: { code: 'ACTION_BRIDGE_INVALID_RESPONSE', message: 'Argus could not confirm the action result. Refresh before retrying.' } });
      }
      if (bridgeResponse.ok) {
        invalidateDashboardReadCache(guildId);
      }
      return reply.code(bridgeResponse.status).send(result);
    } catch (error) {
      if (error?.name === 'DiscordSessionExpiredError') {
        return reply.code(401).send({ error: { code: 'SESSION_EXPIRED', message: 'Sign in with Discord again.' } });
      }
      request.log.warn({ event: 'dashboard_action_unavailable', action }, 'The Discord action could not be dispatched');
      return reply.code(503).send({ error: { code: 'ACTION_UNAVAILABLE', message: 'The action could not be confirmed. Refresh before retrying.' } });
    }
  });

  app.get('/api/v1/guilds/:guildId/events', async (request, reply) => {
    reply.header('cache-control', 'private, no-cache');
    reply.header('vary', 'cookie');
    return app.dashboardRead.listSecurityEvents({
      sessionId: authService.getSessionIdFromRequest(request),
      guildId: request.params?.guildId,
      query: request.query
    });
  });

  app.get('/api/v1/guilds/:guildId/settings', async (request, reply) => {
    reply.header('cache-control', 'private, no-cache');
    reply.header('vary', 'cookie');
    const [settingsData, planState] = await Promise.all([
      app.dashboardRead.getGuildSettings({
        sessionId: authService.getSessionIdFromRequest(request),
        guildId: request.params?.guildId
      }),
      getGuildEffectivePlanAndLimits(request.params?.guildId)
    ]);
    return {
      ...settingsData,
      planTier: planState.planTier,
      planExpiresAt: planState.planExpiresAt,
      planLimits: planState.limits
    };
  });

  app.get('/api/v1/guilds/:guildId/members/resolve', {
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } }
  }, async (request, reply) => {
    reply.header('cache-control', 'private, max-age=30');
    reply.header('vary', 'cookie');
    const sessionId = authService.getSessionIdFromRequest(request);
    const session = authService.getSession(sessionId);
    if (!session) {
      return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    }
    const guildId = request.params?.guildId;
    if (!/^\d{17,20}$/.test(guildId || '')) {
      return reply.code(400).send({ error: { code: 'INVALID_GUILD_ID', message: 'A valid server ID is required.' } });
    }
    const rawIds = typeof request.query?.ids === 'string' ? request.query.ids : '';
    const ids = [...new Set(rawIds.split(',').map((s) => s.trim()).filter((s) => /^\d{17,20}$/.test(s)))].slice(0, 50);
    if (ids.length === 0) return { profiles: {} };

    try {
      const guild = await authService.resolveAuthorizedGuild(sessionId, guildId, 'overview-view');
      if (!guild) {
        return reply.code(403).send({ error: { code: 'ACTION_PERMISSION_REQUIRED', message: 'You cannot access this server.' } });
      }
      const profiles = await memberResolver.resolveGuildUsers(guildId, session.user.id, ids);
      return { profiles };
    } catch (error) {
      if (error?.name === 'DiscordSessionExpiredError') {
        return reply.code(401).send({ error: { code: 'SESSION_EXPIRED', message: 'Sign in with Discord again.' } });
      }
      return { profiles: {} };
    }
  });

  app.get('/api/v1/guilds/:guildId/members', {
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } }
  }, async (request, reply) => {
    reply.header('cache-control', 'no-store');
    const sessionId = authService.getSessionIdFromRequest(request);
    if (!authService.getSession(sessionId)) {
      return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    }
    const guildId = request.params?.guildId;
    const query = request.query || {};
    const type = query.type || 'all';
    const search = typeof query.search === 'string' ? query.search.trim() : '';
    const cursor = query.cursor || null;
    const limit = query.limit === undefined ? 25 : Number(query.limit);
    const roleId = query.roleId || null;
    if (!/^\d{17,20}$/.test(guildId || '') ||
        !['all', 'humans', 'bots'].includes(type) ||
        !Number.isInteger(limit) || ![25, 50, 100].includes(limit) ||
        (cursor !== null && (typeof cursor !== 'string' || !/^\d{17,20}$/.test(cursor))) ||
        (roleId !== null && (typeof roleId !== 'string' || !/^\d{17,20}$/.test(roleId))) ||
        search.length > 80 || (query.search !== undefined && typeof query.search !== 'string')) {
      return reply.code(400).send({ error: { code: 'INVALID_MEMBER_QUERY', message: 'The member search or pagination options are invalid.' } });
    }
    if (!config.dashboardActionBridge.enabled) {
      return reply.code(503).send({ error: { code: 'ACTION_BRIDGE_UNAVAILABLE', message: 'Discord member data is not configured.' } });
    }
    try {
      const authorized = await authService.authorizeGuildAction(sessionId, guildId, 'members-list');
      if (!authorized) {
        return reply.code(403).send({ error: { code: 'ACTION_PERMISSION_REQUIRED', message: 'Manage Server permission is required to view this member list.' } });
      }
      const bridgeResponse = await fetch(app.dashboardActionBridgeUrl, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${config.dashboardActionBridge.secret}`,
          'content-type': 'application/json',
          accept: 'application/json'
        },
        body: JSON.stringify({
          guildId,
          actorId: authorized.actorId,
          action: 'members-list',
          memberType: type,
          memberSearch: search,
          memberCursor: cursor,
          memberRoleId: roleId,
          memberLimit: limit,
          idempotencyKey: randomUUID()
        }),
        signal: AbortSignal.timeout(9_000)
      });
      const result = await bridgeResponse.json().catch(() => null);
      if (!result || typeof result !== 'object') {
        return reply.code(502).send({ error: { code: 'ACTION_BRIDGE_INVALID_RESPONSE', message: 'Argus returned an invalid member list response.' } });
      }
      return reply.code(bridgeResponse.status).send(bridgeResponse.ok ? {
        ...result,
        capabilities: { kick: authorized.canKick, moderate: authorized.canModerate, whitelist: authorized.canWhitelist }
      } : result);
    } catch (error) {
      if (error?.name === 'DiscordSessionExpiredError') {
        return reply.code(401).send({ error: { code: 'SESSION_EXPIRED', message: 'Sign in with Discord again.' } });
      }
      request.log.warn({ event: 'dashboard_member_list_unavailable' }, 'The Discord member list could not be loaded');
      return reply.code(503).send({ error: { code: 'MEMBER_LIST_UNAVAILABLE', message: 'The member list could not be loaded. Retry shortly.' } });
    }
  });

  app.get('/api/v1/guilds/:guildId/backups', async (request, reply) => {
    reply.header('cache-control', 'private, no-cache');
    reply.header('vary', 'cookie');
    return app.dashboardRead.listBackups({
      sessionId: authService.getSessionIdFromRequest(request),
      guildId: request.params?.guildId,
      query: request.query
    });
  });

  app.get('/api/v1/admin/health', async (request, reply) => {
    const sessionId = authService.getSessionIdFromRequest(request);
    reply.header('cache-control', 'no-store');
    if (!authService.getSession(sessionId)) {
      return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    }
    if (!authService.isSiteAdmin?.(sessionId)) {
      return reply.code(403).send({ error: { code: 'SITE_ADMIN_REQUIRED', message: 'Site administrator access is required.' } });
    }

    let database = { status: 'connected' };
    try {
      await databaseCheck();
    } catch {
      database = { status: 'unavailable' };
    }
    let actionBridge = { status: app.dashboardActionBridgeUrl ? 'unknown' : 'unconfigured' };
    if (app.dashboardActionBridgeUrl) {
      try {
        const probe = await fetch(app.dashboardActionBridgeUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: '{}',
          signal: AbortSignal.timeout(2500)
        });
        actionBridge = { status: probe.status === 502 || probe.status === 503 ? 'unreachable' : 'available' };
      } catch {
        actionBridge = { status: 'unreachable' };
      }
    }
    return {
      generatedAt: new Date().toISOString(),
      api: { status: 'available' },
      database,
      bot: app.botHeartbeat.snapshot(),
      actionBridge,
      discordGateway: { status: 'unknown', reason: 'The dashboard API cannot observe the bot gateway directly.' }
    };
  });

  app.post('/api/v1/assistant/chat', {
    config: { rateLimit: { max: 12, timeWindow: '1 minute' } }
  }, async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (request.headers.origin !== config.webOrigin) {
      return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: 'The request origin is not allowed.' } });
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) {
      return reply.code(415).send({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'A JSON request body is required.' } });
    }
    if (!config.gemini.enabled) {
      return reply.code(503).send({ error: { code: 'ASSISTANT_NOT_CONFIGURED', message: 'The AI assistant is not configured.' } });
    }

    const body = request.body || {};
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const language = body.language === 'en' ? 'en' : 'ar';
    const guildId = typeof body.guildId === 'string' && /^\d{17,20}$/.test(body.guildId) ? body.guildId : null;
    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
    if (!message || message.length > 500) {
      return reply.code(400).send({ error: { code: 'INVALID_ASSISTANT_MESSAGE', message: 'Provide a message between 1 and 500 characters.' } });
    }

    const sessionId = authService.getSessionIdFromRequest(request);
    if (!authService.getSession(sessionId)) {
      return reply.code(401).send({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with Discord to continue.' } });
    }

    let guildContext = null;
    if (guildId) {
      guildContext = await app.dashboardRead.getGuildOverview({ sessionId, guildId }).catch(() => null);
    }

    try {
      const result = await askGeminiAssistant({
        apiKey: config.gemini.apiKey,
        model: config.gemini.model,
        fallbackModel: config.gemini.fallbackModel,
        message,
        language,
        history,
        guildContext
      });
      return {
        reply: result.reply,
        model: result.modelUsed,
        poweredBy: 'gemini'
      };
    } catch (error) {
      request.log.warn({ event: 'assistant_chat_failed', code: error?.status || error?.code || 'ERROR' }, 'Gemini assistant request failed');
      return reply.code(503).send({ error: { code: 'ASSISTANT_UNAVAILABLE', message: 'The AI assistant is temporarily unavailable.' } });
    }
  });

  app.get('/health/live', async () => ({ status: 'ok' }));

  app.get('/api/v1/health/ready', async (_request, reply) => {
    try {
      await databaseCheck();
      return { status: 'ready', database: 'connected' };
    } catch (error) {
      app.log.error({ code: error?.code || 'DATABASE_CHECK_FAILED' }, 'Dashboard database readiness check failed');
      return reply.code(503).send({ status: 'degraded', database: 'unavailable' });
    }
  });

  app.setNotFoundHandler(async (_request, reply) => {
    return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Route not found.' } });
  });

  app.setErrorHandler(async (error, request, reply) => {
    reply.header('cache-control', 'no-store');
    if (error instanceof DashboardReadError) {
      app.log.warn({
        code: error.code,
        route: request.routeOptions?.url
      }, 'Dashboard data read failed');
      return reply.code(error.statusCode).send({
        error: { code: error.code, message: error.message }
      });
    }
    app.log.error({ code: error?.code || 'REQUEST_FAILED' }, 'Dashboard API request failed');
    return reply.code(error.statusCode && error.statusCode < 500 ? error.statusCode : 500).send({
      error: {
        code: error.statusCode && error.statusCode < 500 ? 'INVALID_REQUEST' : 'INTERNAL_ERROR',
        message: error.statusCode && error.statusCode < 500 ? 'The request could not be processed.' : 'The service could not complete the request.'
      }
    });
  });
  });

  return app;
}

export default buildApp;

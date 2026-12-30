import { randomBytes } from 'node:crypto';
import { supabase } from './supabase.js';

const PLAN_IDS = new Set(['basic', 'pro', 'max']);
const GUILD_ID_RE = /^\d{17,20}$/;

const DEFAULT_LIMITS = {
  basic: { plan: 'basic', backup_storage_mb: 5, channel_exceptions: 5, blocked_words: 40, ai_checks_per_day: 0, retention_days: 7, bundle_servers: 1 },
  pro: { plan: 'pro', backup_storage_mb: 25, channel_exceptions: 30, blocked_words: 250, ai_checks_per_day: 500, retention_days: 30, bundle_servers: 2 },
  max: { plan: 'max', backup_storage_mb: 100, channel_exceptions: null, blocked_words: null, ai_checks_per_day: null, retention_days: 90, bundle_servers: 5 }
};

let lastExpirySweepAt = 0;

export async function sweepExpiredPlansIfDue(force = false) {
  const nowMs = Date.now();
  if (!force && nowMs - lastExpirySweepAt < 60_000) return;
  lastExpirySweepAt = nowMs;
  const nowIso = new Date(nowMs).toISOString();

  try {
    const { data: expiredSubs } = await supabase
      .from('argus_subscriptions')
      .update({ status: 'expired', updated_at: nowIso })
      .eq('status', 'active')
      .lte('expires_at', nowIso)
      .select('id');

    if (Array.isArray(expiredSubs) && expiredSubs.length > 0) {
      const subIds = expiredSubs.map((s) => s.id);
      await supabase
        .from('argus_subscription_guilds')
        .update({ gift_status: 'revoked' })
        .in('subscription_id', subIds)
        .in('gift_status', ['active', 'pending_claim']);
    }

    await supabase
      .from('argus_guild_control')
      .update({
        plan: 'free',
        plan_tier: 'basic',
        plan_expires_at: null,
        updated_at: nowIso
      })
      .neq('plan_tier', 'basic')
      .lte('plan_expires_at', nowIso);
  } catch {
    // Non-fatal if migration 0014 has not been applied yet.
  }
}

export async function readPlanLimits() {
  const { data, error } = await supabase
    .from('argus_plan_limits')
    .select('plan,backup_storage_mb,channel_exceptions,blocked_words,ai_checks_per_day,retention_days,bundle_servers,updated_at')
    .order('plan');
  if (error || !Array.isArray(data) || data.length === 0) {
    return Object.values(DEFAULT_LIMITS);
  }
  return data;
}

export async function updatePlanLimits(plan, patch, actorId) {
  if (!PLAN_IDS.has(plan)) throw new Error('INVALID_PLAN');
  const next = {
    plan,
    backup_storage_mb: Math.max(1, Number.parseInt(patch.backup_storage_mb, 10) || DEFAULT_LIMITS[plan].backup_storage_mb),
    channel_exceptions: patch.channel_exceptions === null || patch.channel_exceptions === '' ? null : Math.max(0, Number.parseInt(patch.channel_exceptions, 10) || 0),
    blocked_words: patch.blocked_words === null || patch.blocked_words === '' ? null : Math.max(0, Number.parseInt(patch.blocked_words, 10) || 0),
    ai_checks_per_day: patch.ai_checks_per_day === null || patch.ai_checks_per_day === '' ? null : Math.max(0, Number.parseInt(patch.ai_checks_per_day, 10) || 0),
    retention_days: Math.max(1, Number.parseInt(patch.retention_days, 10) || DEFAULT_LIMITS[plan].retention_days),
    bundle_servers: Math.max(1, Math.min(25, Number.parseInt(patch.bundle_servers, 10) || DEFAULT_LIMITS[plan].bundle_servers)),
    updated_by: actorId,
    updated_at: new Date().toISOString()
  };

  const { data, error } = await supabase
    .from('argus_plan_limits')
    .upsert(next, { onConflict: 'plan' })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function setGuildPlanTier(guildId, planTier, durationDays, actorId) {
  if (!GUILD_ID_RE.test(guildId || '') || !PLAN_IDS.has(planTier)) {
    throw new Error('INVALID_GUILD_PLAN');
  }
  const nowIso = new Date().toISOString();
  const expiresAt = planTier === 'basic' || !durationDays
    ? null
    : new Date(Date.now() + Number(durationDays) * 86_400_000).toISOString();
  const legacyPlan = planTier === 'basic' ? 'free' : 'paid';

  const { data, error } = await supabase
    .from('argus_guild_control')
    .upsert({
      guild_id: guildId,
      enabled: true,
      plan: legacyPlan,
      plan_tier: planTier,
      plan_expires_at: expiresAt,
      updated_by: actorId,
      updated_at: nowIso
    }, { onConflict: 'guild_id' })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function listPromoCodes() {
  const { data, error } = await supabase
    .from('argus_promo_codes')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createPromoCode(input, actorId) {
  const code = String(input?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 48);
  const mode = input?.mode === 'creator' ? 'creator' : 'random';
  const discountPercent = Math.max(1, Math.min(100, Number.parseInt(input?.discountPercent, 10) || 100));
  const targetPlan = ['pro', 'max', 'both'].includes(input?.targetPlan) ? input.targetPlan : 'pro';
  const durationDays = input?.durationDays === null || input?.durationDays === '' ? null : Math.max(1, Number.parseInt(input?.durationDays, 10) || 30);
  const maxUses = input?.maxUses === null || input?.maxUses === '' ? null : Math.max(1, Number.parseInt(input?.maxUses, 10) || 1);
  const creatorName = mode === 'creator' ? String(input?.creatorName || '').trim().slice(0, 80) || null : null;

  if (!code) throw new Error('INVALID_CODE');

  const { data, error } = await supabase
    .from('argus_promo_codes')
    .insert({
      code,
      mode,
      creator_name: creatorName,
      discount_percent: discountPercent,
      target_plan: targetPlan,
      duration_days: durationDays,
      max_uses: maxUses,
      active: input?.active !== false,
      created_by: actorId
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updatePromoCode(id, patch) {
  const allowed = {};
  if (typeof patch?.active === 'boolean') allowed.active = patch.active;
  if (patch?.maxUses !== undefined) {
    allowed.max_uses = patch.maxUses === null || patch.maxUses === '' ? null : Math.max(1, Number.parseInt(patch.maxUses, 10) || 1);
  }
  const { data, error } = await supabase
    .from('argus_promo_codes')
    .update(allowed)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deletePromoCode(id) {
  const { error } = await supabase
    .from('argus_promo_codes')
    .delete()
    .eq('id', id);
  if (error) throw new Error(error.message);
  return { deleted: true, id };
}

export async function redeemPromoCode({ code, userId, guildId, preferredPlan }) {
  const { data, error } = await supabase.rpc('redeem_argus_promo_code', {
    p_code: String(code || '').trim(),
    p_user_id: userId,
    p_guild_id: GUILD_ID_RE.test(guildId || '') ? guildId : null,
    p_preferred_plan: preferredPlan === 'max' ? 'max' : 'pro'
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function getUserSubscriptions(userId) {
  await sweepExpiredPlansIfDue();
  const { data: subs, error } = await supabase
    .from('argus_subscriptions')
    .select('*, argus_subscription_guilds(*)')
    .eq('owner_user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return subs || [];
}

export async function assignSubscriptionGuild({ subscriptionId, userId, guildId }) {
  const { data, error } = await supabase.rpc('assign_argus_subscription_guild', {
    p_subscription_id: subscriptionId,
    p_owner_user_id: userId,
    p_guild_id: guildId
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function removeSubscriptionGuild({ subscriptionId, userId, seatId }) {
  const { data: sub } = await supabase
    .from('argus_subscriptions')
    .select('id, owner_user_id')
    .eq('id', subscriptionId)
    .eq('owner_user_id', userId)
    .maybeSingle();
  if (!sub) return { ok: false, error: 'SUBSCRIPTION_NOT_FOUND' };

  const { data: seat, error } = await supabase
    .from('argus_subscription_guilds')
    .update({ gift_status: 'revoked' })
    .eq('id', seatId)
    .eq('subscription_id', subscriptionId)
    .select('guild_id')
    .maybeSingle();
  if (error || !seat) return { ok: false, error: 'SEAT_NOT_FOUND' };

  if (seat.guild_id) {
    await supabase
      .from('argus_guild_control')
      .update({
        plan: 'free',
        plan_tier: 'basic',
        plan_expires_at: null,
        updated_by: userId,
        updated_at: new Date().toISOString()
      })
      .eq('guild_id', seat.guild_id);
  }
  return { ok: true };
}

export async function createSeatGift({ subscriptionId, userId, recipientUserId }) {
  const token = `SEAT-${randomBytes(3).toString('hex').toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
  const { data, error } = await supabase.rpc('create_argus_seat_gift', {
    p_subscription_id: subscriptionId,
    p_owner_user_id: userId,
    p_gift_token: token,
    p_recipient_user_id: GUILD_ID_RE.test(recipientUserId || '') ? recipientUserId : null
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function claimSeatGift({ giftToken, userId, guildId }) {
  const { data, error } = await supabase.rpc('claim_argus_seat_gift', {
    p_gift_token: String(giftToken || '').trim(),
    p_recipient_user_id: userId,
    p_guild_id: guildId
  });
  if (error) throw new Error(error.message);
  return data;
}

const PLAN_RANK = { basic: 0, pro: 1, max: 2 };

export async function getGuildEffectivePlanAndLimits(guildId) {
  await sweepExpiredPlansIfDue();
  let planTier = 'basic';
  let planExpiresAt = null;
  try {
    const { data: control } = await supabase
      .from('argus_guild_control')
      .select('plan,plan_tier,plan_expires_at')
      .eq('guild_id', guildId)
      .maybeSingle();
    if (control) {
      if (control.plan_expires_at && new Date(control.plan_expires_at).getTime() <= Date.now()) {
        planTier = 'basic';
      } else if (PLAN_IDS.has(control.plan_tier)) {
        planTier = control.plan_tier;
        planExpiresAt = control.plan_expires_at || null;
      } else if (control.plan === 'paid') {
        planTier = 'pro';
      }
    }
  } catch {
    // Default to basic when table/columns are unavailable.
  }

  const allLimits = await readPlanLimits();
  const limits = allLimits.find((row) => row.plan === planTier) || DEFAULT_LIMITS[planTier] || DEFAULT_LIMITS.basic;
  return { planTier, planExpiresAt, limits };
}

export async function enforceGuildPlanGate({ guildId, action, body }) {
  const { planTier, limits } = await getGuildEffectivePlanAndLimits(guildId);
  const rank = PLAN_RANK[planTier] ?? 0;

  const deny = (requiredPlan, featureKey, limitInfo = null) => ({
    allowed: false,
    code: limitInfo ? 'PLAN_LIMIT_EXCEEDED' : 'PLAN_UPGRADE_REQUIRED',
    requiredPlan,
    currentPlan: planTier,
    featureKey,
    limitInfo
  });

  if (action === 'lockdown-start' && ['medium', 'hard'].includes(body?.lockdownLevel) && rank < PLAN_RANK.pro) {
    return deny('pro', 'lockdown_levels');
  }

  if (['backup-restore-preview', 'backup-restore'].includes(action) &&
      ['roles', 'channels', 'overwrites'].includes(body?.restoreScope) &&
      rank < PLAN_RANK.pro) {
    return deny('pro', 'partial_restore');
  }

  if (action === 'settings-save' && body?.settings && typeof body.settings === 'object') {
    const s = body.settings;
    if (s.wordGuard?.aiEnabled === true && rank < PLAN_RANK.pro) {
      return deny('pro', 'word_guard_ai');
    }
    if (Array.isArray(s.wordGuard?.words) && limits.blocked_words !== null && s.wordGuard.words.length > limits.blocked_words) {
      return deny(rank < PLAN_RANK.pro ? 'pro' : 'max', 'blocked_words_limit', { used: s.wordGuard.words.length, limit: limits.blocked_words });
    }
    if (Array.isArray(s.linkPolicy?.allowedChannelIds) && limits.channel_exceptions !== null && s.linkPolicy.allowedChannelIds.length > limits.channel_exceptions) {
      return deny(rank < PLAN_RANK.pro ? 'pro' : 'max', 'channel_exceptions_limit', { used: s.linkPolicy.allowedChannelIds.length, limit: limits.channel_exceptions });
    }
    if ((s.linkPolicy?.unshortenRedirects === true || s.linkPolicy?.typosquattingAlert === true) && rank < PLAN_RANK.pro) {
      return deny('pro', 'advanced_link_scan');
    }
    if (s.backups?.autoSchedule && s.backups.autoSchedule !== 'off' && rank < PLAN_RANK.max) {
      return deny('max', 'auto_backups');
    }
  }

  return { allowed: true, currentPlan: planTier, limits };
}

import { cloneElement, isValidElement, useEffect, useId, useRef, useState } from 'react';
import { Archive, Ban, BellRing, Check, CheckCircle2, CircleAlert, Copy, Eye, FolderTree, Globe, HardDrive, Hash, Link2, Lock, LogOut, Menu, MessageSquareWarning, Pencil, Plus, RefreshCw, RotateCcw, Search, Settings, Shield, ShieldAlert, ShieldCheck, Siren, SlidersHorizontal, Trash2, Users, X } from 'lucide-react';
import AppSidebar from './AppSidebar.jsx';
import LanguageToggle from './LanguageToggle.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import UserProfileBadge from './UserProfileBadge.jsx';
import MemberSearchAutocomplete from './MemberSearchAutocomplete.jsx';
import { ContentSkeleton } from './LoadingSkeleton.jsx';
import { argusConfirm } from './ConfirmDialog.jsx';
import { showRavenToast } from './RavenToast.jsx';
import { getGuildBackups, getGuildSettings, postGuildAction, resolveGuildMembers } from '../lib/api.js';
import { formatDashboardTimestamp } from '../lib/formatters.js';
import { getPlanInfo, getEffectiveGuildPlan, resolvePlanTier } from '../lib/plans.js';
import PlanUpgradeBanner, { PlanBadge, PlanLimitMeter } from './PlanUpgradeBanner.jsx';
import FeatureLockGate, { hasPlanAccess } from './FeatureLockGate.jsx';

const BACKUP_LIMITS = [25, 50, 100];
const ANTINUKE_THRESHOLD_DEFAULTS = {
  channelDelete: { limit: 3, windowSeconds: 10 },
  channelCreate: { limit: 3, windowSeconds: 10 },
  roleDelete: { limit: 3, windowSeconds: 10 },
  roleCreate: { limit: 3, windowSeconds: 10 },
  memberRemoval: { limit: 3, windowSeconds: 15 },
  webhookCreate: { limit: 2, windowSeconds: 30 }
};
const RAID_SETTINGS_DEFAULTS = {
  enabled: true, watch_joins: 5, watch_window_seconds: 30,
  mode_joins: 10, mode_window_seconds: 15, suspicious_ratio: 0.5
};
const TRACKING_SETTINGS_DEFAULTS = {
  tier_suspicious_score: 2, tier_high_risk_score: 3, tier_critical_score: 4,
  tracking_duration_hours: 48, username_entropy_threshold: 4.2, channelId: ''
};
const SPAM_GUARD_SETTINGS_DEFAULTS = {
  enabled: true, crossChannelThreshold: 3, windowSeconds: 20, action: 'timeout', blockDangerousAttachments: true
};
const NEWCOMER_SANDBOX_DEFAULTS = {
  enabled: false, durationHours: 24, blockLinks: true, blockMedia: true
};
const LINK_POLICY_DEFAULTS = {
  enabled: false,
  allowedRoleIds: [],
  allowedUserIds: [],
  allowedChannelIds: [],
  allowedInviteGuildIds: [],
  channelRules: {},
  allowedLinks: [],
  blockedLinks: []
};
const WORD_GUARD_DEFAULTS = {
  enabled: false,
  aiEnabled: true,
  timeoutHours: 2,
  words: []
};
const WORD_GUARD_PRESET_30 = [
  'كلب', 'حمار', 'غبي', 'تافه', 'حقير', 'سافل', 'قذر', 'منحط', 'لعنة', 'تبا',
  'أحمق', 'وقح', 'نذل', 'خسيس', 'مقرف',
  'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'dick', 'pussy', 'whore', 'slut', 'cunt',
  'motherfucker', 'retard', 'idiot', 'merde', 'putain'
];
const LINK_POLICY_QUICK_PRESETS = ['github.com', 'youtube.com', 'youtu.be', 'twitch.tv', 'x.com'];
const LINK_POLICY_BLACKLIST_PRESETS = ['discord.gg', 'discord.com/invite', 'tiktok.com', 'bit.ly', 'tinyurl.com'];
const ZERO_WIDTH_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00AD]/g;
const HOST_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const IP_V4_REGEX = /^(?:\d{1,3}\.){3}\d{1,3}$/;

function normalizeAllowedLinkEntry(rawEntry) {
  if (typeof rawEntry !== 'string') return null;
  const cleaned = rawEntry.replace(ZERO_WIDTH_REGEX, '').trim();
  if (!cleaned || cleaned.length > 200 || /[\s<>"'`*\\]/.test(cleaned)) return null;

  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(cleaned);
  if (hasScheme && !/^https?:\/\//i.test(cleaned)) return null;
  if (!hasScheme && /^[a-z][a-z0-9+.-]*:/i.test(cleaned)) return null;

  let parsed;
  try {
    parsed = new URL(hasScheme ? cleaned : `https://${cleaned}`);
  } catch {
    return null;
  }

  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
      parsed.username || parsed.password || parsed.port) {
    return null;
  }

  let hostname = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  if (hostname.startsWith('www.')) {
    const withoutWww = hostname.slice(4);
    if (withoutWww.includes('.')) hostname = withoutWww;
  }
  const labels = hostname.split('.');
  if (!hostname || hostname.length > 253 || labels.length < 2 || IP_V4_REGEX.test(hostname) || hostname.includes(':')) {
    return null;
  }
  if (!labels.every((label) => HOST_LABEL_REGEX.test(label))) return null;
  const tld = labels[labels.length - 1];
  if (tld.length < 2 || !/[a-z]/.test(tld)) return null;

  const cleanPath = (parsed.pathname || '/').replace(/\/+$/, '');
  return !cleanPath || cleanPath === '/' ? hostname : `${hostname}${cleanPath}`;
}

function findMatchingLinkRule(rawCandidate, rules = []) {
  if (!Array.isArray(rules) || !rules.length || typeof rawCandidate !== 'string') return null;
  const cleaned = rawCandidate.replace(ZERO_WIDTH_REGEX, '').trim().replace(/[.,!?;:)\]}،؛؟]+$/, '');
  if (!cleaned) return null;
  let parsed;
  try {
    parsed = new URL(/^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`);
  } catch {
    return null;
  }
  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || parsed.username || parsed.password) return null;
  const candHost = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  if (!candHost || !candHost.includes('.')) return null;
  const rawCandPath = (parsed.pathname || '/').replace(/\/+$/, '').toLowerCase();
  const candPath = rawCandPath === '/' ? '' : rawCandPath;

  for (const rawRule of rules) {
    const normalizedRule = normalizeAllowedLinkEntry(rawRule);
    if (!normalizedRule) continue;
    const slashIndex = normalizedRule.indexOf('/');
    const ruleHost = slashIndex === -1 ? normalizedRule : normalizedRule.slice(0, slashIndex);
    const rulePath = slashIndex === -1 ? '' : normalizedRule.slice(slashIndex).toLowerCase();
    const hostMatches = candHost === ruleHost || candHost.endsWith(`.${ruleHost}`);
    if (!hostMatches) continue;
    if (!rulePath || candPath === rulePath || candPath.startsWith(`${rulePath}/`)) {
      return normalizedRule;
    }
  }
  return null;
}

function evaluateClientLinkPreview(rawText, policy) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return { status: 'empty', matchedWhitelist: null, matchedBlacklist: null };

  const pattern = /(?:https?:\/\/|www\.)[^\s<>"'`]+|(?:\b(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}(?:\/[^\s<>"'`]*)?\b)/gi;
  const matches = trimmed.replace(ZERO_WIDTH_REGEX, '').match(pattern) || [];
  if (!matches.length) return { status: 'invalid', matchedWhitelist: null, matchedBlacklist: null };

  const allowedLinks = Array.isArray(policy?.allowedLinks) ? policy.allowedLinks : [];
  const blockedLinks = Array.isArray(policy?.blockedLinks) ? policy.blockedLinks : [];
  const strictEnabled = Boolean(policy?.enabled);

  let firstWhitelistMatch = null;
  let firstOverriddenBlacklistMatch = null;
  const nonWhitelisted = [];

  for (const token of matches) {
    const wlMatch = findMatchingLinkRule(token, allowedLinks);
    const blMatch = findMatchingLinkRule(token, blockedLinks);
    if (wlMatch) {
      if (!firstWhitelistMatch) firstWhitelistMatch = wlMatch;
      if (blMatch && !firstOverriddenBlacklistMatch) firstOverriddenBlacklistMatch = blMatch;
    } else {
      nonWhitelisted.push(token);
    }
  }

  if (nonWhitelisted.length === 0) {
    return {
      status: 'allowed_whitelist',
      matchedWhitelist: firstWhitelistMatch,
      matchedBlacklist: firstOverriddenBlacklistMatch
    };
  }

  for (const token of nonWhitelisted) {
    const blMatch = findMatchingLinkRule(token, blockedLinks);
    if (blMatch) {
      return { status: 'blocked_blacklist', matchedWhitelist: null, matchedBlacklist: blMatch };
    }
  }

  if (strictEnabled) {
    return { status: 'blocked_all', matchedWhitelist: null, matchedBlacklist: null };
  }

  return { status: 'allowed_normal', matchedWhitelist: null, matchedBlacklist: null };
}
const ANTINUKE_CATEGORIES = Object.keys(ANTINUKE_THRESHOLD_DEFAULTS);

function createSettingsDraft(settings = {}) {
  const modules = settings.modules || {};
  const antiNuke = modules.antiNuke || {};
  const thresholds = Object.fromEntries(ANTINUKE_CATEGORIES.map((category) => [
    category,
    { ...ANTINUKE_THRESHOLD_DEFAULTS[category], ...(antiNuke.thresholds?.[category] || {}) }
  ]));
  return {
    general: {
      language: settings.language === 'en' ? 'en' : 'ar',
      securityLogChannelId: settings.securityLogChannelId || '',
      ownerAlertsEnabled: settings.ownerAlertsEnabled !== false
    },
    antinuke: {
      enabled: antiNuke.enabled !== false,
      mode: antiNuke.mode === 'monitor' ? 'monitor' : 'enforce',
      unauthorizedBotAction: 'quarantine',
      botScreeningMode: ['off', 'untrusted', 'all'].includes(antiNuke.botScreeningMode) ? antiNuke.botScreeningMode : 'untrusted',
      quarantineRoleId: antiNuke.quarantineRoleId || '',
      quarantineTimeoutHours: antiNuke.quarantineTimeoutHours ?? 24,
      escalation: {
        banAfterBreaches: antiNuke.escalation?.banAfterBreaches ?? 2,
        windowMinutes: antiNuke.escalation?.windowMinutes ?? 60
      },
      thresholds
    },
    raid: { ...RAID_SETTINGS_DEFAULTS, ...(modules.raid || {}) },
    tracking: { ...TRACKING_SETTINGS_DEFAULTS, ...(modules.tracking || {}) },
    spamGuard: { ...SPAM_GUARD_SETTINGS_DEFAULTS, ...(modules.spamGuard || {}) },
    newcomerSandbox: { ...NEWCOMER_SANDBOX_DEFAULTS, ...(modules.newcomerSandbox || {}) },
    wordGuard: {
      ...WORD_GUARD_DEFAULTS,
      ...(modules.wordGuard || {}),
      words: Array.isArray(modules.wordGuard?.words) ? modules.wordGuard.words : []
    },
    linkPolicy: {
      ...LINK_POLICY_DEFAULTS,
      ...(modules.linkPolicy || {}),
      allowedRoleIds: Array.isArray(modules.linkPolicy?.allowedRoleIds) ? modules.linkPolicy.allowedRoleIds : [],
      allowedUserIds: Array.isArray(modules.linkPolicy?.allowedUserIds) ? modules.linkPolicy.allowedUserIds : [],
      allowedChannelIds: Array.isArray(modules.linkPolicy?.allowedChannelIds) ? modules.linkPolicy.allowedChannelIds : [],
      allowedInviteGuildIds: Array.isArray(modules.linkPolicy?.allowedInviteGuildIds) ? modules.linkPolicy.allowedInviteGuildIds : [],
      channelRules: modules.linkPolicy?.channelRules && typeof modules.linkPolicy.channelRules === 'object' && !Array.isArray(modules.linkPolicy.channelRules)
        ? modules.linkPolicy.channelRules
        : {},
      allowedLinks: Array.isArray(modules.linkPolicy?.allowedLinks) ? modules.linkPolicy.allowedLinks : [],
      blockedLinks: Array.isArray(modules.linkPolicy?.blockedLinks) ? modules.linkPolicy.blockedLinks : []
    },
    alerts: { channelId: modules.alerts?.channelId || '' },
    appeals: { reviewChannelId: modules.appeals?.reviewChannelId || '' }
  };
}

function SettingInfoButton({ label, description, t }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  return (
    <>
      <button className="settings-info-button" type="button" aria-label={`${t.settingsInfoOpen}: ${label}`} aria-haspopup="dialog"
        onClick={(event) => { event.preventDefault(); dialogRef.current?.showModal(); }}>
        <CircleAlert size={16} aria-hidden="true" />
      </button>
      <dialog ref={dialogRef} className="settings-info-dialog raven-info-dialog" aria-labelledby={titleId}
        onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current.close(); }}>
        {/* Floating raven mascot outside the bubble */}
        <div className="raven-info-floating-mascot" aria-hidden="true">
          <img src="/argus-raven.jpg" alt="" />
        </div>
        <section className="settings-info-card raven-info-bubble">
          <button className="settings-info-close" type="button" aria-label={t.settingsInfoClose} onClick={() => dialogRef.current?.close()}><X size={17} aria-hidden="true" /></button>
          <span className="raven-dialog-badge">{document.documentElement.lang === 'ar' ? 'دليل أرغوس' : 'Argus Guide'}</span>
          <h2 id={titleId} className="raven-info-title">{label}</h2>
          <p className="raven-dialog-desc">{description}</p>
        </section>
      </dialog>
    </>
  );
}

function SettingField({ label, description, help, t, children }) {
  const fieldId = useId();
  const labelId = useId();
  const control = isValidElement(children)
    ? cloneElement(children, {
      id: children.props.id || fieldId,
      'aria-labelledby': children.props['aria-labelledby'] || labelId
    })
    : children;
  return (
    <div className="settings-field">
      <div className="settings-field-heading"><span id={labelId}>{label}</span>{help && <SettingInfoButton label={label} description={help} t={t} />}</div>
      {description && <small>{description}</small>}
      {control}
    </div>
  );
}

function SettingToggle({ label, description, help, t, checked, disabled, variant = 'default', onChange }) {
  const inputId = useId();
  return (
    <div className={`settings-toggle${variant === 'hero' ? ' settings-toggle-hero' : ''}${checked ? ' is-checked' : ''}`}>
      <span className="settings-toggle-copy">
        <span className="settings-toggle-heading"><label htmlFor={inputId}><strong>{label}</strong></label>{help && <SettingInfoButton label={label} description={help} t={t} />}</span>
        {description && <small>{description}</small>}
      </span>
      <label className="settings-switch" htmlFor={inputId}>
        <input id={inputId} type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
        <span className="settings-switch-track" aria-hidden="true"><span className="settings-switch-thumb" /></span>
      </label>
    </div>
  );
}

function NumberSetting({ label, value, min, max, step = 1, disabled, help, t, onChange }) {
  return (
    <SettingField label={label} help={help} t={t}>
      <input type="number" value={value} min={min} max={max} step={step} required disabled={disabled}
        onChange={(event) => onChange(event.target.value)} />
    </SettingField>
  );
}

function ChannelSetting({ label, emptyLabel, id, value, channels, channelsState, disabled, t, help, onChange, onReload }) {
  const currentUnavailable = value && !channels.some((channel) => channel.id === value);
  return (
    <div className="settings-field">
      <div className="settings-field-heading"><label htmlFor={id}>{label}</label>{help && <SettingInfoButton label={label} description={help} t={t} />}</div>
      <select id={id} value={value} disabled={disabled || channelsState === 'loading'} onChange={(event) => onChange(event.target.value)}>
        <option value="">{emptyLabel || t.useDefaultChannel}</option>
        {currentUnavailable && <option value={value}>{t.unavailableCurrentChannel}</option>}
        {channels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}{channel.type === 'announcement' ? ` · ${t.announcementChannel}` : ''}</option>)}
      </select>
      {channelsState === 'loading' && <small role="status">{t.loadingChannels}</small>}
      {channelsState === 'error' && <><button className="settings-inline-action" type="button" onClick={onReload} disabled={disabled}>{t.reloadChannels}</button><small className="settings-field-error" role="alert">{t.channelOptionsError}</small></>}
    </div>
  );
}

function RoleSetting({ label, value, roles, channelsState, disabled, t, help, onChange, onReload }) {
  const currentUnavailable = value && !roles.some((role) => role.id === value);
  return (
    <SettingField label={label} help={help} t={t}>
      <select value={value} disabled={disabled || channelsState === 'loading'} onChange={(event) => onChange(event.target.value)}>
        <option value="">{t.noQuarantineRole}</option>
        {currentUnavailable && <option value={value}>{t.unavailableCurrentRole}</option>}
        {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
      </select>
      <small>{t.quarantineRoleHelp}</small>
      {channelsState === 'error' && <button className="settings-inline-action" type="button" onClick={onReload} disabled={disabled}>{t.reloadChannels}</button>}
    </SettingField>
  );
}

function serializeSettingsDraft(draft, changedSections) {
  const settings = {};
  if (changedSections.includes('general')) {
    settings.general = {
      ...draft.general,
      securityLogChannelId: draft.general.securityLogChannelId || null
    };
  }
  if (changedSections.includes('antinuke')) {
    settings.antinuke = {
      ...draft.antinuke,
      quarantineRoleId: draft.antinuke.quarantineRoleId || null,
      quarantineTimeoutHours: Number(draft.antinuke.quarantineTimeoutHours),
      escalation: {
        banAfterBreaches: Number(draft.antinuke.escalation.banAfterBreaches),
        windowMinutes: Number(draft.antinuke.escalation.windowMinutes)
      },
      thresholds: Object.fromEntries(ANTINUKE_CATEGORIES.map((category) => [
        category,
        {
          limit: Number(draft.antinuke.thresholds[category].limit),
          windowSeconds: Number(draft.antinuke.thresholds[category].windowSeconds)
        }
      ]))
    };
  }
  if (changedSections.includes('raid')) {
    settings.raid = {
      ...draft.raid,
      watch_joins: Number(draft.raid.watch_joins),
      watch_window_seconds: Number(draft.raid.watch_window_seconds),
      mode_joins: Number(draft.raid.mode_joins),
      mode_window_seconds: Number(draft.raid.mode_window_seconds),
      suspicious_ratio: Number(draft.raid.suspicious_ratio)
    };
  }
  if (changedSections.includes('tracking')) {
    settings.tracking = {
      ...draft.tracking,
      tier_suspicious_score: Number(draft.tracking.tier_suspicious_score),
      tier_high_risk_score: Number(draft.tracking.tier_high_risk_score),
      tier_critical_score: Number(draft.tracking.tier_critical_score),
      tracking_duration_hours: Number(draft.tracking.tracking_duration_hours),
      username_entropy_threshold: Number(draft.tracking.username_entropy_threshold),
      channelId: draft.tracking.channelId || null
    };
  }
  if (changedSections.includes('alerts')) settings.alerts = { channelId: draft.alerts.channelId || null };
  if (changedSections.includes('appeals')) settings.appeals = { reviewChannelId: draft.appeals.reviewChannelId || null };
  if (changedSections.includes('spamGuard')) {
    settings.spamGuard = {
      enabled: Boolean(draft.spamGuard.enabled),
      crossChannelThreshold: Number(draft.spamGuard.crossChannelThreshold),
      windowSeconds: Number(draft.spamGuard.windowSeconds),
      action: draft.spamGuard.action === 'delete' ? 'delete' : 'timeout',
      blockDangerousAttachments: Boolean(draft.spamGuard.blockDangerousAttachments)
    };
  }
  if (changedSections.includes('newcomerSandbox')) {
    settings.newcomerSandbox = {
      enabled: Boolean(draft.newcomerSandbox.enabled),
      durationHours: Number(draft.newcomerSandbox.durationHours),
      blockLinks: Boolean(draft.newcomerSandbox.blockLinks),
      blockMedia: Boolean(draft.newcomerSandbox.blockMedia)
    };
  }
  if (changedSections.includes('wordGuard')) {
    settings.wordGuard = {
      enabled: Boolean(draft.wordGuard.enabled),
      aiEnabled: Boolean(draft.wordGuard.aiEnabled),
      timeoutHours: Math.max(1, Math.min(168, Number(draft.wordGuard.timeoutHours) || 2)),
      words: Array.isArray(draft.wordGuard.words) ? draft.wordGuard.words.slice(0, 300) : []
    };
  }
  if (changedSections.includes('linkPolicy')) {
    settings.linkPolicy = {
      enabled: Boolean(draft.linkPolicy.enabled),
      allowedRoleIds: [...draft.linkPolicy.allowedRoleIds],
      allowedUserIds: [...draft.linkPolicy.allowedUserIds]
        .map((id) => String(id).trim())
        .filter((id) => /^\d{17,20}$/.test(id)),
      allowedChannelIds: [...(draft.linkPolicy.allowedChannelIds || [])],
      allowedInviteGuildIds: [...(draft.linkPolicy.allowedInviteGuildIds || [])]
        .map((id) => String(id).trim())
        .filter((id) => /^\d{17,20}$/.test(id)),
      channelRules: draft.linkPolicy.channelRules && typeof draft.linkPolicy.channelRules === 'object' ? draft.linkPolicy.channelRules : {},
      allowedLinks: [...(draft.linkPolicy.allowedLinks || [])],
      blockedLinks: [...(draft.linkPolicy.blockedLinks || [])]
    };
  }
  return settings;
}

function formatBytes(value, language, fallback) {
  if (!Number.isSafeInteger(value) || value < 0) return fallback;
  if (value < 1024) return `${value} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = value;
  let index = -1;
  do { size /= 1024; index += 1; } while (size >= 1024 && index < units.length - 1);
  return `${new Intl.NumberFormat(language === 'ar' ? 'ar' : 'en', { maximumFractionDigits: 1 }).format(size)} ${units[index]}`;
}

function LockdownControls({ canManageGuild, language, t, onAction, busy }) {
  const [lockdownLevel, setLockdownLevel] = useState('hard');
  if (!canManageGuild) return null;
  const levelOptions = language === 'ar'
    ? [
        { value: 'soft', label: 'ناعم (Soft) — القنوات النصية والخيوط فقط' },
        { value: 'medium', label: 'متوسط (Medium) — جميع القنوات + رفع مستوى التحقق' },
        { value: 'hard', label: 'شامل (Hard) — إغلاق كامل + إيقاف الدعوات والانضمام' }
      ]
    : [
        { value: 'soft', label: 'Soft — Text channels & threads only' },
        { value: 'medium', label: 'Medium — All channels + verification escalation' },
        { value: 'hard', label: 'Hard — Full lockdown + pause invites & joins' }
      ];
  return (
    <section className="read-info-card panel">
      <div className="read-section-heading"><div><h2>{t.lockdownControls}</h2><p>{t.lockdownWarning}</p></div><ShieldAlert size={17} aria-hidden="true" /></div>
      <div className="setting-action-form" style={{ marginBottom: '12px' }}>
        <label className="setting-control" style={{ maxWidth: '420px' }}>
          <span>{language === 'ar' ? 'مستوى الإغلاق' : 'Lockdown level'}</span>
          <select value={lockdownLevel} disabled={busy} onChange={(event) => setLockdownLevel(event.target.value)}>
            {levelOptions.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
          </select>
        </label>
      </div>
      <div className="tracking-action-buttons">
        <button type="button" disabled={busy} onClick={async () => {
          if (await argusConfirm({ message: t.confirmLockdownStart, danger: true })) {
            onAction('lockdown-start', { reason: t.dashboardLockdownReason, lockdownLevel });
          }
        }}>{t.startLockdown}</button>
        <button type="button" disabled={busy} onClick={async () => {
          if (await argusConfirm({ message: t.confirmLockdownEnd })) onAction('lockdown-end', { reason: t.dashboardLockdownEndReason });
        }}>{t.endLockdown}</button>
      </div>
    </section>
  );
}

function SettingsContent({
  data, language, t, guild, guildPlan = 'basic', onNavigate, canManageSettings, onSaveSettings, busy,
  channelOptions, roleOptions, channelsState, onReloadChannels
}) {
  const [draft, setDraft] = useState(() => createSettingsDraft(data?.settings));
  const [baseline, setBaseline] = useState(() => createSettingsDraft(data?.settings));
  const [validationError, setValidationError] = useState('');
  const [activeTab, setActiveTab] = useState('general');
  const [wordInput, setWordInput] = useState('');
  const [revealedWords, setRevealedWords] = useState(() => new Set());
  const [revealAllWords, setRevealAllWords] = useState(false);

  useEffect(() => {
    const saved = createSettingsDraft(data?.settings);
    setDraft(saved);
    setBaseline(saved);
    setValidationError('');
  }, [data]);

  const changedSections = ['general', 'antinuke', 'raid', 'tracking', 'spamGuard', 'newcomerSandbox', 'wordGuard', 'linkPolicy', 'alerts', 'appeals'].filter((section) =>
    JSON.stringify(draft[section]) !== JSON.stringify(baseline[section])
  );
  const trackingOrderValid =
    Number(draft.tracking.tier_suspicious_score) <= Number(draft.tracking.tier_high_risk_score) &&
    Number(draft.tracking.tier_high_risk_score) <= Number(draft.tracking.tier_critical_score);
  const updateField = (section, key, value) => {
    setDraft((current) => ({ ...current, [section]: { ...current[section], [key]: value } }));
    setValidationError('');
  };
  const updateThreshold = (category, key, value) => {
    setDraft((current) => ({
      ...current,
      antinuke: {
        ...current.antinuke,
        thresholds: {
          ...current.antinuke.thresholds,
          [category]: { ...current.antinuke.thresholds[category], [key]: value }
        }
      }
    }));
    setValidationError('');
  };

  const tabs = [
    {
      id: 'general',
      label: t.generalSettings,
      description: t.settingsGeneralDescription,
      Icon: Settings,
      dirty: changedSections.includes('general')
    },
    {
      id: 'antinuke',
      label: t.antiNukeControls,
      description: t.antiNukeDescription,
      Icon: ShieldAlert,
      enabled: draft.antinuke.enabled,
      dirty: changedSections.includes('antinuke')
    },
    {
      id: 'raid',
      label: t.raidModule,
      description: t.raidDescription,
      Icon: Siren,
      enabled: draft.raid.enabled,
      dirty: changedSections.includes('raid')
    },
    {
      id: 'tracking',
      label: t.trackingModule,
      description: t.trackingDescription,
      Icon: Eye,
      dirty: changedSections.includes('tracking'),
      hasError: !trackingOrderValid
    },
    {
      id: 'spamGuard',
      label: t.spamGuardModule,
      description: t.spamGuardDescription,
      Icon: MessageSquareWarning,
      enabled: draft.spamGuard.enabled,
      dirty: changedSections.includes('spamGuard')
    },
    {
      id: 'newcomerSandbox',
      label: t.newcomerSandboxModule,
      description: t.newcomerSandboxDescription,
      Icon: Lock,
      enabled: draft.newcomerSandbox.enabled,
      dirty: changedSections.includes('newcomerSandbox')
    },
    {
      id: 'wordGuard',
      label: language === 'ar' ? 'فلتر الكلمات المسيئة' : 'Word Guard & AI',
      description: language === 'ar'
        ? 'منع الكلمات المسيئة بأي لغة مع الفحص الذكي بالـ AI وعقوبة التايم آوت التلقائية.'
        : 'Block offensive words in any language with smart normalization, AI moderation, and auto-timeout.',
      Icon: MessageSquareWarning,
      enabled: draft.wordGuard.enabled,
      dirty: changedSections.includes('wordGuard')
    },
    {
      id: 'alerts',
      label: t.alertsAndAppeals,
      description: t.alertsAndAppealsDescription,
      Icon: BellRing,
      dirty: changedSections.includes('alerts') || changedSections.includes('appeals')
    }
  ];

  const currentTab = tabs.find((item) => item.id === activeTab) || tabs[0];
  const CurrentTabIcon = currentTab.Icon;

  return (
    <div className="settings-page">
      <form className="settings-form" onSubmit={async (event) => {
        event.preventDefault();
        if (!trackingOrderValid) {
          setValidationError(t.settingsValidation);
          setActiveTab('tracking');
          return;
        }
        if (baseline.antinuke.enabled && !draft.antinuke.enabled && !(await argusConfirm({ message: t.confirmDisableAntiNuke, danger: true }))) return;
        if (baseline.antinuke.botScreeningMode !== 'off' && draft.antinuke.botScreeningMode === 'off' &&
            !(await argusConfirm({ message: t.confirmDisableBotScreening, danger: true }))) return;
        if (baseline.raid.enabled && !draft.raid.enabled && !(await argusConfirm({ message: t.confirmDisableRaid, danger: true }))) return;
        if (baseline.general.securityLogChannelId && !draft.general.securityLogChannelId && !(await argusConfirm({ message: t.confirmClearSecurityChannel, danger: true }))) return;
        setValidationError('');
        onSaveSettings(serializeSettingsDraft(draft, changedSections));
      }}>
        {!canManageSettings && <section className="settings-owner-note panel"><Shield size={18} aria-hidden="true" /><p>{t.settingsOwnerOnly}</p></section>}
        <fieldset className="settings-access-fieldset" disabled={busy} aria-disabled={!canManageSettings}>
          <div className="settings-workspace">
            <nav className="settings-tabs-nav panel" aria-label={t.settingsEditor}>
              <div className="settings-tabs-header">
                <h2>{t.settingsEditor}</h2>
                <p>{canManageSettings ? t.settingsEditSummary : t.settingsReadOnlyAccess}</p>
              </div>
              <div className="settings-tabs-list" role="tablist" aria-orientation="vertical">
                {tabs.map((tab) => {
                  const Icon = tab.Icon;
                  const isActive = tab.id === activeTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`settings-tab-btn${isActive ? ' is-active' : ''}`}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      <span className="settings-tab-icon">
                        <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                      </span>
                      <span className="settings-tab-label">{tab.label}</span>
                      <span className="settings-tab-indicators">
                        {typeof tab.enabled === 'boolean' && (
                          <span className={`settings-status-dot ${tab.enabled ? 'is-on' : 'is-off'}`} aria-hidden="true" />
                        )}
                        {(tab.dirty || tab.hasError) && (
                          <span className={`settings-dirty-dot${tab.hasError ? ' is-error' : ''}`} aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </nav>

            <section className="settings-panel-card panel" role="tabpanel" aria-label={currentTab.label}>
              <header className="settings-panel-header">
                <div className="settings-panel-title-wrap">
                  <span className="settings-panel-icon">
                    <CurrentTabIcon size={20} strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <div>
                    <h2>{currentTab.label}</h2>
                    <p>{currentTab.description}</p>
                  </div>
                </div>
                {typeof currentTab.enabled === 'boolean' && (
                  <span className={`settings-module-pill ${currentTab.enabled ? 'is-on' : 'is-off'}`}>
                    <i aria-hidden="true" />
                    {currentTab.enabled ? (language === 'ar' ? 'مفعّل' : 'Active') : (language === 'ar' ? 'معطّل' : 'Paused')}
                  </span>
                )}
              </header>

              <div className="settings-panel-body">
                {activeTab === 'general' && (
                  <>
                    <div className="settings-control-grid">
                      <SettingField label={t.botLanguage} help={t.settingsHelpBotLanguage} t={t}>
                        <select value={draft.general.language} disabled={!canManageSettings || busy} onChange={(event) => updateField('general', 'language', event.target.value)}>
                          <option value="ar">{t.arabic}</option><option value="en">{t.english}</option>
                        </select>
                      </SettingField>
                      <ChannelSetting id="settings-security-channel" label={t.securityLogChannel} help={t.settingsHelpSecurityLog} emptyLabel={t.disableSecurityChannel}
                        value={draft.general.securityLogChannelId} channels={channelOptions} channelsState={channelsState} disabled={!canManageSettings || busy} t={t} onReload={onReloadChannels}
                        onChange={(value) => updateField('general', 'securityLogChannelId', value)} />
                    </div>
                    <SettingToggle label={t.ownerAlerts} help={t.settingsHelpOwnerAlerts} t={t} checked={draft.general.ownerAlertsEnabled} disabled={!canManageSettings || busy}
                      onChange={(value) => updateField('general', 'ownerAlertsEnabled', value)} />
                  </>
                )}

                {activeTab === 'antinuke' && (
                  <>
                    <SettingToggle variant="hero" label={t.protectionEnabled} description={t.enableProtectionDescription} help={t.settingsHelpAntiNukeEnabled} t={t} checked={draft.antinuke.enabled} disabled={!canManageSettings || busy}
                      onChange={(value) => updateField('antinuke', 'enabled', value)} />
                    <div className={`settings-subfields${!draft.antinuke.enabled ? ' is-dimmed' : ''}`}>
                      <SettingField label={t.botScreeningMode} description={t.botScreeningModeHelp} help={t.settingsHelpBotScreening} t={t}>
                        <select value={draft.antinuke.botScreeningMode} disabled={!canManageSettings || busy} onChange={(event) => updateField('antinuke', 'botScreeningMode', event.target.value)}>
                          <option value="off">{t.botScreeningOff}</option>
                          <option value="untrusted">{t.botScreeningUntrusted}</option>
                          <option value="all">{t.botScreeningAll}</option>
                        </select>
                      </SettingField>
                      <div className="settings-control-grid">
                        <SettingField label={t.mode} help={t.settingsHelpAntiNukeMode} t={t}>
                          <select value={draft.antinuke.mode} disabled={!canManageSettings || busy} onChange={(event) => updateField('antinuke', 'mode', event.target.value)}>
                            <option value="enforce">{t.enforceMode}</option><option value="monitor">{t.monitorMode}</option>
                          </select>
                        </SettingField>
                        <SettingField label={t.unauthorizedBotAction} help={t.settingsHelpUnauthorizedBotAction} t={t}>
                          <input value={t.quarantine} readOnly aria-readonly="true" />
                        </SettingField>
                        <RoleSetting label={t.quarantineRole} help={t.settingsHelpQuarantineRole} value={draft.antinuke.quarantineRoleId} roles={roleOptions} channelsState={channelsState} disabled={!canManageSettings || busy} t={t} onReload={onReloadChannels}
                          onChange={(value) => updateField('antinuke', 'quarantineRoleId', value)} />
                        <NumberSetting label={t.quarantineTimeout} help={t.settingsHelpQuarantineTimeout} t={t} value={draft.antinuke.quarantineTimeoutHours} min="1" max="672" disabled={!canManageSettings || busy}
                          onChange={(value) => updateField('antinuke', 'quarantineTimeoutHours', value)} />
                      </div>
                      <h3 className="settings-subheading">{t.thresholdGroup}</h3>
                      <div className="settings-threshold-grid">{ANTINUKE_CATEGORIES.map((category) => (
                        <fieldset className="settings-threshold" key={category}>
                          <legend>{t[category]}</legend>
                          <NumberSetting label={t.limit} help={t.settingsHelpThresholdLimit(t[category])} t={t} value={draft.antinuke.thresholds[category].limit} min="1" max="50" disabled={!canManageSettings || busy}
                            onChange={(value) => updateThreshold(category, 'limit', value)} />
                          <NumberSetting label={t.windowSeconds} help={t.settingsHelpThresholdWindow(t[category])} t={t} value={draft.antinuke.thresholds[category].windowSeconds} min="3" max="300" disabled={!canManageSettings || busy}
                            onChange={(value) => updateThreshold(category, 'windowSeconds', value)} />
                        </fieldset>
                      ))}</div>
                      <h3 className="settings-subheading">{t.escalation}</h3>
                      <div className="settings-control-grid">
                        <NumberSetting label={t.banAfterBreaches} help={t.settingsHelpEscalationBreaches} t={t} value={draft.antinuke.escalation.banAfterBreaches} min="2" max="10" disabled={!canManageSettings || busy}
                          onChange={(value) => setDraft((current) => ({ ...current, antinuke: { ...current.antinuke, escalation: { ...current.antinuke.escalation, banAfterBreaches: value } } }))} />
                        <NumberSetting label={t.windowMinutes} help={t.settingsHelpEscalationWindow} t={t} value={draft.antinuke.escalation.windowMinutes} min="5" max="1440" disabled={!canManageSettings || busy}
                          onChange={(value) => setDraft((current) => ({ ...current, antinuke: { ...current.antinuke, escalation: { ...current.antinuke.escalation, windowMinutes: value } } }))} />
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'raid' && (
                  <>
                    <SettingToggle variant="hero" label={t.protectionEnabled} description={t.enableProtectionDescription} help={t.settingsHelpRaidEnabled} t={t} checked={draft.raid.enabled} disabled={!canManageSettings || busy}
                      onChange={(value) => updateField('raid', 'enabled', value)} />
                    <div className={`settings-subfields${!draft.raid.enabled ? ' is-dimmed' : ''}`}>
                      <h3 className="settings-subheading">{t.joinThresholds}</h3>
                      <div className="settings-control-grid">
                        <NumberSetting label={t.watchJoins} help={t.settingsHelpWatchJoins} t={t} value={draft.raid.watch_joins} min="2" max="100" disabled={!canManageSettings || busy}
                          onChange={(value) => updateField('raid', 'watch_joins', value)} />
                        <NumberSetting label={t.watchWindow} help={t.settingsHelpWatchWindow} t={t} value={draft.raid.watch_window_seconds} min="5" max="300" disabled={!canManageSettings || busy}
                          onChange={(value) => updateField('raid', 'watch_window_seconds', value)} />
                        <NumberSetting label={t.modeJoins} help={t.settingsHelpRaidModeJoins} t={t} value={draft.raid.mode_joins} min="3" max="200" disabled={!canManageSettings || busy}
                          onChange={(value) => updateField('raid', 'mode_joins', value)} />
                        <NumberSetting label={t.modeWindow} help={t.settingsHelpRaidModeWindow} t={t} value={draft.raid.mode_window_seconds} min="5" max="300" disabled={!canManageSettings || busy}
                          onChange={(value) => updateField('raid', 'mode_window_seconds', value)} />
                        <NumberSetting label={t.suspiciousRatio} help={t.settingsHelpSuspiciousRatio} t={t} value={draft.raid.suspicious_ratio} min="0" max="1" step="0.05" disabled={!canManageSettings || busy}
                          onChange={(value) => updateField('raid', 'suspicious_ratio', value)} />
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'tracking' && (
                  <>
                    <div className="settings-control-grid">
                      <NumberSetting label={t.suspiciousScore} help={t.settingsHelpSuspiciousScore} t={t} value={draft.tracking.tier_suspicious_score} min="1" max="5" disabled={!canManageSettings || busy}
                        onChange={(value) => updateField('tracking', 'tier_suspicious_score', value)} />
                      <NumberSetting label={t.highRiskScore} help={t.settingsHelpHighRiskScore} t={t} value={draft.tracking.tier_high_risk_score} min="2" max="6" disabled={!canManageSettings || busy}
                        onChange={(value) => updateField('tracking', 'tier_high_risk_score', value)} />
                      <NumberSetting label={t.criticalScore} help={t.settingsHelpCriticalScore} t={t} value={draft.tracking.tier_critical_score} min="3" max="8" disabled={!canManageSettings || busy}
                        onChange={(value) => updateField('tracking', 'tier_critical_score', value)} />
                      <NumberSetting label={t.trackingDuration} help={t.settingsHelpTrackingDuration} t={t} value={draft.tracking.tracking_duration_hours} min="12" max="168" disabled={!canManageSettings || busy}
                        onChange={(value) => updateField('tracking', 'tracking_duration_hours', value)} />
                      <NumberSetting label={t.usernameEntropy} help={t.settingsHelpUsernameEntropy} t={t} value={draft.tracking.username_entropy_threshold} min="2" max="6" step="0.1" disabled={!canManageSettings || busy}
                        onChange={(value) => updateField('tracking', 'username_entropy_threshold', value)} />
                      <ChannelSetting id="settings-tracking-channel" label={t.trackingChannel} help={t.settingsHelpTrackingChannel} value={draft.tracking.channelId}
                        channels={channelOptions} channelsState={channelsState} disabled={!canManageSettings || busy} t={t} onReload={onReloadChannels}
                        onChange={(value) => updateField('tracking', 'channelId', value)} />
                    </div>
                    {!trackingOrderValid && <p className="settings-validation" role="alert">{t.settingsValidation}</p>}
                  </>
                )}

                {activeTab === 'spamGuard' && (
                  <>
                    <SettingToggle variant="hero" label={t.protectionEnabled} description={t.enableProtectionDescription} help={t.spamGuardEnabledHelp} t={t} checked={draft.spamGuard.enabled} disabled={!canManageSettings || busy}
                      onChange={(value) => updateField('spamGuard', 'enabled', value)} />
                    <div className={`settings-subfields${!draft.spamGuard.enabled ? ' is-dimmed' : ''}`}>
                      <div className="settings-control-grid">
                        <NumberSetting label={t.spamGuardChannelThreshold} help={t.spamGuardChannelThresholdHelp} t={t} value={draft.spamGuard.crossChannelThreshold} min="2" max="10" disabled={!canManageSettings || busy}
                          onChange={(value) => updateField('spamGuard', 'crossChannelThreshold', value)} />
                        <NumberSetting label={t.spamGuardWindowSeconds} help={t.spamGuardWindowSecondsHelp} t={t} value={draft.spamGuard.windowSeconds} min="5" max="120" disabled={!canManageSettings || busy}
                          onChange={(value) => updateField('spamGuard', 'windowSeconds', value)} />
                        <SettingField label={t.spamGuardAction} help={t.spamGuardActionHelp} t={t}>
                          <select value={draft.spamGuard.action} disabled={!canManageSettings || busy} onChange={(event) => updateField('spamGuard', 'action', event.target.value)}>
                            <option value="timeout">{t.spamGuardActionTimeout}</option>
                            <option value="delete">{t.spamGuardActionDelete}</option>
                          </select>
                        </SettingField>
                      </div>
                      <SettingToggle label={t.spamGuardAttachments} help={t.spamGuardAttachmentsHelp} t={t} checked={draft.spamGuard.blockDangerousAttachments} disabled={!canManageSettings || busy}
                        onChange={(value) => updateField('spamGuard', 'blockDangerousAttachments', value)} />
                    </div>
                  </>
                )}

                {activeTab === 'newcomerSandbox' && (
                  <>
                    <SettingToggle variant="hero" label={t.protectionEnabled} description={t.newcomerSandboxEnabledDesc} help={t.newcomerSandboxEnabledHelp} t={t} checked={draft.newcomerSandbox.enabled} disabled={!canManageSettings || busy}
                      onChange={(value) => updateField('newcomerSandbox', 'enabled', value)} />
                    <div className={`settings-subfields${!draft.newcomerSandbox.enabled ? ' is-dimmed' : ''}`}>
                      <div className="settings-control-grid">
                        <NumberSetting label={t.newcomerSandboxDuration} help={t.newcomerSandboxDurationHelp} t={t} value={draft.newcomerSandbox.durationHours} min="1" max="720" disabled={!canManageSettings || busy}
                          onChange={(value) => updateField('newcomerSandbox', 'durationHours', value)} />
                      </div>
                      <SettingToggle label={t.newcomerSandboxBlockLinks} help={t.newcomerSandboxBlockLinksHelp} t={t} checked={draft.newcomerSandbox.blockLinks} disabled={!canManageSettings || busy}
                        onChange={(value) => updateField('newcomerSandbox', 'blockLinks', value)} />
                      <SettingToggle label={t.newcomerSandboxBlockMedia} help={t.newcomerSandboxBlockMediaHelp} t={t} checked={draft.newcomerSandbox.blockMedia} disabled={!canManageSettings || busy}
                        onChange={(value) => updateField('newcomerSandbox', 'blockMedia', value)} />
                    </div>
                  </>
                )}

                {activeTab === 'wordGuard' && (
                  <>
                    <SettingToggle
                      variant="hero"
                      label={language === 'ar' ? 'تفعيل فلتر الكلمات المسيئة' : 'Enable Word Guard'}
                      description={language === 'ar'
                        ? 'حذف الرسائل المسيئة بأي لغة وتطبيق تايم آوت تلقائي مع إشعار تفاعلي في #security-alerts.'
                        : 'Delete offensive messages in any language, apply auto-timeout, and send interactive staff alerts.'}
                      help={language === 'ar'
                        ? 'يحلل الكلمات بذكاء (إزالة التشكيل، الرموز الملتبسة، والأحرف المكررة) لتجنب الأخطاء، مع دعم أي لغة في العالم.'
                        : 'Uses smart Unicode normalization, diacritic/repeat folding, and boundary matching to keep false positives near zero.'}
                      t={t}
                      checked={draft.wordGuard.enabled}
                      disabled={!canManageSettings || busy}
                      onChange={(value) => updateField('wordGuard', 'enabled', value)}
                    />
                    <div className={`settings-subfields${!draft.wordGuard.enabled ? ' is-dimmed' : ''}`}>
                      <div className="settings-control-grid">
                        <NumberSetting
                          label={language === 'ar' ? 'مدة التايم آوت التلقائي (بالساعات)' : 'Auto-timeout duration (hours)'}
                          help={language === 'ar' ? 'المدة الافتراضية هي ساعتان (2)، ويمكنك تعديلها حسب رغبتك.' : 'Default is 2 hours.'}
                          t={t}
                          value={draft.wordGuard.timeoutHours}
                          min="1"
                          max="168"
                          disabled={!canManageSettings || busy}
                          onChange={(value) => updateField('wordGuard', 'timeoutHours', value)}
                        />
                        <FeatureLockGate
                          locked={!hasPlanAccess(guildPlan, 'pro')}
                          requiredPlan="pro"
                          language={language}
                          onNavigate={onNavigate}
                          featureTitle={language === 'ar' ? 'تحليل الكلمات بالذكاء الاصطناعي (AI)' : 'AI Context Moderation'}
                          description={language === 'ar' ? 'متاح في باقة Pro (500 فحص/يوم) ومفتوح بلا حدود في Max.' : 'Available on Pro (500 checks/day) and unlimited on Max.'}
                        >
                          <SettingToggle
                            label={language === 'ar' ? 'دمج الذكاء الاصطناعي (AI)' : 'AI Context Moderation'}
                            description={language === 'ar' ? 'اكتشاف الشتائم المموهة أو الإهانات الشديدة بأي لغة بالاعتماد على AI.' : 'Detect disguised profanity and severe insults in any language via Gemini AI.'}
                            help={language === 'ar' ? 'يعمل الذكاء الاصطناعي على فهم السياق لمنع التحايل بالكلمات دون التسبب بحظر خاطئ.' : 'Evaluates context with high confidence (>=82%) so normal conversation is never penalized.'}
                            t={t}
                            checked={draft.wordGuard.aiEnabled}
                            disabled={!canManageSettings || busy || !hasPlanAccess(guildPlan, 'pro')}
                            onChange={(value) => updateField('wordGuard', 'aiEnabled', value)}
                          />
                        </FeatureLockGate>
                      </div>

                      {(() => {
                        const tier = resolvePlanTier(guildPlan);
                        const wordLimit = getPlanInfo(tier, language).limits.blockedWords;
                        return (
                          <PlanLimitMeter
                            label={language === 'ar' ? 'سعة الكلمات المحظورة في خطتك' : 'Blocked words quota in your plan'}
                            used={draft.wordGuard.words.length}
                            limit={wordLimit}
                            language={language}
                            onUpgrade={() => onNavigate?.('/plans')}
                          />
                        );
                      })()}

                      <SettingField
                        label={language === 'ar' ? 'قائمة الكلمات المحظورة (بأي لغة)' : 'Banned words list (any language)'}
                        description={language === 'ar'
                          ? 'أضف أي كلمة بالعربية أو الإنجليزية أو الفرنسية أو غيرها. يتم تشويش الكلمات تلقائيًا؛ اضغط على أي كلمة لكشفها.'
                          : 'Add words in Arabic, English, French, or any language. Words are blurred by default; click any word to reveal it.'}
                        t={t}
                      >
                        <div className="link-policy-rule-editor">
                          <div className="link-policy-rule-input-row">
                            <input
                              type="text"
                              value={wordInput}
                              disabled={!canManageSettings || busy || draft.wordGuard.words.length >= 300}
                              placeholder={language === 'ar' ? 'اكتب كلمة أو عبارة محظورة…' : 'Type a banned word or phrase…'}
                              onChange={(event) => setWordInput(event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  const clean = wordInput.trim();
                                  if (!clean || clean.length > 60) return;
                                  const existing = draft.wordGuard.words || [];
                                  if (!existing.some((w) => w.toLowerCase() === clean.toLowerCase())) {
                                    updateField('wordGuard', 'words', [...existing, clean].slice(0, 300));
                                  }
                                  setWordInput('');
                                }
                              }}
                            />
                            <button
                              type="button"
                              className="settings-inline-action"
                              disabled={!canManageSettings || busy || !wordInput.trim()}
                              onClick={() => {
                                const clean = wordInput.trim();
                                if (!clean || clean.length > 60) return;
                                const existing = draft.wordGuard.words || [];
                                if (!existing.some((w) => w.toLowerCase() === clean.toLowerCase())) {
                                  updateField('wordGuard', 'words', [...existing, clean].slice(0, 300));
                                }
                                setWordInput('');
                              }}
                            >
                              {language === 'ar' ? 'إضافة كلمة' : 'Add word'}
                            </button>
                            <button
                              type="button"
                              className="settings-inline-action is-accent"
                              disabled={!canManageSettings || busy}
                              onClick={() => {
                                const existing = new Set((draft.wordGuard.words || []).map((w) => w.toLowerCase()));
                                const merged = [...(draft.wordGuard.words || [])];
                                for (const presetWord of WORD_GUARD_PRESET_30) {
                                  if (!existing.has(presetWord.toLowerCase())) {
                                    merged.push(presetWord);
                                    existing.add(presetWord.toLowerCase());
                                  }
                                }
                                updateField('wordGuard', 'words', merged.slice(0, 300));
                              }}
                            >
                              {language === 'ar' ? '+ إضافة القائمة الجاهزة (30 كلمة)' : '+ Add 30-word preset'}
                            </button>
                            {draft.wordGuard.words.length > 0 && (
                              <button
                                type="button"
                                className="settings-inline-action"
                                onClick={() => setRevealAllWords((v) => !v)}
                              >
                                <Eye size={13} aria-hidden="true" />
                                <span>{revealAllWords ? (language === 'ar' ? 'إخفاء الكل' : 'Blur all') : (language === 'ar' ? 'كشف الكل' : 'Reveal all')}</span>
                              </button>
                            )}
                          </div>

                          {draft.wordGuard.words.length > 0 ? (
                            <div className="link-policy-rule-chips">
                              {draft.wordGuard.words.map((word) => {
                                const isShown = revealAllWords || revealedWords.has(word);
                                return (
                                  <span key={word} className="word-guard-chip">
                                    <button
                                      type="button"
                                      className={`word-guard-chip-text${isShown ? '' : ' is-blurred'}`}
                                      title={isShown ? (language === 'ar' ? 'اضغط لإخفاء الكلمة' : 'Click to blur') : (language === 'ar' ? 'اضغط لكشف الكلمة' : 'Click to reveal')}
                                      onClick={() => setRevealedWords((current) => {
                                        const next = new Set(current);
                                        if (next.has(word)) next.delete(word);
                                        else next.add(word);
                                        return next;
                                      })}
                                    >
                                      {word}
                                    </button>
                                    {canManageSettings && (
                                      <button
                                        type="button"
                                        className="word-guard-chip-remove"
                                        disabled={busy}
                                        aria-label={`Remove ${word}`}
                                        onClick={() => updateField('wordGuard', 'words', draft.wordGuard.words.filter((item) => item !== word))}
                                      >
                                        ×
                                      </button>
                                    )}
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="link-policy-rule-empty">
                              {language === 'ar'
                                ? 'لا توجد كلمات مضافة بعد. يمكنك كتابة كلماتك أو إضافة القائمة الجاهزة (30 كلمة) بضغطة واحدة.'
                                : 'No banned words added yet. Type your own words or add the 30-word preset in one click.'}
                            </p>
                          )}
                        </div>
                      </SettingField>
                    </div>
                  </>
                )}

                {activeTab === 'alerts' && (
                  <div className="settings-control-grid">
                    <ChannelSetting id="settings-alerts-channel" label={t.alertChannel} help={t.settingsHelpAlertChannel} value={draft.alerts.channelId}
                      channels={channelOptions} channelsState={channelsState} disabled={!canManageSettings || busy} t={t} onReload={onReloadChannels}
                      onChange={(value) => updateField('alerts', 'channelId', value)} />
                    <ChannelSetting id="settings-appeals-channel" label={t.appealsChannel} help={t.settingsHelpAppealsChannel} value={draft.appeals.reviewChannelId}
                      channels={channelOptions} channelsState={channelsState} disabled={!canManageSettings || busy} t={t} onReload={onReloadChannels}
                      onChange={(value) => updateField('alerts', 'reviewChannelId', value)} />
                  </div>
                )}
              </div>
            </section>
          </div>

          {canManageSettings && validationError && <p className="settings-validation" role="alert">{validationError}</p>}
          {canManageSettings && changedSections.length > 0 && (
            <div className="settings-save-bar is-floating">
              <span className="settings-dirty">{t.unsavedChanges}</span>
              <div>
                <button type="button" className="settings-secondary-button" disabled={busy} onClick={() => { setDraft(baseline); setValidationError(''); }}>{t.discardChanges}</button>
                <button type="submit" className="settings-save-button" disabled={busy || !trackingOrderValid}>
                  {busy ? t.settingsSaving : t.saveSettings}
                </button>
              </div>
            </div>
          )}
        </fieldset>
      </form>
    </div>
  );
}

function BackupsContent({
  result, page, limit, onPageChange, setLimit, state, language, t,
  onCreateBackup, canCreateBackup, onDeleteBackup, onRenameBackup, onPreviewRestore, onConfirmRestore,
  isGuildOwner, backupAction, restorePreview, restoreScope, restoreConfirmCode, setRestoreConfirmCode,
  canManageSettings, autoBackupConfig, onSaveAutoSchedule, autoScheduleBusy, guildPlan = 'basic', onNavigate
}) {
  const [editingBackupId, setEditingBackupId] = useState(null);
  const [backupNameDraft, setBackupNameDraft] = useState('');
  const [newBackupName, setNewBackupName] = useState('');
  const [scheduleDraft, setScheduleDraft] = useState(autoBackupConfig?.autoSchedule || 'off');
  const [codeCopied, setCodeCopied] = useState(false);

  useEffect(() => {
    setScheduleDraft(autoBackupConfig?.autoSchedule || 'off');
  }, [autoBackupConfig?.autoSchedule]);

  const scheduleLabels = language === 'ar'
    ? {
        title: 'النسخ الاحتياطي التلقائي',
        subtitle: 'ينشئ Argus نسخة احتياطية كاملة للسيرفر تلقائياً حسب الجدول المحدد دون تكرار الأسماء.',
        label: 'التكرار التلقائي',
        save: 'حفظ الجدول',
        saving: 'جارٍ الحفظ…',
        lastRun: 'آخر نسخة تلقائية',
        never: 'لم يُنفذ بعد',
        namePlaceholder: 'اسم النسخة (اختياري، تلقائي إذا تُرك فارغاً)',
        options: [
          { value: 'off', label: 'معطل (يدوي فقط)' },
          { value: 'daily', label: 'يومي (كل 24 ساعة)' },
          { value: 'weekly', label: 'أسبوعي (كل 7 أيام)' },
          { value: 'monthly', label: 'شهري (كل 30 يوماً)' },
          { value: 'yearly', label: 'سنوي (كل 365 يوماً)' }
        ]
      }
    : {
        title: 'Automatic Backups',
        subtitle: 'Argus automatically captures a full server snapshot on your chosen schedule with unique names.',
        label: 'Schedule frequency',
        save: 'Save schedule',
        saving: 'Saving…',
        lastRun: 'Last auto-backup',
        never: 'Not run yet',
        namePlaceholder: 'Backup name (optional, auto-named if empty)',
        options: [
          { value: 'off', label: 'Off (Manual only)' },
          { value: 'daily', label: 'Daily (Every 24h)' },
          { value: 'weekly', label: 'Weekly (Every 7 days)' },
          { value: 'monthly', label: 'Monthly (Every 30 days)' },
          { value: 'yearly', label: 'Yearly (Every 365 days)' }
        ]
      };

  const handleCopyChallengeCode = async (code) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCodeCopied(true);
      window.setTimeout(() => setCodeCopied(false), 2000);
    } catch {
      // Fallback: fill input directly if clipboard permission is blocked
      setRestoreConfirmCode(code);
    }
  };
  const backups = Array.isArray(result?.items) ? result.items : [];
  const currentPage = Number.isInteger(result?.page) ? result.page : page;
  const hasMore = result?.hasMore === true && currentPage < 50;
  const currentTier = resolvePlanTier(guildPlan);
  const backupStorageLimitMb = getPlanInfo(currentTier, language).limits.backupStorageMb;
  const estimatedUsedMb = Number((backups.reduce((sum, item) => sum + (Number(item?.sizeBytes) > 0 ? Number(item.sizeBytes) / (1024 * 1024) : 0.16), 0)).toFixed(2));
  return (
    <>
      <div className="plan-quota-panel panel">
        <PlanLimitMeter
          label={language === 'ar' ? 'مساحة النسخ الاحتياطي المستخدمة (حسب حجم السيرفر)' : 'Backup storage used (fair size-based quota)'}
          used={estimatedUsedMb}
          limit={backupStorageLimitMb}
          unit="MB"
          language={language}
          onUpgrade={() => onNavigate?.('/plans')}
        />
        {currentTier !== 'max' && (
          <PlanUpgradeBanner
            compact
            currentPlan={currentTier}
            targetPlan={currentTier === 'basic' ? 'pro' : 'max'}
            language={language}
            onNavigate={onNavigate}
            title={language === 'ar'
              ? (currentTier === 'basic' ? 'ارفع المساحة إلى 25 MB + استعادة جزئية مع Pro' : 'افتح 100 MB + النسخ التلقائي المجدول مع Max')
              : (currentTier === 'basic' ? 'Upgrade to 25 MB + Partial Restore with Pro' : 'Unlock 100 MB + Scheduled Auto-Backups with Max')}
          />
        )}
      </div>
      <div className="backup-toolbar">
        <div><h2>{t.backupArchive}</h2><p>{t.backupActionsDetail}</p></div>
        <div className="backup-toolbar-actions">
          <label><span>{t.rowsPerPage}</span><select value={limit} onChange={(event) => setLimit(Number(event.target.value))}>{BACKUP_LIMITS.map((size) => <option key={size} value={size}>{size}</option>)}</select></label>
          {canCreateBackup && (
            <div className="backup-create-group">
              <input
                type="text"
                className="backup-name-input"
                value={newBackupName}
                maxLength={100}
                placeholder={scheduleLabels.namePlaceholder}
                disabled={backupAction?.status === 'pending'}
                onChange={(event) => setNewBackupName(event.target.value.slice(0, 100))}
              />
              <button
                type="button"
                className="backup-create-button"
                onClick={async () => {
                  const ok = await onCreateBackup(newBackupName);
                  if (ok) setNewBackupName('');
                }}
                disabled={backupAction?.status === 'pending'}
              >
                <Plus size={15} aria-hidden="true" />
                <span>{t.createBackup}</span>
              </button>
            </div>
          )}
        </div>
      </div>
      {canManageSettings && (
        <FeatureLockGate
          locked={!hasPlanAccess(currentTier, 'max')}
          requiredPlan="max"
          language={language}
          onNavigate={onNavigate}
          featureTitle={language === 'ar' ? 'النسخ الاحتياطي التلقائي المجدول' : 'Scheduled Auto-Backups'}
          description={language === 'ar' ? 'متاح في باقة Max فقط مع مساحة 100 MB وحزمة 5 سيرفرات.' : 'Available on Max with 100 MB storage and a 5-server bundle.'}
        >
          <section className="backup-auto-card panel">
          <div className="backup-auto-info">
            <div className="backup-auto-title-row">
              <RotateCcw size={15} aria-hidden="true" />
              <h3>{scheduleLabels.title}</h3>
            </div>
            <p>{scheduleLabels.subtitle}</p>
            <small>
              {scheduleLabels.lastRun}: {autoBackupConfig?.lastAutoBackupAt
                ? formatDashboardTimestamp(autoBackupConfig.lastAutoBackupAt, language, t.timestampInvalid)
                : scheduleLabels.never}
            </small>
          </div>
          <form
            className="backup-auto-controls"
            onSubmit={(event) => {
              event.preventDefault();
              onSaveAutoSchedule(scheduleDraft);
            }}
          >
            <label className="setting-control">
              <span>{scheduleLabels.label}</span>
              <select
                value={scheduleDraft}
                disabled={autoScheduleBusy}
                onChange={(event) => setScheduleDraft(event.target.value)}
              >
                {scheduleLabels.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="backup-auto-save-btn"
              disabled={autoScheduleBusy || scheduleDraft === (autoBackupConfig?.autoSchedule || 'off') || !hasPlanAccess(currentTier, 'max')}
            >
              {autoScheduleBusy ? scheduleLabels.saving : scheduleLabels.save}
            </button>
          </form>
        </section>
        </FeatureLockGate>
      )}
      {backupAction?.status === 'pending' && <p className="backup-action-feedback" role="status">{backupAction.message}</p>}
      {restorePreview && <section className="read-info-card panel restore-preview">
        <div className="read-section-heading">
          <div>
            <h2>{t.restorePreviewTitle}</h2>
            <p>{t.restorePreviewSummary}</p>
          </div>
          <ShieldAlert size={17} aria-hidden="true" />
        </div>
        <div className="setting-action-form" style={{ marginBottom: '12px' }}>
          <label className="setting-control" style={{ maxWidth: '380px' }}>
            <span>{language === 'ar' ? 'نطاق الاستعادة (Backups v2)' : 'Restore scope (Backups v2)'}</span>
            <select
              value={restoreScope}
              disabled={backupAction?.status === 'pending'}
              onChange={(event) => onPreviewRestore(restorePreview.snapshotId, event.target.value)}
            >
              <option value="all">{language === 'ar' ? 'استعادة كاملة (الرتب + الأقسام + القنوات + الصلاحيات)' : 'Full restore (Roles + Categories + Channels + Overwrites)'}</option>
              <option value="roles">{language === 'ar' ? 'استعادة الرتب فقط' : 'Roles only'}</option>
              <option value="channels">{language === 'ar' ? 'استعادة الأقسام والقنوات فقط' : 'Categories & channels only'}</option>
              <option value="overwrites">{language === 'ar' ? 'مزامنة صلاحيات القنوات فقط' : 'Channel overwrites only'}</option>
            </select>
          </label>
        </div>
        <dl className="restore-stats-grid">
          <div className="restore-stat-card"><dt>{t.restoreAdd}</dt><dd>{restorePreview.summary?.toAdd ?? 0}</dd></div>
          <div className="restore-stat-card"><dt>{t.restoreModify}</dt><dd>{restorePreview.summary?.toModify ?? 0}</dd></div>
          <div className="restore-stat-card"><dt>{t.restoreRemove}</dt><dd>{restorePreview.summary?.toRemove ?? 0}</dd></div>
          <div className="restore-stat-card"><dt>{t.restoreDangerousPermissions}</dt><dd>{restorePreview.dangerousPermissionCount ?? 0}</dd></div>
          <div className="restore-stat-card"><dt>{t.restoreWarnings}</dt><dd>{restorePreview.warningCount ?? 0}</dd></div>
        </dl>
        <p className="restore-warning">{t.restoreSafetyNote}</p>
        {Array.isArray(restorePreview.warnings) && restorePreview.warnings.length > 0 && <ul className="restore-warning-list">{restorePreview.warnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}</ul>}
        <div className="restore-challenge-card">
          <div className="restore-challenge-main">
            <span className="restore-challenge-label">{t.restoreChallengePrompt}</span>
            <code className="restore-code-badge" dir="ltr">{restorePreview.challenge.code}</code>
            <button
              type="button"
              className={`restore-copy-btn${codeCopied ? ' is-copied' : ''}`}
              onClick={() => handleCopyChallengeCode(restorePreview.challenge.code)}
            >
              {codeCopied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              <span>{codeCopied ? (language === 'ar' ? 'تم النسخ' : 'Copied') : (language === 'ar' ? 'نسخ الرمز' : 'Copy')}</span>
            </button>
          </div>
          <span className="restore-challenge-expiry">{t.restoreChallengeExpires}: {formatDashboardTimestamp(restorePreview.challenge.expiresAt, language, t.timestampInvalid)}</span>
        </div>
        <form className="setting-action-form restore-confirm-form" onSubmit={(event) => { event.preventDefault(); onConfirmRestore(restorePreview.snapshotId); }}>
          <label className="setting-control">
            <span>{t.restoreChallengeCode}</span>
            <input
              dir="ltr"
              className="restore-code-input"
              value={restoreConfirmCode}
              placeholder={language === 'ar' ? `ضع الرمز هنا (${restorePreview.challenge.code})` : `Enter code (${restorePreview.challenge.code})`}
              onChange={(event) => setRestoreConfirmCode(event.target.value.toUpperCase().replace(/[^2-9A-HJ-NP-Z]/g, '').slice(0, 6))}
              autoComplete="off"
              maxLength={6}
              required
            />
          </label>
          <button type="submit" className="restore-submit-btn" disabled={backupAction?.status === 'pending' || restoreConfirmCode.length !== 6}>{t.confirmRestore}</button>
          <button type="button" disabled={backupAction?.status === 'pending'} onClick={() => { setRestoreConfirmCode(''); onPreviewRestore(null); }}>{t.cancel}</button>
        </form>
      </section>}
      {state === 'ready' && backups.length === 0 && <div className="read-page-empty panel"><Archive size={20} aria-hidden="true" /><h2>{t.noBackups}</h2><p>{t.noBackupsDetail}</p></div>}
      {result && backups.length > 0 && <div className="backup-list">{backups.map((backup) => <article className="backup-card panel" key={backup.id}>
        <div className="backup-card-heading">
          <span className="backup-icon"><Archive size={17} aria-hidden="true" /></span>
          <div className="backup-card-title">
            {isGuildOwner && editingBackupId === backup.id
              ? <form className="backup-rename-form" onSubmit={(event) => { event.preventDefault(); onRenameBackup(backup.id, backupNameDraft); setEditingBackupId(null); }}>
                  <input aria-label={t.backupNameLabel} value={backupNameDraft} onChange={(event) => setBackupNameDraft(event.target.value.slice(0, 100))} maxLength={100} required autoFocus />
                  <button type="submit" aria-label={t.saveBackupName} title={t.saveBackupName} disabled={backupAction?.status === 'pending' || !backupNameDraft.trim()}><Check size={15} aria-hidden="true" /></button>
                  <button type="button" aria-label={t.cancel} title={t.cancel} disabled={backupAction?.status === 'pending'} onClick={() => setEditingBackupId(null)}><X size={15} aria-hidden="true" /></button>
                </form>
              : <div className="backup-card-title-row">
                  <h3>{backup.name || t.unnamedBackup}</h3>
                  {backup.triggerType && <span className="backup-trigger-pill">{backup.triggerType}</span>}
                  {isGuildOwner && <button className="backup-rename-button" type="button" aria-label={t.renameBackup} title={t.renameBackup} disabled={backupAction?.status === 'pending'} onClick={() => { setBackupNameDraft(backup.name || ''); setEditingBackupId(backup.id); }}><Pencil size={13} aria-hidden="true" /><span>{t.renameBackup}</span></button>}
                </div>}
            <time dateTime={backup.createdAt}>{formatDashboardTimestamp(backup.createdAt, language, t.timestampInvalid)}</time>
          </div>
        </div>

        <div className="backup-stats-grid">
          <div className="backup-stat-cell">
            <span><Users size={13} aria-hidden="true" />{t.backupRoles}</span>
            <strong>{backup.counts?.roles ?? t.notAvailable}</strong>
          </div>
          <div className="backup-stat-cell">
            <span><FolderTree size={13} aria-hidden="true" />{t.backupCategories}</span>
            <strong>{backup.counts?.categories ?? t.notAvailable}</strong>
          </div>
          <div className="backup-stat-cell">
            <span><Hash size={13} aria-hidden="true" />{t.backupChannels}</span>
            <strong>{backup.counts?.channels ?? t.notAvailable}</strong>
          </div>
          <div className="backup-stat-cell">
            <span><HardDrive size={13} aria-hidden="true" />{t.backupSize}</span>
            <strong>{formatBytes(backup.sizeBytes, language, t.notAvailable)}</strong>
          </div>
        </div>

        <div className="backup-tech-meta">
          <span>{t.schemaVersion}: <strong>v{Number.isSafeInteger(backup.schemaVersion) ? backup.schemaVersion : t.notAvailable}</strong></span>
          <span>{t.createdBy}: <span title={backup.createdBy || ''}>{backup.createdByName || <code dir="ltr">{backup.createdBy || t.notAvailable}</code>}</span></span>
        </div>

        {isGuildOwner && <div className="backup-card-actions">
          <button type="button" className="backup-restore-btn" disabled={backupAction?.status === 'pending'} onClick={() => onPreviewRestore(backup.id)}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>{t.previewRestore}</span>
          </button>
          <button type="button" className="tracking-action-danger backup-delete-btn" disabled={backupAction?.status === 'pending'} onClick={() => onDeleteBackup(backup.id)}>
            <Trash2 size={14} aria-hidden="true" />
            <span>{t.deleteBackup}</span>
          </button>
        </div>}
      </article>)}</div>}
      {result && (currentPage > 1 || hasMore) && <nav className="tracking-pagination" aria-label={t.backupsPagination}><button className="tracking-reset-button" type="button" disabled={currentPage <= 1 || state === 'loading-page'} onClick={() => onPageChange(Math.max(1, currentPage - 1))}>{t.previousPage}</button><span>{t.pageOf(currentPage)}</span><button className="tracking-reset-button" type="button" disabled={!hasMore || state === 'loading-page'} onClick={() => onPageChange(Math.min(50, currentPage + 1))}>{t.nextPage}</button></nav>}
    </>
  );
}

function LinkRuleListEditor({
  items, conflictingItems = [], presets, variant = 'whitelist', label, placeholder, addLabel, emptyLabel,
  canManageSettings, busy, resetSignal, onChange, t
}) {
  const [input, setInput] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setInput('');
    setFilterQuery('');
    setError('');
  }, [resetSignal]);

  const addEntries = (rawText) => {
    const tokens = String(rawText || '')
      .split(/[\s,\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (!tokens.length) return;

    const normalizedBatch = [];
    for (const token of tokens) {
      const normalized = normalizeAllowedLinkEntry(token);
      if (!normalized) {
        setError(t.linkPolicyAllowedLinksInvalid);
        return;
      }
      const conflict = findMatchingLinkRule(normalized, conflictingItems)
        || conflictingItems.find((existing) => Boolean(findMatchingLinkRule(existing, [normalized])));
      if (conflict) {
        const isAr = document.documentElement.lang === 'ar';
        setError(
          variant === 'blacklist'
            ? (isAr
                ? `الرابط «${normalized}» يتعارض مع «${conflict}» الموجود في القائمة البيضاء؛ احذفه من القائمة البيضاء أولاً.`
                : `"${normalized}" conflicts with "${conflict}" in the Whitelist. Remove it from the Whitelist first.`)
            : (isAr
                ? `الرابط «${normalized}» يتعارض مع «${conflict}» الموجود في القائمة السوداء؛ احذفه من القائمة السوداء أولاً.`
                : `"${normalized}" conflicts with "${conflict}" in the Blacklist. Remove it from the Blacklist first.`)
        );
        return;
      }
      normalizedBatch.push(normalized);
    }

    const next = [...items];
    const seen = new Set(next.map((entry) => entry.toLowerCase()));
    let limitHit = false;
    for (const entry of normalizedBatch) {
      if (seen.has(entry.toLowerCase())) continue;
      if (next.length >= 100) {
        limitHit = true;
        break;
      }
      seen.add(entry.toLowerCase());
      next.push(entry);
    }

    onChange(next);
    if (limitHit) {
      setError(t.linkPolicyAllowedLinksLimit);
    } else {
      setError('');
      setInput('');
    }
  };

  const removeEntry = (entryToRemove) => {
    setError('');
    onChange(items.filter((entry) => entry !== entryToRemove));
  };

  const availablePresets = presets.filter(
    (preset) => !items.some((entry) => entry.toLowerCase() === preset)
  );
  const query = filterQuery.trim().toLowerCase();
  const visibleItems = query
    ? items.filter((entry) => entry.toLowerCase().includes(query))
    : items;
  const isBlacklist = variant === 'blacklist';
  const ChipIcon = isBlacklist ? Ban : Globe;

  return (
    <div className="link-policy-whitelist">
      <div className="link-policy-whitelist-input-row">
        <input
          type="text"
          dir="ltr"
          value={input}
          disabled={!canManageSettings || busy || items.length >= 100}
          placeholder={placeholder}
          aria-label={label}
          onChange={(event) => {
            setInput(event.target.value);
            if (error) setError('');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              addEntries(input);
            }
          }}
        />
        <button
          type="button"
          className={`link-policy-add-button${isBlacklist ? ' is-blacklist' : ''}`}
          disabled={!canManageSettings || busy || !input.trim() || items.length >= 100}
          onClick={() => addEntries(input)}
        >
          <Plus size={15} aria-hidden="true" />
          <span>{addLabel}</span>
        </button>
      </div>
      {!!error && <p className="settings-validation" role="alert">{error}</p>}
      {!!availablePresets.length && canManageSettings && (
        <div className="link-policy-quick-adds">
          <span className="link-policy-quick-label">{t.linkPolicyAllowedLinksQuickTitle}</span>
          {availablePresets.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`link-policy-quick-chip${isBlacklist ? ' is-blacklist' : ''}`}
              disabled={busy || items.length >= 100}
              onClick={() => addEntries(preset)}
            >
              <Plus size={12} aria-hidden="true" />
              <span dir="ltr">{preset}</span>
            </button>
          ))}
        </div>
      )}
      <div className={`link-policy-whitelist-list-wrap${items.length === 0 ? ' is-empty' : ''}`}>
        {items.length >= 5 && (
          <div className="link-policy-filter-row">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              value={filterQuery}
              placeholder={t.linkPolicySearchLinksPlaceholder}
              aria-label={t.linkPolicySearchLinksPlaceholder}
              onChange={(event) => setFilterQuery(event.target.value)}
            />
          </div>
        )}
        {visibleItems.length > 0 ? (
          <div className="link-policy-chip-list">
            {visibleItems.map((entry) => (
              <span key={entry} className={`link-policy-chip${isBlacklist ? ' is-blacklist' : ''}`}>
                <ChipIcon size={13} aria-hidden="true" />
                <span className="link-policy-chip-text" dir="ltr">{entry}</span>
                {canManageSettings && (
                  <button
                    type="button"
                    className="link-policy-chip-remove"
                    disabled={busy}
                    aria-label={`${t.linkPolicyAllowedLinksRemove}: ${entry}`}
                    onClick={() => removeEntry(entry)}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </span>
            ))}
          </div>
        ) : (
          <p className="link-policy-whitelist-empty">{items.length > 0 ? t.linkPolicyNoMatchingLinks : emptyLabel}</p>
        )}
        <span className="link-policy-whitelist-count">{t.linkPolicyAllowedLinksCount(items.length)}</span>
      </div>
    </div>
  );
}

function AllowedUsersEditor({ guildId, userIds, canManageSettings, busy, resetSignal, onChange, t }) {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [profiles, setProfiles] = useState({});
  const isArabic = /[\u0600-\u06FF]/.test(t.linkPolicyAddUserBtn || '');

  useEffect(() => {
    setInput('');
    setError('');
  }, [resetSignal]);

  useEffect(() => {
    if (!guildId || !Array.isArray(userIds) || userIds.length === 0) return undefined;
    const missing = userIds.filter((id) => /^\d{17,20}$/.test(id) && !profiles[id]);
    if (missing.length === 0) return undefined;
    const controller = new AbortController();
    resolveGuildMembers(guildId, missing, controller.signal)
      .then((res) => {
        if (controller.signal.aborted || !res?.profiles) return;
        setProfiles((current) => ({ ...current, ...res.profiles }));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [guildId, profiles, userIds]);

  const addUserIds = (rawText) => {
    const tokens = String(rawText || '')
      .split(/[\s,\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (!tokens.length) return;

    if (tokens.some((id) => !/^\d{17,20}$/.test(id))) {
      setError(t.linkPolicyInvalidUserIds);
      return;
    }

    const next = [...new Set([...userIds, ...tokens])].slice(0, 100);
    onChange(next);
    setError('');
    setInput('');
  };

  const handleSelectMember = (member) => {
    if (!member?.id) return;
    setProfiles((current) => ({ ...current, [member.id]: member }));
    const next = [...new Set([...userIds, member.id])].slice(0, 100);
    onChange(next);
    setError('');
    setInput('');
  };

  return (
    <div className="link-policy-whitelist">
      <div className="link-policy-whitelist-input-row">
        <MemberSearchAutocomplete
          guildId={guildId}
          value={input}
          disabled={!canManageSettings || busy || userIds.length >= 100}
          excludeIds={userIds}
          language={isArabic ? 'ar' : 'en'}
          placeholder={isArabic ? 'ابحث باسم العضو أو اسمه العام أو ألصق المعرّف…' : 'Search by name, @username, or paste user IDs…'}
          ariaLabel={t.linkPolicyUserExceptions}
          onChange={(nextValue) => {
            setInput(nextValue);
            if (error) setError('');
          }}
          onSelect={handleSelectMember}
          onSubmitRaw={addUserIds}
        />
        <button
          type="button"
          className="link-policy-add-button"
          disabled={!canManageSettings || busy || !input.trim() || userIds.length >= 100}
          onClick={() => addUserIds(input)}
        >
          <Plus size={15} aria-hidden="true" />
          <span>{t.linkPolicyAddUserBtn}</span>
        </button>
      </div>
      {!!error && <p className="settings-validation" role="alert">{error}</p>}
      <div className={`link-policy-whitelist-list-wrap${userIds.length === 0 ? ' is-empty' : ''}`}>
        {userIds.length > 0 ? (
          <div className="link-policy-chip-list">
            {userIds.map((id) => {
              const profile = profiles[id];
              const label = profile?.displayName || profile?.globalName || profile?.username;
              return (
                <span key={id} className="link-policy-chip" title={id}>
                  {profile?.avatarUrl ? (
                    <img src={profile.avatarUrl} alt="" className="link-policy-chip-avatar" loading="lazy" />
                  ) : (
                    <Users size={13} aria-hidden="true" />
                  )}
                  <span className="link-policy-chip-text" dir={label ? 'auto' : 'ltr'}>{label || id}</span>
                  {canManageSettings && (
                    <button
                      type="button"
                      className="link-policy-chip-remove"
                      disabled={busy}
                      aria-label={`${t.linkPolicyRemoveUser}: ${label || id}`}
                      onClick={() => onChange(userIds.filter((item) => item !== id))}
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        ) : (
          <p className="link-policy-whitelist-empty">{t.linkPolicyNoAllowedUsers}</p>
        )}
        <span className="link-policy-whitelist-count">{t.linkPolicyUsersCount(userIds.length)}</span>
      </div>
    </div>
  );
}

function LinkTesterPanel({ draft, t }) {
  const [testUrl, setTestUrl] = useState('');
  const allowedLinks = Array.isArray(draft.allowedLinks) ? draft.allowedLinks : [];
  const blockedLinks = Array.isArray(draft.blockedLinks) ? draft.blockedLinks : [];
  const preview = evaluateClientLinkPreview(testUrl, draft);

  const quickExamples = [
    ...(allowedLinks[0] ? [`https://${allowedLinks[0]}/example`] : ['https://github.com/myrepo']),
    ...(blockedLinks[0] ? [`https://${blockedLinks[0]}/invite`] : ['https://discord.gg/test']),
    'https://youtube.com/watch?v=1'
  ].filter((val, idx, arr) => arr.indexOf(val) === idx).slice(0, 3);

  const modeLabel = draft.enabled
    ? t.linkSecurityModeStrict
    : blockedLinks.length > 0
      ? t.linkSecurityModeBlacklistOnly
      : t.linkSecurityModeOpen;

  let resultTone = 'is-neutral';
  let ResultIcon = Search;
  let resultTitle = t.linkTesterEmpty;
  let resultDetail = '';

  if (preview.status === 'invalid') {
    resultTone = 'is-neutral';
    ResultIcon = CircleAlert;
    resultTitle = t.linkTesterInvalid;
  } else if (preview.status === 'allowed_whitelist') {
    resultTone = 'is-allow';
    ResultIcon = CheckCircle2;
    resultTitle = t.linkTesterAllowedWhitelist;
    resultDetail = preview.matchedBlacklist
      ? t.linkTesterAllowedWhitelistOverrode(preview.matchedWhitelist, preview.matchedBlacklist)
      : t.linkTesterAllowedWhitelistDetail(preview.matchedWhitelist);
  } else if (preview.status === 'blocked_blacklist') {
    resultTone = 'is-block';
    ResultIcon = Ban;
    resultTitle = t.linkTesterBlockedBlacklist;
    resultDetail = t.linkTesterBlockedBlacklistDetail(preview.matchedBlacklist);
  } else if (preview.status === 'blocked_all') {
    resultTone = 'is-block';
    ResultIcon = ShieldAlert;
    resultTitle = t.linkTesterBlockedAllLinks;
    resultDetail = t.linkTesterBlockedAllLinksDetail;
  } else if (preview.status === 'allowed_normal') {
    resultTone = 'is-allow';
    ResultIcon = CheckCircle2;
    resultTitle = t.linkTesterAllowedNormal;
    resultDetail = t.linkTesterAllowedNormalDetail;
  }

  return (
    <aside className="link-security-side">
      <section className="link-tester-card panel">
        <header className="link-tester-header">
          <span className="settings-panel-icon"><ShieldCheck size={17} aria-hidden="true" /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <h3>{t.linkTesterTitle}</h3>
              <SettingInfoButton
                label={t.linkTesterTitle}
                description={document.documentElement.lang === 'ar'
                  ? 'أداة فحص فورية تتيح لك اختبار أي رابط لمعرفة هل سيسمح به Argus أم سيحذفه وفق إعداداتك الحالية (الحظر الشامل، القائمة البيضاء، القائمة السوداء) قبل الضغط على حفظ.'
                  : 'An instant simulator that previews whether Argus will allow or delete a link under your current draft rules (strict mode, whitelist, and blacklist) before you save.'}
                t={t}
              />
            </div>
            <p>{t.linkTesterDesc}</p>
          </div>
        </header>
        <div className="link-tester-input-wrap">
          <input
            type="text"
            dir="ltr"
            value={testUrl}
            placeholder={t.linkTesterPlaceholder}
            aria-label={t.linkTesterTitle}
            onChange={(event) => setTestUrl(event.target.value)}
          />
          {testUrl && (
            <button type="button" className="link-tester-clear" aria-label={t.linkTesterClear} onClick={() => setTestUrl('')}>
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="link-tester-samples">
          {quickExamples.map((sample) => (
            <button key={sample} type="button" className="link-tester-sample-btn" dir="ltr" onClick={() => setTestUrl(sample)}>
              {sample.replace(/^https?:\/\//, '')}
            </button>
          ))}
        </div>
        <div className={`link-tester-result ${resultTone}`} role="status">
          <ResultIcon size={17} aria-hidden="true" />
          <div>
            <strong>{resultTitle}</strong>
            {resultDetail && <p>{resultDetail}</p>}
          </div>
        </div>
      </section>

      <section className="link-summary-side-card panel">
        <h3>{t.linkTesterSummaryTitle}</h3>
        <ul className="link-summary-checklist">
          <li>
            <span className={`link-summary-dot ${draft.enabled || blockedLinks.length > 0 ? 'is-on' : 'is-off'}`} />
            <span>{t.linkSecuritySummaryMode}: <strong>{modeLabel}</strong></span>
          </li>
          <li>
            <span className={`link-summary-dot ${allowedLinks.length > 0 ? 'is-allow' : 'is-off'}`} />
            <span>{t.linkSecuritySummaryWhitelist}: <strong>{allowedLinks.length}</strong></span>
          </li>
          <li>
            <span className={`link-summary-dot ${blockedLinks.length > 0 ? 'is-block' : 'is-off'}`} />
            <span>{t.linkSecuritySummaryBlacklist}: <strong>{blockedLinks.length}</strong></span>
          </li>
          <li>
            <span className="link-summary-dot is-neutral" />
            <span>{t.linkSecuritySummaryExceptions}: <strong>{t.linkSecuritySummaryExceptionsCounts(draft.allowedRoleIds.length, draft.allowedUserIds.length)}</strong></span>
          </li>
        </ul>
        <p className="link-summary-footnote">
          <Shield size={14} aria-hidden="true" />
          <span>{t.linkTesterSummaryAdmins}</span>
        </p>
      </section>
    </aside>
  );
}

function LinkPolicyContent({
  data, language, t, roleOptions, channelOptions = [], channelsState, canManageSettings, busy, onSaveSettings, onReloadChannels
}) {
  const initial = createSettingsDraft(data?.settings).linkPolicy;
  const [draft, setDraft] = useState(initial);
  const [baseline, setBaseline] = useState(initial);
  const [activeTab, setActiveTab] = useState('mode');
  const [exceptionsTab, setExceptionsTab] = useState('roles');
  const [roleSearch, setRoleSearch] = useState('');
  const [channelSearch, setChannelSearch] = useState('');
  const [inviteGuildInput, setInviteGuildInput] = useState('');
  const [resetSignal, setResetSignal] = useState(0);
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  const invalidUserIds = [...draft.allowedUserIds].filter((id) => !/^\d{17,20}$/.test(String(id).trim()));
  const allowedChannelIds = Array.isArray(draft.allowedChannelIds) ? draft.allowedChannelIds : [];
  const allowedInviteGuildIds = Array.isArray(draft.allowedInviteGuildIds) ? draft.allowedInviteGuildIds : [];
  const channelRules = draft.channelRules && typeof draft.channelRules === 'object' && !Array.isArray(draft.channelRules)
    ? draft.channelRules
    : {};
  const allowedLinks = Array.isArray(draft.allowedLinks) ? draft.allowedLinks : [];
  const blockedLinks = Array.isArray(draft.blockedLinks) ? draft.blockedLinks : [];

  useEffect(() => {
    const next = createSettingsDraft(data?.settings).linkPolicy;
    setDraft(next);
    setBaseline(next);
    setRoleSearch('');
    setChannelSearch('');
    setResetSignal((count) => count + 1);
  }, [data]);

  const updateAllowedRoles = (roleId, checked) => {
    setDraft((current) => {
      const selected = new Set(current.allowedRoleIds);
      if (checked) selected.add(roleId);
      else selected.delete(roleId);
      return { ...current, allowedRoleIds: [...selected] };
    });
  };

  const filteredRoles = roleSearch.trim()
    ? roleOptions.filter((role) => role.name.toLowerCase().includes(roleSearch.trim().toLowerCase()))
    : roleOptions;

  const filteredChannels = channelSearch.trim()
    ? channelOptions.filter((channel) => channel.name.toLowerCase().includes(channelSearch.trim().toLowerCase()))
    : channelOptions;

  const activeModeLabel = draft.enabled
    ? t.linkSecurityModeStrict
    : blockedLinks.length > 0
      ? t.linkSecurityModeBlacklistOnly
      : t.linkSecurityModeOpen;

  const exceptionsCount = draft.allowedRoleIds.length + draft.allowedUserIds.length + allowedChannelIds.length + allowedInviteGuildIds.length;

  const updateAllowedChannels = (channelId, checked) => {
    setDraft((current) => {
      const selected = new Set(current.allowedChannelIds || []);
      const nextRules = { ...(current.channelRules || {}) };
      if (checked) {
        selected.add(channelId);
      } else {
        selected.delete(channelId);
        delete nextRules[channelId];
      }
      return { ...current, allowedChannelIds: [...selected], channelRules: nextRules };
    });
  };

  const updateChannelRule = (channelId, patch) => {
    setDraft((current) => {
      const prev = current.channelRules?.[channelId] || { mode: 'allow_all', allowedLinks: [], blockedLinks: [] };
      const nextRule = { ...prev, ...patch };
      return {
        ...current,
        channelRules: {
          ...(current.channelRules || {}),
          [channelId]: nextRule
        }
      };
    });
  };

  const addAllowedInviteGuild = (rawId) => {
    const clean = String(rawId || '').trim();
    if (!/^\d{17,20}$/.test(clean)) return;
    setDraft((current) => {
      const existing = Array.isArray(current.allowedInviteGuildIds) ? current.allowedInviteGuildIds : [];
      if (existing.includes(clean)) return current;
      return { ...current, allowedInviteGuildIds: [...existing, clean] };
    });
    setInviteGuildInput('');
  };

  const tabs = [
    { id: 'mode', label: t.linkSecurityTabMode, Icon: SlidersHorizontal, dot: draft.enabled ? 'is-strict' : blockedLinks.length > 0 ? 'is-block' : 'is-off', count: null },
    { id: 'whitelist', label: t.linkSecurityTabWhitelist, Icon: Globe, dot: allowedLinks.length > 0 ? 'is-allow' : 'is-off', count: allowedLinks.length },
    { id: 'blacklist', label: t.linkSecurityTabBlacklist, Icon: Ban, dot: blockedLinks.length > 0 ? 'is-block' : 'is-off', count: blockedLinks.length },
    { id: 'exceptions', label: t.linkSecurityTabExceptions, Icon: Users, dot: exceptionsCount > 0 ? 'is-allow' : 'is-off', count: exceptionsCount }
  ];

  return (
    <form className="settings-form link-security-shell" onSubmit={(event) => {
      event.preventDefault();
      if (invalidUserIds.length) return;
      onSaveSettings({
        linkPolicy: {
          enabled: Boolean(draft.enabled),
          allowedRoleIds: [...draft.allowedRoleIds],
          allowedUserIds: [...draft.allowedUserIds].map((id) => String(id).trim()).filter((id) => /^\d{17,20}$/.test(id)),
          allowedChannelIds: [...allowedChannelIds],
          allowedInviteGuildIds: [...allowedInviteGuildIds],
          channelRules,
          allowedLinks: [...allowedLinks],
          blockedLinks: [...blockedLinks]
        }
      });
    }}>
      <section className="link-security-summary-strip" aria-label={t.linkSecurityTabsLabel}>
        <button type="button" className={`link-summary-tile panel${activeTab === 'mode' ? ' is-selected' : ''}`} onClick={() => setActiveTab('mode')}>
          <span className="link-summary-tile-top">
            <span className="link-summary-tile-label">{t.linkSecuritySummaryMode}</span>
            <SlidersHorizontal size={15} aria-hidden="true" />
          </span>
          <strong className="link-summary-tile-value">{activeModeLabel}</strong>
          <small>{draft.enabled ? t.linkPolicyModeStrictBadge : t.linkPolicyModeSelectiveBadge}</small>
        </button>
        <button type="button" className={`link-summary-tile panel${activeTab === 'whitelist' ? ' is-selected' : ''}`} onClick={() => setActiveTab('whitelist')}>
          <span className="link-summary-tile-top">
            <span className="link-summary-tile-label">{t.linkSecuritySummaryWhitelist}</span>
            <Globe size={15} aria-hidden="true" />
          </span>
          <strong className="link-summary-tile-value">{allowedLinks.length}</strong>
          <small>{t.linkSecuritySummaryWhitelistSub}</small>
        </button>
        <button type="button" className={`link-summary-tile panel${activeTab === 'blacklist' ? ' is-selected' : ''}`} onClick={() => setActiveTab('blacklist')}>
          <span className="link-summary-tile-top">
            <span className="link-summary-tile-label">{t.linkSecuritySummaryBlacklist}</span>
            <Ban size={15} aria-hidden="true" />
          </span>
          <strong className="link-summary-tile-value">{blockedLinks.length}</strong>
          <small>{t.linkSecuritySummaryBlacklistSub}</small>
        </button>
        <button type="button" className={`link-summary-tile panel${activeTab === 'exceptions' ? ' is-selected' : ''}`} onClick={() => setActiveTab('exceptions')}>
          <span className="link-summary-tile-top">
            <span className="link-summary-tile-label">{t.linkSecuritySummaryExceptions}</span>
            <Users size={15} aria-hidden="true" />
          </span>
          <strong className="link-summary-tile-value">{exceptionsCount}</strong>
          <small>{t.linkSecuritySummaryExceptionsCounts(draft.allowedRoleIds.length, draft.allowedUserIds.length)}</small>
        </button>
      </section>

      <div className="link-security-tabs panel" role="tablist" aria-label={t.linkSecurityTabsLabel}>
        {tabs.map(({ id, label, Icon, dot, count }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`link-security-tab-btn${isActive ? ' is-active' : ''}`}
              onClick={() => setActiveTab(id)}
            >
              <span className={`link-tab-dot ${dot}`} aria-hidden="true" />
              <Icon size={15} aria-hidden="true" />
              <span>{label}</span>
              {count !== null && <span className="link-tab-count">{count}</span>}
            </button>
          );
        })}
      </div>

      <div className="link-security-workspace">
        <div className="link-security-main">
          {activeTab === 'mode' && (
            <section className="settings-panel-card panel" role="tabpanel">
              <header className="settings-panel-header">
                <div className="settings-panel-title-wrap">
                  <span className="settings-panel-icon"><Link2 size={18} aria-hidden="true" /></span>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <h2>{t.linkPolicyModeTitle}</h2>
                      <SettingInfoButton label={t.linkPolicyModeTitle} description={t.linkPolicyEnabledHelp} t={t} />
                    </div>
                    <p>{t.linkPolicyModeDesc}</p>
                  </div>
                </div>
                <span className={`settings-module-pill ${draft.enabled ? 'is-on' : 'is-off'}`}>
                  <span className="settings-status-dot" aria-hidden="true" />{activeModeLabel}
                </span>
              </header>
              <div className="settings-panel-body">
                <div className="link-mode-cards">
                  <button
                    type="button"
                    disabled={!canManageSettings || busy}
                    className={`link-mode-card${!draft.enabled ? ' is-selected' : ''}`}
                    onClick={() => setDraft((current) => ({ ...current, enabled: false }))}
                  >
                    <div className="link-mode-card-head">
                      <span className="link-mode-card-icon"><Shield size={18} aria-hidden="true" /></span>
                      <span className="link-mode-card-badge">{t.linkPolicyModeSelectiveBadge}</span>
                    </div>
                    <strong>{t.linkPolicyModeSelectiveTitle}</strong>
                    <p>{t.linkPolicyModeSelectiveDesc}</p>
                  </button>
                  <button
                    type="button"
                    disabled={!canManageSettings || busy}
                    className={`link-mode-card is-strict${draft.enabled ? ' is-selected' : ''}`}
                    onClick={() => setDraft((current) => ({ ...current, enabled: true }))}
                  >
                    <div className="link-mode-card-head">
                      <span className="link-mode-card-icon"><Lock size={18} aria-hidden="true" /></span>
                      <span className="link-mode-card-badge">{t.linkPolicyModeStrictBadge}</span>
                    </div>
                    <strong>{t.linkPolicyModeStrictTitle}</strong>
                    <p>{t.linkPolicyModeStrictDesc}</p>
                  </button>
                </div>
                <SettingToggle variant="hero" label={t.linkPolicyEnabled} description={t.linkPolicyEnabledDesc} help={t.linkPolicyEnabledHelp} t={t}
                  checked={draft.enabled} disabled={!canManageSettings || busy}
                  onChange={(value) => setDraft((current) => ({ ...current, enabled: value }))} />
              </div>
            </section>
          )}

          {activeTab === 'whitelist' && (
            <section className="settings-panel-card panel" role="tabpanel">
              <header className="settings-panel-header">
                <div className="settings-panel-title-wrap">
                  <span className="settings-panel-icon"><Globe size={18} aria-hidden="true" /></span>
                  <div><h2>{t.linkPolicyAllowedLinks}</h2><p>{t.linkPolicyAllowedLinksDesc}</p></div>
                </div>
                <span className={`settings-module-pill ${allowedLinks.length > 0 ? 'is-on' : 'is-off'}`}>
                  <span className="settings-status-dot" aria-hidden="true" />{t.linkPolicyAllowedLinksCount(allowedLinks.length)}
                </span>
              </header>
              <div className="settings-panel-body">
                <SettingField label={t.linkPolicyAllowedLinks} help={t.linkPolicyAllowedLinksHelp} t={t}>
                  <LinkRuleListEditor
                    variant="whitelist"
                    items={allowedLinks}
                    conflictingItems={blockedLinks}
                    presets={LINK_POLICY_QUICK_PRESETS}
                    label={t.linkPolicyAllowedLinks}
                    placeholder={t.linkPolicyAllowedLinksPlaceholder}
                    addLabel={t.linkPolicyAllowedLinksAdd}
                    emptyLabel={t.linkPolicyAllowedLinksEmpty}
                    canManageSettings={canManageSettings}
                    busy={busy}
                    resetSignal={resetSignal}
                    t={t}
                    onChange={(nextLinks) => setDraft((current) => ({ ...current, allowedLinks: nextLinks }))}
                  />
                </SettingField>
              </div>
            </section>
          )}

          {activeTab === 'blacklist' && (
            <section className="settings-panel-card panel" role="tabpanel">
              <header className="settings-panel-header">
                <div className="settings-panel-title-wrap">
                  <span className="settings-panel-icon is-danger"><Ban size={18} aria-hidden="true" /></span>
                  <div><h2>{t.linkPolicyBlacklistModule}</h2><p>{t.linkPolicyBlacklistDescription}</p></div>
                </div>
                <span className={`settings-module-pill ${blockedLinks.length > 0 ? 'is-on' : 'is-off'}`}>
                  <span className="settings-status-dot" aria-hidden="true" />{blockedLinks.length > 0 ? t.linkPolicyBlockedLinksActive(blockedLinks.length) : t.linkPolicyBlockedLinksInactive}
                </span>
              </header>
              <div className="settings-panel-body">
                <SettingField label={t.linkPolicyBlockedLinks} description={t.linkPolicyBlockedLinksDesc} help={t.linkPolicyBlockedLinksHelp} t={t}>
                  <LinkRuleListEditor
                    variant="blacklist"
                    items={blockedLinks}
                    conflictingItems={allowedLinks}
                    presets={LINK_POLICY_BLACKLIST_PRESETS}
                    label={t.linkPolicyBlockedLinks}
                    placeholder={t.linkPolicyBlockedLinksPlaceholder}
                    addLabel={t.linkPolicyBlockedLinksAdd}
                    emptyLabel={t.linkPolicyBlockedLinksEmpty}
                    canManageSettings={canManageSettings}
                    busy={busy}
                    resetSignal={resetSignal}
                    t={t}
                    onChange={(nextLinks) => setDraft((current) => ({ ...current, blockedLinks: nextLinks }))}
                  />
                </SettingField>
                <p className="settings-owner-note panel"><ShieldAlert size={16} aria-hidden="true" /><span>{t.linkPolicyBlockedLinksNote}</span></p>
              </div>
            </section>
          )}

          {activeTab === 'exceptions' && (
            <section className="settings-panel-card panel" role="tabpanel">
              <header className="settings-panel-header">
                <div className="settings-panel-title-wrap">
                  <span className="settings-panel-icon"><Users size={18} aria-hidden="true" /></span>
                  <div>
                    <h2>{language === 'ar' ? 'الاستثناءات وقواعد السماح' : 'Exceptions & Scoped Allowlists'}</h2>
                    <p>{t.linkPolicyRoleExceptionsHelp}</p>
                  </div>
                </div>
                <span className={`settings-module-pill ${exceptionsCount > 0 ? 'is-on' : 'is-off'}`}>
                  <span className="settings-status-dot" aria-hidden="true" />{exceptionsCount}
                </span>
              </header>
              <div className="settings-panel-body">
                <div className="link-exceptions-subtabs" role="tablist" aria-label={language === 'ar' ? 'أقسام الاستثناءات' : 'Exception categories'}>
                  {[
                    { id: 'roles', label: language === 'ar' ? 'الرتب' : 'Roles', count: draft.allowedRoleIds.length },
                    { id: 'members', label: language === 'ar' ? 'الأعضاء' : 'Members', count: draft.allowedUserIds.length },
                    { id: 'channels', label: language === 'ar' ? 'القنوات' : 'Channels', count: allowedChannelIds.length },
                    { id: 'invites', label: language === 'ar' ? 'دعوات السيرفرات' : 'Server Invites', count: allowedInviteGuildIds.length }
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      role="tab"
                      aria-selected={exceptionsTab === sub.id}
                      className={`link-exceptions-subtab${exceptionsTab === sub.id ? ' is-active' : ''}`}
                      onClick={() => setExceptionsTab(sub.id)}
                    >
                      <span>{sub.label}</span>
                      <span className="link-exceptions-subtab-count">{sub.count}</span>
                    </button>
                  ))}
                </div>

                {exceptionsTab === 'roles' && (
                  <SettingField label={t.linkPolicyRoleExceptions} help={t.linkPolicyRoleExceptionsHelp} t={t}>
                    <div className="link-roles-panel">
                      {roleOptions.length > 0 && (
                        <div className="link-role-toolbar">
                          <div className="link-policy-filter-row">
                            <Search size={14} aria-hidden="true" />
                            <input
                              type="search"
                              value={roleSearch}
                              placeholder={t.linkPolicySearchRolesPlaceholder}
                              aria-label={t.linkPolicySearchRolesPlaceholder}
                              onChange={(event) => setRoleSearch(event.target.value)}
                            />
                          </div>
                          <span className="link-role-count">{t.linkPolicyRolesSelectedCount(draft.allowedRoleIds.length)}</span>
                          {canManageSettings && draft.allowedRoleIds.length > 0 && (
                            <button type="button" className="settings-inline-action" disabled={busy}
                              onClick={() => setDraft((current) => ({ ...current, allowedRoleIds: [] }))}>
                              {t.linkPolicyClearRoles}
                            </button>
                          )}
                        </div>
                      )}
                      <div className="link-policy-role-grid">
                        {filteredRoles.map((role) => {
                          const checked = draft.allowedRoleIds.includes(role.id);
                          return (
                            <label key={role.id} className={`link-policy-role-option${checked ? ' is-checked' : ''}`}>
                              <input type="checkbox" checked={checked} disabled={!canManageSettings || busy}
                                onChange={(event) => updateAllowedRoles(role.id, event.target.checked)} />
                              <span>{role.name}</span>
                            </label>
                          );
                        })}
                        {roleOptions.length > 0 && !filteredRoles.length && <small>{t.linkPolicyNoMatchingRoles}</small>}
                        {!roleOptions.length && <small>{channelsState === 'error' ? t.channelOptionsError : t.linkPolicyNoRoles}</small>}
                        {channelsState === 'error' && <button type="button" className="settings-inline-action" onClick={onReloadChannels} disabled={busy}>{t.reloadChannels}</button>}
                      </div>
                    </div>
                  </SettingField>
                )}

                {exceptionsTab === 'members' && (
                  <SettingField label={t.linkPolicyUserExceptions} description={t.linkPolicyUserExceptionsHelp} help={t.linkPolicyUserExceptionsHelp} t={t}>
                    <AllowedUsersEditor
                      guildId={data?.guild?.id}
                      userIds={draft.allowedUserIds}
                      canManageSettings={canManageSettings}
                      busy={busy}
                      resetSignal={resetSignal}
                      t={t}
                      onChange={(nextUsers) => setDraft((current) => ({ ...current, allowedUserIds: nextUsers }))}
                    />
                  </SettingField>
                )}

                {exceptionsTab === 'channels' && (
                  <SettingField
                    label={language === 'ar' ? 'القنوات المسموح فيها بالروابط' : 'Allowed channels for links'}
                    description={language === 'ar' ? 'السماح بإرسال الروابط داخل قنوات محددة حتى عند تفعيل حظر جميع الروابط.' : 'Allow posting links inside selected channels even when all-links blocking is active.'}
                    help={language === 'ar'
                      ? 'أي قناة تحددها هنا تُستثنى من الحظر العام للروابط. يمكنك تركها مفتوحة لجميع الروابط، أو تقييدها بقائمة بيضاء/سوداء خاصة بها فقط من القسم الذي يظهر أسفل القائمة.'
                      : 'Selected channels bypass the global all-links block. You can leave a channel open for all links or restrict it with its own dedicated whitelist or blacklist below.'}
                    t={t}
                  >
                    <div className="link-roles-panel">
                      {channelOptions.length > 0 && (
                        <div className="link-role-toolbar">
                          <div className="link-policy-filter-row">
                            <Search size={14} aria-hidden="true" />
                            <input
                              type="search"
                              value={channelSearch}
                              placeholder={language === 'ar' ? 'ابحث عن قناة…' : 'Search channels…'}
                              aria-label={language === 'ar' ? 'ابحث عن قناة' : 'Search channels'}
                              onChange={(event) => setChannelSearch(event.target.value)}
                            />
                          </div>
                          <span className="link-role-count">
                            {language === 'ar' ? `${allowedChannelIds.length} محدد` : `${allowedChannelIds.length} selected`}
                          </span>
                          {canManageSettings && allowedChannelIds.length > 0 && (
                            <button type="button" className="settings-inline-action" disabled={busy}
                              onClick={() => setDraft((current) => ({ ...current, allowedChannelIds: [], channelRules: {} }))}>
                              {t.linkPolicyClearRoles}
                            </button>
                          )}
                        </div>
                      )}
                      <div className="link-policy-role-grid">
                        {filteredChannels.map((channel) => {
                          const checked = allowedChannelIds.includes(channel.id);
                          return (
                            <label key={channel.id} className={`link-policy-role-option${checked ? ' is-checked' : ''}`}>
                              <input type="checkbox" checked={checked} disabled={!canManageSettings || busy}
                                onChange={(event) => updateAllowedChannels(channel.id, event.target.checked)} />
                              <span><bdi dir="ltr">#{channel.name}</bdi></span>
                            </label>
                          );
                        })}
                        {channelOptions.length > 0 && !filteredChannels.length && (
                          <small>{language === 'ar' ? 'لا توجد قنوات مطابقة للبحث.' : 'No matching channels found.'}</small>
                        )}
                        {!channelOptions.length && <small>{language === 'ar' ? 'لا توجد قنوات متاحة.' : 'No channels available.'}</small>}
                      </div>
                      {allowedChannelIds.length > 0 && (
                        <div className="link-channel-rules-list">
                          <div className="link-channel-rules-heading">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <strong>{language === 'ar' ? 'تخصيص قواعد الروابط لكل قناة محددة' : 'Per-channel link rules'}</strong>
                              <SettingInfoButton
                                label={language === 'ar' ? 'تخصيص قواعد الروابط لكل قناة' : 'Per-channel link rules'}
                                description={language === 'ar'
                                  ? 'يتيح لك هذا الخيار تخصيص روم معين لنوع محدد من الروابط فقط؛ مثلاً اختيار "سماح بروابط محددة فقط" وإضافة discord.gg سيحذف كل الروابط في ذلك الروم باستثناء دعوات ديسكورد.'
                                  : 'Lets you dedicate a specific channel to only certain links—for example, choosing "Allow specific links only" and adding discord.gg will delete every link in that channel except Discord invites.'}
                                t={t}
                              />
                            </div>
                            <small>{language === 'ar' ? 'يمكنك تقييد أي قناة محددة بقائمة بيضاء (مثل discord.gg فقط) أو قائمة سوداء خاصة بها.' : 'Restrict any selected channel to its own whitelist (e.g. discord.gg only) or blacklist.'}</small>
                          </div>
                          {allowedChannelIds.map((channelId) => {
                            const chObj = channelOptions.find((c) => c.id === channelId);
                            const chName = chObj?.name || channelId;
                            const rule = channelRules[channelId] || { mode: 'allow_all', allowedLinks: [], blockedLinks: [] };
                            return (
                              <div key={channelId} className="link-channel-rule-card">
                                <div className="link-channel-rule-head">
                                  <strong dir="ltr">#{chName}</strong>
                                  <select
                                    value={rule.mode}
                                    disabled={!canManageSettings || busy}
                                    onChange={(event) => updateChannelRule(channelId, { mode: event.target.value })}
                                  >
                                    <option value="allow_all">{language === 'ar' ? 'السماح بجميع الروابط' : 'Allow all links'}</option>
                                    <option value="whitelist_only">{language === 'ar' ? 'سماح بروابط محددة فقط (Whitelist)' : 'Allow specific links only (Whitelist)'}</option>
                                    <option value="blacklist_only">{language === 'ar' ? 'حظر روابط محددة فقط (Blacklist)' : 'Block specific links only (Blacklist)'}</option>
                                  </select>
                                </div>
                                {rule.mode === 'whitelist_only' && (
                                  <LinkRuleListEditor
                                    variant="whitelist"
                                    items={rule.allowedLinks || []}
                                    conflictingItems={[]}
                                    presets={['discord.gg', 'discord.com/invite', 'youtube.com', 'github.com']}
                                    label={language === 'ar' ? 'الروابط المسموحة في هذه القناة فقط' : 'Channel whitelist'}
                                    placeholder={t.linkPolicyAllowedLinksPlaceholder}
                                    addLabel={t.linkPolicyAllowedLinksAdd}
                                    emptyLabel={language === 'ar' ? 'أضف نطاقات مسموحة (مثل discord.gg) وسيتم حظر أي رابط آخر في هذه القناة.' : 'Add allowed domains (e.g. discord.gg). All other links will be blocked in this channel.'}
                                    canManageSettings={canManageSettings}
                                    busy={busy}
                                    resetSignal={resetSignal}
                                    t={t}
                                    onChange={(nextLinks) => updateChannelRule(channelId, { allowedLinks: nextLinks })}
                                  />
                                )}
                                {rule.mode === 'blacklist_only' && (
                                  <LinkRuleListEditor
                                    variant="blacklist"
                                    items={rule.blockedLinks || []}
                                    conflictingItems={[]}
                                    presets={LINK_POLICY_BLACKLIST_PRESETS}
                                    label={language === 'ar' ? 'الروابط المحظورة في هذه القناة' : 'Channel blacklist'}
                                    placeholder={t.linkPolicyBlockedLinksPlaceholder}
                                    addLabel={t.linkPolicyBlockedLinksAdd}
                                    emptyLabel={language === 'ar' ? 'أضف الروابط التي تريد حظرها داخل هذه القناة فقط.' : 'Add links to block specifically in this channel.'}
                                    canManageSettings={canManageSettings}
                                    busy={busy}
                                    resetSignal={resetSignal}
                                    t={t}
                                    onChange={(nextLinks) => updateChannelRule(channelId, { blockedLinks: nextLinks })}
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </SettingField>
                )}

                {exceptionsTab === 'invites' && (
                  <SettingField
                    label={language === 'ar' ? 'السيرفرات المسموح بدعواتها (Discord Invites)' : 'Allowed Discord invite server IDs'}
                    description={language === 'ar' ? 'السماح فقط بروابط دعوة Discord التابعة لمعرّفات السيرفرات المحددة (مثل سيرفرك الحالي) وحظر أي دعوة لسيرفر آخر.' : 'Allow Discord invites only for specific server IDs (such as your own server) while blocking external invites.'}
                    help={language === 'ar'
                      ? 'عند إرسال رابط دعوة Discord (حتى لو كان مختصراً)، يتحقق Argus من معرّف السيرفر المرتبط بالدعوة؛ إذا كان ضمن هذه القائمة يُسمح به، وإذا كان لسيرفر آخر (أو لم تُضف سيرفرك هنا) يتم حذفه فورًا.'
                      : 'When a Discord invite link is posted (even via a shortener), Argus resolves its target server ID. Only invites belonging to server IDs listed here are allowed; all other invites are deleted.'}
                    t={t}
                  >
                    <div className="link-policy-rule-editor">
                      <div className="link-policy-rule-input-row">
                        <input
                          dir="ltr"
                          type="text"
                          value={inviteGuildInput}
                          disabled={!canManageSettings || busy}
                          placeholder={data?.guild?.id ? `${data.guild.id}` : '1464310306892415129'}
                          onChange={(event) => setInviteGuildInput(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault();
                              addAllowedInviteGuild(inviteGuildInput);
                            }
                          }}
                        />
                        <button type="button" className="settings-inline-action" disabled={!canManageSettings || busy || !/^\d{17,20}$/.test(inviteGuildInput.trim())}
                          onClick={() => addAllowedInviteGuild(inviteGuildInput)}>
                          {language === 'ar' ? 'إضافة معرّف' : 'Add ID'}
                        </button>
                        {data?.guild?.id && !allowedInviteGuildIds.includes(data.guild.id) && (
                          <button type="button" className="settings-inline-action is-accent" disabled={!canManageSettings || busy}
                            onClick={() => addAllowedInviteGuild(data.guild.id)}>
                            {language === 'ar' ? '+ سيرفري الحالي' : '+ Current server'}
                          </button>
                        )}
                      </div>
                      {allowedInviteGuildIds.length > 0 ? (
                        <div className="link-policy-rule-chips">
                          {allowedInviteGuildIds.map((id) => (
                            <span key={id} className="link-policy-rule-chip is-allow" dir="ltr">
                              <code>{id}{data?.guild?.id === id ? (language === 'ar' ? ' (سيرفرك)' : ' (This server)') : ''}</code>
                              {canManageSettings && (
                                <button type="button" disabled={busy} aria-label={`Remove ${id}`} onClick={() => setDraft((current) => ({
                                  ...current,
                                  allowedInviteGuildIds: (current.allowedInviteGuildIds || []).filter((item) => item !== id)
                                }))}>×</button>
                              )}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="link-policy-rule-empty">
                          {language === 'ar'
                            ? 'لم يتم تحديد أي معرّف سيرفر بعد. أضف معرّف سيرفرك أو أي سيرفر شريك للسماح بدعواته فقط.'
                            : 'No server IDs added yet. Add your server ID or partner server IDs to allow only their invites.'}
                        </p>
                      )}
                    </div>
                  </SettingField>
                )}

                {!!invalidUserIds.length && <p className="settings-validation" role="alert">{t.linkPolicyInvalidUserIds}</p>}
                <p className="settings-owner-note panel"><Shield size={16} aria-hidden="true" /><span>{t.linkPolicyAutoExceptions}</span></p>
              </div>
            </section>
          )}
        </div>

        <LinkTesterPanel draft={draft} t={t} />
      </div>

      {canManageSettings && dirty && (
        <div className="settings-save-bar is-floating">
          <span className="settings-dirty">{t.unsavedChanges}</span>
          <div>
            <button type="button" className="settings-secondary-button" disabled={busy} onClick={() => { setDraft(baseline); setRoleSearch(''); setResetSignal((count) => count + 1); }}>{t.discardChanges}</button>
            <button type="submit" className="settings-save-button" disabled={busy || invalidUserIds.length > 0}>{busy ? t.settingsSaving : t.saveSettings}</button>
          </div>
        </div>
      )}
    </form>
  );
}

export default function GuildReadOnlyPage({ page, t, language, guild, user, siteAdmin, onNavigate, onSwitchServer, onSignOut, authBusy, onLanguageToggle, onSessionExpired }) {
  const dashboardPermissions = Array.isArray(guild.dashboardPermissions) ? guild.dashboardPermissions : null;
  const canViewSettings = guild.owner === true || dashboardPermissions?.includes('settings.view') === true;
  const canManageSettings = guild.owner === true || dashboardPermissions?.includes('settings.manage') === true;
  const canManageProtection = guild.owner === true || (dashboardPermissions === null
    ? true
    : dashboardPermissions.includes('protection.manage'));
  const canCreateBackup = guild.owner === true || (dashboardPermissions === null
    ? true
    : dashboardPermissions.includes('backups.create'));
  const [result, setResult] = useState(null);
  const [state, setState] = useState('loading');
  const [backupPage, setBackupPage] = useState(1);
  const [backupLimit, setBackupLimit] = useState(25);
  const [refreshToken, setRefreshToken] = useState(0);
  const [backupAction, setBackupAction] = useState(null);
  const [settingsAction, setSettingsAction] = useState(null);
  const [channelOptions, setChannelOptions] = useState([]);
  const [roleOptions, setRoleOptions] = useState([]);
  const [channelsState, setChannelsState] = useState('idle');
  const [restorePreview, setRestorePreview] = useState(null);
  const [restoreScope, setRestoreScope] = useState('all');
  const [restoreConfirmCode, setRestoreConfirmCode] = useState('');
  const [autoBackupConfig, setAutoBackupConfig] = useState({ autoSchedule: 'off', lastAutoBackupAt: null });
  const [autoScheduleBusy, setAutoScheduleBusy] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const handledExpiry = useRef(false);
  const refresh = () => setRefreshToken((value) => value + 1);
  const duplicateBackupNameMessage = language === 'ar'
    ? 'يوجد نسخة احتياطية بهذا الاسم بالفعل. اختر اسماً مختلفاً.'
    : 'A backup with this name already exists. Choose a different name.';
  const createBackup = async (customName = '') => {
    if (!(await argusConfirm({ message: t.confirmCreateBackup }))) return false;
    const trimmedName = typeof customName === 'string' ? customName.trim().slice(0, 100) : '';
    setBackupAction({ status: 'pending', message: t.backupInProgress });
    try {
      const response = await postGuildAction(guild.id, {
        action: 'backup-create',
        ...(trimmedName ? { backupName: trimmedName } : {})
      });
      const createdMsg = t.backupCreated(response.backup?.id || t.notAvailable);
      setBackupAction(null);
      showRavenToast(createdMsg, 'success');
      refresh();
      return true;
    } catch (error) {
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return false;
      }
      const message = error.message === 'DUPLICATE_BACKUP_NAME'
        ? duplicateBackupNameMessage
        : t.backupCreateFailed(error.message);
      setBackupAction(null);
      showRavenToast(message, 'error', 5000);
      refresh();
      return false;
    }
  };
  const saveAutoBackupSchedule = async (autoSchedule) => {
    setAutoScheduleBusy(true);
    setBackupAction({ status: 'pending', message: t.settingsSaving });
    try {
      await postGuildAction(guild.id, { action: 'settings-save', settings: { backups: { autoSchedule } } });
      setAutoBackupConfig((prev) => ({ ...prev, autoSchedule }));
      const savedMsg = language === 'ar' ? 'تم حفظ جدول النسخ الاحتياطي التلقائي.' : 'Automatic backup schedule saved.';
      setBackupAction(null);
      showRavenToast(savedMsg, 'success');
      refresh();
    } catch (error) {
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      setBackupAction(null);
      showRavenToast(t.settingsSaveFailed(error.message), 'error', 5000);
    } finally {
      setAutoScheduleBusy(false);
    }
  };
  const deleteBackupFromDashboard = async (snapshotId) => {
    if (!(await argusConfirm({ message: t.confirmDeleteBackup, danger: true }))) return;
    setBackupAction({ status: 'pending', message: t.backupDeleteInProgress });
    try {
      await postGuildAction(guild.id, { action: 'backup-delete', snapshotId });
      setBackupAction(null);
      showRavenToast(t.backupDeleted, 'success');
      refresh();
    } catch (error) {
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      const message = error.message === 'BACKUP_DELETE_AUDIT_FAILED'
        ? t.backupDeletePartial
        : error.message === 'BACKUP_MIGRATION_REQUIRED'
          ? t.backupMigrationRequired
          : error.message === 'RESTORATION_BUSY'
            ? t.backupDeleteBusy
            : t.backupDeleteFailed(error.message);
      setBackupAction(null);
      showRavenToast(message, 'error', 5000);
      refresh();
    }
  };
  const renameBackupFromDashboard = async (snapshotId, backupName) => {
    const normalizedName = backupName.trim();
    if (!normalizedName || normalizedName.length > 100) return;
    setBackupAction({ status: 'pending', message: t.backupRenameInProgress });
    try {
      await postGuildAction(guild.id, { action: 'backup-rename', snapshotId, backupName: normalizedName });
      setBackupAction(null);
      showRavenToast(t.backupRenamed, 'success');
      refresh();
    } catch (error) {
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      const message = error.message === 'DUPLICATE_BACKUP_NAME'
        ? duplicateBackupNameMessage
        : error.message === 'BACKUP_RENAME_AUDIT_FAILED'
          ? t.backupRenamePartial
          : t.backupRenameFailed(error.message);
      setBackupAction(null);
      showRavenToast(message, 'error', 5000);
    }
  };
  const previewBackupRestore = async (snapshotId, nextScope = restoreScope) => {
    if (!snapshotId) {
      setRestorePreview(null);
      setRestoreScope('all');
      setRestoreConfirmCode('');
      return;
    }
    const activeScope = ['all', 'roles', 'channels', 'overwrites'].includes(nextScope) ? nextScope : 'all';
    setRestoreScope(activeScope);
    setBackupAction({ status: 'pending', message: t.restorePreviewLoading });
    setRestorePreview(null);
    setRestoreConfirmCode('');
    try {
      const preview = await postGuildAction(guild.id, {
        action: 'backup-restore-preview',
        snapshotId,
        restoreScope: activeScope
      });
      setRestorePreview(preview);
      setBackupAction(null);
      showRavenToast(t.restorePreviewReady, 'success');
    } catch (error) {
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      setBackupAction(null);
      showRavenToast(t.backupCreateFailed(error.message), 'error', 5000);
    }
  };
  const confirmBackupRestore = async (snapshotId) => {
    if (!restorePreview || !(await argusConfirm({ message: t.confirmRestoreFinal, danger: true }))) return;
    setBackupAction({ status: 'pending', message: t.restoreInProgress });
    try {
      await postGuildAction(guild.id, {
        action: 'backup-restore',
        snapshotId,
        restoreScope,
        challengeCode: restoreConfirmCode,
        nonce: restorePreview.challenge.nonce
      });
      setBackupAction(null);
      showRavenToast(t.restoreCompleted, 'success');
      setRestorePreview(null);
      setRestoreConfirmCode('');
      refresh();
    } catch (error) {
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      const partial = ['RESTORE_PARTIAL', 'RESTORE_AUDIT_FAILED'].includes(error.message);
      setBackupAction(null);
      showRavenToast(partial ? t.restorePartial : t.backupCreateFailed(error.message), 'error', 5000);
      setRestorePreview(null);
      setRestoreConfirmCode('');
      refresh();
    }
  };
  const runGuildAction = async (action, details) => {
    setSettingsAction({ status: 'pending', message: action === 'settings-save' ? t.settingsSaving : t.actionInProgress });
    try {
      const response = await postGuildAction(guild.id, { action, ...details });
      const message = action === 'settings-save'
        ? t.settingsSaved
        : action === 'server-setup'
          ? (response?.partial
            ? (language === 'ar' ? 'تم تجهيز السيرفر مع بعض الملاحظات البسيطة.' : 'Server setup completed with minor warnings.')
            : (language === 'ar' ? 'تم تجهيز السيرفر وربط القنوات والرتب بنجاح!' : 'Server setup completed and linked successfully!'))
        : action === 'lockdown-start'
        ? response.summary?.isFullChannelCoverage === false ? t.lockdownStartedPartial : t.lockdownStarted
        : action === 'lockdown-end'
          ? response.summary?.isFullRestoration === false ? t.lockdownEndedPartial : t.lockdownEnded
          : t.settingsActionSucceeded;
      const finalMsg = response.partial && action === 'settings-save' ? t.settingsSavePartial : message;
      setSettingsAction(null);
      showRavenToast(finalMsg, response.partial ? 'error' : 'success');
      refresh();
    } catch (error) {
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      const message = action === 'settings-save'
        ? error.message === 'SETTINGS_SAVE_PARTIAL' ? t.settingsSavePartial
          : error.message === 'SETTINGS_SAVE_AUDIT_FAILED' ? t.settingsSaveAuditFailure
            : error.message === 'SETTINGS_CHANNEL_UNAVAILABLE' ? t.settingsChannelUnavailable
              : error.message === 'SETTINGS_ROLE_UNAVAILABLE' ? t.settingsRoleUnavailable
            : t.settingsSaveFailed(error.message)
        : error.message === 'LOCKDOWN_PARTIAL'
          ? action === 'lockdown-start' ? t.lockdownStartedPartial : t.lockdownEndedPartial
          : error.message === 'SETTINGS_CHANNEL_UNAVAILABLE' ? t.channelOptionsError
          : t.actionFailed(error.message);
      setSettingsAction(null);
      showRavenToast(message, 'error', 5000);
      refresh();
    }
  };

  useEffect(() => {
    if (!['settings', 'link-security'].includes(page) || !canViewSettings) {
      setChannelOptions([]);
      setRoleOptions([]);
      setChannelsState('idle');
      return undefined;
    }
    let active = true;
    setChannelsState('loading');
    postGuildAction(guild.id, { action: 'settings-options' }).then((response) => {
      if (!active) return;
      if (!Array.isArray(response.channels) || !Array.isArray(response.roles)) throw new Error('INVALID_SETTINGS_OPTIONS');
      setChannelOptions(response.channels);
      setRoleOptions(response.roles);
      setChannelsState('ready');
    }).catch((error) => {
      if (!active) return;
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      setChannelsState('error');
    });
    return () => { active = false; };
  }, [canViewSettings, guild.id, guild.owner, onSessionExpired, page, refreshToken]);

  useEffect(() => {
    const controller = new AbortController();
    const previousResult = result;
    setState(previousResult ? 'loading-page' : 'loading');
    const request = ['settings', 'link-security'].includes(page)
      ? getGuildSettings(guild.id, controller.signal)
      : getGuildBackups(guild.id, { page: backupPage, limit: backupLimit }, controller.signal);

    request.then((data) => {
      setResult(data);
      setState('ready');
    }).catch((error) => {
      if (controller.signal.aborted) return;
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      if (['ADMIN_REQUIRED', 'GUILD_NOT_AVAILABLE', 'GUILD_ACCESS_DENIED'].includes(error.message)) {
        setResult(null);
        setState('denied');
        return;
      }
      setState(previousResult ? 'page-error' : 'error');
    });
    return () => controller.abort();
  }, [backupLimit, backupPage, guild.id, onSessionExpired, page, refreshToken]);

  useEffect(() => {
    if (page !== 'backups' || !canViewSettings) return undefined;
    const controller = new AbortController();
    getGuildSettings(guild.id, controller.signal).then((settingsData) => {
      const bk = settingsData?.settings?.modules?.backups;
      setAutoBackupConfig({
        autoSchedule: bk?.autoSchedule || 'off',
        lastAutoBackupAt: bk?.lastAutoBackupAt || null
      });
    }).catch(() => {});
    return () => controller.abort();
  }, [canViewSettings, guild.id, page, refreshToken]);

  const effectiveGuildPlan = getEffectiveGuildPlan(guild?.id, result?.planTier || guild?.plan).tier;
  const loading = state === 'loading' || state === 'loading-page';

  return (
    <div className={`dashboard-shell${language === 'ar' ? ' rtl' : ''}${mobileMenuOpen ? ' mobile-nav-open' : ''}`}>
      <AppSidebar t={t} guild={guild} user={user} siteAdmin={siteAdmin} selectedPage={page} mobileMenuOpen={mobileMenuOpen} onCloseMobileMenu={() => setMobileMenuOpen(false)} onNavigate={(path) => { setMobileMenuOpen(false); onNavigate(path); }} onSwitchServer={() => { setMobileMenuOpen(false); onSwitchServer(); }} onSignOut={onSignOut} authBusy={authBusy} />
      {mobileMenuOpen && <button type="button" className="mobile-nav-backdrop" aria-label={t.closeMenu} onClick={() => { setMobileMenuOpen(false); document.querySelector('.mobile-menu')?.focus(); }} />}
      <div className="main-column">
        <header className="topbar">
          <button className="mobile-menu icon-button" type="button" aria-label={mobileMenuOpen ? t.closeMenu : t.menu} aria-expanded={mobileMenuOpen} aria-controls="dashboard-sidebar" onClick={() => setMobileMenuOpen((open) => !open)}><Menu size={20} /></button>
          <nav className="breadcrumbs" aria-label={t.breadcrumb}><span>{guild.name}</span><span className="breadcrumb-separator">/</span><strong>{title}</strong></nav>
          <div className="topbar-actions live-topbar-actions"><UserProfileBadge user={user} ariaLabel={t.account} onNavigate={onNavigate} /><LanguageToggle language={language} onChange={onLanguageToggle} ariaLabel={t.language} /><ThemeToggle language={language} /><button className="live-topbar-signout" type="button" onClick={onSignOut} disabled={authBusy} aria-label={authBusy ? t.signingOut : t.signOut}><LogOut size={15} aria-hidden="true" /></button></div>
        </header>

        <main className="page-content live-read-page">
          <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" />ARGUS WORKSPACE</div><h1>{page === 'settings' ? t.settings : page === 'link-security' ? t['link-security'] : t.backups}</h1><p>{guild.name} · {page === 'settings' ? t.settingsSubtitle : page === 'link-security' ? t.linkSecuritySubtitle : t.backupsSubtitle}</p></div><div className="heading-actions"><PlanBadge plan={effectiveGuildPlan} language={language} onClick={() => onNavigate('/plans')} /><span className="connection-badge"><span className="status-indicator muted" />{page === 'settings' ? t.settingsConfiguration : t.available}</span><button className="refresh-button" type="button" onClick={refresh} disabled={loading} aria-label={t.refreshPage}><RefreshCw size={15} className={loading ? 'spin' : ''} /><span>{t.refreshPage}</span></button></div></div>

          {state === 'loading' && <ContentSkeleton variant={page === 'backups' ? 'list' : 'panel'} label={t.loadingPage(page === 'settings' ? t.settings : page === 'link-security' ? t['link-security'] : t.backups)} />}
          {state === 'loading-page' && <p className="live-stale-state" role="status">{t.refreshingPage}</p>}
          {state === 'error' && <div className="live-error-state" role="alert"><p>{t.pageUnavailable}</p><button className="tracking-reset-button" type="button" onClick={refresh}>{t.retry}</button></div>}
          {state === 'page-error' && <div className="live-stale-state" role="status"><p>{page === 'backups' ? t.backupPageUnavailable : t.staleData}</p><button className="tracking-reset-button" type="button" onClick={refresh}>{t.retry}</button></div>}
          {state === 'denied' && <div className="read-page-empty panel" role="alert"><Shield size={20} aria-hidden="true" /><h2>{page === 'backups' ? t.backupsDeniedTitle : t.readPageDeniedTitle}</h2><p>{page === 'backups' ? t.backupsDeniedDescription : t.readPageDeniedDescription}</p><button className="tracking-reset-button" type="button" onClick={() => onNavigate('/guilds')}>{t.switchServer}</button></div>}

          {result && page === 'settings' && <SettingsContent data={result} language={language} t={t} guild={guild} guildPlan={effectiveGuildPlan} onNavigate={onNavigate} canManageSettings={canManageSettings} onSaveSettings={(settings) => runGuildAction('settings-save', { settings })} busy={settingsAction?.status === 'pending'} channelOptions={channelOptions} roleOptions={roleOptions} channelsState={channelsState} onReloadChannels={refresh} />}
          {result && page === 'link-security' && <LinkPolicyContent data={result} language={language} t={t} roleOptions={roleOptions} channelOptions={channelOptions} channelsState={channelsState} canManageSettings={canManageSettings} busy={settingsAction?.status === 'pending'} onSaveSettings={(settings) => runGuildAction('settings-save', { settings })} onReloadChannels={refresh} />}
          {result && page === 'settings' && canManageSettings && (
            <section className="read-info-card panel">
              <div className="read-section-heading">
                <div>
                  <h2>{language === 'ar' ? 'تجهيز السيرفر التلقائي (Setup)' : 'Automatic Server Setup'}</h2>
                  <p>{language === 'ar'
                    ? 'تشغيل أمر التجهيز التلقائي (/argus-setup) مباشرة من الموقع لإنشاء وربط قنوات السجلات والتنبيهات والتتبع ورتب الحماية والعزل بدون كتابة أي أمر في Discord.'
                    : 'Run /argus-setup directly from the dashboard to create and link security logs, alerts, tracking, appeals channels, and protection/quarantine roles automatically.'}</p>
                </div>
                <ShieldCheck size={17} aria-hidden="true" />
              </div>
              <div className="tracking-action-buttons">
                <button
                  type="button"
                  disabled={settingsAction?.status === 'pending'}
                  onClick={async () => {
                    if (await argusConfirm({
                      message: language === 'ar'
                        ? 'سيقوم Argus بإنشاء أو ربط فئة (⚙️ Argus System) والقنوات والرتب الأمنية في السيرفر. هل تريد المتابعة؟'
                        : 'Argus will create or link the (⚙️ Argus System) category, channels, and security roles in this server. Continue?'
                    })) {
                      runGuildAction('server-setup', {});
                    }
                  }}
                >
                  {settingsAction?.status === 'pending'
                    ? (language === 'ar' ? 'جارٍ التجهيز…' : 'Setting up…')
                    : (language === 'ar' ? 'تجهيز السيرفر الآن' : 'Run Server Setup')}
                </button>
              </div>
            </section>
          )}
          {result && page === 'settings' && <LockdownControls canManageGuild={canManageProtection} language={language} t={t} onAction={runGuildAction} busy={settingsAction?.status === 'pending'} />}
          {['settings', 'link-security'].includes(page) && settingsAction?.status === 'pending' && <p className="backup-action-feedback" role="status">{settingsAction.message}</p>}
          {result && page === 'backups' && <BackupsContent result={result} page={backupPage} limit={backupLimit} onPageChange={(nextPage) => { setBackupPage(nextPage); setRefreshToken((value) => value + 1); }} setLimit={(value) => { setBackupLimit(value); setBackupPage(1); setResult(null); }} state={state} language={language} t={t} onCreateBackup={createBackup} canCreateBackup={canCreateBackup} onDeleteBackup={deleteBackupFromDashboard} onRenameBackup={renameBackupFromDashboard} onPreviewRestore={previewBackupRestore} onConfirmRestore={confirmBackupRestore} isGuildOwner={guild.owner === true} backupAction={backupAction} restorePreview={restorePreview} restoreScope={restoreScope} restoreConfirmCode={restoreConfirmCode} setRestoreConfirmCode={setRestoreConfirmCode} canManageSettings={canManageSettings} autoBackupConfig={autoBackupConfig} onSaveAutoSchedule={saveAutoBackupSchedule} autoScheduleBusy={autoScheduleBusy} guildPlan={effectiveGuildPlan} onNavigate={onNavigate} />}

          <footer className="page-footer"><span><Shield size={14} aria-hidden="true" />{page === 'backups' ? t.backupsActionsNote : t.settingsFooter}</span><span>ARGUS SECURITY · {new Date().getUTCFullYear()}</span></footer>
        </main>
      </div>
    </div>
  );
}

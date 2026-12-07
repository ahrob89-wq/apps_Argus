import { useEffect, useRef, useState } from 'react';
import { Bot, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Copy, LogOut, Menu, MoreHorizontal, RefreshCw, Search, ShieldAlert, ShieldCheck, UserRound, UsersRound, X } from 'lucide-react';
import AppSidebar from './AppSidebar.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import UserProfileBadge from './UserProfileBadge.jsx';
import { showRavenToast } from './RavenToast.jsx';
import { argusConfirm } from './ConfirmDialog.jsx';
import { ContentSkeleton } from './LoadingSkeleton.jsx';
import { getGuildMembers, inspectGuildMember, postGuildAction } from '../lib/api.js';
import { useDebouncedValue } from '../lib/smartSearch.js';

const PAGE_LIMITS = [25, 50, 100];

const pageCopy = {
  en: {
    subtitle: 'Browse server members, review their roles, and take moderation actions.',
    all: 'Everyone', humans: 'People', bots: 'Bots', search: 'Search by name, username, or ID',
    clearSearch: 'Clear search', clearFilters: 'Reset filters',
    role: 'Filter by role', anyRole: 'Every role', limit: 'Members per page',
    showMoreRoles: 'Show more', showFewerRoles: 'Show less',
    refresh: 'Refresh', loading: 'Loading Discord members…', retry: 'Retry',
    unavailable: 'Discord could not load the member list. Check the connection and try again.',
    denied: 'Manage Server permission is required to view server members.',
    noMembers: 'No members found', noMatches: 'No members match these filters.',
    noMembersDescription: 'This server does not have any members in this category.',
    showing: (count, total) => `Showing ${count} on this page · ${total} total members`,
    page: (number) => `Page ${number}`, previous: 'Previous', next: 'Next',
    bot: 'Bot', member: 'Member', owner: 'Owner', id: 'User ID',
    joined: 'Joined', joinedUnknown: 'Join date unavailable', noRoles: 'No assigned roles',
    roleIds: 'Role IDs', copyId: 'Copy ID', copied: 'Copied to clipboard.',
    copyFailed: 'Could not copy the ID. Check clipboard access.',
    activeTimeout: 'Timeout active', searchLimit: 'Discord search returns up to 100 matching members.',
    memberActions: 'Actions',
    kick: 'Kick', timeout: 'Timeout', release: 'Release timeout',
    actionReason: 'Reason (required)', timeoutDuration: 'Timeout duration',
    submitKick: 'Confirm kick', submitTimeout: 'Apply timeout',
    submitRelease: 'Release timeout', cancel: 'Cancel',
    reasonRequired: 'Enter a reason of at least 3 characters.',
    confirmKick: (name) => `Kick ${name} from this server? This cannot be undone.`,
    confirmTimeout: (name) => `Apply a Discord timeout to ${name}?`,
    confirmRelease: (name) => `Remove the active timeout for ${name}?`,
    actionBusy: 'Sending action to Discord…', actionDone: 'The moderation action completed.',
    actionFailed: (code) => `Action failed (${code}). Refresh the member list before retrying.`,
    durationHours: 'hours', breadcrumb: 'Members', listLabel: 'Server members',
    auditNote: 'Every moderation action requires a reason, is checked against Discord permissions and role hierarchy, and is recorded in the security audit log.',
    actionPartial: 'Discord applied the action, but audit logging did not finish. Verify the member before taking any action again.',
    scan: 'Argus Scan', scanning: 'Scanning…', scanRisk: 'Risk Score', scanAge: 'Account Age',
    scanTracking: 'Silent Tracking', scanAlerts: 'Prior Alerts', scanTrusted: 'Staff Trusted',
    scanActive: 'Active', scanNone: 'Not tracked', scanFailed: 'Could not load security scan.', scanDays: 'd',
    whitelisted: 'Whitelisted', whitelistAdd: 'Whitelist', whitelistRemove: 'Remove Whitelist',
    confirmWhitelistAdd: (name) => `Add ${name} to the Argus Whitelist (exempt from Anti-Nuke & Link rules)?`,
    confirmWhitelistRemove: (name) => `Remove ${name} from the Argus Whitelist?`,
    whitelistAdded: 'Member added to Argus Whitelist.',
    whitelistRemoved: 'Member removed from Argus Whitelist.'
  },
  ar: {
    subtitle: 'استعرض أعضاء السيرفر ورتبهم ونفّذ إجراءات الإشراف المسموح بها.',
    all: 'الكل', humans: 'الأشخاص', bots: 'البوتات', search: 'ابحث بالاسم أو اسم المستخدم أو المعرّف',
    clearSearch: 'مسح البحث', clearFilters: 'إعادة تعيين الفلاتر',
    role: 'تصفية حسب الرتبة', anyRole: 'كل الرتب', limit: 'عدد الأعضاء في الصفحة',
    showMoreRoles: 'إظهار المزيد', showFewerRoles: 'إظهار أقل',
    refresh: 'تحديث', loading: 'جارٍ تحميل أعضاء Discord…', retry: 'إعادة المحاولة',
    unavailable: 'تعذر تحميل قائمة الأعضاء من Discord. تحقق من الاتصال ثم أعد المحاولة.',
    denied: 'تحتاج إلى صلاحية إدارة السيرفر لعرض الأعضاء.',
    noMembers: 'لم يتم العثور على أعضاء', noMatches: 'لا يوجد أعضاء يطابقون عوامل التصفية.',
    noMembersDescription: 'لا يوجد أعضاء في هذه الفئة داخل السيرفر.',
    showing: (count, total) => `المعروض في هذه الصفحة ${count} · إجمالي أعضاء السيرفر ${total}`,
    page: (number) => `الصفحة ${number}`, previous: 'السابقة', next: 'التالية',
    bot: 'بوت', member: 'عضو', owner: 'المالك', id: 'معرّف العضو',
    joined: 'تاريخ الانضمام', joinedUnknown: 'تاريخ الانضمام غير متاح', noRoles: 'لا توجد رتب مضافة',
    roleIds: 'معرّفات الرتب', copyId: 'نسخ المعرّف', copied: 'تم نسخ المعرّف.',
    copyFailed: 'تعذر نسخ المعرّف. تحقق من صلاحية الحافظة.',
    activeTimeout: 'عليه عزل مؤقت', searchLimit: 'بحث Discord يعرض حتى 100 نتيجة مطابقة.',
    memberActions: 'الإجراءات',
    kick: 'طرد', timeout: 'عزل مؤقت', release: 'إلغاء العزل',
    actionReason: 'السبب (مطلوب)', timeoutDuration: 'مدة العزل',
    submitKick: 'تأكيد الطرد', submitTimeout: 'تطبيق العزل',
    submitRelease: 'إلغاء العزل', cancel: 'إلغاء',
    reasonRequired: 'اكتب سببًا لا يقل عن 3 أحرف.',
    confirmKick: (name) => `هل تريد طرد ${name} من السيرفر؟ لا يمكن التراجع عن ذلك.`,
    confirmTimeout: (name) => `هل تريد تطبيق العزل المؤقت في Discord على ${name}؟`,
    confirmRelease: (name) => `هل تريد إلغاء العزل المؤقت النشط عن ${name}؟`,
    actionBusy: 'جارٍ إرسال الإجراء إلى Discord…', actionDone: 'اكتمل إجراء الإشراف.',
    actionFailed: (code) => `فشل الإجراء (${code}). حدّث قائمة الأعضاء قبل إعادة المحاولة.`,
    durationHours: 'ساعة', breadcrumb: 'الأعضاء', listLabel: 'أعضاء السيرفر',
    auditNote: 'كل إجراء إشرافي يتطلب سببًا، ويتحقق من صلاحيات Discord وتسلسل الرتب، ويُسجل في سجل الأمان.',
    actionPartial: 'نفّذ Discord الإجراء، لكن تعذر إكمال تسجيل التدقيق. تحقق من حالة العضو قبل أي إجراء آخر.',
    scan: 'فحص أمني', scanning: 'جارٍ الفحص…', scanRisk: 'درجة الخطورة', scanAge: 'عمر الحساب',
    scanTracking: 'التتبع الصامت', scanAlerts: 'التنبيهات السابقة', scanTrusted: 'موثوق من الإدارة',
    scanActive: 'نشط', scanNone: 'غير متتبع', scanFailed: 'تعذر تحميل الفحص الأمني.', scanDays: 'يوم',
    whitelisted: 'وايت لست', whitelistAdd: 'وايت لست', whitelistRemove: 'إزالة وايت لست',
    confirmWhitelistAdd: (name) => `هل تريد إضافة ${name} إلى القائمة البيضاء (الوايت لست) وإعفاءه من قيود مكافحة التخريب والروابط؟`,
    confirmWhitelistRemove: (name) => `هل تريد إزالة ${name} من القائمة البيضاء (الوايت لست)؟`,
    whitelistAdded: 'تمت إضافة العضو إلى القائمة البيضاء بنجاح.',
    whitelistRemoved: 'تمت إزالة العضو من القائمة البيضاء بنجاح.'
  }
};

function displayDate(value, language, fallback) {
  if (!value || Number.isNaN(Date.parse(value))) return fallback;
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar' : 'en', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value));
}

function MemberCard({ guildId, member, index = 0, actorId, capabilities, copy, language, selectedAction, activeRoleId, onFilterRole, onSelectAction, onToggleWhitelist, onCopy, copiedId, busy, actionError, actionState, reason, setReason, durationHours, setDurationHours, onSubmitAction, onCancelAction }) {
  const [rolesExpanded, setRolesExpanded] = useState(false);
  const timedOut = member.timedOutUntil && Date.parse(member.timedOutUntil) > Date.now();
  const selected = selectedAction?.memberId === member.id ? selectedAction.action : null;
  const actionTitle = selected === 'kick' ? copy.kick : selected === 'timeout' ? copy.timeout : copy.release;
  const canManageWhitelist = !member.owner && capabilities.whitelist;
  const canManageTimeout = !member.owner && member.id !== actorId && capabilities.moderate && (timedOut || !member.bot);
  const canKick = !member.owner && member.id !== actorId && capabilities.kick;
  const actionMenuRef = useRef(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanData, setScanData] = useState(null);
  const [scanError, setScanError] = useState(false);

  const closeActionMenu = () => {
    if (actionMenuRef.current) actionMenuRef.current.open = false;
  };

  const toggleScan = async () => {
    if (scanOpen) {
      setScanOpen(false);
      return;
    }
    setScanOpen(true);
    if (scanData) return;
    setScanBusy(true);
    setScanError(false);
    try {
      const data = await inspectGuildMember(guildId, member.id);
      setScanData(data);
    } catch {
      setScanError(true);
    } finally {
      setScanBusy(false);
    }
  };

  return (
    <article className={`members-card smoked-glass-panel${member.bot ? ' is-bot' : ''}${selected ? ' is-expanded' : ''}`} style={{ '--member-index': Math.min(index, 10) }}>
      <div className="members-card-main">
        <div className="members-avatar">
          {member.avatarUrl ? <img src={member.avatarUrl} alt="" loading="lazy" /> : <span>{member.displayName?.slice(0, 1) || '?'}</span>}
          {member.bot && <span className="members-bot-avatar-mark" aria-label={copy.bot}><Bot size={12} /></span>}
        </div>
        <div className="members-identity">
          <div className="members-name-line">
            <strong>{member.displayName}</strong>
            {member.bot && <span className="members-type-badge bot"><Bot size={11} />{copy.bot}</span>}
            {member.owner && <span className="members-type-badge owner">{copy.owner}</span>}
            {member.whitelisted && <span className="members-type-badge whitelist"><ShieldCheck size={11} />{copy.whitelisted}</span>}
            {timedOut && <span className="members-type-badge timeout"><Clock3 size={11} />{copy.activeTimeout}</span>}
          </div>
          <div className="members-meta-row">
            <span className="members-username">@{member.username}</span>
            <button className={`members-id-copy${copiedId === member.id ? ' is-copied' : ''}`} type="button" onClick={() => onCopy(member.id)} title={`${copy.copyId}: ${member.id}`}>
              <code dir="ltr">{member.id}</code>{copiedId === member.id ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}<span className="sr-only">{copy.copyId}</span>
            </button>
          </div>
        </div>
        <div className="members-actions">
          <button type="button" className="members-action-button scan" onClick={toggleScan} disabled={scanBusy}>
            <Search size={13} aria-hidden="true" />
            {scanBusy ? copy.scanning : copy.scan}
          </button>
          {(canManageWhitelist || canManageTimeout || canKick) && (
            <details className="members-action-menu" ref={actionMenuRef}>
              <summary aria-disabled={busy} onClick={(event) => { if (busy) event.preventDefault(); }}>
                <MoreHorizontal size={15} aria-hidden="true" />
                <span>{copy.memberActions}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </summary>
              <div className="members-action-menu-list">
                {canManageWhitelist && (
                  <button type="button" className="members-menu-action whitelist" onClick={() => { closeActionMenu(); onToggleWhitelist(member); }} disabled={busy}>
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>{member.whitelisted ? copy.whitelistRemove : copy.whitelistAdd}</span>
                  </button>
                )}
                {canManageTimeout && (
                  <button type="button" className="members-menu-action timeout" onClick={() => { closeActionMenu(); onSelectAction(member, timedOut ? 'release' : 'timeout'); }} disabled={busy}>
                    {timedOut ? <X size={14} aria-hidden="true" /> : <Clock3 size={14} aria-hidden="true" />}
                    <span>{timedOut ? copy.release : copy.timeout}</span>
                  </button>
                )}
                {canKick && (
                  <>
                    {(canManageWhitelist || canManageTimeout) && <span className="members-menu-separator" role="separator" />}
                    <button type="button" className="members-menu-action kick" onClick={() => { closeActionMenu(); onSelectAction(member, 'kick'); }} disabled={busy}>
                      <UserRound size={14} aria-hidden="true" />
                      <span>{copy.kick}</span>
                    </button>
                  </>
                )}
              </div>
            </details>
          )}
        </div>
      </div>

      <div className="members-meta-strip">
        <span className="members-joined">
          <CalendarDays size={12} aria-hidden="true" />
          <span>{copy.joined}:</span>
          <time dateTime={member.joinedAt || undefined}>{displayDate(member.joinedAt, language, copy.joinedUnknown)}</time>
        </span>
      </div>

      <div className="members-roles">
        <span className="members-roles-label"><ShieldAlert size={13} aria-hidden="true" />{copy.role}</span>
        {member.roles.length ? (
          <div className="members-role-list">
            {member.roles.slice(0, rolesExpanded ? member.roles.length : 2).map((role) => (
              <button
                key={role.id}
                type="button"
                className={`members-role-chip${activeRoleId === role.id ? ' is-active-filter' : ''}`}
                style={role.color ? { '--role-color': `#${role.color.toString(16).padStart(6, '0')}` } : undefined}
                title={`${copy.role}: ${role.name}`}
                onClick={() => onFilterRole(role.id)}
              >
                {role.name}
              </button>
            ))}
            {member.roles.length > 2 && (
              <button
                type="button"
                className="members-role-more"
                aria-expanded={rolesExpanded}
                onClick={() => setRolesExpanded((expanded) => !expanded)}
              >
                {rolesExpanded ? copy.showFewerRoles : `${copy.showMoreRoles} +${member.roles.length - 2}`}
              </button>
            )}
          </div>
        ) : <span className="members-no-roles">{copy.noRoles}</span>}
        {member.roles.length > 0 && (
          <details className="members-role-ids">
            <summary>{copy.roleIds}</summary>
            <div className="members-role-id-list">
              {member.roles.map((role) => <div key={role.id}><span>{role.name}</span><code dir="ltr">{role.id}</code><button type="button" aria-label={`${copy.copyId}: ${role.name}`} onClick={() => onCopy(role.id)}><Copy size={12} /></button></div>)}
            </div>
          </details>
        )}
      </div>

      {(copiedId === member.id || member.roles.some((role) => role.id === copiedId)) && <p className="members-copy-feedback" role="status">{copy.copied}</p>}

      {scanOpen && (
        <div style={{ marginTop: '0.75rem', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)', fontSize: '0.82rem', display: 'grid', gap: '0.45rem' }}>
          {scanBusy && <span style={{ color: 'var(--muted)' }}>{copy.scanning}</span>}
          {scanError && <span style={{ color: '#ef4444' }}>{copy.scanFailed}</span>}
          {scanData && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', alignItems: 'center' }}>
              <span>
                <strong>{copy.scanRisk}:</strong>{' '}
                <span style={{ color: scanData.riskScore >= 70 ? '#ef4444' : scanData.riskScore >= 40 ? '#f59e0b' : '#22c55e', fontWeight: 700 }}>
                  {scanData.riskScore}/100 ({String(scanData.riskLevel || '').toUpperCase()})
                </span>
              </span>
              <span><strong>{copy.scanAge}:</strong> {scanData.accountAgeDays}{copy.scanDays}</span>
              <span>
                <strong>{copy.scanTracking}:</strong>{' '}
                {scanData.trusted ? copy.scanTrusted : scanData.tracking?.active ? `${copy.scanActive} (${scanData.tracking.score})` : copy.scanNone}
              </span>
              <span><strong>{copy.scanAlerts}:</strong> {scanData.warningOrCriticalCount} ({scanData.eventsCount})</span>
            </div>
          )}
        </div>
      )}

      {selected && (
        <form className="members-action-form" onSubmit={(event) => { event.preventDefault(); onSubmitAction(member, selected); }}>
          <div className="members-action-form-heading">
            <div><strong>{actionTitle} · {member.displayName}</strong><p>{copy.auditNote}</p></div>
            <button type="button" className="members-close-action" aria-label={copy.cancel} onClick={onCancelAction}><X size={16} /></button>
          </div>
          {selected === 'timeout' && <label><span>{copy.timeoutDuration}</span><select value={durationHours} onChange={(event) => setDurationHours(Number(event.target.value))}><option value={1}>1 {copy.durationHours}</option><option value={24}>24 {copy.durationHours}</option><option value={168}>7 × 24 {copy.durationHours}</option><option value={672}>28 × 24 {copy.durationHours}</option></select></label>}
          <label><span>{copy.actionReason}</span><textarea required minLength={3} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} rows={2} /></label>
          {actionError && <p className="members-action-error" role="alert">{actionError.partial ? copy.actionPartial : copy.actionFailed(actionError.code)}</p>}
          {actionState?.memberId === member.id && actionState.status === 'pending' && <p className="members-action-progress" role="status">{copy.actionBusy}</p>}
          <div className="members-action-form-buttons">
            <button type="button" className="tracking-reset-button" onClick={onCancelAction} disabled={busy}>{copy.cancel}</button>
            <button type="submit" className={`members-action-button ${selected === 'kick' ? 'kick' : 'timeout'}`} disabled={busy || reason.trim().length < 3}>
              {busy ? copy.actionBusy : selected === 'kick' ? copy.submitKick : selected === 'timeout' ? copy.submitTimeout : copy.submitRelease}
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

export default function GuildMembersPage({ t, language, guild, user, siteAdmin, onNavigate, onSwitchServer, onSignOut, authBusy, onLanguageToggle, onSessionExpired }) {
  const copy = pageCopy[language === 'ar' ? 'ar' : 'en'];
  const [type, setType] = useState('all');
  const [roleId, setRoleId] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearchInput = useDebouncedValue(searchInput, 350);
  const [limit, setLimit] = useState(25);
  const [pageCursors, setPageCursors] = useState([null]);
  const [result, setResult] = useState(null);
  const [availableRoles, setAvailableRoles] = useState([]);
  const [state, setState] = useState('loading');
  const [errorCode, setErrorCode] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [selectedAction, setSelectedAction] = useState(null);
  const [actionState, setActionState] = useState(null);
  const [reason, setReason] = useState('');
  const [durationHours, setDurationHours] = useState(24);
  const [copiedId, setCopiedId] = useState('');
  const [copyFailed, setCopyFailed] = useState(false);
  const handledExpiry = useRef(false);
  const resultRef = useRef(null);
  const pageRef = useRef(null);
  const cursor = pageCursors[pageCursors.length - 1] || null;

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      pageRef.current?.querySelectorAll('.members-action-menu[open]').forEach((menu) => {
        if (!menu.contains(event.target)) menu.open = false;
      });
    };
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const menu = pageRef.current?.querySelector('.members-action-menu[open]');
      if (!menu) return;
      menu.open = false;
      menu.querySelector('summary')?.focus();
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const hasResult = Boolean(resultRef.current);
    setState(hasResult ? 'refreshing' : 'loading');
    getGuildMembers(guild.id, { type, search, cursor, roleId: roleId || null, limit }, controller.signal).then((data) => {
      resultRef.current = data;
      setResult(data);
      setAvailableRoles(Array.isArray(data.availableRoles) ? data.availableRoles : []);
      setState('ready');
      setErrorCode('');
    }).catch((error) => {
      if (controller.signal.aborted) return;
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      if (['ACTION_PERMISSION_REQUIRED', 'GUILD_NOT_AVAILABLE', 'GUILD_ACCESS_DENIED'].includes(error.message)) {
        setState('denied');
        return;
      }
      setErrorCode(error.message || 'MEMBER_LIST_UNAVAILABLE');
      setState(hasResult ? 'stale-error' : 'error');
    });
    return () => controller.abort();
  }, [cursor, guild.id, limit, onSessionExpired, refreshToken, roleId, search, type]);

  useEffect(() => {
    const trimmed = debouncedSearchInput.trim();
    if (trimmed === search) return;
    setPageCursors([null]);
    resultRef.current = null;
    setResult(null);
    setErrorCode('');
    setSelectedAction(null);
    setActionState(null);
    setSearch(trimmed);
  }, [debouncedSearchInput, search]);

  const resetPagination = () => {
    setPageCursors([null]);
    resultRef.current = null;
    setResult(null);
    setErrorCode('');
    setSelectedAction(null);
    setActionState(null);
  };

  const onSearch = (event) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    resetPagination();
  };

  const onCopy = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(value);
      setCopyFailed(false);
      showRavenToast(copy.copied, 'success', 2400);
      window.setTimeout(() => setCopiedId(''), 2200);
    } catch {
      setCopyFailed(true);
      showRavenToast(copy.copyFailed, 'error');
    }
  };

  const onToggleWhitelist = async (member) => {
    const isRemoving = member.whitelisted === true;
    const message = isRemoving
      ? copy.confirmWhitelistRemove(member.displayName)
      : copy.confirmWhitelistAdd(member.displayName);
    if (!(await argusConfirm({ message, danger: isRemoving }))) return;
    setActionState({ memberId: member.id, status: 'pending' });
    setErrorCode('');
    try {
      await postGuildAction(guild.id, {
        action: isRemoving ? 'whitelist-remove' : 'whitelist-add',
        targetId: member.id,
        reason: isRemoving ? 'Removed from whitelist via Members page' : 'Added to whitelist via Members page'
      });
      setActionState({ memberId: member.id, status: 'success' });
      showRavenToast(isRemoving ? copy.whitelistRemoved : copy.whitelistAdded, 'success');
      setRefreshToken((value) => value + 1);
    } catch (error) {
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      showRavenToast(copy.actionFailed(error.message), 'error', 5000);
      setActionState({
        memberId: member.id,
        status: 'error',
        error: { code: error.message, partial: false }
      });
    }
  };

  const onSubmitAction = async (member, action) => {
    if (reason.trim().length < 3) return;
    const message = action === 'kick' ? copy.confirmKick(member.displayName)
      : action === 'timeout' ? copy.confirmTimeout(member.displayName)
        : copy.confirmRelease(member.displayName);
    if (!(await argusConfirm({ message, danger: action === 'kick' || action === 'timeout' }))) return;
    setActionState({ memberId: member.id, status: 'pending' });
    setErrorCode('');
    try {
      const bridgeAction = action === 'timeout' ? 'member-timeout'
        : action === 'release' ? 'member-release' : 'kick';
      await postGuildAction(guild.id, {
        action: bridgeAction,
        targetId: member.id,
        reason: reason.trim(),
        ...(action === 'timeout' ? { durationHours } : {})
      });
      setActionState({ memberId: member.id, status: 'success' });
      showRavenToast(copy.actionDone, 'success');
      setSelectedAction(null);
      setReason('');
      setPageCursors([null]);
      setRefreshToken((value) => value + 1);
    } catch (error) {
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      const partial = error.message === 'AUDIT_RECONCILIATION_REQUIRED';
      showRavenToast(partial ? copy.actionPartial : copy.actionFailed(error.message), 'error', 5000);
      setActionState({
        memberId: member.id,
        status: 'error',
        error: { code: error.message, partial }
      });
    }
  };

  const currentPage = pageCursors.length;
  const members = Array.isArray(result?.members) ? result.members : [];
  const showLoading = ['loading', 'refreshing'].includes(state);

  return (
    <div ref={pageRef} className={`dashboard-shell${language === 'ar' ? ' rtl' : ''}${mobileMenuOpen ? ' mobile-nav-open' : ''}`}>
      <AppSidebar t={t} guild={guild} user={user} siteAdmin={siteAdmin} selectedPage="members" mobileMenuOpen={mobileMenuOpen} onCloseMobileMenu={() => setMobileMenuOpen(false)} onNavigate={(path) => { setMobileMenuOpen(false); onNavigate(path); }} onSwitchServer={() => { setMobileMenuOpen(false); onSwitchServer(); }} onSignOut={onSignOut} authBusy={authBusy} />
      {mobileMenuOpen && <button type="button" className="mobile-nav-backdrop" aria-label={t.closeMenu} onClick={() => setMobileMenuOpen(false)} />}
      <div className="main-column">
        <header className="topbar">
          <button className="mobile-menu icon-button" type="button" aria-label={mobileMenuOpen ? t.closeMenu : t.menu} aria-expanded={mobileMenuOpen} aria-controls="dashboard-sidebar" onClick={() => setMobileMenuOpen((open) => !open)}><Menu size={20} /></button>
          <nav className="breadcrumbs" aria-label={t.breadcrumb}><span>{guild.name}</span><span className="breadcrumb-separator">/</span><strong>{copy.breadcrumb}</strong></nav>
          <div className="topbar-actions live-topbar-actions">
            <UserProfileBadge user={user} ariaLabel={t.account} onNavigate={onNavigate} />
            <div className="language-toggle" role="group" aria-label={t.language}><button type="button" aria-pressed={language === 'en'} onClick={() => onLanguageToggle('en')}>EN</button><button type="button" aria-pressed={language === 'ar'} onClick={() => onLanguageToggle('ar')}>عربي</button></div>
            <ThemeToggle language={language} />
            <button className="live-topbar-signout" type="button" onClick={onSignOut} disabled={authBusy} aria-label={authBusy ? t.signingOut : t.signOut}><LogOut size={15} aria-hidden="true" /></button>
          </div>
        </header>

        <main className="page-content live-members-page">
          <div className="page-heading">
            <div><div className="eyebrow"><span className="eyebrow-line" />ARGUS WORKSPACE</div><h1>{copy.breadcrumb}</h1><p>{guild.name} · {copy.subtitle}</p></div>
            <div className="heading-actions"><span className="connection-badge"><UsersRound size={14} aria-hidden="true" />{Number.isInteger(result?.totalMembers) ? result.totalMembers.toLocaleString(language === 'ar' ? 'ar' : 'en') : '—'}</span><button className="refresh-button members-refresh" type="button" onClick={() => setRefreshToken((value) => value + 1)} disabled={showLoading}><RefreshCw size={14} aria-hidden="true" /><span>{copy.refresh}</span></button></div>
          </div>

          <div className="members-toolbar panel smoked-glass-panel">
            <div className="members-toolbar-top">
              <div className="members-tabs" role="tablist" aria-label={copy.listLabel} data-active={type}>
                {['all', 'humans', 'bots'].map((value) => <button key={value} type="button" role="tab" aria-selected={type === value} className={type === value ? 'selected' : ''} onClick={() => { setType(value); resetPagination(); }}><span>{value === 'all' ? <UsersRound size={15} /> : value === 'bots' ? <Bot size={15} /> : <UserRound size={15} />}</span>{copy[value]}</button>)}
              </div>
              {(type !== 'all' || search || roleId) && (
                <button
                  type="button"
                  className="members-reset-filters"
                  onClick={() => { setType('all'); setRoleId(''); setSearchInput(''); setSearch(''); resetPagination(); }}
                >
                  <X size={13} aria-hidden="true" />
                  {copy.clearFilters}
                </button>
              )}
            </div>
            <form className="members-filters" onSubmit={onSearch}>
              <div className="members-search">
                <label className="sr-only" htmlFor="members-search-input">{copy.search}</label>
                <Search size={15} aria-hidden="true" />
                <input id="members-search-input" type="search" value={searchInput} maxLength={80} placeholder={copy.search} onChange={(event) => setSearchInput(event.target.value)} />
                {searchInput && (
                  <button
                    type="button"
                    className="members-search-clear"
                    aria-label={copy.clearSearch}
                    onClick={() => { setSearchInput(''); if (search) { setSearch(''); resetPagination(); } }}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
              <label><span className="sr-only">{copy.role}</span><select aria-label={copy.role} value={roleId} onChange={(event) => { setRoleId(event.target.value); resetPagination(); }}><option value="">{copy.anyRole}</option>{availableRoles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
              <label><span className="sr-only">{copy.limit}</span><select aria-label={copy.limit} value={limit} onChange={(event) => { setLimit(Number(event.target.value)); resetPagination(); }}>{PAGE_LIMITS.map((size) => <option key={size} value={size}>{size}</option>)}</select></label>
              <button type="submit" className="sr-only" tabIndex={-1} aria-hidden="true" />
            </form>
          </div>

          {state === 'loading' && <ContentSkeleton variant="list" label={copy.loading} />}
          {state === 'refreshing' && <p className="live-stale-state" role="status">{copy.loading}</p>}
          {['error', 'stale-error'].includes(state) && <div className="live-error-state" role="alert"><p>{copy.unavailable}{errorCode ? ` (${errorCode})` : ''}</p><button className="tracking-reset-button" type="button" onClick={() => setRefreshToken((value) => value + 1)}>{copy.retry}</button></div>}
          {state === 'denied' && <div className="tracking-empty panel" role="alert"><ShieldAlert size={21} aria-hidden="true" /><h2>{copy.denied}</h2><button className="tracking-reset-button" type="button" onClick={() => onNavigate('/guilds')}>{t.switchServer}</button></div>}
          {copyFailed && <p className="members-copy-feedback" role="alert">{copy.copyFailed}</p>}

          {['ready', 'refreshing', 'stale-error'].includes(state) && (
            <>
              {result?.searchLimited && <p className="members-search-note" role="status">{copy.searchLimit}</p>}
              <div className="members-list-heading"><div><h2>{copy.listLabel}</h2><p>{copy.showing(members.length, result?.totalMembers || 0)}</p></div><span className="live-event-count">{members.length}</span></div>
              {members.length === 0 ? (
                <div className="tracking-empty panel"><UsersRound size={21} aria-hidden="true" /><h2>{search || roleId ? copy.noMatches : copy.noMembers}</h2><p>{search || roleId ? copy.noMatches : copy.noMembersDescription}</p></div>
              ) : (
                <section className="members-list" aria-label={copy.listLabel}>
                  {members.map((member, index) => <MemberCard key={member.id} guildId={guild.id} index={index} member={member} actorId={user?.id} capabilities={result?.capabilities || {}} copy={copy} language={language} selectedAction={selectedAction} activeRoleId={roleId} onFilterRole={(clickedRoleId) => { setRoleId((current) => current === clickedRoleId ? '' : clickedRoleId); resetPagination(); }} onSelectAction={(item, action) => { setSelectedAction({ memberId: item.id, action }); setActionState(null); setReason(''); }} onToggleWhitelist={onToggleWhitelist} onCopy={onCopy} copiedId={copiedId} busy={actionState?.status === 'pending'} actionError={actionState?.memberId === member.id ? actionState.error : null} actionState={actionState} reason={reason} setReason={setReason} durationHours={durationHours} setDurationHours={setDurationHours} onSubmitAction={onSubmitAction} onCancelAction={() => { setSelectedAction(null); setActionState(null); setReason(''); }} />)}
                </section>
              )}
              {(currentPage > 1 || result?.hasMore) && <nav className="tracking-pagination" aria-label={copy.listLabel}><button type="button" className="tracking-reset-button" disabled={currentPage <= 1 || showLoading} onClick={() => { setPageCursors((values) => values.slice(0, -1)); setResult(null); }}><ChevronLeft size={14} aria-hidden="true" />{copy.previous}</button><span>{copy.page(currentPage)}</span><button type="button" className="tracking-reset-button" disabled={!result?.hasMore || !result.nextCursor || showLoading} onClick={() => { if (result.nextCursor) setPageCursors((values) => [...values, result.nextCursor]); setResult(null); }}>{copy.next}<ChevronRight size={14} aria-hidden="true" /></button></nav>}
            </>
          )}
          <footer className="members-footer">{copy.auditNote}</footer>
        </main>
      </div>
    </div>
  );
}

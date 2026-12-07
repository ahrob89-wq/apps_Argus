const EVENT_TYPE_LABELS = {
  'appeal_accepted': ['Appeal accepted', 'تم قبول الاستئناف'],
  'appeal_submitted': ['Appeal submitted', 'تم تقديم استئناف'],
  'appeals.review_channel_updated': ['Appeals review channel updated', 'تم تحديث قناة مراجعة الاستئنافات'],
  'antinuke.bot_review_decision': ['Bot review decision', 'قرار مراجعة بوت'],
  'antinuke.breach': ['Anti-Nuke breach', 'تجاوز حماية مكافحة التخريب'],
  'antinuke.config_changed': ['Anti-Nuke settings changed', 'تغيير إعدادات مكافحة التخريب'],
  'antinuke.dashboard_settings_updated': ['Anti-Nuke dashboard settings updated', 'تحديث إعدادات مكافحة التخريب من اللوحة'],
  'antinuke.dangerous_permission': ['Dangerous permission granted', 'منح صلاحية خطرة'],
  'antinuke.rogue_bot': ['Unauthorized bot detected', 'اكتشاف بوت غير مصرح به'],
  'antinuke.whitelist.added': ['Added to Anti-Nuke whitelist', 'إضافة إلى قائمة السماح لمكافحة التخريب'],
  'antinuke.whitelist.removed': ['Removed from Anti-Nuke whitelist', 'إزالة من قائمة السماح لمكافحة التخريب'],
  'antinuke.whitelist_changed': ['Whitelist changed', 'تغيير قائمة السماح'],
  'automod.rules_synced': ['AutoMod rules synced', 'مزامنة قواعد الإشراف التلقائي'],
  'backup.restore_completed': ['Backup restore completed', 'اكتملت استعادة النسخة الاحتياطية'],
  'configuration.channel_visibility_changed': ['Channel visibility changed', 'تغيير ظهور القناة'],
  'dashboard.access_policy_updated': ['Dashboard access policy updated', 'تم تحديث سياسة صلاحيات اللوحة'],
  'dashboard.settings_updated': ['Dashboard settings updated', 'تم تحديث إعدادات اللوحة'],
  'ai_guard.scam_detected': ['AI Shield blocked a scam', 'حجب الحماية الذكي رسالة احتيالية'],
  'link_policy.all_links_blocked': ['All-links policy blocked a link', 'تم حظر رابط عبر سياسة حظر جميع الروابط'],
  'link_policy.blacklisted_link_blocked': ['Blacklisted link blocked', 'تم حظر رابط من القائمة السوداء'],
  'links.malicious_url': ['Malicious link blocked', 'تم حظر رابط ضار'],
  'lockdown_partially_restored': ['Lockdown partially lifted', 'تم رفع الإغلاق جزئيًا'],
  'lockdown_started': ['Emergency lockdown started', 'بدأ الإغلاق الطارئ'],
  'member.kicked': ['Member kicked', 'طرد عضو'],
  'member.timeout_applied': ['Member timed out', 'تطبيق عزل مؤقت على عضو'],
  'member.timeout_removed': ['Member timeout removed', 'إزالة العزل المؤقت عن عضو'],
  'member.verification_completed': ['Member verification completed', 'اكتمل تحقق العضو'],
  'server_backup_created': ['Server backup created', 'إنشاء نسخة احتياطية للسيرفر'],
  'server_backup_deleted': ['Server backup deleted', 'حذف نسخة احتياطية للسيرفر'],
  'server_backup_restored': ['Server backup restored', 'استعادة نسخة احتياطية للسيرفر'],
  'server_setup_completed': ['Server setup completed', 'تم تجهيز السيرفر تلقائيًا'],
  'silent_tracking_started': ['Silent tracking started', 'بدء التتبع الصامت'],
  'silent_tracking_staff_approved': ['Silent tracking approved by staff', 'اعتماد التتبع الصامت من الإدارة'],
  'silent_tracking_staff_rejected': ['Silent tracking rejected by staff', 'رفض التتبع الصامت من الإدارة'],
  'staff_trust_granted': ['Staff trust granted', 'منح ثقة الإدارة'],
  'staff_trust_revoked': ['Staff trust revoked', 'سحب ثقة الإدارة'],
  'verification.panel_published': ['Verification panel published', 'تم نشر لوحة التحقق'],
  'verification.strict_role_policy_enabled': ['Strict role policy enabled', 'تم تفعيل سياسة الأدوار الصارمة'],
  'whitelist.added': ['Whitelist added', 'إضافة إلى قائمة السماح'],
  'whitelist.removed': ['Whitelist removed', 'إزالة من قائمة السماح'],
  'word_guard.blocked': ['Offensive message blocked', 'حظر رسالة مسيئة وتطبيق تايم آوت']
};

const TOKEN_TRANSLATIONS_AR = {
  access: 'صلاحيات',
  added: 'إضافة',
  all: 'جميع',
  antinuke: 'مكافحة التخريب',
  appeal: 'استئناف',
  appeals: 'الاستئنافات',
  applied: 'تطبيق',
  approved: 'اعتماد',
  backup: 'نسخة احتياطية',
  backups: 'النسخ الاحتياطية',
  blacklisted: 'القائمة السوداء',
  blocked: 'حظر',
  bot: 'بوت',
  breach: 'تجاوز',
  changed: 'تغيير',
  channel: 'قناة',
  completed: 'مكتمل',
  config: 'إعدادات',
  configuration: 'التكوين',
  created: 'إنشاء',
  dangerous: 'خطرة',
  dashboard: 'لوحة التحكم',
  decision: 'قرار',
  deleted: 'حذف',
  detected: 'اكتشاف',
  enabled: 'تفعيل',
  disabled: 'إيقاف',
  granted: 'منح',
  kicked: 'طرد',
  link: 'رابط',
  links: 'روابط',
  lockdown: 'إغلاق طارئ',
  malicious: 'ضار',
  member: 'عضو',
  panel: 'لوحة',
  partially: 'جزئيًا',
  permission: 'صلاحية',
  permissions: 'صلاحيات',
  policy: 'سياسة',
  published: 'نشر',
  rejected: 'رفض',
  removed: 'إزالة',
  restore: 'استعادة',
  restored: 'استعادة',
  review: 'مراجعة',
  revoked: 'سحب',
  rogue: 'غير مصرح',
  role: 'رتبة',
  rules: 'قواعد',
  scam: 'احتيال',
  server: 'السيرفر',
  settings: 'إعدادات',
  silent: 'صامت',
  staff: 'الإدارة',
  started: 'بدء',
  strict: 'صارمة',
  submitted: 'تقديم',
  synced: 'مزامنة',
  timeout: 'عزل مؤقت',
  tracking: 'التتبع',
  trust: 'ثقة',
  updated: 'تحديث',
  url: 'رابط',
  verification: 'التحقق',
  visibility: 'الظهور',
  whitelist: 'قائمة السماح'
};

export function localizeEventType(rawType, language, fallback = '') {
  const normalized = typeof rawType === 'string' ? rawType.trim() : '';
  if (!normalized) return fallback;

  const isAr = language === 'ar';
  const exact = EVENT_TYPE_LABELS[normalized];
  if (exact) return exact[isAr ? 1 : 0];

  const tokens = normalized.split(/[._-]+/).filter(Boolean);
  if (!isAr) return tokens.join(' ') || fallback;

  const translatedTokens = tokens.map((token) => TOKEN_TRANSLATIONS_AR[token.toLowerCase()] || token);
  return translatedTokens.join(' ') || fallback;
}

const SUMMARY_RULES_AR = [
  [/^Argus dashboard access policy updated\.?$/i, 'تم تحديث سياسة صلاحيات لوحة تحكم Argus'],
  [/^Argus dashboard settings updated by (.+)$/i, 'تم تحديث إعدادات لوحة تحكم Argus بواسطة $1'],
  [/^Dashboard settings updated by (.+)$/i, 'تم تحديث إعدادات لوحة التحكم بواسطة $1'],
  [/^Server backup deleted from dashboard by owner (.+)$/i, 'تم حذف نسخة احتياطية للسيرفر من لوحة التحكم بواسطة المالك $1'],
  [/^Server backup deleted from dashboard by (.+)$/i, 'تم حذف نسخة احتياطية للسيرفر من لوحة التحكم بواسطة $1'],
  [/^Server backup created from dashboard by (.+)$/i, 'تم إنشاء نسخة احتياطية للسيرفر من لوحة التحكم بواسطة $1'],
  [/^Server backup restored from dashboard by (.+)$/i, 'تمت استعادة نسخة احتياطية للسيرفر من لوحة التحكم بواسطة $1'],
  [/^Argus server setup executed from dashboard by (.+)$/i, 'تم تنفيذ تجهيز السيرفر التلقائي من لوحة التحكم بواسطة $1'],
  [/^Member (.+?) added to Argus whitelist by (.+)$/i, 'تمت إضافة العضو $1 إلى قائمة السماح في Argus بواسطة $2'],
  [/^Member (.+?) removed from Argus whitelist by (.+)$/i, 'تمت إزالة العضو $1 من قائمة السماح في Argus بواسطة $2'],
  [/^Role (.+?) added to Argus whitelist by (.+)$/i, 'تمت إضافة الرتبة $1 إلى قائمة السماح في Argus بواسطة $2'],
  [/^Role (.+?) removed from Argus whitelist by (.+)$/i, 'تمت إزالة الرتبة $1 من قائمة السماح في Argus بواسطة $2'],
  [/^Member (.+?) kicked from dashboard by (.+)$/i, 'تم طرد العضو $1 من لوحة التحكم بواسطة $2'],
  [/^Member (.+?) kicked by (.+)$/i, 'تم طرد العضو $1 بواسطة $2'],
  [/^Timeout applied to (.+?) by (.+)$/i, 'تم تطبيق العزل المؤقت على $1 بواسطة $2'],
  [/^Timeout removed from (.+?) by (.+)$/i, 'تمت إزالة العزل المؤقت عن $1 بواسطة $2'],
  [/^Anti-Nuke settings updated from dashboard by (.+)$/i, 'تم تحديث إعدادات مكافحة التخريب من لوحة التحكم بواسطة $1'],
  [/^Link security settings updated from dashboard by (.+)$/i, 'تم تحديث إعدادات أمان الروابط من لوحة التحكم بواسطة $1'],
  [/^Silent tracking started for (.+?) by (.+)$/i, 'تم بدء التتبع الصامت للعضو $1 بواسطة $2'],
  [/^Silent tracking started for (.+)$/i, 'تم بدء التتبع الصامت للعضو $1'],
  [/^Emergency lockdown started(?: by (.+))?$/i, (_, actor) => actor ? `بدأ الإغلاق الطارئ للسيرفر بواسطة ${actor}` : 'بدأ الإغلاق الطارئ للسيرفر'],
  [/^Lockdown partially (?:lifted|restored)(?: by (.+))?$/i, (_, actor) => actor ? `تم رفع الإغلاق الطارئ جزئيًا بواسطة ${actor}` : 'تم رفع الإغلاق الطارئ جزئيًا']
];

export function localizeEventSummary(summary, language, fallback = '') {
  const text = typeof summary === 'string' ? summary.trim() : '';
  if (!text) return fallback;
  if (language !== 'ar') return text;

  for (const [pattern, replacement] of SUMMARY_RULES_AR) {
    if (pattern.test(text)) {
      return text.replace(pattern, replacement);
    }
  }

  let result = text;
  const phraseFallbacks = [
    [/\bfrom dashboard by owner\b/gi, 'من لوحة التحكم بواسطة المالك'],
    [/\bfrom dashboard by\b/gi, 'من لوحة التحكم بواسطة'],
    [/\badded to Argus whitelist by\b/gi, 'تمت إضافته إلى قائمة السماح في Argus بواسطة'],
    [/\bremoved from Argus whitelist by\b/gi, 'تمت إزالته من قائمة السماح في Argus بواسطة'],
    [/\bupdated by\b/gi, 'تم تحديثه بواسطة'],
    [/\bdeleted by\b/gi, 'تم حذفه بواسطة'],
    [/\bcreated by\b/gi, 'تم إنشاؤه بواسطة'],
    [/\brestored by\b/gi, 'تمت استعادته بواسطة'],
    [/^Member\s+/i, 'العضو '],
    [/^Role\s+/i, 'الرتبة '],
    [/^Server backup\s+/i, 'نسخة السيرفر الاحتياطية '],
    [/^Argus dashboard\s+/i, 'لوحة تحكم Argus ']
  ];

  for (const [pattern, replacement] of phraseFallbacks) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

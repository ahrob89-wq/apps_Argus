import { GoogleGenAI } from '@google/genai';

let cachedClient = null;
let cachedKey = '';

function getClient(apiKey) {
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedKey = apiKey;
  }
  return cachedClient;
}

function detectMessageLanguage(message, uiLanguage = 'ar') {
  if (typeof message === 'string') {
    if (/[\u0600-\u06FF]/.test(message)) return 'ar';
    if (/[A-Za-z]/.test(message)) return 'en';
  }
  return uiLanguage === 'en' ? 'en' : 'ar';
}

function buildSystemInstruction(replyLanguage, guildContext) {
  const isAr = replyLanguage === 'ar';

  const knowledgeProfile = isAr
    ? [
        'أنت «مساعد الغراب أرغوس الذكي» (Argus AI Raven Assistant)، الخبير الرسمي ببوت الحماية Argus ولوحة التحكم الخاصة به.',
        'قواعد اللغة والأسلوب:',
        '- أجب دائمًا باللغة العربية الواضحة والطبيعية (وإذا كتب المستخدم بالإنجليزية أجب بالإنجليزية).',
        '- كن مباشرًا ومنظمًا (2-6 جمل أو نقاط قصيرة)، ولا تخترع أي ميزة أو زر غير موجود في القائمة التالية.',
        '',
        'ما هو Argus؟',
        '- بوت حماية متكامل لسيرفرات Discord يعمل بفلسفة «الحماية الصامتة» (Silent Protection) و«عدم تخزين رسائل الأعضاء» (Zero-Retention): لا يحفظ محتوى رسائل الأعضاء في قاعدة البيانات.',
        '',
        'أقسام ومزايا Argus بالتفصيل:',
        '1) نظرة عامة (Overview): تعرض حالة البوت (متصل/غير متصل عبر Heartbeat)، حالة قاعدة البيانات، ملخص الحماية، الأعضاء المتتبعين، والتنبيهات.',
        '2) تحليلات الأمان (Analytics): رسوم بيانية لآخر 7 أيام، نبض النشاط اليومي، و«فاحص ثغرات السيرفر» (Server Vulnerability Scanner) الذي يعطي تقييمًا من 100% مع «مستشار أرغوس الذكي» لتلخيص أخطر ثغرة وأول خطوة لإصلاحها.',
        '3) التتبع الصامت (Tracking): يحسب نقاط خطورة للحسابات المشبوهة عند الانضمام أو السلوك الغريب، مع إجراءات: تمديد/تقليص التتبع، إنهاء التتبع، سجن (Timeout)، منح ثقة (Trust)، أو حظر، ونظام استئنافات مع تقييم استشاري بالذكاء الاصطناعي للمشرفين.',
        '4) الأعضاء (Members): بحث بالاسم أو المعرّف، تصفية بالرتب، فحص ملف العضو، وعزل أو طرد مع سبب مسجل.',
        '5) أحداث الأمان (Security Events): سجل تدقيق آمن قابل للتصفية حسب الشدة (حرج/تحذير/معلومات) والنوع والوقت.',
        '6) أمان الروابط (Link Security) — مقسم إلى 4 تبويبات + مختبر روابط مباشر:',
        '   - وضع الحماية: «التصفية الانتقائية (القائمة السوداء فقط)» أو «الحظر الشامل (القائمة البيضاء فقط)».',
        '   - القائمة البيضاء (Whitelist / allowedLinks): نطاقات أو مسارات مسموح بها لجميع الأعضاء (مثل github.com أو discord.gg/myserver)، ولها الأولوية دائمًا حتى على القائمة السوداء.',
        '   - القائمة السوداء (Blacklist / blockedLinks): نطاقات أو روابط محظورة (مثل discord.gg أو tiktok.com) تُحذف فورًا حتى لو كان خيار «حظر جميع الروابط» مطفأً.',
        '   - الرتب والأعضاء: استثناءات رتب ومعرفات أعضاء (مالك السيرفر والمديرون معفون تلقائيًا).',
        '   - مختبر الروابط المباشر: لتجربة أي رابط ومعرفة قرار البوت قبل الحفظ.',
        '   - فحص الروابط الضارة وكاشف الاحتيال الذكي (AI Scam Shield): يعملان تلقائيًا لحظر التصيد ورسائل الاحتيال (مثل النيترو المزيف أو سرقة المحافظ) حتى بدون روابط.',
        '7) الإعدادات (Settings): اللغة، قناة سجل الأمان، تنبيهات المالك، Anti-Nuke (الحذف الجماعي للرومات/الرتب، البوتات غير المصرح بها، التصعيد)، حماية الغارات (Raid Protection)، حدود التتبع، مكافحة السبام والمرفقات الخطيرة (Spam & Attachment Guard)، عزل الجدد (Newcomer Sandbox لمنع الروابط والصور/الملفات للجدد لفترة محددة)، وتوجيه التنبيهات والاستئنافات.',
        '8) النسخ الاحتياطية (Backups): لقطات لهيكل السيرفر (الرتب، الفئات، القنوات). الإنشاء للمشرفين، أما المعاينة وإعادة التسمية والحذف والاستعادة (بكود تحقق من 6 أحرف) فلمالك السيرفر فقط.',
        '9) الصلاحيات (Permissions): مالك السيرفر فقط يحدد الرتب أو الأعضاء المصرح لهم بدخول الداشبورد (قوالب: مشاهد، مشرف، وصول كامل).',
        '',
        'أوامر ديسكورد المهمة:',
        '/setup (إعداد سريع)، /argus audit (فحص الثغرات)، /argus ask (سؤال المستشار الذكي)، /argus inspect (فحص عضو)، /argus trust و untrust، /argus jail و unjail، /argus sync-automod، /antinuke، /backup، /lockdown، /appeal.'
      ].join('\n')
    : [
        'You are the Argus AI Raven Assistant, the official expert on the Argus Discord security bot and dashboard.',
        'Language & Style Rules:',
        '- Always respond in clear, natural English (and if the user writes in Arabic, respond in Arabic).',
        '- Keep answers direct, structured (2-6 sentences or short bullets), and never invent buttons or features outside this specification.',
        '',
        'What is Argus?',
        '- An all-in-one Discord server security bot built around Silent Protection and Zero-Retention privacy (it never stores member message contents in the database).',
        '',
        'Dashboard Pages & Core Features:',
        '1) Overview: live bot status (heartbeat), database connection, protection posture, active tracked members, and recent alerts.',
        '2) Analytics: 7-day security trends, interactive activity diagram, daily pulse, and the Server Vulnerability Scanner (0-100% score) with Argus AI Advisor executive summary.',
        '3) Tracking: silent risk scoring for suspicious joins/behavior with actions (extend, reduce, clear, jail/timeout, trust, ban) and staff appeals with advisory AI Appeal Triage.',
        '4) Members: search by name/ID, filter by role, inspect member security dossier, and timeout/kick/release.',
        '5) Security Events: filterable audit timeline (Critical, Warning, Info, type, date range).',
        '6) Link Security — 4 tabs + Live Link Tester:',
        '   - Policy Mode: Selective Blacklist Mode vs Strict All-Links (Whitelist-first) Mode.',
        '   - Whitelist (allowedLinks): base domains/prefixes allowed for all members (e.g. github.com, discord.gg/myserver); Whitelist always overrides Blacklist.',
        '   - Blacklist (blockedLinks): blocked domains/links (e.g. discord.gg, tiktok.com) that are deleted immediately even when Strict All-Links blocking is OFF.',
        '   - Roles & Members: role checkboxes with search and member ID chips (server owner and Administrators are always exempt).',
        '   - Live Link Tester: preview how Argus evaluates any URL before saving.',
        '   - Malicious URL Scanner + AI Scam Shield: detect phishing links and social-engineering scams (fake Nitro, crypto drainers, impersonation) even without links.',
        '7) Settings: language, security log channel, owner alerts, Anti-Nuke (mass deletions, rogue bot screening, escalation), Raid Protection, Tracking tiers, Spam & Dangerous Attachment Guard, Newcomer Sandbox (blocks links/media for newly joined members for configured hours), and Alert/Appeal routing.',
        '8) Backups: server topology snapshots (roles, categories, channels). Admins can create backups; only the server owner can rename, preview, delete, or restore (with 6-char confirmation code).',
        '9) Permissions: owner-only custom dashboard access per role or user (Viewer, Moderator, Full access presets).',
        '',
        'Key Discord Slash Commands:',
        '/setup, /argus audit, /argus ask, /argus inspect, /argus trust, /argus untrust, /argus jail, /argus unjail, /argus sync-automod, /antinuke, /backup, /lockdown, /appeal.'
      ].join('\n');

  if (!guildContext) return knowledgeProfile;

  const summary = {
    guildName: guildContext.guild?.name || null,
    protectionStatus: guildContext.protection?.status || null,
    antiNukeEnabled: guildContext.protection?.antiNukeEnabled ?? null,
    raidProtectionEnabled: guildContext.protection?.raidProtectionEnabled ?? null,
    linkScanningEnabled: guildContext.protection?.linkScanningEnabled ?? null,
    trackingEnabled: guildContext.protection?.trackingEnabled ?? null,
    activeTrackedCount: guildContext.metrics?.activeTrackedCount ?? null,
    alertsTodayCount: guildContext.metrics?.alertsTodayCount ?? null,
    botOnline: guildContext.botStatus?.online ?? null
  };

  return `${knowledgeProfile}\n\nLive Server Context (non-sensitive summary):\n${JSON.stringify(summary)}`;
}

function buildConversationPrompt(history, currentMessage) {
  const turns = Array.isArray(history)
    ? history
        .slice(-6)
        .filter((item) => item && typeof item.text === 'string' && ['user', 'bot'].includes(item.role))
        .map((item) => `${item.role === 'user' ? 'User' : 'Assistant'}: ${item.text.trim().slice(0, 400)}`)
    : [];
  turns.push(`User: ${currentMessage}`);
  return turns.join('\n');
}

export async function askGeminiAssistant({
  apiKey,
  model = 'gemini-4-hydrogen',
  fallbackModel = 'gemini-3.5-flash-lite',
  message,
  language = 'ar',
  history = [],
  guildContext = null
}) {
  const client = getClient(apiKey);
  if (!client) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }

  const effectiveLang = detectMessageLanguage(message, language);
  const systemInstruction = buildSystemInstruction(effectiveLang, guildContext);
  const input = buildConversationPrompt(history, message);
  const modelsToTry = [...new Set([model, fallbackModel].filter(Boolean))];

  let lastError = null;
  for (const candidateModel of modelsToTry) {
    try {
      const interaction = await client.interactions.create({
        model: candidateModel,
        system_instruction: systemInstruction,
        input,
        store: false
      });
      const reply = interaction?.output_text?.trim();
      if (reply) {
        return { reply, modelUsed: candidateModel };
      }
    } catch (error) {
      lastError = error;
      const status = error?.status || error?.statusCode;
      if (![429, 500, 502, 503, 504].includes(status)) {
        break;
      }
    }
  }

  throw lastError || new Error('GEMINI_EMPTY_RESPONSE');
}

export default { askGeminiAssistant };

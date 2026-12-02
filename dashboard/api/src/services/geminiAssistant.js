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

function buildSystemInstruction(language, guildContext) {
  const isAr = language === 'ar';
  const base = isAr
    ? [
        'أنت «مساعد الغراب أرغوس» (Argus Raven Assistant)، مساعد أمان ذكي مخصص للوحة تحكم بوت الحماية Argus على Discord.',
        'أجب باللغة العربية بأسلوب واضح ومختصر وعملي.',
        'مزايا Argus الأساسية:',
        '- مكافحة التخريب (Anti-Nuke): حماية من الحذف الجماعي للقنوات/الرتب، الطرد الجماعي، ومنح الصلاحيات الخطيرة، وعزل البوتات غير المصرح بها.',
        '- حماية الغارات (Raid Protection): رصد موجات الانضمام المفاجئة وتفعيل وضع الغارة.',
        '- أمان الروابط (Link Security): يتضمن وضع الحظر الشامل، والقائمة البيضاء (Whitelist) التي لها الأولوية دائمًا، والقائمة السوداء (Blacklist) التي تعمل تلقائيًا حتى عند إيقاف الحظر الشامل، واستثناءات الرتب والأعضاء، ومختبر الروابط المباشر.',
        '- عزل الجدد (Newcomer Sandbox): منع الأعضاء الجدد من إرسال الروابط أو الصور/الملفات خلال المدة المحددة.',
        '- مكافحة السبام والمرفقات الخطيرة (Spam & Attachment Guard).',
        '- تتبع الأعضاء (Tracking) وتحليلات الأمان وفاحص الثغرات (Security Audit) والنسخ الاحتياطي (Backups) والصلاحيات (Permissions).',
        'قواعد مهمة: لا تخترع صلاحيات أو أزرار غير موجودة. استعادة أو حذف النسخ الاحتياطية وتعديل الصلاحيات المخصصة متاحان لمالك السيرفر فقط. حافظ على إجاباتك مركزة في 2-5 جمل أو نقاط قصيرة.'
      ].join('\n')
    : [
        'You are the Argus Raven Assistant, an intelligent security assistant for the Argus Discord security bot dashboard.',
        'Respond in clear, concise, practical English.',
        'Core Argus capabilities:',
        '- Anti-Nuke: protects against mass channel/role deletions, mass kicks/bans, dangerous permission escalations, and unauthorized bots.',
        '- Raid Protection: detects sudden join spikes and activates raid defense.',
        '- Link Security: includes strict all-links blocking, an override Whitelist (allowedLinks), an always-active Blacklist (blockedLinks, active even when strict blocking is off), role/member exceptions, and a Live Link Tester.',
        '- Newcomer Sandbox: restricts newly joined members from posting links or media for a configured probation window.',
        '- Spam & Attachment Guard, Member Tracking, Security Analytics & Vulnerability Scanner, Server Backups, and Dashboard Permissions.',
        'Rules: Never invent features or buttons. Restoring/deleting backups and editing custom dashboard permissions are restricted to the server owner. Keep answers focused (2-5 sentences or short bullets).'
      ].join('\n');

  if (!guildContext) return base;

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

  return `${base}\n\nCurrent server context (non-sensitive summary):\n${JSON.stringify(summary)}`;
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

  const systemInstruction = buildSystemInstruction(language, guildContext);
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

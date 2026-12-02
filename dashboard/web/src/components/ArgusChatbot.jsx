import { useEffect, useRef, useState } from 'react';
import { MessageSquare, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import ArgusMark from './ArgusMark.jsx';
import { sendAssistantChat } from '../lib/api.js';

const CHAT_COPY = {
  en: {
    title: 'Argus AI Assistant',
    subtitle: 'Powered by Gemini · Security & dashboard',
    openLabel: 'Open Argus chatbot',
    closeLabel: 'Close chatbot',
    resetLabel: 'Reset chat',
    placeholder: 'Ask about security, link rules, backups, anti-nuke…',
    sendLabel: 'Send',
    thinking: 'Thinking',
    thinkingSlow: 'Sorry, the reply is taking a bit longer than usual. Please keep the chat open…',
    welcome: 'Hello! I am the Argus AI Raven Assistant. Ask me anything about server protection, link whitelist/blacklist, newcomer sandbox, backups, permissions, or your server status.',
    fallback: "I'm not sure about that — try asking about Anti-Nuke, Link Security, Newcomer Sandbox, Tracking, Backups, or Slash Commands.",
    quickQuestions: [
      'What is Argus?',
      'How do whitelist & blacklist links work?',
      'How does Newcomer Sandbox work?',
      'How do backups work?',
      'Is my server protection active?'
    ]
  },
  ar: {
    title: 'مساعد أرغوس الذكي',
    subtitle: 'مدعوم بـ Gemini · الحماية ولوحة التحكم',
    openLabel: 'فتح شات بوت أرغوس',
    closeLabel: 'إغلاق المحادثة',
    resetLabel: 'مسح المحادثة',
    placeholder: 'اسأل عن الحماية، أمان الروابط، النسخ، الصلاحيات…',
    sendLabel: 'إرسال',
    thinking: 'جارٍ التفكير',
    thinkingSlow: 'نعتذر، الرد سيتأخر قليلاً، يرجى عدم إغلاق المحادثة…',
    welcome: 'مرحباً بك! أنا مساعد الغراب أرغوس الذكي. اسألني عن حماية السيرفر، القائمة البيضاء والسوداء للروابط، عزل الجدد، النسخ الاحتياطية، الصلاحيات، أو حالة سيرفرك.',
    fallback: 'لم أفهم السؤال تماماً — يمكنك سؤالي عن مكافحة التخريب، أمان الروابط، عزل الجدد، التتبع، النسخ الاحتياطية، أو أوامر البوت.',
    quickQuestions: [
      'ما هو بوت أرغوس وما ميزاته؟',
      'كيف تعمل القائمة البيضاء والسوداء؟',
      'كيف يعمل عزل الجدد؟',
      'كيف تعمل النسخ الاحتياطية؟',
      'هل حماية سيرفري مفعّلة؟'
    ]
  }
};

const KNOWLEDGE_BASE = [
  {
    patterns: ['مرحبا', 'اهلا', 'السلام', 'هلا', 'hello', 'hi', 'hey'],
    ar: 'أهلاً بك! أنا مساعد أرغوس الذكي. اسألني عن أي ميزة في البوت أو لوحة التحكم وسأساعدك فوراً.',
    en: 'Hello! I am the Argus AI Assistant. Ask me about any bot feature or dashboard page and I will help right away.'
  },
  {
    patterns: ['ما هو', 'ميزاته', 'ميزات', 'what is argus', 'features', 'about argus', 'قدرات'],
    ar: 'Argus هو بوت حماية متكامل لـ Discord يعمل بفلسفة الحماية الصامتة وعدم تخزين رسائل الأعضاء. يشمل: مكافحة التخريب (Anti-Nuke)، حماية الغارات، أمان الروابط (حظر شامل + قائمة بيضاء + قائمة سوداء + مختبر روابط)، عزل الجدد، مكافحة السبام والاحتيال بالذكاء الاصطناعي، التتبع الصامت، فاحص الثغرات، والنسخ الاحتياطية.',
    en: 'Argus is an all-in-one Discord security bot built around Silent Protection and Zero-Retention privacy. It includes Anti-Nuke, Raid Defense, Link Security (Strict mode, Whitelist, Blacklist, Live Link Tester), Newcomer Sandbox, AI Scam Shield, Silent Tracking, Vulnerability Scanner, and Server Backups.'
  },
  {
    patterns: ['whitelist', 'blacklist', 'link', 'links', 'رابط', 'روابط', 'بيضاء', 'سوداء', 'وايت', 'بلاك'],
    ar: 'في صفحة «أمان الروابط» 4 تبويبات ومختبر روابط مباشر:\n• وضع الحماية: اختيار التصفية الانتقائية أو الحظر الشامل.\n• القائمة البيضاء: نطاقات/روابط مسموحة دائماً وتتغلب على القائمة السوداء.\n• القائمة السوداء: تحذف الروابط المدرجة فوراً حتى لو كان الحظر الشامل مطفأً.\n• الرتب والأعضاء: استثناءات مخصصة (والمالك والمديرون معفون تلقائياً).',
    en: 'Link Security has 4 tabs plus a Live Link Tester:\n• Policy Mode: switch between Selective Blacklist mode and Strict All-Links mode.\n• Whitelist: always-allowed domains/URLs (takes priority over Blacklist).\n• Blacklist: deletes matching links immediately even when all-links blocking is OFF.\n• Roles & Members: custom exceptions (owner and Administrators are always exempt).'
  },
  {
    patterns: ['newcomer', 'sandbox', 'جدد', 'جديد', 'عزل الجدد', 'وسائط', 'صور'],
    ar: 'ميزة «عزل الجدد» (Newcomer Sandbox) في الإعدادات تمنع الأعضاء الجدد من إرسال الروابط أو الصور والملفات خلال المدة التي تحددها (من 1 إلى 720 ساعة) حتى تنتهي فترة الاختبار.',
    en: 'Newcomer Sandbox (in Settings) restricts newly joined members from posting links or images/files during a configurable probation window (1 to 720 hours).'
  },
  {
    patterns: ['scam', 'ai', 'gemini', 'ذكاء', 'احتيال', 'تصيد', 'نصب', 'ask'],
    ar: 'يستخدم Argus الذكاء الاصطناعي في 4 نقاط: كاشف الاحتيال الذكي (AI Scam Shield) لحذف رسائل النيترو المزيفة والتصيد بدون روابط، ومستشار فاحص الثغرات، وتقييم الاستئنافات للمشرفين، وأمر /argus ask داخل Discord بالإضافة إلى هذا المساعد.',
    en: 'Argus uses Gemini AI in 4 places: AI Scam Shield (catches fake Nitro/phishing lures even without URLs), Smart Audit Advisor in Vulnerability Scanner, advisory AI Appeal Triage for staff, and /argus ask in Discord plus this assistant.'
  },
  {
    patterns: ['anti-nuke', 'antinuke', 'nuke', 'تخريب', 'مكافحة التخريب', 'قفل', 'lockdown', 'حذف جماعي'],
    ar: 'نظام مكافحة التخريب (Anti-Nuke) يراقب الحذف الجماعي للقنوات والرتب، الطرد أو الحظر الجماعي، منح الصلاحيات الخطيرة، ويعزل البوتات الجديدة غير المصرح بها للمراجعة، مع دعم الإغلاق الطارئ (/lockdown).',
    en: 'Anti-Nuke guards against mass channel/role deletions, mass bans/kicks, dangerous permission escalations, and unauthorized bots, alongside emergency /lockdown.'
  },
  {
    patterns: ['raid', 'غارة', 'غارات', 'انضمام'],
    ar: 'حماية الغارات (Raid Protection) تراقب موجات الانضمام المفاجئة ونسبة الحسابات المشبوهة وتفعّل إجراءات الاحتواء تلقائياً حسب الحدود المضبوطة في الإعدادات.',
    en: 'Raid Protection watches for sudden join spikes and suspicious account ratios, activating defense automatically based on your configured thresholds in Settings.'
  },
  {
    patterns: ['spam', 'attachment', 'سبام', 'مرفق', 'مرفقات', 'ملفات خطرة'],
    ar: 'درع السبام والمرفقات يحذف المرفقات التنفيذية الخطيرة (.exe, .bat, .apk وغيرها) ويرصد تكرار نفس الرسالة عبر عدة قنوات خلال ثوانٍ لاتخاذ إجراء تلقائي.',
    en: 'Spam & Attachment Guard blocks dangerous executable/script uploads (.exe, .bat, .apk, etc.) and detects cross-channel duplicate spam blasts.'
  },
  {
    patterns: ['backup', 'backups', 'نسخ', 'نسخة', 'احتياطي', 'استعادة', 'restore'],
    ar: 'في صفحة النسخ الاحتياطية (Backups) ينشئ المشرفون لقطات لهيكل السيرفر (الرتب، الفئات، القنوات). أما المعاينة وإعادة التسمية والحذف والاستعادة (عبر رمز تحقق من 6 أحرف) فمتاحة لمالك السيرفر فقط.',
    en: 'In Backups, admins can create server structure snapshots (roles, categories, channels). Renaming, previewing, deleting, or restoring (via a 6-character confirmation code) is strictly owner-only.'
  },
  {
    patterns: ['permission', 'permissions', 'access', 'صلاحية', 'صلاحيات', 'وصول', 'دخول', 'رتبة'],
    ar: 'في صفحة الصلاحيات (Permissions) يفعّل مالك السيرفر الوصول المخصص للرتب أو الأعضاء عبر قوالب جاهزة (مشاهد فقط، مشرف، كامل الصلاحيات).',
    en: 'In Dashboard Permissions, the server owner can enable custom dashboard access for specific roles or members using presets (Viewer, Moderator, Full access).'
  },
  {
    patterns: ['member', 'members', 'kick', 'timeout', 'عضو', 'أعضاء', 'اعضاء', 'طرد', 'أطرد', 'اطرد', 'أعزل', 'اعزل', 'تايم اوت'],
    ar: 'في صفحة الأعضاء (Members) يمكنك البحث بالاسم أو المعرّف، التصفية بالرتبة، وتنفيذ العزل المؤقت (Timeout) أو الطرد (Kick) مع تسجيل السبب في سجل الأمان.',
    en: 'In Members, you can search by name or ID, filter by role, and apply Discord timeouts or kicks with an audit reason.'
  },
  {
    patterns: ['tracking', 'track', 'score', 'jail', 'تتبع', 'نقاط', 'سجن', 'استئناف', 'appeal'],
    ar: 'صفحة التتبع (Tracking) تعرض الأعضاء تحت المراقبة الصامتة مع نقاط الخطورة والمدة المتبقية، وتتيح التمديد أو الإنهاء أو السجن أو الحظر، مع مراجعة الاستئنافات.',
    en: 'The Tracking page lists members under silent monitoring with risk scores and expiry timers, allowing you to extend, clear, jail, or ban, alongside appeal reviews.'
  },
  {
    patterns: ['audit', 'scanner', 'ثغرة', 'ثغرات', 'فحص', 'تحليلات', 'احداث', 'أحداث', 'سجل', 'analytics', 'events'],
    ar: 'صفحة تحليلات الأمان تعرض اتجاهات آخر 7 أيام و«فاحص ثغرات السيرفر» التفاعلي مع التقييم من 100% ومستشار أرغوس الذكي، بينما تعرض «أحداث الأمان» السجل الكامل مع التصفية.',
    en: 'Analytics shows 7-day trends and the interactive Server Vulnerability Scanner (0-100% score + AI Advisor), while Security Events provides the filterable audit timeline.'
  },
  {
    patterns: ['command', 'commands', 'slash', 'اوامر', 'أوامر', 'setup'],
    ar: 'أبرز أوامر Discord: /setup للإعداد، /argus audit لفحص الثغرات، /argus ask لسؤال الذكاء الاصطناعي، /argus inspect لفحص عضو، /argus trust و jail، /backup، و /lockdown.',
    en: 'Key Discord commands: /setup, /argus audit, /argus ask, /argus inspect, /argus trust, /argus jail, /backup, and /lockdown.'
  },
  {
    patterns: ['bot', 'online', 'offline', 'argus', 'أرغوس', 'ارغوس', 'بوت', 'متصل', 'متوقف', 'حالة'],
    ar: 'لمعرفة حالة السيرفر والحماية الحالية افتح صفحة «نظرة عامة» (Overview). إذا ظهر البوت غير متصل أو غير معروف، تأكد من وجوده في السيرفر وصلاحياته ثم أعد تحديث الصفحة.',
    en: 'Check your live protection status on the Overview page. If the bot appears offline or unknown, verify it is still in your server with required permissions and refresh.'
  },
  {
    patterns: ['setting', 'settings', 'اعدادات', 'إعدادات', 'تعديل'],
    ar: 'يمكنك تعديل إعدادات الحماية (اللغة، قناة السجلات، Anti-Nuke، الغارات، التتبع، السبام، عزل الجدد، وتوجيه التنبيهات) من صفحة الإعدادات (Settings).',
    en: 'You can edit protection settings (language, log channel, Anti-Nuke, Raid, Tracking, Spam Guard, Newcomer Sandbox, and Alerts) in the Settings page.'
  }
];

function detectDocLanguage() {
  const htmlLang = document.documentElement.lang;
  const htmlDir = document.documentElement.dir;
  if (htmlLang === 'ar' || htmlDir === 'rtl') return 'ar';
  return 'en';
}

function detectTextLanguage(text, fallbackLanguage) {
  if (typeof text === 'string') {
    if (/[\u0600-\u06FF]/.test(text)) return 'ar';
    if (/[A-Za-z]/.test(text)) return 'en';
  }
  return fallbackLanguage === 'ar' ? 'ar' : 'en';
}

function findAnswer(input, uiLanguage) {
  const replyLang = detectTextLanguage(input, uiLanguage);
  const normalized = input.trim().toLowerCase();
  if (!normalized) return CHAT_COPY[replyLang].fallback;
  for (const item of KNOWLEDGE_BASE) {
    if (item.patterns.some((pattern) => normalized.includes(pattern))) {
      return replyLang === 'ar' ? item.ar : item.en;
    }
  }
  return CHAT_COPY[replyLang].fallback;
}

export default function ArgusChatbot() {
  const [language, setLanguage] = useState(detectDocLanguage);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [slowThinking, setSlowThinking] = useState(false);
  const bodyRef = useRef(null);

  useEffect(() => {
    const syncLanguage = () => {
      setLanguage(detectDocLanguage());
    };
    syncLanguage();
    const observer = new MutationObserver(syncLanguage);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!busy) {
      setSlowThinking(false);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setSlowThinking(true);
    }, 20000);
    return () => window.clearTimeout(timer);
  }, [busy]);

  useEffect(() => {
    if (open && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, open, busy, slowThinking]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const copy = CHAT_COPY[language];
  const visibleMessages = messages.length
    ? messages
    : [{ id: 'welcome', role: 'bot', text: copy.welcome }];

  const sendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    const stamp = Date.now();
    const historySnapshot = messages.slice(-6).map((item) => ({ role: item.role, text: item.text }));
    const guildMatch = window.location.pathname.match(/^\/guilds\/(\d{17,20})(?:\/|$)/);
    const guildId = guildMatch ? guildMatch[1] : null;
    const replyLanguage = detectTextLanguage(trimmed, language);

    setMessages((current) => [
      ...current,
      { id: `u-${stamp}`, role: 'user', text: trimmed }
    ]);
    setInput('');
    setBusy(true);

    try {
      const response = await sendAssistantChat({
        message: trimmed,
        language: replyLanguage,
        guildId,
        history: historySnapshot
      });
      const replyText = typeof response?.reply === 'string' && response.reply.trim()
        ? response.reply.trim()
        : findAnswer(trimmed, replyLanguage);
      setMessages((current) => [
        ...current,
        { id: `b-${Date.now()}`, role: 'bot', text: replyText }
      ]);
    } catch {
      const fallbackAnswer = findAnswer(trimmed, replyLanguage);
      setMessages((current) => [
        ...current,
        { id: `b-${Date.now()}`, role: 'bot', text: fallbackAnswer }
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`argus-chatbot-root${language === 'ar' ? ' rtl' : ''}`} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <section className={`argus-chatbot-panel${open ? ' is-open' : ' is-closed'}`} aria-label={copy.title} aria-hidden={!open}>
        <header className="argus-chatbot-header">
          <div className="argus-chatbot-brand">
            <span className="argus-chatbot-avatar"><ArgusMark size={18} /></span>
            <div>
              <strong>{copy.title}</strong>
              <small><i aria-hidden="true" />{copy.subtitle}</small>
            </div>
          </div>
          <div className="argus-chatbot-header-actions">
            {messages.length > 0 && (
              <button type="button" aria-label={copy.resetLabel} title={copy.resetLabel} onClick={() => setMessages([])} tabIndex={open ? 0 : -1}>
                <RotateCcw size={14} aria-hidden="true" />
              </button>
            )}
            <button type="button" aria-label={copy.closeLabel} title={copy.closeLabel} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="argus-chatbot-body" ref={bodyRef}>
          {visibleMessages.map((msg) => (
            <div key={msg.id} className={`argus-chat-msg is-${msg.role}`}>
              {msg.role === 'bot' && <span className="argus-chat-msg-avatar"><ArgusMark size={13} /></span>}
              <p dir="auto">{msg.text}</p>
            </div>
          ))}
          {busy && (
            <div className="argus-chat-msg is-bot is-thinking" role="status" aria-live="polite">
              <span className="argus-chat-msg-avatar is-pulsing"><ArgusMark size={13} /></span>
              <div className="argus-thinking-bubble">
                <div className="argus-thinking-row">
                  <span className="argus-thinking-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span dir="auto">{copy.thinking}</span>
                </div>
                {slowThinking && (
                  <p className="argus-thinking-slow" dir="auto">{copy.thinkingSlow}</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="argus-chatbot-quick">
          {copy.quickQuestions.map((question) => (
            <button key={question} type="button" disabled={busy} onClick={() => sendMessage(question)} tabIndex={open ? 0 : -1}>
              <Sparkles size={11} aria-hidden="true" />
              <span dir="auto">{question}</span>
            </button>
          ))}
        </div>

        <form
          className="argus-chatbot-input"
          onSubmit={(event) => {
            event.preventDefault();
            sendMessage(input);
          }}
        >
          <input
            type="text"
            dir="auto"
            value={input}
            maxLength={500}
            disabled={busy}
            placeholder={copy.placeholder}
            onChange={(event) => setInput(event.target.value)}
            tabIndex={open ? 0 : -1}
          />
          <button type="submit" aria-label={copy.sendLabel} disabled={busy || !input.trim()} tabIndex={open ? 0 : -1}>
            <Send size={14} aria-hidden="true" />
          </button>
        </form>
      </section>

      <button
        type="button"
        className={`argus-chatbot-fab${open ? ' is-open' : ''}`}
        aria-label={open ? copy.closeLabel : copy.openLabel}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="argus-fab-icon is-raven" aria-hidden="true">
          <ArgusMark size={22} />
          <span className="argus-chatbot-fab-badge"><MessageSquare size={10} /></span>
        </span>
        <span className="argus-fab-icon is-close" aria-hidden="true">
          <X size={21} />
        </span>
      </button>
    </div>
  );
}

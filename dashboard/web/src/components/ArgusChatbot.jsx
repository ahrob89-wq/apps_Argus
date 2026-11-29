import { useEffect, useRef, useState } from 'react';
import { MessageSquare, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import ArgusMark from './ArgusMark.jsx';

const CHAT_COPY = {
  en: {
    title: 'Argus Assistant',
    subtitle: 'Quick answers about security & dashboard',
    openLabel: 'Open Argus chatbot',
    closeLabel: 'Close chatbot',
    resetLabel: 'Reset chat',
    placeholder: 'Ask about backups, permissions, anti-nuke…',
    sendLabel: 'Send',
    welcome: 'Hello! I am the Argus Raven Assistant. Ask me anything about server protection, backups, permissions, tracking, or events.',
    fallback: "I don't know the answer — please contact the administration.",
    quickQuestions: [
      'What is Anti-Nuke?',
      'How do backups work?',
      'How do permissions work?',
      'What is member tracking?',
      'How do I kick or timeout?'
    ]
  },
  ar: {
    title: 'مساعد أرغوس',
    subtitle: 'إجابات سريعة حول الحماية ولوحة التحكم',
    openLabel: 'فتح شات بوت أرغوس',
    closeLabel: 'إغلاق المحادثة',
    resetLabel: 'مسح المحادثة',
    placeholder: 'اسأل عن النسخ، الصلاحيات، مكافحة التخريب…',
    sendLabel: 'إرسال',
    welcome: 'مرحباً بك! أنا مساعد الغراب أرغوس. اسألني عن حماية السيرفر، النسخ الاحتياطية، الصلاحيات، التتبع، أو سجل الأحداث.',
    fallback: 'لا أعرف الإجابة، تكلم مع الإدارة.',
    quickQuestions: [
      'ما هو Anti-Nuke؟',
      'كيف تعمل النسخ الاحتياطية؟',
      'كيف أضبط الصلاحيات؟',
      'ما هو تتبع الأعضاء؟',
      'كيف أطرد أو أعزل عضواً؟'
    ]
  }
};

const KNOWLEDGE_BASE = [
  {
    patterns: ['مرحبا', 'اهلا', 'السلام', 'هلا', 'hello', 'hi', 'hey'],
    ar: 'أهلاً بك! كيف يمكنني مساعدتك اليوم في لوحة تحكم أرغوس؟',
    en: 'Hello! How can I help you with the Argus security dashboard today?'
  },
  {
    patterns: ['anti-nuke', 'antinuke', 'nuke', 'تخريب', 'مكافحة التخريب', 'قفل', 'lockdown', 'حذف جماعي'],
    ar: 'نظام مكافحة التخريب (Anti-Nuke) يراقب الحذف الجماعي للرومات والرتب، الطرد أو الحظر الجماعي، وتغييرات الصلاحيات الخطيرة لحماية سيرفرك تلقائياً. يمكنك مراجعة حالته من صفحة الإعدادات (Settings) أو النظرة العامة.',
    en: 'Anti-Nuke Defense guards your server against mass channel/role deletions, mass bans/kicks, and dangerous permission escalations. You can review its configuration in Settings and live status in Overview.'
  },
  {
    patterns: ['backup', 'backups', 'نسخ', 'نسخة', 'احتياطي', 'استعادة', 'restore'],
    ar: 'من صفحة النسخ الاحتياطية (Backups) يمكنك إنشاء لقطة لهيكل السيرفر (الرتب، الفئات، الرومات). ملاحظة مهمة: استعادة النسخة أو حذفها متاح لمالك السيرفر فقط.',
    en: 'In the Backups page, administrators can create server structure snapshots (roles, categories, channels). Restoring or deleting a backup is strictly restricted to the Discord server owner.'
  },
  {
    patterns: ['permission', 'permissions', 'access', 'صلاحية', 'صلاحيات', 'وصول', 'دخول', 'رتبة'],
    ar: 'في صفحة الصلاحيات (Permissions) يستطيع مالك السيرفر تفعيل الوصول المخصص وتحديد الرتب أو الأعضاء المسموح لهم بدخول لوحة أرغوس، مع قوالب جاهزة (مشاهد فقط، مشرف، كامل الصلاحيات).',
    en: 'In Dashboard Permissions, the server owner can enable custom access and grant specific roles or members access to Argus using one-click presets (Viewer, Moderator, or Full access).'
  },
  {
    patterns: ['member', 'members', 'kick', 'timeout', 'عضو', 'أعضاء', 'اعضاء', 'طرد', 'أطرد', 'اطرد', 'أعزل', 'اعزل', 'تايم اوت'],
    ar: 'في صفحة الأعضاء (Members) يمكنك البحث بالاسم أو المعرّف، التصفية حسب الرتبة (بالضغط على أي رتبة)، وتطبيق العزل المؤقت (Timeout) أو الطرد (Kick) مع تسجيل السبب في سجل الأمان.',
    en: 'In the Members page, you can search by name or ID, click any role chip to filter by role, and apply Discord timeouts or kicks with a required audit reason.'
  },
  {
    patterns: ['tracking', 'track', 'score', 'jail', 'تتبع', 'نقاط', 'سجن'],
    ar: 'صفحة التتبع (Tracking) تعرض الأعضاء الذين يراقبهم أرغوس مؤقتاً مع نقاط الخطر ووقت الانتهاء، ويمكنك تمديد التتبع أو إنهاؤه أو تطبيق إجراءات مثل السجن أو الحظر من داخل البطاقة.',
    en: 'The Tracking page lists members currently under temporary monitoring with their risk score and expiry countdown. You can extend, clear, jail, or ban directly from each entry.'
  },
  {
    patterns: ['event', 'events', 'log', 'analytics', 'احداث', 'أحداث', 'سجل', 'تحليلات', 'احصائيات'],
    ar: 'صفحة تحليلات الأمان (Analytics) تعرض الرسوم البيانية والنبض اليومي، بينما تعرض صفحة أحداث الأمان (Security Events) السجل الكامل للأحداث مع التصفية حسب الخطورة (Critical / Warning / Info).',
    en: 'Analytics shows 7-day trends and daily activity pulses, while Security Events gives you the full searchable audit timeline filtered by Critical, Warning, and Info severity.'
  },
  {
    patterns: ['bot', 'online', 'offline', 'argus', 'أرغوس', 'ارغوس', 'بوت', 'متصل', 'متوقف'],
    ar: 'أرغوس هو بوت حماية متكامل لسيرفرات Discord. إذا ظهر أن البوت غير متصل (Offline)، تأكد من وجود البوت في السيرفر وصلاحياته الأساسية أو تواصل مع الإدارة.',
    en: 'Argus is a Discord security guardian bot. If the bot appears offline, verify the bot is still in your server with its required permissions or contact the administration.'
  },
  {
    patterns: ['setting', 'settings', 'اعدادات', 'إعدادات', 'تعديل'],
    ar: 'تستطيع استعراض إعدادات الحماية الحالية للسيرفر من صفحة الإعدادات (Settings) في القائمة الجانبية.',
    en: 'You can inspect your server’s current protection configuration from the Settings page in the sidebar.'
  }
];

function findAnswer(input, language) {
  const normalized = input.trim().toLowerCase();
  if (!normalized) return CHAT_COPY[language].fallback;
  for (const item of KNOWLEDGE_BASE) {
    if (item.patterns.some((pattern) => normalized.includes(pattern))) {
      return language === 'ar' ? item.ar : item.en;
    }
  }
  return CHAT_COPY[language].fallback;
}

export default function ArgusChatbot() {
  const [language, setLanguage] = useState(() => (document.documentElement.lang === 'ar' ? 'ar' : 'en'));
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const bodyRef = useRef(null);

  useEffect(() => {
    const syncLanguage = () => {
      setLanguage(document.documentElement.lang === 'ar' ? 'ar' : 'en');
    };
    const observer = new MutationObserver(syncLanguage);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (open && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, open]);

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

  const sendMessage = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const answer = findAnswer(trimmed, language);
    const stamp = Date.now();
    setMessages((current) => [
      ...current,
      { id: `u-${stamp}`, role: 'user', text: trimmed },
      { id: `b-${stamp}`, role: 'bot', text: answer }
    ]);
    setInput('');
  };

  return (
    <div className={`argus-chatbot-root${language === 'ar' ? ' rtl' : ''}`}>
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
              <p>{msg.text}</p>
            </div>
          ))}
        </div>

        <div className="argus-chatbot-quick">
          {copy.quickQuestions.map((question) => (
            <button key={question} type="button" onClick={() => sendMessage(question)} tabIndex={open ? 0 : -1}>
              <Sparkles size={11} aria-hidden="true" />
              <span>{question}</span>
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
            value={input}
            maxLength={240}
            placeholder={copy.placeholder}
            onChange={(event) => setInput(event.target.value)}
            tabIndex={open ? 0 : -1}
          />
          <button type="submit" aria-label={copy.sendLabel} disabled={!input.trim()} tabIndex={open ? 0 : -1}>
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

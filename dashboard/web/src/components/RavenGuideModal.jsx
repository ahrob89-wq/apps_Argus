import { useEffect } from 'react';
import { Shield, Sparkles, X, Users, AlertTriangle, Lock, CheckCircle2 } from 'lucide-react';
import ArgusMark from './ArgusMark.jsx';

export default function RavenGuideModal({ isOpen, onClose, language = 'en', context = 'overview' }) {
  const isArabic = language === 'ar';

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="raven-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="raven-dialog-title">
      {/* Wrapper holds the floating mascot + bubble together */}
      <div className="raven-bubble-wrapper" onClick={(e) => e.stopPropagation()}>

        {/* Floating raven mascot — lives OUTSIDE the card */}
        <div className="raven-floating-mascot" aria-hidden="true">
          <img src="/argus-raven.jpg" alt="" />
          <span className="raven-mascot-glow" />
        </div>

        {/* Speech bubble card */}
        <div className="raven-bubble-card">
          <button
            type="button"
            className="raven-modal-close"
            onClick={onClose}
            aria-label={isArabic ? 'إغلاق الدليل' : 'Close guide'}
          >
            <X size={18} />
          </button>

          <div className="raven-bubble-header">
            <div className="raven-badge">
              <Sparkles size={13} />
              <span>{isArabic ? 'المساعد الذكي' : 'Argus Overseer'}</span>
            </div>
            <h2 id="raven-dialog-title" className="raven-modal-title">
              {isArabic ? 'أنا أرغوس، عين سيرفرك التي لا تنام' : "I am Argus, your server\u2019s watchful eye"}
            </h2>
            <p className="raven-modal-subtitle">
              {isArabic
                ? 'لا تقلق إذا كانت بعض الأرقام أو المصطلحات غير مألوفة، إليك شرح مباشر وبسيط:'
                : 'Unsure what these metrics mean? Here is a straightforward breakdown:'}
            </p>
          </div>

          <div className="raven-modal-body">
            {context === 'overview' && (
              <div className="raven-guide-grid">
                <div className="raven-guide-card">
                  <div className="raven-card-icon"><Shield size={19} strokeWidth={1.9} aria-hidden="true" /></div>
                  <div>
                    <h4>{isArabic ? 'حالة الحماية (Protection)' : 'Protection Status'}</h4>
                    <p>
                      {isArabic
                        ? 'تعني أن دفاعات مكافحة التخريب (Anti-Nuke) ونظام التدقيق مفعلة. طالما تراها خضراء، فسيرفرك محمي من الحذف الجماعي.'
                        : 'Indicates active Anti-Nuke defenses. As long as it is green, mass deletions or unauthorized role wipes will be blocked.'}
                    </p>
                  </div>
                </div>

                <div className="raven-guide-card">
                  <div className="raven-card-icon"><Users size={19} strokeWidth={1.9} aria-hidden="true" /></div>
                  <div>
                    <h4>{isArabic ? 'الأعضاء قيد المتابعة (Tracked)' : 'Tracked Members'}</h4>
                    <p>
                      {isArabic
                        ? 'حسابات جديدة أو مريبة أراقب تصرفاتها. إذا رأيت (0) فهذا ممتاز ويعني أن كل من دخل مؤخراً طبيعي وآمن.'
                        : 'Newly joined accounts being monitored. Seeing 0 is great—it means recent joins look healthy.'}
                    </p>
                  </div>
                </div>

                <div className="raven-guide-card">
                  <div className="raven-card-icon"><AlertTriangle size={19} strokeWidth={1.9} aria-hidden="true" /></div>
                  <div>
                    <h4>{isArabic ? 'تنبيهات اليوم (Alerts)' : 'Security Alerts'}</h4>
                    <p>
                      {isArabic
                        ? 'أي محاولة مشبوهة تم التصدي لها خلال آخر 24 ساعة. الرقم (0) هنا علامة أمان تامة!'
                        : 'High-risk incidents flagged in the last 24h. A count of 0 is total peace of mind!'}
                    </p>
                  </div>
                </div>

                <div className="raven-guide-card">
                  <div className="raven-card-icon"><Lock size={19} strokeWidth={1.9} aria-hidden="true" /></div>
                  <div>
                    <h4>{isArabic ? 'زر الإغلاق الطارئ (Lockdown)' : 'Emergency Lockdown'}</h4>
                    <p>
                      {isArabic
                        ? 'في حال هجوم سبام أو غارة مفاجئة، يمكنك تفعيل وضع الإغلاق فوراً لإيقاف الرسائل والدعوات مؤقتاً.'
                        : 'If your server is under raid, trigger Lockdown to temporarily freeze invites and channel permissions.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="raven-tip-box">
              <span className="raven-tip-icon"><ArgusMark size={18} /></span>
              <div>
                <strong>{isArabic ? 'نصيحة الحارس أرغوس:' : 'Argus Tip:'}</strong>
                <p>
                  {isArabic
                    ? 'لا تحتاج لتغيير أي إعدادات يومياً؛ تم ضبطي مسبقاً لحراسة مجتمعك بهدوء دون إزعاجك إلا عند وجود خطر حقيقي.'
                    : 'You do not need to tweak settings daily; I am pre-configured to quietly guard your community and alert you only when real threats arise.'}
                </p>
              </div>
            </div>
          </div>

          <div className="raven-modal-footer">
            <button type="button" className="raven-dismiss-btn" onClick={onClose}>
              <CheckCircle2 size={16} />
              <span>{isArabic ? 'فهمت، شكراً لك يا أرغوس' : 'Understood, thank you Argus'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

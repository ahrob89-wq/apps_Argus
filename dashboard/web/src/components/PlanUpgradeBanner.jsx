import { ArrowUpLeft, ArrowUpRight, Crown, Layers, Sparkles } from 'lucide-react';
import { getPlanInfo, resolvePlanTier } from '../lib/plans.js';

export function PlanBadge({ plan = 'basic', language = 'en', onClick }) {
  const tier = resolvePlanTier(plan);
  const info = getPlanInfo(tier, language);
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`argus-plan-badge is-${tier}`}
      onClick={onClick}
    >
      {tier === 'max' ? <Crown size={12} aria-hidden="true" /> : tier === 'pro' ? <Sparkles size={12} aria-hidden="true" /> : <Layers size={12} aria-hidden="true" />}
      <span>{info.name}</span>
    </Tag>
  );
}

export function PlanLimitMeter({ label, used, limit, unit = '', language = 'en', onUpgrade }) {
  const ar = language === 'ar';
  const isUnlimited = limit === null || limit === undefined;
  const pct = isUnlimited ? 18 : Math.min(100, Math.round(((Number(used) || 0) / Math.max(1, limit)) * 100));
  const isNear = !isUnlimited && pct >= 80;
  const isFull = !isUnlimited && pct >= 100;

  return (
    <div className={`plan-limit-meter${isFull ? ' is-full' : isNear ? ' is-near' : ''}`}>
      <div className="plan-limit-head">
        <span>{label}</span>
        <strong>
          {used}{unit ? ` ${unit}` : ''} / {isUnlimited ? (ar ? 'غير محدود' : 'Unlimited') : `${limit}${unit ? ` ${unit}` : ''}`}
        </strong>
      </div>
      <div className="plan-limit-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <span className="plan-limit-fill" style={{ width: `${pct}%` }} />
      </div>
      {isNear && onUpgrade && (
        <div className="plan-limit-hint">
          <span>
            {isFull
              ? (ar ? 'وصلت للحد الأقصى في خطتك الحالية.' : 'You reached your current plan limit.')
              : (ar ? 'اقتربت من الحد الأقصى لخطتك الحالية.' : 'Approaching your current plan limit.')}
          </span>
          <button type="button" className="plan-limit-upgrade-link" onClick={onUpgrade}>
            {ar ? 'اعرض خيارات الترقية' : 'View upgrade options'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function PlanUpgradeBanner({
  currentPlan = 'basic',
  targetPlan = 'pro',
  title,
  description,
  language = 'en',
  onNavigate,
  compact = false
}) {
  const ar = language === 'ar';
  const Arrow = ar ? ArrowUpLeft : ArrowUpRight;
  const currentInfo = getPlanInfo(currentPlan, language);
  const targetInfo = getPlanInfo(targetPlan, language);

  return (
    <aside className={`soft-upsell-banner is-${resolvePlanTier(targetPlan)}${compact ? ' is-compact' : ''}`}>
      <div className="soft-upsell-copy">
        <div className="soft-upsell-pills">
          <PlanBadge plan={currentInfo.id} language={language} />
          <span className="soft-upsell-arrow" aria-hidden="true">→</span>
          <PlanBadge plan={targetInfo.id} language={language} />
        </div>
        <strong>{title || (ar ? `افتح مزايا ${targetInfo.name} لهذا الخادم` : `Unlock ${targetInfo.name} capabilities`)}</strong>
        <p>{description || targetInfo.tagline}</p>
      </div>
      <a
        className="soft-upsell-cta"
        href="/plans"
        onClick={(event) => {
          if (onNavigate) {
            event.preventDefault();
            onNavigate('/plans');
          }
        }}
      >
        <span>{ar ? 'مقارنة الخطط' : 'Compare plans'}</span>
        <Arrow size={14} aria-hidden="true" />
      </a>
    </aside>
  );
}

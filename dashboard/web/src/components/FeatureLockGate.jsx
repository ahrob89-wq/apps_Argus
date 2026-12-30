import { ArrowUpLeft, ArrowUpRight, Crown, LockKeyhole, Sparkles } from 'lucide-react';
import { resolvePlanTier } from '../lib/plans.js';

const PLAN_ORDER = { basic: 0, pro: 1, max: 2 };

export function hasPlanAccess(currentPlan, requiredPlan) {
  return (PLAN_ORDER[resolvePlanTier(currentPlan)] ?? 0) >= (PLAN_ORDER[resolvePlanTier(requiredPlan)] ?? 0);
}

export default function FeatureLockGate({
  locked = false,
  requiredPlan = 'pro',
  featureTitle,
  description,
  language = 'en',
  onNavigate,
  children
}) {
  if (!locked) return children;

  const ar = language === 'ar';
  const tier = resolvePlanTier(requiredPlan);
  const planName = tier === 'max' ? 'Max' : 'Pro';
  const Arrow = ar ? ArrowUpLeft : ArrowUpRight;
  const BadgeIcon = tier === 'max' ? Crown : Sparkles;

  return (
    <div className={`argus-lock-vault is-${tier}`} aria-disabled="true">
      <div className="argus-lock-ribbon" aria-hidden="true">
        <BadgeIcon size={12} />
        <span>{planName}</span>
      </div>

      <div className="argus-lock-laser" aria-hidden="true" />

      <div className="argus-lock-content" inert="true">
        {children}
      </div>

      <div className="argus-lock-veil">
        <div className="argus-lock-capsule">
          <span className={`argus-lock-icon is-${tier}`}>
            <LockKeyhole size={18} aria-hidden="true" />
          </span>
          <div className="argus-lock-copy">
            <strong>
              {featureTitle || (ar ? `ميزة مقفولة (${planName})` : `${planName} Feature`)}
            </strong>
            <p>
              {description || (ar
                ? `متاحة في خطة ${planName} — لا يمكن تفعيلها في خطتك الحالية.`
                : `Available on the ${planName} plan — locked on your current tier.`)}
            </p>
          </div>
          <a
            className={`argus-lock-cta is-${tier}`}
            href="/plans"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate('/plans');
              }
            }}
          >
            <span>{ar ? `الترقية إلى ${planName}` : `Upgrade to ${planName}`}</span>
            <Arrow size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}

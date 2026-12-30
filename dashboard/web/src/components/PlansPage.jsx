import { useState } from 'react';
import { ArrowUpLeft, ArrowUpRight, Check, Crown, Layers, Server, ShieldCheck, Sparkles, Ticket } from 'lucide-react';
import { DURATION_OPTIONS, PLAN_CATALOG, PLAN_COMPARISON_ROWS, PLAN_IDS, findPromoCode } from '../lib/plans.js';
import { publicPagesCopy } from '../publicPagesCopy.js';
import ArgusMark from './ArgusMark.jsx';
import LanguageToggle from './LanguageToggle.jsx';
import ThemeToggle from './ThemeToggle.jsx';

export default function PlansPage({ language = 'en', authenticated = false, onLanguageToggle, onLogin, onNavigate }) {
  const ar = language === 'ar';
  const copy = publicPagesCopy[language] || publicPagesCopy.en;
  const DirectionArrow = ar ? ArrowUpLeft : ArrowUpRight;
  const accountButton = authenticated ? copy.dashboardButton : copy.login;
  const [billingCycle, setBillingCycle] = useState('yearly');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoError, setPromoError] = useState('');

  const pageText = ar ? {
    eyebrow: 'خطط Argus المرنة',
    title: 'اختر مستوى الحماية المناسب لسيرفرك',
    subtitle: 'حماية أساسية قوية ومجانية للجميع، وخطة Pro حتى سيرفرين، وحزمة Max التي تغطي حتى 5 سيرفرات بنفس الاشتراك.',
    bundleTitle: 'حزمة Max تغطي حتى 5 سيرفرات (وPro لسيرفرين)',
    bundleDesc: 'مناسبة للشبكات والـ Clans: فعّل جميع ميزات Max والذكاء الاصطناعي المفتوح والنسخ المجدول على 5 سيرفرات باشتراك واحد.',
    fairTitle: 'نسخ احتياطي عادل بالمساحة',
    fairDesc: 'نحسب النسخ الاحتياطي بالمساحة الإجمالية (5 MB / 25 MB / 100 MB) وليس بعدد النسخ، حتى لا تُظلم السيرفرات الكبيرة ذات القنوات والرتب الكثيرة.',
    matrixTitle: 'مقارنة شاملة بين الخطط',
    matrixSub: 'تفاصيل كل وحدة حماية وحدود الاستخدام عبر Basic و Pro و Max.',
    featureCol: 'الميزة / الحد',
    plansLink: 'الخطط',
    billingNote: 'ملاحظة: الأسعار والحدود معروضة للمعاينة والتخطيط؛ يتم تفعيل الخطط المدفوعة حالياً من لوحة الإدارة حتى إطلاق بوابة الدفع الآلي.'
  } : {
    eyebrow: 'ARGUS FLEXIBLE PLANS',
    title: 'Choose the right protection tier for your community',
    subtitle: 'Strong free essentials for every server, Pro for up to 2 servers, and Max with a 5-server bundle.',
    bundleTitle: 'Max Bundle covers up to 5 servers (Pro covers 2)',
    bundleDesc: 'Built for networks and clans: unlock unlimited AI, scheduled backups, and 90-day retention across 5 Discord servers.',
    fairTitle: 'Fair storage-based backups',
    fairDesc: 'Backups use total storage quotas (5 MB / 25 MB / 100 MB) instead of arbitrary counts so large communities with many channels are treated fairly.',
    matrixTitle: 'Full Plan Comparison',
    matrixSub: 'Every protection module, quota, and retention limit across Basic, Pro, and Max.',
    featureCol: 'Module / Limit',
    plansLink: 'Plans',
    billingNote: 'Note: Pricing and quotas are shown for plan preview; paid tiers are currently assigned via site admin controls until automated billing launches.'
  };

  const handleNavClick = (event, href) => {
    if (onNavigate) {
      event.preventDefault();
      onNavigate(href);
    }
  };

  return (
    <div className="landing-page public-info-page public-info-page-plans" lang={language} dir={ar ? 'rtl' : 'ltr'}>
      <header className="landing-header">
        <a className="landing-brand" href="/" onClick={(e) => handleNavClick(e, '/')} aria-label="Argus home">
          <span className="landing-brand-mark"><ArgusMark size={22} /></span>
          <span>Argus<span className="landing-brand-period">.</span></span>
        </a>
        <nav className="landing-nav" aria-label={copy.navigation}>
          <a href="/features" onClick={(e) => handleNavClick(e, '/features')}>{copy.featuresLink}</a>
          <a className="is-current" href="/plans" onClick={(e) => handleNavClick(e, '/plans')}>{pageText.plansLink}</a>
          <a href="/privacy" onClick={(e) => handleNavClick(e, '/privacy')}>{copy.privacyLink}</a>
          <a href="/setup" onClick={(e) => handleNavClick(e, '/setup')}>{copy.setupLink}</a>
        </nav>
        <div className="landing-header-actions">
          <LanguageToggle language={language} onChange={onLanguageToggle} ariaLabel={copy.language} variant="landing" />
          <ThemeToggle language={language} />
          <button className="landing-login-link" type="button" onClick={onLogin}>{accountButton}</button>
        </div>
      </header>

      <main className="plans-page-main">
        <section className="plans-hero">
          <p className="landing-eyebrow"><span />{pageText.eyebrow}</p>
          <h1>{pageText.title}</h1>
          <p className="plans-hero-sub">{pageText.subtitle}</p>
          <div className="plans-billing-switch" role="tablist" aria-label={ar ? 'دورة الفوترة' : 'Billing cycle'}>
            <button
              type="button"
              role="tab"
              aria-selected={billingCycle === 'monthly'}
              className={`plans-billing-btn${billingCycle === 'monthly' ? ' is-active' : ''}`}
              onClick={() => setBillingCycle('monthly')}
            >
              <span>{ar ? 'اشتراك شهري' : 'Monthly'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={billingCycle === 'yearly'}
              className={`plans-billing-btn${billingCycle === 'yearly' ? ' is-active' : ''}`}
              onClick={() => setBillingCycle('yearly')}
            >
              <span>{ar ? 'اشتراك سنوي' : 'Yearly'}</span>
              <span className="plans-billing-save-pill">{ar ? 'وفر 40%' : 'Save 40%'}</span>
            </button>
          </div>
          <form
            className="plans-promo-bar panel"
            onSubmit={(e) => {
              e.preventDefault();
              const found = findPromoCode(promoInput);
              if (!found || !found.active || (found.maxUses && found.usedCount >= found.maxUses)) {
                setAppliedPromo(null);
                setPromoError(ar ? 'الكود غير صالح أو منتهي الصلاحية.' : 'Promo code is invalid or expired.');
                return;
              }
              setAppliedPromo(found);
              setPromoError('');
            }}
          >
            <Ticket size={16} aria-hidden="true" />
            <input
              dir="ltr"
              type="text"
              value={promoInput}
              onChange={(e) => { setPromoInput(e.target.value.toUpperCase()); if (promoError) setPromoError(''); }}
              placeholder={ar ? 'هل لديك كود خصم أو هدية؟ مثال: ARGUS30' : 'Have a promo or gift code? e.g. ARGUS30'}
            />
            <button type="submit" className="landing-secondary-button">
              {ar ? 'تطبيق الكود' : 'Apply code'}
            </button>
          </form>
          {promoError && <p className="settings-validation" role="alert">{promoError}</p>}
          {appliedPromo && (
            <p className="plans-promo-applied" role="status">
              {ar
                ? `تم تطبيق الكود (${appliedPromo.code}) — خصم ${appliedPromo.discountPercent}%${appliedPromo.creatorName ? ` · شريك: ${appliedPromo.creatorName}` : ''}${appliedPromo.discountPercent === 100 ? ' (يمكنك تفعيله مباشرة من لوحة السيرفر)' : ''}`
                : `Code (${appliedPromo.code}) applied — ${appliedPromo.discountPercent}% off${appliedPromo.creatorName ? ` · Partner: ${appliedPromo.creatorName}` : ''}`}
            </p>
          )}
        </section>

        <section className="plans-cards-grid" aria-label={pageText.eyebrow}>
          {PLAN_IDS.map((id) => {
            const plan = PLAN_CATALOG[id];
            const planCopy = plan.copy[ar ? 'ar' : 'en'];
            const Icon = id === 'max' ? Crown : id === 'pro' ? Sparkles : Layers;
            const promoApplies = appliedPromo && id !== 'basic' && (appliedPromo.targetPlan === 'both' || appliedPromo.targetPlan === id);
            const isYearly = billingCycle === 'yearly' && id !== 'basic';
            const baseAmount = isYearly ? plan.yearlyPriceNumber : plan.priceNumber;
            const basePriceStr = isYearly ? plan.yearlyPriceUsd : plan.priceUsd;
            const finalAmount = promoApplies
              ? `$${(baseAmount * (1 - appliedPromo.discountPercent / 100)).toFixed(2)}`
              : basePriceStr;
            const promoDur = promoApplies ? DURATION_OPTIONS.find((d) => d.id === appliedPromo.durationId) : null;
            const periodLabel = promoDur
              ? (ar ? promoDur.ar : promoDur.en)
              : isYearly
                ? (ar ? `سنوياً (${plan.yearlyMonthlyEquivalent}/شهر · بدل ${plan.yearlyFullPriceUsd})` : `per year (${plan.yearlyMonthlyEquivalent}/mo · instead of ${plan.yearlyFullPriceUsd})`)
                : planCopy.period;
            return (
              <article key={id} className={`panel plans-tier-card is-${id}${plan.popular ? ' is-popular' : ''}`}>
                <div className="plans-tier-head">
                  <div className="plans-tier-title-row">
                    <span className={`plans-tier-icon is-${id}`}><Icon size={18} aria-hidden="true" /></span>
                    <div>
                      <h2>{planCopy.name}</h2>
                      <small>{isYearly ? (ar ? 'دفع سنوي · وفر 40%' : 'Billed yearly · Save 40%') : planCopy.period}</small>
                    </div>
                  </div>
                  <span className={`plans-tier-badge is-${id}`}>{planCopy.badge}</span>
                </div>

                <div className="plans-tier-price">
                  {promoApplies ? (
                    <>
                      <strong>{finalAmount}</strong>
                      <del>{basePriceStr}</del>
                      <span className="plans-discount-chip">-{appliedPromo.discountPercent}%</span>
                    </>
                  ) : isYearly ? (
                    <>
                      <strong>{basePriceStr}</strong>
                      <del>{plan.yearlyFullPriceUsd}</del>
                      <span className="plans-discount-chip">-40%</span>
                    </>
                  ) : (
                    <strong>{basePriceStr}</strong>
                  )}
                  <span>{periodLabel}</span>
                </div>

                <p className="plans-tier-tagline">{planCopy.tagline}</p>

                <ul className="plans-tier-list">
                  {planCopy.highlights.map((item) => (
                    <li key={item}>
                      <Check size={15} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  className={id === 'basic' ? 'landing-secondary-button plans-tier-cta' : 'landing-primary-button plans-tier-cta'}
                  onClick={() => (authenticated ? onNavigate?.('/guilds') : onLogin?.())}
                >
                  <span>{planCopy.cta}</span>
                  <DirectionArrow size={15} aria-hidden="true" />
                </button>
              </article>
            );
          })}
        </section>

        <section className="plans-highlights-strip">
          <article className="panel plans-highlight-box">
            <Server size={20} aria-hidden="true" />
            <div>
              <strong>{pageText.bundleTitle}</strong>
              <p>{pageText.bundleDesc}</p>
            </div>
          </article>
          <article className="panel plans-highlight-box">
            <ShieldCheck size={20} aria-hidden="true" />
            <div>
              <strong>{pageText.fairTitle}</strong>
              <p>{pageText.fairDesc}</p>
            </div>
          </article>
        </section>

        <section className="panel plans-matrix-section" aria-labelledby="plans-matrix-title">
          <div className="plans-matrix-head">
            <h2 id="plans-matrix-title">{pageText.matrixTitle}</h2>
            <p>{pageText.matrixSub}</p>
          </div>
          <div className="plans-matrix-table-wrap">
            <table className="plans-matrix-table">
              <thead>
                <tr>
                  <th>{pageText.featureCol}</th>
                  <th>Basic</th>
                  <th className="is-pro-col">Pro</th>
                  <th className="is-max-col">Max</th>
                </tr>
              </thead>
              <tbody>
                {PLAN_COMPARISON_ROWS.map((row) => (
                  <tr key={row.key}>
                    <td className="plans-matrix-feature">{ar ? row.ar : row.en}</td>
                    <td>{ar ? row.values.basic.ar : row.values.basic.en}</td>
                    <td className="is-pro-col">{ar ? row.values.pro.ar : row.values.pro.en}</td>
                    <td className="is-max-col">{ar ? row.values.max.ar : row.values.max.en}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="plans-billing-note">{pageText.billingNote}</p>
        </section>
      </main>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Activity, Archive, ArrowUpLeft, ArrowUpRight, BarChart3, BellRing, Bird, Bot, Database, Eye, Fingerprint, Link2, LockKeyhole, MessageSquareWarning, Pause, Play, Radio, ShieldAlert, ShieldCheck, Siren, TriangleAlert, Users } from 'lucide-react';
import { A11y, Autoplay, Keyboard } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import { landingCopy } from '../landingCopy.js';
import ArgusMark from './ArgusMark.jsx';
import LandingRaven from './LandingRaven.jsx';
import LanguageToggle from './LanguageToggle.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const featureIcons = [ShieldAlert, Activity, Users, Link2, MessageSquareWarning, Bot, ShieldCheck, Archive, BarChart3, LockKeyhole];
const floatingSecurityIcons = [
  { Icon: ShieldCheck, position: 'one' },
  { Icon: Eye, position: 'two' },
  { Icon: Bird, position: 'three' },
  { Icon: Siren, position: 'four' },
  { Icon: Fingerprint, position: 'five' },
  { Icon: TriangleAlert, position: 'six' },
  { Icon: Radio, position: 'seven' },
  { Icon: BellRing, position: 'eight' },
  { Icon: LockKeyhole, position: 'nine' },
  { Icon: ShieldAlert, position: 'ten' },
  { Icon: Activity, position: 'eleven' },
  { Icon: Database, position: 'twelve' }
];

function MagneticAuraDivider({ prefersReducedMotion }) {
  const stripRef = useRef(null);
  const [pulsing, setPulsing] = useState(false);

  const handlePointerMove = (event) => {
    if (prefersReducedMotion || !stripRef.current) return;
    const rect = stripRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const pullX = ((x / Math.max(1, rect.width)) - 0.5) * 44;
    const pullY = ((y / Math.max(1, rect.height)) - 0.5) * 14;
    stripRef.current.style.setProperty('--aura-x', `${x}px`);
    stripRef.current.style.setProperty('--aura-y', `${y}px`);
    stripRef.current.style.setProperty('--aura-pull-x', `${pullX.toFixed(1)}px`);
    stripRef.current.style.setProperty('--aura-pull-y', `${pullY.toFixed(1)}px`);
  };

  const handlePointerLeave = () => {
    if (!stripRef.current) return;
    stripRef.current.style.setProperty('--aura-pull-x', '0px');
    stripRef.current.style.setProperty('--aura-pull-y', '0px');
  };

  const triggerPulse = () => {
    if (prefersReducedMotion) return;
    setPulsing(false);
    window.requestAnimationFrame(() => setPulsing(true));
  };

  return (
    <div
      ref={stripRef}
      className={`landing-aura-divider${pulsing ? ' is-pulsing' : ''}`}
      aria-hidden="true"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={triggerPulse}
      onAnimationEnd={() => setPulsing(false)}
    >
      <span className="landing-aura-dots" />
      <span className="landing-aura-spotlight" />
      <span className="landing-aura-line" />
      <span className="landing-aura-core">
        <span className="landing-aura-ring is-outer" />
        <span className="landing-aura-ring is-inner" />
        <span className="landing-aura-node" />
      </span>
    </div>
  );
}

export default function LandingPage({ language, authenticated, onLanguageToggle, onLogin }) {
  const copy = landingCopy[language] || landingCopy.en;
  const accountButton = authenticated ? copy.dashboardButton : copy.loginButton;
  const DirectionArrow = language === 'ar' ? ArrowUpLeft : ArrowUpRight;
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [featureCarousel, setFeatureCarousel] = useState(null);
  const [activeFeatureIndex, setActiveFeatureIndex] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const floatingIconRefs = useRef([]);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setPrefersReducedMotion(preference.matches);
    preference.addEventListener('change', updatePreference);
    return () => preference.removeEventListener('change', updatePreference);
  }, []);

  useEffect(() => {
    if (!featureCarousel?.autoplay) return;
    if (prefersReducedMotion || carouselPaused) {
      featureCarousel.autoplay.stop?.();
      return;
    }
    const startTimer = window.setTimeout(() => featureCarousel.autoplay?.start?.(), 500);
    return () => window.clearTimeout(startTimer);
  }, [featureCarousel, prefersReducedMotion, carouselPaused]);

  const jumpToFeature = (index) => {
    if (!featureCarousel) return;
    const count = copy.features.length;
    featureCarousel.slideToLoop?.(index + count, 520);
  };

  const repelFloatingIcons = (event) => {
    if (prefersReducedMotion) return;
    const radius = 125;
    floatingIconRefs.current.forEach((element, index) => {
      if (!element) return;
      const bounds = element.getBoundingClientRect();
      const dx = bounds.left + bounds.width / 2 - event.clientX;
      const dy = bounds.top + bounds.height / 2 - event.clientY;
      const distance = Math.hypot(dx, dy);
      if (distance >= radius) {
        element.style.setProperty('--escape-x', '0px');
        element.style.setProperty('--escape-y', '0px');
        return;
      }
      const angle = distance < 1 ? index * 2.4 : Math.atan2(dy, dx);
      const proximity = 1 - distance / radius;
      const force = 36 * proximity * proximity;
      element.style.setProperty('--escape-x', `${Math.cos(angle) * force}px`);
      element.style.setProperty('--escape-y', `${Math.sin(angle) * force}px`);
    });
  };

  const resetFloatingIcons = () => {
    floatingIconRefs.current.forEach((element) => {
      if (!element) return;
      element.style.setProperty('--escape-x', '0px');
      element.style.setProperty('--escape-y', '0px');
    });
  };

  return (
    <div className="landing-page">
      <header className="landing-header">
        <a className="landing-brand" href="/" aria-label="Argus home">
          <span className="landing-brand-mark"><ArgusMark size={22} /></span>
          <span>Argus<span className="landing-brand-period">.</span></span>
        </a>

        <nav className="landing-nav" aria-label={copy.navigation}>
          <div className="landing-nav-dropdown-wrap">
            <a className="landing-nav-trigger" href="/features">
              <span>{copy.featuresLink}</span>
              <span className="landing-nav-caret" aria-hidden="true">▾</span>
            </a>
            <div className="landing-nav-dropdown" role="menu">
              <a href="/features" role="menuitem">
                <strong>{language === 'ar' ? 'مكافحة التخريب (Anti-Nuke)' : 'Anti-Nuke Defense'}</strong>
                <small>{language === 'ar' ? 'يوقف الحذف الجماعي للقنوات والرتب' : 'Stops mass channel & role deletions'}</small>
              </a>
              <a href="/features" role="menuitem">
                <strong>{language === 'ar' ? 'كاشف الاحتيال الذكي (AI)' : 'AI Scam Shield'}</strong>
                <small>{language === 'ar' ? 'يرصد رسائل النيترو المزيفة والتصيد' : 'Catches fake Nitro & phishing lures'}</small>
              </a>
              <a href="/features" role="menuitem">
                <strong>{language === 'ar' ? 'أمان الروابط' : 'Link Security'}</strong>
                <small>{language === 'ar' ? 'القائمة البيضاء والسوداء والحظر الشامل' : 'Whitelist, blacklist & strict mode'}</small>
              </a>
              <a href="/features" role="menuitem">
                <strong>{language === 'ar' ? 'النسخ الاحتياطي التلقائي' : 'Auto Backups'}</strong>
                <small>{language === 'ar' ? 'لقطات يومية وأسبوعية وشهرية وسنوية' : 'Daily, weekly & monthly snapshots'}</small>
              </a>
            </div>
          </div>
          <a href="/plans">{language === 'ar' ? 'الخطط' : 'Plans'}</a>
          <a href="/privacy">{copy.privacyLink}</a>
          <a href="/setup">{copy.setupLink}</a>
        </nav>

        <div className="landing-header-actions">
          <LanguageToggle language={language} onChange={onLanguageToggle} ariaLabel={copy.language} variant="landing" />
          <ThemeToggle language={language} />
          <button className="landing-login-link" type="button" onClick={onLogin}>{accountButton}</button>
        </div>
      </header>

      <main>
        <section className="landing-hero" aria-labelledby="landing-title" onPointerMove={repelFloatingIcons} onPointerLeave={resetFloatingIcons}>
          {!prefersReducedMotion && <div className="landing-floating-security" aria-hidden="true">
            {floatingSecurityIcons.map(({ Icon, position }, index) => (
              <span className={`landing-floating-icon ${position}`} key={position} ref={(element) => { floatingIconRefs.current[index] = element; }}>
                <span className="landing-floating-glyph" style={{ animationDelay: `${index * -0.85}s`, animationDuration: `${6.5 + (index % 4)}s` }}>
                  <Icon size={index % 3 === 0 ? 29 : 25} strokeWidth={1.6} />
                </span>
              </span>
            ))}
          </div>}
          <div className="landing-hero-copy">
            <p className="landing-eyebrow"><span />{copy.eyebrow}</p>
            <h1 id="landing-title">{copy.title}</h1>
            <p className="landing-lede">{copy.description}</p>
            <div className="landing-hero-actions">
              <a className="landing-primary-button" href="https://discord.com/oauth2/authorize?client_id=1562067365305253950" target="_blank" rel="noreferrer">
                {copy.addBot}<DirectionArrow size={16} aria-hidden="true" />
              </a>
              <a className="landing-secondary-button" href={authenticated ? '/guilds' : '/login'}>{accountButton}</a>
            </div>
            <p className="landing-promise">{copy.promise}</p>
          </div>

          <LandingRaven language={language} prefersReducedMotion={prefersReducedMotion} />
        </section>

        <MagneticAuraDivider prefersReducedMotion={prefersReducedMotion} />

        <section className="landing-features" id="features" aria-labelledby="features-title">
          <div className="landing-section-heading">
            <div><p className="landing-eyebrow"><span />{copy.featuresEyebrow}</p><h2 id="features-title">{copy.featuresTitle}</h2></div>
            <div className="landing-section-summary"><p>{copy.featuresDescription}</p><a href="/features">{copy.featuresDetails}<DirectionArrow size={14} aria-hidden="true" /></a></div>
          </div>
          <div className="landing-feature-viewport">
            <Swiper
              key={language}
              className="landing-feature-swiper"
              dir={language === 'ar' ? 'rtl' : 'ltr'}
              modules={[A11y, Autoplay, Keyboard]}
              slidesPerView="auto"
              centeredSlides
              spaceBetween={18}
              loop
              initialSlide={copy.features.length}
              speed={7300}
              autoplay={prefersReducedMotion ? false : { enabled: false, delay: 0, disableOnInteraction: false, pauseOnMouseEnter: false, waitForTransition: true }}
              keyboard={{ enabled: true, onlyInViewport: true }}
              a11y={{ prevSlideMessage: copy.previousFeature, nextSlideMessage: copy.nextFeature }}
              onSwiper={setFeatureCarousel}
              onSlideChange={(swiper) => {
                const count = copy.features.length || 1;
                setActiveFeatureIndex(swiper.realIndex % count);
              }}
            >
              {[0, 1, 2].flatMap((cycle) => copy.features.map((feature, index) => {
                const Icon = featureIcons[index % featureIcons.length];
                const href = feature.slug ? `/features/${feature.slug}` : '/features';
                return (
                  <SwiperSlide key={`${cycle}-${feature.title}`} aria-hidden={cycle !== 1}>
                    <a
                      className="landing-feature-card"
                      href={href}
                      onPointerMove={(event) => {
                        if (prefersReducedMotion) return;
                        const rect = event.currentTarget.getBoundingClientRect();
                        event.currentTarget.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
                        event.currentTarget.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
                      }}
                    >
                      <span className="landing-feature-icon"><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></span>
                      <h3>{feature.title}</h3>
                      <p>{feature.description}</p>
                      <span className="landing-feature-card-link">
                        <span>{language === 'ar' ? 'اكتشف المزيد' : 'Discover more'}</span>
                        <DirectionArrow size={13} aria-hidden="true" />
                      </span>
                    </a>
                  </SwiperSlide>
                );
              }))}
            </Swiper>

            <div className="landing-pulse-rail">
              <div className="landing-pulse-dots" role="tablist" aria-label={copy.featuresTitle}>
                {copy.features.map((feature, index) => {
                  const active = activeFeatureIndex === index;
                  return (
                    <button
                      key={feature.title}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={feature.title}
                      title={feature.title}
                      className={`landing-pulse-dot${active ? ' is-active' : ''}`}
                      onClick={() => jumpToFeature(index)}
                    />
                  );
                })}
              </div>
              {!prefersReducedMotion && (
                <button
                  type="button"
                  className="landing-pulse-toggle"
                  onClick={() => setCarouselPaused((prev) => !prev)}
                  aria-label={carouselPaused ? (language === 'ar' ? 'تشغيل العرض التلقائي' : 'Resume auto-scroll') : (language === 'ar' ? 'إيقاف العرض التلقائي' : 'Pause auto-scroll')}
                  title={carouselPaused ? (language === 'ar' ? 'تشغيل' : 'Play') : (language === 'ar' ? 'إيقاف مؤقت' : 'Pause')}
                >
                  {carouselPaused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}
                </button>
              )}
            </div>
          </div>
        </section>

        <MagneticAuraDivider prefersReducedMotion={prefersReducedMotion} />

        <section className="landing-privacy" id="privacy" aria-labelledby="privacy-title">
          <div className="landing-privacy-copy">
            <p className="landing-eyebrow"><span />{copy.privacyEyebrow}</p>
            <h2 id="privacy-title">{copy.privacyTitle}</h2>
            <p className="landing-privacy-description">{copy.privacyDescription}</p>
            <div className="landing-privacy-points">
              <span><Eye size={15} aria-hidden="true" />{copy.privacyPointOne}</span>
              <span><Database size={15} aria-hidden="true" />{copy.privacyPointTwo}</span>
            </div>
            <a className="landing-privacy-more" href="/privacy">{copy.privacyDetails}<DirectionArrow size={14} aria-hidden="true" /></a>
          </div>
          <div className="landing-privacy-visual" aria-hidden="true">
            <div className="landing-privacy-orbit landing-privacy-orbit-outer" />
            <div className="landing-privacy-orbit landing-privacy-orbit-inner" />
            <span className="landing-privacy-icon"><ShieldCheck size={34} strokeWidth={1.5} /></span>
            <span className="landing-privacy-orbiter landing-privacy-orbiter-one">
              <span className="landing-privacy-signal"><Eye size={15} /></span>
            </span>
            <span className="landing-privacy-orbiter landing-privacy-orbiter-two">
              <span className="landing-privacy-signal"><LockKeyhole size={14} /></span>
            </span>
            <span className="landing-privacy-note">{copy.privacyNote}</span>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-main">
          <a className="landing-footer-brand" href="/"><span className="landing-footer-mark"><ArgusMark size={17} /></span>Argus<span className="landing-brand-period">.</span></a>
          <p>{copy.footer}</p>
          <nav className="landing-footer-nav" aria-label={copy.navigation}>
            <a href="/features">{copy.featuresLink}</a>
            <a href="/privacy">{copy.privacyLink}</a>
            <a href="/setup">{copy.setupLink}</a>
          </nav>
          <button className="landing-footer-link" type="button" onClick={onLogin}>{copy.loginButton}<DirectionArrow size={14} aria-hidden="true" /></button>
        </div>
        <div className="landing-footer-bottom"><span>{copy.footerNote}</span><span className="landing-footer-status"><i />{copy.footerStatus}</span></div>
      </footer>
    </div>
  );
}

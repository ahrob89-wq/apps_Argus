import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpLeft, ArrowUpRight, Activity, AlertTriangle, Archive, BadgeCheck, BarChart3, Bot, Check, Clipboard, ClipboardCheck, Database, Eye, ExternalLink, Fingerprint, KeyRound, Link2, LockKeyhole, MessageSquareWarning, Radio, Search, Settings2, Shield, ShieldAlert, ShieldCheck, Siren, Terminal, UserPlus, UserRound } from 'lucide-react';
import { publicPagesCopy } from '../publicPagesCopy.js';
import ArgusMark from './ArgusMark.jsx';
import LanguageToggle from './LanguageToggle.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const featureIcons = {
  shield: ShieldAlert,
  pulse: Activity,
  user: UserRound,
  link: Link2,
  word: MessageSquareWarning,
  bot: Bot,
  verify: ShieldCheck,
  backup: Archive,
  analytics: BarChart3,
  permissions: LockKeyhole
};

const privacyIcons = {
  scan: Eye,
  external: ExternalLink,
  member: Fingerprint,
  database: Database
};

const setupIcons = {
  invite: UserPlus,
  permissions: KeyRound,
  configure: Settings2,
  verify: BadgeCheck,
  health: Activity
};

function OrbitingShield({ className = '', variant = 'features' }) {
  const CoreIcon = variant === 'privacy'
    ? <Fingerprint size={44} strokeWidth={1.5} />
    : variant === 'setup'
      ? <Terminal size={42} strokeWidth={1.6} />
      : <ArgusMark size={44} />;

  return (
    <div className={`public-orbit-shield ${className}`} aria-hidden="true">
      <div className="public-orbit-shield-ring public-orbit-shield-ring-one" />
      <div className="public-orbit-shield-ring public-orbit-shield-ring-two" />
      <span className={`public-orbit-shield-core is-${variant}`}>
        <span className="public-orbit-hex-shell">
          <span className="public-orbit-hex-inner">{CoreIcon}</span>
        </span>
      </span>
      <span className="public-orbit public-orbit-one"><span><Eye size={17} /></span></span>
      <span className="public-orbit public-orbit-two"><span><Database size={17} /></span></span>
      <span className="public-orbit public-orbit-three"><span><LockKeyhole size={16} /></span></span>
      <span className="public-orbit public-orbit-four"><span><Siren size={16} /></span></span>
      <span className="public-orbit public-orbit-five"><span><Radio size={16} /></span></span>
    </div>
  );
}

function PublicHeader({ language, copy, authenticated, onLanguageToggle, onLogin }) {
  const accountButton = authenticated ? copy.dashboardButton : copy.login;
  return (
    <header className="landing-header">
      <a className="landing-brand" href="/" aria-label="Argus home">
        <span className="landing-brand-mark"><ArgusMark size={22} /></span>
        <span>Argus<span className="landing-brand-period">.</span></span>
      </a>
      <nav className="landing-nav" aria-label={copy.navigation}>
        <a className={copy.currentPage === 'features' ? 'is-current' : ''} href="/features">{copy.featuresLink}</a>
        <a href="/plans">{language === 'ar' ? 'الخطط' : 'Plans'}</a>
        <a className={copy.currentPage === 'privacy' ? 'is-current' : ''} href="/privacy">{copy.privacyLink}</a>
        <a className={['setup', 'setup-commands'].includes(copy.currentPage) ? 'is-current' : ''} href="/setup">{copy.setupLink}</a>
      </nav>
      <div className="landing-header-actions">
        <LanguageToggle language={language} onChange={onLanguageToggle} ariaLabel={copy.language} variant="landing" />
        <ThemeToggle language={language} />
        <button className="landing-login-link" type="button" onClick={onLogin}>{accountButton}</button>
      </div>
    </header>
  );
}

function PageFooter({ copy, language, authenticated, onLogin }) {
  const accountButton = authenticated ? copy.dashboardButton : copy.login;
  const DirectionArrow = language === 'ar' ? ArrowUpLeft : ArrowUpRight;
  return (
    <footer className="landing-footer">
      <div className="landing-footer-main">
        <a className="landing-footer-brand" href="/">
          <span className="landing-footer-mark"><ArgusMark size={17} /></span>
          Argus<span className="landing-brand-period">.</span>
        </a>
        <p>{copy.footer}</p>
        <nav className="landing-footer-nav" aria-label={copy.navigation}>
          <a href="/features">{copy.featuresLink}</a>
          <a href="/privacy">{copy.privacyLink}</a>
          <a href="/setup">{copy.setupLink}</a>
        </nav>
        <button className="landing-footer-link" type="button" onClick={onLogin}>{accountButton}<DirectionArrow size={14} aria-hidden="true" /></button>
      </div>
    </footer>
  );
}

function FeaturesPage({ copy, onNavigate }) {
  const page = copy.features;
  const DirectionArrow = copy.isArabic ? ArrowLeft : ArrowRight;
  const BackArrow = copy.isArabic ? ArrowRight : ArrowLeft;
  const categories = [
    {
      id: 'server',
      label: copy.isArabic ? 'حماية السيرفر' : 'Server Protection',
      slugs: ['anti-nuke', 'raid-lockdown', 'bot-screening', 'verification-appeals']
    },
    {
      id: 'messages',
      label: copy.isArabic ? 'الرسائل والأعضاء' : 'Messages & Members',
      slugs: ['link-security', 'word-guard', 'member-tracking']
    },
    {
      id: 'management',
      label: copy.isArabic ? 'الإدارة والاستعادة' : 'Management & Recovery',
      slugs: ['backups', 'security-logs-analytics', 'dashboard-permissions']
    }
  ];

  const [activeCategory, setActiveCategory] = useState(categories[0].id);
  const [activeIndex, setActiveIndex] = useState(0);

  const currentCat = categories.find((cat) => cat.id === activeCategory) || categories[0];
  const visibleSections = page.sections.filter((sec) => currentCat.slugs.includes(sec.slug));
  const safeList = visibleSections.length > 0 ? visibleSections : page.sections;
  const clampedIndex = Math.min(activeIndex, safeList.length - 1);
  const activeSection = safeList[clampedIndex] || safeList[0];
  const prevSection = clampedIndex > 0 ? safeList[clampedIndex - 1] : null;
  const nextSection = clampedIndex < safeList.length - 1 ? safeList[clampedIndex + 1] : null;
  const ActiveIcon = featureIcons[activeSection.icon] || Shield;
  const padNum = (n) => String(n).padStart(2, '0');

  const selectCategory = (catId) => {
    setActiveCategory(catId);
    setActiveIndex(0);
  };

  const goFeature = (event, slug) => {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate(`/features/${slug}`);
  };

  return (
    <main className="public-info-main public-features-main">
      <section className="public-info-hero">
        <div className="public-info-hero-copy">
          <a className="public-info-breadcrumb" href="/"><BackArrow size={14} aria-hidden="true" />{copy.home}<span>/</span>{copy.featuresLink}</a>
          <p className="landing-eyebrow"><span />{page.eyebrow}</p>
          <h1>{page.title}</h1>
          <p className="public-info-intro">{page.intro}</p>
          <a className="public-info-hero-link" href="/privacy">{copy.privacyLink}<DirectionArrow size={15} aria-hidden="true" /></a>
        </div>
        <div className="public-info-hero-art" aria-hidden="true">
          <OrbitingShield variant="features" />
        </div>
      </section>

      <section className="public-info-section public-features-showcase-section" aria-labelledby="public-feature-list-title">
        <div className="public-info-section-heading">
          <p className="landing-eyebrow"><span />{page.label}</p>
          <span className="public-info-section-count">{padNum(page.sections.length)}</span>
        </div>
        <h2 className="public-info-visually-hidden" id="public-feature-list-title">{page.label}</h2>

        {/* 1. Smart 3-Category Filter Pills */}
        <div className="features-cat-bar" role="tablist" aria-label={page.label}>
          {categories.map((cat) => {
            const isSelected = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`features-cat-pill${isSelected ? ' is-active' : ''}`}
                onClick={() => selectCategory(cat.id)}
              >
                <span>{cat.label}</span>
                <small>{cat.slugs.length}</small>
              </button>
            );
          })}
        </div>

        {/* 2. Compact Staggered Hexagonal Tiles */}
        <div key={activeCategory} className="features-hex-grid" role="tablist" aria-label={currentCat.label}>
          {safeList.map((section, index) => {
            const Icon = featureIcons[section.icon] || Shield;
            const isActive = clampedIndex === index;
            return (
              <button
                key={section.slug || section.title}
                type="button"
                role="tab"
                aria-selected={isActive}
                style={{ '--stagger-idx': index }}
                className={`features-hex-tile${isActive ? ' is-active' : ''}`}
                onClick={() => setActiveIndex(index)}
              >
                <span className="features-hex-icon-wrap" aria-hidden="true">
                  <span className="public-orbit-hex-shell">
                    <span className="public-orbit-hex-inner">
                      <Icon size={20} strokeWidth={1.7} />
                    </span>
                  </span>
                </span>
                <span className="features-hex-title">{section.title}</span>
              </button>
            );
          })}
        </div>

        {/* 3. Cover-Flow / Focus Carousel */}
        <div className="features-coverflow">
          <div className="features-coverflow-track">
            {prevSection ? (
              <button
                type="button"
                className="features-coverflow-side is-prev"
                onClick={() => setActiveIndex(clampedIndex - 1)}
                aria-label={prevSection.title}
              >
                <span className="features-coverflow-side-num">{padNum(clampedIndex)}</span>
                <strong>{prevSection.title}</strong>
                <small>{prevSection.tag}</small>
              </button>
            ) : <div className="features-coverflow-spacer" aria-hidden="true" />}

            <article
              key={activeSection.slug || activeSection.title}
              id="public-feature-stage-panel"
              role="tabpanel"
              className="public-features-stage features-coverflow-center"
            >
              <div className="public-features-stage-top">
                <div className="public-features-stage-badge">
                  <span className="public-features-stage-icon"><ActiveIcon size={20} strokeWidth={1.7} aria-hidden="true" /></span>
                  <span className="public-features-stage-num">{`${padNum(clampedIndex + 1)} / ${padNum(safeList.length)}`}</span>
                </div>
                <span className="public-features-stage-tag">{activeSection.tag}</span>
              </div>

              <h3 className="public-features-stage-title">{activeSection.title}</h3>
              <p className="public-features-stage-desc">{activeSection.description}</p>

              <ul className="public-features-stage-points">
                {activeSection.points.map((point) => (
                  <li key={point}>
                    <Check size={16} aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="public-features-stage-actions">
                <a
                  className="public-feature-guide-cta"
                  href={`/features/${activeSection.slug}`}
                  onClick={(event) => goFeature(event, activeSection.slug)}
                >
                  <span>{page.readFullGuide || (copy.isArabic ? 'الشرح الكامل وكيفية التفعيل' : 'Full guide & how to enable')}</span>
                  <DirectionArrow size={15} aria-hidden="true" />
                </a>
              </div>

              <div className="public-features-stage-nav">
                <button
                  type="button"
                  className="public-features-nav-btn"
                  disabled={clampedIndex === 0}
                  onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
                >
                  <BackArrow size={14} aria-hidden="true" />
                  {copy.isArabic ? 'السابق' : 'Previous'}
                </button>
                <button
                  type="button"
                  className="public-features-nav-btn"
                  disabled={clampedIndex === safeList.length - 1}
                  onClick={() => setActiveIndex((prev) => Math.min(safeList.length - 1, prev + 1))}
                >
                  {copy.isArabic ? 'التالي' : 'Next'}
                  <DirectionArrow size={14} aria-hidden="true" />
                </button>
              </div>
            </article>

            {nextSection ? (
              <button
                type="button"
                className="features-coverflow-side is-next"
                onClick={() => setActiveIndex(clampedIndex + 1)}
                aria-label={nextSection.title}
              >
                <span className="features-coverflow-side-num">{padNum(clampedIndex + 2)}</span>
                <strong>{nextSection.title}</strong>
                <small>{nextSection.tag}</small>
              </button>
            ) : <div className="features-coverflow-spacer" aria-hidden="true" />}
          </div>
        </div>

        <aside className="public-info-notice">
          <span className="public-info-notice-icon"><AlertTriangle size={19} aria-hidden="true" /></span>
          <div><h3>{page.noteTitle}</h3><p>{page.note}</p></div>
        </aside>
      </section>
    </main>
  );
}

function FeatureStageDiagram({ stage, feature, Icon, isArabic }) {
  if (stage === 'discord') {
    const labels = isArabic
      ? ['حدث في Discord', 'تحليل Argus الفوري', 'استجابة وحماية']
      : ['Discord Event', 'Argus Real-Time Engine', 'Containment & Alert'];
    return (
      <div className="blueprint-diagram is-discord" aria-hidden="true">
        <div className="blueprint-pipeline">
          <div className="blueprint-node is-source">
            <span className="blueprint-node-ring" />
            <Radio size={18} />
            <small>{labels[0]}</small>
          </div>
          <div className="blueprint-beam"><span className="blueprint-pulse" /></div>
          <div className="blueprint-node is-engine">
            <span className="blueprint-node-ring" />
            <Icon size={20} />
            <small>{labels[1]}</small>
          </div>
          <div className="blueprint-beam is-delayed"><span className="blueprint-pulse" /></div>
          <div className="blueprint-node is-action">
            <span className="blueprint-node-ring" />
            <ShieldCheck size={18} />
            <small>{labels[2]}</small>
          </div>
        </div>
      </div>
    );
  }

  if (stage === 'enable') {
    const cmd = feature.detail?.commands?.[0] || '/setup';
    return (
      <div className="blueprint-diagram is-enable" aria-hidden="true">
        <div className="blueprint-activation">
          <div className="blueprint-switch-demo">
            <span className="blueprint-switch-label">{isArabic ? 'حالة الحماية' : 'Protection'}</span>
            <span className="blueprint-switch-track"><span className="blueprint-switch-knob" /></span>
            <span className="blueprint-switch-badge">{isArabic ? 'مفعّل' : 'ACTIVE'}</span>
          </div>
          <div className="blueprint-beam"><span className="blueprint-pulse" /></div>
          <div className="blueprint-cmd-demo">
            <Terminal size={15} />
            <code>{cmd}</code>
            <span className="blueprint-cursor" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="blueprint-diagram is-overview" aria-hidden="true">
      <div className="blueprint-radar">
        <span className="blueprint-radar-wave is-one" />
        <span className="blueprint-radar-wave is-two" />
        <span className="blueprint-radar-sweep" />
        <span className="blueprint-radar-core">
          <Icon size={26} strokeWidth={1.7} />
        </span>
      </div>
    </div>
  );
}

function FeatureDetailPage({ copy, featureSlug, onNavigate, onLogin }) {
  const page = copy.features;
  const DirectionArrow = copy.isArabic ? ArrowLeft : ArrowRight;
  const BackArrow = copy.isArabic ? ArrowRight : ArrowLeft;
  const index = Math.max(0, page.sections.findIndex((item) => item.slug === featureSlug));
  const feature = page.sections[index] || page.sections[0];
  const Icon = featureIcons[feature.icon] || Shield;
  const prevFeature = index > 0 ? page.sections[index - 1] : null;
  const nextFeature = index < page.sections.length - 1 ? page.sections[index + 1] : null;
  const detail = feature.detail || {};
  const [stage, setStage] = useState('overview');
  const [copiedCmd, setCopiedCmd] = useState('');

  useEffect(() => {
    setStage('overview');
    setCopiedCmd('');
  }, [featureSlug]);

  const stages = [
    { id: 'overview', num: '01', label: copy.isArabic ? 'التعريف' : 'Overview' },
    { id: 'discord', num: '02', label: copy.isArabic ? 'داخل Discord' : 'In Discord' },
    { id: 'enable', num: '03', label: copy.isArabic ? 'التفعيل' : 'Activation' }
  ];
  const activeStageIndex = Math.max(0, stages.findIndex((s) => s.id === stage));

  const goTo = (event, path) => {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate(path);
  };

  const copyCommand = async (cmd) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(cmd);
      window.setTimeout(() => setCopiedCmd(''), 1800);
    } catch {
      // Clipboard may be restricted in non-HTTPS previews.
    }
  };

  return (
    <main className="public-info-main blueprint-page">
      <div className="blueprint-layout">
        <aside className="blueprint-sticky">
          <a className="public-info-breadcrumb" href="/features" onClick={(event) => goTo(event, '/features')}>
            <BackArrow size={14} aria-hidden="true" />
            {page.backToFeatures || copy.featuresLink}
            <span>/</span>
            <strong>{feature.title}</strong>
          </a>

          <div className="blueprint-hex-badge" aria-hidden="true">
            <span className="public-orbit-hex-shell">
              <span className="public-orbit-hex-inner">
                <Icon size={32} strokeWidth={1.65} />
              </span>
            </span>
          </div>

          <span className="public-features-stage-tag">{feature.tag}</span>
          <h1 className="blueprint-title">{feature.title}</h1>
          <p className="blueprint-lead">{feature.description}</p>

          <div className="blueprint-actions">
            <button type="button" className="landing-primary-button" onClick={onLogin}>
              <span>{page.openDashboard || copy.dashboardButton}</span>
              <DirectionArrow size={15} aria-hidden="true" />
            </button>
            <a className="landing-secondary-button" href="/features" onClick={(event) => goTo(event, '/features')}>
              <BackArrow size={15} aria-hidden="true" />
              <span>{page.backToFeatures || copy.featuresLink}</span>
            </a>
          </div>

          <div className="blueprint-divider" />

          <div className="blueprint-meta-list">
            {detail.dashboardPath && (
              <div className="blueprint-meta-row">
                <small>{page.dashboardLocationLabel || (copy.isArabic ? 'المسار في لوحة التحكم' : 'Dashboard path')}</small>
                <strong>{detail.dashboardPath}</strong>
              </div>
            )}
            {Array.isArray(detail.commands) && detail.commands.length > 0 && (
              <div className="blueprint-meta-row">
                <small>{page.discordCommandsLabel || (copy.isArabic ? 'أوامر ديسكورد' : 'Discord commands')}</small>
                <div className="blueprint-cmd-list">
                  {detail.commands.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      className={`blueprint-cmd-chip${copiedCmd === cmd ? ' is-copied' : ''}`}
                      onClick={() => copyCommand(cmd)}
                      title={copy.isArabic ? 'نسخ الأمر' : 'Copy command'}
                    >
                      <code>{cmd}</code>
                      {copiedCmd === cmd ? <Check size={12} aria-hidden="true" /> : <Clipboard size={12} aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        <section className="blueprint-stream" aria-label={feature.title}>
          <div className="blueprint-tabs" role="tablist" aria-label={feature.title} data-active-index={activeStageIndex}>
            <span className="blueprint-tab-indicator" aria-hidden="true" />
            {stages.map((item) => {
              const active = item.id === stage;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`blueprint-tab${active ? ' is-active' : ''}`}
                  onClick={() => setStage(item.id)}
                >
                  <span className="blueprint-tab-num">{item.num}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div key={`${feature.slug}-${stage}`} className="blueprint-stage-body" role="tabpanel">
            <FeatureStageDiagram stage={stage} feature={feature} Icon={Icon} isArabic={copy.isArabic} />

            <div className="blueprint-divider" />

            {stage === 'overview' && (
              <div className="blueprint-content">
                <div className="blueprint-heading-row">
                  <span className="blueprint-ghost-num">01</span>
                  <h2>{page.whatIsItTitle || (copy.isArabic ? 'ما هي هذه الميزة؟' : 'What is this feature?')}</h2>
                </div>
                <p className="blueprint-prose">{detail.whatIsIt || feature.description}</p>
                <div className="blueprint-divider is-subtle" />
                <ul className="blueprint-points">
                  {feature.points.map((point) => (
                    <li key={point}>
                      <span className="blueprint-point-dot" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {stage === 'discord' && (
              <div className="blueprint-content">
                <div className="blueprint-heading-row">
                  <span className="blueprint-ghost-num">02</span>
                  <h2>{page.howInDiscordTitle || (copy.isArabic ? 'كيف تعمل داخل ديسكورد؟' : 'How does it work in Discord?')}</h2>
                </div>
                <ol className="blueprint-timeline">
                  {(detail.howInDiscord || []).map((step, stepIdx) => (
                    <li key={step}>
                      <span className="blueprint-timeline-num">{`0${stepIdx + 1}`}</span>
                      <p>{step}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {stage === 'enable' && (
              <div className="blueprint-content">
                <div className="blueprint-heading-row">
                  <span className="blueprint-ghost-num">03</span>
                  <h2>{page.howToEnableTitle || (copy.isArabic ? 'كيفية التفعيل ومن أين؟' : 'How to enable & where from')}</h2>
                </div>
                <ol className="blueprint-timeline">
                  {(detail.howToEnable || []).map((step, stepIdx) => (
                    <li key={step}>
                      <span className="blueprint-timeline-num">{`0${stepIdx + 1}`}</span>
                      <p>{step}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div className="blueprint-stage-footer">
              <button
                type="button"
                className="public-features-nav-btn"
                disabled={activeStageIndex === 0}
                onClick={() => setStage(stages[Math.max(0, activeStageIndex - 1)].id)}
              >
                <BackArrow size={14} aria-hidden="true" />
                {copy.isArabic ? 'المرحلة السابقة' : 'Previous stage'}
              </button>
              <button
                type="button"
                className="public-features-nav-btn"
                disabled={activeStageIndex === stages.length - 1}
                onClick={() => setStage(stages[Math.min(stages.length - 1, activeStageIndex + 1)].id)}
              >
                {copy.isArabic ? 'المرحلة التالية' : 'Next stage'}
                <DirectionArrow size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="blueprint-divider" />

          <nav className="blueprint-pager" aria-label={page.label}>
            {prevFeature ? (
              <a className="blueprint-pager-link" href={`/features/${prevFeature.slug}`} onClick={(event) => goTo(event, `/features/${prevFeature.slug}`)}>
                <BackArrow size={15} aria-hidden="true" />
                <span>
                  <small>{copy.isArabic ? 'الميزة السابقة' : 'Previous feature'}</small>
                  <strong>{prevFeature.title}</strong>
                </span>
              </a>
            ) : <span />}
            {nextFeature ? (
              <a className="blueprint-pager-link is-next" href={`/features/${nextFeature.slug}`} onClick={(event) => goTo(event, `/features/${nextFeature.slug}`)}>
                <span>
                  <small>{copy.isArabic ? 'الميزة التالية' : 'Next feature'}</small>
                  <strong>{nextFeature.title}</strong>
                </span>
                <DirectionArrow size={15} aria-hidden="true" />
              </a>
            ) : <span />}
          </nav>
        </section>
      </div>
    </main>
  );
}

function PrivacyPage({ copy, legalDoc = 'privacy', onNavigate }) {
  const page = copy.privacy;
  const docsMap = page.docs || {};
  const docList = ['privacy', 'terms', 'data-retention', 'security']
    .map((key) => docsMap[key])
    .filter(Boolean);
  const activeDoc = docsMap[legalDoc] || docsMap.privacy || {};
  const activeCards = activeDoc.cards || page.cards;
  const activeEyebrow = activeDoc.eyebrow || page.eyebrow;
  const activeTitle = activeDoc.title || page.title;
  const activeIntro = activeDoc.intro || page.intro;
  const activePromise = activeDoc.promise || page.promise;

  const DirectionArrow = copy.isArabic ? ArrowLeft : ArrowRight;
  const BackArrow = copy.isArabic ? ArrowRight : ArrowLeft;
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [legalDoc]);

  useEffect(() => {
    const sections = activeCards.map((_, idx) => document.getElementById(`privacy-sec-${idx}`)).filter(Boolean);
    if (!sections.length || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) {
          const idx = Number(visible[0].target.dataset.index);
          if (Number.isInteger(idx)) setActiveIndex(idx);
        }
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: 0.05 }
    );
    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [activeCards]);

  const jumpTo = (index) => {
    setActiveIndex(index);
    const el = document.getElementById(`privacy-sec-${index}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const goDoc = (event, path) => {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="public-info-main public-privacy-main">
      {docList.length > 0 && (
        <nav className="trust-hub-nav" aria-label={page.centerLabel || copy.privacyLink}>
          <div className="trust-hub-nav-inner">
            <span className="trust-hub-label">{page.centerLabel || copy.privacyLink}</span>
            <div className="trust-hub-links">
              {docList.map((doc) => {
                const isCurrent = doc.slug === (activeDoc.slug || 'privacy');
                return (
                  <a
                    key={doc.slug}
                    href={doc.path}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`trust-hub-link${isCurrent ? ' is-active' : ''}`}
                    onClick={(event) => goDoc(event, doc.path)}
                  >
                    <strong>{doc.navTitle}</strong>
                    <small>{doc.navDesc}</small>
                  </a>
                );
              })}
            </div>
          </div>
        </nav>
      )}

      <section className="public-info-hero public-privacy-hero">
        <div className="public-info-hero-copy">
          <a className="public-info-breadcrumb" href="/" onClick={(event) => goDoc(event, '/')}>
            <BackArrow size={14} aria-hidden="true" />
            {copy.home}
            <span>/</span>
            {copy.privacyLink}
            {activeDoc.navTitle && (
              <>
                <span>/</span>
                <strong>{activeDoc.navTitle}</strong>
              </>
            )}
          </a>
          <p className="landing-eyebrow"><span />{activeEyebrow}</p>
          <h1>{activeTitle}</h1>
          <p className="public-info-intro">{activeIntro}</p>
          <div className="public-privacy-promise"><ShieldCheck size={18} aria-hidden="true" /><span>{activePromise}</span></div>
        </div>
        <div className="public-privacy-hero-visual" aria-hidden="true">
          <OrbitingShield className="public-orbit-shield-privacy" variant="privacy" />
        </div>
      </section>

      <section className="public-info-section public-privacy-spec" aria-label={activeEyebrow}>
        <aside className="public-privacy-toc">
          <div className="public-privacy-toc-head">
            <p className="landing-eyebrow"><span />{activeEyebrow}</p>
            <span className="public-info-section-count">0{activeCards.length}</span>
          </div>
          <nav className="public-privacy-toc-nav" aria-label={activeEyebrow}>
            {activeCards.map((card, index) => (
              <button
                key={card.title}
                type="button"
                className={activeIndex === index ? 'is-active' : ''}
                onClick={() => jumpTo(index)}
              >
                <span className="public-privacy-toc-num">0{index + 1}</span>
                <span>{card.title}</span>
              </button>
            ))}
          </nav>
        </aside>

        <div className="public-privacy-editorial">
          <div className="public-privacy-rows">
            {activeCards.map((card, index) => {
              const Icon = privacyIcons[card.icon] || Database;
              return (
                <article
                  id={`privacy-sec-${index}`}
                  data-index={index}
                  className={`public-privacy-row${activeIndex === index ? ' is-active' : ''}`}
                  key={card.title}
                >
                  <div className="public-privacy-row-meta">
                    <div className="public-privacy-row-num-wrap">
                      <span className="public-privacy-row-num">0{index + 1}</span>
                      <span className="public-privacy-row-icon"><Icon size={18} strokeWidth={1.7} aria-hidden="true" /></span>
                    </div>
                    <h2>{card.title}</h2>
                  </div>
                  <div className="public-privacy-row-body">
                    <p className="public-privacy-row-desc">{card.description}</p>
                    <ul className="public-privacy-points">
                      {card.points.map((point) => <li key={point}><Check size={15} aria-hidden="true" /><span>{point}</span></li>)}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>

          <aside className="public-info-notice public-privacy-notice">
            <span className="public-info-notice-icon"><LockKeyhole size={19} aria-hidden="true" /></span>
            <div><h3>{page.noteTitle}</h3><p>{page.note}</p></div>
            <a href="/features" onClick={(event) => goDoc(event, '/features')}>{copy.featuresLink}<DirectionArrow size={14} aria-hidden="true" /></a>
          </aside>
        </div>
      </section>
    </main>
  );
}

function SetupPage({ copy, onNavigate }) {
  const page = copy.setup;
  const BackArrow = copy.isArabic ? ArrowRight : ArrowLeft;
  const DirectionArrow = copy.isArabic ? ArrowLeft : ArrowRight;
  const [doneSteps, setDoneSteps] = useState(new Set());
  const [copyFeedback, setCopyFeedback] = useState(null);

  const toggleDone = (index) =>
    setDoneSteps((prev) => {
      const next = new Set(prev);
      next.has(index) ? next.delete(index) : next.add(index);
      return next;
    });

  const copyCommand = async (command) => {
    try {
      await navigator.clipboard.writeText(command);
      setCopyFeedback({ command, status: 'copied' });
      setTimeout(() => setCopyFeedback(null), 2000);
    } catch {
      setCopyFeedback({ command, status: 'error' });
    }
  };

  const donePct = Math.round((doneSteps.size / page.steps.length) * 100);

  return (
    <main className="public-info-main public-setup-main">
      <section className="public-info-hero public-setup-hero">
        <div className="public-info-hero-copy">
          <a className="public-info-breadcrumb" href="/"><BackArrow size={14} aria-hidden="true" />{copy.home}<span>/</span>{copy.setupLink}</a>
          <p className="landing-eyebrow"><span />{page.eyebrow}</p>
          <h1>{page.title}</h1>
          <p className="public-info-intro">{page.intro}</p>
          <div className="public-setup-hero-actions">
            <a
              className="public-info-hero-link public-setup-invite"
              href="https://discord.com/oauth2/authorize?client_id=1562067365305253950"
              target="_blank"
              rel="noreferrer"
            >
              {copy.isArabic ? 'أضف Argus إلى Discord' : 'Add Argus to Discord'}
              <ExternalLink size={15} aria-hidden="true" />
            </a>
            <a
              className="landing-secondary-button"
              href="/setup/commands"
              onClick={(event) => {
                if (!onNavigate) return;
                event.preventDefault();
                onNavigate('/setup/commands');
              }}
            >
              <Terminal size={15} aria-hidden="true" />
              <span>{page.commandsButton || (copy.isArabic ? 'استعراض جميع أوامر البوت' : 'Explore all bot commands')}</span>
              <DirectionArrow size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="public-info-hero-art" aria-hidden="true"><OrbitingShield variant="setup" /></div>
      </section>

      <section className="public-info-section public-setup-tl-section" aria-label={page.eyebrow}>

        {/* ── Progress bar ── */}
        <div className="public-setup-progress-wrap" role="progressbar" aria-valuenow={doneSteps.size} aria-valuemax={page.steps.length}>
          <span className="public-setup-progress-label">
            {copy.isArabic
              ? `${doneSteps.size} / ${page.steps.length} خطوات مكتملة`
              : `${doneSteps.size} / ${page.steps.length} steps completed`}
          </span>
          <div className="public-setup-progress-track">
            <div className="public-setup-progress-fill" style={{ width: `${donePct}%` }} />
          </div>
        </div>

        {/* ── Vertical Timeline ── */}
        <ol className="public-setup-timeline" aria-label={page.stepsLabel}>
          {page.steps.map((step, index) => {
            const Icon = setupIcons[step.icon] || Shield;
            const done = doneSteps.has(index);
            const isLast = index === page.steps.length - 1;
            const isCopied = copyFeedback?.command === step.command && copyFeedback?.status === 'copied';
            return (
              <li key={step.title} className={`public-setup-tl-item${done ? ' is-done' : ''}`}>
                {/* Node column */}
                <div className="public-setup-tl-node" aria-hidden="true">
                  <span className="public-setup-tl-dot">
                    {done ? <Check size={14} /> : <span>{`0${index + 1}`}</span>}
                  </span>
                  {!isLast && <span className="public-setup-tl-line" />}
                </div>

                {/* Body column */}
                <div className="public-setup-tl-body">
                  <div className="public-setup-tl-header">
                    <span className="public-setup-tl-icon"><Icon size={17} strokeWidth={1.7} aria-hidden="true" /></span>
                    <h2 className="public-setup-tl-title">{step.title}</h2>
                    <button
                      className={`public-setup-tl-done-btn${done ? ' is-done' : ''}`}
                      type="button"
                      onClick={() => toggleDone(index)}
                    >
                      {done
                        ? (copy.isArabic ? '↩ تراجع' : '↩ Undo')
                        : (copy.isArabic ? '✓ تم' : '✓ Mark done')}
                    </button>
                  </div>

                  <p className="public-setup-tl-desc">{step.description}</p>
                  {step.detail && <p className="public-setup-tl-detail">{step.detail}</p>}

                  {step.command && (
                    <div className="public-setup-tl-command">
                      <code>{step.command}</code>
                      <button type="button" className="public-setup-tl-copy-btn" onClick={() => void copyCommand(step.command)}>
                        {isCopied
                          ? <><ClipboardCheck size={15} aria-hidden="true" />{page.copied}</>
                          : <><Clipboard size={15} aria-hidden="true" />{page.copyCommand}</>}
                      </button>
                    </div>
                  )}

                  {step.images?.length > 0 && (
                    <div className="public-setup-tl-images">
                      {step.images.map((image) => (
                        <figure className="public-setup-tl-image" key={image.src}>
                          <a href={image.src} target="_blank" rel="noreferrer" aria-label={`${page.openImage}: ${image.caption}`}>
                            <img src={image.src} alt={image.alt} loading="lazy" />
                            <span><ExternalLink size={13} aria-hidden="true" />{page.openImage}</span>
                          </a>
                          <figcaption>{image.caption}</figcaption>
                        </figure>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {/* ── Asides ── */}
        <div className="public-setup-tl-asides">
          <aside className="public-setup-needs">
            <div className="public-info-notice-icon"><Check size={19} aria-hidden="true" /></div>
            <div>
              <h2>{page.needsTitle}</h2>
              <ul>
                {page.needs.map((item) => <li key={item}><Check size={15} aria-hidden="true" /><span>{item}</span></li>)}
              </ul>
            </div>
          </aside>
          <aside className="public-info-notice public-setup-warning">
            <span className="public-info-notice-icon"><AlertTriangle size={19} aria-hidden="true" /></span>
            <div><h2>{page.warningTitle}</h2><p>{page.warning}</p></div>
          </aside>
        </div>
      </section>
    </main>
  );
}

function SetupCommandsPage({ copy, onNavigate }) {
  const page = copy.commandsPage || publicPagesCopy.en.commandsPage;
  const BackArrow = copy.isArabic ? ArrowRight : ArrowLeft;
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [copiedCmd, setCopiedCmd] = useState('');

  const featuredItems = page.items.filter((item) => item.featured);
  const normalizedQuery = query.trim().toLowerCase();
  const filteredItems = page.items.filter((item) => {
    const matchesCat = category === 'all' || item.category === category;
    if (!matchesCat) return false;
    if (!normalizedQuery) return true;
    return (
      item.cmd.toLowerCase().includes(normalizedQuery)
      || item.summary.toLowerCase().includes(normalizedQuery)
      || item.why.toLowerCase().includes(normalizedQuery)
    );
  });

  const copyCmd = async (cmd) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(cmd);
      window.setTimeout(() => setCopiedCmd(''), 1800);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts.
    }
  };

  const goSetup = (event) => {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate('/setup');
  };

  return (
    <main className="public-info-main commands-page-main">
      <section className="public-info-hero public-setup-hero">
        <div className="public-info-hero-copy">
          <a className="public-info-breadcrumb" href="/setup" onClick={goSetup}>
            <BackArrow size={14} aria-hidden="true" />
            {page.backToSetup}
            <span>/</span>
            <strong>{page.eyebrow}</strong>
          </a>
          <p className="landing-eyebrow"><span />{page.eyebrow}</p>
          <h1>{page.title}</h1>
          <p className="public-info-intro">{page.intro}</p>
          <a className="landing-secondary-button" href="/setup" onClick={goSetup}>
            <BackArrow size={15} aria-hidden="true" />
            <span>{page.backToSetup}</span>
          </a>
        </div>
        <div className="public-info-hero-art" aria-hidden="true">
          <OrbitingShield variant="setup" />
        </div>
      </section>

      <section className="commands-section" aria-labelledby="commands-featured-title">
        <div className="public-info-section-heading">
          <p className="landing-eyebrow" id="commands-featured-title"><span />{page.featuredTitle}</p>
          <span className="public-info-section-count">{`0${featuredItems.length}`}</span>
        </div>

        <div className="commands-featured-grid">
          {featuredItems.map((item) => {
            const isCopied = copiedCmd === item.cmd;
            return (
              <article key={item.cmd} className="commands-featured-card">
                <div className="commands-card-top">
                  <button
                    type="button"
                    className={`blueprint-cmd-chip${isCopied ? ' is-copied' : ''}`}
                    onClick={() => copyCmd(item.cmd)}
                  >
                    <code>{item.cmd}</code>
                    {isCopied ? <Check size={12} aria-hidden="true" /> : <Clipboard size={12} aria-hidden="true" />}
                  </button>
                  <span className="commands-perm-badge">{item.permission}</span>
                </div>
                <p className="commands-summary">{item.summary}</p>
                <div className="commands-why-box">
                  <small>{page.whyLabel}</small>
                  <p>{item.why}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="commands-section" aria-labelledby="commands-all-title">
        <div className="public-info-section-heading">
          <p className="landing-eyebrow" id="commands-all-title"><span />{page.allTitle}</p>
          <span className="public-info-section-count">{String(filteredItems.length).padStart(2, '0')}</span>
        </div>

        <div className="commands-toolbar">
          <div className="commands-search-wrap">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={page.searchPlaceholder}
              aria-label={page.searchPlaceholder}
            />
          </div>
          <div className="commands-cat-pills" role="tablist" aria-label={page.allTitle}>
            {page.categories.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`features-cat-pill${active ? ' is-active' : ''}`}
                  onClick={() => setCategory(cat.id)}
                >
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <p className="commands-empty">{page.emptySearch}</p>
        ) : (
          <div className="commands-list">
            {filteredItems.map((item) => {
              const isCopied = copiedCmd === item.cmd;
              return (
                <article key={item.cmd} className="commands-row">
                  <div className="commands-row-head">
                    <button
                      type="button"
                      className={`blueprint-cmd-chip${isCopied ? ' is-copied' : ''}`}
                      onClick={() => copyCmd(item.cmd)}
                    >
                      <code>{item.cmd}</code>
                      {isCopied ? <Check size={12} aria-hidden="true" /> : <Clipboard size={12} aria-hidden="true" />}
                    </button>
                    <span className="commands-perm-badge">{item.permission}</span>
                  </div>
                  <div className="commands-row-body">
                    <p className="commands-summary">{item.summary}</p>
                    <p className="commands-why-inline">
                      <strong>{page.whyLabel}: </strong>
                      <span>{item.why}</span>
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export default function PublicInfoPage({ page, featureSlug = null, legalDoc = 'privacy', language, authenticated, onLanguageToggle, onNavigate, onLogin }) {
  const translated = publicPagesCopy[language] || publicPagesCopy.en;
  const copy = { ...translated, isArabic: language === 'ar', currentPage: page, language };
  return (
    <div className={`landing-page public-info-page public-info-page-${page}`} lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <PublicHeader language={language} copy={copy} authenticated={authenticated} onLanguageToggle={onLanguageToggle} onLogin={onLogin} />
      {page === 'privacy'
        ? <PrivacyPage copy={copy} legalDoc={legalDoc} onNavigate={onNavigate} />
        : page === 'setup-commands'
          ? <SetupCommandsPage copy={copy} onNavigate={onNavigate} />
          : page === 'setup'
            ? <SetupPage copy={copy} onNavigate={onNavigate} />
            : featureSlug
              ? <FeatureDetailPage copy={copy} featureSlug={featureSlug} onNavigate={onNavigate} onLogin={onLogin} />
              : <FeaturesPage copy={copy} onNavigate={onNavigate} />}
      <PageFooter copy={copy} language={language} authenticated={authenticated} onLogin={onLogin} />
    </div>
  );
}

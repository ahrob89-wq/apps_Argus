import { ArrowLeft, ArrowRight, LogOut } from 'lucide-react';
import ArgusMark from './ArgusMark.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import UserProfileBadge from './UserProfileBadge.jsx';

export default function ProfileComingSoonPage({ t, language, user, authBusy, onNavigate, onSignOut, onLanguageToggle }) {
  const BackIcon = language === 'ar' ? ArrowRight : ArrowLeft;
  const languageLabel = language === 'ar' ? 'English' : 'العربية';

  return (
    <main className={`guild-selection-page account-coming-soon-page${language === 'ar' ? ' rtl' : ''}`}>
      <header className="route-header guild-selection-header">
        <a className="route-brand" href="/" aria-label={t.dashboardLabel} onClick={(event) => { event.preventDefault(); onNavigate('/'); }}>
          <span><ArgusMark size={21} /></span>Argus<span className="route-brand-period">.</span>
        </a>
        <nav className="guild-selection-actions" aria-label={t.mainNavigation}>
          <UserProfileBadge user={user} ariaLabel={t.account} onNavigate={onNavigate} />
          <ThemeToggle language={language} />
          <button type="button" className="route-home-link" onClick={() => onNavigate('/guilds')}><BackIcon size={14} aria-hidden="true" />{t.backToServers}</button>
          <button type="button" className="route-language-button" onClick={() => onLanguageToggle(language === 'ar' ? 'en' : 'ar')}>{languageLabel}</button>
          <button type="button" className="route-home-link" onClick={onSignOut} disabled={authBusy}><LogOut size={14} aria-hidden="true" />{authBusy ? t.signingOut : t.signOut}</button>
        </nav>
      </header>
      <section className="account-coming-soon-content" aria-labelledby="account-coming-soon-title">
        <div className="account-coming-soon-card">
          <p className="landing-eyebrow"><span />{t.profilePageLabel}</p>
          <h1 id="account-coming-soon-title">{t.profileComingSoon}</h1>
          <p>{t.profileComingSoonDescription}</p>
          <button type="button" className="route-home-link" onClick={() => onNavigate('/guilds')}><BackIcon size={14} aria-hidden="true" />{t.backToServers}</button>
        </div>
      </section>
    </main>
  );
}

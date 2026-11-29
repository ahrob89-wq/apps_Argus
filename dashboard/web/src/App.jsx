import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { checkGuildAccess, getAuthSession, getGuilds, logoutFromDashboard } from './lib/api.js';
import { resolveRoute } from './lib/routes.js';
import { warmDashboardChunks } from './lib/preload.js';
import { translations } from './i18n.js';
import { ContentSkeleton, FullPageSkeleton } from './components/LoadingSkeleton.jsx';
import RavenToast, { showRavenToast } from './components/RavenToast.jsx';
import ArgusChatbot from './components/ArgusChatbot.jsx';

const LandingPage = lazy(() => import('./components/LandingPage.jsx'));
const PublicInfoPage = lazy(() => import('./components/PublicInfoPage.jsx'));
const RoutePage = lazy(() => import('./components/RoutePage.jsx'));
const GuildSelectionPage = lazy(() => import('./components/GuildSelectionPage.jsx'));
const GuildOverviewPage = lazy(() => import('./components/GuildOverviewPage.jsx'));
const GuildAnalyticsPage = lazy(() => import('./components/GuildAnalyticsPage.jsx'));
const GuildTrackingPage = lazy(() => import('./components/GuildTrackingPage.jsx'));
const GuildMembersPage = lazy(() => import('./components/GuildMembersPage.jsx'));
const GuildPermissionsPage = lazy(() => import('./components/GuildPermissionsPage.jsx'));
const GuildEventsPage = lazy(() => import('./components/GuildEventsPage.jsx'));
const GuildReadOnlyPage = lazy(() => import('./components/GuildReadOnlyPage.jsx'));
const AdminHealthPage = lazy(() => import('./components/AdminHealthPage.jsx'));
const AdminControlPage = lazy(() => import('./components/AdminControlPage.jsx'));

function PageLoading() {
  const isArabic = document.documentElement.lang === 'ar';
  return <FullPageSkeleton language={isArabic ? 'ar' : 'en'} />;
}

function firstGuildPage(guild) {
  const permissions = guild?.dashboardPermissions;
  if (!Array.isArray(permissions)) return 'overview';
  if (permissions.includes('overview.view')) return 'overview';
  if (permissions.includes('tracking.view')) return 'tracking';
  if (permissions.includes('members.view')) return 'members';
  if (permissions.includes('events.view')) return 'events';
  if (permissions.includes('settings.view')) return 'settings';
  if (permissions.includes('backups.view')) return 'backups';
  return 'overview';
}

function DashboardApp() {
  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem('argus-dashboard-language') === 'ar' ? 'ar' : 'en';
    } catch {
      return 'en';
    }
  });
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [auth, setAuth] = useState({ status: 'checking', user: null, loginAvailable: true });
  const [authNotice, setAuthNotice] = useState(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [guildList, setGuildList] = useState({ status: 'idle', userId: null, items: [] });
  const [guildAccess, setGuildAccess] = useState({ status: 'idle', guildId: null, guild: null });
  const [guildListReload, setGuildListReload] = useState(0);
  const [guildAccessReload, setGuildAccessReload] = useState(0);
  const authBootstrapStarted = useRef(false);
  const lastAnnouncedGuildRef = useRef(null);
  const route = resolveRoute(pathname);
  const isGuildRoute = route.name === 'guild' || route.name === 'guild-page';
  const currentUserId = auth.user?.id || null;

  const changeLanguage = useCallback((nextLanguage) => {
    const safeLanguage = nextLanguage === 'ar' ? 'ar' : 'en';
    if (safeLanguage === language) return;
    try {
      localStorage.setItem('argus-dashboard-language', safeLanguage);
    } catch {
      // Language still changes for this session when storage is unavailable.
    }

    const applySwitch = () => {
      document.documentElement.lang = safeLanguage;
      document.documentElement.dir = safeLanguage === 'ar' ? 'rtl' : 'ltr';
      setLanguage(safeLanguage);
    };

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReducedMotion && typeof document.startViewTransition === 'function') {
      document.documentElement.classList.add('lang-view-transition');
      const transition = document.startViewTransition(() => {
        flushSync(applySwitch);
      });
      transition.finished.finally(() => {
        document.documentElement.classList.remove('lang-view-transition');
      });
    } else {
      document.documentElement.classList.add('lang-exiting');
      window.setTimeout(() => {
        document.documentElement.classList.remove('lang-exiting');
        document.documentElement.classList.add('lang-transition');
        applySwitch();
        window.setTimeout(() => {
          document.documentElement.classList.remove('lang-transition');
        }, 360);
      }, 130);
    }

    showRavenToast(
      safeLanguage === 'ar' ? 'تم التبديل إلى اللغة العربية.' : 'Switched to English.',
      'info',
      2500
    );
  }, [language]);

  const navigate = useCallback((path, { replace = false } = {}) => {
    if (window.location.pathname !== path) {
      const method = replace ? 'replaceState' : 'pushState';
      window.history[method]({}, '', path);
    }
    setPathname(path);
    window.scrollTo(0, 0);
  }, []);

  const expireSession = useCallback(() => {
    setAuth({ status: 'unauthenticated', user: null, loginAvailable: true });
    setGuildList({ status: 'idle', userId: null, items: [] });
    setGuildAccess({ status: 'idle', guildId: null, guild: null });
    setAuthNotice('expired');
    navigate('/login');
  }, [navigate]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  useEffect(() => {
    if (auth.status !== 'authenticated' || !auth.user) return undefined;
    try {
      if (sessionStorage.getItem('argus-raven-welcomed') === auth.user.id) return undefined;
      sessionStorage.setItem('argus-raven-welcomed', auth.user.id);
    } catch {
      // Proceed for this mount if sessionStorage is unavailable.
    }
    const displayName = auth.user.globalName || auth.user.username || 'Guardian';
    const timer = window.setTimeout(() => {
      showRavenToast(
        language === 'ar'
          ? `أهلاً بك يا ${displayName} — الحارس أرغوس في خدمتك.`
          : `Welcome back, ${displayName} — Argus is watching over your server.`,
        'info',
        4500
      );
    }, 650);
    return () => window.clearTimeout(timer);
  }, [auth.status, auth.user, language]);

  useEffect(() => {
    if (!isGuildRoute || guildAccess.status !== 'authorized' || !guildAccess.guild?.id) return;
    if (lastAnnouncedGuildRef.current === null) {
      lastAnnouncedGuildRef.current = guildAccess.guild.id;
      return;
    }
    if (lastAnnouncedGuildRef.current === guildAccess.guild.id) return;
    lastAnnouncedGuildRef.current = guildAccess.guild.id;
    showRavenToast(
      language === 'ar'
        ? `تم فتح لوحة ${guildAccess.guild.name}.`
        : `Now monitoring ${guildAccess.guild.name}.`,
      'info',
      3000
    );
  }, [guildAccess.guild, guildAccess.status, isGuildRoute, language]);

  useEffect(() => {
    if (!isGuildRoute || guildAccess.status !== 'authorized') return undefined;
    return warmDashboardChunks();
  }, [guildAccess.status, isGuildRoute]);

  useEffect(() => {
    const syncPathname = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', syncPathname);
    return () => window.removeEventListener('popstate', syncPathname);
  }, []);

  useEffect(() => {
    if (authBootstrapStarted.current) return;
    authBootstrapStarted.current = true;

    const loadSession = async () => {
      try {
        const session = await getAuthSession();
        setAuth({
          status: session.authenticated ? 'authenticated' : 'unauthenticated',
          user: session.user || null,
          loginAvailable: Boolean(session.loginAvailable),
          siteAdmin: session.siteAdmin === true
        });
        return session;
      } catch {
        setAuth({ status: 'unavailable', user: null, loginAvailable: true });
        return null;
      }
    };

    const callbackResult = new URL(window.location.href).searchParams.get('auth');
    if (!['complete', 'error', 'denied'].includes(callbackResult)) {
      void loadSession();
      return;
    }

    const callbackUrl = new URL(window.location.href);
    callbackUrl.searchParams.delete('auth');
    window.history.replaceState({}, '', `${callbackUrl.pathname}${callbackUrl.search}${callbackUrl.hash}`);

    if (callbackResult === 'denied') {
      setAuthNotice('denied');
      void loadSession();
      navigate('/login');
      return;
    }

    void loadSession().then((session) => {
      if (callbackResult === 'complete' && session?.authenticated) {
        setAuthNotice('complete');
        navigate('/guilds');
      } else {
        setAuthNotice('error');
        navigate('/login');
      }
    });
  }, [navigate]);

  useEffect(() => {
    if (!['guilds', 'guild', 'admin-health', 'admin-control'].includes(route.name) && !isGuildRoute) return;
    if (auth.status === 'unauthenticated') {
      navigate('/login');
    }
  }, [auth.status, isGuildRoute, navigate, route.name]);

  useEffect(() => {
    if (['admin-health', 'admin-control'].includes(route.name) && auth.status === 'authenticated' && !auth.siteAdmin) navigate('/guilds', { replace: true });
  }, [auth.siteAdmin, auth.status, navigate, route.name]);

  useEffect(() => {
    if (route.name !== 'guilds' || auth.status !== 'authenticated' || !currentUserId) return undefined;
    const controller = new AbortController();
    setGuildList({ status: 'loading', userId: currentUserId, items: [] });
    getGuilds(controller.signal).then((result) => {
      const items = Array.isArray(result.guilds) ? result.guilds : [];
      setGuildList({ status: items.length ? 'ready' : 'empty', userId: currentUserId, items });
    }).catch((error) => {
      if (controller.signal.aborted) return;
      if (error.message === 'AUTHENTICATION_REQUIRED' || error.message === 'SESSION_EXPIRED') {
        expireSession();
        return;
      }
      setGuildList({ status: 'error', userId: currentUserId, items: [], errorCode: error.message });
    });
    return () => controller.abort();
  }, [auth.status, currentUserId, expireSession, guildListReload, navigate, route.name]);

  useEffect(() => {
    if (!isGuildRoute || auth.status !== 'authenticated' || !route.guildId) return undefined;
    const controller = new AbortController();
    setGuildAccess({ status: 'loading', guildId: route.guildId, guild: null });
    checkGuildAccess(route.guildId, controller.signal).then((result) => {
      setGuildAccess({ status: 'authorized', guildId: route.guildId, guild: result.guild });
    }).catch((error) => {
      if (controller.signal.aborted) return;
      if (error.message === 'AUTHENTICATION_REQUIRED' || error.message === 'SESSION_EXPIRED') {
        expireSession();
        return;
      }
      setGuildAccess({
        status: error.message === 'GUILD_ACCESS_DENIED' ? 'denied' : 'error',
        guildId: route.guildId,
        guild: null
      });
    });
    return () => controller.abort();
  }, [auth.status, expireSession, guildAccessReload, isGuildRoute, route.guildId]);

  const beginDiscordLogin = useCallback(() => {
    setAuthBusy(true);
    window.location.assign('/api/v1/auth/discord');
  }, []);

  const signOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await logoutFromDashboard();
      setAuth({ status: 'unauthenticated', user: null, loginAvailable: true });
      setGuildList({ status: 'idle', userId: null, items: [] });
      setGuildAccess({ status: 'idle', guildId: null, guild: null });
      setAuthNotice('logout');
      navigate('/login');
    } catch {
      setAuthNotice('logoutError');
    } finally {
      setAuthBusy(false);
    }
  }, [navigate]);

  if (route.name === 'landing') {
    return <LandingPage language={language} authenticated={auth.status === 'authenticated'} onLanguageToggle={changeLanguage}
      onLogin={() => navigate(auth.status === 'authenticated' ? '/guilds' : '/login')} />;
  }
  if (route.name === 'public-page') {
    return <PublicInfoPage page={route.page} language={language} authenticated={auth.status === 'authenticated'}
      onLanguageToggle={changeLanguage} onLogin={() => navigate(auth.status === 'authenticated' ? '/guilds' : '/login')} />;
  }

  if (route.name === 'guilds' && auth.status === 'authenticated') {
    const state = guildList.userId === currentUserId && guildList.status !== 'idle'
      ? guildList
      : { status: 'loading', userId: currentUserId, items: [] };
      return <GuildSelectionPage language={language} user={auth.user} state={state} authBusy={authBusy} siteAdmin={auth.siteAdmin} onAdminHealth={() => navigate('/admin/health')} onSignOut={signOut} onLanguageToggle={changeLanguage} onRetry={() => setGuildListReload((value) => value + 1)} onSelect={(guildId) => {
        const selectedGuild = state.items.find((item) => item.id === guildId);
        navigate(`/guilds/${guildId}/${firstGuildPage(selectedGuild)}`);
      }} onHome={() => navigate('/')} />;
  }

  const defaultAccessStatus = auth.status === 'unavailable' ? 'error' : auth.status === 'unauthenticated' ? 'unauthenticated' : 'loading';
  const accessForRoute = guildAccess.guildId === route.guildId ? guildAccess : { status: defaultAccessStatus, guildId: route.guildId, guild: null };
  const guildPage = route.page || firstGuildPage(accessForRoute.guild);
  if (auth.status === 'checking' && ['login', 'guilds', 'guild', 'guild-page', 'admin-health', 'admin-control'].includes(route.name)) {
    return <FullPageSkeleton language={language} />;
  }
  if (isGuildRoute && accessForRoute.status === 'loading') {
    return <FullPageSkeleton language={language} />;
  }
  if (isGuildRoute && accessForRoute.status === 'authorized' && guildPage === 'overview') {
    return <GuildOverviewPage key={route.guildId} t={translations[language]} language={language} guild={accessForRoute.guild} user={auth.user} siteAdmin={auth.siteAdmin} onNavigate={navigate} onSwitchServer={() => navigate('/guilds')} onSignOut={signOut} authBusy={authBusy} onLanguageToggle={changeLanguage} onSessionExpired={expireSession} />;
  }
  if (isGuildRoute && guildPage === 'tracking' && accessForRoute.status === 'authorized') {
    return <GuildTrackingPage key={route.guildId} t={translations[language]} language={language} guild={accessForRoute.guild} user={auth.user} siteAdmin={auth.siteAdmin} onNavigate={navigate} onSwitchServer={() => navigate('/guilds')} onSignOut={signOut} authBusy={authBusy} onLanguageToggle={changeLanguage} onSessionExpired={expireSession} />;
  }
  if (isGuildRoute && guildPage === 'members' && accessForRoute.status === 'authorized') {
    return <GuildMembersPage key={route.guildId} t={translations[language]} language={language} guild={accessForRoute.guild} user={auth.user} siteAdmin={auth.siteAdmin} onNavigate={navigate} onSwitchServer={() => navigate('/guilds')} onSignOut={signOut} authBusy={authBusy} onLanguageToggle={changeLanguage} onSessionExpired={expireSession} />;
  }
  if (isGuildRoute && guildPage === 'permissions' && accessForRoute.status === 'authorized') {
    return <GuildPermissionsPage key={route.guildId} t={translations[language]} language={language} guild={accessForRoute.guild} user={auth.user} siteAdmin={auth.siteAdmin} onNavigate={navigate} onSwitchServer={() => navigate('/guilds')} onSignOut={signOut} authBusy={authBusy} onLanguageToggle={changeLanguage} onSessionExpired={expireSession} />;
  }
  if (isGuildRoute && guildPage === 'analytics' && accessForRoute.status === 'authorized') {
    return <GuildAnalyticsPage key={route.guildId} t={translations[language]} language={language} guild={accessForRoute.guild} user={auth.user} siteAdmin={auth.siteAdmin} onNavigate={navigate} onSwitchServer={() => navigate('/guilds')} onSignOut={signOut} authBusy={authBusy} onLanguageToggle={changeLanguage} onSessionExpired={expireSession} />;
  }
  if (isGuildRoute && guildPage === 'events' && accessForRoute.status === 'authorized') {
    return <GuildEventsPage key={route.guildId} t={translations[language]} language={language} guild={accessForRoute.guild} user={auth.user} siteAdmin={auth.siteAdmin} onNavigate={navigate} onSwitchServer={() => navigate('/guilds')} onSignOut={signOut} authBusy={authBusy} onLanguageToggle={changeLanguage} onSessionExpired={expireSession} />;
  }
  if (isGuildRoute && ['settings', 'link-security', 'backups'].includes(guildPage) && accessForRoute.status === 'authorized') {
    return <GuildReadOnlyPage key={`${route.guildId}-${guildPage}`} page={guildPage} t={translations[language]} language={language} guild={accessForRoute.guild} user={auth.user} siteAdmin={auth.siteAdmin} onNavigate={navigate} onSwitchServer={() => navigate('/guilds')} onSignOut={signOut} authBusy={authBusy} onLanguageToggle={changeLanguage} onSessionExpired={expireSession} />;
  }
  if (route.name === 'admin-health' && auth.status === 'authenticated' && auth.siteAdmin) {
    return <AdminHealthPage t={translations[language]} language={language} user={auth.user} onNavigate={navigate} onSignOut={signOut} authBusy={authBusy} onLanguageToggle={changeLanguage} onSessionExpired={expireSession} />;
  }
  if (route.name === 'admin-control' && auth.status === 'authenticated' && auth.siteAdmin) {
    return <AdminControlPage section={route.section || 'overview'} t={translations[language]} language={language} user={auth.user} onNavigate={navigate} onSignOut={signOut} authBusy={authBusy} onLanguageToggle={changeLanguage} onSessionExpired={expireSession} />;
  }
  return <RoutePage route={route} language={language} auth={auth} authNotice={authNotice} authBusy={authBusy} guildAccess={isGuildRoute ? accessForRoute : null} onAccessRetry={() => setGuildAccessReload((value) => value + 1)} onSignIn={beginDiscordLogin} onSignOut={signOut} onGuilds={() => navigate('/guilds')} onLoginPage={() => navigate('/login')} onHome={() => navigate('/')} onLanguageToggle={changeLanguage} />;
}

export default function App() {
  return (
    <>
      <Suspense fallback={<PageLoading />}><DashboardApp /></Suspense>
      <RavenToast />
      <ArgusChatbot />
    </>
  );
}

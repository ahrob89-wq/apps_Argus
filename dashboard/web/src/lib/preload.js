import { prefetchGuildPageData } from './api.js';

const routeLoaders = {
  landing: () => import('../components/LandingPage.jsx'),
  public: () => import('../components/PublicInfoPage.jsx'),
  route: () => import('../components/RoutePage.jsx'),
  guilds: () => import('../components/GuildSelectionPage.jsx'),
  overview: () => import('../components/GuildOverviewPage.jsx'),
  analytics: () => import('../components/GuildAnalyticsPage.jsx'),
  tracking: () => import('../components/GuildTrackingPage.jsx'),
  members: () => import('../components/GuildMembersPage.jsx'),
  permissions: () => import('../components/GuildPermissionsPage.jsx'),
  events: () => import('../components/GuildEventsPage.jsx'),
  settings: () => import('../components/GuildReadOnlyPage.jsx'),
  'link-security': () => import('../components/GuildReadOnlyPage.jsx'),
  backups: () => import('../components/GuildReadOnlyPage.jsx'),
  siteHealth: () => import('../components/AdminHealthPage.jsx'),
  siteControl: () => import('../components/AdminControlPage.jsx')
};

const warmed = new Set();

export function preloadRouteChunk(key) {
  if (!key || warmed.has(key)) return;
  const loader = routeLoaders[key];
  if (!loader) return;
  warmed.add(key);
  void loader().catch(() => {
    warmed.delete(key);
  });
}

export function prefetchSidebarRoute(key, guildId) {
  preloadRouteChunk(key);
  if (guildId) {
    prefetchGuildPageData(guildId, key);
  }
}

export function warmDashboardChunks() {
  const keys = ['overview', 'tracking', 'members', 'events', 'analytics', 'link-security', 'settings', 'backups'];
  const run = () => {
    keys.forEach((key, index) => {
      window.setTimeout(() => preloadRouteChunk(key), index * 160);
    });
  };
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 1500 });
    return () => window.cancelIdleCallback(id);
  }
  const timer = window.setTimeout(run, 650);
  return () => window.clearTimeout(timer);
}

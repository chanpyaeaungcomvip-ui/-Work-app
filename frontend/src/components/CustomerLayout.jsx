import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  History,
  ShoppingBag,
  Headset,
  User,
  Bell,
  Smartphone,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { notificationsApi, authApi } from '../services/api';
import { useBranding } from '../context/BrandingContext';
import { useI18n } from '../context/I18nContext';
import { useAuth } from '../context/AuthContext';
import useMediaSrc from '../hooks/useMediaSrc';

const tabs = [
  { to: '/app', labelKey: 'nav.home', icon: Home, end: true },
  { to: '/app/history', labelKey: 'nav.records', icon: History },
  { to: '/app/tasks', labelKey: 'nav.order', icon: ShoppingBag, fab: true },
  { to: '/app/services', labelKey: 'nav.services', icon: Headset },
  { to: '/app/settings', labelKey: 'nav.me', icon: User },
];

export default function CustomerLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { branding } = useBranding();
  const { t } = useI18n();
  const { user } = useAuth();
  const logoSrc = useMediaSrc(branding.logo_url);
  const [unread, setUnread] = useState(0);
  const isGuest = Boolean(user?.is_guest);
  const hideChrome =
    isGuest ||
    /^\/app\/tasks\/[^/]+$/.test(location.pathname) ||
    location.pathname === '/app/chat';

  useEffect(() => {
    document.title = `${branding.app_name} · User`;
  }, [branding.app_name]);

  useEffect(() => {
    function setAppHeight() {
      const h = window.visualViewport?.height || window.innerHeight;
      document.documentElement.style.setProperty('--app-vh', `${Math.round(h)}px`);
    }
    setAppHeight();
    window.visualViewport?.addEventListener('resize', setAppHeight);
    window.addEventListener('resize', setAppHeight);
    window.addEventListener('orientationchange', setAppHeight);
    return () => {
      window.visualViewport?.removeEventListener('resize', setAppHeight);
      window.removeEventListener('resize', setAppHeight);
      window.removeEventListener('orientationchange', setAppHeight);
    };
  }, []);

  useEffect(() => {
    if (isGuest) return;
    notificationsApi
      .list()
      .then((res) => setUnread(res.data.unread || 0))
      .catch(() => {});
  }, [location.pathname, isGuest]);

  useEffect(() => {
    if (isGuest || !user) return undefined;
    function ping() {
      if (document.visibilityState === 'hidden') return;
      authApi.heartbeat('customer').catch(() => {});
    }
    ping();
    const id = window.setInterval(ping, 25000);
    document.addEventListener('visibilitychange', ping);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', ping);
    };
  }, [isGuest, user?.id]);

  if (isGuest && location.pathname !== '/app/chat') {
    return <Navigate to="/app/chat" replace />;
  }

  return (
    <div className="customer-shell">
      {!hideChrome && (
        <header className="z-30 shrink-0 bg-white px-4 pb-1 pt-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {logoSrc ? (
                <img src={logoSrc} alt="" className="h-8 w-8 rounded-lg object-cover" />
              ) : null}
              <div className="flex min-w-0 flex-col">
                <h1 className="truncate font-display text-[17px] font-extrabold leading-tight tracking-tight text-[#111827]">
                  {branding.app_name}
                </h1>
                {branding.tagline ? (
                  <span className="truncate text-[10px] font-semibold uppercase leading-tight tracking-[0.12em] text-[#6b7280]">
                    {branding.tagline}
                  </span>
                ) : null}
              </div>
            </div>
            <div className="flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => navigate('/app/notifications')}
                className="relative flex h-11 w-11 items-center justify-center rounded-full text-[#374151]"
                aria-label="Notifications"
              >
                <Bell size={22} />
                {unread > 0 && (
                  <span className="absolute right-1.5 top-1.5 min-w-[16px] rounded-full bg-[var(--color-brand)] px-1 text-center text-[10px] font-bold leading-4 text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/download')}
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#374151]"
                aria-label={t('download.title')}
              >
                <Smartphone size={20} />
              </button>
            </div>
          </div>
        </header>
      )}

      <main className={`customer-main ${hideChrome ? 'p-0' : 'px-3 pt-2 pb-[calc(5.25rem+env(safe-area-inset-bottom))]'}`}>
        <Outlet />
      </main>

      {!hideChrome && (
        <nav className="z-40 mx-3 mb-2 w-auto shrink-0 rounded-[26px] border border-[#e8ebf0] bg-white px-1 pt-2 pb-[max(0.35rem,env(safe-area-inset-bottom))] shadow-[0_-6px_18px_rgba(15,23,42,0.08)]">
          <div className="grid grid-cols-5 items-end">
            {tabs.map(({ to, labelKey, icon: Icon, end, fab }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-[52px] flex-col items-center justify-end gap-1 py-1 text-[11px] font-semibold ${
                    fab || isActive ? 'text-[var(--color-brand)]' : 'text-[#8490a0]'
                  }`
                }
              >
                {fab ? (
                  <>
                    <span className="nav-fab-wrap">
                      <span className="nav-fab">
                        <Icon size={22} strokeWidth={2.2} />
                      </span>
                    </span>
                    <span className="whitespace-nowrap">{t(labelKey)}</span>
                  </>
                ) : (
                  <>
                    <Icon size={22} />
                    <span className="whitespace-nowrap">{t(labelKey)}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

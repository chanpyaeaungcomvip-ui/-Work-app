import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageCircle,
  Users,
  ArrowDownToLine,
  ArrowUpFromLine,
  Image,
  Package,
  Crown,
  Settings,
  LogOut,
  Menu,
  X,
  PanelLeft,
  Shield,
  BarChart3,
  UsersRound,
  Volume2,
  VolumeX,
  Bell,
  KeyRound,
  ChevronDown,
  Wrench,
  ScrollText,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminSettingsApi, authApi } from '../services/api';
import { hasPerm, isDeveloper } from '../utils/staffPermissions';
import useCashRequestVoice from '../hooks/useCashRequestVoice';
import LiveClock from './LiveClock';
import { useBranding } from '../context/BrandingContext';
import { ADMIN_LOGIN_PATH } from '../utils/adminGate';
import { formatDuration, sessionStartedAt, shortDevice, useNow } from '../utils/sessionAge';
import { AdminLangSwitch, useAdminI18n } from '../context/AdminI18nContext';

const ADMIN_COLORS = ['#00bdb3', '#e11d48', '#d97706', '#16a34a', '#0d9488', '#2563eb', '#7c3aed', '#111827'];

function darkenHex(hex) {
  const n = hex.slice(1);
  const parts = [0, 2, 4].map((i) => Math.max(0, Math.round(parseInt(n.slice(i, i + 2), 16) * 0.86)));
  return `#${parts.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function headerUsesLightText(hex) {
  const n = hex.slice(1);
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 165;
}

const allLinks = [
  { to: '/admin', labelKey: 'nav.overview', icon: LayoutDashboard, end: true, perm: 'overview' },
  { to: '/admin/customers', labelKey: 'nav.users', icon: Users, perm: 'users.view' },
  { to: '/admin/deposits', labelKey: 'nav.deposits', icon: ArrowDownToLine, perm: 'deposits.view' },
  { to: '/admin/withdrawals', labelKey: 'nav.withdrawals', icon: ArrowUpFromLine, perm: 'withdrawals.view' },
  { to: '/admin/chat', labelKey: 'nav.chat', icon: MessageCircle, perm: 'chat' },
  { to: '/admin/notifications', labelKey: 'nav.notifications', icon: Bell, perm: 'notifications.send' },
  { to: '/admin/analytics', labelKey: 'nav.analytics', icon: BarChart3, perm: 'analytics' },
  { to: '/admin/levels', labelKey: 'nav.levels', icon: Crown, perm: 'levels' },
  { to: '/admin/sub-admins', labelKey: 'nav.subAdmins', icon: Shield, perm: 'subAdmins' },
  { to: '/admin/team-members', labelKey: 'nav.team', icon: UsersRound, leadOnly: true },
  { to: '/admin/banners', labelKey: 'nav.banners', icon: Image, perm: 'banners' },
  { to: '/admin/products', labelKey: 'nav.products', icon: Package, developerOnly: true, perm: 'products.manage' },
  { to: '/admin/access', labelKey: 'nav.access', icon: KeyRound, developerOnly: true },
  { to: '/admin/logs', labelKey: 'nav.logs', icon: ScrollText, perm: 'logs' },
  { to: '/admin/settings', labelKey: 'nav.settings', icon: Settings, perm: 'settings' },
];


const RAIL = 56;
const EXPANDED = 240;

export default function AdminLayout() {
  const { user, logout, setSession } = useAuth();
  const { branding, maintenance } = useBranding();
  const { t } = useAdminI18n();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(() => localStorage.getItem('ts_admin_nav_pin') === '1');
  const [adminColor, setAdminColor] = useState(() => {
    const saved = localStorage.getItem('ts_admin_color') || '';
    return /^#[0-9a-fA-F]{6}$/.test(saved) ? saved.toLowerCase() : '';
  });
  const [colorOpen, setColorOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || null);
  const { enabled: soundOn, toggle: toggleSound } = useCashRequestVoice(user?.id);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwError, setPwError] = useState('');
  const [pwOk, setPwOk] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const menuRef = useRef(null);
  const colorRef = useRef(null);
  const expanded = pinned || hovered;
  const headerLightText = adminColor ? headerUsesLightText(adminColor) : false;
  const isSuper = user?.role === 'admin';
  const isDev = isDeveloper(user);
  const isLead = user?.role === 'staff' && !user?.parent_staff_id;
  const isMember = user?.role === 'staff' && Boolean(user?.parent_staff_id);
  const links = allLinks.filter(
    (l) =>
      (!l.developerOnly || isDev) &&
      (isSuper || isDev || !l.superOnly) &&
      (!l.leadOnly || isLead || isSuper) &&
      (!l.perm || hasPerm(user, l.perm))
  );

  useEffect(() => {
    document.title = `${branding.app_name} · Admin`;
  }, [branding.app_name]);

  useEffect(() => {
    function refresh() {
      adminSettingsApi
        .get()
        .then((res) => setAvatarUrl(res.data.admin_avatar?.url || user?.avatar_url || null))
        .catch(() => {});
    }
    refresh();
    window.addEventListener('admin-settings-updated', refresh);
    return () => window.removeEventListener('admin-settings-updated', refresh);
  }, [user?.avatar_url]);

  function pickAdminColor(value) {
    const hex = String(value || '').trim().toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(hex)) return;
    setAdminColor(hex);
    localStorage.setItem('ts_admin_color', hex);
  }

  function resetAdminColor() {
    setAdminColor('');
    localStorage.removeItem('ts_admin_color');
  }

  function togglePin() {
    const next = !pinned;
    setPinned(next);
    localStorage.setItem('ts_admin_nav_pin', next ? '1' : '0');
  }

  useEffect(() => {
    function onDoc(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
      if (colorRef.current && !colorRef.current.contains(e.target)) setColorOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  function handleLogout() {
    logout();
    navigate(ADMIN_LOGIN_PATH, { replace: true });
  }

  async function savePassword(e) {
    e.preventDefault();
    setPwError('');
    setPwOk('');
    if (pwForm.newPassword.length < 6) {
      setPwError('New password must be at least 6 characters');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirm) {
      setPwError('New passwords do not match');
      return;
    }
    setPwSaving(true);
    try {
      const res = await authApi.updateProfile({
        name: user?.name,
        email: user?.email,
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      if (res.data?.user) setSession(res.data.user, res.data.token);
      setPwOk('Password updated');
      setPwForm({ currentPassword: '', newPassword: '', confirm: '' });
      setTimeout(() => {
        setPwOpen(false);
        setPwOk('');
      }, 900);
    } catch (err) {
      setPwError(err.response?.data?.message || 'Could not change password');
    } finally {
      setPwSaving(false);
    }
  }

  return (
    <div
      className="admin-shell min-h-screen bg-[#eef0f4]"
      style={adminColor ? { '--color-brand': adminColor, '--color-brand-dark': darkenHex(adminColor) } : undefined}
    >
      {/* Desktop hover rail */}
      <div
        className="fixed inset-y-0 left-0 z-40 hidden lg:block"
        style={{ width: expanded ? EXPANDED : RAIL }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <aside
          className="flex h-full flex-col overflow-hidden border-r border-white/5 bg-[#152033] text-white shadow-xl transition-[width] duration-200 ease-out"
          style={{ width: expanded ? EXPANDED : RAIL }}
        >
          <div className={`flex items-center gap-3 px-3 pt-5 ${expanded ? 'justify-between' : 'justify-center'}`}>
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--color-brand)] text-sm font-black">
                {branding.logo_url ? (
                  <img src={branding.logo_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  (branding.app_name || 'S').charAt(0)
                )}
              </div>
              <div
                className={`min-w-0 overflow-hidden transition-all duration-200 ${
                  expanded ? 'w-[140px] opacity-100' : 'w-0 opacity-0'
                }`}
              >
                <p className="truncate font-display text-[15px] font-extrabold leading-tight">
                  <span className="text-[var(--color-brand)]">{branding.app_name}</span>
                </p>
                <p className="truncate text-[10px] text-white/40">
                  {isSuper ? t('role.admin') : isMember ? t('role.member') : t('role.subAdmin')}
                </p>
              </div>
            </div>
            {expanded && (
              <button
                type="button"
                onClick={togglePin}
                title={pinned ? t('nav.unpin') : t('nav.pin')}
                className={`rounded-lg p-1.5 transition ${
                  pinned ? 'bg-white/15 text-white' : 'text-white/40 hover:bg-white/10 hover:text-white'
                }`}
              >
                <PanelLeft size={15} />
              </button>
            )}
          </div>

          <nav className="mt-4 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden px-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {links.map(({ to, labelKey, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                title={t(labelKey)}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-semibold transition ${
                    isActive
                      ? 'bg-[var(--color-brand)] text-white'
                      : 'text-white/55 hover:bg-white/[0.07] hover:text-white'
                  }`
                }
              >
                <Icon size={18} className="shrink-0" />
                <span
                  className={`truncate transition-all duration-200 ${
                    expanded ? 'w-auto opacity-100' : 'w-0 overflow-hidden opacity-0'
                  }`}
                >
                  {t(labelKey)}
                </span>
              </NavLink>
            ))}
          </nav>

          <div className="border-t border-white/5 p-2">
            <button
              type="button"
              title={t('nav.logout')}
              onClick={handleLogout}
              className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-[13px] font-semibold text-white/55 hover:bg-white/[0.07] hover:text-white"
            >
              <LogOut size={18} className="shrink-0" />
              <span
                className={`truncate transition-all duration-200 ${
                  expanded ? 'w-auto opacity-100' : 'w-0 overflow-hidden opacity-0'
                }`}
              >
                {t('nav.logout')}
              </span>
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[260px] bg-[#152033] text-white transition lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col px-3 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <div className="mb-4 flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-[var(--color-brand)] text-sm font-black">
                {branding.logo_url ? (
                  <img src={branding.logo_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  (branding.app_name || 'S').charAt(0)
                )}
              </div>
              <p className="font-display text-base font-extrabold">
                <span className="text-[var(--color-brand)]">{branding.app_name}</span>
              </p>
            </div>
            <button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-1.5 hover:bg-white/10">
              <X size={18} />
            </button>
          </div>
          <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {links.map(({ to, labelKey, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                    isActive ? 'bg-[var(--color-brand)] text-white' : 'text-white/60 hover:bg-white/8 hover:text-white'
                  }`
                }
              >
                <Icon size={17} />
                {t(labelKey)}
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/60 hover:bg-white/8 hover:text-white"
          >
            <LogOut size={16} /> {t('nav.logout')}
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/45 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Main — content stays full width; rail overlays on hover like Cursor */}
      <div className="min-h-screen min-w-0">
        <div className="lg:pl-14">
          <header
            className={`sticky top-0 z-20 flex items-center justify-between gap-1.5 border-b px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:gap-3 sm:px-4 sm:pb-3 lg:px-7 ${
              adminColor ? '' : 'border-[#d7dee8] bg-white shadow-[0_1px_0_rgba(15,23,42,0.04)]'
            }`}
            style={adminColor ? { background: adminColor, borderColor: darkenHex(adminColor) } : undefined}
          >
            <div className="flex min-w-0 items-center gap-1">
              <button
                type="button"
                className={`inline-flex h-11 w-11 items-center justify-center rounded-lg lg:hidden ${
                  headerLightText ? 'text-white hover:bg-white/15' : 'text-[#374151] hover:bg-black/5'
                }`}
                onClick={() => setMobileOpen(true)}
                aria-label={t('nav.menu')}
              >
                <Menu size={22} />
              </button>
              <LiveClock
                className={`hidden font-mono text-[13px] font-semibold tabular-nums md:inline ${
                  headerLightText ? 'text-white' : 'text-[#374151]'
                }`}
              />
            </div>
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <AdminLangSwitch />
              <div className="relative" ref={colorRef}>
                <button
                  type="button"
                  onClick={() => setColorOpen((v) => !v)}
                  title={t('theme.colorTip')}
                  className="inline-flex h-11 items-center gap-1.5 rounded-full border border-black/10 bg-white px-2.5 text-[11px] font-extrabold text-[#374151] shadow-sm"
                >
                  <span
                    className="h-4 w-4 rounded-full border border-black/15"
                    style={{ background: adminColor || branding.primary_color || '#00bdb3' }}
                  />
                  <span className="hidden sm:inline">{t('theme.color')}</span>
                </button>
                {colorOpen && (
                  <div className="absolute right-0 top-12 z-30 w-56 rounded-2xl border border-black/10 bg-white p-3 shadow-xl">
                    <p className="text-[11px] font-semibold leading-snug text-[#6b7280]">{t('theme.colorTip')}</p>
                    <div className="mt-2 grid grid-cols-4 gap-2">
                      {ADMIN_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={c}
                          onClick={() => pickAdminColor(c)}
                          className={`h-8 rounded-lg border ${adminColor === c ? 'border-[#111827] ring-2 ring-[#111827]/20' : 'border-black/10'}`}
                          style={{ background: c }}
                        />
                      ))}
                    </div>
                    <label className="mt-3 flex items-center gap-2 text-[12px] font-semibold text-[#374151]">
                      <input
                        type="color"
                        value={adminColor || (/^#[0-9a-fA-F]{6}$/.test(branding.primary_color || '') ? branding.primary_color : '#00bdb3')}
                        onChange={(e) => pickAdminColor(e.target.value)}
                        className="h-9 w-12 cursor-pointer rounded border border-black/10 bg-white p-1"
                      />
                      <span className="font-mono">{(adminColor || branding.primary_color || '#00bdb3').toLowerCase()}</span>
                    </label>
                    <button
                      type="button"
                      onClick={resetAdminColor}
                      className="mt-2 w-full rounded-lg border border-black/10 py-1.5 text-[12px] font-bold text-[#374151]"
                    >
                      {t('theme.reset')}
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={toggleSound}
                title={soundOn ? t('header.soundOnTip') : t('header.soundOffTip')}
                className={`inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-0 text-[12px] font-bold shadow-sm sm:min-w-0 sm:px-3 ${
                  soundOn
                    ? 'border-black/5 bg-white text-[#0f6b3c]'
                    : 'border-[#fecaca] bg-[#fef2f2] text-[#9b1c1c]'
                }`}
              >
                {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
                <span className="hidden sm:inline">{soundOn ? t('header.soundOn') : t('header.soundOff')}</span>
              </button>
              {hasPerm(user, 'deposits.view') && (
                <Link
                  to="/admin/deposits"
                  title={t('header.deposit')}
                  className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-[#0f766e] px-0 text-[12px] font-bold text-white shadow-sm hover:bg-[#0d9488] sm:min-w-0 sm:px-3"
                >
                  <ArrowDownToLine size={16} />
                  <span className="hidden sm:inline">{t('header.deposit')}</span>
                </Link>
              )}
              {hasPerm(user, 'withdrawals.view') && (
                <Link
                  to="/admin/withdrawals"
                  title={t('header.withdraw')}
                  className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-[#1d4ed8] px-0 text-[12px] font-bold text-white shadow-sm hover:bg-[#2563eb] sm:min-w-0 sm:px-3"
                >
                  <ArrowUpFromLine size={16} />
                  <span className="hidden sm:inline">{t('header.withdraw')}</span>
                </Link>
              )}
              <a
                href="/app"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden rounded-full border border-black/5 bg-white px-3 py-1.5 text-[12px] font-bold text-[#374151] shadow-sm hover:bg-[#fff1f0] md:inline"
              >
                {t('header.userApp')}
              </a>
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-full border border-black/5 bg-white py-0.5 pl-0.5 pr-1 shadow-sm hover:bg-[#fff8f7] sm:gap-2.5 sm:py-1 sm:pl-1 sm:pr-2.5"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#fff1f0] text-xs font-black text-[var(--color-brand)] sm:h-8 sm:w-8">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      (user?.name || 'A').charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="hidden min-w-0 text-left sm:block">
                    <p className="truncate text-[13px] font-bold text-[#111827]">{user?.name}</p>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-brand)]">
                      {isSuper ? t('role.admin') : isMember ? t('role.member') : t('role.subAdmin')}
                      {user?.invite_code ? ` · ${user.invite_code}` : ''}
                    </p>
                    <SessionAgeLine user={user} t={t} />
                  </div>
                  <ChevronDown size={14} className={`mr-1 hidden text-[#9ca3af] transition sm:block ${menuOpen ? 'rotate-180' : ''}`} />
                </button>
                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 z-30 mt-2 w-72 overflow-hidden rounded-2xl border border-black/5 bg-white py-1 shadow-lg"
                  >
                    <div className="border-b border-[#f3f4f6] px-3.5 py-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[#9ca3af]">{t('header.thisDevice')}</p>
                      <AccountSession user={user} t={t} />
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setPwError('');
                        setPwOk('');
                        setPwOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-semibold text-[#374151] hover:bg-[#fff1f0]"
                    >
                      <KeyRound size={15} className="text-[var(--color-brand)]" />
                      {t('header.changePassword')}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-semibold text-[#9b1c1c] hover:bg-[#fde8e8]"
                    >
                      <LogOut size={15} />
                      {t('nav.logout')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>
          {maintenance?.enabled && (
            <div className="flex items-center justify-between gap-3 bg-[#9a3412] px-4 py-2 text-[13px] font-semibold text-white lg:px-7">
              <span className="inline-flex items-center gap-2">
                <Wrench size={14} />
                {t('maint.banner', {
                  kind: maintenance.kind === 'repair' ? t('maint.repair') : t('maint.update'),
                })}
              </span>
              {isSuper && (
                <Link to="/admin/settings" className="underline underline-offset-2">
                  {t('nav.settings')}
                </Link>
              )}
            </div>
          )}
          <main className="px-3 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5 lg:px-6 lg:py-5">
            <Outlet />
          </main>
        </div>
      </div>

      {pwOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={savePassword}
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="text-[16px] font-extrabold text-[#111827]">{t('pw.title')}</h2>
                <p className="mt-0.5 text-[12px] text-[#6b7280]">{t('pw.needCurrent')}</p>
              </div>
              <button
                type="button"
                onClick={() => setPwOpen(false)}
                className="rounded-lg p-1 text-[#9ca3af] hover:bg-[#f3f4f6]"
                aria-label={t('pw.close')}
              >
                <X size={18} />
              </button>
            </div>
            {pwError && <p className="mb-3 rounded-xl bg-[#fde8e8] px-3 py-2 text-[12px] text-[#9b1c1c]">{pwError}</p>}
            {pwOk && <p className="mb-3 rounded-xl bg-[#e5f7ed] px-3 py-2 text-[12px] text-[#0f6b3c]">{pwOk}</p>}
            <label className="mb-3 block text-[12px] font-semibold text-[#374151]">
              {t('pw.current')}
              <input
                type="password"
                required
                autoComplete="current-password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2.5 text-[13px] outline-none focus:border-[var(--color-brand)]"
              />
            </label>
            <label className="mb-3 block text-[12px] font-semibold text-[#374151]">
              {t('pw.new')}
              <input
                type="password"
                required
                autoComplete="new-password"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2.5 text-[13px] outline-none focus:border-[var(--color-brand)]"
              />
            </label>
            <label className="mb-4 block text-[12px] font-semibold text-[#374151]">
              {t('pw.confirm')}
              <input
                type="password"
                required
                autoComplete="new-password"
                value={pwForm.confirm}
                onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })}
                className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2.5 text-[13px] outline-none focus:border-[var(--color-brand)]"
              />
            </label>
            <button
              type="submit"
              disabled={pwSaving}
              className="w-full rounded-2xl bg-[var(--color-brand)] py-3 text-[14px] font-extrabold text-white disabled:opacity-60"
            >
              {pwSaving ? t('pw.saving') : t('pw.save')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function SessionAgeLine({ user, t }) {
  const started = sessionStartedAt(user);
  const now = useNow(1000);
  if (!started) return null;
  return (
    <p className="text-[10px] font-semibold tabular-nums text-[#6b7280]">
      {t('header.online', { time: formatDuration(now - started) })}
    </p>
  );
}

function AccountSession({ user, t }) {
  const started = sessionStartedAt(user);
  const now = useNow(1000);
  return (
    <>
      <p className="mt-0.5 text-[18px] font-extrabold tabular-nums text-[#111827]">
        {started ? formatDuration(now - started) : '—'}
      </p>
      <p className="mt-1 text-[11px] text-[#6b7280]">
        {started ? t('header.since', { time: new Date(started).toLocaleString() }) : t('header.loginUnknown')}
      </p>
      <p className="mt-0.5 text-[11px] font-semibold text-[#374151]">
        {shortDevice(user?.last_login_ua)}
        {user?.last_login_ip ? ` · ${user.last_login_ip}` : ''}
      </p>
    </>
  );
}

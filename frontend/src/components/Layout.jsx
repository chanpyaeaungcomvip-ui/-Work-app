import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  ListTodo,
  Users,
  BarChart3,
  LogOut,
  Menu,
  X,
  UserCircle,
  History,
  Bell,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import { notificationsApi } from '../services/api';

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'staff', 'customer'] },
  { to: '/orders', label: 'Orders', icon: ClipboardList, roles: ['admin', 'staff', 'customer'] },
  { to: '/tasks', label: 'Tasks', icon: ListTodo, roles: ['admin', 'staff', 'customer'] },
  { to: '/customers', label: 'User List', icon: Users, roles: ['admin'] },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['admin', 'staff'] },
  { to: '/activity', label: 'Activity', icon: History, roles: ['admin', 'staff'] },
  { to: '/profile', label: 'Profile', icon: UserCircle, roles: ['admin', 'staff', 'customer'] },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { branding } = useBranding();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  const visible = links.filter((link) => link.roles.includes(user?.role));

  useEffect(() => {
    notificationsApi
      .list()
      .then((res) => setUnread(res.data.unread || 0))
      .catch(() => {});
  }, []);

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[260px] transform bg-[#0f1c1a] text-white transition lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col px-5 py-6">
          <div className="mb-10 flex items-center justify-between">
            <div>
              <p className="font-display text-2xl font-extrabold tracking-tight">{branding.app_name}</p>
              <p className="mt-1 text-xs text-white/55">
                {user?.role === 'customer' ? 'Customer Panel' : 'Admin Panel'}
              </p>
            </div>
            <button type="button" className="lg:hidden" onClick={() => setOpen(false)}>
              <X size={20} />
            </button>
          </div>

          <nav className="flex flex-1 flex-col gap-1">
            {visible.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive ? 'bg-[#1f6f5b] text-white' : 'text-white/70 hover:bg-white/8 hover:text-white'
                  }`
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-6 border-t border-white/10 pt-5">
            <p className="text-sm font-semibold">{user?.name}</p>
            <p className="text-xs capitalize text-white/50">{user?.role}</p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-white/70 hover:bg-white/8 hover:text-white"
            >
              <LogOut size={16} />
              Logout
            </button>
          </div>
        </div>
      </aside>

      {open && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#0f1c1a]/8 bg-white/70 px-4 py-3 backdrop-blur lg:px-8">
          <button type="button" className="rounded-lg p-2 hover:bg-[#f3f0ea] lg:hidden" onClick={() => setOpen(true)}>
            <Menu size={20} />
          </button>
          <div className="hidden lg:block">
            <p className="text-sm text-[#0f1c1a]/55">Welcome back</p>
            <p className="font-display text-lg font-bold">{user?.name}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="relative rounded-xl p-2 hover:bg-[#f3f0ea]"
              aria-label="Notifications"
            >
              <Bell size={18} />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 rounded-full bg-[#c45c26] px-1.5 text-[10px] font-bold text-white">
                  {unread}
                </span>
              )}
            </button>
            <div className="rounded-full bg-[#d7ebe4] px-3 py-1 text-xs font-semibold capitalize text-[#155445]">
              {user?.role}
            </div>
          </div>
        </header>

        <main className="px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

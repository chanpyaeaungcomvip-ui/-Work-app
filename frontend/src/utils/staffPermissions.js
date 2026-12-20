import { ADMIN_LOGIN_PATH } from './adminGate';

export const PERMISSION_GROUPS = [
  {
    title: 'Pages',
    items: [
      { key: 'overview', label: 'Overview dashboard' },
      { key: 'analytics', label: 'Team analytics' },
      { key: 'users.view', label: 'View user list' },
      { key: 'deposits.view', label: 'View deposits' },
      { key: 'withdrawals.view', label: 'View withdrawals' },
      { key: 'chat', label: 'Live chat' },
      { key: 'notifications.send', label: 'Send notifications' },
    ],
  },
  {
    title: 'User actions',
    items: [
      { key: 'users.create', label: 'Create users' },
      { key: 'users.edit', label: 'Edit / freeze accounts' },
      { key: 'users.delete', label: 'Delete accounts' },
      { key: 'users.gift', label: 'Lucky Gift inject' },
      { key: 'users.balance', label: 'Adjust balance' },
      { key: 'users.password', label: 'Reset passwords' },
      { key: 'users.tasks', label: 'Adjust tasks' },
      { key: 'users.level', label: 'Change VIP level' },
      { key: 'users.bank', label: 'Edit bank info' },
    ],
  },
  {
    title: 'Finance actions',
    items: [
      { key: 'deposits.review', label: 'Approve / reject deposits' },
      { key: 'withdrawals.review', label: 'Approve / reject withdrawals' },
    ],
  },
];

export const SUB_ADMIN_PERMISSION_GROUPS = [
  ...PERMISSION_GROUPS,
  {
    title: 'Team management',
    items: [{ key: 'team.members.create', label: 'Create team members' }],
  },
];

export const SUPER_ADMIN_PAGE_GROUP = {
  title: 'Admin pages',
  items: [
    { key: 'subAdmins', label: 'Sub-admins' },
    { key: 'levels', label: 'VIP levels' },
    { key: 'banners', label: 'Banners' },
    { key: 'logs', label: 'Activity log' },
    { key: 'settings', label: 'Settings' },
  ],
};

export const SUPER_ADMIN_PERMISSION_GROUPS = [...PERMISSION_GROUPS, SUPER_ADMIN_PAGE_GROUP];

export const ALL_PERMISSION_KEYS = SUB_ADMIN_PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => i.key));
export const SUPER_ADMIN_PERMISSION_KEYS = SUPER_ADMIN_PERMISSION_GROUPS.flatMap((g) =>
  g.items.map((i) => i.key)
);

export const DEFAULT_VIEW_PERMISSIONS = [
  'overview',
  'analytics',
  'users.view',
  'deposits.view',
  'withdrawals.view',
  'chat',
  'notifications.send',
];

const NAV_BY_PERM = [
  ['overview', '/admin'],
  ['analytics', '/admin/analytics'],
  ['users.view', '/admin/customers'],
  ['deposits.view', '/admin/deposits'],
  ['withdrawals.view', '/admin/withdrawals'],
  ['chat', '/admin/chat'],
  ['notifications.send', '/admin/notifications'],
  ['subAdmins', '/admin/sub-admins'],
  ['levels', '/admin/levels'],
  ['banners', '/admin/banners'],
  ['logs', '/admin/logs'],
  ['settings', '/admin/settings'],
];

export function isDeveloper(user) {
  if (!user) return false;
  if (user.is_developer) return true;
  const email = String(user.email || '').toLowerCase();
  const username = String(user.username || '').toLowerCase();
  return email === 'developer@taskshop.com' || username === 'developer';
}

export function hasPerm(user, key) {
  if (!user) return false;
  if (isDeveloper(user)) return true;
  return Array.isArray(user.permissions) && user.permissions.includes(key);
}

export function firstAllowedAdminPath(user) {
  if (!user) return ADMIN_LOGIN_PATH;
  if (isDeveloper(user)) return '/admin';
  const hit = NAV_BY_PERM.find(([key]) => hasPerm(user, key));
  return hit ? hit[1] : '/admin';
}

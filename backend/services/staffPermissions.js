const { isDeveloper } = require('./developerAccess');

const TEAM_MEMBER_CREATE_PERMISSION = 'team.members.create';

const STAFF_PERMISSION_KEYS = [
  'overview',
  'analytics',
  'users.view',
  'users.create',
  'users.edit',
  'users.delete',
  'users.gift',
  'users.balance',
  'users.password',
  'users.tasks',
  'users.level',
  'users.bank',
  'deposits.view',
  'deposits.review',
  'withdrawals.view',
  'withdrawals.review',
  'chat',
  'notifications.send',
];

const SUB_ADMIN_PERMISSION_KEYS = [...STAFF_PERMISSION_KEYS, TEAM_MEMBER_CREATE_PERMISSION];
const ADMIN_PAGE_KEYS = ['settings', 'banners', 'levels', 'logs', 'subAdmins'];
const DEVELOPER_ONLY_KEYS = ['products.manage'];

const PERMISSION_KEYS = [...SUB_ADMIN_PERMISSION_KEYS, ...ADMIN_PAGE_KEYS, ...DEVELOPER_ONLY_KEYS];
const SUPER_ADMIN_DEFAULT = [...STAFF_PERMISSION_KEYS, ...ADMIN_PAGE_KEYS];

const DEFAULT_VIEW = [
  'overview',
  'analytics',
  'users.view',
  'deposits.view',
  'withdrawals.view',
  'chat',
  'notifications.send',
];

function asList(input) {
  if (Array.isArray(input)) return input;
  if (typeof input === 'string') {
    try {
      const parsed = JSON.parse(input);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function filterKeys(input, allowed) {
  const set = new Set(asList(input).map((k) => String(k)));
  return allowed.filter((k) => set.has(k));
}

function sanitizePermissions(input) {
  return filterKeys(input, SUB_ADMIN_PERMISSION_KEYS);
}

function sanitizeAdminPermissions(input) {
  return filterKeys(input, SUPER_ADMIN_DEFAULT);
}

function permissionsForUser(user) {
  if (!user) return [];
  if (isDeveloper(user)) return [...PERMISSION_KEYS];
  if (user.role === 'admin') {
    if (user.staff_permissions == null) return [...SUPER_ADMIN_DEFAULT];
    return sanitizeAdminPermissions(user.staff_permissions);
  }
  if (user.role !== 'staff') return [];
  if (user.staff_permissions == null) return [...DEFAULT_VIEW];
  const permissions = sanitizePermissions(user.staff_permissions);
  return user.parent_staff_id
    ? permissions.filter((key) => key !== TEAM_MEMBER_CREATE_PERMISSION)
    : permissions;
}

function hasPermission(user, key) {
  if (!user) return false;
  if (isDeveloper(user)) return true;
  const perms = Array.isArray(user.permissions) ? user.permissions : permissionsForUser(user);
  return perms.includes(key);
}

module.exports = {
  PERMISSION_KEYS,
  STAFF_PERMISSION_KEYS,
  TEAM_MEMBER_CREATE_PERMISSION,
  ADMIN_PAGE_KEYS,
  DEVELOPER_ONLY_KEYS,
  SUPER_ADMIN_DEFAULT,
  DEFAULT_VIEW,
  sanitizePermissions,
  sanitizeAdminPermissions,
  permissionsForUser,
  hasPermission,
};

const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { hasPermission, permissionsForUser } = require('../services/staffPermissions');
const { isDeveloper } = require('../services/developerAccess');
const { touchLastSeen } = require('../services/presenceService');

const ADMIN_SESSION_SEC = 24 * 60 * 60;

function staffSessionExpired(decoded, role) {
  if (role !== 'admin' && role !== 'staff') return false;
  const iat = Number(decoded?.iat);
  if (!Number.isFinite(iat) || iat <= 0) return true;
  return Math.floor(Date.now() / 1000) - iat >= ADMIN_SESSION_SEC;
}

async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const row = await db.query(
      `SELECT id, role, staff_permissions, parent_staff_id, invite_code, account_status, username, email, is_developer
       FROM users WHERE id = $1`,
      [decoded.id]
    );
    if (!row.rows[0]) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    if (staffSessionExpired(decoded, row.rows[0].role)) {
      return res.status(401).json({ message: 'Session expired. Please log in again.', code: 'SESSION_EXPIRED' });
    }
    const status = row.rows[0].account_status || 'active';
    if (status === 'frozen') {
      return res.status(403).json({ message: 'Account is frozen', code: 'ACCOUNT_FROZEN' });
    }
    if (status === 'banned') {
      return res.status(403).json({
        message: 'Your account is banned. Please contact customer service.',
        code: 'ACCOUNT_BANNED',
      });
    }
    const isGuest = status === 'guest';
    const dbUser = row.rows[0];
    req.user = {
      ...decoded,
      role: dbUser.role,
      parent_staff_id: dbUser.parent_staff_id || null,
      invite_code: dbUser.invite_code || decoded.invite_code || null,
      account_status: status,
      username: dbUser.username,
      email: dbUser.email,
      is_developer: isDeveloper(dbUser),
      is_guest: isGuest,
      permissions: permissionsForUser(dbUser),
    };
    touchLastSeen(req.user.id);
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    next();
  };
}

function rejectGuest(req, res, next) {
  if (req.user?.is_guest || req.user?.account_status === 'guest') {
    return res.status(403).json({ message: 'Guest accounts can only use Live Chat' });
  }
  next();
}

function requirePermission(key) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    if (hasPermission(req.user, key)) return next();
    return res.status(403).json({ message: 'Permission denied' });
  };
}

function requireDeveloper(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  if (!isDeveloper(req.user)) {
    return res.status(403).json({ message: 'Developer access only' });
  }
  next();
}

module.exports = { authenticate, authorize, requirePermission, requireDeveloper, rejectGuest };

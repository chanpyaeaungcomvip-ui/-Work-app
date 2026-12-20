const db = require('../config/database');
const { assertIdent } = require('../utils/sqlSafe');
const { isDeveloper } = require('./developerAccess');

function isSuperAdmin(user) {
  return user && user.role === 'admin';
}

function isSubAdmin(user) {
  return user && user.role === 'staff';
}

function scopedError(message = 'Access denied', status = 403) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/**
 * Super admin: null (no restriction).
 * Sub-admin: customer ids who registered with this invite code,
 * plus their downline (invited_by chain).
 */
async function getDownlineIds(staffId, inviteCode, client = db) {
  const code = String(inviteCode || '').trim();
  const result = await client.query(
    `WITH RECURSIVE downline AS (
       SELECT u.id
       FROM users u
       WHERE u.role = 'customer'
         AND (
           u.invited_by = $1
           OR ($2 <> '' AND TRIM(COALESCE(u.used_invite_code, '')) = $2)
         )
       UNION
       SELECT c.id
       FROM users c
       INNER JOIN downline d ON c.invited_by = d.id
       WHERE c.role = 'customer'
     )
     SELECT id FROM downline`,
    [staffId, code]
  );
  return result.rows.map((r) => Number(r.id));
}

async function getStaffScopeIds(staffId, client = db) {
  const actor = await client.query(
    `SELECT id, invite_code, role, parent_staff_id FROM users WHERE id = $1`,
    [staffId]
  );
  if (!actor.rows[0] || actor.rows[0].role !== 'staff') return [];

  // Team member: only users who used THIS invite (plus their downline)
  if (actor.rows[0].parent_staff_id) {
    return getDownlineIds(staffId, actor.rows[0].invite_code, client);
  }

  // Sub-admin: own users + every team member's users
  const members = await client.query(
    `SELECT id, invite_code FROM users WHERE role = 'staff' AND parent_staff_id = $1`,
    [staffId]
  );
  const groups = await Promise.all([
    getDownlineIds(staffId, actor.rows[0].invite_code, client),
    ...members.rows.map((m) => getDownlineIds(m.id, m.invite_code, client)),
  ]);
  return [...new Set(groups.flat())];
}

function isTeamMember(user) {
  return user && user.role === 'staff' && Boolean(user.parent_staff_id);
}

function isLeadSubAdmin(user) {
  return user && user.role === 'staff' && !user.parent_staff_id;
}

async function getScopedCustomerIds(req, client = db) {
  if (isSuperAdmin(req.user)) return null;

  const actor = await client.query(
    `SELECT id, invite_code, role, parent_staff_id FROM users WHERE id = $1`,
    [req.user.id]
  );
  if (!actor.rows[0] || actor.rows[0].role !== 'staff') {
    throw scopedError();
  }

  return getStaffScopeIds(req.user.id, client);
}

function pushScope(conditions, params, column, ids) {
  if (ids === null) return;
  if (!ids.length) {
    conditions.push('FALSE');
    return;
  }
  const col = assertIdent(column);
  params.push(ids);
  conditions.push(`${col} = ANY($${params.length}::int[])`);
}

async function assertCanManageUser(req, userId, client = db) {
  const id = Number(userId);
  if (!id) throw scopedError('User not found', 404);
  const row = await client.query(
    `SELECT id, role, parent_staff_id, is_developer, email, username FROM users WHERE id = $1`,
    [id]
  );
  if (!row.rows[0]) throw scopedError('User not found', 404);
  const target = row.rows[0];
  if (isDeveloper(target) && !isDeveloper(req.user)) throw scopedError();
  if (isDeveloper(req.user)) return;
  if (isSuperAdmin(req.user)) {
    if (target.role === 'admin' && Number(target.id) !== Number(req.user.id)) throw scopedError();
    return;
  }
  if (target.role === 'staff' && Number(target.parent_staff_id) === Number(req.user.id)) {
    return;
  }
  if (target.role !== 'customer') throw scopedError();
  const ids = await getScopedCustomerIds(req, client);
  if (!ids.includes(id)) throw scopedError();
}

async function denyIfCannotManage(req, res, userId, client = db) {
  try {
    await assertCanManageUser(req, userId, client);
    return false;
  } catch (err) {
    res.status(err.status || 403).json({ message: err.message || 'Access denied' });
    return true;
  }
}

module.exports = {
  isSuperAdmin,
  isDeveloper,
  isSubAdmin,
  isTeamMember,
  isLeadSubAdmin,
  getDownlineIds,
  getStaffScopeIds,
  getScopedCustomerIds,
  pushScope,
  assertCanManageUser,
  denyIfCannotManage,
};

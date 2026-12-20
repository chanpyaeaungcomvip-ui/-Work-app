/** SQL injection guards: identifiers, LIKE wildcards, and enum allowlists. */

const IDENT = /^(?:[a-z_][a-z0-9_]*\.)?[a-z_][a-z0-9_]*$/i;

const SCOPE_COLUMNS = new Set([
  'id',
  'user_id',
  'customer_id',
  'u.id',
  'd.user_id',
  'w.user_id',
  'b.user_id',
  't.customer_id',
  'ct.customer_id',
]);

const USER_ROLES = ['admin', 'staff', 'customer'];
const ACCOUNT_STATUSES = ['active', 'frozen', 'banned'];
const CASH_STATUSES = ['pending', 'approved', 'rejected'];
const TASK_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'];
const ORDER_STATUSES = ['pending', 'approved', 'in_progress', 'completed', 'cancelled'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const BANK_STATUSES = ['pending', 'verified', 'rejected'];

function assertIdent(name) {
  const col = String(name || '');
  if (!IDENT.test(col) || !SCOPE_COLUMNS.has(col)) {
    throw new Error('Invalid SQL identifier');
  }
  return col;
}

function allow(value, list) {
  const s = String(value ?? '').trim();
  return list.includes(s) ? s : null;
}

function toInt(value) {
  const n = Number.parseInt(String(value ?? ''), 10);
  return Number.isSafeInteger(n) ? n : null;
}

/** Escape %, _ and \ so user search cannot widen LIKE matches. */
function likeContains(value) {
  const s = String(value ?? '')
    .slice(0, 80)
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_');
  return `%${s}%`;
}

/** `columns` must be hardcoded SQL expressions — never request input. */
function pushLike(conditions, params, columns, value) {
  const q = String(value ?? '').trim();
  if (!q) return;
  params.push(likeContains(q));
  const i = params.length;
  conditions.push(`(${columns.map((c) => `${c} ILIKE $${i} ESCAPE '\\'`).join(' OR ')})`);
}

function parseYmd(value) {
  const s = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return s;
}

/** `expr` must be a hardcoded SQL timestamp expression. Dates are calendar days in Asia/Yangon. */
function pushDateRange(conditions, params, expr, from, to) {
  let a = parseYmd(from);
  let b = parseYmd(to);
  if (a && b && a > b) {
    const t = a;
    a = b;
    b = t;
  }
  if (a) {
    params.push(a);
    conditions.push(`((${expr}) AT TIME ZONE 'Asia/Yangon')::date >= $${params.length}::date`);
  }
  if (b) {
    params.push(b);
    conditions.push(`((${expr}) AT TIME ZONE 'Asia/Yangon')::date <= $${params.length}::date`);
  }
}

function parsePage(query, defaultLimit = 20, maxLimit = 100) {
  const page = Math.max(1, toInt(query?.page) || 1);
  const limit = Math.min(maxLimit, Math.max(1, toInt(query?.limit) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

module.exports = {
  assertIdent,
  allow,
  toInt,
  likeContains,
  pushLike,
  parseYmd,
  pushDateRange,
  parsePage,
  USER_ROLES,
  ACCOUNT_STATUSES,
  CASH_STATUSES,
  TASK_STATUSES,
  ORDER_STATUSES,
  PRIORITIES,
  BANK_STATUSES,
};

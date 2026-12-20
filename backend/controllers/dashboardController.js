const fs = require('fs');
const os = require('os');
const db = require('../config/database');
const { getScopedCustomerIds, getStaffScopeIds, isSuperAdmin } = require('../services/adminScope');
const { assertIdent } = require('../utils/sqlSafe');

function scopeClause(ids, column) {
  const col = assertIdent(column);
  if (ids === null) return { sql: 'TRUE', params: [] };
  if (!ids.length) return { sql: 'FALSE', params: [] };
  return { sql: `${col} = ANY($1::int[])`, params: [ids] };
}

async function getStats(req, res) {
  try {
    const isCustomer = req.user.role === 'customer';

    if (isCustomer) {
      const [orders, recentOrders, relatedTasks] = await Promise.all([
        db.query(
          `
          SELECT
            COUNT(*)::int AS total_orders,
            COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_orders,
            COUNT(*) FILTER (WHERE status = 'approved')::int AS approved_orders,
            COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress_orders,
            COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_orders,
            COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_orders
          FROM orders
          WHERE customer_id = $1
          `,
          [req.user.id]
        ),
        db.query(
          `
          SELECT id, order_code, title, product_name, status, amount, created_at
          FROM orders
          WHERE customer_id = $1
          ORDER BY created_at DESC
          LIMIT 5
          `,
          [req.user.id]
        ),
        db.query(
          `
          SELECT t.id, t.title, t.status, t.priority, t.due_date, o.order_code
          FROM tasks t
          JOIN orders o ON o.id = t.order_id
          WHERE o.customer_id = $1
          ORDER BY t.created_at DESC
          LIMIT 5
          `,
          [req.user.id]
        ),
      ]);

      return res.json({
        scope: 'customer',
        orders: orders.rows[0],
        tasks: {
          total_tasks: relatedTasks.rows.length,
          pending_tasks: relatedTasks.rows.filter((t) => t.status === 'pending').length,
          in_progress_tasks: relatedTasks.rows.filter((t) => t.status === 'in_progress').length,
          completed_tasks: relatedTasks.rows.filter((t) => t.status === 'completed').length,
        },
        recentOrders: recentOrders.rows,
        recentTasks: relatedTasks.rows,
      });
    }

    const ids = await getScopedCustomerIds(req);
    const cust = scopeClause(ids, 'customer_id');
    const uid = scopeClause(ids, 'user_id');
    const uidUsers = scopeClause(ids, 'id');

    const [
      orders,
      tasks,
      users,
      wallets,
      deposits,
      withdrawals,
      commissions,
      chat,
      levels,
      recentUsers,
      recentDeposits,
      recentWithdrawals,
      recentTasks,
      monthly,
    ] = await Promise.all([
      db.query(
        `
        SELECT
          COUNT(*)::int AS total_orders,
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_orders,
          COUNT(*) FILTER (WHERE status = 'approved')::int AS approved_orders,
          COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress_orders,
          COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_orders,
          COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_orders,
          COALESCE(SUM(amount), 0)::float AS total_amount
        FROM orders
        WHERE ${cust.sql}
        `,
        cust.params
      ),
      db.query(
        `
        SELECT
          COUNT(*)::int AS total_tasks,
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_tasks,
          COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress_tasks,
          COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_tasks,
          COUNT(*) FILTER (WHERE status = 'completed' AND created_at::date = CURRENT_DATE)::int AS completed_today
        FROM tasks
        WHERE ${cust.sql}
        `,
        cust.params
      ),
      db.query(
        `
        SELECT
          COUNT(*) FILTER (WHERE role = 'customer')::int AS customers,
          COUNT(*) FILTER (WHERE role = 'customer' AND COALESCE(account_status,'active') = 'active')::int AS active_customers,
          COUNT(*) FILTER (WHERE role = 'customer' AND COALESCE(account_status,'active') = 'frozen')::int AS frozen_customers,
          COUNT(*) FILTER (WHERE role = 'customer' AND COALESCE(account_status,'active') = 'banned')::int AS banned_customers,
          COUNT(*) FILTER (WHERE role = 'customer' AND created_at::date = CURRENT_DATE)::int AS new_today,
          COUNT(*) FILTER (WHERE role IN ('admin','staff'))::int AS staff
        FROM users
        WHERE ${uidUsers.sql}
        `,
        uidUsers.params
      ),
      db.query(
        `
        SELECT
          COALESCE(SUM(available_balance), 0)::float AS total_available,
          COALESCE(SUM(frozen_balance), 0)::float AS total_frozen,
          COALESCE(SUM(total_commission), 0)::float AS total_commission
        FROM wallets
        WHERE ${uid.sql}
        `,
        uid.params
      ),
      db.query(
        `
        SELECT
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
          COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
          COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected,
          COALESCE(SUM(amount) FILTER (WHERE status = 'pending'), 0)::float AS pending_amount,
          COALESCE(SUM(COALESCE(credited_amount, amount)) FILTER (WHERE status = 'approved'), 0)::float AS approved_amount,
          COALESCE(SUM(COALESCE(credited_amount, amount)) FILTER (WHERE status = 'approved' AND created_at::date = CURRENT_DATE), 0)::float AS approved_today
        FROM deposit_requests
        WHERE ${uid.sql}
        `,
        uid.params
      ),
      db.query(
        `
        SELECT
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
          COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
          COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected,
          COALESCE(SUM(amount) FILTER (WHERE status = 'pending'), 0)::float AS pending_amount,
          COALESCE(SUM(amount) FILTER (WHERE status = 'approved'), 0)::float AS approved_amount,
          COALESCE(SUM(amount) FILTER (WHERE status = 'approved' AND created_at::date = CURRENT_DATE), 0)::float AS approved_today
        FROM withdrawal_requests
        WHERE ${uid.sql}
        `,
        uid.params
      ),
      db.query(
        `
        SELECT
          COUNT(*)::int AS total_records,
          COALESCE(SUM(earned_amount), 0)::float AS total_earned,
          COALESCE(SUM(earned_amount) FILTER (WHERE created_at::date = CURRENT_DATE), 0)::float AS earned_today,
          COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE)::int AS records_today
        FROM commission_records
        WHERE status = 'confirmed' AND ${uid.sql}
        `,
        uid.params
      ),
      db.query(
        `
        SELECT
          COUNT(*)::int AS threads,
          COALESCE((
            SELECT COUNT(*)::int FROM chat_messages m
            JOIN chat_threads ct ON ct.id = m.thread_id
            WHERE m.sender_role = 'customer'
              AND m.read_at IS NULL
              AND ${scopeClause(ids, 'ct.customer_id').sql}
          ), 0)::int AS unread_messages
        FROM chat_threads t
        WHERE ${scopeClause(ids, 't.customer_id').sql}
        `,
        uid.params
      ).catch(() => ({
        rows: [{ threads: 0, unread_messages: 0 }],
      })),
      db.query(
        `
        SELECT l.name, l.code, COUNT(u.id)::int AS users
        FROM levels l
        LEFT JOIN users u ON u.level_id = l.id AND u.role = 'customer' AND ${scopeClause(ids, 'u.id').sql}
        WHERE l.is_active = TRUE
        GROUP BY l.id, l.name, l.code, l.sort_order
        ORDER BY l.sort_order ASC
        `,
        uid.params
      ),
      db.query(
        `
        SELECT id, name, username, phone, email, account_status, created_at
        FROM users
        WHERE role = 'customer' AND ${uidUsers.sql}
        ORDER BY created_at DESC
        LIMIT 8
        `,
        uidUsers.params
      ),
      db.query(
        `
        SELECT d.id, d.amount, d.status, d.created_at, u.username, u.name
        FROM deposit_requests d
        LEFT JOIN users u ON u.id = d.user_id
        WHERE ${scopeClause(ids, 'd.user_id').sql}
        ORDER BY d.created_at DESC
        LIMIT 6
        `,
        uid.params
      ),
      db.query(
        `
        SELECT w.id, w.amount, w.status, w.created_at, u.username, u.name
        FROM withdrawal_requests w
        LEFT JOIN users u ON u.id = w.user_id
        WHERE ${scopeClause(ids, 'w.user_id').sql}
        ORDER BY w.created_at DESC
        LIMIT 6
        `,
        uid.params
      ),
      db.query(
        `
        SELECT t.id, t.title, t.status, t.commission_amount, t.created_at,
               u.username, u.name AS customer_name
        FROM tasks t
        LEFT JOIN users u ON u.id = t.customer_id
        WHERE ${cust.sql}
        ORDER BY t.created_at DESC
        LIMIT 8
        `,
        cust.params
      ),
      db.query(
        `
        SELECT
          TO_CHAR(created_at, 'YYYY-MM') AS month,
          COUNT(*)::int AS orders,
          COALESCE(SUM(amount), 0)::float AS amount
        FROM orders
        WHERE created_at >= CURRENT_DATE - INTERVAL '6 months' AND ${cust.sql}
        GROUP BY 1
        ORDER BY 1
        `,
        cust.params
      ),
    ]);

    res.json({
      scope: 'admin',
      orders: orders.rows[0],
      tasks: tasks.rows[0],
      users: users.rows[0],
      wallets: wallets.rows[0],
      deposits: deposits.rows[0],
      withdrawals: withdrawals.rows[0],
      commissions: commissions.rows[0],
      chat: {
        threads: Number(chat.rows[0]?.threads || 0),
        unread: Number(chat.rows[0]?.unread_messages || 0),
      },
      levels: levels.rows,
      recentUsers: recentUsers.rows,
      recentDeposits: recentDeposits.rows,
      recentWithdrawals: recentWithdrawals.rows,
      recentTasks: recentTasks.rows,
      monthly: monthly.rows,
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ message: 'Failed to load dashboard' });
  }
}

async function getReports(req, res) {
  try {
    const monthly = String(req.query.period || '') === 'monthly';
    const trunc = monthly ? 'month' : 'day';
    const since = monthly ? `INTERVAL '12 months'` : `INTERVAL '30 days'`;

    const [orderReport, taskReport] = await Promise.all([
      db.query(
        `
        SELECT
          DATE_TRUNC('${trunc}', created_at)::date AS period,
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
          COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
          COALESCE(SUM(amount), 0)::float AS amount
        FROM orders
        WHERE created_at >= CURRENT_DATE - ${since}
        GROUP BY 1
        ORDER BY 1
        `
      ),
      db.query(
        `
        SELECT
          DATE_TRUNC('${trunc}', created_at)::date AS period,
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending
        FROM tasks
        WHERE created_at >= CURRENT_DATE - ${since}
        GROUP BY 1
        ORDER BY 1
        `
      ),
    ]);

    res.json({
      period: monthly ? 'monthly' : 'daily',
      orders: orderReport.rows,
      tasks: taskReport.rows,
    });
  } catch (err) {
    console.error('Reports error:', err);
    res.status(500).json({ message: 'Failed to load reports' });
  }
}

async function getTeamAnalytics(req, res) {
  try {
    let ids;
    let staff = null;
    const staffId = req.query.staff_id ? Number(req.query.staff_id) : null;

    if (staffId) {
      const row = await db.query(
        `SELECT id, name, email, username, invite_code, parent_staff_id, role
         FROM users WHERE id = $1 AND role = 'staff'`,
        [staffId]
      );
      if (!row.rows[0]) return res.status(404).json({ message: 'Staff not found' });
      const target = row.rows[0];
      const ownMember = Number(target.parent_staff_id) === Number(req.user.id);
      const self = Number(target.id) === Number(req.user.id);
      if (!isSuperAdmin(req.user) && !ownMember && !self) {
        return res.status(403).json({ message: 'Access denied' });
      }
      staff = target;
      ids = await getStaffScopeIds(target.id);
    } else if (isSuperAdmin(req.user)) {
      ids = null;
    } else {
      ids = await getScopedCustomerIds(req);
      const me = await db.query(
        `SELECT id, name, email, username, invite_code, parent_staff_id FROM users WHERE id = $1`,
        [req.user.id]
      );
      staff = me.rows[0] || null;
    }

    const uid = scopeClause(ids, 'id');
    const userId = scopeClause(ids, 'user_id');
    const cust = scopeClause(ids, 'customer_id');

    const [users, wallets, deposits, withdrawals, tasks, commissions, daily, topUsers] =
      await Promise.all([
        db.query(
          `
          SELECT
            COUNT(*) FILTER (WHERE role = 'customer')::int AS customers,
            COUNT(*) FILTER (WHERE role = 'customer' AND COALESCE(account_status,'active') = 'active')::int AS active,
            COUNT(*) FILTER (WHERE role = 'customer' AND COALESCE(account_status,'active') = 'frozen')::int AS frozen,
            COUNT(*) FILTER (WHERE role = 'customer' AND created_at::date = CURRENT_DATE)::int AS new_today,
            COUNT(*) FILTER (WHERE role = 'customer' AND created_at >= CURRENT_DATE - INTERVAL '7 days')::int AS new_7d
          FROM users
          WHERE ${uid.sql}
          `,
          uid.params
        ),
        db.query(
          `
          SELECT
            COALESCE(SUM(available_balance), 0)::float AS available,
            COALESCE(SUM(frozen_balance), 0)::float AS frozen,
            COALESCE(SUM(total_commission), 0)::float AS commission
          FROM wallets
          WHERE ${userId.sql}
          `,
          userId.params
        ),
        db.query(
          `
          SELECT
            COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
            COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
            COALESCE(SUM(amount) FILTER (WHERE status = 'pending'), 0)::float AS pending_amount,
            COALESCE(SUM(COALESCE(credited_amount, amount)) FILTER (WHERE status = 'approved'), 0)::float AS approved_amount,
            COALESCE(SUM(COALESCE(credited_amount, amount)) FILTER (WHERE status = 'approved' AND created_at::date = CURRENT_DATE), 0)::float AS approved_today
          FROM deposit_requests
          WHERE ${userId.sql}
          `,
          userId.params
        ),
        db.query(
          `
          SELECT
            COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
            COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
            COALESCE(SUM(amount) FILTER (WHERE status = 'pending'), 0)::float AS pending_amount,
            COALESCE(SUM(amount) FILTER (WHERE status = 'approved'), 0)::float AS approved_amount
          FROM withdrawal_requests
          WHERE ${userId.sql}
          `,
          userId.params
        ),
        db.query(
          `
          SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
            COUNT(*) FILTER (WHERE status = 'completed' AND created_at::date = CURRENT_DATE)::int AS completed_today
          FROM tasks
          WHERE ${cust.sql}
          `,
          cust.params
        ),
        db.query(
          `
          SELECT
            COALESCE(SUM(earned_amount), 0)::float AS total,
            COALESCE(SUM(earned_amount) FILTER (WHERE created_at::date = CURRENT_DATE), 0)::float AS today
          FROM commission_records
          WHERE status = 'confirmed' AND ${userId.sql}
          `,
          userId.params
        ),
        db.query(
          `
          SELECT d.day::date AS day,
                 COALESCE(nu.n, 0)::int AS new_users,
                 COALESCE(dep.n, 0)::float AS deposits,
                 COALESCE(tk.n, 0)::int AS tasks,
                 COALESCE(cm.n, 0)::float AS commission
          FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, INTERVAL '1 day') AS d(day)
          LEFT JOIN (
            SELECT created_at::date AS day, COUNT(*)::int AS n
            FROM users
            WHERE role = 'customer' AND ${uid.sql}
            GROUP BY 1
          ) nu ON nu.day = d.day
          LEFT JOIN (
            SELECT created_at::date AS day, COALESCE(SUM(COALESCE(credited_amount, amount)),0)::float AS n
            FROM deposit_requests
            WHERE status = 'approved' AND ${userId.sql}
            GROUP BY 1
          ) dep ON dep.day = d.day
          LEFT JOIN (
            SELECT created_at::date AS day, COUNT(*)::int AS n
            FROM tasks
            WHERE status = 'completed' AND ${cust.sql}
            GROUP BY 1
          ) tk ON tk.day = d.day
          LEFT JOIN (
            SELECT created_at::date AS day, COALESCE(SUM(earned_amount),0)::float AS n
            FROM commission_records
            WHERE status = 'confirmed' AND ${userId.sql}
            GROUP BY 1
          ) cm ON cm.day = d.day
          ORDER BY d.day
          `,
          uid.params
        ),
        db.query(
          `
          SELECT u.id, u.name, u.username, u.phone,
                 COALESCE(u.account_status,'active') AS account_status,
                 l.name AS level_name,
                 COALESCE(w.available_balance, 0)::float AS available_balance,
                 COALESCE(w.total_commission, 0)::float AS total_commission,
                 COALESCE(tc.order_count, 0)::int AS order_count
          FROM users u
          LEFT JOIN levels l ON l.id = u.level_id
          LEFT JOIN wallets w ON w.user_id = u.id
          LEFT JOIN (
            SELECT customer_id, COUNT(*) FILTER (WHERE status = 'completed')::int AS order_count
            FROM tasks GROUP BY customer_id
          ) tc ON tc.customer_id = u.id
          WHERE u.role = 'customer' AND ${scopeClause(ids, 'u.id').sql}
          ORDER BY COALESCE(w.available_balance, 0) DESC
          LIMIT 15
          `,
          uid.params
        ),
      ]);

    res.json({
      staff,
      team_size: ids === null ? Number(users.rows[0]?.customers || 0) : ids.length,
      users: users.rows[0],
      wallets: wallets.rows[0],
      deposits: deposits.rows[0],
      withdrawals: withdrawals.rows[0],
      tasks: tasks.rows[0],
      commissions: commissions.rows[0],
      daily: daily.rows,
      top_users: topUsers.rows,
    });
  } catch (err) {
    console.error('Team analytics error:', err);
    res.status(500).json({ message: 'Failed to load analytics' });
  }
}

function readMemory() {
  let total = os.totalmem();
  let available = os.freemem();
  try {
    const text = fs.readFileSync('/proc/meminfo', 'utf8');
    const grab = (key) => {
      const match = text.match(new RegExp(`^${key}:\\s+(\\d+)`, 'm'));
      return match ? Number(match[1]) * 1024 : null;
    };
    const memTotal = grab('MemTotal');
    const memAvailable = grab('MemAvailable');
    if (memTotal) total = memTotal;
    if (memAvailable) available = memAvailable;
  } catch {
    /* local Windows has no /proc/meminfo */
  }
  const used = Math.max(0, total - available);
  return {
    ram_total_mb: Math.round(total / 1048576),
    ram_used_mb: Math.round(used / 1048576),
    ram_free_mb: Math.round(available / 1048576),
    ram_pct: total > 0 ? Math.round((used / total) * 1000) / 10 : 0,
  };
}

function cpuTimes() {
  return os.cpus().map((cpu) => {
    const times = cpu.times;
    return {
      idle: times.idle,
      total: times.user + times.nice + times.sys + times.idle + times.irq,
    };
  });
}

function cpuPercent(before, after) {
  let idle = 0;
  let total = 0;
  const count = Math.min(before.length, after.length);
  for (let i = 0; i < count; i += 1) {
    idle += after[i].idle - before[i].idle;
    total += after[i].total - before[i].total;
  }
  if (total <= 0) return 0;
  return Math.round((1 - idle / total) * 1000) / 10;
}

async function getHostStats(_req, res) {
  try {
    const started = Date.now();
    const before = cpuTimes();
    await new Promise((resolve) => setTimeout(resolve, 150));
    const after = cpuTimes();
    const load = os.loadavg();
    res.json({
      ok: true,
      hostname: os.hostname(),
      cpu_pct: cpuPercent(before, after),
      cpu_cores: after.length,
      load_1m: Math.round((load[0] || 0) * 100) / 100,
      uptime_sec: Math.round(os.uptime()),
      sample_ms: Date.now() - started,
      ...readMemory(),
    });
  } catch (err) {
    console.error('Host stats error:', err.message);
    res.json({ ok: false });
  }
}

module.exports = { getStats, getReports, getTeamAnalytics, getHostStats };

const bcrypt = require('bcryptjs');
const db = require('../config/database');
const {
  generateUniqueInviteCode,
  ensureSixDigitInviteCodes,
} = require('../utils/inviteCode');
const {
  ensureWallet,
  creditAvailable,
  debitAvailable,
} = require('../services/walletService');
const {
  isSuperAdmin,
  isDeveloper,
  getScopedCustomerIds,
  getDownlineIds,
  pushScope,
  denyIfCannotManage,
} = require('../services/adminScope');
const {
  DEFAULT_VIEW,
  SUPER_ADMIN_DEFAULT,
  TEAM_MEMBER_CREATE_PERMISSION,
  sanitizePermissions,
  sanitizeAdminPermissions,
  hasPermission,
} = require('../services/staffPermissions');
const { resolveNearestProduct } = require('../services/catalogService');
const { SQL_TODAY, sqlDateYangon } = require('../utils/businessDate');
const { displayDailyQuota } = require('../services/levelService');
const { pinUnfinishedGiftProgress, commissionFromInject } = require('../services/giftHoldService');
const {
  allow,
  toInt,
  pushLike,
  parsePage,
  USER_ROLES,
  ACCOUNT_STATUSES,
} = require('../utils/sqlSafe');

async function getUsers(req, res) {
  try {
    const { search = '', role = '', status = '', staff_kind = '', parent_id = '', agent_id = '', presence = '' } =
      req.query;
    const params = [];
    const conditions = [];
    const listingMembers = role === 'staff' && staff_kind === 'member';
    const listingSubs = role === 'staff' && staff_kind !== 'member';

    if (!listingMembers && !isSuperAdmin(req.user) && !hasPermission(req.user, 'users.view')) {
      return res.status(403).json({ message: 'Permission denied' });
    }

    if (listingMembers) {
      if (isSuperAdmin(req.user) && !hasPermission(req.user, 'subAdmins')) {
        return res.status(403).json({ message: 'Permission denied' });
      }
      conditions.push(`u.role = 'staff'`);
      conditions.push(`u.parent_staff_id IS NOT NULL`);
      if (isSuperAdmin(req.user)) {
        const parentId = toInt(parent_id);
        if (parentId) {
          params.push(parentId);
          conditions.push(`u.parent_staff_id = $${params.length}`);
        }
      } else if (!req.user.parent_staff_id) {
        params.push(req.user.id);
        conditions.push(`u.parent_staff_id = $${params.length}`);
      } else {
        return res.status(403).json({ message: 'Access denied' });
      }
    } else if (listingSubs) {
      if (!isDeveloper(req.user) && !hasPermission(req.user, 'subAdmins')) {
        return res.status(403).json({ message: 'Permission denied' });
      }
      conditions.push(`u.role = 'staff'`);
      conditions.push(`u.parent_staff_id IS NULL`);
    } else if (role === 'admin') {
      if (!isDeveloper(req.user)) {
        return res.status(403).json({ message: 'Developer access only' });
      }
      conditions.push(`u.role = 'admin'`);
      conditions.push(`COALESCE(u.is_developer, FALSE) = FALSE`);
    } else if (!isSuperAdmin(req.user)) {
      conditions.push(`u.role = 'customer'`);
      let scopedIds = await getScopedCustomerIds(req);
      if (agent_id) {
        const agent = await db.query(
          `SELECT id, invite_code, parent_staff_id FROM users WHERE id = $1 AND role = 'staff'`,
          [toInt(agent_id)]
        );
        const ag = agent.rows[0];
        const mine = !req.user.parent_staff_id && ag && Number(ag.parent_staff_id) === Number(req.user.id);
        const self = Number(agent_id) === Number(req.user.id);
        if (!ag || (!mine && !self)) {
          return res.status(403).json({ message: 'Access denied' });
        }
        scopedIds = await getDownlineIds(ag.id, ag.invite_code);
      }
      pushScope(conditions, params, 'u.id', scopedIds);
    } else if (role) {
      const safeRole = allow(role, USER_ROLES);
      if (safeRole) {
        params.push(safeRole);
        conditions.push(`u.role = $${params.length}`);
      }
    }

    if (!isDeveloper(req.user)) {
      conditions.push(`COALESCE(u.is_developer, FALSE) = FALSE`);
    }

    pushLike(
      conditions,
      params,
      [
        'u.name',
        'u.email',
        'u.username',
        'u.phone',
        'u.invite_code',
        'u.used_invite_code',
        'CAST(u.uid AS TEXT)',
        'CAST(u.id AS TEXT)',
      ],
      search
    );
    const safeStatus = allow(status, ACCOUNT_STATUSES);
    if (safeStatus) {
      params.push(safeStatus);
      conditions.push(`COALESCE(u.account_status, 'active') = $${params.length}`);
    } else if (!String(search || '').trim()) {
      conditions.push(`COALESCE(u.account_status, 'active') <> 'guest'`);
    }

    const onlineSql =
      `(u.last_seen_at IS NOT NULL AND u.last_seen_at > NOW() - INTERVAL '2 minutes')`;
    if (presence === 'online') conditions.push(onlineSql);
    if (presence === 'offline') conditions.push(`NOT ${onlineSql}`);

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { page, limit, offset } = parsePage(req.query, 20);

    // Ensure every customer has a 6-digit invite_code
    await ensureSixDigitInviteCodes(db);

    const countRes = await db.query(`SELECT COUNT(*)::int AS n FROM users u ${where}`, params);
    const total = countRes.rows[0]?.n || 0;

    const result = await db.query(
      `SELECT
         u.id, u.uid, u.name, u.email, u.username, u.phone, u.role,
         COALESCE(u.account_status, 'active') AS account_status,
         u.invite_code, u.invited_by, u.level_id, u.created_at,
         u.staff_permissions, u.parent_staff_id, COALESCE(u.is_developer, FALSE) AS is_developer,
         u.last_login_at, u.last_login_ip, u.last_login_ua,
         u.last_seen_at,
         (u.last_seen_at IS NOT NULL AND u.last_seen_at > NOW() - INTERVAL '2 minutes') AS is_online,
         parent.name AS parent_name,
         COALESCE(NULLIF(u.used_invite_code, ''), inv.invite_code) AS used_invite_code,
         inv.username AS inviter_username,
         inv.name AS inviter_name,
         l.name AS level_name, l.code AS level_code,
         COALESCE(w.available_balance, 0)::float AS available_balance,
         COALESCE(w.frozen_balance, 0)::float AS frozen_balance,
         COALESCE(w.total_commission, 0)::float AS total_commission,
         COALESCE(tc.order_count, 0)::int AS order_count,
         COALESCE(tc.today_order_count, 0)::int AS today_order_count,
         COALESCE(dc.completed_count, 0)::int AS today_completed,
         COALESCE(dc.daily_limit, l.daily_task_limit, 30)::int AS daily_limit,
         COALESCE(dc.opening_limit, l.daily_task_limit, 30)::int AS opening_limit,
         COALESCE(dc.upgrade_bonus_granted, FALSE) AS upgrade_bonus_granted,
         COALESCE(l.daily_task_limit, 30)::int AS level_daily_limit,
         lg.lucky_cuts,
         CASE WHEN u.role = 'staff' THEN (
           SELECT COUNT(*)::int FROM users d
           WHERE d.role = 'customer'
             AND (
               d.invited_by = u.id
               OR (
                 TRIM(COALESCE(u.invite_code, '')) <> ''
                 AND TRIM(COALESCE(d.used_invite_code, '')) = TRIM(u.invite_code)
               )
               OR (
                 u.parent_staff_id IS NULL
                 AND (
                   d.invited_by IN (SELECT m.id FROM users m WHERE m.parent_staff_id = u.id AND m.role = 'staff')
                   OR TRIM(COALESCE(d.used_invite_code, '')) IN (
                     SELECT TRIM(m.invite_code) FROM users m
                     WHERE m.parent_staff_id = u.id AND m.role = 'staff' AND COALESCE(m.invite_code,'') <> ''
                   )
                 )
               )
             )
         ) ELSE NULL END AS team_count
       FROM users u
       LEFT JOIN users inv ON inv.id = u.invited_by
       LEFT JOIN users parent ON parent.id = u.parent_staff_id
       LEFT JOIN levels l ON l.id = u.level_id
       LEFT JOIN wallets w ON w.user_id = u.id
       LEFT JOIN (
         SELECT customer_id,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS order_count,
                COUNT(*) FILTER (
                  WHERE status = 'completed'
                    AND ${sqlDateYangon('created_at')} = ${SQL_TODAY}
                )::int AS today_order_count
         FROM tasks
         GROUP BY customer_id
       ) tc ON tc.customer_id = u.id
         LEFT JOIN daily_task_counters dc
         ON dc.user_id = u.id AND dc.task_date = ${SQL_TODAY}
       LEFT JOIN LATERAL (
         SELECT COALESCE(
           json_agg(
             json_build_object(
               'id', x.id,
               'slot', x.slot,
               'cost', x.cost,
               'status', x.status,
               'completed', x.completed
             )
             ORDER BY x.sort_ord, x.slot, x.id
           ),
           '[]'::json
         ) AS lucky_cuts
         FROM (
           SELECT
             g.id,
             g.injection_orders AS slot,
             COALESCE(g.injection_cost, 0)::float AS cost,
             g.status,
             COALESCE(g.completed, FALSE) AS completed,
             CASE WHEN g.status = 'pending' THEN 0 ELSE 1 END AS sort_ord
           FROM lucky_gift_injections g
           WHERE g.user_id = u.id
             AND g.status IN ('pending', 'used')
             AND COALESCE(g.completed, FALSE) = FALSE
           ORDER BY CASE WHEN g.status = 'pending' THEN 0 ELSE 1 END, g.injection_orders, g.id
           LIMIT 8
         ) x
       ) lg ON TRUE
       ${where}
       ORDER BY u.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    const giftUserIds = result.rows
      .filter((row) => {
        let cuts = row.lucky_cuts;
        if (typeof cuts === 'string') {
          try { cuts = JSON.parse(cuts); } catch { cuts = []; }
        }
        return Array.isArray(cuts) && cuts.some((c) => c && !c.completed);
      })
      .map((row) => row.id);
    if (giftUserIds.length) {
      for (const id of giftUserIds) {
        await pinUnfinishedGiftProgress(db, id);
      }
      const fresh = await db.query(
        `SELECT user_id, completed_count, daily_limit, opening_limit, upgrade_bonus_granted
         FROM daily_task_counters
         WHERE user_id = ANY($1::int[]) AND task_date = ${SQL_TODAY}`,
        [giftUserIds]
      );
      const byId = new Map(fresh.rows.map((r) => [Number(r.user_id), r]));
      for (const row of result.rows) {
        const next = byId.get(Number(row.id));
        if (!next) continue;
        row.today_completed = next.completed_count;
        row.daily_limit = next.daily_limit;
        row.opening_limit = next.opening_limit;
        row.upgrade_bonus_granted = next.upgrade_bonus_granted;
      }
    }
    const data = result.rows.map((row) => {
      const shown = displayDailyQuota(
        {
          completed_count: row.today_completed,
          daily_limit: row.daily_limit,
          opening_limit: row.opening_limit,
          upgrade_bonus_granted: row.upgrade_bonus_granted,
        },
        Number(row.level_daily_limit || 30)
      );
      let cuts = row.lucky_cuts;
      if (typeof cuts === 'string') {
        try {
          cuts = JSON.parse(cuts);
        } catch {
          cuts = [];
        }
      }
      if (!Array.isArray(cuts)) cuts = [];
      cuts = cuts.filter((c) => c && !c.completed);
      const pending = cuts.find((c) => c && c.status === 'pending');
      return {
        ...row,
        lucky_cuts: cuts,
        pending_gift_id: pending?.id || null,
        today_completed: shown.completed_count,
        daily_limit: shown.daily_limit,
      };
    });
    res.json({ data, total, page, limit });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ message: 'Failed to fetch users' });
  }
}

async function listCatalogProducts(_req, res) {
  try {
    const result = await db.query(
      `SELECT id, name, image_url, price::float AS price, sort_order
       FROM catalog_products
       WHERE is_active = TRUE
       ORDER BY sort_order ASC, price ASC, id ASC`
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error('List catalog error:', err);
    res.status(500).json({ message: 'Failed to load products' });
  }
}

async function listUserInjections(req, res) {
  try {
    const userId = Number(req.params.id);
    if (await denyIfCannotManage(req, res, userId)) return;
    const result = await db.query(
      `SELECT g.*,
              g.reward_amount::float AS reward_amount,
              g.injection_cost::float AS injection_cost,
              g.commission_value::float AS commission_value,
              g.product_price::float AS product_price,
              g.locked_total::float AS locked_total,
              g.commission_rate::float AS commission_rate
       FROM lucky_gift_injections g
       WHERE g.user_id = $1
       ORDER BY g.id DESC
       LIMIT 50`,
      [userId]
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error('List injections error:', err);
    res.status(500).json({ message: 'Failed to load injections' });
  }
}

async function injectLuckyGift(req, res) {
  try {
    const userId = Number(req.params.id);
    const user = await db.query(
      `SELECT u.id, u.role, u.name, u.username,
              COALESCE(w.available_balance, 0)::float AS available_balance
       FROM users u
       LEFT JOIN wallets w ON w.user_id = u.id
       WHERE u.id = $1`,
      [userId]
    );
    if (!user.rows[0]) return res.status(404).json({ message: 'User not found' });
    if (user.rows[0].role !== 'customer') {
      return res.status(400).json({ message: 'Injection is for customers only' });
    }
    if (await denyIfCannotManage(req, res, userId)) return;

    let injection_orders = Number(req.body.injection_orders ?? 0);
    const injection_cost = Number(req.body.injection_cost ?? 0);
    const commission_type = String(req.body.commission_type || 'percent').toLowerCase();
    const commission_value = Number(req.body.commission ?? req.body.commission_value ?? 5);
    const snap_catalog = Boolean(req.body.snap_catalog);
    const product_id = req.body.product_id ? Number(req.body.product_id) : null;
    const note = req.body.note ? String(req.body.note).trim() : null;

    if (!Number.isFinite(injection_orders) || injection_orders < 0 || injection_orders > 100) {
      return res.status(400).json({ message: 'Injection orders must be 0–100' });
    }
    if (!Number.isFinite(injection_cost) || injection_cost < 0) {
      return res.status(400).json({ message: 'Injection cost must be ≥ 0' });
    }
    if (!['percent', 'fixed'].includes(commission_type)) {
      return res.status(400).json({ message: 'Commission type must be percent or fixed' });
    }
    if (!Number.isFinite(commission_value) || commission_value < 0) {
      return res.status(400).json({ message: 'Invalid commission value' });
    }

    const balance = Number(user.rows[0].available_balance || 0);
    const locked_total = Math.round((balance + injection_cost) * 100) / 100;

    const products = (
      await db.query(
        `SELECT id, name, image_url, price::float AS price
         FROM catalog_products WHERE is_active = TRUE ORDER BY price ASC`
      )
    ).rows;

    let product = null;
    if (product_id) {
      product = products.find((p) => p.id === product_id) || null;
      if (!product) {
        const one = await db.query(`SELECT id, name, image_url, price::float AS price FROM catalog_products WHERE id = $1`, [
          product_id,
        ]);
        product = one.rows[0] || null;
      }
    } else if (products.length) {
      const pickTarget = injection_cost > 0 ? injection_cost : locked_total;
      product = resolveNearestProduct(products, pickTarget);
    }
    if (!product) {
      return res.status(400).json({ message: 'Select the Lucky Gift product to inject' });
    }

    let product_price = product ? Number(product.price) : locked_total;
    if (snap_catalog && product) {
      product_price = locked_total;
    }
    // Order total the user must fund = snap target or product price
    const reward_amount = snap_catalog ? locked_total : product_price;

    // Commission rate stored for task engine (fixed → derive rate from amount)
    let commission_rate = 0.05;
    if (commission_type === 'percent') {
      commission_rate = commission_value / 100;
    } else {
      commission_rate = reward_amount > 0 ? commission_value / reward_amount : 0;
    }
    if (commission_rate < 0) commission_rate = 0;
    if (commission_rate > 1) commission_rate = 1;

    const reward_name = product?.name ? `Lucky Gift · ${product.name}` : 'Lucky Gift';

    // 0 = smallest free slot among pending injections + today completed+1
    if (injection_orders === 0) {
      const used = await db.query(
        `SELECT DISTINCT injection_orders AS n FROM lucky_gift_injections
         WHERE user_id = $1 AND status = 'pending' AND injection_orders > 0
         UNION
         SELECT DISTINCT task_no AS n FROM tasks
         WHERE customer_id = $1
           AND ${sqlDateYangon('created_at')} = ${SQL_TODAY}
           AND task_no IS NOT NULL`,
        [userId]
      );
      const taken = new Set(used.rows.map((r) => Number(r.n)));
      let slot = 1;
      while (taken.has(slot) && slot <= 100) slot += 1;
      injection_orders = slot;
    }

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      // Replace pending inject on same slot; keep other slots
      await client.query(
        `UPDATE lucky_gift_injections SET status = 'cancelled'
         WHERE user_id = $1 AND status = 'pending'
           AND (injection_orders = $2 OR injection_orders = 0)`,
        [userId, injection_orders]
      );

      const inserted = await client.query(
        `INSERT INTO lucky_gift_injections
          (user_id, reward_name, reward_amount, commission_rate, status, note, injected_by,
           injection_orders, injection_cost, commission_type, commission_value, snap_catalog,
           product_id, product_name, product_image, product_price, locked_total)
         VALUES ($1,$2,$3,$4,'pending',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         RETURNING *`,
        [
          userId,
          reward_name,
          reward_amount,
          commission_rate,
          note,
          req.user.id,
          injection_orders,
          injection_cost,
          commission_type,
          commission_value,
          snap_catalog,
          product?.id || null,
          product?.name || null,
          product?.image_url || null,
          product_price,
          locked_total,
        ]
      );

      await client.query(
        `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
         VALUES ($1,'lucky_gift_inject','user',$2,$3)`,
        [req.user.id, userId, JSON.stringify(inserted.rows[0])]
      );
      await client.query('COMMIT');
      res.status(201).json({
        message: `Injection attached at order slot #${injection_orders}`,
        injection: inserted.rows[0],
        preview: {
          balance,
          injection_cost,
          locked_total,
          product_name: product?.name || null,
          product_price,
          reward_amount,
          commission_type,
          commission_value,
        },
      });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Inject lucky gift error:', err);
    res.status(500).json({ message: 'Failed to inject Lucky Gift' });
  }
}

async function giftWriteFromBody(body, balance) {
  const injection_orders = Number(body.injection_orders ?? 0);
  const injection_cost = Number(body.injection_cost ?? 0);
  const commission_type = String(body.commission_type || 'percent').toLowerCase();
  const commission_value = Number(body.commission ?? body.commission_value ?? 5);
  const snap_catalog = Boolean(body.snap_catalog);
  const product_id = body.product_id ? Number(body.product_id) : null;

  if (!Number.isFinite(injection_orders) || injection_orders < 1 || injection_orders > 100) {
    const err = new Error('Injection orders must be 1–100');
    err.status = 400;
    throw err;
  }
  if (!Number.isFinite(injection_cost) || injection_cost <= 0) {
    const err = new Error('Enter the deposit amount the customer must add');
    err.status = 400;
    throw err;
  }
  if (!['percent', 'fixed'].includes(commission_type)) {
    const err = new Error('Commission type must be percent or fixed');
    err.status = 400;
    throw err;
  }
  if (!Number.isFinite(commission_value) || commission_value < 0) {
    const err = new Error('Invalid commission value');
    err.status = 400;
    throw err;
  }
  if (!product_id) {
    const err = new Error('Select the Lucky Gift product');
    err.status = 400;
    throw err;
  }

  const productRes = await db.query(
    `SELECT id, name, image_url, price::float AS price FROM catalog_products WHERE id = $1`,
    [product_id]
  );
  const product = productRes.rows[0];
  if (!product) {
    const err = new Error('Select the Lucky Gift product');
    err.status = 400;
    throw err;
  }

  const locked_total = Math.round((Number(balance || 0) + injection_cost) * 100) / 100;
  const product_price = snap_catalog ? locked_total : Number(product.price);
  const reward_amount = product_price;
  let commission_rate = commission_type === 'percent'
    ? commission_value / 100
    : reward_amount > 0
      ? commission_value / reward_amount
      : 0;
  if (commission_rate < 0) commission_rate = 0;
  if (commission_rate > 1) commission_rate = 1;

  return {
    injection_orders,
    injection_cost,
    commission_type,
    commission_value,
    snap_catalog,
    product,
    product_price,
    reward_amount,
    commission_rate,
    locked_total,
    reward_name: `Lucky Gift · ${product.name}`,
  };
}

async function updateLuckyGift(req, res) {
  try {
    const userId = Number(req.params.id);
    const injectId = Number(req.params.injectId);
    if (await denyIfCannotManage(req, res, userId)) return;
    const existing = await db.query(
      `SELECT * FROM lucky_gift_injections WHERE id = $1 AND user_id = $2`,
      [injectId, userId]
    );
    const row = existing.rows[0];
    if (!row) return res.status(404).json({ message: 'Lucky Gift not found' });
    if (row.completed || row.status === 'cancelled') {
      return res.status(400).json({ message: 'This Lucky Gift can no longer be edited' });
    }
    if (row.status === 'used' && Number(req.body.injection_orders) !== Number(row.injection_orders)) {
      return res.status(400).json({
        message: 'This gift is already open. Delete it before changing the order number.',
      });
    }

    const user = await db.query(
      `SELECT COALESCE(w.available_balance, 0)::float AS available_balance
       FROM users u LEFT JOIN wallets w ON w.user_id = u.id WHERE u.id = $1`,
      [userId]
    );
    const fields = await giftWriteFromBody(req.body, user.rows[0]?.available_balance || 0);
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      const clash = await client.query(
        `SELECT id FROM lucky_gift_injections
         WHERE user_id = $1 AND id <> $2 AND status = 'pending' AND injection_orders = $3
         LIMIT 1`,
        [userId, injectId, fields.injection_orders]
      );
      if (clash.rows.length) {
        await client.query('ROLLBACK');
        return res.status(409).json({ message: 'Another Lucky Gift is already on that order number' });
      }
      const updated = await client.query(
        `UPDATE lucky_gift_injections SET
           injection_orders = $3,
           injection_cost = $4,
           commission_type = $5,
           commission_value = $6,
           commission_rate = $7,
           snap_catalog = $8,
           product_id = $9,
           product_name = $10,
           product_image = $11,
           product_price = $12,
           reward_amount = $13,
           reward_name = $14,
           locked_total = $15
         WHERE id = $1 AND user_id = $2 AND COALESCE(completed, FALSE) = FALSE
         RETURNING *`,
        [
          injectId,
          userId,
          fields.injection_orders,
          fields.injection_cost,
          fields.commission_type,
          fields.commission_value,
          fields.commission_rate,
          fields.snap_catalog,
          fields.product.id,
          fields.product.name,
          fields.product.image_url,
          fields.product_price,
          fields.reward_amount,
          fields.reward_name,
          fields.locked_total,
        ]
      );
      const saved = updated.rows[0];
      if (row.status === 'used' && row.used_task_id) {
        const task = await client.query(
          `SELECT id, order_id, status FROM tasks WHERE id = $1 AND customer_id = $2`,
          [row.used_task_id, userId]
        );
        if (task.rows[0]?.status === 'in_progress') {
          const paid = commissionFromInject(saved, fields.reward_amount, fields.commission_rate);
          await client.query(
            `UPDATE tasks SET
               title = $2, description = $2,
               commission_rate = $3, commission_amount = $4, base_amount = $5,
               updated_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [task.rows[0].id, fields.reward_name, paid.rate, paid.amount, fields.reward_amount]
          );
          if (task.rows[0].order_id) {
            await client.query(
              `UPDATE orders SET
                 amount = $2, product_name = $3, product_image = $4, title = $5,
                 updated_at = CURRENT_TIMESTAMP
               WHERE id = $1 AND customer_id = $6 AND status = 'in_progress'`,
              [
                task.rows[0].order_id,
                fields.reward_amount,
                fields.product.name,
                fields.product.image_url,
                fields.reward_name,
                userId,
              ]
            );
          }
          const delta = Math.round((fields.injection_cost - Number(row.injection_cost || 0)) * 100) / 100;
          await client.query(
            `UPDATE lucky_gift_holds
             SET required_amount = GREATEST(0, required_amount + $3)
             WHERE user_id = $1 AND task_id = $2 AND status = 'pending'`,
            [userId, task.rows[0].id, delta]
          );
        }
      }
      await client.query(
        `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
         VALUES ($1, 'lucky_gift_edit', 'user', $2, $3)`,
        [req.user.id, userId, JSON.stringify({
          id: injectId,
          injection_orders: fields.injection_orders,
          injection_cost: fields.injection_cost,
          commission_value: fields.commission_value,
        })]
      );
      await client.query('COMMIT');
      res.json({ message: 'Lucky Gift updated', injection: saved });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Update lucky gift error:', err);
    res.status(err.status || 500).json({ message: err.status ? err.message : 'Failed to update Lucky Gift' });
  }
}

async function cancelLuckyGift(req, res) {
  try {
    const userId = Number(req.params.id);
    if (await denyIfCannotManage(req, res, userId)) return;
    const injectId = Number(req.query.id || req.params.injectId);
    if (!injectId) return res.status(400).json({ message: 'Choose the Lucky Gift to delete' });

    const existing = await db.query(
      `SELECT * FROM lucky_gift_injections WHERE id = $1 AND user_id = $2`,
      [injectId, userId]
    );
    const row = existing.rows[0];
    if (!row) return res.status(404).json({ message: 'Lucky Gift not found' });
    if (row.completed) {
      return res.status(400).json({ message: 'A finished Lucky Gift cannot be deleted' });
    }

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      if (row.used_task_id) {
        const task = await client.query(
          `SELECT id, order_id, status FROM tasks WHERE id = $1 AND customer_id = $2`,
          [row.used_task_id, userId]
        );
        if (task.rows[0]?.status === 'in_progress') {
          await client.query(
            `UPDATE tasks SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
            [task.rows[0].id]
          );
          if (task.rows[0].order_id) {
            await client.query(
              `UPDATE orders SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
               WHERE id = $1 AND customer_id = $2 AND status = 'in_progress' AND order_code LIKE 'LG-%'`,
              [task.rows[0].order_id, userId]
            );
          }
        }
        await client.query(
          `UPDATE lucky_gift_holds SET status = 'cancelled'
           WHERE user_id = $1 AND status = 'pending' AND task_id = $2`,
          [userId, row.used_task_id]
        );
      }
      await client.query(
        `DELETE FROM lucky_gift_injections WHERE id = $1 AND user_id = $2 AND COALESCE(completed, FALSE) = FALSE`,
        [injectId, userId]
      );
      const others = await client.query(
        `SELECT id FROM lucky_gift_injections
         WHERE user_id = $1 AND COALESCE(completed, FALSE) = FALSE AND status IN ('pending', 'used')
         LIMIT 1`,
        [userId]
      );
      if (!others.rows.length) {
        const done = await client.query(
          `SELECT COUNT(*)::int AS n FROM tasks
           WHERE customer_id = $1 AND status = 'completed'
             AND ${sqlDateYangon('created_at')} = ${SQL_TODAY}`,
          [userId]
        );
        await client.query(
          `UPDATE daily_task_counters
           SET completed_count = $2
           WHERE user_id = $1 AND task_date = ${SQL_TODAY}
             AND completed_count > $2
             AND COALESCE(upgrade_bonus_granted, FALSE) = FALSE`,
          [userId, Number(done.rows[0].n || 0)]
        );
      }
      await client.query(
        `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
         VALUES ($1, 'lucky_gift_delete', 'user', $2, $3)`,
        [req.user.id, userId, JSON.stringify({
          id: injectId,
          injection_orders: row.injection_orders,
          injection_cost: Number(row.injection_cost || 0),
          status: row.status,
        })]
      );
      await client.query('COMMIT');
      res.json({ message: 'Lucky Gift deleted' });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Delete lucky gift error:', err);
    res.status(500).json({ message: 'Failed to delete Lucky Gift' });
  }
}

async function createUser(req, res) {
  try {
    const {
      name,
      email,
      password,
      role = 'customer',
      username,
      phone,
      account_status = 'active',
      level_id,
    } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }

    const allowed = ['admin', 'staff', 'customer'];
    if (!allowed.includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
    const actorParent = req.user.parent_staff_id || null;
    if (role === 'admin' && !isDeveloper(req.user)) {
      return res.status(403).json({ message: 'Developer access only' });
    }
    if (role === 'staff') {
      if (actorParent) {
        return res.status(403).json({ message: 'Team members cannot create other staff' });
      }
      if (req.user.role === 'staff') {
        if (!hasPermission(req.user, TEAM_MEMBER_CREATE_PERMISSION)) {
          return res.status(403).json({ message: 'Permission denied: team member creation is not allowed' });
        }
      } else if (!hasPermission(req.user, 'subAdmins')) {
        return res.status(403).json({ message: 'Permission denied' });
      }
    }
    if (role === 'customer' && !isSuperAdmin(req.user) && !hasPermission(req.user, 'users.create')) {
      return res.status(403).json({ message: 'Permission denied' });
    }

    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const typedUsername = String(username || '').trim().toLowerCase();
    if (typedUsername && !/^[a-z0-9_]{3,30}$/.test(typedUsername)) {
      return res.status(400).json({
        message: 'Username can only use letters, numbers, and underscore',
      });
    }
    const uname =
      typedUsername ||
      String(email).split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30);
    if (!/^[a-z0-9_]{3,30}$/.test(uname)) {
      return res.status(400).json({ message: 'Enter a username with letters, numbers, or underscore' });
    }
    const usernameTaken = await db.query(
      `SELECT id FROM users WHERE lower(username) = $1 LIMIT 1`,
      [uname]
    );
    if (usernameTaken.rows.length) {
      return res.status(409).json({
        message: `Username already used by another account: ${uname}`,
      });
    }
    const phoneNorm = phone ? String(phone).trim() : '';
    if (phoneNorm) {
      const phoneTaken = await db.query(`SELECT id FROM users WHERE phone = $1 LIMIT 1`, [phoneNorm]);
      if (phoneTaken.rows.length) {
        return res.status(409).json({ message: 'Phone already used by another account' });
      }
    }

    const hashed = await bcrypt.hash(password, 10);

    let lvl = level_id || null;
    if (!lvl && role === 'customer') {
      const basic = await db.query(
        `SELECT id FROM levels WHERE is_active = TRUE ORDER BY sort_order ASC LIMIT 1`
      );
      lvl = basic.rows[0]?.id || null;
    }

    let parentStaffId = null;
    if (role === 'staff' && !isSuperAdmin(req.user)) {
      parentStaffId = req.user.id;
    } else if (role === 'staff' && isSuperAdmin(req.user) && req.body.parent_staff_id) {
      parentStaffId = Number(req.body.parent_staff_id);
    }

    const insertParams = [
      name.trim(),
      email.toLowerCase().trim(),
      uname,
      phoneNorm || null,
      hashed,
      role,
      account_status || 'active',
      lvl,
      parentStaffId,
    ];
    const insertSql = `INSERT INTO users (name, email, username, phone, password, role, account_status, level_id, parent_staff_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, uid, name, email, username, phone, role, account_status, level_id, parent_staff_id, created_at`;
    let result;
    try {
      result = await db.query(insertSql, insertParams);
    } catch (err) {
      if (err.code !== '23505' || err.constraint !== 'users_uid_key') throw err;
      await db.query(
        `SELECT setval('users_uid_seq', GREATEST(10010, (SELECT COALESCE(MAX(uid), 10010) FROM users)))`
      );
      result = await db.query(insertSql, insertParams);
    }

    if (role === 'customer') {
      await db.query(`INSERT INTO wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [
        result.rows[0].id,
      ]);
      const invite = await generateUniqueInviteCode(db, result.rows[0].id);
      let invitedBy = null;
      let usedInvite = null;
      if (!isSuperAdmin(req.user)) {
        const me = await db.query(`SELECT invite_code FROM users WHERE id = $1`, [req.user.id]);
        invitedBy = req.user.id;
        usedInvite = me.rows[0]?.invite_code || null;
      }
      await db.query(
        `UPDATE users SET invite_code = $1, invited_by = COALESCE($2, invited_by), used_invite_code = COALESCE($3, used_invite_code)
         WHERE id = $4`,
        [invite, invitedBy, usedInvite, result.rows[0].id]
      );
      result.rows[0].invite_code = invite;
      result.rows[0].used_invite_code = usedInvite;
    }

    if (role === 'staff') {
      const invite = await generateUniqueInviteCode(db, result.rows[0].id);
      let perms = Array.isArray(req.body.staff_permissions)
        ? sanitizePermissions(req.body.staff_permissions)
        : [...DEFAULT_VIEW];
      if (parentStaffId) {
        perms = perms.filter((key) => key !== TEAM_MEMBER_CREATE_PERMISSION);
      }
      if (!isSuperAdmin(req.user)) {
        const allowed = Array.isArray(req.user.permissions) ? req.user.permissions : [...DEFAULT_VIEW];
        perms = perms.filter((k) => allowed.includes(k));
        if (!perms.length) perms = [...DEFAULT_VIEW].filter((k) => allowed.includes(k) || k === 'users.view');
      }
      await db.query(`UPDATE users SET invite_code = $1, staff_permissions = $2::jsonb WHERE id = $3`, [
        invite,
        JSON.stringify(perms),
        result.rows[0].id,
      ]);
      result.rows[0].invite_code = invite;
      result.rows[0].staff_permissions = perms;
    }

    if (role === 'admin') {
      const perms = Array.isArray(req.body.staff_permissions)
        ? sanitizeAdminPermissions(req.body.staff_permissions)
        : [...SUPER_ADMIN_DEFAULT];
      await db.query(`UPDATE users SET staff_permissions = $1::jsonb WHERE id = $2`, [
        JSON.stringify(perms),
        result.rows[0].id,
      ]);
      result.rows[0].staff_permissions = perms;
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create user error:', err);
    if (err.code === '23505') {
      const constraint = String(err.constraint || '');
      if (constraint.includes('phone')) {
        return res.status(409).json({ message: 'Phone already used by another account' });
      }
      if (constraint.includes('username')) {
        return res.status(409).json({ message: 'Username already used by another account' });
      }
      if (constraint.includes('email')) {
        return res.status(409).json({ message: 'Email already registered' });
      }
      return res.status(409).json({ message: 'Could not create the account. Try again.' });
    }
    res.status(500).json({ message: 'Failed to create user' });
  }
}

async function updateUser(req, res) {
  try {
    const existing = await db.query('SELECT * FROM users WHERE id = $1', [req.params.id]);
    if (!existing.rows.length) {
      return res.status(404).json({ message: 'User not found' });
    }

    const current = existing.rows[0];
    if (isDeveloper(current) && !isDeveloper(req.user)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (await denyIfCannotManage(req, res, current.id)) return;
    if (
      current.role === 'customer' &&
      !isSuperAdmin(req.user) &&
      !hasPermission(req.user, 'users.edit')
    ) {
      return res.status(403).json({ message: 'Permission denied' });
    }

    const {
      name = current.name,
      email = current.email,
      role = current.role,
      username = current.username,
      phone = current.phone,
      account_status = current.account_status || 'active',
      level_id = current.level_id,
      password,
    } = req.body;

    if (role !== current.role) {
      if (role === 'admin' || current.role === 'admin') {
        if (!isDeveloper(req.user)) {
          return res.status(403).json({ message: 'Developer access only' });
        }
      } else if (!isSuperAdmin(req.user)) {
        return res.status(403).json({ message: 'Sub-admins cannot change roles' });
      }
    }

    const allowedStatus = ['active', 'frozen', 'banned', 'inactive'];
    if (account_status && !allowedStatus.includes(account_status)) {
      return res.status(400).json({ message: 'Invalid account status' });
    }

    let passwordHash = current.password;
    if (password) {
      passwordHash = await bcrypt.hash(password, 10);
    }

    const result = await db.query(
      `UPDATE users
       SET name = $1,
           email = $2,
           role = $3,
           username = $4,
           phone = $5,
           account_status = $6,
           level_id = $7,
           password = $8,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9
       RETURNING id, name, email, username, phone, role, account_status, level_id, invite_code, created_at`,
      [
        name,
        String(email).toLowerCase(),
        role,
        username ? String(username).toLowerCase() : current.username,
        phone != null ? String(phone).trim() : current.phone,
        account_status || 'active',
        level_id || null,
        passwordHash,
        req.params.id,
      ]
    );

    if (result.rows[0].role === 'staff' && !result.rows[0].invite_code) {
      const invite = await generateUniqueInviteCode(db, result.rows[0].id);
      await db.query(`UPDATE users SET invite_code = $1 WHERE id = $2`, [invite, result.rows[0].id]);
      result.rows[0].invite_code = invite;
    }

    if (result.rows[0].role === 'staff' && Array.isArray(req.body.staff_permissions)) {
      let perms = sanitizePermissions(req.body.staff_permissions);
      if (!isSuperAdmin(req.user)) {
        if (Number(current.parent_staff_id) !== Number(req.user.id)) {
          return res.status(403).json({ message: 'Access denied' });
        }
        const allowed = Array.isArray(req.user.permissions) ? req.user.permissions : [];
        perms = perms.filter((k) => allowed.includes(k));
      } else if (!hasPermission(req.user, 'subAdmins')) {
        return res.status(403).json({ message: 'Permission denied' });
      }
      if (current.parent_staff_id) {
        perms = perms.filter((key) => key !== TEAM_MEMBER_CREATE_PERMISSION);
      }
      await db.query(`UPDATE users SET staff_permissions = $1::jsonb WHERE id = $2`, [
        JSON.stringify(perms),
        result.rows[0].id,
      ]);
      result.rows[0].staff_permissions = perms;
    }

    if (result.rows[0].role === 'admin' && Array.isArray(req.body.staff_permissions)) {
      if (!isDeveloper(req.user)) {
        return res.status(403).json({ message: 'Developer access only' });
      }
      if (isDeveloper(current)) {
        return res.status(403).json({ message: 'Developer permissions cannot be changed' });
      }
      const perms = sanitizeAdminPermissions(req.body.staff_permissions);
      await db.query(`UPDATE users SET staff_permissions = $1::jsonb WHERE id = $2`, [
        JSON.stringify(perms),
        result.rows[0].id,
      ]);
      result.rows[0].staff_permissions = perms;
    }

    await db.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1,'user_update','user',$2,$3)`,
      [req.user.id, req.params.id, JSON.stringify({ account_status, level_id, role })]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update user error:', err);
    if (err.code === '23505') {
      const constraint = String(err.constraint || '');
      if (constraint.includes('phone')) {
        return res.status(409).json({ message: 'Phone already used by another account' });
      }
      if (constraint.includes('username')) {
        return res.status(409).json({ message: 'Username already used by another account' });
      }
      if (constraint.includes('email')) {
        return res.status(409).json({ message: 'Email already registered' });
      }
      return res.status(409).json({ message: 'Could not save the account. Try again.' });
    }
    res.status(500).json({ message: 'Failed to update user' });
  }
}

async function deleteUser(req, res) {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ message: 'Invalid user' });
  }
  if (userId === Number(req.user.id)) {
    return res.status(400).json({ message: 'Cannot delete your own account' });
  }
  if (await denyIfCannotManage(req, res, userId)) return;

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query(
      `SELECT id, uid, username, email, role, parent_staff_id,
              COALESCE(is_developer, FALSE) AS is_developer
       FROM users WHERE id = $1 FOR UPDATE`,
      [userId]
    );
    const row = current.rows[0];
    if (!row) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'User not found' });
    }
    if (row.is_developer || row.role === 'admin') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'This account cannot be deleted' });
    }
    if (row.role === 'customer') {
      if (!hasPermission(req.user, 'users.delete')) {
        await client.query('ROLLBACK');
        return res.status(403).json({ message: 'Permission denied' });
      }
    } else if (row.role === 'staff') {
      if (!row.parent_staff_id && !hasPermission(req.user, 'subAdmins')) {
        await client.query('ROLLBACK');
        return res.status(403).json({ message: 'Permission denied' });
      }
      const kids = await client.query(
        `SELECT COUNT(*)::int AS n FROM users WHERE parent_staff_id = $1 AND role = 'staff'`,
        [userId]
      );
      if (kids.rows[0].n > 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: "Delete this sub-admin's team members first" });
      }
    } else {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'This account cannot be deleted' });
    }

    await client.query(`UPDATE users SET invited_by = NULL WHERE invited_by = $1`, [userId]);
    await client.query(`UPDATE platform_settings SET updated_by = NULL WHERE updated_by = $1`, [userId]);
    await client.query(`UPDATE commission_rules SET created_by = NULL WHERE created_by = $1`, [userId]);
    await client.query(`UPDATE lucky_gift_injections SET injected_by = NULL WHERE injected_by = $1`, [userId]);
    await client.query(`DELETE FROM reward_records WHERE user_id = $1`, [userId]);
    await client.query(
      `DELETE FROM reward_records
       WHERE task_id IN (SELECT id FROM tasks WHERE customer_id = $1)`,
      [userId]
    );
    await client.query(
      `UPDATE lucky_gift_injections SET used_task_id = NULL
       WHERE used_task_id IN (SELECT id FROM tasks WHERE customer_id = $1)`,
      [userId]
    );
    await client.query(`DELETE FROM chat_messages WHERE sender_id = $1`, [userId]);
    if (row.role === 'customer') {
      await client.query(`DELETE FROM orders WHERE customer_id = $1`, [userId]);
      await client.query(`DELETE FROM tasks WHERE customer_id = $1`, [userId]);
    }
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1, 'user_delete', 'user', $2, $3)`,
      [req.user.id, userId, JSON.stringify({ uid: row.uid, username: row.username, email: row.email })]
    );
    const deleted = await client.query(
      `DELETE FROM users WHERE id = $1 AND role = $2 RETURNING id`,
      [userId, row.role]
    );
    if (!deleted.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'User not found' });
    }
    await client.query('COMMIT');
    res.json({ message: 'User deleted' });
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* already closed */
    }
    console.error('Delete user error:', err);
    res.status(500).json({ message: 'Failed to delete user' });
  } finally {
    client.release();
  }
}

async function getStaffOptions(req, res) {
  try {
    const result = await db.query(
      `SELECT id, name, email, role FROM users
       WHERE role IN ('admin', 'staff')
         AND COALESCE(is_developer, FALSE) = FALSE
       ORDER BY name`
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error('Staff options error:', err);
    res.status(500).json({ message: 'Failed to fetch staff' });
  }
}

function maskAccount(number) {
  const s = String(number).replace(/\s+/g, '');
  if (s.length <= 4) return '****';
  return `${'*'.repeat(Math.max(0, s.length - 4))}${s.slice(-4)}`;
}

async function getUserBank(req, res) {
  try {
    const userId = Number(req.params.id);
    if (await denyIfCannotManage(req, res, userId)) return;
    const result = await db.query(
      `SELECT id, bank_name, branch_name, account_holder, account_number, account_number_masked, status, is_default, created_at
       FROM bank_accounts
       WHERE user_id = $1
       ORDER BY CASE WHEN status = 'verified' THEN 0 WHEN status = 'pending' THEN 1 ELSE 2 END, created_at DESC
       LIMIT 1`,
      [userId]
    );
    res.json({ data: result.rows[0] || null });
  } catch (err) {
    console.error('Get user bank error:', err);
    res.status(500).json({ message: 'Failed to load bank account' });
  }
}

async function upsertUserBank(req, res) {
  try {
    const userId = Number(req.params.id);
    const { bank_name, account_holder, account_number, branch_name, status } = req.body;

    if (!bank_name || !account_holder || !account_number) {
      return res.status(400).json({ message: 'Bank name, holder and account number are required' });
    }

    const user = await db.query(`SELECT id, role FROM users WHERE id = $1`, [userId]);
    if (!user.rows.length) return res.status(404).json({ message: 'User not found' });
    if (user.rows[0].role !== 'customer') {
      return res.status(400).json({ message: 'Bank accounts are only for customers' });
    }
    if (await denyIfCannotManage(req, res, userId)) return;

    const name = String(bank_name).trim();
    const holder = String(account_holder).trim();
    const number = String(account_number).trim();
    const branch = branch_name != null ? String(branch_name).trim() : '';
    const bankStatus = ['pending', 'verified', 'rejected'].includes(status) ? status : 'verified';
    const masked = maskAccount(number);

    const existing = await db.query(
      `SELECT id FROM bank_accounts
       WHERE user_id = $1 AND status IN ('pending', 'verified')
       ORDER BY created_at DESC LIMIT 1`,
      [userId]
    );

    let row;
    if (existing.rows.length) {
      const updated = await db.query(
        `UPDATE bank_accounts
         SET bank_name = $1,
             branch_name = $2,
             account_holder = $3,
             account_number = $4,
             account_number_masked = $5,
             status = $6,
             is_default = TRUE,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $7
         RETURNING id, bank_name, branch_name, account_holder, account_number, account_number_masked, status, is_default, created_at`,
        [name, branch || null, holder, number, masked, bankStatus, existing.rows[0].id]
      );
      row = updated.rows[0];
    } else {
      const inserted = await db.query(
        `INSERT INTO bank_accounts
          (user_id, bank_name, branch_name, account_holder, account_number, account_number_masked, status, is_default)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
         RETURNING id, bank_name, branch_name, account_holder, account_number, account_number_masked, status, is_default, created_at`,
        [userId, name, branch || null, holder, number, masked, bankStatus]
      );
      row = inserted.rows[0];
    }

    res.json({ data: row, message: 'Bank account updated' });
  } catch (err) {
    console.error('Upsert user bank error:', err);
    res.status(500).json({ message: 'Failed to update bank account' });
  }
}

async function adjustUserBalance(req, res) {
  const client = await db.pool.connect();
  try {
    const userId = Number(req.params.id);
    const { amount, direction = 'credit', note = '' } = req.body;
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      return res.status(400).json({ message: 'Amount must be greater than 0' });
    }
    if (!['credit', 'debit'].includes(direction)) {
      return res.status(400).json({ message: 'Direction must be credit or debit' });
    }

    const user = await client.query(`SELECT id, role FROM users WHERE id = $1`, [userId]);
    if (!user.rows.length) return res.status(404).json({ message: 'User not found' });
    if (await denyIfCannotManage(req, res, userId, client)) return;

    await client.query('BEGIN');
    await ensureWallet(client, userId);
    const meta = {
      type: direction === 'credit' ? 'admin_credit' : 'admin_debit',
      referenceType: 'admin_adjust',
      note: note || `Admin ${direction}`,
      createdBy: req.user.id,
    };
    const result =
      direction === 'credit'
        ? await creditAvailable(client, userId, amt, meta)
        : await debitAvailable(client, userId, amt, meta);
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1,'balance_adjust','user',$2,$3)`,
      [req.user.id, userId, JSON.stringify({ amount: amt, direction, note })]
    );
    await client.query('COMMIT');
    res.json({
      data: {
        available_balance: Number(result.wallet.available_balance),
        frozen_balance: Number(result.wallet.frozen_balance),
      },
      message: 'Balance updated',
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Adjust balance error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Failed to adjust balance' });
  } finally {
    client.release();
  }
}

async function resetLoginPassword(req, res) {
  try {
    const userId = Number(req.params.id);
    const { password } = req.body;
    const target = await db.query(
      `SELECT id, role, parent_staff_id, COALESCE(is_developer, FALSE) AS is_developer
       FROM users WHERE id = $1`,
      [userId]
    );
    if (!target.rows[0]) return res.status(404).json({ message: 'User not found' });
    const row = target.rows[0];
    const minLen = row.role === 'customer' ? 4 : 6;
    if (!password || String(password).length < minLen) {
      return res.status(400).json({ message: `Password must be at least ${minLen} characters` });
    }
    if (row.role === 'admin' || row.is_developer) {
      if (!isDeveloper(req.user) || row.is_developer) {
        return res.status(403).json({ message: 'Developer access only' });
      }
    } else if (row.role === 'staff' && isSuperAdmin(req.user) && hasPermission(req.user, 'subAdmins')) {
      // Super admin resets sub-admins and their team members.
    } else {
      if (!hasPermission(req.user, 'users.password')) {
        return res.status(403).json({ message: 'Permission denied' });
      }
      if (await denyIfCannotManage(req, res, userId)) return;
    }
    const hashed = await bcrypt.hash(String(password), 10);
    const result = await db.query(
      `UPDATE users SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING id`,
      [hashed, userId]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'User not found' });
    await db.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1,'reset_login_pwd','user',$2,'{}')`,
      [req.user.id, userId]
    );
    res.json({ message: 'Login password reset' });
  } catch (err) {
    console.error('Reset login pwd error:', err);
    res.status(500).json({ message: 'Failed to reset login password' });
  }
}

async function resetTxnPassword(req, res) {
  try {
    const userId = Number(req.params.id);
    const { password } = req.body;
    if (!password || String(password).length < 4) {
      return res.status(400).json({ message: 'Transaction password must be at least 4 characters' });
    }
    if (await denyIfCannotManage(req, res, userId)) return;
    const hashed = await bcrypt.hash(String(password), 10);
    const result = await db.query(
      `UPDATE users SET transaction_password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING id`,
      [hashed, userId]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'User not found' });
    await db.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1,'reset_txn_pwd','user',$2,'{}')`,
      [req.user.id, userId]
    );
    res.json({ message: 'Transaction password reset' });
  } catch (err) {
    console.error('Reset txn pwd error:', err);
    res.status(500).json({ message: 'Failed to reset transaction password' });
  }
}

async function adjustUserTasks(req, res) {
  try {
    const userId = Number(req.params.id);
    const completed = req.body.completed_count != null ? Number(req.body.completed_count) : null;
    const limit = req.body.daily_limit != null ? Number(req.body.daily_limit) : null;

    if (completed != null && (!Number.isFinite(completed) || completed < 0)) {
      return res.status(400).json({ message: 'Invalid completed_count' });
    }
    if (limit != null && (!Number.isFinite(limit) || limit < 1)) {
      return res.status(400).json({ message: 'Invalid daily_limit' });
    }
    if (completed == null && limit == null) {
      return res.status(400).json({ message: 'Provide completed_count and/or daily_limit' });
    }

    const user = await db.query(`SELECT id FROM users WHERE id = $1`, [userId]);
    if (!user.rows.length) return res.status(404).json({ message: 'User not found' });
    if (await denyIfCannotManage(req, res, userId)) return;

    await db.query(
      `INSERT INTO daily_task_counters
         (user_id, task_date, completed_count, daily_limit, opening_limit, upgrade_bonus_granted)
       VALUES ($1, ${SQL_TODAY}, COALESCE($2, 0), COALESCE($3, 30), COALESCE($3, 30), FALSE)
       ON CONFLICT (user_id, task_date) DO UPDATE SET
         completed_count = COALESCE($2, daily_task_counters.completed_count),
         daily_limit = COALESCE($3, daily_task_counters.daily_limit),
         opening_limit = COALESCE($3, daily_task_counters.daily_limit),
         upgrade_bonus_granted = FALSE`,
      [userId, completed, limit]
    );

    const row = await db.query(
      `SELECT completed_count, daily_limit FROM daily_task_counters
       WHERE user_id = $1 AND task_date = ${SQL_TODAY}`,
      [userId]
    );

    await db.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1,'adjust_tasks','user',$2,$3)`,
      [req.user.id, userId, JSON.stringify({ completed_count: completed, daily_limit: limit })]
    );

    res.json({ data: row.rows[0], message: 'Tasks adjusted' });
  } catch (err) {
    console.error('Adjust tasks error:', err);
    res.status(500).json({ message: 'Failed to adjust tasks' });
  }
}

async function setUserLevel(req, res) {
  try {
    const userId = Number(req.params.id);
    const levelId = req.body.level_id != null ? Number(req.body.level_id) : null;
    if (!levelId) return res.status(400).json({ message: 'level_id is required' });

    const level = await db.query(`SELECT id, name, code FROM levels WHERE id = $1`, [levelId]);
    if (!level.rows.length) return res.status(404).json({ message: 'Level not found' });
    if (await denyIfCannotManage(req, res, userId)) return;

    const result = await db.query(
      `UPDATE users
       SET level_id = $1, level_upgraded_on = ${SQL_TODAY}, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING id, level_id`,
      [levelId, userId]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'User not found' });

    await db.query(
      `INSERT INTO daily_task_counters (user_id, task_date, completed_count, daily_limit)
       VALUES ($1, ${SQL_TODAY}, 0, 60)
       ON CONFLICT (user_id, task_date) DO UPDATE SET
         daily_limit = GREATEST(daily_task_counters.daily_limit, 60)`,
      [userId]
    );

    await db.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1,'level_upgrade','user',$2,$3)`,
      [req.user.id, userId, JSON.stringify({ level_id: levelId, level: level.rows[0].name })]
    );

    res.json({
      data: { ...result.rows[0], level_name: level.rows[0].name, level_code: level.rows[0].code },
      message: 'Level upgraded',
    });
  } catch (err) {
    console.error('Set user level error:', err);
    res.status(500).json({ message: 'Failed to upgrade level' });
  }
}

module.exports = {
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  getStaffOptions,
  listCatalogProducts,
  listUserInjections,
  injectLuckyGift,
  updateLuckyGift,
  cancelLuckyGift,
  getUserBank,
  upsertUserBank,
  adjustUserBalance,
  resetLoginPassword,
  resetTxnPassword,
  adjustUserTasks,
  setUserLevel,
};

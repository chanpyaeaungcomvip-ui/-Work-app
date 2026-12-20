const db = require('../config/database');
const {
  getLevelForUser,
  maybeUpgradeLevel,
  getDailyLimitForUser,
  getBasicLevelMinBalance,
  getPendingLevelUpgrade,
  displayDailyQuota,
  BASE_DAILY,
} = require('../services/levelService');
const { getActiveCommissionRule } = require('../services/commissionConfigService');
const { addCommission, ensureWallet, creditAvailable } = require('../services/walletService');
const { createNotification } = require('../utils/notify');
const { allow, TASK_STATUSES } = require('../utils/sqlSafe');
const {
  getSetting,
  checkPlatformOpen,
  getMaintenancePayload,
} = require('../services/platformSettingsService');
const { pickProductForBalance, MIN_PRICE } = require('../services/catalogService');
const { todayStr, SQL_TODAY, sqlDateYangon } = require('../utils/businessDate');
const {
  createGiftHold,
  getHoldStatus,
  clearHold,
  assertCanStartNextTask,
  assertCanCompleteLuckyGift,
  resolveLuckyGiftRequired,
  snapshotInjectHoldRequired,
  commissionFromInject,
  pinUnfinishedGiftProgress,
} = require('../services/giftHoldService');

async function assertPlatformOpen() {
  const maint = await getMaintenancePayload();
  if (maint.enabled) {
    const err = new Error(maint.message);
    err.status = 503;
    err.code = 'MAINTENANCE';
    throw err;
  }
  const timer = await getSetting('platform_timer');
  const msg = checkPlatformOpen(timer);
  if (msg) {
    const err = new Error(msg);
    err.status = 403;
    throw err;
  }
}

async function getOrCreateCounter(client, userId, date = todayStr()) {
  await pinUnfinishedGiftProgress(client, userId);
  const limit = await getDailyLimitForUser(client, userId);
  await client.query(
    `INSERT INTO daily_task_counters
       (user_id, task_date, completed_count, daily_limit, opening_limit, upgrade_bonus_granted)
     VALUES ($1, $2, 0, $3, $3, FALSE)
     ON CONFLICT (user_id, task_date) DO NOTHING`,
    [userId, date, limit]
  );
  await client.query(
    `UPDATE daily_task_counters
     SET
       daily_limit = CASE
         WHEN COALESCE(upgrade_bonus_granted, FALSE) THEN daily_limit
         ELSE $3
       END,
       opening_limit = CASE
         WHEN COALESCE(upgrade_bonus_granted, FALSE) THEN COALESCE(opening_limit, daily_limit)
         ELSE $3
       END
     WHERE user_id = $1 AND task_date = $2`,
    [userId, date, limit]
  );
  const result = await client.query(
    `SELECT * FROM daily_task_counters WHERE user_id = $1 AND task_date = $2 FOR UPDATE`,
    [userId, date]
  );
  return result.rows[0];
}

async function getTodaySummary(req, res) {
  try {
    await pinUnfinishedGiftProgress(db, req.user.id);
    const date = todayStr();
    const counterRes = await db.query(
      `SELECT * FROM daily_task_counters WHERE user_id = $1 AND task_date = $2`,
      [req.user.id, date]
    );
    const levelForLimit = await getLevelForUser(db, req.user.id);
    const liveLimit = Number(levelForLimit?.daily_task_limit) || BASE_DAILY;
    const shown = displayDailyQuota(counterRes.rows[0], liveLimit);
    const completed = shown.completed_count;
    const limit = shown.daily_limit;

    const active = await db.query(
      `SELECT t.*, o.order_code, o.title AS order_title, o.amount AS order_amount,
              o.product_name, o.product_image
       FROM tasks t
       LEFT JOIN orders o ON o.id = t.order_id
       WHERE t.customer_id = $1
         AND t.status IN ('pending', 'in_progress')
         AND (${sqlDateYangon('t.created_at')} = ${SQL_TODAY}
              OR t.status = 'in_progress')
       ORDER BY t.created_at DESC
       LIMIT 1`,
      [req.user.id]
    );

    const commissionToday = await db.query(
      `SELECT COALESCE(SUM(earned_amount), 0)::float AS total
       FROM commission_records
       WHERE user_id = $1
         AND ${sqlDateYangon('created_at')} = ${SQL_TODAY}
         AND status = 'confirmed'`,
      [req.user.id]
    );

    const history = await db.query(
      `SELECT t.*, o.order_code, o.product_name, o.product_image
       FROM tasks t
       LEFT JOIN orders o ON o.id = t.order_id
       WHERE t.customer_id = $1
       ORDER BY t.created_at DESC
       LIMIT 20`,
      [req.user.id]
    );

    const level = levelForLimit;
    const giftHold = await getHoldStatus(db, req.user.id);
    if (giftHold.active && giftHold.hold?.task_id) {
      const linked = await db.query(
        `SELECT id, locked_total, injection_cost FROM lucky_gift_injections WHERE used_task_id = $1 LIMIT 1`,
        [giftHold.hold.task_id]
      );
      if (!linked.rows[0]) {
        await db.query(
          `UPDATE lucky_gift_holds SET status = 'cancelled' WHERE id = $1 AND status = 'pending'`,
          [giftHold.hold.id]
        );
        giftHold.active = false;
        giftHold.hold = null;
      }
    }
    if (giftHold.active) {
      const remain = Math.max(
        0,
        Math.round((Number(giftHold.required_amount || 0) - Number(giftHold.available_balance || 0)) * 100) / 100
      );
      giftHold.shortfall = remain;
      giftHold.fill_amount = remain;
    }
    const basicMin = await getBasicLevelMinBalance(db);
    const walletRes = await db.query(
      `SELECT available_balance FROM wallets WHERE user_id = $1`,
      [req.user.id]
    );
    const available = Number(walletRes.rows[0]?.available_balance || 0);
    const shortfall = Math.max(0, Math.round((basicMin.required - available) * 100) / 100);
    const pendingUpgrade = await getPendingLevelUpgrade(db, req.user.id);

    const currentTask = active.rows[0] || null;
    if (currentTask) {
      const injFlag = await db.query(
        `SELECT 1 FROM lucky_gift_injections WHERE used_task_id = $1 LIMIT 1`,
        [currentTask.id]
      );
      currentTask.is_lucky_gift = Boolean(injFlag.rows[0]);
      if (currentTask.is_lucky_gift) {
        const payRow = await db.query(
          `SELECT commission_type, commission_value, commission_rate
           FROM lucky_gift_injections WHERE used_task_id = $1 LIMIT 1`,
          [currentTask.id]
        );
        const pay = commissionFromInject(
          payRow.rows[0],
          Number(currentTask.base_amount || currentTask.order_amount || 0),
          Number(currentTask.commission_rate || level.commission_rate)
        );
        currentTask.commission_rate = pay.rate;
        currentTask.commission_amount = pay.amount;
      }
    }

    res.json({
      daily_limit: limit,
      completed_count: Number(completed),
      remaining_count: shown.remaining_count,
      today_commission: commissionToday.rows[0].total,
      commission_rate: Number(level.commission_rate),
      level: { code: level.code, name: level.name, commission_rate: Number(level.commission_rate) },
      current_task: currentTask,
      history: history.rows,
      balance_gate: {
        required_amount: basicMin.required,
        available_balance: available,
        shortfall,
        blocked: available < basicMin.required,
        level_name: basicMin.level_name,
      },
      pending_upgrade: pendingUpgrade,
      gift_hold: giftHold.active
        ? {
            active: true,
            required_amount: giftHold.required_amount,
            fill_amount: Number(giftHold.shortfall || giftHold.fill_amount || 0),
            available_balance: giftHold.available_balance,
            shortfall: giftHold.shortfall,
            task_id: giftHold.hold?.task_id || null,
          }
        : { active: false },
    });
  } catch (err) {
    console.error('Today summary error:', err);
    res.status(500).json({ message: 'Failed to load task summary' });
  }
}

async function startTask(req, res) {
  const client = await db.pool.connect();
  try {
    await assertPlatformOpen();
    await client.query('BEGIN');
    const counter = await getOrCreateCounter(client, req.user.id);
    if (Number(counter.completed_count) >= Number(counter.daily_limit)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: `Daily task limit of ${counter.daily_limit} reached`,
      });
    }

    const existing = await client.query(
      `SELECT t.*
       FROM tasks t
       WHERE t.customer_id = $1 AND t.status IN ('pending', 'in_progress')
       ORDER BY t.id DESC
       LIMIT 1
       FOR UPDATE OF t`,
      [req.user.id]
    );
    if (existing.rows.length) {
      const orderMeta = await client.query(
        `SELECT order_code, amount AS order_amount, product_name, product_image FROM orders WHERE id = $1`,
        [existing.rows[0].order_id]
      );
      const injFlag = await client.query(
        `SELECT 1 FROM lucky_gift_injections WHERE used_task_id = $1 LIMIT 1`,
        [existing.rows[0].id]
      );
      await client.query('COMMIT');
      return res.json({
        task: { ...existing.rows[0], ...(orderMeta.rows[0] || {}) },
        resumed: true,
        is_lucky_gift: Boolean(injFlag.rows[0]),
      });
    }

    const wallet = await ensureWallet(client, req.user.id);
    const basicMin = await getBasicLevelMinBalance(client);
    const available = Number(wallet.available_balance || 0);
    if (available < basicMin.required) {
      const shortfall = Math.round((basicMin.required - available) * 100) / 100;
      await client.query('ROLLBACK');
      return res.status(403).json({
        code: 'BASIC_BALANCE_REQUIRED',
        message: `Need at least ${basicMin.required} USD available balance (${basicMin.level_name}) to start order tasks`,
        required_amount: basicMin.required,
        available_balance: available,
        shortfall,
        level_name: basicMin.level_name,
      });
    }

    // Block next task until Lucky Gift deposit top-up is met
    try {
      await assertCanStartNextTask(client, req.user.id);
    } catch (holdErr) {
      await client.query('ROLLBACK');
      return res.status(holdErr.status || 403).json({
        message: holdErr.message,
        code: holdErr.code || 'GIFT_DEPOSIT_REQUIRED',
        gift_hold: holdErr.gift_hold || null,
      });
    }

    const level = await getLevelForUser(client, req.user.id);
    const rule = await getActiveCommissionRule(client);
    const taskNo = Number(counter.completed_count) + 1;
    const shownQuota = displayDailyQuota(counter, Number(level.daily_task_limit || BASE_DAILY));
    const injectSlot = Number(shownQuota.completed_count) + 1;
    const injectRes = await client.query(
      `SELECT * FROM lucky_gift_injections
       WHERE user_id = $1 AND status = 'pending'
         AND (injection_orders = $2 OR injection_orders = 0)
       ORDER BY CASE WHEN injection_orders = $2 THEN 0 ELSE 1 END, id ASC
       LIMIT 1
       FOR UPDATE`,
      [req.user.id, injectSlot]
    );
    const injected = injectRes.rows[0] || null;

    let baseAmount = Math.max(MIN_PRICE, available);
    let rate = Number(level.commission_rate || rule.commission_rate || 0.01);
    let title = `Task #${String(taskNo).padStart(3, '0')}`;
    let description = '';
    let isLucky = false;
    let giftMeta = null;
    let productName = null;
    let productImage = null;
    let order = null;

    if (injected) {
      productName = injected.product_name || null;
      productImage = injected.product_image || null;
      if (injected.product_id && (!productName || !productImage)) {
        const catalog = await client.query(
          `SELECT name, image_url, price::float AS price FROM catalog_products WHERE id = $1`,
          [injected.product_id]
        );
        if (catalog.rows[0]) {
          productName = productName || catalog.rows[0].name;
          productImage = productImage || catalog.rows[0].image_url;
          if (!Number(injected.product_price)) {
            injected.product_price = catalog.rows[0].price;
          }
        }
      }
      if (!productName) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          message: 'Lucky Gift inject has no product. Cancel it and inject the product again.',
        });
      }
      const catalogPrice = Number(injected.product_price || 0);
      baseAmount = injected.snap_catalog
        ? Number(injected.reward_amount || injected.locked_total || catalogPrice)
        : catalogPrice || Number(injected.reward_amount || 0);
      if (injected.commission_type === 'fixed') {
        const fixed = Number(injected.commission_value || 0);
        rate = baseAmount > 0 ? fixed / baseAmount : 0;
      } else {
        rate = Number(injected.commission_rate || Number(injected.commission_value || 5) / 100);
      }
      title = `Lucky Gift · ${productName}`;
      description = `Lucky Gift · ${productName}`;
      isLucky = true;
      giftMeta = injected;
      const code = `LG-${Date.now().toString(36).toUpperCase()}`;
      const created = await client.query(
        `INSERT INTO orders
          (order_code, customer_id, customer_name, title, description, product_name, product_image, quantity, amount, status, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 1, $8, 'in_progress', $2)
         RETURNING *`,
        [
          code,
          req.user.id,
          req.user.name || req.user.username || 'Customer',
          title,
          description,
          productName,
          productImage,
          baseAmount,
        ]
      );
      order = created.rows[0];
    } else {
      const orderRes = await client.query(
        `SELECT o.*
         FROM orders o
         WHERE o.status IN ('approved', 'in_progress', 'pending')
           AND NOT EXISTS (
             SELECT 1 FROM tasks t
             WHERE t.order_id = o.id AND t.customer_id = $1 AND t.status = 'completed'
           )
         ORDER BY o.created_at ASC
         LIMIT 1
         FOR UPDATE SKIP LOCKED`,
        [req.user.id]
      );
      order = orderRes.rows[0];
      if (!order) {
        const code = `ORD-${Date.now().toString(36).toUpperCase()}`;
        const created = await client.query(
          `INSERT INTO orders
            (order_code, customer_id, customer_name, title, description, product_name, product_image, quantity, amount, status, created_by)
           VALUES ($1, NULL, 'System Pool', 'Order Task Pool', 'Auto-generated order task', 'Order Task', NULL, 1, 50000, 'approved', $2)
           RETURNING *`,
          [code, req.user.id]
        );
        order = created.rows[0];
      }
      description = `Process order ${order.order_code}`;
      const usedProducts = await client.query(
        `SELECT DISTINCT
            TRIM(COALESCE(o.product_name, t.title, '')) AS product_name,
            TRIM(COALESCE(o.product_image, '')) AS product_image
         FROM tasks t
         LEFT JOIN orders o ON o.id = t.order_id
         WHERE t.customer_id = $1
           AND t.status <> 'cancelled'
           AND ${sqlDateYangon('t.created_at')} = ${SQL_TODAY}`,
        [req.user.id]
      );
      const picked = await pickProductForBalance(client, available, {
        commissionRate: rate,
        dailyLimit: Number(counter.daily_limit || 30),
        targetDailyProfit: 10,
        excludeNames: usedProducts.rows
          .map((r) => r.product_name)
          .filter((n) => n && n !== 'Order Task' && n !== 'Order Task Pool'),
        excludeImages: usedProducts.rows.map((r) => r.product_image).filter(Boolean),
      });
      if (picked) {
        productName = picked.name;
        productImage = picked.image_url || null;
        baseAmount = Number(picked.price);
        title = picked.name;
        description = `${picked.category || 'Product'} · Task #${String(taskNo).padStart(3, '0')}`;
      } else {
        baseAmount = Math.round(Math.min(available, Math.max(MIN_PRICE, available * 0.85)) * 100) / 100;
      }
      await client.query(
        `UPDATE orders
         SET amount = $1,
             product_name = COALESCE($2, product_name),
             product_image = COALESCE($3, product_image),
             title = COALESCE($4, title)
         WHERE id = $5`,
        [baseAmount, productName, productImage, productName, order.id]
      );
    }

    const paid = commissionFromInject(injected, baseAmount, rate);
    if (injected) {
      rate = paid.rate;
    }
    const commissionAmount = paid.amount;

    const task = await client.query(
      `INSERT INTO tasks
        (order_id, title, description, assigned_to, customer_id, priority, status,
         task_no, commission_rate, commission_amount, base_amount, created_by)
       VALUES ($1,$2,$3,$4,$4,'medium','in_progress',$5,$6,$7,$8,$4)
       RETURNING *`,
      [
        order.id,
        title,
        description,
        req.user.id,
        taskNo,
        rate,
        commissionAmount,
        baseAmount,
      ]
    );

    if (injected) {
      await client.query(
        `UPDATE lucky_gift_injections
         SET status = 'used', used_task_id = $1, used_at = NOW(), completed = FALSE,
             injection_orders = CASE WHEN injection_orders = 0 THEN $3 ELSE injection_orders END
         WHERE id = $2`,
        [task.rows[0].id, injected.id, taskNo]
      );
    }

    let giftRequired = 0;
    if (isLucky) {
      const fallbackNeed = await resolveLuckyGiftRequired(client, baseAmount, injected);
      giftRequired = snapshotInjectHoldRequired(available, injected, fallbackNeed);
      await createGiftHold(client, {
        userId: req.user.id,
        taskId: task.rows[0].id,
        requiredAmount: giftRequired,
      });
    }

    if (order.status === 'approved' || order.status === 'pending') {
      await client.query(`UPDATE orders SET status = 'in_progress', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [
        order.id,
      ]);
    }

    await client.query('COMMIT');
    res.status(201).json({
      task: {
        ...task.rows[0],
        order_code: order.order_code,
        order_amount: order.amount,
        product_name: productName || order.product_name,
        product_image: productImage || order.product_image,
      },
      resumed: false,
      is_lucky_gift: isLucky,
      gift: giftMeta
        ? {
            name: giftMeta.reward_name,
            amount: Number(giftMeta.reward_amount),
            rate: Number(giftMeta.commission_rate),
            injected: Boolean(injected),
          }
        : null,
      gift_hold: isLucky
        ? {
            active: true,
            required_amount: giftRequired,
            fill_amount: Math.max(0, Math.round((giftRequired - available) * 100) / 100),
            shortfall: Math.max(0, Math.round((giftRequired - available) * 100) / 100),
            message: `Deposit ${Math.max(0, giftRequired - available).toFixed(2)} USD to complete this Lucky Gift`,
          }
        : null,
    });
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* not in a transaction */
    }
    console.error('Start task error:', err.message, err.stack);
    res.status(err.status || 500).json({
      code: err.code || undefined,
      message: err.status ? err.message : 'Failed to start task',
      detail: err.status ? undefined : err.message,
    });
  } finally {
    client.release();
  }
}

async function completeTask(req, res) {
  const client = await db.pool.connect();
  try {
    await assertPlatformOpen();
    const idempotencyKey = req.headers['idempotency-key'] || req.body.idempotency_key || `complete-${req.params.id}-${req.user.id}`;

    await client.query('BEGIN');

    const existingCommission = await client.query(
      `SELECT * FROM commission_records WHERE idempotency_key = $1`,
      [idempotencyKey]
    );
    if (existingCommission.rows.length) {
      await client.query('COMMIT');
      return res.json({ message: 'Already completed', commission: existingCommission.rows[0], duplicate: true });
    }

    const taskRes = await client.query(
      `SELECT t.* FROM tasks t WHERE t.id = $1 FOR UPDATE OF t`,
      [req.params.id]
    );
    if (!taskRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Task not found' });
    }

    const orderMeta = taskRes.rows[0].order_id
      ? await client.query(`SELECT order_code, amount AS order_amount FROM orders WHERE id = $1`, [
          taskRes.rows[0].order_id,
        ])
      : { rows: [] };
    const task = { ...taskRes.rows[0], ...(orderMeta.rows[0] || {}) };
    if (task.customer_id !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Access denied' });
    }
    if (task.status === 'completed') {
      await client.query('COMMIT');
      return res.json({ message: 'Task already completed', task, duplicate: true });
    }
    if (task.status === 'cancelled') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Task was cancelled' });
    }

    const counter = await getOrCreateCounter(client, req.user.id);
    if (Number(counter.completed_count) >= Number(counter.daily_limit)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: `Daily task limit of ${counter.daily_limit} reached`,
      });
    }

    const level = await getLevelForUser(client, req.user.id);
    const baseAmount = Number(task.base_amount || task.order_amount || 0);
    let rate = Number(task.commission_rate || level.commission_rate);
    let earned = Math.round(baseAmount * rate * 100) / 100;

    const injectOnTask = await client.query(
      `SELECT * FROM lucky_gift_injections WHERE used_task_id = $1 LIMIT 1`,
      [task.id]
    );
    const holdOnTask = await client.query(
      `SELECT * FROM lucky_gift_holds WHERE task_id = $1 AND status = 'pending' LIMIT 1`,
      [task.id]
    );
    const isLuckyTask = Boolean(injectOnTask.rows[0]);

    if (isLuckyTask) {
      const pay = commissionFromInject(injectOnTask.rows[0], baseAmount, rate);
      rate = pay.rate;
      earned = pay.amount;
      const holdNeed = Number(holdOnTask.rows[0]?.required_amount || 0);
      const availNow = Number((await client.query(
        `SELECT available_balance FROM wallets WHERE user_id = $1`,
        [req.user.id]
      )).rows[0]?.available_balance || 0);
      const need = holdNeed > 0
        ? holdNeed
        : snapshotInjectHoldRequired(availNow, injectOnTask.rows[0], baseAmount);
      try {
        await assertCanCompleteLuckyGift(client, req.user.id, need);
      } catch (holdErr) {
        await client.query('ROLLBACK');
        return res.status(holdErr.status || 403).json({
          message: holdErr.message,
          code: holdErr.code || 'GIFT_DEPOSIT_REQUIRED',
          gift_hold: holdErr.gift_hold || null,
        });
      }
    }
    const taskNo = Number(task.task_no || Number(counter.completed_count) + 1);

    const updatedTask = await client.query(
      `UPDATE tasks
       SET status = 'completed',
           commission_amount = $1,
           commission_rate = $2,
           base_amount = $3,
           completed_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP,
           idempotency_key = $4
       WHERE id = $5
       RETURNING *`,
      [earned, rate, baseAmount, idempotencyKey, task.id]
    );

    await client.query(
      `UPDATE daily_task_counters
       SET completed_count = completed_count + 1
       WHERE id = $1`,
      [counter.id]
    );

    const commission = await client.query(
      `INSERT INTO commission_records
        (user_id, task_id, order_id, level_id, base_amount, commission_rate, earned_amount, status, idempotency_key)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'confirmed',$8)
       RETURNING *`,
      [req.user.id, task.id, task.order_id, level.id, baseAmount, rate, earned, idempotencyKey]
    );

    await ensureWallet(client, req.user.id);
    await addCommission(client, req.user.id, earned, {
      idempotencyKey: `wallet-${idempotencyKey}`,
      referenceType: 'task',
      referenceId: task.id,
      note: `Commission for ${task.title}`,
      createdBy: req.user.id,
    });

    // Team commission → inviter (% of this task profit)
    try {
      const commissions = await getSetting('commissions', client);
      const pct = Number(commissions.team_commission_pct || 0);
      if (pct > 0) {
        const inv = await client.query(`SELECT invited_by FROM users WHERE id = $1`, [req.user.id]);
        const inviterId = inv.rows[0]?.invited_by;
        if (inviterId) {
          let teamAmt = Math.round(earned * (pct / 100) * 100) / 100;
          if (earned > 0 && pct > 0 && teamAmt < 0.01) teamAmt = 0.01;
          if (teamAmt > 0) {
            await creditAvailable(client, inviterId, teamAmt, {
              type: 'team_commission',
              idempotencyKey: `team-${idempotencyKey}`,
              referenceType: 'task',
              referenceId: task.id,
              note: `Team commission ${pct}% from user #${req.user.id}`,
              createdBy: req.user.id,
            });
          }
        }
      }
    } catch (teamErr) {
      console.error('Team commission error:', teamErr.message);
    }

    let reward = null;
    const injectUsed = await client.query(
      `SELECT * FROM lucky_gift_injections WHERE used_task_id = $1 AND status = 'used' LIMIT 1`,
      [task.id]
    );
    const injectedGift = injectUsed.rows[0] || null;
    const isLuckyGift = Boolean(injectedGift);

    if (isLuckyGift) {
      const giftName = injectedGift.reward_name || 'Lucky Gift';
      const giftKey = `inject-gift-${injectedGift.id}`;
      const giftInsert = await client.query(
        `INSERT INTO reward_records
          (user_id, task_id, reward_rule_id, reward_name, task_number,
           reward_amount, commission_rate, earned_amount, reward_date, idempotency_key)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,${SQL_TODAY},$9)
         ON CONFLICT (idempotency_key) DO NOTHING
         RETURNING *`,
        [
          req.user.id,
          task.id,
          null,
          giftName,
          taskNo,
          baseAmount,
          rate,
          earned,
          giftKey,
        ]
      );
      reward = giftInsert.rows[0] || null;
    }

    if (task.order_id) {
      await client.query(
        `UPDATE orders SET status = 'completed', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [task.order_id]
      );
    }

    const beforeLevel = await getLevelForUser(client, req.user.id);
    const newLevel = await maybeUpgradeLevel(client, req.user.id);
    if (isLuckyGift) {
      await createNotification({
        userId: req.user.id,
        title: `${injectedGift?.reward_name || 'Lucky Gift'} unlocked`,
        message: `You earned USD ${Number(earned).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} from ${task.title}`,
        type: 'reward',
        relatedType: 'task',
        relatedId: task.id,
        client,
      });
    }
    if (newLevel && beforeLevel && Number(newLevel.id) !== Number(beforeLevel.id)) {
      await createNotification({
        userId: req.user.id,
        title: `Level upgraded to ${newLevel.name}`,
        message: `${beforeLevel.name} → ${newLevel.name}. Daily tasks and commission now follow the new level.`,
        type: 'level',
        relatedType: 'level',
        relatedId: newLevel.id,
        client,
      });
    }

    await client.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1, 'task_complete', 'task', $2, $3)`,
      [
        req.user.id,
        task.id,
        JSON.stringify({
          earned,
          rate,
          baseAmount,
          taskNo,
          gift: isLuckyGift,
          injected: Boolean(injectedGift),
        }),
      ]
    );

    // Unlock next tasks after Lucky Gift is completed (balance already verified)
    if (isLuckyGift || isLuckyTask) {
      await clearHold(client, req.user.id, task.id);
      await client.query(
        `UPDATE lucky_gift_injections
         SET completed = TRUE, used_at = COALESCE(used_at, NOW())
         WHERE used_task_id = $1`,
        [task.id]
      );
    }

    await client.query('COMMIT');
    res.json({
      task: updatedTask.rows[0],
      commission: commission.rows[0],
      reward,
      is_lucky_gift: isLuckyGift,
      level: newLevel,
      duplicate: false,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Complete task error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Failed to complete task' });
  } finally {
    client.release();
  }
}

async function cancelActiveTask(req, res) {
  try {
    const result = await db.query(
      `UPDATE tasks
       SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND customer_id = $2 AND status IN ('pending', 'in_progress')
       RETURNING *`,
      [req.params.id, req.user.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ message: 'Active task not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Cancel task error:', err);
    res.status(500).json({ message: 'Failed to cancel task' });
  }
}

async function listCommissions(req, res) {
  try {
    const result = await db.query(
      `SELECT c.*, t.title AS task_title, o.order_code
       FROM commission_records c
       LEFT JOIN tasks t ON t.id = c.task_id
       LEFT JOIN orders o ON o.id = c.order_id
       WHERE c.user_id = $1
       ORDER BY c.created_at DESC
       LIMIT 100`,
      [req.user.id]
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error('List commissions error:', err);
    res.status(500).json({ message: 'Failed to load commissions' });
  }
}

async function listTaskHistory(req, res) {
  try {
    const { status = '' } = req.query;
    const params = [req.user.id];
    let where = 'WHERE t.customer_id = $1';
    const safeStatus = allow(status, TASK_STATUSES);
    if (safeStatus) {
      params.push(safeStatus);
      where += ` AND t.status = $${params.length}`;
    }
    const result = await db.query(
      `SELECT t.*, o.order_code, o.product_name, o.product_image
       FROM tasks t
       LEFT JOIN orders o ON o.id = t.order_id
       ${where}
       ORDER BY t.created_at DESC
       LIMIT 100`,
      params
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error('Task history error:', err);
    res.status(500).json({ message: 'Failed to load task history' });
  }
}

module.exports = {
  getTodaySummary,
  startTask,
  completeTask,
  cancelActiveTask,
  listCommissions,
  listTaskHistory,
};

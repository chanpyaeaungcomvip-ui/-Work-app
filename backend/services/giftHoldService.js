const { getSetting } = require('./platformSettingsService');
const { getDailyLimitForUser } = require('./levelService');
const { todayStr, SQL_TODAY } = require('../utils/businessDate');

function roundMoney(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

/** Payout from admin inject % / fixed amount — not the user VIP level rate. */
function commissionFromInject(injected, baseAmount, fallbackRate) {
  const base = Number(baseAmount || 0);
  const fallback = Number(fallbackRate || 0);
  if (!injected) {
    return { rate: fallback, amount: roundMoney(base * fallback) };
  }
  if (String(injected.commission_type || 'percent').toLowerCase() === 'fixed') {
    const amount = roundMoney(injected.commission_value);
    const rate = base > 0 ? amount / base : 0;
    return { rate, amount };
  }
  const pct = Number(injected.commission_value);
  const rate =
    Number.isFinite(pct) && pct > 0 ? pct / 100 : Number(injected.commission_rate || fallback || 0);
  return { rate, amount: roundMoney(base * rate) };
}

/** Extra USD the customer must deposit (the admin Injection cost). */
function injectionFillAmount(injected) {
  if (!injected) return 0;
  const cost = Number(injected.injection_cost);
  if (Number.isFinite(cost) && cost > 0) return roundMoney(cost);
  return 0;
}

/**
 * Extra USD that must be deposited for this inject (not reduced by existing wallet).
 * Wallet floor is snapshotted at gift start as available + this fill amount.
 */
function injectionRequiredAmount(injected) {
  return injectionFillAmount(injected);
}

/** Wallet must reach available-at-snapshot + injection cost so prior profits do not shrink the $300. */
function snapshotInjectHoldRequired(available, injected, fallbackRequired) {
  const fill = injectionFillAmount(injected);
  if (fill > 0) return roundMoney(Number(available || 0) + fill);
  return roundMoney(fallbackRequired);
}

/** Injected Lucky Gift uses Add-injection amount. Otherwise Settings, then gift order amount. */
async function resolveLuckyGiftRequired(client, giftAmount, injected = null) {
  const fromInject = injectionRequiredAmount(injected);
  if (fromInject > 0) return fromInject;
  const s = await getSetting('lucky_gift', client);
  const configured = Number(s.deposit_required);
  if (Number.isFinite(configured) && configured > 0) {
    return Math.round(configured * 100) / 100;
  }
  return Math.max(0, Number(giftAmount || 0));
}

async function readBalance(client, userId) {
  const walletRes = await client.query(
    `SELECT available_balance FROM wallets WHERE user_id = $1`,
    [userId]
  );
  if (walletRes.rows[0]) return Number(walletRes.rows[0].available_balance || 0);
  await client.query(`INSERT INTO wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [
    userId,
  ]);
  return 0;
}

async function createGiftHold(client, { userId, taskId, requiredAmount }) {
  const amt = Number(requiredAmount);
  if (!Number.isFinite(amt) || amt <= 0) return null;

  await client.query(
    `UPDATE lucky_gift_holds SET status = 'cancelled'
     WHERE user_id = $1 AND status = 'pending'`,
    [userId]
  );

  const result = await client.query(
    `INSERT INTO lucky_gift_holds (user_id, task_id, required_amount, status)
     VALUES ($1,$2,$3,'pending')
     RETURNING *`,
    [userId, taskId || null, amt]
  );
  return result.rows[0];
}

async function getPendingHold(client, userId) {
  const result = await client.query(
    `SELECT h.*, t.title AS task_title, t.status AS task_status
     FROM lucky_gift_holds h
     LEFT JOIN tasks t ON t.id = h.task_id
     WHERE h.user_id = $1 AND h.status = 'pending'
     ORDER BY h.id DESC
     LIMIT 1`,
    [userId]
  );
  return result.rows[0] || null;
}

async function getHoldStatus(client, userId) {
  const hold = await getPendingHold(client, userId);
  if (!hold) {
    return {
      active: false,
      required_amount: 0,
      available_balance: null,
      shortfall: 0,
      hold: null,
      balance_met: true,
    };
  }

  const available = await readBalance(client, userId);
  const required = Number(hold.required_amount || 0);
  const shortfall = Math.max(0, roundMoney(required - available));
  const balance_met = available >= required;
  const fill_amount = Math.min(required, shortfall > 0 ? shortfall : required);

  return {
    // Stay active until cleared after gift complete — blocks next tasks
    active: true,
    required_amount: required,
    fill_amount: roundMoney(fill_amount),
    available_balance: available,
    shortfall,
    balance_met,
    met: balance_met,
    hold,
  };
}

async function clearHold(client, userId, taskId = null) {
  if (taskId) {
    await client.query(
      `UPDATE lucky_gift_holds
       SET status = 'cleared', cleared_at = NOW()
       WHERE user_id = $1 AND status = 'pending' AND (task_id = $2 OR task_id IS NULL)`,
      [userId, taskId]
    );
  } else {
    await client.query(
      `UPDATE lucky_gift_holds
       SET status = 'cleared', cleared_at = NOW()
       WHERE user_id = $1 AND status = 'pending'`,
      [userId]
    );
  }
}

/** Block starting a NEW task while a Lucky Gift hold is still pending */
async function assertCanStartNextTask(client, userId) {
  const status = await getHoldStatus(client, userId);
  if (!status.active) return status;

  const short = status.shortfall;
  const need = status.required_amount;
  const fill = Number(status.fill_amount || short || need);
  const msg = status.balance_met
    ? `Complete your Lucky Gift order first (deposit requirement is met). Then you can start the next task.`
    : `Lucky Gift: deposit ${fill.toFixed(2)} USD more before the next task.`;

  const err = new Error(msg);
  err.status = 403;
  err.code = 'GIFT_DEPOSIT_REQUIRED';
  err.gift_hold = status;
  throw err;
}

async function assertCanCompleteLuckyGift(client, userId, requiredAmount) {
  const available = await readBalance(client, userId);
  const required = Number(requiredAmount || 0);
  if (available < required) {
    const shortfall = Math.round((required - available) * 100) / 100;
    const err = new Error(
      `Lucky Gift: deposit ${shortfall.toFixed(2)} USD more first, then submit.`
    );
    err.status = 403;
    err.code = 'GIFT_DEPOSIT_REQUIRED';
    err.gift_hold = {
      active: true,
      required_amount: required,
      available_balance: available,
      shortfall,
      balance_met: false,
    };
    throw err;
  }
}

/** Resume a Lucky Gift that was already open before today. A new inject waits for today's own count. */
async function pinUnfinishedGiftProgress(client, userId) {
  const gifts = await client.query(
    `SELECT g.injection_orders, g.status,
            (timezone('Asia/Yangon', g.created_at::timestamptz))::date < ${SQL_TODAY} AS gift_before_today,
            t.task_no, t.status AS task_status,
            (timezone('Asia/Yangon', t.created_at::timestamptz))::date < ${SQL_TODAY} AS task_before_today
     FROM lucky_gift_injections g
     LEFT JOIN tasks t ON t.id = g.used_task_id
     WHERE g.user_id = $1
       AND COALESCE(g.completed, FALSE) = FALSE
       AND g.status IN ('pending', 'used')`,
    [userId]
  );
  if (!gifts.rows.length) return;

  const open = gifts.rows.find(
    (g) => g.status === 'used' && g.task_status === 'in_progress' && Number(g.task_no) > 0
  );
  const limit = await getDailyLimitForUser(client, userId);
  let carry = 0;
  let forceGiftPosition = false;
  if (open && open.task_before_today) {
    const slotRaw = Number(open.injection_orders) > 0 ? Number(open.injection_orders) : Number(open.task_no);
    const pinnedSlot = Math.min(Math.max(slotRaw, 1), limit);
    carry = pinnedSlot - 1;
    forceGiftPosition = true;
  } else if (!open) {
    const priorSlots = gifts.rows
      .filter((g) => g.gift_before_today)
      .map((g) => Number(g.injection_orders) || 0)
      .filter((n) => n > 0);
    if (priorSlots.length) {
      const prev = await client.query(
        `SELECT completed_count, opening_limit, daily_limit, upgrade_bonus_granted
         FROM daily_task_counters
         WHERE user_id = $1 AND task_date < ${SQL_TODAY}
         ORDER BY task_date DESC
         LIMIT 1`,
        [userId]
      );
      const prevRow = prev.rows[0];
      let prevDone = Number(prevRow?.completed_count || 0);
      if (prevRow && prevRow.upgrade_bonus_granted) {
        const opening = Number(prevRow.opening_limit || limit);
        if (prevDone >= opening) prevDone = Math.max(0, prevDone - opening);
      }
      prevDone = Math.min(prevDone, limit);
      const slot = Math.min(...priorSlots);
      if (prevDone > 0 && prevDone < slot) {
        carry = Math.min(prevDone, Math.max(0, limit - 1));
      }
    }
  }
  if (carry <= 0) return;

  await client.query(
    `INSERT INTO daily_task_counters
       (user_id, task_date, completed_count, daily_limit, opening_limit, upgrade_bonus_granted)
     VALUES ($1, $2, $3, $4, $4, FALSE)
     ON CONFLICT (user_id, task_date) DO UPDATE
       SET completed_count = CASE
             WHEN daily_task_counters.upgrade_bonus_granted THEN daily_task_counters.completed_count
             WHEN $5::boolean THEN EXCLUDED.completed_count
             ELSE LEAST(
               $4 - 1,
               GREATEST(daily_task_counters.completed_count, EXCLUDED.completed_count)
             )
           END,
           daily_limit = CASE
             WHEN daily_task_counters.upgrade_bonus_granted THEN daily_task_counters.daily_limit
             ELSE $4
           END,
           opening_limit = CASE
             WHEN daily_task_counters.upgrade_bonus_granted THEN daily_task_counters.opening_limit
             ELSE $4
           END`,
    [userId, todayStr(), carry, limit, forceGiftPosition]
  );
}

module.exports = {
  pinUnfinishedGiftProgress,
  createGiftHold,
  getPendingHold,
  getHoldStatus,
  clearHold,
  assertCanStartNextTask,
  assertCanCompleteLuckyGift,
  resolveLuckyGiftRequired,
  injectionRequiredAmount,
  injectionFillAmount,
  snapshotInjectHoldRequired,
  commissionFromInject,
};

const db = require('../config/database');
const { SQL_TODAY, todayStr } = require('../utils/businessDate');

const BASE_DAILY = 30;
const UPGRADE_DAY_LIMIT = 60; // 30 × 2 on level-up day

function mapLevelRow(row) {
  if (!row) return null;
  return {
    ...row,
    id: Number(row.id),
    commission_rate: Number(row.commission_rate || 0),
    daily_task_limit: Number(row.daily_task_limit || BASE_DAILY),
    target_amount: Number(row.target_amount || 0),
    min_deposit_amount: Number(row.min_deposit_amount || 0),
    max_deposit_amount:
      row.max_deposit_amount == null ? null : Number(row.max_deposit_amount),
    sort_order: Number(row.sort_order || 0),
  };
}

async function getLevelForUser(client, userId) {
  const result = await client.query(
    `SELECT l.*
     FROM users u
     JOIN levels l ON l.id = u.level_id AND l.is_active = TRUE
     WHERE u.id = $1`,
    [userId]
  );
  if (result.rows[0]?.id) return mapLevelRow(result.rows[0]);
  const basic = await client.query(
    `SELECT * FROM levels WHERE is_active = TRUE ORDER BY sort_order ASC, id ASC LIMIT 1`
  );
  return mapLevelRow(basic.rows[0]);
}

async function getTotalApprovedDeposits(client, userId) {
  const result = await client.query(
    `SELECT COALESCE(SUM(COALESCE(credited_amount, amount)), 0)::float AS total
     FROM deposit_requests
     WHERE user_id = $1 AND status = 'approved'`,
    [userId]
  );
  return Number(result.rows[0].total || 0);
}

function matchLevelByDeposit(levels, totalDeposit) {
  const amt = Number(totalDeposit || 0);
  let matched = levels[0] || null;
  for (const level of levels) {
    const min = Number(level.min_deposit_amount || 0);
    const max = level.max_deposit_amount == null ? Infinity : Number(level.max_deposit_amount);
    if (amt >= min && amt <= max) {
      matched = level;
    } else if (amt >= min && level.max_deposit_amount == null) {
      matched = level;
    }
  }
  // Prefer highest sort_order whose min <= amt
  let best = levels[0] || null;
  for (const level of levels) {
    if (amt >= Number(level.min_deposit_amount || 0)) {
      best = level;
    }
  }
  return best || matched;
}

async function listActiveLevels(client) {
  const levelsRes = await client.query(
    `SELECT * FROM levels WHERE is_active = TRUE ORDER BY sort_order ASC`
  );
  return levelsRes.rows;
}

async function getEligibleLevel(client, userId) {
  const levels = await listActiveLevels(client);
  const totalDeposit = await getTotalApprovedDeposits(client, userId);
  return matchLevelByDeposit(levels, totalDeposit);
}

async function getTodayCounter(client, userId) {
  const result = await client.query(
    `SELECT * FROM daily_task_counters
     WHERE user_id = $1 AND task_date = ${SQL_TODAY}`,
    [userId]
  );
  return result.rows[0] || null;
}

/**
 * Pending VIP upgrade is applied only after today's first quota is finished.
 * Jumping VIP1→VIP5 still grants only one extra round (new level's task count).
 */
async function getPendingLevelUpgrade(client, userId) {
  const current = await getLevelForUser(client, userId);
  const eligible = await getEligibleLevel(client, userId);
  if (!current || !eligible) return null;
  if (Number(eligible.sort_order) <= Number(current.sort_order || 0) && eligible.id === current.id) {
    return null;
  }
  const isUpgrade = Number(eligible.sort_order) > Number(current.sort_order || 0);
  if (!isUpgrade) return null;

  const counter = await getTodayCounter(client, userId);
  const opening = Number(counter?.opening_limit || current.daily_task_limit || BASE_DAILY);
  const completed = Number(counter?.completed_count || 0);
  const bonusGranted = Boolean(counter?.upgrade_bonus_granted);
  const extra = Number(eligible.daily_task_limit || BASE_DAILY);

  return {
    from_level: { id: current.id, name: current.name, code: current.code },
    to_level: { id: eligible.id, name: eligible.name, code: eligible.code },
    opening_limit: opening,
    completed,
    remaining_to_unlock: Math.max(0, opening - completed),
    extra_tasks: extra,
    ready: completed >= opening,
    bonus_granted: bonusGranted,
  };
}

/**
 * Upgrade only after today's first task quota is completed.
 * Extra tasks = one round of the new level (not multiplied by how many VIP steps jumped).
 */
async function maybeUpgradeLevel(client, userId) {
  const userRes = await client.query(
    `SELECT level_id, level_upgraded_on FROM users WHERE id = $1 FOR UPDATE`,
    [userId]
  );
  const user = userRes.rows[0];
  if (!user) return null;

  const levels = await listActiveLevels(client);
  const totalDeposit = await getTotalApprovedDeposits(client, userId);
  const next = matchLevelByDeposit(levels, totalDeposit);
  if (!next) return null;

  const prev = levels.find((l) => l.id === user.level_id) || levels[0];
  const prevId = prev?.id;
  if (!prevId || next.id === prevId) return next;

  const upgraded = Number(next.sort_order) > Number(prev?.sort_order || 0);

  if (!upgraded) {
    await client.query(
      `UPDATE users SET level_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [next.id, userId]
    );
    return next;
  }

  const counter = await getTodayCounter(client, userId);
  const opening = Number(counter?.opening_limit || prev?.daily_task_limit || BASE_DAILY);
  const completed = Number(counter?.completed_count || 0);
  if (completed < opening) {
    return prev;
  }

  await client.query(
    `UPDATE users
     SET level_id = $1,
         level_upgraded_on = ${SQL_TODAY},
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2`,
    [next.id, userId]
  );

  const bonusGranted = Boolean(counter?.upgrade_bonus_granted);
  if (!bonusGranted) {
    const extra = Number(next.daily_task_limit || BASE_DAILY);
    const newLimit = completed + extra;
    await client.query(
      `INSERT INTO daily_task_counters
         (user_id, task_date, completed_count, daily_limit, opening_limit, upgrade_bonus_granted)
       VALUES ($1, ${SQL_TODAY}, $2, $3, $4, TRUE)
       ON CONFLICT (user_id, task_date) DO UPDATE SET
         daily_limit = GREATEST(daily_task_counters.daily_limit, EXCLUDED.daily_limit),
         upgrade_bonus_granted = TRUE`,
      [userId, completed, newLimit, opening]
    );
  }

  return next;
}

async function getDailyLimitForUser(client, userId) {
  const level = await getLevelForUser(client, userId);
  return Number(level?.daily_task_limit || BASE_DAILY);
}

/** Extra upgrade round is shown as a fresh 0/30, never 30/60. */
function displayDailyQuota(counter, liveLimit) {
  const completed = Number(counter?.completed_count || 0);
  const live = Number(liveLimit || BASE_DAILY);
  const bonus = Boolean(counter?.upgrade_bonus_granted);
  const opening = Number(counter?.opening_limit || live);
  const rawLimit = bonus ? Number(counter?.daily_limit || live) : live;

  if (bonus && completed >= opening) {
    const extraLimit = Math.max(live, rawLimit - opening);
    const extraDone = Math.max(0, completed - opening);
    return {
      completed_count: extraDone,
      daily_limit: extraLimit,
      remaining_count: Math.max(0, extraLimit - extraDone),
    };
  }

  return {
    completed_count: completed,
    daily_limit: rawLimit,
    remaining_count: Math.max(0, rawLimit - completed),
  };
}

async function getLevelProgress(userId) {
  const userRes = await db.query(
    `SELECT id, level_id, level_upgraded_on FROM users WHERE id = $1`,
    [userId]
  );
  const user = userRes.rows[0] || {};
  const allRes = await db.query(
    `SELECT * FROM levels WHERE is_active = TRUE ORDER BY sort_order ASC, id ASC`
  );
  const all = allRes.rows.map(mapLevelRow);
  const level = all.find((l) => l.id === Number(user.level_id)) || all[0] || {};
  const totalDeposit = await getTotalApprovedDeposits(db, userId);
  const idx = all.findIndex((l) => l.id === level.id);
  const nextLevel = idx >= 0 ? all[idx + 1] || null : all[1] || null;

  const upgradedOn = user.level_upgraded_on
    ? String(user.level_upgraded_on).slice(0, 10)
    : null;
  const today = todayStr();
  const isUpgradeDay = upgradedOn === today;
  const baseLimit = Number(level.daily_task_limit || BASE_DAILY);
  const todayCounter = await db.query(
    `SELECT completed_count, daily_limit, opening_limit, upgrade_bonus_granted
     FROM daily_task_counters
     WHERE user_id = $1 AND task_date = ${SQL_TODAY}`,
    [userId]
  );
  const tc = todayCounter.rows[0];
  const opening = Number(tc?.opening_limit || baseLimit);
  const shown = displayDailyQuota(tc, baseLimit);

  return {
    current: {
      ...level,
      commission_rate: Number(level.commission_rate || 0),
      daily_task_limit: baseLimit,
      target_amount: Number(level.target_amount || 0),
    },
    next: nextLevel
      ? {
          ...nextLevel,
          commission_rate: Number(nextLevel.commission_rate || 0),
          daily_task_limit: Number(nextLevel.daily_task_limit || BASE_DAILY),
        }
      : null,
    stats: {
      total_deposit: totalDeposit,
      is_upgrade_day: isUpgradeDay,
      daily_task_limit: shown.daily_limit,
      upgrade_day_limit: opening + baseLimit,
      base_daily_limit: opening,
      opening_limit: opening,
      upgrade_bonus_granted: Boolean(tc?.upgrade_bonus_granted),
      completed_today: shown.completed_count,
    },
    requirements: nextLevel
      ? {
          deposit_needed: Math.max(
            0,
            Number(nextLevel.min_deposit_amount || 0) - totalDeposit
          ),
          next_min_deposit: Number(nextLevel.min_deposit_amount || 0),
          next_max_deposit:
            nextLevel.max_deposit_amount == null
              ? null
              : Number(nextLevel.max_deposit_amount),
        }
      : null,
    levels: all,
    rules: {
      title: 'Level Benefits',
      points: [
        'Level သည် စုစုပေါင်း Deposit (Admin approve) ပမာဏအပေါ် မူတည်၍ သတ်မှတ်သည်။',
        'Level တစ်ခုစီတွင် Admin သတ်မှတ်ထားသော ငွေပမာဏ အပိုင်းအခြား (min–max) ရှိသည်။',
        `နေ့စဉ် ပထမအကြိမ် Order Task ကို လက်ရှိ level အရေအတွက် (${baseLimit} ကြိမ်) ပြီးမှသာ level တက်သည်။`,
        'Deposit က VIP3/4/5 ပမာဏ ရောက်နေရင်တောင် ပထမ round ပြည့်မှသာ level တက်ပြီး နောက်ထပ် တစ်ကြိမ်သာ ထပ်ရသည်။',
        'ကော်မရှင် = Order Amount × လက်ရှိ Level Commission Rate။',
      ],
    },
  };
}

async function adminListLevels() {
  const result = await db.query(
    `SELECT * FROM levels WHERE is_active = TRUE ORDER BY sort_order ASC`
  );
  return result.rows;
}

async function adminUpdateLevel(id, payload) {
  const existing = await db.query(`SELECT * FROM levels WHERE id = $1`, [id]);
  if (!existing.rows[0]) return null;
  const cur = existing.rows[0];

  const name = payload.name != null ? String(payload.name) : cur.name;
  let commission_rate =
    payload.commission_rate != null ? Number(payload.commission_rate) : Number(cur.commission_rate);
  if (Number.isFinite(Number(payload.commission_pct))) {
    commission_rate = Number(payload.commission_pct) / 100;
  }
  if (commission_rate > 1 && commission_rate <= 100) commission_rate /= 100;
  const min_deposit_amount =
    payload.min_deposit_amount != null
      ? Number(payload.min_deposit_amount)
      : Number(cur.min_deposit_amount);
  let max_deposit_amount = cur.max_deposit_amount;
  if (Object.prototype.hasOwnProperty.call(payload, 'max_deposit_amount')) {
    max_deposit_amount =
      payload.max_deposit_amount === '' || payload.max_deposit_amount == null
        ? null
        : Number(payload.max_deposit_amount);
  }
  const description =
    payload.description != null ? String(payload.description) : cur.description;
  const benefits_text =
    payload.benefits_text != null ? String(payload.benefits_text) : cur.benefits_text;
  const daily_task_limit =
    payload.daily_task_limit != null
      ? Number(payload.daily_task_limit)
      : Number(cur.daily_task_limit || 30);
  const sort_order =
    payload.sort_order != null ? Number(payload.sort_order) : Number(cur.sort_order);

  const result = await db.query(
    `UPDATE levels
     SET name = $1,
         commission_rate = $2,
         min_deposit_amount = $3,
         max_deposit_amount = $4,
         description = $5,
         benefits_text = $6,
         daily_task_limit = $7,
         sort_order = $8
     WHERE id = $9
     RETURNING *`,
    [
      name,
      commission_rate,
      min_deposit_amount,
      max_deposit_amount,
      description,
      benefits_text,
      daily_task_limit,
      sort_order,
      id,
    ]
  );
  return result.rows[0];
}

async function adminCreateLevel(payload) {
  const name = String(payload.name || '').trim();
  if (!name) {
    const err = new Error('Level name is required');
    err.status = 400;
    throw err;
  }

  const existing = await db.query(
    `SELECT * FROM levels WHERE is_active = TRUE ORDER BY sort_order ASC, id ASC`
  );
  const last = existing.rows[existing.rows.length - 1] || null;
  const sort_order = Number(last?.sort_order || 0) + 1;
  const code = `level_${Date.now()}`;
  const benefits_text = payload.benefits_text != null ? String(payload.benefits_text) : '';
  const commission_rate = Number(last?.commission_rate || 0.01);
  const daily_task_limit = Number(last?.daily_task_limit || 30);
  const target_amount = Number(last?.target_amount || 10);

  let min_deposit_amount = Number(last?.min_deposit_amount || 0);
  let max_deposit_amount = null;
  if (last) {
    const lastMax =
      last.max_deposit_amount == null ? null : Number(last.max_deposit_amount);
    if (lastMax == null) {
      min_deposit_amount = Number(last.min_deposit_amount || 0) + 1;
      await db.query(
        `UPDATE levels SET max_deposit_amount = $1 WHERE id = $2`,
        [min_deposit_amount - 0.01, last.id]
      );
    } else {
      min_deposit_amount = lastMax + 0.01;
    }
  }

  const result = await db.query(
    `INSERT INTO levels (
       code, name, commission_rate, min_completed_tasks, min_total_commission,
       min_deposit_amount, max_deposit_amount, sort_order, description, benefits_text,
       daily_task_limit, target_amount, is_active
     )
     VALUES ($1,$2,$3,0,0,$4,$5,$6,$7,$8,$9,$10, TRUE)
     RETURNING *`,
    [
      code,
      name.slice(0, 50),
      commission_rate,
      min_deposit_amount,
      max_deposit_amount,
      sort_order,
      name,
      benefits_text,
      daily_task_limit,
      target_amount,
    ]
  );
  return result.rows[0];
}

/** Lowest/Basic level target_amount — min available balance to start order tasks */
async function getBasicLevelMinBalance(client = db) {
  const result = await client.query(
    `SELECT name, code, target_amount
     FROM levels
     WHERE is_active = TRUE
     ORDER BY sort_order ASC, id ASC
     LIMIT 1`
  );
  const row = result.rows[0];
  return {
    required: Math.max(0, Number(row?.target_amount || 0)),
    level_name: row?.name || 'Basic Level',
    code: row?.code || 'level_1',
  };
}

module.exports = {
  getLevelForUser,
  maybeUpgradeLevel,
  getPendingLevelUpgrade,
  getEligibleLevel,
  getLevelProgress,
  getDailyLimitForUser,
  displayDailyQuota,
  getTotalApprovedDeposits,
  getBasicLevelMinBalance,
  adminListLevels,
  adminUpdateLevel,
  adminCreateLevel,
  matchLevelByDeposit,
  BASE_DAILY,
  UPGRADE_DAY_LIMIT,
};

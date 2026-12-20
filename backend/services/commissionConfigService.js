const db = require('../config/database');

async function getActiveCommissionRule(client = db) {
  const result = await client.query(
    `SELECT * FROM commission_rules WHERE is_active = TRUE ORDER BY id DESC LIMIT 1`
  );
  if (result.rows[0]) return result.rows[0];
  return {
    id: null,
    rule_name: 'Fallback',
    base_amount: 50,
    commission_rate: 0.01,
    daily_task_limit: 30,
    is_active: true,
  };
}

async function getActiveRewardRules(client = db) {
  const result = await client.query(
    `SELECT r.*, c.name AS campaign_name
     FROM task_reward_rules r
     LEFT JOIN task_campaigns c ON c.id = r.campaign_id
     WHERE r.is_active = TRUE
     ORDER BY r.task_number ASC`
  );
  return result.rows;
}

async function findRewardForTaskNumber(client, taskNumber) {
  const result = await client.query(
    `SELECT * FROM task_reward_rules
     WHERE is_active = TRUE AND task_number = $1
     ORDER BY id DESC LIMIT 1`,
    [taskNumber]
  );
  return result.rows[0] || null;
}

async function listCommissionRules() {
  const result = await db.query(`SELECT * FROM commission_rules ORDER BY id DESC`);
  return result.rows;
}

async function upsertActiveCommissionRule(payload, adminId) {
  const {
    rule_name = 'Default Commission',
    base_amount,
    commission_rate,
    daily_task_limit = 30,
  } = payload;

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`UPDATE commission_rules SET is_active = FALSE, updated_at = NOW()`);
    const result = await client.query(
      `INSERT INTO commission_rules
        (rule_name, base_amount, commission_rate, daily_task_limit, is_active, created_by)
       VALUES ($1,$2,$3,$4,TRUE,$5)
       RETURNING *`,
      [
        rule_name,
        Number(base_amount),
        Number(commission_rate),
        Number(daily_task_limit),
        adminId || null,
      ]
    );
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1,'commission_rule_save','commission_rule',$2,$3)`,
      [adminId, result.rows[0].id, JSON.stringify(result.rows[0])]
    );
    await client.query('COMMIT');
    return result.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function listRewardRules() {
  const result = await db.query(
    `SELECT r.*, c.name AS campaign_name
     FROM task_reward_rules r
     LEFT JOIN task_campaigns c ON c.id = r.campaign_id
     ORDER BY r.task_number ASC, r.id DESC`
  );
  return result.rows;
}

async function saveRewardRule(payload, adminId) {
  const {
    id,
    reward_name = 'Lucky Gift',
    task_number,
    reward_amount,
    commission_rate,
    is_active = true,
    campaign_id = null,
  } = payload;

  let result;
  if (id) {
    result = await db.query(
      `UPDATE task_reward_rules
       SET reward_name = $1,
           task_number = $2,
           reward_amount = $3,
           commission_rate = $4,
           is_active = $5,
           campaign_id = $6,
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        reward_name,
        Number(task_number),
        Number(reward_amount),
        Number(commission_rate),
        Boolean(is_active),
        campaign_id,
        id,
      ]
    );
  } else {
    result = await db.query(
      `INSERT INTO task_reward_rules
        (campaign_id, reward_name, task_number, reward_amount, commission_rate, is_active)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`,
      [
        campaign_id,
        reward_name,
        Number(task_number),
        Number(reward_amount),
        Number(commission_rate),
        Boolean(is_active),
      ]
    );
  }

  await db.query(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
     VALUES ($1,'reward_rule_save','reward_rule',$2,$3)`,
    [adminId, result.rows[0].id, JSON.stringify(result.rows[0])]
  );

  return result.rows[0];
}

async function getCommissionReport() {
  const summary = await db.query(
    `SELECT
       COALESCE(SUM(earned_amount),0)::float AS total_commission,
       COUNT(*)::int AS task_count,
       COALESCE(AVG(commission_rate),0)::float AS avg_rate
     FROM commission_records WHERE status = 'confirmed'`
  );
  const gifts = await db.query(
    `SELECT
       COALESCE(SUM(earned_amount),0)::float AS total_gift_commission,
       COALESCE(SUM(reward_amount),0)::float AS total_gift_amount,
       COUNT(*)::int AS gift_count
     FROM reward_records`
  );
  return { commission: summary.rows[0], gifts: gifts.rows[0] };
}

module.exports = {
  getActiveCommissionRule,
  getActiveRewardRules,
  findRewardForTaskNumber,
  listCommissionRules,
  upsertActiveCommissionRule,
  listRewardRules,
  saveRewardRule,
  getCommissionReport,
};

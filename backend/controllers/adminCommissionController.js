const {
  listCommissionRules,
  upsertActiveCommissionRule,
  getActiveCommissionRule,
  listRewardRules,
  saveRewardRule,
  getCommissionReport,
  getActiveRewardRules,
} = require('../services/commissionConfigService');
const db = require('../config/database');
const { pushLike, pushDateRange, parsePage } = require('../utils/sqlSafe');

async function getSettings(req, res) {
  try {
    const active = await getActiveCommissionRule();
    const rewards = await listRewardRules();
    const report = await getCommissionReport();
    res.json({
      active_rule: active,
      reward_rules: rewards,
      report,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load commission settings' });
  }
}

async function saveCommission(req, res) {
  try {
    const rate = Number(req.body.commission_rate);
    // Accept either 0.025 or 2.5 (%)
    const normalized = rate > 1 ? rate / 100 : rate;
    const saved = await upsertActiveCommissionRule(
      {
        rule_name: req.body.rule_name || 'Default Commission',
        base_amount: Number(req.body.base_amount),
        commission_rate: normalized,
        daily_task_limit: Number(req.body.daily_task_limit || 30),
      },
      req.user.id
    );
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to save commission rule' });
  }
}

async function getRewardRules(req, res) {
  try {
    res.json({ data: await listRewardRules() });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load reward rules' });
  }
}

async function saveReward(req, res) {
  try {
    const rate = Number(req.body.commission_rate);
    const normalized = rate > 1 ? rate / 100 : rate;
    const saved = await saveRewardRule(
      {
        id: req.body.id || req.params.id || null,
        reward_name: req.body.reward_name,
        task_number: Number(req.body.task_number),
        reward_amount: Number(req.body.reward_amount),
        commission_rate: normalized,
        is_active: req.body.is_active !== false && req.body.is_active !== 'false',
        campaign_id: req.body.campaign_id || null,
      },
      req.user.id
    );
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to save reward rule' });
  }
}

async function reports(req, res) {
  try {
    res.json(await getCommissionReport());
  } catch (err) {
    res.status(500).json({ message: 'Failed to load reports' });
  }
}

async function auditLogs(req, res) {
  try {
    const { search = '', date_from = '', date_to = '', entity_type = '' } = req.query;
    const params = [];
    const conditions = [];
    if (req.user.role === 'staff') {
      params.push(req.user.id);
      conditions.push(`a.actor_id = $${params.length}`);
    }
    const type = String(entity_type || '').trim();
    if (
      type &&
      ['user', 'deposit', 'withdrawal', 'task', 'commission_rule', 'reward_rule'].includes(type)
    ) {
      params.push(type);
      conditions.push(`a.entity_type = $${params.length}`);
    }
    pushDateRange(conditions, params, 'a.created_at', date_from, date_to);
    pushLike(
      conditions,
      params,
      [
        'a.action',
        "COALESCE(a.entity_type,'')",
        "COALESCE(u.name,'')",
        "COALESCE(u.username,'')",
        "COALESCE(a.meta::text,'')",
      ],
      search
    );
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { page, limit, offset } = parsePage(req.query, 30);
    const countRes = await db.query(
      `SELECT COUNT(*)::int AS n
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_id
       ${where}`,
      params
    );
    const result = await db.query(
      `SELECT a.id, a.actor_id, a.action, a.entity_type, a.entity_id, a.meta, a.created_at,
              u.name AS actor_name, u.username AS actor_username, u.role AS actor_role
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_id
       ${where}
       ORDER BY a.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    res.json({ data: result.rows, total: countRes.rows[0]?.n || 0, page, limit });
  } catch (err) {
    console.error('Audit logs error:', err);
    res.status(500).json({ message: 'Failed to load audit logs' });
  }
}

/** Public-ish config for customer task UI */
async function customerTaskConfig(req, res) {
  try {
    const rule = await getActiveCommissionRule();
    const rewards = await getActiveRewardRules();
    res.json({
      base_amount: Number(rule.base_amount),
      commission_rate: Number(rule.commission_rate),
      daily_task_limit: Number(rule.daily_task_limit),
      lucky_gifts: rewards.map((r) => ({
        id: r.id,
        name: r.reward_name,
        task_number: r.task_number,
        reward_amount: Number(r.reward_amount),
        commission_rate: Number(r.commission_rate),
      })),
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load task config' });
  }
}

module.exports = {
  getSettings,
  saveCommission,
  getRewardRules,
  saveReward,
  reports,
  auditLogs,
  customerTaskConfig,
  listCommissionRules,
};

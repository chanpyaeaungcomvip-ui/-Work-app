const db = require('../config/database');

const DEFAULTS = {
  admin_avatar: { url: null },
  commissions: { team_commission_pct: 3, register_bonus: 0 },
  platform_timer: { enabled: false, open_time: '11:00', close_time: '23:00' },
  lucky_gift: { deposit_required: 0 },
  deposit: { required_amount: 0 },
  branding: {
    app_name: 'HipVan',
    tagline: 'MarketPlate',
    logo_url: null,
    primary_color: '#00bdb3',
  },
  maintenance: { enabled: false, kind: 'update', message: '' },
  policies: {},
  daily_bonus: {
    mission_days: 5,
    mission_reward: 50,
    streaks: [
      { days: 5, reward: 3 },
      { days: 15, reward: 30 },
      { days: 30, reward: 50 },
    ],
    tasks_title: 'Complete Daily Tasks To Earn Extra Commissions',
    footer_text: '©Sign. All Rights Reserved.',
  },
};

async function getSetting(key, client = db) {
  const result = await client.query(`SELECT value FROM platform_settings WHERE key = $1`, [key]);
  if (!result.rows[0]) return { ...(DEFAULTS[key] || {}) };
  return { ...(DEFAULTS[key] || {}), ...(result.rows[0].value || {}) };
}

async function setSetting(key, value, userId = null, client = db) {
  const merged = { ...(DEFAULTS[key] || {}), ...value };
  await client.query(
    `INSERT INTO platform_settings (key, value, updated_at, updated_by)
     VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP, $3)
     ON CONFLICT (key) DO UPDATE SET
       value = EXCLUDED.value,
       updated_at = CURRENT_TIMESTAMP,
       updated_by = EXCLUDED.updated_by`,
    [key, JSON.stringify(merged), userId]
  );
  return merged;
}

function defaultMaintMessage(kind) {
  return kind === 'repair'
    ? 'We are fixing an error. Please try again shortly.'
    : 'The platform is being updated. Please try again shortly.';
}

function publicMaintenance(raw) {
  const enabled = Boolean(raw?.enabled);
  const kind = raw?.kind === 'repair' ? 'repair' : 'update';
  const custom = String(raw?.message || '').trim().slice(0, 240);
  return {
    enabled,
    kind,
    message: custom,
  };
}

let maintCache = { t: 0, v: null };

function clearMaintenanceCache() {
  maintCache = { t: 0, v: null };
}

async function getMaintenancePayload(client = db) {
  if (Date.now() - maintCache.t < 1500 && maintCache.v) return maintCache.v;
  const raw = await getSetting('maintenance', client);
  const pub = publicMaintenance(raw);
  const v = { ...pub, message: pub.message || defaultMaintMessage(pub.kind) };
  maintCache = { t: Date.now(), v };
  return v;
}

async function getAllSettings(client = db) {
  const [admin_avatar, commissions, platform_timer, daily_bonus, lucky_gift, deposit, branding, maintenance, policies, levels] = await Promise.all([
    getSetting('admin_avatar', client),
    getSetting('commissions', client),
    getSetting('platform_timer', client),
    getSetting('daily_bonus', client),
    getSetting('lucky_gift', client),
    getSetting('deposit', client),
    getSetting('branding', client),
    getSetting('maintenance', client),
    getSetting('policies', client),
    client.query(
      `SELECT id, code, name, daily_task_limit, target_amount, sort_order, commission_rate,
              min_deposit_amount, max_deposit_amount, benefits_text
       FROM levels
       WHERE is_active = TRUE
       ORDER BY sort_order ASC, id ASC`
    ),
  ]);
  return {
    admin_avatar,
    commissions,
    platform_timer,
    daily_bonus,
    lucky_gift,
    deposit,
    branding,
    maintenance: {
      enabled: Boolean(maintenance.enabled),
      kind: maintenance.kind === 'repair' ? 'repair' : 'update',
      message: String(maintenance.message || '').trim().slice(0, 240),
    },
    policies,
    task_levels: levels.rows.map((l) => ({
      id: Number(l.id),
      code: l.code,
      name: l.name,
      daily_task_limit: Number(l.daily_task_limit || 30),
      target_amount: Number(l.target_amount || 10),
      sort_order: Number(l.sort_order || 0),
      commission_rate: Number(l.commission_rate || 0),
      min_deposit_amount: Number(l.min_deposit_amount || 0),
      max_deposit_amount:
        l.max_deposit_amount == null ? null : Number(l.max_deposit_amount),
      benefits_text: l.benefits_text || '',
    })),
  };
}

/** Returns null if open, or error message if closed */
function checkPlatformOpen(timer, now = new Date()) {
  if (!timer || !timer.enabled) return null;
  const open = String(timer.open_time || '00:00');
  const close = String(timer.close_time || '23:59');
  const [oh, om] = open.split(':').map(Number);
  const [ch, cm] = close.split(':').map(Number);
  const mins = now.getHours() * 60 + now.getMinutes();
  const openMins = (oh || 0) * 60 + (om || 0);
  const closeMins = (ch || 0) * 60 + (cm || 0);

  let openOk;
  if (openMins === closeMins) openOk = true;
  else if (openMins < closeMins) openOk = mins >= openMins && mins < closeMins;
  else openOk = mins >= openMins || mins < closeMins; // overnight window

  if (openOk) return null;
  return `Platform is closed. Open hours: ${open} – ${close}`;
}

function randomTargetAmount(target) {
  const t = Math.max(Number(target) || 10, 1);
  let low = t * 0.3;
  let high = t * 0.97;
  // If catalog would be too low, expand upward (match shopmarkplate note)
  if (low < 1) {
    high = Math.max(high, t);
    low = Math.min(t * 0.3, high * 0.5);
  }
  const amount = low + Math.random() * (high - low);
  return Math.round(amount * 100) / 100;
}

module.exports = {
  DEFAULTS,
  getSetting,
  setSetting,
  getAllSettings,
  checkPlatformOpen,
  randomTargetAmount,
  publicMaintenance,
  getMaintenancePayload,
  clearMaintenanceCache,
  defaultMaintMessage,
};

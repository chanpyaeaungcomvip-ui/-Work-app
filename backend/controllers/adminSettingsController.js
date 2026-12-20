const db = require('../config/database');
const {
  getAllSettings,
  setSetting,
  getSetting,
  publicMaintenance,
  clearMaintenanceCache,
} = require('../services/platformSettingsService');
const { sanitizePolicies } = require('../services/policyService');
const { saveDataUrl } = require('../utils/saveUpload');
const backupService = require('../services/backupService');

async function getAdminSettings(_req, res) {
  try {
    const data = await getAllSettings();
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(data);
  } catch (err) {
    console.error('Get admin settings error:', err);
    res.status(500).json({ message: 'Failed to load settings' });
  }
}

async function saveAdminAvatar(req, res) {
  try {
    const { url } = req.body;
    if (url && String(url).length > 2_800_000) {
      return res.status(400).json({ message: 'Image too large (max 2MB)' });
    }
    const admin_avatar = await setSetting('admin_avatar', { url: url || null }, req.user.id);
    // Also store on current admin user for header convenience
    if (url) {
      await db.query(`UPDATE users SET avatar_url = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [
        url,
        req.user.id,
      ]);
    }
    res.json({ admin_avatar });
  } catch (err) {
    console.error('Save avatar error:', err);
    res.status(500).json({ message: 'Failed to save avatar' });
  }
}

async function saveCommissions(req, res) {
  try {
    const team = Number(req.body.team_commission_pct);
    const bonus = Number(req.body.register_bonus);
    if (!Number.isFinite(team) || team < 0 || team > 100) {
      return res.status(400).json({ message: 'Team commission % must be 0–100' });
    }
    if (!Number.isFinite(bonus) || bonus < 0) {
      return res.status(400).json({ message: 'Register bonus must be ≥ 0' });
    }
    const commissions = await setSetting(
      'commissions',
      { team_commission_pct: team, register_bonus: bonus },
      req.user.id
    );
    res.json({ commissions });
  } catch (err) {
    console.error('Save commissions error:', err);
    res.status(500).json({ message: 'Failed to save commission settings' });
  }
}

async function savePlatformTimer(req, res) {
  try {
    const enabled = Boolean(req.body.enabled);
    const open_time = String(req.body.open_time || '11:00').slice(0, 5);
    const close_time = String(req.body.close_time || '23:00').slice(0, 5);
    if (!/^\d{2}:\d{2}$/.test(open_time) || !/^\d{2}:\d{2}$/.test(close_time)) {
      return res.status(400).json({ message: 'Times must be HH:mm' });
    }
    const platform_timer = await setSetting(
      'platform_timer',
      { enabled, open_time, close_time },
      req.user.id
    );
    res.json({ platform_timer });
  } catch (err) {
    console.error('Save timer error:', err);
    res.status(500).json({ message: 'Failed to save platform timer' });
  }
}

function normalizeCommissionRate(row) {
  let rate = Number(row.commission_rate);
  if (Number.isFinite(Number(row.commission_pct))) {
    rate = Number(row.commission_pct) / 100;
  }
  if (rate > 1 && rate <= 100) rate /= 100;
  return rate;
}

async function saveTaskLevels(req, res) {
  try {
    const levels = Array.isArray(req.body.levels) ? req.body.levels : [];
    if (!levels.length) {
      return res.status(400).json({ message: 'levels array required' });
    }

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      for (const row of levels) {
        const id = Number(row.id);
        const code = row.code != null ? String(row.code) : '';
        const existing = await client.query(
          `SELECT * FROM levels
           WHERE is_active = TRUE AND (id = $1 OR ($2 <> '' AND code = $2))
           ORDER BY CASE WHEN id = $1 THEN 0 ELSE 1 END
           LIMIT 1`,
          [id || 0, code]
        );
        const cur = existing.rows[0];
        if (!cur) {
          throw Object.assign(new Error(`Active level ${code || id} not found`), {
            status: 400,
          });
        }
        const tasks = Number(row.daily_task_limit);
        const target = Number(row.target_amount);
        const hasMin = Object.prototype.hasOwnProperty.call(row, 'min_deposit_amount');
        const hasMax = Object.prototype.hasOwnProperty.call(row, 'max_deposit_amount');
        const minDeposit = Number(
          hasMin && row.min_deposit_amount !== '' && row.min_deposit_amount != null
            ? row.min_deposit_amount
            : cur.min_deposit_amount || 0
        );
        const maxDeposit = hasMax
          ? row.max_deposit_amount === '' || row.max_deposit_amount == null
            ? null
            : Number(row.max_deposit_amount)
          : cur.max_deposit_amount == null
            ? null
            : Number(cur.max_deposit_amount);
        const rate = normalizeCommissionRate(row);
        if ((!id && !code) || !Number.isFinite(tasks) || tasks < 1 || tasks > 200) {
          throw Object.assign(new Error('Invalid tasks count'), { status: 400 });
        }
        if (!Number.isFinite(target) || target < 0) {
          throw Object.assign(new Error('Invalid target amount'), { status: 400 });
        }
        if (!Number.isFinite(minDeposit) || minDeposit < 0) {
          throw Object.assign(new Error('Invalid min deposit'), { status: 400 });
        }
        if (maxDeposit != null && (!Number.isFinite(maxDeposit) || maxDeposit < 0)) {
          throw Object.assign(new Error('Invalid max deposit'), { status: 400 });
        }
        if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
          throw Object.assign(new Error('Commission % must be 0–100'), { status: 400 });
        }
        let updated;
        if (id) {
          updated = await client.query(
            `UPDATE levels
             SET daily_task_limit = $1,
                 target_amount = $2,
                 commission_rate = $3,
                 min_deposit_amount = $4,
                 max_deposit_amount = $5
             WHERE id = $6 AND is_active = TRUE
             RETURNING id, code, name, commission_rate, daily_task_limit, target_amount,
                       min_deposit_amount, max_deposit_amount`,
            [tasks, target, rate, minDeposit, maxDeposit, id]
          );
        }
        if (!updated?.rows[0] && code) {
          updated = await client.query(
            `UPDATE levels
             SET daily_task_limit = $1,
                 target_amount = $2,
                 commission_rate = $3,
                 min_deposit_amount = $4,
                 max_deposit_amount = $5
             WHERE code = $6 AND is_active = TRUE
             RETURNING id, code, name, commission_rate, daily_task_limit, target_amount,
                       min_deposit_amount, max_deposit_amount`,
            [tasks, target, rate, minDeposit, maxDeposit, code]
          );
        }
        if (!updated?.rows[0]) {
          throw Object.assign(new Error(`Active level ${code || id} not found`), {
            status: 400,
          });
        }
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }

    const data = await getAllSettings();
    res.set('Cache-Control', 'no-store');
    res.json({ task_levels: data.task_levels });
  } catch (err) {
    console.error('Save task levels error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Failed to save tasks level' });
  }
}

async function saveDailyBonus(req, res) {
  try {
    const mission_days = Number(req.body.mission_days);
    const mission_reward = Number(req.body.mission_reward);
    const streaks = Array.isArray(req.body.streaks)
      ? req.body.streaks.map((s) => ({
          days: Number(s.days),
          reward: Number(s.reward),
        }))
      : [];
    if (!Number.isFinite(mission_days) || mission_days < 1) {
      return res.status(400).json({ message: 'Invalid mission days' });
    }
    if (!Number.isFinite(mission_reward) || mission_reward < 0) {
      return res.status(400).json({ message: 'Invalid mission reward' });
    }
    for (const s of streaks) {
      if (!Number.isFinite(s.days) || s.days < 1 || !Number.isFinite(s.reward) || s.reward < 0) {
        return res.status(400).json({ message: 'Invalid streak row' });
      }
    }

    const daily_bonus = await setSetting(
      'daily_bonus',
      {
        mission_days,
        mission_reward,
        streaks,
        tasks_title: req.body.tasks_title != null ? String(req.body.tasks_title) : '',
        footer_text: req.body.footer_text != null ? String(req.body.footer_text) : '',
      },
      req.user.id
    );
    res.json({ daily_bonus });
  } catch (err) {
    console.error('Save daily bonus error:', err);
    res.status(500).json({ message: 'Failed to save daily bonus settings' });
  }
}

async function saveLuckyGift(req, res) {
  try {
    const required_amount = Number(
      req.body.required_amount != null ? req.body.required_amount : req.body.deposit_required
    );
    if (!Number.isFinite(required_amount) || required_amount < 0) {
      return res.status(400).json({ message: 'Deposit amount must be ≥ 0' });
    }
    const deposit = await setSetting(
      'deposit',
      { required_amount: Math.round(required_amount * 100) / 100 },
      req.user.id
    );
    res.json({ deposit });
  } catch (err) {
    console.error('Save deposit amount error:', err);
    res.status(500).json({ message: 'Failed to save deposit amount' });
  }
}

async function saveMaintenance(req, res) {
  try {
    const enabled = Boolean(req.body.enabled);
    const kind = req.body.kind === 'repair' ? 'repair' : 'update';
    const message = String(req.body.message || '').trim().slice(0, 240);
    const maintenance = await setSetting('maintenance', { enabled, kind, message }, req.user.id);
    clearMaintenanceCache();
    res.json({ maintenance: publicMaintenance(maintenance) });
  } catch (err) {
    console.error('Save maintenance error:', err);
    res.status(500).json({ message: 'Failed to save maintenance mode' });
  }
}

async function savePolicies(req, res) {
  try {
    const incoming = sanitizePolicies(req.body.policies || req.body);
    if (!Object.keys(incoming).length) {
      return res.status(400).json({ message: 'No policy content to save' });
    }
    const prev = await getSetting('policies');
    const policies = await setSetting('policies', { ...prev, ...incoming }, req.user.id);
    res.json({ policies });
  } catch (err) {
    console.error('Save policies error:', err);
    res.status(500).json({ message: 'Failed to save policies' });
  }
}

async function saveBranding(req, res) {
  try {
    const app_name = String(req.body.app_name || '').trim().slice(0, 40) || 'HipVan';
    const tagline = String(req.body.tagline || '').trim().slice(0, 60);
    let primary_color = String(req.body.primary_color || '#00bdb3').trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(primary_color)) {
      return res.status(400).json({ message: 'Color must be like #00bdb3' });
    }
    let logo_url = req.body.logo_url;
    if (logo_url && String(logo_url).startsWith('data:')) {
      logo_url = saveDataUrl(logo_url, 'brand', 'logo');
    } else if (logo_url === '') {
      logo_url = null;
    }
    const branding = await setSetting(
      'branding',
      { app_name, tagline, primary_color, logo_url: logo_url || null },
      req.user.id
    );
    res.json({ branding });
  } catch (err) {
    console.error('Save branding error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Failed to save branding' });
  }
}

async function getPublicPlatformInfo(_req, res) {
  try {
    const [timer, daily_bonus, avatar, branding, maintenance, deposit, policies] = await Promise.all([
      getSetting('platform_timer'),
      getSetting('daily_bonus'),
      getSetting('admin_avatar'),
      getSetting('branding'),
      getSetting('maintenance'),
      getSetting('deposit'),
      getSetting('policies'),
    ]);
    const required = Number(deposit?.required_amount);
    res.json({
      platform_timer: timer,
      daily_bonus,
      admin_avatar_url: avatar.url || null,
      branding,
      maintenance: publicMaintenance(maintenance),
      deposit: {
        required_amount:
          Number.isFinite(required) && required > 0 ? Math.round(required * 100) / 100 : 0,
      },
      policies,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load platform info' });
  }
}

async function createDataBackup(_req, res) {
  try {
    const backup = await backupService.createBackup();
    res.status(201).json({ backup });
  } catch (err) {
    console.error('Create backup error:', err);
    res.status(500).json({ message: err.message || 'Failed to create backup' });
  }
}

async function listDataBackups(_req, res) {
  try {
    res.json({ data: backupService.listBackups() });
  } catch (err) {
    console.error('List backups error:', err);
    res.status(500).json({ message: 'Failed to list backups' });
  }
}

function downloadDataBackup(req, res) {
  const zipPath = backupService.resolveZip(req.params.id);
  if (!zipPath) {
    return res.status(404).json({ message: 'Backup not found' });
  }
  res.download(zipPath, `taskshop-backup-${req.params.id}.zip`);
}

module.exports = {
  getAdminSettings,
  saveAdminAvatar,
  saveCommissions,
  savePlatformTimer,
  saveTaskLevels,
  saveDailyBonus,
  saveLuckyGift,
  saveBranding,
  savePolicies,
  saveMaintenance,
  getPublicPlatformInfo,
  createDataBackup,
  listDataBackups,
  downloadDataBackup,
};

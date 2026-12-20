const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { isEmail } = require('../middleware/validate');
const { generateUniqueInviteCode, isSixDigitInvite } = require('../utils/inviteCode');
const { permissionsForUser } = require('../services/staffPermissions');
const { isDeveloper } = require('../services/developerAccess');
const { getMaintenancePayload } = require('../services/platformSettingsService');
const { syntheticEmail } = require('../utils/publicEmail');

async function rejectIfCustomerMaintenance(res, role = 'customer') {
  if (role && role !== 'customer') return false;
  const m = await getMaintenancePayload();
  if (!m.enabled) return false;
  res.status(503).json({ code: 'MAINTENANCE', kind: m.kind, message: m.message });
  return true;
}

const ADMIN_TOKEN_TTL = process.env.JWT_ADMIN_EXPIRES_IN || '24h';
const CUSTOMER_TOKEN_TTL = process.env.JWT_EXPIRES_IN || '7d';

function signToken(user) {
  const staff = user.role === 'admin' || user.role === 'staff';
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      username: user.username || null,
    },
    process.env.JWT_SECRET,
    { expiresIn: staff ? ADMIN_TOKEN_TTL : CUSTOMER_TOKEN_TTL }
  );
}

function clientIp(req) {
  const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xf || req.ip || req.socket?.remoteAddress || '';
}

function safeUser(user, extra = {}) {
  return {
    id: user.id,
    uid: user.uid != null ? Number(user.uid) : user.id,
    name: user.name,
    email: user.email,
    username: user.username || null,
    phone: user.phone || null,
    role: user.role,
    is_developer: isDeveloper(user),
    invite_code: user.invite_code || null,
    parent_staff_id: user.parent_staff_id || null,
    account_status: user.account_status || 'active',
    is_guest: user.account_status === 'guest',
    avatar_url: user.avatar_url || null,
    created_at: user.created_at,
    last_login_at: user.last_login_at || extra.last_login_at || null,
    last_login_ip: user.last_login_ip || extra.last_login_ip || null,
    last_login_ua: user.last_login_ua || extra.last_login_ua || null,
    session_started_at: extra.session_started_at || user.session_started_at || user.last_login_at || null,
    permissions: permissionsForUser(user),
  };
}

function normalizeUsername(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
}

async function register(req, res) {
  try {
    if (await rejectIfCustomerMaintenance(res)) return;
    const {
      username,
      phone,
      password,
      confirm_password,
      transaction_password,
      invite_code,
      name,
      email,
    } = req.body;

    const uname = normalizeUsername(username || name);
    if (!uname || uname.length < 3) {
      return res.status(400).json({ message: 'Username must be at least 3 characters' });
    }
    if (!phone || String(phone).trim().length < 6) {
      return res.status(400).json({ message: 'Valid phone number is required' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    if (confirm_password != null && String(confirm_password) !== String(password)) {
      return res.status(400).json({ message: 'Passwords do not match' });
    }
    if (!transaction_password || String(transaction_password).length < 4) {
      return res.status(400).json({ message: 'Transaction password must be at least 4 characters' });
    }

    const phoneNorm = String(phone).trim();
    const emailNorm = email && isEmail(email)
      ? email.toLowerCase().trim()
      : syntheticEmail(uname);

    const takenUser = await db.query(
      `SELECT id FROM users WHERE LOWER(username) = $1 OR email = $2 OR phone = $3 LIMIT 1`,
      [uname, emailNorm, phoneNorm]
    );
    if (takenUser.rows.length) {
      return res.status(409).json({ message: 'Username, phone or email already registered' });
    }

    const code = String(invite_code || '').trim();
    if (!isSixDigitInvite(code)) {
      return res.status(400).json({ message: 'A valid 6-digit invite code is required' });
    }
    const inviter = await db.query(
      `SELECT id, invite_code FROM users
       WHERE TRIM(COALESCE(invite_code, '')) = $1
       LIMIT 1`,
      [code]
    );
    if (!inviter.rows[0]) {
      return res.status(400).json({ message: 'Invite code is not valid' });
    }
    const invitedBy = inviter.rows[0].id;
    const usedInviteCode = inviter.rows[0].invite_code;

    const hashed = await bcrypt.hash(password, 10);
    const txHashed = await bcrypt.hash(String(transaction_password), 10);
    const basic = await db.query(
      `SELECT id FROM levels WHERE is_active = TRUE ORDER BY sort_order ASC LIMIT 1`
    );

    const insertParams = [
      (name || uname).trim(),
      emailNorm,
      uname,
      phoneNorm,
      hashed,
      txHashed,
      basic.rows[0]?.id || null,
      invitedBy,
      usedInviteCode,
    ];
    const insertSql = `INSERT INTO users
        (name, email, username, phone, password, transaction_password, role, level_id, account_status, invited_by, used_invite_code)
       VALUES ($1,$2,$3,$4,$5,$6,'customer',$7,'active',$8,$9)
       RETURNING id, uid, name, email, username, phone, role, created_at`;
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

    const user = result.rows[0];
    const myInvite = await generateUniqueInviteCode(db);
    await db.query(`UPDATE users SET invite_code = $1 WHERE id = $2`, [myInvite, user.id]);
    user.invite_code = myInvite;

    await db.query(`INSERT INTO wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [
      user.id,
    ]);

    // Register bonus → inviter wallet (Admin Settings)
    if (invitedBy) {
      try {
        const { getSetting } = require('../services/platformSettingsService');
        const { creditAvailable } = require('../services/walletService');
        const commissions = await getSetting('commissions');
        const bonus = Number(commissions.register_bonus || 0);
        if (bonus > 0) {
          const client = await db.pool.connect();
          try {
            await client.query('BEGIN');
            await creditAvailable(client, invitedBy, bonus, {
              type: 'register_bonus',
              idempotencyKey: `register-bonus-${user.id}`,
              referenceType: 'user',
              referenceId: user.id,
              note: `Register bonus for invitee #${user.id}`,
              createdBy: user.id,
            });
            await client.query('COMMIT');
          } catch (bonusErr) {
            await client.query('ROLLBACK');
            console.error('Register bonus error:', bonusErr.message);
          } finally {
            client.release();
          }
        }
      } catch (e) {
        console.error('Register bonus setup error:', e.message);
      }
    }

    const out = safeUser(user);
    res.status(201).json({ user: out, token: signToken(out) });
  } catch (err) {
    console.error('Register error:', err);
    if (err.code === '23505') {
      const constraint = String(err.constraint || '');
      if (constraint.includes('phone')) {
        return res.status(409).json({ message: 'Phone already registered' });
      }
      if (constraint.includes('username') || constraint.includes('email')) {
        return res.status(409).json({ message: 'Username already registered' });
      }
      return res.status(409).json({ message: 'Registration failed. Please try again.' });
    }
    res.status(500).json({ message: 'Registration failed' });
  }
}

async function login(req, res) {
  try {
    const loginId = String(req.body.login || req.body.email || req.body.username || '').trim();
    const { password } = req.body;
    if (!loginId || !password) {
      return res.status(400).json({ message: 'Username/phone and password are required' });
    }

    const result = await db.query(
      `SELECT * FROM users
       WHERE email = $1
          OR LOWER(username) = $2
          OR phone = $3
       LIMIT 1`,
      [loginId.toLowerCase(), loginId.toLowerCase(), loginId]
    );
    const user = result.rows[0];
    if (!user || user.account_status === 'guest') {
      return res.status(401).json({ message: 'Invalid username/phone or password' });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ message: 'Invalid username/phone or password' });
    }

    if (user.account_status === 'frozen') {
      return res.status(403).json({ message: 'Account is frozen', code: 'ACCOUNT_FROZEN' });
    }
    if (user.account_status === 'banned') {
      return res.status(403).json({
        message: 'Your account is banned. Please contact customer service.',
        code: 'ACCOUNT_BANNED',
      });
    }
    if (await rejectIfCustomerMaintenance(res, user.role)) return;

    const nowIso = new Date().toISOString();
    const ip = clientIp(req);
    const ua = String(req.headers['user-agent'] || '').slice(0, 180);
    try {
      await db.query(
        `UPDATE users
         SET last_login_at = NOW(), last_seen_at = NOW(), last_login_ip = $1, last_login_ua = $2
         WHERE id = $3`,
        [ip, ua, user.id]
      );
    } catch (e) {
      console.error('Save last login error:', e.message);
    }
    const out = safeUser(
      { ...user, last_login_at: nowIso, last_login_ip: ip, last_login_ua: ua },
      { session_started_at: nowIso }
    );
    res.json({ user: out, token: signToken(out) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Login failed' });
  }
}

async function me(req, res) {
  try {
    let result;
    try {
      result = await db.query(
        `SELECT id, uid, name, email, username, phone, role, invite_code, staff_permissions, parent_staff_id,
                account_status, created_at, last_login_at, last_login_ip, last_login_ua, is_developer
         FROM users WHERE id = $1`,
        [req.user.id]
      );
    } catch {
      result = await db.query(
        `SELECT id, uid, name, email, username, phone, role, invite_code, staff_permissions, parent_staff_id,
                account_status, created_at
         FROM users WHERE id = $1`,
        [req.user.id]
      );
    }
    if (!result.rows.length) {
      return res.status(404).json({ message: 'User not found' });
    }
    const iatMs = Number(req.user.iat) > 0 ? Number(req.user.iat) * 1000 : Date.now();
    res.json({
      user: safeUser(result.rows[0], { session_started_at: new Date(iatMs).toISOString() }),
    });
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ message: 'Failed to fetch profile' });
  }
}

async function updateProfile(req, res) {
  try {
    if (await rejectIfCustomerMaintenance(res, req.user?.role)) return;
    const {
      name,
      email,
      phone,
      currentPassword,
      newPassword,
      currentTransactionPassword,
      newTransactionPassword,
      confirmTransactionPassword,
    } = req.body;
    const existing = await db.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (!existing.rows.length) {
      return res.status(404).json({ message: 'User not found' });
    }

    const current = existing.rows[0];
    const nextName = (name || current.name).trim();

    let nextEmail = current.email;
    if (email != null) {
      const raw = String(email).trim();
      if (raw === '') {
        nextEmail = current.email;
      } else if (!isEmail(raw)) {
        return res.status(400).json({ message: 'Invalid email format' });
      } else {
        nextEmail = raw.toLowerCase();
      }
    }

    let nextPhone = current.phone;
    if (phone != null) {
      nextPhone = String(phone).trim();
      if (nextPhone.length < 6) {
        return res.status(400).json({ message: 'Valid phone number is required' });
      }
    }

    if (nextEmail && nextEmail !== current.email) {
      const taken = await db.query('SELECT id FROM users WHERE email = $1 AND id <> $2', [
        nextEmail,
        current.id,
      ]);
      if (taken.rows.length) {
        return res.status(409).json({ message: 'Email already in use' });
      }
    }

    if (nextPhone && nextPhone !== current.phone) {
      const takenPhone = await db.query('SELECT id FROM users WHERE phone = $1 AND id <> $2', [
        nextPhone,
        current.id,
      ]);
      if (takenPhone.rows.length) {
        return res.status(409).json({ message: 'Phone number already in use' });
      }
    }

    let passwordHash = current.password;
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password' });
      }
      const match = await bcrypt.compare(currentPassword, current.password);
      if (!match) {
        return res.status(400).json({ message: 'Current password is incorrect' });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters' });
      }
      passwordHash = await bcrypt.hash(newPassword, 10);
    }

    let txHash = current.transaction_password;
    if (newTransactionPassword) {
      if (String(newTransactionPassword).length < 4) {
        return res.status(400).json({ message: 'Withdrawal password must be at least 4 characters' });
      }
      if (
        confirmTransactionPassword != null &&
        String(confirmTransactionPassword) !== String(newTransactionPassword)
      ) {
        return res.status(400).json({ message: 'New withdrawal passwords do not match' });
      }
      if (txHash) {
        if (!currentTransactionPassword) {
          return res.status(400).json({ message: 'Current withdrawal password is required' });
        }
        const txOk = await bcrypt.compare(String(currentTransactionPassword), txHash);
        if (!txOk) {
          return res.status(400).json({ message: 'Current withdrawal password is incorrect' });
        }
      }
      txHash = await bcrypt.hash(String(newTransactionPassword), 10);
    }

    const result = await db.query(
      `UPDATE users
       SET name = $1, email = $2, phone = $3, password = $4, transaction_password = $5, updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING id, uid, name, email, username, phone, role, invite_code, created_at`,
      [nextName, nextEmail, nextPhone, passwordHash, txHash, current.id]
    );

    const user = safeUser(result.rows[0]);
    res.json({ user, token: signToken(user) });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ message: 'Failed to update profile' });
  }
}

async function guestLogin(req, res) {
  try {
    if (await rejectIfCustomerMaintenance(res)) return;
    if (req.user?.is_guest || req.user?.account_status === 'guest') {
      const existing = await db.query(
        `SELECT id, uid, name, email, username, phone, role, account_status, created_at
         FROM users WHERE id = $1`,
        [req.user.id]
      );
      if (existing.rows[0]) {
        const out = safeUser(existing.rows[0]);
        return res.json({ user: out, token: signToken(out) });
      }
    }

    const tag = crypto.randomBytes(4).toString('hex');
    const uname = `guest${tag}`;
    const hashed = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 8);
    const result = await db.query(
      `INSERT INTO users (name, email, username, phone, password, role, account_status)
       VALUES ($1, $2, $3, $4, $5, 'customer', 'guest')
       RETURNING id, uid, name, email, username, phone, role, account_status, created_at`,
      ['Guest', syntheticEmail(uname), uname, `g-${tag}`, hashed]
    );
    const user = result.rows[0];
    const out = safeUser(user);
    res.status(201).json({ user: out, token: signToken(out) });
  } catch (err) {
    console.error('Guest login error:', err);
    res.status(500).json({ message: 'Failed to start guest chat' });
  }
}

async function heartbeat(req, res) {
  try {
    const { touchLastSeen } = require('../services/presenceService');
    await touchLastSeen(req.user.id);
    res.json({ ok: true, at: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ message: 'Heartbeat failed' });
  }
}

module.exports = { register, login, me, updateProfile, guestLogin, heartbeat };

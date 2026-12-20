const db = require('../config/database');
const {
  ensureWallet,
  creditAvailable,
  reserveForWithdrawal,
  releaseReserve,
  debitFrozen,
} = require('../services/walletService');
const bcrypt = require('bcryptjs');
const {
  getLevelProgress,
  maybeUpgradeLevel,
  adminListLevels,
  adminUpdateLevel,
  adminCreateLevel,
  displayDailyQuota,
  getDailyLimitForUser,
} = require('../services/levelService');
const { createNotification, notifyAdmins } = require('../utils/notify');
const { publishAdminAlert } = require('../utils/adminEvents');
const { getScopedCustomerIds, pushScope, denyIfCannotManage } = require('../services/adminScope');
const { saveDataUrl } = require('../utils/saveUpload');
const { allow, toInt, pushLike, pushDateRange, parsePage, CASH_STATUSES, BANK_STATUSES } = require('../utils/sqlSafe');
const { todayStr, SQL_TODAY, sqlDateYangon } = require('../utils/businessDate');
const { pinUnfinishedGiftProgress } = require('../services/giftHoldService');
const { getSetting } = require('../services/platformSettingsService');

async function getWithdrawTaskGate(userId, client = db) {
  const counter = await client.query(
    `SELECT completed_count, opening_limit, daily_limit, upgrade_bonus_granted
     FROM daily_task_counters
     WHERE user_id = $1 AND task_date = ${SQL_TODAY}`,
    [userId]
  );
  const live = await getDailyLimitForUser(client, userId);
  const shown = displayDailyQuota(counter.rows[0], live);
  const required = Math.max(1, Number(shown.daily_limit || live || 30));
  const completed = Number(shown.completed_count || 0);
  const allowed = Number(shown.remaining_count || 0) <= 0;
  return {
    allowed,
    completed,
    required,
    message: allowed
      ? null
      : `Complete ${required} Order Tasks before withdrawing (today ${Math.min(completed, required)}/${required}).`,
  };
}

function maskAccount(number) {
  const s = String(number).replace(/\s+/g, '');
  if (s.length <= 4) return '****';
  return `${'*'.repeat(Math.max(0, s.length - 4))}${s.slice(-4)}`;
}

async function getWallet(req, res) {
  try {
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      const wallet = await ensureWallet(client, req.user.id);
      await client.query('COMMIT');

      const pendingDeposit = await db.query(
        `SELECT COALESCE(SUM(amount),0)::float AS total FROM deposit_requests
         WHERE user_id = $1 AND status = 'pending'`,
        [req.user.id]
      );
      const pendingWithdrawal = await db.query(
        `SELECT COALESCE(SUM(amount),0)::float AS total FROM withdrawal_requests
         WHERE user_id = $1 AND status = 'pending'`,
        [req.user.id]
      );

      const withdraw_gate = await getWithdrawTaskGate(req.user.id);
      res.json({
        available_balance: Number(wallet.available_balance),
        frozen_balance: Number(wallet.frozen_balance),
        total_commission: Number(wallet.total_commission),
        pending_deposit: pendingDeposit.rows[0].total,
        pending_withdrawal: pendingWithdrawal.rows[0].total,
        withdraw_gate,
      });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Get wallet error:', err);
    res.status(500).json({ message: 'Failed to load wallet' });
  }
}

async function getCustomerDashboard(req, res) {
  try {
    const client = await db.pool.connect();
    let wallet;
    try {
      await client.query('BEGIN');
      wallet = await ensureWallet(client, req.user.id);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }

    const date = todayStr();
    await pinUnfinishedGiftProgress(db, req.user.id);
    const levelProgress = await getLevelProgress(req.user.id);
    const counter = await db.query(
      `SELECT * FROM daily_task_counters WHERE user_id = $1 AND task_date = $2`,
      [req.user.id, date]
    );
    const liveLimit = Number(levelProgress.current?.daily_task_limit || 30);
    const shown = displayDailyQuota(counter.rows[0], liveLimit);
    const completed = shown.completed_count;
    const limit = shown.daily_limit;
    const todayCommission = await db.query(
      `SELECT COALESCE(SUM(earned_amount),0)::float AS total
       FROM commission_records
       WHERE user_id = $1
         AND ${sqlDateYangon('created_at')} = ${SQL_TODAY}
         AND status = 'confirmed'`,
      [req.user.id]
    );
    const recentTasks = await db.query(
      `SELECT t.id, t.title, t.status, t.commission_amount, t.completed_at, o.order_code
       FROM tasks t LEFT JOIN orders o ON o.id = t.order_id
       WHERE t.customer_id = $1
       ORDER BY t.created_at DESC LIMIT 5`,
      [req.user.id]
    );

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      wallet: {
        available_balance: Number(wallet.available_balance),
        frozen_balance: Number(wallet.frozen_balance),
        total_commission: Number(wallet.total_commission),
      },
      tasks: {
        daily_limit: limit,
        completed_count: completed,
        remaining_count: shown.remaining_count,
      },
      today_commission: todayCommission.rows[0].total,
      level: levelProgress,
      recent_tasks: recentTasks.rows,
    });
  } catch (err) {
    console.error('Customer dashboard error:', err);
    res.status(500).json({ message: 'Failed to load dashboard' });
  }
}

async function listTransactions(req, res) {
  try {
    // Customer wallet history: deposits & withdrawals only (hide commission credits)
    const result = await db.query(
      `SELECT * FROM wallet_transactions
       WHERE user_id = $1
         AND type IN (
           'deposit_credit',
           'withdrawal_debit',
           'withdrawal_reserve',
           'withdrawal_release'
         )
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.user.id]
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error('Transactions error:', err);
    res.status(500).json({ message: 'Failed to load transactions' });
  }
}

async function listBankAccounts(req, res) {
  try {
    const result = await db.query(
      `SELECT id, bank_name, branch_name, account_holder, account_number_masked, status, is_default, created_at
       FROM bank_accounts WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error('Bank list error:', err);
    res.status(500).json({ message: 'Failed to load bank accounts' });
  }
}

async function addBankAccount(req, res) {
  try {
    const { bank_name, account_holder, account_number, branch_name } = req.body;
    if (!bank_name || !account_holder || !account_number) {
      return res.status(400).json({ message: 'Bank name, holder and account number are required' });
    }
    const branch = branch_name != null ? String(branch_name).trim() : '';

    // One bank only — cannot add/edit after linked (pending or verified)
    const existing = await db.query(
      `SELECT id, status FROM bank_accounts
       WHERE user_id = $1 AND status IN ('pending', 'verified')
       LIMIT 1`,
      [req.user.id]
    );
    if (existing.rows.length) {
      return res.status(400).json({
        message: 'Bank account already linked. You cannot change or add another account.',
      });
    }

    // Auto-active on link — no admin bank approval required for withdrawals
    const result = await db.query(
      `INSERT INTO bank_accounts
        (user_id, bank_name, branch_name, account_holder, account_number, account_number_masked, status, is_default)
       VALUES ($1,$2,$3,$4,$5,$6,'verified', TRUE)
       RETURNING id, bank_name, branch_name, account_holder, account_number_masked, status, is_default, created_at`,
      [
        req.user.id,
        bank_name.trim(),
        branch || null,
        account_holder.trim(),
        String(account_number).trim(),
        maskAccount(account_number),
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Add bank error:', err);
    res.status(500).json({ message: 'Failed to add bank account' });
  }
}

async function createDeposit(req, res) {
  try {
    const { amount, payment_method, transaction_reference, receipt_url } = req.body;
    const amt = Number(amount);
    if (!amt || amt <= 0) return res.status(400).json({ message: 'Valid amount is required' });
    const depositSetting = await getSetting('deposit');
    const requiredAmt = Number(depositSetting?.required_amount);
    if (Number.isFinite(requiredAmt) && requiredAmt > 0) {
      if (Math.round(amt * 100) !== Math.round(requiredAmt * 100)) {
        return res.status(400).json({
          message: `Enter ${requiredAmt.toFixed(2)} USD, then upload the receipt.`,
        });
      }
    }
    if (!payment_method) return res.status(400).json({ message: 'Payment method is required' });
    if (!receipt_url) return res.status(400).json({ message: 'Transfer proof is required' });

    const pending = await db.query(
      `SELECT id FROM deposit_requests WHERE user_id = $1 AND status = 'pending' LIMIT 1`,
      [req.user.id]
    );
    if (pending.rows.length) {
      return res.status(409).json({
        message: 'You already have a pending deposit. Wait until it is accepted or rejected.',
      });
    }

    const storedReceipt = saveDataUrl(receipt_url, 'deposits', `u${req.user.id}`);

    const result = await db.query(
      `INSERT INTO deposit_requests
        (user_id, amount, payment_method, transaction_reference, receipt_url, status)
       VALUES ($1,$2,$3,$4,$5,'pending')
       RETURNING *`,
      [req.user.id, amt, payment_method, transaction_reference || null, storedReceipt]
    );

    publishAdminAlert({
      kind: 'deposit',
      name: req.user.name || req.user.username || '',
    });
    await notifyAdmins({
      title: 'New deposit request',
      message: `${req.user.name || 'Customer'} requested USD ${Number(amt).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      type: 'deposit',
      relatedType: 'deposit',
      relatedId: result.rows[0].id,
    });

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        message: 'You already have a pending deposit. Wait until it is accepted or rejected.',
      });
    }
    console.error('Create deposit error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Failed to create deposit request' });
  }
}

async function listMyDeposits(req, res) {
  try {
    const result = await db.query(
      `SELECT * FROM deposit_requests WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ data: result.rows });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load deposits' });
  }
}

async function createWithdrawal(req, res) {
  const client = await db.pool.connect();
  try {
    const { amount, fee = 0, transaction_password } = req.body;
    const amt = Number(amount);
    const feeAmt = Number(fee) || 0;
    if (!amt || amt <= 0) return res.status(400).json({ message: 'Valid amount is required' });
    if (amt < 8) return res.status(400).json({ message: 'Minimum withdrawal is 8.00 USD' });
    if (!transaction_password || String(transaction_password).length < 4) {
      return res.status(400).json({ message: 'Transaction password is required' });
    }

    const gate = await getWithdrawTaskGate(req.user.id, client);
    if (!gate.allowed) {
      return res.status(403).json({ message: gate.message, withdraw_gate: gate });
    }

    const userRow = await client.query(
      `SELECT transaction_password FROM users WHERE id = $1`,
      [req.user.id]
    );
    const hash = userRow.rows[0]?.transaction_password;
    if (!hash) {
      return res.status(400).json({
        message: 'Transaction password is not set. Register again or contact support.',
      });
    }
    const passOk = await bcrypt.compare(String(transaction_password), hash);
    if (!passOk) {
      return res.status(403).json({ message: 'Transaction password is incorrect' });
    }

    // Always withdraw to the user's linked verified bank only
    const bank = await client.query(
      `SELECT * FROM bank_accounts
       WHERE user_id = $1 AND status = 'verified'
       ORDER BY is_default DESC, created_at ASC
       LIMIT 1`,
      [req.user.id]
    );
    if (!bank.rows.length) {
      return res.status(400).json({ message: 'No verified bank account linked. Please link a bank first.' });
    }
    const bank_account_id = bank.rows[0].id;

    const pendingWd = await client.query(
      `SELECT id FROM withdrawal_requests WHERE user_id = $1 AND status = 'pending' LIMIT 1`,
      [req.user.id]
    );
    if (pendingWd.rows.length) {
      return res.status(409).json({
        message: 'You already have a pending withdrawal. Wait until it is accepted or rejected.',
      });
    }

    const net = Math.max(0, amt - feeAmt);
    await client.query('BEGIN');

    await reserveForWithdrawal(client, req.user.id, amt, {
      referenceType: 'withdrawal_request',
      note: 'Withdrawal reserved',
      createdBy: req.user.id,
      idempotencyKey: req.headers['idempotency-key'] || null,
    });

    const result = await client.query(
      `INSERT INTO withdrawal_requests
        (user_id, bank_account_id, amount, fee, net_amount, status)
       VALUES ($1,$2,$3,$4,$5,'pending')
       RETURNING *`,
      [req.user.id, bank_account_id, amt, feeAmt, net]
    );

    publishAdminAlert({
      kind: 'withdrawal',
      name: req.user.name || req.user.username || '',
    });
    await notifyAdmins({
      title: 'New withdrawal request',
      message: `${req.user.name || 'Customer'} requested withdraw USD ${Number(amt).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      type: 'withdrawal',
      relatedType: 'withdrawal',
      relatedId: result.rows[0].id,
      client,
    });

    await client.query('COMMIT');
    res.status(201).json(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({
        message: 'You already have a pending withdrawal. Wait until it is accepted or rejected.',
      });
    }
    console.error('Create withdrawal error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Failed to create withdrawal' });
  } finally {
    client.release();
  }
}

async function listMyWithdrawals(req, res) {
  try {
    const result = await db.query(
      `SELECT w.*, b.bank_name, b.branch_name, b.account_number_masked
       FROM withdrawal_requests w
       LEFT JOIN bank_accounts b ON b.id = w.bank_account_id
       WHERE w.user_id = $1
       ORDER BY w.created_at DESC`,
      [req.user.id]
    );
    res.json({ data: result.rows });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load withdrawals' });
  }
}

async function getRules(req, res) {
  try {
    const result = await db.query(
      `SELECT id, slug, title, body, category, effective_from
       FROM company_rules WHERE is_active = TRUE ORDER BY category, id`
    );
    res.json({ data: result.rows });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load rules' });
  }
}

async function getLevels(req, res) {
  try {
    const progress = await getLevelProgress(req.user.id);
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(progress);
  } catch (err) {
    console.error('Get levels error:', err);
    res.status(500).json({ message: 'Failed to load levels' });
  }
}

// ---- Admin finance ----

async function adminListDeposits(req, res) {
  try {
    const { status = '', search = '', date_from = '', date_to = '' } = req.query;
    const params = [];
    const conditions = [];
    const safeStatus = allow(status, CASH_STATUSES);
    if (safeStatus) {
      params.push(safeStatus);
      conditions.push(`d.status = $${params.length}`);
    }
    pushDateRange(conditions, params, 'd.created_at', date_from, date_to);
    pushLike(
      conditions,
      params,
      [
        'u.name',
        'u.email',
        'u.username',
        "COALESCE(u.phone,'')",
        'CAST(u.uid AS TEXT)',
        'CAST(d.amount AS TEXT)',
        "COALESCE(d.transaction_reference,'')",
        "COALESCE(d.admin_note,'')",
        "COALESCE(d.payment_method,'')",
      ],
      search
    );
    pushScope(conditions, params, 'd.user_id', await getScopedCustomerIds(req));
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { page, limit, offset } = parsePage(req.query, 20);
    const countRes = await db.query(
      `SELECT COUNT(*)::int AS n
       FROM deposit_requests d
       JOIN users u ON u.id = d.user_id
       ${where}`,
      params
    );
    const result = await db.query(
      `SELECT d.*,
              d.amount::float AS amount,
              d.credited_amount::float AS credited_amount,
              u.name AS customer_name,
              u.email,
              u.username,
              u.uid,
              u.phone
       FROM deposit_requests d
       JOIN users u ON u.id = d.user_id
       ${where}
       ORDER BY d.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    res.json({ data: result.rows, total: countRes.rows[0]?.n || 0, page, limit });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load deposits' });
  }
}

async function adminReviewDeposit(req, res) {
  const client = await db.pool.connect();
  try {
    const { status, admin_note, credited_amount } = req.body;

    await client.query('BEGIN');
    const dep = await client.query(`SELECT * FROM deposit_requests WHERE id = $1 FOR UPDATE`, [
      toInt(req.params.id),
    ]);
    if (!dep.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Deposit not found' });
    }
    const current = dep.rows[0];
    if (await denyIfCannotManage(req, res, current.user_id, client)) {
      await client.query('ROLLBACK');
      return;
    }

    // Already reviewed: allow saving / updating the admin note
    if (current.status !== 'pending') {
      if (admin_note === undefined) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Deposit already reviewed' });
      }
      await client.query(
        `UPDATE deposit_requests
         SET admin_note = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [String(admin_note || '').trim() || null, current.id]
      );
      await client.query('COMMIT');
      return res.json({ message: 'Note saved' });
    }

    if (!['approved', 'rejected'].includes(status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Status must be approved or rejected' });
    }

    let credited = Number(current.amount);
    if (status === 'approved') {
      if (credited_amount != null && credited_amount !== '') {
        credited = Number(credited_amount);
      }
      if (!Number.isFinite(credited) || credited <= 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Accepted amount must be greater than 0' });
      }
    }

    const note = admin_note != null ? String(admin_note).trim() || null : null;

    await client.query(
      `UPDATE deposit_requests
       SET status = $1,
           admin_note = $2,
           credited_amount = $3,
           reviewed_by = $4,
           reviewed_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5`,
      [status, note, status === 'approved' ? credited : null, req.user.id, current.id]
    );

    if (status === 'approved') {
      await creditAvailable(client, current.user_id, credited, {
        type: 'deposit_credit',
        referenceType: 'deposit',
        referenceId: current.id,
        idempotencyKey: `deposit-approve-${current.id}`,
        note: note || 'Deposit approved',
        createdBy: req.user.id,
      });
      await maybeUpgradeLevel(client, current.user_id);
    }

    const shown = status === 'approved' ? credited : Number(current.amount);
    await createNotification({
      userId: current.user_id,
      title: status === 'approved' ? 'Deposit approved' : 'Deposit rejected',
      message: `USD ${Number(shown).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} deposit was ${status}${
        note ? ` · ${note}` : ''
      }`,
      type: 'deposit',
      relatedType: 'deposit',
      relatedId: current.id,
      client,
    });

    await client.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1,$2,'deposit',$3,$4)`,
      [
        req.user.id,
        `deposit_${status}`,
        current.id,
        JSON.stringify({ requested: Number(current.amount), credited, admin_note: note }),
      ]
    );

    await client.query('COMMIT');
    res.json({ message: `Deposit ${status}` });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Review deposit error:', err);
    res.status(500).json({ message: 'Failed to review deposit' });
  } finally {
    client.release();
  }
}

async function adminListWithdrawals(req, res) {
  try {
    const { status = '', search = '', date_from = '', date_to = '' } = req.query;
    const params = [];
    const conditions = [];
    const safeStatus = allow(status, CASH_STATUSES);
    if (safeStatus) {
      params.push(safeStatus);
      conditions.push(`w.status = $${params.length}`);
    }
    pushDateRange(conditions, params, 'w.created_at', date_from, date_to);
    pushLike(
      conditions,
      params,
      [
        'u.name',
        'u.email',
        'u.username',
        "COALESCE(u.phone,'')",
        'CAST(u.uid AS TEXT)',
        'CAST(w.amount AS TEXT)',
        "COALESCE(w.admin_note,'')",
        "COALESCE(b.bank_name,'')",
        "COALESCE(b.branch_name,'')",
        "COALESCE(b.account_holder,'')",
        "COALESCE(b.account_number,'')",
      ],
      search
    );
    pushScope(conditions, params, 'w.user_id', await getScopedCustomerIds(req));
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { page, limit, offset } = parsePage(req.query, 20);
    const countRes = await db.query(
      `SELECT COUNT(*)::int AS n
       FROM withdrawal_requests w
       JOIN users u ON u.id = w.user_id
       LEFT JOIN bank_accounts b ON b.id = w.bank_account_id
       ${where}`,
      params
    );
    const result = await db.query(
      `SELECT w.*, u.name AS customer_name, u.email, u.username, u.uid, u.phone,
              b.bank_name, b.branch_name, b.account_holder, b.account_number, b.account_number_masked
       FROM withdrawal_requests w
       JOIN users u ON u.id = w.user_id
       LEFT JOIN bank_accounts b ON b.id = w.bank_account_id
       ${where}
       ORDER BY w.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    res.json({ data: result.rows, total: countRes.rows[0]?.n || 0, page, limit });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load withdrawals' });
  }
}

async function adminReviewWithdrawal(req, res) {
  const client = await db.pool.connect();
  try {
    const { status, admin_note } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be approved or rejected' });
    }

    await client.query('BEGIN');
    const row = await client.query(`SELECT * FROM withdrawal_requests WHERE id = $1 FOR UPDATE`, [
      toInt(req.params.id),
    ]);
    if (!row.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Withdrawal not found' });
    }
    const current = row.rows[0];
    if (current.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Withdrawal already reviewed' });
    }
    if (await denyIfCannotManage(req, res, current.user_id, client)) {
      await client.query('ROLLBACK');
      return;
    }

    await client.query(
      `UPDATE withdrawal_requests
       SET status = $1, admin_note = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
      [status, admin_note || null, req.user.id, current.id]
    );

    if (status === 'approved') {
      await debitFrozen(client, current.user_id, current.amount, {
        type: 'withdrawal_debit',
        referenceType: 'withdrawal',
        referenceId: current.id,
        idempotencyKey: `withdrawal-approve-${current.id}`,
        note: 'Withdrawal approved and paid',
        createdBy: req.user.id,
      });
    } else {
      await releaseReserve(client, current.user_id, current.amount, {
        type: 'withdrawal_release',
        referenceType: 'withdrawal',
        referenceId: current.id,
        idempotencyKey: `withdrawal-reject-${current.id}`,
        note: 'Withdrawal rejected — funds released',
        createdBy: req.user.id,
      });
    }

    await createNotification({
      userId: current.user_id,
      title: status === 'approved' ? 'Withdrawal approved' : 'Withdrawal rejected',
      message: `USD ${Number(current.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} withdrawal was ${status}`,
      type: 'withdrawal',
      relatedType: 'withdrawal',
      relatedId: current.id,
      client,
    });

    await client.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1,$2,'withdrawal',$3,$4)`,
      [req.user.id, `withdrawal_${status}`, current.id, JSON.stringify({ amount: current.amount })]
    );

    await client.query('COMMIT');
    res.json({ message: `Withdrawal ${status}` });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Review withdrawal error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Failed to review withdrawal' });
  } finally {
    client.release();
  }
}

async function adminListBanks(req, res) {
  try {
    const params = [];
    const conditions = [];
    pushScope(conditions, params, 'b.user_id', await getScopedCustomerIds(req));
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { page, limit, offset } = parsePage(req.query, 20);
    const countRes = await db.query(
      `SELECT COUNT(*)::int AS n
       FROM bank_accounts b
       JOIN users u ON u.id = b.user_id
       ${where}`,
      params
    );
    const result = await db.query(
      `SELECT b.id, b.bank_name, b.branch_name, b.account_holder, b.account_number, b.account_number_masked, b.status, b.created_at,
              u.name AS customer_name, u.email
       FROM bank_accounts b
       JOIN users u ON u.id = b.user_id
       ${where}
       ORDER BY b.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    res.json({ data: result.rows, total: countRes.rows[0]?.n || 0, page, limit });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load bank accounts' });
  }
}

async function adminReviewBank(req, res) {
  try {
    const { status } = req.body;
    if (!allow(status, BANK_STATUSES) || !['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    const found = await db.query(`SELECT id, user_id FROM bank_accounts WHERE id = $1`, [toInt(req.params.id)]);
    if (!found.rows.length) return res.status(404).json({ message: 'Bank account not found' });
    if (await denyIfCannotManage(req, res, found.rows[0].user_id)) return;
    const result = await db.query(
      `UPDATE bank_accounts SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 RETURNING id, bank_name, account_holder, account_number_masked, status`,
      [status, req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Bank account not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Failed to update bank account' });
  }
}

async function adminGetLevels(_req, res) {
  try {
    const rows = await adminListLevels();
    res.json({ data: rows });
  } catch (err) {
    console.error('Admin levels error:', err);
    res.status(500).json({ message: 'Failed to load levels' });
  }
}

async function adminPatchLevel(req, res) {
  try {
    const updated = await adminUpdateLevel(Number(req.params.id), req.body);
    if (!updated) return res.status(404).json({ message: 'Level not found' });
    res.json(updated);
  } catch (err) {
    console.error('Admin update level error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Failed to update level' });
  }
}

async function adminPostLevel(req, res) {
  try {
    const created = await adminCreateLevel(req.body || {});
    res.status(201).json(created);
  } catch (err) {
    console.error('Admin create level error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Failed to add level' });
  }
}

module.exports = {
  getWallet,
  getCustomerDashboard,
  listTransactions,
  listBankAccounts,
  addBankAccount,
  createDeposit,
  listMyDeposits,
  createWithdrawal,
  listMyWithdrawals,
  getRules,
  getLevels,
  adminListDeposits,
  adminReviewDeposit,
  adminListWithdrawals,
  adminReviewWithdrawal,
  adminListBanks,
  adminReviewBank,
  adminGetLevels,
  adminPatchLevel,
  adminPostLevel,
};

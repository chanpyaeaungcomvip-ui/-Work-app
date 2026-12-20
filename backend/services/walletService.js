const db = require('../config/database');

async function ensureWallet(client, userId) {
  const existing = await client.query('SELECT * FROM wallets WHERE user_id = $1 FOR UPDATE', [userId]);
  if (existing.rows.length) return existing.rows[0];
  const created = await client.query(
    `INSERT INTO wallets (user_id) VALUES ($1)
     ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
     RETURNING *`,
    [userId]
  );
  const locked = await client.query('SELECT * FROM wallets WHERE id = $1 FOR UPDATE', [created.rows[0].id]);
  return locked.rows[0];
}

async function writeLedger(client, {
  wallet,
  userId,
  type,
  direction,
  amount,
  availableAfter,
  frozenAfter,
  referenceType = null,
  referenceId = null,
  idempotencyKey = null,
  note = null,
  createdBy = null,
}) {
  if (idempotencyKey) {
    const dup = await client.query('SELECT id FROM wallet_transactions WHERE idempotency_key = $1', [idempotencyKey]);
    if (dup.rows.length) {
      return { duplicate: true, wallet };
    }
  }

  await client.query(
    `UPDATE wallets
     SET available_balance = $1, frozen_balance = $2, updated_at = CURRENT_TIMESTAMP
     WHERE id = $3`,
    [availableAfter, frozenAfter, wallet.id]
  );

  await client.query(
    `INSERT INTO wallet_transactions
      (wallet_id, user_id, type, direction, amount,
       available_before, available_after, frozen_before, frozen_after,
       reference_type, reference_id, idempotency_key, note, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [
      wallet.id,
      userId,
      type,
      direction,
      amount,
      wallet.available_balance,
      availableAfter,
      wallet.frozen_balance,
      frozenAfter,
      referenceType,
      referenceId,
      idempotencyKey,
      note,
      createdBy,
    ]
  );

  return {
    duplicate: false,
    wallet: {
      ...wallet,
      available_balance: availableAfter,
      frozen_balance: frozenAfter,
    },
  };
}

async function creditAvailable(client, userId, amount, meta = {}) {
  const wallet = await ensureWallet(client, userId);
  const amt = Number(amount);
  return writeLedger(client, {
    wallet,
    userId,
    type: meta.type || 'credit',
    direction: 'credit',
    amount: amt,
    availableAfter: Number(wallet.available_balance) + amt,
    frozenAfter: Number(wallet.frozen_balance),
    ...meta,
  });
}

async function debitAvailable(client, userId, amount, meta = {}) {
  const wallet = await ensureWallet(client, userId);
  const amt = Number(amount);
  if (Number(wallet.available_balance) < amt) {
    const err = new Error('Insufficient available balance');
    err.status = 400;
    throw err;
  }
  return writeLedger(client, {
    wallet,
    userId,
    type: meta.type || 'admin_debit',
    direction: 'debit',
    amount: amt,
    availableAfter: Number(wallet.available_balance) - amt,
    frozenAfter: Number(wallet.frozen_balance),
    ...meta,
  });
}

async function reserveForWithdrawal(client, userId, amount, meta = {}) {
  const wallet = await ensureWallet(client, userId);
  const amt = Number(amount);
  if (Number(wallet.available_balance) < amt) {
    const err = new Error('Insufficient available balance');
    err.status = 400;
    throw err;
  }
  return writeLedger(client, {
    wallet,
    userId,
    type: 'withdrawal_reserve',
    direction: 'freeze',
    amount: amt,
    availableAfter: Number(wallet.available_balance) - amt,
    frozenAfter: Number(wallet.frozen_balance) + amt,
    ...meta,
  });
}

async function releaseReserve(client, userId, amount, meta = {}) {
  const wallet = await ensureWallet(client, userId);
  const amt = Number(amount);
  if (Number(wallet.frozen_balance) < amt) {
    const err = new Error('Insufficient frozen balance to release');
    err.status = 400;
    throw err;
  }
  return writeLedger(client, {
    wallet,
    userId,
    type: meta.type || 'withdrawal_release',
    direction: 'unfreeze',
    amount: amt,
    availableAfter: Number(wallet.available_balance) + amt,
    frozenAfter: Number(wallet.frozen_balance) - amt,
    ...meta,
  });
}

async function debitFrozen(client, userId, amount, meta = {}) {
  const wallet = await ensureWallet(client, userId);
  const amt = Number(amount);
  if (Number(wallet.frozen_balance) < amt) {
    const err = new Error('Insufficient frozen balance');
    err.status = 400;
    throw err;
  }
  return writeLedger(client, {
    wallet,
    userId,
    type: meta.type || 'withdrawal_debit',
    direction: 'debit',
    amount: amt,
    availableAfter: Number(wallet.available_balance),
    frozenAfter: Number(wallet.frozen_balance) - amt,
    ...meta,
  });
}

async function addCommission(client, userId, amount, meta = {}) {
  const wallet = await ensureWallet(client, userId);
  const amt = Number(amount);
  const availableAfter = Number(wallet.available_balance) + amt;
  await client.query(
    `UPDATE wallets
     SET available_balance = $1,
         total_commission = total_commission + $2,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $3`,
    [availableAfter, amt, wallet.id]
  );

  if (meta.idempotencyKey) {
    const dup = await client.query('SELECT id FROM wallet_transactions WHERE idempotency_key = $1', [
      meta.idempotencyKey,
    ]);
    if (dup.rows.length) return { duplicate: true, wallet };
  }

  await client.query(
    `INSERT INTO wallet_transactions
      (wallet_id, user_id, type, direction, amount,
       available_before, available_after, frozen_before, frozen_after,
       reference_type, reference_id, idempotency_key, note, created_by)
     VALUES ($1,$2,'commission_credit','credit',$3,$4,$5,$6,$6,$7,$8,$9,$10,$11)`,
    [
      wallet.id,
      userId,
      amt,
      wallet.available_balance,
      availableAfter,
      wallet.frozen_balance,
      meta.referenceType || 'commission',
      meta.referenceId || null,
      meta.idempotencyKey || null,
      meta.note || 'Task commission',
      meta.createdBy || null,
    ]
  );

  return {
    duplicate: false,
    wallet: { ...wallet, available_balance: availableAfter, total_commission: Number(wallet.total_commission) + amt },
  };
}

async function addGiftBonus(client, userId, amount, meta = {}) {
  return addCommission(client, userId, amount, {
    ...meta,
    note: meta.note || 'Lucky Gift',
    referenceType: meta.referenceType || 'reward',
  });
}

module.exports = {
  ensureWallet,
  creditAvailable,
  debitAvailable,
  reserveForWithdrawal,
  releaseReserve,
  debitFrozen,
  addCommission,
  addGiftBonus,
};

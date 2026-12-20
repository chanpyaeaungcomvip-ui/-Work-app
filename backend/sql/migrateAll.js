/**
 * Ordered, idempotent install / upgrade.
 * Usage (from backend/): npm run migrate
 * Fresh database: ADMIN_PASSWORD=... npm run migrate
 * Catalog seed: npm run migrate -- --seed-catalog
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('../config/database');

const ROOT = __dirname;
const BACKEND = path.join(__dirname, '..');

const STEPS = [
  { id: '001_schema', kind: 'sql', file: 'schema.sql' },
  { id: '002_requirements', kind: 'node', file: 'migrate.js' },
  { id: '003_wallet', kind: 'node', file: 'migrate_wallet.js' },
  { id: '004_auth_fields', kind: 'node', file: 'migrate_auth_fields.js' },
  { id: '005_levels_v2', kind: 'node', file: 'migrate_levels_v2.js' },
  { id: '006_banners', kind: 'node', file: 'migrate_banners.js' },
  { id: '007_admin_settings', kind: 'node', file: 'migrate_admin_settings.js' },
  { id: '008_commission_gift', kind: 'node', file: 'migrate_commission_gift.js' },
  { id: '009_lucky_inject', kind: 'node', file: 'migrate_lucky_inject.js' },
  { id: '010_gift_hold', kind: 'node', file: 'migrate_gift_hold.js' },
  { id: '011_inject_v2', kind: 'node', file: 'migrate_inject_v2.js' },
  { id: '012_chat_read_delete', kind: 'node', file: 'migrate_chat_read_delete.js' },
  { id: '013_invite_6digit', kind: 'node', file: 'migrate_invite_6digit.js' },
  { id: '014_task_upgrade_quota', kind: 'node', file: 'migrate_task_upgrade_quota.js' },
  { id: '015_used_invite_code', kind: 'node', file: 'migrate_used_invite_code.js' },
  { id: '016_bank_branch', kind: 'node', file: 'migrate_bank_branch.js' },
  { id: '017_staff_invite', kind: 'node', file: 'migrate_staff_invite.js' },
  { id: '018_staff_permissions', kind: 'node', file: 'migrate_staff_permissions.js' },
  { id: '019_parent_staff', kind: 'node', file: 'migrate_parent_staff.js' },
  { id: '020_user_uid', kind: 'node', file: 'migrate_user_uid.js' },
  { id: '021_deposit_credit', kind: 'node', file: 'migrate_deposit_credit.js' },
  { id: '022_one_pending_request', kind: 'node', file: 'migrate_one_pending_request.js' },
  { id: '023_catalog_expand', kind: 'sql', file: 'migrate_catalog_expand.sql' },
  { id: '024_chat_closed', kind: 'sql', file: 'migrate_chat_closed.sql' },
  { id: '025_admin_login_session', kind: 'sql', file: 'migrate_admin_login_session.sql' },
  { id: '026_last_seen', kind: 'sql', file: 'migrate_last_seen.sql' },
  { id: '027_developer_access', kind: 'sql', file: 'migrate_developer_access.sql' },
];

function runNode(file) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, file)], {
      cwd: BACKEND,
      env: process.env,
      stdio: 'inherit',
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${file} exited with code ${code}`));
    });
  });
}

async function ensureMigrationsTable() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function appliedIds() {
  const res = await db.query('SELECT id FROM schema_migrations');
  return new Set(res.rows.map((r) => r.id));
}

async function markApplied(id) {
  await db.query('INSERT INTO schema_migrations (id) VALUES ($1) ON CONFLICT (id) DO NOTHING', [id]);
}

async function runSql(file) {
  const sql = fs.readFileSync(path.join(ROOT, file), 'utf8');
  await db.query(sql);
}

async function applyAdminPassword() {
  const pwd = process.env.ADMIN_PASSWORD;
  if (!pwd) {
    const admin = await db.query(
      `SELECT id FROM users WHERE email = 'admin@taskshop.com' LIMIT 1`
    );
    if (!admin.rows[0]) {
      throw new Error('ADMIN_PASSWORD is required to create the initial admin account');
    }
    if (process.env.NODE_ENV === 'production') {
      console.warn(
        '[migrate] ADMIN_PASSWORD is not set. Existing admin password was left unchanged.'
      );
    }
    return;
  }
  if (String(pwd).length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters');
  }
  const hash = await bcrypt.hash(String(pwd), 12);
  const res = await db.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ('Admin', 'admin@taskshop.com', $1, 'admin')
     ON CONFLICT (email) DO UPDATE SET password = EXCLUDED.password
     RETURNING id`,
    [hash]
  );
  console.log(`Admin account ensured and password set (${res.rowCount} row)`);
}

async function seedCatalogIfRequested() {
  const want = process.argv.includes('--seed-catalog') || process.env.SEED_CATALOG === '1';
  if (!want) return;
  await runNode('seed_catalog_products.js');
}

async function main() {
  await ensureMigrationsTable();
  const done = await appliedIds();

  for (const step of STEPS) {
    if (done.has(step.id)) {
      console.log(`skip ${step.id} (already applied)`);
      continue;
    }
    console.log(`apply ${step.id}…`);
    if (step.kind === 'sql') await runSql(step.file);
    else await runNode(step.file);
    await markApplied(step.id);
    console.log(`ok   ${step.id}`);
  }

  await applyAdminPassword();
  await db.query(
    `INSERT INTO wallets (user_id)
     SELECT id FROM users WHERE email = 'admin@taskshop.com'
     ON CONFLICT (user_id) DO NOTHING`
  );
  await seedCatalogIfRequested();
  console.log('All migrations complete.');
  await db.pool.end();
}

main().catch(async (err) => {
  console.error(err);
  try {
    await db.pool.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});

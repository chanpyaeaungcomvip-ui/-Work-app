const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const db = require('../config/database');

const BACKEND = path.join(__dirname, '..');
const ID_RE = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/;

function uploadRoot() {
  return process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.join(BACKEND, 'uploads');
}

function backupRoot() {
  return process.env.BACKUP_DIR
    ? path.resolve(process.env.BACKUP_DIR)
    : path.join(BACKEND, 'backups');
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) {
    fs.mkdirSync(dest, { recursive: true });
    return { files: 0 };
  }
  fs.mkdirSync(dest, { recursive: true });
  let files = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) files += copyDir(from, to).files;
    else {
      fs.copyFileSync(from, to);
      files += 1;
    }
  }
  return { files };
}

function tryPgDump(outFile) {
  if (!process.env.DATABASE_URL) {
    return { skipped: true, reason: 'DATABASE_URL not set' };
  }
  const result = spawnSync('pg_dump', [process.env.DATABASE_URL, '-f', outFile, '--no-owner', '--no-acl'], {
    encoding: 'utf8',
  });
  if (result.error && result.error.code === 'ENOENT') {
    return {
      skipped: true,
      reason: 'pg_dump not installed. JSON table dump is included; also back up Neon from the dashboard.',
    };
  }
  if (result.status !== 0) {
    return { skipped: true, reason: (result.stderr || result.stdout || `pg_dump exit ${result.status}`).slice(0, 400) };
  }
  return { skipped: false };
}

function sanitizeRow(row) {
  const out = { ...row };
  for (const [key, value] of Object.entries(out)) {
    if (typeof value === 'string' && value.startsWith('data:') && value.length > 4000) {
      out[key] = `[data-url omitted ${value.length} chars]`;
    }
    if (Buffer.isBuffer(value)) {
      out[key] = `[buffer ${value.length} bytes]`;
    }
  }
  return out;
}

function zipFolder(folder, zipPath) {
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  const result = spawnSync('tar', ['-a', '-c', '-f', zipPath, '-C', folder, '.'], { encoding: 'utf8' });
  if (result.error && result.error.code === 'ENOENT') {
    throw new Error('tar is required to pack the backup zip');
  }
  if (result.status !== 0) {
    const ps = spawnSync(
      'powershell.exe',
      ['-NoProfile', '-Command', `Compress-Archive -Path (Join-Path '${folder}' '*') -DestinationPath '${zipPath}' -Force`],
      { encoding: 'utf8' }
    );
    if (ps.status !== 0) {
      throw new Error((result.stderr || result.stdout || ps.stderr || 'Failed to zip backup').slice(0, 400));
    }
  }
}

async function dumpTablesJson(outFile) {
  const tables = await db.query(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`
  );
  const data = {};
  for (const row of tables.rows) {
    const name = row.tablename;
    if (!/^[a-z_][a-z0-9_]*$/.test(name)) continue;
    const res = await db.query(`SELECT * FROM "${name}"`);
    data[name] = res.rows.map(sanitizeRow);
  }
  fs.writeFileSync(
    outFile,
    JSON.stringify(data, (_key, value) => (typeof value === 'bigint' ? value.toString() : value))
  );
  return Object.keys(data).length;
}

function publicBackup(manifest, id) {
  return {
    id,
    created_at: manifest.created_at,
    upload_files: manifest.upload_files,
    table_count: manifest.table_count,
    database_sql: !manifest.database?.skipped,
    database_note: manifest.database?.skipped ? manifest.database.reason : null,
    has_zip: fs.existsSync(path.join(backupRoot(), `${id}.zip`)),
  };
}

async function createBackup() {
  const id = stamp();
  const root = backupRoot();
  const dest = path.join(root, id);
  fs.mkdirSync(dest, { recursive: true });

  const copied = copyDir(uploadRoot(), path.join(dest, 'uploads'));
  const dump = tryPgDump(path.join(dest, 'database.sql'));
  const tableCount = await dumpTablesJson(path.join(dest, 'tables.json'));

  const manifest = {
    created_at: new Date().toISOString(),
    upload_files: copied.files,
    table_count: tableCount,
    database: dump,
  };
  fs.writeFileSync(path.join(dest, 'manifest.json'), JSON.stringify(manifest, null, 2));

  const zipPath = path.join(root, `${id}.zip`);
  zipFolder(dest, zipPath);

  return publicBackup(manifest, id);
}

function listBackups() {
  const root = backupRoot();
  if (!fs.existsSync(root)) return [];
  const ids = fs
    .readdirSync(root)
    .filter((name) => ID_RE.test(name) && fs.statSync(path.join(root, name)).isDirectory())
    .sort()
    .reverse()
    .slice(0, 20);

  return ids.map((id) => {
    const manifestPath = path.join(root, id, 'manifest.json');
    let manifest = { created_at: null, upload_files: 0, database: { skipped: true } };
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    } catch {
      /* ignore */
    }
    return publicBackup(manifest, id);
  });
}

function resolveZip(id) {
  if (!ID_RE.test(id)) return null;
  const zipPath = path.join(backupRoot(), `${id}.zip`);
  if (!fs.existsSync(zipPath)) return null;
  return zipPath;
}

module.exports = { createBackup, listBackups, resolveZip, backupRoot };

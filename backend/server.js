const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const db = require('./config/database');
const { UPLOAD_ROOT } = require('./utils/saveUpload');
const authRoutes = require('./routes/auth');
const orderRoutes = require('./routes/orders');
const taskRoutes = require('./routes/tasks');
const userRoutes = require('./routes/users');
const dashboardRoutes = require('./routes/dashboard');
const notificationRoutes = require('./routes/notifications');
const customerRoutes = require('./routes/customer');
const adminFinanceRoutes = require('./routes/adminFinance');
const adminCommissionRoutes = require('./routes/adminCommission');
const adminSettingsRoutes = require('./routes/adminSettings');
const catalogRoutes = require('./routes/catalog');
const { getPublicPlatformInfo } = require('./controllers/adminSettingsController');
const { blockCustomerIfMaintenance } = require('./middleware/customerMaintenance');

function assertEnv() {
  const secret = String(process.env.JWT_SECRET || '');
  const weak = !secret || secret.length < 24 || secret === 'change_this_to_a_long_random_secret';
  if (process.env.NODE_ENV === 'production' && weak) {
    console.error('JWT_SECRET must be a random string of at least 24 characters.');
    process.exit(1);
  }
  if (weak) {
    console.warn('[security] Set JWT_SECRET to a long random value before going live.');
  }
  if (process.env.NODE_ENV === 'production' && !process.env.CORS_ORIGIN) {
    console.error('CORS_ORIGIN is required in production (comma-separated frontend origins).');
    process.exit(1);
  }
}

assertEnv();

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const nativeOrigins = [
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'ionic://localhost',
];
const corsOrigins = String(process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, cb) {
      if (
        !origin ||
        corsOrigins.includes('*') ||
        corsOrigins.includes(origin) ||
        nativeOrigins.includes(origin)
      ) {
        return cb(null, true);
      }
      cb(null, false);
    },
  })
);
app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(UPLOAD_ROOT, { index: false }));
app.use('/api/uploads', express.static(UPLOAD_ROOT, { index: false }));

function safeUploadDest(rel) {
  const clean = String(rel || '').replace(/\\/g, '/');
  if (!/^[a-z0-9][a-z0-9/_-]*\.(jpg|jpeg|png|webp|gif|pdf)$/i.test(clean)) return null;
  const dest = path.resolve(UPLOAD_ROOT, clean);
  const root = path.resolve(UPLOAD_ROOT);
  if (dest !== root && !dest.startsWith(root + path.sep)) return null;
  return dest;
}

// Receipts are saved on whichever site received the deposit. Fetch a missing file from the other site once.
app.use(async (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const match = req.path.match(/^\/(?:api\/)?uploads\/(.+)$/);
  if (!match) return next();
  if (req.get('x-upload-fetch') === '1') return res.status(404).end();
  const peer = String(process.env.UPLOAD_PEER_URL || '').replace(/\/$/, '');
  const dest = safeUploadDest(match[1]);
  if (!peer || !dest) return res.status(404).end();
  try {
    const remote = await fetch(`${peer}/api/uploads/${match[1]}`, {
      headers: { 'x-upload-fetch': '1' },
      signal: AbortSignal.timeout(15000),
    });
    if (!remote.ok) return res.status(404).end();
    const buf = Buffer.from(await remote.arrayBuffer());
    if (!buf.length || buf.length > 8 * 1024 * 1024) return res.status(404).end();
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
    res.set('Cache-Control', 'public, max-age=86400');
    res.type(remote.headers.get('content-type') || 'application/octet-stream');
    if (req.method === 'HEAD') return res.end();
    return res.send(buf);
  } catch {
    return res.status(404).end();
  }
});

app.get('/api/health', async (_req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', database: 'disconnected' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/users', userRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/customer', blockCustomerIfMaintenance, customerRoutes);
app.use('/api/admin/finance', adminFinanceRoutes);
app.use('/api/admin/settings', adminSettingsRoutes);
app.use('/api/admin', adminCommissionRoutes);
app.get('/api/platform/info', getPublicPlatformInfo);
app.use('/api/catalog', catalogRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({ message: 'Invalid request body' });
  }
  res.status(500).json({ message: 'Internal server error' });
});

const HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '127.0.0.1' : '0.0.0.0');
app.listen(PORT, HOST, () => {
  console.log(`TaskShop API running on http://${HOST}:${PORT}`);
});

const express = require('express');
const { authenticate, authorize, requirePermission } = require('../middleware/auth');
const {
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
  createDataBackup,
  listDataBackups,
  downloadDataBackup,
} = require('../controllers/adminSettingsController');
const { rateLimit } = require('../middleware/rateLimit');

const router = express.Router();
router.use(authenticate, authorize('admin'));

router.get('/', getAdminSettings);
router.post('/avatar', requirePermission('settings'), saveAdminAvatar);
router.post('/commissions', requirePermission('settings'), saveCommissions);
router.post('/platform-timer', requirePermission('settings'), savePlatformTimer);
router.post('/task-levels', requirePermission('settings'), saveTaskLevels);
router.post('/daily-bonus', requirePermission('settings'), saveDailyBonus);
router.post('/lucky-gift', requirePermission('settings'), saveLuckyGift);
router.post('/branding', requirePermission('settings'), saveBranding);
router.post('/policies', requirePermission('settings'), savePolicies);
router.post('/maintenance', requirePermission('settings'), saveMaintenance);
router.get('/backups', requirePermission('settings'), listDataBackups);
router.post('/backup', requirePermission('settings'), rateLimit({ windowMs: 15 * 60 * 1000, max: 20, prefix: 'backup' }), createDataBackup);
router.get('/backups/:id/download', requirePermission('settings'), downloadDataBackup);

module.exports = router;

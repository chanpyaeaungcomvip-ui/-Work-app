const express = require('express');
const {
  listNotifications,
  markRead,
  markAllRead,
  adminSendNotification,
  adminListSent,
} = require('../controllers/notificationController');
const { authenticate, authorize, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.get('/', listNotifications);
router.patch('/read-all', markAllRead);
router.get(
  '/sent',
  authorize('admin', 'staff'),
  requirePermission('notifications.send'),
  adminListSent
);
router.post(
  '/send',
  authorize('admin', 'staff'),
  requirePermission('notifications.send'),
  adminSendNotification
);
router.patch('/:id/read', markRead);

module.exports = router;

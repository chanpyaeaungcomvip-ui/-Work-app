const express = require('express');
const { authenticate, authorize, requirePermission } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const {
  getSettings,
  saveCommission,
  getRewardRules,
  saveReward,
  reports,
  auditLogs,
} = require('../controllers/adminCommissionController');
const {
  adminListThreads,
  adminGetThread,
  adminReply,
  adminDeleteMessage,
  adminDeleteThread,
} = require('../controllers/chatController');
const { subscribeAdminEvents } = require('../utils/adminEvents');

const router = express.Router();
router.use(authenticate, authorize('admin', 'staff'));

router.get('/events', subscribeAdminEvents);

router.get('/commission-settings', getSettings);
router.post('/commission-rules', authorize('admin'), requirePermission('settings'), saveCommission);
router.get('/reward-rules', getRewardRules);
router.post('/reward-rules', authorize('admin'), requirePermission('settings'), saveReward);
router.patch('/reward-rules/:id', authorize('admin'), requirePermission('settings'), (req, res) => {
  req.body.id = req.params.id;
  return saveReward(req, res);
});
router.get('/commission-reports', reports);
router.get('/audit-logs', requirePermission('logs'), auditLogs);

router.get('/chat/threads', requirePermission('chat'), adminListThreads);
router.get('/chat/threads/:id', requirePermission('chat'), adminGetThread);
router.post(
  '/chat/threads/:id/reply',
  requirePermission('chat'),
  rateLimit({ windowMs: 60 * 1000, max: 60, prefix: 'admin-chat' }),
  adminReply
);
router.delete('/chat/threads/:id/messages/:messageId', requirePermission('chat'), adminDeleteMessage);
router.delete('/chat/threads/:id', requirePermission('chat'), adminDeleteThread);

module.exports = router;

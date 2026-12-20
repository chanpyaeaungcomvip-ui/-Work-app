const express = require('express');
const { authenticate, authorize, rejectGuest } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const {
  getTodaySummary,
  startTask,
  completeTask,
  cancelActiveTask,
  listCommissions,
  listTaskHistory,
} = require('../controllers/customerTaskController');
const {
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
} = require('../controllers/walletController');
const { listActiveBanners } = require('../controllers/bannerController');
const {
  customerGetMessages,
  customerSendMessage,
} = require('../controllers/chatController');
const { customerTaskConfig } = require('../controllers/adminCommissionController');

const router = express.Router();

router.use(authenticate, authorize('customer', 'admin', 'staff'));

router.get('/chat', customerGetMessages);
router.post(
  '/chat',
  authorize('customer'),
  rateLimit({ windowMs: 60 * 1000, max: 40, prefix: 'chat' }),
  customerSendMessage
);

router.use(rejectGuest);

router.get('/dashboard', getCustomerDashboard);
router.get('/wallet', getWallet);
router.get('/transactions', listTransactions);

router.get('/tasks/today', getTodaySummary);
router.post('/tasks/start', authorize('customer'), startTask);
router.post('/tasks/:id/complete', authorize('customer'), completeTask);
router.post('/tasks/:id/cancel', authorize('customer'), cancelActiveTask);
router.get('/tasks/history', listTaskHistory);
router.get('/commissions', listCommissions);

router.get('/banks', listBankAccounts);
router.post('/banks', authorize('customer'), addBankAccount);

router.get('/deposits', listMyDeposits);
router.post(
  '/deposits',
  authorize('customer'),
  rateLimit({ windowMs: 15 * 60 * 1000, max: 8, prefix: 'deposit' }),
  createDeposit
);

router.get('/withdrawals', listMyWithdrawals);
router.post('/withdrawals', authorize('customer'), createWithdrawal);

router.get('/levels', getLevels);
router.get('/rules', getRules);
router.get('/banners', listActiveBanners);
router.get('/task-config', customerTaskConfig);

module.exports = router;

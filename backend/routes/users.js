const express = require('express');
const {
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  getStaffOptions,
  listCatalogProducts,
  listUserInjections,
  injectLuckyGift,
  updateLuckyGift,
  cancelLuckyGift,
  getUserBank,
  upsertUserBank,
  adjustUserBalance,
  resetLoginPassword,
  resetTxnPassword,
  adjustUserTasks,
  setUserLevel,
} = require('../controllers/userController');
const { authenticate, authorize, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.get('/staff-options', authorize('admin', 'staff'), getStaffOptions);
router.get('/catalog-products', authorize('admin', 'staff'), requirePermission('users.gift'), listCatalogProducts);
router.get('/', authorize('admin', 'staff'), getUsers);
router.post('/', authorize('admin', 'staff'), createUser);
router.put('/:id', authorize('admin', 'staff'), updateUser);
router.delete('/:id', authorize('admin', 'staff'), deleteUser);
router.get('/:id/injections', authorize('admin', 'staff'), requirePermission('users.gift'), listUserInjections);
router.post('/:id/inject-gift', authorize('admin', 'staff'), requirePermission('users.gift'), injectLuckyGift);
router.delete('/:id/inject-gift', authorize('admin', 'staff'), requirePermission('users.gift'), cancelLuckyGift);
router.get('/:id/bank', authorize('admin', 'staff'), requirePermission('users.bank'), getUserBank);
router.put('/:id/bank', authorize('admin', 'staff'), requirePermission('users.bank'), upsertUserBank);
router.post('/:id/adjust-balance', authorize('admin', 'staff'), requirePermission('users.balance'), adjustUserBalance);
router.post('/:id/reset-login-password', authorize('admin', 'staff'), resetLoginPassword);
router.post('/:id/reset-txn-password', authorize('admin', 'staff'), requirePermission('users.password'), resetTxnPassword);
router.post('/:id/adjust-tasks', authorize('admin', 'staff'), requirePermission('users.tasks'), adjustUserTasks);
router.post('/:id/set-level', authorize('admin', 'staff'), requirePermission('users.level'), setUserLevel);

module.exports = router;

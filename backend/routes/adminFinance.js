const express = require('express');
const { authenticate, authorize, requirePermission } = require('../middleware/auth');
const {
  adminListDeposits,
  adminReviewDeposit,
  adminListWithdrawals,
  adminReviewWithdrawal,
  adminListBanks,
  adminReviewBank,
  adminGetLevels,
  adminPatchLevel,
  adminPostLevel,
} = require('../controllers/walletController');
const {
  adminListBanners,
  adminCreateBanner,
  adminUpdateBanner,
  adminDeleteBanner,
} = require('../controllers/bannerController');

const router = express.Router();

router.use(authenticate, authorize('admin', 'staff'));

router.get('/deposits', requirePermission('deposits.view'), adminListDeposits);
router.patch('/deposits/:id', requirePermission('deposits.review'), adminReviewDeposit);
router.get('/withdrawals', requirePermission('withdrawals.view'), adminListWithdrawals);
router.patch('/withdrawals/:id', requirePermission('withdrawals.review'), adminReviewWithdrawal);
router.get('/banks', requirePermission('users.bank'), adminListBanks);
router.patch('/banks/:id', requirePermission('users.bank'), adminReviewBank);

router.get('/banners', adminListBanners);
router.post('/banners', authorize('admin'), requirePermission('banners'), adminCreateBanner);
router.put('/banners/:id', authorize('admin'), requirePermission('banners'), adminUpdateBanner);
router.delete('/banners/:id', authorize('admin'), requirePermission('banners'), adminDeleteBanner);

router.get('/levels', adminGetLevels);
router.post('/levels', authorize('admin'), requirePermission('levels'), adminPostLevel);
router.patch('/levels/:id', authorize('admin'), requirePermission('levels'), adminPatchLevel);

module.exports = router;

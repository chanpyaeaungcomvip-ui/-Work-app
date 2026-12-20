const express = require('express');
const {
  getOrders,
  getOrderById,
  createOrder,
  updateOrder,
  updateOrderStatus,
  deleteOrder,
  getOrderHistory,
} = require('../controllers/orderController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.get('/history/activity', authorize('admin', 'staff'), getOrderHistory);
router.get('/', getOrders);
router.get('/:id', getOrderById);
router.post('/', authorize('admin', 'staff', 'customer'), createOrder);
router.put('/:id', authorize('admin', 'staff', 'customer'), updateOrder);
router.patch('/:id/status', authorize('admin', 'staff', 'customer'), updateOrderStatus);
router.delete('/:id', authorize('admin', 'staff'), deleteOrder);

module.exports = router;

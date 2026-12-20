const express = require('express');
const {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
} = require('../controllers/taskController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.get('/', getTasks);
router.get('/:id', getTaskById);
router.post('/', authorize('admin', 'staff'), createTask);
router.put('/:id', authorize('admin', 'staff'), updateTask);
router.delete('/:id', authorize('admin', 'staff'), deleteTask);

module.exports = router;

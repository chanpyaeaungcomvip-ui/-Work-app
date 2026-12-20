const db = require('../config/database');
const { createNotification } = require('../utils/notify');
const { allow, pushLike, TASK_STATUSES, PRIORITIES } = require('../utils/sqlSafe');

async function logStatusChange(entityType, entityId, oldStatus, newStatus, userId, note) {
  await db.query(
    `INSERT INTO status_history (entity_type, entity_id, old_status, new_status, changed_by, note)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [entityType, entityId, oldStatus, newStatus, userId, note || null]
  );
}

async function syncOrderFromTasks(orderId, userId) {
  if (!orderId) return;
  const orderRes = await db.query('SELECT * FROM orders WHERE id = $1', [orderId]);
  if (!orderRes.rows.length) return;
  const order = orderRes.rows[0];
  if (['cancelled', 'pending'].includes(order.status)) return;

  const tasks = await db.query('SELECT status FROM tasks WHERE order_id = $1', [orderId]);
  if (!tasks.rows.length) return;

  const allCompleted = tasks.rows.every((t) => t.status === 'completed');
  const anyStarted = tasks.rows.some((t) => t.status === 'in_progress' || t.status === 'completed');

  let next = order.status;
  if (allCompleted) next = 'completed';
  else if (anyStarted) next = 'in_progress';
  else if (order.status === 'approved') next = 'approved';

  if (next !== order.status) {
    await db.query(`UPDATE orders SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [
      next,
      orderId,
    ]);
    await db.query(
      `INSERT INTO order_status_history (order_id, old_status, new_status, changed_by, note)
       VALUES ($1, $2, $3, $4, $5)`,
      [orderId, order.status, next, userId, 'Synced from task progress']
    );
    // Skip routine progress pings — customers already see task completion on Order Task.
  }
}

async function getTasks(req, res) {
  try {
    const { search = '', status = '', priority = '', page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const params = [];
    const conditions = [];

    pushLike(conditions, params, ['t.title', 'o.order_code'], search);
    const safeStatus = allow(status, TASK_STATUSES);
    if (safeStatus) {
      params.push(safeStatus);
      conditions.push(`t.status = $${params.length}`);
    }
    const safePriority = allow(priority, PRIORITIES);
    if (safePriority) {
      params.push(safePriority);
      conditions.push(`t.priority = $${params.length}`);
    }
    if (req.user.role === 'staff') {
      params.push(req.user.id);
      conditions.push(`t.assigned_to = $${params.length}`);
    }
    if (req.user.role === 'customer') {
      params.push(req.user.id);
      conditions.push(`o.customer_id = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await db.query(
      `SELECT COUNT(*) FROM tasks t LEFT JOIN orders o ON o.id = t.order_id ${where}`,
      params
    );
    const total = Number(countResult.rows[0].count);

    params.push(Number(limit), offset);
    const result = await db.query(
      `SELECT t.*, o.order_code, o.customer_name, a.name AS assigned_name
       FROM tasks t
       LEFT JOIN orders o ON o.id = t.order_id
       LEFT JOIN users a ON a.id = t.assigned_to
       ${where}
       ORDER BY
         CASE t.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
         t.due_date NULLS LAST,
         t.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      data: result.rows,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit) || 1) },
    });
  } catch (err) {
    console.error('Get tasks error:', err);
    res.status(500).json({ message: 'Failed to fetch tasks' });
  }
}

async function getTaskById(req, res) {
  try {
    const result = await db.query(
      `SELECT t.*, o.order_code, o.customer_name, o.customer_id, a.name AS assigned_name
       FROM tasks t
       LEFT JOIN orders o ON o.id = t.order_id
       LEFT JOIN users a ON a.id = t.assigned_to
       WHERE t.id = $1`,
      [req.params.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const task = result.rows[0];
    if (req.user.role === 'customer' && task.customer_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const history = await db.query(
      `SELECT h.*, u.name AS changed_by_name
       FROM status_history h
       LEFT JOIN users u ON u.id = h.changed_by
       WHERE h.entity_type = 'task' AND h.entity_id = $1
       ORDER BY h.created_at DESC`,
      [req.params.id]
    );

    res.json({ ...task, history: history.rows });
  } catch (err) {
    console.error('Get task error:', err);
    res.status(500).json({ message: 'Failed to fetch task' });
  }
}

async function createTask(req, res) {
  try {
    const {
      order_id,
      title,
      description,
      assigned_to,
      priority = 'medium',
      status = 'pending',
      due_date,
    } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Task title is required' });
    }

    let order = null;
    if (order_id) {
      const orderRes = await db.query('SELECT * FROM orders WHERE id = $1', [order_id]);
      if (!orderRes.rows.length) {
        return res.status(400).json({ message: 'Order not found' });
      }
      order = orderRes.rows[0];
      if (!['approved', 'in_progress'].includes(order.status)) {
        return res.status(400).json({ message: 'Tasks can only be created for approved or in-progress orders' });
      }
    }

    const result = await db.query(
      `INSERT INTO tasks
        (order_id, title, description, assigned_to, priority, status, due_date, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [
        order_id || null,
        title.trim(),
        description || null,
        assigned_to || null,
        priority,
        status,
        due_date || null,
        req.user.id,
      ]
    );

    const task = result.rows[0];
    await logStatusChange('task', task.id, null, task.status, req.user.id, 'Task created');

    if (assigned_to) {
      await createNotification({
        userId: assigned_to,
        title: 'New task assigned',
        message: task.title,
        type: 'task',
        relatedType: 'task',
        relatedId: task.id,
      });
    }
    if (order?.customer_id) {
      await createNotification({
        userId: order.customer_id,
        title: 'Task created for your order',
        message: `${order.order_code}: ${task.title}`,
        type: 'task',
        relatedType: 'order',
        relatedId: order.id,
      });
    }

    res.status(201).json(task);
  } catch (err) {
    console.error('Create task error:', err);
    res.status(500).json({ message: 'Failed to create task' });
  }
}

async function updateTask(req, res) {
  try {
    const existing = await db.query('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (!existing.rows.length) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const current = existing.rows[0];
    const {
      title = current.title,
      description = current.description,
      assigned_to = current.assigned_to,
      priority = current.priority,
      status = current.status,
      due_date = current.due_date,
      order_id = current.order_id,
    } = req.body;

    const result = await db.query(
      `UPDATE tasks SET
        title = $1, description = $2, assigned_to = $3, priority = $4,
        status = $5, due_date = $6, order_id = $7, updated_at = CURRENT_TIMESTAMP
       WHERE id = $8
       RETURNING *`,
      [title, description, assigned_to, priority, status, due_date, order_id, req.params.id]
    );

    const task = result.rows[0];

    if (status !== current.status) {
      await logStatusChange('task', current.id, current.status, status, req.user.id, 'Task status updated');
      await syncOrderFromTasks(task.order_id, req.user.id);
    }

    if (assigned_to && assigned_to !== current.assigned_to) {
      await createNotification({
        userId: assigned_to,
        title: 'Task assigned to you',
        message: task.title,
        type: 'task',
        relatedType: 'task',
        relatedId: task.id,
      });
    }

    res.json(task);
  } catch (err) {
    console.error('Update task error:', err);
    res.status(500).json({ message: 'Failed to update task' });
  }
}

async function deleteTask(req, res) {
  try {
    const result = await db.query('DELETE FROM tasks WHERE id = $1 RETURNING id', [req.params.id]);
    if (!result.rows.length) {
      return res.status(404).json({ message: 'Task not found' });
    }
    res.json({ message: 'Task deleted' });
  } catch (err) {
    console.error('Delete task error:', err);
    res.status(500).json({ message: 'Failed to delete task' });
  }
}

module.exports = { getTasks, getTaskById, createTask, updateTask, deleteTask };

const db = require('../config/database');
const { createNotification, notifyAdmins } = require('../utils/notify');
const { allow, toInt, pushLike, ORDER_STATUSES } = require('../utils/sqlSafe');

function generateOrderCode() {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.floor(Math.random() * 900 + 100);
  return `ORD-${stamp}-${rand}`;
}

async function logOrderStatus(client, orderId, oldStatus, newStatus, userId, note) {
  await client.query(
    `INSERT INTO order_status_history (order_id, old_status, new_status, changed_by, note)
     VALUES ($1, $2, $3, $4, $5)`,
    [orderId, oldStatus, newStatus, userId, note || null]
  );
  await client.query(
    `INSERT INTO status_history (entity_type, entity_id, old_status, new_status, changed_by, note)
     VALUES ('order', $1, $2, $3, $4, $5)`,
    [orderId, oldStatus, newStatus, userId, note || null]
  );
}

function assertOrderAccess(user, order) {
  if (user.role === 'customer' && order.customer_id !== user.id) {
    return false;
  }
  return true;
}

async function getOrders(req, res) {
  try {
    const { search = '', status = '', page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const params = [];
    const conditions = [];

    pushLike(conditions, params, ['o.order_code', 'o.title', 'o.customer_name', 'o.product_name'], search);

    const safeStatus = allow(status, ORDER_STATUSES);
    if (safeStatus) {
      params.push(safeStatus);
      conditions.push(`o.status = $${params.length}`);
    }

    if (req.user.role === 'customer') {
      params.push(req.user.id);
      conditions.push(`o.customer_id = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await db.query(`SELECT COUNT(*) FROM orders o ${where}`, params);
    const total = Number(countResult.rows[0].count);

    params.push(Number(limit), offset);
    const result = await db.query(
      `SELECT o.*, u.name AS created_by_name
       FROM orders o
       LEFT JOIN users u ON u.id = o.created_by
       ${where}
       ORDER BY o.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      data: result.rows,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit) || 1) },
    });
  } catch (err) {
    console.error('Get orders error:', err);
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
}

async function getOrderById(req, res) {
  try {
    const result = await db.query(
      `SELECT o.*, u.name AS created_by_name
       FROM orders o
       LEFT JOIN users u ON u.id = o.created_by
       WHERE o.id = $1`,
      [toInt(req.params.id)]
    );

    if (!result.rows.length) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = result.rows[0];
    if (!assertOrderAccess(req.user, order)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const tasks = await db.query(
      `SELECT t.*, a.name AS assigned_name
       FROM tasks t
       LEFT JOIN users a ON a.id = t.assigned_to
       WHERE t.order_id = $1
       ORDER BY t.created_at DESC`,
      [order.id]
    );

    const history = await db.query(
      `SELECT h.*, u.name AS changed_by_name
       FROM order_status_history h
       LEFT JOIN users u ON u.id = h.changed_by
       WHERE h.order_id = $1
       ORDER BY h.created_at DESC`,
      [order.id]
    );

    res.json({ ...order, tasks: tasks.rows, history: history.rows });
  } catch (err) {
    console.error('Get order error:', err);
    res.status(500).json({ message: 'Failed to fetch order' });
  }
}

async function createOrder(req, res) {
  const client = await db.pool.connect();
  try {
    const {
      title,
      description,
      customer_name,
      customer_phone,
      customer_email,
      product_name,
      quantity = 1,
      amount = 0,
      notes,
    } = req.body;

    const orderTitle = (title || product_name || '').trim();
    if (!orderTitle) {
      return res.status(400).json({ message: 'Order title is required' });
    }

    const qty = Number(quantity);
    const amt = Number(amount);
    if (!Number.isFinite(qty) || qty < 1) {
      return res.status(400).json({ message: 'Quantity must be at least 1' });
    }
    if (!Number.isFinite(amt) || amt < 0) {
      return res.status(400).json({ message: 'Amount must be 0 or greater' });
    }

    const name =
      req.user.role === 'customer'
        ? req.user.name || customer_name
        : customer_name;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Customer name is required' });
    }

    await client.query('BEGIN');
    const orderCode = generateOrderCode();
    const result = await client.query(
      `INSERT INTO orders
        (order_code, customer_id, customer_name, customer_phone, customer_email,
         title, description, product_name, quantity, amount, notes, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'pending',$12)
       RETURNING *`,
      [
        orderCode,
        req.user.role === 'customer' ? req.user.id : req.body.customer_id || null,
        String(name).trim(),
        customer_phone || null,
        customer_email || (req.user.role === 'customer' ? req.user.email : null),
        orderTitle,
        description || notes || null,
        product_name || orderTitle,
        qty,
        amt,
        notes || description || null,
        req.user.id,
      ]
    );

    const order = result.rows[0];
    await logOrderStatus(client, order.id, null, 'pending', req.user.id, 'Order created');

    await notifyAdmins({
      title: 'New order received',
      message: `${order.order_code}: ${order.title}`,
      type: 'order',
      relatedType: 'order',
      relatedId: order.id,
      client,
    });

    await client.query('COMMIT');
    res.status(201).json(order);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Create order error:', err);
    res.status(500).json({ message: 'Failed to create order' });
  } finally {
    client.release();
  }
}

async function updateOrder(req, res) {
  const client = await db.pool.connect();
  try {
    const existing = await client.query('SELECT * FROM orders WHERE id = $1', [toInt(req.params.id)]);
    if (!existing.rows.length) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const current = existing.rows[0];
    if (!assertOrderAccess(req.user, current)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Customers may only edit their own pending orders (not status to approved etc.)
    if (req.user.role === 'customer') {
      if (current.status !== 'pending') {
        return res.status(400).json({ message: 'Only pending orders can be edited' });
      }
    }

    const title = req.body.title ?? current.title ?? current.product_name;
    const description = req.body.description ?? current.description;
    const customer_name = req.body.customer_name ?? current.customer_name;
    const customer_phone = req.body.customer_phone ?? current.customer_phone;
    const customer_email = req.body.customer_email ?? current.customer_email;
    const product_name = req.body.product_name ?? current.product_name ?? title;
    const quantity = req.body.quantity ?? current.quantity;
    const amount = req.body.amount ?? current.amount;
    const notes = req.body.notes ?? current.notes;

    let status = current.status;
    if (req.body.status && req.body.status !== current.status) {
      if (req.user.role === 'customer') {
        return res.status(403).json({ message: 'Customers cannot change order status directly. Use cancel.' });
      }
      if (!ORDER_STATUSES.includes(req.body.status)) {
        return res.status(400).json({ message: 'Invalid status' });
      }
      status = req.body.status;
    }

    await client.query('BEGIN');
    const result = await client.query(
      `UPDATE orders SET
        title = $1, description = $2, customer_name = $3, customer_phone = $4, customer_email = $5,
        product_name = $6, quantity = $7, amount = $8, notes = $9, status = $10,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $11
       RETURNING *`,
      [
        title,
        description,
        customer_name,
        customer_phone,
        customer_email,
        product_name,
        quantity,
        amount,
        notes,
        status,
        toInt(req.params.id),
      ]
    );

    if (status !== current.status) {
      await logOrderStatus(client, current.id, current.status, status, req.user.id, 'Order updated');
      if (current.customer_id) {
        await createNotification({
          userId: current.customer_id,
          title: 'Order status updated',
          message: `${current.order_code} is now ${status}`,
          type: 'order',
          relatedType: 'order',
          relatedId: current.id,
          client,
        });
      }
    }

    await client.query('COMMIT');
    res.json(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Update order error:', err);
    res.status(500).json({ message: 'Failed to update order' });
  } finally {
    client.release();
  }
}

async function updateOrderStatus(req, res) {
  const client = await db.pool.connect();
  try {
    const { status, note } = req.body;
    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const existing = await client.query('SELECT * FROM orders WHERE id = $1', [toInt(req.params.id)]);
    if (!existing.rows.length) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const current = existing.rows[0];
    const isAdminLike = req.user.role === 'admin' || req.user.role === 'staff';

    if (req.user.role === 'customer') {
      if (current.customer_id !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }
      if (status !== 'cancelled' || current.status !== 'pending') {
        return res.status(400).json({ message: 'Customers can only cancel pending orders' });
      }
    } else if (!isAdminLike) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Admin approve/cancel rules
    if (isAdminLike) {
      if (status === 'approved' && current.status !== 'pending') {
        return res.status(400).json({ message: 'Only pending orders can be approved' });
      }
      if (status === 'cancelled' && !['pending', 'approved'].includes(current.status)) {
        return res.status(400).json({ message: 'Only pending/approved orders can be cancelled' });
      }
    }

    await client.query('BEGIN');
    const result = await client.query(
      `UPDATE orders SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
      [status, current.id]
    );

    await logOrderStatus(client, current.id, current.status, status, req.user.id, note || `Status → ${status}`);

    if (current.customer_id) {
      await createNotification({
        userId: current.customer_id,
        title: 'Order status updated',
        message: `${current.order_code} is now ${status}`,
        type: 'order',
        relatedType: 'order',
        relatedId: current.id,
        client,
      });
    }

    if (status === 'cancelled' && req.user.role === 'customer') {
      await notifyAdmins({
        title: 'Order cancelled by customer',
        message: `${current.order_code} was cancelled`,
        type: 'order',
        relatedType: 'order',
        relatedId: current.id,
        client,
      });
    }

    await client.query('COMMIT');
    res.json(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Update order status error:', err);
    res.status(500).json({ message: 'Failed to update order status' });
  } finally {
    client.release();
  }
}

async function deleteOrder(req, res) {
  try {
    if (!(req.user.role === 'admin' || req.user.role === 'staff')) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const result = await db.query('DELETE FROM orders WHERE id = $1 RETURNING id', [toInt(req.params.id)]);
    if (!result.rows.length) {
      return res.status(404).json({ message: 'Order not found' });
    }
    res.json({ message: 'Order deleted' });
  } catch (err) {
    console.error('Delete order error:', err);
    res.status(500).json({ message: 'Failed to delete order' });
  }
}

async function getOrderHistory(req, res) {
  try {
    if (!(req.user.role === 'admin' || req.user.role === 'staff')) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const result = await db.query(
      `SELECT h.*, o.order_code, o.title, u.name AS changed_by_name
       FROM order_status_history h
       LEFT JOIN orders o ON o.id = h.order_id
       LEFT JOIN users u ON u.id = h.changed_by
       ORDER BY h.created_at DESC
       LIMIT 100`
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error('Order history error:', err);
    res.status(500).json({ message: 'Failed to fetch history' });
  }
}

module.exports = {
  getOrders,
  getOrderById,
  createOrder,
  updateOrder,
  updateOrderStatus,
  deleteOrder,
  getOrderHistory,
};

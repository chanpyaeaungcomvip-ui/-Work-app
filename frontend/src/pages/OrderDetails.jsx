import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ordersApi, tasksApi, usersApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import Modal from '../components/Modal';

export default function OrderDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [taskOpen, setTaskOpen] = useState(false);
  const [staff, setStaff] = useState([]);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    assigned_to: '',
    priority: 'medium',
    due_date: '',
  });

  const canManage = user?.role === 'admin' || user?.role === 'staff';
  const isCustomer = user?.role === 'customer';

  async function load() {
    const res = await ordersApi.get(id);
    setOrder(res.data);
  }

  useEffect(() => {
    load().catch((err) => {
      setError(err.response?.data?.message || 'Failed to load order');
      if (err.response?.status === 403 || err.response?.status === 404) {
        setTimeout(() => navigate('/orders'), 1500);
      }
    });
  }, [id]);

  useEffect(() => {
    if (!canManage) return;
    usersApi.staffOptions().then((res) => setStaff(res.data.data)).catch(() => {});
  }, [canManage]);

  async function handleStatus(status) {
    try {
      await ordersApi.updateStatus(id, { status });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Status update failed');
    }
  }

  async function createTask(e) {
    e.preventDefault();
    try {
      await tasksApi.create({
        ...taskForm,
        order_id: Number(id),
        assigned_to: taskForm.assigned_to || null,
        due_date: taskForm.due_date || null,
      });
      setTaskOpen(false);
      setTaskForm({ title: '', description: '', assigned_to: '', priority: 'medium', due_date: '' });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create task');
    }
  }

  if (error && !order) {
    return <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-[#9b1c1c]">{error}</div>;
  }

  if (!order) return <div className="text-[#0f1c1a]/55">Loading order...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/orders" className="text-sm text-[#1f6f5b]">
            ← Back to orders
          </Link>
          <h1 className="mt-2 font-display text-3xl font-bold">{order.order_code}</h1>
          <p className="mt-1 text-[#0f1c1a]/60">{order.title || order.product_name}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="glass-panel space-y-4 rounded-2xl p-5">
          <h2 className="font-display text-xl font-bold">Order Details</h2>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[#0f1c1a]/45">Customer</dt>
              <dd className="font-semibold">{order.customer_name}</dd>
            </div>
            <div>
              <dt className="text-[#0f1c1a]/45">Phone</dt>
              <dd className="font-semibold">{order.customer_phone || '—'}</dd>
            </div>
            <div>
              <dt className="text-[#0f1c1a]/45">Quantity</dt>
              <dd className="font-semibold">{order.quantity}</dd>
            </div>
            <div>
              <dt className="text-[#0f1c1a]/45">Amount</dt>
              <dd className="font-semibold">{Number(order.amount).toLocaleString()}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[#0f1c1a]/45">Description</dt>
              <dd className="mt-1">{order.description || order.notes || '—'}</dd>
            </div>
            <div>
              <dt className="text-[#0f1c1a]/45">Created</dt>
              <dd>{new Date(order.created_at).toLocaleString()}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-2 pt-2">
            {canManage && order.status === 'pending' && (
              <>
                <button
                  type="button"
                  onClick={() => handleStatus('approved')}
                  className="rounded-xl bg-[#1f6f5b] px-4 py-2 text-sm font-semibold text-white"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => handleStatus('cancelled')}
                  className="rounded-xl bg-[#fde8e8] px-4 py-2 text-sm font-semibold text-[#9b1c1c]"
                >
                  Cancel
                </button>
              </>
            )}
            {canManage && ['approved', 'in_progress'].includes(order.status) && (
              <button
                type="button"
                onClick={() => setTaskOpen(true)}
                className="rounded-xl bg-[#0f1c1a] px-4 py-2 text-sm font-semibold text-white"
              >
                Create & Assign Task
              </button>
            )}
            {isCustomer && order.status === 'pending' && (
              <button
                type="button"
                onClick={() => handleStatus('cancelled')}
                className="rounded-xl bg-[#fde8e8] px-4 py-2 text-sm font-semibold text-[#9b1c1c]"
              >
                Cancel Order
              </button>
            )}
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-5">
          <h2 className="font-display text-xl font-bold">Status History</h2>
          <div className="mt-4 space-y-3">
            {(order.history || []).length === 0 && <p className="text-sm text-[#0f1c1a]/45">No history yet</p>}
            {(order.history || []).map((h) => (
              <div key={h.id} className="rounded-xl bg-white/70 px-3 py-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={h.new_status} />
                  <span className="text-xs text-[#0f1c1a]/45">{new Date(h.created_at).toLocaleString()}</span>
                </div>
                <p className="mt-2 text-[#0f1c1a]/65">
                  {h.old_status ? `${h.old_status} → ${h.new_status}` : `Created as ${h.new_status}`}
                </p>
                <p className="text-xs text-[#0f1c1a]/45">{h.changed_by_name || 'System'} · {h.note || ''}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="glass-panel rounded-2xl p-5">
        <h2 className="font-display text-xl font-bold">Related Tasks</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-[#0f1c1a]/55">
              <tr>
                <th className="py-2 font-medium">Task</th>
                <th className="py-2 font-medium">Assigned</th>
                <th className="py-2 font-medium">Priority</th>
                <th className="py-2 font-medium">Due</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {(order.tasks || []).map((task) => (
                <tr key={task.id} className="border-t border-[#0f1c1a]/6">
                  <td className="py-3 font-semibold">{task.title}</td>
                  <td className="py-3">{task.assigned_name || 'Unassigned'}</td>
                  <td className="py-3">
                    <PriorityBadge priority={task.priority} />
                  </td>
                  <td className="py-3">{task.due_date ? String(task.due_date).slice(0, 10) : '—'}</td>
                  <td className="py-3">
                    <StatusBadge status={task.status} />
                  </td>
                </tr>
              ))}
              {(order.tasks || []).length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-[#0f1c1a]/45">
                    No tasks for this order yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={taskOpen} title="Create & Assign Task" onClose={() => setTaskOpen(false)} wide>
        <form onSubmit={createTask} className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Title</span>
            <input
              required
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none"
            />
          </label>
          <label className="space-y-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Description</span>
            <textarea
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
              rows={3}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Assign to</span>
            <select
              value={taskForm.assigned_to}
              onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none"
            >
              <option value="">Unassigned</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.role})
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Priority</span>
            <select
              value={taskForm.priority}
              onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Due date</span>
            <input
              type="date"
              value={taskForm.due_date}
              onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none"
            />
          </label>
          <div className="sm:col-span-2 flex justify-end gap-3">
            <button type="button" onClick={() => setTaskOpen(false)} className="rounded-xl px-4 py-2.5 text-sm hover:bg-[#f3f0ea]">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#1f6f5b] px-4 py-2.5 text-sm font-semibold text-white">
              Create Task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

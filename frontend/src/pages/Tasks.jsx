import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import { tasksApi, ordersApi, usersApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import Modal from '../components/Modal';

const emptyForm = {
  title: '',
  description: '',
  order_id: '',
  assigned_to: '',
  priority: 'medium',
  status: 'pending',
  due_date: '',
};

export default function Tasks() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [staff, setStaff] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const canManage = user?.role === 'admin' || user?.role === 'staff';

  async function load() {
    const res = await tasksApi.list({ search, status, priority });
    setTasks(res.data.data);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load tasks'));
  }, [search, status, priority]);

  useEffect(() => {
    if (!canManage) return;
    Promise.all([ordersApi.list({ limit: 100 }), usersApi.staffOptions()])
      .then(([orderRes, staffRes]) => {
        setOrders(orderRes.data.data);
        setStaff(staffRes.data.data);
      })
      .catch(() => {});
  }, [canManage]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function openEdit(task) {
    setEditing(task);
    setForm({
      title: task.title || '',
      description: task.description || '',
      order_id: task.order_id || '',
      assigned_to: task.assigned_to || '',
      priority: task.priority || 'medium',
      status: task.status || 'pending',
      due_date: task.due_date ? String(task.due_date).slice(0, 10) : '',
    });
    setOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const payload = {
      ...form,
      order_id: form.order_id || null,
      assigned_to: form.assigned_to || null,
      due_date: form.due_date || null,
    };
    try {
      if (editing) await tasksApi.update(editing.id, payload);
      else await tasksApi.create(payload);
      setOpen(false);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this task?')) return;
    await tasksApi.remove(id);
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Tasks</h1>
          <p className="mt-1 text-sm text-[#0f1c1a]/55">Assign work, set priority and due dates</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1f6f5b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#155445]"
          >
            <Plus size={16} /> New Task
          </button>
        )}
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#0f1c1a]/40" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search task or order..."
            className="w-full rounded-xl border border-[#0f1c1a]/12 bg-white/80 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#1f6f5b]"
          />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-[#0f1c1a]/12 bg-white/80 px-3 py-2.5 text-sm">
          <option value="">All status</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>
        <select value={priority} onChange={(e) => setPriority(e.target.value)} className="rounded-xl border border-[#0f1c1a]/12 bg-white/80 px-3 py-2.5 text-sm">
          <option value="">All priority</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>

      <div className="glass-panel overflow-x-auto rounded-2xl">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[#0f1c1a]/8 text-[#0f1c1a]/55">
            <tr>
              <th className="px-4 py-3 font-medium">Task</th>
              <th className="px-4 py-3 font-medium">Order</th>
              <th className="px-4 py-3 font-medium">Assigned</th>
              <th className="px-4 py-3 font-medium">Priority</th>
              <th className="px-4 py-3 font-medium">Due</th>
              <th className="px-4 py-3 font-medium">Status</th>
              {canManage && <th className="px-4 py-3 font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id} className="border-b border-[#0f1c1a]/5 last:border-0">
                <td className="px-4 py-3">
                  <p className="font-semibold">{task.title}</p>
                  {task.description && <p className="text-xs text-[#0f1c1a]/45 line-clamp-1">{task.description}</p>}
                </td>
                <td className="px-4 py-3">{task.order_code || '—'}</td>
                <td className="px-4 py-3">{task.assigned_name || 'Unassigned'}</td>
                <td className="px-4 py-3">
                  <PriorityBadge priority={task.priority} />
                </td>
                <td className="px-4 py-3">{task.due_date ? String(task.due_date).slice(0, 10) : '—'}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={task.status} />
                </td>
                {canManage && (
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button type="button" onClick={() => openEdit(task)} className="rounded-lg p-2 hover:bg-[#f3f0ea]">
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(task.id)}
                        className="rounded-lg p-2 text-[#9b1c1c] hover:bg-[#fde8e8]"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {tasks.length === 0 && (
              <tr>
                <td colSpan={canManage ? 7 : 6} className="px-4 py-8 text-center text-[#0f1c1a]/45">
                  No tasks found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={open} title={editing ? 'Edit Task' : 'New Task'} onClose={() => setOpen(false)} wide>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Title</span>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
            />
          </label>

          <label className="space-y-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Description</span>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
            />
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Related Order</span>
            <select
              value={form.order_id}
              onChange={(e) => setForm({ ...form, order_id: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none"
            >
              <option value="">No order</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.order_code} — {o.customer_name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Assign to</span>
            <select
              value={form.assigned_to}
              onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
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
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Status</span>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none"
            >
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </label>

          <label className="space-y-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Due date</span>
            <input
              type="date"
              value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
            />
          </label>

          <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-xl px-4 py-2.5 text-sm hover:bg-[#f3f0ea]">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#1f6f5b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#155445]">
              Save Task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

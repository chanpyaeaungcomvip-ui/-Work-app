import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye } from 'lucide-react';
import { ordersApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

const emptyForm = {
  title: '',
  description: '',
  customer_name: '',
  customer_phone: '',
  product_name: '',
  quantity: 1,
  amount: 0,
};

export default function Orders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const isCustomer = user?.role === 'customer';
  const canManage = user?.role === 'admin' || user?.role === 'staff';

  async function load() {
    const res = await ordersApi.list({ search, status });
    setOrders(res.data.data);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load orders'));
  }, [search, status]);

  function openCreate() {
    setForm({
      ...emptyForm,
      customer_name: isCustomer ? user.name : '',
    });
    setOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await ordersApi.create({
        ...form,
        product_name: form.product_name || form.title,
      });
      setOpen(false);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    }
  }

  async function handleStatus(id, nextStatus) {
    try {
      await ordersApi.updateStatus(id, { status: nextStatus });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Status update failed');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">{isCustomer ? 'My Orders' : 'All Orders'}</h1>
          <p className="mt-1 text-sm text-[#0f1c1a]/55">
            {isCustomer ? 'Create orders and track approval status' : 'Review, approve, cancel and manage orders'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1f6f5b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#155445]"
        >
          <Plus size={16} /> {isCustomer ? 'Place Order' : 'New Order'}
        </button>
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#0f1c1a]/40" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order code, title, customer..."
            className="w-full rounded-xl border border-[#0f1c1a]/12 bg-white/80 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#1f6f5b]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-[#0f1c1a]/12 bg-white/80 px-3 py-2.5 text-sm outline-none"
        >
          <option value="">All status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="glass-panel overflow-x-auto rounded-2xl">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[#0f1c1a]/8 text-[#0f1c1a]/55">
            <tr>
              <th className="px-4 py-3 font-medium">Order</th>
              <th className="px-4 py-3 font-medium">Title</th>
              {!isCustomer && <th className="px-4 py-3 font-medium">Customer</th>}
              <th className="px-4 py-3 font-medium">Amount</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="border-b border-[#0f1c1a]/5 last:border-0">
                <td className="px-4 py-3 font-semibold">{order.order_code}</td>
                <td className="px-4 py-3">{order.title || order.product_name}</td>
                {!isCustomer && <td className="px-4 py-3">{order.customer_name}</td>}
                <td className="px-4 py-3">{Number(order.amount).toLocaleString()}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={order.status} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/orders/${order.id}`} className="rounded-lg p-2 hover:bg-[#f3f0ea]" title="Details">
                      <Eye size={15} />
                    </Link>
                    {canManage && order.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStatus(order.id, 'approved')}
                          className="rounded-lg bg-[#e8f5ef] px-2.5 py-1 text-xs font-semibold text-[#155445]"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatus(order.id, 'cancelled')}
                          className="rounded-lg bg-[#fde8e8] px-2.5 py-1 text-xs font-semibold text-[#9b1c1c]"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {isCustomer && order.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleStatus(order.id, 'cancelled')}
                        className="rounded-lg bg-[#fde8e8] px-2.5 py-1 text-xs font-semibold text-[#9b1c1c]"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={isCustomer ? 5 : 6} className="px-4 py-8 text-center text-[#0f1c1a]/45">
                  No orders found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={open} title={isCustomer ? 'Place New Order' : 'Create Order'} onClose={() => setOpen(false)} wide>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Order title</span>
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
          {!isCustomer && (
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">Customer name</span>
              <input
                required
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
              />
            </label>
          )}
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Phone</span>
            <input
              value={form.customer_phone}
              onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Quantity</span>
            <input
              type="number"
              min={1}
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Amount</span>
            <input
              type="number"
              min={0}
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-[#f7f5f1] px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
            />
          </label>
          <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-xl px-4 py-2.5 text-sm hover:bg-[#f3f0ea]">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#1f6f5b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#155445]">
              Submit Order
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';
import { useI18n } from '../context/I18nContext';

function displayEmail(email) {
  if (!email) return '';
  if (/@(users|guest)\.taskshop\.local$/i.test(email)) return '';
  return email;
}

export default function Profile() {
  const { user, setSession } = useAuth();
  const { t } = useI18n();
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    email: displayEmail(user?.email),
    currentPassword: '',
    newPassword: '',
    currentTxn: '',
    newTxn: '',
    confirmTxn: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const payload = {
        name: form.name,
        phone: form.phone,
        email: form.email.trim(),
      };
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }
      if (form.newTxn) {
        payload.currentTransactionPassword = form.currentTxn;
        payload.newTransactionPassword = form.newTxn;
        payload.confirmTransactionPassword = form.confirmTxn;
      }
      const res = await authApi.updateProfile(payload);
      setSession(res.data.user, res.data.token);
      setForm((prev) => ({
        ...prev,
        phone: res.data.user.phone || prev.phone,
        email: displayEmail(res.data.user.email),
        currentPassword: '',
        newPassword: '',
        currentTxn: '',
        newTxn: '',
        confirmTxn: '',
      }));
      setMessage('Profile updated successfully');
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Profile & Settings</h1>
        <p className="mt-1 text-sm text-[#0f1c1a]/55">Update your account details and password</p>
      </div>

      <form onSubmit={handleSubmit} className="glass-panel space-y-4 rounded-2xl p-6">
        {message && <div className="rounded-xl bg-[#e5f7ed] px-4 py-3 text-sm text-[#0f6b3c]">{message}</div>}
        {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}

        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Name</span>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
          />
        </label>

        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Phone</span>
          <input
            type="tel"
            required
            inputMode="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="09xxxxxxxxx"
            className="w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
          />
        </label>

        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">
            Email <span className="font-normal text-[#9ca3af]">(optional)</span>
          </span>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Optional"
            className="w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
          />
        </label>

        <div className="rounded-xl bg-[#f7f5f1] px-3 py-2 text-sm capitalize text-[#0f1c1a]/60">
          Role: <strong>{user?.role}</strong>
        </div>

        <div className="border-t border-[#0f1c1a]/8 pt-4">
          <p className="mb-3 text-sm font-semibold">{t('profile.loginPwd')}</p>
          <label className="mb-3 block space-y-1.5 text-sm">
            <span className="font-medium">Current password</span>
            <input
              type="password"
              value={form.currentPassword}
              onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">New password</span>
            <input
              type="password"
              value={form.newPassword}
              onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
              className="w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
            />
          </label>
        </div>

        {user?.role === 'customer' && (
          <div className="border-t border-[#0f1c1a]/8 pt-4">
            <p className="mb-3 text-sm font-semibold">{t('profile.txnPwd')}</p>
            <label className="mb-3 block space-y-1.5 text-sm">
              <span className="font-medium">{t('profile.currentTxn')}</span>
              <input
                type="password"
                value={form.currentTxn}
                onChange={(e) => setForm({ ...form, currentTxn: e.target.value })}
                className="w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
              />
            </label>
            <label className="mb-3 block space-y-1.5 text-sm">
              <span className="font-medium">{t('profile.newTxn')}</span>
              <input
                type="password"
                minLength={4}
                value={form.newTxn}
                onChange={(e) => setForm({ ...form, newTxn: e.target.value })}
                className="w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">{t('profile.confirmTxn')}</span>
              <input
                type="password"
                value={form.confirmTxn}
                onChange={(e) => setForm({ ...form, confirmTxn: e.target.value })}
                className="w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none focus:border-[#1f6f5b]"
              />
            </label>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-[#1f6f5b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#155445] disabled:opacity-60"
        >
          {loading ? 'Saving...' : 'Save changes'}
        </button>
      </form>
    </div>
  );
}

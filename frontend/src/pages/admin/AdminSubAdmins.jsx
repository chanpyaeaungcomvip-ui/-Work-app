import { useEffect, useState } from 'react';
import { usePageParam } from '../../hooks/usePageParam';
import { Link } from 'react-router-dom';
import { Copy, KeyRound, Plus, Search } from 'lucide-react';
import { usersApi } from '../../services/api';
import Modal from '../../components/Modal';
import PasswordResetDialog from '../../components/admin/PasswordResetDialog';
import AdminListShell, { AdminTable, AdminTh, AdminTd, AdminPager } from '../../components/admin/AdminListShell';
import {
  ALL_PERMISSION_KEYS,
  DEFAULT_VIEW_PERMISSIONS,
  SUB_ADMIN_PERMISSION_GROUPS,
} from '../../utils/staffPermissions';
import { formatDuration, shortDevice, useNow } from '../../utils/sessionAge';
import { useAdminI18n } from '../../context/AdminI18nContext';

const emptyForm = {
  name: '',
  email: '',
  username: '',
  phone: '',
  password: '',
  account_status: 'active',
  staff_permissions: [...DEFAULT_VIEW_PERMISSIONS],
};

export default function AdminSubAdmins() {
  const { t } = useAdminI18n();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = usePageParam();
  const [total, setTotal] = useState(0);
  const pageSize = 20;
  const now = useNow(1000);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [pwdUser, setPwdUser] = useState(null);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setError('');
    setOk('');
    try {
      await usersApi.remove(pendingDelete.id);
      setOk(`Deleted ${pendingDelete.username || pendingDelete.name}`);
      setPendingDelete(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  }

  async function load() {
    const res = await usersApi.list({
      search,
      role: 'staff',
      staff_kind: 'sub',
      page,
      limit: pageSize,
    });
    setRows(res.data.data || []);
    setTotal(res.data.total || 0);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load sub-admins'));
  }, [search, page]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function openEdit(row) {
    setEditing(row);
    setForm({
      name: row.name || '',
      email: row.email || '',
      username: row.username || '',
      phone: row.phone || '',
      password: '',
      account_status: row.account_status || 'active',
      staff_permissions: Array.isArray(row.staff_permissions)
        ? row.staff_permissions
        : [...DEFAULT_VIEW_PERMISSIONS],
    });
    setOpen(true);
  }

  function togglePerm(key) {
    setForm((prev) => {
      const has = prev.staff_permissions.includes(key);
      return {
        ...prev,
        staff_permissions: has
          ? prev.staff_permissions.filter((k) => k !== key)
          : [...prev.staff_permissions, key],
      };
    });
  }

  function openPassword(row) {
    setError('');
    setPwdUser(row);
  }

  async function copyCode(code) {
    try {
      await navigator.clipboard.writeText(String(code));
      setOk(`Invite code ${code} copied`);
      setTimeout(() => setOk(''), 2000);
    } catch {
      setError('Could not copy');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        name: form.name,
        email: form.email,
        username: form.username || undefined,
        phone: form.phone || undefined,
        role: 'staff',
        account_status: form.account_status,
        staff_permissions: form.staff_permissions,
      };
      if (form.password) payload.password = form.password;
      if (editing) {
        await usersApi.update(editing.id, payload);
      } else {
        if (!form.password) {
          setError('Password is required');
          return;
        }
        await usersApi.create({ ...payload, password: form.password });
      }
      setOpen(false);
      setOk(editing ? 'Sub-admin updated' : 'Sub-admin created — share their invite code');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    }
  }

  return (
    <>
      <AdminListShell
        title={t('subAdmins.title')}
        description="Each sub-admin has an invite code. Users who register with that code (and their downline) appear only in that sub-admin’s panel."
        count={total}
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1 rounded-md bg-[var(--color-brand)] px-3 py-1.5 text-[12px] font-semibold text-white"
          >
            <Plus size={14} /> {t('subAdmins.new')}
          </button>
        }
        alert={
          (error || ok) && (
            <div
              className={`rounded-md px-3 py-2 text-[12px] ${
                error ? 'bg-[#fde8e8] text-[#9b1c1c]' : 'bg-[#e5f7ed] text-[#0f6b3c]'
              }`}
            >
              {error || ok}
            </div>
          )
        }
        toolbar={
          <div className="relative min-w-[200px] flex-1">
            <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-[#9ca3af]" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search sub-admins…"
              className="w-full rounded-md border border-[#e5e7eb] bg-white py-1.5 pl-7 pr-2 text-[12px] outline-none focus:border-[var(--color-brand)]"
            />
          </div>
        }
      >
        <AdminTable minWidth="980px" gridLines>
          <thead>
            <tr>
              <AdminTh>Name</AdminTh>
              <AdminTh>Login</AdminTh>
              <AdminTh>Device</AdminTh>
              <AdminTh>Online</AdminTh>
              <AdminTh>Invite code</AdminTh>
              <AdminTh>Team</AdminTh>
              <AdminTh>Status</AdminTh>
              <AdminTh>Access</AdminTh>
              <AdminTh stickyRight className="text-right">
                Operate
              </AdminTh>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="hover:bg-[#f9fafb]">
                <AdminTd>
                  <p className="font-semibold text-[#111827]">{u.name}</p>
                  <p className="text-[11px] text-[#9ca3af]">{u.username || '—'}</p>
                </AdminTd>
                <AdminTd>
                  <p className="text-[12px]">{u.email}</p>
                  <p className="text-[11px] text-[#9ca3af]">{u.phone || '—'}</p>
                </AdminTd>
                <AdminTd>
                  <p className="text-[12px] font-semibold text-[#374151]">{shortDevice(u.last_login_ua)}</p>
                  {u.last_login_ip ? <p className="text-[11px] text-[#9ca3af]">{u.last_login_ip}</p> : null}
                </AdminTd>
                <AdminTd nowrap>
                  {u.last_login_at ? (
                    <>
                      <p className="font-semibold tabular-nums text-[#111827]">
                        {formatDuration(now - new Date(u.last_login_at).getTime())}
                      </p>
                      <p className="text-[10px] text-[#9ca3af]">{new Date(u.last_login_at).toLocaleString()}</p>
                    </>
                  ) : (
                    <span className="text-[#9ca3af]">Never</span>
                  )}
                </AdminTd>
                <AdminTd nowrap>
                  <button
                    type="button"
                    onClick={() => copyCode(u.invite_code)}
                    className="inline-flex items-center gap-1 font-mono text-[13px] font-bold tracking-wide text-[var(--color-brand)]"
                    title="Copy invite code"
                  >
                    {u.invite_code || '—'}
                    {u.invite_code && <Copy size={12} />}
                  </button>
                </AdminTd>
                <AdminTd nowrap>
                  <span className="tabular-nums">{u.team_count ?? 0}</span>
                </AdminTd>
                <AdminTd nowrap>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      u.account_status === 'active'
                        ? 'bg-[#e5f7ed] text-[#0f6b3c]'
                        : 'bg-[#f3f4f6] text-[#6b7280]'
                    }`}
                  >
                    {u.account_status || 'active'}
                  </span>
                </AdminTd>
                <AdminTd nowrap>
                  <span className="tabular-nums text-[12px] text-[#6b7280]">
                    {(u.staff_permissions || []).length}/{ALL_PERMISSION_KEYS.length}
                  </span>
                </AdminTd>
                <AdminTd stickyRight nowrap className="text-right">
                  <Link
                    to={`/admin/sub-admins/${u.id}/members`}
                    className="rounded-md px-2 py-1 text-[12px] font-semibold text-[#0f766e] hover:bg-[#f0fdfa]"
                  >
                    Members
                  </Link>
                  <Link
                    to={`/admin/sub-admins/${u.id}/analytics`}
                    className="rounded-md px-2 py-1 text-[12px] font-semibold text-[#2563eb] hover:bg-[#eff6ff]"
                  >
                    Data
                  </Link>
                  <button
                    type="button"
                    onClick={() => openPassword(u)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#e5e7eb] bg-white px-2 py-1 text-[12px] font-semibold text-[#111827] hover:bg-[#f9fafb]"
                  >
                    <KeyRound size={12} />
                    {t('pwReset.action')}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(u)}
                    className="rounded-md px-2 py-1 text-[12px] font-semibold text-[#374151] hover:bg-[#f3f4f6]"
                  >
                    Permissions
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setPendingDelete(u);
                    }}
                    className="rounded-md px-2 py-1 text-[12px] font-semibold text-[#9b1c1c] hover:bg-[#fef2f2]"
                  >
                    Delete
                  </button>
                </AdminTd>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-sm text-[#9ca3af]">
                  No sub-admins yet. Create one and share their invite code.
                </td>
              </tr>
            )}
          </tbody>
        </AdminTable>
        <AdminPager page={page} total={total} limit={pageSize} onPage={setPage} />
      </AdminListShell>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? t('subAdmins.edit') : t('subAdmins.new')}
        xwide
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && <div className="rounded-xl bg-[#fde8e8] px-3 py-2 text-sm text-[#9b1c1c]">{error}</div>}
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Name</span>
            <input
              required
              className="input w-full rounded-xl border border-[#e5e7eb] px-3 py-2.5"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Email (login)</span>
            <input
              type="email"
              required
              className="input w-full rounded-xl border border-[#e5e7eb] px-3 py-2.5"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Username</span>
            <input
              className="input w-full rounded-xl border border-[#e5e7eb] px-3 py-2.5"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Phone</span>
            <input
              className="input w-full rounded-xl border border-[#e5e7eb] px-3 py-2.5"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          {!editing && (
            <label className="block text-sm">
              <span className="mb-1 block font-semibold">Password</span>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                className="input w-full rounded-xl border border-[#e5e7eb] px-3 py-2.5"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <p className="mt-1 text-[11px] text-[#6b7280]">{t('pwReset.ruleLength')}</p>
            </label>
          )}
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Status</span>
            <select
              className="input w-full rounded-xl border border-[#e5e7eb] px-3 py-2.5"
              value={form.account_status}
              onChange={(e) => setForm({ ...form, account_status: e.target.value })}
            >
              <option value="active">Active</option>
              <option value="frozen">Frozen</option>
              <option value="banned">Banned</option>
            </select>
          </label>
          <div className="rounded-2xl border border-[#e5e7eb] bg-[#f9fafb] p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#111827]">Permissions</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="text-[11px] font-semibold text-[#2563eb]"
                  onClick={() => setForm({ ...form, staff_permissions: [...ALL_PERMISSION_KEYS] })}
                >
                  All
                </button>
                <button
                  type="button"
                  className="text-[11px] font-semibold text-[#6b7280]"
                  onClick={() => setForm({ ...form, staff_permissions: [...DEFAULT_VIEW_PERMISSIONS] })}
                >
                  View only
                </button>
              </div>
            </div>
            {SUB_ADMIN_PERMISSION_GROUPS.map((group) => (
              <div key={group.title} className="mb-2 last:mb-0">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#9ca3af]">{group.title}</p>
                <div className="grid gap-1 sm:grid-cols-2">
                  {group.items.map((item) => (
                    <label key={item.key} className="flex items-center gap-2 rounded-lg bg-white px-2 py-1.5 text-[12px]">
                      <input
                        type="checkbox"
                        checked={form.staff_permissions.includes(item.key)}
                        onChange={() => togglePerm(item.key)}
                      />
                      {item.label}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {editing?.invite_code && (
            <p className="rounded-xl bg-[#fff1f0] px-3 py-2 text-sm">
              Invite code · <code className="font-bold text-[var(--color-brand)]">{editing.invite_code}</code>
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-xl px-4 py-2 text-sm">
              {t('common.cancel')}
            </button>
            <button type="submit" className="rounded-xl bg-[var(--color-brand)] px-4 py-2 text-sm font-bold text-white">
              {t('common.save')}
            </button>
          </div>
        </form>
      </Modal>

      <PasswordResetDialog
        open={Boolean(pwdUser)}
        account={pwdUser}
        roleLabel={t('pwReset.roleSub')}
        onClose={() => setPwdUser(null)}
        onSave={async (password) => {
          await usersApi.resetLoginPassword(pwdUser.id, { password });
          setOk(t('pwReset.saved'));
        }}
      />

      <Modal
        open={!!pendingDelete}
        onClose={() => !deleting && setPendingDelete(null)}
        title="Delete sub-admin"
        subtitle={pendingDelete ? pendingDelete.username || pendingDelete.name : ''}
      >
        <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-[13px] text-[#9b1c1c]">
          This removes the sub-admin account. Their users stay. Delete their team members first if any remain.
          This cannot be undone.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setPendingDelete(null)}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-[#6b7280] hover:bg-[#f3f4f6]"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={confirmDelete}
            className="rounded-lg bg-[#dc2626] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {deleting ? t('common.saving') : t('common.delete')}
          </button>
        </div>
      </Modal>
    </>
  );
}

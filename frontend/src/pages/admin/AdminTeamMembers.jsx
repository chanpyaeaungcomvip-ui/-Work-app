import { useEffect, useState } from 'react';
import { usePageParam } from '../../hooks/usePageParam';
import { Link, useParams } from 'react-router-dom';
import { Copy, KeyRound, Plus, Search } from 'lucide-react';
import { usersApi } from '../../services/api';
import Modal from '../../components/Modal';
import PasswordResetDialog from '../../components/admin/PasswordResetDialog';
import AdminListShell, { AdminTable, AdminTh, AdminTd, AdminPager } from '../../components/admin/AdminListShell';
import { useAuth } from '../../context/AuthContext';
import {
  DEFAULT_VIEW_PERMISSIONS,
  PERMISSION_GROUPS,
  hasPerm,
} from '../../utils/staffPermissions';
import { useAdminI18n } from '../../context/AdminI18nContext';

const emptyForm = {
  name: '',
  email: '',
  username: '',
  phone: '',
  password: '',
  account_status: 'active',
  parent_staff_id: '',
  staff_permissions: [...DEFAULT_VIEW_PERMISSIONS],
};

export default function AdminTeamMembers() {
  const { t } = useAdminI18n();
  const { parentId } = useParams();
  const { user: me } = useAuth();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = usePageParam();
  const [total, setTotal] = useState(0);
  const pageSize = 20;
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
  const [leads, setLeads] = useState([]);
  const isSuper = me?.role === 'admin';
  const canCreateMember = isSuper
    ? hasPerm(me, 'subAdmins')
    : hasPerm(me, 'team.members.create');

  const grantable = PERMISSION_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => hasPerm(me, item.key)),
  })).filter((g) => g.items.length);

  async function load() {
    const res = await usersApi.list({
      search,
      role: 'staff',
      staff_kind: 'member',
      parent_id: parentId || undefined,
      page,
      limit: pageSize,
    });
    setRows(res.data.data || []);
    setTotal(res.data.total || 0);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load team members'));
  }, [search, parentId, page]);

  useEffect(() => {
    if (!isSuper) return;
    usersApi
      .list({ role: 'staff', staff_kind: 'sub', limit: 100 })
      .then((res) => setLeads(res.data.data || []))
      .catch(() => setLeads([]));
  }, [isSuper]);

  function openCreate() {
    if (!canCreateMember) return;
    setEditing(null);
    setForm({
      ...emptyForm,
      parent_staff_id: parentId ? String(parentId) : '',
      staff_permissions: DEFAULT_VIEW_PERMISSIONS.filter((k) => hasPerm(me, k)),
    });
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
      parent_staff_id: row.parent_staff_id ? String(row.parent_staff_id) : parentId ? String(parentId) : '',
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
        parent_staff_id: Number(parentId || form.parent_staff_id) || undefined,
      };
      if (isSuper && !payload.parent_staff_id) {
        setError('Select which sub-admin this member reports to');
        return;
      }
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
      setOk(editing ? 'Member updated' : 'Member created — share their invite code');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    }
  }

  return (
    <>
      <AdminListShell
        title={t('team.title')}
        description="Admin → New member → pick a sub-admin → enter email/password. The member signs in with the hidden admin login URL and only sees users who registered with their invite code."
        count={total}
        actions={
          canCreateMember ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--color-brand)] px-3 py-1.5 text-[12px] font-semibold text-white"
            >
              <Plus size={14} /> {t('team.new')}
            </button>
          ) : (
            <span className="rounded-md bg-[#f3f4f6] px-3 py-1.5 text-[12px] font-medium text-[#6b7280]">
              {t('team.createPermissionRequired')}
            </span>
          )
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
              placeholder="Search members…"
              className="w-full rounded-md border border-[#e5e7eb] bg-white py-1.5 pl-7 pr-2 text-[12px] outline-none focus:border-[var(--color-brand)]"
            />
          </div>
        }
      >
        <AdminTable minWidth="720px">
          <thead>
            <tr>
              <AdminTh>Name</AdminTh>
              {isSuper && <AdminTh>Sub-admin</AdminTh>}
              <AdminTh>Login</AdminTh>
              <AdminTh>Invite code</AdminTh>
              <AdminTh>Users</AdminTh>
              <AdminTh>Status</AdminTh>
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
                {isSuper && (
                  <AdminTd>
                    <p className="text-[12px]">{u.parent_name || '—'}</p>
                  </AdminTd>
                )}
                <AdminTd>
                  <p className="text-[12px]">{u.email}</p>
                  <p className="text-[11px] text-[#9ca3af]">{u.phone || '—'}</p>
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
                <AdminTd stickyRight nowrap className="text-right">
                  <Link
                    to={`/admin/team-members/${u.id}/analytics`}
                    className="rounded-md px-2 py-1 text-[12px] font-semibold text-[#2563eb] hover:bg-[#eff6ff]"
                  >
                    Data
                  </Link>
                  {(isSuper || hasPerm(me, 'users.password')) && (
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setPwdUser(u);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-[#e5e7eb] bg-white px-2 py-1 text-[12px] font-semibold text-[#111827] hover:bg-[#f9fafb]"
                    >
                      <KeyRound size={12} />
                      {t('pwReset.action')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(u)}
                    className="rounded-md px-2 py-1 text-[12px] font-semibold text-[#374151] hover:bg-[#f3f4f6]"
                  >
                    Edit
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
                <td colSpan={isSuper ? 7 : 6} className="px-4 py-10 text-center text-sm text-[#9ca3af]">
                  No team members yet. Create one and share their invite code to bring users under them.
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
        title={editing ? t('team.edit') : t('team.new')}
        xwide
      >
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3">
          {error && <div className="rounded-xl bg-[#fde8e8] px-3 py-2 text-sm text-[#9b1c1c]">{error}</div>}
          {isSuper && !parentId && (
            <label className="block text-sm">
              <span className="mb-1 block font-semibold">Reports to sub-admin</span>
              <select
                required
                className="input w-full rounded-xl border border-[#e5e7eb] px-3 py-2.5"
                value={form.parent_staff_id}
                onChange={(e) => setForm({ ...form, parent_staff_id: e.target.value })}
              >
                <option value="">Select a sub-admin</option>
                {leads.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.email}
                  </option>
                ))}
              </select>
              {!leads.length && (
                <p className="mt-1 text-[11px] text-[#9b1c1c]">
                  Create a sub-admin account on the Sub-admins page first.
                </p>
              )}
            </label>
          )}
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
              autoComplete="off"
              className="input w-full rounded-xl border border-[#e5e7eb] px-3 py-2.5"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Username</span>
            <input
              name="member-username"
              autoComplete="off"
              placeholder="Letters, numbers, underscore"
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
                name="member-new-password"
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
              <p className="text-sm font-bold text-[#111827]">What they can see / do</p>
              <button
                type="button"
                className="text-[11px] font-semibold text-[#6b7280]"
                onClick={() =>
                  setForm({
                    ...form,
                    staff_permissions: DEFAULT_VIEW_PERMISSIONS.filter((k) => hasPerm(me, k)),
                  })
                }
              >
                View only
              </button>
            </div>
            {grantable.map((group) => (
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
              <span className="mt-1 block text-[11px] text-[#6b7280]">
                Users who register with this code appear only on this member’s panel.
              </span>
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
        roleLabel={t('pwReset.roleMember')}
        onClose={() => setPwdUser(null)}
        onSave={async (password) => {
          await usersApi.resetLoginPassword(pwdUser.id, { password });
          setOk(t('pwReset.saved'));
        }}
      />

      <Modal
        open={!!pendingDelete}
        onClose={() => !deleting && setPendingDelete(null)}
        title="Delete team member"
        subtitle={pendingDelete ? pendingDelete.username || pendingDelete.name : ''}
      >
        <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-[13px] text-[#9b1c1c]">
          This removes the team member account. Users who joined with their code stay. This cannot be undone.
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

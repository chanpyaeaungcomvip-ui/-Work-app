import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { usersApi } from '../../services/api';
import Modal from '../../components/Modal';
import PasswordResetDialog from '../../components/admin/PasswordResetDialog';
import AdminListShell, { AdminTable, AdminTh, AdminTd } from '../../components/admin/AdminListShell';
import {
  SUPER_ADMIN_PERMISSION_GROUPS,
  SUPER_ADMIN_PERMISSION_KEYS,
  DEFAULT_VIEW_PERMISSIONS,
} from '../../utils/staffPermissions';
import { useAdminI18n } from '../../context/AdminI18nContext';

export default function AdminAccess() {
  const { t } = useAdminI18n();
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [perms, setPerms] = useState([]);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [saving, setSaving] = useState(false);
  const [pwdUser, setPwdUser] = useState(null);

  async function load() {
    const res = await usersApi.list({ role: 'admin', page: 1, limit: 50 });
    setRows(res.data.data || []);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load super admins'));
  }, []);

  function openPassword(row) {
    setError('');
    setPwdUser(row);
  }

  function openEdit(row) {
    setEditing(row);
    setPerms(
      Array.isArray(row.staff_permissions) && row.staff_permissions.length
        ? row.staff_permissions.filter((k) => SUPER_ADMIN_PERMISSION_KEYS.includes(k))
        : [...SUPER_ADMIN_PERMISSION_KEYS]
    );
    setOpen(true);
  }

  function togglePerm(key) {
    setPerms((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError('');
    try {
      await usersApi.update(editing.id, { staff_permissions: perms });
      setOpen(false);
      setOk(`Updated access for ${editing.username || editing.email}`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <AdminListShell
        title={t('access.title')}
        description={t('access.hint')}
        count={rows.length}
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
      >
        <AdminTable>
          <thead>
            <tr>
              <AdminTh>Name</AdminTh>
              <AdminTh>Username</AdminTh>
              <AdminTh>Permissions</AdminTh>
              <AdminTh></AdminTh>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <AdminTd>
                  <div className="font-semibold">{u.name}</div>
                  <div className="text-[11px] text-[#6b7280]">{u.email}</div>
                </AdminTd>
                <AdminTd>{u.username || '—'}</AdminTd>
                <AdminTd>
                  {(u.staff_permissions == null
                    ? SUPER_ADMIN_PERMISSION_KEYS
                    : u.staff_permissions
                  ).length}
                  /{SUPER_ADMIN_PERMISSION_KEYS.length}
                </AdminTd>
                <AdminTd>
                  <div className="flex justify-end gap-3">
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
                      className="text-[12px] font-semibold text-[var(--color-brand)]"
                    >
                      {t('access.edit')}
                    </button>
                  </div>
                </AdminTd>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <AdminTd colSpan={4}>
                  <p className="py-6 text-center text-sm text-[#6b7280]">{t('access.empty')}</p>
                </AdminTd>
              </tr>
            )}
          </tbody>
        </AdminTable>
      </AdminListShell>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? `${editing.name}` : ''}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <p className="text-xs text-[#6b7280]">{t('access.modalHint')}</p>
          <div className="flex gap-2">
            <button
              type="button"
              className="text-[11px] font-semibold text-[#2563eb]"
              onClick={() => setPerms([...SUPER_ADMIN_PERMISSION_KEYS])}
            >
              {t('access.all')}
            </button>
            <button
              type="button"
              className="text-[11px] font-semibold text-[#6b7280]"
              onClick={() => setPerms([...DEFAULT_VIEW_PERMISSIONS])}
            >
              {t('access.viewOnly')}
            </button>
            <button
              type="button"
              className="text-[11px] font-semibold text-[#9b1c1c]"
              onClick={() => setPerms([])}
            >
              {t('access.none')}
            </button>
          </div>
          {SUPER_ADMIN_PERMISSION_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#9ca3af]">{group.title}</p>
              <div className="grid gap-1 sm:grid-cols-2">
                {group.items.map((item) => (
                  <label key={item.key} className="flex items-center gap-2 rounded-lg bg-[#f9fafb] px-2 py-1.5 text-[12px]">
                    <input
                      type="checkbox"
                      checked={perms.includes(item.key)}
                      onChange={() => togglePerm(item.key)}
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <p className="text-[11px] text-[#9ca3af]">{t('access.productsLock')}</p>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-xl px-4 py-2 text-sm">
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[var(--color-brand)] px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
            >
              {t('common.save')}
            </button>
          </div>
        </form>
      </Modal>

      <PasswordResetDialog
        open={Boolean(pwdUser)}
        account={pwdUser}
        roleLabel={t('pwReset.roleSuper')}
        onClose={() => setPwdUser(null)}
        onSave={async (password) => {
          await usersApi.resetLoginPassword(pwdUser.id, { password });
          setOk(t('pwReset.saved'));
        }}
      />
    </>
  );
}

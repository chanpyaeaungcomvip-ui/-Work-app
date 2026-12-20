import { useEffect, useState } from 'react';
import { usePageParam } from '../hooks/usePageParam';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Gift, MoreHorizontal } from 'lucide-react';
import { usersApi, adminFinanceApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { hasPerm } from '../utils/staffPermissions';
import Modal from '../components/Modal';
import AdminListShell, { AdminTable, AdminTh, AdminTd, AdminPager } from '../components/admin/AdminListShell';
import { formatKs } from '../utils/money';
import { displayUid } from '../utils/uid';
import ProductImage from '../components/ProductImage';
import { useAdminI18n } from '../context/AdminI18nContext';

const emptyForm = {
  name: '',
  email: '',
  username: '',
  phone: '',
  password: '',
  role: 'customer',
  account_status: 'active',
  level_id: '',
};

const emptyGift = {
  injection_orders: '0',
  injection_cost: '',
  commission_type: 'percent',
  commission: '5',
  snap_catalog: false,
  product_id: '',
};

const emptyBank = {
  bank_name: '',
  branch_name: '',
  account_holder: '',
  account_number: '',
  status: 'verified',
};

export default function Users() {
  const navigate = useNavigate();
  const { user: me } = useAuth();
  const { t } = useAdminI18n();
  const isSuper = me?.role === 'admin';
  const isLead = me?.role === 'staff' && !me?.parent_staff_id;
  const isMember = me?.role === 'staff' && Boolean(me?.parent_staff_id);
  const can = (key) => hasPerm(me, key);
  const [users, setUsers] = useState([]);
  const [members, setMembers] = useState([]);
  const [agentId, setAgentId] = useState('');
  const [levels, setLevels] = useState([]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('customer');
  const [status, setStatus] = useState('');
  const [presence, setPresence] = useState('');
  const [page, setPage] = usePageParam();
  const [total, setTotal] = useState(0);
  const pageSize = 20;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const [giftOpen, setGiftOpen] = useState(false);
  const [giftUser, setGiftUser] = useState(null);
  const [giftForm, setGiftForm] = useState(emptyGift);
  const [giftSaving, setGiftSaving] = useState(false);
  const [products, setProducts] = useState([]);
  const [injections, setInjections] = useState([]);
  const [editingGift, setEditingGift] = useState(null);
  const [menuUser, setMenuUser] = useState(null);
  const [bankOpen, setBankOpen] = useState(false);
  const [bankUser, setBankUser] = useState(null);
  const [bankForm, setBankForm] = useState(emptyBank);
  const [bankSaving, setBankSaving] = useState(false);

  const [actionType, setActionType] = useState(null);
  const [actionUser, setActionUser] = useState(null);
  const [actionSaving, setActionSaving] = useState(false);
  const [balanceForm, setBalanceForm] = useState({ amount: '', direction: 'credit', note: '' });
  const [accountForm, setAccountForm] = useState({ name: '', email: '', username: '', phone: '' });
  const [pwdForm, setPwdForm] = useState({ password: '' });
  const [tasksForm, setTasksForm] = useState({ completed_count: '0', daily_limit: '30' });
  const [levelForm, setLevelForm] = useState({ level_id: '' });

  async function load() {
    const params = { search, role, status, presence, page, limit: pageSize };
    if (isLead && agentId) params.agent_id = agentId;
    const res = await usersApi.list(params);
    setUsers(Array.isArray(res.data?.data) ? res.data.data : []);
    setTotal(res.data.total || 0);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load users'));
    const t = window.setInterval(() => {
      load().catch(() => {});
    }, 15000);
    return () => window.clearInterval(t);
  }, [search, role, status, presence, agentId, page]);

  useEffect(() => {
    if (!isLead) return;
    usersApi
      .list({ role: 'staff', staff_kind: 'member', limit: 100 })
      .then((res) => setMembers(res.data.data || []))
      .catch(() => setMembers([]));
  }, [isLead]);

  useEffect(() => {
    adminFinanceApi
      .levels()
      .then((res) => setLevels(res.data.data || []))
      .catch(() => {});
  }, []);

  function openCreate() {
    setEditing(null);
    setForm({ ...emptyForm, role: isSuper ? role || 'customer' : 'customer' });
    setOpen(true);
  }

  function openEdit(user) {
    setEditing(user);
    setForm({
      name: user.name || '',
      email: user.email || '',
      username: user.username || '',
      phone: user.phone || '',
      password: '',
      role: user.role,
      account_status: user.account_status || 'active',
      level_id: user.level_id || '',
    });
    setOpen(true);
  }

  async function openGift(user) {
    setGiftUser(user);
    setGiftForm({ ...emptyGift });
    setGiftOpen(true);
    setError('');
    setInjections([]);
    try {
      const [p, inj] = await Promise.all([
        usersApi.catalogProducts(),
        usersApi.injections(user.id),
      ]);
      setProducts(p.data.data || []);
      setInjections(inj.data.data || []);
    } catch {
      setProducts([]);
      setInjections([]);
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
        role: form.role,
        account_status: form.account_status,
        level_id: form.level_id ? Number(form.level_id) : null,
      };
      if (form.password) payload.password = form.password;

      if (editing) {
        await usersApi.update(editing.id, payload);
      } else {
        if (!form.password) {
          setError('Password is required for new user');
          return;
        }
        await usersApi.create({ ...payload, password: form.password });
      }
      setOpen(false);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    }
  }

  async function handleGiftSubmit(e) {
    e.preventDefault();
    if (!giftUser) return;
    setGiftSaving(true);
    setError('');
    setOk('');
    try {
      if (!(Number(giftForm.injection_cost) > 0)) {
        setError('Enter the deposit amount the customer must add');
        setGiftSaving(false);
        return;
      }
      const productId = giftForm.product_id
        ? Number(giftForm.product_id)
        : matchedProducts[0]
          ? Number(matchedProducts[0].id)
          : null;
      if (!productId) {
        setError('Select the Lucky Gift product');
        setGiftSaving(false);
        return;
      }
      const payload = {
        injection_orders: Number(giftForm.injection_orders || 0),
        injection_cost: Number(giftForm.injection_cost || 0),
        commission_type: giftForm.commission_type,
        commission: Number(giftForm.commission || 0),
        snap_catalog: Boolean(giftForm.snap_catalog),
        product_id: productId,
      };
      const res = editingGift
        ? await usersApi.updateGift(giftUser.id, editingGift.id, payload)
        : await usersApi.injectGift(giftUser.id, payload);
      const slot = res.data.injection?.injection_orders;
      setOk(
        editingGift
          ? `Injection updated · slot #${slot}`
          : `Injection added for ${giftUser.username || giftUser.name} · slot #${slot}${
              res.data.preview?.product_name ? ` · ${res.data.preview.product_name}` : ''
            }`
      );
      const inj = await usersApi.injections(giftUser.id);
      setInjections(inj.data.data || []);
      setEditingGift(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Inject failed');
    } finally {
      setGiftSaving(false);
    }
  }

  function startEditGift(row) {
    setEditingGift(row);
    setGiftForm({
      injection_orders: String(row.injection_orders ?? ''),
      injection_cost: String(row.injection_cost ?? ''),
      commission_type: row.commission_type || 'percent',
      commission: String(row.commission_value ?? ''),
      snap_catalog: Boolean(row.snap_catalog),
      product_id: row.product_id ? String(row.product_id) : '',
    });
    setError('');
    setOk('');
  }

  async function handleDeleteGift(user, row) {
    const opened = row.status === 'used';
    const question = opened
      ? `Delete Lucky Gift #${row.injection_orders}? The opened order will be removed.`
      : `Delete Lucky Gift #${row.injection_orders}?`;
    if (!confirm(question)) return;
    try {
      await usersApi.cancelGift(user.id, row.id);
      setOk('Lucky Gift deleted');
      if (editingGift?.id === row.id) {
        setEditingGift(null);
        setGiftForm({ ...emptyGift });
      }
      if (giftOpen && giftUser?.id === user.id) {
        const inj = await usersApi.injections(user.id);
        setInjections(inj.data.data || []);
      }
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    }
  }

  const balance = Number(giftUser?.available_balance || 0);
  const cost = Number(giftForm.injection_cost || 0);
  const lockedPreview = Math.round((balance + cost) * 100) / 100;
  const productTarget = cost > 0 ? cost : 0;
  const matchedProducts = (() => {
    if (!productTarget) {
      return [...products].sort((a, b) => Number(a.price) - Number(b.price));
    }
    const band = Math.max(15, productTarget * 0.45);
    return [...products]
      .map((p) => ({ ...p, _dist: Math.abs(Number(p.price) - productTarget) }))
      .sort((a, b) => a._dist - b._dist)
      .filter((p, i) => i < 20 || p._dist <= band);
  })();
  const selectedProduct =
    products.find((p) => String(p.id) === String(giftForm.product_id)) ||
    matchedProducts.find((p) => String(p.id) === String(giftForm.product_id)) ||
    matchedProducts[0] ||
    null;

  async function quickStatus(user, account_status) {
    try {
      await usersApi.update(user.id, {
        name: user.name,
        email: user.email,
        role: user.role,
        account_status,
        level_id: user.level_id,
      });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Status update failed');
    }
  }

  async function openBank(user) {
    setBankUser(user);
    setBankForm({ ...emptyBank });
    setBankOpen(true);
    setError('');
    setOk('');
    try {
      const res = await usersApi.getBank(user.id);
      const b = res.data.data;
      if (b) {
        setBankForm({
          bank_name: b.bank_name || '',
          branch_name: b.branch_name || '',
          account_holder: b.account_holder || '',
          account_number: b.account_number || '',
          status: b.status || 'verified',
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load bank');
    }
  }

  async function handleBankSubmit(e) {
    e.preventDefault();
    if (!bankUser) return;
    setBankSaving(true);
    setError('');
    setOk('');
    try {
      await usersApi.updateBank(bankUser.id, bankForm);
      setOk(`Bank updated for ${bankUser.username || bankUser.name}`);
      setBankOpen(false);
      setBankUser(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Bank update failed');
    } finally {
      setBankSaving(false);
    }
  }

  function openAction(type, user) {
    setMenuUser(null);
    setActionUser(user);
    setActionType(type);
    setError('');
    setOk('');
    if (type === 'balance') {
      setBalanceForm({ amount: '', direction: 'credit', note: '' });
    } else if (type === 'account') {
      setAccountForm({
        name: user.name || '',
        email: user.email || '',
        username: user.username || '',
        phone: user.phone || '',
      });
    } else if (type === 'loginPwd' || type === 'txnPwd') {
      setPwdForm({ password: '' });
    } else if (type === 'tasks') {
      setTasksForm({
        completed_count: String(user.today_completed ?? 0),
        daily_limit: String(user.daily_limit ?? 30),
      });
    } else if (type === 'level') {
      setLevelForm({ level_id: user.level_id ? String(user.level_id) : '' });
    } else if (type === 'bank') {
      openBank(user);
      setActionType(null);
      setActionUser(null);
    }
  }

  function closeAction() {
    setActionType(null);
    setActionUser(null);
  }

  async function handleActionSubmit(e) {
    e?.preventDefault();
    if (!actionUser || !actionType) return;
    setActionSaving(true);
    setError('');
    setOk('');
    const label = actionUser.username || actionUser.name;
    try {
      if (actionType === 'balance') {
        await usersApi.adjustBalance(actionUser.id, {
          amount: Number(balanceForm.amount),
          direction: balanceForm.direction,
          note: balanceForm.note,
        });
        setOk(`Balance updated for ${label}`);
      } else if (actionType === 'account') {
        await usersApi.update(actionUser.id, {
          ...accountForm,
          role: actionUser.role,
          account_status: actionUser.account_status,
          level_id: actionUser.level_id,
        });
        setOk(`Account updated for ${label}`);
      } else if (actionType === 'loginPwd') {
        await usersApi.resetLoginPassword(actionUser.id, { password: pwdForm.password });
        setOk(`Login password reset for ${label}`);
      } else if (actionType === 'txnPwd') {
        await usersApi.resetTxnPassword(actionUser.id, { password: pwdForm.password });
        setOk(`Transaction password reset for ${label}`);
      } else if (actionType === 'tasks') {
        await usersApi.adjustTasks(actionUser.id, {
          completed_count: Number(tasksForm.completed_count),
          daily_limit: Number(tasksForm.daily_limit),
        });
        setOk(`Tasks adjusted for ${label}`);
      } else if (actionType === 'level') {
        await usersApi.setLevel(actionUser.id, { level_id: Number(levelForm.level_id) });
        setOk(`Level upgraded for ${label}`);
      } else if (actionType === 'delete') {
        await usersApi.remove(actionUser.id);
        setOk(`Account deleted for ${label}`);
      }
      closeAction();
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed');
    } finally {
      setActionSaving(false);
    }
  }

  function money(n) {
    return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  return (
    <>
    <style>{`
      .input{
        display:block;width:100%;border-radius:0.75rem;border:1px solid #d1d5db;
        background:#fff;padding:.7rem .85rem;outline:none;font-size:14px;color:#111827;
      }
      .input:focus{border-color:var(--color-brand);box-shadow:0 0 0 3px rgba(238,77,45,.12)}
      select.input{appearance:auto;cursor:pointer}
    `}</style>
    <AdminListShell
      title={t('users.title')}
      description={
        isSuper
          ? t('users.descSuper')
          : isMember
            ? t('users.descMember', { invite: me?.invite_code ? ` · ${me.invite_code}` : '' })
            : t('users.descTeam', { invite: me?.invite_code ? ` · ${me.invite_code}` : '' })
      }
      count={total}
      actions={
        can('users.create') ? (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1 rounded-md bg-[var(--color-brand)] px-3 py-1.5 text-[12px] font-semibold text-white"
          >
            <Plus size={14} /> {t('common.new')}
          </button>
        ) : null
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
        <>
          <div className="relative min-w-[200px] flex-1">
            <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-[#9ca3af]" />
            <input
              value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              placeholder={t('common.search')}
              className="w-full rounded-md border border-[#e5e7eb] bg-white py-1.5 pl-7 pr-2 text-[12px] outline-none focus:border-[var(--color-brand)]"
            />
          </div>
          {isSuper && (
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#e5e7eb] px-2 py-1.5 text-[12px]"
            >
              <option value="">{t('users.role')}</option>
              <option value="customer">{t('users.customer')}</option>
              <option value="staff">{t('users.staff')}</option>
              <option value="admin">{t('users.admin')}</option>
            </select>
          )}
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-[#e5e7eb] px-2 py-1.5 text-[12px]"
          >
            <option value="">{t('users.status')}</option>
            <option value="active">{t('status.active')}</option>
            <option value="frozen">{t('status.frozen')}</option>
            <option value="banned">{t('status.banned')}</option>
          </select>
          <select
            value={presence}
            onChange={(e) => {
              setPresence(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-[#e5e7eb] px-2 py-1.5 text-[12px]"
          >
            <option value="">{t('users.presence')}</option>
            <option value="online">{t('status.online')}</option>
            <option value="offline">{t('status.offline')}</option>
          </select>
          {isLead && (
            <select
              value={agentId}
              onChange={(e) => {
                setAgentId(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#e5e7eb] px-2 py-1.5 text-[12px]"
            >
              <option value="">{t('users.allMembers')}</option>
              <option value={String(me.id)}>{t('users.myInvite')}</option>
              {members.map((m) => (
                <option key={m.id} value={String(m.id)}>
                  {m.name || m.username} · {m.invite_code || '—'}
                </option>
              ))}
            </select>
          )}
        </>
      }
    >
      <AdminTable
        minWidth="1180px"
        gridLines
        cards={
          users.length === 0 ? (
            <p className="px-3 py-10 text-center text-[13px] text-[#9ca3af]">{t('users.empty')}</p>
          ) : (
            users.map((u) => (
              <article
                key={u.id}
                className={`rounded-xl border border-[#eef0f3] p-3 ${
                  u.account_status === 'frozen' ? 'bg-[#fff7ed]/70' : 'bg-[#fafbfc]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#111827]">{u.username || u.name}</p>
                    <p className="font-mono text-[12px] tabular-nums text-[#6b7280]">UID {displayUid(u)}</p>
                    <OnlineDot on={u.is_online} />
                    <p className="truncate text-[11px] text-[#9ca3af]">{u.email}</p>
                  </div>
                  <StatusPill status={u.account_status} />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[12px]">
                  <p>
                    <span className="text-[#9ca3af]">Phone</span>
                    <span className="ml-1 font-semibold text-[#111827]">{u.phone || '—'}</span>
                  </p>
                  <p>
                    <span className="text-[#9ca3af]">Level</span>
                    <span className="ml-1 font-semibold text-[#111827]">{u.level_name || '—'}</span>
                  </p>
                  <p>
                    <span className="text-[#9ca3af]">Balance</span>
                    <span className="ml-1 font-semibold tabular-nums text-[#111827]">{money(u.available_balance)}</span>
                  </p>
                  <p>
                    <span className="text-[#9ca3af]">Today</span>
                    <span className="ml-1 font-semibold tabular-nums text-[#111827]">
                      {u.today_completed ?? u.today_order_count ?? 0}/{u.daily_limit ?? 30}
                    </span>
                  </p>
                  <p className="col-span-2">
                    <span className="text-[#9ca3af]">Lucky</span>
                    <span className="ml-1 inline-block align-middle">
                      <LuckyCutList user={u} money={money} />
                    </span>
                  </p>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {u.role === 'customer' && can('users.gift') ? (
                    <button
                      type="button"
                      onClick={() => openGift(u)}
                      className="flex h-11 items-center justify-center gap-1.5 rounded-lg bg-[#fff1f0] text-[13px] font-bold text-[var(--color-brand)]"
                    >
                      <Gift size={15} /> {t('users.gift')}
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => setMenuUser(u)}
                    className="flex h-11 items-center justify-center rounded-lg bg-[#111827] text-[13px] font-bold text-white"
                  >
                    {t('users.operate')}
                  </button>
                </div>
              </article>
            ))
          )
        }
      >
        <thead>
          <tr>
            <AdminTh>{t('users.uid')}</AdminTh>
            <AdminTh>{t('users.user')}</AdminTh>
            <AdminTh>{t('users.online')}</AdminTh>
            <AdminTh>{t('users.phone')}</AdminTh>
            <AdminTh>{t('users.invite')}</AdminTh>
            <AdminTh>{t('users.usedInvite')}</AdminTh>
            <AdminTh>{t('users.orders')}</AdminTh>
            <AdminTh>{t('users.lucky')}</AdminTh>
            <AdminTh>{t('users.level')}</AdminTh>
            <AdminTh>{t('users.balance')}</AdminTh>
            <AdminTh>{t('users.status')}</AdminTh>
            <AdminTh stickyRight className="text-right">
              {t('users.operate')}
            </AdminTh>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr
              key={u.id}
              className={`group hover:bg-[#f9fafb] ${
                u.account_status === 'frozen' ? 'bg-[#fff7ed]/70' : ''
              }`}
            >
              <AdminTd nowrap>
                <span className="font-mono font-semibold tabular-nums text-[#111827]">{displayUid(u)}</span>
              </AdminTd>
              <AdminTd>
                <p className="max-w-[140px] truncate font-semibold text-[#111827]">{u.username || u.name}</p>
                <p className="max-w-[140px] truncate text-[11px] text-[#9ca3af]">{u.email}</p>
                {u.account_status === 'frozen' && (
                  <span className="mt-0.5 inline-block rounded bg-[#fff7ed] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#9a5b00]">
                    Frozen
                  </span>
                )}
              </AdminTd>
              <AdminTd nowrap>
                <OnlineDot on={u.is_online} />
              </AdminTd>
              <AdminTd nowrap>
                <span className="text-[#374151]">{u.phone || '—'}</span>
              </AdminTd>
              <AdminTd nowrap>
                <span className="font-mono text-[12px] font-semibold tracking-wide text-[var(--color-brand)]">
                  {u.invite_code || '—'}
                </span>
              </AdminTd>
              <AdminTd nowrap>
                {u.used_invite_code ? (
                  <div>
                    <span className="font-mono text-[12px] font-semibold tracking-wide text-[#111827]">
                      {u.used_invite_code}
                    </span>
                    {u.inviter_username && (
                      <p className="max-w-[110px] truncate text-[10px] text-[#9ca3af]">
                        from {u.inviter_username}
                      </p>
                    )}
                  </div>
                ) : (
                  <span className="text-[12px] text-[#9ca3af]">—</span>
                )}
              </AdminTd>
              <AdminTd nowrap>
                <span className="font-semibold tabular-nums text-[#111827]">
                  {u.today_completed ?? u.today_order_count ?? 0}/{u.daily_limit ?? 30}
                </span>
              </AdminTd>
              <AdminTd>
                <LuckyCutList user={u} money={money} />
              </AdminTd>
              <AdminTd nowrap>
                <span className="text-[12px] text-[#374151]">{u.level_name || '—'}</span>
              </AdminTd>
              <AdminTd nowrap>
                <span className="font-semibold tabular-nums text-[#111827]">{money(u.available_balance)}</span>
                {Number(u.frozen_balance) > 0 && (
                  <p className="text-[11px] font-semibold tabular-nums text-[#9a5b00]">
                    Frozen {money(u.frozen_balance)}
                  </p>
                )}
              </AdminTd>
              <AdminTd nowrap>
                <div className="flex items-center gap-1">
                  <StatusPill status={u.account_status} />
                  {u.pending_gift_id && (
                    <span className="text-[10px] font-semibold text-[#b45309]" title="Gift pending">
                      Gift
                    </span>
                  )}
                </div>
              </AdminTd>
              <AdminTd stickyRight nowrap className="text-right">
                <div className="inline-flex items-center gap-0.5">
                  {u.role === 'customer' && can('users.gift') && (
                    <button
                      type="button"
                      onClick={() => openGift(u)}
                      className="rounded p-1 text-[var(--color-brand)] hover:bg-[#fff1f0]"
                      title="Inject gift"
                    >
                      <Gift size={15} strokeWidth={1.75} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMenuUser(u)}
                    className="rounded p-1 text-[#6b7280] hover:bg-[#f3f4f6]"
                    title={t('users.operate')}
                  >
                    <MoreHorizontal size={16} />
                  </button>
                </div>
              </AdminTd>
            </tr>
          ))}
          {users.length === 0 && (
            <tr>
              <td colSpan={12} className="px-4 py-10 text-center text-[13px] text-[#9ca3af]">
                No users found
              </td>
            </tr>
          )}
        </tbody>
      </AdminTable>
      <AdminPager page={page} total={total} limit={pageSize} onPage={setPage} />
    </AdminListShell>

      {menuUser && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <button
            type="button"
            className="absolute inset-0 bg-[#0f1c1a]/45"
            aria-label={t('common.close')}
            onClick={() => setMenuUser(null)}
          />
          <div className="relative w-full max-w-md animate-fade-up overflow-hidden rounded-t-2xl border border-[#e5e7eb] bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-[#111827]">{menuUser.username || menuUser.name}</p>
                <p className="text-[11px] text-[#9ca3af]">UID {displayUid(menuUser)}</p>
              </div>
              <button
                type="button"
                onClick={() => setMenuUser(null)}
                className="rounded-lg px-2 py-1 text-sm text-[#6b7280] hover:bg-[#f3f4f6]"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {can('users.balance') && (
                <OpBtn color="bg-[#ef4444]" onClick={() => openAction('balance', menuUser)}>
                  {t('users.op.balance')}
                </OpBtn>
              )}
              {can('users.edit') && (
                <OpBtn color="bg-[#38bdf8]" onClick={() => openAction('account', menuUser)}>
                  {t('users.op.account')}
                </OpBtn>
              )}
              {can('users.password') && (
                <OpBtn color="bg-[#8b5cf6]" onClick={() => openAction('loginPwd', menuUser)}>
                  {t('users.op.loginPwd')}
                </OpBtn>
              )}
              {can('users.password') && (
                <OpBtn color="bg-[#64748b]" onClick={() => openAction('txnPwd', menuUser)}>
                  {t('users.op.txnPwd')}
                </OpBtn>
              )}
              <OpBtn color="bg-[#3b82f6]" onClick={() => openAction('regInfo', menuUser)}>
                {t('users.op.regInfo')}
              </OpBtn>
              {menuUser.role === 'customer' && can('users.bank') && (
                <OpBtn color="bg-[#14b8a6]" onClick={() => openAction('bank', menuUser)}>
                  {t('users.op.bank')}
                </OpBtn>
              )}
              {can('users.tasks') && (
                <OpBtn color="bg-[#7c3aed]" onClick={() => openAction('tasks', menuUser)}>
                  {t('users.op.tasks')}
                </OpBtn>
              )}
              {can('users.level') && (
                <OpBtn color="bg-[#f97316]" onClick={() => openAction('level', menuUser)}>
                  {t('users.op.level')}
                </OpBtn>
              )}
              {menuUser.role === 'customer' && can('users.delete') && (
                <OpBtn color="bg-[#dc2626]" onClick={() => openAction('delete', menuUser)}>
                  {t('users.op.delete')}
                </OpBtn>
              )}
              {menuUser.role === 'customer' && can('notifications.send') && (
                <OpBtn
                  color="bg-[#111827]"
                  onClick={() => {
                    const u = menuUser;
                    setMenuUser(null);
                    navigate(
                      `/admin/notifications?user_id=${u.id}&name=${encodeURIComponent(u.username || u.name || '')}`
                    );
                  }}
                >
                  {t('users.op.notify')}
                </OpBtn>
              )}
            </div>
            {can('users.edit') && (
            <div className="mt-3 flex gap-2 border-t border-[#f3f4f6] pt-3">
              {menuUser.account_status === 'active' ? (
                <button
                  type="button"
                  onClick={() => {
                    const u = menuUser;
                    setMenuUser(null);
                    quickStatus(u, 'frozen');
                  }}
                  className="flex-1 rounded-lg border border-[#e5e7eb] py-2 text-[12px] font-semibold text-[#374151] hover:bg-[#f9fafb]"
                >
                  {t('users.op.freeze')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const u = menuUser;
                    setMenuUser(null);
                    quickStatus(u, 'active');
                  }}
                  className="flex-1 rounded-lg border border-[#e5e7eb] py-2 text-[12px] font-semibold text-[#374151] hover:bg-[#f9fafb]"
                >
                  {menuUser.account_status === 'frozen' ? t('users.op.unfreeze') : t('users.op.activate')}
                </button>
              )}
              {menuUser.account_status !== 'banned' && (
                <button
                  type="button"
                  onClick={() => {
                    const u = menuUser;
                    setMenuUser(null);
                    quickStatus(u, 'banned');
                  }}
                  className="flex-1 rounded-lg border border-[#fecaca] py-2 text-[12px] font-semibold text-[#9b1c1c] hover:bg-[#fef2f2]"
                >
                  {t('users.op.ban')}
                </button>
              )}
            </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={!!actionType && actionType !== 'bank'}
        title={
          {
            balance: t('users.op.balance'),
            account: t('users.op.account'),
            loginPwd: t('users.op.loginPwd'),
            txnPwd: t('users.op.txnPwd'),
            regInfo: t('users.op.regInfo'),
            tasks: t('users.op.tasks'),
            level: t('users.op.level'),
            delete: t('users.op.delete'),
          }[actionType] || t('users.operate')
        }
        subtitle={
          actionUser
            ? actionType === 'tasks'
              ? `User: ${actionUser.username || actionUser.name}`
              : `${actionUser.username || actionUser.name}`
            : ''
        }
        onClose={closeAction}
      >
        {actionType === 'regInfo' && actionUser && (
          <div className="space-y-2 text-sm">
            <InfoRow label="UID" value={displayUid(actionUser)} />
            <InfoRow label="Name" value={actionUser.name} />
            <InfoRow label="Username" value={actionUser.username} />
            <InfoRow label="Email" value={actionUser.email} />
            <InfoRow label="Phone" value={actionUser.phone || '—'} />
            <InfoRow label="Invite" value={actionUser.invite_code || '—'} />
            <InfoRow label="Used invite code" value={actionUser.used_invite_code || '—'} />
            <InfoRow label="Level" value={actionUser.level_name || '—'} />
            <InfoRow label="Balance" value={money(actionUser.available_balance)} />
            <InfoRow label="Status" value={actionUser.account_status || 'active'} />
            <InfoRow
              label="Registered"
              value={actionUser.created_at ? new Date(actionUser.created_at).toLocaleString() : '—'}
            />
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={closeAction}
                className="rounded-lg bg-[var(--color-brand)] px-4 py-2 text-sm font-semibold text-white"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        )}

        {actionType === 'tasks' && actionUser && (
          <form onSubmit={handleActionSubmit} className="space-y-4">
            <p className="text-[13px] leading-relaxed text-[#4b5563]">
              Change how many tasks show as completed in this cycle (matches Task counts in Settings).
              Pending is calculated automatically. No commission is credited or removed.
            </p>
            <div className="grid grid-cols-3 gap-3">
              <label className="block space-y-1.5">
                <span className="block text-[12px] font-semibold text-[#6b7280]">Task total</span>
                <input
                  type="number"
                  min="1"
                  value={tasksForm.daily_limit}
                  onChange={(e) => {
                    const daily_limit = e.target.value;
                    const total = Math.max(1, Number(daily_limit) || 1);
                    const completed = Math.min(Number(tasksForm.completed_count) || 0, total);
                    setTasksForm({ daily_limit, completed_count: String(completed) });
                  }}
                  className="input"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="block text-[12px] font-semibold text-[#6b7280]">Completed</span>
                <input
                  required
                  type="number"
                  min="0"
                  max={Number(tasksForm.daily_limit) || undefined}
                  value={tasksForm.completed_count}
                  onChange={(e) => {
                    const total = Math.max(1, Number(tasksForm.daily_limit) || 1);
                    const raw = e.target.value;
                    const n = Math.max(0, Math.min(Number(raw) || 0, total));
                    setTasksForm({ ...tasksForm, completed_count: raw === '' ? '' : String(n) });
                  }}
                  className="input !bg-white"
                  autoFocus
                />
              </label>
              <label className="block space-y-1.5">
                <span className="block text-[12px] font-semibold text-[#6b7280]">Pending</span>
                <input
                  readOnly
                  tabIndex={-1}
                  value={Math.max(
                    0,
                    (Number(tasksForm.daily_limit) || 0) - (Number(tasksForm.completed_count) || 0)
                  )}
                  className="input !cursor-default !bg-[#f3f4f6] !text-[#6b7280]"
                />
              </label>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={actionSaving}
                className="rounded-lg bg-[var(--color-brand)] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
              >
                {actionSaving ? t('common.saving') : t('common.save')}
              </button>
              <button
                type="button"
                onClick={closeAction}
                className="rounded-lg border border-[#e5e7eb] bg-white px-5 py-2.5 text-sm font-semibold text-[#374151] hover:bg-[#f9fafb]"
              >
                {t('common.cancel')}
              </button>
            </div>
          </form>
        )}

        {actionType === 'delete' && actionUser && (
          <div className="space-y-4">
            <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-[13px] text-[#9b1c1c]">
              {t('users.deleteWarn')}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeAction}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[#6b7280] hover:bg-[#f3f4f6]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                disabled={actionSaving}
                onClick={handleActionSubmit}
                className="rounded-lg bg-[#dc2626] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {actionSaving ? t('common.saving') : t('common.delete')}
              </button>
            </div>
          </div>
        )}
        {actionType && actionType !== 'regInfo' && actionType !== 'bank' && actionType !== 'tasks' && actionType !== 'delete' && (
          <form onSubmit={handleActionSubmit} className="space-y-3">
            {actionType === 'balance' && (
              <>
                <p className="text-[12px] text-[#6b7280]">
                  Current: <span className="font-semibold text-[#111827]">{money(actionUser?.available_balance)}</span>
                </p>
                <Field label="Direction">
                  <select
                    value={balanceForm.direction}
                    onChange={(e) => setBalanceForm({ ...balanceForm, direction: e.target.value })}
                    className="input"
                  >
                    <option value="credit">Add (credit)</option>
                    <option value="debit">Deduct (debit)</option>
                  </select>
                </Field>
                <Field label="Amount">
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={balanceForm.amount}
                    onChange={(e) => setBalanceForm({ ...balanceForm, amount: e.target.value })}
                    className="input"
                  />
                </Field>
                <Field label="Note">
                  <input
                    value={balanceForm.note}
                    onChange={(e) => setBalanceForm({ ...balanceForm, note: e.target.value })}
                    className="input"
                    placeholder="optional"
                  />
                </Field>
              </>
            )}
            {actionType === 'account' && (
              <>
                <Field label="Name">
                  <input
                    required
                    value={accountForm.name}
                    onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
                    className="input"
                  />
                </Field>
                <Field label="Username">
                  <input
                    value={accountForm.username}
                    onChange={(e) => setAccountForm({ ...accountForm, username: e.target.value })}
                    className="input"
                  />
                </Field>
                <Field label="Email">
                  <input
                    required
                    type="email"
                    value={accountForm.email}
                    onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })}
                    className="input"
                  />
                </Field>
                <Field label="Phone">
                  <input
                    value={accountForm.phone}
                    onChange={(e) => setAccountForm({ ...accountForm, phone: e.target.value })}
                    className="input"
                  />
                </Field>
              </>
            )}
            {(actionType === 'loginPwd' || actionType === 'txnPwd') && (
              <Field label="New password">
                <input
                  required
                  minLength={4}
                  type="text"
                  value={pwdForm.password}
                  onChange={(e) => setPwdForm({ password: e.target.value })}
                  className="input"
                  placeholder="at least 4 characters"
                />
              </Field>
            )}
            {actionType === 'level' && (
              <Field label="Level">
                <select
                  required
                  value={levelForm.level_id}
                  onChange={(e) => setLevelForm({ level_id: e.target.value })}
                  className="input"
                >
                  <option value="">Select level</option>
                  {levels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name || l.code}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeAction}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[#6b7280] hover:bg-[#f3f4f6]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={actionSaving}
                className="rounded-lg bg-[var(--color-brand)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {actionSaving ? t('common.saving') : t('common.save')}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={bankOpen}
        title={t('users.op.bank')}
        subtitle={bankUser ? `${bankUser.username || bankUser.name}` : ''}
        onClose={() => {
          setBankOpen(false);
          setBankUser(null);
        }}
      >
        <form onSubmit={handleBankSubmit} className="space-y-4">
          <Field label="Bank name">
            <input
              required
              value={bankForm.bank_name}
              onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })}
              className="input"
              placeholder="KBZ / Mizuho / any bank name"
            />
          </Field>
          <Field label="Branch name (optional)">
            <input
              value={bankForm.branch_name}
              onChange={(e) => setBankForm({ ...bankForm, branch_name: e.target.value })}
              className="input"
              placeholder="Branch name"
            />
          </Field>
          <Field label="Account holder">
            <input
              required
              autoFocus
              value={bankForm.account_holder}
              onChange={(e) => setBankForm({ ...bankForm, account_holder: e.target.value })}
              className="input"
              placeholder="Account holder name"
            />
          </Field>
          <Field label="Account number">
            <input
              required
              value={bankForm.account_number}
              onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })}
              className="input"
              placeholder="Account number"
              inputMode="numeric"
            />
          </Field>
          <Field label="Status">
            <select
              value={bankForm.status}
              onChange={(e) => setBankForm({ ...bankForm, status: e.target.value })}
              className="input"
            >
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setBankOpen(false);
                setBankUser(null);
              }}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-[#6b7280] hover:bg-[#f3f4f6]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={bankSaving}
              className="rounded-lg bg-[var(--color-brand)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {bankSaving ? t('common.saving') : t('users.saveBank')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={open} title={editing ? t('users.editUser') : t('users.newUser')} onClose={() => setOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Field label="Name">
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input"
            />
          </Field>
          <Field label="Username">
            <input
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="input"
              placeholder="login username"
            />
          </Field>
          <Field label="Email">
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input"
            />
          </Field>
          <Field label="Phone">
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input"
              placeholder="+95…"
            />
          </Field>
          <Field label={editing ? 'Password (optional)' : 'Password'}>
            <input
              type="password"
              required={!editing}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="input"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            {isSuper ? (
              <Field label="Role">
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="input"
                >
                  <option value="customer">Customer</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
              </Field>
            ) : (
              <Field label="Role">
                <input className="input" value="Customer" disabled />
              </Field>
            )}
            <Field label="Account status">
              <select
                value={form.account_status}
                onChange={(e) => setForm({ ...form, account_status: e.target.value })}
                className="input"
              >
                <option value="active">Active</option>
                <option value="frozen">Frozen</option>
                <option value="banned">Banned</option>
                <option value="inactive">Inactive</option>
              </select>
            </Field>
          </div>
          <Field label="VIP Level">
            <select
              value={form.level_id}
              onChange={(e) => setForm({ ...form, level_id: e.target.value })}
              className="input"
            >
              <option value="">—</option>
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          {editing?.invite_code && (
            <div className="rounded-xl bg-[#fff1f0] px-3 py-2 text-sm">
              <span className="text-[#6b7280]">Invite code · </span>
              <code className="font-bold text-[var(--color-brand)]">{editing.invite_code}</code>
              {editing.used_invite_code && (
                <span className="mt-1 block text-[11px] text-[#6b7280]">
                  Used invite: <strong>{editing.used_invite_code}</strong>
                </span>
              )}
            </div>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-xl px-4 py-2.5 text-sm">
              {t('common.cancel')}
            </button>
            <button type="submit" className="rounded-xl bg-[var(--color-brand)] px-4 py-2.5 text-sm font-bold text-white">
              {t('users.saveUser')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={giftOpen}
        xwide
        title={t('users.addInjection')}
        subtitle={`» UID:${displayUid(giftUser)} · ${giftUser?.username || giftUser?.name || ''}`}
        onClose={() => setGiftOpen(false)}
      >
        <form onSubmit={handleGiftSubmit} className="space-y-4">
          {editingGift && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#fff1f0] px-3 py-2 text-[12px]">
              <span className="font-bold text-[#9b1c1c]">
                {t('users.giftEditing').replace('{slot}', editingGift.injection_orders)}
              </span>
              <button
                type="button"
                className="font-bold text-[#374151]"
                onClick={() => {
                  setEditingGift(null);
                  setGiftForm({ ...emptyGift });
                }}
              >
                {t('common.cancel')}
              </button>
            </div>
          )}
          <Field label="Injection orders">
            <input
              type="number"
              min={0}
              max={100}
              disabled={editingGift?.status === 'used'}
              value={giftForm.injection_orders}
              onChange={(e) => setGiftForm({ ...giftForm, injection_orders: e.target.value })}
              className="input disabled:bg-[#f3f4f6]"
            />
            <p className="mt-1 text-[11px] text-[#6b7280]">
              0 = the smallest free slot (1, 2, 3 …) — never skips empty slots. For slots 4, 7, 9 enter those
              numbers explicitly.
            </p>
          </Field>

          <Field label="Injection cost (USD)">
            <input
              type="number"
              min={0}
              step={0.01}
              required
              value={giftForm.injection_cost}
              onChange={(e) => {
                const v = e.target.value;
                setGiftForm({ ...giftForm, injection_cost: v, product_id: '' });
              }}
              className="input"
              placeholder="USD the customer must deposit"
            />
            <p className="mt-1 text-[10px] text-[#6b7280]">
              Customer must deposit <strong>{formatKs(cost || 0)}</strong> before submitting this Lucky Gift.
            </p>
          </Field>

          <div>
            {selectedProduct && (
              <div className="mb-2 flex items-center gap-3 rounded-xl border border-[var(--color-brand)]/30 bg-[#fff1f0] p-2">
                <ProductImage
                  src={selectedProduct.image_url}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-lg"
                  imgClassName="h-full w-full rounded-lg object-cover"
                />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase text-[#9b1c1c]">Lucky Gift product</p>
                  <p className="truncate text-[13px] font-extrabold text-[#111827]">{selectedProduct.name}</p>
                  <p className="text-[12px] font-bold text-[var(--color-brand)]">
                    {formatKs(giftForm.snap_catalog ? lockedPreview : selectedProduct.price)}
                  </p>
                </div>
              </div>
            )}
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="text-[12px] font-medium">
                Product · ~{formatKs(productTarget || lockedPreview)}
              </p>
              <label className="flex items-center gap-1 text-[10px] text-[#6b7280]">
                <input
                  type="checkbox"
                  checked={giftForm.snap_catalog}
                  onChange={(e) => setGiftForm({ ...giftForm, snap_catalog: e.target.checked })}
                />
                Snap price
              </label>
            </div>
            <div className="flex gap-1.5 overflow-x-auto rounded-lg border border-black/10 bg-[#fafafa] p-1">
              <button
                type="button"
                onClick={() => setGiftForm({ ...giftForm, product_id: '' })}
                className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-md border ${
                  !giftForm.product_id ? 'border-[var(--color-brand)] bg-[#fff1f0]' : 'border-transparent bg-white'
                }`}
                title="Auto nearest"
              >
                <span className="text-[8px] font-bold text-[#6b7280]">AUTO</span>
                <span className="text-[9px] font-extrabold text-[var(--color-brand)]">
                  {Number(productTarget || lockedPreview).toFixed(0)}
                </span>
              </button>
              {matchedProducts.map((p) => {
                const active = String(giftForm.product_id) === String(p.id);
                const showPrice = giftForm.snap_catalog && active ? lockedPreview : p.price;
                return (
                  <button
                    key={p.id}
                    type="button"
                    title={`${p.name} · ${formatKs(p.price)}`}
                    onClick={() => setGiftForm({ ...giftForm, product_id: String(p.id) })}
                    className={`flex h-12 w-[4.25rem] shrink-0 items-center gap-1 overflow-hidden rounded-md border bg-white pr-1 ${
                      active ? 'border-[var(--color-brand)]' : 'border-transparent'
                    }`}
                  >
                    <ProductImage
                      src={p.image_url}
                      alt=""
                      className="h-12 w-10 shrink-0"
                      imgClassName="h-full w-full object-cover"
                    />
                    <span className="truncate text-[9px] font-extrabold leading-tight text-[var(--color-brand)]">
                      {Number(showPrice).toFixed(0)}
                    </span>
                  </button>
                );
              })}
              {matchedProducts.length === 0 && (
                <span className="px-2 py-3 text-[10px] text-[#9ca3af]">No match</span>
              )}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Commission type">
              <select
                value={giftForm.commission_type}
                onChange={(e) => setGiftForm({ ...giftForm, commission_type: e.target.value })}
                className="input"
              >
                <option value="percent">Percent (%)</option>
                <option value="fixed">Fixed (USD)</option>
              </select>
            </Field>
            <Field label="Commission">
              <input
                type="number"
                min={0}
                step={0.01}
                value={giftForm.commission}
                onChange={(e) => setGiftForm({ ...giftForm, commission: e.target.value })}
                className="input"
                placeholder="Rate % or fixed USD"
              />
            </Field>
          </div>

          <div className="flex justify-center gap-3 pt-1">
            <button
              type="submit"
              disabled={giftSaving}
              className="min-w-[110px] rounded-lg bg-[#1f6f5b] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {giftSaving ? '…' : editingGift ? t('users.giftSave') : t('common.submit')}
            </button>
            <button
              type="button"
              onClick={() => setGiftOpen(false)}
              className="min-w-[110px] rounded-lg bg-[var(--color-brand)] px-5 py-2.5 text-sm font-bold text-white"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>

        <div className="mt-6 border-t border-black/5 pt-4">
          <p className="mb-2 text-[12px] font-extrabold uppercase tracking-wide text-[#374151]">
            Injection orders
          </p>
          <div className="overflow-x-auto rounded-xl border border-black/5">
            <table className="min-w-full text-left text-[11px]">
              <thead className="bg-[#f9fafb] text-[#6b7280]">
                <tr>
                  <th className="px-2 py-2">ID</th>
                  <th className="px-2 py-2">Orders</th>
                  <th className="px-2 py-2">Deposit</th>
                  <th className="px-2 py-2">Product</th>
                  <th className="px-2 py-2">Snap</th>
                  <th className="px-2 py-2">Commission</th>
                  <th className="px-2 py-2">Done?</th>
                  <th className="px-2 py-2">Status</th>
                  <th className="px-2 py-2">Created</th>
                  <th className="px-2 py-2">{t('users.operate')}</th>
                </tr>
              </thead>
              <tbody>
                {injections.map((row) => (
                  <tr key={row.id} className="border-t border-black/5">
                    <td className="px-2 py-2">{row.id}</td>
                    <td className="px-2 py-2">#{row.injection_orders}</td>
                    <td className="px-2 py-2 font-bold text-[#b45309]">{formatKs(row.injection_cost)}</td>
                    <td className="max-w-[140px] px-2 py-2">
                      <span className="flex items-center gap-1">
                        <ProductImage
                          src={row.product_image}
                          alt=""
                          className="h-8 w-8 shrink-0 rounded"
                          imgClassName="h-full w-full rounded object-cover"
                        />
                        <span className="truncate">{row.product_name || '—'}</span>
                      </span>
                    </td>
                    <td className="px-2 py-2">{row.snap_catalog ? 'Yes' : 'No'}</td>
                    <td className="px-2 py-2">
                      {row.commission_type === 'fixed'
                        ? formatKs(row.commission_value)
                        : `${row.commission_value}%`}
                    </td>
                    <td className="px-2 py-2">{row.completed ? 'Yes' : 'No'}</td>
                    <td className="px-2 py-2 capitalize">{row.status}</td>
                    <td className="px-2 py-2">{new Date(row.created_at).toLocaleString()}</td>
                    <td className="px-2 py-2">
                      {!row.completed && row.status !== 'cancelled' && (
                        <span className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => startEditGift(row)}
                            className="font-bold text-[var(--color-brand)]"
                          >
                            {t('users.giftEdit')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGift(giftUser, row)}
                            className="font-bold text-[#9b1c1c]"
                          >
                            {t('users.giftDelete')}
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {injections.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-2 py-6 text-center text-[#9ca3af]">
                      No record.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>
    </>
  );
}

function LuckyCutList({ user, money }) {
  const raw = user?.lucky_cuts;
  const rows = Array.isArray(raw) ? raw.filter((r) => r && !r.completed) : [];
  if (!rows.length) {
    return <span className="text-[#9ca3af]">—</span>;
  }
  return (
    <div className="space-y-0.5">
      {rows.map((r) => {
        const pending = r.status === 'pending';
        return (
          <p
            key={r.id}
            className={`whitespace-nowrap text-[12px] font-semibold tabular-nums ${
              pending ? 'text-[#b45309]' : 'text-[#6b7280]'
            }`}
            title={pending ? 'Pending' : 'Opened'}
          >
            #{r.slot} · {money(r.cost)}
          </p>
        );
      })}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="mb-0.5 block text-[12px] font-semibold text-[#6b7280]">{label}</span>
      {children}
    </label>
  );
}

function OpBtn({ color, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${color} min-h-11 rounded-lg px-2 py-2.5 text-center text-[12px] font-bold text-white shadow-sm hover:brightness-110`}
    >
      {children}
    </button>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[#f3f4f6] py-1.5 last:border-0">
      <span className="text-[12px] text-[#9ca3af]">{label}</span>
      <span className="text-right text-[13px] font-semibold text-[#111827]">{value}</span>
    </div>
  );
}

function OnlineDot({ on }) {
  const online = Boolean(on);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
        online ? 'bg-[#ecfdf3] text-[#0f6b3c]' : 'bg-[#f3f4f6] text-[#6b7280]'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-[#16a34a]' : 'bg-[#9ca3af]'}`} />
      {online ? 'Online' : 'Offline'}
    </span>
  );
}

function StatusPill({ status }) {
  const map = {
    active: 'bg-[#ecfdf3] text-[#0f6b3c]',
    frozen: 'bg-[#fff7ed] text-[#9a5b00]',
    banned: 'bg-[#fef2f2] text-[#9b1c1c]',
    inactive: 'bg-[#f3f4f6] text-[#6b7280]',
  };
  const key = status || 'active';
  return (
    <span className={`inline-flex rounded px-1.5 py-0.5 text-[11px] font-bold capitalize ${map[key] || map.inactive}`}>
      {key}
    </span>
  );
}

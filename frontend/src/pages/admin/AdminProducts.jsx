import { useEffect, useMemo, useRef, useState } from 'react';
import { usePageParam } from '../../hooks/usePageParam';
import { ImagePlus, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { catalogApi } from '../../services/api';
import { formatKs } from '../../utils/money';
import ProductImage from '../../components/ProductImage';
import Modal from '../../components/Modal';
import AdminListShell, { AdminPager, AdminTable, AdminTd, AdminTh } from '../../components/admin/AdminListShell';
import { useAdminI18n } from '../../context/AdminI18nContext';

const emptyForm = {
  name: '',
  sku: '',
  category: 'General',
  price: '8',
  image_url: '',
  sort_order: 0,
  is_active: true,
};

const limit = 24;

export default function AdminProducts() {
  const { t } = useAdminI18n();
  const fileRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = usePageParam();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [active, setActive] = useState('');
  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState(() => new Set());
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [saving, setSaving] = useState(false);
  const [productUrl, setProductUrl] = useState('');
  const [shopUrl, setShopUrl] = useState('');
  const [serpKey, setSerpKey] = useState('');
  const [importing, setImporting] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await catalogApi.list({
          page,
          limit,
          search: search.trim(),
          category,
          active,
        });
        if (cancelled) return;
        setRows(res.data.data || []);
        setTotal(res.data.total || 0);
        setCategories(res.data.categories || []);
        setSelected(new Set());
        setError('');
      } catch (e) {
        if (!cancelled) setError(e.response?.data?.message || 'Failed to load');
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [page, search, category, active, tick]);

  const pageIds = useMemo(() => rows.map((row) => row.id), [rows]);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setFormOpen(false);
  }

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setFormOpen(true);
    setOk('');
    setError('');
  }

  function startEdit(p) {
    setEditingId(p.id);
    setForm({
      name: p.name || '',
      sku: p.sku || '',
      category: p.category || 'General',
      price: String(p.price ?? 8),
      image_url: p.image_url || '',
      sort_order: p.sort_order ?? 0,
      is_active: p.is_active !== false,
    });
    setFormOpen(true);
    setOk('');
    setError('');
  }

  function onPickFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file');
      return;
    }
    if (file.size > 1.8 * 1024 * 1024) {
      setError('Image must be under 1.8MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((f) => ({ ...f, image_url: String(reader.result || '') }));
      setError('');
    };
    reader.onerror = () => setError('Failed to read image');
    reader.readAsDataURL(file);
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setOk('');
    const price = Number(form.price);
    if (!form.name.trim()) {
      setError('Name is required');
      return;
    }
    if (!Number.isFinite(price) || price < 8) {
      setError('Price must be at least $8');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        price,
        sort_order: Number(form.sort_order) || 0,
      };
      if (editingId) {
        await catalogApi.update(editingId, payload);
        setOk(t('products.saved'));
      } else {
        await catalogApi.create(payload);
        setOk(t('products.added'));
      }
      resetForm();
      setPage(1);
      setTick((n) => n + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  function reload() {
    setTick((n) => n + 1);
  }

  async function remove(id) {
    if (!window.confirm(t('products.confirmDelete'))) return;
    try {
      await catalogApi.remove(id);
      if (editingId === id) resetForm();
      setOk(t('products.deleted', { count: 1 }));
      if (rows.length === 1 && page > 1) setPage(page - 1);
      else reload();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete');
    }
  }

  async function removeSelected() {
    const ids = [...selected];
    if (!ids.length) return;
    if (!window.confirm(t('products.confirmBulk', { count: ids.length }))) return;
    try {
      const res = await catalogApi.bulkRemove(ids);
      setOk(t('products.deleted', { count: res.data.deleted || ids.length }));
      setSelected(new Set());
      if (rows.length === ids.length && page > 1) setPage(page - 1);
      else reload();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete');
    }
  }

  function toggle(id) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function togglePage() {
    setSelected((current) => {
      const next = new Set(current);
      if (allOnPage) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  }

  async function importLink(e) {
    e.preventDefault();
    setImporting(true);
    setError('');
    setOk('');
    try {
      const res = await catalogApi.importLink(productUrl.trim());
      if (res.data.needs_price) {
        const found = res.data.data || {};
        setForm({
          ...emptyForm,
          name: found.name || '',
          category: found.category || 'General',
          image_url: found.image_url || '',
          price: '',
        });
        setEditingId(null);
        setProductUrl('');
        setImportOpen(false);
        setFormOpen(true);
        setError(res.data.message || 'Type the USD price, then save');
        return;
      }
      setOk(res.data.message || 'Product saved');
      setProductUrl('');
      setImportOpen(false);
      setPage(1);
      reload();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not read that product link');
    } finally {
      setImporting(false);
    }
  }

  async function importShopify(e) {
    e.preventDefault();
    setImporting(true);
    setError('');
    setOk('');
    try {
      const res = await catalogApi.importShopify({ shop: shopUrl.trim(), replace_seed: true });
      const d = res.data.data || {};
      setOk(res.data.message || `Imported ${d.fetched || 0} Shopify products`);
      setImportOpen(false);
      setPage(1);
      reload();
    } catch (err) {
      setError(err.response?.data?.message || 'Shopify import failed');
    } finally {
      setImporting(false);
    }
  }

  async function importAmazon(e) {
    e.preventDefault();
    setImporting(true);
    setError('');
    setOk('');
    try {
      const res = await catalogApi.importAmazon({ api_key: serpKey.trim() });
      setOk(res.data.message || 'Amazon catalog imported');
      setImportOpen(false);
      setPage(1);
      reload();
    } catch (err) {
      setError(err.response?.data?.message || 'Amazon import failed');
    } finally {
      setImporting(false);
    }
  }

  async function importFakeApi() {
    setImporting(true);
    setError('');
    setOk('');
    try {
      const res = await catalogApi.importFakeApi();
      setOk(res.data.message || 'FakeAPI products imported');
      setImportOpen(false);
      setPage(1);
      reload();
    } catch (err) {
      setError(err.response?.data?.message || 'FakeAPI import failed');
    } finally {
      setImporting(false);
    }
  }

  const alert = (
    <>
      {error && <div className="rounded-lg bg-[#fde8e8] px-3 py-2 text-[13px] text-[#9b1c1c]">{error}</div>}
      {ok && <div className="rounded-lg bg-[#e5f7ed] px-3 py-2 text-[13px] text-[#0f6b3c]">{ok}</div>}
    </>
  );

  const cards = rows.map((p) => (
    <article key={p.id} className="rounded-lg border border-[#e5e7eb] bg-white p-3">
      <div className="flex gap-3">
        <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} className="mt-1 h-4 w-4" />
        <ProductImage src={p.image_url} alt="" className="h-14 w-14 shrink-0 rounded-lg" imgClassName="h-14 w-14 object-cover" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-[#111827]">{p.name}</p>
          <p className="truncate text-[11px] text-[#9ca3af]">{p.sku || '—'}</p>
          <p className="mt-1 text-[12px] text-[#6b7280]">{p.category || '—'}</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="font-bold">{formatKs(p.price)}</span>
            <Status active={p.is_active} label={p.is_active ? t('products.active') : t('products.hidden')} />
          </div>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={() => startEdit(p)} className="rounded-lg bg-[#f3f4f6] px-3 py-1.5 text-[12px] font-semibold">
          {t('products.edit')}
        </button>
        <button type="button" onClick={() => remove(p.id)} className="rounded-lg bg-[#fde8e8] px-3 py-1.5 text-[12px] font-semibold text-[#9b1c1c]">
          {t('products.delete')}
        </button>
      </div>
    </article>
  ));

  return (
    <>
      <AdminListShell
        title={t('products.title')}
        description={t('products.desc')}
        count={total}
        alert={alert}
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#e5e7eb] bg-white px-3 text-[13px] font-semibold"
            >
              <Upload size={15} /> {t('products.import')}
            </button>
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--color-brand)] px-3 text-[13px] font-bold text-white"
            >
              <Plus size={15} /> {t('products.add')}
            </button>
          </div>
        }
        toolbar={
          <>
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="min-w-[180px] rounded-md border border-[#e5e7eb] px-3 py-2 text-[13px] outline-none"
              placeholder={t('products.search')}
            />
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#e5e7eb] bg-white px-2 py-2 text-[13px]"
            >
              <option value="">{t('products.allCategories')}</option>
              {categories.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <select
              value={active}
              onChange={(e) => {
                setActive(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#e5e7eb] bg-white px-2 py-2 text-[13px]"
            >
              <option value="">{t('products.statusAll')}</option>
              <option value="1">{t('products.active')}</option>
              <option value="0">{t('products.hidden')}</option>
            </select>
            {selected.size > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold text-[#374151]">{t('products.selected', { count: selected.size })}</span>
                <button
                  type="button"
                  onClick={removeSelected}
                  className="rounded-md bg-[#9b1c1c] px-3 py-2 text-[12px] font-bold text-white"
                >
                  {t('products.deleteSelected')}
                </button>
                <button type="button" onClick={() => setSelected(new Set())} className="text-[12px] font-semibold text-[#6b7280]">
                  {t('products.clear')}
                </button>
              </div>
            )}
          </>
        }
      >
        <AdminTable minWidth="820px" cards={cards}>
          <thead>
            <tr>
              <AdminTh className="w-10">
                <input type="checkbox" checked={allOnPage} onChange={togglePage} aria-label="Select page" />
              </AdminTh>
              <AdminTh>Product</AdminTh>
              <AdminTh>{t('products.category')}</AdminTh>
              <AdminTh>Price</AdminTh>
              <AdminTh>Status</AdminTh>
              <AdminTh />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="group hover:bg-[#f9fafb]">
                <AdminTd>
                  <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} aria-label={p.name} />
                </AdminTd>
                <AdminTd>
                  <div className="flex items-center gap-3">
                    <ProductImage
                      src={p.image_url}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-lg"
                      imgClassName="h-12 w-12 object-cover"
                    />
                    <div className="min-w-0">
                      <p className="max-w-[280px] truncate font-semibold text-[#111827]">{p.name}</p>
                      <p className="truncate text-[11px] text-[#9ca3af]">{p.sku || '—'}</p>
                    </div>
                  </div>
                </AdminTd>
                <AdminTd className="text-[#6b7280]">{p.category || '—'}</AdminTd>
                <AdminTd nowrap className="font-bold">{formatKs(p.price)}</AdminTd>
                <AdminTd>
                  <Status active={p.is_active} label={p.is_active ? t('products.active') : t('products.hidden')} />
                </AdminTd>
                <AdminTd nowrap>
                  <div className="flex justify-end gap-1">
                    <button type="button" onClick={() => startEdit(p)} className="rounded-lg bg-[#f3f4f6] p-2 text-[#374151]" aria-label={t('products.edit')}>
                      <Pencil size={14} />
                    </button>
                    <button type="button" onClick={() => remove(p.id)} className="rounded-lg bg-[#fde8e8] p-2 text-[#9b1c1c]" aria-label={t('products.delete')}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </AdminTd>
              </tr>
            ))}
          </tbody>
        </AdminTable>
        {rows.length === 0 && <p className="px-4 py-8 text-center text-[13px] text-[#9ca3af]">{t('products.empty')}</p>}
        <AdminPager page={page} total={total} limit={limit} onPage={setPage} />
      </AdminListShell>

      <Modal
        open={formOpen}
        title={editingId ? t('products.editTitle') : t('products.addTitle')}
        onClose={resetForm}
        wide
      >
        {error && <div className="mb-3 rounded-lg bg-[#fff7ed] px-3 py-2 text-[13px] text-[#9a3412]">{error}</div>}
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium">{t('products.name')}</span>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium">{t('products.category')}</span>
            <input
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium">{t('products.price')}</span>
            <input
              type="number"
              min="8"
              step="0.01"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium">{t('products.sku')}</span>
            <input
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
            />
          </label>
          <div className="md:col-span-2">
            <span className="text-sm font-medium">{t('products.image')}</span>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickFile} />
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 text-sm font-semibold"
              >
                <ImagePlus size={16} /> {t('products.upload')}
              </button>
              {form.image_url && (
                <img src={form.image_url} alt="" className="h-16 w-16 rounded-xl object-cover" />
              )}
            </div>
            <input
              value={form.image_url.startsWith('data:') ? '' : form.image_url}
              onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              className="mt-2 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
              placeholder="https://..."
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="h-4 w-4"
            />
            {t('products.active')}
          </label>
          <button
            type="submit"
            disabled={saving}
            className="rounded-2xl bg-[var(--color-brand)] py-3 font-bold text-white disabled:opacity-60"
          >
            {saving ? t('common.saving') : editingId ? t('products.update') : t('products.add')}
          </button>
        </form>
      </Modal>

      <Modal open={importOpen} title={t('products.import')} onClose={() => setImportOpen(false)} wide>
        {error && <div className="mb-3 rounded-lg bg-[#fde8e8] px-3 py-2 text-[13px] text-[#9b1c1c]">{error}</div>}
        <form onSubmit={importLink} className="space-y-3">
          <h3 className="text-sm font-bold">{t('products.importLink')}</h3>
          <p className="text-xs text-[#6b7280]">{t('products.linkHint')}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={productUrl}
              onChange={(e) => setProductUrl(e.target.value)}
              className="flex-1 rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
              placeholder={t('products.linkPlaceholder')}
            />
            <button type="submit" disabled={importing} className="rounded-xl bg-[var(--color-brand)] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
              {importing ? t('products.importing') : t('products.importLink')}
            </button>
          </div>
        </form>
        <div className="my-4 border-t border-[#e5e7eb]" />
        <form onSubmit={importShopify} className="space-y-3">
          <h3 className="text-sm font-bold">{t('products.importShopify')}</h3>
          <p className="text-xs text-[#6b7280]">{t('products.shopHint')}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={shopUrl}
              onChange={(e) => setShopUrl(e.target.value)}
              className="flex-1 rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
              placeholder={t('products.shopUrl')}
            />
            <button type="submit" disabled={importing} className="rounded-xl bg-[#111827] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
              {importing ? t('products.importing') : t('products.importShopify')}
            </button>
          </div>
        </form>
        <div className="my-4 border-t border-[#e5e7eb]" />
        <div className="space-y-2">
          <h3 className="text-sm font-bold">{t('products.importFakeApi')}</h3>
          <p className="text-xs text-[#6b7280]">{t('products.fakeApiHint')}</p>
          <button
            type="button"
            disabled={importing}
            onClick={importFakeApi}
            className="rounded-xl border border-[#111827] px-4 py-2.5 text-sm font-bold text-[#111827] disabled:opacity-60"
          >
            {importing ? t('products.importing') : t('products.importFakeApi')}
          </button>
        </div>
        <div className="my-4 border-t border-[#e5e7eb]" />
        <form onSubmit={importAmazon} className="space-y-2">
          <h3 className="text-sm font-bold">{t('products.importAmazon')}</h3>
          <p className="text-xs text-[#6b7280]">{t('products.amazonHint')}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="password"
              autoComplete="off"
              value={serpKey}
              onChange={(e) => setSerpKey(e.target.value)}
              className="flex-1 rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
              placeholder={t('products.amazonKey')}
            />
            <button type="submit" disabled={importing} className="rounded-xl bg-[#111827] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
              {importing ? t('products.importing') : t('products.importAmazon')}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function Status({ active, label }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? 'bg-[#e5f7ed] text-[#0f6b3c]' : 'bg-[#f3f4f6] text-[#6b7280]'}`}>
      {label}
    </span>
  );
}

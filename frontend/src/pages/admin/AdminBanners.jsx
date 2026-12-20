import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Pencil, Trash2 } from 'lucide-react';
import { adminFinanceApi } from '../../services/api';
import { useAdminI18n } from '../../context/AdminI18nContext';

const emptyForm = {
  title: '',
  image_url: '',
  link_url: '',
  sort_order: 0,
  is_active: true,
};

export default function AdminBanners() {
  const { t } = useAdminI18n();
  const fileRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await adminFinanceApi.banners();
    setRows(res.data.data || []);
  }

  useEffect(() => {
    load().catch((e) => setError(e.response?.data?.message || 'Failed to load'));
  }, []);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function startEdit(b) {
    setEditingId(b.id);
    setForm({
      title: b.title || '',
      image_url: b.image_url || '',
      link_url: b.link_url || '',
      sort_order: b.sort_order ?? 0,
      is_active: b.is_active !== false,
    });
    setOk('');
    setError('');
  }

  function onPickFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG/PNG/WebP)');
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
    if (!form.image_url.trim()) {
      setError('Image URL or upload is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        sort_order: Number(form.sort_order) || 0,
      };
      if (editingId) {
        await adminFinanceApi.updateBanner(editingId, payload);
        setOk('Banner updated');
      } else {
        await adminFinanceApi.createBanner(payload);
        setOk('Banner created');
      }
      resetForm();
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this banner?')) return;
    setError('');
    try {
      await adminFinanceApi.deleteBanner(id);
      if (editingId === id) resetForm();
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('banners.title')}</h1>
        <p className="mt-1 text-sm text-[#0f1c1a]/55">
          Banner images shown under VIP levels · upload or paste an image URL
        </p>
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}
      {ok && <div className="rounded-xl bg-[#e5f7ed] px-4 py-3 text-sm text-[#0f6b3c]">{ok}</div>}

      <form onSubmit={submit} className="glass-panel space-y-3 rounded-2xl p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold">{editingId ? `Edit Banner #${editingId}` : 'Add Banner'}</h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-semibold text-[var(--color-brand)]">
              {t('banners.cancelEdit')}
            </button>
          )}
        </div>

        <label className="block text-sm">
          <span className="font-medium">Title</span>
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
            placeholder="Welcome Bonus"
          />
        </label>

        <div>
          <span className="text-sm font-medium">Image</span>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickFile} />
          <div className="mt-1 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 text-sm font-semibold"
            >
              <ImagePlus size={16} /> Upload image
            </button>
          </div>
          <input
            value={form.image_url.startsWith('data:') ? '' : form.image_url}
            onChange={(e) => setForm({ ...form, image_url: e.target.value })}
            className="mt-2 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
            placeholder="Or paste image URL (https://...)"
          />
          {form.image_url && (
            <img
              src={form.image_url}
              alt="Preview"
              className="mt-3 h-28 w-full rounded-xl object-cover"
            />
          )}
        </div>

        <label className="block text-sm">
          <span className="font-medium">Link URL (optional)</span>
          <input
            value={form.link_url}
            onChange={(e) => setForm({ ...form, link_url: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
            placeholder="/app/deposit or https://..."
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            <span className="font-medium">Sort order</span>
            <input
              type="number"
              value={form.sort_order}
              onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2.5 outline-none"
            />
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="h-4 w-4"
            />
            Active (show on Home)
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-2xl bg-[var(--color-brand)] py-3 font-bold text-white disabled:opacity-60"
        >
          {saving ? t('common.saving') : editingId ? t('banners.update') : t('banners.add')}
        </button>
      </form>

      <div className="space-y-3">
        {rows.map((b) => (
          <div key={b.id} className="glass-panel overflow-hidden rounded-2xl">
            <img src={b.image_url} alt={b.title || 'Banner'} className="h-36 w-full object-cover" />
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-bold">
                  {b.title || 'Untitled'}{' '}
                  <span className="text-xs font-semibold text-[#0f1c1a]/45">#{b.id}</span>
                </p>
                <p className="text-xs text-[#0f1c1a]/50">
                  Order {b.sort_order} · {b.is_active ? 'Active' : 'Hidden'} · {b.link_url || 'No link'}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(b)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#fff1f0] px-3 py-2 text-xs font-bold text-[#c2410c]"
                >
                  <Pencil size={14} /> {t('common.edit')}
                </button>
                <button
                  type="button"
                  onClick={() => remove(b.id)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#fde8e8] px-3 py-2 text-xs font-bold text-[#9b1c1c]"
                >
                  <Trash2 size={14} /> {t('common.delete')}
                </button>
              </div>
            </div>
          </div>
        ))}
        {rows.length === 0 && <p className="text-sm text-[#0f1c1a]/45">No banners yet</p>}
      </div>
    </div>
  );
}

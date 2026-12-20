import { useEffect, useState } from 'react';
import { adminFinanceApi } from '../../services/api';
import { useAdminI18n } from '../../context/AdminI18nContext';

export default function AdminLevels() {
  const { t } = useAdminI18n();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newBenefits, setNewBenefits] = useState('');

  async function load() {
    const res = await adminFinanceApi.levels();
    setRows(
      (res.data.data || []).map((l) => ({
        ...l,
        name: l.name || '',
        benefits_text: l.benefits_text || '',
      }))
    );
  }

  useEffect(() => {
    load().catch((e) => setError(e.response?.data?.message || 'Failed to load'));
  }, []);

  function updateRow(id, patch) {
    setRows((list) =>
      list.map((r) => (Number(r.id) === Number(id) ? { ...r, ...patch } : r))
    );
  }

  async function save(row) {
    const name = String(row.name || '').trim();
    if (!name) {
      setError('Level name is required');
      return;
    }
    setError('');
    setOk('');
    setSavingId(row.id);
    try {
      await adminFinanceApi.updateLevel(row.id, {
        name,
        benefits_text: row.benefits_text || '',
      });
      setOk(`${name} saved`);
      await load();
    } catch (e) {
      setError(e.response?.data?.message || 'Save failed');
    } finally {
      setSavingId(null);
    }
  }

  async function addLevel() {
    const name = newName.trim();
    if (!name) {
      setError('Level name is required');
      return;
    }
    setError('');
    setOk('');
    setAdding(true);
    try {
      await adminFinanceApi.createLevel({
        name,
        benefits_text: newBenefits.trim(),
      });
      setNewName('');
      setNewBenefits('');
      setOk(`${name} added`);
      await load();
    } catch (e) {
      setError(e.response?.data?.message || 'Add level failed');
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('levels.title')}</h1>
        <p className="mt-1 text-sm text-[#0f1c1a]/55">
          Level name and the benefits text shown on the user VIP page. Set commission % and
          task counts in Settings.
        </p>
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}
      {ok && <div className="rounded-xl bg-[#e5f7ed] px-4 py-3 text-sm text-[#0f6b3c]">{ok}</div>}

      <div className="glass-panel space-y-3 rounded-2xl p-4">
        <p className="font-display text-lg font-bold">Add level</p>
        <label className="block text-sm">
          <span className="font-medium">Level name</span>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2 outline-none"
            placeholder="e.g. VIP6"
            maxLength={50}
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium">Benefits (shown on user Level page)</span>
          <textarea
            rows={2}
            value={newBenefits}
            onChange={(e) => setNewBenefits(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2 outline-none"
            placeholder="Benefits shown on the user VIP page"
          />
        </label>
        <button
          type="button"
          disabled={adding}
          onClick={addLevel}
          className="rounded-xl bg-[var(--color-brand)] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
        >
          {adding ? t('levels.adding') : t('levels.add')}
        </button>
      </div>

      <div className="space-y-4">
        {rows.map((row) => (
          <div key={row.id} className="glass-panel space-y-3 rounded-2xl p-4">
            <label className="block text-sm">
              <span className="font-medium">Level name</span>
              <input
                value={row.name}
                onChange={(e) => updateRow(row.id, { name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2 outline-none"
                maxLength={50}
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium">Benefits (shown on user Level page)</span>
              <textarea
                rows={3}
                value={row.benefits_text || ''}
                onChange={(e) => updateRow(row.id, { benefits_text: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#0f1c1a]/12 bg-white px-3 py-2 outline-none"
              />
            </label>

            <button
              type="button"
              disabled={savingId === row.id}
              onClick={() => save(row)}
              className="rounded-xl bg-[var(--color-brand)] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {savingId === row.id ? t('common.saving') : t('levels.save')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

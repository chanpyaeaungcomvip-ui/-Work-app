import { useEffect, useState } from 'react';
import { adminSettingsApi } from '../../services/api';
import { useAdminI18n } from '../../context/AdminI18nContext';
import { LANGUAGES } from '../../i18n/languages';
import { getPolicyDefaults } from '../../i18n/policies';

const MAX_AVATAR = 2 * 1024 * 1024;

export default function AdminSettings() {
  const { t } = useAdminI18n();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const [avatarUrl, setAvatarUrl] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);

  const [teamPct, setTeamPct] = useState(3);
  const [registerBonus, setRegisterBonus] = useState(0);

  const [timerEnabled, setTimerEnabled] = useState(false);
  const [openTime, setOpenTime] = useState('11:00');
  const [closeTime, setCloseTime] = useState('23:00');

  const [maintEnabled, setMaintEnabled] = useState(false);
  const [maintKind, setMaintKind] = useState('update');
  const [maintMessage, setMaintMessage] = useState('');

  const [taskLevels, setTaskLevels] = useState([]);

  const [missionDays, setMissionDays] = useState(5);
  const [missionReward, setMissionReward] = useState(50);
  const [streaks, setStreaks] = useState([
    { days: 5, reward: 3 },
    { days: 15, reward: 30 },
    { days: 30, reward: 50 },
  ]);
  const [tasksTitle, setTasksTitle] = useState('');
  const [footerText, setFooterText] = useState('');

  const [luckyDeposit, setLuckyDeposit] = useState(0);
  const [policies, setPolicies] = useState({});
  const [policyLang, setPolicyLang] = useState('en');
  const [policyDoc, setPolicyDoc] = useState('rules');

  const [appName, setAppName] = useState('HipVan');
  const [tagline, setTagline] = useState('MarketPlate');
  const [primaryColor, setPrimaryColor] = useState('#00bdb3');
  const [logoUrl, setLogoUrl] = useState(null);

  const [saving, setSaving] = useState('');
  const [backups, setBackups] = useState([]);
  const [backupBusy, setBackupBusy] = useState(false);

  async function load() {
    const res = await adminSettingsApi.get();
    const d = res.data;
    setAvatarUrl(d.admin_avatar?.url || null);
    setTeamPct(Number(d.commissions?.team_commission_pct ?? 3));
    setRegisterBonus(Number(d.commissions?.register_bonus ?? 0));
    setTimerEnabled(Boolean(d.platform_timer?.enabled));
    setOpenTime(d.platform_timer?.open_time || '11:00');
    setCloseTime(d.platform_timer?.close_time || '23:00');
    setMaintEnabled(Boolean(d.maintenance?.enabled));
    setMaintKind(d.maintenance?.kind === 'repair' ? 'repair' : 'update');
    setMaintMessage(d.maintenance?.message || '');
    setTaskLevels(
      (d.task_levels || []).map((l) => ({
        ...l,
        commission_pct: Number(((Number(l.commission_rate) || 0) * 100).toFixed(4)),
      }))
    );
    setMissionDays(Number(d.daily_bonus?.mission_days ?? 5));
    setMissionReward(Number(d.daily_bonus?.mission_reward ?? 50));
    setStreaks(
      Array.isArray(d.daily_bonus?.streaks) && d.daily_bonus.streaks.length
        ? d.daily_bonus.streaks
        : [
            { days: 5, reward: 3 },
            { days: 15, reward: 30 },
            { days: 30, reward: 50 },
          ]
    );
    setTasksTitle(d.daily_bonus?.tasks_title || '');
    setFooterText(d.daily_bonus?.footer_text || '');
    setLuckyDeposit(Number(d.deposit?.required_amount ?? d.lucky_gift?.deposit_required ?? 0));
    setPolicies(seedPolicies(d.policies));
    setAppName(d.branding?.app_name || 'HipVan');
    setTagline(d.branding?.tagline || 'MarketPlate');
    setPrimaryColor(d.branding?.primary_color || '#00bdb3');
    setLogoUrl(d.branding?.logo_url || null);
  }

  async function loadBackups() {
    const res = await adminSettingsApi.listBackups();
    setBackups(res.data.data || []);
  }

  useEffect(() => {
    Promise.all([load(), loadBackups()])
      .catch((e) => setError(e.response?.data?.message || 'Failed to load settings'))
      .finally(() => setLoading(false));
  }, []);

  function flash(msg) {
    setOk(msg);
    setError('');
    setTimeout(() => setOk(''), 2500);
  }

  function onAvatarPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|gif|webp)$/i.test(file.type)) {
      setError('JPEG, PNG, GIF or WebP only');
      return;
    }
    if (file.size > MAX_AVATAR) {
      setError('Avatar max 2MB');
      return;
    }
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = () => setAvatarUrl(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function saveAvatar() {
    setSaving('avatar');
    setError('');
    try {
      await adminSettingsApi.saveAvatar({ url: avatarUrl });
      flash('Avatar saved');
      setAvatarFile(null);
      window.dispatchEvent(new Event('admin-settings-updated'));
    } catch (e) {
      setError(e.response?.data?.message || 'Avatar save failed');
    } finally {
      setSaving('');
    }
  }

  function onLogoPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|gif|webp)$/i.test(file.type)) {
      setError('JPEG, PNG, GIF or WebP only');
      return;
    }
    if (file.size > MAX_AVATAR) {
      setError('Logo max 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function saveBranding() {
    setSaving('branding');
    setError('');
    try {
      await adminSettingsApi.saveBranding({
        app_name: appName,
        tagline,
        primary_color: primaryColor,
        logo_url: logoUrl,
      });
      flash('App name, logo and color saved');
      window.dispatchEvent(new Event('branding-updated'));
    } catch (e) {
      setError(e.response?.data?.message || 'Save failed');
    } finally {
      setSaving('');
    }
  }

  async function saveCommissions() {
    setSaving('commissions');
    setError('');
    try {
      await adminSettingsApi.saveCommissions({
        team_commission_pct: Number(teamPct),
        register_bonus: Number(registerBonus),
      });
      flash('Commission settings saved');
    } catch (e) {
      setError(e.response?.data?.message || 'Save failed');
    } finally {
      setSaving('');
    }
  }

  async function saveMaintenance() {
    setSaving('maintenance');
    setError('');
    try {
      await adminSettingsApi.saveMaintenance({
        enabled: maintEnabled,
        kind: maintKind,
        message: maintMessage,
      });
      window.dispatchEvent(new Event('branding-updated'));
      flash(maintEnabled ? 'Maintenance mode is ON — user app is paused' : 'Maintenance mode is OFF');
    } catch (e) {
      setError(e.response?.data?.message || 'Save failed');
    } finally {
      setSaving('');
    }
  }

  async function saveTimer() {
    setSaving('timer');
    setError('');
    try {
      await adminSettingsApi.saveTimer({
        enabled: timerEnabled,
        open_time: openTime,
        close_time: closeTime,
      });
      flash('Platform timer saved');
    } catch (e) {
      setError(e.response?.data?.message || 'Save failed');
    } finally {
      setSaving('');
    }
  }

  async function saveTaskLevels() {
    setSaving('levels');
    setError('');
    try {
      const res = await adminSettingsApi.saveTaskLevels({
        levels: taskLevels.map((l) => ({
          id: Number(l.id),
          code: l.code,
          name: l.name,
          daily_task_limit: Number(l.daily_task_limit),
          target_amount: Number(l.target_amount),
          commission_pct: Number(l.commission_pct),
          commission_rate: Number(l.commission_pct) / 100,
          min_deposit_amount: Number(l.min_deposit_amount || 0),
          max_deposit_amount:
            l.max_deposit_amount === '' || l.max_deposit_amount == null
              ? null
              : Number(l.max_deposit_amount),
        })),
      });
      setTaskLevels(
        (res.data.task_levels || taskLevels).map((l) => ({
          ...l,
          commission_pct:
            l.commission_pct != null
              ? Number(l.commission_pct)
              : Number(((Number(l.commission_rate) || 0) * 100).toFixed(4)),
        }))
      );
      flash('Tasks level saved');
    } catch (e) {
      setError(e.response?.data?.message || 'Save failed');
    } finally {
      setSaving('');
    }
  }

  async function savePolicies() {
    setSaving('policies');
    setError('');
    try {
      await adminSettingsApi.savePolicies({ policies });
      flash('Company rules, terms and privacy saved');
      window.dispatchEvent(new Event('branding-updated'));
    } catch (e) {
      setError(e.response?.data?.message || 'Save failed');
    } finally {
      setSaving('');
    }
  }

  function patchPolicy(lang, patch) {
    setPolicies((prev) => ({
      ...prev,
      [lang]: { ...(prev[lang] || getPolicyDefaults(lang)), ...patch },
    }));
  }

  async function saveLuckyGift() {
    setSaving('lucky');
    setError('');
    try {
      await adminSettingsApi.saveLuckyGift({
        required_amount: Number(luckyDeposit),
      });
      flash('Deposit amount saved');
    } catch (e) {
      setError(e.response?.data?.message || 'Save failed');
    } finally {
      setSaving('');
    }
  }

  async function saveDailyBonus() {
    setSaving('bonus');
    setError('');
    try {
      await adminSettingsApi.saveDailyBonus({
        mission_days: Number(missionDays),
        mission_reward: Number(missionReward),
        streaks,
        tasks_title: tasksTitle,
        footer_text: footerText,
      });
      flash('Daily bonus settings saved');
    } catch (e) {
      setError(e.response?.data?.message || 'Save failed');
    } finally {
      setSaving('');
    }
  }

  async function runBackup() {
    setError('');
    setOk('');
    setBackupBusy(true);
    try {
      await adminSettingsApi.createBackup();
      await loadBackups();
      flash('Backup created. Download it from the list below.');
    } catch (e) {
      const data = e.response?.data;
      const fromBody = data && typeof data === 'object' ? data.message : null;
      setError(fromBody || e.message || 'Backup failed');
    } finally {
      setBackupBusy(false);
    }
  }

  async function downloadBackup(id) {
    setError('');
    try {
      const res = await adminSettingsApi.downloadBackup(id);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `taskshop-backup-${id}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.response?.data?.message || 'Download failed');
    }
  }

  function updateLevel(id, patch) {
    setTaskLevels((list) =>
      list.map((l) => (Number(l.id) === Number(id) ? { ...l, ...patch } : l))
    );
  }

  if (loading) {
    return <p className="text-sm text-[#6b7280]">Loading settings…</p>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-display text-[22px] font-extrabold text-[#111827] sm:text-3xl">{t('settings.title')}</h1>
        <p className="mt-1 text-sm text-[#6b7280]">{t('settings.sub')}</p>
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}
      {ok && <div className="rounded-xl bg-[#e5f7ed] px-4 py-3 text-sm text-[#0f6b3c]">{ok}</div>}

      <Section
        title={t('settings.maint')}
        hint="Turn this on while you update the platform or fix an error. The user app, login, and register pause. Admin stays open so you can keep working, then turn it off."
      >
        {maintEnabled && (
          <p className="mb-3 rounded-xl bg-[#fff7ed] px-3 py-2 text-[13px] font-semibold text-[#9a3412]">
            User app is paused until you turn this off.
          </p>
        )}
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={maintEnabled} onChange={(e) => setMaintEnabled(e.target.checked)} />
          Enable maintenance mode
        </label>
        <div className="mt-4 space-y-2">
          <p className="text-sm font-medium">Reason shown to users</p>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="maintKind"
              checked={maintKind === 'update'}
              onChange={() => setMaintKind('update')}
            />
            Platform update
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="maintKind"
              checked={maintKind === 'repair'}
              onChange={() => setMaintKind('repair')}
            />
            Error repair
          </label>
        </div>
        <label className="mt-4 block text-sm">
          <span className="font-medium">Custom message (optional)</span>
          <textarea
            value={maintMessage}
            onChange={(e) => setMaintMessage(e.target.value)}
            className="input mt-1 min-h-[80px]"
            maxLength={240}
            placeholder={
              maintKind === 'repair'
                ? 'We are fixing an error. Please try again shortly.'
                : 'The platform is being updated. Please try again shortly.'
            }
          />
        </label>
        <button
          type="button"
          disabled={saving === 'maintenance'}
          onClick={saveMaintenance}
          className="mt-4 w-full rounded-xl bg-[var(--color-brand)] py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving === 'maintenance' ? t('common.saving') : t('settings.saveMaint')}
        </button>
      </Section>

      <Section
        title={t('settings.backup')}
        hint="Download uploads (receipts, chat images) plus a JSON copy of all database tables. SQL dump is included when pg_dump is installed."
      >
        <button
          type="button"
          disabled={backupBusy}
          onClick={runBackup}
          className="w-full rounded-xl bg-[var(--color-brand)] py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {backupBusy ? t('settings.backingUp') : t('settings.saveBackup')}
        </button>
        {backups.length === 0 ? (
          <p className="mt-3 text-sm text-[#9ca3af]">No backups yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {backups.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/5 bg-[#f9fafb] px-3 py-2.5"
              >
                <div className="min-w-0 text-sm">
                  <p className="font-semibold text-[#111827]">
                    {b.created_at ? new Date(b.created_at).toLocaleString() : b.id}
                  </p>
                  <p className="text-[12px] text-[#6b7280]">
                    {b.upload_files} files · {b.table_count || 0} tables
                    {b.database_sql ? ' · SQL dump' : ''}
                  </p>
                  {b.database_note && <p className="text-[11px] text-[#9ca3af]">{b.database_note}</p>}
                </div>
                <button
                  type="button"
                  disabled={!b.has_zip}
                  onClick={() => downloadBackup(b.id)}
                  className="rounded-lg bg-white px-3 py-1.5 text-[12px] font-bold text-[var(--color-brand)] shadow-sm disabled:opacity-40"
                >
                  Download
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={t('settings.branding')} hint="Name, logo and primary color. Logo also shows in the browser tab (the globe icon).">
        <div className="flex flex-wrap items-center gap-4">
          <div
            className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl text-xl font-black text-white"
            style={{ background: primaryColor }}
          >
            {logoUrl ? <img src={logoUrl} alt="" className="h-full w-full object-cover" /> : (appName || 'S').charAt(0)}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <label className="block text-sm font-medium">App logo</label>
            <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={onLogoPick} className="text-sm" />
            {logoUrl && (
              <button type="button" className="text-[12px] font-semibold text-[#9b1c1c]" onClick={() => setLogoUrl(null)}>
                Remove logo
              </button>
            )}
          </div>
        </div>
        <label className="mt-4 block text-sm">
          <span className="font-medium">App name</span>
          <input value={appName} onChange={(e) => setAppName(e.target.value)} className="input mt-1" maxLength={40} />
        </label>
        <label className="mt-3 block text-sm">
          <span className="font-medium">Tagline</span>
          <input value={tagline} onChange={(e) => setTagline(e.target.value)} className="input mt-1" maxLength={60} />
        </label>
        <label className="mt-3 block text-sm">
          <span className="font-medium">Primary color</span>
          <div className="mt-1 flex items-center gap-3">
            <input
              type="color"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="h-10 w-14 cursor-pointer rounded border border-black/10 bg-white p-1"
            />
            <input
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="input flex-1 font-mono"
              maxLength={7}
            />
          </div>
        </label>
        <button
          type="button"
          disabled={saving === 'branding'}
          onClick={saveBranding}
          className="mt-4 w-full rounded-xl bg-[var(--color-brand)] py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving === 'branding' ? t('common.saving') : t('settings.saveBranding')}
        </button>
      </Section>

      <Section
        title={t('settings.policies')}
        hint="Edit company rules, terms, and privacy for the user app here. Pick a language, then save. Lucky Gift is assigned at random by the system, not by admin."
      >
        <div className="flex flex-wrap gap-1.5">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setPolicyLang(l.code)}
              className={`rounded-lg px-2.5 py-1.5 text-[12px] font-bold ${
                policyLang === l.code ? 'bg-[var(--color-brand)] text-white' : 'bg-[#f3f4f6] text-[#374151]'
              }`}
            >
              {l.native}
            </button>
          ))}
        </div>
        <div className="mt-3 flex gap-1.5">
          {[
            { id: 'rules', label: 'Rules' },
            { id: 'terms', label: 'Terms' },
            { id: 'privacy', label: 'Privacy' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPolicyDoc(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-bold ${
                policyDoc === tab.id ? 'bg-[#111827] text-white' : 'bg-[#f3f4f6] text-[#374151]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <PolicyEditor
          pack={policies[policyLang] || getPolicyDefaults(policyLang)}
          doc={policyDoc}
          onChange={(patch) => patchPolicy(policyLang, patch)}
          t={t}
        />
        <button
          type="button"
          disabled={saving === 'policies'}
          onClick={savePolicies}
          className="mt-4 w-full rounded-xl bg-[var(--color-brand)] py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving === 'policies' ? t('common.saving') : t('settings.savePolicies')}
        </button>
      </Section>

      {/* Admin avatar */}
      <Section title={t('settings.avatar')} hint="Profile picture shown in the dashboard header. JPEG, PNG, GIF or WebP, max 2MB.">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-[#fff1f0] text-xl font-black text-[var(--color-brand)]">
            {avatarUrl ? (
              <img src={avatarUrl} alt="Admin avatar" className="h-full w-full object-cover" />
            ) : (
              'A'
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <label className="block text-sm font-medium">Admin avatar</label>
            <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={onAvatarPick} className="text-sm" />
            <button
              type="button"
              disabled={saving === 'avatar' || (!avatarUrl && !avatarFile)}
              onClick={saveAvatar}
              className="rounded-xl bg-[var(--color-brand)] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {saving === 'avatar' ? 'Uploading…' : 'Upload avatar'}
            </button>
          </div>
        </div>
      </Section>

      {/* Commissions */}
      <Section
        title={t('settings.commissions')}
        hint="Team commission: inviter gets the set % of each referred user's task commission (profit) when they complete tasks. Register bonus: inviter's balance is auto-updated by the set amount when a new user completes registration with their code."
      >
        <h3 className="text-sm font-bold text-[#111827]">1. Team commission</h3>
        <label className="mt-2 block text-sm">
          <span className="font-medium">Commission % (from each referred user&apos;s task profit)</span>
          <input
            type="number"
            min={0}
            max={100}
            step={0.1}
            value={teamPct}
            onChange={(e) => setTeamPct(e.target.value)}
            className="input mt-1"
          />
          <p className="mt-1 text-[11px] text-[#6b7280]">
            Inviter gets this % of the referred user&apos;s task commission each time they complete a task. e.g. 20 for 20%.
          </p>
        </label>

        <h3 className="mt-5 text-sm font-bold text-[#111827]">2. Register bonus</h3>
        <label className="mt-2 block text-sm">
          <span className="font-medium">Bonus amount (USD) — auto added to inviter when a new user completes registration</span>
          <input
            type="number"
            min={0}
            step={0.01}
            value={registerBonus}
            onChange={(e) => setRegisterBonus(e.target.value)}
            className="input mt-1"
          />
          <p className="mt-1 text-[11px] text-[#6b7280]">
            0 = no bonus. e.g. 1 = inviter gets $1 when someone registers with their invite code.
          </p>
        </label>

        <button
          type="button"
          disabled={saving === 'commissions'}
          onClick={saveCommissions}
          className="mt-4 w-full rounded-xl bg-[var(--color-brand)] py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving === 'commissions' ? t('common.saving') : t('settings.saveCommissions')}
        </button>
      </Section>

      {/* Platform timer */}
      <Section
        title={t('settings.timer')}
        hint="When enabled, users can only do order tasks, complete tasks, and earn commission within the set time window. Use for server load, maintenance, or activity schedule. Leave disabled to allow 24/7."
      >
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={timerEnabled} onChange={(e) => setTimerEnabled(e.target.checked)} />
          Enable platform timer (restrict task actions to open–close time)
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium">Platform open time</span>
            <input type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} className="input mt-1" />
            <p className="mt-1 text-[11px] text-[#6b7280]">e.g. 09:00 (24h format HH:mm)</p>
          </label>
          <label className="block text-sm">
            <span className="font-medium">Platform close time</span>
            <input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} className="input mt-1" />
            <p className="mt-1 text-[11px] text-[#6b7280]">e.g. 21:00 (24h format HH:mm)</p>
          </label>
        </div>
        <button
          type="button"
          disabled={saving === 'timer'}
          onClick={saveTimer}
          className="mt-4 w-full rounded-xl bg-[var(--color-brand)] py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving === 'timer' ? t('common.saving') : t('settings.saveTimer')}
        </button>
      </Section>

      {/* Tasks level */}
      <Section
        title={t('settings.levels')}
        hint="VIP unlock uses Min deposit (total approved deposits), not Target amount. Target amount is only the wallet needed to start Order Tasks."
      >
        <div className="space-y-5">
          {taskLevels.map((lvl) => (
            <div key={lvl.id} className="space-y-2 border-b border-black/5 pb-4 last:border-0">
              <p className="text-sm font-bold text-[#111827]">{lvl.name}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-sm">
                  <span className="font-medium">Tasks count</span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={lvl.daily_task_limit}
                    onChange={(e) => updateLevel(lvl.id, { daily_task_limit: e.target.value })}
                    className="input mt-1"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium">Commission %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    value={lvl.commission_pct ?? ''}
                    onChange={(e) => updateLevel(lvl.id, { commission_pct: e.target.value })}
                    className="input mt-1"
                  />
                  <p className="mt-1 text-[11px] text-[#6b7280]">e.g. 1.5 = 1.5%</p>
                </label>
                <label className="block text-sm">
                  <span className="font-medium">Target amount (wallet to start tasks, USD)</span>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={lvl.target_amount}
                    onChange={(e) => updateLevel(lvl.id, { target_amount: e.target.value })}
                    className="input mt-1"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium">VIP unlock — min total deposits (USD)</span>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={lvl.min_deposit_amount ?? 0}
                    onChange={(e) => updateLevel(lvl.id, { min_deposit_amount: e.target.value })}
                    className="input mt-1"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium">Max deposit (USD, blank = ∞)</span>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={lvl.max_deposit_amount ?? ''}
                    onChange={(e) => updateLevel(lvl.id, { max_deposit_amount: e.target.value })}
                    className="input mt-1"
                    placeholder="∞"
                  />
                </label>
              </div>
              <p className="text-[11px] text-[#6b7280]">
                Shown on the user VIP page: Commission %, daily tasks, deposit range. Commission = order amount × this %.
              </p>
            </div>
          ))}
        </div>
        <button
          type="button"
          disabled={saving === 'levels'}
          onClick={saveTaskLevels}
          className="mt-2 w-full rounded-xl bg-[var(--color-brand)] py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving === 'levels' ? t('common.saving') : t('settings.saveLevels')}
        </button>
      </Section>

      {/* Fixed USD amount on customer Deposit page */}
      <Section
        title={t('settings.depositAmt')}
        hint="Users must type this USD amount on the Deposit page before they can upload a receipt. Set 0 to allow any amount."
      >
        <label className="block text-sm">
          <span className="font-medium">Required amount (USD)</span>
          <input
            type="number"
            min={0}
            step={0.01}
            value={luckyDeposit}
            onChange={(e) => setLuckyDeposit(e.target.value)}
            className="input mt-1"
          />
          <p className="mt-1 text-[11px] text-[#6b7280]">
            e.g. 100 → the user must enter 100 before uploading a deposit receipt.
          </p>
        </label>
        <button
          type="button"
          disabled={saving === 'lucky'}
          onClick={saveLuckyGift}
          className="mt-4 w-full rounded-xl bg-[var(--color-brand)] py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving === 'lucky' ? t('common.saving') : t('settings.saveDepositAmt')}
        </button>
      </Section>

      {/* Daily Bonus */}
      <Section
        title={t('settings.bonus')}
        hint="Customize check-in mission, streak reward amounts, and optional text shown on the user Daily Bonus page (Home → Daily Bonus)."
      >
        <label className="block text-sm">
          <span className="font-medium">Check-in mission — consecutive days</span>
          <input
            type="number"
            min={1}
            value={missionDays}
            onChange={(e) => setMissionDays(e.target.value)}
            className="input mt-1"
          />
          <p className="mt-1 text-[11px] text-[#6b7280]">
            e.g. 5 → “Complete mission for 5 consecutive days…”
          </p>
        </label>
        <label className="mt-3 block text-sm">
          <span className="font-medium">Check-in mission — reward (USD)</span>
          <input
            type="number"
            min={0}
            step={0.01}
            value={missionReward}
            onChange={(e) => setMissionReward(e.target.value)}
            className="input mt-1"
          />
          <p className="mt-1 text-[11px] text-[#6b7280]">Paid when user reaches the mission day streak.</p>
        </label>

        <p className="mt-4 text-sm font-bold">Streak rewards (days → USD)</p>
        <div className="mt-2 space-y-3">
          {streaks.map((row, idx) => (
            <div key={idx} className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-medium">Days</span>
                <input
                  type="number"
                  min={1}
                  value={row.days}
                  onChange={(e) => {
                    const next = [...streaks];
                    next[idx] = { ...next[idx], days: Number(e.target.value) };
                    setStreaks(next);
                  }}
                  className="input mt-1"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium">Reward (USD)</span>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={row.reward}
                  onChange={(e) => {
                    const next = [...streaks];
                    next[idx] = { ...next[idx], reward: Number(e.target.value) };
                    setStreaks(next);
                  }}
                  className="input mt-1"
                />
              </label>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setStreaks([...streaks, { days: 1, reward: 0 }])}
          className="mt-2 text-sm font-bold text-[var(--color-brand)]"
        >
          {t('settings.addStreak')}
        </button>

        <label className="mt-4 block text-sm">
          <span className="font-medium">Tasks section title (optional)</span>
          <input
            value={tasksTitle}
            onChange={(e) => setTasksTitle(e.target.value)}
            className="input mt-1"
            placeholder="Complete Daily Tasks To Earn Extra Commissions"
          />
          <p className="mt-1 text-[11px] text-[#6b7280]">Leave empty to use default / language translation.</p>
        </label>
        <label className="mt-3 block text-sm">
          <span className="font-medium">Footer text (optional)</span>
          <input
            value={footerText}
            onChange={(e) => setFooterText(e.target.value)}
            className="input mt-1"
            placeholder="©Sign. All Rights Reserved."
          />
        </label>

        <button
          type="button"
          disabled={saving === 'bonus'}
          onClick={saveDailyBonus}
          className="mt-4 w-full rounded-xl bg-[var(--color-brand)] py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving === 'bonus' ? t('common.saving') : t('settings.saveBonus')}
        </button>
      </Section>

      <style>{`.input{width:100%;border-radius:0.75rem;border:1px solid rgba(0,0,0,.1);background:#fff;padding:.65rem .75rem;outline:none}.input:focus{border-color:var(--color-brand)}`}</style>
    </div>
  );
}

function seedPolicies(stored) {
  const next = {};
  for (const { code } of LANGUAGES) {
    const fallback = getPolicyDefaults(code);
    const pack = stored?.[code];
    if (!pack || typeof pack !== 'object') {
      next[code] = fallback;
      continue;
    }
    next[code] = {
      ...fallback,
      ...pack,
      terms: Array.isArray(pack.terms) && pack.terms.length ? pack.terms : fallback.terms,
      privacy: Array.isArray(pack.privacy) && pack.privacy.length ? pack.privacy : fallback.privacy,
      rules: Array.isArray(pack.rules) && pack.rules.length ? pack.rules : fallback.rules,
    };
  }
  return next;
}

function PolicyEditor({ pack, doc, onChange, t }) {
  if (doc === 'terms' || doc === 'privacy') {
    const key = doc;
    const titleKey = doc === 'terms' ? 'termsTitle' : 'privacyTitle';
    const list = Array.isArray(pack[key]) ? pack[key] : [];
    return (
      <div className="mt-4 space-y-3">
        <label className="block text-sm">
          <span className="font-medium">Page title</span>
          <input
            value={pack[titleKey] || ''}
            onChange={(e) => onChange({ [titleKey]: e.target.value })}
            className="input mt-1"
          />
        </label>
        {list.map((para, idx) => (
          <label key={`${key}-${idx}`} className="block text-sm">
            <span className="font-medium">Paragraph {idx + 1}</span>
            <textarea
              value={para}
              onChange={(e) => {
                const next = [...list];
                next[idx] = e.target.value;
                onChange({ [key]: next });
              }}
              className="input mt-1 min-h-[88px]"
            />
            <button
              type="button"
              className="mt-1 text-[12px] font-semibold text-[#9b1c1c]"
              onClick={() => onChange({ [key]: list.filter((_, i) => i !== idx) })}
            >
              Remove
            </button>
          </label>
        ))}
        <button
          type="button"
          className="text-sm font-bold text-[var(--color-brand)]"
          onClick={() => onChange({ [key]: [...list, ''] })}
        >
          {t('settings.addParagraph')}
        </button>
      </div>
    );
  }

  const rules = Array.isArray(pack.rules) ? pack.rules : [];
  return (
    <div className="mt-4 space-y-3">
      <label className="block text-sm">
        <span className="font-medium">Rules title</span>
        <input
          value={pack.rulesTitle || ''}
          onChange={(e) => onChange({ rulesTitle: e.target.value })}
          className="input mt-1"
        />
      </label>
      <label className="block text-sm">
        <span className="font-medium">Subtitle</span>
        <input
          value={pack.rulesSub || ''}
          onChange={(e) => onChange({ rulesSub: e.target.value })}
          className="input mt-1"
        />
      </label>
      {rules.map((rule, idx) => (
        <div key={`${rule.slug || 'rule'}-${idx}`} className="rounded-xl border border-black/5 bg-[#f9fafb] p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium">Category</span>
              <input
                value={rule.category || ''}
                onChange={(e) => {
                  const next = rules.map((r, i) => (i === idx ? { ...r, category: e.target.value } : r));
                  onChange({ rules: next });
                }}
                className="input mt-1"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Title</span>
              <input
                value={rule.title || ''}
                onChange={(e) => {
                  const next = rules.map((r, i) => (i === idx ? { ...r, title: e.target.value } : r));
                  onChange({ rules: next });
                }}
                className="input mt-1"
              />
            </label>
          </div>
          <label className="mt-2 block text-sm">
            <span className="font-medium">Body</span>
            <textarea
              value={rule.body || ''}
              onChange={(e) => {
                const next = rules.map((r, i) => (i === idx ? { ...r, body: e.target.value } : r));
                onChange({ rules: next });
              }}
              className="input mt-1 min-h-[96px]"
            />
          </label>
          <button
            type="button"
            className="mt-1 text-[12px] font-semibold text-[#9b1c1c]"
            onClick={() => onChange({ rules: rules.filter((_, i) => i !== idx) })}
          >
            Remove rule
          </button>
        </div>
      ))}
      <button
        type="button"
        className="text-sm font-bold text-[var(--color-brand)]"
        onClick={() =>
          onChange({
            rules: [
              ...rules,
              { slug: `rule-${rules.length + 1}`, category: '', title: '', body: '' },
            ],
          })
        }
      >
        {t('settings.addRule')}
      </button>
    </div>
  );
}

function Section({ title, hint, children }) {
  return (
    <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
      <h2 className="font-display text-xl font-extrabold text-[#111827]">{title}</h2>
      {hint && <p className="mt-1 text-[13px] leading-relaxed text-[#6b7280]">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

import React, { useEffect, useState } from 'react';
import { Download, KeyRound, ShieldCheck, Trash2, Cloud, HardDrive } from 'lucide-react';
import { COMMON_ALLERGENS, CURRENCIES } from '../../config/app';
import { authService } from '../../services/auth/authService';
import { useApp } from '../../app/providers/AppContext';
import {
  CurrencyCode,
  DateFormatPreference,
  MeasurementSystem,
  ThemePreference,
  TimeFormatPreference,
} from '../../types/nutrition';
import { getTodayISO } from '../../utils/dateUtils';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

export const SettingsView: React.FC = () => {
  const {
    profile,
    user,
    syncStatus,
    updateProfile,
    exportUserDataJson,
    resetAllLocalData,
    setOnboardingOpen,
    navigate,
    notifyToast,
  } = useApp();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [calTarget, setCalTarget] = useState(profile.targets.calories ? String(profile.targets.calories) : '');
  const [proTarget, setProTarget] = useState(profile.targets.proteinG ? String(profile.targets.proteinG) : '');
  const [carbTarget, setCarbTarget] = useState(profile.targets.carbsG ? String(profile.targets.carbsG) : '');
  const [fatTarget, setFatTarget] = useState(profile.targets.fatG ? String(profile.targets.fatG) : '');
  const [fiberTarget, setFiberTarget] = useState(profile.targets.fiberG ? String(profile.targets.fiberG) : '');
  const [hydrationMl, setHydrationMl] = useState(String(profile.targets.hydrationMl));

  const [authTab, setAuthTab] = useState<'login' | 'register' | 'reset'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [providerHealth, setProviderHealth] = useState<{
    usdaConfigured: boolean;
    offConfigured: boolean;
  } | null>(null);

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.providers) {
          setProviderHealth({
            usdaConfigured: Boolean(data.providers.usdaFdc?.configured),
            offConfigured: Boolean(data.providers.openFoodFacts?.configured),
          });
        }
      })
      .catch(() => setProviderHealth(null));
  }, []);

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    const parseOpt = (v: string) => (v.trim() ? Math.max(0, Number(v) || 0) : null);
    await updateProfile({
      displayName: displayName.trim() || 'Local Profile',
      targets: {
        calories: parseOpt(calTarget),
        proteinG: parseOpt(proTarget),
        carbsG: parseOpt(carbTarget),
        fatG: parseOpt(fatTarget),
        fiberG: parseOpt(fiberTarget),
        hydrationMl: Math.max(800, Number(hydrationMl) || 2000),
        methodology: 'custom_manual',
        lastCalculatedAt: new Date().toISOString(),
      },
    });
    notifyToast('Profile and nutrition targets saved', 'success');
  };

  const handleToggleBrowserNotifications = async (enabled: boolean) => {
    if (enabled && typeof Notification !== 'undefined') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        notifyToast('Browser notification permission was not granted', 'info');
        return;
      }
    }
    await updateProfile({
      notifications: { ...profile.notifications, browserEnabled: enabled },
    });
  };

  const handleExport = async () => {
    const json = await exportUserDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `savora-full-export-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast('Downloaded full local data export', 'success');
  };

  const handleCloudAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMessage(null);
    try {
      if (authTab === 'login') {
        await authService.signInWithEmail(authEmail, authPassword);
        setAuthMessage('Signed in to cloud account.');
      } else if (authTab === 'register') {
        await authService.registerWithEmail(authEmail, authPassword, authName);
        setAuthMessage('Account created. Verification email sent.');
      } else {
        await authService.sendPasswordReset(authEmail);
        setAuthMessage('Password reset email dispatched.');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication action failed.');
    }
  };

  const cloudAvailable = authService.isCloudAuthAvailable();

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Account, Targets &amp; Settings</h1>
        <p className="text-sm text-ink-secondary mt-1">
          Configure preferences, nutrition targets, notifications, local data backups, and cloud sync status.
        </p>
      </div>

      {/* Persistence & Integration Status */}
      <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {syncStatus.backendConfigured ? (
              <Cloud className="w-5 h-5 text-accent mt-0.5 shrink-0" />
            ) : (
              <HardDrive className="w-5 h-5 text-accent mt-0.5 shrink-0" />
            )}
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-ink">
                Storage &amp; Integration Architecture
              </h2>
              <p className="text-xs text-ink-secondary leading-relaxed">
                {syncStatus.message}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-line text-xs">
          <div className="p-3 rounded-lg bg-canvas border border-line">
            <p className="font-medium text-ink">Local Persistence (IndexedDB)</p>
            <p className="text-ink-muted mt-0.5">
              Active · {syncStatus.pendingLocalChanges} local change(s) queued for future sync
            </p>
          </div>
          <div className="p-3 rounded-lg bg-canvas border border-line">
            <p className="font-medium text-ink">Firebase Auth &amp; Firestore</p>
            <p className="text-ink-muted mt-0.5">
              {cloudAvailable
                ? user.mode === 'firebase_auth'
                  ? `Connected (${user.email})`
                  : 'Configured · Sign in below'
                : 'Architected · Not configured (no credentials)'}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-canvas border border-line">
            <p className="font-medium text-ink">External Food APIs</p>
            <p className="text-ink-muted mt-0.5">
              Open Food Facts: {providerHealth?.offConfigured ? 'Enabled' : 'Proxy ready'} · USDA FDC:{' '}
              {providerHealth?.usdaConfigured ? 'Configured' : 'Key not set'}
            </p>
          </div>
        </div>
      </section>

      {/* Profile, Units, Localization & Theme */}
      <section className="bg-surface border border-line rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Profile &amp; Regional Preferences</h2>
          <button
            type="button"
            onClick={() => setOnboardingOpen(true)}
            className="text-xs font-medium text-accent hover:underline"
          >
            Run guided setup
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div>
            <label className="block text-xs text-ink-muted mb-1">Display name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 bg-canvas border border-line rounded-lg text-ink"
            />
          </div>

          <div>
            <label className="block text-xs text-ink-muted mb-1">Theme</label>
            <select
              value={profile.theme}
              onChange={(e) => updateProfile({ theme: e.target.value as ThemePreference })}
              className="w-full px-3 py-2 bg-canvas border border-line rounded-lg text-ink"
            >
              <option value="system">System default</option>
              <option value="light">Light mode</option>
              <option value="dark">Dark mode</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-ink-muted mb-1">Measurement system</label>
            <select
              value={profile.measurementSystem}
              onChange={(e) =>
                updateProfile({ measurementSystem: e.target.value as MeasurementSystem })
              }
              className="w-full px-3 py-2 bg-canvas border border-line rounded-lg text-ink"
            >
              <option value="metric">Metric (g, ml, kg)</option>
              <option value="imperial">Imperial (oz, fl oz, lb)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-ink-muted mb-1">Date format</label>
            <select
              value={profile.dateFormat}
              onChange={(e) => updateProfile({ dateFormat: e.target.value as DateFormatPreference })}
              className="w-full px-3 py-2 bg-canvas border border-line rounded-lg text-ink"
            >
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-ink-muted mb-1">Time format</label>
            <select
              value={profile.timeFormat}
              onChange={(e) => updateProfile({ timeFormat: e.target.value as TimeFormatPreference })}
              className="w-full px-3 py-2 bg-canvas border border-line rounded-lg text-ink"
            >
              <option value="24h">24-hour (14:30)</option>
              <option value="12h">12-hour (2:30 PM)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-ink-muted mb-1">Grocery currency</label>
            <select
              value={profile.currency}
              onChange={(e) => updateProfile({ currency: e.target.value as CurrencyCode })}
              className="w-full px-3 py-2 bg-canvas border border-line rounded-lg text-ink"
            >
              {Object.entries(CURRENCIES).map(([code, meta]) => (
                <option key={code} value={code}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Allergies */}
        <div className="space-y-2 pt-2 border-t border-line">
          <p className="text-xs font-medium text-ink-secondary">Recorded food allergies</p>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_ALLERGENS.map((alg) => {
              const active = profile.allergies.includes(alg);
              return (
                <button
                  key={alg}
                  type="button"
                  onClick={() => {
                    const next = active
                      ? profile.allergies.filter((a) => a !== alg)
                      : [...profile.allergies, alg];
                    updateProfile({ allergies: next });
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                    active
                      ? 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-medium'
                      : 'border-line text-ink-secondary'
                  }`}
                >
                  {alg}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Nutrition Targets */}
      <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Daily Nutrition Targets</h2>
          <p className="text-xs text-ink-muted">
            Leave any field blank if you prefer tracking intake without a fixed numeric ceiling.
          </p>
        </div>

        <form onSubmit={handleSaveTargets} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div>
              <label className="block text-ink-muted mb-1">Calories (kcal)</label>
              <input
                type="number"
                min={0}
                value={calTarget}
                onChange={(e) => setCalTarget(e.target.value)}
                placeholder="Optional"
                className="w-full px-2.5 py-2 font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-ink-muted mb-1">Protein (g)</label>
              <input
                type="number"
                min={0}
                value={proTarget}
                onChange={(e) => setProTarget(e.target.value)}
                placeholder="Optional"
                className="w-full px-2.5 py-2 font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-ink-muted mb-1">Carbs (g)</label>
              <input
                type="number"
                min={0}
                value={carbTarget}
                onChange={(e) => setCarbTarget(e.target.value)}
                placeholder="Optional"
                className="w-full px-2.5 py-2 font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-ink-muted mb-1">Fat (g)</label>
              <input
                type="number"
                min={0}
                value={fatTarget}
                onChange={(e) => setFatTarget(e.target.value)}
                placeholder="Optional"
                className="w-full px-2.5 py-2 font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-ink-muted mb-1">Fiber (g)</label>
              <input
                type="number"
                min={0}
                value={fiberTarget}
                onChange={(e) => setFiberTarget(e.target.value)}
                placeholder="Optional"
                className="w-full px-2.5 py-2 font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-ink-muted mb-1">Water (ml)</label>
              <input
                type="number"
                min={800}
                max={6000}
                value={hydrationMl}
                onChange={(e) => setHydrationMl(e.target.value)}
                className="w-full px-2.5 py-2 font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
          >
            Save Profile &amp; Targets
          </button>
        </form>
      </section>

      {/* Notification Preferences */}
      <section className="bg-surface border border-line rounded-xl p-5 space-y-3">
        <h2 className="text-base font-semibold text-ink">Reminders &amp; Notifications</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          {[
            { key: 'inAppEnabled' as const, label: 'Enable in-app reminders' },
            { key: 'mealLoggingReminder' as const, label: 'Daily meal logging check-in' },
            { key: 'hydrationReminder' as const, label: 'Hydration intervals reminder' },
            { key: 'mealPlanningReminder' as const, label: 'Weekly meal planning reminder' },
            { key: 'groceryPrepReminder' as const, label: 'Grocery preparation reminder' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-2.5 p-2.5 rounded-lg border border-line cursor-pointer"
            >
              <input
                type="checkbox"
                checked={profile.notifications[item.key]}
                onChange={(e) =>
                  updateProfile({
                    notifications: { ...profile.notifications, [item.key]: e.target.checked },
                  })
                }
                className="rounded border-line text-accent"
              />
              <span className="text-xs text-ink-secondary">{item.label}</span>
            </label>
          ))}

          <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-line cursor-pointer">
            <input
              type="checkbox"
              checked={profile.notifications.browserEnabled}
              onChange={(e) => handleToggleBrowserNotifications(e.target.checked)}
              className="rounded border-line text-accent"
            />
            <span className="text-xs text-ink-secondary">
              Browser notifications (requests permission on toggle)
            </span>
          </label>
        </div>
      </section>

      {/* Cloud Authentication Section */}
      <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-accent" />
          <h2 className="text-base font-semibold text-ink">Cloud Account &amp; Authentication</h2>
        </div>

        {!cloudAvailable ? (
          <div className="p-4 rounded-lg bg-surface-subtle border border-line text-xs text-ink-secondary space-y-2 leading-relaxed">
            <p className="font-medium text-ink">
              Operating in Local-First Development Mode (No Cloud Account Required)
            </p>
            <p>
              Firebase Authentication and Cloud Firestore repositories are architected and ready, but
              <code className="font-mono-num mx-1">VITE_FIREBASE_*</code> credentials are not
              currently configured. All diary, recipe, meal plan, hydration, and grocery records are
              persisted locally in your browser&apos;s IndexedDB.
            </p>
          </div>
        ) : user.mode === 'firebase_auth' ? (
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-surface-subtle border border-line">
            <div className="text-xs space-y-1">
              <p className="font-semibold text-ink">{user.displayName}</p>
              <p className="text-ink-muted">
                {user.email} · {user.emailVerified ? 'Email verified' : 'Email unverified'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!user.emailVerified && (
                <button
                  type="button"
                  onClick={() => authService.sendVerification()}
                  className="px-3 py-1.5 text-xs border border-line rounded-lg hover:border-accent"
                >
                  Resend verification
                </button>
              )}
              <button
                type="button"
                onClick={() => authService.signOutUser()}
                className="px-3 py-1.5 text-xs border border-line rounded-lg hover:border-accent"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 max-w-md">
            <div className="flex gap-2 text-xs">
              {(['login', 'register', 'reset'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setAuthTab(tab)}
                  className={`px-3 py-1.5 rounded-lg border ${
                    authTab === tab
                      ? 'border-accent bg-accent-subtle text-accent-ink font-medium'
                      : 'border-line text-ink-secondary'
                  }`}
                >
                  {tab === 'login' ? 'Sign In' : tab === 'register' ? 'Create Account' : 'Reset Password'}
                </button>
              ))}
            </div>

            {authError && <p className="text-xs text-rose-600">{authError}</p>}
            {authMessage && <p className="text-xs text-emerald-600">{authMessage}</p>}

            <form onSubmit={handleCloudAuthSubmit} className="space-y-3 text-sm">
              {authTab === 'register' && (
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Display name"
                  className="w-full px-3 py-2 bg-canvas border border-line rounded-lg text-ink"
                />
              )}
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="Email address"
                className="w-full px-3 py-2 bg-canvas border border-line rounded-lg text-ink"
              />
              {authTab !== 'reset' && (
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Password (min 6 characters)"
                  className="w-full px-3 py-2 bg-canvas border border-line rounded-lg text-ink"
                />
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-hover"
                >
                  {authTab === 'login'
                    ? 'Sign In'
                    : authTab === 'register'
                    ? 'Register'
                    : 'Send Reset Email'}
                </button>
                <button
                  type="button"
                  onClick={() => authService.signInWithGoogle()}
                  className="px-4 py-2 text-xs font-medium border border-line rounded-lg hover:border-accent"
                >
                  Continue with Google
                </button>
              </div>
            </form>
          </div>
        )}
      </section>

      {/* Data Export, Privacy & Account Deletion */}
      <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-accent" />
          <h2 className="text-base font-semibold text-ink">Data Export &amp; Account Deletion</h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-line rounded-lg hover:border-accent text-ink"
          >
            <Download className="w-3.5 h-3.5" />
            Export All Data (JSON)
          </button>

          <button
            type="button"
            onClick={() => navigate('privacy')}
            className="px-4 py-2 text-xs font-medium border border-line rounded-lg hover:border-accent text-ink-secondary hover:text-ink"
          >
            Read Privacy Policy &amp; Terms
          </button>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-rose-500/40 text-rose-600 dark:text-rose-400 rounded-lg hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete All Local Data
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Delete all local records?"
        message="This permanently removes your diary entries, custom foods, user recipes, meal plans, hydration logs, weight measurements, and preferences from IndexedDB. Export a JSON backup first if needed."
        confirmLabel="Delete Everything"
        destructive
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={async () => {
          await resetAllLocalData();
          if (user.mode === 'firebase_auth') {
            await authService.deleteAccount();
          }
          setConfirmResetOpen(false);
        }}
      />
    </div>
  );
};

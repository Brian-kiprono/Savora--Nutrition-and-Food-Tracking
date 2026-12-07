import React, { useMemo, useState } from 'react';
import { Droplets, Plus, Trash2 } from 'lucide-react';
import { HYDRATION_CONTAINERS } from '../../config/app';
import { HydrationInputSchema } from '../../schemas/validation';
import { formatVolumeDisplay } from '../../calculations/units/unitConverter';
import { useApp } from '../../app/providers/AppContext';
import {
  formatFriendlyDate,
  formatTimeDisplay,
  getLastNDatesISO,
} from '../../utils/dateUtils';
import { TrendBarChart } from '../../components/charts/NutritionCharts';

export const HydrationView: React.FC = () => {
  const {
    selectedDate,
    profile,
    hydrationEntries,
    logHydration,
    deleteHydrationEntry,
    updateProfile,
  } = useApp();

  const [customMl, setCustomMl] = useState('300');
  const [goalInput, setGoalInput] = useState(String(profile.targets.hydrationMl));
  const [error, setError] = useState<string | null>(null);

  const dayLogs = useMemo(
    () =>
      hydrationEntries
        .filter((h) => h.date === selectedDate)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [hydrationEntries, selectedDate]
  );

  const totalDayMl = useMemo(
    () => dayLogs.reduce((sum, h) => sum + h.amountMl, 0),
    [dayLogs]
  );

  const weekDates = useMemo(() => getLastNDatesISO(selectedDate, 7), [selectedDate]);
  const weekSeries = useMemo(
    () =>
      weekDates.map((d) => {
        const sum = hydrationEntries
          .filter((h) => h.date === d)
          .reduce((acc, h) => acc + h.amountMl, 0);
        return {
          label: d.slice(5),
          sublabel: d,
          value: sum > 0 ? sum : null,
          target: profile.targets.hydrationMl,
        };
      }),
    [weekDates, hydrationEntries, profile.targets.hydrationMl]
  );

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = HydrationInputSchema.safeParse({
      date: selectedDate,
      amountMl: Number(customMl),
      containerLabel: 'Custom pour',
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Enter a valid amount.');
      return;
    }
    await logHydration(parsed.data.amountMl, selectedDate, parsed.data.containerLabel);
  };

  const handleGoalSave = async () => {
    const ml = Math.min(6000, Math.max(800, Number(goalInput) || 2000));
    await updateProfile({
      targets: {
        ...profile.targets,
        hydrationMl: ml,
      },
    });
  };

  const pct = Math.min(100, Math.round((totalDayMl / Math.max(1, profile.targets.hydrationMl)) * 100));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Hydration Tracking · {formatFriendlyDate(selectedDate)}
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Daily fluid needs depend on climate, activity, and personal physiology. Customize your target below.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Progress & Quick Containers */}
        <section className="lg:col-span-2 bg-surface border border-line rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                <Droplets className="w-5 h-5" />
              </div>
              <div>
                <p className="text-2xl font-bold font-mono-num text-ink">
                  {formatVolumeDisplay(totalDayMl, profile.measurementSystem)}
                </p>
                <p className="text-xs text-ink-muted">
                  {pct}% of {formatVolumeDisplay(profile.targets.hydrationMl, profile.measurementSystem)} target
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label className="text-ink-muted">Goal (ml)</label>
              <input
                type="number"
                min={800}
                max={6000}
                step={100}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                className="w-20 px-2.5 py-1.5 font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
              <button
                type="button"
                onClick={handleGoalSave}
                className="px-3 py-1.5 border border-line rounded-lg hover:border-accent text-ink"
              >
                Update
              </button>
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-surface-subtle overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${pct}%`, backgroundColor: 'var(--color-hydration)' }}
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-ink-muted">Quick-add containers</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {HYDRATION_CONTAINERS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => logHydration(c.amountMl, selectedDate, c.label)}
                  className="p-3 rounded-lg border border-line hover:border-accent hover:bg-accent-subtle text-left transition-colors"
                >
                  <span className="block text-sm font-mono-num font-semibold text-ink">
                    +{c.amountMl} ml
                  </span>
                  <span className="block text-[11px] text-ink-muted truncate">{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleCustomSubmit} className="flex flex-wrap items-center gap-2 pt-2">
            <input
              type="number"
              min={10}
              max={5000}
              value={customMl}
              onChange={(e) => setCustomMl(e.target.value)}
              aria-label="Custom water milliliters"
              className="w-28 px-3 py-2 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Custom (ml)
            </button>
            {error && <span className="text-xs text-rose-600">{error}</span>}
          </form>
        </section>

        {/* Today's Entries */}
        <section className="bg-surface border border-line rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-ink">Today&apos;s Logs ({dayLogs.length})</h2>
          {dayLogs.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">
              No hydration logs recorded for {formatFriendlyDate(selectedDate)} yet.
            </p>
          ) : (
            <ul className="divide-y divide-line max-h-72 overflow-y-auto">
              {dayLogs.map((h) => (
                <li key={h.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-mono-num font-medium text-ink">
                      {formatVolumeDisplay(h.amountMl, profile.measurementSystem)}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {formatTimeDisplay(h.time, profile.timeFormat)}
                      {h.containerLabel ? ` · ${h.containerLabel}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteHydrationEntry(h.id)}
                    aria-label="Delete hydration entry"
                    className="p-1.5 text-ink-muted hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* 7-Day Hydration Trend */}
      <section className="bg-surface border border-line rounded-xl p-5">
        <TrendBarChart
          title="7-Day Hydration History (ml)"
          unit="ml"
          data={weekSeries}
          colorVar="var(--color-hydration)"
          emptyMessage="Log water on at least one day this week to view your hydration trend."
        />
      </section>
    </div>
  );
};

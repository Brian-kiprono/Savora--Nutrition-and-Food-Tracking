import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import {
  buildDailyAnalyticsSeries,
  computeRecordedAverages,
  computeWeightSummary,
} from '../../calculations/nutrition/nutritionEngine';
import { formatVolumeDisplay, formatWeightDisplay, roundDisplay } from '../../calculations/units/unitConverter';
import { WeightEntryInputSchema } from '../../schemas/validation';
import { useApp } from '../../app/providers/AppContext';
import { getLastNDatesISO, getTodayISO } from '../../utils/dateUtils';
import { SimpleLineChart, TrendBarChart } from '../../components/charts/NutritionCharts';

export const AnalyticsView: React.FC = () => {
  const {
    profile,
    updateProfile,
    diaryEntries,
    hydrationEntries,
    weightEntries,
    logWeight,
    deleteWeightEntry,
    exportUserDataJson,
    notifyToast,
  } = useApp();

  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(7);
  const [weightDate, setWeightDate] = useState(getTodayISO());
  const [weightInput, setWeightInput] = useState('');
  const [waistInput, setWaistInput] = useState('');
  const [weightNotes, setWeightNotes] = useState('');
  const [weightError, setWeightError] = useState<string | null>(null);

  const dates = useMemo(() => getLastNDatesISO(getTodayISO(), rangeDays), [rangeDays]);
  const series = useMemo(
    () => buildDailyAnalyticsSeries(dates, diaryEntries, hydrationEntries),
    [dates, diaryEntries, hydrationEntries]
  );
  const averages = useMemo(() => computeRecordedAverages(series), [series]);
  const weightSummary = useMemo(() => computeWeightSummary(weightEntries), [weightEntries]);

  const topFoods = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of diaryEntries) {
      counts.set(e.foodName, (counts.get(e.foodName) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [diaryEntries]);

  const handleLogWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    setWeightError(null);
    const parsed = WeightEntryInputSchema.safeParse({
      date: weightDate,
      weightKg: Number(weightInput),
      waistCm: waistInput.trim() ? Number(waistInput) : null,
      notes: weightNotes.trim() || undefined,
    });
    if (!parsed.success) {
      setWeightError(parsed.error.issues[0]?.message || 'Enter a valid measurement.');
      return;
    }
    await logWeight(parsed.data);
    setWeightInput('');
    setWaistInput('');
    setWeightNotes('');
  };

  const handleExportCsv = () => {
    const header = 'date,entries,calories_kcal,protein_g,carbs_g,fat_g,fiber_g,hydration_ml';
    const rows = series.map(
      (p) =>
        `${p.date},${p.entriesCount},${p.calories ?? ''},${p.proteinG ?? ''},${p.carbsG ?? ''},${
          p.fatG ?? ''
        },${p.fiberG ?? ''},${p.hydrationMl}`
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `savora-analytics-${rangeDays}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast('Exported analytics CSV', 'success');
  };

  const handleExportJson = async () => {
    const json = await exportUserDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `savora-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Analytics &amp; Progress</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Averages are computed strictly across days with recorded entries—missing days never dilute or invent data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-surface border border-line rounded-lg p-0.5 text-xs">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRangeDays(d)}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  rangeDays === d ? 'bg-accent text-white' : 'text-ink-secondary'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-line bg-surface rounded-lg text-ink-secondary hover:text-ink"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-line bg-surface rounded-lg text-ink-secondary hover:text-ink"
          >
            Full Backup JSON
          </button>
        </div>
      </div>

      {/* Observed Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-surface border border-line rounded-xl p-4">
          <p className="text-xs text-ink-muted">Logged Days</p>
          <p className="text-xl font-semibold font-mono-num text-ink mt-1">
            {averages.recordedDays} / {rangeDays}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4">
          <p className="text-xs text-ink-muted">Avg Calories (Logged Days)</p>
          <p className="text-xl font-semibold font-mono-num text-ink mt-1">
            {averages.avgCalories !== null ? `${roundDisplay(averages.avgCalories, 0)} kcal` : '—'}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4">
          <p className="text-xs text-ink-muted">Avg Protein</p>
          <p className="text-xl font-semibold font-mono-num text-ink mt-1">
            {averages.avgProteinG !== null ? `${roundDisplay(averages.avgProteinG, 1)} g` : '—'}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4">
          <p className="text-xs text-ink-muted">Avg Fiber</p>
          <p className="text-xl font-semibold font-mono-num text-ink mt-1">
            {averages.avgFiberG !== null ? `${roundDisplay(averages.avgFiberG, 1)} g` : '—'}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4">
          <p className="text-xs text-ink-muted">Avg Hydration</p>
          <p className="text-xl font-semibold font-mono-num text-ink mt-1">
            {averages.avgHydrationMl !== null
              ? formatVolumeDisplay(averages.avgHydrationMl, profile.measurementSystem)
              : '—'}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-surface border border-line rounded-xl p-5">
          <TrendBarChart
            title={`Calorie Intake (${rangeDays} Days)`}
            unit="kcal"
            data={series.map((p) => ({
              label: p.date.slice(5),
              sublabel: p.date,
              value: p.calories,
              target: profile.targets.calories,
            }))}
            colorVar="var(--color-accent)"
          />
        </section>

        <section className="bg-surface border border-line rounded-xl p-5">
          <TrendBarChart
            title={`Protein Intake (${rangeDays} Days)`}
            unit="g"
            data={series.map((p) => ({
              label: p.date.slice(5),
              sublabel: p.date,
              value: p.proteinG,
              target: profile.targets.proteinG,
            }))}
            colorVar="var(--color-protein)"
          />
        </section>
      </div>

      {/* Top Foods & Optional Body Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-ink">Most Frequently Logged Foods</h2>
          {topFoods.length === 0 ? (
            <p className="text-sm text-ink-muted py-6 text-center">
              Log meals in your diary to discover your dietary patterns.
            </p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {topFoods.map(([foodName, count]) => (
                <li key={foodName} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-ink truncate">{foodName}</span>
                  <span className="font-mono-num text-xs text-ink-muted shrink-0">
                    {count} log{count === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Optional Body Progress Tracking */}
        <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">Optional Body Progress</h2>
              <p className="text-xs text-ink-muted">
                Stored privately on this device. Enable or disable anytime.
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={profile.trackWeightProgress}
                onChange={(e) => updateProfile({ trackWeightProgress: e.target.checked })}
                className="rounded border-line text-accent"
              />
              Enable
            </label>
          </div>

          {profile.trackWeightProgress ? (
            <div className="space-y-4">
              <form onSubmit={handleLogWeight} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="date"
                  value={weightDate}
                  onChange={(e) => setWeightDate(e.target.value)}
                  className="px-2.5 py-2 text-xs font-mono-num bg-canvas border border-line rounded-lg text-ink"
                />
                <input
                  type="number"
                  min={20}
                  max={400}
                  step="0.1"
                  required
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  placeholder="Weight (kg)"
                  className="px-2.5 py-2 text-xs font-mono-num bg-canvas border border-line rounded-lg text-ink"
                />
                <input
                  type="number"
                  min={30}
                  max={250}
                  step="0.1"
                  value={waistInput}
                  onChange={(e) => setWaistInput(e.target.value)}
                  placeholder="Waist cm (opt)"
                  className="px-2.5 py-2 text-xs font-mono-num bg-canvas border border-line rounded-lg text-ink"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-hover"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Record
                </button>
              </form>
              {weightError && <p className="text-xs text-rose-600">{weightError}</p>}

              <SimpleLineChart
                title="Weight Trend (kg)"
                unit="kg"
                points={[...weightEntries]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .slice(-20)
                  .map((w) => ({ label: w.date.slice(5), value: w.weightKg }))}
              />

              {weightSummary.latest && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary pt-2 border-t border-line">
                  <span>
                    Latest: {formatWeightDisplay(weightSummary.latest.weightKg, profile.measurementSystem)}
                  </span>
                  {weightSummary.changeFromPreviousKg !== null && (
                    <span className="font-mono-num">
                      Change vs previous: {weightSummary.changeFromPreviousKg > 0 ? '+' : ''}
                      {weightSummary.changeFromPreviousKg} kg
                    </span>
                  )}
                </div>
              )}

              {weightEntries.length > 0 && (
                <ul className="divide-y divide-line max-h-36 overflow-y-auto text-xs">
                  {[...weightEntries]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((w) => (
                      <li key={w.id} className="py-1.5 flex items-center justify-between">
                        <span className="font-mono-num text-ink-secondary">
                          {w.date} · {formatWeightDisplay(w.weightKg, profile.measurementSystem)}
                          {w.waistCm ? ` · Waist ${w.waistCm} cm` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteWeightEntry(w.id)}
                          aria-label={`Delete measurement ${w.date}`}
                          className="p-1 text-ink-muted hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="text-xs text-ink-muted py-4">
              Body progress tracking is optional and currently turned off. Toggle “Enable” above if you choose to record measurements.
            </p>
          )}
        </section>
      </div>
    </div>
  );
};

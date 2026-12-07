import React, { useMemo, useState } from 'react';
import { NUTRIENT_LABELS } from '../../config/app';
import {
  ALL_NUTRIENT_KEYS,
  calculateDailyTotals,
  calculateMacroDistribution,
} from '../../calculations/nutrition/nutritionEngine';
import { roundDisplay } from '../../calculations/units/unitConverter';
import { useApp } from '../../app/providers/AppContext';
import { formatFriendlyDate } from '../../utils/dateUtils';
import { MacroDonutChart } from '../../components/charts/NutritionCharts';

export const NutritionAnalysisView: React.FC = () => {
  const { selectedDate, diaryEntries, profile, openQuickLog } = useApp();
  const [showDetailedTable, setShowDetailedTable] = useState(false);

  const dayEntries = useMemo(
    () => diaryEntries.filter((e) => e.date === selectedDate),
    [diaryEntries, selectedDate]
  );

  const agg = useMemo(() => calculateDailyTotals(dayEntries), [dayEntries]);
  const macroDist = useMemo(
    () =>
      calculateMacroDistribution(
        agg.totals.proteinG,
        agg.totals.carbsG,
        agg.totals.fatG
      ),
    [agg]
  );

  const topContributors = useMemo(() => {
    return [...dayEntries]
      .sort((a, b) => (b.nutrients.calories ?? 0) - (a.nutrients.calories ?? 0))
      .slice(0, 8);
  }, [dayEntries]);

  const primaryKeys = ['calories', 'proteinG', 'carbsG', 'fatG', 'fiberG'] as const;
  const extendedKeys = ALL_NUTRIENT_KEYS.filter(
    (k) => !primaryKeys.includes(k as typeof primaryKeys[number])
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Nutrition Analysis · {formatFriendlyDate(selectedDate)}
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Detailed macronutrient and micronutrient breakdown with data-completeness tracking.
        </p>
      </div>

      {dayEntries.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-ink-secondary">
            No food entries recorded for {formatFriendlyDate(selectedDate)} yet.
          </p>
          <button
            type="button"
            onClick={() => openQuickLog('breakfast', selectedDate)}
            className="px-4 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
          >
            Log First Meal
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Macro Distribution */}
            <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-ink">Energy &amp; Macro Split</h2>
              <MacroDonutChart
                proteinG={agg.totals.proteinG ?? 0}
                carbsG={agg.totals.carbsG ?? 0}
                fatG={agg.totals.fatG ?? 0}
                calories={agg.totals.calories ?? null}
              />
              <p className="text-xs text-ink-muted">
                Energy from macros: {Math.round(macroDist.macroCaloriesTotal)} kcal (4 kcal/g protein &amp; carbs, 9 kcal/g fat). Source-reported calories may differ slightly due to fiber or label rounding.
              </p>
            </section>

            {/* Top Food Contributors */}
            <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-ink">Food Contribution Breakdown</h2>
              <div className="divide-y divide-line">
                {topContributors.map((entry) => {
                  const totalCal = agg.totals.calories ?? 0;
                  const share =
                    totalCal > 0 && entry.nutrients.calories
                      ? Math.round((entry.nutrients.calories / totalCal) * 100)
                      : 0;
                  return (
                    <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-ink truncate">{entry.foodName}</p>
                        <p className="text-xs text-ink-muted">
                          {entry.mealCategory} · {share}% of daily energy
                        </p>
                      </div>
                      <span className="font-mono-num text-xs text-ink shrink-0">
                        {roundDisplay(entry.nutrients.calories, 0)} kcal · P{' '}
                        {roundDisplay(entry.nutrients.proteinG, 1)}g
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Micronutrients & Completeness Table */}
          <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Micronutrients &amp; Lipid Details
                </h2>
                <p className="text-xs text-ink-muted">
                  Completeness shows how many of today&apos;s {dayEntries.length} logged foods reported each nutrient.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDetailedTable((v) => !v)}
                className="text-xs font-medium text-accent hover:underline"
              >
                {showDetailedTable ? 'Hide unrecorded nutrients' : 'Show all 12 micronutrients'}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-line text-xs text-ink-muted">
                    <th className="py-2 pr-4 font-medium">Nutrient</th>
                    <th className="py-2 px-4 font-medium text-right">Recorded Total</th>
                    <th className="py-2 pl-4 font-medium text-right">Data Coverage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {extendedKeys
                    .filter((key) => {
                      if (showDetailedTable) return true;
                      const comp = agg.completeness[key];
                      return comp && comp.presentCount > 0;
                    })
                    .map((key) => {
                      const meta = NUTRIENT_LABELS[key];
                      const val = agg.totals[key];
                      const comp = agg.completeness[key];
                      return (
                        <tr key={key}>
                          <td className="py-2.5 pr-4 text-ink-secondary">{meta.label}</td>
                          <td className="py-2.5 px-4 text-right font-mono-num text-ink">
                            {val !== null && val !== undefined
                              ? `${roundDisplay(val, 1)} ${meta.unit}`
                              : '—'}
                          </td>
                          <td className="py-2.5 pl-4 text-right text-xs text-ink-muted font-mono-num">
                            {comp
                              ? `${comp.presentCount} of ${comp.totalCount} items`
                              : '0 items'}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            <p className="text-xs text-ink-muted pt-2 border-t border-line">
              Disclaimer: Nutritional targets ({profile.targets.methodology === 'mifflin_st_jeor_estimate' ? 'Mifflin-St Jeor estimate' : 'custom configuration'}) are for general informational use, not medical diagnosis or treatment.
            </p>
          </section>
        </>
      )}
    </div>
  );
};

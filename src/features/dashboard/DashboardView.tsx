import React, { useMemo } from 'react';
import { ArrowRight, Copy, Droplets, Plus, Scale, Sparkles } from 'lucide-react';
import { DEFAULT_MEAL_CATEGORIES } from '../../config/app';
import {
  calculateDailyTotals,
  calculateMealTotals,
  computeWeightSummary,
} from '../../calculations/nutrition/nutritionEngine';
import { formatVolumeDisplay, formatWeightDisplay, roundDisplay } from '../../calculations/units/unitConverter';
import { useApp } from '../../app/providers/AppContext';
import { addDaysISO, formatFriendlyDate } from '../../utils/dateUtils';
import { MacroDonutChart } from '../../components/charts/NutritionCharts';

export const DashboardView: React.FC = () => {
  const {
    profile,
    selectedDate,
    diaryEntries,
    hydrationEntries,
    weightEntries,
    openQuickLog,
    copyPreviousDayToDate,
    logHydration,
    navigate,
    setOnboardingOpen,
  } = useApp();

  const dayEntries = useMemo(
    () => diaryEntries.filter((e) => e.date === selectedDate),
    [diaryEntries, selectedDate]
  );

  const dayTotals = useMemo(() => calculateDailyTotals(dayEntries), [dayEntries]);
  const mealTotals = useMemo(() => calculateMealTotals(dayEntries), [dayEntries]);

  const dayHydrationMl = useMemo(
    () =>
      hydrationEntries
        .filter((h) => h.date === selectedDate)
        .reduce((sum, h) => sum + h.amountMl, 0),
    [hydrationEntries, selectedDate]
  );

  const weightSummary = useMemo(() => computeWeightSummary(weightEntries), [weightEntries]);

  const caloriesConsumed = dayTotals.totals.calories ?? null;
  const calorieTarget = profile.targets.calories ?? null;
  const remainingCalories =
    calorieTarget !== null && caloriesConsumed !== null
      ? Math.round(calorieTarget - caloriesConsumed)
      : calorieTarget;

  const allMeals = [
    ...DEFAULT_MEAL_CATEGORIES,
    ...profile.customMealCategories.map((c) => ({ id: c, label: c })),
  ];

  // Strictly factual daily observations derived from real records
  const observations = useMemo(() => {
    const notes: string[] = [];
    if (dayEntries.length === 0) {
      notes.push(
        `No meals logged for ${formatFriendlyDate(selectedDate)} yet. Log your first item or copy yesterday's entries to see real-time breakdowns.`
      );
      return notes;
    }

    if (profile.targets.proteinG && dayTotals.totals.proteinG !== null && dayTotals.totals.proteinG !== undefined) {
      const pct = Math.round((dayTotals.totals.proteinG / profile.targets.proteinG) * 100);
      notes.push(
        `Protein intake is ${roundDisplay(dayTotals.totals.proteinG, 1)}g (${pct}% of your ${profile.targets.proteinG}g target).`
      );
    }

    if (dayTotals.totals.fiberG !== null && dayTotals.totals.fiberG !== undefined) {
      notes.push(
        `Recorded dietary fiber today is ${roundDisplay(dayTotals.totals.fiberG, 1)}g${
          dayTotals.completeness.fiberG?.hasMissingData
            ? ` across ${dayTotals.completeness.fiberG.presentCount} of ${dayTotals.completeness.fiberG.totalCount} items that report fiber`
            : ''
        }.`
      );
    }

    const hydPct = Math.round((dayHydrationMl / Math.max(1, profile.targets.hydrationMl)) * 100);
    notes.push(
      `Hydration is at ${formatVolumeDisplay(dayHydrationMl, profile.measurementSystem)} (${hydPct}% of your ${formatVolumeDisplay(
        profile.targets.hydrationMl,
        profile.measurementSystem
      )} goal).`
    );

    return notes;
  }, [dayEntries.length, dayTotals, dayHydrationMl, profile, selectedDate]);

  const progressBar = (value: number | null | undefined, target: number | null | undefined, color: string) => {
    const pct =
      value !== null && value !== undefined && target && target > 0
        ? Math.min(100, Math.round((value / target) * 100))
        : 0;
    return (
      <div className="h-2 w-full rounded-full bg-surface-subtle overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    );
  };

  const yesterday = addDaysISO(selectedDate, -1);
  const yesterdayCount = diaryEntries.filter((e) => e.date === yesterday).length;

  return (
    <div className="space-y-6">
      {/* Header & Optional Setup Prompt */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            {formatFriendlyDate(selectedDate)} Overview
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            {dayEntries.length > 0
              ? `${dayEntries.length} food item${dayEntries.length === 1 ? '' : 's'} recorded · Local-first persistence active`
              : 'Ready to track meals, hydration, and daily macro balance.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {yesterdayCount > 0 && (
            <button
              type="button"
              onClick={() => copyPreviousDayToDate(yesterday, selectedDate)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-line bg-surface rounded-lg text-ink-secondary hover:text-ink transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Yesterday ({yesterdayCount})
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('planner')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-line bg-surface rounded-lg text-ink-secondary hover:text-ink transition-colors"
          >
            Meal Planner
          </button>
          <button
            type="button"
            onClick={() => navigate('recipes')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-line bg-surface rounded-lg text-ink-secondary hover:text-ink transition-colors"
          >
            Browse Recipes
          </button>
        </div>
      </div>

      {!profile.onboardingCompleted && (
        <div className="p-4 rounded-xl border border-line bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-ink">
              Personalize your nutrition targets and food filters
            </p>
            <p className="text-xs text-ink-secondary">
              Set optional calorie &amp; macro goals, dietary allergies, preferred cuisines, and units.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOnboardingOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0"
          >
            Configure Profile
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Primary Nutrition & Hydration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Nutrition Summary (2 cols on desktop) */}
        <section className="lg:col-span-2 bg-surface border border-line rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">Daily Nutrition</h2>
              <p className="text-xs text-ink-muted">
                {calorieTarget
                  ? `Target ${calorieTarget} kcal · ${
                      remainingCalories !== null && remainingCalories >= 0
                        ? `${remainingCalories} kcal remaining`
                        : `${Math.abs(remainingCalories ?? 0)} kcal above target`
                    }`
                  : 'No calorie target configured yet (configure in Settings)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('nutrition')}
              className="text-xs font-medium text-accent hover:underline whitespace-nowrap"
            >
              Full breakdown
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <MacroDonutChart
              proteinG={dayTotals.totals.proteinG ?? 0}
              carbsG={dayTotals.totals.carbsG ?? 0}
              fatG={dayTotals.totals.fatG ?? 0}
              calories={caloriesConsumed}
            />

            <div className="space-y-3.5">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-ink-secondary">Protein</span>
                  <span className="font-mono-num text-ink">
                    {roundDisplay(dayTotals.totals.proteinG, 1)}g
                    {profile.targets.proteinG ? ` / ${profile.targets.proteinG}g` : ''}
                  </span>
                </div>
                {progressBar(dayTotals.totals.proteinG, profile.targets.proteinG, 'var(--color-protein)')}
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-ink-secondary">Carbohydrates</span>
                  <span className="font-mono-num text-ink">
                    {roundDisplay(dayTotals.totals.carbsG, 1)}g
                    {profile.targets.carbsG ? ` / ${profile.targets.carbsG}g` : ''}
                  </span>
                </div>
                {progressBar(dayTotals.totals.carbsG, profile.targets.carbsG, 'var(--color-carbs)')}
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-ink-secondary">Total Fat</span>
                  <span className="font-mono-num text-ink">
                    {roundDisplay(dayTotals.totals.fatG, 1)}g
                    {profile.targets.fatG ? ` / ${profile.targets.fatG}g` : ''}
                  </span>
                </div>
                {progressBar(dayTotals.totals.fatG, profile.targets.fatG, 'var(--color-fat)')}
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-ink-secondary">Dietary Fiber</span>
                  <span className="font-mono-num text-ink">
                    {roundDisplay(dayTotals.totals.fiberG, 1)}g
                    {profile.targets.fiberG ? ` / ${profile.targets.fiberG}g` : ''}
                  </span>
                </div>
                {progressBar(dayTotals.totals.fiberG, profile.targets.fiberG, 'var(--color-fiber)')}
              </div>
            </div>
          </div>
        </section>

        {/* Hydration & Optional Body Progress */}
        <section className="bg-surface border border-line rounded-xl p-5 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink flex items-center gap-2">
                <Droplets className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                Hydration
              </h2>
              <button
                type="button"
                onClick={() => navigate('hydration')}
                className="text-xs font-medium text-accent hover:underline"
              >
                History
              </button>
            </div>

            <div>
              <p className="text-2xl font-semibold font-mono-num text-ink">
                {formatVolumeDisplay(dayHydrationMl, profile.measurementSystem)}
              </p>
              <p className="text-xs text-ink-muted mt-0.5">
                Goal: {formatVolumeDisplay(profile.targets.hydrationMl, profile.measurementSystem)} ·{' '}
                {Math.max(0, profile.targets.hydrationMl - dayHydrationMl)} ml remaining
              </p>
            </div>

            {progressBar(dayHydrationMl, profile.targets.hydrationMl, 'var(--color-hydration)')}

            <div className="grid grid-cols-3 gap-2 pt-1">
              {[250, 500, 750].map((ml) => (
                <button
                  key={ml}
                  type="button"
                  onClick={() => logHydration(ml, selectedDate, `${ml} ml quick add`)}
                  className="py-2 px-2 text-xs font-mono-num font-medium border border-line rounded-lg hover:border-accent hover:bg-accent-subtle transition-colors"
                >
                  +{ml} ml
                </button>
              ))}
            </div>
          </div>

          {profile.trackWeightProgress && (
            <div className="pt-4 border-t border-line flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Scale className="w-4 h-4 text-ink-muted" />
                <div>
                  <p className="text-xs text-ink-muted">Latest weight</p>
                  <p className="text-sm font-mono-num font-medium text-ink">
                    {weightSummary.latest
                      ? formatWeightDisplay(weightSummary.latest.weightKg, profile.measurementSystem)
                      : 'Not recorded'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('analytics')}
                className="text-xs font-medium text-accent hover:underline"
              >
                Progress
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Meals Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Today&apos;s Meals</h2>
          <button
            type="button"
            onClick={() => navigate('diary')}
            className="text-xs font-medium text-accent hover:underline"
          >
            Open full diary
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {allMeals.map((meal) => {
            const items = dayEntries.filter((e) => e.mealCategory === meal.id);
            const agg = mealTotals[meal.id];
            return (
              <div
                key={meal.id}
                className="bg-surface border border-line rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">{meal.label}</h3>
                    <p className="text-xs text-ink-muted font-mono-num">
                      {items.length > 0
                        ? `${roundDisplay(agg?.totals.calories, 0)} kcal · P ${roundDisplay(
                            agg?.totals.proteinG,
                            0
                          )}g · C ${roundDisplay(agg?.totals.carbsG, 0)}g · F ${roundDisplay(
                            agg?.totals.fatG,
                            0
                          )}g`
                        : 'No foods logged'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openQuickLog(meal.id, selectedDate)}
                    aria-label={`Add food to ${meal.label}`}
                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border border-line hover:border-accent hover:text-accent transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {items.length > 0 && (
                  <ul className="divide-y divide-line border-t border-line pt-2 text-xs">
                    {items.slice(0, 4).map((item) => (
                      <li key={item.id} className="py-1.5 flex items-center justify-between gap-2">
                        <span className="text-ink-secondary truncate">
                          {item.foodName} ({item.quantity} × {item.servingSize} {item.servingUnit})
                        </span>
                        <span className="font-mono-num text-ink shrink-0">
                          {roundDisplay(item.nutrients.calories, 0)} kcal
                        </span>
                      </li>
                    ))}
                    {items.length > 4 && (
                      <li className="pt-1.5 text-ink-muted">
                        +{items.length - 4} more item(s) in diary
                      </li>
                    )}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Factual Daily Insights */}
      <section className="bg-surface border border-line rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent" />
          <h2 className="text-base font-semibold text-ink">Observed Daily Insights</h2>
        </div>
        <ul className="space-y-2 text-sm text-ink-secondary">
          {observations.map((obs, idx) => (
            <li key={idx} className="leading-relaxed">
              {obs}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};

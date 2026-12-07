import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { DEFAULT_MEAL_CATEGORIES } from '../../config/app';
import {
  calculateRecipeNutrition,
  scaleNutrientProfile,
  sumNutrientProfiles,
} from '../../calculations/nutrition/nutritionEngine';
import { roundDisplay } from '../../calculations/units/unitConverter';
import { useApp } from '../../app/providers/AppContext';
import { MealCategory, MealPlanEntry } from '../../types/nutrition';
import {
  addDaysISO,
  generateId,
  getTodayISO,
  getWeekDatesISO,
  getWeekStartISO,
} from '../../utils/dateUtils';
import { Modal } from '../../components/ui/Modal';

export const MealPlannerView: React.FC = () => {
  const {
    profile,
    recipes,
    foods,
    foodMap,
    mealPlans,
    planTemplates,
    saveMealPlan,
    deleteMealPlan,
    convertPlanToDiary,
    savePlanTemplate,
    applyPlanTemplate,
    generateGroceriesFromWeekPlan,
    notifyToast,
  } = useApp();

  const [weekStart, setWeekStart] = useState<string>(() => getWeekStartISO(getTodayISO()));
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [addModal, setAddModal] = useState<{ date: string; meal: MealCategory } | null>(null);
  const [sourceType, setSourceType] = useState<'recipe' | 'food'>('recipe');
  const [selectedId, setSelectedId] = useState<string>('');
  const [servings, setServings] = useState<number>(1);
  const [tplName, setTplName] = useState('');
  const [tplModalOpen, setTplModalOpen] = useState(false);

  const weekDates = useMemo(() => getWeekDatesISO(weekStart), [weekStart]);

  const monthDates = useMemo(() => {
    const [y, m] = weekStart.split('-').map(Number);
    const first = new Date(y, (m || 1) - 1, 1);
    const daysInMonth = new Date(y, m || 1, 0).getDate();
    return Array.from({ length: daysInMonth }, (_, i) => {
      const dt = new Date(first);
      dt.setDate(i + 1);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
    });
  }, [weekStart]);

  // Allergen-safe recipe suggestions
  const safeRecipes = useMemo(() => {
    if (profile.allergies.length === 0) return recipes;
    const lowerUser = profile.allergies.map((a) => a.toLowerCase());
    return recipes.filter((r) => !r.allergens.some((a) => lowerUser.includes(a.toLowerCase())));
  }, [recipes, profile.allergies]);

  const handleAddPlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addModal) return;

    const now = new Date().toISOString();
    if (sourceType === 'recipe') {
      const recipe = safeRecipes.find((r) => r.id === selectedId) || safeRecipes[0];
      if (!recipe) return;
      const summary = calculateRecipeNutrition(recipe, foodMap);
      const scaled = scaleNutrientProfile(summary.perServingNutrients, servings);
      await saveMealPlan({
        id: generateId('plan'),
        userId: profile.id,
        date: addModal.date,
        mealCategory: addModal.meal,
        title: recipe.title,
        recipeId: recipe.id,
        servings,
        estimatedNutrients: scaled,
        isEstimate: true,
        createdAt: now,
        updatedAt: now,
      });
    } else {
      const food = foods.find((f) => f.id === selectedId) || foods[0];
      if (!food) return;
      await saveMealPlan({
        id: generateId('plan'),
        userId: profile.id,
        date: addModal.date,
        mealCategory: addModal.meal,
        title: food.name,
        foodId: food.id,
        servings,
        estimatedNutrients: scaleNutrientProfile(food.nutrientsPerServing, servings),
        isEstimate: food.isEstimate,
        createdAt: now,
        updatedAt: now,
      });
    }
    notifyToast('Added to meal plan', 'success');
    setAddModal(null);
  };

  const handleDuplicateToTomorrow = async (plan: MealPlanEntry) => {
    const now = new Date().toISOString();
    await saveMealPlan({
      ...plan,
      id: generateId('plan'),
      date: addDaysISO(plan.date, 1),
      convertedToDiaryAt: undefined,
      createdAt: now,
      updatedAt: now,
    });
    notifyToast(`Duplicated "${plan.title}" to next day`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Meal Planner</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Plan upcoming meals, convert plans into diary entries, and generate weekly grocery lists.
            {profile.allergies.length > 0 &&
              ` Allergen filter active (${profile.allergies.join(', ')}).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-surface border border-line rounded-lg p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                viewMode === 'week' ? 'bg-accent text-white' : 'text-ink-secondary'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                viewMode === 'month' ? 'bg-accent text-white' : 'text-ink-secondary'
              }`}
            >
              Monthly
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTplModalOpen(true)}
            className="px-3 py-2 text-xs font-medium border border-line bg-surface rounded-lg text-ink-secondary hover:text-ink"
          >
            Save Week Template
          </button>

          <button
            type="button"
            onClick={() => generateGroceriesFromWeekPlan(weekDates)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
          >
            <ShoppingBasket className="w-3.5 h-3.5" />
            Generate Week Groceries
          </button>
        </div>
      </div>

      {/* Week Navigation + Saved Templates */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-line rounded-xl px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWeekStart(addDaysISO(weekStart, -7))}
            aria-label="Previous week"
            className="p-1.5 rounded-lg border border-line hover:bg-surface-subtle"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-mono-num font-medium text-ink">
            {weekDates[0]} — {weekDates[6]}
          </span>
          <button
            type="button"
            onClick={() => setWeekStart(addDaysISO(weekStart, 7))}
            aria-label="Next week"
            className="p-1.5 rounded-lg border border-line hover:bg-surface-subtle"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {planTemplates.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-ink-muted">Apply template:</span>
            {planTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyPlanTemplate(tpl, weekStart)}
                className="px-2.5 py-1 rounded border border-line hover:border-accent text-ink-secondary hover:text-ink"
              >
                {tpl.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {viewMode === 'week' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
          {weekDates.map((dateStr) => {
            const dt = new Date(`${dateStr}T12:00:00`);
            const dayLabel = dt.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' });
            const dayPlans = mealPlans.filter((p) => p.date === dateStr);
            const dayAgg = sumNutrientProfiles(dayPlans.map((p) => p.estimatedNutrients));

            return (
              <div
                key={dateStr}
                className="bg-surface border border-line rounded-xl p-3 flex flex-col justify-between gap-3"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-line">
                    <span className="text-xs font-semibold text-ink">{dayLabel}</span>
                    <span className="text-[11px] font-mono-num text-ink-muted">
                      {dayPlans.length > 0
                        ? `~${roundDisplay(dayAgg.totals.calories, 0)} kcal`
                        : 'Open'}
                    </span>
                  </div>

                  {DEFAULT_MEAL_CATEGORIES.map((meal) => {
                    const slotPlans = dayPlans.filter((p) => p.mealCategory === meal.id);
                    return (
                      <div key={meal.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-ink-muted">{meal.label}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(safeRecipes[0]?.id || '');
                              setServings(1);
                              setSourceType('recipe');
                              setAddModal({ date: dateStr, meal: meal.id });
                            }}
                            aria-label={`Plan ${meal.label} on ${dateStr}`}
                            className="text-accent hover:underline inline-flex items-center gap-0.5"
                          >
                            <Plus className="w-3 h-3" /> Add
                          </button>
                        </div>

                        {slotPlans.map((p) => (
                          <div
                            key={p.id}
                            className="p-2 rounded-lg bg-surface-subtle border border-line/70 space-y-1.5"
                          >
                            <p className="text-xs font-medium text-ink leading-snug">{p.title}</p>
                            <p className="text-[11px] font-mono-num text-ink-muted">
                              {p.servings} serv · ~{roundDisplay(p.estimatedNutrients.calories, 0)} kcal
                            </p>
                            <div className="flex items-center justify-between pt-1 border-t border-line/60">
                              <button
                                type="button"
                                onClick={() => convertPlanToDiary(p)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                                title="Log to Food Diary"
                              >
                                <CalendarCheck className="w-3 h-3" />
                                {p.convertedToDiaryAt ? 'Logged' : 'Log'}
                              </button>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateToTomorrow(p)}
                                  aria-label="Copy to next day"
                                  className="p-1 text-ink-muted hover:text-ink"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteMealPlan(p.id)}
                                  aria-label="Remove planned meal"
                                  className="p-1 text-ink-muted hover:text-rose-600"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-xl p-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {monthDates.map((d) => {
              const items = mealPlans.filter((p) => p.date === d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setWeekStart(getWeekStartISO(d));
                    setViewMode('week');
                  }}
                  className="p-2.5 text-left rounded-lg border border-line hover:border-accent transition-colors min-h-[76px] flex flex-col justify-between"
                >
                  <span className="text-xs font-mono-num font-medium text-ink">
                    {d.slice(8)}
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    {items.length > 0 ? `${items.length} planned` : '—'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Planned Meal Modal */}
      <Modal
        open={Boolean(addModal)}
        onClose={() => setAddModal(null)}
        title="Schedule Planned Meal"
        subtitle={addModal ? `${addModal.date} · ${addModal.meal}` : undefined}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddPlanSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 bg-surface-subtle rounded-lg text-xs">
            <button
              type="button"
              onClick={() => {
                setSourceType('recipe');
                setSelectedId(safeRecipes[0]?.id || '');
              }}
              className={`py-1.5 rounded-md font-medium ${
                sourceType === 'recipe' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
              }`}
            >
              From Recipe ({safeRecipes.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceType('food');
                setSelectedId(foods[0]?.id || '');
              }}
              className={`py-1.5 rounded-md font-medium ${
                sourceType === 'food' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
              }`}
            >
              From Food ({foods.length})
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">
              {sourceType === 'recipe' ? 'Select allergen-safe recipe' : 'Select food item'}
            </label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
            >
              {sourceType === 'recipe'
                ? safeRecipes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))
                : foods.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Servings</label>
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={servings}
              onChange={(e) => setServings(Math.max(0.5, Number(e.target.value) || 1))}
              className="w-full px-3 py-2 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddModal(null)}
              className="px-4 py-2 text-sm text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover"
            >
              Add to Plan
            </button>
          </div>
        </form>
      </Modal>

      {/* Save Weekly Template Modal */}
      <Modal
        open={tplModalOpen}
        onClose={() => setTplModalOpen(false)}
        title="Save Weekly Plan Template"
        subtitle="Save all meals scheduled in this 7-day window to reuse in future weeks."
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!tplName.trim()) return;
            await savePlanTemplate(tplName, weekDates);
            setTplName('');
            setTplModalOpen(false);
          }}
          className="space-y-4"
        >
          <input
            type="text"
            required
            value={tplName}
            onChange={(e) => setTplName(e.target.value)}
            placeholder="e.g., Balanced Kenyan Week"
            className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTplModalOpen(false)}
              className="px-4 py-2 text-sm text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover"
            >
              Save Template
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

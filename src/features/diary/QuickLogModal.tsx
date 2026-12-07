import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Heart, Clock } from 'lucide-react';
import { DEFAULT_MEAL_CATEGORIES } from '../../config/app';
import { computeFoodNutritionForServing } from '../../calculations/nutrition/nutritionEngine';
import { roundDisplay } from '../../calculations/units/unitConverter';
import { useApp } from '../../app/providers/AppContext';
import {
  filterLocalFoods,
  searchExternalFoodProviders,
} from '../../services/food-providers/foodSearchService';
import { FoodRecord, MealCategory } from '../../types/nutrition';
import { Modal } from '../../components/ui/Modal';
import { CreateCustomFoodModal } from '../foods/CreateCustomFoodModal';
import { formatSourceLabel } from '../foods/FoodDetailModal';

export const QuickLogModal: React.FC = () => {
  const {
    quickLog,
    closeQuickLog,
    foods,
    favoriteFoodIds,
    savedMeals,
    profile,
    logFoodToDiary,
    applySavedMealToDiary,
    recordSearchQuery,
  } = useApp();

  const [query, setQuery] = useState('');
  const [mealCategory, setMealCategory] = useState<MealCategory>(quickLog.mealCategory);
  const [selectedFood, setSelectedFood] = useState<FoodRecord | null>(null);
  const [servingSize, setServingSize] = useState<number>(100);
  const [servingUnit, setServingUnit] = useState<string>('g');
  const [quantity, setQuantity] = useState<number>(1);
  const [externalResults, setExternalResults] = useState<FoodRecord[]>([]);
  const [searchingExternal, setSearchingExternal] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (quickLog.open) {
      setMealCategory(quickLog.mealCategory);
      setSelectedFood(null);
    }
  }, [quickLog.open, quickLog.mealCategory]);

  // Debounced external food search
  useEffect(() => {
    const q = query.trim();
    if (!quickLog.open || q.length < 2) {
      setExternalResults([]);
      setSearchingExternal(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchingExternal(true);
      try {
        await recordSearchQuery(q);
        const res = await searchExternalFoodProviders(q, controller.signal);
        setExternalResults(res.results);
      } catch {
        setExternalResults([]);
      } finally {
        setSearchingExternal(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, quickLog.open, recordSearchQuery]);

  const localMatches = useMemo(() => {
    const list = filterLocalFoods(foods, query);
    // Prioritize favorites when no query
    if (!query.trim()) {
      const favs = list.filter((f) => favoriteFoodIds.includes(f.id));
      const rest = list.filter((f) => !favoriteFoodIds.includes(f.id));
      return [...favs, ...rest].slice(0, 14);
    }
    return list.slice(0, 15);
  }, [foods, query, favoriteFoodIds]);

  const selectFood = (food: FoodRecord) => {
    setSelectedFood(food);
    setServingSize(food.servingSize);
    setServingUnit(food.servingUnit);
    setQuantity(1);
  };

  const previewNutrients = useMemo(() => {
    if (!selectedFood) return null;
    return computeFoodNutritionForServing(selectedFood, servingSize, servingUnit, quantity);
  }, [selectedFood, servingSize, servingUnit, quantity]);

  const allMeals = [
    ...DEFAULT_MEAL_CATEGORIES,
    ...profile.customMealCategories.map((c) => ({ id: c, label: c })),
  ];

  const handleConfirmLog = async () => {
    if (!selectedFood) return;
    await logFoodToDiary({
      food: selectedFood,
      date: quickLog.date,
      mealCategory,
      servingSize: Math.max(0.1, servingSize),
      servingUnit,
      quantity: Math.max(0.1, quantity),
    });
    setSelectedFood(null);
    setQuery('');
    closeQuickLog();
  };

  return (
    <>
      <Modal
        open={quickLog.open}
        onClose={closeQuickLog}
        title="Quick Log Food"
        subtitle={`Target date: ${quickLog.date}`}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          {/* Top Controls: Search + Meal Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 relative">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ugali, sukuma wiki, salmon, oats..."
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink focus:outline-none focus:border-accent"
              />
            </div>
            <select
              value={mealCategory}
              onChange={(e) => setMealCategory(e.target.value)}
              aria-label="Meal category"
              className="px-3 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            >
              {allMeals.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Fast Portion Editor once food selected */}
          {selectedFood && previewNutrients && (
            <div className="p-4 rounded-xl bg-accent-subtle border border-accent/30 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">{selectedFood.name}</p>
                  <p className="text-xs text-ink-muted">
                    {formatSourceLabel(selectedFood.source, selectedFood.isEstimate)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFood(null)}
                  className="text-xs text-ink-secondary hover:text-ink"
                >
                  Change food
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-ink-muted mb-1">Serving size</label>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    value={servingSize}
                    onChange={(e) => setServingSize(Math.max(0.1, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-surface border border-line rounded-lg text-ink"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-muted mb-1">Unit</label>
                  <input
                    type="text"
                    value={servingUnit}
                    readOnly
                    className="w-full px-2.5 py-1.5 text-sm bg-surface-subtle border border-line rounded-lg text-ink-secondary"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-muted mb-1">Servings</label>
                  <input
                    type="number"
                    min={0.1}
                    step="0.25"
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(0.1, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-surface border border-line rounded-lg text-ink"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line/60">
                <div className="flex items-center gap-4 text-xs font-mono-num text-ink">
                  <span>{roundDisplay(previewNutrients.nutrients.calories, 0)} kcal</span>
                  <span>P {roundDisplay(previewNutrients.nutrients.proteinG, 1)}g</span>
                  <span>C {roundDisplay(previewNutrients.nutrients.carbsG, 1)}g</span>
                  <span>F {roundDisplay(previewNutrients.nutrients.fatG, 1)}g</span>
                </div>
                <button
                  type="button"
                  onClick={handleConfirmLog}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Add to {allMeals.find((m) => m.id === mealCategory)?.label ?? mealCategory}
                </button>
              </div>
            </div>
          )}

          {/* Saved Meals Quick Apply */}
          {!query.trim() && savedMeals.length > 0 && !selectedFood && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-muted flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Saved Meals (1-click log)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {savedMeals.map((meal) => (
                  <button
                    key={meal.id}
                    type="button"
                    onClick={async () => {
                      await applySavedMealToDiary(meal, quickLog.date, mealCategory);
                      closeQuickLog();
                    }}
                    className="p-2.5 text-left rounded-lg border border-line hover:border-accent transition-colors flex items-center justify-between gap-2"
                  >
                    <span className="text-sm font-medium text-ink truncate">{meal.name}</span>
                    <span className="text-xs text-ink-muted shrink-0">{meal.items.length} items</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Search Results List */}
          {!selectedFood && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-ink-muted">
                  {query.trim() ? 'Local & Custom Matches' : 'Local Reference & Favorites'}
                </p>
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  + Create custom food
                </button>
              </div>

              <div className="divide-y divide-line border border-line rounded-xl max-h-64 overflow-y-auto">
                {localMatches.length === 0 ? (
                  <p className="p-4 text-sm text-ink-muted text-center">
                    No local matches found. Check external results below or create a custom food.
                  </p>
                ) : (
                  localMatches.map((food) => {
                    const isFav = favoriteFoodIds.includes(food.id);
                    return (
                      <button
                        key={food.id}
                        type="button"
                        onClick={() => selectFood(food)}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-surface-subtle transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink truncate flex items-center gap-1.5">
                            {isFav && <Heart className="w-3 h-3 text-rose-500 fill-current shrink-0" />}
                            <span className="truncate">{food.name}</span>
                          </p>
                          <p className="text-xs text-ink-muted truncate">
                            {food.servingSize} {food.servingUnit} · {formatSourceLabel(food.source, food.isEstimate)}
                          </p>
                        </div>
                        <span className="font-mono-num text-xs font-medium text-ink shrink-0">
                          {roundDisplay(food.nutrientsPerServing.calories, 0)} kcal
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {query.trim().length >= 2 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-ink-muted">
                    External Database Results {searchingExternal ? '(Searching...)' : ''}
                  </p>
                  {externalResults.length > 0 && (
                    <div className="divide-y divide-line border border-line rounded-xl max-h-52 overflow-y-auto">
                      {externalResults.map((food) => (
                        <button
                          key={food.id}
                          type="button"
                          onClick={() => selectFood(food)}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-surface-subtle transition-colors flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-ink truncate">{food.name}</p>
                            <p className="text-xs text-ink-muted truncate">
                              {food.brand ? `${food.brand} · ` : ''}
                              {food.servingSize} {food.servingUnit} · {formatSourceLabel(food.source, food.isEstimate)}
                            </p>
                          </div>
                          <span className="font-mono-num text-xs font-medium text-ink shrink-0">
                            {roundDisplay(food.nutrientsPerServing.calories, 0)} kcal
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>

      <CreateCustomFoodModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(food) => selectFood(food)}
      />
    </>
  );
};

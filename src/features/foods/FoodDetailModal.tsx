import React, { useMemo, useState } from 'react';
import { Heart, Plus, AlertTriangle } from 'lucide-react';
import { DEFAULT_MEAL_CATEGORIES, NUTRIENT_LABELS } from '../../config/app';
import {
  ALL_NUTRIENT_KEYS,
  computeFoodNutritionForServing,
} from '../../calculations/nutrition/nutritionEngine';
import { roundDisplay } from '../../calculations/units/unitConverter';
import { useApp } from '../../app/providers/AppContext';
import { FoodRecord, MealCategory } from '../../types/nutrition';
import { Modal } from '../../components/ui/Modal';

interface FoodDetailModalProps {
  food: FoodRecord | null;
  onClose: () => void;
  defaultMealCategory?: MealCategory;
  defaultDate?: string;
}

export function formatSourceLabel(source: FoodRecord['source'], isEstimate: boolean): string {
  const base =
    source === 'open_food_facts'
      ? 'Open Food Facts'
      : source === 'usda_fdc'
      ? 'USDA FoodData Central'
      : source === 'recipe_calculated'
      ? 'Recipe Calculated'
      : source === 'user_created'
      ? 'User Created'
      : 'Local Reference Sample';
  return isEstimate ? `${base} · Estimated` : base;
}

export const FoodDetailModal: React.FC<FoodDetailModalProps> = ({
  food,
  onClose,
  defaultMealCategory = 'breakfast',
  defaultDate,
}) => {
  const {
    profile,
    selectedDate,
    favoriteFoodIds,
    toggleFavoriteFood,
    logFoodToDiary,
  } = useApp();

  const [servingSize, setServingSize] = useState<number>(food?.servingSize ?? 100);
  const [servingUnit, setServingUnit] = useState<string>(food?.servingUnit ?? 'g');
  const [quantity, setQuantity] = useState<number>(1);
  const [mealCategory, setMealCategory] = useState<MealCategory>(defaultMealCategory);
  const [showAllMicros, setShowAllMicros] = useState(false);

  // Sync defaults when food changes
  React.useEffect(() => {
    if (food) {
      setServingSize(food.servingSize);
      setServingUnit(food.servingUnit);
      setQuantity(1);
    }
  }, [food]);

  const computed = useMemo(() => {
    if (!food) return null;
    return computeFoodNutritionForServing(food, servingSize, servingUnit, quantity);
  }, [food, servingSize, servingUnit, quantity]);

  if (!food || !computed) return null;

  const isFavorite = favoriteFoodIds.includes(food.id);
  const allMealOptions = [
    ...DEFAULT_MEAL_CATEGORIES,
    ...profile.customMealCategories.map((c) => ({ id: c, label: c })),
  ];

  const availableUnitOptions = Array.from(
    new Set([
      food.servingUnit,
      ...(food.servingGramWeight ? ['g', 'oz'] : []),
      ...(food.densityGPerMl ? ['ml', 'cup'] : []),
      ...(food.alternativeServings?.map((s) => s.unit) ?? []),
    ])
  );

  const userAllergensFound = food.allergens.filter((a) =>
    profile.allergies.some((ua) => ua.toLowerCase() === a.toLowerCase())
  );

  const macroKeys = ['calories', 'proteinG', 'carbsG', 'fatG', 'fiberG'] as const;
  const microKeys = ALL_NUTRIENT_KEYS.filter((k) => !macroKeys.includes(k as typeof macroKeys[number]));

  const handleLog = async () => {
    await logFoodToDiary({
      food,
      date: defaultDate ?? selectedDate,
      mealCategory,
      servingSize: Math.max(0.1, servingSize),
      servingUnit,
      quantity: Math.max(0.1, quantity),
    });
    onClose();
  };

  return (
    <Modal
      open={Boolean(food)}
      onClose={onClose}
      title={food.name}
      subtitle={`${food.brand ? `${food.brand} · ` : ''}${formatSourceLabel(food.source, food.isEstimate)}`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-6">
        {userAllergensFound.length > 0 && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Allergen alert: Matches your profile allergy ({userAllergensFound.join(', ')}).
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs text-ink-muted">
            {food.cuisine && <span>{food.cuisine}</span>}
            {food.cuisine && <span aria-hidden="true">·</span>}
            <span>Base: {food.servingSize} {food.servingUnit}</span>
            {food.barcode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">Barcode {food.barcode}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => toggleFavoriteFood(food.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border transition-colors ${
              isFavorite
                ? 'border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                : 'border-line text-ink-secondary hover:text-ink'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
            {isFavorite ? 'Saved Favorite' : 'Save Favorite'}
          </button>
        </div>

        {/* Interactive Serving Selector */}
        <div className="p-4 rounded-xl bg-surface-subtle border border-line space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-ink-muted mb-1">Serving size</label>
              <input
                type="number"
                min={0.1}
                step="any"
                value={servingSize}
                onChange={(e) => setServingSize(Math.max(0.1, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-mono-num bg-surface border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-muted mb-1">Unit</label>
              <select
                value={servingUnit}
                onChange={(e) => setServingUnit(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-surface border border-line rounded-lg text-ink"
              >
                {availableUnitOptions.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-ink-muted mb-1">Servings (qty)</label>
              <input
                type="number"
                min={0.1}
                step="0.25"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(0.1, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-mono-num bg-surface border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-muted mb-1">Meal</label>
              <select
                value={mealCategory}
                onChange={(e) => setMealCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-surface border border-line rounded-lg text-ink"
              >
                {allMealOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {food.alternativeServings && food.alternativeServings.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-ink-muted">Quick portions:</span>
              {food.alternativeServings.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setServingSize(opt.amount);
                    setServingUnit(opt.unit);
                    setQuantity(1);
                  }}
                  className="px-2.5 py-1 rounded-md border border-line bg-surface hover:border-accent text-ink-secondary hover:text-ink transition-colors"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Macro Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {macroKeys.map((key) => {
            const meta = NUTRIENT_LABELS[key];
            const val = computed.nutrients[key];
            return (
              <div key={key} className="p-3 rounded-lg border border-line bg-canvas">
                <p className="text-xs text-ink-muted">{meta.shortLabel}</p>
                <p className="text-lg font-semibold font-mono-num text-ink mt-0.5">
                  {roundDisplay(val, key === 'calories' ? 0 : 1)}
                  <span className="text-xs font-normal text-ink-muted ml-1">{meta.unit}</span>
                </p>
              </div>
            );
          })}
        </div>

        {/* Micronutrients & Extended Details */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Additional Nutrients</h3>
            <button
              type="button"
              onClick={() => setShowAllMicros((v) => !v)}
              className="text-xs font-medium text-accent hover:underline"
            >
              {showAllMicros ? 'Hide blank nutrients' : 'Show all nutrient slots'}
            </button>
          </div>
          <p className="text-xs text-ink-muted">
            Missing nutrients are shown as “—” rather than zero so incomplete labels are never mistaken for zero intake.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2 border-t border-line pt-3 text-sm">
            {microKeys
              .filter((k) => showAllMicros || (computed.nutrients[k] !== null && computed.nutrients[k] !== undefined))
              .map((key) => {
                const meta = NUTRIENT_LABELS[key];
                const val = computed.nutrients[key];
                return (
                  <div key={key} className="flex items-center justify-between py-1 border-b border-line/60">
                    <span className="text-ink-secondary text-xs">{meta.label}</span>
                    <span className="font-mono-num text-xs text-ink">
                      {val !== null && val !== undefined ? `${roundDisplay(val, 1)} ${meta.unit}` : '—'}
                    </span>
                  </div>
                );
              })}
          </div>
        </div>

        {(food.ingredientsText || food.allergens.length > 0 || food.notes) && (
          <div className="space-y-2 pt-3 border-t border-line text-xs text-ink-secondary">
            {food.ingredientsText && (
              <p>
                <span className="font-medium text-ink">Ingredients:</span> {food.ingredientsText}
              </p>
            )}
            {food.allergens.length > 0 && (
              <p>
                <span className="font-medium text-ink">Known allergens:</span>{' '}
                {food.allergens.join(', ')}
              </p>
            )}
            {food.notes && <p className="text-ink-muted">{food.notes}</p>}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-ink-secondary hover:text-ink"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleLog}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add to Diary
          </button>
        </div>
      </div>
    </Modal>
  );
};

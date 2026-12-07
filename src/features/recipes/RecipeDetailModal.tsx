import React, { useMemo, useState } from 'react';
import { CalendarPlus, Heart, Plus, ShoppingBasket, Trash2, Copy, Edit3 } from 'lucide-react';
import { DEFAULT_MEAL_CATEGORIES } from '../../config/app';
import { calculateRecipeNutrition } from '../../calculations/nutrition/nutritionEngine';
import { roundDisplay } from '../../calculations/units/unitConverter';
import { useApp } from '../../app/providers/AppContext';
import { MealCategory, Recipe } from '../../types/nutrition';
import { generateId } from '../../utils/dateUtils';
import { Modal } from '../../components/ui/Modal';

interface RecipeDetailModalProps {
  recipe: Recipe | null;
  onClose: () => void;
  onEdit?: (recipe: Recipe) => void;
  onDelete?: (recipe: Recipe) => void;
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  recipe,
  onClose,
  onEdit,
  onDelete,
}) => {
  const {
    foodMap,
    profile,
    selectedDate,
    favoriteRecipeIds,
    toggleFavoriteRecipe,
    logRecipeToDiary,
    addRecipeIngredientsToGroceries,
    saveMealPlan,
    saveRecipe,
    notifyToast,
  } = useApp();

  const [servingsDisplay, setServingsDisplay] = useState<number>(recipe?.servings ?? 2);
  const [logServings, setLogServings] = useState<number>(1);
  const [mealCategory, setMealCategory] = useState<MealCategory>('lunch');
  const [planDate, setPlanDate] = useState<string>(selectedDate);
  const [personalNotes, setPersonalNotes] = useState<string>(recipe?.personalNotes ?? '');

  React.useEffect(() => {
    if (recipe) {
      setServingsDisplay(recipe.servings);
      setLogServings(1);
      setPersonalNotes(recipe.personalNotes ?? '');
    }
  }, [recipe]);

  const nutrition = useMemo(() => {
    if (!recipe) return null;
    return calculateRecipeNutrition(recipe, foodMap, servingsDisplay);
  }, [recipe, foodMap, servingsDisplay]);

  if (!recipe || !nutrition) return null;

  const isFav = favoriteRecipeIds.includes(recipe.id);
  const scaleRatio = servingsDisplay / Math.max(1, recipe.servings);

  const allMeals = [
    ...DEFAULT_MEAL_CATEGORIES,
    ...profile.customMealCategories.map((c) => ({ id: c, label: c })),
  ];

  const handleDuplicate = async () => {
    const now = new Date().toISOString();
    const copy: Recipe = {
      ...recipe,
      id: generateId('rec'),
      title: `${recipe.title} (Copy)`,
      isUserCreated: true,
      source: 'user_created',
      createdAt: now,
      updatedAt: now,
    };
    await saveRecipe(copy);
    onClose();
  };

  const handleSaveNotes = async () => {
    await saveRecipe({
      ...recipe,
      personalNotes: personalNotes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    notifyToast('Recipe notes saved', 'success');
  };

  const handleAddToPlan = async () => {
    const now = new Date().toISOString();
    await saveMealPlan({
      id: generateId('plan'),
      userId: profile.id,
      date: planDate,
      mealCategory,
      title: recipe.title,
      recipeId: recipe.id,
      servings: logServings,
      estimatedNutrients: nutrition.perServingNutrients,
      isEstimate: true,
      createdAt: now,
      updatedAt: now,
    });
    notifyToast(`Added "${recipe.title}" to ${planDate} meal plan`, 'success');
  };

  return (
    <Modal
      open={Boolean(recipe)}
      onClose={onClose}
      title={recipe.title}
      subtitle={`${recipe.cuisine} · ${recipe.prepTimeMinutes + recipe.cookTimeMinutes} min total · ${recipe.difficulty}`}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-6">
        {recipe.imageUrl && (
          <div className="aspect-[16/9] max-h-64 w-full overflow-hidden rounded-xl border border-line bg-surface-subtle">
            <img
              src={recipe.imageUrl}
              alt={recipe.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-secondary leading-relaxed max-w-xl">
            {recipe.description}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleFavoriteRecipe(recipe.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                isFav
                  ? 'border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                  : 'border-line text-ink-secondary hover:text-ink'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
              {isFav ? 'Favorited' : 'Favorite'}
            </button>
            <button
              type="button"
              onClick={handleDuplicate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-line text-ink-secondary hover:text-ink"
            >
              <Copy className="w-3.5 h-3.5" />
              Duplicate
            </button>
            {recipe.isUserCreated && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(recipe)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-line text-ink-secondary hover:text-ink"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>
            )}
            {recipe.isUserCreated && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(recipe)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Recipe Nutrition Calculator */}
        <div className="p-4 rounded-xl bg-surface-subtle border border-line space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Ingredient-Calculated Nutrition (Per Serving · Estimate)
              </h3>
              <p className="text-xs text-ink-muted">
                Recalculates dynamically as servings change.
                {nutrition.missingIngredientCount > 0 &&
                  ` Missing nutrition for: ${nutrition.missingIngredients.join(', ')}.`}
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs text-ink-secondary">
              Yield servings
              <input
                type="number"
                min={1}
                max={50}
                value={servingsDisplay}
                onChange={(e) => setServingsDisplay(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 px-2.5 py-1.5 text-sm font-mono-num bg-surface border border-line rounded-lg text-ink"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Calories', val: nutrition.perServingNutrients.calories, unit: 'kcal', dec: 0 },
              { label: 'Protein', val: nutrition.perServingNutrients.proteinG, unit: 'g', dec: 1 },
              { label: 'Carbs', val: nutrition.perServingNutrients.carbsG, unit: 'g', dec: 1 },
              { label: 'Fat', val: nutrition.perServingNutrients.fatG, unit: 'g', dec: 1 },
              { label: 'Fiber', val: nutrition.perServingNutrients.fiberG, unit: 'g', dec: 1 },
            ].map((m) => (
              <div key={m.label} className="p-2.5 rounded-lg bg-surface border border-line">
                <p className="text-[11px] text-ink-muted">{m.label}</p>
                <p className="text-base font-semibold font-mono-num text-ink">
                  {roundDisplay(m.val, m.dec)} {m.unit}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Ingredients & Instructions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">
                Ingredients ({recipe.ingredients.length})
              </h3>
              <button
                type="button"
                onClick={() => addRecipeIngredientsToGroceries(recipe, scaleRatio)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
              >
                <ShoppingBasket className="w-3.5 h-3.5" />
                Add to Grocery List
              </button>
            </div>
            <ul className="divide-y divide-line border border-line rounded-xl text-sm">
              {recipe.ingredients.map((ing) => (
                <li key={ing.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-ink">
                    {ing.name}
                    {!ing.nutritionAvailable && !ing.foodId && (
                      <span className="text-xs text-ink-muted ml-1.5">(no nutrition data)</span>
                    )}
                  </span>
                  <span className="font-mono-num text-xs text-ink-secondary shrink-0">
                    {roundDisplay(ing.quantity * scaleRatio, 1)} {ing.unit}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-ink">Preparation Steps</h3>
            <ol className="space-y-2.5 text-sm text-ink-secondary">
              {recipe.instructions.map((stepText, idx) => (
                <li key={idx} className="flex gap-2.5">
                  <span className="font-mono-num text-xs font-semibold text-accent mt-0.5 shrink-0">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="leading-relaxed">{stepText}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Personal Notes */}
        <div className="space-y-2 pt-3 border-t border-line">
          <label className="block text-xs font-medium text-ink-secondary">Personal notes</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={personalNotes}
              onChange={(e) => setPersonalNotes(e.target.value)}
              placeholder="e.g., Reduce oil by half, great with extra lime..."
              className="flex-1 px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
            <button
              type="button"
              onClick={handleSaveNotes}
              className="px-3.5 py-2 text-xs font-medium border border-line rounded-lg hover:border-accent text-ink"
            >
              Save Note
            </button>
          </div>
        </div>

        {/* Log to Diary & Add to Meal Plan */}
        <div className="p-4 rounded-xl border border-line bg-canvas flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="grid grid-cols-3 gap-2 flex-1">
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Servings</label>
              <input
                type="number"
                min={0.25}
                step={0.25}
                value={logServings}
                onChange={(e) => setLogServings(Math.max(0.25, Number(e.target.value) || 1))}
                className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-surface border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Meal</label>
              <select
                value={mealCategory}
                onChange={(e) => setMealCategory(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm bg-surface border border-line rounded-lg text-ink"
              >
                {allMeals.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Date</label>
              <input
                type="date"
                value={planDate}
                onChange={(e) => setPlanDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-surface border border-line rounded-lg text-ink"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAddToPlan}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-line bg-surface rounded-lg hover:border-accent text-ink"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              Add to Plan
            </button>
            <button
              type="button"
              onClick={async () => {
                await logRecipeToDiary(recipe, logServings, planDate, mealCategory);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Log to Diary
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

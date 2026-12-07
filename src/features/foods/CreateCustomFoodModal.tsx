import React, { useState } from 'react';
import { COMMON_ALLERGENS } from '../../config/app';
import { CustomFoodInputSchema } from '../../schemas/validation';
import { useApp } from '../../app/providers/AppContext';
import { FoodCategory, FoodRecord } from '../../types/nutrition';
import { generateId } from '../../utils/dateUtils';
import { Modal } from '../../components/ui/Modal';

interface CreateCustomFoodModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (food: FoodRecord) => void;
}

export const CreateCustomFoodModal: React.FC<CreateCustomFoodModalProps> = ({
  open,
  onClose,
  onCreated,
}) => {
  const { user, saveCustomFood } = useApp();
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [cuisine, setCuisine] = useState('Kenyan & East African');
  const [category, setCategory] = useState<FoodCategory>('user_created');
  const [servingSize, setServingSize] = useState('100');
  const [servingUnit, setServingUnit] = useState('g');
  const [calories, setCalories] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [fatG, setFatG] = useState('');
  const [fiberG, setFiberG] = useState('');
  const [sugarG, setSugarG] = useState('');
  const [sodiumMg, setSodiumMg] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [isEstimate, setIsEstimate] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const parseOptNum = (v: string): number | null => {
    const trimmed = v.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const payload = {
      name,
      brand: brand.trim() || undefined,
      cuisine: cuisine.trim() || undefined,
      category,
      servingSize: Number(servingSize),
      servingUnit,
      servingGramWeight: servingUnit === 'g' ? Number(servingSize) : undefined,
      nutrientsPerServing: {
        calories: parseOptNum(calories),
        proteinG: parseOptNum(proteinG),
        carbsG: parseOptNum(carbsG),
        fatG: parseOptNum(fatG),
        fiberG: parseOptNum(fiberG),
        sugarG: parseOptNum(sugarG),
        sodiumMg: parseOptNum(sodiumMg),
      },
      ingredientsText: ingredientsText.trim() || undefined,
      allergens,
      isEstimate,
    };

    const parsed = CustomFoodInputSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check food details.');
      return;
    }

    const food: FoodRecord = {
      id: generateId('food'),
      name: parsed.data.name,
      brand: parsed.data.brand,
      cuisine: parsed.data.cuisine,
      category: parsed.data.category,
      source: 'user_created',
      verificationStatus: 'user_record',
      servingSize: parsed.data.servingSize,
      servingUnit: parsed.data.servingUnit,
      servingGramWeight: parsed.data.servingGramWeight,
      nutrientsPerServing: parsed.data.nutrientsPerServing,
      ingredientsText: parsed.data.ingredientsText,
      allergens: parsed.data.allergens,
      isEstimate: parsed.data.isEstimate,
      lastUpdatedAt: new Date().toISOString(),
      createdByUserId: user.uid,
    };

    await saveCustomFood(food);
    onCreated?.(food);
    setName('');
    setBrand('');
    setCalories('');
    setProteinG('');
    setCarbsG('');
    setFatG('');
    setFiberG('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Custom Food"
      subtitle="Leave unknown nutrients blank rather than entering zero."
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-secondary mb-1">Food name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Homemade Ndengu Stew"
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Brand (optional)</label>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g., Local bakery"
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Cuisine / Origin</label>
            <input
              type="text"
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FoodCategory)}
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
            >
              <option value="user_created">User Created</option>
              <option value="local_dish">Local / Traditional Dish</option>
              <option value="packaged">Packaged Product</option>
              <option value="restaurant">Restaurant Meal</option>
              <option value="ingredient">Ingredient</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Serving *</label>
              <input
                type="number"
                min={0.1}
                step="any"
                required
                value={servingSize}
                onChange={(e) => setServingSize(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Unit *</label>
              <select
                value={servingUnit}
                onChange={(e) => setServingUnit(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
              >
                <option value="g">g</option>
                <option value="ml">ml</option>
                <option value="serving">serving</option>
                <option value="piece">piece</option>
                <option value="cup">cup</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-ink-secondary mb-2">
            Nutrition per serving (leave blank if unknown)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Calories (kcal)</label>
              <input
                type="number"
                min={0}
                step="any"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder="—"
                className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Protein (g)</label>
              <input
                type="number"
                min={0}
                step="any"
                value={proteinG}
                onChange={(e) => setProteinG(e.target.value)}
                placeholder="—"
                className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Carbs (g)</label>
              <input
                type="number"
                min={0}
                step="any"
                value={carbsG}
                onChange={(e) => setCarbsG(e.target.value)}
                placeholder="—"
                className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Fat (g)</label>
              <input
                type="number"
                min={0}
                step="any"
                value={fatG}
                onChange={(e) => setFatG(e.target.value)}
                placeholder="—"
                className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Fiber (g)</label>
              <input
                type="number"
                min={0}
                step="any"
                value={fiberG}
                onChange={(e) => setFiberG(e.target.value)}
                placeholder="—"
                className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Sugar (g)</label>
              <input
                type="number"
                min={0}
                step="any"
                value={sugarG}
                onChange={(e) => setSugarG(e.target.value)}
                placeholder="—"
                className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Sodium (mg)</label>
              <input
                type="number"
                min={0}
                step="any"
                value={sodiumMg}
                onChange={(e) => setSodiumMg(e.target.value)}
                placeholder="—"
                className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Ingredients (optional)</label>
          <input
            type="text"
            value={ingredientsText}
            onChange={(e) => setIngredientsText(e.target.value)}
            placeholder="Green grams, coconut milk, onion, tomato..."
            className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
          />
        </div>

        <div>
          <p className="text-xs font-medium text-ink-secondary mb-1.5">Allergens</p>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_ALLERGENS.map((alg) => {
              const active = allergens.includes(alg);
              return (
                <button
                  key={alg}
                  type="button"
                  onClick={() =>
                    setAllergens((prev) =>
                      prev.includes(alg) ? prev.filter((a) => a !== alg) : [...prev, alg]
                    )
                  }
                  className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                    active
                      ? 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : 'border-line text-ink-secondary'
                  }`}
                >
                  {alg}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={isEstimate}
            onChange={(e) => setIsEstimate(e.target.checked)}
            className="rounded border-line text-accent"
          />
          Mark these values as user-entered estimates (uncheck if copied from a verified label)
        </label>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-ink-secondary">
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
          >
            Save Food
          </button>
        </div>
      </form>
    </Modal>
  );
};

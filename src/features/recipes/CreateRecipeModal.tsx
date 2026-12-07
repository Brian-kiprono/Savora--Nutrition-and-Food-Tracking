import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { COMMON_ALLERGENS, GROCERY_CATEGORIES } from '../../config/app';
import { RecipeInputSchema, sanitizeImageUrl } from '../../schemas/validation';
import { useApp } from '../../app/providers/AppContext';
import { GroceryCategory, Recipe, RecipeIngredient } from '../../types/nutrition';
import { generateId } from '../../utils/dateUtils';
import { Modal } from '../../components/ui/Modal';

interface CreateRecipeModalProps {
  open: boolean;
  editingRecipe?: Recipe | null;
  onClose: () => void;
}

export const CreateRecipeModal: React.FC<CreateRecipeModalProps> = ({
  open,
  editingRecipe,
  onClose,
}) => {
  const { foods, user, saveRecipe } = useApp();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cuisine, setCuisine] = useState('Kenyan & East African');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'challenging'>('easy');
  const [prepTime, setPrepTime] = useState('15');
  const [cookTime, setCookTime] = useState('25');
  const [servings, setServings] = useState('2');
  const [imageUrl, setImageUrl] = useState('');
  const [categories, setCategories] = useState<string[]>(['Dinner']);
  const [allergens, setAllergens] = useState<string[]>([]);
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([
    {
      id: generateId('ing'),
      foodId: foods[0]?.id,
      name: foods[0]?.name || '',
      quantity: 100,
      unit: 'g',
      groceryCategory: 'vegetables',
      nutritionAvailable: Boolean(foods[0]),
    },
  ]);
  const [stepsText, setStepsText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (editingRecipe) {
      setTitle(editingRecipe.title);
      setDescription(editingRecipe.description);
      setCuisine(editingRecipe.cuisine);
      setDifficulty(editingRecipe.difficulty);
      setPrepTime(String(editingRecipe.prepTimeMinutes));
      setCookTime(String(editingRecipe.cookTimeMinutes));
      setServings(String(editingRecipe.servings));
      setImageUrl(editingRecipe.imageUrl || '');
      setCategories(editingRecipe.categories);
      setAllergens(editingRecipe.allergens);
      setIngredients(editingRecipe.ingredients);
      setStepsText(editingRecipe.instructions.join('\n'));
    } else if (open) {
      setTitle('');
      setDescription('');
      setCuisine('Kenyan & East African');
      setDifficulty('easy');
      setPrepTime('15');
      setCookTime('25');
      setServings('2');
      setImageUrl('');
      setCategories(['Dinner']);
      setAllergens([]);
      setIngredients([
        {
          id: generateId('ing'),
          foodId: undefined,
          name: '',
          quantity: 100,
          unit: 'g',
          groceryCategory: 'vegetables',
          nutritionAvailable: false,
        },
      ]);
      setStepsText('');
      setError(null);
    }
  }, [editingRecipe, open]);

  const addIngredientRow = () => {
    setIngredients((prev) => [
      ...prev,
      {
        id: generateId('ing'),
        foodId: undefined,
        name: '',
        quantity: 100,
        unit: 'g',
        groceryCategory: 'other',
        nutritionAvailable: false,
      },
    ]);
  };

  const handleLinkFood = (rowId: string, foodId: string) => {
    const food = foods.find((f) => f.id === foodId);
    setIngredients((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              foodId: food ? food.id : undefined,
              name: food ? food.name : row.name,
              unit: food ? food.servingUnit : row.unit,
              nutritionAvailable: Boolean(food),
            }
          : row
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const instructions = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const parsed = RecipeInputSchema.safeParse({
      title,
      description,
      cuisine,
      difficulty,
      prepTimeMinutes: Number(prepTime) || 0,
      cookTimeMinutes: Number(cookTime) || 0,
      servings: Number(servings) || 1,
      instructions,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check recipe fields.');
      return;
    }

    const cleanIngredients = ingredients.filter((i) => i.name.trim().length > 0);
    if (cleanIngredients.length === 0) {
      setError('Add at least one ingredient with a name.');
      return;
    }

    const now = new Date().toISOString();
    const recipe: Recipe = {
      id: editingRecipe?.id || generateId('rec'),
      userId: user.uid,
      title: parsed.data.title,
      description: parsed.data.description || 'User-created recipe',
      imageUrl: sanitizeImageUrl(imageUrl),
      cuisine: parsed.data.cuisine,
      categories,
      tags: categories,
      difficulty: parsed.data.difficulty,
      prepTimeMinutes: parsed.data.prepTimeMinutes,
      cookTimeMinutes: parsed.data.cookTimeMinutes,
      servings: parsed.data.servings,
      ingredients: cleanIngredients,
      instructions: parsed.data.instructions,
      allergens,
      isUserCreated: true,
      source: 'user_created',
      createdAt: editingRecipe?.createdAt || now,
      updatedAt: now,
    };

    await saveRecipe(recipe);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingRecipe ? 'Edit Recipe' : 'Create New Recipe'}
      subtitle="Link ingredients to catalog foods to compute live nutrition automatically."
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-secondary mb-1">Recipe title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Coconut Ndengu & Chapati"
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-secondary mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short culinary summary..."
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Cuisine</label>
            <input
              type="text"
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Difficulty</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="challenging">Challenging</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Prep (min)</label>
              <input
                type="number"
                min={0}
                value={prepTime}
                onChange={(e) => setPrepTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Cook (min)</label>
              <input
                type="number"
                min={0}
                value={cookTime}
                onChange={(e) => setCookTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Servings *</label>
              <input
                type="number"
                min={1}
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
          </div>
        </div>

        {/* Ingredients Builder */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-ink">Ingredients</label>
            <button
              type="button"
              onClick={addIngredientRow}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Ingredient
            </button>
          </div>

          <div className="space-y-2">
            {ingredients.map((ing) => (
              <div key={ing.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <select
                  aria-label="Link nutrition food"
                  value={ing.foodId || ''}
                  onChange={(e) => handleLinkFood(ing.id, e.target.value)}
                  className="sm:col-span-4 px-2.5 py-2 text-xs bg-canvas border border-line rounded-lg text-ink"
                >
                  <option value="">Unlinked ingredient (no nutrition)</option>
                  {foods.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Ingredient name"
                  value={ing.name}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((r) => (r.id === ing.id ? { ...r, name: e.target.value } : r))
                    )
                  }
                  className="sm:col-span-3 px-2.5 py-2 text-xs bg-canvas border border-line rounded-lg text-ink"
                />
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  value={ing.quantity}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((r) =>
                        r.id === ing.id ? { ...r, quantity: Number(e.target.value) || 0 } : r
                      )
                    )
                  }
                  className="sm:col-span-2 px-2 py-2 text-xs font-mono-num bg-canvas border border-line rounded-lg text-ink"
                />
                <input
                  type="text"
                  value={ing.unit}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((r) => (r.id === ing.id ? { ...r, unit: e.target.value } : r))
                    )
                  }
                  className="sm:col-span-1 px-2 py-2 text-xs bg-canvas border border-line rounded-lg text-ink"
                />
                <select
                  value={ing.groceryCategory}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((r) =>
                        r.id === ing.id
                          ? { ...r, groceryCategory: e.target.value as GroceryCategory }
                          : r
                      )
                    )
                  }
                  className="sm:col-span-1 px-1.5 py-2 text-xs bg-canvas border border-line rounded-lg text-ink"
                >
                  {GROCERY_CATEGORIES.map((gc) => (
                    <option key={gc.id} value={gc.id}>
                      {gc.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setIngredients((prev) => prev.filter((r) => r.id !== ing.id))
                  }
                  aria-label="Remove ingredient"
                  className="sm:col-span-1 p-2 text-ink-muted hover:text-rose-600 flex justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Instructions */}
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">
            Instructions (one step per line) *
          </label>
          <textarea
            rows={4}
            required
            value={stepsText}
            onChange={(e) => setStepsText(e.target.value)}
            placeholder="Step 1: Rinse and soak beans...&#10;Step 2: Sauté onions and tomatoes..."
            className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
          />
        </div>

        {/* Allergens */}
        <div>
          <p className="text-xs font-medium text-ink-secondary mb-1.5">Contains allergens</p>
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

        <div className="flex justify-end gap-3 pt-3 border-t border-line">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-ink-secondary">
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
          >
            {editingRecipe ? 'Save Changes' : 'Create Recipe'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

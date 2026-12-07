import React, { useMemo, useState } from 'react';
import { Clock, Heart, Plus, Search, Utensils } from 'lucide-react';
import { calculateRecipeNutrition } from '../../calculations/nutrition/nutritionEngine';
import { roundDisplay } from '../../calculations/units/unitConverter';
import { useApp } from '../../app/providers/AppContext';
import { Recipe } from '../../types/nutrition';
import { RecipeDetailModal } from './RecipeDetailModal';
import { CreateRecipeModal } from './CreateRecipeModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

const RECIPE_CATEGORIES = [
  'All',
  'Breakfast',
  'Lunch',
  'Dinner',
  'Traditional dishes',
  'High-protein meals',
  'Vegetarian',
  'Vegan',
  'Low-cost meals',
  'Quick meals',
];

export const RecipesView: React.FC = () => {
  const { recipes, foodMap, favoriteRecipeIds, toggleFavoriteRecipe, deleteRecipe, profile } =
    useApp();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [cuisine, setCuisine] = useState('all');
  const [maxTime, setMaxTime] = useState<number>(120);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [hideAllergens, setHideAllergens] = useState(true);

  const [activeRecipe, setActiveRecipe] = useState<Recipe | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Recipe | null>(null);

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes.filter((r) => {
      if (category !== 'All' && !r.categories.includes(category)) return false;
      if (cuisine !== 'all' && r.cuisine !== cuisine) return false;
      if (r.prepTimeMinutes + r.cookTimeMinutes > maxTime) return false;
      if (onlyFavorites && !favoriteRecipeIds.includes(r.id)) return false;
      if (hideAllergens && profile.allergies.length > 0) {
        const lowerUser = profile.allergies.map((a) => a.toLowerCase());
        if (r.allergens.some((a) => lowerUser.includes(a.toLowerCase()))) return false;
      }
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [
    recipes,
    query,
    category,
    cuisine,
    maxTime,
    onlyFavorites,
    favoriteRecipeIds,
    hideAllergens,
    profile.allergies,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Recipes &amp; Nutrition Calculator</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Nutrition is dynamically calculated from ingredient records and scales automatically with servings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingRecipe(null);
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Recipe
        </button>
      </div>

      {/* Filters */}
      <div className="bg-surface border border-line rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search recipes or ingredients..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink focus:outline-none focus:border-accent"
            />
          </div>

          <select
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            aria-label="Filter by cuisine"
            className="px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
          >
            <option value="all">All cuisines</option>
            <option value="Kenyan & East African">Kenyan &amp; East African</option>
            <option value="International Everyday">International Everyday</option>
          </select>

          <select
            value={maxTime}
            onChange={(e) => setMaxTime(Number(e.target.value))}
            aria-label="Max cooking time"
            className="px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
          >
            <option value={120}>Any duration</option>
            <option value={20}>Under 20 mins</option>
            <option value={40}>Under 40 mins</option>
            <option value={60}>Under 60 mins</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {RECIPE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 text-xs rounded-lg border transition-colors whitespace-nowrap ${
                category === cat
                  ? 'border-accent bg-accent-subtle text-accent-ink font-medium'
                  : 'border-line text-ink-secondary hover:text-ink'
              }`}
            >
              {cat}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`px-3 py-1 text-xs rounded-lg border transition-colors whitespace-nowrap ${
              onlyFavorites
                ? 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-300 font-medium'
                : 'border-line text-ink-secondary'
            }`}
          >
            Favorites
          </button>
          {profile.allergies.length > 0 && (
            <button
              type="button"
              onClick={() => setHideAllergens((v) => !v)}
              className={`px-3 py-1 text-xs rounded-lg border transition-colors whitespace-nowrap ${
                hideAllergens
                  ? 'border-accent bg-accent-subtle text-accent-ink font-medium'
                  : 'border-line text-ink-secondary'
              }`}
            >
              Safe for allergies
            </button>
          )}
        </div>
      </div>

      {/* Recipe Cards Grid */}
      {filteredRecipes.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-ink-secondary">No recipes matched your current filters.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
              setCuisine('all');
              setOnlyFavorites(false);
            }}
            className="text-xs font-medium text-accent hover:underline"
          >
            Reset recipe filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRecipes.map((recipe) => {
            const summary = calculateRecipeNutrition(recipe, foodMap);
            const isFav = favoriteRecipeIds.includes(recipe.id);
            const totalMin = recipe.prepTimeMinutes + recipe.cookTimeMinutes;

            return (
              <article
                key={recipe.id}
                className="bg-surface border border-line rounded-xl overflow-hidden flex flex-col justify-between hover:border-line-strong transition-colors"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveRecipe(recipe)}
                    className="w-full text-left block"
                  >
                    <div className="aspect-[4/3] w-full bg-surface-subtle overflow-hidden">
                      {recipe.imageUrl ? (
                        <img
                          src={recipe.imageUrl}
                          alt={recipe.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center bg-surface-subtle">
                          <Utensils className="w-7 h-7 text-ink-muted" />
                          <span className="text-xs text-ink-muted">{recipe.cuisine}</span>
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveRecipe(recipe)}
                        className="text-left"
                      >
                        <h2 className="text-base font-semibold text-ink hover:text-accent transition-colors leading-snug">
                          {recipe.title}
                        </h2>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFavoriteRecipe(recipe.id)}
                        aria-label={`Favorite ${recipe.title}`}
                        className={`p-1.5 rounded-lg shrink-0 ${
                          isFav ? 'text-rose-500' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <p className="text-xs text-ink-muted">
                      {recipe.cuisine} · {recipe.servings} servings ·{' '}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 inline" /> {totalMin}m
                      </span>
                    </p>

                    <p className="text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                      {recipe.description}
                    </p>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-line flex items-center justify-between text-xs font-mono-num">
                  <span className="text-ink font-medium">
                    {roundDisplay(summary.perServingNutrients.calories, 0)} kcal / serving
                  </span>
                  <span className="text-ink-muted">
                    P {roundDisplay(summary.perServingNutrients.proteinG, 0)}g · C{' '}
                    {roundDisplay(summary.perServingNutrients.carbsG, 0)}g · F{' '}
                    {roundDisplay(summary.perServingNutrients.fatG, 0)}g
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <RecipeDetailModal
        recipe={activeRecipe}
        onClose={() => setActiveRecipe(null)}
        onEdit={(r) => {
          setActiveRecipe(null);
          setEditingRecipe(r);
          setCreateOpen(true);
        }}
        onDelete={(r) => {
          setActiveRecipe(null);
          setDeleteTarget(r);
        }}
      />

      <CreateRecipeModal
        open={createOpen}
        editingRecipe={editingRecipe}
        onClose={() => setCreateOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete recipe?"
        message={`Delete "${deleteTarget?.title}"? Existing diary entries remain untouched.`}
        confirmLabel="Delete Recipe"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteRecipe(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { Barcode, Heart, Plus, Search, Trash2 } from 'lucide-react';
import { roundDisplay } from '../../calculations/units/unitConverter';
import { useApp } from '../../app/providers/AppContext';
import {
  filterLocalFoods,
  lookupFoodByBarcode,
  searchExternalFoodProviders,
  ExternalFoodSearchResponse,
} from '../../services/food-providers/foodSearchService';
import { FoodRecord } from '../../types/nutrition';
import { CreateCustomFoodModal } from './CreateCustomFoodModal';
import { FoodDetailModal, formatSourceLabel } from './FoodDetailModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

export const FoodDatabaseView: React.FC = () => {
  const {
    foods,
    favoriteFoodIds,
    recentSearches,
    profile,
    toggleFavoriteFood,
    recordSearchQuery,
    deleteCustomFood,
  } = useApp();

  const [query, setQuery] = useState('');
  const [cuisineFilter, setCuisineFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [excludeMyAllergens, setExcludeMyAllergens] = useState(true);
  const [sortBy, setSortBy] = useState<'name' | 'calories_asc' | 'protein_desc'>('name');

  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeError, setBarcodeError] = useState<string | null>(null);

  const [externalData, setExternalData] = useState<ExternalFoodSearchResponse | null>(null);
  const [searchingExternal, setSearchingExternal] = useState(false);
  const [selectedFood, setSelectedFood] = useState<FoodRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteFoodTarget, setDeleteFoodTarget] = useState<FoodRecord | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setExternalData(null);
      setSearchingExternal(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchingExternal(true);
      try {
        await recordSearchQuery(q);
        const res = await searchExternalFoodProviders(q, controller.signal);
        setExternalData(res);
      } catch {
        setExternalData(null);
      } finally {
        setSearchingExternal(false);
      }
    }, 380);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, recordSearchQuery]);

  const localResults = useMemo(() => {
    let list = filterLocalFoods(foods, query, {
      cuisine: cuisineFilter,
      category: categoryFilter,
      excludeAllergens: excludeMyAllergens ? profile.allergies : [],
    });

    if (onlyFavorites) {
      list = list.filter((f) => favoriteFoodIds.includes(f.id));
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'calories_asc') {
        return (a.nutrientsPerServing.calories ?? 9999) - (b.nutrientsPerServing.calories ?? 9999);
      }
      if (sortBy === 'protein_desc') {
        return (b.nutrientsPerServing.proteinG ?? -1) - (a.nutrientsPerServing.proteinG ?? -1);
      }
      return a.name.localeCompare(b.name);
    });
  }, [
    foods,
    query,
    cuisineFilter,
    categoryFilter,
    excludeMyAllergens,
    profile.allergies,
    onlyFavorites,
    favoriteFoodIds,
    sortBy,
  ]);

  const handleBarcodeLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBarcodeError(null);
    setBarcodeLoading(true);
    try {
      const res = await lookupFoodByBarcode(barcodeInput);
      if (res.found && res.food) {
        setSelectedFood(res.food);
      } else {
        setBarcodeError(res.error || 'No product matched that barcode in Open Food Facts.');
      }
    } finally {
      setBarcodeLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Food Database</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Search Kenyan &amp; East African staples, international ingredients, user foods, and live Open Food Facts records.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Create Custom Food
        </button>
      </div>

      {/* Search & Barcode Controls */}
      <div className="bg-surface border border-line rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search foods, brands, or ingredients (e.g., Ugali, Githeri, Tilapia, Oats)..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink focus:outline-none focus:border-accent"
            />
          </div>

          <form onSubmit={handleBarcodeLookup} className="flex gap-2">
            <div className="relative flex-1">
              <Barcode className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder="Barcode lookup..."
                className="w-full pl-9 pr-3 py-2.5 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink focus:outline-none focus:border-accent"
              />
            </div>
            <button
              type="submit"
              disabled={barcodeLoading}
              className="px-3.5 py-2 text-xs font-medium border border-line bg-surface-subtle hover:border-accent rounded-lg text-ink transition-colors whitespace-nowrap"
            >
              {barcodeLoading ? 'Looking...' : 'Lookup'}
            </button>
          </form>
        </div>

        {barcodeError && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{barcodeError}</p>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <select
            value={cuisineFilter}
            onChange={(e) => setCuisineFilter(e.target.value)}
            aria-label="Filter by cuisine"
            className="px-3 py-1.5 bg-canvas border border-line rounded-lg text-ink"
          >
            <option value="all">All cuisines</option>
            <option value="Kenyan & East African">Kenyan &amp; East African</option>
            <option value="Global">Global Staples</option>
            <option value="International">International</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-1.5 bg-canvas border border-line rounded-lg text-ink"
          >
            <option value="all">All categories</option>
            <option value="local_dish">Local Dishes</option>
            <option value="ingredient">Ingredients</option>
            <option value="packaged">Packaged Foods</option>
            <option value="user_created">My Custom Foods</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort results"
            className="px-3 py-1.5 bg-canvas border border-line rounded-lg text-ink"
          >
            <option value="name">Sort: A–Z</option>
            <option value="calories_asc">Sort: Lowest calories</option>
            <option value="protein_desc">Sort: Highest protein</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border transition-colors ${
              onlyFavorites
                ? 'border-accent bg-accent-subtle text-accent-ink font-medium'
                : 'border-line text-ink-secondary'
            }`}
          >
            Favorites only
          </button>

          {profile.allergies.length > 0 && (
            <button
              type="button"
              onClick={() => setExcludeMyAllergens((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border transition-colors ${
                excludeMyAllergens
                  ? 'border-accent bg-accent-subtle text-accent-ink font-medium'
                  : 'border-line text-ink-secondary'
              }`}
            >
              Hide allergens ({profile.allergies.length})
            </button>
          )}
        </div>

        {recentSearches.length > 0 && !query && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span>Recent:</span>
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="px-2 py-0.5 rounded border border-line hover:border-accent text-ink-secondary hover:text-ink"
              >
                {term}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Local & User Catalog Results */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">
            Local Reference &amp; Custom Foods ({localResults.length})
          </h2>
          <span className="text-xs text-ink-muted">
            Offline-ready · Transparent estimates marked
          </span>
        </div>

        {localResults.length === 0 ? (
          <div className="p-8 bg-surface border border-line rounded-xl text-center space-y-2">
            <p className="text-sm text-ink-secondary">No local foods matched your filters.</p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="text-xs font-medium text-accent hover:underline"
            >
              Add a custom food record
            </button>
          </div>
        ) : (
          <div className="bg-surface border border-line rounded-xl divide-y divide-line">
            {localResults.map((food) => {
              const isFav = favoriteFoodIds.includes(food.id);
              return (
                <div
                  key={food.id}
                  className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-surface-subtle/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedFood(food)}
                    className="flex-1 text-left min-w-0"
                  >
                    <p className="text-sm font-medium text-ink truncate">
                      {food.name}
                      {food.brand ? ` — ${food.brand}` : ''}
                    </p>
                    <p className="text-xs text-ink-muted truncate mt-0.5">
                      {food.servingSize} {food.servingUnit} · {food.cuisine || 'General'} ·{' '}
                      {formatSourceLabel(food.source, food.isEstimate)}
                    </p>
                  </button>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono-num">
                      <p className="text-sm font-semibold text-ink">
                        {roundDisplay(food.nutrientsPerServing.calories, 0)} kcal
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        P {roundDisplay(food.nutrientsPerServing.proteinG, 1)}g · C{' '}
                        {roundDisplay(food.nutrientsPerServing.carbsG, 1)}g · F{' '}
                        {roundDisplay(food.nutrientsPerServing.fatG, 1)}g
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFavoriteFood(food.id)}
                      aria-label={`Favorite ${food.name}`}
                      className={`p-2 rounded-lg transition-colors ${
                        isFav ? 'text-rose-500' : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>

                    {food.source === 'user_created' && (
                      <button
                        type="button"
                        onClick={() => setDeleteFoodTarget(food)}
                        aria-label={`Delete ${food.name}`}
                        className="p-2 rounded-lg text-ink-muted hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* External Provider Results */}
      {query.trim().length >= 2 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">
              External Providers {searchingExternal ? '· Searching...' : ''}
            </h2>
            {externalData && (
              <p className="text-xs text-ink-muted">
                Open Food Facts:{' '}
                {externalData.providers.openFoodFacts.available
                  ? `${externalData.providers.openFoodFacts.count} found`
                  : externalData.providers.openFoodFacts.error || 'Unavailable'}{' '}
                · USDA FDC:{' '}
                {externalData.providers.usdaFdc.configured
                  ? `${externalData.providers.usdaFdc.count} found`
                  : 'Not configured (optional API key)'}
              </p>
            )}
          </div>

          {externalData && externalData.results.length > 0 && (
            <div className="bg-surface border border-line rounded-xl divide-y divide-line">
              {externalData.results.map((food) => (
                <button
                  key={food.id}
                  type="button"
                  onClick={() => setSelectedFood(food)}
                  className="w-full px-4 py-3 text-left flex items-center justify-between gap-4 hover:bg-surface-subtle/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">
                      {food.name}
                      {food.brand ? ` — ${food.brand}` : ''}
                    </p>
                    <p className="text-xs text-ink-muted truncate mt-0.5">
                      {food.servingSize} {food.servingUnit} ·{' '}
                      {formatSourceLabel(food.source, food.isEstimate)}
                    </p>
                  </div>
                  <div className="text-right font-mono-num shrink-0">
                    <p className="text-sm font-semibold text-ink">
                      {roundDisplay(food.nutrientsPerServing.calories, 0)} kcal
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      P {roundDisplay(food.nutrientsPerServing.proteinG, 1)}g · C{' '}
                      {roundDisplay(food.nutrientsPerServing.carbsG, 1)}g · F{' '}
                      {roundDisplay(food.nutrientsPerServing.fatG, 1)}g
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <FoodDetailModal food={selectedFood} onClose={() => setSelectedFood(null)} />
      <CreateCustomFoodModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <ConfirmDialog
        open={Boolean(deleteFoodTarget)}
        title="Delete custom food?"
        message={`Delete "${deleteFoodTarget?.name}" from your custom foods? Existing diary logs will remain intact.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteFoodTarget(null)}
        onConfirm={async () => {
          if (deleteFoodTarget) {
            await deleteCustomFood(deleteFoodTarget.id);
            setDeleteFoodTarget(null);
          }
        }}
      />
    </div>
  );
};

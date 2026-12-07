import React, { useMemo, useState } from 'react';
import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import { CURRENCIES, GROCERY_CATEGORIES } from '../../config/app';
import { GroceryItemInputSchema } from '../../schemas/validation';
import { useApp } from '../../app/providers/AppContext';
import { GroceryCategory } from '../../types/nutrition';
import { roundDisplay } from '../../calculations/units/unitConverter';

export const GroceriesView: React.FC = () => {
  const {
    groceries,
    profile,
    addGroceryItem,
    toggleGroceryPurchased,
    deleteGroceryItem,
    clearPurchasedGroceries,
    notifyToast,
  } = useApp();

  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('kg');
  const [category, setCategory] = useState<GroceryCategory>('vegetables');
  const [estimatedPrice, setEstimatedPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const currencyMeta = CURRENCIES[profile.currency] ?? CURRENCIES.USD;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = GroceryItemInputSchema.safeParse({
      name,
      quantity: Number(quantity),
      unit,
      category,
      estimatedPrice: estimatedPrice.trim() ? Number(estimatedPrice) : null,
      notes: notes.trim() || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check item details.');
      return;
    }

    await addGroceryItem({
      name: parsed.data.name,
      quantity: parsed.data.quantity,
      unit: parsed.data.unit,
      category: parsed.data.category,
      estimatedPrice: parsed.data.estimatedPrice ?? null,
      currency: profile.currency,
      purchased: false,
      notes: parsed.data.notes,
    });

    setName('');
    setQuantity('1');
    setEstimatedPrice('');
    setNotes('');
  };

  const grouped = useMemo(() => {
    const map = new Map<GroceryCategory, typeof groceries>();
    for (const cat of GROCERY_CATEGORIES) {
      const items = groceries.filter((g) => g.category === cat.id);
      if (items.length > 0) map.set(cat.id, items);
    }
    return map;
  }, [groceries]);

  const unpurchasedCount = groceries.filter((g) => !g.purchased).length;
  const purchasedCount = groceries.length - unpurchasedCount;

  const estimatedTotal = useMemo(() => {
    const priced = groceries.filter(
      (g) => !g.purchased && g.estimatedPrice !== null && g.estimatedPrice !== undefined
    );
    if (priced.length === 0) return null;
    return priced.reduce((sum, g) => sum + (g.estimatedPrice ?? 0), 0);
  }, [groceries]);

  const handleCopyTextList = async () => {
    const lines = GROCERY_CATEGORIES.flatMap((cat) => {
      const items = groceries.filter((g) => g.category === cat.id && !g.purchased);
      if (items.length === 0) return [];
      return [
        `${cat.label}:`,
        ...items.map((i) => `- ${i.name}: ${i.quantity} ${i.unit}`),
        '',
      ];
    });
    if (lines.length === 0) return;
    await navigator.clipboard.writeText(lines.join('\n'));
    notifyToast('Copied grocery list to clipboard', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Grocery &amp; Shopping List</h1>
          <p className="text-sm text-ink-secondary mt-1">
            {unpurchasedCount} remaining · {purchasedCount} purchased
            {estimatedTotal !== null &&
              ` · User-entered estimate: ${currencyMeta.symbol} ${roundDisplay(estimatedTotal, 2)}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {groceries.length > 0 && (
            <button
              type="button"
              onClick={handleCopyTextList}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-line bg-surface rounded-lg text-ink-secondary hover:text-ink"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy List
            </button>
          )}
          {purchasedCount > 0 && (
            <button
              type="button"
              onClick={clearPurchasedGroceries}
              className="px-3 py-2 text-xs font-medium border border-line bg-surface rounded-lg text-ink-secondary hover:text-ink"
            >
              Clear Purchased ({purchasedCount})
            </button>
          )}
        </div>
      </div>

      {/* Add Item Form */}
      <form
        onSubmit={handleAdd}
        className="bg-surface border border-line rounded-xl p-4 space-y-3"
      >
        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Item (e.g., Sukuma Wiki, Tomatoes, Tilapia)"
            className="sm:col-span-4 px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
          />
          <input
            type="number"
            min={0.1}
            step="any"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            aria-label="Quantity"
            className="sm:col-span-2 px-3 py-2 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
          />
          <input
            type="text"
            required
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="unit"
            aria-label="Unit"
            className="sm:col-span-1 px-2.5 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as GroceryCategory)}
            aria-label="Grocery category"
            className="sm:col-span-2 px-2.5 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
          >
            {GROCERY_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            step="any"
            value={estimatedPrice}
            onChange={(e) => setEstimatedPrice(e.target.value)}
            placeholder={`Price (${currencyMeta.symbol})`}
            aria-label="Optional estimated price"
            className="sm:col-span-2 px-2.5 py-2 text-sm font-mono-num bg-canvas border border-line rounded-lg text-ink"
          />
          <button
            type="submit"
            className="sm:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
      </form>

      {/* Categorized Lists */}
      {groceries.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-2">
          <p className="text-sm text-ink-secondary">Your grocery list is empty.</p>
          <p className="text-xs text-ink-muted">
            Add items above, or export ingredients directly from any Recipe or Weekly Meal Plan.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from(grouped.entries()).map(([catId, items]) => {
            const catMeta = GROCERY_CATEGORIES.find((c) => c.id === catId);
            return (
              <section
                key={catId}
                className="bg-surface border border-line rounded-xl overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-surface-subtle/60 border-b border-line flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-ink">{catMeta?.label}</h2>
                  <span className="text-xs font-mono-num text-ink-muted">{items.length}</span>
                </div>
                <ul className="divide-y divide-line">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => toggleGroceryPurchased(item.id)}
                        className="flex items-center gap-3 flex-1 text-left min-w-0"
                      >
                        <span
                          className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            item.purchased
                              ? 'bg-accent border-accent text-white'
                              : 'border-line-strong bg-canvas'
                          }`}
                        >
                          {item.purchased && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-sm truncate ${
                              item.purchased ? 'line-through text-ink-muted' : 'text-ink'
                            }`}
                          >
                            {item.name}
                          </p>
                          <p className="text-xs text-ink-muted font-mono-num">
                            {roundDisplay(item.quantity, 2)} {item.unit}
                            {item.estimatedPrice !== null && item.estimatedPrice !== undefined
                              ? ` · ${currencyMeta.symbol} ${roundDisplay(item.estimatedPrice, 2)}`
                              : ''}
                            {item.notes ? ` · ${item.notes}` : ''}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteGroceryItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1.5 text-ink-muted hover:text-rose-600 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

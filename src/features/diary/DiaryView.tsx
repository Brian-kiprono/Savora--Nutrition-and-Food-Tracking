import React, { useMemo, useState } from 'react';
import { Bookmark, Copy, Plus, Search, Trash2, ArrowRightLeft } from 'lucide-react';
import { DEFAULT_MEAL_CATEGORIES } from '../../config/app';
import {
  calculateDailyTotals,
  calculateMealTotals,
} from '../../calculations/nutrition/nutritionEngine';
import { roundDisplay } from '../../calculations/units/unitConverter';
import { useApp } from '../../app/providers/AppContext';
import { DiaryEntry, MealCategory } from '../../types/nutrition';
import {
  addDaysISO,
  formatDateDisplay,
  formatFriendlyDate,
  formatTimeDisplay,
  getWeekDatesISO,
  getWeekStartISO,
} from '../../utils/dateUtils';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Modal } from '../../components/ui/Modal';

export const DiaryView: React.FC = () => {
  const {
    profile,
    updateProfile,
    selectedDate,
    setSelectedDate,
    diaryEntries,
    savedMeals,
    openQuickLog,
    updateDiaryEntryQuantity,
    moveDiaryEntryMeal,
    deleteDiaryEntry,
    duplicateDiaryEntry,
    copyPreviousDayToDate,
    saveMealTemplate,
    applySavedMealToDiary,
  } = useApp();

  const [historySearch, setHistorySearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DiaryEntry | null>(null);
  const [saveMealCategory, setSaveMealCategory] = useState<MealCategory | null>(null);
  const [saveMealName, setSaveMealName] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [customCatModalOpen, setCustomCatModalOpen] = useState(false);

  const weekDates = useMemo(
    () => getWeekDatesISO(getWeekStartISO(selectedDate)),
    [selectedDate]
  );

  const dayEntries = useMemo(
    () => diaryEntries.filter((e) => e.date === selectedDate),
    [diaryEntries, selectedDate]
  );

  const dayTotals = useMemo(() => calculateDailyTotals(dayEntries), [dayEntries]);
  const mealTotals = useMemo(() => calculateMealTotals(dayEntries), [dayEntries]);

  const allMeals = [
    ...DEFAULT_MEAL_CATEGORIES,
    ...profile.customMealCategories.map((c) => ({ id: c, label: c })),
  ];

  const previousMatches = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return [];
    const seen = new Set<string>();
    const matches: DiaryEntry[] = [];
    for (const entry of [...diaryEntries].reverse()) {
      if (entry.foodName.toLowerCase().includes(q) && !seen.has(entry.foodName)) {
        seen.add(entry.foodName);
        matches.push(entry);
      }
      if (matches.length >= 6) break;
    }
    return matches;
  }, [diaryEntries, historySearch]);

  const yesterday = addDaysISO(selectedDate, -1);
  const yesterdayEntries = diaryEntries.filter((e) => e.date === yesterday);

  const handleAddCustomCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    if (!profile.customMealCategories.includes(trimmed)) {
      await updateProfile({
        customMealCategories: [...profile.customMealCategories, trimmed],
      });
    }
    setNewCategoryName('');
    setCustomCatModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Food Diary · {formatFriendlyDate(selectedDate)}
          </h1>
          <p className="text-xs text-ink-muted mt-1 font-mono-num">
            {formatDateDisplay(selectedDate, profile.dateFormat)} ·{' '}
            {dayEntries.length} recorded item{dayEntries.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {yesterdayEntries.length > 0 && (
            <button
              type="button"
              onClick={() => copyPreviousDayToDate(yesterday, selectedDate)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-line bg-surface rounded-lg text-ink-secondary hover:text-ink transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Yesterday
            </button>
          )}
          <button
            type="button"
            onClick={() => setCustomCatModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-line bg-surface rounded-lg text-ink-secondary hover:text-ink transition-colors"
          >
            + Custom Meal Slot
          </button>
          <button
            type="button"
            onClick={() => openQuickLog('breakfast', selectedDate)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Food
          </button>
        </div>
      </div>

      {/* Weekly Strip */}
      <div className="grid grid-cols-7 gap-1.5 bg-surface border border-line rounded-xl p-2">
        {weekDates.map((d) => {
          const count = diaryEntries.filter((e) => e.date === d).length;
          const active = d === selectedDate;
          const dt = new Date(`${d}T12:00:00`);
          const dayShort = dt.toLocaleDateString(undefined, { weekday: 'short' });
          const dayNum = d.split('-')[2];
          return (
            <button
              key={d}
              type="button"
              onClick={() => setSelectedDate(d)}
              className={`py-2 px-1 rounded-lg text-center transition-colors ${
                active
                  ? 'bg-accent text-white'
                  : 'hover:bg-surface-subtle text-ink-secondary'
              }`}
            >
              <span className="block text-[11px]">{dayShort}</span>
              <span className="block text-sm font-semibold font-mono-num">{dayNum}</span>
              <span className={`block text-[10px] font-mono-num ${active ? 'text-white/80' : 'text-ink-muted'}`}>
                {count > 0 ? `${count} logged` : '—'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick Repeat Previous Entry */}
      <div className="bg-surface border border-line rounded-xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={historySearch}
            onChange={(e) => setHistorySearch(e.target.value)}
            placeholder="Search your previously logged foods to repeat in 1 click..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink focus:outline-none focus:border-accent"
          />
        </div>
        {previousMatches.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {previousMatches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => duplicateDiaryEntry(m, selectedDate, m.mealCategory)}
                className="p-2.5 text-left rounded-lg border border-line hover:border-accent transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink truncate">{m.foodName}</p>
                  <p className="text-[11px] text-ink-muted">
                    {m.quantity} × {m.servingSize} {m.servingUnit} · {m.mealCategory}
                  </p>
                </div>
                <Plus className="w-3.5 h-3.5 text-accent shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Daily Totals Summary Bar */}
      <div className="bg-surface border border-line rounded-xl p-4 grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div>
          <p className="text-xs text-ink-muted">Calories</p>
          <p className="text-lg font-semibold font-mono-num text-ink">
            {roundDisplay(dayTotals.totals.calories, 0)} kcal
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Protein</p>
          <p className="text-lg font-semibold font-mono-num text-ink">
            {roundDisplay(dayTotals.totals.proteinG, 1)} g
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Carbs</p>
          <p className="text-lg font-semibold font-mono-num text-ink">
            {roundDisplay(dayTotals.totals.carbsG, 1)} g
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Fat</p>
          <p className="text-lg font-semibold font-mono-num text-ink">
            {roundDisplay(dayTotals.totals.fatG, 1)} g
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Fiber</p>
          <p className="text-lg font-semibold font-mono-num text-ink">
            {roundDisplay(dayTotals.totals.fiberG, 1)} g
          </p>
        </div>
      </div>

      {/* Meal Sections */}
      <div className="space-y-4">
        {allMeals.map((meal) => {
          const items = dayEntries.filter((e) => e.mealCategory === meal.id);
          const agg = mealTotals[meal.id];

          return (
            <section key={meal.id} className="bg-surface border border-line rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 bg-surface-subtle/60 border-b border-line flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-ink">{meal.label}</h2>
                  <p className="text-xs text-ink-muted font-mono-num">
                    {items.length > 0
                      ? `${roundDisplay(agg?.totals.calories, 0)} kcal · P ${roundDisplay(
                          agg?.totals.proteinG,
                          1
                        )}g · C ${roundDisplay(agg?.totals.carbsG, 1)}g · F ${roundDisplay(
                          agg?.totals.fatG,
                          1
                        )}g`
                      : 'Empty meal'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSaveMealCategory(meal.id);
                        setSaveMealName(`${meal.label} Favorite`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-line rounded-lg bg-surface text-ink-secondary hover:text-ink transition-colors"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Save Meal
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openQuickLog(meal.id, selectedDate)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <div className="p-5 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
                  <span>No items logged for {meal.label.toLowerCase()}.</span>
                  {savedMeals.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span>Quick apply:</span>
                      {savedMeals.slice(0, 2).map((sm) => (
                        <button
                          key={sm.id}
                          type="button"
                          onClick={() => applySavedMealToDiary(sm, selectedDate, meal.id)}
                          className="px-2.5 py-1 rounded border border-line text-ink-secondary hover:text-ink hover:border-accent"
                        >
                          {sm.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-line">
                  {items.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-subtle/40 transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-medium text-ink truncate">
                          {entry.foodName}
                          {entry.brand ? ` — ${entry.brand}` : ''}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {formatTimeDisplay(entry.time, profile.timeFormat)} · {entry.servingSize}{' '}
                          {entry.servingUnit} per serving
                          {entry.isEstimate ? ' · Estimated' : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <label className="flex items-center gap-1.5 text-xs text-ink-secondary">
                          Qty
                          <input
                            type="number"
                            min={0.1}
                            step="0.25"
                            value={entry.quantity}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (Number.isFinite(val) && val > 0) {
                                updateDiaryEntryQuantity(entry.id, val);
                              }
                            }}
                            className="w-16 px-2 py-1 text-xs font-mono-num bg-canvas border border-line rounded text-ink"
                          />
                        </label>

                        <span className="font-mono-num text-xs text-ink min-w-[140px] text-right">
                          {roundDisplay(entry.nutrients.calories, 0)} kcal · P{' '}
                          {roundDisplay(entry.nutrients.proteinG, 0)}g · C{' '}
                          {roundDisplay(entry.nutrients.carbsG, 0)}g · F{' '}
                          {roundDisplay(entry.nutrients.fatG, 0)}g
                        </span>

                        <div className="flex items-center gap-1">
                          <select
                            aria-label={`Move ${entry.foodName} to another meal`}
                            value={entry.mealCategory}
                            onChange={(e) => moveDiaryEntryMeal(entry.id, e.target.value)}
                            className="px-2 py-1 text-xs bg-canvas border border-line rounded text-ink-secondary"
                          >
                            {allMeals.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => duplicateDiaryEntry(entry)}
                            aria-label={`Duplicate ${entry.foodName}`}
                            className="p-1.5 rounded text-ink-muted hover:text-ink hover:bg-surface-subtle"
                            title="Duplicate entry"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(entry)}
                            aria-label={`Delete ${entry.foodName}`}
                            className="p-1.5 rounded text-ink-muted hover:text-rose-600 hover:bg-rose-500/10"
                            title="Delete entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Confirm Delete */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove diary entry?"
        message={`Remove "${deleteTarget?.foodName}" from ${formatFriendlyDate(selectedDate)}?`}
        confirmLabel="Remove"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteDiaryEntry(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />

      {/* Save Meal Template Modal */}
      <Modal
        open={Boolean(saveMealCategory)}
        onClose={() => setSaveMealCategory(null)}
        title="Save Meal Template"
        subtitle="Reuse this group of foods later in one click."
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!saveMealCategory || !saveMealName.trim()) return;
            const items = dayEntries.filter((d) => d.mealCategory === saveMealCategory);
            await saveMealTemplate(saveMealName, saveMealCategory, items);
            setSaveMealCategory(null);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">
              Template name
            </label>
            <input
              type="text"
              required
              value={saveMealName}
              onChange={(e) => setSaveMealName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaveMealCategory(null)}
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

      {/* Custom Meal Category Modal */}
      <Modal
        open={customCatModalOpen}
        onClose={() => setCustomCatModalOpen(false)}
        title="Add Custom Meal Category"
        subtitle="For example: Pre-Workout, Late Supper, or Chai Break."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddCustomCategory} className="space-y-4">
          <input
            type="text"
            required
            maxLength={40}
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="e.g., Afternoon Chai"
            className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCustomCatModalOpen(false)}
              className="px-4 py-2 text-sm text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover"
            >
              Add Slot
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

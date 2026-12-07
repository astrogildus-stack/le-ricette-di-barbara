import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  ShoppingBasket,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { MealPlanItem, MealType } from '../types';
import { MEAL_TYPES, WEEKDAYS_FULL, WEEKDAYS_SHORT } from '../utils/constants';
import {
  addDays,
  classifyGroceryCategory,
  formatAmount,
  formatDuration,
  getTodayISO,
  getWeekStartISO,
  isPantryStaple,
  parseISODate,
} from '../utils/measurements';
import { RecipeImage } from './RecipeImage';

interface MealPlanViewProps {
  store: AppStore;
  isDark: boolean;
  onSelectRecipe: (recipeId: string) => void;
}

export const MealPlanView: React.FC<MealPlanViewProps> = ({
  store,
  isDark,
  onSelectRecipe,
}) => {
  const { state } = store;
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDayISO, setSelectedDayISO] = useState(getTodayISO());

  // Add meal picker state
  const [addingSlot, setAddingSlot] = useState<{ date: string; mealType: MealType } | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');

  // Move meal modal
  const [movingItem, setMovingItem] = useState<MealPlanItem | null>(null);
  const [moveTargetDate, setMoveTargetDate] = useState(getTodayISO());
  const [moveTargetMeal, setMoveTargetMeal] = useState<MealType>('dinner');

  // Smart Export to Groceries Sheet
  const [showGrocerySheet, setShowGrocerySheet] = useState(false);
  const [sheetRange, setSheetRange] = useState<'week' | 'from_today'>('from_today');
  const [sheetTab, setSheetTab] = useState<'meals' | 'ingredients'>('ingredients');
  const [selectedMealIds, setSelectedMealIds] = useState<Set<string>>(new Set());
  const [selectedIngKeys, setSelectedIngKeys] = useState<Set<string>>(new Set());

  const [showWeekStartPicker, setShowWeekStartPicker] = useState(false);

  const today = getTodayISO();

  const weekStartISO = useMemo(() => {
    const base = new Date();
    base.setDate(base.getDate() + weekOffset * 7);
    return getWeekStartISO(base, state.settings.weekStartsOn);
  }, [weekOffset, state.settings.weekStartsOn]);

  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStartISO, i)),
    [weekStartISO]
  );

  const weekLabel = useMemo(() => {
    const start = parseISODate(weekDates[0]);
    const end = parseISODate(weekDates[6]);
    return `${start.toLocaleDateString('it-IT', {
      day: 'numeric',
      month: 'short',
    })} – ${end.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}`;
  }, [weekDates]);

  const weekMeals = useMemo(() => {
    const dateSet = new Set(weekDates);
    return state.mealPlan.filter((m) => dateSet.has(m.date));
  }, [state.mealPlan, weekDates]);

  // Open smart grocery export sheet
  const openGrocerySheet = () => {
    const eligible = weekMeals.filter((m) => m.recipeId && (!m.addedToGroceries));
    const initialMeals = new Set(
      eligible
        .filter((m) => (sheetRange === 'from_today' ? m.date >= today : true))
        .map((m) => m.id)
    );
    setSelectedMealIds(initialMeals);

    // Precompute selected non-pantry, non-existing ingredients
    const existingNames = new Set(
      state.groceries.filter((g) => !g.checked).map((g) => g.name.toLowerCase().trim())
    );
    const initialIngs = new Set<string>();
    for (const meal of weekMeals) {
      if (!initialMeals.has(meal.id) || !meal.recipeId) continue;
      const rec = state.recipes.find((r) => r.id === meal.recipeId);
      if (!rec) continue;
      for (const sec of rec.ingredientSections) {
        for (const ing of sec.ingredients) {
          const key = `${ing.name.toLowerCase().trim()}__${ing.unit.toLowerCase().trim()}`;
          if (!existingNames.has(ing.name.toLowerCase().trim()) && !isPantryStaple(ing.name)) {
            initialIngs.add(key);
          }
        }
      }
    }
    setSelectedIngKeys(initialIngs);
    setShowGrocerySheet(true);
  };

  // Aggregated ingredients for grocery export sheet
  const aggregatedIngredients = useMemo(() => {
    const existingNames = new Set(
      state.groceries.filter((g) => !g.checked).map((g) => g.name.toLowerCase().trim())
    );
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        amount: number | null;
        unit: string;
        count: number;
        onList: boolean;
        isPantry: boolean;
        recipeTitles: string[];
      }
    >();

    for (const meal of weekMeals) {
      if (!selectedMealIds.has(meal.id) || !meal.recipeId) continue;
      const rec = state.recipes.find((r) => r.id === meal.recipeId);
      if (!rec) continue;
      const mult = (meal.servings || rec.servings) / Math.max(1, rec.servings);
      for (const sec of rec.ingredientSections) {
        for (const ing of sec.ingredients) {
          const key = `${ing.name.toLowerCase().trim()}__${ing.unit.toLowerCase().trim()}`;
          const scaled = ing.amount !== null ? ing.amount * mult : null;
          const prev = map.get(key);
          if (prev) {
            prev.amount =
              prev.amount !== null && scaled !== null
                ? Math.round((prev.amount + scaled) * 100) / 100
                : prev.amount ?? scaled;
            prev.count += 1;
            if (!prev.recipeTitles.includes(rec.title)) prev.recipeTitles.push(rec.title);
          } else {
            map.set(key, {
              key,
              name: ing.name,
              amount: scaled !== null ? Math.round(scaled * 100) / 100 : null,
              unit: ing.unit,
              count: 1,
              onList: existingNames.has(ing.name.toLowerCase().trim()),
              isPantry: isPantryStaple(ing.name),
              recipeTitles: [rec.title],
            });
          }
        }
      }
    }
    return Array.from(map.values());
  }, [weekMeals, selectedMealIds, state.recipes, state.groceries]);

  const handleConfirmGroceryExport = () => {
    const chosen = aggregatedIngredients.filter((i) => selectedIngKeys.has(i.key));
    store.addBulkGroceries(
      chosen.map((i) => ({
        name: i.name,
        amount: i.amount,
        unit: i.unit,
        category: classifyGroceryCategory(i.name),
        recipeTitle: i.recipeTitles.join(', '),
      }))
    );
    store.markMealsAddedToGroceries(Array.from(selectedMealIds));
    setShowGrocerySheet(false);
  };

  const pickerMatches = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return state.recipes;
    return state.recipes.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.ingredientSections.some((s) => s.ingredients.some((i) => i.name.toLowerCase().includes(q)))
    );
  }, [state.recipes, pickerQuery]);

  const renderDayCard = (dateISO: string, expanded: boolean) => {
    const d = parseISODate(dateISO);
    const isToday = dateISO === today;
    const dayMeals = state.mealPlan.filter((m) => m.date === dateISO);

    return (
      <div
        key={dateISO}
        className={`card-surface rounded-3xl p-4 sm:p-5 space-y-3.5 ${
          isToday ? 'ring-2 ring-[var(--accent)]/50' : ''
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className={`px-2.5 py-1 rounded-xl text-xs font-bold ${
                isToday
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--surface-alt)] text-[var(--ink)]'
              }`}
            >
              {WEEKDAYS_SHORT[d.getDay()]} {d.getDate()}
            </span>
            <h3 className="font-semibold text-base capitalize text-[var(--ink)]">
              {isToday
                ? 'Oggi'
                : d.toLocaleDateString('it-IT', { weekday: 'long', month: 'short', day: 'numeric' })}
            </h3>
          </div>
          <span className="text-xs text-[var(--ink-muted)]">
            {dayMeals.length === 0
              ? 'Nessun pasto'
              : dayMeals.length === 1
              ? '1 pasto'
              : `${dayMeals.length} pasti`}
          </span>
        </div>

        <div className={`grid gap-2.5 ${expanded ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
          {MEAL_TYPES.map((mt) => {
            const slotItems = dayMeals.filter((m) => m.mealType === mt.key);
            return (
              <div
                key={mt.key}
                className="p-3 rounded-2xl bg-[var(--surface-alt)]/65 border border-[var(--border)]/60 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--ink-muted)] flex items-center gap-1.5">
                    <span>{mt.emoji}</span> {mt.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPickerQuery('');
                      setAddingSlot({ date: dateISO, mealType: mt.key });
                    }}
                    aria-label={mt.addLabel}
                    className="w-6 h-6 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {slotItems.length > 0 && (
                  <div className="space-y-1.5">
                    {slotItems.map((item) => {
                      const rec = item.recipeId
                        ? state.recipes.find((r) => r.id === item.recipeId)
                        : null;
                      return (
                        <div
                          key={item.id}
                          className="p-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] flex items-center gap-2.5 group"
                        >
                          {rec ? (
                            <RecipeImage
                              src={rec.image}
                              alt={rec.title}
                              isDark={isDark}
                              className="w-10 h-10 rounded-lg shrink-0 cursor-pointer"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-[var(--surface-alt)] flex items-center justify-center shrink-0 text-base">
                              {mt.emoji}
                            </div>
                          )}
                          <div
                            onClick={() => rec && onSelectRecipe(rec.id)}
                            className={`flex-1 min-w-0 ${rec ? 'cursor-pointer' : ''}`}
                          >
                            <p className="text-sm font-semibold truncate text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                              {rec ? rec.title : item.customText}
                            </p>
                            <p className="text-[11px] text-[var(--ink-muted)]">
                              {rec
                                ? `${formatDuration(rec.totalMinutes)} · Porzioni: ${item.servings || rec.servings}`
                                : 'come testo, non una ricetta'}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setMovingItem(item);
                                setMoveTargetDate(item.date);
                                setMoveTargetMeal(item.mealType);
                              }}
                              title="Sposta"
                              className="p-1.5 rounded-lg hover:bg-[var(--surface-alt)] text-[var(--ink-muted)] cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => store.removeMealPlanItem(item.id)}
                              title="Rimuovi dal piano"
                              className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="animate-fade-in space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl text-[var(--ink)]">Piano dei pasti</h1>
          <p className="text-sm text-[var(--ink-muted)]">Pianifica i pasti della settimana</p>
        </div>

        {/* View switch Week / Day */}
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-2xl card-surface flex text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                viewMode === 'week'
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              Settimana
            </button>
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                viewMode === 'day'
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              Giorno
            </button>
          </div>
        </div>
      </div>

      {/* Week navigation + Smart Actions */}
      <div className="card-surface rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="Settimana precedente"
            className="w-9 h-9 rounded-full bg-[var(--surface-alt)] flex items-center justify-center hover:text-[var(--accent)] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-semibold text-sm min-w-[140px] text-center">{weekLabel}</span>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            aria-label="Settimana successiva"
            className="w-9 h-9 rounded-full bg-[var(--surface-alt)] flex items-center justify-center hover:text-[var(--accent)] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {weekOffset !== 0 && (
            <button
              type="button"
              onClick={() => {
                setWeekOffset(0);
                setSelectedDayISO(today);
              }}
              className="px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold cursor-pointer"
            >
              Oggi
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => store.autofillWeekMealPlan(weekStartISO)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> Riempi automaticamente
          </button>
          <button
            type="button"
            onClick={openGrocerySheet}
            disabled={weekMeals.filter((m) => m.recipeId).length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
          >
            <ShoppingBasket className="w-3.5 h-3.5" /> Esporta nella spesa
          </button>
          <button
            type="button"
            onClick={() => setShowWeekStartPicker(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[var(--surface-alt)] text-xs font-medium hover:text-[var(--accent)] cursor-pointer"
            title="La settimana inizia di"
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Inizia di {WEEKDAYS_SHORT[state.settings.weekStartsOn]}
          </button>
          {weekMeals.length > 0 && (
            <button
              type="button"
              onClick={() => store.clearWeekMealPlan(weekStartISO)}
              className="p-2 rounded-2xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              title="Cancella il piano dei pasti della settimana"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Day strip in Day Mode */}
      {viewMode === 'day' && (
        <div className="grid grid-cols-7 gap-2">
          {weekDates.map((iso) => {
            const d = parseISODate(iso);
            const active = selectedDayISO === iso;
            const count = state.mealPlan.filter((m) => m.date === iso).length;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDayISO(iso)}
                className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)] border-transparent shadow-sm'
                    : 'card-surface hover:border-[var(--accent)]'
                }`}
              >
                <p className="text-[11px] opacity-75">{WEEKDAYS_SHORT[d.getDay()]}</p>
                <p className="text-base font-bold mt-0.5">{d.getDate()}</p>
                <div className="mt-1 flex justify-center gap-0.5 h-1.5">
                  {Array.from({ length: Math.min(3, count) }).map((_, i) => (
                    <span
                      key={i}
                      className={`w-1.5 h-1.5 rounded-full ${
                        active ? 'bg-[var(--accent)]' : 'bg-[var(--sage)]'
                      }`}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Calendar Content */}
      {viewMode === 'day' ? (
        renderDayCard(
          weekDates.includes(selectedDayISO) ? selectedDayISO : weekDates[0],
          true
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {weekDates.map((iso) => renderDayCard(iso, false))}
        </div>
      )}

      {/* ADD MEAL PICKER MODAL */}
      {addingSlot && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg max-h-[85vh] bg-[var(--surface)] border border-[var(--border)] rounded-t-3xl sm:rounded-3xl p-5 flex flex-col gap-4 shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-2xl">Seleziona ricetta</h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  {MEAL_TYPES.find((m) => m.key === addingSlot.mealType)?.label} ·{' '}
                  {parseISODate(addingSlot.date).toLocaleDateString('it-IT', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddingSlot(null)}
                className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Cerca ricette o digita un alimento"
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[var(--surface-alt)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>

            {pickerQuery.trim() && (
              <button
                type="button"
                onClick={() => {
                  store.addMealPlanItem({
                    date: addingSlot.date,
                    mealType: addingSlot.mealType,
                    customText: pickerQuery.trim(),
                  });
                  setAddingSlot(null);
                }}
                className="p-3 rounded-2xl border border-dashed border-[var(--accent)] bg-[var(--accent-soft)]/50 text-left flex items-center justify-between cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--accent)]">
                    Aggiungi “{pickerQuery.trim()}”
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">come testo, non una ricetta</p>
                </div>
                <Plus className="w-4 h-4 text-[var(--accent)]" />
              </button>
            )}

            <div className="flex-1 overflow-y-auto space-y-2">
              {pickerMatches.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    store.addMealPlanItem({
                      date: addingSlot.date,
                      mealType: addingSlot.mealType,
                      recipeId: r.id,
                      servings: r.servings,
                    });
                    setAddingSlot(null);
                  }}
                  className="w-full p-2.5 rounded-2xl border border-[var(--border)] hover:border-[var(--accent)] flex items-center gap-3 text-left transition-colors cursor-pointer"
                >
                  <RecipeImage
                    src={r.image}
                    alt={r.title}
                    isDark={isDark}
                    className="w-12 h-12 rounded-xl shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{r.title}</p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {formatDuration(r.totalMinutes)} · Porzioni: {r.servings}
                    </p>
                  </div>
                  <Plus className="w-4 h-4 text-[var(--ink-muted)]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MOVE MEAL MODAL */}
      {movingItem && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-5 space-y-4 shadow-2xl animate-fade-in">
            <h3 className="font-display text-2xl">Sposta pasto</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                  Seleziona giorno
                </label>
                <select
                  value={moveTargetDate}
                  onChange={(e) => setMoveTargetDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
                >
                  {weekDates.map((iso) => (
                    <option key={iso} value={iso}>
                      {parseISODate(iso).toLocaleDateString('it-IT', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'short',
                      })}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                  Tipo di pasto
                </label>
                <select
                  value={moveTargetMeal}
                  onChange={(e) => setMoveTargetMeal(e.target.value as MealType)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
                >
                  {MEAL_TYPES.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.emoji} {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setMovingItem(null)}
                className="px-4 py-2 rounded-full text-sm hover:bg-[var(--surface-alt)] cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => {
                  store.moveMealPlanItem(movingItem.id, moveTargetDate, moveTargetMeal);
                  setMovingItem(null);
                }}
                className="px-5 py-2 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-sm font-semibold cursor-pointer"
              >
                Sposta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WEEK STARTS ON MODAL */}
      {showWeekStartPicker && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-5 space-y-4 shadow-2xl animate-fade-in">
            <div>
              <h3 className="font-display text-2xl">La settimana inizia di</h3>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                Scegli il giorno in cui fai la spesa, così una settimana corrisponde a una sola
                spesa.
              </p>
            </div>
            <div className="space-y-1.5">
              {[1, 2, 3, 4, 5, 6, 0].map((dayIdx) => {
                const active = state.settings.weekStartsOn === dayIdx;
                return (
                  <button
                    key={dayIdx}
                    type="button"
                    onClick={() => {
                      store.updateSettings({ weekStartsOn: dayIdx });
                      setShowWeekStartPicker(false);
                    }}
                    className={`w-full px-4 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                        : 'hover:bg-[var(--surface-alt)]'
                    }`}
                  >
                    <span>{WEEKDAYS_FULL[dayIdx]}</span>
                    {active && <Check className="w-4 h-4" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SMART MEAL PLAN TO GROCERIES SHEET */}
      {showGrocerySheet && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg max-h-[88vh] bg-[var(--surface)] border border-[var(--border)] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl animate-fade-in">
            <div className="p-5 border-b border-[var(--border)] flex items-center justify-between">
              <div>
                <h3 className="font-display text-2xl">Esporta nella lista della spesa</h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  {selectedIngKeys.size} su {aggregatedIngredients.length} selezionati
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGrocerySheet(false)}
                className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Range + Tabs */}
            <div className="px-5 pt-3 space-y-2.5">
              <div className="flex gap-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setSheetRange('from_today');
                    const ids = new Set(
                      weekMeals
                        .filter((m) => m.recipeId && m.date >= today && !m.addedToGroceries)
                        .map((m) => m.id)
                    );
                    setSelectedMealIds(ids);
                  }}
                  className={`px-3 py-1.5 rounded-full cursor-pointer ${
                    sheetRange === 'from_today'
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                      : 'bg-[var(--surface-alt)] text-[var(--ink-muted)]'
                  }`}
                >
                  Da oggi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSheetRange('week');
                    const ids = new Set(
                      weekMeals.filter((m) => m.recipeId && !m.addedToGroceries).map((m) => m.id)
                    );
                    setSelectedMealIds(ids);
                  }}
                  className={`px-3 py-1.5 rounded-full cursor-pointer ${
                    sheetRange === 'week'
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                      : 'bg-[var(--surface-alt)] text-[var(--ink-muted)]'
                  }`}
                >
                  Tutta la settimana
                </button>
              </div>

              <div className="flex border-b border-[var(--border)] text-sm font-semibold">
                <button
                  type="button"
                  onClick={() => setSheetTab('ingredients')}
                  className={`flex-1 pb-2.5 border-b-2 transition-colors cursor-pointer ${
                    sheetTab === 'ingredients'
                      ? 'border-[var(--accent)] text-[var(--accent)]'
                      : 'border-transparent text-[var(--ink-muted)]'
                  }`}
                >
                  Ingredienti ({aggregatedIngredients.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSheetTab('meals')}
                  className={`flex-1 pb-2.5 border-b-2 transition-colors cursor-pointer ${
                    sheetTab === 'meals'
                      ? 'border-[var(--accent)] text-[var(--accent)]'
                      : 'border-transparent text-[var(--ink-muted)]'
                  }`}
                >
                  Pasti ({selectedMealIds.size})
                </button>
              </div>
            </div>

            {/* Sheet Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {sheetTab === 'meals' ? (
                <>
                  <p className="text-xs text-[var(--ink-muted)]">
                    I pasti contrassegnati come Aggiunto sono già nella tua lista, quindi all&apos;inizio
                    non sono selezionati.
                  </p>
                  {weekMeals
                    .filter((m) => m.recipeId)
                    .map((m) => {
                      const rec = state.recipes.find((r) => r.id === m.recipeId);
                      if (!rec) return null;
                      const checked = selectedMealIds.has(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setSelectedMealIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(m.id)) next.delete(m.id);
                              else next.add(m.id);
                              return next;
                            })
                          }
                          className="w-full p-3 rounded-2xl border border-[var(--border)] flex items-center gap-3 text-left cursor-pointer"
                        >
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                : 'border-[var(--border)]'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold truncate">{rec.title}</p>
                            <p className="text-xs text-[var(--ink-muted)]">
                              {parseISODate(m.date).toLocaleDateString('it-IT', {
                                weekday: 'short',
                                day: 'numeric',
                              })}{' '}
                              · {MEAL_TYPES.find((t) => t.key === m.mealType)?.label}
                            </p>
                          </div>
                          {m.addedToGroceries && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 text-[11px] font-semibold">
                              Aggiunto
                            </span>
                          )}
                        </button>
                      );
                    })}
                </>
              ) : aggregatedIngredients.length === 0 ? (
                <p className="text-sm text-[var(--ink-muted)] text-center py-8">
                  Nessun pasto selezionato
                </p>
              ) : (
                aggregatedIngredients.map((item) => {
                  const checked = selectedIngKeys.has(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        setSelectedIngKeys((prev) => {
                          const next = new Set(prev);
                          if (next.has(item.key)) next.delete(item.key);
                          else next.add(item.key);
                          return next;
                        })
                      }
                      className="w-full p-2.5 rounded-2xl border border-[var(--border)] flex items-center gap-3 text-left cursor-pointer hover:bg-[var(--surface-alt)]/60"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          checked
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                            : 'border-[var(--border)]'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {item.amount !== null && (
                            <strong className="mr-1">
                              {formatAmount(item.amount)} {item.unit}
                            </strong>
                          )}
                          {item.name}
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-0.5">
                          {item.count > 1 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-alt)] text-[var(--ink-muted)]">
                              {item.count} combinati
                            </span>
                          )}
                          {item.onList && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              Già nella tua lista
                            </span>
                          )}
                          {item.isPantry && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-alt)] text-[var(--ink-muted)]">
                              Probabilmente li hai
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="p-4 border-t border-[var(--border)]">
              <button
                type="button"
                disabled={selectedIngKeys.size === 0}
                onClick={handleConfirmGroceryExport}
                className="w-full py-3 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] font-semibold text-sm disabled:opacity-40 cursor-pointer"
              >
                {selectedIngKeys.size === 0
                  ? 'Niente da aggiungere'
                  : selectedIngKeys.size === 1
                  ? 'Aggiungi 1 articolo'
                  : `Aggiungi ${selectedIngKeys.size} articoli`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

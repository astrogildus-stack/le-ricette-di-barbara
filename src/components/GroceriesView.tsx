import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Edit2,
  Plus,
  Printer,
  RotateCcw,
  Share2,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { GroceryCategoryKey, GroceryItem } from '../types';
import {
  AUTO_ARCHIVE_OPTIONS,
  GROCERY_CATEGORIES,
  GROCERY_CATEGORY_MAP,
} from '../utils/constants';
import { formatAmount } from '../utils/measurements';
import { exportGroceriesToPdf } from '../utils/pdfExport';

interface GroceriesViewProps {
  store: AppStore;
}

export const GroceriesView: React.FC<GroceriesViewProps> = ({ store }) => {
  const { state } = store;
  const [quickInput, setQuickInput] = useState('');
  const [addingCategory, setAddingCategory] = useState<GroceryCategoryKey | null>(null);
  const [editingItem, setEditingItem] = useState<GroceryItem | null>(null);
  const [showAutoArchiveModal, setShowAutoArchiveModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showAllRecent, setShowAllRecent] = useState(false);

  useEffect(() => {
    store.runAutoArchive();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const groupMode = state.settings.groceryGroupMode;
  const unchecked = useMemo(() => state.groceries.filter((g) => !g.checked), [state.groceries]);
  const checked = useMemo(() => state.groceries.filter((g) => g.checked), [state.groceries]);

  const groupedUnchecked = useMemo(() => {
    if (groupMode === 'category') {
      const groups: { key: string; label: string; emoji: string; items: GroceryItem[]; catKey?: GroceryCategoryKey }[] = [];
      for (const cat of GROCERY_CATEGORIES) {
        const items = unchecked.filter((i) => i.category === cat.key);
        if (items.length > 0) {
          groups.push({ key: cat.key, label: cat.label, emoji: cat.emoji, items, catKey: cat.key });
        }
      }
      return groups;
    } else {
      const map = new Map<string, GroceryItem[]>();
      for (const item of unchecked) {
        const key = item.recipeTitle || 'Altri ingredienti';
        const list = map.get(key) || [];
        list.push(item);
        map.set(key, list);
      }
      return Array.from(map.entries()).map(([label, items]) => ({
        key: label,
        label,
        emoji: label === 'Altri ingredienti' ? '🛒' : '📖',
        items,
        catKey: undefined as GroceryCategoryKey | undefined,
      }));
    }
  }, [unchecked, groupMode]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    store.addGroceryItemsFromText(quickInput, addingCategory || undefined);
    setQuickInput('');
    setAddingCategory(null);
  };

  const handleShareAsText = async () => {
    const lines = groupedUnchecked.map(
      (g) =>
        `${g.emoji} ${g.label}\n` +
        g.items
          .map(
            (i) =>
              `  ☐ ${[formatAmount(i.amount), i.unit, i.name].filter(Boolean).join(' ')}${
                i.note ? ` (${i.note})` : ''
              }`
          )
          .join('\n')
    );
    const text = `Lista della spesa — Le ricette di Barbara\n\n${lines.join('\n\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      store.showToast('Lista della spesa copiata come testo!');
    } catch {
      store.showToast('Impossibile copiare', 'error');
    }
  };

  const currentArchiveMeta =
    AUTO_ARCHIVE_OPTIONS.find((o) => o.value === state.settings.groceryAutoArchive) ||
    AUTO_ARCHIVE_OPTIONS[1];

  const recentVisible = showAllRecent ? state.recentlyBought : state.recentlyBought.slice(0, 6);

  return (
    <div className="animate-fade-in space-y-6 pb-8 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl text-[var(--ink)]">
            Lista della spesa
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            {unchecked.length === 0
              ? 'Tutto acquistato!'
              : `${unchecked.length} articoli da acquistare`}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {/* Group Mode Toggle */}
          <div className="p-1 rounded-2xl card-surface flex text-xs font-semibold">
            <button
              type="button"
              onClick={() => store.updateSettings({ groceryGroupMode: 'category' })}
              className={`px-3 py-1.5 rounded-xl cursor-pointer ${
                groupMode === 'category'
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              Categoria
            </button>
            <button
              type="button"
              onClick={() => store.updateSettings({ groceryGroupMode: 'recipe' })}
              className={`px-3 py-1.5 rounded-xl cursor-pointer ${
                groupMode === 'recipe'
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              Ricetta
            </button>
          </div>

          <button
            type="button"
            onClick={handleShareAsText}
            title="Condividi come testo"
            className="p-2.5 rounded-full card-surface hover:bg-[var(--surface-alt)] cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (groupedUnchecked.length === 0) return;
              exportGroceriesToPdf(groupedUnchecked);
              store.showToast('PDF della lista della spesa scaricato!');
            }}
            title="Genera PDF"
            className="p-2.5 rounded-full card-surface hover:bg-[var(--surface-alt)] cursor-pointer"
          >
            <Printer className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowAutoArchiveModal(true)}
            title="Cancella automaticamente gli elementi selezionati"
            className="p-2.5 rounded-full card-surface hover:bg-[var(--surface-alt)] cursor-pointer"
          >
            <Clock className="w-4 h-4" />
          </button>
          {state.groceries.length > 0 && (
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              title="Svuota la lista della spesa"
              className="p-2.5 rounded-full card-surface text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Multi-line Add Bar */}
      <form onSubmit={handleAddSubmit} className="no-print card-surface rounded-3xl p-3.5 space-y-2">
        {addingCategory && (
          <div className="flex items-center justify-between px-2 text-xs font-semibold text-[var(--accent)]">
            <span>Aggiunta a {GROCERY_CATEGORY_MAP[addingCategory].label}</span>
            <button
              type="button"
              onClick={() => setAddingCategory(null)}
              className="hover:underline cursor-pointer"
            >
              Rimuovi categoria
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            rows={1}
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleAddSubmit(e);
              }
            }}
            placeholder="Digita o incolla più ingredienti alla volta (es. 2 cipolle, 250 g farina)"
            className="flex-1 px-3 py-2 bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none resize-none"
          />
          <button
            type="submit"
            disabled={!quickInput.trim()}
            className="px-4 py-2 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" /> Aggiungi
          </button>
        </div>
      </form>

      {/* Unchecked Grouped List */}
      {unchecked.length === 0 && checked.length === 0 ? (
        <div className="card-surface rounded-3xl p-12 text-center space-y-2">
          <ShoppingCart className="w-10 h-10 mx-auto text-[var(--ink-muted)] opacity-40" />
          <h2 className="font-display text-2xl">La tua lista della spesa è vuota</h2>
          <p className="text-sm text-[var(--ink-muted)]">
            Aggiungi ingredienti qui sopra oppure direttamente da una ricetta o dal Piano dei pasti.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedUnchecked.map((group) => (
            <section key={group.key} className="card-surface rounded-3xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-sm flex items-center gap-2 text-[var(--ink)]">
                  <span>{group.emoji}</span>
                  <span>{group.label}</span>
                  <span className="text-xs font-normal text-[var(--ink-muted)]">
                    ({group.items.length})
                  </span>
                </h2>
                {group.catKey && (
                  <button
                    type="button"
                    onClick={() => setAddingCategory(group.catKey!)}
                    className="no-print text-xs text-[var(--accent)] font-medium hover:underline cursor-pointer"
                  >
                    + Aggiungi
                  </button>
                )}
              </div>

              <ul className="divide-y divide-[var(--border)]/70">
                {group.items.map((item) => {
                  const qty = [formatAmount(item.amount), item.unit].filter(Boolean).join(' ');
                  return (
                    <li key={item.id} className="py-2.5 flex items-center gap-3 group">
                      <button
                        type="button"
                        onClick={() => store.toggleGroceryChecked(item.id)}
                        aria-label="Spunta"
                        className="w-6 h-6 rounded-full border-2 border-[var(--border)] hover:border-[var(--accent)] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      />
                      <div
                        onClick={() => store.toggleGroceryChecked(item.id)}
                        className="flex-1 min-w-0 cursor-pointer"
                      >
                        <p className="text-sm text-[var(--ink)]">
                          {qty && <strong className="font-semibold mr-1.5">{qty}</strong>}
                          <span>{item.name}</span>
                          {item.note && (
                            <span className="text-[var(--ink-muted)]">, {item.note}</span>
                          )}
                        </p>
                        {groupMode === 'category' && item.recipeTitle && (
                          <p className="text-[11px] text-[var(--ink-muted)] truncate">
                            {item.recipeTitle}
                          </p>
                        )}
                      </div>
                      <div className="no-print flex items-center gap-1 opacity-70 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => setEditingItem(item)}
                          aria-label="Modifica ingrediente"
                          className="p-1.5 rounded-lg hover:bg-[var(--surface-alt)] cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => store.deleteGroceryItem(item.id)}
                          aria-label="Rimuovi"
                          className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Checked Section ("SELEZIONATI · N") */}
      {checked.length > 0 && (
        <section className="no-print card-surface rounded-3xl p-4 sm:p-5 space-y-3 opacity-85">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                SELEZIONATI · {checked.length}
              </h2>
              <p className="text-[11px] text-[var(--ink-muted)]">{currentArchiveMeta.ruleLabel}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAutoArchiveModal(true)}
                className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                Modifica
              </button>
              <button
                type="button"
                onClick={store.clearCheckedGroceries}
                className="px-3 py-1 rounded-full bg-[var(--surface-alt)] text-xs font-semibold hover:text-[var(--accent)] cursor-pointer"
              >
                Elimina ora
              </button>
            </div>
          </div>

          <ul className="divide-y divide-[var(--border)]/60">
            {checked.map((item) => (
              <li key={item.id} className="py-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => store.toggleGroceryChecked(item.id)}
                  aria-label="Segna come non acquistato"
                  className="w-6 h-6 rounded-full bg-[var(--sage)] text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <span
                  onClick={() => store.toggleGroceryChecked(item.id)}
                  className="flex-1 text-sm line-through text-[var(--ink-muted)] cursor-pointer"
                >
                  {[formatAmount(item.amount), item.unit, item.name].filter(Boolean).join(' ')}
                </span>
                <button
                  type="button"
                  onClick={() => store.deleteGroceryItem(item.id)}
                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-rose-500 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Recently Bought ("Acquistati di recente") */}
      {state.recentlyBought.length > 0 && (
        <section className="no-print space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Acquistati di recente
            </h2>
            {state.recentlyBought.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllRecent((v) => !v)}
                className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                {showAllRecent ? 'Mostra meno' : 'Mostra tutto'}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {recentVisible.map((rb) => (
              <button
                key={rb.id}
                type="button"
                onClick={() => store.reAddRecentlyBought(rb.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full card-surface text-xs font-medium hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3 opacity-60" />
                <span>{rb.name}</span>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[var(--ink-muted)]">
            Gli articoli rimossi vanno in Acquistati di recente. Toccane uno per aggiungerlo di
            nuovo.
          </p>
        </section>
      )}

      {/* Edit Grocery Item Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              store.updateGroceryItem(editingItem);
              setEditingItem(null);
              store.showToast('Lista della spesa aggiornata');
            }}
            className="w-full max-w-sm bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-5 space-y-4 shadow-2xl animate-fade-in"
          >
            <h3 className="font-display text-2xl">Modifica ingrediente</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                  Nome dell&apos;ingrediente
                </label>
                <input
                  type="text"
                  required
                  value={editingItem.name}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                    Quantità
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editingItem.amount ?? ''}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        amount: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                    Unità
                  </label>
                  <input
                    type="text"
                    value={editingItem.unit}
                    onChange={(e) => setEditingItem({ ...editingItem, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                  Categoria
                </label>
                <select
                  value={editingItem.category}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      category: e.target.value as GroceryCategoryKey,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
                >
                  {GROCERY_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.emoji} {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                  Nota (facoltativa)
                </label>
                <input
                  type="text"
                  value={editingItem.note || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, note: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 rounded-full text-sm hover:bg-[var(--surface-alt)] cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-sm font-semibold cursor-pointer"
              >
                Salva
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Auto-Archive Settings Modal */}
      {showAutoArchiveModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-6 space-y-4 shadow-2xl animate-fade-in">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-2xl">
                  Cancella automaticamente gli elementi selezionati
                </h3>
                <p className="text-xs text-[var(--ink-muted)] mt-1">
                  Quando gli articoli selezionati vengono spostati negli Acquisti recenti
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAutoArchiveModal(false)}
                className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {AUTO_ARCHIVE_OPTIONS.map((opt) => {
                const active = state.settings.groceryAutoArchive === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      store.updateSettings({ groceryAutoArchive: opt.value });
                      setShowAutoArchiveModal(false);
                    }}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] hover:bg-[var(--surface-alt)]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold">{opt.label}</p>
                      <p className="text-xs text-[var(--ink-muted)]">{opt.description}</p>
                    </div>
                    {active && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Clear All Confirm */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-6 space-y-4 shadow-2xl animate-fade-in">
            <h3 className="font-display text-2xl">Cancellare la lista della spesa?</h3>
            <p className="text-sm text-[var(--ink-muted)]">
              Tutti gli elementi verranno rimossi, compresi quelli che hai già spuntato.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="px-4 py-2 rounded-full text-sm hover:bg-[var(--surface-alt)] cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => {
                  store.clearAllGroceries();
                  setShowClearConfirm(false);
                }}
                className="px-5 py-2 rounded-full bg-rose-600 text-white text-sm font-semibold cursor-pointer"
              >
                Cancella
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

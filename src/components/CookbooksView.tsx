import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  Check,
  ChefHat,
  Download,
  Edit2,
  Heart,
  MoreVertical,
  Plus,
  Printer,
  Search,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { Recipe } from '../types';
import { RecipeCard } from './RecipeCard';
import { RecipeImage } from './RecipeImage';
import { exportCookbookToPdf } from '../utils/pdfExport';

interface CookbooksViewProps {
  store: AppStore;
  isDark: boolean;
  onSelectRecipe: (recipeId: string) => void;
  onOpenImport: () => void;
}

type SpecialId = '__all_imported__' | '__favorited__' | '__cooked__';
type SortMode = 'newest' | 'oldest' | 'title_asc' | 'title_desc';

export const CookbooksView: React.FC<CookbooksViewProps> = ({
  store,
  isDark,
  onSelectRecipe,
  onOpenImport,
}) => {
  const { state } = store;
  const [activeId, setActiveId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showAddRecipesModal, setShowAddRecipesModal] = useState(false);
  const [selectedToAdd, setSelectedToAdd] = useState<Set<string>>(new Set());
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const specialCookbooks: {
    id: SpecialId;
    title: string;
    emptySubtitle: string;
    icon: React.ReactNode;
    recipes: Recipe[];
  }[] = useMemo(
    () => [
      {
        id: '__all_imported__',
        title: 'Tutte le ricette importate',
        emptySubtitle: 'Importa la tua prima ricetta per iniziare',
        icon: <Download className="w-5 h-5 text-[var(--accent)]" />,
        recipes: state.recipes.filter((r) => r.isImported),
      },
      {
        id: '__favorited__',
        title: 'Preferiti',
        emptySubtitle: 'Aggiungi alcune ricette ai preferiti per vederle qui',
        icon: <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />,
        recipes: state.recipes.filter((r) => r.isFavorite),
      },
      {
        id: '__cooked__',
        title: 'Cucinati',
        emptySubtitle: 'Tocca "L\'ho cucinato!" su una ricetta per vederla qui',
        icon: <ChefHat className="w-5 h-5 text-[var(--sage)]" />,
        recipes: state.recipes.filter((r) => r.cookHistory.length > 0),
      },
    ],
    [state.recipes]
  );

  // Detail View for a selected cookbook (special or custom)
  if (activeId) {
    const special = specialCookbooks.find((s) => s.id === activeId);
    const custom = state.cookbooks.find((c) => c.id === activeId);
    const title = special ? special.title : custom?.title || 'Ricettario';
    const baseRecipes: Recipe[] = special
      ? special.recipes
      : (custom?.recipeIds || [])
          .map((rid) => state.recipes.find((r) => r.id === rid))
          .filter((r): r is Recipe => Boolean(r));

    const filtered = baseRecipes
      .filter((r) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          r.title.toLowerCase().includes(q) ||
          r.ingredientSections.some((s) =>
            s.ingredients.some((i) => i.name.toLowerCase().includes(q))
          )
        );
      })
      .sort((a, b) => {
        if (sortMode === 'newest') return b.createdAt.localeCompare(a.createdAt);
        if (sortMode === 'oldest') return a.createdAt.localeCompare(b.createdAt);
        if (sortMode === 'title_asc') return a.title.localeCompare(b.title, 'it');
        return b.title.localeCompare(a.title, 'it');
      });

    const availableToAdd = custom
      ? state.recipes.filter((r) => !custom.recipeIds.includes(r.id))
      : [];

    const shareCookbook = async () => {
      const txt = `Dai un'occhiata a questo ricettario: ${title}\n\n${baseRecipes
        .map((r, i) => `${i + 1}. ${r.title}`)
        .join('\n')}\n\nCreato con Le ricette di Barbara`;
      try {
        await navigator.clipboard.writeText(txt);
        store.showToast('Ricettario copiato negli appunti!');
      } catch {
        store.showToast('Impossibile copiare', 'error');
      }
    };

    return (
      <div className="animate-fade-in space-y-6 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveId(null);
                setSearch('');
              }}
              className="w-10 h-10 rounded-full card-surface flex items-center justify-center hover:bg-[var(--surface-alt)] cursor-pointer"
              aria-label="Indietro"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-display text-3xl text-[var(--ink)]">{title}</h1>
              <p className="text-xs text-[var(--ink-muted)]">{baseRecipes.length} ricette</p>
            </div>
          </div>

          <div className="no-print flex items-center gap-2">
            {custom && (
              <button
                type="button"
                onClick={() => {
                  setSelectedToAdd(new Set());
                  setShowAddRecipesModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Aggiungi ricette
              </button>
            )}
            <button
              type="button"
              onClick={shareCookbook}
              className="p-2.5 rounded-full card-surface hover:bg-[var(--surface-alt)] cursor-pointer"
              aria-label="Condividi ricettario"
              title="Condividi ricettario"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={async () => {
                if (baseRecipes.length === 0) return;
                store.showToast('Generazione del PDF…', 'info');
                await exportCookbookToPdf(title, baseRecipes, store.state.settings.measurementSystem);
                store.showToast('PDF del ricettario scaricato!');
              }}
              className="p-2.5 rounded-full card-surface hover:bg-[var(--surface-alt)] cursor-pointer"
              aria-label="Genera PDF"
              title="Genera PDF"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & Sort bar */}
        <div className="no-print flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca in questo ricettario..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl card-surface text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>
          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Ordina per"
              className="px-3.5 py-2.5 rounded-2xl card-surface text-xs font-semibold focus:outline-none"
            >
              <option value="newest">Data di creazione (più recente)</option>
              <option value="oldest">Data di creazione (meno recente)</option>
              <option value="title_asc">Titolo (A-Z)</option>
              <option value="title_desc">Titolo (Z-A)</option>
            </select>
          </div>
        </div>

        {/* Grid */}
        {filtered.length === 0 ? (
          <div className="card-surface rounded-3xl p-10 text-center space-y-2">
            <p className="font-display text-2xl">
              {search ? 'Nessuna ricetta trovata' : 'Ancora nessuna ricetta'}
            </p>
            <p className="text-sm text-[var(--ink-muted)]">
              {search
                ? 'Prova a cercare con parole chiave diverse'
                : special
                ? special.emptySubtitle
                : 'Aggiungi ricette a questo ricettario per vederle qui'}
            </p>
            {special?.id === '__all_imported__' && !search && (
              <button
                type="button"
                onClick={onOpenImport}
                className="mt-3 px-4 py-2 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold cursor-pointer"
              >
                Importa ricetta
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((r) => (
              <div key={r.id} className="relative group">
                <RecipeCard
                  recipe={r}
                  isDark={isDark}
                  onClick={() => onSelectRecipe(r.id)}
                  onToggleFavorite={(e) => {
                    e.stopPropagation();
                    store.toggleFavorite(r.id);
                  }}
                />
                {custom && (
                  <button
                    type="button"
                    onClick={() => store.toggleRecipeInCookbook(custom.id, r.id)}
                    title="Rimuovi dal ricettario"
                    className="no-print absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    Rimuovi
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Bulk Add Recipes Modal */}
        {showAddRecipesModal && custom && (
          <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full sm:max-w-lg bg-[var(--surface)] border border-[var(--border)] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl animate-fade-in">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-2xl">Aggiungi ricette</h3>
                <button
                  type="button"
                  onClick={() => setShowAddRecipesModal(false)}
                  className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {availableToAdd.length === 0 ? (
                <p className="text-sm text-[var(--ink-muted)] py-6 text-center">
                  Tutte le tue ricette sono già in questo ricettario!
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {availableToAdd.map((r) => {
                    const picked = selectedToAdd.has(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() =>
                          setSelectedToAdd((prev) => {
                            const next = new Set(prev);
                            if (next.has(r.id)) next.delete(r.id);
                            else next.add(r.id);
                            return next;
                          })
                        }
                        className={`w-full p-2.5 rounded-2xl border flex items-center gap-3 text-left cursor-pointer ${
                          picked
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] hover:bg-[var(--surface-alt)]'
                        }`}
                      >
                        <RecipeImage
                          src={r.image}
                          alt={r.title}
                          isDark={isDark}
                          className="w-12 h-12 rounded-xl shrink-0"
                        />
                        <span className="flex-1 text-sm font-semibold line-clamp-1">{r.title}</span>
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                            picked
                              ? 'bg-[var(--accent)] text-white'
                              : 'border border-[var(--border)]'
                          }`}
                        >
                          {picked && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                disabled={selectedToAdd.size === 0}
                onClick={() => {
                  store.addRecipesToCookbook(custom.id, Array.from(selectedToAdd));
                  setShowAddRecipesModal(false);
                }}
                className="w-full py-3 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] font-semibold text-sm disabled:opacity-40 cursor-pointer"
              >
                {selectedToAdd.size === 1
                  ? 'Aggiungi 1 ricetta'
                  : `Aggiungi (${selectedToAdd.size})`}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Main Cookbooks Hub
  return (
    <div className="animate-fade-in space-y-7 pb-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl text-[var(--ink)]">Ricettari</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            La tua raccolta di ricette, a modo tuo
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] text-sm font-semibold hover:opacity-90 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> Crea ricettario
        </button>
      </div>

      {/* Special Smart Cookbooks */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {specialCookbooks.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => setActiveId(sc.id)}
            className="card-surface rounded-2xl p-4 flex items-center gap-3.5 text-left hover:border-[var(--accent)] transition-all cursor-pointer"
          >
            <div className="w-12 h-12 rounded-2xl bg-[var(--surface-alt)] flex items-center justify-center shrink-0">
              {sc.icon}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-[15px] text-[var(--ink)] truncate">{sc.title}</p>
              <p className="text-xs text-[var(--ink-muted)]">{sc.recipes.length} ricette</p>
            </div>
          </button>
        ))}
      </div>

      {/* My Cookbooks */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl text-[var(--ink)]">I miei ricettari</h2>

        {state.cookbooks.length === 0 ? (
          <div className="card-surface rounded-3xl p-10 text-center space-y-3">
            <BookOpen className="w-10 h-10 mx-auto text-[var(--accent)]" />
            <h3 className="font-display text-2xl">La tua raccolta di ricette, a modo tuo</h3>
            <p className="text-sm text-[var(--ink-muted)] max-w-md mx-auto">
              Crea ricettari in base al tipo di cucina, all’occasione o alla dieta. Trova qualsiasi
              ricetta in pochi secondi.
            </p>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="mt-2 px-5 py-2.5 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-sm font-semibold cursor-pointer"
            >
              Crea ricettario
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.cookbooks.map((cb) => {
              const thumbs = cb.recipeIds
                .map((id) => state.recipes.find((r) => r.id === id))
                .filter((r): r is Recipe => Boolean(r))
                .slice(0, 4);

              return (
                <div
                  key={cb.id}
                  className="card-surface rounded-3xl overflow-hidden flex flex-col relative group hover:border-[var(--accent)] transition-all"
                >
                  {/* 2x2 photo collage */}
                  <div
                    onClick={() => setActiveId(cb.id)}
                    className="h-40 bg-[var(--surface-alt)] grid grid-cols-2 grid-rows-2 gap-0.5 cursor-pointer overflow-hidden"
                  >
                    {thumbs.length === 0 ? (
                      <div className="col-span-2 row-span-2 flex items-center justify-center text-[var(--ink-muted)]">
                        <BookOpen className="w-9 h-9 opacity-30" />
                      </div>
                    ) : thumbs.length === 1 ? (
                      <RecipeImage
                        src={thumbs[0].image}
                        alt={thumbs[0].title}
                        isDark={isDark}
                        className="col-span-2 row-span-2 w-full h-full"
                      />
                    ) : (
                      Array.from({ length: 4 }).map((_, idx) => {
                        const r = thumbs[idx];
                        return r ? (
                          <RecipeImage
                            key={r.id}
                            src={r.image}
                            alt={r.title}
                            isDark={isDark}
                            className="w-full h-full"
                          />
                        ) : (
                          <div key={idx} className="bg-[var(--surface-alt)]" />
                        );
                      })
                    )}
                  </div>

                  {/* Footer */}
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div
                      onClick={() => setActiveId(cb.id)}
                      className="min-w-0 flex-1 cursor-pointer"
                    >
                      <h3 className="font-semibold text-base truncate text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                        {cb.title}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)] mt-0.5">
                        <span>{cb.recipeIds.length} ricette</span>
                        {state.household && cb.sharedWithHousehold && (
                          <span className="inline-flex items-center gap-1 text-[var(--sage)] font-medium">
                            · <Users className="w-3 h-3" /> Condiviso
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(openMenuId === cb.id ? null : cb.id)}
                        className="p-2 rounded-full hover:bg-[var(--surface-alt)] cursor-pointer"
                        aria-label="Opzioni ricettario"
                      >
                        <MoreVertical className="w-4 h-4 text-[var(--ink-muted)]" />
                      </button>

                      {openMenuId === cb.id && (
                        <>
                          <div
                            className="fixed inset-0 z-20"
                            onClick={() => setOpenMenuId(null)}
                          />
                          <div className="absolute right-0 bottom-10 z-30 w-48 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-xl py-1.5 text-xs font-medium">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setRenamingId(cb.id);
                                setRenameText(cb.title);
                              }}
                              className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-[var(--surface-alt)] cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" /> Rinomina
                            </button>
                            {state.household && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  store.toggleCookbookShared(cb.id);
                                }}
                                className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-[var(--surface-alt)] cursor-pointer"
                              >
                                <Users className="w-3.5 h-3.5" />
                                {cb.sharedWithHousehold
                                  ? 'Rendi privato'
                                  : 'Condividi con famiglia'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setDeletingId(cb.id);
                              }}
                              className="w-full px-3.5 py-2 flex items-center gap-2 text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Elimina ricettario
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newTitle.trim()) return;
              store.createCookbook(newTitle);
              setNewTitle('');
              setShowCreateModal(false);
            }}
            className="w-full max-w-sm bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-6 space-y-4 shadow-2xl animate-fade-in"
          >
            <h3 className="font-display text-2xl">Nuovo ricettario</h3>
            <input
              type="text"
              autoFocus
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="es. Primi piatti della domenica"
              className="w-full px-4 py-2.5 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-full text-sm font-medium hover:bg-[var(--surface-alt)] cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={!newTitle.trim()}
                className="px-5 py-2 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                Crea
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Modal */}
      {renamingId && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!renameText.trim()) return;
              store.renameCookbook(renamingId, renameText);
              setRenamingId(null);
            }}
            className="w-full max-w-sm bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-6 space-y-4 shadow-2xl animate-fade-in"
          >
            <h3 className="font-display text-2xl">Rinomina ricettario</h3>
            <input
              type="text"
              autoFocus
              value={renameText}
              onChange={(e) => setRenameText(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingId(null)}
                className="px-4 py-2 rounded-full text-sm font-medium hover:bg-[var(--surface-alt)] cursor-pointer"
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

      {/* Delete Confirm */}
      {deletingId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-6 space-y-4 shadow-2xl animate-fade-in">
            <h3 className="font-display text-2xl">
              Eliminare &ldquo;{state.cookbooks.find((c) => c.id === deletingId)?.title}&rdquo;?
            </h3>
            <p className="text-sm text-[var(--ink-muted)]">
              Questa operazione eliminerà definitivamente questo ricettario. Le ricette non verranno
              eliminate.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="px-4 py-2 rounded-full text-sm font-medium hover:bg-[var(--surface-alt)] cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => {
                  store.deleteCookbook(deletingId);
                  setDeletingId(null);
                }}
                className="px-5 py-2 rounded-full bg-rose-600 text-white text-sm font-semibold cursor-pointer"
              >
                Elimina
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

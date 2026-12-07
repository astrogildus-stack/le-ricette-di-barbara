import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Camera,
  Clock,
  FileText,
  Link2,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { MainTab, Recipe, RecipeCategoryKey } from '../types';
import {
  importRecipeFromUrl,
  parseRecipeFromText,
  UrlImportResult,
} from '../utils/aiEngine';
import { MEAL_TYPES, RECIPE_CATEGORIES } from '../utils/constants';
import { addDays, formatDuration, getTodayISO } from '../utils/measurements';
import { RecipeCard } from './RecipeCard';
import { RecipeImage } from './RecipeImage';

interface HomeViewProps {
  store: AppStore;
  isDark: boolean;
  onSelectRecipe: (recipeId: string) => void;
  onOpenImport: (initialMode?: 'choose' | 'url' | 'image' | 'text') => void;
  onNavigateTab: (tab: MainTab) => void;
  onOpenHousehold: () => void;
}

const TIME_FILTERS = [15, 30, 45, 60];

export const HomeView: React.FC<HomeViewProps> = ({
  store,
  isDark,
  onSelectRecipe,
  onOpenImport,
  onNavigateTab,
  onOpenHousehold,
}) => {
  const { state } = store;
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [maxMinutes, setMaxMinutes] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<RecipeCategoryKey | null>(null);
  const [seeAllSection, setSeeAllSection] = useState<
    null | 'recent' | 'favorites' | 'imported' | 'new'
  >(null);

  // Inline Social Link Summarizer state
  const [socialUrl, setSocialUrl] = useState('');
  const [summarizing, setSummarizing] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [duplicateRecipe, setDuplicateRecipe] = useState<Recipe | null>(null);
  const [manualCaptionMeta, setManualCaptionMeta] = useState<
    UrlImportResult['partialMeta'] | null
  >(null);
  const [manualCaptionText, setManualCaptionText] = useState('');

  const today = getTodayISO();
  const tomorrow = addDays(today, 1);

  const todayMeals = useMemo(
    () => state.mealPlan.filter((m) => m.date === today),
    [state.mealPlan, today]
  );
  const tomorrowMeals = useMemo(
    () => state.mealPlan.filter((m) => m.date === tomorrow),
    [state.mealPlan, tomorrow]
  );

  const recentlyViewed = useMemo(
    () =>
      [...state.recipes]
        .filter((r) => r.lastViewedAt)
        .sort((a, b) => (b.lastViewedAt || '').localeCompare(a.lastViewedAt || '')),
    [state.recipes]
  );

  const favorites = useMemo(
    () => state.recipes.filter((r) => r.isFavorite),
    [state.recipes]
  );

  const imported = useMemo(
    () =>
      state.recipes
        .filter((r) => r.isImported || Boolean(r.sourceUrl))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.recipes]
  );

  const newest = useMemo(
    () => [...state.recipes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.recipes]
  );

  const handleSummarizeUrl = async (force = false) => {
    const clean = socialUrl.trim();
    if (!clean || !/^https?:\/\/.+\..+/i.test(clean)) {
      setUrlError('Inserisci un link valido di Instagram, TikTok, YouTube o di un sito web.');
      return;
    }
    if (!force) {
      const existing = state.recipes.find(
        (r) => r.sourceUrl && r.sourceUrl.toLowerCase() === clean.toLowerCase()
      );
      if (existing) {
        setDuplicateRecipe(existing);
        return;
      }
    }
    setDuplicateRecipe(null);
    setManualCaptionMeta(null);
    setUrlError(null);
    setSummarizing(true);
    try {
      const result = await importRecipeFromUrl(clean, state.settings.aiConfig);
      if (result.recipe) {
        const created = store.addRecipe(result.recipe);
        setSocialUrl('');
        store.showToast('Ricetta riassunta e salvata!');
        onSelectRecipe(created.id);
      } else if (result.needsManualCaption && result.partialMeta) {
        setManualCaptionMeta(result.partialMeta);
      } else {
        setUrlError("Impossibile leggere questo link. Ricontrolla l'URL.");
      }
    } catch {
      setUrlError("Impossibile leggere questo link. Ricontrolla l'URL.");
    } finally {
      setSummarizing(false);
    }
  };

  const handleManualCaptionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCaptionText.trim() || !manualCaptionMeta) return;
    setSummarizing(true);
    try {
      const parsed = await parseRecipeFromText(
        '',
        manualCaptionText,
        state.settings.aiConfig
      );
      const created = store.addRecipe({
        ...parsed,
        image: manualCaptionMeta.image || parsed.image,
        sourceUrl: manualCaptionMeta.url,
        sourceName: manualCaptionMeta.hostname,
      });
      setSocialUrl('');
      setManualCaptionMeta(null);
      setManualCaptionText('');
      store.showToast('Ricetta riassunta dalla didascalia!');
      onSelectRecipe(created.id);
    } catch {
      setUrlError('Impossibile analizzare la didascalia.');
    } finally {
      setSummarizing(false);
    }
  };

  // Search computation
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedQuery = q
      ? state.recipes.filter((r) => {
          const inTitle = r.title.toLowerCase().includes(q);
          const inDesc = (r.description || '').toLowerCase().includes(q);
          const inSrc = (r.sourceName || '').toLowerCase().includes(q);
          const inIng = r.ingredientSections.some((sec) =>
            sec.ingredients.some((i) => i.name.toLowerCase().includes(q))
          );
          return inTitle || inDesc || inSrc || inIng;
        })
      : state.recipes;

    const filtered = maxMinutes
      ? matchedQuery.filter((r) => r.totalMinutes <= maxMinutes)
      : matchedQuery;

    return {
      items: filtered,
      hiddenByTime: matchedQuery.length - filtered.length,
    };
  }, [state.recipes, query, maxMinutes]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      store.addRecentSearch(query.trim());
    }
  };

  // Category drill-down screen
  if (activeCategory) {
    const meta = RECIPE_CATEGORIES.find((c) => c.key === activeCategory)!;
    const catRecipes = state.recipes.filter((r) => r.category === activeCategory);
    return (
      <div className="animate-fade-in space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveCategory(null)}
            className="w-10 h-10 rounded-full card-surface flex items-center justify-center hover:bg-[var(--surface-alt)] cursor-pointer"
            aria-label="Indietro"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-3xl text-[var(--ink)]">{meta.title}</h1>
            <p className="text-sm text-[var(--ink-muted)]">{meta.description}</p>
          </div>
        </div>

        {catRecipes.length === 0 ? (
          <div className="card-surface rounded-3xl p-10 text-center space-y-3">
            <p className="font-display text-2xl">Ancora nessuna ricetta</p>
            <p className="text-sm text-[var(--ink-muted)]">
              Importa una ricetta nella categoria {meta.title} per vederla qui.
            </p>
            <button
              type="button"
              onClick={() => onOpenImport('url')}
              className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] font-medium text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Riassumi da un link
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {catRecipes.map((r) => (
              <RecipeCard
                key={r.id}
                recipe={r}
                isDark={isDark}
                onClick={() => onSelectRecipe(r.id)}
                onToggleFavorite={(e) => {
                  e.stopPropagation();
                  store.toggleFavorite(r.id);
                }}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // See All section screen
  if (seeAllSection) {
    const map: Record<string, { title: string; list: Recipe[] }> = {
      recent: { title: 'Visualizzate di recente', list: recentlyViewed },
      favorites: { title: 'Preferiti', list: favorites },
      imported: { title: 'Riassunti dai social e importati', list: imported },
      new: { title: 'Tutte le ricette', list: newest },
    };
    const current = map[seeAllSection];
    return (
      <div className="animate-fade-in space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSeeAllSection(null)}
            className="w-10 h-10 rounded-full card-surface flex items-center justify-center hover:bg-[var(--surface-alt)] cursor-pointer"
            aria-label="Indietro"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-3xl text-[var(--ink)]">{current.title}</h1>
            <p className="text-sm text-[var(--ink-muted)]">
              {current.list.length === 1 ? '1 ricetta' : `${current.list.length} ricette`}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {current.list.map((r) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              isDark={isDark}
              onClick={() => onSelectRecipe(r.id)}
              onToggleFavorite={(e) => {
                e.stopPropagation();
                store.toggleFavorite(r.id);
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  // Search view
  if (searchOpen) {
    return (
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setQuery('');
              setMaxMinutes(null);
            }}
            className="w-10 h-10 shrink-0 rounded-full card-surface flex items-center justify-center hover:bg-[var(--surface-alt)] cursor-pointer"
            aria-label="Chiudi la ricerca"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cerca ricette, ingredienti o social (Instagram, TikTok)..."
              className="w-full pl-11 pr-10 py-3 rounded-2xl card-surface text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[var(--surface-alt)] cursor-pointer"
                aria-label="Cancella il testo"
              >
                <X className="w-4 h-4 text-[var(--ink-muted)]" />
              </button>
            )}
          </form>
        </div>

        {/* Time Filters */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-muted)] mr-1 shrink-0">
            <Clock className="w-3.5 h-3.5" /> Tempo:
          </span>
          <button
            type="button"
            onClick={() => setMaxMinutes(null)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors shrink-0 cursor-pointer ${
              maxMinutes === null
                ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                : 'card-surface text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            Qualsiasi
          </button>
          {TIME_FILTERS.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => setMaxMinutes(maxMinutes === mins ? null : mins)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors shrink-0 cursor-pointer ${
                maxMinutes === mins
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'card-surface text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              ≤ {mins} min
            </button>
          ))}
        </div>

        {/* Recent Searches */}
        {!query && state.recentSearches.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Ricerche recenti
              </h2>
              <button
                type="button"
                onClick={store.clearRecentSearches}
                className="text-xs text-[var(--accent)] font-medium hover:underline cursor-pointer"
              >
                Cancella
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {state.recentSearches.map((s) => (
                <div
                  key={s}
                  className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full card-surface text-xs font-medium"
                >
                  <button
                    type="button"
                    onClick={() => setQuery(s)}
                    className="hover:text-[var(--accent)] cursor-pointer"
                  >
                    {s}
                  </button>
                  <button
                    type="button"
                    onClick={() => store.removeRecentSearch(s)}
                    aria-label="Rimuovi dalle ricerche recenti"
                    className="p-0.5 rounded-full hover:bg-[var(--surface-alt)] cursor-pointer"
                  >
                    <X className="w-3 h-3 text-[var(--ink-muted)]" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {searchResults.hiddenByTime > 0 && (
          <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[var(--surface-alt)] text-xs text-[var(--ink-muted)]">
            <span>{searchResults.hiddenByTime} nascosti dal filtro del tempo di cottura</span>
            <button
              type="button"
              onClick={() => setMaxMinutes(null)}
              className="text-[var(--accent)] font-semibold hover:underline cursor-pointer"
            >
              Mostra qualsiasi tempo di cottura
            </button>
          </div>
        )}

        <div>
          <h2 className="text-sm font-semibold text-[var(--ink-muted)] mb-3">
            Le tue ricette ({searchResults.items.length})
          </h2>
          {searchResults.items.length === 0 ? (
            <div className="card-surface rounded-3xl p-10 text-center space-y-2">
              <p className="font-display text-xl">Nessuna ricetta trovata</p>
              <p className="text-sm text-[var(--ink-muted)]">
                Prova a cercare con parole chiave diverse o rimuovi il filtro del tempo.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {searchResults.items.map((r) => (
                <RecipeCard
                  key={r.id}
                  recipe={r}
                  isDark={isDark}
                  onClick={() => {
                    if (query.trim()) store.addRecentSearch(query.trim());
                    onSelectRecipe(r.id);
                  }}
                  onToggleFavorite={(e) => {
                    e.stopPropagation();
                    store.toggleFavorite(r.id);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const renderMealChip = (item: (typeof todayMeals)[number]) => {
    const recipe = item.recipeId ? state.recipes.find((r) => r.id === item.recipeId) : null;
    const mealMeta = MEAL_TYPES.find((m) => m.key === item.mealType);
    return (
      <div
        key={item.id}
        onClick={() => {
          if (recipe) onSelectRecipe(recipe.id);
          else onNavigateTab('meal_plan');
        }}
        className="card-surface rounded-2xl p-2.5 pr-3.5 flex items-center gap-3 min-w-[230px] max-w-[280px] shrink-0 cursor-pointer hover:border-[var(--accent)] transition-colors"
      >
        <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-[var(--surface-alt)] flex items-center justify-center">
          {recipe ? (
            <RecipeImage src={recipe.image} alt={recipe.title} isDark={isDark} className="w-full h-full" />
          ) : (
            <span className="text-xl">{mealMeta?.emoji || '🍽️'}</span>
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent)]">
            {mealMeta?.label}
          </p>
          <p className="text-sm font-semibold truncate text-[var(--ink)]">
            {recipe ? recipe.title : item.customText}
          </p>
          {recipe && (
            <p className="text-xs text-[var(--ink-muted)]">{formatDuration(recipe.totalMinutes)}</p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="animate-fade-in space-y-8 pb-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="./assets/images/app_icon.png"
            alt="Le ricette di Barbara"
            className="w-11 h-11 rounded-2xl shadow-sm lg:hidden"
          />
          <div>
            <h1 className="font-display text-3xl sm:text-4xl tracking-tight text-[var(--ink)]">
              Le ricette di Barbara
            </h1>
            <p className="text-sm text-[var(--ink-muted)]">
              Riassumi in un clic le ricette da Instagram, TikTok, YouTube e siti web
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl card-surface text-sm text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer sm:min-w-[230px]"
        >
          <Search className="w-4 h-4 shrink-0" />
          <span>Cerca tra le ricette...</span>
        </button>
      </div>

      {/* HERO SOCIAL RECIPE SUMMARIZER (Core focus of the app!) */}
      <section className="relative overflow-hidden rounded-3xl card-surface border-[var(--accent)]/35 p-5 sm:p-7 space-y-5 bg-gradient-to-br from-[#231B29] via-[#1B1722] to-[#17141D]">
        <div className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[var(--accent)]/15 blur-3xl" />

        <div className="relative space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" /> Riassunto automatico dai Social Network
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-[var(--ink)] leading-snug">
            Incolla un link da Instagram o TikTok e ottieni ingredienti e passaggi puliti
          </h2>
          <p className="text-sm text-[var(--ink-muted)] max-w-2xl">
            Eliminiamo hashtag, chiacchiere e pubblicità: trasformiamo qualsiasi Reel, video TikTok,
            YouTube o articolo in una scheda ricetta ordinata, scalabile e scaricabile in PDF.
          </p>
        </div>

        {/* Inline URL Input + Summarize CTA */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSummarizeUrl(false);
          }}
          className="relative flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-[var(--ink-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              value={socialUrl}
              onChange={(e) => {
                setSocialUrl(e.target.value);
                setUrlError(null);
                setDuplicateRecipe(null);
                setManualCaptionMeta(null);
              }}
              placeholder="https://www.instagram.com/reel/... oppure https://www.tiktok.com/..."
              className="w-full pl-11 pr-10 py-3.5 rounded-2xl bg-[#110E16] border border-[var(--border)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            {socialUrl && (
              <button
                type="button"
                onClick={() => {
                  setSocialUrl('');
                  setUrlError(null);
                  setManualCaptionMeta(null);
                }}
                aria-label="Cancella URL"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[var(--surface-alt)] cursor-pointer"
              >
                <X className="w-4 h-4 text-[var(--ink-muted)]" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={!socialUrl.trim() || summarizing}
            className="px-6 py-3.5 rounded-2xl bg-[var(--accent)] text-white font-semibold text-sm hover:opacity-95 disabled:opacity-45 transition-all cursor-pointer shrink-0 inline-flex items-center justify-center gap-2 shadow-lg shadow-orange-950/30"
          >
            {summarizing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Riassunto in corso…
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Riassumi ricetta
              </>
            )}
          </button>
        </form>

        {/* Duplicate notice */}
        {duplicateRecipe && (
          <div className="relative p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-sm text-[var(--ink)]">Hai già salvato questo link</p>
              <p className="text-[var(--ink-muted)]">&ldquo;{duplicateRecipe.title}&rdquo;</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onSelectRecipe(duplicateRecipe.id)}
                className="px-4 py-1.5 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold cursor-pointer"
              >
                Apri ricetta
              </button>
              <button
                type="button"
                onClick={() => handleSummarizeUrl(true)}
                className="px-4 py-1.5 rounded-full bg-[var(--surface-alt)] text-xs font-semibold cursor-pointer"
              >
                Riassumi di nuovo
              </button>
            </div>
          </div>
        )}

        {/* Assisted caption box if social post is private/video-only */}
        {manualCaptionMeta && (
          <form
            onSubmit={handleManualCaptionSubmit}
            className="relative p-4 rounded-2xl bg-[#120F18] border border-[var(--accent)]/40 space-y-3"
          >
            <div className="flex items-start gap-3">
              {manualCaptionMeta.image ? (
                <img
                  src={manualCaptionMeta.image}
                  alt="Anteprima"
                  className="w-14 h-14 rounded-xl object-cover shrink-0"
                />
              ) : (
                <AlertCircle className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-1">
                <p className="font-semibold text-[var(--ink)]">
                  Didascalia protetta su {manualCaptionMeta.hostname}
                </p>
                <p className="text-[var(--ink-muted)]">{manualCaptionMeta.warning}</p>
              </div>
            </div>
            <textarea
              rows={4}
              value={manualCaptionText}
              onChange={(e) => setManualCaptionText(e.target.value)}
              placeholder="Incolla qui la didascalia del video TikTok o del Reel Instagram..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={!manualCaptionText.trim() || summarizing}
              className="px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" /> Estrai dalla didascalia
            </button>
          </form>
        )}

        {urlError && <p className="relative text-xs font-medium text-rose-400">{urlError}</p>}

        {/* Platform badges & secondary import options */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/8 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[var(--ink-muted)]">
            <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/8 text-[var(--ink)] font-medium">
              Instagram Reels
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/8 text-[var(--ink)] font-medium">
              TikTok
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/8 text-[var(--ink)] font-medium">
              YouTube
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/8 text-[var(--ink)] font-medium">
              Siti di ricette
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenImport('text')}
              className="inline-flex items-center gap-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] font-medium cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[var(--accent)]" /> Incolla testo
            </button>
            <button
              type="button"
              onClick={() => onOpenImport('image')}
              className="inline-flex items-center gap-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] font-medium cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[var(--sage)]" /> Da una foto
            </button>
          </div>
        </div>
      </section>

      {/* Primary Rail: Riassunti dai social e importati */}
      {imported.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl text-[var(--ink)]">
                Riassunti dai social e importati
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Le tue ricette estratte da Instagram, TikTok e dal web
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSeeAllSection('imported')}
              className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              Vedi tutto
            </button>
          </div>
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
            {imported.slice(0, 8).map((r) => (
              <RecipeCard
                key={r.id}
                recipe={r}
                variant="rail"
                isDark={isDark}
                onClick={() => onSelectRecipe(r.id)}
                onToggleFavorite={(e) => {
                  e.stopPropagation();
                  store.toggleFavorite(r.id);
                }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Oggi & Domani from Meal Plan */}
      {(todayMeals.length > 0 || tomorrowMeals.length > 0) && (
        <section className="space-y-4">
          {todayMeals.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl text-[var(--ink)]">Oggi in tavola</h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('meal_plan')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5" /> Piano dei pasti
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {todayMeals.map(renderMealChip)}
              </div>
            </div>
          )}

          {tomorrowMeals.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="font-display text-xl text-[var(--ink)]">Domani</h2>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {tomorrowMeals.map(renderMealChip)}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Categorie (solo foto realistiche!) */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl text-[var(--ink)]">Categorie</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {RECIPE_CATEGORIES.map((cat) => {
            const count = state.recipes.filter((r) => r.category === cat.key).length;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategory(cat.key)}
                className="group card-surface rounded-2xl p-3 flex items-center gap-3 text-left hover:border-[var(--accent)] transition-all cursor-pointer"
              >
                <img
                  src={cat.image}
                  alt={cat.title}
                  className="w-14 h-14 rounded-xl object-cover shrink-0 transition-transform duration-200 group-hover:scale-105"
                />
                <div className="min-w-0">
                  <h3 className="font-semibold text-[15px] text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                    {cat.title}
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {count === 1 ? '1 ricetta' : `${count} ricette`}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Remaining Horizontal Rails */}
      {[
        { key: 'favorites' as const, title: 'Preferiti', items: favorites },
        { key: 'recent' as const, title: 'Visualizzate di recente', items: recentlyViewed },
        { key: 'new' as const, title: 'Tutte le ricette', items: newest },
      ]
        .filter((rail) => rail.items.length > 0)
        .map((rail) => (
          <section key={rail.key} className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-[var(--ink)]">{rail.title}</h2>
              <button
                type="button"
                onClick={() => setSeeAllSection(rail.key)}
                className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                Vedi tutto
              </button>
            </div>
            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
              {rail.items.slice(0, 8).map((r) => (
                <RecipeCard
                  key={r.id}
                  recipe={r}
                  variant="rail"
                  isDark={isDark}
                  onClick={() => onSelectRecipe(r.id)}
                  onToggleFavorite={(e) => {
                    e.stopPropagation();
                    store.toggleFavorite(r.id);
                  }}
                />
              ))}
            </div>
          </section>
        ))}

      {/* Household Banner (realistic dark kitchen flatlay) */}
      {!state.settings.hideHouseholdCard && (
        <section className="card-surface rounded-3xl overflow-hidden flex flex-col sm:flex-row items-stretch">
          <div className="sm:w-52 h-36 sm:h-auto shrink-0 relative overflow-hidden">
            <img
              src="./assets/images/recipe_fallback_dark.webp"
              alt="Cucina"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] mb-1">
                  <Users className="w-3.5 h-3.5" />
                  {state.household ? state.household.name : 'Nucleo familiare'}
                </div>
                <h3 className="font-display text-2xl text-[var(--ink)]">
                  {state.household
                    ? state.household.members.length === 1
                      ? 'Solo tu per ora'
                      : `${state.household.members.length} membri in cucina`
                    : 'Cucinate insieme'}
                </h3>
                <p className="text-sm text-[var(--ink-muted)] mt-1">
                  Condividi ricette riassunte dai social, il piano pasti e la lista della spesa con la
                  tua famiglia
                </p>
              </div>
              <button
                type="button"
                onClick={() => store.updateSettings({ hideHouseholdCard: true })}
                aria-label="Nascondi la sezione della casa"
                className="p-1.5 rounded-full hover:bg-[var(--surface-alt)] text-[var(--ink-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <button
                type="button"
                onClick={onOpenHousehold}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                {state.household ? 'Gestisci famiglia' : 'Crea o unisciti a una famiglia'}
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

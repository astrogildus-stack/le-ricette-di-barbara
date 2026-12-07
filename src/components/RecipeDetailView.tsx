import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  CalendarPlus,
  Check,
  ChefHat,
  Clock,
  Edit3,
  ExternalLink,
  FileDown,
  Flame,
  Heart,
  History,
  Languages,
  Minus,
  MoreVertical,
  Pause,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Share2,
  ShoppingBasket,
  Sparkles,
  Star,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { MealType, Recipe } from '../types';
import { translateRecipeToItalian } from '../utils/aiEngine';
import { AVAILABLE_LANGUAGES, MEAL_TYPES } from '../utils/constants';
import {
  addDays,
  convertIngredientForSystem,
  convertTemperaturesInText,
  formatAmount,
  formatDuration,
  formatRelativeDateIT,
  getTodayISO,
} from '../utils/measurements';
import { exportRecipeToPdf } from '../utils/pdfExport';
import { AskAiDrawer } from './AskAiDrawer';
import { RecipeEditorModal } from './RecipeEditorModal';
import { RecipeImage } from './RecipeImage';

interface RecipeDetailViewProps {
  recipe: Recipe;
  store: AppStore;
  isDark: boolean;
  onBack: () => void;
}

export const RecipeDetailView: React.FC<RecipeDetailViewProps> = ({
  recipe,
  store,
  isDark,
  onBack,
}) => {
  const [servings, setServings] = useState(recipe.servings);
  const system = 'metric' as const;
  const [checkedIngredients, setCheckedIngredients] = useState<Record<string, boolean>>({});
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [showCookbooksModal, setShowCookbooksModal] = useState(false);
  const [newCookbookName, setNewCookbookName] = useState('');
  const [showMealPlanModal, setShowMealPlanModal] = useState(false);
  const [selectedPlanDate, setSelectedPlanDate] = useState(getTodayISO());
  const [selectedMealType, setSelectedMealType] = useState<MealType>('dinner');
  const [showCookHistory, setShowCookHistory] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [notesDraft, setNotesDraft] = useState(recipe.notes || '');
  const [editingNotes, setEditingNotes] = useState(false);

  // Translation banner
  const [translationDismissed, setTranslationDismissed] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const handleDownloadPdf = async () => {
    if (generatingPdf) return;
    setGeneratingPdf(true);
    try {
      await exportRecipeToPdf(recipe, servings, system);
      store.showToast('PDF della ricetta scaricato!');
    } catch {
      store.showToast('Impossibile generare il PDF', 'error');
    } finally {
      setGeneratingPdf(false);
    }
  };

  // Step timers: map stepId -> { remainingSec, running, initialSec }
  const [timers, setTimers] = useState<
    Record<string, { remainingSec: number; running: boolean; initialSec: number }>
  >({});

  useEffect(() => {
    setServings(recipe.servings);
    setNotesDraft(recipe.notes || '');
  }, [recipe.id, recipe.servings, recipe.notes]);

  useEffect(() => {
    store.markViewed(recipe.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe.id]);

  // Timer tick interval
  useEffect(() => {
    const hasRunning = Object.values(timers).some((t) => t.running);
    if (!hasRunning) return;
    const interval = setInterval(() => {
      setTimers((prev) => {
        const next = { ...prev };
        for (const [id, t] of Object.entries(next)) {
          if (t.running) {
            if (t.remainingSec <= 1) {
              next[id] = { ...t, remainingSec: 0, running: false };
              store.showToast('Timer scaduto! Controlla la cottura', 'info');
            } else {
              next[id] = { ...t, remainingSec: t.remainingSec - 1 };
            }
          }
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timers, store]);

  const multiplier = servings / Math.max(1, recipe.servings);

  const allIngredientIds = useMemo(
    () => recipe.ingredientSections.flatMap((s) => s.ingredients.map((i) => i.id)),
    [recipe.ingredientSections]
  );

  const totalIngredients = allIngredientIds.length;
  const checkedIngredientsCount = useMemo(
    () => allIngredientIds.filter((id) => checkedIngredients[id]).length,
    [allIngredientIds, checkedIngredients]
  );

  const toggleAllIngredients = () => {
    const allChecked = checkedIngredientsCount === totalIngredients && totalIngredients > 0;
    const next: Record<string, boolean> = {};
    if (!allChecked) {
      for (const id of allIngredientIds) next[id] = true;
    }
    setCheckedIngredients(next);
  };

  const toggleTimer = (stepId: string, minutes: number) => {
    setTimers((prev) => {
      const existing = prev[stepId];
      if (!existing) {
        return {
          ...prev,
          [stepId]: { remainingSec: minutes * 60, running: true, initialSec: minutes * 60 },
        };
      }
      if (existing.remainingSec === 0) {
        return {
          ...prev,
          [stepId]: { ...existing, remainingSec: existing.initialSec, running: true },
        };
      }
      return { ...prev, [stepId]: { ...existing, running: !existing.running } };
    });
  };

  const resetTimer = (stepId: string, minutes: number) => {
    setTimers((prev) => ({
      ...prev,
      [stepId]: { remainingSec: minutes * 60, running: false, initialSec: minutes * 60 },
    }));
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleShare = async () => {
    const ingList = recipe.ingredientSections
      .flatMap((s) =>
        s.ingredients.map((i) => {
          const scaled = i.amount !== null ? i.amount * multiplier : null;
          const conv = convertIngredientForSystem(scaled, i.unit, system);
          return `• ${[formatAmount(conv.amount), conv.unit, i.name].filter(Boolean).join(' ')}`;
        })
      )
      .join('\n');
    const stepList = recipe.instructionSections
      .flatMap((s) => s.steps.map((st, idx) => `${idx + 1}. ${st.text}`))
      .join('\n');
    const text = `Dai un'occhiata a questa ricetta: ${recipe.title}\nPorzioni: ${servings} · Tempo: ${formatDuration(recipe.totalMinutes)}\n\nIngredienti:\n${ingList}\n\nPreparazione:\n${stepList}\n\nRicetta di Le ricette di Barbara`;

    if (navigator.share) {
      try {
        await navigator.share({ title: recipe.title, text });
        return;
      } catch {
        // user cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      store.showToast('Ricetta copiata negli appunti!');
    } catch {
      store.showToast('Impossibile copiare negli appunti', 'error');
    }
  };

  const handleTranslate = async () => {
    setTranslating(true);
    try {
      const translated = await translateRecipeToItalian(recipe, store.state.settings.aiConfig);
      store.updateRecipe(translated);
      store.showToast('Ricetta tradotta in Italiano!');
    } catch {
      store.showToast('Impossibile tradurre la ricetta. Riprova.', 'error');
    } finally {
      setTranslating(false);
    }
  };

  const showTranslateBanner =
    recipe.language &&
    recipe.language !== 'it' &&
    !translationDismissed &&
    !store.state.settings.knownLanguages.includes(recipe.language);

  const foreignLangName =
    AVAILABLE_LANGUAGES.find((l) => l.code === recipe.language)?.name || recipe.language;

  const next7Days = Array.from({ length: 7 }, (_, i) => addDays(getTodayISO(), i));

  return (
    <div className="animate-fade-in pb-12 max-w-4xl mx-auto space-y-6">
      {/* Hero Section */}
      <div className="relative rounded-3xl overflow-hidden card-surface">
        <div className="relative h-64 sm:h-80 w-full bg-[var(--surface-alt)]">
          <RecipeImage
            src={recipe.image}
            alt={recipe.title}
            isDark={isDark}
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/35" />

          {/* Floating top controls */}
          <div className="no-print absolute top-4 left-4 right-4 flex items-center justify-between">
            <button
              type="button"
              onClick={onBack}
              aria-label="Torna indietro"
              className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/60 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 relative">
              <button
                type="button"
                onClick={() => store.toggleFavorite(recipe.id)}
                aria-label={recipe.isFavorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/60 cursor-pointer"
              >
                <Heart
                  className={`w-5 h-5 ${recipe.isFavorite ? 'fill-rose-500 text-rose-500' : ''}`}
                />
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={generatingPdf}
                aria-label="Genera PDF"
                title="Scarica PDF"
                className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/60 cursor-pointer disabled:opacity-50"
              >
                <FileDown className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Condividi la ricetta"
                className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/60 cursor-pointer"
              >
                <Share2 className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Opzioni della ricetta"
                className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/60 cursor-pointer"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-12 z-30 w-56 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-xl py-2 text-sm">
                    <p className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      Azioni
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setShowCookbooksModal(true);
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[var(--surface-alt)] text-left cursor-pointer"
                    >
                      <BookMarked className="w-4 h-4 text-[var(--accent)]" /> Aggiungi ai ricettari
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setShowAi(true);
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[var(--surface-alt)] text-left cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-[var(--accent)]" /> Chiedi all&apos;IA
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        handleTranslate();
                      }}
                      disabled={translating}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[var(--surface-alt)] text-left cursor-pointer disabled:opacity-50"
                    >
                      <Languages className="w-4 h-4 text-[var(--accent)]" />
                      {translating ? 'Traduzione in corso…' : 'Traduci in italiano'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        handleDownloadPdf();
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[var(--surface-alt)] text-left cursor-pointer"
                    >
                      <FileDown className="w-4 h-4 text-[var(--accent)]" /> Genera PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        window.print();
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[var(--surface-alt)] text-left cursor-pointer"
                    >
                      <Printer className="w-4 h-4 text-[var(--ink-muted)]" /> Stampa ricetta
                    </button>
                    {recipe.sourceUrl && (
                      <a
                        href={recipe.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[var(--surface-alt)] text-left"
                      >
                        <ExternalLink className="w-4 h-4 text-[var(--ink-muted)]" /> Apri la ricetta
                        originale
                      </a>
                    )}
                    <div className="my-1.5 border-t border-[var(--border)]" />
                    <p className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      Gestione
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setShowEditor(true);
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[var(--surface-alt)] text-left cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4 text-[var(--ink-muted)]" /> Modifica ricetta
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setShowDeleteConfirm(true);
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-rose-500/10 text-rose-600 text-left cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" /> Elimina ricetta
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Title over hero bottom */}
          <div className="absolute bottom-5 left-5 right-5 text-white">
            {recipe.sourceName && (
              <span className="inline-block mb-1.5 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-xs font-medium">
                Vedi originale su {recipe.sourceName}
              </span>
            )}
            <h1 className="font-display text-3xl sm:text-4xl leading-tight drop-shadow-xs">
              {recipe.title}
            </h1>
            {recipe.description && (
              <p className="mt-1.5 text-sm text-white/85 line-clamp-2 max-w-2xl">
                {recipe.description}
              </p>
            )}
          </div>
        </div>

        {/* Meta strip */}
        <div className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)]">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[var(--accent)]" />
              <span className="text-[var(--ink-muted)]">Preparazione:</span>
              <span className="font-semibold">{formatDuration(recipe.prepMinutes)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[var(--accent)]" />
              <span className="text-[var(--ink-muted)]">Cottura:</span>
              <span className="font-semibold">{formatDuration(recipe.cookMinutes)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[var(--ink-muted)]">Totale:</span>
              <span className="font-semibold">{formatDuration(recipe.totalMinutes)}</span>
            </div>
          </div>

          {/* Rating stars */}
          <div className="no-print flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => store.rateRecipe(recipe.id, star === recipe.rating ? 0 : star)}
                aria-label={`Valuta ${star} su 5`}
                className="p-0.5 cursor-pointer hover:scale-110 transition-transform"
              >
                <Star
                  className={`w-4 h-4 ${
                    (recipe.rating || 0) >= star
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-[var(--ink-muted)]/40'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Translation offer banner */}
      {showTranslateBanner && (
        <div className="no-print card-surface rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-[var(--accent)]/40 bg-[var(--accent-soft)]/50">
          <div className="flex items-center gap-3">
            <Languages className="w-5 h-5 text-[var(--accent)] shrink-0" />
            <div>
              <p className="font-semibold text-sm">Questa ricetta è in {foreignLangName}</p>
              <p className="text-xs text-[var(--ink-muted)]">Tradurlo in Italiano?</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTranslate}
              disabled={translating}
              className="px-4 py-1.5 rounded-full bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
            >
              {translating ? 'Traduzione...' : 'Traduci'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (recipe.language) {
                  store.updateSettings({
                    knownLanguages: Array.from(
                      new Set([...store.state.settings.knownLanguages, recipe.language])
                    ),
                  });
                }
                setTranslationDismissed(true);
              }}
              className="px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-medium cursor-pointer"
            >
              Conosco il {foreignLangName}
            </button>
            <button
              type="button"
              onClick={() => setTranslationDismissed(true)}
              aria-label="Nascondi l'offerta di traduzione"
              className="p-1.5 rounded-full hover:bg-[var(--surface)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Quick Action Bar */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <button
          type="button"
          onClick={() => setShowMealPlanModal(true)}
          className="card-surface rounded-2xl px-3 py-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          <CalendarPlus className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span className="truncate">Piano pasti</span>
        </button>
        <button
          type="button"
          onClick={() => store.addRecipeIngredientsToGroceries(recipe, multiplier)}
          className="card-surface rounded-2xl px-3 py-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          <ShoppingBasket className="w-4 h-4 text-[var(--sage)] shrink-0" />
          <span className="truncate">Lista spesa</span>
        </button>
        <button
          type="button"
          onClick={() => setShowAi(true)}
          className="card-surface rounded-2xl px-3 py-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span className="truncate">Chiedi all&apos;IA</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={generatingPdf}
          className="card-surface rounded-2xl px-3 py-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold hover:border-[var(--accent)] transition-colors cursor-pointer disabled:opacity-50"
        >
          <FileDown className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span className="truncate">{generatingPdf ? 'Creazione…' : 'Scarica PDF'}</span>
        </button>
        <button
          type="button"
          onClick={() => store.logCook(recipe.id)}
          className="col-span-2 sm:col-span-1 rounded-2xl px-3 py-3 bg-[var(--cta-bg)] text-[var(--cta-ink)] flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
        >
          <ChefHat className="w-4 h-4 shrink-0" />
          <span className="truncate">L&apos;ho cucinato!</span>
        </button>
      </div>

      {/* Cooked count & history strip */}
      {recipe.cookHistory.length > 0 && (
        <div className="no-print flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[var(--sage-soft)] text-[var(--sage)] text-sm">
          <span className="font-medium">
            {recipe.cookHistory.length === 1
              ? "L'hai cucinata una volta"
              : `L'hai cucinata ${recipe.cookHistory.length} volte`}
          </span>
          <button
            type="button"
            onClick={() => setShowCookHistory(true)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline cursor-pointer"
          >
            <History className="w-3.5 h-3.5" /> Cronologia di cottura
          </button>
        </div>
      )}

      {/* Main two-column layout on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* INGREDIENTS COLUMN */}
        <section className="lg:col-span-5 card-surface rounded-3xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl">Ingredienti</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                {totalIngredients === 1 ? '1 ingrediente' : `${totalIngredients} ingredienti`}
              </p>
            </div>

            {/* Servings stepper */}
            <div className="flex items-center gap-2 bg-[var(--surface-alt)] rounded-full px-2 py-1">
              <button
                type="button"
                onClick={() => setServings((s) => Math.max(1, s - 1))}
                aria-label="Diminuisci le porzioni"
                className="w-7 h-7 rounded-full bg-[var(--surface)] flex items-center justify-center hover:text-[var(--accent)] cursor-pointer shadow-xs"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-semibold min-w-[64px] text-center">
                Porzioni: {servings}
              </span>
              <button
                type="button"
                onClick={() => setServings((s) => s + 1)}
                aria-label="Aumenta le porzioni"
                className="w-7 h-7 rounded-full bg-[var(--surface)] flex items-center justify-center hover:text-[var(--accent)] cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Metric & Checklist header */}
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--surface-alt)]/75 text-xs">
            <span className="text-[var(--ink-muted)] font-medium">
              {checkedIngredientsCount}/{totalIngredients} spuntati · Metriche (g, ml, °C)
            </span>
            {totalIngredients > 0 && (
              <button
                type="button"
                onClick={toggleAllIngredients}
                className="no-print font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                {checkedIngredientsCount === totalIngredients ? 'Deseleziona tutti' : 'Spunta tutti'}
              </button>
            )}
          </div>

          {/* Sections with crisp flag checkboxes */}
          <div className="space-y-5">
            {recipe.ingredientSections.map((sec) => (
              <div key={sec.id} className="space-y-2.5">
                {sec.title && (
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                    {sec.title}
                  </h3>
                )}
                <ul className="space-y-2">
                  {sec.ingredients.map((ing) => {
                    const scaled = ing.amount !== null ? ing.amount * multiplier : null;
                    const conv = convertIngredientForSystem(scaled, ing.unit, system, ing.name);
                    const checked = !!checkedIngredients[ing.id];
                    const qtyStr = [formatAmount(conv.amount), conv.unit].filter(Boolean).join(' ');
                    return (
                      <li key={ing.id}>
                        <label
                          className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-2xl border transition-all cursor-pointer select-none ${
                            checked
                              ? 'bg-[var(--sage-soft)]/50 border-[var(--sage)]/40'
                              : 'bg-[var(--surface-alt)]/55 border-[var(--border)] hover:border-[var(--accent)]/60'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setCheckedIngredients((prev) => ({ ...prev, [ing.id]: !prev[ing.id] }))
                            }
                            className="sr-only"
                          />
                          <span
                            aria-hidden="true"
                            className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${
                              checked
                                ? 'bg-[var(--sage)] border-[var(--sage)] text-white shadow-xs'
                                : 'bg-[#120F18] border-[#6E667E] hover:border-[var(--accent)]'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </span>
                          <span
                            className={`text-sm leading-snug ${
                              checked ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink)]'
                            }`}
                          >
                            {qtyStr && <strong className="font-semibold mr-1.5 text-[var(--ink)]">{qtyStr}</strong>}
                            <span>{ing.name}</span>
                            {ing.note && (
                              <span className="text-[var(--ink-muted)]">, {ing.note}</span>
                            )}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => store.addRecipeIngredientsToGroceries(recipe, multiplier)}
            className="no-print w-full py-2.5 rounded-2xl bg-[var(--surface-alt)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ShoppingBasket className="w-4 h-4" /> Aggiungi alla lista della spesa
          </button>
        </section>

        {/* INSTRUCTIONS + NUTRITION + NOTES COLUMN */}
        <div className="lg:col-span-7 space-y-6">
          {/* Instructions */}
          <section className="card-surface rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl">Preparazione</h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  {(() => {
                    const count = recipe.instructionSections.reduce(
                      (s, sec) => s + sec.steps.length,
                      0
                    );
                    return count === 1 ? '1 passaggio' : `${count} passaggi`;
                  })()}
                </p>
              </div>
            </div>
            <div className="space-y-6">
              {recipe.instructionSections.map((sec) => (
                <div key={sec.id} className="space-y-3.5">
                  {sec.title && (
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                      {sec.title}
                    </h3>
                  )}
                  <ol className="space-y-4">
                    {sec.steps.map((step, idx) => {
                      const done = !!checkedSteps[step.id];
                      const activeTimer = timers[step.id];
                      const displayText = convertTemperaturesInText(step.text, system);
                      return (
                        <li key={step.id} className="flex items-start gap-3.5">
                          <button
                            type="button"
                            onClick={() =>
                              setCheckedSteps((prev) => ({ ...prev, [step.id]: !prev[step.id] }))
                            }
                            aria-label={`Passaggio ${idx + 1}`}
                            className={`mt-0.5 w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                              done
                                ? 'bg-[var(--sage)] text-white'
                                : 'bg-[var(--surface-alt)] text-[var(--ink)] hover:bg-[var(--accent)] hover:text-white'
                            }`}
                          >
                            {done ? <Check className="w-4 h-4" /> : idx + 1}
                          </button>

                          <div className="flex-1 space-y-2">
                            <p
                              onClick={() =>
                                setCheckedSteps((prev) => ({ ...prev, [step.id]: !prev[step.id] }))
                              }
                              className={`text-[15px] leading-relaxed whitespace-pre-line cursor-pointer ${
                                done ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink)]'
                              }`}
                            >
                              {displayText}
                            </p>

                            {step.timerMinutes && (
                              <div className="no-print inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold">
                                <Timer className="w-3.5 h-3.5" />
                                <span>
                                  {activeTimer
                                    ? formatTimer(activeTimer.remainingSec)
                                    : `${step.timerMinutes} min`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleTimer(step.id, step.timerMinutes!)}
                                  className="p-1 rounded-full bg-[var(--accent)] text-white hover:opacity-90 cursor-pointer"
                                  aria-label={activeTimer?.running ? 'Pausa timer' : 'Avvia timer'}
                                >
                                  {activeTimer?.running ? (
                                    <Pause className="w-3 h-3" />
                                  ) : (
                                    <Play className="w-3 h-3" />
                                  )}
                                </button>
                                {activeTimer && (
                                  <button
                                    type="button"
                                    onClick={() => resetTimer(step.id, step.timerMinutes!)}
                                    className="p-1 rounded-full hover:bg-black/10 cursor-pointer"
                                    aria-label="Reimposta timer"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
            </div>
          </section>

          {/* Le tue note */}
          <section className="card-surface rounded-3xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl">Le tue note</h2>
              {!editingNotes && (
                <button
                  type="button"
                  onClick={() => setEditingNotes(true)}
                  className="no-print text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  {recipe.notes ? 'Modifica' : 'Aggiungi nota'}
                </button>
              )}
            </div>

            {editingNotes ? (
              <div className="space-y-2.5">
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="ad es. meno zucchero, dose doppia di salsa…"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNotesDraft(recipe.notes || '');
                      setEditingNotes(false);
                    }}
                    className="px-3.5 py-1.5 rounded-full text-xs font-medium hover:bg-[var(--surface-alt)] cursor-pointer"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      store.saveRecipeNotes(recipe.id, notesDraft.trim());
                      setEditingNotes(false);
                    }}
                    className="px-4 py-1.5 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold cursor-pointer"
                  >
                    Salva nota
                  </button>
                </div>
              </div>
            ) : recipe.notes ? (
              <p className="text-sm text-[var(--ink)] whitespace-pre-line leading-relaxed">
                {recipe.notes}
              </p>
            ) : (
              <p className="text-sm text-[var(--ink-muted)] italic">
                Nessuna nota personale. Aggiungi consigli, modifiche o varianti da ricordare.
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Print footer */}
      <p className="hidden print-only text-center text-xs text-stone-500 pt-6 border-t">
        Ricetta di Le ricette di Barbara — Stampata il {new Date().toLocaleDateString('it-IT')}
      </p>

      {/* MODALS */}
      {showAi && <AskAiDrawer recipe={recipe} store={store} onClose={() => setShowAi(false)} />}

      {showEditor && (
        <RecipeEditorModal
          recipe={recipe}
          onSave={(updated) => {
            store.updateRecipe(updated);
            store.showToast('Ricetta salvata!');
            setShowEditor(false);
          }}
          onClose={() => setShowEditor(false)}
        />
      )}

      {/* Add to Cookbooks Modal */}
      {showCookbooksModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-2xl">Aggiungi al ricettario</h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  Tocca un ricettario per aggiungere o rimuovere questa ricetta
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCookbooksModal(false)}
                className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {store.state.cookbooks.map((cb) => {
                const included = cb.recipeIds.includes(recipe.id);
                return (
                  <button
                    key={cb.id}
                    type="button"
                    onClick={() => store.toggleRecipeInCookbook(cb.id, recipe.id)}
                    className={`w-full px-4 py-3 rounded-2xl border flex items-center justify-between text-left transition-colors cursor-pointer ${
                      included
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] hover:bg-[var(--surface-alt)]'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-sm">{cb.title}</p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {cb.recipeIds.length} ricette
                      </p>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center ${
                        included
                          ? 'bg-[var(--accent)] text-white'
                          : 'border border-[var(--border)]'
                      }`}
                    >
                      {included && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCookbookName.trim()) return;
                store.createCookbook(newCookbookName, recipe.id);
                setNewCookbookName('');
              }}
              className="pt-3 border-t border-[var(--border)] flex gap-2"
            >
              <input
                type="text"
                value={newCookbookName}
                onChange={(e) => setNewCookbookName(e.target.value)}
                placeholder="Nuovo ricettario..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--surface-alt)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={!newCookbookName.trim()}
                className="px-4 py-2 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Crea
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add to Meal Plan Modal */}
      {showMealPlanModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl">Aggiungi al piano pasti</h3>
              <button
                type="button"
                onClick={() => setShowMealPlanModal(false)}
                className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-[var(--ink-muted)] mb-2">Seleziona giorno</p>
                <div className="grid grid-cols-2 gap-2">
                  {next7Days.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSelectedPlanDate(d)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border text-left cursor-pointer ${
                        selectedPlanDate === d
                          ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)] border-transparent'
                          : 'border-[var(--border)] hover:bg-[var(--surface-alt)]'
                      }`}
                    >
                      {formatRelativeDateIT(d)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[var(--ink-muted)] mb-2">Tipo di pasto</p>
                <div className="grid grid-cols-2 gap-2">
                  {MEAL_TYPES.map((mt) => (
                    <button
                      key={mt.key}
                      type="button"
                      onClick={() => setSelectedMealType(mt.key)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-semibold border flex items-center gap-2 cursor-pointer ${
                        selectedMealType === mt.key
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] hover:bg-[var(--surface-alt)]'
                      }`}
                    >
                      <span>{mt.emoji}</span> {mt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                store.addMealPlanItem({
                  date: selectedPlanDate,
                  mealType: selectedMealType,
                  recipeId: recipe.id,
                  servings,
                });
                setShowMealPlanModal(false);
              }}
              className="w-full py-3 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] font-semibold text-sm cursor-pointer"
            >
              Aggiungi al piano pasti
            </button>
          </div>
        </div>
      )}

      {/* Cook History Modal */}
      {showCookHistory && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl">Cronologia di cottura</h3>
              <button
                type="button"
                onClick={() => setShowCookHistory(false)}
                className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {recipe.cookHistory.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)] py-4 text-center">
                Nessuna cottura registrata ancora
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {recipe.cookHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-2xl bg-[var(--surface-alt)] flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {new Date(entry.cookedAt).toLocaleDateString('it-IT', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </p>
                      {entry.note && (
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">{entry.note}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => store.deleteCook(recipe.id, entry.id)}
                      aria-label="Elimina questa voce"
                      className="p-1.5 rounded-full text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-6 space-y-4 shadow-2xl animate-fade-in">
            <h3 className="font-display text-2xl">Eliminare la ricetta?</h3>
            <p className="text-sm text-[var(--ink-muted)]">
              Questa operazione eliminerà definitivamente la ricetta. Questa azione non può essere
              annullata.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded-full text-sm font-medium hover:bg-[var(--surface-alt)] cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => {
                  store.deleteRecipe(recipe.id);
                  onBack();
                }}
                className="px-4 py-2 rounded-full bg-rose-600 text-white text-sm font-semibold cursor-pointer"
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

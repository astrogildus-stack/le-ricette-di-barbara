import { useCallback, useEffect, useState } from 'react';
import { createInitialState } from '../data/seedData';
import {
  AppSettings,
  AppState,
  Cookbook,
  GroceryCategoryKey,
  GroceryItem,
  MealPlanItem,
  MealType,
  OnboardingProfile,
  Recipe,
  RecipeNutrition,
} from '../types';
import {
  addDays,
  classifyGroceryCategory,
  normalizeRecipeToMetric,
  parseIngredientLine,
  uid,
} from '../utils/measurements';
import { calculateRecipeNutrition } from '../utils/nutritionEngine';

const STORAGE_KEY = 'ricette_bro_state_v1';

export interface ToastMessage {
  id: string;
  text: string;
  type?: 'success' | 'error' | 'info';
  actionLabel?: string;
  onAction?: () => void;
}

const CARTOON_IMAGE_MIGRATION: Record<string, string> = {
  '/assets/images/icon_pancakes.jpg': './assets/images/banana.jpg',
  '/assets/images/icon_lentil_soup.jpg': './assets/images/laksa.jpg',
  '/assets/images/icon_stir_fry.jpg': './assets/images/bowl.webp',
  '/assets/images/icon_burger.jpg': './assets/images/burger.webp',
  '/assets/images/cutekitchen.webp': './assets/images/recipe_fallback_dark.webp',
};

function normalizeImagePath(img?: string): string | undefined {
  if (!img) return img;
  if (CARTOON_IMAGE_MIGRATION[img]) return CARTOON_IMAGE_MIGRATION[img];
  if (img.startsWith('/assets/images/')) return `.${img}`;
  return img;
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const defaults = createInitialState();
    const migratedRecipes = (parsed.recipes || defaults.recipes).map((r) =>
      normalizeRecipeToMetric({ ...r, image: normalizeImagePath(r.image) })
    );
    return {
      ...defaults,
      ...parsed,
      recipes: migratedRecipes,
      settings: {
        ...defaults.settings,
        ...(parsed.settings || {}),
        theme: 'dark',
        measurementSystem: 'metric',
        aiConfig: {
          ...defaults.settings.aiConfig,
          ...(parsed.settings?.aiConfig || {}),
        },
      },
      onboarding: {
        ...defaults.onboarding,
        ...(parsed.onboarding || {}),
        name:
          !parsed.onboarding?.name || parsed.onboarding.name === 'Chef'
            ? 'Barbara'
            : parsed.onboarding.name,
      },
    };
  } catch {
    return createInitialState();
  }
}

export function useAppStore() {
  const [state, setState] = useState<AppState>(loadState);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback(
    (
      text: string,
      type: 'success' | 'error' | 'info' = 'success',
      actionLabel?: string,
      onAction?: () => void
    ) => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-2), { id, text, type, actionLabel, onAction }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist to localStorage (with graceful quota fallback if huge base64 images exceed 5MB)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      try {
        const trimmed = {
          ...state,
          recipes: state.recipes.map((r, idx) =>
            idx > 3 && r.image?.startsWith('data:') ? { ...r, image: undefined } : r
          ),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch {
        // Ignore if storage completely unavailable
      }
    }
  }, [state]);

  // Force permanent dark theme
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  // Auto-archive expired checked groceries on mount & when archive policy changes
  const runAutoArchive = useCallback(() => {
    setState((prev) => {
      const rule = prev.settings.groceryAutoArchive;
      if (rule === 'never') return prev;
      const now = Date.now();
      const thresholdMs =
        rule === 'right_away'
          ? 0
          : rule === 'one_hour'
          ? 3600 * 1000
          : rule === 'next_day'
          ? 24 * 3600 * 1000
          : 7 * 24 * 3600 * 1000;

      const toArchive: GroceryItem[] = [];
      const remaining: GroceryItem[] = [];

      for (const item of prev.groceries) {
        if (item.checked && item.checkedAt) {
          const elapsed = now - new Date(item.checkedAt).getTime();
          if (elapsed >= thresholdMs) {
            toArchive.push(item);
            continue;
          }
        }
        remaining.push(item);
      }

      if (toArchive.length === 0) return prev;

      const newRecent = [
        ...toArchive.map((i) => ({
          id: uid('rb'),
          name: i.name,
          unit: i.unit,
          category: i.category,
          boughtAt: new Date().toISOString(),
        })),
        ...prev.recentlyBought.filter(
          (r) => !toArchive.some((a) => a.name.toLowerCase() === r.name.toLowerCase())
        ),
      ].slice(0, 30);

      return { ...prev, groceries: remaining, recentlyBought: newRecent };
    });
  }, []);

  // --- RECIPES ---
  const addRecipe = useCallback(
    (draft: Omit<Recipe, 'id' | 'createdAt' | 'cookHistory'>): Recipe => {
      const normalized = normalizeRecipeToMetric(draft);
      const newRecipe: Recipe = {
        ...normalized,
        id: uid('rec'),
        createdAt: new Date().toISOString(),
        lastViewedAt: new Date().toISOString(),
        cookHistory: [],
      };
      newRecipe.nutrition = normalized.nutrition || calculateRecipeNutrition(newRecipe);
      setState((prev) => ({ ...prev, recipes: [newRecipe, ...prev.recipes] }));
      return newRecipe;
    },
    []
  );

  const updateRecipe = useCallback((updated: Recipe) => {
    const normalized = normalizeRecipeToMetric(updated);
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.map((r) => (r.id === normalized.id ? normalized : r)),
    }));
  }, []);

  const deleteRecipe = useCallback(
    (recipeId: string) => {
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.filter((r) => r.id !== recipeId),
        cookbooks: prev.cookbooks.map((cb) => ({
          ...cb,
          recipeIds: cb.recipeIds.filter((id) => id !== recipeId),
        })),
        mealPlan: prev.mealPlan.filter((m) => m.recipeId !== recipeId),
      }));
      showToast('Ricetta eliminata');
    },
    [showToast]
  );

  const toggleFavorite = useCallback(
    (recipeId: string) => {
      setState((prev) => {
        const target = prev.recipes.find((r) => r.id === recipeId);
        const nextFav = !target?.isFavorite;
        showToast(nextFav ? 'Aggiunto ai preferiti' : 'Rimosso dai preferiti');
        return {
          ...prev,
          recipes: prev.recipes.map((r) =>
            r.id === recipeId ? { ...r, isFavorite: nextFav } : r
          ),
        };
      });
    },
    [showToast]
  );

  const rateRecipe = useCallback((recipeId: string, rating: number) => {
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.map((r) => (r.id === recipeId ? { ...r, rating } : r)),
    }));
  }, []);

  const saveRecipeNotes = useCallback(
    (recipeId: string, notes: string) => {
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) => (r.id === recipeId ? { ...r, notes } : r)),
      }));
      showToast('Nota salvata');
    },
    [showToast]
  );

  const logCook = useCallback(
    (recipeId: string, note?: string) => {
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) =>
          r.id === recipeId
            ? {
                ...r,
                cookHistory: [
                  { id: uid('ck'), cookedAt: new Date().toISOString(), note },
                  ...r.cookHistory,
                ],
              }
            : r
        ),
      }));
      showToast('Cotto! Registrato nella cronologia di cottura');
    },
    [showToast]
  );

  const deleteCook = useCallback((recipeId: string, cookId: string) => {
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.map((r) =>
        r.id === recipeId
          ? { ...r, cookHistory: r.cookHistory.filter((c) => c.id !== cookId) }
          : r
      ),
    }));
  }, []);

  const markViewed = useCallback((recipeId: string) => {
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.map((r) =>
        r.id === recipeId ? { ...r, lastViewedAt: new Date().toISOString() } : r
      ),
    }));
  }, []);

  const updateRecipeNutrition = useCallback(
    (recipeId: string, nutrition: RecipeNutrition) => {
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) => (r.id === recipeId ? { ...r, nutrition } : r)),
      }));
      showToast('Valori nutrizionali aggiornati');
    },
    [showToast]
  );

  // --- COOKBOOKS ---
  const createCookbook = useCallback(
    (title: string, initialRecipeId?: string): Cookbook => {
      const cb: Cookbook = {
        id: uid('cb'),
        title: title.trim(),
        recipeIds: initialRecipeId ? [initialRecipeId] : [],
        createdAt: new Date().toISOString(),
        sharedWithHousehold: state.household?.shareAllCookbooks ?? false,
      };
      setState((prev) => ({ ...prev, cookbooks: [cb, ...prev.cookbooks] }));
      showToast(
        initialRecipeId
          ? 'Ricettario creato e ricetta aggiunta'
          : `Ricettario "${cb.title}" creato`
      );
      return cb;
    },
    [showToast, state.household?.shareAllCookbooks]
  );

  const renameCookbook = useCallback(
    (cookbookId: string, title: string) => {
      setState((prev) => ({
        ...prev,
        cookbooks: prev.cookbooks.map((c) =>
          c.id === cookbookId ? { ...c, title: title.trim() } : c
        ),
      }));
      showToast('Ricettario aggiornato');
    },
    [showToast]
  );

  const deleteCookbook = useCallback(
    (cookbookId: string) => {
      setState((prev) => ({
        ...prev,
        cookbooks: prev.cookbooks.filter((c) => c.id !== cookbookId),
      }));
      showToast('Ricettario eliminato');
    },
    [showToast]
  );

  const toggleRecipeInCookbook = useCallback(
    (cookbookId: string, recipeId: string) => {
      setState((prev) => {
        const cb = prev.cookbooks.find((c) => c.id === cookbookId);
        if (!cb) return prev;
        const exists = cb.recipeIds.includes(recipeId);
        showToast(
          exists ? `Rimosso da ${cb.title}` : `Aggiunto a ${cb.title}`
        );
        return {
          ...prev,
          cookbooks: prev.cookbooks.map((c) =>
            c.id === cookbookId
              ? {
                  ...c,
                  recipeIds: exists
                    ? c.recipeIds.filter((id) => id !== recipeId)
                    : [...c.recipeIds, recipeId],
                }
              : c
          ),
        };
      });
    },
    [showToast]
  );

  const addRecipesToCookbook = useCallback(
    (cookbookId: string, recipeIds: string[]) => {
      setState((prev) => ({
        ...prev,
        cookbooks: prev.cookbooks.map((c) =>
          c.id === cookbookId
            ? { ...c, recipeIds: Array.from(new Set([...c.recipeIds, ...recipeIds])) }
            : c
        ),
      }));
      showToast('Ricette aggiunte al ricettario');
    },
    [showToast]
  );

  const toggleCookbookShared = useCallback((cookbookId: string) => {
    setState((prev) => ({
      ...prev,
      cookbooks: prev.cookbooks.map((c) =>
        c.id === cookbookId ? { ...c, sharedWithHousehold: !c.sharedWithHousehold } : c
      ),
    }));
  }, []);

  // --- MEAL PLAN ---
  const addMealPlanItem = useCallback(
    (item: Omit<MealPlanItem, 'id'>) => {
      const entry: MealPlanItem = { ...item, id: uid('mp') };
      setState((prev) => ({ ...prev, mealPlan: [...prev.mealPlan, entry] }));
      showToast('Aggiunto al piano pasti');
    },
    [showToast]
  );

  const moveMealPlanItem = useCallback(
    (itemId: string, newDate: string, newMealType: MealType) => {
      setState((prev) => ({
        ...prev,
        mealPlan: prev.mealPlan.map((m) =>
          m.id === itemId ? { ...m, date: newDate, mealType: newMealType } : m
        ),
      }));
      showToast('Pasto spostato');
    },
    [showToast]
  );

  const removeMealPlanItem = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      mealPlan: prev.mealPlan.filter((m) => m.id !== itemId),
    }));
  }, []);

  const clearWeekMealPlan = useCallback(
    (weekStartISO: string) => {
      const dates = new Set(Array.from({ length: 7 }, (_, i) => addDays(weekStartISO, i)));
      setState((prev) => ({
        ...prev,
        mealPlan: prev.mealPlan.filter((m) => !dates.has(m.date)),
      }));
      showToast('Piano pasti della settimana cancellato');
    },
    [showToast]
  );

  const autofillWeekMealPlan = useCallback(
    (weekStartISO: string) => {
      setState((prev) => {
        if (prev.recipes.length === 0) return prev;
        const byCat = {
          breakfast: prev.recipes.filter((r) => r.category === 'breakfast'),
          lunch: prev.recipes.filter((r) => r.category === 'lunch'),
          dinner: prev.recipes.filter((r) => r.category === 'dinner'),
        };
        const all = prev.recipes;
        const added: MealPlanItem[] = [];

        for (let i = 0; i < 7; i++) {
          const date = addDays(weekStartISO, i);
          const mealTypes: ('breakfast' | 'lunch' | 'dinner')[] = ['breakfast', 'lunch', 'dinner'];
          for (const mt of mealTypes) {
            const exists = prev.mealPlan.some((m) => m.date === date && m.mealType === mt);
            if (!exists) {
              const pool = byCat[mt].length > 0 ? byCat[mt] : all;
              const picked = pool[(i + mt.length) % pool.length];
              added.push({
                id: uid('mp'),
                date,
                mealType: mt,
                recipeId: picked.id,
                servings: picked.servings,
              });
            }
          }
        }

        showToast(
          added.length > 0
            ? `Settimana riempita con ${added.length} pasti`
            : 'La settimana è già completa!'
        );
        return { ...prev, mealPlan: [...prev.mealPlan, ...added] };
      });
    },
    [showToast]
  );

  const markMealsAddedToGroceries = useCallback((mealIds: string[]) => {
    const idSet = new Set(mealIds);
    setState((prev) => ({
      ...prev,
      mealPlan: prev.mealPlan.map((m) =>
        idSet.has(m.id) ? { ...m, addedToGroceries: true } : m
      ),
    }));
  }, []);

  // --- GROCERIES ---
  const addGroceryItemsFromText = useCallback(
    (rawText: string, forcedCategory?: GroceryCategoryKey) => {
      const lines = rawText
        .split(/[\n;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (lines.length === 0) return;

      const newItems: GroceryItem[] = lines.map((line) => {
        const parsed = parseIngredientLine(line);
        return {
          id: uid('gr'),
          name: parsed.name,
          amount: parsed.amount,
          unit: parsed.unit,
          note: parsed.note,
          category: forcedCategory || classifyGroceryCategory(parsed.name),
          checked: false,
          createdAt: new Date().toISOString(),
        };
      });

      setState((prev) => ({ ...prev, groceries: [...newItems, ...prev.groceries] }));
      showToast(
        newItems.length === 1
          ? 'Aggiunto 1 ingrediente alla lista della spesa'
          : `Aggiunti ${newItems.length} ingredienti alla lista della spesa`
      );
    },
    [showToast]
  );

  const addRecipeIngredientsToGroceries = useCallback(
    (recipe: Recipe, servingsMultiplier = 1, selectedIngredientIds?: Set<string>) => {
      const toAdd: GroceryItem[] = [];
      for (const sec of recipe.ingredientSections) {
        for (const ing of sec.ingredients) {
          if (selectedIngredientIds && !selectedIngredientIds.has(ing.id)) continue;
          const scaledAmount =
            ing.amount !== null ? Math.round(ing.amount * servingsMultiplier * 100) / 100 : null;
          toAdd.push({
            id: uid('gr'),
            name: ing.name,
            amount: scaledAmount,
            unit: ing.unit,
            note: ing.note,
            category: classifyGroceryCategory(ing.name),
            recipeId: recipe.id,
            recipeTitle: recipe.title,
            checked: false,
            createdAt: new Date().toISOString(),
          });
        }
      }
      if (toAdd.length === 0) return;
      setState((prev) => {
        const existingUnchecked = new Set(
          prev.groceries
            .filter((g) => !g.checked)
            .map((g) => `${g.name.toLowerCase()}__${g.recipeId || ''}`)
        );
        const filtered = toAdd.filter(
          (i) => !existingUnchecked.has(`${i.name.toLowerCase()}__${i.recipeId || ''}`)
        );
        const count = filtered.length;
        showToast(
          count === 0
            ? 'Gli ingredienti sono già nella tua lista'
            : count === 1
            ? 'Aggiunto 1 ingrediente alla lista della spesa'
            : `Aggiunti ${count} ingredienti alla lista della spesa`
        );
        return { ...prev, groceries: [...filtered, ...prev.groceries] };
      });
    },
    [showToast]
  );

  const addBulkGroceries = useCallback(
    (items: Omit<GroceryItem, 'id' | 'checked' | 'createdAt'>[]) => {
      if (items.length === 0) return;
      const now = new Date().toISOString();
      const created: GroceryItem[] = items.map((i) => ({
        ...i,
        id: uid('gr'),
        checked: false,
        createdAt: now,
      }));
      setState((prev) => ({ ...prev, groceries: [...created, ...prev.groceries] }));
      showToast(
        created.length === 1
          ? 'Aggiunto 1 ingrediente alla lista della spesa'
          : `Aggiunti ${created.length} ingredienti alla lista della spesa`
      );
    },
    [showToast]
  );

  const toggleGroceryChecked = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      groceries: prev.groceries.map((g) =>
        g.id === itemId
          ? {
              ...g,
              checked: !g.checked,
              checkedAt: !g.checked ? new Date().toISOString() : undefined,
            }
          : g
      ),
    }));
  }, []);

  const updateGroceryItem = useCallback((item: GroceryItem) => {
    setState((prev) => ({
      ...prev,
      groceries: prev.groceries.map((g) => (g.id === item.id ? item : g)),
    }));
  }, []);

  const deleteGroceryItem = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      groceries: prev.groceries.filter((g) => g.id !== itemId),
    }));
  }, []);

  const clearCheckedGroceries = useCallback(() => {
    setState((prev) => {
      const checked = prev.groceries.filter((g) => g.checked);
      if (checked.length === 0) return prev;
      const newRecent = [
        ...checked.map((i) => ({
          id: uid('rb'),
          name: i.name,
          unit: i.unit,
          category: i.category,
          boughtAt: new Date().toISOString(),
        })),
        ...prev.recentlyBought.filter(
          (r) => !checked.some((c) => c.name.toLowerCase() === r.name.toLowerCase())
        ),
      ].slice(0, 30);
      showToast('Gli articoli selezionati sono stati spostati in Acquistati di recente');
      return {
        ...prev,
        groceries: prev.groceries.filter((g) => !g.checked),
        recentlyBought: newRecent,
      };
    });
  }, [showToast]);

  const clearAllGroceries = useCallback(() => {
    setState((prev) => ({ ...prev, groceries: [] }));
    showToast('Lista della spesa svuotata');
  }, [showToast]);

  const reAddRecentlyBought = useCallback(
    (recentId: string) => {
      setState((prev) => {
        const found = prev.recentlyBought.find((r) => r.id === recentId);
        if (!found) return prev;
        const item: GroceryItem = {
          id: uid('gr'),
          name: found.name,
          amount: null,
          unit: found.unit,
          category: found.category,
          checked: false,
          createdAt: new Date().toISOString(),
        };
        showToast(`Aggiunto ${found.name} alla tua lista`);
        return {
          ...prev,
          groceries: [item, ...prev.groceries],
          recentlyBought: prev.recentlyBought.filter((r) => r.id !== recentId),
        };
      });
    },
    [showToast]
  );

  // --- HOUSEHOLD ---
  const createHousehold = useCallback(
    (name: string) => {
      const code = `RB-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
      const expires = new Date(Date.now() + 86400000 * 7).toLocaleDateString('it-IT');
      setState((prev) => ({
        ...prev,
        household: {
          id: uid('hh'),
          name: name.trim() || 'La nostra famiglia',
          inviteCode: code,
          inviteExpiresAt: expires,
          shareAllCookbooks: true,
          members: [
            {
              id: 'member_me',
              name: prev.onboarding.name || 'Tu',
              role: 'owner',
              isYou: true,
            },
          ],
        },
      }));
      showToast(`Nucleo familiare "${name || 'La nostra famiglia'}" creato!`);
    },
    [showToast]
  );

  const joinHouseholdByCode = useCallback(
    (code: string) => {
      const clean = code.trim().toUpperCase();
      if (clean.length < 4) {
        showToast('Inserisci un codice di invito valido', 'error');
        return false;
      }
      const expires = new Date(Date.now() + 86400000 * 7).toLocaleDateString('it-IT');
      setState((prev) => ({
        ...prev,
        household: {
          id: uid('hh'),
          name: 'Casa Famiglia',
          inviteCode: clean,
          inviteExpiresAt: expires,
          shareAllCookbooks: true,
          members: [
            { id: 'member_host', name: 'Barbara', role: 'owner', isYou: false },
            { id: 'member_me', name: prev.onboarding.name || 'Tu', role: 'member', isYou: true },
          ],
        },
      }));
      showToast('Ti sei unito a Casa Famiglia');
      return true;
    },
    [showToast]
  );

  const addSimulatedHouseholdMember = useCallback(
    (memberName: string) => {
      if (!memberName.trim()) return;
      setState((prev) => {
        if (!prev.household) return prev;
        return {
          ...prev,
          household: {
            ...prev.household,
            members: [
              ...prev.household.members,
              { id: uid('mem'), name: memberName.trim(), role: 'member', isYou: false },
            ],
          },
        };
      });
      showToast(`${memberName.trim()} aggiunto al nucleo familiare`);
    },
    [showToast]
  );

  const removeHouseholdMember = useCallback(
    (memberId: string) => {
      setState((prev) => {
        if (!prev.household) return prev;
        return {
          ...prev,
          household: {
            ...prev.household,
            members: prev.household.members.filter((m) => m.id !== memberId),
          },
        };
      });
      showToast('Membro rimosso');
    },
    [showToast]
  );

  const leaveHousehold = useCallback(() => {
    setState((prev) => {
      const name = prev.household?.name || 'la famiglia';
      showToast(`Hai lasciato ${name}`);
      return { ...prev, household: null };
    });
  }, [showToast]);

  const toggleShareAllCookbooks = useCallback(() => {
    setState((prev) => {
      if (!prev.household) return prev;
      const next = !prev.household.shareAllCookbooks;
      return {
        ...prev,
        household: { ...prev.household, shareAllCookbooks: next },
        cookbooks: prev.cookbooks.map((c) => ({ ...c, sharedWithHousehold: next })),
      };
    });
  }, []);

  // --- SUGGESTIONS ---
  const toggleVoteSuggestion = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      suggestions: prev.suggestions.map((s) =>
        s.id === id
          ? {
              ...s,
              votedByMe: !s.votedByMe,
              votes: s.votedByMe ? s.votes - 1 : s.votes + 1,
            }
          : s
      ),
    }));
  }, []);

  const addSuggestion = useCallback(
    (title: string, body: string, type: 'feature' | 'bug') => {
      setState((prev) => ({
        ...prev,
        suggestions: [
          {
            id: uid('sug'),
            title: title.trim(),
            body: body.trim() || undefined,
            type,
            status: 'under_review',
            votes: 1,
            votedByMe: true,
            createdAt: new Date().toISOString(),
          },
          ...prev.suggestions,
        ],
      }));
      showToast('Grazie! Suggerimento inviato');
    },
    [showToast]
  );

  // --- SEARCH & SETTINGS & BACKUP ---
  const addRecentSearch = useCallback((q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      recentSearches: [
        clean,
        ...prev.recentSearches.filter((s) => s.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 8),
    }));
  }, []);

  const removeRecentSearch = useCallback((q: string) => {
    setState((prev) => ({
      ...prev,
      recentSearches: prev.recentSearches.filter((s) => s !== q),
    }));
  }, []);

  const clearRecentSearches = useCallback(() => {
    setState((prev) => ({ ...prev, recentSearches: [] }));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const updateOnboarding = useCallback((patch: Partial<OnboardingProfile>) => {
    setState((prev) => ({
      ...prev,
      onboarding: { ...prev.onboarding, ...patch },
    }));
  }, []);

  const exportBackupJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `le-ricette-di-barbara-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON scaricato');
  }, [state, showToast]);

  const importBackupJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as AppState;
        if (!Array.isArray(parsed.recipes)) throw new Error('Formato non valido');
        setState(parsed);
        showToast('Backup ripristinato con successo!');
        return true;
      } catch {
        showToast('File di backup non valido', 'error');
        return false;
      }
    },
    [showToast]
  );

  const resetToSeedData = useCallback(() => {
    const fresh = createInitialState();
    setState(fresh);
    showToast('Dati iniziali ripristinati');
  }, [showToast]);

  return {
    state,
    toasts,
    showToast,
    dismissToast,
    runAutoArchive,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    toggleFavorite,
    rateRecipe,
    saveRecipeNotes,
    logCook,
    deleteCook,
    markViewed,
    updateRecipeNutrition,
    createCookbook,
    renameCookbook,
    deleteCookbook,
    toggleRecipeInCookbook,
    addRecipesToCookbook,
    toggleCookbookShared,
    addMealPlanItem,
    moveMealPlanItem,
    removeMealPlanItem,
    clearWeekMealPlan,
    autofillWeekMealPlan,
    markMealsAddedToGroceries,
    addGroceryItemsFromText,
    addRecipeIngredientsToGroceries,
    addBulkGroceries,
    toggleGroceryChecked,
    updateGroceryItem,
    deleteGroceryItem,
    clearCheckedGroceries,
    clearAllGroceries,
    reAddRecentlyBought,
    createHousehold,
    joinHouseholdByCode,
    addSimulatedHouseholdMember,
    removeHouseholdMember,
    leaveHousehold,
    toggleShareAllCookbooks,
    toggleVoteSuggestion,
    addSuggestion,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    updateSettings,
    updateOnboarding,
    exportBackupJson,
    importBackupJson,
    resetToSeedData,
  };
}

export type AppStore = ReturnType<typeof useAppStore>;

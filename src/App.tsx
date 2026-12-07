import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Home,
  Plus,
  Settings,
  ShoppingBasket,
  Sparkles,
  X,
} from 'lucide-react';
import { CookbooksView } from './components/CookbooksView';
import { GroceriesView } from './components/GroceriesView';
import { HomeView } from './components/HomeView';
import { HouseholdModal } from './components/HouseholdModal';
import { ImportRecipeModal } from './components/ImportRecipeModal';
import { MealPlanView } from './components/MealPlanView';
import { OnboardingModal } from './components/OnboardingModal';
import { RecipeDetailView } from './components/RecipeDetailView';
import { SettingsView } from './components/SettingsView';
import { useAppStore } from './store/useAppStore';
import { MainTab } from './types';

const NAV_ITEMS: { key: MainTab; label: string; icon: React.ElementType }[] = [
  { key: 'home', label: 'Home', icon: Home },
  { key: 'cookbooks', label: 'Ricettari', icon: BookOpen },
  { key: 'meal_plan', label: 'Piano dei pasti', icon: Calendar },
  { key: 'groceries', label: 'Spesa', icon: ShoppingBasket },
  { key: 'settings', label: 'Impostazioni', icon: Settings },
];

export default function App() {
  const store = useAppStore();
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [importModalMode, setImportModalMode] = useState<null | 'choose' | 'url' | 'image' | 'text'>(null);
  const [showHousehold, setShowHousehold] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const isDark = true;

  const activeRecipe = selectedRecipeId
    ? store.state.recipes.find((r) => r.id === selectedRecipeId) || null
    : null;

  const uncheckedGroceriesCount = store.state.groceries.filter((g) => !g.checked).length;

  const handleSelectTab = (tab: MainTab) => {
    setSelectedRecipeId(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--ink)]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex flex-col w-68 shrink-0 border-r border-[var(--border)] bg-[var(--surface)]/80 backdrop-blur-md sticky top-0 h-screen p-5 justify-between">
        <div className="space-y-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => handleSelectTab('home')}
            className="flex items-center gap-3 px-1 cursor-pointer group text-left"
          >
            <img
              src="./assets/images/app_icon.png"
              alt="Le ricette di Barbara"
              className="w-10 h-10 rounded-2xl shadow-sm group-hover:scale-105 transition-transform shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display text-xl leading-tight text-[var(--ink)]">
                Le ricette di Barbara
              </p>
              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                Riassunti da social &amp; cucina
              </p>
            </div>
          </button>

          {/* Primary Social Import CTA */}
          <button
            type="button"
            onClick={() => setImportModalMode('url')}
            className="w-full py-3 px-4 rounded-2xl bg-[var(--accent)] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 transition-opacity shadow-md cursor-pointer"
          >
            <Sparkles className="w-4 h-4" /> Riassumi da link social
          </button>

          {/* Navigation */}
          <nav className="space-y-1">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = !activeRecipe && activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectTab(key)}
                  className={`w-full px-3.5 py-2.5 rounded-2xl flex items-center justify-between text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-5 h-5" />
                    <span>{label}</span>
                  </span>
                  {key === 'groceries' && uncheckedGroceriesCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--accent)] text-white text-[11px] font-bold">
                      {uncheckedGroceriesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Summary */}
        <div className="p-3.5 rounded-2xl bg-[var(--surface-alt)]/80 border border-[var(--border)] text-xs space-y-1">
          <p className="font-semibold text-[var(--ink)]">Ciao, {store.state.onboarding.name}!</p>
          <p className="text-[var(--ink-muted)]">
            {store.state.recipes.length} ricette · {store.state.cookbooks.length} ricettari
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 pt-5 sm:pt-8 pb-28 lg:pb-12 max-w-6xl mx-auto w-full">
        {activeRecipe ? (
          <RecipeDetailView
            recipe={activeRecipe}
            store={store}
            isDark={isDark}
            onBack={() => setSelectedRecipeId(null)}
          />
        ) : activeTab === 'home' ? (
          <HomeView
            store={store}
            isDark={isDark}
            onSelectRecipe={(id) => {
              setSelectedRecipeId(id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenImport={(mode = 'url') => setImportModalMode(mode)}
            onNavigateTab={handleSelectTab}
            onOpenHousehold={() => setShowHousehold(true)}
          />
        ) : activeTab === 'cookbooks' ? (
          <CookbooksView
            store={store}
            isDark={isDark}
            onSelectRecipe={(id) => {
              setSelectedRecipeId(id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenImport={() => setImportModalMode('url')}
          />
        ) : activeTab === 'meal_plan' ? (
          <MealPlanView
            store={store}
            isDark={isDark}
            onSelectRecipe={(id) => {
              setSelectedRecipeId(id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : activeTab === 'groceries' ? (
          <GroceriesView store={store} />
        ) : (
          <SettingsView
            store={store}
            onOpenHousehold={() => setShowHousehold(true)}
            onOpenOnboarding={() => setShowOnboarding(true)}
          />
        )}
      </main>

      {/* Mobile Floating Liquid Glass Bottom Navigation */}
      <div className="no-print lg:hidden fixed bottom-4 left-3 right-3 z-40 flex items-center justify-center pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto max-w-md w-full">
          <nav className="glass-bar flex-1 rounded-full px-2 py-1.5 flex items-center justify-around">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = !activeRecipe && activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectTab(key)}
                  aria-label={label}
                  className={`relative flex flex-col items-center justify-center px-3 py-1.5 rounded-full transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-semibold mt-0.5 leading-none">
                    {key === 'meal_plan' ? 'Pasti' : label}
                  </span>
                  {key === 'groceries' && uncheckedGroceriesCount > 0 && (
                    <span className="absolute top-0.5 right-1.5 w-4 h-4 rounded-full bg-[var(--accent)] text-white text-[9px] font-bold flex items-center justify-center">
                      {uncheckedGroceriesCount > 9 ? '9+' : uncheckedGroceriesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setImportModalMode('url')}
            aria-label="Riassumi ricetta da link social"
            className="w-14 h-14 rounded-full bg-[var(--accent)] text-white shadow-xl flex items-center justify-center shrink-0 hover:scale-105 transition-transform cursor-pointer"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* Modals */}
      {importModalMode && (
        <ImportRecipeModal
          store={store}
          initialMode={importModalMode}
          onClose={() => setImportModalMode(null)}
          onRecipeCreated={(recipe) => {
            setImportModalMode(null);
            setSelectedRecipeId(recipe.id);
          }}
          onOpenExisting={(recipeId) => {
            setImportModalMode(null);
            setSelectedRecipeId(recipeId);
          }}
        />
      )}

      {showHousehold && (
        <HouseholdModal store={store} onClose={() => setShowHousehold(false)} />
      )}

      {showOnboarding && (
        <OnboardingModal store={store} onClose={() => setShowOnboarding(false)} />
      )}

      {/* Toast Stack */}
      <div className="no-print fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
        {store.toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto glass-bar rounded-2xl px-4 py-3 flex items-center gap-2.5 text-sm font-medium animate-fade-in"
          >
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                t.type === 'error' ? 'text-rose-500' : 'text-[var(--sage)]'
              }`}
            />
            <span className="flex-1 text-xs sm:text-sm text-[var(--ink)]">{t.text}</span>
            <button
              type="button"
              onClick={() => store.dismissToast(t.id)}
              className="p-1 rounded-full hover:bg-[var(--surface-alt)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

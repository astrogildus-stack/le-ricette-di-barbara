export type RecipeCategoryKey = 'breakfast' | 'lunch' | 'dinner' | 'desserts';

export type MeasurementSystem = 'metric' | 'us';

export type ThemeMode = 'light' | 'dark' | 'system';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type GroceryCategoryKey =
  | 'produce'
  | 'meat'
  | 'dairy'
  | 'bakery'
  | 'pantry'
  | 'spices'
  | 'condiments'
  | 'baking'
  | 'frozen'
  | 'deli'
  | 'beverages'
  | 'alcohol'
  | 'snacks'
  | 'health_foods'
  | 'international'
  | 'household'
  | 'other';

export type GroceryAutoArchive =
  | 'never'
  | 'right_away'
  | 'one_hour'
  | 'next_day'
  | 'one_week';

export type GroceryGroupMode = 'category' | 'recipe';

export type MainTab = 'home' | 'cookbooks' | 'meal_plan' | 'groceries' | 'settings';

export interface RecipeIngredient {
  id: string;
  name: string;
  amount: number | null;
  unit: string;
  note?: string;
}

export interface IngredientSection {
  id: string;
  title?: string;
  ingredients: RecipeIngredient[];
}

export interface RecipeStep {
  id: string;
  text: string;
  timerMinutes?: number;
}

export interface InstructionSection {
  id: string;
  title?: string;
  steps: RecipeStep[];
}

export interface IngredientNutritionItem {
  ingredientName: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  edited?: boolean;
}

export interface RecipeNutrition {
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  editedByUser?: boolean;
  perIngredient: IngredientNutritionItem[];
}

export interface CookLogEntry {
  id: string;
  cookedAt: string; // ISO
  note?: string;
}

export interface Recipe {
  id: string;
  title: string;
  description?: string;
  image?: string;
  category: RecipeCategoryKey;
  prepMinutes: number;
  cookMinutes: number;
  totalMinutes: number;
  servings: number;
  sourceUrl?: string;
  sourceName?: string;
  language?: string; // e.g. 'it', 'en', 'fr'
  isImported?: boolean;
  isFavorite?: boolean;
  rating?: number; // 0-5
  notes?: string;
  cookHistory: CookLogEntry[];
  ingredientSections: IngredientSection[];
  instructionSections: InstructionSection[];
  nutrition?: RecipeNutrition;
  createdAt: string;
  lastViewedAt?: string;
}

export interface Cookbook {
  id: string;
  title: string;
  recipeIds: string[];
  createdAt: string;
  sharedWithHousehold?: boolean;
  sharedBy?: string;
}

export interface MealPlanItem {
  id: string;
  date: string; // YYYY-MM-DD
  mealType: MealType;
  recipeId?: string;
  customText?: string;
  servings?: number;
  addedToGroceries?: boolean;
}

export interface GroceryItem {
  id: string;
  name: string;
  amount: number | null;
  unit: string;
  note?: string;
  category: GroceryCategoryKey;
  recipeId?: string;
  recipeTitle?: string;
  checked: boolean;
  checkedAt?: string;
  createdAt: string;
}

export interface RecentlyBoughtItem {
  id: string;
  name: string;
  unit: string;
  category: GroceryCategoryKey;
  boughtAt: string;
}

export interface HouseholdMember {
  id: string;
  name: string;
  role: 'owner' | 'member';
  isYou?: boolean;
}

export interface Household {
  id: string;
  name: string;
  inviteCode: string;
  inviteExpiresAt: string;
  members: HouseholdMember[];
  shareAllCookbooks: boolean;
}

export interface FeatureSuggestion {
  id: string;
  title: string;
  body?: string;
  type: 'feature' | 'bug';
  status: 'open' | 'under_review' | 'completed';
  votes: number;
  votedByMe: boolean;
  createdAt: string;
}

export interface OnboardingProfile {
  completed: boolean;
  name: string;
  experience?: 'beginner' | 'casual' | 'home_enthusiast' | 'professional';
  goal?: 'discover_new' | 'eat_healthier' | 'import_organize' | 'plan_meals' | 'save_money' | 'not_sure';
  timesPerWeek?: 'one_two' | 'three_four' | 'five_six' | 'everyday';
}

export interface AiConfig {
  provider: 'local' | 'gemini' | 'openai';
  apiKey: string;
  model: string;
}

export interface AppSettings {
  theme: ThemeMode;
  measurementSystem: MeasurementSystem;
  weekStartsOn: number; // 0=Dom, 1=Lun, ..., 6=Sab
  groceryAutoArchive: GroceryAutoArchive;
  groceryGroupMode: GroceryGroupMode;
  marketingEmails: boolean;
  knownLanguages: string[];
  hideHouseholdCard: boolean;
  aiConfig: AiConfig;
}

export interface AppState {
  recipes: Recipe[];
  cookbooks: Cookbook[];
  mealPlan: MealPlanItem[];
  groceries: GroceryItem[];
  recentlyBought: RecentlyBoughtItem[];
  recentSearches: string[];
  household: Household | null;
  suggestions: FeatureSuggestion[];
  onboarding: OnboardingProfile;
  settings: AppSettings;
}

export interface AiTweakChange {
  type: 'ingredient_replace' | 'ingredient_add' | 'ingredient_remove' | 'step_update' | 'step_add';
  summary: string;
  sectionIndex: number;
  itemIndex?: number;
  newIngredient?: RecipeIngredient;
  newStepText?: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  changes?: AiTweakChange[];
  applied?: boolean;
  undone?: boolean;
  recipeSnapshotBefore?: Recipe;
}

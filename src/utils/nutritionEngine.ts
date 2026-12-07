import { IngredientNutritionItem, Recipe, RecipeNutrition } from '../types';

// Per 100g values: [kcal, carbs, protein, fat]
const NUTRITION_DB: Record<string, [number, number, number, number]> = {
  farina: [364, 76, 10, 1],
  zucchero: [387, 100, 0, 0],
  'zucchero di canna': [380, 98, 0, 0],
  burro: [717, 0.1, 0.9, 81],
  olio: [884, 0, 0, 100],
  'olio extravergine': [884, 0, 0, 100],
  uovo: [143, 0.7, 12.6, 9.5],
  uova: [143, 0.7, 12.6, 9.5],
  latte: [61, 4.8, 3.2, 3.3],
  'latte di cocco': [230, 5.5, 2.3, 24],
  panna: [340, 2.8, 2.1, 36],
  cioccolato: [546, 61, 4.9, 31],
  'gocce di cioccolato': [520, 62, 5, 29],
  cacao: [228, 58, 20, 14],
  banana: [89, 23, 1.1, 0.3],
  banane: [89, 23, 1.1, 0.3],
  noci: [654, 14, 15, 65],
  mandorle: [579, 22, 21, 50],
  miele: [304, 82, 0.3, 0],
  'sciroppo d\'acero': [260, 67, 0, 0.1],
  mozzarella: [280, 3.1, 22, 17],
  parmigiano: [431, 4.1, 38, 29],
  feta: [264, 4.1, 14, 21],
  cheddar: [403, 1.3, 25, 33],
  formaggio: [350, 2, 22, 28],
  ricotta: [174, 3, 11, 13],
  pomodoro: [18, 3.9, 0.9, 0.2],
  pomodori: [18, 3.9, 0.9, 0.2],
  pomodorini: [22, 4.5, 1, 0.2],
  passata: [32, 6, 1.5, 0.2],
  cipolla: [40, 9.3, 1.1, 0.1],
  aglio: [149, 33, 6.4, 0.5],
  carota: [41, 10, 0.9, 0.2],
  carote: [41, 10, 0.9, 0.2],
  sedano: [16, 3, 0.7, 0.2],
  zucca: [26, 6.5, 1, 0.1],
  patate: [77, 17, 2, 0.1],
  zucchine: [17, 3.1, 1.2, 0.3],
  peperoni: [31, 6, 1, 0.3],
  funghi: [22, 3.3, 3.1, 0.3],
  spinaci: [23, 3.6, 2.9, 0.4],
  insalata: [15, 2.9, 1.4, 0.2],
  lattuga: [15, 2.9, 1.4, 0.2],
  pasta: [371, 75, 13, 1.5],
  noodle: [350, 72, 11, 1.8],
  riso: [365, 80, 7.1, 0.7],
  pane: [265, 49, 9, 3.2],
  panino: [290, 51, 9, 5.5],
  brioche: [346, 51, 9, 12],
  manzo: [250, 0, 26, 15],
  macinato: [250, 0, 26, 15],
  pollo: [165, 0, 31, 3.6],
  maiale: [242, 0, 27, 14],
  wurstel: [290, 2.5, 12, 26],
  würstel: [290, 2.5, 12, 26],
  salsiccia: [301, 1.5, 16, 26],
  pancetta: [458, 0, 14, 45],
  salmone: [208, 0, 20, 13],
  tonno: [132, 0, 28, 1.3],
  lenticchie: [352, 60, 25, 1.1],
  fagioli: [127, 22.8, 8.7, 0.5],
  ceci: [164, 27.4, 8.9, 2.6],
  tofu: [76, 1.9, 8, 4.8],
  olive: [115, 6, 0.8, 11],
  maionese: [680, 0.6, 1, 75],
  ketchup: [112, 27, 1.3, 0.1],
  senape: [66, 5.8, 4.4, 3.3],
  brodo: [12, 1, 1, 0.3],
  lievito: [105, 18, 8, 1],
  sale: [0, 0, 0, 0],
  acqua: [0, 0, 0, 0],
  basilico: [23, 2.7, 3.2, 0.6],
  prezzemolo: [36, 6.3, 3, 0.8],
  coriandolo: [23, 3.7, 2.1, 0.5],
  pepe: [251, 64, 10, 3.3],
  cannella: [247, 81, 4, 1.2],
  curry: [325, 58, 14, 14],
  vaniglia: [288, 13, 0.1, 0.1],
  bicarbonato: [0, 0, 0, 0],
};

function estimateGrams(amount: number | null, unit: string, name: string): number {
  const qty = amount ?? 1;
  const u = unit.toLowerCase().trim();
  const n = name.toLowerCase();

  if (u === 'g' || u === 'gr' || u === 'grammi' || u === 'grammo') return qty;
  if (u === 'kg') return qty * 1000;
  if (u === 'ml') return qty;
  if (u === 'l' || u === 'lt' || u === 'litri' || u === 'litro') return qty * 1000;
  if (u === 'cl') return qty * 10;
  if (u === 'dl') return qty * 100;
  if (u === 'cucchiai' || u === 'cucchiaio' || u === 'tbsp') return qty * 15;
  if (u === 'cucchiaini' || u === 'cucchiaino' || u === 'tsp') return qty * 5;
  if (u === 'tazze' || u === 'tazza' || u === 'cup' || u === 'cups') return qty * 200;
  if (u === 'oz') return qty * 28.35;
  if (u === 'lb' || u === 'lbs') return qty * 453.6;
  if (u === 'pizzichi' || u === 'pizzico' || u === 'q.b.' || u === 'qb') return 2;
  if (u === 'spicchi' || u === 'spicchio') return qty * 4;
  if (u === 'fette' || u === 'fetta') return qty * 25;
  if (u === 'bustine' || u === 'bustina') return qty * 16;
  if (u === 'foglie' || u === 'foglia' || u === 'rametti' || u === 'rametto') return qty * 2;
  if (u === 'manciata' || u === 'manciate') return qty * 30;

  // Unitless pieces
  if (n.includes('uov')) return qty * 55;
  if (n.includes('banan')) return qty * 115;
  if (n.includes('cipoll')) return qty * 110;
  if (n.includes('carot')) return qty * 70;
  if (n.includes('pomodorin')) return qty * 18;
  if (n.includes('pomodor')) return qty * 120;
  if (n.includes('panin') || n.includes('brioche')) return qty * 75;
  if (n.includes('wurstel') || n.includes('würstel')) return qty * 60;
  if (n.includes('limon') || n.includes('lime')) return qty * 50;
  if (n.includes('patat')) return qty * 150;
  if (n.includes('zucchin')) return qty * 180;

  return qty * 50;
}

export function calculateRecipeNutrition(recipe: Recipe): RecipeNutrition {
  const servings = Math.max(1, recipe.servings || 1);
  const perIngredient: IngredientNutritionItem[] = [];

  for (const section of recipe.ingredientSections) {
    for (const ing of section.ingredients) {
      const lower = ing.name.toLowerCase();
      let matched: [number, number, number, number] = [90, 12, 3, 3]; // modest default
      let bestLen = 0;

      for (const [key, vals] of Object.entries(NUTRITION_DB)) {
        if (lower.includes(key) && key.length > bestLen) {
          matched = vals;
          bestLen = key.length;
        }
      }

      const gramsTotal = estimateGrams(ing.amount, ing.unit, ing.name);
      const gramsPerServing = gramsTotal / servings;
      const factor = gramsPerServing / 100;

      perIngredient.push({
        ingredientName: ing.name,
        calories: Math.round(matched[0] * factor),
        carbs: Math.round(matched[1] * factor * 10) / 10,
        protein: Math.round(matched[2] * factor * 10) / 10,
        fat: Math.round(matched[3] * factor * 10) / 10,
      });
    }
  }

  return sumNutrition(perIngredient, false);
}

export function sumNutrition(
  perIngredient: IngredientNutritionItem[],
  editedByUser = false
): RecipeNutrition {
  const calories = Math.round(perIngredient.reduce((s, i) => s + i.calories, 0));
  const carbs = Math.round(perIngredient.reduce((s, i) => s + i.carbs, 0));
  const protein = Math.round(perIngredient.reduce((s, i) => s + i.protein, 0));
  const fat = Math.round(perIngredient.reduce((s, i) => s + i.fat, 0));
  return {
    calories,
    carbs,
    protein,
    fat,
    editedByUser,
    perIngredient,
  };
}

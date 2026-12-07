import { GroceryCategoryKey, MeasurementSystem, Recipe, RecipeIngredient } from '../types';
import { GROCERY_CATEGORIES, PANTRY_STAPLES } from './constants';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function classifyGroceryCategory(name: string): GroceryCategoryKey {
  const lower = name.toLowerCase().trim();
  for (const cat of GROCERY_CATEGORIES) {
    if (cat.key === 'other') continue;
    for (const kw of cat.keywords) {
      if (lower.includes(kw)) {
        return cat.key;
      }
    }
  }
  return 'other';
}

export function isPantryStaple(name: string): boolean {
  const lower = name.toLowerCase().trim();
  return PANTRY_STAPLES.some((s) => lower === s || lower.startsWith(s + ' ') || lower.endsWith(' ' + s));
}

export function formatAmount(val: number | null): string {
  if (val === null || Number.isNaN(val)) return '';
  if (val === 0) return '0';

  const whole = Math.floor(val);
  const frac = val - whole;

  const fractions: [number, string][] = [
    [0.125, '⅛'],
    [0.25, '¼'],
    [0.333, '⅓'],
    [0.5, '½'],
    [0.666, '⅔'],
    [0.75, '¾'],
  ];

  for (const [f, sym] of fractions) {
    if (Math.abs(frac - f) < 0.04) {
      return whole > 0 ? `${whole}${sym}` : sym;
    }
  }

  if (Math.abs(frac) < 0.02) return String(whole);
  if (Math.abs(1 - frac) < 0.02) return String(whole + 1);

  const rounded = val >= 10 ? Math.round(val) : Math.round(val * 10) / 10;
  return String(rounded).replace('.', ',');
}

function roundCulinaryMetric(val: number): number {
  if (val >= 100) return Math.round(val / 5) * 5;
  if (val >= 20) return Math.round(val);
  if (val >= 5) return Math.round(val * 2) / 2;
  return Math.round(val * 10) / 10;
}

// Estimate realistic grams or ml per 1 US cup based on the ingredient name
function cupToMetric(cups: number, ingredientName: string): { amount: number; unit: string } {
  const n = ingredientName.toLowerCase();

  // Liquids -> ml
  if (
    /\b(water|acqua|milk|latte|cream|panna|oil|olio|broth|stock|brodo|wine|vino|vinegar|aceto|juice|succo|sauce|salsa|passata|coffee|caffè|buttermilk|yogurt|beer|birra|coconut milk|latte di cocco)\b/i.test(
      n
    )
  ) {
    const ml = roundCulinaryMetric(cups * 240);
    if (ml >= 1000) return { amount: Math.round((ml / 1000) * 100) / 100, unit: 'l' };
    return { amount: ml, unit: 'ml' };
  }

  let gramsPerCup = 150;
  if (/\b(powdered sugar|icing sugar|confectioners|zucchero a velo)\b/i.test(n)) gramsPerCup = 120;
  else if (/\b(brown sugar|zucchero di canna|sugar|zucchero)\b/i.test(n)) gramsPerCup = 200;
  else if (/\b(flour|farina|cornstarch|amido|maizena)\b/i.test(n)) gramsPerCup = 125;
  else if (/\b(butter|burro|margarine|margarina)\b/i.test(n)) gramsPerCup = 225;
  else if (/\b(oats|avena|breadcrumbs|pangrattato|coconut|cocco)\b/i.test(n)) gramsPerCup = 90;
  else if (/\b(cocoa|cacao)\b/i.test(n)) gramsPerCup = 85;
  else if (/\b(rice|riso|lentils|lenticchie|quinoa|beans|fagioli|chickpeas|ceci)\b/i.test(n)) gramsPerCup = 190;
  else if (/\b(cheese|parmesan|parmigiano|cheddar|mozzarella|feta|formaggio|pecorino)\b/i.test(n)) gramsPerCup = 100;
  else if (/\b(chocolate|cioccolato)\b/i.test(n)) gramsPerCup = 170;
  else if (/\b(walnuts|almonds|nuts|pecans|hazelnuts|noci|mandorle|nocciole|pinoli)\b/i.test(n)) gramsPerCup = 120;
  else if (/\b(honey|miele|syrup|sciroppo|molasses)\b/i.test(n)) gramsPerCup = 340;
  else if (/\b(spinach|spinaci|parsley|prezzemolo|basil|basilico|cilantro|coriandolo|lettuce|lattuga)\b/i.test(n)) gramsPerCup = 30;
  else if (/\b(berries|blueberries|strawberries|raspberries|fragole|mirtilli|pomodorini|tomatoes)\b/i.test(n)) gramsPerCup = 150;

  const g = roundCulinaryMetric(cups * gramsPerCup);
  if (g >= 1000) return { amount: Math.round((g / 1000) * 100) / 100, unit: 'kg' };
  return { amount: g, unit: 'g' };
}

export function normalizeIngredientToMetric(
  amount: number | null,
  unit: string,
  ingredientName = ''
): { amount: number | null; unit: string } {
  const u = (unit || '').toLowerCase().trim().replace(/\.$/, '');
  if (!u) return { amount, unit: '' };

  // Normalize Italian/English metric abbreviations first
  if (u === 'gr' || u === 'grammi' || u === 'grammo' || u === 'grams' || u === 'gram') {
    return { amount, unit: 'g' };
  }
  if (u === 'lt' || u === 'litri' || u === 'litro' || u === 'liters' || u === 'liter') {
    return { amount, unit: 'l' };
  }
  if (u === 'milliliters' || u === 'milliliter' || u === 'millilitri') {
    return { amount, unit: 'ml' };
  }

  if (amount === null) {
    if (/^(tbsp|tablespoons?|tbs)$/.test(u)) return { amount: null, unit: 'cucchiai' };
    if (/^(tsp|teaspoons?)$/.test(u)) return { amount: null, unit: 'cucchiaini' };
    if (/^(pinch|pinches)$/.test(u)) return { amount: null, unit: 'pizzico' };
    if (/^(cloves?)$/.test(u)) return { amount: null, unit: 'spicchi' };
    if (/^(slices?)$/.test(u)) return { amount: null, unit: 'fette' };
    if (/^(cans?)$/.test(u)) return { amount: null, unit: 'lattina' };
    return { amount: null, unit };
  }

  // US & Imperial -> Metric conversions
  if (/^(cup|cups|c|tazza|tazze)$/.test(u)) {
    return cupToMetric(amount, ingredientName);
  }
  if (/^(oz|ounce|ounces)$/.test(u)) {
    const g = roundCulinaryMetric(amount * 28.35);
    return g >= 1000 ? { amount: Math.round((g / 1000) * 100) / 100, unit: 'kg' } : { amount: g, unit: 'g' };
  }
  if (/^(lb|lbs|pound|pounds)$/.test(u)) {
    const g = roundCulinaryMetric(amount * 453.59);
    return g >= 1000 ? { amount: Math.round((g / 1000) * 100) / 100, unit: 'kg' } : { amount: g, unit: 'g' };
  }
  if (/^(fl\s*oz|fluid\s*ounces?)$/.test(u)) {
    return { amount: roundCulinaryMetric(amount * 29.57), unit: 'ml' };
  }
  if (/^(stick|sticks)$/.test(u)) {
    return { amount: Math.round(amount * 113), unit: 'g' };
  }
  if (/^(pt|pint|pints)$/.test(u)) {
    return { amount: roundCulinaryMetric(amount * 473), unit: 'ml' };
  }
  if (/^(qt|quart|quarts)$/.test(u)) {
    const ml = roundCulinaryMetric(amount * 946);
    return ml >= 1000 ? { amount: Math.round((ml / 1000) * 100) / 100, unit: 'l' } : { amount: ml, unit: 'ml' };
  }
  if (/^(gal|gallon|gallons)$/.test(u)) {
    return { amount: Math.round(amount * 3.785 * 10) / 10, unit: 'l' };
  }
  if (/^(tbsp|tablespoons?|tbs)$/.test(u)) {
    return { amount, unit: amount === 1 ? 'cucchiaio' : 'cucchiai' };
  }
  if (/^(tsp|teaspoons?)$/.test(u)) {
    return { amount, unit: amount === 1 ? 'cucchiaino' : 'cucchiaini' };
  }
  if (/^(cloves?)$/.test(u)) {
    return { amount, unit: amount === 1 ? 'spicchio' : 'spicchi' };
  }
  if (/^(slices?)$/.test(u)) {
    return { amount, unit: amount === 1 ? 'fetta' : 'fette' };
  }
  if (/^(pinch|pinches)$/.test(u)) {
    return { amount, unit: amount === 1 ? 'pizzico' : 'pizzichi' };
  }
  if (/^(cans?)$/.test(u)) {
    return { amount, unit: amount === 1 ? 'lattina' : 'lattine' };
  }
  if (/^(bunch|bunches)$/.test(u)) {
    return { amount, unit: amount === 1 ? 'mazzetto' : 'mazzetti' };
  }
  if (/^(sprigs?)$/.test(u)) {
    return { amount, unit: amount === 1 ? 'rametto' : 'rametti' };
  }
  if (/^(leaves?)$/.test(u)) {
    return { amount, unit: amount === 1 ? 'foglia' : 'foglie' };
  }
  if (/^(packages?|pkgs?|packs?)$/.test(u)) {
    return { amount, unit: amount === 1 ? 'confezione' : 'confezioni' };
  }

  return { amount, unit };
}

// Always returns metric measurements (metric-only app policy)
export function convertIngredientForSystem(
  amount: number | null,
  unit: string,
  _system?: MeasurementSystem,
  ingredientName = ''
): { amount: number | null; unit: string } {
  return normalizeIngredientToMetric(amount, unit, ingredientName);
}

// Converts Fahrenheit, inches, and inline US units inside instructions/descriptions to metric
export function convertTextMeasurementsToMetric(text: string): string {
  if (!text) return text;
  let out = text;

  // 1. Fahrenheit temperatures: 350°F, 350 ° F, 350 degrees F, 350 degrees Fahrenheit, 350F
  out = out.replace(
    /(\d{3})\s*(?:°\s*F\b|degrees?\s*F(?:ahrenheit)?\b|F\b)/gi,
    (_, fStr) => {
      const f = Number(fStr);
      if (f < 100 || f > 600) return `${fStr}°F`;
      const c = Math.round(((f - 32) * 5) / 9 / 5) * 5;
      return `${c}°C`;
    }
  );

  // 2. Pan dimensions like 8x8-inch / 9x13 inch
  out = out.replace(
    /(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*[-\s]?(?:inch(?:es)?|in\b)/gi,
    (_, a, b) => {
      const cmA = Math.round(parseFloat(a.replace(',', '.')) * 2.54);
      const cmB = Math.round(parseFloat(b.replace(',', '.')) * 2.54);
      return `${cmA}×${cmB} cm`;
    }
  );

  // 3. Single inches like 9-inch / 2 inches / 1/2 inch
  out = out.replace(/(\d+(?:[.,]\d+)?)\s*[-\s]?(?:inch(?:es)?)\b/gi, (_, val) => {
    const cm = Math.round(parseFloat(val.replace(',', '.')) * 2.54 * 10) / 10;
    const pretty = cm >= 5 ? String(Math.round(cm)) : String(cm).replace('.', ',');
    return `${pretty} cm`;
  });

  // 4. Inline oz / lbs / cups / sticks / tbsp / tsp inside prose steps
  out = out.replace(/\b(\d+(?:[.,]\d+)?)\s*(?:oz|ounces?)\b/gi, (_, val) => {
    const g = roundCulinaryMetric(parseFloat(val.replace(',', '.')) * 28.35);
    return `${g} g`;
  });
  out = out.replace(/\b(\d+(?:[.,]\d+)?)\s*(?:lbs?|pounds?)\b/gi, (_, val) => {
    const g = roundCulinaryMetric(parseFloat(val.replace(',', '.')) * 453.59);
    return `${g} g`;
  });
  out = out.replace(/\b(\d+(?:[.,]\d+)?)\s*fl\s*oz\b/gi, (_, val) => {
    const ml = roundCulinaryMetric(parseFloat(val.replace(',', '.')) * 29.57);
    return `${ml} ml`;
  });
  out = out.replace(/\b(\d+(?:[.,]\d+)?)\s*sticks?\b/gi, (_, val) => {
    const g = Math.round(parseFloat(val.replace(',', '.')) * 113);
    return `${g} g`;
  });
  out = out.replace(/\b(\d+(?:[.,]\d+)?)\s*(?:tbsp|tablespoons?)\b/gi, (_, val) => {
    const n = parseFloat(val.replace(',', '.'));
    return `${val} ${n === 1 ? 'cucchiaio' : 'cucchiai'}`;
  });
  out = out.replace(/\b(\d+(?:[.,]\d+)?)\s*(?:tsp|teaspoons?)\b/gi, (_, val) => {
    const n = parseFloat(val.replace(',', '.'));
    return `${val} ${n === 1 ? 'cucchiaino' : 'cucchiaini'}`;
  });
  out = out.replace(/\b(\d+(?:[.,]\d+)?)\s*cups?\b/gi, (_, val) => {
    const ml = roundCulinaryMetric(parseFloat(val.replace(',', '.')) * 240);
    return `${ml} ml`;
  });

  return out;
}

export function convertTemperaturesInText(text: string, _system?: MeasurementSystem): string {
  return convertTextMeasurementsToMetric(text);
}

export function normalizeRecipeToMetric<T extends Pick<Recipe, 'description' | 'ingredientSections' | 'instructionSections'>>(
  recipe: T
): T {
  return {
    ...recipe,
    description: recipe.description
      ? convertTextMeasurementsToMetric(recipe.description)
      : recipe.description,
    ingredientSections: recipe.ingredientSections.map((sec) => ({
      ...sec,
      ingredients: sec.ingredients.map((ing) => {
        const conv = normalizeIngredientToMetric(ing.amount, ing.unit, ing.name);
        return {
          ...ing,
          amount: conv.amount,
          unit: conv.unit,
          note: ing.note ? convertTextMeasurementsToMetric(ing.note) : ing.note,
        };
      }),
    })),
    instructionSections: recipe.instructionSections.map((sec) => ({
      ...sec,
      steps: sec.steps.map((st) => ({
        ...st,
        text: convertTextMeasurementsToMetric(st.text),
      })),
    })),
  };
}

const KNOWN_UNITS = [
  'kg', 'g', 'gr', 'grammi', 'grammo', 'grams', 'gram', 'mg', 'l', 'lt', 'litro', 'litri', 'liter', 'liters',
  'ml', 'cl', 'dl', 'milliliters', 'milliliter',
  'cucchiai', 'cucchiaio', 'cucchiaini', 'cucchiaino', 'pizzichi', 'pizzico', 'pinch', 'pinches',
  'spicchi', 'spicchio', 'clove', 'cloves', 'fette', 'fetta', 'slice', 'slices',
  'foglie', 'foglia', 'leaf', 'leaves', 'rametti', 'rametto', 'sprig', 'sprigs',
  'manciata', 'manciate', 'mazzetto', 'mazzetti', 'bunch', 'bunches',
  'tazze', 'tazza', 'bicchieri', 'bicchiere', 'vasetti', 'vasetto', 'barattoli', 'barattolo',
  'scatole', 'scatola', 'lattina', 'lattine', 'can', 'cans',
  'confezioni', 'confezione', 'package', 'packages', 'pack', 'packs', 'pkg',
  'busta', 'buste', 'bustina', 'bustine', 'pezzi', 'pezzo', 'pz', 'q.b.', 'qb',
  'cups', 'cup', 'tbsp', 'tbs', 'tablespoon', 'tablespoons', 'tsp', 'teaspoon', 'teaspoons',
  'oz', 'ounce', 'ounces', 'lb', 'lbs', 'pound', 'pounds', 'stick', 'sticks',
  'pint', 'pints', 'pt', 'quart', 'quarts', 'qt', 'gallon', 'gallons', 'gal',
];

const UNICODE_FRACS: Record<string, number> = {
  '½': 0.5,
  '¼': 0.25,
  '¾': 0.75,
  '⅓': 0.333,
  '⅔': 0.667,
  '⅛': 0.125,
};

export function parseIngredientLine(rawLine: string): Omit<RecipeIngredient, 'id'> {
  let line = rawLine.trim().replace(/^[-•*]\s*/, '');
  let note: string | undefined;

  const parenMatch = line.match(/\(([^)]+)\)\s*$/);
  if (parenMatch) {
    note = parenMatch[1].trim();
    line = line.slice(0, parenMatch.index).trim();
  } else if (line.includes(',')) {
    const idx = line.indexOf(',');
    note = line.slice(idx + 1).trim();
    line = line.slice(0, idx).trim();
  }

  let amount: number | null = null;
  const amountRegex = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+[.,]\d+|\d+|[½¼¾⅓⅔⅛]|\d+[½¼¾⅓⅔⅛])\s*/;
  const m = line.match(amountRegex);
  if (m) {
    const rawNum = m[1].trim();
    if (rawNum in UNICODE_FRACS) {
      amount = UNICODE_FRACS[rawNum];
    } else if (/^\d+[½¼¾⅓⅔⅛]$/.test(rawNum)) {
      const whole = parseInt(rawNum.slice(0, -1), 10);
      const sym = rawNum.slice(-1);
      amount = whole + (UNICODE_FRACS[sym] ?? 0);
    } else if (rawNum.includes(' ') && rawNum.includes('/')) {
      const [w, frac] = rawNum.split(/\s+/);
      const [num, den] = frac.split('/').map(Number);
      amount = Number(w) + (den ? num / den : 0);
    } else if (rawNum.includes('/')) {
      const [num, den] = rawNum.split('/').map(Number);
      amount = den ? num / den : null;
    } else {
      amount = parseFloat(rawNum.replace(',', '.'));
    }
    line = line.slice(m[0].length).trim();
  }

  // Handle two-word unit "fl oz" / "fluid ounces"
  let unit = '';
  const flOzMatch = line.match(/^(fl\.?\s*oz\.?|fluid\s+ounces?)\s+/i);
  if (flOzMatch) {
    unit = 'fl oz';
    line = line.slice(flOzMatch[0].length).trim();
  } else {
    const words = line.split(/\s+/);
    if (words.length >= 2) {
      const firstLower = words[0].toLowerCase().replace(/\.$/, '');
      const matched = KNOWN_UNITS.find((u) => u.replace(/\.$/, '') === firstLower);
      if (matched) {
        unit = words[0];
        line = words.slice(1).join(' ');
      }
    }
  }

  // Remove leading "di " / "d'" / "of "
  line = line.replace(/^(di\s+|d['’]|of\s+)/i, '').trim();

  if (/\bq\.?b\.?$/i.test(line)) {
    line = line.replace(/\bq\.?b\.?$/i, '').trim();
    if (!unit) unit = 'q.b.';
  }

  const name = line || rawLine.trim() || 'Ingrediente senza nome';
  // Immediately normalize every parsed ingredient into metric units!
  const metric = normalizeIngredientToMetric(amount, unit, name);

  return {
    name,
    amount: metric.amount,
    unit: metric.unit,
    note: note ? convertTextMeasurementsToMetric(note) : undefined,
  };
}

export function formatDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return '0 min';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

export function formatISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return formatISODate(d);
}

export function getTodayISO(): string {
  return formatISODate(new Date());
}

export function getWeekStartISO(referenceDate: Date, weekStartsOn: number): string {
  const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const day = d.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  d.setDate(d.getDate() - diff);
  return formatISODate(d);
}

export function formatRelativeDateIT(isoDate: string): string {
  const today = getTodayISO();
  if (isoDate === today) return 'Oggi';
  if (isoDate === addDays(today, 1)) return 'Domani';
  if (isoDate === addDays(today, -1)) return 'Ieri';
  const d = parseISODate(isoDate);
  return d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
}

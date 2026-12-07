import {
  GroceryAutoArchive,
  GroceryCategoryKey,
  MealType,
  RecipeCategoryKey,
} from '../types';

export const RECIPE_CATEGORIES: {
  key: RecipeCategoryKey;
  title: string;
  description: string;
  image: string;
  accentBg: string;
}[] = [
  {
    key: 'breakfast',
    title: 'Colazione',
    description: 'Inizia bene la giornata con le nostre ricette nutrienti per la colazione',
    image: './assets/images/banana.jpg',
    accentBg: 'from-amber-500/20 to-orange-500/10',
  },
  {
    key: 'lunch',
    title: 'Pranzo',
    description: 'Idee per pranzi veloci e soddisfacenti per il tuo pasto di mezzogiorno',
    image: './assets/images/bowl.webp',
    accentBg: 'from-emerald-500/20 to-lime-500/10',
  },
  {
    key: 'dinner',
    title: 'Cena',
    description: 'Deliziose ricette per la cena per tutta la famiglia',
    image: './assets/images/pizza.webp',
    accentBg: 'from-rose-500/20 to-amber-500/10',
  },
  {
    key: 'desserts',
    title: 'Dolci',
    description: 'Dolci prelibatezze e ricette di dessert per lasciarsi tentare',
    image: './assets/images/cookies.webp',
    accentBg: 'from-pink-500/20 to-purple-500/10',
  },
];

export const MEAL_TYPES: { key: MealType; label: string; addLabel: string; emoji: string }[] = [
  { key: 'breakfast', label: 'Colazione', addLabel: 'Aggiungi la colazione', emoji: '☀️' },
  { key: 'lunch', label: 'Pranzo', addLabel: 'Aggiungi il pranzo', emoji: '🥗' },
  { key: 'dinner', label: 'Cena', addLabel: 'Aggiungi cena', emoji: '🍽️' },
  { key: 'snack', label: 'Spuntino', addLabel: 'Aggiungi spuntino', emoji: '🍎' },
];

export const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
export const WEEKDAYS_FULL = [
  'Domenica',
  'Lunedì',
  'Martedì',
  'Mercoledì',
  'Giovedì',
  'Venerdì',
  'Sabato',
];
export const MONTHS_IT = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
];

export const GROCERY_CATEGORIES: {
  key: GroceryCategoryKey;
  label: string;
  emoji: string;
  keywords: string[];
}[] = [
  {
    key: 'produce',
    label: 'Ortofrutta',
    emoji: '🥬',
    keywords: [
      'pomodor', 'cipoll', 'agli', 'carot', 'sedan', 'zucchin', 'melanzan', 'peperon',
      'patat', 'zucc', 'insalat', 'lattug', 'rucol', 'spinac', 'broccol', 'cavol',
      'fungh', 'limon', 'aranci', 'mel', 'banan', 'fragol', 'frutti di bosco', 'avocad',
      'cetriol', 'pisell', 'fagiolin', 'asparag', 'porr', 'prezzemol', 'basilic',
      'coriandol', 'rosmarin', 'salvi', 'ment', 'zenzer', 'lime', 'scalogn', 'erba cipollina',
      'fresco', 'freschi', 'fresche', 'verdur', 'frutt', 'prugne',
    ],
  },
  {
    key: 'meat',
    label: 'Carne e pesce',
    emoji: '🥩',
    keywords: [
      'poll', 'manz', 'maial', 'vitell', 'tacchin', 'agnell', 'carne', 'macinat',
      'hamburger', 'salsicc', 'wurstel', 'würstel', 'pancett', 'bacon', 'guancial',
      'prosciutt', 'bresaol', 'salmon', 'tonn', 'merluzz', 'gamber', 'cozz', 'vongol',
      'calamar', 'pesce', 'orata', 'branzin', 'filett', 'petti', 'cosce',
    ],
  },
  {
    key: 'dairy',
    label: 'Latticini e uova',
    emoji: '🧀',
    keywords: [
      'latt', 'burr', 'uov', 'parmigian', 'pecorin', 'mozzarell', 'feta', 'ricott',
      'mascarpon', 'formagg', 'cheddar', 'scamorz', 'provol', 'gorgonzol', 'yogurt',
      'pann', 'philadelphia', 'stracchin', 'robiol', 'fontin', 'emmental', 'tuorl', 'album',
    ],
  },
  {
    key: 'bakery',
    label: 'Pane e prodotti da forno',
    emoji: '🥖',
    keywords: [
      'pane', 'panin', 'brioche', 'focacci', 'piadin', 'tortill', 'croissant', 'grissin',
      'pangrattat', 'fette biscottate', 'ciabatt', 'baguette', 'toast', 'hot dog',
    ],
  },
  {
    key: 'pantry',
    label: 'Dispensa',
    emoji: '🍝',
    keywords: [
      'past', 'spaghett', 'penne', 'rigaton', 'fusill', 'tagliatell', 'gnocch', 'noodle',
      'ris', 'farro', 'orzo', 'quinoa', 'couscous', 'aven', 'lenticch', 'ceci', 'fagiol',
      'passata', 'pelati', 'polpa di pomodoro', 'concentrato', 'brodo', 'latte di cocco',
      'tonno in scatola', 'olive', 'capperi', 'noci', 'mandorl', 'nocciole', 'pistacch',
      'pinoli', 'semi', 'miele', 'sciroppo', 'marmellata', 'crema spalmabile', 'olio',
    ],
  },
  {
    key: 'baking',
    label: 'Ingredienti per dolci',
    emoji: '🧁',
    keywords: [
      'farin', 'zuccher', 'lievit', 'bicarbonat', 'vanigli', 'vanillin', 'cacao',
      'cioccolat', 'gocce di cioccolato', 'amido', 'maizen', 'fecol', 'zucchero a velo',
      'zucchero di canna', 'estratto', 'cocco rapè', 'gelatina', 'panna per dolci',
    ],
  },
  {
    key: 'spices',
    label: 'Spezie e aromi',
    emoji: '🧂',
    keywords: [
      'sale', 'pepe', 'paprik', 'curry', 'curcum', 'cumin', 'cannell', 'noce moscata',
      'peperoncin', 'origan', 'timo', 'allor', 'chiodi di garofano', 'cardamom',
      'coriandolo in polvere', 'garam masala', 'spezie', 'erbe', 'zafferan',
    ],
  },
  {
    key: 'condiments',
    label: 'Salse e condimenti',
    emoji: '🥫',
    keywords: [
      'salsa', 'sugo', 'ketchup', 'maionese', 'senape', 'salsa di soia', 'soia',
      'aceto', 'balsamico', 'worcester', 'tabasco', 'sriracha', 'barbecue', 'pesto',
      'tahina', 'hummus', 'pasta di curry', 'miso', 'glassa', 'senape di digione',
    ],
  },
  {
    key: 'frozen',
    label: 'Surgelati',
    emoji: '🧊',
    keywords: ['surgelat', 'congelat', 'gelat', 'piselli surgelati', 'spinaci surgelati', 'ghiaccio'],
  },
  {
    key: 'deli',
    label: 'Gastronomia e piatti pronti',
    emoji: '🥪',
    keywords: ['affettat', 'salame', 'mortadella', 'speck', 'pasta sfoglia', 'pasta brisè', 'pizza pronta'],
  },
  {
    key: 'beverages',
    label: 'Bibite & Bevande',
    emoji: '🥤',
    keywords: ['acqua', 'succo', 'tè', 'caffè', 'bevanda', 'latte vegetale', 'latte d\'avena', 'latte di mandorla', 'spremuta', 'bibita'],
  },
  {
    key: 'alcohol',
    label: 'Birra, Vino & Superalcolici',
    emoji: '🍷',
    keywords: ['vino', 'birra', 'prosecco', 'rum', 'marsala', 'brandy', 'liquore', 'amaretto', 'cognac', 'gin', 'vodka'],
  },
  {
    key: 'snacks',
    label: 'Snack e dolci',
    emoji: '🍪',
    keywords: ['biscott', 'patatine', 'cracker', 'taralli', 'barrette', 'popcorn', 'caramelle', 'cioccolatini'],
  },
  {
    key: 'health_foods',
    label: 'Alimenti biologici e salutistici',
    emoji: '🌱',
    keywords: ['tofu', 'tempeh', 'seitan', 'chia', 'semi di lino', 'proteine', 'matcha', 'spirulina', 'bio', 'integrale'],
  },
  {
    key: 'international',
    label: 'Cibi dal mondo',
    emoji: '🍜',
    keywords: ['ramen', 'udon', 'laksa', 'nori', 'wasabi', 'kimchi', 'taco', 'enchilada', 'harissa', 'lemongrass', 'salsa di pesce'],
  },
  {
    key: 'household',
    label: 'Prodotti per la casa',
    emoji: '🧻',
    keywords: ['carta forno', 'pellicola', 'alluminio', 'tovaglioli', 'detersivo', 'spugna', 'sacchetti'],
  },
  {
    key: 'other',
    label: 'Altro',
    emoji: '🛒',
    keywords: [],
  },
];

export const GROCERY_CATEGORY_MAP = Object.fromEntries(
  GROCERY_CATEGORIES.map((c) => [c.key, c])
) as Record<GroceryCategoryKey, (typeof GROCERY_CATEGORIES)[number]>;

export const AUTO_ARCHIVE_OPTIONS: {
  value: GroceryAutoArchive;
  label: string;
  description: string;
  ruleLabel: string;
}[] = [
  {
    value: 'right_away',
    label: 'Subito',
    description: 'Scompaiono non appena chiudi la lista',
    ruleLabel: 'Si cancella quando esci',
  },
  {
    value: 'one_hour',
    label: 'Dopo 1 ora',
    description: 'Abbastanza a lungo da finire la spesa',
    ruleLabel: "Si cancella dopo un'ora",
  },
  {
    value: 'next_day',
    label: 'Il giorno dopo',
    description: 'La lista di domani ricomincia da zero',
    ruleLabel: 'Si cancella domani',
  },
  {
    value: 'one_week',
    label: 'Dopo 1 settimana',
    description: 'Dai prima un’occhiata agli acquisti della settimana',
    ruleLabel: 'Si cancella dopo una settimana',
  },
  {
    value: 'never',
    label: 'Mai',
    description: 'Eliminali tu stesso',
    ruleLabel: 'Resta finché non la rimuovi',
  },
];

export const PANTRY_STAPLES = [
  'sale',
  'sale fino',
  'sale grosso',
  'pepe',
  'pepe nero',
  'olio extravergine di oliva',
  'olio d\'oliva',
  'olio di oliva',
  'olio',
  'acqua',
  'acqua calda',
  'acqua tiepida',
  'zucchero',
  'origano',
];

export const AVAILABLE_LANGUAGES = [
  { code: 'it', name: 'Italiano' },
  { code: 'en', name: 'Inglese' },
  { code: 'fr', name: 'Francese' },
  { code: 'es', name: 'Spagnolo' },
  { code: 'de', name: 'Tedesco' },
  { code: 'pt', name: 'Portoghese' },
  { code: 'ja', name: 'Giapponese' },
  { code: 'zh', name: 'Cinese' },
];

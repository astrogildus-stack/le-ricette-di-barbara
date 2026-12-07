import {
  AiConfig,
  AiTweakChange,
  IngredientSection,
  InstructionSection,
  Recipe,
  RecipeCategoryKey,
  RecipeIngredient,
} from '../types';
import {
  convertTextMeasurementsToMetric,
  normalizeRecipeToMetric,
  parseIngredientLine,
  uid,
} from './measurements';

function extractTimerMinutes(text: string): number | undefined {
  const m = text.match(/(\d+)\s*(?:-\s*\d+\s*)?(minuti|minuto|min\b|ore|ora|minutes?|mins?\b|hours?)/i);
  if (!m) return undefined;
  const num = parseInt(m[1], 10);
  if (Number.isNaN(num) || num <= 0) return undefined;
  if (/^(or|hour)/i.test(m[2])) return num * 60;
  return num;
}

function guessCategory(title: string, text: string): RecipeCategoryKey {
  const s = `${title} ${text}`.toLowerCase();
  if (/biscott|tort|cioccolat|dolc|tiramis|crostat|muffin|brownie|gelat|cheesecake|panna cotta|nutella|crema pasticcera/.test(s)) {
    return 'desserts';
  }
  if (/colazion|pancake|cornett|croissant|brioche|plumcake|banana bread|porridge|uova strapazzate|toast|cappuccino/.test(s)) {
    return 'breakfast';
  }
  if (/insalat|zupp|panin|tramezzin|wrap|bowl|pranzo|couscous|risotto|pasta|gnocch|lasagn|spaghett|penne/.test(s)) {
    return 'lunch';
  }
  return 'dinner';
}

export function detectLanguage(text: string): string {
  const lower = text.toLowerCase();
  const enHits = (lower.match(/\b(the|with|and|bake|preheat|oven|flour|sugar|butter|tbsp|tsp|cups?|minutes|stir|add|ingredients|instructions|directions|bowl|chicken|garlic|cheese|tablespoons?|teaspoons?|whisk|pour|mix|simmer|boil|cook)\b/g) || []).length;
  const itHits = (lower.match(/\b(con|per|del|della|degli|delle|forno|farina|zucchero|burro|cucchiai|minuti|mescola|aggiungi|sale|olio|ingredienti|procedimento|preparazione|ciotola|padella|cuoci|inforna|versa|servi)\b/g) || []).length;
  const frHits = (lower.match(/\b(avec|pour|dans|beurre|farine|sucre|four|cuire|ajouter|mélanger|ingrédients|préparation|cuillères)\b/g) || []).length;
  const esHits = (lower.match(/\b(con|para|harina|azúcar|mantequilla|horno|mezclar|añadir|minutos|ingredientes|preparación|cucharadas)\b/g) || []).length;
  const deHits = (lower.match(/\b(und|mit|mehl|zucker|butter|backofen|minuten|zutaten|zubereitung|mischen|el|tl)\b/g) || []).length;

  if (enHits >= 2 && enHits > itHits) return 'en';
  if (frHits >= 2 && frHits > itHits) return 'fr';
  if (esHits >= 2 && esHits > itHits) return 'es';
  if (deHits >= 2 && deHits > itHits) return 'de';
  return 'it';
}

async function callExternalLlm(
  aiConfig: AiConfig,
  systemPrompt: string,
  userPrompt: string,
  imagesBase64?: string[]
): Promise<string | null> {
  if (!aiConfig.apiKey || aiConfig.provider === 'local') return null;

  try {
    if (aiConfig.provider === 'gemini') {
      const model = aiConfig.model || 'gemini-2.5-flash';
      const parts: Record<string, unknown>[] = [{ text: `${systemPrompt}\n\n${userPrompt}` }];
      if (imagesBase64 && imagesBase64.length > 0) {
        for (const dataUrl of imagesBase64) {
          const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
          if (match) {
            parts.push({
              inline_data: { mime_type: match[1], data: match[2] },
            });
          }
        }
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(aiConfig.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: { temperature: 0.35 },
          }),
        }
      );
      if (!res.ok) return null;
      const json = await res.json();
      return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
    }

    if (aiConfig.provider === 'openai') {
      const model = aiConfig.model || 'gpt-4o-mini';
      const content: Record<string, unknown>[] = [{ type: 'text', text: userPrompt }];
      if (imagesBase64 && imagesBase64.length > 0) {
        for (const dataUrl of imagesBase64) {
          content.push({ type: 'image_url', image_url: { url: dataUrl } });
        }
      }
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${aiConfig.apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content },
          ],
          temperature: 0.35,
        }),
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json?.choices?.[0]?.message?.content ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

function extractJsonObject<T>(raw: string): T | null {
  try {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
    const candidate = fenced ? fenced[1] : raw;
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start === -1 || end === -1) return null;
    return JSON.parse(candidate.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

// Strip emojis, social bullets, hashtags, and CTA fluff from Instagram/TikTok captions
function cleanSocialLine(line: string): string {
  // First convert keycap numbered emojis (1️⃣ .. 9️⃣, 🔟) BEFORE stripping emojis
  const withNumbers = line
    .replace(/^🔟\s*/, '10. ')
    .replace(/^([1-9])\uFE0F?\u20E3\s*/, '$1. ');

  return withNumbers
    // Remove hashtags like #ricette #fyp #perte
    .replace(/#[\p{L}\p{N}_]+/gu, '')
    // Remove emojis, pictographs, dingbats, arrows, variation selectors
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u200D\uFE0F]/gu, '')
    // Remove leading list bullets/dashes
    .replace(/^[\s•·▪▫▸▹►▻➤➢➣➔➜➝➞➟➠➡➢✓✔✅☑❌⭐✨*-]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isSocialFluffLine(line: string): boolean {
  const l = line.toLowerCase().trim();
  if (!l || l.length < 2) return true;
  if (/^([#@][\w._-]+\s*)+$/i.test(l)) return true;
  // Only discard pure social CTA lines (never discard a cooking step that ends with "buon appetito!")
  if (l.length > 110) return false;
  if (
    /^(salva (subito |questa |questo |il )?(la )?(ricetta|reel|video|post)|seguimi|follow me|save this|link in bio|commenta |scrivi .+ nei commenti|tagga |condividi con|attiva la campanella|iscriviti|fammi sapere nei commenti|provala e fammi sapere|lascia un |se vuoi vedere altre ricette|buon appetito!?$)/i.test(
      l
    )
  ) {
    return true;
  }
  return false;
}

function isSocialOutroHeader(line: string): boolean {
  const l = line.toLowerCase().trim();
  return /^(il risultato\??|risultato finale\??|perché amerai|perché ti piacerà|salva questa ricetta|lascia un|se ti è piaciuta)/i.test(
    l
  );
}

function cleanTitleText(raw: string): string {
  const cleaned = cleanSocialLine(raw)
    .replace(/^#+\s*/, '')
    .replace(/^(ricetta|recipe)\s*[:\-–]\s*/i, '')
    .replace(/[!?.]+$/, '')
    .trim();
  if (!cleaned) return '';
  // Convert ALL CAPS social title to natural sentence case
  const letters = cleaned.replace(/[^a-zA-ZÀ-ÿ]/g, '');
  if (letters.length > 5 && letters === letters.toUpperCase()) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
  }
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function looksLikeIngredientLine(line: string): boolean {
  const l = line.trim();
  if (!l || l.length > 95) return false;
  // ALL-CAPS heading without quantities (e.g. "PANE CROCCANTE SENZA IMPASTO") is a title, not an ingredient
  const letters = l.replace(/[^a-zA-ZÀ-ÿ]/g, '');
  if (letters.length >= 6 && letters === letters.toUpperCase() && !/\d/.test(l)) {
    return false;
  }
  // Starts with quantity or fraction
  if (/^(\d+|[½¼¾⅓⅔⅛])/.test(l)) return true;
  // Contains measurement unit or q.b.
  if (
    /\b(\d+\s*(g|gr|kg|ml|cl|dl|l|oz|lb|cups?|tbsp|tsp|cucchiai?o?|cucchiain[oi]|spicch[io]|fett[ae]|pizzic[oi]|bustin[ae]|vasett[oi]|ramett[oi])|q\.?\s*b\.?)\b/i.test(
      l
    )
  ) {
    return true;
  }
  // Short food item with no cooking verbs
  const hasCookingVerb =
    /\b(cuoci|cuocere|mescola|mescolare|aggiungi|aggiungere|versa|versare|taglia|tagliare|inforna|infornare|preriscalda|frulla|frullare|fai |fate |lascia|lasciare|servi|servire|rosola|rosolare|bolli|bollire|scola|scolare|stendi|impasta|copri|preheat|bake|cook|stir|mix|serve|add |pour )\b/i.test(
      l
    );
  if (!hasCookingVerb && l.split(/\s+/).length <= 6) return true;
  return false;
}

export async function parseRecipeFromText(
  titleHint: string,
  rawText: string,
  aiConfig: AiConfig
): Promise<Omit<Recipe, 'id' | 'createdAt' | 'cookHistory'>> {
  // Try real AI if configured
  if (aiConfig.provider !== 'local' && aiConfig.apiKey) {
    const sys = `Sei un assistente culinario italiano esperto nel riassumere ricette da Instagram, TikTok, YouTube e testi liberi.
Ignora hashtag, inviti a seguire/salvare e chiacchiere social. Traduci in italiano se il testo è in un'altra lingua.
Rispondi SOLO con JSON valido nel formato:
{"title":"","description":"","category":"breakfast|lunch|dinner|desserts","prepMinutes":15,"cookMinutes":20,"servings":4,"ingredientSections":[{"title":"","ingredients":[{"name":"","amount":100,"unit":"g","note":""}]}],"instructionSections":[{"title":"","steps":[{"text":""}]}]}`;
    const reply = await callExternalLlm(
      aiConfig,
      sys,
      `Titolo suggerito: ${titleHint || '(estrai dal testo)'}\nTesto / Didascalia:\n${rawText}`
    );
    if (reply) {
      const parsed = extractJsonObject<{
        title?: string;
        description?: string;
        category?: RecipeCategoryKey;
        prepMinutes?: number;
        cookMinutes?: number;
        servings?: number;
        ingredientSections?: { title?: string; ingredients: Omit<RecipeIngredient, 'id'>[] }[];
        instructionSections?: { title?: string; steps: { text: string }[] }[];
      }>(reply);
      if (parsed && parsed.title) {
        const prep = parsed.prepMinutes ?? 15;
        const cook = parsed.cookMinutes ?? 20;
        return {
          title: parsed.title,
          description: parsed.description || '',
          category: parsed.category || guessCategory(parsed.title, rawText),
          prepMinutes: prep,
          cookMinutes: cook,
          totalMinutes: prep + cook,
          servings: parsed.servings || 4,
          language: 'it',
          isImported: true,
          ingredientSections: (parsed.ingredientSections || []).map((s) => ({
            id: uid('isec'),
            title: s.title || undefined,
            ingredients: (s.ingredients || []).map((i) => ({ ...i, id: uid('ing') })),
          })),
          instructionSections: (parsed.instructionSections || []).map((s) => ({
            id: uid('psec'),
            title: s.title || undefined,
            steps: (s.steps || []).map((st) => ({
              id: uid('stp'),
              text: st.text,
              timerMinutes: extractTimerMinutes(st.text),
            })),
          })),
        };
      }
    }
  }

  // Enhanced local parser tuned for both normal recipes AND Instagram/TikTok captions
  const rawLines = rawText
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let title = cleanTitleText(titleHint);
  let description = '';
  let lastIntroShortHeading = '';
  let hasNumberedSteps = false;
  let reachedOutro = false;
  const ingredientSections: IngredientSection[] = [];
  const instructionSections: InstructionSection[] = [];

  let currentIngSec: IngredientSection = { id: uid('isec'), ingredients: [] };
  let currentStepSec: InstructionSection = { id: uid('psec'), steps: [] };

  let mode: 'intro' | 'ingredients' | 'steps' = 'intro';
  let servings = 4;
  let prepMinutes = 15;
  let cookMinutes = 25;

  const pushIngLine = (itemText: string) => {
    const cleaned = cleanSocialLine(itemText);
    if (!cleaned || isSocialFluffLine(cleaned)) return;
    const parsedIng = parseIngredientLine(cleaned);
    if (parsedIng.name && parsedIng.name !== 'Ingrediente senza nome') {
      currentIngSec.ingredients.push({ id: uid('ing'), ...parsedIng });
    }
  };

  const pushStepText = (stepRaw: string) => {
    const cleanedRaw = cleanSocialLine(stepRaw);
    if (!cleanedRaw || isSocialFluffLine(cleanedRaw)) return;

    const isExplicitNumbered = /^\d+[.)\-:]\s*/.test(cleanedRaw);
    const cleaned = cleanedRaw.replace(/^\d+[.)\-:]\s*/, '').trim();
    if (!cleaned) return;

    if (isExplicitNumbered) {
      hasNumberedSteps = true;
    }

    // If we are in numbered-steps mode and this line is NOT numbered, append it to the current step!
    if (hasNumberedSteps && !isExplicitNumbered && currentStepSec.steps.length > 0) {
      const prev = currentStepSec.steps[currentStepSec.steps.length - 1];
      const sep = prev.text.endsWith(':') || prev.text.endsWith('!') || prev.text.endsWith('.') ? ' ' : '\n';
      prev.text = `${prev.text}${sep}${cleaned}`;
      if (!prev.timerMinutes) {
        prev.timerMinutes = extractTimerMinutes(cleaned);
      }
      return;
    }

    // If a single social paragraph contains multiple sentences, split into readable steps
    if (!isExplicitNumbered && cleaned.length > 180 && /[.!?]\s+[A-ZÀ-Ý]/.test(cleaned)) {
      const parts = cleaned.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý])/);
      for (const p of parts) {
        if (p.trim().length > 10) {
          currentStepSec.steps.push({
            id: uid('stp'),
            text: p.trim(),
            timerMinutes: extractTimerMinutes(p),
          });
        }
      }
    } else {
      currentStepSec.steps.push({
        id: uid('stp'),
        text: cleaned,
        timerMinutes: extractTimerMinutes(cleaned),
      });
    }
  };

  for (let idx = 0; idx < rawLines.length; idx++) {
    const original = rawLines[idx];
    const line = cleanSocialLine(original);
    if (!line || isSocialFluffLine(line)) continue;

    if (mode === 'steps' && isSocialOutroHeader(line)) {
      reachedOutro = true;
      break;
    }
    if (reachedOutro) break;

    const lower = line.toLowerCase();

    // Extract servings / times anywhere in metadata lines
    const servMatch = lower.match(/(?:porzioni|persone|dosi per|per|servings|serves)\s*:?\s*(\d+)\s*(?:persone|porzioni|pezzi|biscotti|servings)?/i);
    if (servMatch && /(?:porzioni|persone|dosi per|servings|serves)/i.test(lower)) {
      const n = parseInt(servMatch[1], 10);
      if (n >= 1 && n <= 40) servings = n;
    }
    const prepMatch = lower.match(/(?:preparazione|prep)\s*:?\s*(\d+)\s*min/i);
    if (prepMatch) {
      prepMinutes = parseInt(prepMatch[1], 10);
      if (line.length < 35) continue;
    }
    const cookMatch = lower.match(/(?:cottura|cook|forno)\s*:?\s*(?:a\s*\d+°\s*per\s*)?(\d+)\s*min/i);
    if (cookMatch) {
      cookMinutes = parseInt(cookMatch[1], 10);
      if (line.length < 35 && /^(cottura|cook)/i.test(lower)) continue;
    }

    // Detect Ingredients section header (including inline "Ingredienti: 200g pasta, 1 uovo...")
    const ingHeaderMatch = line.match(
      /^(ingredienti(?:\s+per\s+[^:]+)?|cosa\s+(?:ti\s+)?serve|ti\s+serviranno|ingredients(?:\s+for\s+[^:]+)?)\s*:?\s*(.*)$/i
    );
    if (ingHeaderMatch) {
      // If there was a concise dish heading right before "Ingredienti:", prefer it over a clickbait hook on line 1!
      if (lastIntroShortHeading && !titleHint) {
        if (title && title !== lastIntroShortHeading && !description) {
          description = title;
        }
        title = lastIntroShortHeading;
      }
      mode = 'ingredients';
      const rest = (ingHeaderMatch[2] || '').trim();
      if (rest && !/^per\s+\d+\s+persone$/i.test(rest)) {
        const parts = rest.split(/\s*[;,]\s*(?=\d|[a-zA-ZÀ-ÿ])/);
        if (parts.length >= 2) {
          parts.forEach(pushIngLine);
        } else {
          pushIngLine(rest);
        }
      }
      continue;
    }

    // Detect sub-section for ingredients like "Per l'impasto:" or "Per la crema:"
    const subIngMatch = line.match(/^(per\s+(?:l['’]|la\s+|il\s+|lo\s+|i\s+|le\s+|gli\s+)[^:]{2,35}):\s*(.*)$/i);
    if (subIngMatch && mode !== 'steps') {
      if (currentIngSec.ingredients.length > 0) {
        ingredientSections.push(currentIngSec);
      }
      currentIngSec = { id: uid('isec'), title: subIngMatch[1].trim(), ingredients: [] };
      mode = 'ingredients';
      if (subIngMatch[2]?.trim()) {
        subIngMatch[2].split(/\s*[;,]\s*/).forEach(pushIngLine);
      }
      continue;
    }

    // Detect Instructions / Steps header (including inline "Procedimento: Cuoci la pasta...")
    const stepHeaderMatch = line.match(
      /^(preparazione|procedimento|istruzioni|passaggi|come\s+si\s+fa|come\s+prepararl[aoie]|svolgimento|instructions|directions|steps|method|preparation)\s*:?\s*(.*)$/i
    );
    if (stepHeaderMatch) {
      mode = 'steps';
      const rest = (stepHeaderMatch[2] || '').trim();
      if (rest) pushStepText(rest);
      continue;
    }

    // Title & intro capture before ingredients/steps begin
    if (mode === 'intro') {
      if (!title && idx === 0 && line.length <= 90 && !/^\d/.test(line) && !/^[-•*]/.test(original)) {
        title = cleanTitleText(line);
        continue;
      }
      const lettersOnly = line.replace(/[^a-zA-ZÀ-ÿ]/g, '');
      const isAllCapsHeading =
        lettersOnly.length >= 6 && lettersOnly === lettersOnly.toUpperCase() && !/\d/.test(line);
      if (
        (isAllCapsHeading || (line.length <= 65 && !looksLikeIngredientLine(line))) &&
        !/[.?!].+[.?!]/.test(line)
      ) {
        const candidateHeading = cleanTitleText(line);
        if (!title) {
          title = candidateHeading;
          continue;
        } else if (isAllCapsHeading || line.length <= 45) {
          // Track concise dish heading closer to "Ingredienti:" (often the true dish name in IG/TikTok captions!)
          lastIntroShortHeading = candidateHeading;
          continue;
        }
      }
      if (/^\d+[.)]\s+\S{12,}/.test(line)) {
        mode = 'steps';
        pushStepText(line);
        continue;
      }
      if (looksLikeIngredientLine(line) && (/^[-•*]\s*/.test(original) || /^\d/.test(line))) {
        mode = 'ingredients';
        pushIngLine(line);
        continue;
      }
      if (!description && line.length > 15) {
        description = line.slice(0, 220);
        continue;
      }
    }

    if (mode === 'ingredients') {
      const startsWithQtyUnit =
        /^(\d+|[½¼¾⅓⅔⅛])\s*(g|gr|kg|ml|cl|dl|l|oz|lb|cups?|tbsp|tsp|cucchiai?o?|cucchiain[oi]|spicch[io]|fett[ae]|pizzic[oi]|bustin[ae]|vasett[oi]|ramett[oi]|sticks?)\b/i.test(
          line
        );
      const hasCookingVerb =
        /\b(preriscalda|inforna|cuoci|cuocere|mescola|mescolare|aggiungi|aggiungere|porta a bollore|lascia riposare|lascia raffreddare|lascia lievitare|servi|servire|frulla|rosola|bolli|scola|stendi|impasta|copri|versa|metti|unisci|taglia|trita|preheat|bake|cook|stir|mix|whisk|pour|fold|simmer|boil|serve|heat|place|in una padella|in una ciotola)\b/i.test(
          lower
        );
      const isNumberedStep = /^(?:step\s*\d+|passaggio\s*\d+|fase\s*\d+|\d+[.)]\s+\S{10,})/i.test(line);
      if (isNumberedStep || (!startsWithQtyUnit && hasCookingVerb && line.split(/\s+/).length >= 4)) {
        mode = 'steps';
        pushStepText(line);
      } else {
        pushIngLine(line);
      }
    } else if (mode === 'steps') {
      pushStepText(line);
    } else {
      if (looksLikeIngredientLine(line)) pushIngLine(line);
      else pushStepText(line);
    }
  }

  if (currentIngSec.ingredients.length > 0) ingredientSections.push(currentIngSec);
  if (currentStepSec.steps.length > 0) instructionSections.push(currentStepSec);

  // If title is still generic or missing, derive from first line
  if (!title) {
    const firstUseful = rawLines.map(cleanTitleText).find((l) => l.length > 3 && l.length < 85);
    title = firstUseful || 'Nuova ricetta importata';
  }

  // Ensure at least one section each
  if (ingredientSections.length === 0) {
    ingredientSections.push({
      id: uid('isec'),
      ingredients: [{ id: uid('ing'), name: 'Verifica gli ingredienti dal testo originale', amount: null, unit: '' }],
    });
  }
  if (instructionSections.length === 0) {
    const cleanedAll = rawLines
      .map(cleanSocialLine)
      .filter((l) => l && !isSocialFluffLine(l) && l !== title);
    const fullText = cleanedAll.join('\n').trim() || description || '';
    const fallbackSteps = fullText
      ? fullText
          .split(/\n+|(?<=[.!?])\s+(?=[A-ZÀ-Ý])/)
          .map((s) => s.trim())
          .filter((s) => s.length > 10)
          .map((t) => ({ id: uid('stp'), text: t, timerMinutes: extractTimerMinutes(t) }))
      : [];
    instructionSections.push({
      id: uid('psec'),
      steps:
        fallbackSteps.length > 0
          ? fallbackSteps
          : [
              {
                id: uid('stp'),
                text: 'Segui la preparazione indicata nel video o modifica i passaggi qui sotto.',
              },
            ],
    });
  }

  const lang = detectLanguage(`${title} ${rawText}`);

  const baseDraft: Omit<Recipe, 'id' | 'createdAt' | 'cookHistory'> = normalizeRecipeToMetric({
    title,
    description: description || undefined,
    category: guessCategory(title, rawText),
    prepMinutes,
    cookMinutes,
    totalMinutes: prepMinutes + cookMinutes,
    servings,
    language: lang,
    isImported: true,
    ingredientSections,
    instructionSections,
  });

  // Automatically translate non-Italian imported text into natural Italian
  if (lang !== 'it') {
    return translateRecipeDraftToItalian(baseDraft, aiConfig);
  }
  return baseDraft;
}

function parseIso8601Duration(dur?: string): number {
  if (!dur) return 0;
  const h = dur.match(/(\d+)H/i);
  const m = dur.match(/(\d+)M/i);
  return (h ? parseInt(h[1], 10) * 60 : 0) + (m ? parseInt(m[1], 10) : 0);
}

export interface UrlImportResult {
  recipe?: Omit<Recipe, 'id' | 'createdAt' | 'cookHistory'>;
  needsManualCaption?: boolean;
  partialMeta?: {
    url: string;
    hostname: string;
    platform: 'instagram' | 'tiktok' | 'youtube' | 'web';
    title?: string;
    author?: string;
    image?: string;
    warning?: string;
  };
}

function buildRecipeFromJsonLd(
  recipeNode: Record<string, unknown>,
  cleanUrl: string,
  hostname: string,
  fallbackImage?: string
): Omit<Recipe, 'id' | 'createdAt' | 'cookHistory'> {
  const title = String(recipeNode.name || 'Ricetta importata');
  const rawIngs: string[] = Array.isArray(recipeNode.recipeIngredient)
    ? recipeNode.recipeIngredient.map(String)
    : [];
  const rawInst = recipeNode.recipeInstructions;
  const steps: { id: string; text: string; timerMinutes?: number }[] = [];

  const collectInstructionNode = (node: unknown) => {
    if (!node) return;
    if (typeof node === 'string') {
      node
        .split(/\n+|(?=\b\d+[.)]\s+)/)
        .map((s) => s.replace(/^\d+[.)]\s*/, '').trim())
        .filter((s) => s.length > 3)
        .forEach((t) => steps.push({ id: uid('stp'), text: t, timerMinutes: extractTimerMinutes(t) }));
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(collectInstructionNode);
      return;
    }
    if (typeof node === 'object') {
      const obj = node as Record<string, unknown>;
      if (Array.isArray(obj.itemListElement)) {
        obj.itemListElement.forEach(collectInstructionNode);
      } else if (typeof obj.text === 'string' && obj.text.trim()) {
        const t = obj.text.trim();
        steps.push({ id: uid('stp'), text: t, timerMinutes: extractTimerMinutes(t) });
      } else if (typeof obj.name === 'string' && obj.name.trim()) {
        const t = obj.name.trim();
        steps.push({ id: uid('stp'), text: t, timerMinutes: extractTimerMinutes(t) });
      }
    }
  };
  collectInstructionNode(rawInst);

  const prep = parseIso8601Duration(String(recipeNode.prepTime || '')) || 15;
  const cook = parseIso8601Duration(String(recipeNode.cookTime || '')) || 25;
  const total = parseIso8601Duration(String(recipeNode.totalTime || '')) || prep + cook;
  const yieldStr = Array.isArray(recipeNode.recipeYield)
    ? String(recipeNode.recipeYield[0])
    : String(recipeNode.recipeYield || '4');
  const yieldNum = parseInt(yieldStr.match(/\d+/)?.[0] || '4', 10);

  let img = fallbackImage;
  if (!img && recipeNode.image) {
    const field = recipeNode.image as unknown;
    if (typeof field === 'string') img = field;
    else if (Array.isArray(field)) {
      const f = field[0] as { url?: string } | string;
      img = typeof f === 'string' ? f : f?.url;
    } else if (typeof field === 'object' && 'url' in (field as object)) {
      img = String((field as { url?: string }).url);
    }
  }

  const combinedText = `${title} ${rawIngs.join(' ')} ${steps.map((s) => s.text).join(' ')}`;
  return {
    title,
    description: recipeNode.description ? String(recipeNode.description).slice(0, 220) : '',
    image: img,
    category: guessCategory(title, combinedText),
    prepMinutes: prep,
    cookMinutes: cook,
    totalMinutes: total,
    servings: yieldNum || 4,
    sourceUrl: cleanUrl,
    sourceName: hostname,
    language: detectLanguage(combinedText),
    isImported: true,
    ingredientSections: [
      {
        id: uid('isec'),
        ingredients: rawIngs.map((line) => ({ id: uid('ing'), ...parseIngredientLine(line) })),
      },
    ],
    instructionSections: [{ id: uid('psec'), steps }],
  };
}

export async function importRecipeFromUrl(
  url: string,
  aiConfig: AiConfig
): Promise<UrlImportResult> {
  const cleanUrl = url.trim();
  let hostname = 'Web';
  try {
    hostname = new URL(cleanUrl).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    throw new Error('Inserisci un URL valido');
  }

  // 1. Use our local server-side extractor (/api/extract-url) — bypasses CORS & extracts IG/TikTok/YouTube/Web!
  try {
    const res = await fetch('/api/extract-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: cleanUrl }),
    });

    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const payload = (await res.json()) as {
        finalUrl?: string;
        hostname?: string;
        platform: 'instagram' | 'tiktok' | 'youtube' | 'web';
        title?: string;
        author?: string;
        caption?: string;
        image?: string;
        jsonLdRecipe?: Record<string, unknown>;
        warning?: string;
      };

      const sourceName =
        payload.platform === 'instagram'
          ? payload.author
            ? `Instagram (@${payload.author})`
            : 'Instagram'
          : payload.platform === 'tiktok'
          ? payload.author
            ? `TikTok (@${payload.author})`
            : 'TikTok'
          : payload.platform === 'youtube'
          ? payload.author
            ? `YouTube (${payload.author})`
            : 'YouTube'
          : payload.hostname || hostname;

      // Case A: Structured Schema.org Recipe JSON-LD found!
      if (payload.jsonLdRecipe) {
        let built = normalizeRecipeToMetric(
          buildRecipeFromJsonLd(
            payload.jsonLdRecipe,
            payload.finalUrl || cleanUrl,
            sourceName,
            payload.image
          )
        );
        if (built.language && built.language !== 'it') {
          built = await translateRecipeDraftToItalian(built, aiConfig);
        }
        return { recipe: built };
      }

      // Case B: Social caption or web readable text found!
      const caption = (payload.caption || '').trim();
      const cleanedCaptionNoTags = caption.replace(/#[\p{L}\p{N}_]+/gu, '').trim();
      if (cleanedCaptionNoTags.length >= 12) {
        // Don't pass "Ricetta di @author" as forced title if caption itself has a real dish title on line 1
        const titleHint =
          payload.platform === 'youtube' || payload.platform === 'web'
            ? payload.title || ''
            : '';

        const parsed = await parseRecipeFromText(titleHint, caption, aiConfig);
        return {
          recipe: {
            ...parsed,
            title:
              parsed.title === 'Nuova ricetta importata' && payload.title
                ? payload.title
                : parsed.title,
            image: payload.image || parsed.image,
            sourceUrl: payload.finalUrl || cleanUrl,
            sourceName,
          },
        };
      }

      // Case C: Instagram / TikTok restricted caption (e.g. private reel or video without text caption)
      return {
        needsManualCaption: true,
        partialMeta: {
          url: payload.finalUrl || cleanUrl,
          hostname: sourceName,
          platform: payload.platform,
          title: payload.title,
          author: payload.author,
          image: payload.image,
          warning:
            payload.warning ||
            `Questo link (${sourceName}) non contiene una ricetta scritta leggibile automaticamente (ad esempio il testo è solo nel video o il post richiede l'accesso). Incolla la didascalia qui sotto per estrarla subito!`,
        },
      };
    }
  } catch {
    // Fallback if server endpoint unavailable (e.g. static hosting)
  }

  // 2. Static GitHub Pages fallback (no Node backend): direct CORS-enabled TikTok & public proxy extraction
  try {
    if (hostname.includes('tiktok.com')) {
      const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(cleanUrl)}`);
      if (res.ok) {
        const json = (await res.json()) as {
          code?: number;
          data?: {
            id?: string;
            title?: string;
            cover?: string;
            origin_cover?: string;
            images?: string[];
            author?: { nickname?: string; unique_id?: string };
          };
        };
        if (json.code === 0 && json.data?.title) {
          const author = json.data.author?.nickname || json.data.author?.unique_id;
          const caption = json.data.title.trim();
          const cleanedNoTags = caption.replace(/#[\p{L}\p{N}_]+/gu, '').trim();
          const image = json.data.origin_cover || json.data.cover || json.data.images?.[0];
          const sourceName = author ? `TikTok (@${author})` : 'TikTok';
          if (cleanedNoTags.length >= 12) {
            const parsed = await parseRecipeFromText('', caption, aiConfig);
            return {
              recipe: {
                ...parsed,
                image: image || parsed.image,
                sourceUrl: cleanUrl,
                sourceName,
              },
            };
          }
          return {
            needsManualCaption: true,
            partialMeta: {
              url: cleanUrl,
              hostname: sourceName,
              platform: 'tiktok',
              author,
              image,
              warning:
                'Questo video TikTok ha una didascalia molto breve. Incolla qui sotto gli ingredienti o i passaggi del video per creare subito la ricetta.',
            },
          };
        }
      }
    } else if (!hostname.includes('instagram.com') && !hostname.includes('instagr.am')) {
      // Static web recipe fallback via CORS proxy
      const res = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(cleanUrl)}`);
      if (res.ok) {
        const html = await res.text();
        const ldMatches = [
          ...html.matchAll(
            /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
          ),
        ];
        for (const m of ldMatches) {
          try {
            const data = JSON.parse(m[1]);
            const nodes = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data];
            const recipeNode = nodes.find((n: Record<string, unknown>) => {
              const t = n?.['@type'];
              return t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'));
            });
            if (recipeNode) {
              let built = normalizeRecipeToMetric(
                buildRecipeFromJsonLd(recipeNode, cleanUrl, hostname)
              );
              if (built.language && built.language !== 'it') {
                built = await translateRecipeDraftToItalian(built, aiConfig);
              }
              return { recipe: built };
            }
          } catch {
            // continue
          }
        }
      }
    }
  } catch {
    // fall through to manual caption assist
  }

  const isSocial = /instagram\.com|instagr\.am|tiktok\.com|youtu\.?be/.test(hostname);
  return {
    needsManualCaption: true,
    partialMeta: {
      url: cleanUrl,
      hostname,
      platform: isSocial
        ? hostname.includes('tiktok')
          ? 'tiktok'
          : hostname.includes('insta')
          ? 'instagram'
          : 'youtube'
        : 'web',
      warning:
        'Su hosting statico questo link blocca la lettura automatica. Incolla la didascalia o il testo della ricetta qui sotto per riassumerla e convertirla subito in misure metriche.',
    },
  };
}

export async function importRecipeFromImages(
  dataUrls: string[],
  aiConfig: AiConfig
): Promise<Omit<Recipe, 'id' | 'createdAt' | 'cookHistory'>> {
  const coverImage = dataUrls[0];

  if (aiConfig.provider !== 'local' && aiConfig.apiKey) {
    const sys = `Sei un assistente culinario italiano. Leggi la ricetta dalle immagini fornite (pagina di libro, appunti scritti a mano o foto del piatto) e rispondi SOLO con JSON valido in italiano nel formato:
{"title":"","description":"","category":"breakfast|lunch|dinner|desserts","prepMinutes":15,"cookMinutes":25,"servings":4,"ingredientSections":[{"title":"","ingredients":[{"name":"","amount":100,"unit":"g","note":""}]}],"instructionSections":[{"title":"","steps":[{"text":""}]}]}`;
    const reply = await callExternalLlm(
      aiConfig,
      sys,
      'Estrai tutti gli ingredienti, le quantità e i passaggi da queste immagini in italiano.',
      dataUrls
    );
    if (reply) {
      const parsed = extractJsonObject<{
        title?: string;
        description?: string;
        category?: RecipeCategoryKey;
        prepMinutes?: number;
        cookMinutes?: number;
        servings?: number;
        ingredientSections?: { title?: string; ingredients: Omit<RecipeIngredient, 'id'>[] }[];
        instructionSections?: { title?: string; steps: { text: string }[] }[];
      }>(reply);
      if (parsed && parsed.title) {
        const prep = parsed.prepMinutes ?? 15;
        const cook = parsed.cookMinutes ?? 25;
        return {
          title: parsed.title,
          description: parsed.description || '',
          image: coverImage,
          category: parsed.category || 'dinner',
          prepMinutes: prep,
          cookMinutes: cook,
          totalMinutes: prep + cook,
          servings: parsed.servings || 4,
          language: 'it',
          isImported: true,
          ingredientSections: (parsed.ingredientSections || []).map((s) => ({
            id: uid('isec'),
            title: s.title || undefined,
            ingredients: (s.ingredients || []).map((i) => ({ ...i, id: uid('ing') })),
          })),
          instructionSections: (parsed.instructionSections || []).map((s) => ({
            id: uid('psec'),
            title: s.title || undefined,
            steps: (s.steps || []).map((st) => ({
              id: uid('stp'),
              text: st.text,
              timerMinutes: extractTimerMinutes(st.text),
            })),
          })),
        };
      }
    }
  }

  return {
    title: 'Ricetta da foto',
    description:
      'Foto caricata! Inserisci una chiave API Gemini o OpenAI nelle Impostazioni per la lettura OCR automatica, oppure modifica subito gli ingredienti qui sotto.',
    image: coverImage,
    category: 'dinner',
    prepMinutes: 20,
    cookMinutes: 30,
    totalMinutes: 50,
    servings: 4,
    language: 'it',
    isImported: true,
    ingredientSections: [
      {
        id: uid('isec'),
        ingredients: [
          { id: uid('ing'), name: 'Ingrediente 1 (modifica dalla foto)', amount: 250, unit: 'g' },
          { id: uid('ing'), name: 'Ingrediente 2', amount: 2, unit: 'cucchiai' },
        ],
      },
    ],
    instructionSections: [
      {
        id: uid('psec'),
        steps: [
          {
            id: uid('stp'),
            text: 'Trascrivi o modifica i passaggi dalla foto usando il pulsante Modifica ricetta.',
          },
        ],
      },
    ],
  };
}

export async function askAiAboutRecipe(
  recipe: Recipe,
  question: string,
  aiConfig: AiConfig
): Promise<{ text: string; changes?: AiTweakChange[] }> {
  if (aiConfig.provider !== 'local' && aiConfig.apiKey) {
    const compactRecipe = {
      title: recipe.title,
      servings: recipe.servings,
      ingredientSections: recipe.ingredientSections.map((s, si) => ({
        sectionIndex: si,
        title: s.title,
        ingredients: s.ingredients.map((i, ii) => ({
          itemIndex: ii,
          name: i.name,
          amount: i.amount,
          unit: i.unit,
          note: i.note,
        })),
      })),
      instructionSections: recipe.instructionSections.map((s, si) => ({
        sectionIndex: si,
        steps: s.steps.map((st, ii) => ({ itemIndex: ii, text: st.text })),
      })),
    };
    const sys = `Sei l'assistente IA culinario di Le ricette di Barbara. Rispondi SEMPRE in italiano in modo conciso e pratico.
Se l'utente chiede una modifica alla ricetta (es. vegetariana, senza latticini, sostituzione ingrediente), rispondi con JSON:
{"text":"spiegazione breve in italiano","changes":[{"type":"ingredient_replace","summary":"Burro → Olio di cocco","sectionIndex":0,"itemIndex":0,"newIngredient":{"name":"Olio di cocco","amount":100,"unit":"g","note":"fuso"}}]}
Altrimenti rispondi con JSON {"text":"risposta utile in italiano","changes":[]}.`;
    const reply = await callExternalLlm(
      aiConfig,
      sys,
      `Ricetta:\n${JSON.stringify(compactRecipe)}\n\nDomanda utente: ${question}`
    );
    if (reply) {
      const parsed = extractJsonObject<{ text?: string; changes?: AiTweakChange[] }>(reply);
      if (parsed?.text) {
        const changes = (parsed.changes || []).map((c) => ({
          ...c,
          newIngredient: c.newIngredient ? { ...c.newIngredient, id: uid('ing') } : undefined,
        }));
        return { text: parsed.text, changes: changes.length > 0 ? changes : undefined };
      }
      return { text: reply };
    }
  }

  const q = question.toLowerCase();
  const changes: AiTweakChange[] = [];

  if (q.includes('senza latticini') || q.includes('lattosio') || q.includes('dairy')) {
    recipe.ingredientSections.forEach((sec, si) => {
      sec.ingredients.forEach((ing, ii) => {
        const n = ing.name.toLowerCase();
        if (n.includes('burro')) {
          changes.push({
            type: 'ingredient_replace',
            summary: `${ing.name} → Olio di cocco o margarina vegetale`,
            sectionIndex: si,
            itemIndex: ii,
            newIngredient: { ...ing, id: uid('ing'), name: 'Olio di cocco (o margarina vegetale)' },
          });
        } else if (n.includes('latte') && !n.includes('cocco') && !n.includes('mandorla') && !n.includes('avena')) {
          changes.push({
            type: 'ingredient_replace',
            summary: `${ing.name} → Bevanda vegetale d'avena`,
            sectionIndex: si,
            itemIndex: ii,
            newIngredient: { ...ing, id: uid('ing'), name: "Latte d'avena non zuccherato" },
          });
        } else if (/mozzarella|feta|cheddar|parmigiano|formaggio|ricotta|panna/.test(n)) {
          changes.push({
            type: 'ingredient_replace',
            summary: `${ing.name} → Alternativa vegetale senza lattosio`,
            sectionIndex: si,
            itemIndex: ii,
            newIngredient: {
              ...ing,
              id: uid('ing'),
              name: `${ing.name} vegetale (senza lattosio)`,
            },
          });
        }
      });
    });

    if (changes.length > 0) {
      return {
        text: `Ho preparato ${
          changes.length === 1 ? '1 sostituzione' : `${changes.length} sostituzioni`
        } per rendere "${recipe.title}" completamente senza latticini mantenendo gusto e consistenza. Tocca Applica se vuoi aggiornare la ricetta.`,
        changes,
      };
    }
    return {
      text: `Ottima notizia: "${recipe.title}" sembra già priva di latticini! Puoi prepararla così com'è.`,
    };
  }

  if (q.includes('vegetarian') || q.includes('vegano') || q.includes('senza carne')) {
    recipe.ingredientSections.forEach((sec, si) => {
      sec.ingredients.forEach((ing, ii) => {
        const n = ing.name.toLowerCase();
        if (/manzo|macinato|hamburger/.test(n)) {
          changes.push({
            type: 'ingredient_replace',
            summary: `${ing.name} → Burger vegetale di legumi e funghi`,
            sectionIndex: si,
            itemIndex: ii,
            newIngredient: { ...ing, id: uid('ing'), name: 'Macinato vegetale di lenticchie e funghi' },
          });
        } else if (/pollo|tacchino/.test(n)) {
          changes.push({
            type: 'ingredient_replace',
            summary: `${ing.name} → Tofu affumicato o ceci croccanti`,
            sectionIndex: si,
            itemIndex: ii,
            newIngredient: { ...ing, id: uid('ing'), name: 'Tofu sodo a cubetti' },
          });
        } else if (/wurstel|würstel|salsiccia|pancetta|bacon|prosciutto/.test(n)) {
          changes.push({
            type: 'ingredient_replace',
            summary: `${ing.name} → Alternativa vegetale affumicata`,
            sectionIndex: si,
            itemIndex: ii,
            newIngredient: { ...ing, id: uid('ing'), name: 'Würstel vegetale di soia/seitan' },
          });
        }
      });
    });

    if (changes.length > 0) {
      return {
        text: `Ecco le sostituzioni per trasformare "${recipe.title}" in versione vegetariana senza rinunciare alla sapidità. Tocca Applica per salvarle nella ricetta.`,
        changes,
      };
    }
    return {
      text: `"${recipe.title}" è già vegetariana! Se vuoi renderla anche 100% vegana, chiedimi "Senza latticini e uova".`,
    };
  }

  if (q.includes('congelar') || q.includes('freezer') || q.includes('conserva')) {
    const hasFreshSalad = recipe.ingredientSections.some((s) =>
      s.ingredients.some((i) => /lattuga|insalata|maionese|feta/.test(i.name.toLowerCase()))
    );
    if (hasFreshSalad) {
      return {
        text: `Puoi congelare le basi cotte di "${recipe.title}" fino a 2 mesi, ma ti consiglio di aggiungere gli ingredienti freschi (come insalata, salse o formaggi freschi) solo al momento di servire. In frigorifero si conserva 2-3 giorni in contenitore ermetico.`,
      };
    }
    return {
      text: `Sì! "${recipe.title}" si presta molto bene alla congelazione: lasciala raffreddare completamente, porzionala in contenitori ermetici o sacchetti gelo e conservala fino a 2-3 mesi. Per rigenerarla, scongelala in frigorifero una notte e riscaldala in forno o padella.`,
    };
  }

  if (q.includes('non ho') || q.includes('manca') || q.includes('sostituir')) {
    const allIngs: { si: number; ii: number; ing: RecipeIngredient }[] = [];
    recipe.ingredientSections.forEach((s, si) =>
      s.ingredients.forEach((ing, ii) => allIngs.push({ si, ii, ing }))
    );
    const mentioned = allIngs.find(({ ing }) =>
      q.includes(ing.name.toLowerCase().split(' ')[0])
    );
    if (mentioned) {
      const n = mentioned.ing.name.toLowerCase();
      let sub = 'alternativa simile di dispensa';
      if (n.includes('burro')) sub = 'Olio di semi (80% del peso) o olio EVO delicato';
      else if (n.includes('uov')) sub = 'Purea di mezza banana o 1 cucchiaio di semi di lino + 3 di acqua';
      else if (n.includes('farina')) sub = 'Farina di tipo 1 o farina di avena';
      else if (n.includes('zucchero')) sub = 'Miele o sciroppo d’acero (riducendo leggermente i liquidi)';
      else if (n.includes('feta')) sub = 'Ricotta salata o primo sale a cubetti';
      else if (n.includes('noci')) sub = 'Mandorle o nocciole tostate tritate';
      else if (n.includes('coriandolo')) sub = 'Prezzemolo fresco tritato';
      else if (n.includes('latte di cocco')) sub = 'Panna da cucina o latte intero con un pizzico di cocco';
      else if (n.includes('mozzarella')) sub = 'Scamorza dolce o provola tagliata a cubetti';
      else sub = `Alternativa a ${mentioned.ing.name}`;

      changes.push({
        type: 'ingredient_replace',
        summary: `${mentioned.ing.name} → ${sub}`,
        sectionIndex: mentioned.si,
        itemIndex: mentioned.ii,
        newIngredient: { ...mentioned.ing, id: uid('ing'), name: sub },
      });

      return {
        text: `Nessun problema! Puoi sostituire "${mentioned.ing.name}" con "${sub}". Tocca Applica se vuoi aggiornare direttamente la lista ingredienti.`,
        changes,
      };
    }

    return {
      text: `Dimmi esattamente quale ingrediente ti manca (ad esempio: "Non ho il burro" oppure "Non ho le noci") e ti proporrò subito la sostituzione migliore da applicare alla ricetta!`,
    };
  }

  return {
    text: `Per "${recipe.title}" (${recipe.servings} porzioni, ${recipe.totalMinutes} min): puoi chiedermi di renderla vegetariana, senza latticini, sostituire un ingrediente che ti manca ("Non ho ..."), o consigli sulla conservazione. Se vuoi risposte AI libere su qualsiasi argomento, puoi anche aggiungere una chiave Gemini o OpenAI nelle Impostazioni.`,
  };
}

export function applyAiChangesToRecipe(recipe: Recipe, changes: AiTweakChange[]): Recipe {
  const next: Recipe = JSON.parse(JSON.stringify(recipe));
  for (const ch of changes) {
    if (ch.type === 'ingredient_replace' && ch.newIngredient && ch.itemIndex !== undefined) {
      const sec = next.ingredientSections[ch.sectionIndex];
      if (sec && sec.ingredients[ch.itemIndex]) {
        sec.ingredients[ch.itemIndex] = { ...ch.newIngredient, id: sec.ingredients[ch.itemIndex].id };
      }
    } else if (ch.type === 'ingredient_add' && ch.newIngredient) {
      const sec = next.ingredientSections[ch.sectionIndex] ?? next.ingredientSections[0];
      if (sec) sec.ingredients.push({ ...ch.newIngredient, id: uid('ing') });
    } else if (ch.type === 'ingredient_remove' && ch.itemIndex !== undefined) {
      const sec = next.ingredientSections[ch.sectionIndex];
      if (sec) sec.ingredients.splice(ch.itemIndex, 1);
    } else if (ch.type === 'step_update' && ch.newStepText && ch.itemIndex !== undefined) {
      const sec = next.instructionSections[ch.sectionIndex];
      if (sec && sec.steps[ch.itemIndex]) {
        sec.steps[ch.itemIndex].text = ch.newStepText;
      }
    } else if (ch.type === 'step_add' && ch.newStepText) {
      const sec = next.instructionSections[ch.sectionIndex] ?? next.instructionSections[0];
      if (sec) sec.steps.push({ id: uid('stp'), text: ch.newStepText });
    }
  }
  return next;
}

function polishItalianCulinaryClient(text: string): string {
  return text
    .replace(/\bfarina per tutti gli usi\b/gi, 'farina 00')
    .replace(/\bfarina multiuso\b/gi, 'farina 00')
    .replace(/\blievito in polvere\b/gi, 'lievito per dolci')
    .replace(/\bbicarbonato di sodio\b/gi, 'bicarbonato')
    .replace(/\bcucchiai da tavola\b/gi, 'cucchiai')
    .replace(/\bcucchiaio da tavola\b/gi, 'cucchiaio')
    .replace(/\bcucchiaini da tè\b/gi, 'cucchiaini')
    .replace(/\bcucchiaino da tè\b/gi, 'cucchiaino')
    .replace(/\bpezzetti di cioccolato\b/gi, 'gocce di cioccolato')
    .replace(/\bscaglie di cioccolato\b/gi, 'gocce di cioccolato')
    .replace(/\bpanna pesante\b/gi, 'panna fresca')
    .replace(/\bcarta pergamena\b/gi, 'carta forno')
    .replace(/\s*°\s*C\b/g, '°C')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function translateDirectlyFromBrowser(texts: string[]): Promise<string[] | null> {
  try {
    const SEP = '\n[[[RBSEP]]]\n';
    const results: string[] = new Array(texts.length).fill('');
    const nonEmptyIndices: number[] = [];
    const nonEmptyItems: string[] = [];

    texts.forEach((t, idx) => {
      const clean = (t || '').trim();
      if (clean) {
        nonEmptyIndices.push(idx);
        nonEmptyItems.push(clean);
      }
    });
    if (nonEmptyItems.length === 0) return results;

    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=it&dt=t&q=${encodeURIComponent(
      nonEmptyItems.join(SEP)
    )}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as unknown[];
    if (!Array.isArray(data?.[0])) return null;
    const joined = (data[0] as unknown[][])
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('');
    const parts = joined.split(/\s*\[\[\[\s*RBSEP\s*\]\]\]\s*/i);
    if (parts.length === nonEmptyItems.length) {
      parts.forEach((p, i) => {
        results[nonEmptyIndices[i]] = polishItalianCulinaryClient(p);
      });
      return results;
    }

    // Fallback item-by-item if delimiter got split
    for (let i = 0; i < nonEmptyItems.length; i++) {
      const oneRes = await fetch(
        `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=it&dt=t&q=${encodeURIComponent(
          nonEmptyItems[i]
        )}`
      );
      if (oneRes.ok) {
        const oneData = (await oneRes.json()) as unknown[];
        const oneTxt = Array.isArray(oneData?.[0])
          ? (oneData[0] as unknown[][])
              .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
              .join('')
          : nonEmptyItems[i];
        results[nonEmptyIndices[i]] = polishItalianCulinaryClient(oneTxt);
      } else {
        results[nonEmptyIndices[i]] = nonEmptyItems[i];
      }
    }
    return results;
  } catch {
    return null;
  }
}

async function translateTextsViaServer(texts: string[]): Promise<string[] | null> {
  if (texts.length === 0) return [];
  try {
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts, targetLang: 'it' }),
    });
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const data = (await res.json()) as { translations?: string[] };
      if (Array.isArray(data.translations) && data.translations.length === texts.length) {
        return data.translations;
      }
    }
  } catch {
    // Fallback to direct browser neural translation (works on static GitHub Pages!)
  }
  return translateDirectlyFromBrowser(texts);
}

export async function translateRecipeDraftToItalian<
  T extends Pick<
    Recipe,
    'title' | 'description' | 'language' | 'ingredientSections' | 'instructionSections'
  >,
>(draft: T, aiConfig: AiConfig): Promise<T> {
  // First convert all US/Imperial measurements to metric BEFORE translating
  const metricDraft = normalizeRecipeToMetric(draft);

  // Option 1: External LLM if user configured Gemini/OpenAI API key
  if (aiConfig.provider !== 'local' && aiConfig.apiKey) {
    const sys = `Traduci questa ricetta in italiano naturale e fluente usando esclusivamente misure metriche (g, kg, ml, l, cucchiai, cucchiaini, °C, cm). Mantieni esattamente la stessa struttura JSON (id inclusi). Rispondi SOLO con JSON valido.`;
    const reply = await callExternalLlm(aiConfig, sys, JSON.stringify(metricDraft));
    if (reply) {
      const parsed = extractJsonObject<T>(reply);
      if (parsed && parsed.title) {
        return normalizeRecipeToMetric({ ...metricDraft, ...parsed, language: 'it' });
      }
    }
  }

  // Option 2: Real neural machine translation via our local /api/translate endpoint
  const texts: string[] = [];
  const push = (s?: string) => {
    const idx = texts.length;
    texts.push(s || '');
    return idx;
  };

  const titleIdx = push(metricDraft.title);
  const descIdx = push(metricDraft.description);

  const ingMap = metricDraft.ingredientSections.map((sec) => ({
    titleIdx: sec.title ? push(sec.title) : -1,
    items: sec.ingredients.map((ing) => ({
      nameIdx: push(ing.name),
      noteIdx: ing.note ? push(ing.note) : -1,
    })),
  }));

  const stepMap = metricDraft.instructionSections.map((sec) => ({
    titleIdx: sec.title ? push(sec.title) : -1,
    steps: sec.steps.map((st) => push(st.text)),
  }));

  const translated = await translateTextsViaServer(texts);
  if (translated) {
    const out: T = {
      ...metricDraft,
      title: translated[titleIdx] || metricDraft.title,
      description: metricDraft.description
        ? convertTextMeasurementsToMetric(translated[descIdx] || metricDraft.description)
        : undefined,
      language: 'it',
      ingredientSections: metricDraft.ingredientSections.map((sec, si) => ({
        ...sec,
        title: ingMap[si].titleIdx >= 0 ? translated[ingMap[si].titleIdx] || sec.title : undefined,
        ingredients: sec.ingredients.map((ing, ii) => ({
          ...ing,
          name: translated[ingMap[si].items[ii].nameIdx] || ing.name,
          note:
            ingMap[si].items[ii].noteIdx >= 0
              ? convertTextMeasurementsToMetric(
                  translated[ingMap[si].items[ii].noteIdx] || ing.note || ''
                )
              : undefined,
        })),
      })),
      instructionSections: metricDraft.instructionSections.map((sec, si) => ({
        ...sec,
        title: stepMap[si].titleIdx >= 0 ? translated[stepMap[si].titleIdx] || sec.title : undefined,
        steps: sec.steps.map((st, ii) => ({
          ...st,
          text: convertTextMeasurementsToMetric(translated[stepMap[si].steps[ii]] || st.text),
        })),
      })),
    };
    return normalizeRecipeToMetric(out);
  }

  return metricDraft;
}

export async function translateRecipeToItalian(
  recipe: Recipe,
  aiConfig: AiConfig
): Promise<Recipe> {
  return translateRecipeDraftToItalian(recipe, aiConfig);
}

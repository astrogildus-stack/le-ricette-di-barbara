import type { IncomingMessage, ServerResponse } from 'http';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function polishItalianCulinaryText(text: string): string {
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
    .replace(/\bzucchero di canna chiaro\b/gi, 'zucchero di canna')
    .replace(/\bpanna pesante\b/gi, 'panna fresca')
    .replace(/\bpanna da montare pesante\b/gi, 'panna fresca da montare')
    .replace(/\bfoglio di cottura\b/gi, 'teglia da forno')
    .replace(/\blamiera da forno\b/gi, 'teglia da forno')
    .replace(/\bcarta pergamena\b/gi, 'carta forno')
    .replace(/\s*°\s*C\b/g, '°C')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function translateSingleGoogle(text: string, targetLang = 'it'): Promise<string | null> {
  if (!text.trim()) return text;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
      targetLang
    )}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as unknown[];
    if (!Array.isArray(data?.[0])) return null;
    const joined = (data[0] as unknown[][])
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('');
    return joined ? polishItalianCulinaryText(joined) : null;
  } catch {
    return null;
  }
}

async function translateSingleMyMemory(text: string, targetLang = 'it'): Promise<string | null> {
  if (!text.trim() || text.length > 480) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      text
    )}&langpair=en|${encodeURIComponent(targetLang)}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { responseData?: { translatedText?: string } };
    const out = data?.responseData?.translatedText;
    return out ? polishItalianCulinaryText(out) : null;
  } catch {
    return null;
  }
}

async function translateBatch(texts: string[], targetLang = 'it'): Promise<string[]> {
  if (texts.length === 0) return [];

  // Translate in small chunks joined by a safe delimiter to minimize HTTP calls while preserving exact 1-to-1 mapping
  const SEP = '\n[[[RBSEP]]]\n';
  const results: string[] = new Array(texts.length).fill('');

  // Group into batches <= 1600 chars
  const batches: { indices: number[]; items: string[] }[] = [];
  let curIndices: number[] = [];
  let curItems: string[] = [];
  let curLen = 0;

  texts.forEach((t, idx) => {
    const clean = (t || '').trim();
    if (!clean) {
      results[idx] = '';
      return;
    }
    if (curLen + clean.length > 1500 && curItems.length > 0) {
      batches.push({ indices: curIndices, items: curItems });
      curIndices = [];
      curItems = [];
      curLen = 0;
    }
    curIndices.push(idx);
    curItems.push(clean);
    curLen += clean.length + SEP.length;
  });
  if (curItems.length > 0) {
    batches.push({ indices: curIndices, items: curItems });
  }

  for (const batch of batches) {
    const combined = batch.items.join(SEP);
    const translated = await translateSingleGoogle(combined, targetLang);
    if (translated) {
      const parts = translated.split(/\s*\[\[\[\s*RBSEP\s*\]\]\]\s*/i);
      if (parts.length === batch.items.length) {
        parts.forEach((p, i) => {
          results[batch.indices[i]] = polishItalianCulinaryText(p);
        });
        continue;
      }
    }

    // Fallback: translate item by item if delimiter was altered
    for (let i = 0; i < batch.items.length; i++) {
      const item = batch.items[i];
      const one =
        (await translateSingleGoogle(item, targetLang)) ||
        (await translateSingleMyMemory(item, targetLang)) ||
        item;
      results[batch.indices[i]] = one;
    }
  }

  return results;
}

export function attachTranslateMiddleware(middlewares: {
  use: (
    path: string,
    handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void
  ) => void;
}) {
  middlewares.use('/api/translate', (req, res, next) => {
    if (req.method !== 'POST') {
      next();
      return;
    }

    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
    });
    req.on('end', async () => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      try {
        const parsed = JSON.parse(body || '{}') as {
          texts?: string[];
          targetLang?: string;
        };
        if (!Array.isArray(parsed.texts)) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'texts deve essere un array' }));
          return;
        }
        const translations = await translateBatch(
          parsed.texts.map((t) => String(t ?? '')),
          parsed.targetLang || 'it'
        );
        res.statusCode = 200;
        res.end(JSON.stringify({ translations }));
      } catch (err) {
        res.statusCode = 500;
        res.end(
          JSON.stringify({
            error: err instanceof Error ? err.message : 'Errore di traduzione',
          })
        );
      }
    });
  });
}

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
    .replace(/\bpanna pesante\b/gi, 'panna fresca')
    .replace(/\bcarta pergamena\b/gi, 'carta forno')
    .replace(/\s*°\s*C\b/g, '°C')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export default async function handler(
  req: IncomingMessage & { body?: { texts?: string[]; targetLang?: string } },
  res: ServerResponse
) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  try {
    let payload = req.body;
    if (!payload) {
      const raw = await new Promise<string>((resolve) => {
        let data = '';
        req.on('data', (c) => (data += c));
        req.on('end', () => resolve(data));
      });
      payload = JSON.parse(raw || '{}');
    }
    const texts = Array.isArray(payload?.texts) ? payload.texts.map(String) : [];
    const targetLang = payload?.targetLang || 'it';
    const SEP = '\n[[[RBSEP]]]\n';
    const nonEmptyIndices: number[] = [];
    const nonEmptyItems: string[] = [];
    const results: string[] = new Array(texts.length).fill('');

    texts.forEach((t, i) => {
      if (t.trim()) {
        nonEmptyIndices.push(i);
        nonEmptyItems.push(t.trim());
      }
    });

    if (nonEmptyItems.length > 0) {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
        targetLang
      )}&dt=t&q=${encodeURIComponent(nonEmptyItems.join(SEP))}`;
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (r.ok) {
        const data = (await r.json()) as unknown[];
        const joined = Array.isArray(data?.[0])
          ? (data[0] as unknown[][])
              .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
              .join('')
          : '';
        const parts = joined.split(/\s*\[\[\[\s*RBSEP\s*\]\]\]\s*/i);
        if (parts.length === nonEmptyItems.length) {
          parts.forEach((p, idx) => {
            results[nonEmptyIndices[idx]] = polishItalianCulinaryText(p);
          });
        } else {
          nonEmptyItems.forEach((orig, idx) => {
            results[nonEmptyIndices[idx]] = orig;
          });
        }
      }
    }

    res.statusCode = 200;
    res.end(JSON.stringify({ translations: results }));
  } catch (err) {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Errore di traduzione',
      })
    );
  }
}

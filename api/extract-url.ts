import type { IncomingMessage, ServerResponse } from 'http';
import { extractUrlRecipeData } from '../server/urlExtractor';

export default async function handler(req: IncomingMessage & { body?: { url?: string } }, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  try {
    let url = req.body?.url;
    if (!url) {
      const raw = await new Promise<string>((resolve) => {
        let data = '';
        req.on('data', (c) => (data += c));
        req.on('end', () => resolve(data));
      });
      url = JSON.parse(raw || '{}')?.url;
    }
    if (!url || !/^https?:\/\//i.test(url.trim())) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'URL non valido' }));
      return;
    }
    const result = await extractUrlRecipeData(url);
    res.statusCode = 200;
    res.end(JSON.stringify(result));
  } catch (err) {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Errore durante la lettura del link',
      })
    );
  }
}

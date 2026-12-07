import type { IncomingMessage, ServerResponse } from 'http';

export interface ExtractedUrlPayload {
  url: string;
  finalUrl: string;
  hostname: string;
  platform: 'instagram' | 'tiktok' | 'youtube' | 'web';
  title?: string;
  author?: string;
  caption?: string;
  image?: string;
  jsonLdRecipe?: Record<string, unknown>;
  extractionMethod?: string;
  warning?: string;
}

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return '';
      }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCodePoint(parseInt(dec, 10));
      } catch {
        return '';
      }
    });
}

function unescapeJsonString(raw: string): string {
  try {
    return JSON.parse(`"${raw.replace(/(?<!\\)"/g, '\\"')}"`);
  } catch {
    return raw
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '')
      .replace(/\\t/g, ' ')
      .replace(/\\"/g, '"')
      .replace(/\\\//g, '/')
      .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  }
}

function extractMeta(html: string, key: string): string | undefined {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([\\s\\S]*?)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([\\s\\S]*?)["'][^>]+(?:property|name)=["']${key}["']`, 'i'),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeHtmlEntities(m[1].trim());
  }
  return undefined;
}

function stripHtmlKeepingBreaks(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 9000
): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      redirect: 'follow',
    });
  } finally {
    clearTimeout(id);
  }
}

async function fetchImageAsDataUrl(imageUrl?: string): Promise<string | undefined> {
  if (!imageUrl || !imageUrl.startsWith('http')) return imageUrl;
  try {
    const res = await fetchWithTimeout(
      imageUrl,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
      },
      6000
    );
    if (!res.ok) return imageUrl;
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) return imageUrl;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 800_000) return imageUrl;
    return `data:${contentType.split(';')[0]};base64,${buf.toString('base64')}`;
  } catch {
    return imageUrl;
  }
}

function findRecipeJsonLd(html: string): Record<string, unknown> | undefined {
  const matches = [
    ...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
  ];
  for (const m of matches) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const candidates: unknown[] = Array.isArray(parsed)
        ? parsed
        : parsed?.['@graph']
        ? parsed['@graph']
        : [parsed];
      for (const node of candidates) {
        if (!node || typeof node !== 'object') continue;
        const rec = node as Record<string, unknown>;
        const t = rec['@type'];
        if (t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))) {
          return rec;
        }
      }
    } catch {
      // ignore malformed ld+json
    }
  }
  return undefined;
}

function findItemStructDeep(obj: unknown, depth = 0): Record<string, unknown> | undefined {
  if (!obj || typeof obj !== 'object' || depth > 6) return undefined;
  const rec = obj as Record<string, unknown>;
  if (rec.itemStruct && typeof rec.itemStruct === 'object') {
    return rec.itemStruct as Record<string, unknown>;
  }
  for (const val of Object.values(rec)) {
    const found = findItemStructDeep(val, depth + 1);
    if (found) return found;
  }
  return undefined;
}

async function extractTikTok(url: string): Promise<ExtractedUrlPayload> {
  let finalUrl = url;
  let caption = '';
  let author = '';
  let image: string | undefined;
  let method = '';

  const candidates: string[] = [];

  // 1. Primary strategy: tikwm public metadata API (works reliably with full URLs, vm.tiktok.com, vt.tiktok.com, and /photo/ posts!)
  try {
    const tikwmUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`;
    const res = await fetchWithTimeout(
      tikwmUrl,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'application/json',
        },
      },
      10000
    );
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
      if (json.code === 0 && json.data) {
        const d = json.data;
        if (d.title && d.title.trim()) {
          candidates.push(d.title.trim());
          method = 'tiktok-tikwm';
        }
        if (d.author?.nickname || d.author?.unique_id) {
          author = String(d.author.nickname || d.author.unique_id);
        }
        image = d.origin_cover || d.cover || d.images?.[0];
        if (d.author?.unique_id && d.id) {
          finalUrl = `https://www.tiktok.com/@${d.author.unique_id}/video/${d.id}`;
        }
      }
    }
  } catch {
    // continue to fallback strategies
  }

  // 2. Resolve short links & fetch HTML page for full untruncated __UNIVERSAL_DATA_FOR_REHYDRATION__
  let html = '';
  try {
    const pageRes = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': BROWSER_UA,
        'Accept-Language': 'it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });
    if (pageRes.url && pageRes.url.includes('tiktok.com')) {
      finalUrl = pageRes.url;
    }
    html = await pageRes.text();
  } catch {
    // ignore
  }

  // Strip query parameters before calling official oEmbed (TikTok oEmbed rejects many tracking query params)
  let cleanCanonical = finalUrl;
  try {
    const u = new URL(finalUrl);
    cleanCanonical = `${u.origin}${u.pathname}`.replace('/photo/', '/video/');
  } catch {
    // keep finalUrl
  }

  // 3. Official TikTok oEmbed API as additional source
  try {
    const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(cleanCanonical)}`;
    const res = await fetchWithTimeout(oembedUrl, {
      headers: { 'User-Agent': BROWSER_UA, Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      if (data.title && data.title.trim()) {
        candidates.push(data.title.trim());
        method = method || 'tiktok-oembed';
      }
      if (!author && data.author_name) author = data.author_name;
      if (!image && data.thumbnail_url) image = data.thumbnail_url;
    }
  } catch {
    // ignore
  }

  // 4. Deep-parse __UNIVERSAL_DATA_FOR_REHYDRATION__ from HTML (including contents[] & imagePost!)
  if (html) {
    const rehydMatch = html.match(
      /<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/i
    );
    if (rehydMatch?.[1]) {
      try {
        const json = JSON.parse(rehydMatch[1]);
        const detail = findItemStructDeep(json?.['__DEFAULT_SCOPE__']);
        if (detail) {
          const parts: string[] = [];
          const imgPost = detail.imagePost as { title?: string; images?: { imageURL?: { urlList?: string[] } }[] } | undefined;
          if (imgPost?.title) parts.push(String(imgPost.title).trim());
          if (detail.desc) parts.push(String(detail.desc).trim());
          if (Array.isArray(detail.contents)) {
            const cText = (detail.contents as { desc?: string }[])
              .map((c) => c?.desc?.trim())
              .filter(Boolean)
              .join('\n');
            if (cText && cText.length > String(detail.desc || '').length) {
              parts.push(cText);
            }
          }
          const combined = Array.from(new Set(parts.filter(Boolean))).join('\n\n').trim();
          if (combined) {
            candidates.push(combined);
            method = 'tiktok-rehydration';
          }
          const authObj = detail.author as { nickname?: string; uniqueId?: string } | undefined;
          if (!author && (authObj?.nickname || authObj?.uniqueId)) {
            author = String(authObj.nickname || authObj.uniqueId);
          }
          const vidObj = detail.video as { originCover?: string; cover?: string } | undefined;
          const cover =
            vidObj?.originCover ||
            vidObj?.cover ||
            imgPost?.images?.[0]?.imageURL?.urlList?.[0];
          if (!image && cover) image = String(cover);
        }
      } catch {
        // ignore JSON parse issues
      }
    }

    const ogDesc = extractMeta(html, 'og:description') || extractMeta(html, 'description');
    if (ogDesc && !/TikTok video from|Make Your Day/i.test(ogDesc)) {
      candidates.push(ogDesc.trim());
      method = method || 'tiktok-meta';
    }
    if (!image) image = extractMeta(html, 'og:image');
  }

  // Pick longest meaningful caption
  caption = candidates.sort((a, b) => b.length - a.length)[0] || '';

  const inlineImage = await fetchImageAsDataUrl(image);

  return {
    url,
    finalUrl,
    hostname: 'tiktok.com',
    platform: 'tiktok',
    title: author ? `Ricetta di ${author}` : undefined,
    author: author || undefined,
    caption: caption || undefined,
    image: inlineImage,
    extractionMethod: method || 'none',
    warning: !caption
      ? 'TikTok non ha restituito la didascalia pubblica per questo video. Puoi incollare la didascalia qui sotto.'
      : undefined,
  };
}

async function extractInstagram(url: string): Promise<ExtractedUrlPayload> {
  let finalUrl = url;
  let caption = '';
  let author = '';
  let image: string | undefined;
  let method = '';

  // Resolve short links if needed
  const codeMatch = url.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
  let shortcode = codeMatch?.[1];

  if (!shortcode) {
    try {
      const r = await fetchWithTimeout(url, { headers: { 'User-Agent': BROWSER_UA } });
      finalUrl = r.url || url;
      shortcode = finalUrl.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i)?.[1];
    } catch {
      // ignore
    }
  }

  const candidates: string[] = [];

  // 1. Instagram public captioned embed endpoint (best no-login source for full caption!)
  if (shortcode) {
    try {
      const embedUrl = `https://www.instagram.com/p/${shortcode}/embed/captioned/`;
      const res = await fetchWithTimeout(embedUrl, {
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept-Language': 'it-IT,it;q=0.9,en-US;q=0.8',
          Accept: 'text/html,application/xhtml+xml',
        },
      });
      if (res.ok) {
        const html = await res.text();

        // Extract CaptionUsername
        const userM = html.match(/class="UsernameText"[^>]*>([^<]+)</i);
        if (userM?.[1]) author = decodeHtmlEntities(userM[1].trim());

        // Extract EmbeddedMediaImage
        const imgM =
          html.match(/class="EmbeddedMediaImage"[^>]*src="([^"]+)"/i) ||
          html.match(/src="([^"]+)"[^>]*class="EmbeddedMediaImage"/i);
        if (imgM?.[1]) image = decodeHtmlEntities(imgM[1]);

        // Extract JSON edge_media_to_caption inside embed scripts
        const jsonCapM = html.match(/"edge_media_to_caption":\{"edges":\[\{"node":\{"text":"((?:\\.|[^"\\])*)"/);
        if (jsonCapM?.[1]) {
          const decoded = unescapeJsonString(jsonCapM[1]).trim();
          if (decoded) {
            candidates.push(decoded);
            method = 'instagram-embed-json';
          }
        }

        // Extract Caption div HTML
        const capDivM = html.match(/<div class="Caption"[^>]*>([\s\S]*?)<div class="CaptionComments"/i)
          || html.match(/<div class="Caption"[^>]*>([\s\S]*?)<\/div>/i);
        if (capDivM?.[1]) {
          // Remove username link & "View all comments" noise
          const cleanedHtml = capDivM[1]
            .replace(/<a[^>]*class="CaptionUsername"[^>]*>[\s\S]*?<\/a>/gi, '')
            .replace(/<div class="CaptionComments"[\s\S]*$/i, '');
          const text = stripHtmlKeepingBreaks(cleanedHtml);
          if (text.length > 15) {
            candidates.push(text);
            method = method || 'instagram-embed-html';
          }
        }
      }
    } catch {
      // continue to fallback strategies
    }
  }

  // 2. Direct page meta tags (works for many public posts/reels)
  try {
    const res = await fetchWithTimeout(finalUrl, {
      headers: {
        'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        'Accept-Language': 'it-IT,it;q=0.9,en;q=0.8',
      },
    });
    if (res.ok) {
      const html = await res.text();
      const ogDesc = extractMeta(html, 'og:description') || extractMeta(html, 'description');
      const ogImg = extractMeta(html, 'og:image');
      const ogTitle = extractMeta(html, 'og:title');
      if (!image && ogImg) image = ogImg;
      if (!author && ogTitle) {
        const am = ogTitle.match(/^([^(@:]+?)(?:\s+on Instagram|\s+su Instagram|\s*\()/i);
        if (am?.[1]) author = am[1].trim();
      }
      if (ogDesc) {
        // Instagram og:description format: `12K likes, 45 comments - user on Date: "Actual caption..."`
        const quoted = ogDesc.match(/:\s*["“]([\s\S]+)["”]\.?\s*$/);
        const cleanDesc = quoted ? quoted[1].trim() : ogDesc.trim();
        if (cleanDesc.length > 20 && !/^Create an account or log in to Instagram/i.test(cleanDesc)) {
          candidates.push(cleanDesc);
          method = method || 'instagram-og';
        }
      }
    }
  } catch {
    // ignore
  }

  // 3. Pick longest meaningful caption
  caption = candidates.sort((a, b) => b.length - a.length)[0] || '';

  const inlineImage = await fetchImageAsDataUrl(image);

  return {
    url,
    finalUrl,
    hostname: 'instagram.com',
    platform: 'instagram',
    title: author ? `Ricetta di ${author}` : undefined,
    author: author || undefined,
    caption: caption || undefined,
    image: inlineImage,
    extractionMethod: method || 'none',
    warning: !caption
      ? 'Instagram ha limitato la lettura automatica della didascalia per questo post/reel. Copia e incolla la didascalia qui sotto per estrarre subito ingredienti e passaggi!'
      : undefined,
  };
}

async function extractYouTube(url: string): Promise<ExtractedUrlPayload> {
  let title = '';
  let author = '';
  let caption = '';
  let image: string | undefined;
  let method = '';

  try {
    const oe = await fetchWithTimeout(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
      { headers: { 'User-Agent': BROWSER_UA } }
    );
    if (oe.ok) {
      const data = (await oe.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      if (data.title) title = data.title;
      if (data.author_name) author = data.author_name;
      if (data.thumbnail_url) image = data.thumbnail_url;
    }
  } catch {
    // ignore
  }

  try {
    const res = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': BROWSER_UA,
        'Accept-Language': 'it-IT,it;q=0.9,en;q=0.8',
      },
    });
    if (res.ok) {
      const html = await res.text();
      const descM = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
      if (descM?.[1]) {
        caption = unescapeJsonString(descM[1]).trim();
        method = 'youtube-description';
      }
      if (!title) title = extractMeta(html, 'og:title') || '';
      if (!image) image = extractMeta(html, 'og:image');
    }
  } catch {
    // ignore
  }

  const inlineImage = await fetchImageAsDataUrl(image);

  return {
    url,
    finalUrl: url,
    hostname: 'youtube.com',
    platform: 'youtube',
    title: title || undefined,
    author: author || undefined,
    caption: caption || undefined,
    image: inlineImage,
    extractionMethod: method || 'youtube-oembed',
  };
}

async function extractGenericWeb(url: string, hostname: string): Promise<ExtractedUrlPayload> {
  const res = await fetchWithTimeout(url, {
    headers: {
      'User-Agent': BROWSER_UA,
      'Accept-Language': 'it-IT,it;q=0.9,en-US;q=0.8',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
  });
  const finalUrl = res.url || url;
  const html = await res.text();

  const jsonLdRecipe = findRecipeJsonLd(html);
  const ogTitle =
    extractMeta(html, 'og:title') ||
    decodeHtmlEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '');
  const ogImage = extractMeta(html, 'og:image');
  const ogDesc = extractMeta(html, 'og:description') || extractMeta(html, 'description');

  let imageUrl = ogImage;
  if (jsonLdRecipe?.image) {
    const imgField = jsonLdRecipe.image;
    if (typeof imgField === 'string') imageUrl = imgField;
    else if (Array.isArray(imgField)) {
      const first = imgField[0];
      imageUrl = typeof first === 'string' ? first : (first as { url?: string })?.url;
    } else if (typeof imgField === 'object' && 'url' in (imgField as object)) {
      imageUrl = String((imgField as { url?: string }).url);
    }
  }

  // Fallback readable text if no JSON-LD Recipe
  let caption: string | undefined;
  if (!jsonLdRecipe) {
    const mainMatch =
      html.match(/<article[^>]*>([\s\S]*?)<\/article>/i) ||
      html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
    const snippet = (mainMatch?.[1] || html)
      .replace(/<(script|style|nav|footer|header|aside|noscript)[^>]*>[\s\S]*?<\/\1>/gi, '');
    const text = stripHtmlKeepingBreaks(snippet).slice(0, 6000);
    caption = text || ogDesc;
  }

  const inlineImage = await fetchImageAsDataUrl(imageUrl);

  return {
    url,
    finalUrl,
    hostname,
    platform: 'web',
    title: ogTitle || undefined,
    caption,
    image: inlineImage,
    jsonLdRecipe,
    extractionMethod: jsonLdRecipe ? 'web-jsonld' : 'web-html',
  };
}

export async function extractUrlRecipeData(rawUrl: string): Promise<ExtractedUrlPayload> {
  const cleanUrl = rawUrl.trim();
  const parsed = new URL(cleanUrl);
  const hostname = parsed.hostname.replace(/^www\./, '').toLowerCase();

  if (hostname.includes('tiktok.com')) {
    return extractTikTok(cleanUrl);
  }
  if (hostname.includes('instagram.com') || hostname.includes('instagr.am')) {
    return extractInstagram(cleanUrl);
  }
  if (hostname.includes('youtube.com') || hostname.includes('youtu.be')) {
    return extractYouTube(cleanUrl);
  }
  return extractGenericWeb(cleanUrl, hostname);
}

export function attachExtractUrlMiddleware(middlewares: {
  use: (
    path: string,
    handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void
  ) => void;
}) {
  middlewares.use('/api/extract-url', (req, res, next) => {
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
        const parsed = JSON.parse(body || '{}') as { url?: string };
        if (!parsed.url || !/^https?:\/\//i.test(parsed.url.trim())) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'URL non valido' }));
          return;
        }
        const result = await extractUrlRecipeData(parsed.url);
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
    });
  });
}

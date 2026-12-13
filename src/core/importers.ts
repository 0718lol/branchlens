export interface ImportedSourcePayload {
  title: string;
  author: string;
  url?: string;
  tags: string[];
  content: string;
}

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
  truncated: boolean;
}

/**
 * Extracts a normalized arXiv identifier from a raw ID or arXiv abs/pdf URL.
 * Supports modern IDs (e.g. "2408.03314", "2408.03314v2") and legacy IDs (e.g. "cs/0101001").
 */
export function extractArxivId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(
    /arxiv\.org\/(?:abs|pdf|html)\/([a-z-]+\/\d{7}|\d{4}\.\d{4,5}(?:v\d+)?)/i,
  );
  if (urlMatch) {
    return urlMatch[1].replace(/\.pdf$/i, '');
  }

  const rawMatch = trimmed.match(/^([a-z-]+\/\d{7}|\d{4}\.\d{4,5}(?:v\d+)?)$/i);
  return rawMatch ? rawMatch[1] : null;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Pure Atom XML parser for arXiv API responses (works identically in browser & Node tests).
 */
export function parseArxivAtomXml(xml: string, fallbackId: string): ImportedSourcePayload {
  const entryMatch = xml.match(/<entry>([\s\S]*?)<\/entry>/i);
  if (!entryMatch) {
    throw new Error(`No arXiv entry found for "${fallbackId}". Check the paper ID and try again.`);
  }
  const entry = entryMatch[1];

  const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/i);
  const summaryMatch = entry.match(/<summary>([\s\S]*?)<\/summary>/i);
  const publishedMatch = entry.match(/<published>(\d{4})-\d{2}-\d{2}/i);

  const authorMatches = Array.from(entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/gi)).map(
    (m) => normalizeWhitespace(decodeXmlEntities(m[1])),
  );

  const categoryMatches = Array.from(entry.matchAll(/<category[^>]*term="([^"]+)"/gi)).map(
    (m) => m[1],
  );

  const title = titleMatch
    ? normalizeWhitespace(decodeXmlEntities(titleMatch[1]))
    : `arXiv:${fallbackId}`;

  const summary = summaryMatch
    ? normalizeWhitespace(decodeXmlEntities(summaryMatch[1]))
    : '';

  if (!summary) {
    throw new Error(`arXiv paper "${fallbackId}" returned an empty abstract.`);
  }

  const year = publishedMatch ? publishedMatch[1] : '';
  const authorSummary =
    authorMatches.length > 3
      ? `${authorMatches[0]} et al.${year ? ` (${year})` : ''}`
      : `${authorMatches.join(', ') || 'arXiv Authors'}${year ? ` (${year})` : ''}`;

  const uniqueTags = Array.from(new Set(['arXiv', ...categoryMatches.slice(0, 3)]));

  return {
    title,
    author: authorSummary,
    url: `https://arxiv.org/abs/${fallbackId}`,
    tags: uniqueTags,
    content: `Title: ${title}\nAuthors: ${authorMatches.join(', ') || 'Unknown'}\nPublished: ${year || 'N/A'}\n\nAbstract:\n${summary}`,
  };
}

/**
 * Fetches metadata + abstract from arXiv's public Atom API directly from the browser.
 */
export async function fetchArxivSource(idOrUrl: string): Promise<ImportedSourcePayload> {
  const id = extractArxivId(idOrUrl);
  if (!id) {
    throw new Error('Enter a valid arXiv ID (e.g. 2408.03314) or https://arxiv.org/abs/... URL.');
  }

  const endpoint = `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(id)}`;
  const response = await fetch(endpoint);
  if (!response.ok) {
    throw new Error(`arXiv API returned HTTP ${response.status}`);
  }
  const xml = await response.text();
  return parseArxivAtomXml(xml, id);
}

/**
 * Validates and normalizes an http/https article URL.
 */
export function normalizeWebUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Please enter a webpage URL.');
  }
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const withScheme = hasScheme ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error('Invalid URL format. Example: https://lilianweng.github.io/posts/...');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  return parsed.toString();
}

/**
 * Parses Jina Reader Markdown response into a clean ImportedSourcePayload.
 */
export function parseReaderMarkdown(
  markdown: string,
  sourceUrl: string,
): ImportedSourcePayload {
  const titleMatch = markdown.match(/^Title:\s*(.+)$/m);
  const contentSplit = markdown.split(/Markdown Content:\s*/i);
  const body = (contentSplit.length > 1 ? contentSplit[1] : markdown).trim();

  if (body.length < 40) {
    throw new Error('Fetched page returned too little readable text.');
  }

  let hostname = 'Web Source';
  try {
    hostname = new URL(sourceUrl).hostname.replace(/^www\./, '');
  } catch {
    // ignore
  }

  const headingFallback = body.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const title = titleMatch?.[1]?.trim() || headingFallback || hostname;

  return {
    title: title.slice(0, 140),
    author: hostname,
    url: sourceUrl,
    tags: ['Web', hostname.split('.')[0] || 'Article'],
    content: body.slice(0, 100000),
  };
}

/**
 * Fetches readable article text from any public webpage using Jina Reader (CORS-enabled).
 */
export async function fetchWebArticleSource(rawUrl: string): Promise<ImportedSourcePayload> {
  const url = normalizeWebUrl(rawUrl);
  const response = await fetch(`https://r.jina.ai/${url}`, {
    headers: { Accept: 'text/plain' },
  });
  if (!response.ok) {
    throw new Error(`Web importer returned HTTP ${response.status}. Try pasting the text directly.`);
  }
  const markdown = await response.text();
  return parseReaderMarkdown(markdown, url);
}

/**
 * Extracts text from a local PDF file 100% client-side using pdfjs-dist (lazy-loaded).
 * Caps extraction at `maxPages` (default 35) to keep browser memory responsive.
 */
export async function extractPdfText(
  file: File,
  maxPages = 35,
): Promise<PdfExtractionResult> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const totalPages = pdf.numPages;
  const pagesToRead = Math.min(totalPages, maxPages);
  const pageBlocks: string[] = [];

  for (let pageNum = 1; pageNum <= pagesToRead; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const parts: string[] = [];
    for (const item of textContent.items) {
      if ('str' in item && typeof item.str === 'string') {
        parts.push(item.str);
      }
    }
    const cleaned = parts.join(' ').replace(/\s+/g, ' ').trim();
    if (cleaned) {
      pageBlocks.push(`[Page ${pageNum}]\n${cleaned}`);
    }
  }

  return {
    text: pageBlocks.join('\n\n').slice(0, 120000),
    pageCount: totalPages,
    truncated: totalPages > maxPages,
  };
}

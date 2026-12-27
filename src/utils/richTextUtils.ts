const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'blockquote',
  'code',
  'hr',
  'div',
]);

const VOID_TAGS = new Set(['br', 'hr']);

const DANGEROUS_BLOCK_REGEX = /<(script|style|iframe|object|embed|svg|math|noscript)[^>]*>[\s\S]*?<\/\1>/gi;
const DANGEROUS_SELF_REGEX = /<(script|style|iframe|object|embed|img|link|meta|input|button|form)[^>]*\/?>/gi;
const HTML_COMMENT_REGEX = /<!--[\s\S]*?-->/g;
const TAG_REGEX = /<\/?([a-zA-Z0-9-]+)(?:\s[^>]*)?\/?>/g;

function escapeHtmlText(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function decodeBasicEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

/**
 * Pure allowlist HTML sanitizer safe for both Node unit tests and browser rendering.
 * Strips all attributes, comments, scripts, styles, and disallowed tags.
 */
export function sanitizeRichHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string') {
    return '';
  }

  let cleaned = rawHtml
    .replace(HTML_COMMENT_REGEX, '')
    .replace(DANGEROUS_BLOCK_REGEX, '')
    .replace(DANGEROUS_SELF_REGEX, '');

  cleaned = cleaned.replace(TAG_REGEX, (match, rawTagName: string) => {
    const tag = rawTagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return '';
    }
    const isClosing = match.startsWith('</');
    if (VOID_TAGS.has(tag)) {
      return isClosing ? '' : `<${tag}>`;
    }
    const normalizedTag = tag === 'div' ? 'p' : tag;
    return isClosing ? `</${normalizedTag}>` : `<${normalizedTag}>`;
  });

  return cleaned.trim();
}

export function plainTextToHtml(text: string): string {
  if (!text) return '';
  return text
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtmlText(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function stripHtmlToText(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }
  const withBreaks = html
    .replace(DANGEROUS_BLOCK_REGEX, '')
    .replace(/<\/(p|div|li|h2|h3|blockquote)>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<hr\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '');

  return decodeBasicEntities(withBreaks).replace(/\s+/g, ' ').trim();
}

export function countWords(html: string): number {
  const plain = stripHtmlToText(html);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

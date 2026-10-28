/**
 * Security and sanitization utilities.
 * Context-appropriate escaping for text, attributes, URLs, and filenames.
 */

/**
 * Escapes a string for insertion into HTML text content.
 */
export function escapeHtmlText(str: unknown): string {
  if (str === null || str === undefined) return '';
  const text = String(str);
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escapes a string for safe insertion into HTML attribute values (e.g. value="...").
 * Handles quotes, special characters, newlines, tabs, and backticks.
 */
export function escapeHtmlAttr(str: unknown): string {
  if (str === null || str === undefined) return '';
  const text = String(str);
  return text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/`/g, '&#96;')
    .replace(/\n/g, '&#10;')
    .replace(/\r/g, '&#13;')
    .replace(/\t/g, '&#9;');
}

/**
 * Validates and sanitizes a URL.
 * Allows only http:, https:, mailto:, or safe relative URLs (./ or /).
 * Blocks javascript:, data:, vbscript:, and protocol-relative (//) URLs.
 */
export function sanitizeUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  // Disallow control characters
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return '';

  // Explicitly block protocol-relative URLs
  if (trimmed.startsWith('//')) return '';

  // Safe relative paths
  if (trimmed.startsWith('./') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed;
  }

  try {
    const base = typeof window !== 'undefined' && window.location ? window.location.href : 'http://localhost';
    const parsed = new URL(trimmed, base);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'http:' || protocol === 'https:' || protocol === 'mailto:') {
      return parsed.href;
    }
  } catch {
    // If URL parsing fails, reject
  }

  return '';
}

/**
 * Sanitizes a filename for download to prevent path traversal or filesystem issues.
 */
export function sanitizeFilename(name: unknown, extension = 'json'): string {
  const fallback = 'governance-passport';
  if (typeof name !== 'string' || !name.trim()) {
    return `${fallback}.${extension}`;
  }

  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/\.\./g, '') // remove path traversal dots
    .replace(/[/\\]/g, '-') // replace path separators with dash
    .replace(/[^a-z0-9_-]+/g, '-') // replace non-alphanumeric characters with dash
    .replace(/-+/g, '-') // collapse multiple dashes into one
    .replace(/^-+|-+$/g, ''); // strip leading/trailing dashes

  const base = cleaned || fallback;
  return `${base}.${extension}`;
}

/**
 * Safely parses and formats an ISO date string for display.
 * Returns 'N/A' for empty, invalid, or malformed dates rather than 'Invalid Date'.
 */
export function safeFormatDate(rawDate: unknown): string {
  if (!rawDate || typeof rawDate !== 'string') return 'N/A';
  const trimmed = rawDate.trim();
  if (!trimmed) return 'N/A';

  const parsed = new Date(trimmed);
  if (isNaN(parsed.getTime())) {
    return 'N/A';
  }

  return parsed.toLocaleDateString();
}

/**
 * Parse a stored applicant URL and return its canonical string only when it
 * uses an http: or https: scheme. Everything else (data:, javascript:, custom
 * protocol handlers, bare domains, malformed strings) returns null so callers
 * can fall back to rendering plain text instead of a clickable <a href>.
 */
export function safeHttpUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

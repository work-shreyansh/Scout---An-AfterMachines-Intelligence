export function normalizeWhitespace(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

export function normalizeTerm(input: string): string {
  return normalizeWhitespace(input).toLowerCase();
}

export function normalizeCompanyName(input: string): string {
  return normalizeTerm(input)
    .replace(/&/g, "and")
    .replace(/\b(inc|incorporated|llc|ltd|limited|corp|corporation|company|co)\b\.?/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizeDomain(input: string | null | undefined): string | null {
  if (!input) return null;
  const withProtocol = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  try {
    const url = new URL(withProtocol);
    const host = url.hostname.toLowerCase();
    return host.startsWith("www.") ? host.slice(4) : host;
  } catch {
    return null;
  }
}

export function canonicalizeUrl(input: string): string {
  const withProtocol = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  const url = new URL(withProtocol);
  url.hash = "";
  url.hostname = url.hostname.toLowerCase();
  if (url.hostname.startsWith("www.")) url.hostname = url.hostname.slice(4);
  url.pathname = url.pathname.replace(/\/+/g, "/");
  if (url.pathname !== "/" && url.pathname.endsWith("/")) url.pathname = url.pathname.slice(0, -1);
  const sorted = [...url.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b));
  url.search = "";
  for (const [key, value] of sorted) {
    if (!key.toLowerCase().startsWith("utm_")) url.searchParams.append(key, value);
  }
  return url.toString();
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function evidenceQuoteExists(sourceText: string, evidenceQuote: string): boolean {
  if (!evidenceQuote.trim()) return false;
  return normalizeWhitespace(sourceText).includes(normalizeWhitespace(evidenceQuote));
}

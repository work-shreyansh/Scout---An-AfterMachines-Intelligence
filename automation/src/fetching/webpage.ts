import { normalizeWhitespace } from "@/lib/radar/normalize";

export interface WebpageFetchResult {
  ok: boolean;
  finalUrl: string;
  title: string | null;
  text: string;
  contentType: string | null;
  status: number | null;
  error?: string;
}

const FETCHABLE_TYPES = ["text/html", "text/plain", "application/xhtml+xml"];

export async function fetchReadableWebpage(sourceUrl: string, maxChars: number): Promise<WebpageFetchResult> {
  try {
    const response = await fetch(sourceUrl, {
      headers: {
        Accept: "text/html,text/plain;q=0.9,*/*;q=0.5",
        "User-Agent": "Scout by Aftermachines evidence fetcher"
      },
      redirect: "follow",
      signal: AbortSignal.timeout(12000)
    });
    const contentType = response.headers.get("content-type");
    const finalUrl = response.url || sourceUrl;
    if (!response.ok) {
      return { ok: false, finalUrl, title: null, text: "", contentType, status: response.status, error: `http_${response.status}` };
    }
    if (contentType && !FETCHABLE_TYPES.some((type) => contentType.toLowerCase().includes(type))) {
      return { ok: false, finalUrl, title: null, text: "", contentType, status: response.status, error: "unsupported_content_type" };
    }
    const raw = await response.text();
    const title = extractTitle(raw);
    const text = normalizeWhitespace(stripNoise(raw)).slice(0, maxChars);
    if (text.length < 200) {
      return { ok: false, finalUrl, title, text, contentType, status: response.status, error: "insufficient_readable_text" };
    }
    return { ok: true, finalUrl, title, text, contentType, status: response.status };
  } catch (error) {
    return {
      ok: false,
      finalUrl: sourceUrl,
      title: null,
      text: "",
      contentType: null,
      status: null,
      error: error instanceof Error ? error.message : "fetch_failed"
    };
  }
}

function extractTitle(input: string): string | null {
  const match = input.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? decodeHtml(normalizeWhitespace(match[1])) : null;
}

function stripNoise(input: string): string {
  const withoutBlocks = input
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(nav|footer|header|aside)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  return decodeHtml(withoutBlocks.replace(/<[^>]+>/g, " "));
}

function decodeHtml(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

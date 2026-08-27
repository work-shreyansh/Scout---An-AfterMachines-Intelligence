import { sha256Hex } from "@/lib/radar/normalize";
import type { Env } from "../types";

export interface EvidenceArchiveMetadata {
  sourceUrl: string;
  finalUrl?: string;
  title?: string | null;
  fetchedAt: string;
  evidenceQuality: "fetched_page" | "snippet" | "collector_text";
  contentType?: string | null;
  fetchStatus?: number | null;
}

export async function archiveEvidence(env: Env, sourceType: string, text: string, metadata: EvidenceArchiveMetadata, now = new Date()) {
  const hash = await sha256Hex(text);
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const key = `${yyyy}/${mm}/${dd}/${sourceType}/${hash}.txt`;
  await env.EVIDENCE_BUCKET.put(key, text, {
    httpMetadata: { contentType: "text/plain; charset=utf-8" },
    customMetadata: {
      contentHash: hash,
      sourceType,
      sourceUrl: metadata.sourceUrl,
      finalUrl: metadata.finalUrl ?? metadata.sourceUrl,
      evidenceQuality: metadata.evidenceQuality,
      fetchedAt: metadata.fetchedAt,
      contentType: metadata.contentType ?? "",
      fetchStatus: metadata.fetchStatus == null ? "" : String(metadata.fetchStatus),
      title: metadata.title ?? ""
    }
  });
  return { key, hash };
}

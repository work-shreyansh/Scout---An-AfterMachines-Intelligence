import { prefilterSource } from "@/lib/radar/filter";
import type { CollectedItem, CollectorContext } from "../types";

export function prefilterItems(items: CollectedItem[], context: CollectorContext) {
  return items.map((item) => {
    const result = prefilterSource(
      {
        sourceUrl: item.sourceUrl,
        title: item.title,
        text: item.text,
        publishedAt: item.publishedAt
      },
      context.terms
    );
    return { item, result };
  });
}
